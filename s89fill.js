/* ===========================================================================
   s89fill.js
   Версия: 2.5 (28.12) — window.LTS89Data.buildForms(tasks): те же бланки без сохранения — для «Поделиться» на «Выступающих». Откат: s89fill.js 2.4.
   Версия: 2.4 (28.12) — window.LTS89Data.saveForms(tasks): бланки для строк, выбранных на «Выступающих». Откат: s89fill.js 2.3.
   Версия: 2.3 (27.12) — нижний ряд кнопок не прокручивается. Откат: s89fill.js 2.2.
   Версия: 2.2 (27.12) — экспорт/импорт ссылки и подложки (window.LTS89Data, кнопки на вкладке графиков, workbooks.js 3.1).
   Импорт без подложки оставляет пустую запись с меткой времени, чтобы облако не вернуло старую. Откат: s89fill.js 2.1.
   Версия: 2.1 (11.12) — «Скачать»: прежний бланк с тем же именем в целевой папке заменяется новым (data-lt-replace), без «(1)», «(2)». Откат: s89fill.js 2.0.
   Версия: 2.0 (08.12)
   Вкладка "Заполнение бланков S-89" (settingsTabSet2GearBtn2 / "set2b_2").
   Полностью в браузере: берёт подложку (шаблон-картинку, локальный файл)
   и ссылку на гугл-документ с графиком, разбирает его (S89Tasks - порт
   task-jpg-script.py, см. s89tasks.js) и для каждого подходящего задания
   рисует поверх подложки заполненный бланк (S89Draw - Canvas вместо
   Pillow, см. s89draw.js), после чего все получившиеся PNG скачиваются
   в Downloads.

   Подложка (картинка) прикрепляется локальным файлом - её содержимое (как
   base64 data:URL) лежит в localStorage, как и раньше (быстрый локальный
   рендер, работает офлайн), НО с 08.09 она же хранится в облаке — том же
   коде синхронизации, что и остальные данные приложения (state, заметки):
   если синхронизация настроена (deps.getSyncId() возвращает код), при
   каждом открытии вкладки подложка сверяется с облаком по метке времени
   (см. reconcileTemplateWithCloud) и после выбора нового файла скрепкой -
   отправляется туда (см. pushTemplateToCloud). Firebase Realtime Database
   не различает типы файлов - это просто JSON-дерево, картинка хранится
   строкой, как и текст заметок. Если синхронизация не настроена - подложка
   остаётся только локальной, как раньше. Документ - это ссылка на
   гугл-документ (как на первой вкладке, workbooks.js): скрепка не
   открывает выбор файла, а раскрывает поле для ввода ссылки; ссылка
   хранится только локально (localStorage), в облако не идёт.
   =========================================================================== */

window.initS89FillModule = function(deps){
  "use strict";
  var escapeHtml = deps.escapeHtml || function(s){ return String(s); };
  var PAPERCLIP_ICON_SVG = deps.PAPERCLIP_ICON_SVG || "";
  // Облачное хранение подложки - необязательные deps (см. комментарий в
  // шапке файла и точку входа S89Fill в my.js). Если не переданы (или
  // синхронизация не настроена - getSyncId() вернёт пусто), весь код ниже
  // просто не пытается ходить в облако, подложка работает как раньше.
  var getSyncId = deps.getSyncId || function(){ return null; };
  var fetchCloudPath = deps.fetchCloudPath || function(){ return Promise.reject(new Error("no_cloud")); };
  var patchCloud = deps.patchCloud || function(){ return Promise.reject(new Error("no_cloud")); };
  var TEMPLATE_CLOUD_PATH = "s89Template";

  var TEMPLATE_KEY = "s89TemplateFile";   // { name, dataUrl }
  var DOCUMENT_LINK_KEY = "s89DocumentLink"; // строка-ссылка
  var DOCUMENT_NAME_KEY = "s89DocumentName"; // имя файла из docProps/core.xml документа, кэш
  var YEAR_KEY = "s89StartYear";
  var DEFAULT_START_YEAR = 2026;
  var FONT_URL = "DejaVuSans.ttf";

  var fontLoadPromise = null;

  // ---- сохранение/загрузка подложки (локальный файл + облако) ----

  function persistFile(key, file){
    return new Promise(function(resolve){
      var reader = new FileReader();
      reader.onload = function(){
        var info = { name: file.name, dataUrl: reader.result, t: Date.now() };
        try{
          localStorage.setItem(key, JSON.stringify(info));
        }catch(e){
          console.error("s89fill: не удалось сохранить файл в localStorage", e);
        }
        resolve(info);
      };
      reader.onerror = function(){ resolve(null); };
      reader.readAsDataURL(file);
    });
  }

  function loadPersisted(key){
    try{
      var raw = localStorage.getItem(key);
      if(!raw) return null;
      return JSON.parse(raw);
    }catch(e){
      return null;
    }
  }

  // запись без картинки (после импорта без подложки) — это «подложки нет»
  function usableTemplate(info){ return info && info.dataUrl ? info : null; }

  function saveTemplateLocally(info){
    try{ localStorage.setItem(TEMPLATE_KEY, JSON.stringify(info)); }catch(e){}
  }

  function dataUrlToBlob(dataUrl){
    return fetch(dataUrl).then(function(r){ return r.blob(); });
  }

  // Отправка подложки в облако - вызывается сразу после явного выбора
  // нового файла скрепкой (см. обработчик s89TemplateInput ниже). Молча
  // проглатывает ошибки (нет сети, синхронизация не настроена) - подложка
  // в любом случае уже сохранена локально, отправка в облако лучше-чем-
  // ничего, а не обязательное условие работы вкладки.
  function pushTemplateToCloud(info){
    if(!getSyncId() || !info) return Promise.resolve();
    var payload = {};
    payload[TEMPLATE_CLOUD_PATH] = info;
    return patchCloud(payload).catch(function(e){
      console.error("s89fill: не удалось отправить подложку в облако", e);
    });
  }

  // Сверка локальной подложки с облачной - вызывается при каждом открытии
  // вкладки (тот же приём, что syncNotesOnTabEnter у "Моего блокнота",
  // см. mdeditor.js): побеждает версия с более поздней меткой времени.
  // Если облако пусто, а локальная подложка уже есть - значит её ещё ни
  // разу не отправляли (добавлена до включения синхронизации либо на
  // устройстве, где облачная запись потерялась) - отправляем её.
  function reconcileTemplateWithCloud(localInfo, onCloudNewer){
    if(!getSyncId()) return;
    fetchCloudPath(TEMPLATE_CLOUD_PATH).then(function(cloudInfo){
      var localT = (localInfo && localInfo.t) || 0;
      var cloudT = (cloudInfo && cloudInfo.t) || 0;
      if(cloudInfo && cloudT > localT){
        saveTemplateLocally(cloudInfo);
        onCloudNewer(cloudInfo);
      }else if(localInfo && localT > cloudT){
        pushTemplateToCloud(localInfo);
      }
    }).catch(function(e){
      console.error("s89fill: не удалось сверить подложку с облаком", e);
    });
  }

  // ---- ссылка на документ ----

  function loadDocumentLink(){
    try{ return localStorage.getItem(DOCUMENT_LINK_KEY) || ""; }catch(e){ return ""; }
  }

  function saveDocumentLink(link){
    try{ localStorage.setItem(DOCUMENT_LINK_KEY, link); }catch(e){}
  }

  function loadDocumentName(){
    try{ return localStorage.getItem(DOCUMENT_NAME_KEY) || ""; }catch(e){ return ""; }
  }

  function saveDocumentName(name){
    try{ localStorage.setItem(DOCUMENT_NAME_KEY, name); }catch(e){}
  }

  // Тот же приём, что и в workbooks.js: обычная ссылка .../edit?...,
  // готовая .../export?format=docx, или просто ID документа - достаём ID.
  function extractDocId(raw){
    var s = (raw || "").trim();
    if(!s) return null;
    var m = s.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
    if(m) return m[1];
    if(/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
    return null;
  }

  function toExportUrl(raw){
    var docId = extractDocId(raw);
    return docId ? "https://docs.google.com/document/d/" + docId + "/export?format=docx" : null;
  }

  // Всегда тянем свежую версию документа с Диска: к URL добавляется
  // уникальный параметр (обходит кеш браузера и промежуточных кешей
  // Google), а сам запрос идёт с cache: "no-store". Без этого повторный
  // запуск мог отдавать старую копию .docx.
  function freshUrl(url){
    return url + (url.indexOf("?") === -1 ? "?" : "&") + "_=" + Date.now();
  }

  function fetchFresh(url){
    return fetch(freshUrl(url), { cache: "no-store" });
  }

  // Имя файла через заголовок Content-Disposition не достать: Google не
  // открывает его для кросс-доменных запросов через
  // Access-Control-Expose-Headers. dc:title внутри docProps/core.xml
  // экспортированного .docx (см. MiniZip.extractDocxTitle) тоже не
  // годится в качестве основного источника - это отдельное поле
  // "Название документа" (Файл → Сведения о документе), которое почти
  // никогда не заполняется и не совпадает с именем файла на Диске.
  // Настоящее имя файла лежит в <title> лёгкой мобильной HTML-страницы
  // документа (.../mobilebasic) - она доступна без входа для файлов с
  // доступом по ссылке и не требует скачивания/распаковки всего .docx.
  function mobilebasicUrl(docId){
    return "https://docs.google.com/document/d/" + docId + "/mobilebasic";
  }

  function fetchNameFromMobilebasic(docId){
    return fetchFresh(mobilebasicUrl(docId))
      .then(function(r){
        if(!r.ok) throw new Error("HTTP " + r.status);
        return r.text();
      })
      .then(function(html){
        var m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
        if(!m) return null;
        var title = MiniZip.decodeXmlEntities(m[1]).trim();
        return title || null;
      });
  }

  // Основной источник имени - mobilebasic-страница (см. выше), с откатом
  // на старый способ (dc:title в docProps/core.xml экспортированного
  // .docx), если mobilebasic недоступна или пуста.
  function fetchDocumentName(link, exportUrl){
    var docId = extractDocId(link);
    var mobilebasicAttempt = docId
      ? fetchNameFromMobilebasic(docId).catch(function(){ return null; })
      : Promise.resolve(null);

    return mobilebasicAttempt.then(function(name){
      if(name) return name;
      return fetchFresh(exportUrl)
        .then(function(r){
          if(!r.ok) return null;
          return r.arrayBuffer().then(function(buf){
            return MiniZip.extractDocxTitle(buf);
          });
        })
        .catch(function(){ return null; });
    });
  }

  function displayLabel(link, name){
    if(!link) return "Ссылка";
    if(name) return name;
    return link.length > 40 ? link.slice(0, 37) + "…" : link;
  }

  // ---- год начала отсчёта ----

  function loadStartYear(){
    try{
      var raw = localStorage.getItem(YEAR_KEY);
      var n = raw ? parseInt(raw, 10) : NaN;
      return isFinite(n) && n > 2000 ? n : DEFAULT_START_YEAR;
    }catch(e){
      return DEFAULT_START_YEAR;
    }
  }

  function saveStartYear(year){
    try{ localStorage.setItem(YEAR_KEY, String(year)); }catch(e){}
  }

  // ---- запуск (состояние живёт в модуле, а не во вкладке) ----
  // renderSettingsTabS89Fill перерисовывает вкладку заново при каждом входе, а заполнение бланков идёт дальше и после ухода
  // с неё: прогресс, готовые файлы и «идёт ли запуск» хранятся здесь и при возврате подставляются в новую разметку
  // (раньше они были локальными переменными старой вкладки: после возврата кнопка «Скачать» была серой, журнал пустым, а
  // «Начать» снова активной — со стороны выглядело, будто заполнение остановилось).
  var job = { running: false, logText: "", files: null };
  var MAX_ENCODE_IN_FLIGHT = 3; // сколько бланков кодируется в PNG одновременно (у каждого свой canvas)

  function byId(id){ return document.getElementById(id); }

  function setLog(text){
    job.logText = text;
    var el = byId("s89Log");
    if(el) el.textContent = text;
  }

  // canStart — есть ли подложка и ссылка; кнопки ищутся по id в текущей разметке (вкладку могли перерисовать)
  function applyJobUi(canStart){
    var startEl = byId("s89StartBtn"), dlEl = byId("s89DownloadBtn");
    if(startEl) startEl.disabled = job.running || !canStart;
    if(dlEl){
      var ready = !job.running && !!(job.files && job.files.length);
      dlEl.disabled = !ready;
      if(ready) dlEl.classList.add("ready"); else dlEl.classList.remove("ready");
    }
  }

  function canStartNow(){
    return !!(usableTemplate(loadPersisted(TEMPLATE_KEY)) && loadDocumentLink());
  }

  // ---- имя и сохранение бланков (общие для «Скачать» и «Выступающих») ----
  function formFileName(task){
    return task.date + "_" + S89Draw.sanitizeFilename(task.student).replace(/\s+/g, "_") + "_" + task.itemNumber + ".png";
  }

  function downloadFiles(files){
    var i = 0;
    function downloadNext(){
      if(i >= files.length) return;
      var item = files[i];
      var url = URL.createObjectURL(item.blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = item.name;
      a.setAttribute("data-lt-replace", "1"); // оболочка заменит прежний файл с таким именем
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function(){ URL.revokeObjectURL(url); }, 10000);
      i++;
      setTimeout(downloadNext, 150);
    }
    downloadNext();
  }

  // Заполняет бланки на подложке этой вкладки и сохраняет их в «Загрузки». Возвращает Promise<число бланков>.
  function saveForms(tasks){
    return buildForms(tasks).then(function(files){
      downloadFiles(files);
      return files.length;
    });
  }

  // Заполняет бланки, никуда не сохраняя. Возвращает Promise<[{name, blob}]>.
  function buildForms(tasks){
    var local = usableTemplate(loadPersisted(TEMPLATE_KEY));
    // на этом устройстве подложки ещё нет — берём из облака, если синхронизация настроена
    var template = local || !getSyncId() ? Promise.resolve(local)
      : fetchCloudPath(TEMPLATE_CLOUD_PATH).then(function(info){
          if(usableTemplate(info)) saveTemplateLocally(info);
          return usableTemplate(info);
        }).catch(function(){ return null; });
    if(!fontLoadPromise) fontLoadPromise = S89Draw.loadFont(FONT_URL);

    return template.then(function(info){
      if(!info) throw new Error("прикрепите подложку на вкладке «Заполнение бланков S-89».");
      return Promise.all([
        dataUrlToBlob(info.dataUrl).then(function(blob){ return S89Draw.loadImage(blob); }),
        fontLoadPromise
      ]);
    }).then(function(res){
      var image = res[0];
      var canvas = S89Draw.createCanvasForImage(image);
      var files = [], used = {};
      // по одному: выбранных строк немного, общий canvas не перерисовывается до конца кодирования
      return tasks.reduce(function(chain, task){
        return chain.then(function(){
          return S89Draw.renderTaskImage(task, image, canvas).then(function(blob){
            var name = formFileName(task);
            if(used[name]) name = name.replace(/\.png$/, "_" + (++used[name]) + ".png");
            else used[name] = 1;
            files.push({ name: name, blob: blob });
          });
        });
      }, Promise.resolve()).then(function(){
        return files;
      });
    });
  }

  // ---- вкладка ----

  function renderSettingsTabS89Fill(){
    var container = document.getElementById("settingsTabContent");
    if(!container) return;

    var storedTemplate = loadPersisted(TEMPLATE_KEY);
    var templateInfo = usableTemplate(storedTemplate); // { name, dataUrl } | null
    var documentLink = loadDocumentLink(); // строка
    var documentName = loadDocumentName(); // строка (кэш, может быть пустой)
    var startYear = loadStartYear();

    container.innerHTML =
      '<div class="settings-content-bottom s89fill-tab">' +
        '<h3 class="common-tab-title">Заполнение бланков S-89</h3>' +
        '<p style="opacity:.7;font-family:\'Palatino Linotype\',Georgia,serif;font-size:var(--mdeditor-font-size, 15.5px);margin-top:2px;">Прикрепите подложку-бланк (картинку) и ссылку на гугл-документ с графиком — для каждого подходящего задания будет создан отдельный заполненный бланк.</p>' +
        '<div class="s89-year-row">' +
          '<label for="s89YearInput">Год начала отсчёта:</label>' +
          '<input type="number" id="s89YearInput" class="s89-year-input" value="' + startYear + '">' +
        '</div>' +
        '<div id="s89Log" class="workbooks-run-summary"></div>' +
        '<div class="workbooks-files-grid">' +
          '<div class="workbooks-file-slot">' +
            '<div class="workbooks-file-slot-body">' +
              '<span id="s89TemplateStatus" class="task-import-file-name">' +
                (templateInfo ? escapeHtml(templateInfo.name) : "Файл не выбран") +
              '</span>' +
            '</div>' +
            '<button type="button" class="mdeditor-fab-btn" id="s89TemplateAttachBtn" title="Выбрать подложку">' + PAPERCLIP_ICON_SVG + '</button>' +
            '<input type="file" id="s89TemplateInput" style="display:none;">' +
          '</div>' +
          '<div class="workbooks-file-slot">' +
            '<div class="workbooks-file-slot-body">' +
              '<span id="s89DocumentText" class="task-import-file-name">' + escapeHtml(displayLabel(documentLink, documentName)) + '</span>' +
              '<input type="text" id="s89DocumentInput" class="workbooks-link-inline-input" ' +
                'style="display:none;" placeholder="Ссылка на документ" value="' + escapeHtml(documentLink) + '">' +
            '</div>' +
            '<button type="button" class="mdeditor-fab-btn" id="s89DocumentAttachBtn" title="Ссылка на документ">' + PAPERCLIP_ICON_SVG + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="workbooks-actions-row workbooks-float-row">' +
          '<button type="button" id="s89StartBtn" class="workbooks-run-btn"' + (templateInfo && documentLink ? '' : ' disabled') + '>Начать</button>' +
          '<button type="button" id="s89DownloadBtn" class="workbooks-result-btn workbooks-download-btn" disabled>Скачать</button>' +
        '</div>' +
      '</div>';

    var templateStatusEl = document.getElementById("s89TemplateStatus");
    var documentTextEl = document.getElementById("s89DocumentText");
    var documentInputEl = document.getElementById("s89DocumentInput");
    var logEl = document.getElementById("s89Log");
    var startBtn = document.getElementById("s89StartBtn");
    var downloadBtn = document.getElementById("s89DownloadBtn");
    var yearInput = document.getElementById("s89YearInput");

    yearInput.addEventListener("change", function(){
      var n = parseInt(yearInput.value, 10);
      if(isFinite(n) && n > 2000){
        startYear = n;
        saveStartYear(n);
      }
    });

    function refreshStartEnabled(){
      applyJobUi(!!(templateInfo && documentLink));
    }

    // Сверка с облаком - если на другом устройстве подложку меняли позже,
    // подхватываем её здесь (см. reconcileTemplateWithCloud выше); если
    // же облако не в курсе локальной подложки - тихо отправляем её туда.
    // Пользователь мог уже уйти со вкладки к моменту ответа - на этот
    // случай элементы вкладки проверяются на присутствие в DOM.
    reconcileTemplateWithCloud(storedTemplate, function(cloudInfo){
      templateInfo = usableTemplate(cloudInfo);
      if(document.getElementById("s89TemplateStatus") === templateStatusEl){
        templateStatusEl.textContent = templateInfo ? templateInfo.name : "Файл не выбран";
        refreshStartEnabled();
      }
    });

    // вернулись на вкладку: журнал, «Начать» и «Скачать» — как у идущего или уже законченного запуска
    if(job.logText) logEl.textContent = job.logText;
    refreshStartEnabled();

    document.getElementById("s89TemplateAttachBtn").addEventListener("click", function(){
      document.getElementById("s89TemplateInput").click();
    });
    document.getElementById("s89TemplateInput").addEventListener("change", function(e){
      var f = e.target.files && e.target.files[0];
      if(!f) return;
      templateStatusEl.textContent = "Проверяю…";
      S89Draw.loadImage(f).then(function(){
        templateStatusEl.textContent = f.name;
        return persistFile(TEMPLATE_KEY, f);
      }).then(function(info){
        templateInfo = info;
        refreshStartEnabled();
        // Явный выбор скрепкой - отправляем в облако сразу, не дожидаясь
        // следующего открытия вкладки.
        pushTemplateToCloud(info);
      }).catch(function(){
        templateStatusEl.textContent = "Это не изображение — выбери другой файл";
      });
    });

    document.getElementById("s89DocumentAttachBtn").addEventListener("click", function(){
      var showingInput = documentInputEl.style.display !== "none";
      if(showingInput){
        documentInputEl.style.display = "none";
        documentTextEl.style.display = "";
      }else{
        documentTextEl.style.display = "none";
        documentInputEl.style.display = "";
        documentInputEl.focus();
        documentInputEl.select();
      }
    });

    function commitDocumentLink(){
      var newLink = documentInputEl.value.trim();
      var linkChanged = newLink !== documentLink;
      documentLink = newLink;
      saveDocumentLink(documentLink);
      if(linkChanged){
        documentName = "";
        saveDocumentName("");
      }
      documentTextEl.textContent = displayLabel(documentLink, documentName);
      documentInputEl.style.display = "none";
      documentTextEl.style.display = "";
      refreshStartEnabled();

      var exportUrl = toExportUrl(documentLink);
      if(linkChanged && exportUrl){
        fetchDocumentName(documentLink, exportUrl).then(function(realName){
          if(realName && documentLink === newLink){
            documentName = realName;
            saveDocumentName(realName);
            documentTextEl.textContent = realName;
          }
        });
      }
    }
    documentInputEl.addEventListener("blur", commitDocumentLink);
    documentInputEl.addEventListener("keydown", function(e){
      if(e.key === "Enter") documentInputEl.blur();
    });

    startBtn.addEventListener("click", function(){
      if(job.running || !templateInfo || !documentLink) return;
      var exportUrl = toExportUrl(documentLink);
      if(!exportUrl){
        setLog("Не похоже на ссылку гугл-документа.");
        return;
      }

      var startedLink = documentLink;
      var templateDataUrl = templateInfo.dataUrl;
      job.running = true;
      job.files = null;
      applyJobUi(false);
      setLog("[s89fill v5] Загружаю документ…");
      var fetchDiag = "";
      var fetchStartedAt = performance.now();

      function finishRun(){
        job.running = false;
        applyJobUi(canStartNow());
      }

      if(!fontLoadPromise){
        fontLoadPromise = S89Draw.loadFont(FONT_URL);
      }

      // Имя документа нужно только для подписи на вкладке — бланкам оно не нужно, поэтому рисование его НЕ ждёт (раньше ждало:
      // медленный ответ mobilebasic-страницы задерживал начало на несколько секунд, отсюда «то за пару секунд, то очень долго»).
      // Если страница имени не дала, берётся dc:title из уже скачанного .docx.
      var docIdForName = extractDocId(startedLink);
      var namePromise = docIdForName
        ? fetchNameFromMobilebasic(docIdForName).catch(function(){ return null; })
        : Promise.resolve(null);

      function applyDocumentName(realName){
        if(!realName || loadDocumentLink() !== startedLink || realName === loadDocumentName()) return;
        documentName = realName;
        saveDocumentName(realName);
        var textEl = byId("s89DocumentText");
        if(textEl) textEl.textContent = realName;
      }

      Promise.all([
        fetchFresh(exportUrl).then(function(r){
          if(!r.ok) throw new Error("HTTP " + r.status);
          var host = "";
          try{ host = new URL(r.url).hostname; }catch(e){}
          fetchDiag = (r.redirected ? "с редиректом" : "БЕЗ редиректа") + ", " + host;
          return r.arrayBuffer();
        }).then(function(buf){
          fetchDiag = Math.round(buf.byteLength / 1024) + " КБ, " +
            Math.round(performance.now() - fetchStartedAt) + " мс, " + fetchDiag;
          namePromise.then(function(mobileName){
            return mobileName || MiniZip.extractDocxTitle(buf);
          }).then(applyDocumentName).catch(function(){});
          return buf;
        }),
        dataUrlToBlob(templateDataUrl).then(function(blob){ return S89Draw.loadImage(blob); }),
        fontLoadPromise,
      ]).then(function(results){
        var docBuf = results[0];
        var templateImage = results[1];

        return Promise.all([
          MiniZip.extractDocxDocumentXml(docBuf),
          MiniZip.extractDocxModified ? MiniZip.extractDocxModified(docBuf) : Promise.resolve(null),
        ]).then(function(parts){
          var xml = parts[0];
          if(parts[1]) fetchDiag += ", изменён " + parts[1];
          setLog("Разбираю задания…");
          var tasks = S89Tasks.buildTasks([xml], startYear);
          var datesInfo = tasks.length
            ? "; даты заданий: " + tasks[0].date + " – " + tasks[tasks.length - 1].date
            : "";
          console.log("s89fill: документ скачан (" + fetchDiag + ")" + datesInfo);

          if(!tasks.length){
            setLog("В документе не нашлось подходящих заданий.");
            finishRun();
            return;
          }

          // Кодирование PNG — самая долгая часть, и идёт оно в фоновом потоке, поэтому бланки делаются «конвейером»:
          // до MAX_ENCODE_IN_FLIGHT штук одновременно, у каждого свой canvas из небольшого пула (общий canvas нельзя —
          // следующий бланк перерисовал бы тот, что ещё кодируется). Порядок файлов сохраняется по индексу задания.
          var total = tasks.length;
          var results2 = new Array(total);
          var freeCanvases = [];
          for(var c = 0; c < Math.min(MAX_ENCODE_IN_FLIGHT, total); c++){
            freeCanvases.push(S89Draw.createCanvasForImage(templateImage));
          }
          var next = 0, finished = 0;
          var batchStart = performance.now();
          var drawTotalMs = 0;
          var encodeTotalMs = 0;

          function finishBatch(){
            job.files = results2.filter(function(f){ return !!f; });
            var totalMs = performance.now() - batchStart;
            var perImage = totalMs / total;
            setLog(
              "[v5] Документ: " + fetchDiag + datesInfo + ". " +
              "Готово: заполнено бланков - " + job.files.length + " за " +
              (totalMs / 1000).toFixed(1) + " с (в среднем " + perImage.toFixed(0) +
              " мс/бланк; рисование " + (drawTotalMs / total).toFixed(0) +
              " мс, сохранение в PNG " + (encodeTotalMs / total).toFixed(0) + " мс на бланк, параллельно)."
            );
            finishRun();
          }

          function pump(){
            while(next < total && freeCanvases.length){
              (function(idx, canvas){
                var task = tasks[idx];
                var p;
                try{
                  p = S89Draw.renderTaskImage(task, templateImage, canvas, function(timing){
                    drawTotalMs += timing.drawMs;
                    encodeTotalMs += timing.encodeMs;
                  });
                }catch(err){
                  p = Promise.reject(err);
                }
                p.then(function(blob){
                  results2[idx] = { name: formFileName(task), blob: blob };
                }).catch(function(err){
                  console.error("s89fill: ошибка отрисовки задания", task, err);
                }).then(function(){
                  freeCanvases.push(canvas);
                  finished++;
                  if(finished >= total){
                    finishBatch();
                  }else{
                    setLog("Заполнено " + finished + " из " + total + "…");
                    pump();
                  }
                });
              })(next++, freeCanvases.pop());
            }
          }
          setLog("Рисую бланки (" + total + ")…");
          pump();
        });
      }).catch(function(err){
        console.error("s89fill:", err);
        setLog("Ошибка: " + (err && err.message ? err.message : String(err)));
        finishRun();
      });
    });

    downloadBtn.addEventListener("click", function(){
      if(job.files && job.files.length) downloadFiles(job.files);
    });
  }

  // ---- обмен подложкой по Wi-Fi (my.js, lanchannels.js): одна запись «template» с меткой времени ----
  function lanTemplateIndex(){
    var info = loadPersisted(TEMPLATE_KEY), idx = {};
    if(info && typeof info.dataUrl === "string" && info.dataUrl) idx.template = [info.t | 0, 0];
    return Promise.resolve(idx);
  }
  function lanTemplateGet(ids){
    var info = loadPersisted(TEMPLATE_KEY);
    if(!info || typeof info.dataUrl !== "string" || !info.dataUrl || (ids || []).indexOf("template") < 0) return Promise.resolve([]);
    return Promise.resolve([{ id: "template", t: info.t | 0, name: String(info.name || ""), dataUrl: info.dataUrl }]);
  }
  // Принимает подложку, только если её метка больше своей; localStorage переполнен — запись не меняется
  function lanTemplatePut(records){
    var applied = 0;
    (records || []).forEach(function(r){
      if(!r || r.id !== "template" || typeof r.dataUrl !== "string" || r.dataUrl.indexOf("data:image/") !== 0) return;
      var t = r.t | 0, cur = loadPersisted(TEMPLATE_KEY);
      if(cur && (cur.t | 0) >= t) return;
      try{
        localStorage.setItem(TEMPLATE_KEY, JSON.stringify({ name: String(r.name || "").slice(0, 200), dataUrl: r.dataUrl, t: t }));
        applied++;
      }catch(e){ console.error("s89fill: не удалось сохранить подложку, пришедшую по Wi-Fi", e); }
    });
    return Promise.resolve({ applied: applied });
  }

  // ---- экспорт/импорт (кнопки на вкладке «Извлечение информации из графиков», workbooks.js) ----
  window.LTS89Data = {
    saveForms: saveForms,
    buildForms: buildForms,
    busy: function(){ return job.running; },
    get: function(){
      var info = usableTemplate(loadPersisted(TEMPLATE_KEY));
      return {
        link: loadDocumentLink(),
        name: loadDocumentName(),
        template: info ? { name: info.name, dataUrl: info.dataUrl } : null
      };
    },
    // заменяет всё; возвращает текст ошибки или ""
    set: function(data){
      var tpl = data.template;
      var ok = !!(tpl && typeof tpl.dataUrl === "string" && tpl.dataUrl.indexOf("data:image/") === 0);
      var info = { name: ok ? String(tpl.name || "") : "", dataUrl: ok ? tpl.dataUrl : "", t: Date.now() };
      try{
        localStorage.setItem(TEMPLATE_KEY, JSON.stringify(info));
      }catch(e){
        return "Не удалось сохранить подложку: мало места. Ничего не изменено.";
      }
      saveDocumentLink(typeof data.link === "string" ? data.link : "");
      saveDocumentName(typeof data.name === "string" ? data.name : "");
      job.files = null;
      job.logText = "";
      pushTemplateToCloud(info);
      return "";
    }
  };

  return {
    renderSettingsTabS89Fill: renderSettingsTabS89Fill,
    lanTemplateIndex: lanTemplateIndex,
    lanTemplateGet: lanTemplateGet,
    lanTemplatePut: lanTemplatePut
  };
};
