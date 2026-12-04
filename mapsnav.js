/* ===========================================================================
   mapsnav.js
   Версия: 1.0 (04.12) — единый экран карт с отметками: выпадающий список в заголовке.
   Карта каждой привычки (itemcards.js, `openHabitMap`), «Карта настроений» (mood.js, `openMoodMap`) и «Карта дней года»
   (my.js, `renderSettingsTabYear`) — теперь один экран: заголовок — кнопка со стрелкой; нажатие раскрывает список из всех
   привычек, «Карты настроений» и «Карты дней года», текущий пункт выделен. Нажатие на выбранный пункт — снова та же карта
   квадратов (из списка просто закрывается, а из дня «Карты дней года» возвращает к сетке); на другой — карта того пункта
   на этом же месте (без новой записи в «назад»: «назад» ведёт туда, откуда экран открыли).
   Откат: убрать mapsnav.js; itemcards.js 55.1 → 55.0, mood.js 1.6 → 1.5, my.js 164.1 → 164.0.

   Программный интерфейс (window.MapsNav):
     setProvider(fn) — my.js; fn() → { items: [{key, label, color}], open(key) } (список собирается заново при каждом раскрытии)
     titleHtml(key, label, color) — разметка заголовка для шапки карты (`.common-tab-title`); без провайдера (scan.html) —
                                    обычный заголовок без списка
     bind(root) — повесить нажатие на заголовок внутри root (после записи innerHTML)
     shown() — ключ карты, которая сейчас на экране (по атрибуту data-maps-key в #settingsTabContent) или ""
     open(key) — показать карту пункта key (для my.js)
   Ключи: "year", "mood", "habit:<id>".
   =========================================================================== */

(function(global){
  "use strict";

  var provider = null;
  var outsideBound = false;
  var openMenuEl = null;

  function esc(s){
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function safeColor(c){ return (typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c)) ? c : ""; } // "theme" и всё прочее — цвет темы (var(--wood))

  function ensureStyles(){
    if(document.getElementById("mapsNavStyles")) return;
    var st = document.createElement("style");
    st.id = "mapsNavStyles";
    st.textContent =
      ".maps-title{position:relative;min-width:0;}" +
      ".maps-title-btn{display:flex;align-items:center;gap:8px;max-width:100%;margin:0;padding:2px 4px 2px 0;background:none;border:none;" +
        "font:inherit;color:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent;}" +
      ".maps-title-text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}" +
      ".maps-title-caret{flex-shrink:0;width:14px;height:14px;transition:transform .15s;}" +
      ".maps-title-btn[aria-expanded=\"true\"] .maps-title-caret{transform:rotate(180deg);}" +
      ".maps-dot{flex-shrink:0;width:14px;height:14px;border-radius:3px;border:1px solid rgba(0,0,0,.2);}" +
      ".maps-menu{position:absolute;left:0;top:calc(100% + 6px);z-index:60;min-width:220px;max-width:min(86vw,340px);max-height:min(60vh,420px);" +
        "overflow-y:auto;padding:4px;background:var(--parchment);border:1px solid var(--groove-shadow);border-radius:12px;" +
        "box-shadow:0 6px 18px rgba(0,0,0,.28);font-family:\"Segoe UI\",\"Tahoma\",sans-serif;font-weight:normal;}" +
      ".maps-menu-item{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;padding:9px 10px;background:none;border:none;border-radius:8px;" +
        "font-size:14px;color:var(--ink);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent;}" +
      ".maps-menu-item span.t{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}" +
      ".maps-menu-item.sel{background:var(--parchment-dark);color:var(--wood);font-weight:bold;box-shadow:inset 0 0 0 1px var(--groove-shadow);}" +
      ".maps-menu-sep{height:1px;margin:4px 6px;background:var(--groove-shadow);opacity:.6;}";
    document.head.appendChild(st);
  }

  function setProvider(fn){ provider = (typeof fn === "function") ? fn : null; }

  function dotHtml(color){
    var c = safeColor(color);
    return '<span class="maps-dot" style="background:' + (c || "var(--wood)") + ';"></span>';
  }

  // разметка заголовка; color — только у привычек (квадратик цвета), у «Настроения» и «Года» квадратика нет
  function titleHtml(key, label, color){
    var dot = color ? dotHtml(color) : "";
    if(!provider){
      return '<div class="common-tab-title">' + (color ? '<span class="habit-map-dot" style="background:' + (safeColor(color) || "var(--wood)") + ';display:inline-block;width:14px;height:14px;border-radius:3px;margin-right:8px;border:1px solid rgba(0,0,0,.2);vertical-align:-1px;"></span>' : "") + esc(label) + '</div>';
    }
    ensureStyles();
    return '<div class="common-tab-title maps-title" data-maps-key="' + esc(key) + '">' +
      '<button type="button" class="maps-title-btn" aria-haspopup="listbox" aria-expanded="false" title="Другая карта">' +
        dot + '<span class="maps-title-text">' + esc(label) + '</span>' +
        '<svg class="maps-title-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg>' +
      '</button></div>';
  }

  function shown(){
    var host = document.getElementById("settingsTabContent");
    var el = host ? host.querySelector("[data-maps-key]") : null;
    return el ? (el.getAttribute("data-maps-key") || "") : "";
  }

  function closeMenu(){
    if(!openMenuEl) return;
    var wrap = openMenuEl.parentNode;
    if(wrap){
      var b = wrap.querySelector(".maps-title-btn");
      if(b) b.setAttribute("aria-expanded", "false");
    }
    if(openMenuEl.parentNode) openMenuEl.parentNode.removeChild(openMenuEl);
    openMenuEl = null;
  }

  function open(key){
    var p = null;
    try{ p = provider && provider(); }catch(e){ p = null; }
    if(p && typeof p.open === "function") p.open(key);
  }

  function openMenu(wrap){
    var p = null;
    try{ p = provider && provider(); }catch(e){ p = null; }
    if(!p || !p.items || !p.items.length) return;
    var cur = wrap.getAttribute("data-maps-key") || "";
    var menu = document.createElement("div");
    menu.className = "maps-menu";
    menu.setAttribute("role", "listbox");
    var html = "", sepDone = false;
    p.items.forEach(function(it){
      // привычки идут списком, от «Настроения» и «Года» их отделяет черта
      if(!sepDone && it.key.indexOf("habit:") !== 0 && html) { html += '<div class="maps-menu-sep"></div>'; sepDone = true; }
      html += '<button type="button" class="maps-menu-item' + (it.key === cur ? " sel" : "") + '" role="option" aria-selected="' + (it.key === cur ? "true" : "false") + '" data-key="' + esc(it.key) + '">' +
        (it.color ? dotHtml(it.color) : "") + '<span class="t">' + esc(it.label) + '</span></button>';
    });
    menu.innerHTML = html;
    wrap.appendChild(menu);
    openMenuEl = menu;
    var btn = wrap.querySelector(".maps-title-btn");
    if(btn) btn.setAttribute("aria-expanded", "true");
    var sel = menu.querySelector(".maps-menu-item.sel");
    if(sel && sel.scrollIntoView){ try{ sel.scrollIntoView({block: "nearest"}); }catch(e){} }
    menu.addEventListener("click", function(e){
      var item = e.target.closest ? e.target.closest(".maps-menu-item") : null;
      if(!item) return;
      e.stopPropagation();
      var key = item.getAttribute("data-key");
      closeMenu();
      // тот же пункт — снова карта квадратов (из дня «Карты дней года» — к сетке); другой — карта этого пункта
      if(key) open(key);
    });
  }

  function bind(root){
    if(!root || !provider) return;
    var wrap = root.querySelector(".maps-title");
    var btn = wrap && wrap.querySelector(".maps-title-btn");
    if(!btn) return;
    closeMenu();
    btn.addEventListener("click", function(e){
      e.stopPropagation();
      if(openMenuEl && openMenuEl.parentNode === wrap){ closeMenu(); return; }
      closeMenu();
      openMenu(wrap);
    });
    if(!outsideBound){
      outsideBound = true;
      document.addEventListener("click", function(e){
        if(openMenuEl && !(e.target.closest && e.target.closest(".maps-title"))) closeMenu();
      });
      document.addEventListener("keydown", function(e){ if(e.key === "Escape") closeMenu(); });
    }
  }

  global.MapsNav = { setProvider: setProvider, titleHtml: titleHtml, bind: bind, shown: shown, open: open, closeMenu: closeMenu };
})(typeof window !== "undefined" ? window : this);
