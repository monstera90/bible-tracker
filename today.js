/* ===========================================================================
   today.js
   Версия: 3.3 (05.12) — карточка ИПКД: размер шрифта берётся не от задач (`--task-font-size`), а от размера текста области чтения — общей переменной `--mdeditor-font-size` («Аа», как в ридере книг и в заметках; запасное значение 15.5px, как у них); текст карточки — курсивом. Число строк в карточке по-прежнему считает fitIpkd по фактической высоте строки, поэтому при другом размере шрифта обрезка пересчитывается сама (экран перерисовывается при каждом заходе на «Сегодня»). Откат: today.js 3.2.
   Версия: 3.2 (05.12) — карточка ИПКД: убрана цветная полоса слева; карточка на всю ширину экрана (одна на строку при любой ширине, пропорции как у свёрнутой задачи сохранены: высота = ширина / --tc-ratio); колонка календаря на сегодня начинается сразу под ней (карточка стоит в `.today-cards-tab` ПЕРЕД колонкой), карточки и блок «Автоматизации» по-прежнему обтекают колонку. Откат: today.js 3.1.
   Версия: 3.1 (05.12) — карточка ИПКД теперь в стиле свёрнутой задачи (тот же размер, рамка, цветная полоса слева, шрифт задач): стоит сразу под заголовком с датой, над карточками, без надписи «ИПКД»; показывает абзац, который идёт сразу за датой на том месте, куда открывается ИПКД (текст отдаёт my.js: `api.ipkdPreview`). Нажатие открывает ИПКД, как раньше. Нет публикации или текста — карточки нет совсем. Откат: today.js 3.0.
   Версия: 3.0 (05.12) — структурная правка: под карточками блок «Автоматизации» — что приложение делает само СЕГОДНЯ, по времени, одной строкой на событие: прошедшее — «Был отправлен «Привет» всем агентам», будущее (серым, как «предстоящее» на вкладке «События») — «Будет отправлен «Привет» всем агентам». Без технических подробностей (таймеры, ключи, повторы) — они остаются на вкладке «События». Сейчас два источника: «Привет» по расписанию (мост `claudeHelloSchedGet`: время на сегодня, поле `added` — когда время добавлено, `last`/`run` — итог) и задачи, отправляемые агентам по часам (`api.agentTasksToday`: запланированные, ждущие агента, отправленные). Нет ни одной строки — блока нет. Блок обновляется раз в 20 секунд и при возврате в приложение. Новый источник — функция в массиве `SOURCES`. Откат: today.js 2.1.
   Версия: 2.1 (05.12) — справа на экране «Сегодня» тонкая полоска календаря на сегодня — та же колонка дня, что в сегодняшней заметке (calendar.js `mountDayColumn`, стили `.cal-daycol` в components.css): float справа у края окна, карточки её обтекают, сетка пересчитывает колонки под оставшуюся ширину; нет ни одного нескрытого мероприятия — полоски нет, карточки на всю ширину. Откат: today.js 2.0.
   Версия: 2.0 (05.12) — карта дней «Мой дневник» убрана с экрана: теперь она один из пунктов единого экрана карт (mapsnav.js, выпадающий список
   в заголовке: привычки, «Карта настроений», «Мой дневник», «Карта дней года»). На экране — только карточки, сеткой и ровно того же размера, что
   все карточки приложения (колонки и ширину считает itemcards.js `applySizeTo`, как для вкладки «Карточки предметов»). Откат: today.js 1.0.
   Экран «Сегодня» (вкладка set2s_20, кнопка settingsTabSet2Btn20; нижний язычок, по умолчанию второй слева).
   Вверху заголовок с сегодняшним числом («Сегодня, 25 июля»). Карточки:
     1) «Мой дневник» — нажатие открывает заметку на сегодняшний день (есть — открывается, нет — создаётся; то же, что скан её QR-кода);
     2) ИПКД — карточка в стиле свёрнутой задачи сразу под заголовком (выше карточек), без надписи: в ней текст, с которого открывается сегодняшний день
        в ИПКД; нажатие открывает вкладку ИПКД. Карточка появляется ТОЛЬКО если публикация ИПКД загружена на устройство и текст нашёлся; пока этого нет, на
        экране нет ни карточки, ни пустого места, ни подсказки — как будто её не существует. Проверяется при каждой отрисовке экрана
        (загрузили публикацию на вкладке ИПКД — вернулись на «Сегодня» — карточка уже здесь).
   Точка входа — window.TodayTab.render(api); my.js зовёт её из switchSettingsTab (renderSettingsTabToday). api:
     cardNode() — лицо карточки «Мой дневник»; run() — нажатие на неё;
     ipkdPreview() — Promise<string>: текст карточки ИПКД; "" — публикации нет или текст не нашёлся (карточки нет); openIpkd() — открыть вкладку ИПКД;
     applySize(el) — выставить колонки и ширину карточки для сетки el.
     agentTasksToday() — задачи агентам «по часам» на сегодня: [{at, label, state: "planned" | "waiting" | "sent" | "skip", n}] (необязательно).
   Число в заголовке обновляется при смене суток (раз в минуту и при возврате в приложение).
   Стили вставляет сам модуль; без flex-gap и inset (старый WebView Android 5.0).
   =========================================================================== */
(function(){
  "use strict";

  var GRID_ID = "todayCardsGrid";
  var IPKD_ID = "todayIpkdCard";
  var STYLE_ID = "todayTabStyle";
  var MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

  var api = null;
  var shownDay = "";
  var busyUntil = 0;
  var watching = false;
  var renderToken = 0; // ответ проверки ИПКД от устаревшей отрисовки игнорируется
  var dayCol = null;   // колонка календаря на сегодня (calendar.js mountDayColumn), живёт до следующей отрисовки экрана

  function dayKey(){
    var d = new Date();
    return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate();
  }
  function titleText(){
    var d = new Date();
    return "Сегодня, " + d.getDate() + " " + MONTHS[d.getMonth()];
  }
  function ensureStyle(){
    if(document.getElementById(STYLE_ID)) return;
    var st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent =
      ".today-cards-tab .item-card:active{filter:brightness(.94);}" +
      // карточка ИПКД — вид свёрнутой задачи (modals.css, блок «КАРТОЧКА ЗАДАЧИ»: те же переменные --tc-*, рамка, скругление, шрифт задач), но без цветной
      // полосы слева; ширина — вся строка (колонка календаря стоит под ней), высота — ширина / --tc-ratio (ставит fitIpkd: aspect-ratio есть не везде)
      ".today-ipkd-row{overflow:hidden;padding:6px 0 6px;}" +
      ".today-ipkd-card{position:relative;box-sizing:border-box;width:100%;overflow:hidden;background:var(--parchment);border:2px solid var(--tc-line,#e9e0f1);border-radius:14px;cursor:pointer;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;font-family:\"Palatino Linotype\",Georgia,serif;font-size:var(--mdeditor-font-size,15.5px);font-style:italic;line-height:1.5;color:var(--ink);}" +
      ".today-ipkd-card:active{filter:brightness(.96);}" +
      ".today-ipkd-text{box-sizing:border-box;margin:0;padding:5px var(--tc-pad-r,14px) 0 var(--tc-pad-r,14px);overflow:hidden;word-break:break-word;display:-webkit-box;-webkit-box-orient:vertical;}" +
      ".today-cards-tab.today-has-ipkd .item-cards-grid{padding-top:2px;}" +
      ".today-cards-tab .item-cards-grid{padding-top:10px;}" +
      // блок «Автоматизации» под карточками: свой отступ вместо нижнего зазора сетки; без колонки дня зазор под нижний ряд кнопок — тут,
      // с колонкой его даёт ::after обёртки (components.css)
      ".today-cards-tab.today-has-auto .item-cards-grid{padding-bottom:6px;}" +
      ".today-auto{overflow:hidden;padding:0;}" +
      ".today-cards-tab:not(.daycal-on) .today-auto{padding-bottom:44px;}";
    document.head.appendChild(st);
  }
  function grid(){ return document.getElementById(GRID_ID); }

  function unmountDayCol(){
    if(dayCol){ try{ dayCol.destroy(); }catch(e){} dayCol = null; }
  }
  // календарь на сегодня — тонкая колонка у правого края, как в сегодняшней заметке; host — обёртка карточек (`.today-cards-tab`)
  function mountDayCol(host){
    unmountDayCol();
    var CT = window.CalendarTab;
    if(!host || !CT || !CT.mountDayColumn) return;
    try{
      // onLayout: колонка появилась/исчезла (мероприятие закончилось) — сетка карточек пересчитывает колонки под новую ширину
      dayCol = CT.mountDayColumn(host, { day: Date.now(), onLayout: function(){ relayout(); } });
    }catch(e){ dayCol = null; }
  }

  // ---------------------------------------------------------------- блок «Автоматизации»
  // Каждый источник — функция (day, now) → [{at, text, up}]: at — время события (мс), text — фраза целиком, up — событие ещё впереди или не закончено
  // (серым). day = {y, mo, d, wd (ПН = 0), start, end}. Источник не должен кидать исключение; сбой одного не прячет остальные.
  var AUTO_ID = "todayAutoBox";

  function p2(n){ return (n < 10 ? "0" : "") + n; }
  function hhmm(ts){ var d = new Date(ts); return p2(d.getHours()) + ":" + p2(d.getMinutes()); }
  function dayInfo(){
    var d = new Date();
    return {
      y: d.getFullYear(), mo: d.getMonth(), d: d.getDate(), wd: (d.getDay() + 6) % 7,
      start: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
      end: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
    };
  }
  function esc(t){
    return String(t == null ? "" : t).replace(/[&<>"']/g, function(ch){
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  // «Привет» всем агентам по расписанию (оболочка, AgentHelloSchedule): время на сегодня и итог. Нет моста (браузер, старая оболочка) — источника нет.
  function helloItems(day, now){
    var b = window.LifeTrackerNative, out = [], o = null;
    if(!b || typeof b.claudeHelloSchedGet !== "function") return out;
    try{ o = JSON.parse(b.claudeHelloSchedGet() || "{}"); }catch(e){ o = null; }
    if(!o || !Array.isArray(o.days) || o.days.length !== 7 || !Array.isArray(o.days[day.wd])) return out;
    var times = o.days[day.wd];
    var added = (Array.isArray(o.added) && Array.isArray(o.added[day.wd])) ? o.added[day.wd] : null; // у старой оболочки поля нет
    times.forEach(function(m, j){
      m = Math.floor(Number(m));
      if(!(m >= 0 && m <= 1439)) return;
      var t = new Date(day.y, day.mo, day.d, Math.floor(m / 60), m % 60).getTime();
      if(t > now){ out.push({ at: t, text: "Будет отправлен «Привет» всем агентам", up: true }); return; }
      var addedAt = added ? Number(added[j]) || 0 : 0;
      if(addedAt && t <= addedAt) return; // время поставили уже после него — оболочка его не отправляла
      var run = o.run, last = o.last, text;
      if(run && Number(run.slot) === t){
        text = "Отправляется «Привет» всем агентам";
      }else if(last && Number(last.slot) === t){
        var bad = Array.isArray(last.bad) ? last.bad.length : 0, ok = Array.isArray(last.ok) ? last.ok.length : 0;
        if(last.closed || (!ok && bad)) text = "«Привет» не был отправлен агентам";
        else if(bad) text = "«Привет» был отправлен не всем агентам";
        else if(!ok) text = "«Привет» не был отправлен: агентов нет";
        else text = "Был отправлен «Привет» всем агентам";
      }else if(now - t < 120000){
        text = "Отправляется «Привет» всем агентам"; // срок только что наступил, оболочка ещё не начала запуск
      }else{
        text = "Был отправлен «Привет» всем агентам";
      }
      out.push({ at: t, text: text, up: false });
    });
    return out;
  }

  // задачи, отправляемые агентам по часам (my.js, agentTasksToday)
  function taskItems(day, now){
    var out = [], arr = [];
    try{ arr = (api && typeof api.agentTasksToday === "function" && api.agentTasksToday()) || []; }catch(e){ arr = []; }
    arr.forEach(function(x){
      if(!x || !(Number(x.at) > 0)) return;
      var q = "«" + (x.label || "без названия") + "»", text, up = false;
      if(x.state === "planned"){ text = "Будет отправлена агенту задача " + q; up = true; }
      else if(x.state === "waiting"){ text = "Задача " + q + " ждёт свободного агента"; up = true; }
      else if(x.state === "sent"){ text = "Была отправлена агенту" + (x.n > 0 ? " Claude " + x.n : "") + " задача " + q; }
      else text = "Задача " + q + " не была отправлена агенту";
      out.push({ at: Number(x.at), text: text, up: up });
    });
    return out;
  }

  var SOURCES = [helloItems, taskItems];

  function collectAuto(){
    var day = dayInfo(), now = Date.now(), all = [];
    SOURCES.forEach(function(src){
      try{ all = all.concat(src(day, now) || []); }catch(e){}
    });
    all.sort(function(a, b){ return a.at - b.at; });
    return all;
  }
  // блок под сеткой карточек; пусто — блока нет (как у карточки «ИПКД»: ни заголовка, ни пустого места)
  function paintAuto(){
    var g = grid();
    if(!g || !g.parentNode) return;
    var host = g.parentNode, box = document.getElementById(AUTO_ID);
    var items = collectAuto();
    if(!items.length){
      if(box && box.parentNode){
        box.parentNode.removeChild(box);
        host.className = host.className.replace(/\s*today-has-auto\b/g, "");
        relayout();
      }
      return;
    }
    var html = '<div class="event-day">Автоматизации</div>';
    items.forEach(function(it){
      html += '<div class="event-row' + (it.up ? ' event-row-upcoming' : '') + '"><span class="event-time">' + hhmm(it.at) + '</span> ' + esc(it.text) + '</div>';
    });
    var fresh = !box;
    if(fresh){
      box = document.createElement("div");
      box.id = AUTO_ID;
      box.className = "event-center today-auto";
      host.appendChild(box);
    }
    if(box.innerHTML !== html) box.innerHTML = html;
    if(host.className.indexOf("today-has-auto") < 0) host.className += " today-has-auto";
    if(fresh) relayout();
  }

  // нажатие на карточку; двойное нажатие не должно дважды открывать заметку/вкладку
  function guarded(fn){
    return function(){
      var now = Date.now();
      if(now < busyUntil) return;
      busyUntil = now + 800;
      try{ fn(); }catch(e){}
    };
  }
  function relayout(){
    var g = grid();
    if(g && api && api.applySize) api.applySize(g);
    fitIpkd();
  }
  // высота карточки ИПКД = ширина / --tc-ratio (как у свёрнутой задачи) и число строк текста, которое в неё влезает (остальное обрезается)
  function fitIpkd(){
    var card = document.getElementById(IPKD_ID), text = card && card.querySelector(".today-ipkd-text");
    if(!card || !text) return;
    var w = card.offsetWidth;
    if(!(w > 0)) return;
    var ratio = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue("--tc-ratio")) || 2.113;
    card.style.height = Math.round(w / ratio) + "px";
    var cs = window.getComputedStyle(text);
    var lh = parseFloat(cs.lineHeight);
    if(!(lh > 0)) lh = (parseFloat(cs.fontSize) || 14) * 1.5;
    var lines = Math.max(1, Math.floor((card.clientHeight - 5 - 8) / lh));
    text.style.webkitLineClamp = String(lines);
    text.style.maxHeight = (lines * lh + 5) + "px";
  }
  // карточка ИПКД — отдельной строкой на всю ширину сразу под заголовком, выше колонки календаря и сетки карточек
  function addIpkdRow(text, onTap){
    var g = grid();
    if(!g || !g.parentNode || !text) return;
    var old = document.getElementById(IPKD_ID + "Row");
    if(old && old.parentNode) old.parentNode.removeChild(old);
    var row = document.createElement("div");
    row.className = "today-ipkd-row";
    row.id = IPKD_ID + "Row";
    row.innerHTML = '<div class="today-ipkd-card" id="' + IPKD_ID + '"><div class="today-ipkd-text"></div></div>';
    row.querySelector(".today-ipkd-text").textContent = text;
    row.firstChild.addEventListener("click", guarded(onTap));
    // первым в обёртке — выше колонки календаря (она float:right и вставлена первой), поэтому карточка на всю ширину, а колонка начинается под ней
    g.parentNode.insertBefore(row, g.parentNode.firstChild);
    if(g.parentNode.className.indexOf("today-has-ipkd") < 0) g.parentNode.className += " today-has-ipkd";
    relayout();
  }
  function addCard(node, onTap){
    var g = grid();
    if(!g || !node) return;
    node.addEventListener("click", guarded(onTap));
    g.appendChild(node);
    relayout();
  }

  // смена суток при открытом экране: число в заголовке и текст карточки ИПКД (блок «Автоматизации» перерисовывается в watch)
  function checkDay(){
    if(!api || !grid() || dayKey() === shownDay) return;
    render(api);
  }
  function watch(){
    if(watching) return;
    watching = true;
    // раз в 20 секунд: смена суток (число в заголовке) и блок «Автоматизации» (будущее становится прошедшим)
    setInterval(function(){ checkDay(); paintAuto(); }, 20000);
    document.addEventListener("visibilitychange", function(){
      if(document.visibilityState === "visible"){ checkDay(); paintAuto(); }
    });
  }

  function render(a){
    var c = document.getElementById("settingsTabContent");
    if(!c) return;
    if(a) api = a;
    ensureStyle();
    var token = ++renderToken;
    if(!api){
      c.innerHTML =
        '<h3 class="common-tab-title">Сегодня</h3>' +
        '<div class="mood-diagram-empty">Экран «Сегодня» сейчас недоступен.</div>';
      return;
    }
    shownDay = dayKey();
    unmountDayCol();
    // обёртка и сетка — те же классы, что у вкладки «Карточки предметов»: поля и ширина карточки совпадают
    c.innerHTML =
      '<h3 class="common-tab-title" id="todayTitle"></h3>' +
      '<div class="mdeditor-tab item-cards-tab today-cards-tab"><div class="item-cards-grid" id="' + GRID_ID + '"></div></div>';
    document.getElementById("todayTitle").textContent = titleText();
    mountDayCol(c.querySelector(".today-cards-tab"));

    addCard(api.cardNode(), function(){ api.run(); });

    // ИПКД — только если публикация загружена и текст нашёлся; до ответа на экране ничего про неё нет
    var p = null;
    try{ p = api.ipkdPreview && api.ipkdPreview(); }catch(e){ p = null; }
    if(p && typeof p.then === "function"){
      p.then(function(text){
        if(token !== renderToken || !text || !grid()) return;
        addIpkdRow(String(text), function(){ api.openIpkd(); });
      }, function(){});
    }
    paintAuto();
    // окно в первом кадре после смены вкладки может быть ещё без размера: пересчитываем колонки ещё раз, когда оно получит ширину
    if(window.requestAnimationFrame) requestAnimationFrame(relayout);
    setTimeout(relayout, 150);
    watch();
  }

  window.addEventListener("resize", function(){ relayout(); });

  window.TodayTab = { render: render };
})();
