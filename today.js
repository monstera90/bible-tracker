/* ===========================================================================
   today.js
   Версия: 1.0 (04.12)
   Экран «Сегодня» (вкладка set2s_20, кнопка settingsTabSet2Btn20; боковой ряд «Активности», самая верхняя вкладка ряда).
   Вверху заголовок с сегодняшним числом («Сегодня, 25 июля»). Слева — карточка «Мой дневник», такая же, как в виджете:
   нажатие открывает заметку на сегодняшний день (есть — открывается, нет — создаётся; то же, что скан её QR-кода).
   Справа — календарь: та же карта дней, что у схемы заметок «Мой дневник» во вкладке «QR-коды» и по тем же правилам
   (365 дней, неделя в строке Пн…Вс, закрашены дни с заметкой дня цветом карточки, сегодня обведён, лента прокручена к
   текущей неделе; нажатие на закрашенный день открывает заметку этого дня). Карта и карточка берутся у itemcards.js
   (`ItemCards.todayCardNode / todayRun / todayMapBuild`), поэтому правила дневника не дублируются.
   Точка входа — window.TodayTab.render(api); my.js зовёт её из switchSettingsTab (renderSettingsTabToday). api:
     cardNode() — лицо карточки; run() — нажатие на карточку; mapBuild() — {html, loaded}; openNote(id) — открыть заметку
     дня (true — открыта; false — такой заметки уже нет, карта перерисуется).
   «Назад» из заметки возвращает на этот экран: переход на вкладку заметок — шаг истории (my.js, switchSettingsTab).
   Число в заголовке и карта обновляются при смене суток (раз в минуту и при возврате в приложение).
   Стили вставляет сам модуль; без flex-gap, grid и inset (старый WebView Android 5.0).
   =========================================================================== */
(function(){
  "use strict";

  var ROOT_ID = "todayTabRoot";
  var STYLE_ID = "todayTabStyle";
  var MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  var CARD_MAX_W = 220; // карточка не крупнее этого (px): на планшете и в ландшафте она не раздувается
  var MAP_TRIES = 25;   // заметки на холодном старте грузятся не сразу: карту перерисовываем, пока они не пришли (~7 с)

  var api = null;
  var shownDay = "";
  var mapTries = 0;
  var mapTimer = null;
  var busyUntil = 0;
  var watching = false;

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
      ".today-body{display:flex;flex-direction:row;align-items:stretch;flex:1 1 auto;min-height:0;margin-top:10px;}" +
      ".today-card-col{flex:0 0 38%;max-width:38%;box-sizing:border-box;min-width:0;padding:2px 8px 12px 0;overflow-x:hidden;overflow-y:auto;scrollbar-width:none;-ms-overflow-style:none;-webkit-overflow-scrolling:touch;}" +
      ".today-card-col::-webkit-scrollbar{display:none;width:0;height:0;}" +
      ".today-card-wrap{width:100%;max-width:" + CARD_MAX_W + "px;}" +
      ".today-card-wrap .item-card:active{filter:brightness(.94);}" +
      ".today-map-col{flex:1 1 0;min-width:0;display:flex;flex-direction:column;min-height:0;}" +
      ".today-map-col .year-grid-v-scroll{flex:1 1 auto;}";
    document.head.appendChild(st);
  }
  function root(){ return document.getElementById(ROOT_ID); }

  // --- карточка: размер считается от ширины колонки (все размеры лица в components.css — от --item-card-w) ---
  function fitCard(tries){
    var wrap = document.getElementById("todayCardWrap");
    if(!wrap) return;
    var w = wrap.clientWidth;
    if(w > 0) wrap.style.setProperty("--item-card-w", w + "px");
    else if((tries || 0) < 30) setTimeout(function(){ fitCard((tries || 0) + 1); }, 50); // окно ещё без размера (первый кадр после смены вкладки)
  }

  // --- карта: сразу к текущей неделе (внизу); как у карты в «QR-кодах», повторяем, пока лента не получила размер ---
  function scrollToBottom(sc){
    var n = 0;
    function go(){
      if(!sc || !document.body.contains(sc)) return;
      sc.scrollTop = sc.scrollHeight;
      var max = sc.scrollHeight - sc.clientHeight;
      if((max <= 1 || sc.scrollTop < max - 1) && n++ < 30) setTimeout(go, 50);
    }
    requestAnimationFrame(go);
  }
  function fillMap(){
    var sc = document.getElementById("todayMapScroll");
    if(!sc || !api) return;
    var built = api.mapBuild();
    sc.innerHTML = built.html;
    scrollToBottom(sc);
    if(mapTimer){ clearTimeout(mapTimer); mapTimer = null; }
    if(!built.loaded && mapTries++ < MAP_TRIES) mapTimer = setTimeout(fillMap, 300);
  }

  function onCardTap(){
    var now = Date.now();
    if(now < busyUntil) return; // двойное нажатие не должно дважды открывать заметку
    busyUntil = now + 800;
    try{ api.run(); }catch(e){}
  }
  function onMapTap(ev){
    var cell = ev.target && ev.target.closest ? ev.target.closest(".year-grid-v-cell") : null;
    var noteId = cell && cell.getAttribute("data-note");
    if(!noteId) return;
    var opened = false;
    try{ opened = !!api.openNote(noteId); }catch(e){}
    if(!opened) fillMap(); // заметку успели удалить — карта обновляется
  }

  // смена суток при открытом экране: число в заголовке и «сегодня» на карте
  function checkDay(){
    if(!api || !root() || dayKey() === shownDay) return;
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
    if(mapTimer){ clearTimeout(mapTimer); mapTimer = null; }
    if(!api){
      c.innerHTML =
        '<h3 class="common-tab-title">Сегодня</h3>' +
        '<div class="mood-diagram-empty">Экран «Сегодня» сейчас недоступен.</div>';
      return;
    }
    shownDay = dayKey();
    mapTries = 0;
    c.innerHTML =
      '<h3 class="common-tab-title" id="todayTitle"></h3>' +
      '<div id="' + ROOT_ID + '" class="today-body">' +
        '<div class="today-card-col"><div class="today-card-wrap" id="todayCardWrap"></div></div>' +
        '<div class="today-map-col"><div class="year-grid-v-scroll" id="todayMapScroll"></div></div>' +
      '</div>';
    document.getElementById("todayTitle").textContent = titleText();
    var wrap = document.getElementById("todayCardWrap");
    var card = api.cardNode();
    if(card){
      card.addEventListener("click", onCardTap);
      wrap.appendChild(card);
    }
    fitCard(0);
    document.getElementById("todayMapScroll").addEventListener("click", onMapTap);
    fillMap();
    watch();
  }

  window.addEventListener("resize", function(){ fitCard(0); });

  window.TodayTab = { render: render };
})();
