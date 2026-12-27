/* lite.js — версия 1.3 (28.12): вкладка «Выступающие». 1.2 (27.12): по умолчанию тема «Аметист и слоновая кость», язычки 100 %, шрифт 130 %. Запуск мини-приложения: четыре нижние вкладки. Синхронизации нет: всё хранится на устройстве. */
(function(){
  "use strict";
  var T = window.LTThemes, root = document.documentElement;
  var content = document.getElementById("settingsTabContent");

  function get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function set(k, v){ try{ localStorage.setItem(k, String(v)); }catch(e){} }

  // Значения для нового пользователя мини-приложения (у основного приложения свои, в themes.js).
  var DEFAULT_THEME = 5, DEFAULT_TAB_SIZE = 100;

  function themeId(){ var n = parseInt(get("ltBootTheme_v1"), 10); return T.SWATCHES[n] ? n : DEFAULT_THEME; }
  function blackLevel(){ return Math.max(0, Math.min(100, parseInt(get("ltBlackLevel_v1"), 10) || 0)); }
  function tabSize(){ var n = parseInt(get("bibleTabSize_v1"), 10); return T.TAB_SIZES.indexOf(n) !== -1 ? n : DEFAULT_TAB_SIZE; }

  // Размер шрифта, % от обычного. Увеличивается только текст: значки и язычки не меняются.
  var FONT_SIZES = [85, 100, 115, 130, 150];
  function fontSize(){ var n = parseInt(get("liteFontSize"), 10); return FONT_SIZES.indexOf(n) !== -1 ? n : 130; }

  function applyLook(){
    if(window.LiteNative) window.LiteNative.setTextZoom(fontSize());
    var id = themeId(), k = id >= 8 ? blackLevel() / 100 : 0;
    root.setAttribute("data-theme", String(id));
    Object.keys(T.BLACK_VARS).forEach(function(name){
      if(!k){ root.style.removeProperty(name); return; }
      var v = T.BLACK_VARS[name];
      root.style.setProperty(name, "#" + [1,3,5].map(function(i){
        var a = parseInt(v[0].substr(i,2),16), b = parseInt(v[1].substr(i,2),16);
        return ("0" + Math.round(a + (b - a) * k).toString(16)).slice(-2);
      }).join(""));
    });
    if(k) root.setAttribute("data-black", ""); else root.removeAttribute("data-black");
    root.style.setProperty("--tab-len", (T.TAB_BASE_PX * tabSize() / 50) + "px");
    var cs = getComputedStyle(root);
    var bar = (cs.getPropertyValue("--theme-color") || cs.getPropertyValue("--wood")).trim();
    if(window.LiteNative && bar) window.LiteNative.setBarColor(bar);
  }

  function renderLook(){
    var id = themeId(), size = tabSize(), font = fontSize();
    content.innerHTML =
      '<div class="settings-gear-tab">' +
      '<h3 class="common-tab-title">Внешний вид</h3>' +
      '<div class="settings-row" style="border-bottom:none;"><span>Тема</span></div>' +
      '<div class="theme-picker"><div class="theme-dots" id="settingsThemeDots" style="display:grid;grid-template-columns:repeat(7,max-content);align-items:center;"></div>' +
      '<label class="black-level-row"><span>Глубина чёрного</span><input type="range" min="0" max="100" step="1" value="' + blackLevel() + '"' + (id < 8 ? ' disabled' : '') + '></label></div>' +
      '<div class="settings-row settings-row-book-cols" style="margin-top:14px;"><span>Размер язычков</span>' +
      '<div class="settings-book-cols-options" style="flex-wrap:wrap;row-gap:8px;">' +
      T.TAB_SIZES.map(function(p){
        return '<label class="settings-book-cols-opt"><input type="checkbox" data-size="' + p + '"' + (p === size ? ' checked' : '') + '><span>' + p + '%</span></label>';
      }).join("") +
      '</div></div>' +
      '<div class="settings-row settings-row-book-cols"><span>Размер шрифта</span>' +
      '<div class="settings-book-cols-options" style="flex-wrap:wrap;row-gap:8px;">' +
      FONT_SIZES.map(function(p){
        return '<label class="settings-book-cols-opt"><input type="checkbox" data-font="' + p + '"' + (p === font ? ' checked' : '') + '><span>' + p + '%</span></label>';
      }).join("") +
      '</div></div></div>';

    var dots = document.getElementById("settingsThemeDots");
    T.LIST.forEach(function(theme){
      var c = T.SWATCHES[theme.id], dot = document.createElement("button");
      dot.type = "button";
      dot.className = "theme-dot" + (theme.id === id ? " selected" : "");
      dot.title = theme.name;
      dot.setAttribute("aria-label", "Тема: " + theme.name);
      dot.style.gridRow = theme.id <= 7 ? "1" : "2";
      dot.style.gridColumn = String(theme.id <= 7 ? theme.id : (T.DARK_COL[theme.id] || 7));
      dot.style.backgroundColor = c[0];
      dot.style.backgroundImage = "linear-gradient(135deg, " + c[1] + " 50%, " + c[0] + " 50%)";
      dot.style.backgroundRepeat = "no-repeat";
      dot.style.backgroundOrigin = dot.style.backgroundClip = "border-box";
      dot.style.backgroundSize = "100% 100%";
      dot.style.setProperty("--dot-ring", c[0]);
      dot.addEventListener("click", function(){ set("ltBootTheme_v1", theme.id); applyLook(); renderLook(); });
      dots.appendChild(dot);
    });
    content.querySelector('input[type="range"]').addEventListener("input", function(){
      set("ltBlackLevel_v1", this.value); applyLook();
    });
    Array.prototype.forEach.call(content.querySelectorAll("input[data-size]"), function(inp){
      inp.addEventListener("change", function(){
        set("bibleTabSize_v1", inp.getAttribute("data-size")); applyLook(); renderLook();
      });
    });
    Array.prototype.forEach.call(content.querySelectorAll("input[data-font]"), function(inp){
      inp.addEventListener("change", function(){
        set("liteFontSize", inp.getAttribute("data-font")); applyLook(); renderLook();
      });
    });
  }

  function escapeHtml(s){
    return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  }
  var SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">';
  var CLIP = SVG + '<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>';
  var INFO = SVG + '<circle cx="12" cy="12" r="9.5"></circle><path d="M12 11v6"></path><circle cx="12" cy="7.7" r="1" fill="currentColor" stroke="none"></circle></svg>';
  var HOME = SVG + '<path d="M4 11.5L12 4l8 7.5"></path><path d="M6.5 9.8V20h11V9.8"></path></svg>';

  var books = window.initWorkbooksModule({
    escapeHtml: escapeHtml, PAPERCLIP_ICON_SVG: CLIP, INFO_ICON_SVG: INFO,
    getHomeIcon: function(){ return HOME; },
    openSpeakers: function(){ open("speakers"); },
    readRecord: function(){ try{ return JSON.parse(get("liteWorkbooks")); }catch(e){ return null; } },
    writeRecord: function(json, t){ set("liteWorkbooks", JSON.stringify({c: json, t: t})); }
  });
  var s89 = window.initS89FillModule({
    escapeHtml: escapeHtml, PAPERCLIP_ICON_SVG: CLIP,
    getSyncId: function(){ return ""; },
    fetchCloudPath: function(){ return Promise.resolve(null); },
    patchCloud: function(){ return Promise.resolve(); }
  });

  var RENDER = { look: renderLook, s89: s89.renderSettingsTabS89Fill, books: function(){ books.renderSettingsTabWorkbooks(); },
    speakers: function(){ books.renderSettingsTabSpeakers(); } };
  var buttons = Array.prototype.slice.call(document.querySelectorAll("[data-tab]"));
  function open(tab){
    if(!RENDER[tab]) tab = "look";
    set("liteTab", tab);
    buttons.forEach(function(b){ b.classList.toggle("active", b.getAttribute("data-tab") === tab); });
    content.scrollTop = 0;
    RENDER[tab]();
  }
  buttons.forEach(function(b){ b.addEventListener("click", function(){ open(b.getAttribute("data-tab")); }); });

  applyLook();
  open(get("liteTab"));
})();
