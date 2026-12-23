/* dropdowns.js
   Версия: 1.1 (23.12) — тёмные темы: белые меню, окна и поля берут цвет темы.
   1.0 (16.12) — все текстовые выпадающие списки «плашками», как список столов (deskPgPop):
   (1) стиль меню приложения; (2) свой список вместо системного у <select>; (3) меню над квадратной
   кнопкой центрируется по её середине. Откат: убрать файл из index.html, sw.js и tools/www-files.txt. */
(function(){
  "use strict";
  var MENUS = [".item-type-menu", ".task-attach-menu", ".task-joint-menu-popup", ".task-tag-popup",
               ".wg-menu", ".maps-menu", ".today-flt-menu", ".today-add-menu.today-add-list", "#deskPlusMenu", ".dd-list"];
  var ITEMS = [".item-type-menu .workbooks-run-btn", ".task-attach-menu button", ".task-joint-menu-popup button",
               ".task-tag-popup button", ".wg-menu button", ".maps-menu-item", ".today-flt-item", ".today-add-txt",
               "#deskPlusMenu .desk-mi", ".dd-list .dd-item"];
  function pre(list, suf){ return list.map(function(s){ return "html body " + s + (suf || ""); }).join(","); }

  var css =
    pre(MENUS) + "{background:transparent!important;border:none!important;box-shadow:none!important;padding:0!important;border-radius:0!important;gap:0!important;}" +
    pre(ITEMS) + "{box-sizing:border-box!important;width:100%!important;min-height:34px!important;height:auto!important;margin:0 0 2px!important;padding:6px 14px!important;" +
      "border:1px solid var(--groove-shadow,rgba(0,0,0,.35))!important;border-radius:8px!important;background:var(--popup-bg,#fffef8)!important;color:var(--wood,#5b4a8a)!important;" +
      "box-shadow:none!important;font-family:var(--dd-font,inherit)!important;font-size:15px!important;line-height:1.2!important;text-align:left!important;cursor:pointer;-webkit-tap-highlight-color:transparent;}" +
    pre(ITEMS, ":last-child") + "{margin-bottom:0!important;}" +
    pre([".item-filter-menu .selected", ".task-tag-popup button.selected", ".wg-menu button.selected", ".maps-menu-item.sel", ".dd-list .dd-item.sel"]) +
      "{background:#7F00FF!important;border-color:#7F00FF!important;color:#fff!important;}" +
    pre(ITEMS, ":disabled") + "{color:#a9a3b8!important;cursor:default;}" +
    pre([".maps-menu-sep", ".today-flt-sep"]) + "{height:6px!important;margin:0!important;background:transparent!important;}" +
    "html body .note-color-swatches{background:var(--popup-bg,#fffef8);border:1px solid var(--groove-shadow,rgba(0,0,0,.35));border-radius:8px;padding:8px;}" +
    ".dd-back{position:fixed;left:0;top:0;right:0;bottom:0;z-index:100050;}" +
    ".dd-list{position:fixed;display:block;box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;}" +
    ".dd-list .dd-item{display:block;white-space:normal;}" +
    ".dd-list .dd-group{font-weight:700;}";

  /* ---------- свой список для <select> ---------- */
  var back = null, owner = null;
  function close(){
    if(back && back.parentNode) back.parentNode.removeChild(back);
    back = null; owner = null;
  }
  function usable(s){ return s && s.tagName === "SELECT" && !s.disabled && !s.multiple && !(s.size > 1) && s.options.length; }
  function open(sel){
    close();
    owner = sel;
    back = document.createElement("div");
    back.className = "dd-back";
    var list = document.createElement("div");
    list.className = "dd-list";
    list.setAttribute("role", "listbox");
    var group = null, cur = null;
    Array.prototype.forEach.call(sel.options, function(o){
      if(o.hidden) return;
      var g = o.parentNode.tagName === "OPTGROUP" ? o.parentNode : null;
      if(g && g !== group){
        var h = document.createElement("button");
        h.type = "button"; h.disabled = true; h.className = "dd-item dd-group"; h.textContent = g.label;
        list.appendChild(h);
      }
      group = g;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "dd-item" + (o.selected ? " sel" : "");
      b.setAttribute("role", "option");
      b.textContent = o.text || "—";
      b.disabled = o.disabled;
      b.addEventListener("click", function(){
        var changed = !o.selected;
        o.selected = true;
        close();
        if(changed){
          sel.dispatchEvent(new Event("input", { bubbles: true }));
          sel.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
      if(o.selected) cur = b;
      list.appendChild(b);
    });
    // нажатия внутри списка не должны считаться «нажатием мимо» окна, в котором стоит select
    ["click", "mousedown", "mouseup", "touchstart", "touchend", "pointerdown", "pointerup"].forEach(function(t){
      back.addEventListener(t, function(e){
        e.stopPropagation();
        if(t === "click" && e.target === back) close();
      });
    });
    back.appendChild(list);
    document.body.appendChild(back);
    var r = sel.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    var below = vh - r.bottom - 14, above = r.top - 14;
    list.style.minWidth = Math.min(r.width, vw - 16) + "px";
    list.style.maxWidth = (vw - 16) + "px";
    var up = below < Math.min(list.scrollHeight, 220) && above > below;
    list.style.maxHeight = Math.max(80, Math.min(442, up ? above : below)) + "px";
    list.style.left = Math.max(8, Math.min(vw - list.offsetWidth - 8, r.left)) + "px";
    list.style.top = (up ? r.top - list.offsetHeight - 6 : r.bottom + 6) + "px";
    if(cur) list.scrollTop = cur.offsetTop - list.clientHeight / 2;
  }
  var tx = 0, ty = 0;
  document.addEventListener("touchstart", function(e){ var t = e.touches[0]; tx = t.clientX; ty = t.clientY; }, { capture: true, passive: true });
  document.addEventListener("touchend", function(e){
    var t = e.changedTouches[0];
    if(!usable(e.target) || Math.abs(t.clientX - tx) > 10 || Math.abs(t.clientY - ty) > 10) return;
    e.preventDefault(); open(e.target);
  }, { capture: true, passive: false });
  document.addEventListener("mousedown", function(e){
    if(e.button !== 0 || !usable(e.target)) return;
    e.preventDefault(); open(e.target);
  }, true);
  window.addEventListener("keydown", function(e){
    if(back && e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); close(); return; }
    if(usable(e.target) && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); open(e.target); }
  }, true);
  window.addEventListener("resize", close);

  /* ---------- центр меню — по середине квадратной кнопки ---------- */
  var lastBtn = null, queued = false;
  document.addEventListener("click", function(e){
    var b = e.target && e.target.closest ? e.target.closest("button") : null;
    if(b) lastBtn = b;
  }, true);
  var CENTER = MENUS.filter(function(s){ return s !== "#deskPlusMenu" && s !== ".dd-list"; }).join(",");
  function place(){
    queued = false;
    if(owner && !owner.getClientRects().length) close(); // окно с select закрыли
    Array.prototype.forEach.call(document.querySelectorAll(CENTER), function(m){
      if(!m.getClientRects().length){ m.__ddBtn = null; return; }
      var b = m.__ddBtn || lastBtn;
      if(!b || m.contains(b) || !b.getClientRects().length) return;
      var br = b.getBoundingClientRect(), mr = m.getBoundingClientRect();
      if(Math.abs(br.width - br.height) > 8 || br.width > 72 || mr.bottom > br.top + 4) return; // только квадратная кнопка под меню
      m.__ddBtn = b;
      var was = m.__ddX || 0, left = mr.left - was;
      var want = br.left + br.width / 2 - mr.width / 2;
      want = Math.max(8, Math.min(window.innerWidth - mr.width - 8, want));
      var dx = Math.round(want - left);
      if(Math.abs(dx - was) < 1) return;
      m.__ddX = dx;
      m.style.transform = "translateX(" + dx + "px)";
    });
  }
  function init(){
    var st = document.createElement("style");
    st.textContent = css;
    document.head.appendChild(st);
    document.documentElement.style.setProperty("--dd-font", getComputedStyle(document.body).fontFamily);
    new MutationObserver(function(){
      if(!queued){ queued = true; requestAnimationFrame(place); }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class"] });
  }
  if(document.body) init(); else document.addEventListener("DOMContentLoaded", init);
})();
