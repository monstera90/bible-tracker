/* ===========================================================================
   today.js
   Версия: 2.0 (05.12) — карта дней «Мой дневник» убрана с экрана: теперь она один из пунктов единого экрана карт (mapsnav.js, выпадающий список
   в заголовке: привычки, «Карта настроений», «Мой дневник», «Карта дней года»). На экране — только карточки, сеткой и ровно того же размера, что
   все карточки приложения (колонки и ширину считает itemcards.js `applySizeTo`, как для вкладки «Карточки предметов»). Откат: today.js 1.0.
   Экран «Сегодня» (вкладка set2s_20, кнопка settingsTabSet2Btn20; нижний язычок, по умолчанию второй слева).
   Вверху заголовок с сегодняшним числом («Сегодня, 25 июля»). Карточки:
     1) «Мой дневник» — нажатие открывает заметку на сегодняшний день (есть — открывается, нет — создаётся; то же, что скан её QR-кода);
     2) «ИПКД» — нажатие открывает вкладку ИПКД. Карточка появляется ТОЛЬКО если публикация ИПКД загружена на устройство; пока её нет, на экране
        нет ни карточки, ни пустого места, ни подсказки — как будто её не существует. Наличие проверяется при каждой отрисовке экрана
        (загрузили публикацию на вкладке ИПКД — вернулись на «Сегодня» — карточка уже здесь).
   Точка входа — window.TodayTab.render(api); my.js зовёт её из switchSettingsTab (renderSettingsTabToday). api:
     cardNode() — лицо карточки «Мой дневник»; run() — нажатие на неё;
     ipkdAvailable() — Promise<boolean>: публикация ИПКД есть на устройстве; ipkdCardNode() — лицо карточки «ИПКД»; openIpkd() — открыть вкладку ИПКД;
     applySize(el) — выставить колонки и ширину карточки для сетки el.
   Число в заголовке обновляется при смене суток (раз в минуту и при возврате в приложение).
   Стили вставляет сам модуль; без flex-gap и inset (старый WebView Android 5.0).
   =========================================================================== */
(function(){
  "use strict";

  var GRID_ID = "todayCardsGrid";
  var STYLE_ID = "todayTabStyle";
  var MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

  var api = null;
  var shownDay = "";
  var busyUntil = 0;
  var watching = false;
  var renderToken = 0; // ответ проверки ИПКД от устаревшей отрисовки игнорируется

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
      ".today-cards-tab .item-cards-grid{padding-top:10px;}";
    document.head.appendChild(st);
  }
  function grid(){ return document.getElementById(GRID_ID); }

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
  }
  function addCard(node, onTap){
    var g = grid();
    if(!g || !node) return;
    node.addEventListener("click", guarded(onTap));
    g.appendChild(node);
    relayout();
  }

  // смена суток при открытом экране: число в заголовке и число на карточке «ИПКД»
  function checkDay(){
    if(!api || !grid() || dayKey() === shownDay) return;
    render(api);
  }
  function watch(){
    if(watching) return;
    watching = true;
    setInterval(checkDay, 60000);
    document.addEventListener("visibilitychange", function(){
      if(document.visibilityState === "visible") checkDay();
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
    // обёртка и сетка — те же классы, что у вкладки «Карточки предметов»: поля и ширина карточки совпадают
    c.innerHTML =
      '<h3 class="common-tab-title" id="todayTitle"></h3>' +
      '<div class="mdeditor-tab item-cards-tab today-cards-tab"><div class="item-cards-grid" id="' + GRID_ID + '"></div></div>';
    document.getElementById("todayTitle").textContent = titleText();

    addCard(api.cardNode(), function(){ api.run(); });

    // «ИПКД» — только если публикация загружена; до ответа проверки на экране ничего про неё нет
    var p = null;
    try{ p = api.ipkdAvailable && api.ipkdAvailable(); }catch(e){ p = null; }
    if(p && typeof p.then === "function"){
      p.then(function(has){
        if(token !== renderToken || !has || !grid()) return;
        addCard(api.ipkdCardNode(), function(){ api.openIpkd(); });
      }, function(){});
    }
    // окно в первом кадре после смены вкладки может быть ещё без размера: пересчитываем колонки ещё раз, когда оно получит ширину
    if(window.requestAnimationFrame) requestAnimationFrame(relayout);
    setTimeout(relayout, 150);
    watch();
  }

  window.addEventListener("resize", function(){ relayout(); });

  window.TodayTab = { render: render };
})();
