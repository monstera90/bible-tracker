// Версия: 1.0 (24.12) — круговое меню на вкладках-сайтах Windows-клиента. Перенос SiteSelectionMenu.kt и ElementEraser.kt:
// копировать, вставить, [вырезать | ластик], выделить весь текст в области, последние скопированные, «Переслать в задачи» в центре,
// ластик для элемента страницы. Открывается: после выделения текста, правой кнопкой или удержанием левой кнопки;
// Shift + правая кнопка — обычное меню браузера. Откат: удалить sitemenu.js, sitemenu.rs и вернуть usertabs.rs 1.5, main.rs.
//
// Скрипт ставится в страницу чужого сайта до её скриптов. Поэтому: нужные функции браузера запоминаются сразу (сайт не подменит их
// и не прочтёт историю копирований), интерфейс живёт в закрытом shadow root, действия принимаются только от настоящих нажатий
// (isTrusted), разметка собирается узлами (без innerHTML — его запрещают Trusted Types), стили — adoptedStyleSheets (их не режет CSP).
(function (TOKEN) {
  "use strict";
  var W = window, D = document;
  if (W.top !== W || location.protocol !== "https:") return;
  var port = W.chrome && W.chrome.webview && W.chrome.webview.postMessage ? W.chrome.webview : W.ipc;
  if (!port) return;

  var post = port.postMessage.bind(port);
  var stringify = JSON.stringify.bind(JSON), parseJson = JSON.parse.bind(JSON);
  var call = Function.prototype.call;
  function un(fn) { return call.bind(fn); }
  var on = un(EventTarget.prototype.addEventListener);
  var mk = D.createElement.bind(D), mkNS = D.createElementNS.bind(D);
  var add = un(Node.prototype.appendChild), drop = un(Node.prototype.removeChild);
  var attr = un(Element.prototype.setAttribute);
  var shadow = un(Element.prototype.attachShadow);
  var setText = un(Object.getOwnPropertyDescriptor(Node.prototype, "textContent").set);
  var Sheet = W.CSSStyleSheet;
  var later = W.setTimeout.bind(W), cancel = W.clearTimeout.bind(W);
  var clip = navigator.clipboard;
  var clipRead = clip && clip.readText ? clip.readText.bind(clip) : null;
  var clipWrite = clip && clip.writeText ? clip.writeText.bind(clip) : null;
  var SVG = "http://www.w3.org/2000/svg";

  function send(o) { try { post("ltm:" + TOKEN + stringify(o)); } catch (e) {} }

  var DISP = 116, SHOW_DELAY = 380, HOLD_MS = 550, BOTTOM_GAP = 64;
  var host = null, root = null, styleSheet = null;
  var circle = null, list = null, picker = null, toastEl = null, toastT = 0;
  var cur = null;            // цель открытого круга: {kind, text, editable, ...}
  var pos = { x: 0, y: 0 };  // центр круга
  var pickEl = null;         // элемент под указателем, выбранный для ластика
  var showT = 0, holdT = 0, holdX = 0, holdY = 0, mouseDown = false, eatClick = false;
  var dismissed = null;
  var theme = { card: "#f4f0f8", ink: "#3b3350", soft: "#6a6080", accent: "#8f7fb8", dark: "#6a5a91", gold: "#d8cdec" };

  // ---------------------------------------------------------------- интерфейс

  var CSS =
    ":host{all:initial}*{box-sizing:border-box;margin:0;padding:0;font-family:Segoe UI,sans-serif;user-select:none}" +
    ".circle{position:fixed;width:116px;height:116px;pointer-events:none;filter:drop-shadow(0 3px 7px rgba(0,0,0,.38))}" +
    ".circle svg{display:block;overflow:visible;width:116px;height:116px}" +
    ".sec{pointer-events:auto;cursor:pointer;color:var(--dark)}.sec .bg{fill:var(--card);stroke:var(--accent);stroke-width:1.5;stroke-linejoin:round}" +
    ".sec:hover .bg{fill:var(--gold)}.sec.hub .bg{fill:var(--gold)}.sec.hub:hover .bg{fill:var(--accent)}" +
    ".sec.off{opacity:.38;cursor:default}.sec.off:hover .bg{fill:var(--card)}" +
    ".ico{fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}" +
    ".box{position:fixed;pointer-events:auto;background:var(--card);color:var(--ink);border:1px solid var(--accent);border-radius:12px;" +
    "box-shadow:0 6px 24px rgba(0,0,0,.35);overflow:auto;scrollbar-width:none}" +
    ".item{display:block;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid var(--gold);color:var(--ink);" +
    "font-size:15px;padding:10px 14px;cursor:pointer;white-space:pre-wrap;word-break:break-word}.item:hover{background:var(--gold)}" +
    ".empty{padding:14px;text-align:center;color:var(--soft);font-size:15px}" +
    ".scrim{position:fixed;left:0;top:0;width:100vw;height:100vh;background:rgba(0,0,0,.33);pointer-events:auto}" +
    ".card{padding:14px;width:336px;max-width:calc(100vw - 16px);max-height:85vh;left:50%;top:50%;transform:translate(-50%,-50%)}" +
    ".card h1{font-size:15px;font-weight:600;text-align:center;margin-bottom:12px}" +
    ".grid{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}" +
    ".tab{width:70px;height:70px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;" +
    "background:var(--card);border:1px solid var(--gold);border-radius:8px;color:var(--dark);font-size:10.5px;text-align:center;cursor:pointer}" +
    ".tab:hover{background:var(--accent);color:var(--card)}.tab svg{width:22px;height:22px}" +
    ".toast{position:fixed;left:50%;bottom:76px;transform:translateX(-50%);background:var(--ink);color:var(--card);" +
    "border-radius:20px;padding:8px 16px;font-size:14px;max-width:90vw}";

  function el(tag, cls, parent) {
    var n = mk(tag);
    if (cls) attr(n, "class", cls);
    if (parent) add(parent, n);
    return n;
  }
  function svg(tag, attrs, parent) {
    var n = mkNS(SVG, tag);
    for (var k in attrs) attr(n, k, String(attrs[k]));
    if (parent) add(parent, n);
    return n;
  }
  function stop(e) { e.stopPropagation(); }

  function ui() {
    if (!host) {
      host = mk("lt-menu");
      // всё нужное — свойствами style: атрибут style режется CSP сайта
      var s = host.style;
      s.setProperty("position", "fixed", "important");
      s.setProperty("left", "0", "important");
      s.setProperty("top", "0", "important");
      s.setProperty("width", "0", "important");
      s.setProperty("height", "0", "important");
      s.setProperty("z-index", "2147483647", "important");
      root = shadow(host, { mode: "closed" });
      styleSheet = new Sheet();
      styleSheet.replaceSync(CSS);
      root.adoptedStyleSheets = [styleSheet];
      // нажатия по меню не отнимают выделение и не доходят до обработчиков сайта
      on(host, "mousedown", function (e) { e.preventDefault(); e.stopPropagation(); });
      ["mouseup", "click", "pointerdown", "pointerup", "keydown", "contextmenu"].forEach(function (n) {
        on(host, n, n === "contextmenu" ? function (e) { e.preventDefault(); e.stopPropagation(); } : stop);
      });
      paint();
    }
    var parent = D.fullscreenElement || D.documentElement;
    if (host.parentNode !== parent) add(parent, host);
    return root;
  }
  function paint() {
    if (!host) return;
    var s = host.style;
    for (var k in theme) s.setProperty("--" + k, theme[k]);
  }
  function remove(n) { if (n && n.parentNode) drop(n.parentNode, n); }
  function removeViews() {
    remove(circle); remove(list); remove(picker);
    circle = list = picker = null;
  }
  function hide() {
    cancel(showT);
    removeViews();
    clearPick();
    cur = null;
  }
  function toast(msg) {
    ui();
    remove(toastEl);
    cancel(toastT);
    toastEl = el("div", "toast", root);
    setText(toastEl, msg);
    toastT = later(function () { remove(toastEl); toastEl = null; }, 2200);
  }

  // ---------------------------------------------------------------- что выделено

  function deepActive() {
    var d = D, ae = d.activeElement, frame = null;
    for (var i = 0; ae && i < 8; i++) {
      if (ae.shadowRoot && ae.shadowRoot.activeElement) { ae = ae.shadowRoot.activeElement; continue; }
      var inner = null;
      if (ae.tagName === "IFRAME") { try { inner = ae.contentDocument; } catch (e) {} }
      if (inner) { frame = ae; d = inner; ae = d.activeElement; continue; }
      break;
    }
    return { doc: d, el: ae, frame: frame };
  }
  function isField(e) {
    if (!e) return false;
    if (e.tagName === "TEXTAREA") return true;
    if (e.tagName !== "INPUT") return false;
    return ["text", "search", "url", "tel", "email"].indexOf((e.getAttribute("type") || "text").toLowerCase()) >= 0;
  }
  function frameOffset(frame) {
    if (!frame) return { x: 0, y: 0 };
    var r = frame.getBoundingClientRect();
    return { x: r.left, y: r.top };
  }
  // Пароли не отдаются.
  function readSel() {
    var a = deepActive(), ae = a.el, o = frameOffset(a.frame);
    var c = { doc: a.doc, field: null, range: null, text: "", editable: false, rect: null };
    if (ae && ae.tagName === "INPUT" && (ae.getAttribute("type") || "").toLowerCase() === "password") return c;
    var r = null;
    if (isField(ae) && ae.selectionStart != null) {
      c.field = ae;
      c.a = ae.selectionStart;
      c.b = ae.selectionEnd;
      c.text = ae.value.substring(c.a, c.b);
      c.editable = !ae.readOnly && !ae.disabled;
      r = ae.getBoundingClientRect();
    } else {
      var s = a.doc.getSelection();
      c.text = s ? String(s.toString()) : "";
      c.editable = !!(ae && ae.isContentEditable);
      if (c.editable) c.field = ae;
      if (s && s.rangeCount) {
        c.range = s.getRangeAt(0).cloneRange();
        r = c.range.getBoundingClientRect();
        if (!r.width && !r.height) r = null;
      }
    }
    if (r) c.rect = { left: r.left + o.x, top: r.top + o.y, right: r.right + o.x, bottom: r.bottom + o.y };
    return c;
  }
  function has(c) { return !!(c && c.text && c.text.replace(/\s+/g, "")); }
  function key(c) { return c.text + "\u0000" + c.editable; }

  // Возвращает сайту фокус и выделение, которые были при открытии круга.
  function restore(c) {
    try {
      if (c.field && c.a != null) {
        c.field.focus({ preventScroll: true });
        c.field.setSelectionRange(c.a, c.b);
      } else if (c.range) {
        if (c.field) c.field.focus({ preventScroll: true });
        var s = c.doc.getSelection();
        s.removeAllRanges();
        s.addRange(c.range);
      }
    } catch (e) {}
  }
  function fire(e) { e.dispatchEvent(new Event("input", { bubbles: true })); }
  function insert(c, text) {
    restore(c);
    var ok = false;
    try { ok = c.doc.execCommand(text ? "insertText" : "delete", false, text); } catch (e) {}
    var f = c.field;
    if (!ok && f && isField(f) && f.selectionStart != null) {
      try { f.setRangeText(text, f.selectionStart, f.selectionEnd, "end"); fire(f); ok = true; } catch (e) {}
    }
    return ok;
  }

  // ---------------------------------------------------------------- круг

  // порядок: 0 копировать, 1 вставить, 2 вырезать, 3 ластик, 4 история, 5 переслать (центр), 6 выделить всё
  var PARTS = [[0, 0, 72, 1, 1], [1, 72, 144, 1, 1], [2, 144, 192, 1, .5], [3, 192, 240, .5, .5], [6, 240, 288, .5, 1], [4, 288, 360, 1, 1]];
  var ICONS = [
    "M11 9h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM5 15V6a1 1 0 0 1 1-1h9",
    "M9 3h6v3H9zM8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2",
    "M3.4 6a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0M3.4 18a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0M8 7.8L20 18M8 16.2L20 6",
    "M2.169 11.28L16.095 1.528L21.831 9.72L7.905 19.472ZM9.132 6.404L14.868 14.596M5 22H19",
    "M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3.5 4v4.5H8M12 7.5V12l3 2",
    "M5 12h13M13 6l6 6-6 6",
    "M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4M8 9.5h8M8 12.5h8M8 15.5h5"
  ];
  var TITLES = ["Копировать", "Вставить", "Вырезать", "Убрать (ластик)", "Последние скопированные", "Переслать в задачи", "Выделить весь текст в области"];

  function pt(r, deg) {
    var a = deg * Math.PI / 180;
    return (78 + r * Math.cos(a)).toFixed(2) + " " + (78 + r * Math.sin(a)).toFixed(2);
  }
  function enabled(c) {
    var h = has(c), e = c.editable;
    return [h, e, e && h, (e && h) || !!pickEl, e, h, h || e];
  }
  function part(g, idx, en, shape, shapeAttrs, ix, iy, sc) {
    var s = svg("g", { "class": "sec" + (idx === 5 ? " hub" : "") + (en[idx] ? "" : " off") }, g);
    setText(svg("title", {}, s), TITLES[idx]);
    shapeAttrs["class"] = "bg";
    svg(shape, shapeAttrs, s);
    var t = "translate(" + ix + " " + iy + ") scale(" + sc + ")";
    if (idx === 3) svg("path", { d: "M9.132 6.404L16.095 1.528L21.831 9.72L14.868 14.596Z", fill: "currentColor", opacity: .25, transform: t, "pointer-events": "none" }, s);
    svg("path", { d: ICONS[idx], "class": "ico", transform: t }, s);
    on(s, "click", function (e) {
      if (e.isTrusted && e.button === 0 && !/ off$/.test(s.getAttribute("class"))) act(idx);
    });
  }
  function draw() {
    remove(circle);
    ui();
    circle = el("div", "circle", root);
    var box = svg("svg", { viewBox: "0 0 156 156" }, circle);
    var en = enabled(cur);
    PARTS.forEach(function (p) {
      var a0 = -126 + p[1] + p[3], a1 = -126 + p[2] - p[4];
      var d = "M" + pt(74, a0) + "A74 74 0 0 1 " + pt(74, a1) + "L" + pt(30, a1) + "A30 30 0 0 0 " + pt(30, a0) + "Z";
      var sc = p[2] - p[1] < 60 ? .72 : 1;
      var m = (a0 + a1) / 2 * Math.PI / 180;
      part(box, p[0], en, "path", { d: d }, (78 + 52 * Math.cos(m) - 12 * sc).toFixed(2), (78 + 52 * Math.sin(m) - 12 * sc).toFixed(2), sc);
    });
    part(box, 5, en, "circle", { cx: 78, cy: 78, r: 27 }, 66, 66, 1);
    circle.style.left = Math.round(pos.x - DISP / 2) + "px";
    circle.style.top = Math.round(pos.y - DISP / 2) + "px";
  }
  // Сначала над целью, затем под ней.
  function place(r) {
    var vw = W.innerWidth, vh = W.innerHeight - BOTTOM_GAP;
    var left = Math.max(6, Math.min(vw - DISP - 6, (r.left + r.right) / 2 - DISP / 2));
    var top = r.top - DISP - 10;
    if (top < 6 || top + DISP > vh) top = r.bottom + 16;
    if (top < 6 || top + DISP > vh) top = Math.max(6, (vh - DISP) / 2);
    pos = { x: left + DISP / 2, y: top + DISP / 2 };
  }
  function open(c, rect) {
    removeViews();
    cur = c;
    place(rect);
    draw();
    send({ c: "theme" });
  }
  function showSelection() {
    if (list || picker || mouseDown) return;
    var c = readSel();
    if (!has(c) || !c.rect || dismissed === key(c)) return;
    open(c, c.rect);
  }
  function schedule(ms) { cancel(showT); showT = later(showSelection, ms); }

  // Круг по правой кнопке или удержанию: выделенное, поле ввода или элемент под указателем.
  function openAt(x, y, target) {
    cancel(showT);
    removeViews();
    clearPick();
    dismissed = null;
    pick(target);
    var c = readSel();
    if (!has(c) && !c.editable && !pickEl) return false;
    open(c, { left: x - 12, top: y - 12, right: x + 12, bottom: y + 12 });
    return true;
  }

  // ---------------------------------------------------------------- действия

  function act(i) {
    var c = cur;
    if (!c) return;
    if (i === 4) { send({ c: "list" }); return; }
    if (i === 5) { if (has(c)) send({ c: "tabs" }); return; }
    if (i === 6) { selectAll(c); return; }
    dismissed = key(c);
    removeViews();
    if (i === 3) {
      if (c.editable && has(c)) { clearPick(); if (!insert(c, "")) toast("Не удалось удалить"); }
      else erase();
      return;
    }
    clearPick();
    if (i === 0) copy(c, function () {});
    else if (i === 2) copy(c, function () { if (!insert(c, "")) toast("Не удалось удалить"); });
    else if (i === 1) {
      if (!clipRead) { toast("Не удалось вставить"); return; }
      clipRead().then(function (t) {
        if (!t) toast("Буфер обмена пуст");
        else if (!insert(c, t)) toast("Не удалось вставить");
      }, function () { toast("Не удалось прочитать буфер обмена"); });
    }
  }
  function copy(c, then) {
    var text = c.text;
    function done() { send({ c: "copied", t: text }); toast("Скопировано"); then(); }
    function old() {
      restore(c);
      var ok = false;
      try { ok = c.doc.execCommand("copy"); } catch (e) {}
      if (ok) done(); else toast("Не удалось скопировать");
    }
    if (clipWrite) clipWrite(text).then(done, old); else old();
  }

  // «Выделить весь текст в области»: поле ввода — весь текст; редактируемый блок — весь блок; обычный текст — ближайший блок
  // вокруг выделения, выделенный не целиком (повторное нажатие поднимается выше). Круг остаётся на месте.
  function selectAll(c) {
    var ok = false;
    try {
      if (c.field && isField(c.field)) {
        c.field.focus({ preventScroll: true });
        c.field.setSelectionRange(0, c.field.value.length);
        ok = true;
      } else {
        restore(c);
        var d = c.doc, win = d.defaultView, s = d.getSelection(), area = null;
        if (c.field) {
          area = c.field;
          while (area.parentElement && area.parentElement.isContentEditable) area = area.parentElement;
        } else if (s && s.rangeCount) {
          var rg = s.getRangeAt(0), n = rg.commonAncestorContainer, e = n.nodeType === 1 ? n : n.parentElement;
          while (e && e !== d.documentElement) {
            if (e === d.body) { area = e; break; }
            var disp = win.getComputedStyle(e).display, r = d.createRange();
            r.selectNodeContents(e);
            var covered = rg.compareBoundaryPoints(win.Range.START_TO_START, r) <= 0 && rg.compareBoundaryPoints(win.Range.END_TO_END, r) >= 0;
            if (disp.indexOf("inline") !== 0 && disp !== "contents" && disp !== "none" && !covered && /\S/.test(e.textContent)) { area = e; break; }
            e = e.parentElement;
          }
          ok = true; // выделять больше нечего — не ошибка
        }
        if (area) {
          var all = d.createRange();
          all.selectNodeContents(area);
          s.removeAllRanges();
          s.addRange(all);
          ok = true;
        }
      }
    } catch (e) {}
    if (!ok) { toast("Не удалось выделить"); return; }
    var fresh = readSel();
    if (has(fresh)) { cur = fresh; dismissed = null; draw(); }
  }

  // ---------------------------------------------------------------- список скопированных и задачи

  function preview(t) {
    var lines = t.trim().split(/\s*\n\s*/), head = lines.slice(0, 2).join("\n"), more = lines.length > 2;
    if (head.length > 140) { head = head.slice(0, 140); more = true; }
    return head.replace(/\s+$/, "") + (more ? "…" : "");
  }
  function showList(items) {
    var c = cur;
    if (!c) return;
    removeViews();
    ui();
    list = el("div", "box", root);
    var w = Math.min(340, W.innerWidth - 16);
    list.style.width = w + "px";
    list.style.maxHeight = Math.max(120, Math.round(W.innerHeight * .6)) + "px";
    if (!items.length) setText(el("div", "empty", list), "Пока ничего не скопировано");
    items.forEach(function (full) {
      var b = el("button", "item", list);
      setText(b, preview(full));
      on(b, "click", function (e) {
        if (!e.isTrusted) return;
        dismissed = key(c);
        removeViews();
        clearPick();
        if (!insert(c, full)) toast("Не удалось вставить");
      });
    });
    var h = list.offsetHeight;
    list.style.left = Math.max(8, Math.min(W.innerWidth - w - 8, pos.x - w / 2)) + "px";
    list.style.top = Math.max(8, Math.min(W.innerHeight - BOTTOM_GAP - h, pos.y - h / 2)) + "px";
  }
  var SHAPES = ["g", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse"];
  function build(node, parent) {
    if (!node || (node[0] !== "svg" && SHAPES.indexOf(node[0]) < 0)) return;
    var attrs = {};
    for (var k in node[1]) if (!/^on|href|^style$/i.test(k)) attrs[k] = node[1][k];
    var n = svg(node[0], attrs, parent);
    (node[2] || []).forEach(function (ch) { build(ch, n); });
  }
  function showPicker(tabs) {
    var c = cur;
    if (!c) return;
    var text = c.text.trim();
    removeViews();
    ui();
    picker = el("div", "scrim", root);
    on(picker, "click", function (e) { if (e.isTrusted && e.composedPath()[0] === picker) removeViews(); });
    var card = el("div", "box card", picker);
    setText(el("h1", "", card), "Переслать в список задач");
    var grid = el("div", "grid", card);
    tabs.forEach(function (t) {
      var b = el("button", "tab", grid);
      build(t.icon, b);
      setText(el("span", "", b), t.title);
      on(b, "click", function (e) {
        if (!e.isTrusted) return;
        dismissed = key(c);
        removeViews();
        clearPick();
        send({ c: "fwd", k: t.key, t: text });
      });
    });
  }

  // ---------------------------------------------------------------- ластик для элемента страницы

  var PICK_CSS = "[data-ltpick]{outline:3px solid rgba(229,57,53,.95)!important;outline-offset:-3px!important;box-shadow:inset 0 0 0 9999px rgba(229,57,53,.14)!important}";
  var pickSheet = null, eraseSheet = null, rules = [];

  function adopt(sheet) {
    var a = D.adoptedStyleSheets;
    if (a.indexOf(sheet) < 0) D.adoptedStyleSheets = Array.from(a).concat(sheet);
  }
  function pick(t) {
    var e = t;
    if (!e || e.nodeType !== 1) e = e && e.parentElement;
    if (!e) return;
    while (e.ownerSVGElement) e = e.ownerSVGElement;
    var INL = { SPAN: 1, B: 1, I: 1, EM: 1, STRONG: 1, SMALL: 1, FONT: 1, U: 1, S: 1, MARK: 1, SUB: 1, SUP: 1, CODE: 1 };
    for (var n = 0; n < 3 && INL[e.tagName] === 1 && e.parentElement && e.parentElement !== D.body; n++) {
      if (W.getComputedStyle(e).display !== "inline") break;
      e = e.parentElement;
    }
    if (e.ownerDocument !== D || e === D.documentElement || e === D.body || e === host) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || e.isContentEditable) return;
    if (!pickSheet) { pickSheet = new Sheet(); pickSheet.replaceSync(PICK_CSS); }
    adopt(pickSheet);
    attr(e, "data-ltpick", "1");
    pickEl = e;
  }
  function clearPick() {
    if (pickEl) { pickEl.removeAttribute("data-ltpick"); pickEl = null; }
  }

  var BADCLS = /[0-9]{3,}|^(css|sc|jsx|emotion|styled)[-_]|(^|[-_])(hover|active|focus|open|opened|show|shown|hide|hidden|visible|selected|current|loaded|loading|lazy|lazyloaded)([-_]|$)/i;
  function esc(s) { return W.CSS.escape(s); }
  function uniq(s) { try { return D.querySelectorAll(s).length === 1; } catch (e) { return false; } }
  function selectorFor(node) {
    var parts = [], n = node;
    for (var i = 0; n && n.nodeType === 1 && i < 14; i++, n = n.parentElement) {
      var tag = n.tagName.toLowerCase();
      if (tag === "html") break;
      if (tag === "body") { parts.unshift("body"); break; }
      if (n.id && n.id.length < 60 && !/[0-9]{4,}/.test(n.id) && !/^[a-f0-9]{10,}/i.test(n.id)) { parts.unshift("#" + esc(n.id)); break; }
      var cl = String(n.getAttribute("class") || "").split(/\s+/).filter(function (c) { return c && c.length < 40 && !BADCLS.test(c); }).slice(0, 2).map(esc);
      var part = tag + (cl.length ? "." + cl.join(".") : "");
      var plain = [part].concat(parts).join(">");
      if (cl.length && uniq(plain)) return plain;
      var k = 0, m = 0, p = n.parentElement;
      for (var ch = p && p.firstElementChild; ch; ch = ch.nextElementSibling) {
        if (ch.tagName === n.tagName) { m++; if (ch === n) k = m; }
      }
      if (m > 1) part += ":nth-of-type(" + k + ")";
      parts.unshift(part);
      if (uniq(parts.join(">"))) return parts.join(">");
    }
    var s = parts.join(">");
    return uniq(s) ? s : "";
  }
  function erase() {
    var e = pickEl;
    if (!e || !e.isConnected) { clearPick(); toast("Не удалось убрать элемент"); return; }
    clearPick();
    var sel = selectorFor(e);
    try { D.getSelection().removeAllRanges(); } catch (x) {}
    if (sel) {
      send({ c: "erase", h: location.hostname, s: sel });
      toast("Элемент убран");
    } else {
      toast("Элемент убран до перезагрузки страницы");
    }
    e.style.setProperty("display", "none", "important"); // сразу; постоянное правило придёт от приложения
  }
  function nh(h) { return String(h || "").toLowerCase().replace(/^www\./, ""); }
  function applyRules() {
    if (!eraseSheet) {
      if (!rules.length) return;
      eraseSheet = new Sheet();
    }
    eraseSheet.replaceSync("");
    rules.forEach(function (r) {
      if (nh(r.h) !== nh(location.hostname)) return;
      try { eraseSheet.insertRule(r.s + "{display:none!important}", eraseSheet.cssRules.length); } catch (e) {}
    });
    adopt(eraseSheet);
  }
  // сайт может заменить список стилей целиком — возвращаем правила
  W.setInterval(function () { if (eraseSheet) adopt(eraseSheet); }, 1200);

  // ---------------------------------------------------------------- ответы приложения

  Object.defineProperty(W, "__ltSiteMenu", {
    value: function (token, kind, data) {
      if (token !== TOKEN) return;
      try {
        if (typeof data === "string") data = parseJson(data);
      } catch (e) { data = null; }
      if (kind === "rules") {
        // вернули всё убранное: прямые display:none снимаются только перезагрузкой страницы
        var had = rules.length;
        rules = Array.isArray(data) ? data : [];
        applyRules();
        if (had && !rules.length) location.reload();
      } else if (kind === "theme" && data && data.theme) {
        for (var k in theme) if (data.theme[k]) theme[k] = data.theme[k];
        paint();
      } else if (kind === "list") {
        showList(Array.isArray(data) ? data.filter(function (x) { return typeof x === "string" && x; }) : []);
      } else if (kind === "tabs") {
        if (data && data.tabs && data.tabs.length) showPicker(data.tabs);
        else toast("Список задач недоступен");
      } else if (kind === "toast") {
        toast(data && data.msg ? data.msg : "Не удалось создать задачу");
      }
    }
  });

  // ---------------------------------------------------------------- события страницы

  function mine(e) { return host && e.composedPath().indexOf(host) >= 0; }

  function watch(d, frame) {
    function xy(e) { var o = frameOffset(frame); return { x: e.clientX + o.x, y: e.clientY + o.y }; }
    on(d, "selectionchange", function () {
      if (picker || list) return;
      if (circle && cur) {
        var c = readSel();
        if (c.text === cur.text) return;
        if (!has(c) && !has(cur)) return; // правый клик и щелчок по элементу сдвигают пустой курсор
        removeViews();
        clearPick();
      }
      schedule(SHOW_DELAY);
    });
    on(d, "mousedown", function (e) {
      if (mine(e) || !e.isTrusted) return;
      eatClick = false;
      cancel(holdT);
      if (e.button !== 0) return;
      mouseDown = true;
      dismissed = null;
      hide();
      var t = e.composedPath()[0], p = xy(e);
      if (t && t.tagName === "INPUT" && /^(range|color|file)$/i.test(t.type)) return;
      holdX = p.x;
      holdY = p.y;
      holdT = later(function () {
        mouseDown = false;
        if (openAt(holdX, holdY, t)) eatClick = true;
        mouseDown = true;
      }, HOLD_MS);
    }, true);
    on(d, "mousemove", function (e) {
      if (!mouseDown) return;
      var p = xy(e);
      if (Math.abs(p.x - holdX) > 5 || Math.abs(p.y - holdY) > 5) cancel(holdT);
    }, true);
    on(d, "mouseup", function (e) {
      cancel(holdT);
      if (e.button !== 0) return;
      mouseDown = false;
      if (!mine(e) && !circle) schedule(SHOW_DELAY);
    }, true);
    on(d, "dragstart", function () { cancel(holdT); mouseDown = false; }, true);
    on(d, "click", function (e) {
      // отпускание после удержания не должно открывать ссылку или нажимать кнопку под указателем
      if (eatClick && !mine(e)) { eatClick = false; e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    on(d, "contextmenu", function (e) {
      if (mine(e) || !e.isTrusted || e.shiftKey) return;
      mouseDown = false;
      cancel(holdT);
      var p = xy(e);
      if (openAt(p.x, p.y, e.composedPath()[0])) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    on(d, "keydown", function (e) { if (e.key === "Escape") { if (cur) dismissed = key(cur); hide(); } }, true);
  }

  function onScroll(e) {
    if (mine(e) || picker || (!circle && !list)) return;
    removeViews();
    clearPick();
    schedule(SHOW_DELAY);
  }
  on(W, "scroll", onScroll, true);
  on(W, "resize", function () { if (!picker) { removeViews(); clearPick(); } });
  // человек ушёл на кнопки приложения или на другую вкладку — круг убирается
  on(W, "blur", function () { mouseDown = false; later(function () { if (!D.hasFocus() && !picker) hide(); }, 100); });

  watch(D, null);
  // кадры того же сайта (чужие недоступны: там остаётся меню браузера)
  var seen = new WeakSet();
  function hookFrame(f) {
    try {
      var d = f.contentDocument;
      if (d && !seen.has(d)) { seen.add(d); watch(d, f); }
    } catch (e) {}
  }
  on(D, "load", function (e) { if (e.target && e.target.tagName === "IFRAME") hookFrame(e.target); }, true);
  W.setInterval(function () { Array.prototype.forEach.call(D.getElementsByTagName("iframe"), hookFrame); }, 2000);

  send({ c: "hello" });
})("__LT_MENU_TOKEN__");
