/* ===========================================================================
   automation.js
   Версия: 1.1 (03.12)
   1.1 (03.12): у плиток режима полёта и точки доступа в шторке нет надписей, а расположение у каждого своё — под каждой функцией блок «Плитка в шторке»: кнопка «Показать плитку» (мост automationTeach: открывается шторка, пользователь касается нужной иконки, оболочка запоминает место) и «Забыть» (automationTileClear). Шторка открывается свайпом из правой части строки состояния (правее камеры). В «Что видит служба» теперь ещё и нажимаемые узлы шторки.
   1.0 (02.12)
   1.0 (02.12): вкладка «Автоматизация» (set2s_19, кнопка settingsTabSet2Btn19; в режиме колеса рядом с «Системой» и «Сохранением загрузок»).
   Режим полёта и точка доступа по расписанию. Телефон без root не даёт приложению переключать их напрямую, поэтому оболочка Android
   (мост LifeTrackerNative: automationGet / automationSave / automationRunNow / automationDiag / automationClearLog /
   automationOpenAccessibility / automationOpenAppInfo; AutomationSchedule.kt, AutomationAccessibilityService.kt) в нужное время сама будит экран,
   открывает шторку быстрых настроек и нажимает на плитку — как это сделал бы человек. Для этого пользователь один раз включает службу доступности
   «LifeTracker: автоматизация». Страница только показывает правила и передаёт изменения; все решения принимает оболочка.
   Правило: «включить в ЧЧ:ММ» и/или «выключить в ЧЧ:ММ» в выбранные дни недели (выключение раньше включения приходится на следующие сутки:
   23:00 → 07:00). Настройки хранятся на устройстве, в облако и экспорт не входят (на другом телефоне другая прошивка и другие плитки).
   Точка входа — window.AutomationTabMod.render(); my.js зовёт её из switchSettingsTab.
   =========================================================================== */
(function(){
  "use strict";

  var ROOT_ID = "autRoot";
  var FEATURES = [
    { key: "airplane", title: "Режим полёта", hint: "Пока режим полёта включён, нет связи и интернета (в том числе у агентов во вкладке Claude)." },
    { key: "hotspot", title: "Точка доступа", hint: "Раздача интернета по Wi-Fi. Режим полёта выключает точку доступа, а при включённом режиме полёта её не включить." }
  ];
  var DAY_NAMES = ["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"];
  var MAX_RULES = 8;
  var DEFAULT_RULE = { on: 23 * 60, off: 7 * 60, days: 127 };
  var statusText = "";
  var statusCls = "";
  var refreshTimers = [];

  function bridge(){
    var b = window.LifeTrackerNative;
    return (b && typeof b.automationGet === "function" && typeof b.automationSave === "function" && typeof b.automationTeach === "function") ? b : null;
  }
  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
    });
  }
  function readState(){
    var b = bridge(); if(!b) return null;
    try{ return JSON.parse(b.automationGet() || "{}"); }catch(e){ return null; }
  }
  function p2(n){ return (n < 10 ? "0" : "") + n; }
  function minToStr(m){ return p2(Math.floor(m / 60)) + ":" + p2(m % 60); }
  function strToMin(s){
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(s || ""));
    if(!m) return -1;
    var h = parseInt(m[1], 10), mi = parseInt(m[2], 10);
    if(h > 23 || mi > 59) return -1;
    return h * 60 + mi;
  }
  function fmtTime(ms){
    if(!ms) return "";
    var d = new Date(ms);
    return p2(d.getDate()) + "." + p2(d.getMonth() + 1) + " " + p2(d.getHours()) + ":" + p2(d.getMinutes());
  }
  function fmtNext(ms){
    var d = new Date(ms);
    var wd = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"][d.getDay()];
    return wd + " " + p2(d.getDate()) + "." + p2(d.getMonth() + 1) + " в " + p2(d.getHours()) + ":" + p2(d.getMinutes());
  }
  function titleOf(key){
    for(var i = 0; i < FEATURES.length; i++) if(FEATURES[i].key === key) return FEATURES[i].title;
    return key === "diag" ? "Что видит служба" : String(key || "");
  }

  function ensureStyle(){
    if(document.getElementById("autStyle")) return;
    var st = document.createElement("style");
    st.id = "autStyle";
    st.textContent =
      ".aut-intro{font-size:14px;color:var(--ink,#3b3350);margin:0 0 6px;line-height:1.4;}" +
      ".aut-hint{font-size:12px;color:var(--ink-soft,#6a6080);margin:0 0 8px;line-height:1.35;}" +
      ".aut-h{font-size:16px;font-weight:700;color:var(--ink,#3b3350);margin:16px 0 6px;}" +
      ".aut-card{border:1px solid var(--wood,#8f7fb8);border-radius:12px;padding:10px 12px;margin:0 0 10px;background:var(--parchment,#f4f0f8);}" +
      ".aut-card.off{opacity:.92;}" +
      ".aut-top{display:flex;align-items:center;justify-content:space-between;gap:10px;}" +
      ".aut-name{font-size:15px;font-weight:700;color:var(--ink,#3b3350);}" +
      ".aut-switch{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--ink,#3b3350);flex-shrink:0;}" +
      ".aut-switch input{width:22px;height:22px;accent-color:var(--wood,#8f7fb8);}" +
      ".aut-rule{border-top:1px dashed var(--wood,#8f7fb8);margin:8px 0 0;padding:8px 0 0;}" +
      ".aut-line{display:flex;align-items:center;gap:8px;margin:0 0 6px;font-size:14px;color:var(--ink,#3b3350);}" +
      ".aut-line input[type=checkbox]{width:20px;height:20px;accent-color:var(--wood,#8f7fb8);flex-shrink:0;}" +
      ".aut-line .lbl{min-width:104px;}" +
      ".aut-line input[type=time]{font:inherit;font-size:16px;padding:5px 8px;border-radius:10px;border:1px solid var(--wood,#8f7fb8);background:#fff;color:var(--ink,#3b3350);}" +
      ".aut-line input[type=time]:disabled{opacity:.45;}" +
      ".aut-days{display:flex;flex-wrap:wrap;gap:5px;margin:2px 0 6px;}" +
      ".aut-day{font:inherit;font-size:12px;font-weight:700;min-width:38px;padding:7px 4px;border-radius:9px;border:1px solid var(--wood,#8f7fb8);" +
      "background:var(--parchment,#f4f0f8);color:var(--wood-dark,#6a5a91);cursor:pointer;}" +
      ".aut-day.on{background:var(--wood,#8f7fb8);color:var(--parchment,#f4f0f8);}" +
      ".aut-btns{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 0;}" +
      ".aut-btn{font:inherit;font-size:13px;font-weight:600;padding:8px 10px;border-radius:10px;border:1px solid var(--wood,#8f7fb8);" +
      "background:var(--parchment,#f4f0f8);color:var(--wood-dark,#6a5a91);cursor:pointer;}" +
      ".aut-btn.main{background:var(--wood,#8f7fb8);color:var(--parchment,#f4f0f8);}" +
      ".aut-btn.danger{color:var(--status-err,#b0432e);border-color:var(--status-err,#b0432e);}" +
      ".aut-tile{border-top:1px dashed var(--wood,#8f7fb8);margin:8px 0 0;padding:8px 0 0;}" +
      ".aut-svc{font-size:14px;line-height:1.4;margin:0 0 6px;}" +
      ".aut-svc.ok{color:var(--status-ok,#2fa15f);}" +
      ".aut-svc.bad{color:var(--status-err,#b0432e);}" +
      ".aut-next{font-size:13px;color:var(--ink-soft,#6a6080);margin:2px 0 8px;}" +
      ".aut-log{font-size:12px;line-height:1.4;color:var(--ink,#3b3350);margin:0;padding:0;list-style:none;}" +
      ".aut-log li{border-top:1px solid rgba(143,127,184,.35);padding:5px 0;word-break:break-word;}" +
      ".aut-log li.bad{color:var(--status-err,#b0432e);}" +
      ".aut-status{font-size:13px;line-height:1.35;min-height:18px;margin:6px 0 0;color:var(--ink-soft,#6a6080);}" +
      ".aut-status.ok{color:var(--status-ok,#2fa15f);}" +
      ".aut-status.err{color:var(--status-err,#b0432e);}";
    document.head.appendChild(st);
  }

  function setStatus(text, cls){
    statusText = text || "";
    statusCls = cls || "";
    var el = document.getElementById("autStatus");
    if(el){ el.className = "aut-status " + statusCls; el.textContent = statusText; }
  }

  // ---------- блоки ----------

  function serviceBlock(st){
    var sv = st.service || {};
    var h = '<div class="aut-card"><div class="aut-name">Служба доступности</div>';
    if(sv.enabled && sv.connected){
      h += '<div class="aut-svc ok">✓ Работает: приложение может нажимать на плитки шторки.</div>';
    } else if(sv.enabled){
      h += '<div class="aut-svc bad">Включена в настройках, но система её ещё не запустила. Выключите и снова включите «LifeTracker: автоматизация» в настройках доступности.</div>' +
        '<div class="aut-btns"><button type="button" class="aut-btn main" data-act="open-acc">Открыть настройки доступности</button></div>';
    } else {
      h += '<div class="aut-svc bad">✗ Не включена. Без неё приложение не может нажимать на плитки.</div>' +
        '<div class="aut-hint">' + (st.sdk >= 33 ? '1) Откройте «Данные о приложении», нажмите ⋮ вверху справа и выберите «Разрешить ограниченные настройки» (Android 13 и новее блокирует службы доступности у приложений не из магазина). ' : '') +
        (st.sdk >= 33 ? '2) ' : '') + 'Откройте настройки доступности, найдите «LifeTracker: автоматизация» (может лежать в «Установленные службы» или «Скачанные приложения») и включите её.</div>' +
        '<div class="aut-btns">' +
          (st.sdk >= 33 ? '<button type="button" class="aut-btn" data-act="open-info">Данные о приложении</button>' : '') +
          '<button type="button" class="aut-btn main" data-act="open-acc">Открыть настройки доступности</button></div>';
    }
    h += '</div>';
    return h;
  }

  function ruleHtml(f, r, i){
    var onOn = r.on >= 0, offOn = r.off >= 0;
    var days = "";
    for(var d = 0; d < 7; d++){
      days += '<button type="button" class="aut-day' + ((r.days & (1 << d)) ? " on" : "") + '" data-act="day" data-d="' + d + '">' + DAY_NAMES[d] + '</button>';
    }
    return '<div class="aut-rule" data-f="' + f + '" data-i="' + i + '">' +
      '<label class="aut-line"><input type="checkbox" class="aut-onck"' + (onOn ? " checked" : "") + '><span class="lbl">Включить в</span>' +
        '<input type="time" class="aut-ont" value="' + minToStr(onOn ? r.on : DEFAULT_RULE.on) + '"' + (onOn ? "" : " disabled") + '></label>' +
      '<label class="aut-line"><input type="checkbox" class="aut-offck"' + (offOn ? " checked" : "") + '><span class="lbl">Выключить в</span>' +
        '<input type="time" class="aut-offt" value="' + minToStr(offOn ? r.off : DEFAULT_RULE.off) + '"' + (offOn ? "" : " disabled") + '></label>' +
      '<div class="aut-days">' + days + '</div>' +
      '<div class="aut-btns"><button type="button" class="aut-btn danger" data-act="del">Удалить правило</button></div>' +
    '</div>';
  }

  function featureBlock(meta, st){
    var f = st[meta.key] || { enabled: false, rules: [] };
    var rules = f.rules || [];
    var h = '<div class="aut-card' + (f.enabled ? "" : " off") + '" data-f="' + meta.key + '">' +
      '<div class="aut-top"><div class="aut-name">' + esc(meta.title) + '</div>' +
      '<label class="aut-switch"><span>По расписанию</span><input type="checkbox" class="aut-master"' + (f.enabled ? " checked" : "") + '></label></div>' +
      '<div class="aut-hint">' + esc(meta.hint) + '</div>';
    for(var i = 0; i < rules.length; i++) h += ruleHtml(meta.key, rules[i], i);
    if(!rules.length) h += '<div class="aut-hint">Правил нет. Добавьте правило: например, включать режим полёта в 23:00 и выключать в 07:00.</div>';
    var taught = !!(st.tiles && st.tiles[meta.key]);
    h += '<div class="aut-tile"><div class="aut-svc ' + (taught ? 'ok' : 'bad') + '">Плитка в шторке: ' + (taught ? '✓ запомнена' : '✗ не показана — без этого переключать нечего') + '</div>' +
      '<div class="aut-btns"><button type="button" class="aut-btn main" data-act="teach">' + (taught ? 'Показать заново' : 'Показать плитку') + '</button>' +
      (taught ? '<button type="button" class="aut-btn danger" data-act="tile-clear">Забыть</button>' : '') + '</div></div>';
    h += '<div class="aut-btns">' +
      (rules.length < MAX_RULES ? '<button type="button" class="aut-btn main" data-act="add">+ Правило</button>' : '') +
      '<button type="button" class="aut-btn" data-act="now-on">Включить сейчас</button>' +
      '<button type="button" class="aut-btn" data-act="now-off">Выключить сейчас</button></div>' +
      '</div>';
    return h;
  }

  function logHtml(st){
    var log = st.log || [];
    if(!log.length) return '<div class="aut-hint">Журнал пуст. Здесь появятся результаты: что и когда переключили, а если не вышло — почему.</div>';
    var h = '<ul class="aut-log">';
    for(var i = 0; i < log.length; i++){
      var e = log[i];
      var act = e.f === "diag" ? "" : (e.on ? "включить" : "выключить");
      h += '<li class="' + (e.ok ? "" : "bad") + '">' + esc(fmtTime(e.t)) + ' · <b>' + esc(titleOf(e.f)) + '</b>' + (act ? ' → ' + act : '') +
        ' · ' + esc(e.src || "") + ' · ' + (e.ok ? "✓ " : "✗ ") + esc(e.text || "") + '</li>';
    }
    return h + '</ul>';
  }

  function nextHtml(st){
    if(!st.next) return '<div class="aut-next">Ближайшее действие: нет (расписание выключено или пусто).</div>';
    return '<div class="aut-next">Ближайшее действие: ' + esc(titleOf(st.next.feature)) + ' — ' + (st.next.on ? "включить" : "выключить") + ', ' + esc(fmtNext(st.next.at)) + '.</div>';
  }

  function render(){
    var c = document.getElementById("settingsTabContent");
    if(!c) return;
    ensureStyle();
    var b = bridge();
    if(!b){
      c.innerHTML =
        '<h3 class="common-tab-title">Автоматизация</h3>' +
        '<div class="mood-diagram-empty">Требуется обновить приложение. Вкладка «Автоматизация» работает только в приложении (APK) с обновлённой оболочкой.</div>';
      return;
    }
    var st = readState();
    if(!st || !st.airplane){
      c.innerHTML = '<h3 class="common-tab-title">Автоматизация</h3><div class="mood-diagram-empty">Не удалось получить настройки.</div>';
      return;
    }
    var feats = "";
    for(var i = 0; i < FEATURES.length; i++) feats += featureBlock(FEATURES[i], st);
    c.innerHTML =
      '<div id="' + ROOT_ID + '">' +
        '<h3 class="common-tab-title">Автоматизация</h3>' +
        '<div class="aut-intro">Режим полёта и точка доступа включаются и выключаются сами в заданное время.</div>' +
        '<div class="aut-hint">Как это работает: в нужный момент приложение будит экран, свайпом открывает шторку быстрых настроек (из правой части строки состояния, правее камеры), нажимает на плитку «Режим полёта» или «Точка доступа», ' +
          'проверяет результат и гасит экран обратно — как сделал бы человек. У плиток нет названий, а расположение у каждого своё, поэтому один раз покажите приложению, где они: кнопка «Показать плитку» откроет шторку, а вы коснётесь нужного значка (плитка при этом не сработает). Переставили плитки — покажите заново. Если телефон был выключен в нужное время, последнее пропущенное действие (не старше 2 часов) выполнится при включении.</div>' +
        serviceBlock(st) +
        nextHtml(st) +
        feats +
        '<div class="aut-hint">Если на телефоне стоит блокировка экрана (PIN, отпечаток), шторка на заблокированном экране может не дать нажать плитку — особенно «Точку доступа»: ' +
          'тогда в журнале будет причина. Если плитку не удаётся найти или нажать, нажмите «Что видит служба» (шторка откроется, а в журнал попадёт список узлов) и пришлите журнал.</div>' +
        '<div class="aut-h">Журнал</div>' +
        '<div id="autLog">' + logHtml(st) + '</div>' +
        '<div class="aut-btns"><button type="button" class="aut-btn" data-act="diag">Что видит служба</button>' +
          '<button type="button" class="aut-btn danger" data-act="clear-log">Очистить журнал</button></div>' +
        '<div class="aut-status ' + statusCls + '" id="autStatus">' + esc(statusText) + '</div>' +
      '</div>';
    bind();
  }

  // обновить только журнал и «ближайшее действие» (чтобы не сбрасывать прокрутку и открытые окна выбора времени)
  function refreshLog(){
    var box = document.getElementById("autLog");
    if(!box) return;
    var st = readState();
    if(st) box.innerHTML = logHtml(st);
  }
  function scheduleLogRefresh(){
    refreshTimers.forEach(function(t){ clearTimeout(t); });
    refreshTimers = [3000, 7000, 12000, 20000].map(function(ms){ return setTimeout(refreshLog, ms); });
  }

  // ---------- правка правил ----------

  function collect(st){
    var out = {};
    FEATURES.forEach(function(m){
      var f = st[m.key] || { enabled: false, rules: [] };
      out[m.key] = { enabled: !!f.enabled, rules: (f.rules || []).map(function(r){ return { on: r.on, off: r.off, days: r.days }; }) };
    });
    return out;
  }
  function save(model, okText){
    var b = bridge(); if(!b) return false;
    var ok = false;
    try{ ok = !!b.automationSave(JSON.stringify(model)); }catch(e){ ok = false; }
    setStatus(ok ? (okText || "Сохранено.") : "Не удалось сохранить расписание.", ok ? "ok" : "err");
    render();
    return ok;
  }

  function onClick(ev){
    var b = bridge(); if(!b) return;
    var t = ev.target;
    while(t && t.nodeType === 1 && !(t.getAttribute && t.getAttribute("data-act"))) t = t.parentNode;
    if(!t || t.nodeType !== 1) return;
    var act = t.getAttribute("data-act");
    if(act === "open-acc"){ try{ b.automationOpenAccessibility(); }catch(e){} return; }
    if(act === "open-info"){ try{ b.automationOpenAppInfo(); }catch(e){} return; }
    if(act === "clear-log"){ try{ b.automationClearLog(); }catch(e){} setStatus("Журнал очищен.", ""); render(); return; }
    if(act === "diag"){
      var okd = false;
      try{ okd = !!b.automationDiag(); }catch(e){}
      setStatus(okd ? "Шторка откроется на несколько секунд, результат появится в журнале." : "Не получилось: включите службу доступности.", okd ? "ok" : "err");
      scheduleLogRefresh();
      refreshLog();
      return;
    }
    var card = t; while(card && !(card.getAttribute && card.getAttribute("data-f"))) card = card.parentNode;
    if(!card) return;
    var f = card.getAttribute("data-f");
    if(act === "teach"){
      var okt = false;
      try{ okt = !!b.automationTeach(f); }catch(e){}
      setStatus(okt ? "Сейчас откроется шторка. Коснитесь значка «" + titleOf(f) + "» — приложение запомнит его место." : "Не получилось: включите службу доступности (см. выше).", okt ? "ok" : "err");
      scheduleLogRefresh();
      return;
    }
    if(act === "tile-clear"){
      try{ b.automationTileClear(f); }catch(e){}
      setStatus("Плитка забыта.", "");
      render();
      return;
    }
    if(act === "now-on" || act === "now-off"){
      var okn = false;
      try{ okn = !!b.automationRunNow(f, act === "now-on"); }catch(e){}
      setStatus(okn ? "Задание отправлено: шторка откроется на несколько секунд, итог появится в журнале." : "Не получилось: включите службу доступности (см. выше).", okn ? "ok" : "err");
      scheduleLogRefresh();
      refreshLog();
      return;
    }
    var st = readState(); if(!st) return;
    var model = collect(st);
    var rules = model[f].rules;
    if(act === "add"){
      if(rules.length >= MAX_RULES){ setStatus("Правил не больше " + MAX_RULES + ".", "err"); return; }
      rules.push({ on: DEFAULT_RULE.on, off: DEFAULT_RULE.off, days: DEFAULT_RULE.days });
      save(model, "Правило добавлено: 23:00 → 07:00 каждый день. Поменяйте время и дни.");
      return;
    }
    var ruleEl = t; while(ruleEl && !(ruleEl.getAttribute && ruleEl.getAttribute("data-i"))) ruleEl = ruleEl.parentNode;
    if(!ruleEl) return;
    var i = parseInt(ruleEl.getAttribute("data-i"), 10);
    if(!(i >= 0 && i < rules.length)) return;
    if(act === "del"){
      rules.splice(i, 1);
      save(model, "Правило удалено.");
    } else if(act === "day"){
      var d = parseInt(t.getAttribute("data-d"), 10);
      var days = rules[i].days ^ (1 << d);
      if((days & 127) === 0){ setStatus("Нужен хотя бы один день недели.", "err"); return; }
      rules[i].days = days & 127;
      save(model);
    }
  }

  function onChange(ev){
    var b = bridge(); if(!b) return;
    var t = ev.target;
    if(!t || !t.classList) return;
    var card = t; while(card && !(card.getAttribute && card.getAttribute("data-f"))) card = card.parentNode;
    if(!card) return;
    var f = card.getAttribute("data-f");
    var st = readState(); if(!st) return;
    var model = collect(st);
    if(t.classList.contains("aut-master")){
      model[f].enabled = !!t.checked;
      var sv = st.service || {};
      save(model, t.checked ? (sv.enabled ? "Расписание включено." : "Расписание включено, но служба доступности не включена — без неё ничего не переключится.") : "Расписание выключено.");
      return;
    }
    var ruleEl = t; while(ruleEl && !(ruleEl.getAttribute && ruleEl.getAttribute("data-i"))) ruleEl = ruleEl.parentNode;
    if(!ruleEl) return;
    var i = parseInt(ruleEl.getAttribute("data-i"), 10);
    var rules = model[f].rules;
    if(!(i >= 0 && i < rules.length)) return;
    var r = rules[i];
    if(t.classList.contains("aut-onck")){
      if(t.checked){ var o = strToMin((ruleEl.querySelector(".aut-ont") || {}).value); r.on = o >= 0 ? o : DEFAULT_RULE.on; }
      else { if(r.off < 0){ setStatus("В правиле нужно хотя бы одно действие: включить или выключить.", "err"); render(); return; } r.on = -1; }
    } else if(t.classList.contains("aut-offck")){
      if(t.checked){ var o2 = strToMin((ruleEl.querySelector(".aut-offt") || {}).value); r.off = o2 >= 0 ? o2 : DEFAULT_RULE.off; }
      else { if(r.on < 0){ setStatus("В правиле нужно хотя бы одно действие: включить или выключить.", "err"); render(); return; } r.off = -1; }
    } else if(t.classList.contains("aut-ont")){
      var m1 = strToMin(t.value);
      if(m1 < 0){ render(); return; }
      r.on = m1;
    } else if(t.classList.contains("aut-offt")){
      var m2 = strToMin(t.value);
      if(m2 < 0){ render(); return; }
      r.off = m2;
    } else {
      return;
    }
    save(model);
  }

  function bind(){
    var root = document.getElementById(ROOT_ID);
    if(!root) return;
    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
  }

  // Вернулись в приложение (например, из настроек доступности): перечитать состояние службы и журнал.
  document.addEventListener("visibilitychange", function(){
    if(!document.hidden && document.getElementById(ROOT_ID)) render();
  });

  window.AutomationTabMod = { render: render };
})();
