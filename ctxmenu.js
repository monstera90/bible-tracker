/* ===========================================================================
   ctxmenu.js
   Версия: 2.8 (21.12) — Windows: правая кнопка мыши (и клавиша «Меню») открывает круг у курсора вместо меню браузера; на тексте без выделения
   отмечается слово под курсором. На Android ничего не менялось. Откат: ctxmenu.js 2.7.
   Версия: 2.7 (16.12) — тост вверху экрана и вдвое короче (по умолчанию 0,95 с). Откат: ctxmenu.js 2.6.
   Версия: 2.6 (02.12) — «ножницы», «ластик» и «выделить весь текст в области» делят общее место круга поровну: каждой кнопке по 48° (раньше ножницы с ластиком — по 36°, а «выделить всё» — целые 72°); копировать, вставить и история без изменений. Откат: ctxmenu.js 2.5.
   Версия: 2.5 (02.12) — история помнит, какая задача скопирована (кнопка «Копировать» у карточки): `LTClip.push(text, taskId)`, `LTClip.tasks()` — задачи, чей текст ещё лежит в истории (для кнопки «добавить скопированную задачу» на вкладке «Стол», desk.js). В самой истории задача — обычный текст. Откат: ctxmenu.js 2.4.
   Версия: 2.4 (01.12) — «ножницы» и «ластик» делят один сектор пополам (каждая половина — своя кнопка, значки уменьшены); на месте ластика — новая кнопка «Выделить весь текст в области» (пиктограмма: рамка-выделение с строками текста). Она круг НЕ прячет: выделение растягивается на весь текст поля ввода / заметки (CodeMirror) / абзаца-блока страницы (повторное нажатие шагает на блок выше), круг остаётся на месте, «Копировать» (и остальные кнопки) сразу работают с новым выделением. У подчёркнутого фрагмента книги (круг по тапу) новая кнопка неактивна. Хук `cm.selectAll` (mdeditor.js 27.1). Откат: ctxmenu.js 2.3.
   Версия: 2.3 (19.11) — центральная кнопка круга стала больше (радиус 27 вместо 22: внутренний радиус колец 30 вместо 25, соседние сектора отдали ей место) и теперь «Переслать в задачи» (стрелка); ластик перешёл на её прежнее место — четвёртый сектор. Действия `fwd`/`erase` те же. Откат: ctxmenu.js 2.2.
   Версия: 2.2 (17.11) — `toast(msg, ms)`: необязательная длительность (по умолчанию 1,9 с). Откат: ctxmenu.js 2.1.
   Версия: 2.1 (11.11)
   Круговое контекстное меню выделения текста и история скопированных в приложении фрагментов.
   Системное меню выделения в APK скрыто (SelectionMenuWebView.kt), поэтому «Копировать / Вставить / Вырезать» и
   «Переслать в задачу» — здесь. Круг из пяти секторов-пиктограмм: копировать, вставить, вырезать, переслать (стрелка
   вправо), последние 10 скопированных фрагментов; в центре — ластик: удаляет выделенный текст (заметки, поля ввода),
   у текста «только для чтения» неактивен. Подчёркнутый фрагмент книги: `showFor` открывает тот же круг по тапу, ластик
   снимает подчёркивание (своя функция `erase`). Страницы вкладок-сайтов в APK — тот же круг в Kotlin (SiteSelectionMenu.kt).
   Экспорт: window.LTClip.{push,list,clear} — история (localStorage `ltClipHistory_v1`, только устройство; пишет
   window.LTCopyText из my.js); window.LTCtx.{init,hide,toast,showFor}. my.js зовёт init({cm, sendToTask}) один раз.
   Без сторонних библиотек, ES5 (старый WebView): без pointer events, без :has(), без flex-gap.
   =========================================================================== */
(function(){
  "use strict";

  // ===================== ИСТОРИЯ СКОПИРОВАННЫХ ФРАГМЕНТОВ =====================
  // Только то, что скопировано внутри приложения (через window.LTCopyText). Новые — сверху, повтор поднимается наверх.
  var HIST_KEY = "ltClipHistory_v1";
  var HIST_MAX = 10;
  var HIST_ITEM_MAX = 500000; // знаков; больший фрагмент в историю не кладётся (в буфере обмена он всё равно есть)

  function histLoad(){
    try{
      var a = JSON.parse(localStorage.getItem(HIST_KEY) || "[]");
      if(!(a instanceof Array)) return [];
      return a.filter(function(x){ return typeof x === "string" && x; });
    }catch(e){ return []; }
  }
  function histSave(a){
    // не хватило места в localStorage — выбрасываем самые старые, пока не поместится
    while(true){
      try{ localStorage.setItem(HIST_KEY, JSON.stringify(a)); return; }catch(e){}
      if(a.length <= 1) return;
      a.pop();
    }
  }
  // Какая запись истории — карточка задачи: [{t: текст при копировании, id: id задачи}]. Живёт, пока текст есть в истории
  // (из истории выпал — задача «забыта»); сам текст в истории обычный.
  var TASKS_KEY = "ltClipTasks_v1";
  function tasksLoad(){
    try{
      var a = JSON.parse(localStorage.getItem(TASKS_KEY) || "[]");
      if(!(a instanceof Array)) return [];
      return a.filter(function(x){ return x && typeof x.t === "string" && x.t && x.id; });
    }catch(e){ return []; }
  }
  function tasksSave(a){ try{ localStorage.setItem(TASKS_KEY, JSON.stringify(a)); }catch(e){} }
  function tasksPrune(a, hist){
    return a.filter(function(x){ return hist.indexOf(x.t) !== -1; });
  }
  function histPush(text, taskId){
    text = String(text == null ? "" : text);
    if(!text.replace(/\s+/g, "") || text.length > HIST_ITEM_MAX) return;
    var a = histLoad().filter(function(x){ return x !== text; });
    a.unshift(text);
    if(a.length > HIST_MAX) a.length = HIST_MAX;
    histSave(a);
    var ts = tasksLoad();
    if(taskId){
      ts = ts.filter(function(x){ return x.t !== text && String(x.id) !== String(taskId); });
      ts.unshift({ t: text, id: String(taskId) });
    }
    ts = tasksPrune(ts, histLoad());
    tasksSave(ts);
  }
  // Задачи, скопированные кнопкой «Копировать» и ещё не вытесненные из истории; новые первыми.
  function histTasks(){
    var hist = histLoad(), out = [], seen = {};
    for(var i = 0; i < hist.length; i++){
      var ts = tasksLoad();
      for(var j = 0; j < ts.length; j++){
        if(ts[j].t === hist[i] && !seen[ts[j].id]){ seen[ts[j].id] = true; out.push({ id: ts[j].id, text: ts[j].t }); }
      }
    }
    return out;
  }
  window.LTClip = {
    push: histPush,
    list: histLoad,
    tasks: histTasks,
    clear: function(){ try{ localStorage.removeItem(HIST_KEY); localStorage.removeItem(TASKS_KEY); }catch(e){} }
  };

  // ===================== СОСТОЯНИЕ =====================
  var SIZE = 156;          // внутренняя сетка SVG (viewBox)
  var DISP = 116;          // сторона круга на экране, px
  var SHOW_DELAY = 380;    // мс покоя выделения до показа круга (ручки выделения двигаются без событий касания)
  var LONG_PRESS_MS = 400; // запасной таймер долгого нажатия в поле ввода (основной путь — событие contextmenu в момент вибрации)
  var NEAR_RIGHT = 56;     // насколько правее поля ввода (px) нажатие ещё считается нажатием «рядом с текстом»
  var S = {
    hooks: {},
    ctx: null,       // {kind:"cm"|"ce"|"field"|"ro", text, rect, ...} — что выделено, пока открыто меню
    root: null,      // круг
    listEl: null,    // список фрагментов
    cx: 0, cy: 0,    // центр круга (список встаёт рядом)
    armT: 0,
    dismissed: null, // «вид:текст» выделения, с которым круг уже закрыли действием — не показывать снова, пока выделение то же
    touchAt: 0,
    lpT: 0, lpX: 0, lpY: 0,
    lpAt: 0,         // когда начато нажатие, подходящее под долгое
    lpGuard: 0,      // до этого момента (мс) смена выделения не прячет круг долгого нажатия
    saGuard: 0,      // то же после «Выделить весь текст в области»: круг остаётся и обновляется на том же месте
    keepPos: null,   // где стоял круг в этот момент
    mouse: false     // круг открыт правой кнопкой (Windows): клик мимо него убирает его
  };

  // ===================== СТИЛИ (вставляет сам модуль) =====================
  function injectStyle(){
    if(document.getElementById("ltCtxStyle")) return;
    var st = document.createElement("style");
    st.id = "ltCtxStyle";
    st.textContent =
      ".lt-ctx-root{position:fixed;left:0;top:0;width:" + DISP + "px;height:" + DISP + "px;z-index:100000;" +
        "-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;" +
        "opacity:0;-webkit-transform:scale(.86);transform:scale(.86);-webkit-transition:opacity .12s,-webkit-transform .12s;transition:opacity .12s,transform .12s;}" +
      ".lt-ctx-root.on{opacity:1;-webkit-transform:scale(1);transform:scale(1);}" +
      ".lt-ctx-root svg{display:block;width:" + DISP + "px;height:" + DISP + "px;overflow:visible;-webkit-filter:drop-shadow(0 3px 7px rgba(0,0,0,.38));filter:drop-shadow(0 3px 7px rgba(0,0,0,.38));}" +
      ".lt-ctx-sec{color:var(--wood-dark);cursor:pointer;}" +
      ".lt-ctx-sec path.lt-ctx-bg{fill:var(--parchment);stroke:var(--wood);stroke-width:1.5;stroke-linejoin:round;}" +
      ".lt-ctx-sec:active path.lt-ctx-bg{fill:var(--gold);}" +
      ".lt-ctx-ico{fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;pointer-events:none;}" +
      ".lt-ctx-ico-s path,.lt-ctx-ico-s circle,.lt-ctx-ico-s rect{stroke-width:2.2px;}" +
      ".lt-ctx-dis{opacity:.38;cursor:default;}" +
      ".lt-ctx-dis:active path.lt-ctx-bg{fill:var(--parchment);}" +
      ".lt-ctx-hubg{color:var(--wood-dark);cursor:pointer;}" +
      ".lt-ctx-hub{fill:var(--parchment-dark);stroke:var(--wood);stroke-width:1.5;}" +
      ".lt-ctx-hubg:active .lt-ctx-hub{fill:var(--gold);}" +
      ".lt-ctx-hubg.lt-ctx-dis:active .lt-ctx-hub{fill:var(--parchment-dark);}" +
      ".lt-ctx-list{position:fixed;z-index:100001;box-sizing:border-box;overflow-y:auto;-webkit-overflow-scrolling:touch;" +
        "background:var(--parchment);border:1px solid var(--groove-shadow);border-radius:12px;box-shadow:0 4px 14px rgba(0,0,0,.4);" +
        "font-family:\"Palatino Linotype\",Georgia,serif;color:var(--ink);-webkit-user-select:none;user-select:none;}" +
      ".lt-ctx-item{display:block;width:100%;box-sizing:border-box;margin:0;padding:10px 14px;text-align:left;border:0;" +
        "border-bottom:1px solid var(--parchment-dark);background:transparent;color:var(--ink);font:inherit;font-size:15px;line-height:1.3;cursor:pointer;" +
        "-webkit-tap-highlight-color:transparent;}" +
      ".lt-ctx-item:last-child{border-bottom:0;}" +
      ".lt-ctx-item:active{background:var(--gold-light);}" +
      ".lt-ctx-item span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;white-space:pre-wrap;word-wrap:break-word;word-break:break-word;}" +
      ".lt-ctx-empty{padding:14px;font-size:15px;color:var(--ink-soft);text-align:center;}" +
      ".lt-ctx-toast{position:fixed;left:50%;top:calc(env(safe-area-inset-top, 0px) + 10px);-webkit-transform:translateX(-50%);transform:translateX(-50%);max-width:84%;" +
        "box-sizing:border-box;padding:12px 20px;border-radius:24px;background:#323232;color:#fff;z-index:100002;" +
        "font:400 14px/1.3 sans-serif;text-align:center;pointer-events:none;}";
    document.head.appendChild(st);
  }

  // ===================== ПИКТОГРАММЫ (24×24, штрих) =====================
  var ICONS = {
    copy:  '<rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a1 1 0 0 1 1-1h9"></path>',
    paste: '<path d="M9 3h6v3H9z"></path><path d="M8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2"></path>',
    cut:   '<circle cx="6" cy="6" r="2.6"></circle><circle cx="6" cy="18" r="2.6"></circle><path d="M8 7.8L20 18"></path><path d="M8 16.2L20 6"></path>',
    fwd:   '<path d="M5 12h13"></path><path d="M13 6l6 6-6 6"></path>',
    hist:  '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"></path><path d="M3.5 4v4.5H8"></path><path d="M12 7.5V12l3 2"></path>',
    erase: '<path d="M9.132 6.404L16.095 1.528L21.831 9.72L14.868 14.596Z" fill="currentColor" fill-opacity=".25" stroke="none"></path>' +
           '<path d="M2.169 11.28L16.095 1.528L21.831 9.72L7.905 19.472Z" stroke-width="1.5"></path>' +
           '<path d="M9.132 6.404L14.868 14.596" stroke-width="1.5"></path>' +
           '<path d="M5 22H19" stroke-width="1.5"></path>'
  };
  ICONS.selall =
    '<path d="M4 9V5a1 1 0 0 1 1-1h4"></path><path d="M15 4h4a1 1 0 0 1 1 1v4"></path>' +
    '<path d="M20 15v4a1 1 0 0 1-1 1h-4"></path><path d="M9 20H5a1 1 0 0 1-1-1v-4"></path>' +
    '<path d="M8 9.5h8"></path><path d="M8 12.5h8"></path><path d="M8 15.5h5"></path>';
  // части круга по часовой от верхней: копировать, вставить и история — по 72° (w: 1), а «ножницы», «ластик» и «выделить всё»
  // делят между собой два места (144°) поровну — по 48° (w: 2/3 места каждая)
  var SLOTS = [
    { w: 1, parts: [{ act: "copy",   title: "Копировать" }] },
    { w: 1, parts: [{ act: "paste",  title: "Вставить" }] },
    { w: 2, parts: [{ act: "cut",    title: "Вырезать" },
                    { act: "erase",  title: "" }, // название ластика подставляет menuSvg (у книги — своё)
                    { act: "selall", title: "Выделить весь текст в области" }] },
    { w: 1, parts: [{ act: "hist",   title: "Последние скопированные" }] }
  ];

  function pt(cx, cy, r, deg){
    var a = deg * Math.PI / 180;
    return (cx + r * Math.cos(a)).toFixed(2) + " " + (cy + r * Math.sin(a)).toFixed(2);
  }
  // кольцевой сектор от угла a0 до a1 (градусы, 0 — вправо, -90 — вверх, по часовой)
  function sectorPath(cx, cy, R, r, a0, a1){
    return "M" + pt(cx, cy, R, a0) + " A" + R + " " + R + " 0 0 1 " + pt(cx, cy, R, a1) +
      " L" + pt(cx, cy, r, a1) + " A" + r + " " + r + " 0 0 0 " + pt(cx, cy, r, a0) + " Z";
  }

  function menuSvg(en, eraseTitle){
    var c = SIZE / 2, R = c - 4, r = 30, unit = 72; // unit — ширина одного места круга, градусы
    var html = '<svg viewBox="0 0 ' + SIZE + ' ' + SIZE + '" xmlns="http://www.w3.org/2000/svg">';
    var pos = -90 - unit / 2; // начало первого места
    for(var i = 0; i < SLOTS.length; i++){
      var s0 = pos + 1, span = SLOTS[i].w * unit - 2; // границы места круга, градусы
      pos += SLOTS[i].w * unit;
      var parts = SLOTS[i].parts, k = parts.length;
      var each = (span - (k - 1)) / k; // ширина одной кнопки (между соседними зазор 1°)
      for(var j = 0; j < k; j++){
        var a0 = s0 + j * (each + 1), a1 = a0 + each, mid = a0 + each / 2;
        var mp = pt(c, c, (R + r) / 2, mid).split(" ");
        var sec = parts[j];
        var sc = k > 1 ? 0.72 : 1; // кнопки, делящие место, — значки поменьше
        var tx = parseFloat(mp[0]) - 12 * sc, ty = parseFloat(mp[1]) - 12 * sc;
        html += '<g class="lt-ctx-sec' + (en[sec.act] ? '' : ' lt-ctx-dis') + '" data-act="' + sec.act + '">' +
          '<title>' + (sec.act === "erase" ? eraseTitle : sec.title) + '</title>' +
          '<path class="lt-ctx-bg" d="' + sectorPath(c, c, R, r, a0, a1) + '"></path>' +
          '<g class="lt-ctx-ico' + (k > 1 ? ' lt-ctx-ico-s' : '') + '" transform="translate(' + tx.toFixed(2) + ' ' + ty.toFixed(2) + ')' + (k > 1 ? ' scale(' + sc + ')' : '') + '">' + ICONS[sec.act] + '</g>' +
          '</g>';
      }
    }
    // центр — «Переслать в задачи» (крупная кнопка); ножницы, ластик и «выделить всё» делят два сектора поровну
    html += '<g class="lt-ctx-hubg' + (en.fwd ? '' : ' lt-ctx-dis') + '" data-act="fwd"><title>Переслать в задачи</title>' +
      '<circle class="lt-ctx-hub" cx="' + c + '" cy="' + c + '" r="' + (r - 3) + '"></circle>' +
      '<g class="lt-ctx-ico" transform="translate(' + (c - 12) + ' ' + (c - 12) + ')">' + ICONS.fwd + '</g></g>';
    return html + '</svg>';
  }

  // ===================== УТИЛИТЫ =====================
  function kbHeight(){
    try{
      var vk = navigator.virtualKeyboard;
      if(vk && vk.boundingRect && vk.boundingRect.height) return vk.boundingRect.height;
    }catch(e){}
    return 0;
  }
  function inOwnUi(el){
    return !!(el && el.closest && el.closest(".lt-ctx-root, .lt-ctx-list"));
  }
  function skipEl(el){
    return !!(el && el.closest && el.closest("[data-lt-noctx]"));
  }
  function sigOf(c){ return c.kind + "|" + c.text; }
  function isTextField(el){
    if(!el || !el.tagName) return false;
    if(el.tagName === "TEXTAREA") return true;
    if(el.tagName !== "INPUT") return false;
    var t = (el.getAttribute("type") || "text").toLowerCase();
    return t === "text" || t === "search" || t === "url" || t === "tel" || t === "email";
  }
  function toast(msg, ms){
    if(window.LtToast){ window.LtToast.show(msg); return; }
    injectStyle();
    var old = document.querySelector(".lt-ctx-toast");
    if(old && old.parentNode) old.parentNode.removeChild(old);
    var d = document.createElement("div");
    d.className = "lt-ctx-toast";
    d.textContent = msg;
    document.body.appendChild(d);
    setTimeout(function(){ if(d.parentNode) d.parentNode.removeChild(d); }, Math.round((ms || 1900) / 2)); // вдвое короче заданного
  }
  function rectOfRange(range){
    var rs = range.getClientRects();
    if(rs && rs.length){
      var b = range.getBoundingClientRect();
      var first = rs[0], last = rs[rs.length - 1];
      return { left: b.left, right: b.right, top: first.top, bottom: last.bottom };
    }
    var bb = range.getBoundingClientRect();
    if(bb && (bb.width || bb.height)) return { left: bb.left, right: bb.right, top: bb.top, bottom: bb.bottom };
    return null;
  }

  // Что выделено прямо сейчас и где. null — меню здесь не нужно.
  function readCtx(){
    var ae = document.activeElement;
    if(isTextField(ae)){
      if(skipEl(ae) || inOwnUi(ae)) return null;
      var a = null, b = null;
      try{ a = ae.selectionStart; b = ae.selectionEnd; }catch(e){}
      if(a == null || b == null) return null;
      var r = ae.getBoundingClientRect();
      return { kind: "field", el: ae, from: a, to: b, text: ae.value.slice(a, b),
        rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom } };
    }
    var sel = window.getSelection && window.getSelection();
    if(!sel || sel.rangeCount === 0) return null;
    var range = sel.getRangeAt(0);
    var node = range.commonAncestorContainer;
    var el = node && node.nodeType === 1 ? node : (node ? node.parentElement : null);
    if(!el || inOwnUi(el) || skipEl(el)) return null;
    var cmEl = el.closest ? el.closest(".cm-editor") : null;
    if(cmEl){
      var cmh = S.hooks.cm;
      var info = cmh && cmh.info ? cmh.info(cmEl) : null;
      if(!info) return null;
      return { kind: "cm", from: info.from, to: info.to, text: info.text, rect: rectOfRange(range) };
    }
    var text = sel.toString();
    if(el.isContentEditable){
      var root = el;
      while(root.parentElement && root.parentElement.isContentEditable) root = root.parentElement;
      return { kind: "ce", root: root, range: range.cloneRange(), text: text, rect: rectOfRange(range) };
    }
    return { kind: "ro", text: text, range: range.cloneRange(), rect: rectOfRange(range) };
  }

  // ===================== ДЕЙСТВИЯ НАД ИСТОЧНИКОМ =====================
  function fire(el){ try{ el.dispatchEvent(new Event("input", { bubbles: true })); }catch(e){} }

  function ceRestore(c){
    if(!c.root || !document.body.contains(c.root)) return false;
    try{ c.root.focus(); }catch(e){}
    var s = window.getSelection();
    if(!s) return false;
    try{ s.removeAllRanges(); s.addRange(c.range); }catch(e){ return false; }
    return true;
  }
  // заменить выделенное текстом (text === "" — просто удалить); true — получилось
  function replaceSel(c, text){
    if(c.kind === "cm"){
      var cmh = S.hooks.cm;
      return !!(cmh && cmh.replace && cmh.replace(c.from, c.to, text));
    }
    if(c.kind === "field"){
      var el = c.el;
      if(!document.body.contains(el)) return false;
      try{ el.focus(); el.setSelectionRange(c.from, c.to); }catch(e){}
      var ok = false;
      try{ ok = text === "" ? document.execCommand("delete") : document.execCommand("insertText", false, text); }catch(e){ ok = false; }
      if(!ok){
        try{ el.setRangeText(text, c.from, c.to, "end"); }
        catch(e2){ el.value = el.value.slice(0, c.from) + text + el.value.slice(c.to); }
        fire(el);
      }
      return true;
    }
    if(c.kind === "ce"){
      if(!ceRestore(c)) return false;
      var done = false;
      try{ done = text === "" ? document.execCommand("delete") : document.execCommand("insertText", false, text); }catch(e){ done = false; }
      if(!done){
        try{
          c.range.deleteContents();
          if(text){
            var tn = document.createTextNode(text);
            c.range.insertNode(tn);
            c.range.setStartAfter(tn);
            c.range.collapse(true);
          }
          var s = window.getSelection();
          s.removeAllRanges(); s.addRange(c.range);
        }catch(e3){ return false; }
        fire(c.root);
      }
      return true;
    }
    return false; // "ro": читать можно, менять нельзя
  }

  // ===================== ВЫДЕЛИТЬ ВЕСЬ ТЕКСТ В ОБЛАСТИ =====================
  function isBlockEl(el){
    var d = "";
    try{ d = window.getComputedStyle(el).display; }catch(e){}
    return !!d && d.indexOf("inline") !== 0 && d !== "contents" && d !== "none";
  }
  function coversEl(range, el){
    try{
      var r = document.createRange();
      r.selectNodeContents(el);
      return range.compareBoundaryPoints(Range.START_TO_START, r) <= 0 && range.compareBoundaryPoints(Range.END_TO_END, r) >= 0;
    }catch(e){ return true; }
  }
  // Ближайший блок вокруг выделения, который выделен не целиком; нажатие ещё раз — блок выше (до <body>).
  function nextBlockArea(range){
    var node = range.commonAncestorContainer;
    var el = node && node.nodeType === 1 ? node : (node ? node.parentElement : null);
    while(el && el !== document.documentElement){
      if(el === document.body) return el;
      if(inOwnUi(el) || skipEl(el)) return null;
      if(isBlockEl(el) && !coversEl(range, el) && el.textContent && el.textContent.replace(/\s+/g, "")) return el;
      el = el.parentElement;
    }
    return null;
  }
  // true — выделение изменено (или уже охватывает всё)
  function selectAllArea(c){
    if(c.kind === "cm"){
      var cmh = S.hooks.cm;
      return !!(cmh && cmh.selectAll && cmh.selectAll());
    }
    if(c.kind === "field"){
      var f = c.el;
      if(!f || !document.body.contains(f)) return false;
      try{ f.focus(); f.setSelectionRange(0, f.value.length); }catch(e){ return false; }
      return true;
    }
    var sel = window.getSelection && window.getSelection();
    if(!sel) return false;
    var area = null;
    if(c.kind === "ce"){
      area = c.root;
      if(!area || !document.body.contains(area)) return false;
      try{ area.focus(); }catch(e0){}
    }else{
      var rg = c.range;
      try{ if(sel.rangeCount) rg = sel.getRangeAt(0); }catch(e1){}
      if(!rg) return false;
      area = nextBlockArea(rg);
      if(!area) return true; // выше выделять нечего
    }
    try{
      var r2 = document.createRange();
      r2.selectNodeContents(area);
      sel.removeAllRanges(); sel.addRange(r2);
    }catch(e2){ return false; }
    return true;
  }
  function reshowAfterSelAll(){
    if(S.listEl || !S.keepPos) return;
    var c2 = readCtx();
    if(!c2 || !c2.text || !c2.text.replace(/\s+/g, "")) return;
    show(c2, c2.rect, S.keepPos);
  }

  // ===================== БУФЕР ОБМЕНА =====================
  function copyText(text){
    if(window.LTCopyText) return window.LTCopyText(text);
    return Promise.resolve(false);
  }
  // Текст из буфера обмена: мост APK (≥30) → navigator.clipboard → последний скопированный в приложении фрагмент.
  function readClipboard(cb){
    var last = histLoad()[0] || "";
    try{
      var N = window.LifeTrackerNative;
      if(N && typeof N.pasteText !== "undefined"){
        var t = N.pasteText();
        if(typeof t === "string" && t){ cb(t); return; }
      }
    }catch(e){}
    if(navigator.clipboard && navigator.clipboard.readText){
      navigator.clipboard.readText().then(function(t){ cb(t || last); }, function(){ cb(last); });
      return;
    }
    cb(last);
  }

  // ===================== ПОКАЗ / СКРЫТИЕ =====================
  function placeBox(w, h, a){
    var vw = window.innerWidth, vh = window.innerHeight;
    var top0 = 6, bot0 = vh - kbHeight() - 6;
    var cx = (a.left + a.right) / 2;
    var left = Math.round(Math.max(6, Math.min(vw - w - 6, cx - w / 2)));
    var cand = [a.top - h - 10, a.bottom + 36]; // сначала над выделением, затем под ним (ниже ручек выделения)
    for(var i = 0; i < cand.length; i++){
      if(cand[i] >= top0 && cand[i] + h <= bot0) return { left: left, top: Math.round(cand[i]) };
    }
    return { left: left, top: Math.round(Math.max(top0, (bot0 - h) / 2)) };
  }

  function removeEls(){
    if(S.root && S.root.parentNode) S.root.parentNode.removeChild(S.root);
    if(S.listEl && S.listEl.parentNode) S.listEl.parentNode.removeChild(S.listEl);
    S.root = null; S.listEl = null;
  }
  function hide(){
    var c = S.ctx;
    removeEls();
    S.ctx = null;
    S.mouse = false;
    if(c && typeof c.onHide === "function"){ try{ c.onHide(); }catch(e){} }
  }

  function show(ctx, rect, fixedPos){
    injectStyle();
    removeEls();
    var prev = S.ctx;
    if(prev && prev !== ctx && typeof prev.onHide === "function"){ try{ prev.onHide(); }catch(e){} }
    S.ctx = ctx;
    var editable = ctx.kind !== "ro";
    var has = !!(ctx.text && ctx.text.replace(/\s+/g, ""));
    var en = {
      copy: has,
      paste: editable,
      cut: editable && has,
      fwd: has && !!S.hooks.sendToTask,
      hist: editable,
      selall: !ctx.pinned, // у подчёркнутого фрагмента книги расширять выделение нечего
      // ластик: у книги и других мест со своим действием — всегда; иначе удаляет выделенный текст, если его можно менять
      erase: typeof ctx.erase === "function" || (editable && has)
    };
    var a = rect || ctx.rect || { left: window.innerWidth / 2, right: window.innerWidth / 2, top: window.innerHeight / 2, bottom: window.innerHeight / 2 };
    var pos = fixedPos || placeBox(DISP, DISP, a);
    var root = document.createElement("div");
    root.className = "lt-ctx-root";
    root.style.left = pos.left + "px";
    root.style.top = pos.top + "px";
    root.innerHTML = menuSvg(en, ctx.eraseTitle || "Удалить выделенный текст");
    // нажатие на круг не отнимает фокус и не сбрасывает выделение
    root.addEventListener("mousedown", function(e){ e.preventDefault(); });
    root.addEventListener("click", onRootClick);
    document.body.appendChild(root);
    S.root = root;
    S.cx = pos.left + DISP / 2;
    S.cy = pos.top + DISP / 2;
    requestAnimationFrame(function(){ if(S.root === root) root.className = "lt-ctx-root on"; });
  }

  // Первые строки фрагмента и «…», если есть что-то ещё (вставляется всегда весь фрагмент).
  function preview(text){
    var t = String(text).replace(/^\s+|\s+$/g, "");
    var lines = t.split(/\s*\n\s*/);
    var head = lines.slice(0, 2).join("\n");
    var more = lines.length > 2;
    if(head.length > 140){ head = head.slice(0, 140); more = true; }
    return head.replace(/\s+$/, "") + (more ? "…" : "");
  }

  function openList(){
    var c = S.ctx;
    if(!c) return;
    var items = histLoad();
    if(S.root && S.root.parentNode) S.root.parentNode.removeChild(S.root);
    S.root = null;
    var vw = window.innerWidth, vh = window.innerHeight, bot0 = vh - kbHeight() - 8;
    var w = Math.min(340, vw - 16);
    var box = document.createElement("div");
    box.className = "lt-ctx-list";
    box.style.width = w + "px";
    box.style.maxHeight = Math.max(120, Math.min(Math.round(vh * 0.6), bot0 - 8)) + "px";
    if(!items.length){
      box.innerHTML = '<div class="lt-ctx-empty">Пока ничего не скопировано</div>';
    }else{
      var h = "";
      for(var i = 0; i < items.length; i++){
        var p = preview(items[i]).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        h += '<button type="button" class="lt-ctx-item" data-i="' + i + '"><span>' + p + '</span></button>';
      }
      box.innerHTML = h;
    }
    box.addEventListener("mousedown", function(e){ e.preventDefault(); });
    box.addEventListener("click", function(e){
      var b = e.target && e.target.closest ? e.target.closest("[data-i]") : null;
      if(!b) return;
      var full = histLoad()[parseInt(b.getAttribute("data-i"), 10)];
      var ctx = S.ctx;
      if(ctx) S.dismissed = sigOf(ctx);
      hide();
      if(full && ctx && !replaceSel(ctx, full)) toast("Не удалось вставить");
    });
    document.body.appendChild(box);
    var left = Math.round(Math.max(8, Math.min(vw - w - 8, S.cx - w / 2)));
    var hh = box.offsetHeight;
    var top = Math.round(Math.max(8, Math.min(bot0 - hh, S.cy - hh / 2)));
    box.style.left = left + "px";
    box.style.top = top + "px";
    S.listEl = box;
  }

  function onRootClick(e){
    var g = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
    if(!g) return;
    var act = g.getAttribute("data-act");
    var c = S.ctx;
    if(!c){ hide(); return; }
    if(g.getAttribute("class") && g.getAttribute("class").indexOf("lt-ctx-dis") !== -1) return;
    if(act === "hist"){ openList(); return; }
    if(act === "selall"){
      // единственная кнопка, после которой круг остаётся: выделение растёт, круг переживает смену выделения на том же месте
      S.keepPos = { left: Math.round(S.cx - DISP / 2), top: Math.round(S.cy - DISP / 2) };
      S.saGuard = Date.now() + 800;
      if(!selectAllArea(c)){ S.saGuard = 0; toast("Не удалось выделить"); return; }
      setTimeout(reshowAfterSelAll, 140);
      return;
    }
    S.dismissed = sigOf(c);
    hide();
    var N = window.LifeTrackerNative;
    var nativeToast = !!(N && typeof N.showToast !== "undefined");
    if(act === "copy"){
      copyText(c.text).then(function(ok){ if(!ok) toast("Не удалось скопировать"); else if(!nativeToast) toast("Скопировано"); });
    }else if(act === "cut"){
      copyText(c.text).then(function(ok){
        if(!ok){ toast("Не удалось скопировать"); return; }
        if(!replaceSel(c, "")) toast("Скопировано, но убрать не удалось");
        else if(!nativeToast) toast("Вырезано");
      });
    }else if(act === "paste"){
      readClipboard(function(t){
        if(!t){ toast("Буфер обмена пуст"); return; }
        if(!replaceSel(c, t)) toast("Не удалось вставить");
      });
    }else if(act === "erase"){
      if(typeof c.erase === "function"){ try{ c.erase(); }catch(eEr){} }
      else if(!replaceSel(c, "")) toast("Не удалось удалить");
    }else if(act === "fwd"){
      // у книги и другого текста «только для чтения» выделение остаётся на месте; в заметке и задаче — убирается
      var remove = c.kind === "ro" ? null : function(){ return replaceSel(c, ""); };
      S.hooks.sendToTask(c.text, { remove: remove });
    }
  }

  // ===================== КОГДА ПОКАЗЫВАТЬ =====================
  function arm(delay){
    clearTimeout(S.armT);
    S.armT = setTimeout(maybeShow, delay == null ? SHOW_DELAY : delay);
  }
  function maybeShow(){
    S.armT = 0;
    if(S.listEl) return;
    if(S.touchAt && Date.now() - S.touchAt < 3000) return; // палец ещё на экране: покажем после отпускания
    var c = readCtx();
    if(!c || !c.text || !c.text.replace(/\s+/g, "")) return;
    if(S.dismissed && S.dismissed === sigOf(c)) return;
    show(c, c.rect);
  }

  document.addEventListener("selectionchange", function(){
    if(S.listEl) return;
    if(S.ctx && S.ctx.pinned) return; // круг подчёркнутого фрагмента привязан к тапу, а не к выделению
    if(S.root && S.keepPos && Date.now() < S.saGuard){
      // «Выделить весь текст»: круг не прячем, а перерисуем на том же месте с новым выделением
      clearTimeout(S.armT);
      S.armT = setTimeout(function(){ S.armT = 0; if(S.root) reshowAfterSelAll(); }, 120);
      return;
    }
    if(S.ctx && S.ctx.lp && S.root && Date.now() < S.lpGuard){
      // Chromium ещё доделывает долгое нажатие (курсор/слово): круг не прячем, а перерисуем, если выделилось слово
      clearTimeout(S.armT);
      S.armT = setTimeout(function(){
        S.armT = 0;
        if(!S.root || !S.ctx || !S.ctx.lp) return;
        var c2 = readCtx();
        if(c2 && c2.text && c2.text.replace(/\s+/g, "")) show(c2, c2.rect);
      }, 120);
      return;
    }
    if(S.root) hide();
    arm();
  });
  document.addEventListener("touchstart", function(e){
    var t = e.target;
    if(inOwnUi(t)) return;
    if(S.root || S.listEl) hide();
    S.dismissed = null; // новое касание вне круга: тап по выделенному тексту снова вызывает круг
    S.touchAt = Date.now();
    // долгое нажатие в поле ввода без выделенного слова — круг с «Вставить» и историей
    clearTimeout(S.lpT); S.lpT = 0;
    if(e.touches && e.touches.length === 1 && t && !skipEl(t)){
      var t0 = e.touches[0];
      if(editableAt(t, t0.clientX, t0.clientY)){
        S.lpX = t0.clientX; S.lpY = t0.clientY;
        S.lpAt = Date.now();
        S.lpT = setTimeout(onLongPress, LONG_PRESS_MS);
      }
    }
  }, true);
  document.addEventListener("touchmove", function(e){
    if(!S.lpT) return;
    var t0 = e.touches && e.touches[0];
    if(t0 && (Math.abs(t0.clientX - S.lpX) > 10 || Math.abs(t0.clientY - S.lpY) > 10)){ clearTimeout(S.lpT); S.lpT = 0; }
  }, true);
  function touchEnd(e){
    if(e && inOwnUi(e.target)) return;
    // Chromium при долгом нажатии (вибрация) сам ставит курсор/выделяет слово и присылает touchcancel — раньше это
    // гасило таймер, и круг не появлялся (особенно при нажатии на пустое место справа от текста). Нажатие уже
    // «долгое» — показываем круг, а не отменяем.
    if(e && e.type === "touchcancel" && S.lpT && Date.now() - S.lpAt >= 250){
      clearTimeout(S.lpT); S.lpT = 0;
      setTimeout(onLongPress, 40);
      return;
    }
    clearTimeout(S.lpT); S.lpT = 0;
    S.touchAt = 0;
    arm(250);
  }
  document.addEventListener("touchend", touchEnd, true);
  document.addEventListener("touchcancel", touchEnd, true);
  // Событие contextmenu приходит в тот же миг, что и вибрация долгого нажатия: показываем круг сразу, не дожидаясь таймера.
  document.addEventListener("contextmenu", function(e){
    if(inOwnUi(e.target)){ if(isWinMouse(e)) e.preventDefault(); return; }
    if(isWinMouse(e)){
      // поля ввода и заметки берём здесь; остальное — ниже, после обработчиков самих элементов
      if(!skipEl(e.target) && editableAt(e.target, e.clientX, e.clientY)){ e.preventDefault(); openAtPointer(e, true); }
      return;
    }
    if(S.lpT){
      clearTimeout(S.lpT); S.lpT = 0;
      S.lpGuard = Date.now() + 700;
      setTimeout(onLongPress, 50); // даём Chromium поставить курсор / выделить слово
      return;
    }
    // правый клик мышью / клавиша «Меню» в поле ввода — тот же круг, что и по долгому нажатию пальцем (press.js: единое правило)
    if(!window.LTPress || !window.LTPress.fromMouse(e)) return;
    var t = e.target;
    if(!t || skipEl(t) || !editableAt(t, e.clientX, e.clientY)) return;
    e.preventDefault();
    S.lpX = e.clientX; S.lpY = e.clientY;
    S.lpAt = Date.now();
    S.lpGuard = Date.now() + 700;
    setTimeout(onLongPress, 50);
  }, true);
  // ---- Windows: правая кнопка мыши ----
  function isWinMouse(e){ return !!(window.LifeTrackerWin && window.LTPress && window.LTPress.fromMouse(e)); }
  // слово под курсором (то же, что делает долгое нажатие пальцем на Android); null — под курсором текста нет
  function wordAt(x, y){
    var r = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null;
    var n = r && r.startContainer;
    if(!n || n.nodeType !== 3 || !n.parentElement) return null;
    if(window.getComputedStyle(n.parentElement).userSelect === "none") return null;
    var s = n.nodeValue, a = r.startOffset, b = a, gap = /[\s.,;:!?()\[\]{}"«»„“”—–]/;
    while(a > 0 && !gap.test(s.charAt(a - 1))) a--;
    while(b < s.length && !gap.test(s.charAt(b))) b++;
    if(a === b) return null;
    var w = document.createRange();
    w.setStart(n, a); w.setEnd(n, b);
    var box = w.getBoundingClientRect(); // щелчок по пустому месту правее строки слово не отмечает
    if(x < box.left - 2 || x > box.right + 2 || y < box.top - 2 || y > box.bottom + 2) return null;
    return w;
  }
  function openAtPointer(e, editable){
    var x = e.clientX, y = e.clientY, t = e.target;
    if(!x && !y && t && t.getBoundingClientRect){ // клавиша «Меню»: координат нет
      var tr = t.getBoundingClientRect();
      x = tr.left + tr.width / 2; y = tr.top + tr.height / 2;
    }
    if(S.root || S.listEl) hide();
    S.dismissed = null;
    setTimeout(function(){ // даём Chromium поставить курсор
      clearTimeout(S.armT); S.armT = 0;
      var pos = {
        left: Math.round(Math.max(6, Math.min(window.innerWidth - DISP - 6, x - DISP / 2))),
        top: Math.round(Math.max(6, Math.min(window.innerHeight - DISP - 6, y - DISP / 2)))
      };
      var c = readCtx();
      if(!editable && !(c && c.text && c.text.replace(/\s+/g, ""))){
        var w = wordAt(x, y), sel = window.getSelection();
        if(w){ sel.removeAllRanges(); sel.addRange(w); c = readCtx(); }
        if(!c){
          var area = document.createRange();
          area.selectNodeContents(t); area.collapse(true);
          c = { kind: "ro", text: "", range: area };
        }
      }
      if(!c) return;
      S.keepPos = pos;
      S.saGuard = Date.now() + 400; // запоздавшая смена выделения круг не прячет
      show(c, null, pos);
      S.mouse = true;
    }, 40);
  }
  window.addEventListener("contextmenu", function(e){
    if(e.defaultPrevented || !isWinMouse(e)) return; // у элемента своё действие по правой кнопке
    var t = e.target;
    if(!t || !t.closest || inOwnUi(t) || skipEl(t) || t.closest("input, select")) return;
    e.preventDefault();
    openAtPointer(e, false);
  });
  document.addEventListener("mouseup", function(e){
    if(inOwnUi(e.target)) return;
    if(e.button === 2 && window.LifeTrackerWin) return;
    arm(250);
  }, true);
  document.addEventListener("mousedown", function(e){
    if(inOwnUi(e.target)) return;
    if((S.ctx && S.ctx.pinned) || S.mouse) hide(); // мышь: клик мимо круга убирает его (у касаний это делает touchstart)
  }, true);

  function onLongPress(){
    S.lpT = 0;
    S.touchAt = 0;
    var c = readCtx();
    if(!c) return;
    S.lpGuard = Date.now() + 700;
    if(c.text && c.text.replace(/\s+/g, "")){ arm(0); return; } // выделено слово — обычный путь
    c.lp = true; // круг долгого нажатия без выделения: смена выделения сразу после него его не прячет
    show(c, { left: S.lpX, right: S.lpX, top: S.lpY - 6, bottom: S.lpY + 6 });
  }

  // Нажатие в поле ввода — или рядом с ним: чуть правее/левее текста и по высоте самого поля, пока оно в фокусе
  // (пустое место справа от строки может не быть частью поля, и нажатие туда раньше долгим не считалось).
  function editableAt(t, x, y){
    if(t.isContentEditable || (t.closest && t.closest(".cm-editor")) || isTextField(t)) return true;
    var ae = document.activeElement;
    if(!ae || skipEl(ae) || inOwnUi(ae)) return false;
    var host = null;
    if(ae.closest && ae.closest(".cm-editor")) host = ae.closest(".cm-editor");
    else if(ae.isContentEditable || isTextField(ae)) host = ae;
    if(!host) return false;
    var r = host.getBoundingClientRect();
    return y >= r.top && y <= r.bottom && x >= r.left - 8 && x <= r.right + NEAR_RIGHT;
  }

  // сдвинулась страница / набирают текст / закрыли окно — круг уже не там
  window.addEventListener("scroll", function(e){
    if(S.listEl && e && e.target && S.listEl.contains && S.listEl.contains(e.target)) return;
    if(S.root || S.listEl){ hide(); arm(); }
  }, true);
  window.addEventListener("resize", function(){ hide(); });
  document.addEventListener("keydown", function(){ if(S.root || S.listEl) hide(); }, true);
  document.addEventListener("input", function(){ if(S.root) hide(); }, true);
  document.addEventListener("visibilitychange", function(){ if(document.hidden) hide(); });
  window.addEventListener("popstate", function(){ hide(); });

  // ===================== ПУБЛИЧНОЕ =====================
  // Круг по тапу на подчёркнутый фрагмент книги: o = {text, rect:{left,top,right|width,bottom|height}, erase(), eraseTitle, onHide}.
  // Тип «только для чтения»: копировать и переслать работают, вставить/вырезать/история неактивны, ластик вызывает o.erase.
  function showFor(o){
    o = o || {};
    var r = o.rect || null;
    if(r){
      r = { left: r.left, top: r.top,
        right: r.right != null ? r.right : r.left + (r.width || 0),
        bottom: r.bottom != null ? r.bottom : r.top + (r.height || 0) };
    }
    hide();
    S.dismissed = null;
    show({ kind: "ro", text: String(o.text == null ? "" : o.text), rect: r, erase: o.erase,
      eraseTitle: o.eraseTitle, onHide: o.onHide, pinned: true }, r);
  }

  // hooks: { cm: {info(el)→{from,to,text}|null, replace(from,to,text)→bool}, sendToTask(text, {remove}) }
  window.LTCtx = {
    init: function(hooks){
      S.hooks = hooks || {};
      injectStyle();
    },
    hide: hide,
    toast: toast,
    showFor: showFor
  };
})();
