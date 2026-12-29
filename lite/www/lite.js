/* lite.js — версия 2.1 (29.12): убран переход на «Выступающих» после загрузки (workbooks.js 4.8). 2.0 (29.12): вкладка «Внешний вид» названа «Настройки», кнопка «Проверить обновления приложения» (скачивание полного APK). 1.4 (28.12): из «Внешнего вида» убран «Размер шрифта» (на «Выступающих» есть «Аа»), масштаб текста постоянный 130 %. 1.3 (28.12): вкладка «Выступающие». 1.2 (27.12): по умолчанию тема «Аметист и слоновая кость», язычки 100 %, шрифт 130 %. Запуск мини-приложения: четыре нижние вкладки. Синхронизации нет: всё хранится на устройстве. */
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

  // Обычный размер текста мини-приложения, % (значки и язычки не меняются).
  var TEXT_ZOOM = 130;

  function applyLook(){
    if(window.LiteNative) window.LiteNative.setTextZoom(TEXT_ZOOM);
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
    var id = themeId(), size = tabSize();
    content.innerHTML =
      '<div class="settings-gear-tab">' +
      '<h3 class="common-tab-title">Настройки</h3>' +
      '<div class="settings-row" style="border-bottom:none;"><span>Тема</span></div>' +
      '<div class="theme-picker"><div class="theme-dots" id="settingsThemeDots" style="display:grid;grid-template-columns:repeat(7,max-content);align-items:center;"></div>' +
      '<label class="black-level-row"><span>Глубина чёрного</span><input type="range" min="0" max="100" step="1" value="' + blackLevel() + '"' + (id < 8 ? ' disabled' : '') + '></label></div>' +
      '<div class="settings-row settings-row-book-cols" style="margin-top:14px;"><span>Размер язычков</span>' +
      '<div class="settings-book-cols-options" style="flex-wrap:wrap;row-gap:8px;">' +
      T.TAB_SIZES.map(function(p){
        return '<label class="settings-book-cols-opt"><input type="checkbox" data-size="' + p + '"' + (p === size ? ' checked' : '') + '><span>' + p + '%</span></label>';
      }).join("") +
      '</div></div>' +
      (window.LiteNative && window.LiteNative.updateState ?
        '<div class="lite-update"><button type="button" class="workbooks-run-btn" id="liteUpdateBtn"></button>' +
        '<div class="lite-update-note" id="liteUpdateNote"></div></div>' : '') +
      '</div>';
    bindUpdate();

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
  }

  // Обновление приложения: только по кнопке, APK скачивается целиком (LiteUpdater.kt).
  var updTimer = null, updPrev = "";

  function updState(){ try{ return JSON.parse(window.LiteNative.updateState()); }catch(e){ return {state: "idle"}; } }
  function mb(n){ return (n / 1048576).toFixed(1).replace(".", ",") + " МБ"; }

  function paintUpdate(){
    clearTimeout(updTimer);
    var btn = document.getElementById("liteUpdateBtn"), note = document.getElementById("liteUpdateNote");
    var u = updState(), s = u.state;
    // скачивание закончилось — сразу открыть установщик (и тогда, когда открыта другая вкладка)
    if(updPrev === "downloading" && s === "ready") window.LiteNative.installUpdate();
    updPrev = s;
    if(s === "checking" || s === "downloading") updTimer = setTimeout(paintUpdate, 400);
    if(!btn || !note) return;
    var text = "Проверить обновления приложения", info = "Установлена версия " + u.installed;
    if(s === "checking"){ text = "Проверяю…"; }
    else if(s === "latest"){ info = "Обновлений нет. " + info; }
    else if(s === "available"){ text = "Скачать и установить"; info = "Доступна версия " + u.latest + (u.size ? ", " + mb(u.size) : "") + ". " + info; }
    else if(s === "downloading"){ text = "Скачиваю…"; info = mb(u.done) + (u.size ? " из " + mb(u.size) : ""); }
    else if(s === "ready"){ text = "Установить"; info = "Версия " + u.latest + " скачана."; }
    if(u.error) info = u.error;
    btn.textContent = text;
    note.textContent = info;
    btn.disabled = s === "checking" || s === "downloading";
  }

  function bindUpdate(){
    var btn = document.getElementById("liteUpdateBtn");
    if(!btn) return;
    btn.addEventListener("click", function(){
      var s = updState().state;
      if(s === "available") window.LiteNative.downloadUpdate();
      else if(s === "ready") window.LiteNative.installUpdate();
      else window.LiteNative.checkUpdate();
      paintUpdate();
    });
    paintUpdate();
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
