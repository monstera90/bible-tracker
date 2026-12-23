/* ===========================================================================
   automation.js
   Версия: 4.4 (23.12) — тёмные темы: белые меню, окна и поля берут цвет темы.
   Версия: 4.3 (10.12)
   4.3 (10.12): у событий Wi-Fi под списком сетей — ручной ввод названия («Вручную» + «Задать», можно Enter). Сохранённые сети Android приложениям не отдаёт (с Android 10), поэтому в списке есть не все запомненные телефоном сети; введённое имя пишется в карточку как есть (регистр и пробелы важны — как в списке Wi-Fi телефона) и появляется в списке выбора. Ввод доступен и без геолокации. Откат: automation.js 4.2.
   Версия: 4.2 (09.12)
   4.2 (09.12): служба доступности включена, но работает неправильно (поле `service.stuck` в automationGet: система её не запустила, она не видит окон или не принимает жесты) — блок «Служба доступности» пишет «Работает неправильно» и просит выключить разрешение и включить снова (кнопки «Открыть настройки доступности» и, на Android 13+, «Данные о приложении»); у старых сборок APK поля нет — остаётся прежний вид. Оболочка сама показывает окно при входе в приложение и уведомление (AutomationSchedule.promptIfStuck / markStuck). Откат: automation.js 4.1.
   4.1 (07.12): у собственных карточек два новых события — «Подключение к сети Wi-Fi» и «Отключение от сети Wi-Fi»: под выбором события появляется список сетей («Сеть»; мост automationWifiList — текущая, виденные ранее, найденные поиском), подсказки про доступ к геолокации (без неё Android не называет сети; мост automationWifiRequestPermission, итог window.__ltOnWifiPermission) и кнопка «Обновить список». Выбранная сеть хранится в карточке (поле ssid), карточку без сети включить нельзя. Откат: automation.js 4.0.
   Версия: 4.0 (07.12)
   Версия: 3.1 (05.12)
   3.1 (05.12): экран «i»: описание сокращено в несколько раз и стоит под блоками «Проверка» и «Журнал» (они подняты наверх). Откат: automation.js 3.0.

   3.0 (03.12): верхние блоки вкладки — «Служба доступности», «Цвета значков шторки», «Отключение режима в кармане» и галочка «Блокировать действия пользователя» — стали сворачиваемыми карточками, как карточки автоматизаций: у свёрнутой видны название и краткий итог (✓ / ✗), открыта не больше одной на всю вкладку (общий openCardId), касание мимо сворачивает, при заходе на вкладку все свёрнуты. У галочки блокировки переключатель «Вкл» остаётся в заглавии свёрнутой карточки. Откат: automation.js 2.9.
   2.9 (03.12): если служба доступности раньше работала, а теперь выключена (разрешение отозвано; поле `service.revoked` в automationGet), блок «Служба доступности» пишет «Отключена» и прямо просит включить её снова (кнопки «Открыть настройки доступности» и, на Android 13+, «Данные о приложении»); у старых сборок APK поля нет — остаётся прежнее «Не включена». Оболочка сама спрашивает про отозванную службу окном при возврате в приложение и уведомлением (AutomationSchedule.promptIfRevoked). Откат: automation.js 2.8.
   2.8 (03.12): (1) убран текст-подсказка «Сейчас откроется шторка…» после «Запомнить» у цветов значков (итог по-прежнему приходит из журнала); (2) кнопка блока «Отключение режима в кармане» на Xiaomi / Redmi / Poco (HyperOS, MIUI) — «Открыть настройки блокировки экрана» (там лежит «Режим в кармане»), у остальных телефонов — прежняя «Открыть настройки экрана»; (3) в ряду кнопок внизу справа на главном экране вкладки на месте «+» стоит «домик»-заглушка (никуда не ведёт, как на экране «i» он на этом же месте), а «i» и «+» сдвинуты левее. Откат: automation.js 2.7.
   2.7 (03.12): (1) цвета значков «включён» / «выключен» теперь общие: один блок «Цвета значков шторки» вверху вкладки (мост automationColorLearn: шторка открывается, вы касаетесь значка в нужном состоянии), у значков карточки остаётся только выбор действия; (2) после «Добавить значок», «Запомнить» и «Проверить» вкладка сама обновляется, как только задание закончилось (раньше — только после сворачивания и разворачивания карточки), в строке состояния — итог из журнала; (3) касание мимо развёрнутой карточки сворачивает её. Откат: automation.js 2.6.
   2.6 (03.12): у каждого значка карточки выбор действия «Переключить» / «Включить» / «Выключить» (мост automationTileSetAction) и две кнопки «Запомнить» для цветов «включён» и «выключен» (мост automationTileLearn): по цвету значка на снимке экрана служба понимает, нажат ли значок сейчас. Откат: automation.js 2.5.
   2.5 (03.12): журнал, «Что видит служба», «Очистить журнал» и кнопки «Проверить» убраны с главного экрана в экран «i» (там же описание); у карточки на главном экране остаётся «Удалить карточку». Откат: automation.js 2.4.
   2.4 (03.12): (1) карточки автоматизаций свёрнуты: открыта не больше одной (по стрелке или по названию), у свёрнутой видны название, переключатель «Вкл» и краткая сводка (событие, время, число значков); новая карточка открывается сразу; при заходе на вкладку все свёрнуты. (2) Вверху блок «Отключение режима в кармане»: состояние (поле `pocket` в automationGet: включён / выключен / не определён) и кнопка «Открыть настройки экрана» (мост automationOpenDisplaySettings). Откат: automation.js 2.3.
   2.3 (03.12): одна галочка на всю вкладку «Блокировать действия пользователя на время выполнения действий» (мост automationSetBlockTouch, состояние — поле blockTouch в automationGet): пока служба нажимает на значки, касания пользователя не доходят до экрана. Шторка после действий закрывается свайпом вверх по правой части экрана (описание в «i» обновлено). Откат: automation.js 2.2.
   2.2 (03.12): кнопки «i» и «+» — как на других вкладках (вкладка «Виджеты»): ряд `.mdeditor-fab-row` из кнопок `.mdeditor-fab-btn` 30×30 в правом нижнем углу окна; «i» открывает отдельный экран описания, «домик» возвращает на вкладку. Откат: automation.js 2.1.
   2.1 (03.12): встроенные «Режим полёта» и «Точка доступа» убраны — человек сам решает, что автоматизировать: остались только собственные карточки («+»). Откат: automation.js 2.0.
   2.0 (03.12): (1) все описания убраны с экрана в кнопку «i» внизу — на экране только названия функций, состояния и кнопки; (2) кнопка «+» внизу добавляет собственную карточку (не привязана к режиму полёта или точке доступа): заглавие, событие («По расписанию» / «Начало тренировки» / «Окончание тренировки») и список значков шторки («Добавить значок» → касание иконки в открытой шторке); значки нажимаются по очереди с паузой в доли секунды; вместо «Включить» / «Выключить» одна кнопка «Проверить». «По расписанию» у карточки — правила «нажать в ЧЧ:ММ» в выбранные дни (механизм расписания тот же, что у режима полёта). Мост: automationCustomSave / automationCustomRun / automationCustomTileDel, значок добавляется через automationTeach("c:" + id); состояние карточек — массив `custom` в automationGet. Откат: automation.js 1.1.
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
  var TRIGGERS = [
    { key: "schedule", title: "По расписанию" },
    { key: "workout_start", title: "Начало тренировки" },
    { key: "workout_end", title: "Окончание тренировки" },
    { key: "wifi_connect", title: "Подключение к сети Wi-Fi" },
    { key: "wifi_disconnect", title: "Отключение от сети Wi-Fi" }
  ];
  function isWifiTrig(k){ return k === "wifi_connect" || k === "wifi_disconnect"; }
  var wifiInfo = null, wifiAt = 0; // список сетей от оболочки (кэш на пару секунд, чтобы не дёргать систему при каждой перерисовке)
  var DAY_NAMES = ["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"];
  var MAX_RULES = 8;
  var MAX_CUSTOM = 20;
  var DEFAULT_CUSTOM_RULE = { on: 8 * 60, off: -1, days: 127 };
  var statusText = "";
  var statusCls = "";
  var refreshTimers = [];
  var infoScreen = false; // открыт экран описания («i»)
  var profScreen = false; // открыт экран «Восстановление профилей автоматизации»
  var profList = null;    // профили из облака (после загрузки): [{id, name, t, cards}]
  var profState = "";     // "" — ещё не грузили, "loading", "ok", "nosync", "err"
  var profArmId = "";
  var profArmAt = 0;
  var nameDraft = null;   // что человек уже ввёл в поле названия устройства (чтобы не потерять при перерисовке)
  var lastPushedFp = "";  // отпечаток профиля, уже отправленного в облако за эту сессию
  var pushTimer = 0, pushBusy = false;
  var RESTORE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"></path><path d="M3.5 4.5v4h4"></path><path d="M12 8v4.5l3 1.8"></path></svg>';
  var PLUS_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"></path><path d="M5 12h14"></path></svg>';
  var INFO_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5.5"></path><circle cx="12" cy="7.6" r="0.6" fill="currentColor"></circle></svg>';
  var HOME_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.5L12 4l8 7.5"></path><path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9"></path><path d="M10 20v-5h4v5"></path></svg>';
  var openCardId = ""; // развёрнутая карточка (одна); остальные свёрнуты
  var CHEV_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg>';
  var delArmId = "";
  var delArmAt = 0;
  var watchTimer = 0; // опрос итога задания (шторка открывается не мгновенно, итог приходит позже)

  function bridge(){
    var b = window.LifeTrackerNative;
    return (b && typeof b.automationGet === "function" && typeof b.automationTeach === "function") ? b : null;
  }
  function customBridge(b){
    return !!(b && typeof b.automationCustomSave === "function" && typeof b.automationCustomRun === "function" && typeof b.automationCustomTileDel === "function");
  }
  // профили в облаке: нужны новая оболочка (мосты профиля) и страница с облачным API (my.js)
  function cloud(){ return window.__ltAutomationCloud || null; }
  function profileBridge(b){
    return !!(b && typeof b.automationProfileGet === "function" && typeof b.automationProfileApply === "function" && cloud());
  }
  function needName(b){
    var c = cloud();
    return profileBridge(b) && !c.getName();
  }
  function hashStr(str){
    var h = 5381;
    for(var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return String(h);
  }
  // Отправить профиль этого устройства (только карточки автоматизаций; разрешения и цвета значков шторки в профиль не входят).
  // Не чаще, чем нужно: если с прошлой отправки ничего не изменилось, в облако не ходим.
  function pushProfile(){
    var c = cloud(), b = bridge();
    if(!c || !b || !profileBridge(b) || !c.ready()) return null;
    var name = c.getName();
    if(!name) return null;
    var json = "";
    try{ json = b.automationProfileGet() || ""; }catch(e){ return null; }
    var cards;
    try{ cards = JSON.parse(json); }catch(e){ return null; }
    if(!Array.isArray(cards)) return null;
    var fp = hashStr(name + "|" + json);
    if(fp === lastPushedFp) return null;
    if(pushBusy){ schedulePush(); return null; }
    pushBusy = true;
    return c.put({ name: name, cards: cards }).then(function(){ lastPushedFp = fp; return true; }).catch(function(){ return false; }).then(function(ok){ pushBusy = false; return ok; });
  }
  function schedulePush(){
    if(pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(function(){ pushTimer = 0; pushProfile(); }, 1200);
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
  function isCustomKey(key){ return typeof key === "string" && key.indexOf("c:") === 0 && key.length > 2; }
  function titleOf(key, st){
    if(isCustomKey(key)){
      var list = (st && st.custom) || [];
      for(var k = 0; k < list.length; k++){
        if(list[k].id === key.slice(2)) return (list[k].title || "").trim() || "Без названия";
      }
      return "Удалённая карточка";
    }
    if(key === "colors") return "Цвета значков";
    return key === "diag" ? "Что видит служба" : String(key || "");
  }
  function up(t, attr){
    while(t && t.nodeType === 1 && !(t.getAttribute && t.getAttribute(attr) != null)) t = t.parentNode;
    return (t && t.nodeType === 1) ? t : null;
  }
  function newId(){
    return "n" + Date.now().toString(36) + Math.floor(Math.random() * 36).toString(36);
  }

  function ensureStyle(){
    if(document.getElementById("autStyle")) return;
    var st = document.createElement("style");
    st.id = "autStyle";
    st.textContent =
      ".aut-hint{font-size:13px;color:var(--ink-soft,#6a6080);margin:0 0 8px;line-height:1.4;}" +
      ".aut-h{font-size:16px;font-weight:700;color:var(--ink,#3b3350);margin:16px 0 6px;}" +
      ".aut-card{border:1px solid var(--wood,#8f7fb8);border-radius:12px;padding:10px 12px;margin:0 0 10px;background:var(--parchment,#f4f0f8);}" +
      ".aut-card.off{opacity:.92;}" +
      ".aut-top{display:flex;align-items:center;justify-content:space-between;gap:10px;}" +
      ".aut-name{font-size:15px;font-weight:700;color:var(--ink,#3b3350);}" +
      ".aut-ctitle{flex:1;min-width:0;font:inherit;font-size:15px;font-weight:700;padding:6px 8px;border-radius:10px;border:1px solid var(--wood,#8f7fb8);background:var(--popup-bg,#fff);color:var(--ink,#3b3350);}" +
      ".aut-switch{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--ink,#3b3350);flex-shrink:0;}" +
      ".aut-switch input{width:22px;height:22px;accent-color:var(--wood,#8f7fb8);}" +
      ".aut-rule{border-top:1px dashed var(--wood,#8f7fb8);margin:8px 0 0;padding:8px 0 0;}" +
      ".aut-line{display:flex;align-items:center;gap:8px;margin:8px 0 6px;font-size:14px;color:var(--ink,#3b3350);}" +
      ".aut-rule .aut-line{margin-top:0;}" +
      ".aut-line input[type=checkbox]{width:20px;height:20px;accent-color:var(--wood,#8f7fb8);flex-shrink:0;}" +
      ".aut-line .lbl{min-width:104px;}" +
      ".aut-line input[type=time],.aut-line select{font:inherit;font-size:16px;padding:5px 8px;border-radius:10px;border:1px solid var(--wood,#8f7fb8);background:var(--popup-bg,#fff);color:var(--ink,#3b3350);}" +
      ".aut-line select{flex:1;min-width:0;}" +
      ".aut-line input[type=text]{flex:1;min-width:0;font:inherit;font-size:16px;padding:5px 8px;border-radius:10px;border:1px solid var(--wood,#8f7fb8);background:var(--popup-bg,#fff);color:var(--ink,#3b3350);}" +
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
      ".aut-trow{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:14px;color:var(--ink,#3b3350);margin:0 0 4px;}" +
      ".aut-trow .aut-btn{padding:4px 10px;}" +
      ".aut-svc{font-size:14px;line-height:1.4;margin:0 0 6px;}" +
      ".aut-svc.ok{color:var(--status-ok,#2fa15f);}" +
      ".aut-svc.bad{color:var(--status-err,#b0432e);}" +
      ".aut-next{font-size:13px;color:var(--ink-soft,#6a6080);margin:2px 0 8px;}" +
      ".aut-log{font-size:12px;line-height:1.4;color:var(--ink,#3b3350);margin:0;padding:0;list-style:none;}" +
      ".aut-log li{border-top:1px solid rgba(143,127,184,.35);padding:5px 0;word-break:break-word;}" +
      ".aut-log li.bad{color:var(--status-err,#b0432e);}" +
      ".aut-status{font-size:13px;line-height:1.35;min-height:18px;margin:6px 0 0;color:var(--ink-soft,#6a6080);}" +
      ".aut-status.ok{color:var(--status-ok,#2fa15f);}" +
      ".aut-status.err{color:var(--status-err,#b0432e);}" +
      ".aut-chev{flex-shrink:0;width:30px;height:30px;padding:3px;border-radius:9px;border:1px solid var(--wood,#8f7fb8);background:var(--parchment,#f4f0f8);color:var(--wood-dark,#6a5a91);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:transform .15s;}" +
      ".aut-chev svg{width:20px;height:20px;}" +
      ".aut-chev.open{transform:rotate(180deg);}" +
      ".aut-headtxt{flex:1;min-width:0;cursor:pointer;}" +
      ".aut-sum{font-size:12px;color:var(--ink-soft,#6a6080);margin:2px 0 0;line-height:1.3;word-break:break-word;}" +
      ".aut-card.closed{margin-bottom:8px;}" +
      ".aut-sum.ok{color:var(--status-ok,#2fa15f);}" +
      ".aut-sum.bad{color:var(--status-err,#b0432e);}" +
      ".aut-pad{height:48px;}" +
      ".aut-info{margin:0;}" +
      ".aut-info p{font-size:13px;line-height:1.4;color:var(--ink,#3b3350);margin:0 0 8px;}" +
      ".aut-info b{color:var(--wood-dark,#6a5a91);}";
    document.head.appendChild(st);
  }

  function setStatus(text, cls){
    statusText = text || "";
    statusCls = cls || "";
    var el = document.getElementById("autStatus");
    if(el){ el.className = "aut-status " + statusCls; el.textContent = statusText; }
  }

  // ---------- описания: всё, что раньше стояло на экране, теперь за кнопкой «i» ----------

  function infoHtml(st){
    var h = "";
    h += '<p><b>Что это.</b> Карточки сами нажимают на значки шторки быстрых настроек по расписанию или событию: приложение будит экран, открывает шторку, нажимает значки и закрывает её.</p>';
    h += '<p><b>Служба доступности.</b> Включите один раз: ' + ((st && st.sdk >= 33) ? '«Данные о приложении» → ⋮ → «Разрешить ограниченные настройки», затем ' : '') + 'настройки доступности → «LifeTracker: автоматизация».</p>';
    h += '<p><b>«+» и значки.</b> Заглавие, событие (расписание, начало или окончание тренировки) и значки: «Добавить значок» → коснитесь иконки в шторке. Действие значка: «Переключить», «Включить» или «Выключить» (нужны запомненные цвета).</p>';
    if(profileBridge(bridge())) h += '<p><b>Профили.</b> Автоматизации этого устройства сами сохраняются в облаке под названием, которое вы указали. Кнопка со стрелкой внизу открывает профили всех устройств: «Применить к этому устройству» заменяет здешние автоматизации. Разрешения и цвета значков шторки в профили не входят — они настраиваются на каждом устройстве отдельно.</p>';
    h += '<p><b>Если не нажимается.</b> Проверьте режим в кармане и блокировку экрана, затем «Что видит служба» и журнал выше.</p>';
    return h;
  }

  // сворачиваемая карточка верхних блоков вкладки: тот же принцип, что у карточек автоматизаций (открыта только одна, общий openCardId)
  function sysCard(id, title, sum, sumCls, body, swHtml){
    var cid = "sys:" + id;
    var open = openCardId === cid;
    var chev = '<button type="button" class="aut-chev' + (open ? " open" : "") + '" data-act="ctoggle" aria-label="' + (open ? "Свернуть" : "Развернуть") + '">' + CHEV_SVG + '</button>';
    var sw = swHtml || "";
    if(!open){
      return '<div class="aut-card closed" data-c="' + cid + '"><div class="aut-top">' + chev +
        '<div class="aut-headtxt" data-act="ctoggle"><div class="aut-name">' + esc(title) + '</div><div class="aut-sum' + (sumCls ? " " + sumCls : "") + '">' + esc(sum) + '</div></div>' + sw + '</div></div>';
    }
    return '<div class="aut-card" data-c="' + cid + '"><div class="aut-top">' + chev +
      '<div class="aut-headtxt" data-act="ctoggle"><div class="aut-name">' + esc(title) + '</div></div>' + sw + '</div>' + body + '</div>';
  }

  // ---------- блоки ----------

  function serviceBlock(st){
    var sv = st.service || {};
    var h = '';
    var sum, sumCls = "bad";
    var stuckBtns = '<div class="aut-btns">' +
      (st.sdk >= 33 ? '<button type="button" class="aut-btn" data-act="open-info">Данные о приложении</button>' : '') +
      '<button type="button" class="aut-btn main" data-act="open-acc">Открыть настройки доступности</button></div>';
    var stuckHint = '<div class="aut-hint" style="margin:0 0 8px;">Служба включена, но система не отдаёт ей управление, поэтому карточки могут ничего не нажимать. Откройте настройки доступности, выключите «LifeTracker: автоматизация» и включите её снова.</div>';
    if(sv.enabled && sv.stuck){ sum = "✗ Работает неправильно — переключите разрешение"; }
    else if(sv.enabled && sv.connected){ sum = "✓ Работает"; sumCls = "ok"; }
    else if(sv.enabled){ sum = "✗ Включена, но не запущена"; }
    else { sum = sv.revoked ? "✗ Отключена — включите снова" : "✗ Не включена"; }
    if(sv.enabled && sv.stuck){
      h += '<div class="aut-svc bad">✗ Работает неправильно</div>' + stuckHint + stuckBtns;
    } else if(sv.enabled && sv.connected){
      h += '<div class="aut-svc ok">✓ Работает</div>';
    } else if(sv.enabled){
      h += '<div class="aut-svc bad">✗ Включена, но не запущена</div>' +
        '<div class="aut-btns"><button type="button" class="aut-btn main" data-act="open-acc">Открыть настройки доступности</button></div>';
    } else {
      h += '<div class="aut-svc bad">' + (sv.revoked ? "✗ Отключена — включите снова" : "✗ Не включена") + '</div>' +
        (sv.revoked ? '<div class="aut-hint" style="margin:0 0 8px;">Служба была включена, но её выключили (или система выключила после обновления). Без неё карточки ничего не нажмут.</div>' : "") +
        '<div class="aut-btns">' +
          (st.sdk >= 33 ? '<button type="button" class="aut-btn" data-act="open-info">Данные о приложении</button>' : '') +
          '<button type="button" class="aut-btn main" data-act="open-acc">Открыть настройки доступности</button></div>';
    }
    return sysCard("svc", "Служба доступности", sum, sumCls, h);
  }

  // общие цвета значков шторки: «включён» и «выключен» запоминаются один раз для всех значков всех карточек
  function colorsReady(st){ var c = st.colors || {}; return !!(c.hasOn && c.hasOff); }
  function colorsBlock(st, b){
    if(typeof b.automationColorLearn !== "function") return "";
    var c = st.colors || {};
    var body = '<div class="aut-trow"><span>Цвет «включён»: ' + (c.hasOn ? "✓ запомнен" : "✗ не запомнен") + '</span>' +
        '<button type="button" class="aut-btn" data-act="color-learn" data-on="1">Запомнить</button></div>' +
      '<div class="aut-trow"><span>Цвет «выключен»: ' + (c.hasOff ? "✓ запомнен" : "✗ не запомнен") + '</span>' +
        '<button type="button" class="aut-btn" data-act="color-learn" data-on="0">Запомнить</button></div>' +
      '<div class="aut-hint" style="margin:0;">Нужны для действий «Включить» / «Выключить» у значков. Переведите любой значок шторки в нужное состояние, нажмите «Запомнить» и коснитесь этого значка в открывшейся шторке.</div>';
    var sum = "включён: " + (c.hasOn ? "✓" : "✗") + " · выключен: " + (c.hasOff ? "✓" : "✗");
    return sysCard("colors", "Цвета значков шторки", sum, (c.hasOn && c.hasOff) ? "ok" : "bad", body);
  }

  // одна галочка на всю вкладку: блокировать касания пользователя, пока идёт выполнение
  function blockBlock(st, b){
    if(typeof b.automationSetBlockTouch !== "function") return "";
    var sw = '<label class="aut-switch"><span>Вкл</span><input type="checkbox" data-act="block-touch"' + (st.blockTouch ? " checked" : "") + '></label>';
    var body = '<div class="aut-hint" style="margin:0;">Пока приложение выполняет действия (будит экран, открывает шторку, нажимает на значки), касания экрана не доходят до приложений, чтобы случайное нажатие не сбило действия.</div>';
    // название и сводка — в одной строке заглавия, чтобы текст не переносился
    var cid = "sys:block", open = openCardId === cid;
    var chev = '<button type="button" class="aut-chev' + (open ? " open" : "") + '" data-act="ctoggle" aria-label="' + (open ? "Свернуть" : "Развернуть") + '">' + CHEV_SVG + '</button>';
    var head = '<div class="aut-headtxt" data-act="ctoggle"><div class="aut-name">Блокировать действия пользователя</div>' +
      '<div class="aut-sum">на время выполнения действий</div></div>';
    return '<div class="aut-card' + (open ? "" : " closed") + '" data-c="' + cid + '"><div class="aut-top">' + chev + head + sw + '</div>' + (open ? body : "") + '</div>';
  }

  // «Отключение режима в кармане»: при включённом режиме нажатия службы не проходят
  function pocketBlock(st, b){
    var p = st.pocket;
    if(!p) return "";
    var h = '';
    var sum = "? Не удалось определить", sumCls = "";
    if(p.state === "off"){ sum = "✓ Выключен"; sumCls = "ok"; }
    else if(p.state === "on"){ sum = "✗ Включён — выключите"; sumCls = "bad"; }
    if(p.state === "off"){
      h += '<div class="aut-svc ok">✓ Режим в кармане выключен</div>';
    } else if(p.state === "on"){
      h += '<div class="aut-svc bad">✗ Режим в кармане включён — автонажатия проходить не будут. Выключите его.</div>';
    } else {
      h += '<div class="aut-svc">? Не удалось определить: эта прошивка не отдаёт приложению состояние режима. Проверьте вручную: при включённом режиме автонажатия проходить не будут.</div>';
    }
    if(p.keys && p.keys.length){
      h += '<div class="aut-hint" style="margin:0 0 4px;">Найдено в настройках системы: ' + esc(p.keys.join(", ")) + '</div>';
    }
    if(typeof b.automationOpenDisplaySettings === "function"){
      // Xiaomi / Redmi / Poco (HyperOS, MIUI): «Режим в кармане» лежит в «Блокировка экрана», а не в «Экран»
      var lockT = p.target === "lock";
      h += '<div class="aut-btns"><button type="button" class="aut-btn main" data-act="open-display">' + (lockT ? "Открыть настройки блокировки экрана" : "Открыть настройки экрана") + '</button></div>';
      if(lockT) h += '<div class="aut-hint" style="margin:4px 0 0;">Если откроется общий список настроек: «Блокировка экрана» → «Режим в кармане».</div>';
    }
    return sysCard("pocket", "Отключение режима в кармане", sum, sumCls, h);
  }

  function daysHtml(mask){
    var days = "";
    for(var d = 0; d < 7; d++){
      days += '<button type="button" class="aut-day' + ((mask & (1 << d)) ? " on" : "") + '" data-act="day" data-d="' + d + '">' + DAY_NAMES[d] + '</button>';
    }
    return days;
  }

  // собственная карточка («+»)
  function customRuleHtml(cd, r, i){
    return '<div class="aut-rule" data-i="' + i + '">' +
      '<label class="aut-line"><span class="lbl">Нажать в</span>' +
        '<input type="time" class="aut-cont" value="' + minToStr(r.on >= 0 ? r.on : DEFAULT_CUSTOM_RULE.on) + '"></label>' +
      '<div class="aut-days">' + daysHtml(r.days).replace(/data-act="day"/g, 'data-act="cday"') + '</div>' +
      '<div class="aut-btns"><button type="button" class="aut-btn danger" data-act="crule-del">Удалить время</button></div>' +
    '</div>';
  }

  // краткая сводка свёрнутой карточки: событие, время, число значков
  function customSummary(cd){
    var name = cd.trigger;
    for(var k = 0; k < TRIGGERS.length; k++) if(TRIGGERS[k].key === cd.trigger) name = TRIGGERS[k].title;
    var parts = [name];
    if(isWifiTrig(cd.trigger)){
      parts[0] = name + (cd.ssid ? ": " + cd.ssid : " (сеть не выбрана)");
    }
    if(cd.trigger === "schedule"){
      var times = (cd.rules || []).map(function(r){ return minToStr(r.on >= 0 ? r.on : DEFAULT_CUSTOM_RULE.on); });
      if(times.length) parts.push(times.join(", "));
    }
    var n = (cd.tiles || []).length;
    parts.push("значков: " + (n || "нет"));
    return parts.join(" · ");
  }

  function wifiGet(force){
    var now = Date.now();
    if(!force && wifiInfo && now - wifiAt < 2000) return wifiInfo;
    var info = null;
    try{
      var b = window.LifeTrackerNative;
      if(b && typeof b.automationWifiList === "function") info = JSON.parse(b.automationWifiList() || "{}");
    }catch(e){ info = null; }
    wifiInfo = info || {};
    wifiAt = now;
    return wifiInfo;
  }

  // выбор сети для событий Wi-Fi
  function wifiBlock(cd){
    var b = window.LifeTrackerNative;
    if(!b || typeof b.automationWifiList !== "function"){
      return '<div class="aut-hint">Чтобы выбрать сеть, обновите приложение (APK).</div>';
    }
    var info = wifiGet(false);
    var names = Array.isArray(info.ssids) ? info.ssids.slice() : [];
    if(cd.ssid && names.indexOf(cd.ssid) < 0) names.push(cd.ssid);
    var opts = '<option value=""' + (cd.ssid ? "" : " selected") + '>— выберите сеть —</option>';
    for(var i = 0; i < names.length; i++){
      opts += '<option value="' + esc(names[i]) + '"' + (cd.ssid === names[i] ? " selected" : "") + '>' + esc(names[i]) + (info.current === names[i] ? " (сейчас)" : "") + '</option>';
    }
    var h = '<label class="aut-line"><span class="lbl">Сеть</span><select class="aut-cssid">' + opts + '</select></label>';
    h += '<div class="aut-line"><span class="lbl">Вручную</span><input type="text" class="aut-cssid-man" maxlength="64" placeholder="Название сети" autocapitalize="off" autocomplete="off" spellcheck="false">' +
      '<button type="button" class="aut-btn" data-act="wifi-manual">Задать</button></div>' +
      '<div class="aut-hint" style="margin:0 0 6px;">В списке не все сети: сохранённые в телефоне Android приложениям не отдаёт. Нужной нет — впишите название точно, как в настройках Wi-Fi (регистр важен).</div>';
    var perm = info.perm || "none";
    if(perm === "none"){
      h += '<div class="aut-hint" style="margin:0 0 6px;">Чтобы называть сети Wi-Fi, Android требует доступ к геолокации. Приложение использует его только для имени сети.</div>' +
        '<div class="aut-btns"><button type="button" class="aut-btn main" data-act="wifi-perm">Разрешить геолокацию</button></div>';
    } else {
      if(info.locOn === false){
        h += '<div class="aut-hint" style="margin:0 0 6px;">Геолокация телефона выключена — без неё Android не называет сети. Включите её в шторке.</div>';
      }
      if(perm === "fg"){
        h += '<div class="aut-hint" style="margin:0 0 6px;">Чтобы сеть узнавалась, когда приложение закрыто, откройте «Данные о приложении» → «Разрешения» → «Геопозиция» и выберите «Разрешить всегда».</div>' +
          '<div class="aut-btns"><button type="button" class="aut-btn" data-act="open-info">Данные о приложении</button></div>';
      }
      if(!names.length){
        h += '<div class="aut-hint" style="margin:0 0 6px;">Список пуст: подключитесь к нужной сети или нажмите «Обновить список».</div>';
      }
      h += '<div class="aut-btns"><button type="button" class="aut-btn" data-act="wifi-refresh">Обновить список</button></div>';
    }
    return h;
  }

  function customBlock(cd, st){
    var sched = cd.trigger === "schedule";
    var rules = cd.rules || [];
    var tiles = cd.tiles || [];
    var opts = "";
    for(var k = 0; k < TRIGGERS.length; k++){
      opts += '<option value="' + TRIGGERS[k].key + '"' + (cd.trigger === TRIGGERS[k].key ? " selected" : "") + '>' + esc(TRIGGERS[k].title) + '</option>';
    }
    var open = openCardId === cd.id;
    var chev = '<button type="button" class="aut-chev' + (open ? " open" : "") + '" data-act="ctoggle" aria-label="' + (open ? "Свернуть" : "Развернуть") + '">' + CHEV_SVG + '</button>';
    var sw = '<label class="aut-switch"><span>Вкл</span><input type="checkbox" class="aut-cmaster"' + (cd.enabled ? " checked" : "") + '></label>';
    if(!open){
      return '<div class="aut-card closed' + (cd.enabled ? "" : " off") + '" data-c="' + esc(cd.id) + '">' +
        '<div class="aut-top">' + chev +
        '<div class="aut-headtxt" data-act="ctoggle"><div class="aut-name">' + esc((cd.title || "").trim() || "Без названия") + '</div><div class="aut-sum">' + esc(customSummary(cd)) + '</div></div>' +
        sw + '</div></div>';
    }
    var h = '<div class="aut-card' + (cd.enabled ? "" : " off") + '" data-c="' + esc(cd.id) + '">' +
      '<div class="aut-top">' + chev + '<input type="text" class="aut-ctitle" maxlength="60" placeholder="Заглавие" value="' + esc(cd.title) + '">' + sw + '</div>' +
      '<label class="aut-line"><span class="lbl">Событие</span><select class="aut-ctrig">' + opts + '</select></label>';
    if(isWifiTrig(cd.trigger)) h += wifiBlock(cd);
    if(sched){
      for(var i = 0; i < rules.length; i++) h += customRuleHtml(cd, rules[i], i);
      if(rules.length < MAX_RULES) h += '<div class="aut-btns"><button type="button" class="aut-btn main" data-act="crule-add">+ Время</button></div>';
    }
    h += '<div class="aut-tile"><div class="aut-svc' + (tiles.length ? " ok" : " bad") + '">Значки: ' + (tiles.length ? tiles.length : "нет") + '</div>';
    var stateBridge = typeof window.LifeTrackerNative.automationTileSetAction === "function" && typeof window.LifeTrackerNative.automationColorLearn === "function";
    var colorsOk = colorsReady(st || {});
    for(var t = 0; t < tiles.length; t++){
      var tl = tiles[t];
      var act = tl.action || "toggle";
      h += '<div class="aut-trow"><span>№' + (t + 1) + ' · ' + (tl.label ? esc(tl.label) : (tl.x + '% × ' + tl.y + '%')) + '</span>' +
        '<button type="button" class="aut-btn danger" data-act="ctile-del" data-t="' + t + '" aria-label="Убрать значок">✕</button></div>';
      if(stateBridge){
        h += '<label class="aut-line" style="margin:0 0 4px;"><span class="lbl">Действие</span><select class="aut-tact" data-t="' + t + '">' +
          '<option value="toggle"' + (act === "toggle" ? " selected" : "") + '>Переключить</option>' +
          '<option value="on"' + (act === "on" ? " selected" : "") + '>Включить</option>' +
          '<option value="off"' + (act === "off" ? " selected" : "") + '>Выключить</option></select></label>';
        if(act !== "toggle" && !colorsOk){
          h += '<div class="aut-hint" style="margin:0 0 6px;">Сначала запомните цвета «включён» и «выключен» в блоке «Цвета значков шторки» вверху вкладки.</div>';
        }
      }
    }
    h += '<div class="aut-btns"><button type="button" class="aut-btn main" data-act="ctile-add">Добавить значок</button></div></div>' +
      '<div class="aut-btns"><button type="button" class="aut-btn danger" data-act="cdel">Удалить карточку</button></div>' +
      '</div>';
    return h;
  }

  function logHtml(st){
    var log = st.log || [];
    if(!log.length) return "";
    var h = '<ul class="aut-log">';
    for(var i = 0; i < log.length; i++){
      var e = log[i];
      var act = (e.f === "diag" || e.f === "colors" || isCustomKey(e.f)) ? "" : (e.on ? "включить" : "выключить");
      h += '<li class="' + (e.ok ? "" : "bad") + '">' + esc(fmtTime(e.t)) + ' · <b>' + esc(titleOf(e.f, st)) + '</b>' + (act ? ' → ' + act : '') +
        ' · ' + esc(e.src || "") + ' · ' + (e.ok ? "✓ " : "✗ ") + esc(e.text || "") + '</li>';
    }
    return h + '</ul>';
  }

  function nextHtml(st){
    if(!st.next) return "";
    var act = isCustomKey(st.next.feature) ? "нажать" : (st.next.on ? "включить" : "выключить");
    return '<div class="aut-next">Ближайшее действие: ' + esc(titleOf(st.next.feature, st)) + ' — ' + act + ', ' + esc(fmtNext(st.next.at)) + '.</div>';
  }

  // проверка карточек, «Что видит служба» и журнал — на экране «i»
  function toolsHtml(st, b){
    var h = '<div class="aut-h">Проверка</div>';
    var list = st.custom || [];
    if(customBridge(b) && list.length){
      for(var i = 0; i < list.length; i++){
        h += '<div class="aut-trow" data-c="' + esc(list[i].id) + '"><span>' + esc((list[i].title || "").trim() || "Без названия") + '</span>' +
          '<button type="button" class="aut-btn main" data-act="crun">Проверить</button></div>';
      }
    } else {
      h += '<div class="aut-hint">Карточек пока нет.</div>';
    }
    h += '<div class="aut-btns"><button type="button" class="aut-btn" data-act="diag">Что видит служба</button></div>' +
      '<div class="aut-h">Журнал</div>' +
      '<div id="autLog">' + logHtml(st) + '</div>' +
      '<div class="aut-btns"><button type="button" class="aut-btn danger" data-act="clear-log">Очистить журнал</button></div>';
    return h;
  }

  // ---------- название устройства (первый вход на вкладку) ----------

  function nameScreenHtml(b){
    var hint = "";
    if(nameDraft == null){
      try{ if(typeof b.automationDeviceHint === "function") hint = String(b.automationDeviceHint() || ""); }catch(e){}
    }
    var val = nameDraft != null ? nameDraft : hint;
    return '<div id="' + ROOT_ID + '">' +
      '<h3 class="common-tab-title">Автоматизация</h3>' +
      '<div class="aut-card">' +
        '<div class="aut-name">Название устройства</div>' +
        '<div class="aut-hint" style="margin:6px 0 8px;">Введите название этого устройства для сохранения в профилях</div>' +
        '<input type="text" class="aut-ctitle aut-devname" style="width:100%;box-sizing:border-box;" maxlength="40" placeholder="Например: Poco X6 Pro" value="' + esc(val) + '">' +
        '<div class="aut-btns"><button type="button" class="aut-btn main" data-act="name-save">Сохранить</button></div>' +
        '<div class="aut-status ' + statusCls + '" id="autStatus">' + esc(statusText) + '</div>' +
      '</div>' +
    '</div>';
  }

  // ---------- «Восстановление профилей автоматизации» ----------

  function profSummary(p){
    var n = (p.cards || []).length;
    var titles = (p.cards || []).slice(0, 3).map(function(cd){ return (String(cd && cd.title || "").trim()) || "Без названия"; });
    var s = (p.t ? fmtTime(p.t) + " · " : "") + "автоматизаций: " + (n || "нет");
    if(n) s += " — " + titles.join(", ") + (n > 3 ? "…" : "");
    return s;
  }
  function profListHtml(){
    if(profState === "nosync"){
      return '<div class="mood-diagram-empty">Профили хранятся в облаке по коду синхронизации. Сначала настройте синхронизацию на вкладке «Синхронизация».</div>';
    }
    if(profState === "loading" || profState === ""){
      return '<div class="aut-hint">Загружаю профили…</div>';
    }
    if(profState === "err"){
      return '<div class="aut-svc bad">✗ Не удалось получить профили (нет сети?)</div>' +
        '<div class="aut-btns"><button type="button" class="aut-btn main" data-act="prof-reload">Повторить</button></div>';
    }
    var list = profList || [];
    if(!list.length) return '<div class="aut-hint">Профилей пока нет.</div>';
    var me = cloud() ? cloud().deviceId() : "";
    var h = "";
    for(var i = 0; i < list.length; i++){
      var p = list[i];
      h += '<div class="aut-card" data-p="' + i + '">' +
        '<div class="aut-name">' + esc(p.name) + (p.id === me ? ' <span class="aut-sum" style="display:inline;">· это устройство</span>' : '') + '</div>' +
        '<div class="aut-sum">' + esc(profSummary(p)) + '</div>' +
        '<div class="aut-btns"><button type="button" class="aut-btn main" data-act="prof-apply" data-i="' + i + '">Применить к этому устройству</button></div>' +
      '</div>';
    }
    return h;
  }
  function profScreenHtml(){
    return '<div id="' + ROOT_ID + '">' +
      '<h3 class="common-tab-title">Восстановление профилей автоматизации</h3>' +
      '<div id="autProfList">' + profListHtml() + '</div>' +
      '<div class="aut-status ' + statusCls + '" id="autStatus">' + esc(statusText) + '</div>' +
      '<div class="aut-pad"></div>' +
      '<div class="mdeditor-fab-row"><button type="button" class="mdeditor-fab-btn" data-act="home" title="Назад к автоматизации" aria-label="Назад к автоматизации">' + HOME_SVG + '</button></div>' +
    '</div>';
  }
  function loadProfiles(quiet){
    var c = cloud();
    if(!c || !c.ready()){ profState = "nosync"; profList = null; refreshProfList(); return; }
    if(!quiet){
      profState = "loading";
      refreshProfList();
    }
    c.list().then(function(list){
      profList = list; profState = "ok";
    }).catch(function(){
      profList = null; profState = "err";
    }).then(function(){
      if(profScreen) refreshProfList();
    });
  }
  function refreshProfList(){
    var box = document.getElementById("autProfList");
    if(box) box.innerHTML = profListHtml();
  }
  function applyProfileClick(b, t){
    var i = parseInt(t.getAttribute("data-i"), 10);
    var p = profList && profList[i];
    if(!p) return;
    var now = Date.now();
    if(profArmId !== p.id || now - profArmAt > 3000){
      profArmId = p.id; profArmAt = now;
      t.textContent = "Точно применить?";
      setStatus("Нажмите ещё раз: автоматизации этого устройства будут заменены автоматизациями профиля «" + p.name + "». Разрешения и цвета значков не изменятся.", "");
      return;
    }
    profArmId = "";
    var ok = false;
    try{ ok = !!b.automationProfileApply(JSON.stringify(p.cards)); }catch(e){}
    if(!ok){ setStatus("Не удалось применить профиль «" + p.name + "».", "err"); t.textContent = "Применить к этому устройству"; return; }
    openCardId = "";
    lastPushedFp = ""; // профиль этого устройства теперь другой — уйдёт в облако (название устройства при этом не меняется)
    var pushed = pushProfile();
    if(pushed) pushed.then(function(){ if(profScreen) loadProfiles(true); });
    var st = readState();
    var msg = "Профиль «" + p.name + "» применён: автоматизации этого устройства заменены. Разрешения и цвета значков не менялись. Значки запомнены по положению в шторке — проверьте их кнопкой «Проверить» (экран «i»).";
    if(st && st.service && !st.service.enabled) msg += " Служба доступности на этом устройстве не включена — включите её на вкладке, иначе автоматизации не сработают.";
    setStatus(msg, "ok");
    t.textContent = "Применить к этому устройству";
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
    if(!st || !Array.isArray(st.custom)){
      c.innerHTML = '<h3 class="common-tab-title">Автоматизация</h3><div class="mood-diagram-empty">Не удалось получить настройки.</div>';
      return;
    }
    if(needName(b)){
      c.innerHTML = nameScreenHtml(b);
      bind();
      return;
    }
    if(profScreen && profileBridge(b)){
      c.innerHTML = profScreenHtml();
      bind();
      return;
    }
    profScreen = false;
    if(infoScreen){
      c.innerHTML =
        '<div id="' + ROOT_ID + '">' +
          '<h3 class="common-tab-title">Автоматизация — описание</h3>' +
          toolsHtml(st, b) +
          '<div class="aut-h">Описание</div>' +
          '<div class="aut-info">' + infoHtml(st) + '</div>' +
          '<div class="aut-status ' + statusCls + '" id="autStatus">' + esc(statusText) + '</div>' +
          '<div class="aut-pad"></div>' +
          '<div class="mdeditor-fab-row"><button type="button" class="mdeditor-fab-btn" data-act="home" title="Назад к автоматизации">' + HOME_SVG + '</button></div>' +
        '</div>';
      bind();
      return;
    }
    var canCustom = customBridge(b);
    var cards = "";
    if(canCustom) for(var k = 0; k < st.custom.length; k++) cards += customBlock(st.custom[k], st);
    c.innerHTML =
      '<div id="' + ROOT_ID + '">' +
        '<h3 class="common-tab-title">Автоматизация</h3>' +
        serviceBlock(st) +
        colorsBlock(st, b) +
        pocketBlock(st, b) +
        blockBlock(st, b) +
        nextHtml(st) +
        cards +
        '<div class="aut-status ' + statusCls + '" id="autStatus">' + esc(statusText) + '</div>' +
        '<div class="aut-pad"></div>' +
        '<div class="mdeditor-fab-row">' +
          '<button type="button" class="mdeditor-fab-btn" data-act="info" title="Описание" aria-label="Описание">' + INFO_SVG + '</button>' +
          (profileBridge(b) ? '<button type="button" class="mdeditor-fab-btn" data-act="profiles" title="Восстановление профилей автоматизации" aria-label="Восстановление профилей автоматизации">' + RESTORE_SVG + '</button>' : '') +
          (canCustom ? '<button type="button" class="mdeditor-fab-btn" data-act="cadd" title="Новая карточка" aria-label="Новая карточка">' + PLUS_SVG + '</button>' : '') +
          '<button type="button" class="mdeditor-fab-btn" data-act="home-stub" title="Автоматизация" aria-label="Автоматизация">' + HOME_SVG + '</button>' +
        '</div>' +
      '</div>';
    bind();
    schedulePush(); // профиль этого устройства (только автоматизации) — в облако, если изменился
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

  // Итог задания (значок добавлен, цвет запомнен, проверка прошла) приходит не сразу: шторка открывается, пользователь касается значка.
  // Пока задание идёт, раз в полсекунды смотрим журнал; как только в нём появилась новая запись — показываем итог и перерисовываем вкладку.
  function logHead(st){
    var l = st && st.log;
    return (l && l.length) ? (l[0].t + "|" + l[0].f + "|" + l[0].text) : "";
  }
  function stopWatch(){
    if(watchTimer){ clearInterval(watchTimer); watchTimer = 0; }
  }
  function watchTask(){
    stopWatch();
    var s0 = readState();
    var base = logHead(s0);
    var started = Date.now();
    watchTimer = setInterval(function(){
      var root = document.getElementById(ROOT_ID);
      if(!root){ stopWatch(); return; } // ушли с вкладки
      var st = readState();
      if(!st) return;
      var timeout = Date.now() - started > 90000;
      if(logHead(st) === base && !timeout) return;
      // не вырывать из рук поле ввода: перерисуем, как только фокус уйдёт
      var ae = document.activeElement;
      if(!timeout && ae && root.contains(ae) && (ae.tagName === "INPUT" && ae.type !== "checkbox") ) return;
      stopWatch();
      if(logHead(st) !== base && st.log && st.log.length){
        var e = st.log[0];
        setStatus(e.text || "", e.ok ? "ok" : "err");
      }
      if(infoScreen) refreshLog(); else render();
    }, 500);
  }

  // ---------- правка собственных карточек ----------

  function collectCustom(st){
    return (st.custom || []).map(function(c){
      return {
        id: c.id, title: c.title || "", trigger: c.trigger || "schedule", enabled: !!c.enabled, ssid: c.ssid || "",
        rules: (c.rules || []).map(function(r){ return { on: r.on, off: -1, days: r.days }; })
      };
    });
  }
  function saveCustom(list, okText, noRender){
    var b = bridge(); if(!b || !customBridge(b)) return false;
    var ok = false;
    try{ ok = !!b.automationCustomSave(JSON.stringify(list)); }catch(e){ ok = false; }
    setStatus(ok ? (okText || "Сохранено.") : "Не удалось сохранить карточку.", ok ? "ok" : "err");
    if(!noRender) render();
    return ok;
  }

  function onCustomClick(b, t, act, cardEl){
    var id = cardEl.getAttribute("data-c");
    var st = readState(); if(!st) return;
    var list = collectCustom(st);
    var idx = -1;
    for(var q = 0; q < list.length; q++) if(list[q].id === id){ idx = q; break; }
    if(idx < 0) return;
    var cd = list[idx];
    if(act === "wifi-manual"){
      var mi = cardEl.querySelector(".aut-cssid-man");
      var nm = mi ? String(mi.value || "").trim().slice(0, 64) : "";
      if(!nm){ setStatus("Впишите название сети.", "err"); return; }
      cd.ssid = nm;
      wifiAt = 0;
      saveCustom(list, "Сеть задана: " + nm + ".");
      return;
    }
    if(act === "ctile-add"){
      var okt = false;
      try{ okt = !!b.automationTeach("c:" + id); }catch(e){}
      setStatus(okt ? "Сейчас откроется шторка. Коснитесь значка, на который нужно нажимать, — приложение запомнит его место." : "Не получилось: включите службу доступности.", okt ? "ok" : "err");
      if(okt) watchTask();
      return;
    }
    if(act === "ctile-del"){
      var n = parseInt(t.getAttribute("data-t"), 10);
      var okd = false;
      try{ okd = !!b.automationCustomTileDel(id, n); }catch(e){}
      setStatus(okd ? "Значок убран." : "Не удалось убрать значок.", okd ? "" : "err");
      render();
      return;
    }
    if(act === "crun"){
      var okr = false;
      try{ okr = !!b.automationCustomRun(id); }catch(e){}
      setStatus(okr ? "Задание отправлено: шторка откроется на несколько секунд, итог появится в журнале." : "Не получилось: включите службу доступности (см. выше).", okr ? "ok" : "err");
      if(okr) watchTask();
      scheduleLogRefresh();
      refreshLog();
      return;
    }
    if(act === "cdel"){
      var now = Date.now();
      if(delArmId !== id || now - delArmAt > 3000){
        delArmId = id; delArmAt = now;
        t.textContent = "Точно удалить?";
        setStatus("Нажмите ещё раз, чтобы удалить карточку.", "");
        return;
      }
      delArmId = "";
      list.splice(idx, 1);
      saveCustom(list, "Карточка удалена.");
      return;
    }
    if(act === "crule-add"){
      if(cd.rules.length >= MAX_RULES){ setStatus("Времён не больше " + MAX_RULES + ".", "err"); return; }
      cd.rules.push({ on: DEFAULT_CUSTOM_RULE.on, off: -1, days: DEFAULT_CUSTOM_RULE.days });
      saveCustom(list, "Время добавлено: 08:00 каждый день. Поменяйте время и дни.");
      return;
    }
    var ruleEl = up(t, "data-i");
    if(!ruleEl) return;
    var i = parseInt(ruleEl.getAttribute("data-i"), 10);
    if(!(i >= 0 && i < cd.rules.length)) return;
    if(act === "crule-del"){
      cd.rules.splice(i, 1);
      saveCustom(list, "Время удалено.");
    } else if(act === "cday"){
      var d = parseInt(t.getAttribute("data-d"), 10);
      var days = cd.rules[i].days ^ (1 << d);
      if((days & 127) === 0){ setStatus("Нужен хотя бы один день недели.", "err"); return; }
      cd.rules[i].days = days & 127;
      saveCustom(list);
    }
  }

  function onCustomChange(t, cardEl){
    var id = cardEl.getAttribute("data-c");
    var st = readState(); if(!st) return;
    var list = collectCustom(st);
    var idx = -1;
    for(var q = 0; q < list.length; q++) if(list[q].id === id){ idx = q; break; }
    if(idx < 0) return;
    var cd = list[idx];
    if(t.classList.contains("aut-ctitle")){
      cd.title = String(t.value || "").trim().slice(0, 60);
      saveCustom(list, "Сохранено.", true); // без перерисовки, чтобы не потерять нажатие на соседнюю кнопку
      return;
    }
    if(t.classList.contains("aut-cssid")){
      cd.ssid = String(t.value || "");
      wifiAt = 0;
      saveCustom(list, cd.ssid ? "Сеть выбрана: " + cd.ssid + "." : "Сеть не выбрана.");
      return;
    }
    if(t.classList.contains("aut-cmaster")){
      if(t.checked && isWifiTrig(cd.trigger) && !cd.ssid){
        setStatus("Сначала выберите сеть Wi-Fi.", "err");
        render();
        return;
      }
      cd.enabled = !!t.checked;
      var sv = st.service || {};
      saveCustom(list, t.checked ? (sv.enabled ? "Карточка включена." : "Карточка включена, но служба доступности не включена — без неё ничего не нажмётся.") : "Карточка выключена.");
      return;
    }
    if(t.classList.contains("aut-tact")){
      var okA = false;
      try{ okA = !!window.LifeTrackerNative.automationTileSetAction(id, parseInt(t.getAttribute("data-t"), 10), t.value); }catch(e){}
      setStatus(okA ? (t.value === "toggle" ? "Значок будет просто нажиматься." : "Перед нажатием приложение проверит состояние значка по цвету. Цвета «включён» и «выключен» запоминаются один раз вверху вкладки.") : "Не удалось сохранить действие.", okA ? "ok" : "err");
      render();
      return;
    }
    if(t.classList.contains("aut-ctrig")){
      cd.trigger = t.value;
      if(isWifiTrig(cd.trigger)) wifiAt = 0;
      else cd.ssid = "";
      if(isWifiTrig(cd.trigger) && !cd.ssid) cd.enabled = false;
      if(cd.trigger === "schedule" && !cd.rules.length) cd.rules.push({ on: DEFAULT_CUSTOM_RULE.on, off: -1, days: DEFAULT_CUSTOM_RULE.days });
      saveCustom(list, "Событие изменено.");
      return;
    }
    if(t.classList.contains("aut-cont")){
      var ruleEl = up(t, "data-i"); if(!ruleEl) return;
      var i = parseInt(ruleEl.getAttribute("data-i"), 10);
      var m = strToMin(t.value);
      if(m < 0 || !(i >= 0 && i < cd.rules.length)){ render(); return; }
      cd.rules[i].on = m;
      saveCustom(list);
    }
  }

  // ---------- нажатия и изменения ----------

  function onClick(ev){
    var b = bridge(); if(!b) return;
    var t = up(ev.target, "data-act");
    if(!t) return;
    var act = t.getAttribute("data-act");
    if(act === "name-save"){
      var inp = document.querySelector('#' + ROOT_ID + ' .aut-devname');
      var nm = inp ? String(inp.value || "").trim() : "";
      if(!nm){ setStatus("Введите название устройства.", "err"); return; }
      if(!cloud() || !cloud().setName(nm)){ setStatus("Не удалось сохранить название.", "err"); return; }
      nameDraft = null;
      statusText = ""; statusCls = "";
      lastPushedFp = "";
      render();
      return;
    }
    if(act === "profiles"){
      profScreen = true; infoScreen = false; openCardId = "";
      profArmId = ""; statusText = ""; statusCls = "";
      render();
      loadProfiles();
      return;
    }
    if(act === "prof-reload"){ loadProfiles(); return; }
    if(act === "prof-apply"){ applyProfileClick(b, t); return; }
    if(act === "open-acc"){ try{ b.automationOpenAccessibility(); }catch(e){} return; }
    if(act === "open-display"){ try{ b.automationOpenDisplaySettings(); }catch(e){} return; }
    if(act === "color-learn"){
      var onv = t.getAttribute("data-on") === "1";
      var okc = false;
      try{ okc = !!b.automationColorLearn(onv); }catch(e){}
      if(okc) setStatus("", ""); else setStatus("Не получилось: включите службу доступности.", "err");
      if(okc) watchTask();
      return;
    }
    if(act === "ctoggle"){
      var ce = up(t, "data-c"); if(!ce) return;
      var cid = ce.getAttribute("data-c");
      openCardId = (openCardId === cid) ? "" : cid;
      render();
      var ce2 = document.querySelector('#' + ROOT_ID + ' [data-c="' + cid + '"]');
      if(ce2 && openCardId === cid && ce2.scrollIntoView){ try{ ce2.scrollIntoView({ block: "nearest" }); }catch(e){} }
      return;
    }
    if(act === "wifi-perm"){
      var okp = false;
      try{ okp = typeof b.automationWifiRequestPermission === "function" && !!b.automationWifiRequestPermission(); }catch(e){}
      if(!okp) setStatus("Не удалось запросить разрешение.", "err");
      return;
    }
    if(act === "wifi-refresh"){
      wifiGet(true);
      setStatus("Список обновлён. Новые сети появляются с задержкой — нажмите ещё раз через несколько секунд.", "");
      render();
      return;
    }
    if(act === "open-info"){ try{ b.automationOpenAppInfo(); }catch(e){} return; }
    if(act === "clear-log"){ try{ b.automationClearLog(); }catch(e){} setStatus("Журнал очищен.", ""); render(); return; }
    if(act === "info"){ infoScreen = true; render(); return; }
    if(act === "home"){ infoScreen = false; profScreen = false; statusText = ""; statusCls = ""; render(); return; }
    if(act === "cadd"){
      var s0 = readState(); if(!s0) return;
      var list0 = collectCustom(s0);
      if(list0.length >= MAX_CUSTOM){ setStatus("Карточек не больше " + MAX_CUSTOM + ".", "err"); return; }
      var nid = newId();
      list0.push({ id: nid, title: "", trigger: "schedule", enabled: false, rules: [{ on: DEFAULT_CUSTOM_RULE.on, off: -1, days: DEFAULT_CUSTOM_RULE.days }] });
      openCardId = nid; // новая карточка открывается сразу
      if(saveCustom(list0, "Карточка добавлена: введите заглавие, выберите событие, добавьте значки, нажмите «Проверить» и включите её.")){
        var el = document.querySelector('#' + ROOT_ID + ' [data-c="' + nid + '"]');
        if(el && el.scrollIntoView){ try{ el.scrollIntoView({ block: "center" }); }catch(e){} }
      }
      return;
    }
    if(act === "diag"){
      var okd = false;
      try{ okd = !!b.automationDiag(); }catch(e){}
      setStatus(okd ? "Шторка откроется на несколько секунд, результат появится в журнале." : "Не получилось: включите службу доступности.", okd ? "ok" : "err");
      scheduleLogRefresh();
      refreshLog();
      return;
    }
    var cardEl = up(t, "data-c");
    if(cardEl){ onCustomClick(b, t, act, cardEl); return; }
  }

  function onChange(ev){
    var b = bridge(); if(!b) return;
    var t = ev.target;
    if(!t || !t.classList) return;
    if(t.getAttribute && t.getAttribute("data-act") === "block-touch"){
      var on = !!t.checked, okb = false;
      try{ okb = !!b.automationSetBlockTouch(on); }catch(e){}
      if(!okb){ t.checked = !on; setStatus("Не удалось сохранить настройку.", "err"); return; }
      setStatus(on ? "Пока приложение выполняет действия, касания экрана блокируются." : "Касания во время действий не блокируются.", "ok");
      return;
    }
    var cardEl = up(t, "data-c");
    if(cardEl){ onCustomChange(t, cardEl); return; }
  }

  function bind(){
    var root = document.getElementById(ROOT_ID);
    if(!root) return;
    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
    root.addEventListener("input", function(ev){
      var t = ev.target;
      if(t && t.classList && t.classList.contains("aut-devname")) nameDraft = String(t.value || "");
    });
    root.addEventListener("keydown", function(ev){
      var t = ev.target;
      if(ev.key === "Enter" && t && t.classList && t.classList.contains("aut-cssid-man")){
        ev.preventDefault();
        var mb = up(t, "data-c");
        var mbtn = mb ? mb.querySelector('[data-act="wifi-manual"]') : null;
        if(mbtn) mbtn.click();
        return;
      }
      if(ev.key === "Enter" && t && t.classList && t.classList.contains("aut-devname")){
        ev.preventDefault();
        var btn = root.querySelector('[data-act="name-save"]');
        if(btn) btn.click();
      }
    });
  }

  // Касание мимо развёрнутой карточки (на другой карточке, на пустом месте вокруг) сворачивает её.
  // Если касание само перерисовало вкладку (кнопка «+», шапка другой карточки), нажатый элемент уже убран из страницы — тогда не трогаем.
  document.addEventListener("click", function(ev){
    if(!openCardId || infoScreen || profScreen) return;
    var root = document.getElementById(ROOT_ID);
    if(!root) return;
    var t = ev.target;
    if(!t || !document.body.contains(t)) return;
    var open = null, cards = root.querySelectorAll(".aut-card[data-c]");
    for(var i = 0; i < cards.length; i++) if(cards[i].getAttribute("data-c") === openCardId){ open = cards[i]; break; }
    if(open && open.contains(t)) return;
    openCardId = "";
    render();
  });

  // Вернулись в приложение (например, из настроек доступности или после «Добавить значок»): перечитать состояние службы, значки и журнал.
  document.addEventListener("visibilitychange", function(){
    if(!document.hidden && document.getElementById(ROOT_ID)) render();
  });

  // итог системного запроса геолокации (MainActivity.wifiPermissionLauncher)
  window.__ltOnWifiPermission = function(granted){
    wifiAt = 0;
    if(granted) setStatus("Доступ выдан. Выберите сеть.", "ok");
    else setStatus("Без геолокации Android не называет сети Wi-Fi.", "err");
    if(document.getElementById(ROOT_ID)) render();
  };

  // вход на вкладку из my.js: все карточки свёрнуты (внутренние перерисовки открытую карточку сохраняют)
  window.AutomationTabMod = { render: function(){
    openCardId = ""; profScreen = false; // экран профилей при входе не помним: список надо загрузить заново
    lastPushedFp = ""; // при входе на вкладку профиль этого устройства отправляется в облако (дальше — только когда автоматизации изменились)
    render();
  } };
})();
