/* magicbutton.js
   Версия: 2.1 (02.12) — невидимая «magic-button» в правом нижнем углу экрана: пока палец удерживается в углу, над каждой кнопкой нижнего ряда (кнопки с названиями — title/aria-label) показывается чёрная надпись с её названием и белой окантовкой; отпустили — надписи исчезают. Надписи повёрнуты на 90° (читаются сверху вниз), конец надписи упирается в свою кнопку. Область нажатия уменьшена с 60 до 36 px. Откат: magicbutton.js 2.0.

   Как это устроено
   - Кнопка — прозрачный квадрат ZONE_SIZE×ZONE_SIZE в самом углу экрана (position:fixed; right:0; bottom:0), создаётся этим файлом; в index.html только строка <script>. Стоит поверх плавающего язычка-«шестерёнки» (#settingsGearBtn), который живёт в том же углу.
   - Короткое нажатие (короче HOLD_MS) кнопка передаёт язычку-«шестерёнке» (fab.click()) — всё, что делало нажатие в углу раньше, работает как работало.
   - Удержание дольше HOLD_MS — показываются надписи. Нажатие, закончившее удержание, язычку не передаётся. Если окно настроек закрыто или на экране нет ни одной кнопки нижнего ряда, показывать нечего — удержание считается обычным нажатием.
   - Какие кнопки подписываются: кнопки нижнего ряда окна — дети .mdeditor-fab-row и обёртки кнопок вкладок задач (те же, что двигает ползунок ряда, initFabRowSlider в my.js), которые сейчас на экране. Язычки (#settingsTabs, #settingsTabsGear) не подписываются. Текст — title кнопки (запасной вариант — aria-label); у обёртки — title/aria-label первой кнопки внутри. Положение берётся с экрана в момент удержания, поэтому смена вкладки и сдвиг ряда подхватываются сами. Кнопки, ушедшие за край экрана, не подписываются.
   - В режиме чтения/полного экрана шестерёнка спрятана, а нижний ряд кнопок стоит у самого угла: невидимая кнопка в этом режиме не перехватывает нажатия (pointer-events:none), иначе она закрывала бы кнопку в углу.
   - Внешний вид — константы и CSS в начале файла (HOLD_MS, ZONE_SIZE, GAP, FONT_PX, OUTLINE_PX, правило .lt-magic-label > span). Окантовка — жёсткая белая тень по кругу (text-shadow без размытия), работает и в старом WebView.
   - Только touch и мышь, без pointer events и без options-объекта в addEventListener (старый WebView, Android 5.0).
   Публично: window.MagicButton.{show, hide} (показать/спрятать надписи программно).
*/
(function(){
  "use strict";

  var HOLD_MS = 250;        // сколько держать палец, чтобы появились надписи (короче — обычное нажатие)
  var ZONE_SIZE = 36;       // px, сторона невидимой кнопки в углу
  var GAP = 6;              // px, зазор между концом надписи и верхом язычка
  var FONT_PX = 20;         // размер шрифта надписи
  var OUTLINE_PX = 2;       // px, толщина белой окантовки текста
  var MOVE_SLOP = 20;       // px, на сколько можно сдвинуть палец до появления надписей, чтобы это ещё было «нажатие»
  var BOX_ID = "settingsModalBox";           // окно настроек: в нём лежит нижний ряд кнопок
  // кнопки-обёртки вкладок задач (те же, что TASK_TARGETS_SEL у ползунка ряда в my.js)
  var TASK_TARGETS_SEL = ".task-add-fab, .task-fontsize-wrap, .task-iconsize-wrap, .task-format-wrap, " +
    ".task-fullscreen-wrap, .task-worktabset-wrap, .task-hide-linked-wrap, .task-joint-menu-wrap, .task-red-sort-wrap, " +
    ".task-info-wrap, .task-attach-wrap, .task-tag-wrap, .task-project-fab-link, .task-project-fab-home";
  var FAB_ID = "settingsGearBtn";            // язычок-«шестерёнка» в том же углу
  var OVERLAY_ID = "settingsModalOverlay";   // оверлей окна настроек (классы open, reading-mode-active)
  var ZONE_ID = "ltMagicBtn";
  var LAYER_ID = "ltMagicLabels";
  var STYLE_ID = "ltMagicStyle";

  var zone = null;
  var layer = null;

  // ---------- стили ----------
  // белая окантовка: жёсткие тени (без размытия) по кругу — вокруг каждой буквы получается сплошной контур
  function outlineShadow(){
    var d = OUTLINE_PX, e = Math.round(d * 0.7 * 10) / 10, out = [];
    var dirs = [[-d,0],[d,0],[0,-d],[0,d],[-e,-e],[e,-e],[-e,e],[e,e]];
    for(var i = 0; i < dirs.length; i++) out.push(dirs[i][0] + "px " + dirs[i][1] + "px 0 #fff");
    return out.join(",");
  }
  function addStyle(){
    if(document.getElementById(STYLE_ID)) return;
    var st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent =
      "#" + ZONE_ID + "{position:fixed;right:0;bottom:0;width:" + ZONE_SIZE + "px;height:" + ZONE_SIZE + "px;z-index:1002;" +
        "margin:0;padding:0;border:0;background:transparent;opacity:1;" +
        "touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;}" +
      "#" + LAYER_ID + "{position:fixed;left:0;top:0;width:0;height:0;z-index:1300;pointer-events:none;direction:ltr;}" +
      ".lt-magic-label{position:absolute;width:0;height:0;}" +
      // Надпись: правый край блока — в точке над кнопкой, блок уходит влево от неё, потом поворачивается на 90° вокруг этой точки —
      // текст идёт сверху вниз, его конец (правый край до поворота) остаётся у кнопки. Чёрный текст + белая окантовка.
      ".lt-magic-label > span{position:absolute;right:0;top:-14px;height:28px;white-space:nowrap;" +
        "font:700 " + FONT_PX + "px/28px 'Segoe UI',Tahoma,Roboto,Arial,sans-serif;color:#000;" +
        "text-shadow:" + outlineShadow() + ";" +
        "-webkit-transform-origin:100% 50%;transform-origin:100% 50%;" +
        "-webkit-transform:rotate(90deg);transform:rotate(90deg);}";
    (document.head || document.documentElement).appendChild(st);
  }

  // ---------- кнопки нижнего ряда ----------
  function shown(el){ return !!el && el.getClientRects().length > 0; }
  function cleanLabel(t){ return String(t || "").replace(/\s+/g, " ").trim(); }
  // сама кнопка элемента ряда: у обёртки задач — первая кнопка внутри
  function buttonOf(el){
    if(el.tagName === "BUTTON") return el;
    return el.querySelector(".mdeditor-fab-btn") || el.querySelector("button") || el;
  }
  function labelOf(el, btn){
    return cleanLabel(el.getAttribute("title") || el.getAttribute("aria-label") ||
      btn.getAttribute("title") || btn.getAttribute("aria-label"));
  }
  // кнопки нижнего ряда, которые сейчас на экране: [{ btn, label }]
  function rowButtons(){
    var box = document.getElementById(BOX_ID);
    if(!box) return [];
    var items = [], i, k, list = box.querySelectorAll(TASK_TARGETS_SEL);
    for(i = 0; i < list.length; i++){
      if(!list[i].closest(".mdeditor-fab-row")) items.push(list[i]);
    }
    var rows = box.querySelectorAll(".mdeditor-fab-row");
    for(i = 0; i < rows.length; i++){
      if(!shown(rows[i])) continue;
      for(k = 0; k < rows[i].children.length; k++) items.push(rows[i].children[k]);
    }
    var res = [], vw = window.innerWidth || document.documentElement.clientWidth;
    for(i = 0; i < items.length; i++){
      var el = items[i];
      if(!shown(el) || el.disabled) continue;
      var btn = buttonOf(el);
      var r = btn.getBoundingClientRect();
      if(r.width < 1 || r.height < 1 || r.right <= 0 || r.left >= vw) continue;
      var t = labelOf(el, btn);
      if(!t) continue;
      res.push({ btn: btn, label: t });
    }
    return res;
  }

  // ---------- надписи ----------
  function ensureLayer(){
    if(layer && layer.parentNode) return layer;
    layer = document.getElementById(LAYER_ID);
    if(!layer){
      layer = document.createElement("div");
      layer.id = LAYER_ID;
      layer.setAttribute("aria-hidden", "true");
      document.body.appendChild(layer);
    }
    return layer;
  }
  function hideLabels(){
    var l = document.getElementById(LAYER_ID);
    if(l) l.innerHTML = "";
  }
  // true — показали хотя бы одну надпись
  function showLabels(){
    var ov = document.getElementById(OVERLAY_ID);
    if(!ov || !ov.classList.contains("open")) return false;
    var btns = rowButtons();
    if(!btns.length) return false;
    var l = ensureLayer();
    l.innerHTML = "";
    var made = 0;
    for(var i = 0; i < btns.length; i++){
      var r = btns[i].btn.getBoundingClientRect();
      var box = document.createElement("div");
      box.className = "lt-magic-label";
      box.style.left = Math.round(r.left + r.width / 2) + "px";
      var topY = Math.round(r.top - GAP);
      box.style.top = topY + "px";
      var sp = document.createElement("span");
      sp.textContent = btns[i].label;
      box.appendChild(sp);
      l.appendChild(box);
      // длинное название не должно уходить за верх экрана: ужимаем шрифт под свободное место
      var avail = topY - 4, w = sp.offsetWidth;
      if(w > avail && avail > 0){
        sp.style.fontSize = Math.max(9, Math.floor(FONT_PX * avail / w)) + "px";
      }
      made++;
    }
    return made > 0;
  }

  // ---------- удержание ----------
  var S = { down: false, held: false, moved: false, timer: 0, src: "", id: null, x: 0, y: 0, lastTouchAt: 0 };

  function begin(x, y){
    S.down = true; S.held = false; S.moved = false; S.x = x; S.y = y;
    clearTimeout(S.timer);
    S.timer = setTimeout(function(){
      S.timer = 0;
      if(!S.down || S.moved) return;
      S.held = showLabels();
    }, HOLD_MS);
  }
  function move(x, y){
    if(!S.down || S.held || S.moved) return;
    if(Math.abs(x - S.x) > MOVE_SLOP || Math.abs(y - S.y) > MOVE_SLOP){
      S.moved = true;
      clearTimeout(S.timer); S.timer = 0;
    }
  }
  // cancelled — касание отменено системой (touchcancel, уход со страницы): ни нажатия, ни надписей
  function finish(cancelled){
    if(!S.down) return;
    var wasHeld = S.held, wasMoved = S.moved;
    S.down = false; S.held = false; S.moved = false; S.src = ""; S.id = null;
    clearTimeout(S.timer); S.timer = 0;
    hideLabels();
    if(wasHeld || wasMoved || cancelled) return;
    // короткое нажатие — язычку-«шестерёнке» под кнопкой (она в том же углу)
    var fab = document.getElementById(FAB_ID);
    if(!fab || fab.style.visibility === "hidden" || fab.style.pointerEvents === "none") return;
    try{ fab.click(); }catch(e){}
  }

  function touchById(list){
    for(var i = 0; i < list.length; i++){ if(list[i].identifier === S.id) return list[i]; }
    return null;
  }

  // в режиме чтения/полного экрана шестерёнка спрятана, а нижний ряд кнопок стоит у самого угла — кнопка не должна его закрывать
  function syncZone(){
    if(!zone) return;
    var ov = document.getElementById(OVERLAY_ID);
    var off = !!(ov && ov.classList.contains("open") && ov.classList.contains("reading-mode-active"));
    zone.style.pointerEvents = off ? "none" : "";
    if(off) finish(true);
  }

  function init(){
    if(zone || !document.body) return;
    addStyle();
    zone = document.createElement("div");
    zone.id = ZONE_ID;
    zone.setAttribute("aria-hidden", "true");
    document.body.appendChild(zone);
    var ovEl = document.getElementById(OVERLAY_ID);
    if(ovEl && typeof MutationObserver === "function"){
      try{ new MutationObserver(syncZone).observe(ovEl, { attributes: true, attributeFilter: ["class"] }); }catch(e){}
    }
    syncZone();

    zone.addEventListener("touchstart", function(ev){
      ev.preventDefault(); ev.stopPropagation(); // и браузерное долгое нажатие/выделение, и «эхо» мыши
      S.lastTouchAt = Date.now();
      if(S.down) return;
      var t = ev.changedTouches && ev.changedTouches[0];
      if(!t) return;
      S.src = "touch"; S.id = t.identifier;
      begin(t.clientX, t.clientY);
    });
    zone.addEventListener("touchmove", function(ev){
      ev.preventDefault();
      if(S.src !== "touch") return;
      var t = touchById(ev.changedTouches);
      if(t) move(t.clientX, t.clientY);
    });
    zone.addEventListener("touchend", function(ev){
      ev.preventDefault(); ev.stopPropagation();
      S.lastTouchAt = Date.now();
      if(S.src === "touch" && touchById(ev.changedTouches)) finish(false);
    });
    zone.addEventListener("touchcancel", function(ev){
      ev.stopPropagation();
      S.lastTouchAt = Date.now();
      if(S.src === "touch" && touchById(ev.changedTouches)) finish(true);
    });
    zone.addEventListener("contextmenu", function(ev){ ev.preventDefault(); });

    // мышь (компьютер, эмулятор)
    zone.addEventListener("mousedown", function(ev){
      if(ev.button !== 0 || Date.now() - S.lastTouchAt < 800) return;
      ev.preventDefault();
      if(S.down) return;
      S.src = "mouse";
      begin(ev.clientX, ev.clientY);
    });
    window.addEventListener("mousemove", function(ev){ if(S.src === "mouse") move(ev.clientX, ev.clientY); });
    window.addEventListener("mouseup", function(){ if(S.src === "mouse") finish(false); });

    // страница ушла на второй план — надписи не должны остаться висеть
    window.addEventListener("blur", function(){ finish(true); });
    document.addEventListener("visibilitychange", function(){ if(document.hidden) finish(true); });
  }

  window.MagicButton = { show: showLabels, hide: hideLabels };

  if(document.body) init();
  else document.addEventListener("DOMContentLoaded", init);
})();
