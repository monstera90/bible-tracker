/* ===========================================================================
   workbooks.js
   Версия: 4.15 (30.12)
   Версия: 4.15 (30.12) — «Выступающие»: мышью фамилия выделяется, только пока нажата левая кнопка (раньше —
   при наведении). Откат: workbooks.js 4.14.
   Версия: 4.14 (29.12) — «Выступающие»: наведение мыши или удержание пальца на фамилии выделяет цветом темы все её
   видимые места на листе; при нажатой «Выбрать» и во время свайпа не работает. Откат: workbooks.js 4.13 и
   components.css 34.4.
   Версия: 4.13 (29.12) — «Выступающие»: кнопка с глазом слева от «Обновить» открывает экран «Страницы таблицы»:
   галочки показа и порядок (удержать строку и перетащить). Настройка своя на каждом устройстве (speakersPages_v1),
   файл «Поделиться» содержит все листы. Откат: workbooks.js 4.12, components.css 34.3 и my.js 205.3.
   Версия: 4.12 (29.12) — «Выступающие»: лист «Все» (сводка по встречам, workbookparse.js 2.13); в уже сохранённой
   таблице появляется без «Обновить». Откат: workbooks.js 4.11 и workbookparse.js 2.12.
   Версия: 4.11 (29.12) — на широких экранах уведомление шириной с карточку задачи. «Выступающие»: у первого столбца
   есть и левый язычок — отступ таблицы от левого края (свой на каждом листе и устройстве).
   Откат: workbooks.js 4.10 и components.css 34.2.
   Версия: 4.9 (29.12) — сообщения («Загружаю…», «Готово…», ошибки, подсказки) показываются уведомлением в верхней
   части окна: без кнопок, исчезает через 4 с или по нажатию. Строки над таблицей и на вкладке графиков убраны.
   Откат: workbooks.js 4.8 и components.css 34.1.
   Версия: 4.8 (29.12) — таблица обновляется сама: после импорта, добавления или замены ссылки, перестановки
   документов и смены года; на «Выступающих» — ещё жестом «потянуть вниз» (не во время выбора строк). «Обновить»
   на вкладке графиков убрана. «Поделиться» бланками сбрасывает выбор. Полные названия листов и сокращения
   (галочка speakersShortNames_v1). Откат: workbooks.js 4.7, my.js 205.1 и components.css 34.0.
   Версия: 4.7 (29.12) — «Экспорт»/«Импорт» переносят ширины столбцов «Выступающих». Файл без ширин оставляет
   нынешние. Откат: workbooks.js 4.6.
   Версия: 4.6 (28.12) — «Выступающие»: новые названия второй колонки, в том числе у уже сохранённой таблицы.
   Откат: workbooks.js 4.5 и workbookparse.js 2.9.
   Версия: 4.5 (28.12) — «Выступающие»: ширина столбцов меняется язычком (касание шапки → потянуть → отпустить,
   язычок скрывается), своя на каждом листе и устройстве; колонки «Учащиеся» («3. ЧБ») и «Напарник» («Напарники»).
   Откат: workbooks.js 4.4, workbookparse.js 2.5 и components.css 33.0.
   Версия: 4.4 (28.12) — «Поделиться» таблицей переехала на вкладку графиков (активна, когда таблица уже собрана).
   Своя «Поделиться» на «Выступающих» отправляет бланки выбранных заданий. После «Обновить» выбор строк
   сбрасывается. Откат: workbooks.js 4.3 и s89fill.js 2.4.
   Версия: 4.3 (28.12) — «Выступающие»: «Выбрать»/«Сохранить» (бланки S-89 для выбранных строк «3. ЧБ», «Заданий»,
   «Подг. учен.», «Речей») и «Аа» — свой размер шрифта таблицы; «Зал» всегда третья колонка. Откат: workbooks.js 4.2.
   Версия: 4.2 (28.12) — «Выступающие»: кнопки листов — вторым плавающим рядом над «Обновить»; «Поделиться» —
   квадратная кнопка с пиктограммой; подложки под кнопками нет, таблица проходит под ними. Откат: workbooks.js 4.1.
   Версия: 4.1 (28.12) — «Обновить» больше не скачивает таблицу: она хранится только в приложении, каждая новая
   заменяет прежнюю; файл наружу — только по кнопке «Поделиться». Откат: workbooks.js 4.0.
   Версия: 4.0 (28.12) — «Начать» и «Скачать» объединены в «Обновить»; после обновления открывается новая вкладка
   «Выступающие» (renderSettingsTabSpeakers): та же таблица прямо в приложении, кнопки «Обновить» и «Поделиться».
   Таблица хранится на устройстве (localStorage workbooksTable). Откат: workbooks.js 3.3.
   Версия: 3.3 (27.12) — в «i» объяснён «Год начала отсчёта». Откат: workbooks.js 3.2.
   Версия: 3.2 (27.12) — нижний ряд кнопок не прокручивается, содержимое проходит под ним. Откат: workbooks.js 3.1.
   Версия: 3.1 (27.12) — кнопки «Экспорт» и «Импорт» справа от «i»: ссылки обеих вкладок, их порядок, подложка S-89 и год
   начала отсчёта; импорт полностью заменяет прежнее. Откат: workbooks.js 3.0 и s89fill.js 2.1.
   Версия: 3.0 (27.12) — до 50 документов (кнопка «Добавить еще документ»), заголовок вкладки неподвижен, кнопка «i».
   Функционал вкладки "Извлечение информации из графиков" (первая нижняя
   вкладка второго набора, settingsTabSet2GearBtn1 / ключ "set2b_1" в
   my.js). Выделено в отдельный файл по тому же образцу, что и mood.js —
   модуль создаётся вызовом window.initWorkbooksModule(deps) из my.js.

   До 50 слотов (появляются по мере добавления) - каждый со скрепкой, но скрепка здесь не открывает выбор
   файла, а раскрывает поле для ввода ссылки на гугл-документ (клик по
   скрепке ещё раз/потеря фокуса — сворачивает обратно). Ссылки хранятся
   в state приложения (`__workbooks`) - переживают закрытие вкладки и перезапуск, а порядок слотов и ссылки одинаковы
   на всех устройствах аккаунта (облако/Wi-Fi/архив, см. loadStore ниже).
   Кнопка "Обновить" реально скачивает каждый документ
   (.../export?format=docx, CORS на docs.google.com проверен вручную -
   работает), распаковывает через MiniZip (minizip.js), разбирает таблицы
   через DocxParse (docxparse.js) и WorkbookParse (workbookparse.js -
   перенос python-скрипта workbook-script.py, все 14 вкладок), собирает
   таблицу и хранит её в приложении; файл .xlsx (MiniXlsx, minixlsx.js)
   создаётся только по кнопке "Поделиться".

   Год в датах готовых таблиц (10.01.2026): поле "Год начала отсчёта" на этой
   вкладке — то же самое значение, что и на вкладке "Заполнение бланков S-89"
   (общий ключ localStorage s89StartYear, одно на всё приложение); год каждой
   встречи считается по хронологии документов, см. workbookparse.js.
   Документы поэтому нужно указывать в слотах в хронологическом порядке:
   верхний слот - начало года начала отсчёта, дальше год растёт, когда месяц
   "откатывается" назад. Слоты идут в один столбец, у каждого есть кнопки
   ↑/↓ - порядок можно поменять, не вводя ссылки заново (переставляются
   ссылка и закэшированное имя вместе).
   =========================================================================== */

(function(global){
  "use strict";

  function initWorkbooksModule(deps){
    deps = deps || {};
    var escapeHtml = deps.escapeHtml || function(s){ return String(s); };
    var PAPERCLIP_ICON_SVG = deps.PAPERCLIP_ICON_SVG || "";

    var MAX_LINKS = 50;
    var STORE_MIN = 8; // столько элементов писали прежние версии — короче не сохраняем, чтобы не было пустой перезаписи
    var PARALLEL_LOADS = 6; // Google отвечает отказом, если запросить полсотни документов разом
    var INFO_ICON_SVG = deps.INFO_ICON_SVG || "i";
    var getHomeIcon = deps.getHomeIcon || function(){ return "⌂"; };
    var LINKS_KEY = "workbooksLinks";
    var NAMES_KEY = "workbooksLinkNames"; // имена файлов из docProps/core.xml документа, кэш

    // Год начала отсчёта - общий с вкладкой "Заполнение бланков S-89" (s89fill.js, тот же ключ и
    // то же значение по умолчанию): одно значение на всё приложение. Вкладки перерисовываются
    // при каждом входе и читают значение из localStorage, так что расхождения между ними нет.
    var YEAR_KEY = "s89StartYear";
    var DEFAULT_START_YEAR = 2026;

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

    // ---- экспорт/импорт обеих вкладок (часть S-89 отдаёт и принимает s89fill.js — window.LTS89Data) ----
    var BACKUP_KIND = "lt-graphs-s89";
    var BACKUP_FILE = "Бланки_и_графики.json";
    var running = false; // идёт «Обновить» — импорт в это время запрещён
    var EXPORT_ICON_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 15v5h14v-5"></path></svg>';
    var IMPORT_ICON_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 15v5h14v-5"></path></svg>';

    function saveFile(blob, filename){
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.setAttribute("data-lt-replace", "1"); // оболочка заменит прежний файл с таким именем
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function(){ URL.revokeObjectURL(url); }, 10000);
    }

    function exportData(){
      var store = loadStore();
      var data = {
        kind: BACKUP_KIND,
        version: 1,
        startYear: loadStartYear(),
        workbooks: { links: store.l.slice(0, filledCount(store.l)), names: store.n.slice(0, filledCount(store.l)) },
        s89: global.LTS89Data.get(),
        speakers: { colWidths: loadColWidths() }
      };
      saveFile(new Blob([JSON.stringify(data)], { type: "application/json" }), BACKUP_FILE);
    }

    function applyImport(text){
      var data = null;
      try{ data = JSON.parse(text); }catch(e){}
      if(!data || data.kind !== BACKUP_KIND || !data.workbooks || !Array.isArray(data.workbooks.links) || !data.s89){
        setSummary("Это не файл экспорта этих вкладок.");
        return;
      }
      // сначала S-89: если подложка не поместилась в память, не меняется ничего
      var error = global.LTS89Data.set(data.s89);
      if(error){ setSummary(error); return; }
      var year = parseInt(data.startYear, 10);
      saveStartYear(isFinite(year) && year > 2000 ? year : DEFAULT_START_YEAR);
      persistStore(data.workbooks.links, data.workbooks.names, Date.now());
      importColWidths(data.speakers && data.speakers.colWidths);
      setSummary("Импортировано.");
      renderSettingsTabWorkbooks();
      autoUpdate();
    }

    function importFile(file){
      if(running || global.LTS89Data.busy()){
        setSummary("Дождитесь окончания загрузки или заполнения бланков.");
        return;
      }
      var reader = new FileReader();
      reader.onload = function(){ applyImport(String(reader.result)); };
      reader.onerror = function(){ setSummary("Не удалось прочитать файл."); };
      reader.readAsText(file);
    }

    var XLSX_FILENAME = "Сводная_таблица.xlsx";
    var XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    // названия кнопок листов (и листов .xlsx). Ключи листов и названия колонок не меняются: по ним
    // хранятся таблица, ширины столбцов и отбор строк для бланков
    var SHEET_TITLES = { "3. ЧБ": "3. Чтение Библии", "Подг. учен.": "Подготавливайте учеников", "ИБ": "Изучение Библии в собрании" };
    var SHEET_SHORT = {
      "Председатель": "П", "Дополнительный класс": "ДК", "1. Сокровища": "1", "2. Жемчужины": "2", "3. ЧБ": "3",
      "Задания": "З", "Подг. учен.": "ПУ", "Напарники": "Н", "Речи": "Р", "Что бы вы сказали": "?",
      "Пункты": "П", "ИБ": "ИБ", "Молитвы": "М", "Все": "Все"
    };
    var SHORT_KEY = "speakersShortNames_v1"; // галочка в «Дополнительных возможностях»; в экспорт не входит
    function sheetTitle(name){ return SHEET_TITLES[name] || name; }
    function sheetButtonText(name){
      var short = false;
      try{ short = localStorage.getItem(SHORT_KEY) === "1"; }catch(e){}
      return short && SHEET_SHORT[name] || sheetTitle(name);
    }

    // Последняя собранная таблица: {order: [листы], sheets: {имя: строки}, widths: {имя: ширины колонок}}
    var TABLE_KEY = "workbooksTable";
    var table = null;
    var speakersSheet = "";

    // таблица, сохранённая прежней версией: «Зал» переносится на третье место, не дожидаясь «Обновить»
    function moveHallColumn(t, name){
      var rows = t.sheets[name];
      var from = rows && rows[0] ? rows[0].indexOf("Зал") : -1;
      if(from <= 2) return;
      rows.forEach(function(row){ row.splice(2, 0, row.splice(from, 1)[0]); });
      var w = t.widths && t.widths[name];
      if(w && w[from] !== undefined){ var moved = {}; moved[2] = w[from]; t.widths[name] = moved; }
    }

    // таблица, собранная прежней версией, получает новые названия колонок без «Обновить»
    var HEADER_RENAMES = {
      "Дополнительный класс": "Дополнительный класс", "1. Сокровища": "1. Сокровища", "2. Жемчужины": "2. Жемчужины",
      "3. ЧБ": "3. ЧБ", "Задания": "Задание", "Подг. учен.": "Подг. учен.", "Напарники": "Напарник",
      "Речи": "Учебная речь", "Что бы вы сказали": "Что бы вы сказали?", "Пункты": "Пункты"
    };
    function renameHeader(t, name){
      var title = HEADER_RENAMES[name], head = t.sheets[name] && t.sheets[name][0];
      if(title && head && head.length > 1) head[1] = title; // меняется всегда только вторая колонка
    }

    // таблица, собранная прежней версией: лист «Все» складывается из её же листов, не дожидаясь «Обновить»
    function addAllSheet(t){
      if(t.sheets["Все"] || !global.WorkbookParse) return;
      t.sheets["Все"] = global.WorkbookParse.buildAll(t.sheets);
      t.order.push("Все");
    }

    function loadTable(){
      if(table) return table;
      try{
        var t = JSON.parse(localStorage.getItem(TABLE_KEY));
        if(t && Array.isArray(t.order) && t.sheets){ t.order.forEach(function(name){ moveHallColumn(t, name); renameHeader(t, name); }); addAllSheet(t); table = t; }
      }catch(e){}
      return table;
    }

    function saveTable(wb, tasks){
      var widths = {};
      wb.order.forEach(function(name){ widths[name] = wb.sheets[name].colWidths || null; });
      // tasks — задания для бланков S-89 (с напарником и номером пункта, которых в листах нет)
      table = { order: wb.order, sheets: wb.sheets, widths: widths, tasks: tasks };
      selected = {}; selecting = false; // номера строк новой таблицы другие
      // не поместилась в память — таблица остаётся до закрытия приложения
      try{ localStorage.setItem(TABLE_KEY, JSON.stringify(table)); }
      catch(e){ try{ localStorage.removeItem(TABLE_KEY); }catch(e2){} }
    }

    function buildXlsxBlob(t){
      var sheets = t.order.map(function(name){
        var rows = t.sheets[name].slice();
        if(t.widths && t.widths[name]) rows.colWidths = t.widths[name];
        return { name: sheetTitle(name), rows: rows };
      });
      return new Blob([MiniXlsx.buildXlsx(sheets)], { type: XLSX_TYPE });
    }

    // С 11.12 ссылки, их порядок (слоты) и кэш имён лежат в state (`__workbooks` = {c: строка JSON {l:[ссылки], n:[имена]}, t})
    // и ездят через облако/Wi-Fi/архив — как `__hiddenTabs`: поменяли порядок карточек или ссылку на одном устройстве — то же
    // самое на всех устройствах аккаунта (слияние по последнему t). Значение — строка, а не массив: Firebase отбрасывает
    // пустые массивы/пустые строки, и очистка слотов не дошла бы до других устройств. Старое хранилище — localStorage
    // (LINKS_KEY/NAMES_KEY) — читается только один раз для переноса (t=1: любое настоящее изменение на другом устройстве новее).
    var deps_readRecord = deps.readRecord || function(){ return null; };
    var deps_writeRecord = deps.writeRecord || function(){};

    function padArr(arr){
      if(!Array.isArray(arr)) arr = [];
      arr = arr.map(function(v){ return typeof v === "string" ? v : ""; });
      while(arr.length < MAX_LINKS) arr.push("");
      return arr.slice(0, MAX_LINKS);
    }

    function readLegacy(key){
      try{
        var raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      }catch(e){ return null; }
    }

    // {l: [...], n: [...]} — из state, а если там записи ещё нет, то из старого localStorage (с переносом в state)
    function loadStore(){
      var rec = deps_readRecord();
      if(rec && typeof rec.c === "string"){
        try{
          var o = JSON.parse(rec.c);
          if(o && typeof o === "object") return { l: padArr(o.l), n: padArr(o.n) };
        }catch(e){}
      }
      var legacyLinks = padArr(readLegacy(LINKS_KEY));
      var legacyNames = padArr(readLegacy(NAMES_KEY));
      if(legacyLinks.some(function(x){ return x; })){
        persistStore(legacyLinks, legacyNames, 1);
      }
      return { l: legacyLinks, n: legacyNames };
    }

    function persistStore(links, names, forcedT){
      var l = padArr(links), n = padArr(names);
      var keep = Math.max(STORE_MIN, filledCount(l));
      var json = JSON.stringify({ l: l.slice(0, keep), n: n.slice(0, keep) });
      var rec = deps_readRecord();
      if(forcedT == null && rec && rec.c === json) return; // ничего не изменилось - не будим синхронизацию
      deps_writeRecord(json, forcedT != null ? forcedT : Date.now());
      try{ localStorage.removeItem(LINKS_KEY); localStorage.removeItem(NAMES_KEY); }catch(e){}
    }

    // номер последнего заполненного слота + 1
    function filledCount(links){
      for(var i = links.length - 1; i >= 0; i--){ if(links[i]) return i + 1; }
      return 0;
    }

    function loadLinks(){ return loadStore().l; }
    function saveLinks(links){ persistStore(links, loadStore().n); }
    function loadNames(){ return loadStore().n; }
    function saveNames(names){ persistStore(loadStore().l, names); }

    // ID документа отдельно от готового .../export?format=docx URL - нужен
    // и для mobilebasic-страницы ниже (у неё свой путь).
    function extractDocId(raw){
      var s = (raw || "").trim();
      if(!s) return null;
      var m = s.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
      if(m) return m[1];
      if(/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
      return null;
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
      return fetch(mobilebasicUrl(docId))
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

    // Принимает любую ссылку на гугл-документ (обычную .../edit?...,
    // уже готовую .../export?format=docx, или просто ID документа) и
    // приводит её к виду .../export?format=docx. null, если не похоже
    // на ссылку/ID гугл-документа.
    function toExportUrl(raw){
      var docId = extractDocId(raw);
      return docId ? "https://docs.google.com/document/d/" + docId + "/export?format=docx" : null;
    }

    function displayLabel(idx, link, name){
      if(!link) return "Ссылка " + (idx + 1);
      if(name) return name;
      return link.length > 40 ? link.slice(0, 37) + "…" : link;
    }

    function setStatusLine(index, html){
      var el = document.getElementById("workbooksLinkStatus" + index);
      if(el) el.innerHTML = html;
    }

    // кнопка «Обновить» на «Выступающих» (пока идёт загрузка — недоступна) и «Поделиться» таблицей на вкладке графиков
    function refreshRunButtons(){
      var btn = document.getElementById("workbooksRunBtn");
      if(btn){
        btn.disabled = running;
        btn.textContent = running ? "Обновляю…" : "Обновить";
      }
      var share = document.getElementById("workbooksShareBtn");
      if(share) share.disabled = !loadTable();
    }

    // ---- уведомление в верхней части окна: без кнопок, само исчезает через 4 с, нажатие убирает раньше ----
    var TOAST_MS = 4000;
    var toastTimer = 0;
    function hideToast(){
      clearTimeout(toastTimer);
      var el = document.getElementById("workbooksToast");
      if(el && el.parentNode) el.parentNode.removeChild(el);
    }
    // новый текст заменяет прежний и отсчитывает 4 с заново; пустой — убирает уведомление
    function setSummary(text){
      hideToast();
      if(!text) return;
    if(window.LtToast){ window.LtToast.show(text); return; }
      var el = document.createElement("div");
      el.id = "workbooksToast";
      el.className = "workbooks-toast";
      el.setAttribute("role", "status");
      el.textContent = text;
      el.addEventListener("click", function(e){ e.stopPropagation(); hideToast(); });
      var width = taskCardWidth();
      if(width){ el.style.width = width + "px"; el.style.margin = "0 auto"; }
      (document.getElementById("settingsModalBox") || document.body).appendChild(el);
      toastTimer = setTimeout(hideToast, TOAST_MS);
    }

    // ширина карточки задачи — одна колонка сетки .task-grid-list (пороги и зазор 2px как в modals.css);
    // 0 — узкий экран (одна колонка) или вкладка не на экране: ширина уведомления остаётся из components.css
    function taskCardWidth(){
      var area = document.getElementById("settingsTabContent");
      if(!area || !area.clientWidth || !global.matchMedia) return 0;
      function from(px){ return global.matchMedia("(min-width:" + px + "px)").matches; }
      var win = document.documentElement.classList.contains("lt-win");
      var cols = from(1576) || (win && from(1240)) ? 4 : from(1182) ? 3 : from(788) ? 2 : 1;
      if(cols === 1) return 0;
      var cs = global.getComputedStyle(area);
      var inner = area.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      return Math.floor((inner - 2 * (cols - 1)) / cols);
    }

    var rerun = false; // ссылки, порядок или год поменялись во время загрузки — собрать ещё раз

    function autoUpdate(){
      if(running){ rerun = true; return; }
      var links = loadLinks();
      if(links.some(function(l){ return l; })) runFetchAll(links);
    }

    function runFetchAll(links){
      if(running) return;
      var anyLink = links.some(function(l){ return l; });
      if(!anyLink){
        setSummary("Сначала укажи хотя бы одну ссылку.");
        return;
      }
      running = true;
      setSummary("Загружаю…");
      refreshRunButtons();

      links = links.slice(0, filledCount(links));
      var xmls = new Array(links.length).fill(null);

      function loadOne(link, i){
        setStatusLine(i, "");
        if(!link) return Promise.resolve();

        var exportUrl = toExportUrl(link);
        if(!exportUrl){
          setStatusLine(i, '<span class="workbooks-status-err">Не похоже на ссылку гугл-документа</span>');
          return Promise.resolve();
        }

        setStatusLine(i, "Загружаю…");
        // Имя запрашиваем с mobilebasic-страницы параллельно с загрузкой
        // .docx для таблиц - не последовательно, чтобы не удваивать
        // задержку. Если mobilebasic не дал имени, ниже используется
        // dc:title из уже скачанного buf (без повторной загрузки).
        var docId = extractDocId(link);
        var namePromise = docId
          ? fetchNameFromMobilebasic(docId).catch(function(){ return null; })
          : Promise.resolve(null);

        return fetch(exportUrl)
          .then(function(response){
            if(!response.ok){
              setStatusLine(i, '<span class="workbooks-status-err">HTTP ' + response.status + '</span>');
              return;
            }
            return response.arrayBuffer().then(function(buf){
              return namePromise.then(function(mobileName){
                var titlePromise = mobileName ? Promise.resolve(mobileName) : MiniZip.extractDocxTitle(buf);
                return titlePromise.then(function(realName){
                  // пока шла загрузка, ссылку в слоте могли заменить или переставить — тогда имя не записываем
                  var names = loadNames();
                  if(realName && realName !== names[i] && loadLinks()[i] === link){
                    names[i] = realName;
                    saveNames(names);
                    var textEl = document.getElementById("workbooksLinkText" + i);
                    if(textEl) textEl.textContent = realName;
                  }
                  return MiniZip.extractDocxDocumentXml(buf).then(function(xml){
                    xmls[i] = xml;
                    var tableCount = (xml.match(/<w:tbl>/g) || []).length;
                    var kb = Math.round(buf.byteLength / 1024);
                    setStatusLine(i, '<span class="workbooks-status-ok">' + kb + ' КБ, таблиц: ' + tableCount + '</span>');
                  });
                });
              });
            });
          })
          .catch(function(err){
            setStatusLine(i, '<span class="workbooks-status-err">Ошибка: ' +
              escapeHtml(String(err && err.message || err)) + '</span>');
          });
      }

      var next = 0;
      function worker(){
        if(next >= links.length) return Promise.resolve();
        var i = next++;
        return loadOne(links[i], i).then(worker);
      }
      var workers = [];
      for(var k = 0; k < PARALLEL_LOADS; k++) workers.push(worker());

      Promise.all(workers).then(function(){
        running = false;
        if(rerun){ // результат уже устарел
          rerun = false;
          runFetchAll(loadLinks());
          if(running) return;
        }
        pullSpin = false;
        var okXmls = xmls.filter(function(x){ return x; });
        var total = links.filter(function(l){ return l; }).length;
        if(okXmls.length === 0){
          setSummary("Ни один файл не обработался — проверь ссылки.");
        }else{
          try{
            saveTable(WorkbookParse.buildWorkbook(okXmls, loadStartYear()), S89Tasks.buildTasks(okXmls, loadStartYear()));
            selecting = false; selected = {}; // номера строк в новой таблице могли сдвинуться
            setSummary(okXmls.length === total
              ? "Готово: обработано документов - " + okXmls.length + "."
              : "Внимание: обработано документов " + okXmls.length + " из " + total + ", таблица неполная.");
          }catch(err){
            setSummary("Ошибка при сборке таблицы: " + (err && err.message || err));
          }
        }
        refreshRunButtons();
        // на «Выступающих» — подменяем данные на месте
        if(document.querySelector("#settingsTabContent .speakers-tab")) renderSettingsTabSpeakers(true);
      });
    }

    // ---- вкладка «Выступающие» ----
    var SHARE_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"></path></svg>';

    function cellHtml(v){
      if(v === null || v === undefined) return "";
      if(typeof v === "object"){
        if(Array.isArray(v.date)){
          return ("0" + v.date[2]).slice(-2) + "." + ("0" + v.date[1]).slice(-2) + "." + String(v.date[0]).slice(-2);
        }
        if(Array.isArray(v.rich)){
          return v.rich.map(function(run){
            return run.b ? "<b>" + escapeHtml(run.t) + "</b>" : escapeHtml(run.t);
          }).join("");
        }
      }
      return escapeHtml(String(v));
    }

    // ---- «Выбрать» → «Сохранить»: бланки S-89 для отмеченных строк ----
    var SELECT_SHEETS = ["3. ЧБ", "Задания", "Подг. учен.", "Речи"]; // напарникам задания не отправляются
    var selecting = false, saving = false, sharing = false;
    var selected = {}; // "лист|номер строки" -> {sheet, row}; выбор на разных листах копится до «Сохранить»

    function selectable(){ return SELECT_SHEETS.indexOf(speakersSheet) !== -1; }
    function selectedCount(){ return Object.keys(selected).length; }
    // подсвечиваются только «Дата», «Учащиеся» («Учащийся», «Выступающий») и «Зал» — первые три колонки
    function isMarked(rowIndex, col){ return col < 3 && !!selected[speakersSheet + "|" + rowIndex]; }

    function taskSheet(task){
      if(task.reading) return "3. ЧБ";
      if(/реч/i.test(task.itemTitle)) return "Речи";
      return /подготавл/i.test(task.itemTitle) ? "Подг. учен." : "Задания";
    }

    function tasksForRow(t, sheet, row){
      var date = cellHtml(row[0]);
      var found = t.tasks.filter(function(task){
        return task.date === date && task.hall === row[2] && escapeHtml(task.student) === cellHtml(row[1]) && taskSheet(task) === sheet;
      });
      // два пункта у одного человека в один день — различаем по «Типу задания»
      var typeCol = t.sheets[sheet][0].indexOf("Тип задания");
      var exact = found.filter(function(task){ return task.itemTitle === row[typeCol]; });
      return exact.length ? exact : found;
    }

    function refreshSelectButton(){
      var share = document.getElementById("speakersShareBtn");
      if(share) share.disabled = saving || sharing || !selectedCount();
      var btn = document.getElementById("speakersSelectBtn");
      if(!btn) return;
      var t = loadTable();
      btn.disabled = saving || sharing || !t || !selectable();
      btn.textContent = saving ? "Сохраняю…" : (selectedCount() ? "Сохранить" : "Выбрать");
      btn.classList.toggle("pressed", selecting && selectable());
    }

    function selectedTasks(){
      var t = loadTable();
      var tasks = [];
      Object.keys(selected).forEach(function(key){
        var item = selected[key];
        tasks = tasks.concat(tasksForRow(t, item.sheet, t.sheets[item.sheet][item.row]));
      });
      return tasks;
    }

    function saveSelected(){
      var tasks = selectedTasks();
      if(!tasks.length){ setSummary("Для выбранных строк заданий не нашлось — нажмите «Обновить»."); return; }
      saving = true;
      refreshSelectButton();
      global.LTS89Data.saveForms(tasks).then(function(count){
        saving = false; selecting = false; selected = {};
        setSummary("Сохранено в «Загрузки» бланков: " + count + ".");
        if(document.querySelector("#settingsTabContent .speakers-tab")) renderSettingsTabSpeakers(true);
      }).catch(function(e){
        saving = false;
        refreshSelectButton();
        setSummary("Не удалось сохранить бланки: " + (e && e.message || e));
      });
    }

    function onSelectButton(){
      var t = loadTable();
      if(!t || saving || sharing) return;
      if(selectedCount()){ saveSelected(); return; }
      if(!t.tasks){ setSummary("Нажмите «Обновить»: эта таблица собрана прежней версией."); return; }
      selecting = !selecting;
      setSummary(selecting ? "Коснитесь нужных строк." : "");
      var tab = document.querySelector("#settingsTabContent .speakers-tab");
      if(tab) tab.classList.toggle("selecting", selecting);
      refreshSelectButton();
    }

    function onTableClick(e){
      if(!selecting || saving || sharing || !selectable()) return;
      var tr = e.target.closest ? e.target.closest("tbody tr") : null;
      if(!tr) return;
      var index = tr.sectionRowIndex + 1; // строка 0 — заголовок
      var key = speakersSheet + "|" + index;
      if(selected[key]) delete selected[key];
      else selected[key] = { sheet: speakersSheet, row: index };
      for(var c = 0; c < 3 && c < tr.cells.length; c++) tr.cells[c].classList.toggle("marked", !!selected[key]);
      refreshSelectButton();
    }

    // ---- «Аа»: свой размер шрифта таблицы, на этом устройстве; шаг и подпись — как у «Аа» календаря ----
    var FS_KEY = "speakersFontStep_v1", FS_BASE = 15.5, FS_TABLE = 13, FS_MIN = -6, FS_MAX = 12;
    var fsOpen = false;
    function fsStep(){
      var v = NaN;
      try{ v = parseInt(localStorage.getItem(FS_KEY), 10); }catch(e){}
      return isFinite(v) ? Math.max(FS_MIN, Math.min(FS_MAX, v)) : 0;
    }
    function fsApply(){
      var step = fsStep();
      var el = document.querySelector("#settingsTabContent .speakers-table");
      if(el) el.style.fontSize = (Math.round(FS_TABLE * (FS_BASE + step) / FS_BASE * 10) / 10) + "px";
      colsApply(); // свои ширины заданы в долях шрифта — пересчитываем
      var val = document.getElementById("speakersFontSizeVal");
      if(val) val.textContent = Math.round((FS_BASE + step) / FS_BASE * 100) + " %";
    }
    function fsBind(){
      var bar = document.getElementById("speakersFontSizeBar");
      var range = document.getElementById("speakersFontSizeRange");
      range.value = String(fsStep());
      bar.classList.toggle("open", fsOpen);
      document.getElementById("speakersFontSizeBtn").addEventListener("click", function(){
        fsOpen = !fsOpen;
        bar.classList.toggle("open", fsOpen);
      });
      range.addEventListener("input", function(){
        try{ localStorage.setItem(FS_KEY, range.value); }catch(e){}
        fsApply();
      });
      fsApply();
    }

    // ---- ширина столбцов: касание шапки показывает язычок у правой границы, отпустили — он скрывается ----
    // {лист: {"#номер колонки": ширина в долях шрифта таблицы}}. Не по названию колонки: названия меняются с обновлениями
    var COLS_KEY = "speakersColWidths_v1";
    var COL_MIN = 24, COL_MAX = 1200;
    var LEFT_KEY = "#left"; // отступ от левого края; «#» — чтобы не считался названием колонки из прежней версии

    function loadColWidths(){
      try{ return JSON.parse(localStorage.getItem(COLS_KEY)) || {}; }catch(e){ return {}; }
    }
    function saveColWidths(all){
      try{ localStorage.setItem(COLS_KEY, JSON.stringify(all)); }catch(e){}
    }
    // из файла берутся только листы, где своих ширин ещё нет: установленное на устройстве не меняется
    function importColWidths(src){
      if(!src || typeof src !== "object") return;
      var all = loadColWidths();
      Object.keys(src).forEach(function(sheet){
        if(!all[sheet] || !Object.keys(all[sheet]).length) all[sheet] = src[sheet];
      });
      saveColWidths(all);
    }
    // ширины открытого листа; записанные прежней версией по названиям переводятся в номера колонок
    function sheetColWidths(headCells){
      var all = loadColWidths(), saved = all[speakersSheet];
      if(!saved) return null;
      var names = Array.prototype.map.call(headCells, function(th){ return th.textContent; });
      var old = Object.keys(saved).filter(function(k){ return k.charAt(0) !== "#"; });
      if(old.length){
        old.forEach(function(k){
          // незнакомое название — прежнее название второй колонки: переименовывалась только она
          var i = names.indexOf(k);
          if(i < 0) i = 1;
          // точное совпадение названия важнее остатка от прежних названий
          if(saved["#" + i] === undefined || names[i] === k) saved["#" + i] = saved[k];
          delete saved[k];
        });
        saveColWidths(all);
      }
      return saved;
    }
    function speakersTable(){ return document.querySelector("#settingsTabContent .speakers-table"); }
    function fontPx(el){ return parseFloat(global.getComputedStyle(el).fontSize) || FS_TABLE; }
    function sumWidths(cols){
      return Array.prototype.reduce.call(cols, function(s, col){ return s + parseFloat(col.style.width); }, 0);
    }

    // пустое место слева от таблицы; хотя бы 40px таблицы всегда остаются на экране
    function maxOffset(el){
      var room = el.parentNode.clientWidth;
      return room ? Math.max(0, room - 40) : COL_MAX;
    }
    // фиксирует все колонки в их нынешней ширине — дальше любую можно и расширить, и сузить
    function colsFreeze(el){
      var group = el.querySelector("colgroup");
      if(group) return group.children;
      var widths = Array.prototype.map.call(el.tHead.rows[0].cells, function(th){ return th.offsetWidth; });
      if(!widths[0]) return null; // таблица не на экране
      group = document.createElement("colgroup");
      widths.forEach(function(w){
        var col = document.createElement("col");
        col.style.width = w + "px";
        group.appendChild(col);
      });
      el.insertBefore(group, el.firstChild);
      el.style.width = sumWidths(group.children) + "px";
      el.classList.add("sized");
      return group.children;
    }

    function colsApply(){
      var el = speakersTable();
      if(!el) return;
      colHandleHide();
      var group = el.querySelector("colgroup");
      if(group) el.removeChild(group);
      el.classList.remove("sized");
      el.style.width = "";
      el.style.marginLeft = "";
      var saved = sheetColWidths(el.tHead.rows[0].cells);
      if(!saved) return;
      // сначала фиксируем колонки, потом отступ: так он их только сдвигает, ширину не меняет
      var cols = colsFreeze(el);
      if(!cols){ colsWhenShown(el); return; }
      var px = fontPx(el);
      Array.prototype.forEach.call(el.tHead.rows[0].cells, function(th, i){
        var w = saved["#" + i];
        if(w > 0) cols[i].style.width = Math.round(w * px) + "px";
      });
      el.style.width = sumWidths(cols) + "px";
      if(saved[LEFT_KEY] > 0) el.style.marginLeft = Math.min(maxOffset(el), Math.round(saved[LEFT_KEY] * px)) + "px";
    }

    // таблица собрана, пока вкладка не на экране (обновление из облака, свёрнутое окно): измерить нечего —
    // ставим свои ширины, как только она появится
    function colsWhenShown(el){
      if(!global.ResizeObserver) return;
      var ro = new global.ResizeObserver(function(){
        if(el !== speakersTable()){ ro.disconnect(); return; }
        if(el.offsetWidth){ ro.disconnect(); colsApply(); }
      });
      ro.observe(el);
    }

    function colHandleHide(){
      var list = document.querySelectorAll("#settingsTabContent .speakers-col-handle");
      Array.prototype.forEach.call(list, function(h){
        h.parentNode.classList.remove("resizing");
        h.parentNode.removeChild(h);
      });
    }

    // left — левый язычок первого столбца: двигает не ширину, а всю таблицу от левого края
    function colHandleShow(th, left){
      var el = speakersTable();
      var h = document.createElement("div");
      h.className = "speakers-col-handle" +
        (left ? " left" : th.cellIndex === th.parentNode.cells.length - 1 ? " last" : "");
      var drag = null;
      function start(x){
        var cols = colsFreeze(el);
        if(!cols) return false;
        var w = left ? parseFloat(el.style.marginLeft) || 0 : th.offsetWidth;
        // scale — на случай увеличенного интерфейса: сдвиг пальца переводим в пиксели таблицы
        drag = { x: x, col: cols[th.cellIndex], cols: cols, w: w, now: w,
          scale: (th.getBoundingClientRect().width / th.offsetWidth) || 1, moved: false };
        return true;
      }
      function move(x){
        if(!drag) return;
        var next = Math.round(drag.w + (x - drag.x) / drag.scale);
        drag.moved = true;
        if(left){
          drag.now = Math.max(0, Math.min(maxOffset(el), next));
          el.style.marginLeft = drag.now + "px";
          return;
        }
        drag.now = Math.max(COL_MIN, Math.min(COL_MAX, next));
        drag.col.style.width = drag.now + "px";
        el.style.width = sumWidths(drag.cols) + "px";
      }
      function end(){
        if(!drag) return;
        if(drag.moved){
          var all = loadColWidths();
          if(!all[speakersSheet]) all[speakersSheet] = {};
          all[speakersSheet][left ? LEFT_KEY : "#" + th.cellIndex] = drag.now / fontPx(el);
          saveColWidths(all);
        }
        drag = null;
        colHandleHide();
      }
      // касания не уходят выше: иначе вместе со столбцом поедет таблица или сработают жесты приложения
      function hold(e){ e.preventDefault(); e.stopPropagation(); }
      h.addEventListener("touchstart", function(e){ hold(e); start(e.touches[0].clientX); }, { passive: false });
      h.addEventListener("touchmove", function(e){ hold(e); move(e.touches[0].clientX); }, { passive: false });
      h.addEventListener("touchend", function(e){ hold(e); end(); }, { passive: false });
      h.addEventListener("touchcancel", end);
      h.addEventListener("mousedown", function(e){
        hold(e);
        if(e.button !== 0 || !start(e.clientX)) return;
        function mm(ev){ move(ev.clientX); }
        function mu(){
          document.removeEventListener("mousemove", mm);
          document.removeEventListener("mouseup", mu);
          end();
        }
        document.addEventListener("mousemove", mm);
        document.addEventListener("mouseup", mu);
      });
      h.addEventListener("click", hold);
      th.classList.add("resizing");
      th.appendChild(h);
    }

    // касание шапки — показать язычок (повторное — убрать); касание в другом месте таблицы убирает его
    function onHeadClick(e){
      var th = e.target.closest ? e.target.closest("th") : null;
      var same = th && th.classList.contains("resizing");
      colHandleHide();
      if(th && !same){
        colHandleShow(th);
        if(th.cellIndex === 0) colHandleShow(th, true);
      }
    }

    // ---- подсветка одной фамилии во всех видимых местах листа: мышью — нажатая левая кнопка, пальцем — удержание ----
    var NOT_NAME_COLS = ["Дата", "Зал", "Последние", "Все даты", "Тип задания"];
    var HOLD_NAME_MS = 150, SCROLL_QUIET_MS = 120; // пауза отличает удержание от начала свайпа

    // ключ человека: порядок слов, точки, «ё» и пометка «(ЧБВС)» не важны; "" — фамилии нет
    function nameKey(text){
      var words = text.replace(/\(ЧБВС\)/g, "").toLowerCase().replace(/ё/g, "е")
        .split(/[^a-zа-я0-9-]+/).filter(function(w){ return w; });
      return words.some(function(w){ return w.length > 1; }) ? words.sort().join(" ") : "";
    }

    // одна фамилия в ячейке — выделяется вся ячейка; несколько через запятую — каждая сама по себе
    function nameCell(v){
      var parts = typeof v === "string" ? v.split(/(\s*[,;\/]\s*)/) : [];
      if(parts.length === 1){
        var key = nameKey(parts[0]);
        return { attr: key ? ' data-name="' + escapeHtml(key) + '"' : "", html: cellHtml(v) };
      }
      return { attr: "", html: parts.length ? parts.map(function(part, i){
        var key = i % 2 ? "" : nameKey(part); // нечётные куски — разделители
        return key ? '<span data-name="' + escapeHtml(key) + '">' + escapeHtml(part) + "</span>" : escapeHtml(part);
      }).join("") : cellHtml(v) };
    }

    function nameHighlightBind(wrap){
      var current = "", timer = 0, start = null, scrolledAt = 0;
      function paint(key){
        if(key === current) return;
        current = key;
        Array.prototype.forEach.call(wrap.querySelectorAll("[data-name]"), function(el){
          el.classList.toggle("name-hl", !!key && el.getAttribute("data-name") === key);
        });
      }
      function keyAt(target){
        if(selecting && selectable()) return ""; // нажата «Выбрать» — другой режим
        var el = target && target.closest ? target.closest("[data-name]") : null;
        return el ? el.getAttribute("data-name") : "";
      }
      function drop(){ clearTimeout(timer); start = null; paint(""); }

      // мышь: только настоящая (после касания браузер тоже шлёт мышиные события) — пока нажата левая кнопка
      function mouseRelease(){
        global.removeEventListener("pointerup", mouseUp);
        global.removeEventListener("pointercancel", mouseRelease);
        global.removeEventListener("contextmenu", mouseRelease);
        global.removeEventListener("blur", mouseRelease);
        paint("");
      }
      function mouseUp(e){ if(e.button === 0) mouseRelease(); }
      wrap.addEventListener("pointerdown", function(e){
        if(e.pointerType !== "mouse" || e.button !== 0) return;
        var key = keyAt(e.target);
        if(!key) return;
        paint(key);
        // отпустить кнопку можно и вне таблицы — слушаем всё окно
        global.addEventListener("pointerup", mouseUp);
        global.addEventListener("pointercancel", mouseRelease);
        global.addEventListener("contextmenu", mouseRelease);
        global.addEventListener("blur", mouseRelease);
      });

      wrap.addEventListener("touchstart", function(e){
        drop();
        // второй палец — жест; касание сразу после прокрутки останавливает инерцию
        if(e.touches.length !== 1 || Date.now() - scrolledAt < SCROLL_QUIET_MS) return;
        var key = keyAt(e.target);
        if(!key) return;
        start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        timer = setTimeout(function(){ paint(key); }, HOLD_NAME_MS);
      }, { passive: true });
      wrap.addEventListener("touchmove", function(e){
        if(!start) return;
        var t = e.touches[0];
        if(e.touches.length !== 1 || Math.abs(t.clientX - start.x) > HOLD_SLOP || Math.abs(t.clientY - start.y) > HOLD_SLOP) drop();
      }, { passive: true });
      wrap.addEventListener("touchend", drop);
      wrap.addEventListener("touchcancel", drop);
      wrap.addEventListener("scroll", function(){
        scrolledAt = Date.now();
        if(start) drop(); // прокрутка пальцем; выделение мышью держится, пока нажата кнопка
      }, { passive: true });
    }

    function tableHtml(rows){
      var cols = rows.reduce(function(m, r){ return Math.max(m, r.length); }, 0);
      function rowHtml(row, tag, index){
        var h = "";
        for(var c = 0; c < cols; c++){
          var cell = tag === "th" ? { attr: "", html: '<span class="speakers-th-text">' + cellHtml(row[c]) + "</span>" }
            : NOT_NAME_COLS.indexOf(rows[0][c]) === -1 ? nameCell(row[c]) : { attr: "", html: cellHtml(row[c]) };
          h += "<" + tag + (tag === "td" && isMarked(index, c) ? ' class="marked"' : "") + cell.attr + ">" + cell.html + "</" + tag + ">";
        }
        return "<tr>" + h + "</tr>";
      }
      if(!rows.length) return "";
      return '<table class="speakers-table"><thead>' + rowHtml(rows[0], "th") + "</thead><tbody>" +
        rows.slice(1).map(function(r, i){ return rowHtml(r, "td", i + 1); }).join("") + "</tbody></table>";
    }

    function shareTable(){
      var t = loadTable();
      if(!t) return;
      function fail(){ setSummary("Не удалось открыть меню «Поделиться»."); }
      var blob = buildXlsxBlob(t);
      var lite = global.LiteNative;
      if(lite && lite.shareFile){ // лайт-приложение: в его WebView нет navigator.share
        var reader = new FileReader();
        reader.onload = function(){
          if(!lite.shareFile(XLSX_FILENAME, String(reader.result).split(",")[1] || "")) fail();
        };
        reader.onerror = fail;
        reader.readAsDataURL(blob);
        return;
      }
      // браузер может не уметь отправлять .xlsx — тогда сохраняем файл
      function fallback(){
        saveFile(blob, XLSX_FILENAME);
        setSummary("Отправка здесь недоступна — таблица сохранена в «Загрузки».");
      }
      var nav = global.navigator, file = null;
      try{ file = new File([blob], XLSX_FILENAME, { type: XLSX_TYPE }); }catch(e){}
      if(!file || !nav.share || (nav.canShare && !nav.canShare({ files: [file] }))){ fallback(); return; }
      nav.share({ files: [file], title: XLSX_FILENAME }).catch(function(e){
        if(!e || e.name !== "AbortError") fallback(); // AbortError — пользователь сам закрыл меню
      });
    }

    // «Поделиться» на «Выступающих»: бланки выбранных заданий сразу в системное меню; после этого выбор сбрасывается
    function shareSelected(){
      if(saving || sharing || !selectedCount()) return;
      var tasks = selectedTasks();
      if(!tasks.length){ setSummary("Для выбранных строк заданий не нашлось — нажмите «Обновить»."); return; }
      sharing = true;
      refreshSelectButton();
      global.LTS89Data.buildForms(tasks).then(sendForms).then(function(sent){
        sharing = false;
        if(!sent){ refreshSelectButton(); return; } // меню закрыто, ошибка или всё уже сделано в fallback
        selecting = false; selected = {};
        setSummary("");
        if(document.querySelector("#settingsTabContent .speakers-tab")) renderSettingsTabSpeakers(true);
      }).catch(function(e){
        sharing = false;
        refreshSelectButton();
        setSummary("Не удалось отправить бланки: " + (e && e.message || e));
      });
    }

    // Promise<true> — бланки переданы (в меню «Поделиться» или в «Загрузки»), false — нет, выбор надо оставить
    function sendForms(files){
      function fail(){ setSummary("Не удалось открыть меню «Поделиться»."); return false; }
      var lite = global.LiteNative;
      if(lite && lite.shareFiles){
        return Promise.all(files.map(function(f){
          return new Promise(function(resolve, reject){
            var r = new FileReader();
            r.onload = function(){ resolve({ name: f.name, data: String(r.result).split(",")[1] || "" }); };
            r.onerror = function(){ reject(r.error); };
            r.readAsDataURL(f.blob);
          });
        })).then(function(list){ return lite.shareFiles(JSON.stringify(list)) ? true : fail(); });
      }
      function fallback(){
        files.forEach(function(f){ saveFile(f.blob, f.name); });
        setSummary("Отправка здесь недоступна — бланки сохранены в «Загрузки».");
        selecting = false; selected = {};
        var tab = document.querySelector("#settingsTabContent .speakers-tab");
        if(tab) renderSettingsTabSpeakers(true);
        return false; // выбор уже сброшен, сообщение о «Загрузках» остаётся
      }
      var nav = global.navigator, list = null;
      try{ list = files.map(function(f){ return new File([f.blob], f.name, { type: "image/png" }); }); }catch(e){}
      if(!list || !nav.share || (nav.canShare && !nav.canShare({ files: list }))) return fallback();
      return nav.share({ files: list }).then(function(){ return true; }, function(e){
        if(!e || e.name !== "AbortError") return fallback();
        return false; // AbortError — пользователь сам закрыл меню
      });
    }

    // ---- «потянуть вниз — обновить»: как на вкладках «Интернет»; во время выбора строк не работает ----
    var PULL_TRIGGER = 64, PULL_MAX = 96;
    var PULL_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.4-5.7"></path><path d="M20 3.5V8h-4.5"></path></svg>';
    var pullSpin = false; // обновление запущено жестом: значок крутится до конца загрузки

    function pullPaint(dist){
      var el = document.getElementById("speakersPull");
      if(!el) return;
      var d = pullSpin ? PULL_TRIGGER : dist;
      el.classList.toggle("show", d > 0);
      el.classList.toggle("spin", pullSpin);
      el.classList.toggle("ready", d >= PULL_TRIGGER);
      el.style.transform = "translateY(" + (d - 40) + "px)";
      el.firstChild.style.transform = pullSpin ? "" : "rotate(" + Math.round(d / PULL_TRIGGER * 270) + "deg)";
    }

    function pullBind(wrap){
      var start = null, dist = 0;
      function stop(){ start = null; dist = 0; pullPaint(0); }
      wrap.addEventListener("touchstart", function(e){
        var ok = !selecting && !running && e.touches.length === 1 && wrap.scrollTop <= 0;
        start = ok ? { x: e.touches[0].clientX, y: e.touches[0].clientY, pull: false } : null;
        dist = 0;
      }, { passive: true });
      wrap.addEventListener("touchmove", function(e){
        if(!start) return;
        if(selecting || e.touches.length !== 1){ stop(); return; }
        var dx = e.touches[0].clientX - start.x, dy = e.touches[0].clientY - start.y;
        if(!start.pull){
          // вверх, вбок или таблица не в самом начале — это обычная прокрутка
          if(wrap.scrollTop > 0 || dy < -6 || (Math.abs(dx) > 6 && Math.abs(dx) > dy)){ start = null; return; }
          if(dy > 0 && dy > Math.abs(dx) && e.cancelable) e.preventDefault();
          if(dy <= 16 || dy < Math.abs(dx) * 1.5) return;
          start.pull = true;
          start.y = e.touches[0].clientY;
          return;
        }
        if(e.cancelable) e.preventDefault();
        dist = Math.max(0, Math.min(PULL_MAX, dy * 0.5));
        pullPaint(dist);
      }, { passive: false });
      wrap.addEventListener("touchend", function(){
        var go = start && start.pull && dist >= PULL_TRIGGER;
        start = null; dist = 0;
        if(go){
          pullSpin = true;
          runFetchAll(loadLinks());
          if(!running) pullSpin = false; // ссылок нет
        }
        pullPaint(0);
      });
      wrap.addEventListener("touchcancel", stop);
    }

    // ---- «глаз»: какие страницы таблицы показывать и в каком порядке; на этом устройстве ----
    var EYE_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
    var PAGES_KEY = "speakersPages_v1"; // {order: [листы], hidden: {лист: 1}}
    var HOLD_MS = 350, HOLD_SLOP = 8;

    function loadPages(){
      var p = null;
      try{ p = JSON.parse(localStorage.getItem(PAGES_KEY)); }catch(e){}
      return { order: p && Array.isArray(p.order) ? p.order : [], hidden: p && p.hidden || {} };
    }
    function savePages(p){
      try{ localStorage.setItem(PAGES_KEY, JSON.stringify(p)); }catch(e){}
    }
    // все листы таблицы в выбранном порядке; лист, которого в записи ещё нет, встаёт после своего соседа по таблице
    function orderedPages(t){
      var res = loadPages().order.filter(function(name){ return t.order.indexOf(name) !== -1; });
      t.order.forEach(function(name, i){
        if(res.indexOf(name) === -1) res.splice(i ? res.indexOf(t.order[i - 1]) + 1 : 0, 0, name);
      });
      return res;
    }
    function visiblePages(t){
      var hidden = loadPages().hidden;
      return orderedPages(t).filter(function(name){ return !hidden[name]; });
    }

    // удержать строку → потянуть: строка переезжает между соседями; отпустили — порядок сохраняется
    function bindPagesDrag(list, scroller){
      var row = null, timer = 0, dragging = false, x0 = 0, y0 = 0, y = 0, scrollTimer = 0, justDragged = false;
      function place(){
        var rows = Array.prototype.filter.call(list.children, function(el){ return el !== row; });
        var next = null;
        for(var i = 0; i < rows.length; i++){
          var r = rows[i].getBoundingClientRect();
          if(y < r.top + r.height / 2){ next = rows[i]; break; }
        }
        if(row.nextElementSibling !== next) list.insertBefore(row, next);
      }
      function autoScroll(){
        var r = scroller.getBoundingClientRect();
        var step = y < r.top + 48 ? -8 : y > r.bottom - 80 ? 8 : 0;
        if(step){ scroller.scrollTop += step; place(); }
      }
      function press(target, x, py){
        release();
        justDragged = false;
        row = target.closest ? target.closest(".speakers-page-row") : null;
        if(!row) return;
        x0 = x; y0 = y = py;
        timer = setTimeout(function(){
          dragging = true;
          row.classList.add("dragging");
          scrollTimer = setInterval(autoScroll, 30);
          try{ if(global.navigator.vibrate) global.navigator.vibrate(30); }catch(e){}
        }, HOLD_MS);
      }
      // true — строку тащат, прокрутку надо отменить
      function move(x, py){
        if(!row) return false;
        y = py;
        if(dragging){ place(); return true; }
        if(Math.abs(x - x0) > HOLD_SLOP || Math.abs(py - y0) > HOLD_SLOP) release(); // это прокрутка
        return false;
      }
      function release(){
        clearTimeout(timer);
        clearInterval(scrollTimer);
        if(dragging){
          justDragged = true;
          row.classList.remove("dragging");
          var p = loadPages();
          p.order = Array.prototype.map.call(list.children, function(el){ return el.getAttribute("data-page"); });
          savePages(p);
        }
        dragging = false;
        row = null;
      }
      list.addEventListener("touchstart", function(e){
        if(e.touches.length !== 1){ release(); return; }
        press(e.target, e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      list.addEventListener("touchmove", function(e){
        if(move(e.touches[0].clientX, e.touches[0].clientY)){
          if(e.cancelable) e.preventDefault();
          e.stopPropagation();
        }
      }, { passive: false });
      list.addEventListener("touchend", function(e){
        if(dragging){ if(e.cancelable) e.preventDefault(); e.stopPropagation(); }
        release();
      }, { passive: false });
      list.addEventListener("touchcancel", release);
      list.addEventListener("mousedown", function(e){
        if(e.button !== 0) return;
        press(e.target, e.clientX, e.clientY);
        function mm(ev){ if(move(ev.clientX, ev.clientY)) ev.preventDefault(); }
        function mu(){
          document.removeEventListener("mousemove", mm);
          document.removeEventListener("mouseup", mu);
          release();
        }
        document.addEventListener("mousemove", mm);
        document.addEventListener("mouseup", mu);
      });
      // после перетаскивания отпускание не должно переключать галочку
      list.addEventListener("click", function(e){
        if(justDragged){ justDragged = false; e.preventDefault(); e.stopPropagation(); }
      }, true);
      list.addEventListener("contextmenu", function(e){ e.preventDefault(); e.stopPropagation(); });
    }

    function openPagesScreen(){
      var container = document.getElementById("settingsTabContent");
      if(!container || saving || sharing) return;
      var t = loadTable();
      var hidden = loadPages().hidden;
      var names = t ? orderedPages(t) : [];
      hideToast();
      container.innerHTML =
        '<div class="settings-gear-tab speakers-pages">' +
          '<h3 class="common-tab-title">Страницы таблицы</h3>' +
          (names.length
            ? '<div class="set-card" id="speakersPagesList">' + names.map(function(name){
                return '<label class="settings-row speakers-page-row" data-page="' + escapeHtml(name) + '">' +
                  '<span>' + escapeHtml(sheetTitle(name)) + '</span>' +
                  '<input type="checkbox"' + (hidden[name] ? "" : " checked") + '></label>';
              }).join("") + '</div>'
            : '<div class="speakers-empty">Таблицы пока нет. Нажмите «Обновить».</div>') +
        '</div>' +
        '<div class="mdeditor-fab-row">' +
          '<button type="button" class="mdeditor-fab-btn" id="speakersPagesHomeBtn" title="Назад" aria-label="Назад">' + getHomeIcon() + '</button>' +
        '</div>';
      container.scrollTop = 0;

      // «назад» (системное и «домик») возвращает к таблице; если экран уже сменили, шаг пропускается
      function back(){
        if(document.querySelector("#settingsTabContent .speakers-pages")) renderSettingsTabSpeakers();
      }
      if(global.AppNav) global.AppNav.push(back);
      document.getElementById("speakersPagesHomeBtn").addEventListener("click", function(){
        if(global.AppNav && global.AppNav.top() === back) global.history.back();
        else renderSettingsTabSpeakers();
      });

      var list = document.getElementById("speakersPagesList");
      if(!list) return;
      list.addEventListener("change", function(e){
        var row = e.target.closest(".speakers-page-row");
        var p = loadPages();
        if(e.target.checked) delete p.hidden[row.getAttribute("data-page")];
        else p.hidden[row.getAttribute("data-page")] = 1;
        savePages(p);
      });
      bindPagesDrag(list, container);
    }

    // keepScroll — перерисовка после обновления: остаёмся на том же листе и месте таблицы
    function renderSettingsTabSpeakers(keepScroll){
      var container = document.getElementById("settingsTabContent");
      if(!container) return;
      var t = loadTable();
      if(!container.querySelector(".speakers-tab")){ fsOpen = false; if(!saving && !sharing){ selecting = false; selected = {}; } } // вход на вкладку
      var oldWrap = keepScroll === true ? document.getElementById("speakersTableWrap") : null;
      var top = oldWrap ? oldWrap.scrollTop : 0, left = oldWrap ? oldWrap.scrollLeft : 0;
      var oldBar = document.getElementById("speakersSheets");
      var barLeft = oldBar ? oldBar.scrollLeft : 0;
      var pages = t ? visiblePages(t) : [];
      if(pages.indexOf(speakersSheet) === -1){ speakersSheet = pages[0] || ""; top = left = 0; }

      // таблица занимает всю вкладку; оба ряда кнопок плавают над ней
      container.innerHTML =
        '<div class="speakers-tab' + (selecting ? " selecting" : "") + '">' +
          '<div class="speakers-pull"><div class="speakers-pull-icon" id="speakersPull">' + PULL_ICON_SVG + '</div></div>' +
          '<div class="speakers-table-wrap" id="speakersTableWrap">' +
            (!t ? '<div class="speakers-empty">Таблицы пока нет. Нажмите «Обновить».</div>'
               : pages.length ? tableHtml(t.sheets[speakersSheet] || [])
               : '<div class="speakers-empty">Все страницы выключены. Включите их кнопкой с глазом.</div>') +
          '</div>' +
          '<div class="speakers-bar">' +
            (t ? '<div class="speakers-sheets" id="speakersSheets">' + pages.map(function(name, i){
              return '<button type="button" class="mdeditor-fab-btn speakers-sheet-btn' + (name === speakersSheet ? " pressed" : "") +
                '" data-sheet="' + i + '">' + escapeHtml(sheetButtonText(name)) + '</button>';
            }).join("") + '</div>' : "") +
            '<div class="speakers-actions">' +
              '<button type="button" id="speakersPagesBtn" class="mdeditor-fab-btn" title="Страницы таблицы" aria-label="Страницы таблицы">' + EYE_ICON_SVG + '</button>' +
              '<button type="button" id="workbooksRunBtn" class="workbooks-run-btn">Обновить</button>' +
              '<button type="button" id="speakersSelectBtn" class="workbooks-run-btn">Выбрать</button>' +
              '<button type="button" id="speakersShareBtn" class="mdeditor-fab-btn" title="Поделиться" aria-label="Поделиться" disabled>' + SHARE_ICON_SVG + '</button>' +
              '<button type="button" id="speakersFontSizeBtn" class="mdeditor-fab-btn mdeditor-fab-btn-text" title="Размер шрифта" aria-label="Размер шрифта">Аа</button>' +
            '</div>' +
          '</div>' +
          '<div class="fontsize-bar" id="speakersFontSizeBar">' +
            '<span class="task-iconsize-dot task-iconsize-dot-s"></span>' +
            '<input type="range" class="fontsize-bar-range" id="speakersFontSizeRange" min="' + FS_MIN + '" max="' + FS_MAX + '" step="1" aria-label="Размер шрифта">' +
            '<span class="task-iconsize-dot task-iconsize-dot-l"></span>' +
            '<span class="fontsize-bar-val" id="speakersFontSizeVal"></span>' +
          '</div>' +
        '</div>';

      var bar = document.getElementById("speakersSheets");
      if(bar){
        bar.scrollLeft = barLeft;
        Array.prototype.forEach.call(bar.querySelectorAll("[data-sheet]"), function(btn){
          btn.addEventListener("click", function(){
            speakersSheet = pages[Number(btn.getAttribute("data-sheet"))];
            renderSettingsTabSpeakers();
          });
        });
      }
      var wrap = document.getElementById("speakersTableWrap");
      wrap.scrollTop = top;
      wrap.scrollLeft = left;
      document.getElementById("workbooksRunBtn").addEventListener("click", function(){ runFetchAll(loadLinks()); });
      document.getElementById("speakersShareBtn").addEventListener("click", shareSelected);
      document.getElementById("speakersPagesBtn").addEventListener("click", openPagesScreen);
      document.getElementById("speakersSelectBtn").addEventListener("click", onSelectButton);
      wrap.addEventListener("click", onHeadClick);
      wrap.addEventListener("click", onTableClick);
      nameHighlightBind(wrap);
      pullBind(wrap);
      pullPaint(0);
      fsBind();
      refreshSelectButton();
      refreshRunButtons();
    }

    // Один слот: скрепка (переключает видимость поля ссылки) + статус
    // текст/поле ввода + строка результата разбора.
    function linkSlotHtml(idx, link, name, count){
      var upDis = idx === 0 ? ' disabled' : '';
      var downDis = idx === count - 1 ? ' disabled' : '';
      return '' +
        '<div class="workbooks-file-slot">' +
          '<div class="workbooks-move-col">' +
            '<button type="button" class="workbooks-move-btn" id="workbooksUpBtn' + idx + '" title="Выше" aria-label="Выше"' + upDis + '>▲</button>' +
            '<button type="button" class="workbooks-move-btn" id="workbooksDownBtn' + idx + '" title="Ниже" aria-label="Ниже"' + downDis + '>▼</button>' +
          '</div>' +
          '<div class="workbooks-file-slot-body">' +
            '<span id="workbooksLinkText' + idx + '" class="task-import-file-name">' +
              escapeHtml(displayLabel(idx, link, name)) +
            '</span>' +
            '<input type="text" id="workbooksLinkInput' + idx + '" class="workbooks-link-inline-input" ' +
              'style="display:none;" placeholder="Ссылка на документ" value="' + escapeHtml(link || "") + '">' +
            '<div id="workbooksLinkStatus' + idx + '" class="workbooks-link-status"></div>' +
          '</div>' +
          '<button type="button" class="mdeditor-fab-btn" id="workbooksAttachBtn' + idx + '" title="Ссылка на документ">' + PAPERCLIP_ICON_SVG + '</button>' +
        '</div>';
    }

    // Меняет местами слоты idx и idx+delta (ссылку и кэш имени - вместе) и
    // перерисовывает вкладку. Перед этим читаем актуальные значения из
    // localStorage: поле ссылки к этому моменту уже сохранено по blur.
    function moveSlot(idx, delta){
      var to = idx + delta;
      if(to < 0 || to >= MAX_LINKS) return;
      var links = loadLinks();
      var names = loadNames();
      var tl = links[idx]; links[idx] = links[to]; links[to] = tl;
      var tn = names[idx]; names[idx] = names[to]; names[to] = tn;
      saveLinks(links);
      saveNames(names);
      var scroller = document.getElementById("workbooksScroll");
      var top = scroller ? scroller.scrollTop : 0;
      renderSettingsTabWorkbooks(top);
      autoUpdate(); // порядок документов задаёт годы в датах
    }

    // Сколько слотов сейчас на экране
    function shownCount(){
      return document.querySelectorAll("#settingsTabContent .workbooks-link-inline-input").length;
    }

    // Плюс виден, когда в нижнем слоте уже есть ссылка (в т.ч. только что вставленная) и предел не достигнут
    function updateAddRow(){
      var row = document.getElementById("workbooksAddBtn");
      if(!row) return;
      var count = shownCount();
      var last = document.getElementById("workbooksLinkInput" + (count - 1));
      row.style.display = (count < MAX_LINKS && last && last.value.trim()) ? "" : "none";
    }

    function addSlot(){
      var idx = shownCount();
      if(idx >= MAX_LINKS) return;
      var list = document.getElementById("workbooksList");
      list.insertAdjacentHTML("beforeend", linkSlotHtml(idx, "", "", idx + 1));
      var prevDown = document.getElementById("workbooksDownBtn" + (idx - 1));
      if(prevDown) prevDown.disabled = false;
      bindSlot(idx);
      updateAddRow();
      document.getElementById("workbooksAttachBtn" + idx).click(); // сразу открыть поле ссылки
    }

    function renderInfoScreen(){
      var container = document.getElementById("settingsTabContent");
      if(!container) return;
      function item(icon, text){
        return '<div class="task-info-item"><div class="task-info-icon">' + icon + '</div><div class="task-info-text">' + text + '</div></div>';
      }
      container.innerHTML =
        '<h3 class="common-tab-title">Извлечение информации — кнопки</h3>' +
        '<div class="task-info-body">' +
          item("Год", "Год верхнего документа. Дальше растёт сам. Общий с S-89.") +
          item(PAPERCLIP_ICON_SVG, "Открывает поле для ссылки на гугл-документ. У документа должен быть доступ по ссылке.") +
          item("▲▼", "Меняют порядок документов. Указывайте их по хронологии: верхний — начало года отсчёта.") +
          item("+", "«Добавить еще документ»: новый слот под последней ссылкой, всего до " + MAX_LINKS + ".") +
          item(EXPORT_ICON_SVG, "«Экспорт»: ссылки, подложка, год и ширины столбцов — в файл в «Загрузках».") +
          item(IMPORT_ICON_SVG, "«Импорт»: заменяет всё это данными из файла и обновляет таблицу. Ширины столбцов, уже установленные здесь, не меняются.") +
          item("▶", "Таблица на «Выступающих» обновляется сама: после импорта, изменения ссылок, их порядка и года. Там же — «Обновить» и жест «потянуть вниз».") +
          item(SHARE_ICON_SVG, "«Поделиться»: отправляет собранную таблицу.") +
        '</div>' +
        '<div class="mdeditor-fab-row">' +
          '<button type="button" class="mdeditor-fab-btn" id="workbooksInfoHomeBtn" title="Назад">' + getHomeIcon() + '</button>' +
        '</div>';
      document.getElementById("workbooksInfoHomeBtn").addEventListener("click", function(){
        if(window.AppNav) window.AppNav.push(function(){ renderInfoScreen(); });
        renderSettingsTabWorkbooks();
      });
    }

    function bindSlot(idx){
      var textEl = document.getElementById("workbooksLinkText" + idx);
      var input = document.getElementById("workbooksLinkInput" + idx);
      var attachBtn = document.getElementById("workbooksAttachBtn" + idx);
      var upBtn = document.getElementById("workbooksUpBtn" + idx);
      var downBtn = document.getElementById("workbooksDownBtn" + idx);
      if(upBtn) upBtn.addEventListener("click", function(){ moveSlot(idx, -1); });
      if(downBtn) downBtn.addEventListener("click", function(){ moveSlot(idx, 1); });

      attachBtn.addEventListener("click", function(){
        var showingInput = input.style.display !== "none";
        if(showingInput){
          input.style.display = "none";
          textEl.style.display = "";
        }else{
          textEl.style.display = "none";
          input.style.display = "";
          input.focus();
          input.select();
        }
      });

      function commit(){
        var newLink = input.value.trim();
        var links = loadLinks();
        var names = loadNames();
        var linkChanged = newLink !== links[idx];
        links[idx] = newLink;
        saveLinks(links);
        if(linkChanged){
          names[idx] = ""; // старое имя больше не актуально для новой ссылки
          saveNames(names);
        }
        textEl.textContent = displayLabel(idx, newLink, names[idx]);
        input.style.display = "none";
        textEl.style.display = "";
        updateAddRow();

        if(linkChanged) autoUpdate(); // имя документа приходит вместе с загрузкой
      }

      input.addEventListener("input", updateAddRow);
      input.addEventListener("blur", commit);
      input.addEventListener("keydown", function(e){
        if(e.key === "Enter") input.blur();
      });
    }

    // Вкладка рисуется прямо в общую рабочую область окна настроек, как и
    // остальные вкладки (см. renderSettingsTabExtra/renderSettingsTabMood
    // в my.js/mood.js) — контейнер запрашиваем напрямую, без пробрасывания
    // через deps, тем же способом, что и в mood.js.
    function renderSettingsTabWorkbooks(scrollTop){
      var container = document.getElementById("settingsTabContent");
      if(!container) return;

      var links = loadLinks();
      var names = loadNames();
      var count = Math.max(1, filledCount(links));

      var slotsHtml = "";
      for(var i = 0; i < count; i++){
        slotsHtml += linkSlotHtml(i, links[i], names[i], count);
      }

      // Заголовок стоит вне прокручиваемой области и не двигается
      container.innerHTML =
        '<div class="workbooks-tab">' +
          '<h3 class="common-tab-title">Извлечение информации из графиков</h3>' +
          '<div class="workbooks-scroll" id="workbooksScroll">' +
            '<div class="settings-content-bottom">' +
              '<div class="s89-year-row">' +
                '<label for="workbooksYearInput">Год начала отсчёта:</label>' +
                '<input type="number" id="workbooksYearInput" class="s89-year-input" value="' + loadStartYear() + '">' +
              '</div>' +
              '<div class="workbooks-files-grid workbooks-files-list" id="workbooksList">' + slotsHtml + '</div>' +
              '<button type="button" class="workbooks-add-row" id="workbooksAddBtn">' +
                '<span class="workbooks-add-plus" aria-hidden="true">+</span>' +
                '<span>Добавить еще документ</span>' +
              '</button>' +
              '<div class="workbooks-actions-row workbooks-float-row">' +
                '<button type="button" class="mdeditor-fab-btn" id="workbooksInfoBtn" title="Информация" aria-label="Информация">' + INFO_ICON_SVG + '</button>' +
                '<button type="button" class="mdeditor-fab-btn" id="workbooksExportBtn" title="Экспорт" aria-label="Экспорт">' + EXPORT_ICON_SVG + '</button>' +
                '<button type="button" class="mdeditor-fab-btn" id="workbooksImportBtn" title="Импорт" aria-label="Импорт">' + IMPORT_ICON_SVG + '</button>' +
                '<input type="file" id="workbooksImportInput" style="display:none;">' +
                '<button type="button" id="workbooksShareBtn" class="mdeditor-fab-btn" title="Поделиться" aria-label="Поделиться" disabled>' + SHARE_ICON_SVG + '</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>';

      var yearInput = document.getElementById("workbooksYearInput");
      if(yearInput) yearInput.addEventListener("change", function(){
        var n = parseInt(yearInput.value, 10);
        if(isFinite(n) && n > 2000 && n !== loadStartYear()){ saveStartYear(n); autoUpdate(); }
      });

      for(var j = 0; j < count; j++) bindSlot(j);
      updateAddRow();
      document.getElementById("workbooksAddBtn").addEventListener("click", addSlot);
      document.getElementById("workbooksInfoBtn").addEventListener("click", renderInfoScreen);

      document.getElementById("workbooksExportBtn").addEventListener("click", exportData);
      var importInput = document.getElementById("workbooksImportInput");
      document.getElementById("workbooksImportBtn").addEventListener("click", function(){ importInput.click(); });
      importInput.addEventListener("change", function(){
        var f = importInput.files && importInput.files[0];
        importInput.value = "";
        if(f) importFile(f);
      });

      document.getElementById("workbooksShareBtn").addEventListener("click", shareTable);

      refreshRunButtons(); // загрузка могла быть запущена раньше
      if(scrollTop) document.getElementById("workbooksScroll").scrollTop = scrollTop;
    }

    // После слияния с облаком (rerenderAllFromState в my.js): порядок слотов или ссылки могли прийти с другого устройства.
    // Если вкладка сейчас открыта и поле ссылки не редактируется — перерисовываем её из свежего state.
    function refreshFromState(){
      var tab = document.querySelector("#settingsTabContent .workbooks-tab");
      if(!tab) return;
      var editing = false;
      Array.prototype.forEach.call(tab.querySelectorAll(".workbooks-link-inline-input"), function(inp){
        if(inp.style.display !== "none") editing = true;
      });
      if(editing) return;
      var store = loadStore();
      var changed = false;
      for(var i = 0; i < MAX_LINKS; i++){
        var inp2 = document.getElementById("workbooksLinkInput" + i);
        if((inp2 ? inp2.value : "") !== store.l[i]){ changed = true; break; }
      }
      if(!changed) return;
      var scroller = document.getElementById("workbooksScroll");
      renderSettingsTabWorkbooks(scroller ? scroller.scrollTop : 0);
    }

    return {
      renderSettingsTabWorkbooks: renderSettingsTabWorkbooks,
      renderSettingsTabSpeakers: renderSettingsTabSpeakers,
      refreshFromState: refreshFromState
    };
  }

  global.initWorkbooksModule = initWorkbooksModule;
})(typeof window !== "undefined" ? window : this);
