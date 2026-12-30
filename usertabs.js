/* ===========================================================================
   usertabs.js
   Версия: 5.19 (29.12) — форма адреса: «Открыть» стоит справа от поля и, пока адрес в поле совпадает с сохранённым, называется «Удалить» (удаляет вкладку); кнопок «Обновить», «К странице» и «Удалить вкладку» нет. Повторное нажатие на кнопку вкладки переключает «страница ↔ форма»; уход со вкладки и закрытие окна форму закрывают. На Windows страница обновляется жестом вниз (windows/src/usertabs.rs 2.6). Откат: usertabs.js 5.18.
   Версия: 5.18 (28.12) — если оболочка обновляет страницу жестом «потянуть вниз» (hasPullRefresh), кнопки «Обновить» в форме вкладки нет. Откат: usertabs.js 5.17.
   Версия: 5.17 (25.12) — тёмные темы: заставка «Открываю …» на вкладках-сайтах берёт цвет темы, а не белый. Откат: usertabs.js 5.16.

   Версия: 5.16 (25.12) — настройки: убраны лишние пояснения, подписи сокращены. Откат: usertabs.js 5.15.

   Версия: 5.15 (21.12) — Windows: вкладки-сайты работают через window.LifeTrackerWinUtab (windows/src/usertabs.rs). Откат: usertabs.js 5.14.
   Версия: 5.14 (15.12)
   Версия: 5.13 (05.12) — значки вкладок ездят между устройствами аккаунта и у НЕзафиксированных вкладок: в записи вкладки (`utab`) поле `icon` теперь всегда несёт значок (у зафиксированной — зафиксированный, у обычной — тот, что отдал сайт), так что на втором устройстве значок появляется и у вкладки, которую там ни разу не открывали. Облачный значок — запасной (`cloudIcons`): пока оболочка своего значка не отдала, на кнопке он; свой значок оболочки всегда главнее и облачный не затирает. В облако свой значок уходит, только если там ещё нет никакого (без `updatedAt`, чтобы не затирать адрес и фиксацию), поэтому устройства не перебивают друг друга. Галочка «Зафиксировать» и так ездила (5.5); зафиксированная вкладка без значка подхватывает облачный. Kotlin не менялся. Откат: usertabs.js 5.12.
   Версия: 5.12 (02.12) — в форме адреса галочка «Вход только на этой вкладке» (по вкладке, по умолчанию выключена, только на этом устройстве): вход на сайт не распространяется на другие вкладки и не берётся из общего. Хранит оболочка (мосты `utabOwnLogin` / `utabOwnLoginGet` / `utabOwnLoginOk`, UserTabs.kt 9.5); без них или без поддержки профилей в WebView галочки нет. Переключение пересоздаёт страницу вкладки — войти на сайте нужно заново. Откат: usertabs.js 5.11.
   Версия: 5.11 (02.12) — (1) кнопка «Вернуть убранное» оформлена как остальные кнопки формы (`.ut-btns`), а не серая системная; (2) убранные на сайте элементы теперь действуют на всех страницах сайта вкладки (UserTabs.kt 9.4, ElementEraser.kt 1.1); (3) список убранного ездит между устройствами аккаунта вместе с записью вкладки (`utab`): поля `er` ([{h, s}], до ER_SYNC_MAX символов, самые новые) и `ea` (метка времени списка). Список сверяется отдельно от адреса и значка — новее по `ea` побеждает целиком, а «Вернуть убранное» доходит до других устройств так же, как добавление. Нужны методы моста `utabErasedGet` / `utabErasedSet` (UserTabs.kt 9.4); без них список остаётся только на этом устройстве, а чужой `er` в облаке не затирается. Откат: usertabs.js 5.10.
   Версия: 5.10 (02.12) — убрано «долгое нажатие → крестик → удаление» у вкладок-сайтов (`arm`/`disarm`, `armedId`, `CROSS_SVG`): долгое нажатие на такой кнопке теперь свободно для перестановки вкладок (tabreorder.js). Удалить вкладку можно кнопкой «Удалить вкладку» в форме настроек (повторное нажатие на открытую вкладку); теперь она есть и у ещё не открытой (пустой) вкладки. Долгое нажатие на «Ссылки» (закрыть все ссылки) не менялось. Исправлены комментарии: форма открывается повторным нажатием, а не долгим. Откат: usertabs.js 5.9.
   Версия: 5.9 (02.12) — вместо галочки «Убирать поля на вкладке» бегунок «Обрезка полей» 0–40 dp (мост `utabTrimDp` / `utabTrimDpGet`, UserTabs.kt 9.3); по умолчанию 0 — обрезка выключена. На старой оболочке (мост < 47) остаётся прежняя галочка. Вкладки Claude не менялись. Откат: usertabs.js 5.8.
   Версия: 5.8 (01.12)
   Версия: 5.7 (30.11) — в форме адреса строка «Убрано элементов: N» и кнопка «Вернуть убранное» (мост `utabErasedCount` / `utabErasedClear`, UserTabs.kt 9.1): элементы, которые убрали на сайте удержанием и ластиком в круговом меню, запоминаются за вкладкой; кнопка возвращает их все. Без нового метода моста строки нет. Откат: usertabs.js 5.6.
   Версия: 5.6 (29.11) — встроенная вкладка «Ссылки» (`links`, ключ `utab_links`, кнопка `settingsTabLinkBtn` стоит в #settingsTabs сразу над «Claude»): сюда открываются ВСЕ внешние ссылки приложения (из заметок, задач, переписки с Claude и т. д.; оболочка зовёт `window.__ltOpenLink` → `UserTabsMod.openLink`). Каждая новая ссылка ложится поверх истории вкладки (мост `utabOpen`, UserTabs.kt 9.0): кнопка/жест «назад» возвращает на прежнюю страницу; делиться ссылкой во внешнее приложение — кнопкой «Поделиться» внизу страницы. Долгое нажатие на кнопку вкладки — закрыть все открытые ссылки. Вкладка не входит в список `userTabs_v1` и не синхронизируется между устройствами; без `utabOpen` в оболочке кнопки нет, ссылки открываются во внешнем приложении, как раньше. Откат: usertabs.js 5.5.
   Версия: 5.5 (24.11) — «Зафиксировать иконку» теперь ездит вместе с вкладкой на другие устройства аккаунта: в записи вкладки (`utab`) — `lock` (1/0) и `icon` (data:image/png зафиксированного значка, до ICON_SYNC_MAX символов; больше — фиксация идёт без картинки). Включение/снятие галочки двигает `updatedAt` (новее побеждает, как адрес). Записи без `lock` (старые версии) не трогают фиксацию; фиксация, поставленная до этой версии, один раз уходит в облако сама. Kotlin не менялся. Откат: usertabs.js 5.4.
   Версия: 5.4 (24.11) — в форме адреса галочка «Скрывать пустые рекламные блоки» (по вкладке, по умолчанию включена; хранит оболочка, `utabAdHide` / `utabAdHideGet`, UserTabs.kt 8.9). Без нового метода моста галочки нет. Откат: usertabs.js 5.3.
   Версия: 5.3 (20.11) — `syncEdge`: «Claude» (#claudeTabView) тоже получает `.lt-site` — под рядом кнопок нет светлой подложки окна, как у вкладок-сайтов.
   Версия: 5.2 (16.11) — «Поделиться» отдаёт ссылку читаемой: процентные последовательности кириллицы и других не-ASCII символов (%D0%B...) декодируются в буквы (`readableUrl`), служебные %XX (пробел, /, ?, &, #, %) остаются, чтобы ссылка не ломалась; флаг SHARE_STRIP_SCHEME убирает «https://» (по умолчанию выключен). Откат: usertabs.js 5.1.
   Версия: 5.1 (15.11) — в форме адреса (повторное нажатие на уже открытую кнопку вкладки) галочка «Зафиксировать иконку для этой вкладки» (`locks`, localStorage `userTabIconLock_v1`, только на этом устройстве): значок на кнопке остаётся тем, что был на момент включения, сайт его больше не меняет (`syncIcon`); снять галочку — значок снова обновляется. Kotlin не менялся. Откат: usertabs.js 5.0.
   Версия: 5.0 (13.11)
   Вкладки-сайты бокового ряда «Интернет» (кнопка «+» над вкладкой «Claude», set2s_10). Каждая вкладка — свой адрес, который открывается
   по умолчанию; дальше вкладка помнит, где человек остановился на сайте (в том числе после закрытия приложения).
   Сам сайт показывает ОБОЛОЧКА: отдельный WebView на вкладку поверх области #userTabView (мост LifeTrackerNative ≥ 22, utab*;
   UserTabs.kt). Здесь — кнопки вкладок, форма адреса и пустая область, чей прямоугольник отправляется оболочке. В браузере
   (без моста) «+» и вкладок нет.
   Список вкладок — localStorage `userTabs_v1` ({tabs:[{id,home,createdAt,updatedAt}]}, порядок = createdAt) и синхронизируется между устройствами
   по тому же каналу, что и карточки QR: по скрытой записи заметок на вкладку (`MdEditor.cardMetaSave/Remove/All`, тип записи `utab`;
   сверка `reconcile`: новее по updatedAt побеждает, удаление — `userTabsSync_v1`: synced/pending, как `itemCardsSync_v1`).
   Между устройствами идут только адреса и порядок вкладок; место на сайте, прокрутка, значки и вход в аккаунты — у каждого свои. Ключ вкладки
   `utab_<id>`, кнопка `settingsTabUser_<id>` стоит в #settingsTabs между «Claude» и «+» (в DOM — до «+», на экране — под ней).
   Кнопка «+» (settingsTabUserAddBtn) — разметка index.html; никогда не бывает выбранной.
   Точка входа — window.UserTabsMod.{init, isKey, keys, buttonId, render, onSwitch, hide, applyVisibility, applyActive}; my.js
   создаёт модуль через init(deps) (deps: switchTab, getCurrentTab, refresh, confirm), зовёт render из switchSettingsTab,
   onSwitch при смене вкладки, hide при закрытии окна настроек, applyVisibility/applyActive из refreshSettingsTabsVisibility/applySideActive.
   =========================================================================== */
(function(){
  "use strict";
  var LIST_KEY = "userTabs_v1";
  var KEY_PREFIX = "utab_";
  var BTN_PREFIX = "settingsTabUser_";
  var ADD_BTN_ID = "settingsTabUserAddBtn";
  var CLAUDE_KEY = "set2s_10";
  var LINK_ID = "links";                    // встроенная вкладка «Ссылки»: сюда открываются внешние ссылки приложения (в `tabs` не входит, не синхронизируется)
  var LINK_BTN_ID = "settingsTabLinkBtn";   // её кнопка — разметка index.html, над «Claude»
  var ID_RE = /^[A-Za-z0-9_]{1,40}$/;
  var LONG_PRESS_MS = 1000;
  var SYNC_KEY = "userTabsSync_v1"; // {synced:{id:1}, pending:[id]} — «уже была в облаке» и «удалена здесь, убрать из облака»
  var SYNC_TYPE = "utab";           // тип записи в канале карточек (itemcards.js такие записи игнорирует)
  var LOCK_KEY = "userTabIconLock_v1"; // {id: data:image/png или ""} — вкладки с зафиксированным значком (копия состояния идёт в записи вкладки `utab`: `lock`/`icon`)
  var ICON_SYNC_MAX = 40000;        // самый большой значок (символов data-URL), который едет в облако; больше — фиксация без картинки
  var ICON_RE = /^data:image\/png;base64,[A-Za-z0-9+\/]+={0,2}$/;
  var PULL_MIN_MS = 60000;          // облако перечитывается не чаще раза в минуту

  var deps = {};
  var tabs = [];            // [{id, home}] — старые первыми
  var icons = {};           // id -> data:image/png (значок сайта от оболочки)
  var locks = loadLocks();  // id -> зафиксированный значок («» — зафиксирована буква/глобус, пока значка не было)
  var iconRev = {};         // id -> ревизия значка, которую мы уже забрали
  var cloudIcons = {};      // id -> значок из облака: запасной, пока оболочка своего не отдала (вкладка на этом устройстве ещё не открывалась)
  var iconPushed = {};      // id -> значок, который мы уже отправили в облако (чтобы не слать повторно)
  var active = false;       // нативный WebView вкладки activeId должен быть на экране
  var activeId = null;
  var formFor = null;       // id вкладки, у которой открыта форма адреса
  var timer = null;
  var lastRect = "";
  var lastPoll = 0;
  var linkUrl = "";         // последняя ссылка, отправленная во вкладку «Ссылки» (оболочка принимает её асинхронно — пока она не ответила, адрес берём отсюда)
  var holeSupport = null;   // умеет ли оболочка «окна» под кнопки страницы (мост ≥24, Android 10+); null — ещё не спрашивали

  function el(id){ return document.getElementById(id); }
  // оболочка: в APK — LifeTrackerNative, в клиенте для Windows — свой объект только для вкладок-сайтов
  function nativeShell(){ return window.LifeTrackerNative || window.LifeTrackerWinUtab; }
  function bridge(){
    var b = nativeShell();
    return (b && typeof b.utabShow === "function") ? b : null;
  }
  // скрываются ли на вкладке пустые рекламные блоки: true/false, а null — оболочка так не умеет (галочку не показываем)
  function adHideOn(id){
    var b = nativeShell();
    if(!b || typeof b.utabAdHide !== "function" || typeof b.utabAdHideGet !== "function") return null;
    try{ return !!b.utabAdHideGet(id); }catch(e){ return null; }
  }
  // отдельный вход на вкладке («Вход только на этой вкладке»): true/false, а null — оболочка так не умеет (галочку не показываем)
  function ownLoginOn(id){
    var b = nativeShell();
    if(!b || typeof b.utabOwnLogin !== "function" || typeof b.utabOwnLoginGet !== "function" || typeof b.utabOwnLoginOk !== "function") return null;
    try{ return b.utabOwnLoginOk() ? !!b.utabOwnLoginGet(id) : null; }catch(e){ return null; }
  }
  // ширина обрезки полей на вкладке, dp с каждой стороны: число (0 — обрезка выключена), а null — оболочка так не умеет (бегунок не показываем)
  var TRIM_MAX = 40;
  function trimDpOf(id){
    var b = nativeShell();
    if(!b || typeof b.utabTrimDp !== "function" || typeof b.utabTrimDpGet !== "function") return null;
    try{ return Math.max(0, Math.min(TRIM_MAX, Number(b.utabTrimDpGet(id)) || 0)); }catch(e){ return null; }
  }
  // старая оболочка (мост < 47) умеет только галочку «убирать поля»: true/false, а null — не умеет и её
  function trimOn(id){
    var b = nativeShell();
    if(!b || typeof b.utabTrim !== "function" || typeof b.utabTrimGet !== "function") return null;
    try{ return !!b.utabTrimGet(id); }catch(e){ return null; }
  }
  function trimHtml(id){
    var dp = trimDpOf(id);
    if(dp !== null){
      return '<div class="ut-range"><label for="utTrimDp">Обрезка полей: <span id="utTrimVal">' + (dp ? dp + ' dp' : 'выкл.') + '</span></label>' +
        '<input type="range" id="utTrimDp" min="0" max="' + TRIM_MAX + '" step="1" value="' + dp + '"></div>';
    }
    return trimOn(id) === null ? '' : '<label class="ut-lock"><input type="checkbox" id="utTrim"' + (trimOn(id) ? ' checked' : '') + '>Убирать поля на вкладке</label>';
  }
  function bindTrim(id){
    var nb = nativeShell();
    var rng = el("utTrimDp");
    if(rng){
      var val = el("utTrimVal");
      var show = function(){ if(val) val.textContent = Number(rng.value) ? rng.value + " dp" : "выкл."; };
      var apply = function(){
        show();
        if(nb && typeof nb.utabTrimDp === "function"){ try{ nb.utabTrimDp(id, Number(rng.value) || 0); }catch(e){} }
      };
      rng.addEventListener("input", apply); // страница под формой скрыта, но значение уже применено — при возврате видна сразу
      rng.addEventListener("change", apply);
    }
    var box = el("utTrim");
    if(box) box.addEventListener("change", function(){
      if(nb && typeof nb.utabTrim === "function"){ try{ nb.utabTrim(id, !!this.checked); }catch(e){} }
    });
  }
  // сколько элементов убрано на вкладке удержанием и ластиком: число, а null — оболочка так не умеет (строку не показываем)
  function erasedN(id){
    var b = nativeShell();
    if(!b || typeof b.utabErasedCount !== "function" || typeof b.utabErasedClear !== "function") return null;
    try{ return Number(b.utabErasedCount(id)) || 0; }catch(e){ return null; }
  }
  // список убранного целиком для синхронизации: {at, r:[{h,s}]}, а null — оболочка так не умеет (в облако не пишем и из облака не берём)
  var ER_SYNC_MAX = 40000;  // символов правил, которые едут в облако; при избытке остаются самые новые
  var erSeen = {};          // id -> метка списка убранного, которую уже видели (опрос состояния)
  function erasedLocal(id){
    var b = nativeShell();
    if(!b || typeof b.utabErasedGet !== "function" || typeof b.utabErasedSet !== "function") return null;
    try{
      var o = JSON.parse(b.utabErasedGet(id) || "{}");
      return { at: Number(o.at) || 0, r: Array.isArray(o.r) ? o.r : [] };
    }catch(e){ return null; }
  }
  // правила из облака/оболочки: только {h, s} со строками разумной длины; в селекторе нет того, что вырвалось бы из «селектор{display:none}»
  function cleanRules(arr){
    var ok = [];
    (Array.isArray(arr) ? arr : []).forEach(function(x){
      if(!x || typeof x.h !== "string" || typeof x.s !== "string") return;
      if(!x.h || x.h.length > 253 || !x.s || x.s.length > 600) return;
      if(/[{}@\r\n\0]|\/\*/.test(x.s)) return;
      ok.push({ h: x.h, s: x.s });
    });
    var total = 0, keep = [];
    for(var i = ok.length - 1; i >= 0; i--){
      total += ok[i].h.length + ok[i].s.length + 16;
      if(total > ER_SYNC_MAX) break;
      keep.unshift(ok[i]);
    }
    return keep;
  }
  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
    });
  }
  function keyOf(id){ return KEY_PREFIX + id; }
  // оболочка умеет вкладку «Ссылки» (мост ≥ 46: utabOpen) — без неё кнопки нет, а ссылки уходят во внешнее приложение
  function linkOk(){
    var b = nativeShell();
    return !!(b && typeof b.utabShow === "function" && typeof b.utabOpen === "function");
  }
  function isLinkKey(key){ return key === KEY_PREFIX + LINK_ID; }
  function isKey(key){
    if(typeof key !== "string" || key.indexOf(KEY_PREFIX) !== 0) return false;
    if(isLinkKey(key)) return linkOk();
    return !!find(key.slice(KEY_PREFIX.length));
  }
  function idOf(key){ return String(key).slice(KEY_PREFIX.length); }
  function find(id){
    for(var i = 0; i < tabs.length; i++) if(tabs[i].id === id) return tabs[i];
    return null;
  }
  function keys(){
    var list = tabs.map(function(t){ return keyOf(t.id); });
    return linkOk() ? [keyOf(LINK_ID)].concat(list) : list; // «Ссылки» — ближайшая к «Claude»
  }
  function buttonId(key){ return isLinkKey(key) ? LINK_BTN_ID : BTN_PREFIX + idOf(key); }
  // вкладка по id: обычная — из списка, «Ссылки» — встроенная (адрес берётся у оболочки, а до её ответа — из последней отправленной ссылки)
  function linkTab(){ return { id: LINK_ID, home: "" }; }
  function tabOf(id){ return id === LINK_ID ? linkTab() : find(id); }
  function homeOf(t){
    if(!t) return "";
    if(t.id !== LINK_ID) return t.home;
    return readState(LINK_ID).url || linkUrl || "";
  }

  function loadLocks(){
    try{
      var o = JSON.parse(localStorage.getItem(LOCK_KEY) || "{}"), r = {};
      if(o && typeof o === "object") Object.keys(o).forEach(function(k){ if(ID_RE.test(k)) r[k] = typeof o[k] === "string" ? o[k] : ""; });
      return r;
    }catch(e){ return {}; }
  }
  function saveLocks(){ try{ localStorage.setItem(LOCK_KEY, JSON.stringify(locks)); }catch(e){} }
  function locked(id){ return Object.prototype.hasOwnProperty.call(locks, id); }
  // значок вкладки сейчас: у зафиксированной — запомненный, пока не открыт сайт и значка нет, берётся у оболочки
  function currentIcon(id){
    if(icons[id]) return icons[id];
    var b = bridge();
    if(b){ try{ var u = b.utabGetIcon(id); if(u) return u; }catch(e){} }
    return cloudIcons[id] || "";
  }

  function load(){
    try{
      var o = JSON.parse(localStorage.getItem(LIST_KEY) || "{}");
      if(o && Array.isArray(o.tabs)){
        return o.tabs.filter(function(t){ return t && typeof t.id === "string" && ID_RE.test(t.id); })
          .map(function(t){
            return { id: t.id, home: typeof t.home === "string" ? t.home : "", createdAt: Number(t.createdAt) || 0, updatedAt: Number(t.updatedAt) || 0 };
          });
      }
    }catch(e){}
    return [];
  }
  // момент создания из самого id («u» + Date.now() в 36-ричной записи + случайный хвост); не вышло — 0
  function stampOf(id){
    var m = /^u([0-9a-z]{8})/.exec(String(id));
    var n = m ? parseInt(m[1], 36) : 0;
    return (n > 1.5e12 && n < 4e12) ? n : 0;
  }
  // вкладкам, созданным до синхронизации, ставятся createdAt/updatedAt (по id; нет — по порядку в списке)
  function stampTabs(){
    var now = Date.now(), changed = false;
    tabs.forEach(function(t, i){
      if(!t.createdAt){ t.createdAt = stampOf(t.id) || (now - (tabs.length - i) * 1000); changed = true; }
      if(!t.updatedAt){ t.updatedAt = t.createdAt; changed = true; }
    });
    if(changed) save();
  }
  function sortTabs(list){
    return list.slice().sort(function(a, b){
      return (a.createdAt || 0) - (b.createdAt || 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    });
  }
  function save(){
    try{ localStorage.setItem(LIST_KEY, JSON.stringify({ tabs: tabs })); }catch(e){}
  }
  function newId(){
    var id;
    do{ id = "u" + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36); }while(find(id));
    return id;
  }

  function hostOf(url){
    var m = /^https?:\/\/([^\/?#:]+)/i.exec(url || "");
    return m ? m[1].toLowerCase() : "";
  }
  // «example.com/page» -> «https://example.com/page»; http поднимается до https (открытый трафик в приложении запрещён); не адрес -> ""
  function normalizeUrl(s){
    s = String(s || "").trim();
    if(!s || /\s/.test(s)) return "";
    if(/^(javascript|vbscript|data|file|content|intent|mailto|tel|blob|about):/i.test(s)) return "";
    if(!/^[a-z][a-z0-9+.\-]*:\/\//i.test(s)) s = "https://" + s;
    if(/^http:\/\//i.test(s)) s = "https://" + s.slice(7);
    if(!/^https:\/\//i.test(s)) return "";
    var h = hostOf(s);
    if(!h || (h.indexOf(".") === -1 && h !== "localhost")) return "";
    return s;
  }

  var GLOBE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    '<circle cx="12" cy="12" r="10"></circle><path d="M2 12h20"></path>' +
    '<path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>';
  function letterSvg(ch){
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<rect x="3.5" y="3.5" width="17" height="17" rx="4"></rect>' +
      '<text x="12" y="16.4" text-anchor="middle" font-size="11.5" font-weight="600" font-family="sans-serif" fill="currentColor" stroke="none">' + esc(ch) + '</text></svg>';
  }
  // значок вкладки: миниатюра сайта (значок, который отдала страница), пока её нет — первая буква адреса
  function iconHtml(t){
    var ic = icons[t.id] || cloudIcons[t.id];
    if(ic) return '<img class="ut-ico" alt="" src="' + ic + '">';
    var h = hostOf(t.home).replace(/^www\./, "");
    return h ? letterSvg(h.charAt(0).toUpperCase()) : GLOBE_SVG;
  }

  function ensureStyle(){
    if(el("userTabsStyle")) return;
    var st = document.createElement("style");
    st.id = "userTabsStyle";
    st.textContent =
      ".settings-tab .ut-ico{display:block;width:26px;height:26px;box-sizing:border-box;padding:2px;border-radius:6px;background:#fff;object-fit:contain;}" +
      ".ut-form input{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:16px;margin:10px 0 4px;padding:9px 11px;border-radius:8px;" +
      "border:1px solid var(--wood,#5b4a8a);background:var(--parchment,#f4f0f8);color:var(--wood,#5b4a8a);}" +
      ".ut-lock{display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center;gap:10px;margin:6px 0 12px;font-size:15px;color:var(--wood,#5b4a8a);}" +
      ".ut-form .ut-lock input{display:inline-block;width:20px;height:20px;margin:0;padding:0;flex:0 0 auto;}" +
      ".ut-range{display:-webkit-flex;display:flex;-webkit-flex-direction:column;flex-direction:column;gap:6px;margin:6px 0 12px;font-size:15px;color:var(--wood,#5b4a8a);}" +
      ".ut-form .ut-range input[type=range]{width:100%;margin:0;padding:0;}" +
      ".ut-err{min-height:18px;font-size:13px;color:#b00020;margin:0 0 6px;}" +
      ".ut-btns button{font:inherit;font-size:14px;margin:0 8px 8px 0;padding:7px 12px;border-radius:8px;" +
      "border:1px solid var(--wood,#5b4a8a);background:var(--parchment,#f4f0f8);color:var(--wood,#5b4a8a);}" +
      ".ut-btns button.primary{background:var(--wood,#5b4a8a);color:var(--parchment,#f4f0f8);}" +
      ".ut-erased-btns{margin-top:10px;}" +
      ".ut-row{display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center;margin:10px 0 4px;}" +
      ".ut-form .ut-row input{-webkit-flex:1 1 0;flex:1 1 0;width:auto;min-width:0;margin:0;}" +
      ".ut-btns.ut-row button{-webkit-flex:0 0 auto;flex:0 0 auto;min-width:88px;margin:0 0 0 8px;padding:10px 12px;}" +
      "#userTabView{width:100%;position:relative;}" +
      "#userTabView.ut-wait{background:var(--theme-color,#fff);border-radius:0 14px 0 0;}" +
      ".ut-loading{position:absolute;left:0;right:0;top:0;bottom:0;display:-webkit-flex;display:flex;-webkit-flex-direction:column;flex-direction:column;" +
      "-webkit-align-items:center;align-items:center;-webkit-justify-content:center;justify-content:center;color:#6b5a9a;font-size:14px;text-align:center;padding:0 24px;}" +
      ".ut-spin{width:30px;height:30px;box-sizing:border-box;border-radius:50%;border:3px solid rgba(127,0,255,.18);border-top-color:#7F00FF;" +
      "margin-bottom:12px;-webkit-animation:utSpin .8s linear infinite;animation:utSpin .8s linear infinite;}" +
      // тёмные темы (8–13): подпись и крутилка заставки — в цветах темы
      "html:is([data-theme=\"8\"],[data-theme=\"9\"],[data-theme=\"10\"],[data-theme=\"11\"],[data-theme=\"12\"],[data-theme=\"13\"]) .ut-loading{color:var(--ink-soft);}" +
      "html:is([data-theme=\"8\"],[data-theme=\"9\"],[data-theme=\"10\"],[data-theme=\"11\"],[data-theme=\"12\"],[data-theme=\"13\"]) .ut-spin{border-color:var(--edge);border-top-color:var(--wood);}" +
      "@-webkit-keyframes utSpin{to{-webkit-transform:rotate(360deg);}}@keyframes utSpin{to{transform:rotate(360deg);}}";
    document.head.appendChild(st);
  }

  // ---- кнопки вкладок ----
  function updateButton(t){
    var b = el(BTN_PREFIX + t.id);
    if(!b) return;
    var h = hostOf(t.home);
    b.innerHTML = iconHtml(t);
    b.title = h || "Новая вкладка";
    b.setAttribute("aria-label", h || "Новая вкладка");
  }
  // долгое нажатие на кнопку вкладки «Ссылки» (у вкладок-сайтов долгое нажатие не занято: им двигают вкладки, tabreorder.js); сработавшее нажатие гасит последующий click
  function bindLongPress(btn, cb){
    // долгое нажатие и правый клик — одинаково (press.js); правый клик срабатывает сразу
    var press = LTPress.bind(btn, { ms: LONG_PRESS_MS, blockAll: true, onLong: function(){
      if(window.TabReorder && window.TabReorder.busy()) return;
      cb();
    } });
    btn.addEventListener("click", function(e){
      if(press.consume()){ e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
  }
  function buildButton(t){
    var add = el(ADD_BTN_ID);
    if(!add || !add.parentNode || el(BTN_PREFIX + t.id)) return;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "settings-tab";
    b.id = BTN_PREFIX + t.id;
    b.setAttribute("data-lt-usertab", "1");
    b.style.display = "none";
    b.addEventListener("click", function(){
      var key = keyOf(t.id);
      // нажатие на уже открытую вкладку: страница ↔ форма адреса
      if(deps.getCurrentTab && deps.getCurrentTab() === key) toggleForm(t.id);
      else if(deps.switchTab) deps.switchTab(key);
    });
    add.parentNode.insertBefore(b, add); // в DOM перед «+»: на экране сразу под ней (стек растёт снизу вверх)
    updateButton(t);
  }

  function syncIcon(id, st){
    var b = bridge();
    if(!b || id === LINK_ID) return; // у «Ссылок» свой значок (цепочка), сайт его не меняет
    if(locked(id)){ // «Зафиксировать значок»: что бы ни отдал сайт, на кнопке остаётся запомненный значок
      var fr = locks[id] || "", t0 = find(id);
      if((icons[id] || "") !== fr){ if(fr) icons[id] = fr; else delete icons[id]; if(t0) updateButton(t0); }
      return;
    }
    st = st || readState(id);
    var rev = st.rev || 0;
    if(rev === (iconRev[id] || 0) && (icons[id] || !rev)) return;
    iconRev[id] = rev;
    if(!rev) delete icons[id];
    else{ try{ var u = b.utabGetIcon(id); if(u) icons[id] = u; }catch(e){} }
    var t = find(id);
    if(t) updateButton(t);
  }
  function readState(id){
    var b = bridge();
    if(!b) return {};
    try{ return JSON.parse(b.utabGetState(id) || "{}"); }catch(e){ return {}; }
  }

  // показ/скрытие кнопок (зовёт refreshSettingsTabsVisibility): вкладки и «+» видны, пока включён ряд «Интернет» и оболочка умеет вкладки-сайты
  function applyVisibility(on){
    var ok = !!on && !!bridge();
    var add = el(ADD_BTN_ID);
    if(add) add.style.display = ok ? "flex" : "none";
    var lb = el(LINK_BTN_ID);
    if(lb) lb.style.display = (ok && linkOk()) ? "flex" : "none";
    tabs.forEach(function(t){
      var b = el(BTN_PREFIX + t.id);
      if(b) b.style.display = ok ? "flex" : "none";
    });
    if(ok){
      tabs.forEach(function(t){ syncIcon(t.id); });
      if(!syncTimer) syncSoon(true);
    }
  }
  // выбрана может быть только вкладка-сайт; «+» не красится никогда
  function applyActive(tab){
    tabs.forEach(function(t){
      var b = el(BTN_PREFIX + t.id);
      if(b) b.classList.toggle("active", tab === keyOf(t.id));
    });
    var lb = el(LINK_BTN_ID);
    if(lb) lb.classList.toggle("active", tab === keyOf(LINK_ID));
    var add = el(ADD_BTN_ID);
    if(add) add.classList.remove("active");
  }

  // ---- создание / удаление ----
  function openForm(id){
    var key = keyOf(id);
    formFor = id;
    var cur = deps.getCurrentTab ? deps.getCurrentTab() : null;
    if(cur === key) render(key);
    else if(deps.switchTab) deps.switchTab(key);
  }
  // повторное нажатие на кнопку открытой вкладки: со страницы — в форму, из формы — назад к странице.
  // У вкладки-сайта без адреса возвращаться не к чему.
  function toggleForm(id){
    if(formFor !== id){
      var t = find(id);
      if(t && !t.home) return; // форма уже на экране, набранное в поле не стираем
      openForm(id);
      return;
    }
    if(id !== LINK_ID && !(find(id) || {}).home) return;
    var a = document.activeElement;
    if(a && a.id === "utUrl") a.blur(); // убрать клавиатуру вместе с полем
    formFor = null;
    render(keyOf(id));
  }
  function onAddClick(){
    if(!bridge()) return;
    var t = null;
    for(var i = 0; i < tabs.length; i++) if(!tabs[i].home){ t = tabs[i]; break; } // пустая вкладка уже есть — новая не плодится
    if(!t){
      var now = Date.now();
      t = { id: newId(), home: "", createdAt: now, updatedAt: now };
      tabs.push(t);
      save();
      buildButton(t);
      if(deps.refresh) deps.refresh();
    }
    openForm(t.id);
  }
  function removeTab(id, fromSync){
    var b = bridge();
    if(activeId === id) hide();
    if(b){ try{ b.utabRemove(id); }catch(e){} }
    var wasSynced = !!find(id);
    tabs = tabs.filter(function(t){ return t.id !== id; });
    save();
    if(!fromSync && wasSynced){
      var info = loadSync();
      if(info.pending.indexOf(id) === -1) info.pending.push(id);
      saveSync(info);
      syncSoon(false);
    }
    var btn = el(BTN_PREFIX + id);
    if(btn && btn.parentNode) btn.parentNode.removeChild(btn);
    delete icons[id];
    delete iconRev[id];
    delete cloudIcons[id];
    delete iconPushed[id];
    if(locked(id)){ delete locks[id]; saveLocks(); }
    if(formFor === id) formFor = null;
    var wasCurrent = deps.getCurrentTab && deps.getCurrentTab() === keyOf(id);
    if(deps.refresh) deps.refresh();
    if(wasCurrent && deps.switchTab) deps.switchTab(CLAUDE_KEY);
  }

  // ---- содержимое вкладки ----
  // нижний ряд «поделиться + полный экран + домик» (my.js, mountSiteFabRow) — на каждом экране вкладки
  function mountFab(c, t){
    // у «Ссылок» «домика» нет: первого экрана, куда возвращаться, у вкладки нет (onHome = null)
    try{ if(window.SiteTabFab) window.SiteTabFab.mount(c, (t && t.id === LINK_ID) ? null : function(){ goHome(t); }, function(){ shareTab(t); }); }catch(e){}
  }
  // «Поделиться»: ссылка на ТЕКУЩУЮ страницу сайта (адрес берётся у оболочки, а не из t.home) — в системное меню Android
  // WebView отдаёт адрес с процентным кодированием кириллицы; в буфере/мессенджерах читаемо только декодированное.
  // Декодируем лишь не-ASCII байты (%80..%FF): %20, %2F, %3F, %26, %23, %25 остаются — ссылка не ломается.
  var SHARE_STRIP_SCHEME = false; // true — отдавать без «https://» / «http://»
  function readableUrl(url){
    var out = String(url || "");
    try{
      out = out.replace(/(?:%[89A-Fa-f][0-9A-Fa-f])+/g, function(run){
        try{ return decodeURIComponent(run); }catch(e){ return run; } // не валидный UTF-8 — оставляем как было
      });
    }catch(e){}
    if(SHARE_STRIP_SCHEME) out = out.replace(/^https?:\/\//i, "");
    return out;
  }
  function shareTab(t){
    if(!t) return;
    var st = readState(t.id), url = String(st.url || "").trim();
    if(!url || url === "about:blank") return;
    url = readableUrl(url);
    var title = String(st.title || "").trim();
    try{
      if(navigator.share){
        var p = navigator.share(title ? { title: title, url: url } : { url: url });
        if(p && p.catch) p.catch(function(){}); // отмена меню — не ошибка
        return;
      }
    }catch(e){}
    var b = nativeShell();
    try{ if(b && typeof b.shareText === "function" && b.shareText(title, url)) return; }catch(e){}
    try{ if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url); }catch(e){}
  }
  // «домик»: первый экран вкладки — адрес по умолчанию (сохранённое место на сайте сбрасывается, как при смене адреса)
  function goHome(t){
    var b = bridge();
    if(!b || !t || !t.home) return;
    formFor = null;
    if(!locked(t.id)){ delete icons[t.id]; iconRev[t.id] = 0; }
    updateButton(t);
    try{ b.utabGo(t.id, t.home); }catch(e){}
    var c = el("settingsTabContent");
    if(c && c.querySelector(".ut-form")) render(keyOf(t.id));
  }
  function render(key){
    var c = el("settingsTabContent");
    if(c && isLinkKey(key)){ renderLink(c); return; }
    var id = idOf(key), t = find(id);
    if(!c || !t) return;
    var b = bridge();
    if(!b){
      hide();
      c.innerHTML = '<div class="mood-diagram-empty">Вкладки-сайты работают только в приложении (APK) с обновлённой оболочкой.</div>';
      mountFab(c, t);
      return;
    }
    ensureStyle();
    if(!t.home || formFor === id) renderForm(c, t);
    else renderPage(c, t);
    mountFab(c, t);
  }

  // «Ссылки»: пока ни одна ссылка не открывалась — подсказка, дальше страница на всю область (как у вкладки-сайта)
  function renderLink(c){
    var t = linkTab();
    if(!linkOk()){
      hide();
      c.innerHTML = '<div class="mood-diagram-empty">Вкладка «Ссылки» работает только в приложении (APK) с обновлённой оболочкой.</div>';
      mountFab(c, t);
      return;
    }
    ensureStyle();
    if(formFor === LINK_ID){ renderLinkForm(c); mountFab(c, t); return; }
    if(!homeOf(t)){
      hide(); // страницы нет — нативный WebView убран
      c.innerHTML = '<div class="mood-diagram-empty">Здесь открываются ссылки из приложения: из заметок, задач, переписки с Claude. Пока ни одной нет.</div>';
    }else{
      t.home = homeOf(t);
      renderPage(c, t);
    }
    mountFab(c, t);
  }

  // настройки «Ссылок» (повторное нажатие на кнопку вкладки): сейчас одна галочка
  function renderLinkForm(c){
    hide(); // форма лежит в странице приложения: нативный WebView на это время убран
    c.innerHTML =
      '<div class="ut-form">' +
        '<h3 class="common-tab-title">Ссылки</h3>' +
        trimHtml(LINK_ID) +
      '</div>';
    bindTrim(LINK_ID);
  }

  function renderForm(c, t){
    hide(); // форма лежит в странице приложения: нативный WebView на это время убран
    var hasHome = !!t.home;
    c.innerHTML =
      '<div class="ut-form">' +
        '<h3 class="common-tab-title">Адрес страницы</h3>' +
        '<div class="ut-btns ut-row">' +
        '<input id="utUrl" type="text" inputmode="url" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="example.com" value="' + esc(t.home) + '">' +
          '<button type="button" id="utOpen"></button>' +
        '</div>' +
        '<div class="ut-err" id="utErr"></div>' +
        '<label class="ut-lock"><input type="checkbox" id="utLockIcon"' + (locked(t.id) ? ' checked' : '') + '>Зафиксировать иконку для этой вкладки</label>' +
        (adHideOn(t.id) === null ? '' : '<label class="ut-lock"><input type="checkbox" id="utAdHide"' + (adHideOn(t.id) ? ' checked' : '') + '>Скрывать пустые рекламные блоки</label>') +
        (ownLoginOn(t.id) === null ? '' : '<label class="ut-lock"><input type="checkbox" id="utOwnLogin"' + (ownLoginOn(t.id) ? ' checked' : '') + '>Вход только на этой вкладке</label>') +
        trimHtml(t.id) +
        (erasedN(t.id) ? '<div class="modal-note" id="utErasedRow">Убрано элементов: ' + erasedN(t.id) + '<div class="ut-btns ut-erased-btns"><button type="button" id="utErasedClear">Вернуть убранное</button></div></div>' : '') +
      '</div>';
    var input = el("utUrl"), err = el("utErr");
    function openIt(){
      var u = normalizeUrl(input.value);
      if(!u){ err.textContent = "Введите адрес сайта, например example.com"; return; }
      var b = bridge();
      formFor = null;
      if(u === t.home){ render(keyOf(t.id)); return; } // адрес не менялся — вернуться к странице, место на ней не трогаем
      t.home = u;
      t.updatedAt = Date.now();
      save();
      syncSoon(false);
      if(!locked(t.id)){ delete icons[t.id]; iconRev[t.id] = 0; }
      updateButton(t);
      if(b){ try{ b.utabGo(t.id, u); }catch(e){} }
      render(keyOf(t.id));
    }
    // клавиатура не сжимает окно (вкладки остаются на местах): поле адреса вверху, его она не закрывает
    function kbOverlay(on){
      var nb = nativeShell();
      if(nb && typeof nb.setKeyboardOverlay === "function"){ try{ nb.setKeyboardOverlay(!!on); }catch(e){} }
    }
    input.addEventListener("focus", function(){ kbOverlay(true); });
    input.addEventListener("blur", function(){ kbOverlay(false); });
    // галочка действует сразу (кнопка «Открыть» не нужна): фиксируется значок, который на кнопке вкладки сейчас; снята — значок снова обновляется сайтом
    el("utLockIcon").addEventListener("change", function(){
      if(this.checked){ locks[t.id] = currentIcon(t.id); if(locks[t.id]) icons[t.id] = locks[t.id]; }
      else{ delete locks[t.id]; syncIcon(t.id); }
      saveLocks();
      updateButton(t);
      t.updatedAt = Date.now(); // фиксация едет вместе с вкладкой на другие устройства (новее побеждает)
      save();
      syncSoon(false);
    });
    bindTrim(t.id);
    var adBox = el("utAdHide");
    if(adBox) adBox.addEventListener("change", function(){
      var nb = bridge();
      if(nb && typeof nb.utabAdHide === "function"){ try{ nb.utabAdHide(t.id, !!this.checked); }catch(e){} }
    });
    var ownBox = el("utOwnLogin");
    if(ownBox) ownBox.addEventListener("change", function(){
      var nb = bridge();
      if(nb && typeof nb.utabOwnLogin === "function"){ try{ nb.utabOwnLogin(t.id, !!this.checked); }catch(e){} }
    });
    var erBtn = el("utErasedClear");
    if(erBtn) erBtn.addEventListener("click", function(){
      var nb = bridge();
      if(nb && typeof nb.utabErasedClear === "function"){ try{ nb.utabErasedClear(t.id); }catch(e){} }
      var row = el("utErasedRow");
      if(row && row.parentNode) row.parentNode.removeChild(row);
      syncSoon(false); // очистка должна дойти и до других устройств
    });
    // одна кнопка справа от адреса: пока в поле сохранённый адрес — «Удалить», после правки — снова «Открыть».
    // У вкладки без адреса «Удалить» появляется после нажатия «Открыть» с пустым полем (иначе её нечем убрать).
    var act = el("utOpen"), emptyTried = false;
    function isDel(){
      if(t.home) return normalizeUrl(input.value) === t.home;
      return emptyTried && !input.value.trim();
    }
    function syncAct(){
      var d = isDel();
      act.textContent = d ? "Удалить" : "Открыть";
      act.className = d ? "" : "primary";
    }
    syncAct();
    input.addEventListener("input", function(){ err.textContent = ""; syncAct(); });
    act.addEventListener("click", function(){
      if(isDel()){
        if(deps.confirm) deps.confirm("Удалить вкладку?", function(){ removeTab(t.id); }, { anchorEl: act, yesTitle: "Удалить" });
        else removeTab(t.id);
        return;
      }
      openIt();
      if(!t.home && !input.value.trim()){ emptyTried = true; syncAct(); }
    });
    input.addEventListener("keydown", function(e){ if(e.key === "Enter" || e.keyCode === 13){ e.preventDefault(); openIt(); } });
    if(!hasHome) setTimeout(function(){ try{ input.focus(); }catch(e){} }, 60);
  }

  function renderPage(c, t){
    var host = hostOf(t.home).replace(/^www\./, "");
    c.innerHTML = '<div id="userTabView" class="ut-wait"><div class="ut-loading"><div class="ut-spin"></div><div>' +
      (host ? "Открываю " + esc(host) : "Открываю сайт") + '</div></div></div>';
    active = true;
    activeId = t.id;
    lastRect = "";
    startTimer();
    var go = function(){ sizeAndPush(); };
    if(window.requestAnimationFrame) requestAnimationFrame(function(){ requestAnimationFrame(go); });
    else go();
    setTimeout(go, 120);
  }

  // оболочка умеет «окна»: сайт растянут под кнопки нижнего ряда, а в местах кнопок не рисуется (сквозь окна видна страница)
  function holesOk(b){
    if(holeSupport === null){
      holeSupport = false;
      if(typeof b.utabHoles === "function"){ try{ holeSupport = !!b.utabHoles(""); }catch(e){} }
    }
    return holeSupport;
  }
  // прямоугольники кнопок ряда #siteFabRow: «x,y,w,h;x,y,w,h»
  function holesOf(row){
    var out = [], btns = row.querySelectorAll(".mdeditor-fab-btn");
    for(var i = 0; i < btns.length; i++){
      var r = btns[i].getBoundingClientRect();
      if(r.width > 0 && r.height > 0) out.push([r.left, r.top, r.width, r.height].map(function(n){ return Math.round(n * 10) / 10; }).join(","));
    }
    return out.join(";");
  }

  // область под вкладкой растягивается до низа окна (под кнопки, как содержимое других вкладок); прямоугольник отправляется оболочке
  // (повторная отправка того же — не делается). Без «окон» в оболочке сайт заканчивается над рядом кнопок: нативный WebView лежит поверх страницы.
  document.addEventListener("lt-toast", function(){ lastRect = ""; sizeAndPush(); });
  function sizeAndPush(){
    var c = el("settingsTabContent"), v = el("userTabView"), b = bridge();
    var t = (active && activeId) ? tabOf(activeId) : null;
    if(!active || !c || !v || !b || !t) return;
    var cr = c.getBoundingClientRect();
    var pad = parseFloat(getComputedStyle(c).paddingBottom) || 0;
    var top = v.getBoundingClientRect().top;
    var bottom = cr.bottom - pad;
    var row = el("siteFabRow");
    var holes = "";
    if(row){
      if(holesOk(b)) holes = [window.LtToast.holes(), holesOf(row)].filter(Boolean).join(";");
      else{
        var rr = row.getBoundingClientRect();
        if(rr.height > 0) bottom = Math.min(bottom, rr.top - 4);
      }
    }
    var h = Math.max(160, Math.ceil(bottom - top));
    v.style.height = h + "px";
    var r = v.getBoundingClientRect();
    var key = [r.left, r.top, r.width, r.height].map(Math.round).join(",") + "|" + holes;
    if(key === lastRect) return;
    lastRect = key;
    try{ b.utabShow(t.id, homeOf(t), r.left, r.top, r.width, r.height); }catch(e){}
    if(holeSupport){ try{ b.utabHoles(holes); }catch(e){} }
  }

  function pollState(){
    var b = bridge();
    if(!b || !active || !activeId) return;
    if(!el("userTabView")){ hide(); return; }
    var st = readState(activeId);
    if(!st.shown) lastRect = ""; // оболочка выгрузила WebView (сбой процесса рендера) — показать заново
    syncIcon(activeId, st);
    // человек убрал (или вернул) элемент на странице: метка списка у оболочки изменилась — отправить список в облако
    var ea = Number(st.ea) || 0;
    if(erSeen[activeId] === undefined) erSeen[activeId] = ea;
    else if(erSeen[activeId] !== ea){ erSeen[activeId] = ea; syncSoon(false); }
  }

  // заглушка «Открываю…» снимается, как только оболочка сообщила, что страница готова
  function dropWaitPanel(){
    var v = el("userTabView");
    if(!v || !active || !activeId || v.className.indexOf("ut-wait") < 0) return;
    var st = readState(activeId);
    if(st.error){ var box = v.querySelector(".ut-loading"); if(box) box.textContent = st.error; return; }
    if(!st.ready) return;
    v.className = v.className.replace("ut-wait", "").replace(/\s+$/, "");
    var l = v.querySelector(".ut-loading");
    if(l && l.parentNode) l.parentNode.removeChild(l);
  }

  function startTimer(){
    if(timer) return;
    timer = setInterval(function(){
      sizeAndPush();
      var now = Date.now();
      if(now - lastPoll > 2000){ lastPoll = now; pollState(); }
      dropWaitPanel();
    }, 400);
    window.addEventListener("resize", sizeAndPush);
  }
  function stopTimer(){
    if(timer){ clearInterval(timer); timer = null; }
    window.removeEventListener("resize", sizeAndPush);
  }

  function hide(){
    var was = active;
    active = false;
    activeId = null;
    lastRect = "";
    stopTimer();
    var b = bridge();
    if(was && b){ try{ b.utabHide(); }catch(e){} }
  }
  // смена вкладки: уходим со вкладки-сайта (или переходим на другую) — WebView убирается; повторный рендер той же вкладки его не трогает
  function onSwitch(tab){
    if(formFor && keyOf(formFor) !== tab) formFor = null;
    if(!(typeof tab === "string" && tab.indexOf(KEY_PREFIX) === 0 && idOf(tab) === activeId)) hide();
  }

  // Страница от края до края: пока в окне вкладка-сайт, «Claude» или просмотр PDF, у окна и оверлея убираются боковые поля и рамка (modals.css .lt-edge)
  var edgeObserver = null;
  function syncEdge(){
    var c = el("settingsTabContent");
    if(!c) return;
    var has = false;
    for(var i = 0; i < c.children.length; i++){
      var ch = c.children[i];
      if(ch.id === "userTabView" || ch.id === "claudeTabView" || ch.classList.contains("pdf-reader-tab")){ has = true; break; }
    }
    var box = c.parentNode, ov = c.closest ? c.closest(".settings-modal-overlay") : null;
    var was = !!(box && box.classList && box.classList.contains("lt-edge"));
    var site = false;
    for(var j = 0; j < c.children.length; j++){ if(c.children[j].id === "userTabView" || c.children[j].id === "claudeTabView"){ site = true; break; } }
    if(box && box.classList){ box.classList.toggle("lt-edge", has); box.classList.toggle("lt-site", site); }
    if(ov) ov.classList.toggle("lt-edge-ov", has);
    if(was !== has){ try{ window.dispatchEvent(new Event("resize")); }catch(e){} }
    if(!edgeObserver && window.MutationObserver){
      edgeObserver = new MutationObserver(syncEdge);
      edgeObserver.observe(c, { childList: true });
    }
  }

  // ---- синхронизация между устройствами (канал карточек QR) ----
  function mdApi(){
    try{ return deps.getMdEditor ? deps.getMdEditor() : null; }catch(e){ return null; }
  }
  function loadSync(){
    var o = null;
    try{ o = JSON.parse(localStorage.getItem(SYNC_KEY) || "null"); }catch(e){ o = null; }
    if(!o || typeof o !== "object") o = {};
    if(!o.synced || typeof o.synced !== "object") o.synced = {};
    if(!Array.isArray(o.pending)) o.pending = [];
    return o;
  }
  function saveSync(o){
    try{ localStorage.setItem(SYNC_KEY, JSON.stringify(o)); }catch(e){}
  }
  // запись вкладки в том виде, как она ходит между устройствами
  // [r] — запись этой вкладки в облаке (если есть); [adopt] — список убранного только что взят из неё (оболочка применяет его асинхронно, поэтому пишем её значения)
  function cloudOf(t, r, adopt){
    var o = { id: t.id, type: SYNC_TYPE, home: t.home, createdAt: t.createdAt || 0, updatedAt: t.updatedAt || 0 };
    var le = adopt ? null : erasedLocal(t.id);
    if(adopt && r && r.ea){ o.ea = r.ea; o.er = r.er; }
    else if(le){ if(le.at > 0){ o.ea = le.at; o.er = cleanRules(le.r); } }
    else if(r && r.ea){ o.ea = r.ea; o.er = r.er; } // оболочка списка не знает — чужой список в облаке не затираем
    // значок едет всегда: у зафиксированной — зафиксированный, у обычной — тот, что отдал сайт (или уже лежащий в облаке)
    var ic = (locked(t.id) ? locks[t.id] : "") || icons[t.id] || cloudIcons[t.id] || (r && r.ic) || "";
    if(ic && ic.length <= ICON_SYNC_MAX && ICON_RE.test(ic)) o.icon = ic;
    o.lock = locked(t.id) ? 1 : 0;
    return o;
  }
  // фиксация из облака: lock 1/0, а у записи старой версии (поля нет) — null («не знаю», локальное не трогаем); icon — только настоящий png
  function cloudLock(r){
    if(r.lock === 1 || r.lock === true) return { on: true, icon: (typeof r.icon === "string" && r.icon.length <= ICON_SYNC_MAX && ICON_RE.test(r.icon)) ? r.icon : "" };
    if(r.lock === 0 || r.lock === false) return { on: false, icon: "" };
    return null;
  }
  // применить фиксацию из облака к этой вкладке; true — что-то изменилось
  function applyCloudLock(id, lk){
    if(!lk) return false;
    if(lk.on){
      if(locked(id) && locks[id] === lk.icon) return false;
      locks[id] = lk.icon;
      if(lk.icon) icons[id] = lk.icon; else delete icons[id];
      saveLocks();
      return true;
    }
    if(!locked(id)) return false;
    delete locks[id];
    delete icons[id]; iconRev[id] = 0; // значок снова берётся у оболочки (syncIcon)
    saveLocks();
    return true;
  }
  // список убранного из облака → оболочке (она берёт его, только если он новее её собственного); true — отдан
  function applyCloudErased(id, r){
    var b = nativeShell();
    if(!r || !(r.ea > 0) || !b || typeof b.utabErasedSet !== "function") return false;
    try{ b.utabErasedSet(id, r.ea, JSON.stringify(r.er || [])); return true; }catch(e){ return false; }
  }
  // пришедшую из облака запись проверяем: своего типа, id как у вкладки, адрес — нормальный https
  function cloudTab(r){
    if(!r || r.type !== SYNC_TYPE || typeof r.id !== "string" || !ID_RE.test(r.id)) return null;
    var home = normalizeUrl(r.home);
    if(!home) return null;
    return { id: r.id, home: home, createdAt: Number(r.createdAt) || 0, updatedAt: Number(r.updatedAt) || 0, lk: cloudLock(r),
      ic: (typeof r.icon === "string" && r.icon.length <= ICON_SYNC_MAX && ICON_RE.test(r.icon)) ? r.icon : "",
      ea: Number(r.ea) > 0 ? Number(r.ea) : 0, er: cleanRules(r.er) };
  }
  // true — локальный список изменился
  function reconcile(){
    var m = mdApi();
    if(!m || !m.cardMetaStatus || !m.cardMetaAll || !m.cardMetaSave || !m.cardMetaRemove) return false;
    var st = m.cardMetaStatus();
    if(!st || !st.ready) return false; // синхронизация не настроена или заметки ещё не загружены: вкладки живут только здесь
    var info = loadSync();
    var changed = false;
    var remote = {};
    m.cardMetaAll().forEach(function(r){ var n = cloudTab(r); if(n) remote[n.id] = n; });

    // 1) удалённые здесь — убрать из облака (пока облако не прочитано целиком, запись может ещё не прийти — ждём)
    var keep = [];
    info.pending.forEach(function(id){
      if(find(id)) return; // id снова занят — не трогаем
      if(remote[id]){ m.cardMetaRemove(id); delete remote[id]; delete info.synced[id]; }
      else if(!st.pulled) keep.push(id);
      else delete info.synced[id];
    });
    info.pending = keep;

    // 2) локальные вкладки против облака
    var out = [], removed = [], homeChanged = [], iconsTouched = [];
    tabs.forEach(function(t){
      var r = remote[t.id];
      if(!r){
        if(info.synced[t.id]){
          // была в облаке, теперь нет: удалена на другом устройстве — но только если облако прочитано целиком
          if(st.pulled){ delete info.synced[t.id]; removed.push(t.id); changed = true; return; }
          out.push(t);
          return;
        }
        if(t.home && m.cardMetaSave(cloudOf(t))) info.synced[t.id] = 1; // пустая вкладка (адрес ещё не введён) наружу не идёт
        out.push(t);
        return;
      }
      delete remote[t.id];
      info.synced[t.id] = 1;
      // значок из облака — запасной (своего у оболочки может ещё не быть); у зафиксированной вкладки без значка он становится зафиксированным
      if(r.ic && cloudIcons[t.id] !== r.ic){ cloudIcons[t.id] = r.ic; iconsTouched.push(t.id); }
      if(r.ic && locked(t.id) && !locks[t.id]){ locks[t.id] = r.ic; icons[t.id] = r.ic; saveLocks(); iconsTouched.push(t.id); }
      // список убранного сверяется сам по себе (метка `ea`), независимо от адреса и значка
      var le = erasedLocal(t.id), adopt = false;
      if(le && r.ea > le.at) adopt = applyCloudErased(t.id, r);
      if(!t.home || r.updatedAt > (t.updatedAt || 0)){
        // пришла более новая версия (или здесь вкладка ещё пустая): берём адрес и фиксацию значка из облака
        applyCloudLock(t.id, r.lk);
        if(r.home !== t.home){ t.home = r.home; homeChanged.push(t); }
        t.updatedAt = r.updatedAt;
        if(r.createdAt) t.createdAt = r.createdAt;
        changed = true;
      }else if(t.home && !r.lk && locked(t.id)){
        // фиксация поставлена до этой версии, а в облачной записи про неё ничего нет: один раз отправляем (updatedAt вперёд — иначе другие устройства её не возьмут)
        t.updatedAt = Date.now();
        changed = true;
        m.cardMetaSave(cloudOf(t, r, adopt));
      }else if(t.home && (r.home !== t.home || (r.updatedAt || 0) < (t.updatedAt || 0))){
        m.cardMetaSave(cloudOf(t, r, adopt)); // здесь новее
      }else if(t.home && !adopt && le && le.at > (r.ea || 0)){
        m.cardMetaSave(cloudOf(t, r)); // убранное здесь новее (или в облаке его ещё нет)
      }
      // у нас есть значок, а в облаке никакого нет — отправляем (updatedAt не трогаем: адрес и фиксацию это не затирает)
      if(t.home && !r.ic){
        var own = (locked(t.id) ? locks[t.id] : "") || icons[t.id] || "";
        if(own && own !== iconPushed[t.id] && own.length <= ICON_SYNC_MAX && ICON_RE.test(own)){
          iconPushed[t.id] = own;
          m.cardMetaSave(cloudOf(t, r, false));
        }
      }
      out.push(t);
    });

    // 3) новые из облака
    Object.keys(remote).forEach(function(id){
      var r = remote[id];
      applyCloudLock(id, r.lk);
      applyCloudErased(id, r);
      if(r.ic){ cloudIcons[id] = r.ic; if(locked(id) && !locks[id]){ locks[id] = r.ic; icons[id] = r.ic; saveLocks(); } }
      out.push({ id: id, home: r.home, createdAt: r.createdAt || Date.now(), updatedAt: r.updatedAt || 0 });
      info.synced[id] = 1;
      changed = true;
    });

    saveSync(info);
    if(!changed){
      // значки могли прийти и без изменения списка — перерисовать их кнопки
      iconsTouched.forEach(function(id){ var t = find(id); if(t) updateButton(t); });
      return false;
    }
    var wasCurrent = deps.getCurrentTab ? deps.getCurrentTab() : null;
    tabs = sortTabs(out);
    save();
    removed.forEach(function(id){
      if(activeId === id) hide();
      if(formFor === id) formFor = null;
      var b = bridge();
      if(b){ try{ b.utabRemove(id); }catch(e){} }
      delete icons[id];
      delete iconRev[id];
      delete cloudIcons[id];
      delete iconPushed[id];
      if(locked(id)){ delete locks[id]; saveLocks(); }
    });
    homeChanged.forEach(function(t){
      var b = bridge();
      if(!locked(t.id)){ delete icons[t.id]; iconRev[t.id] = 0; }
      if(b && t.home){ try{ b.utabGo(t.id, t.home); }catch(e){} }
    });
    rebuildButtons();
    // открытая вкладка исчезла — уходим на «Claude», как при ручном удалении; у открытой с новым адресом перерисовываем содержимое
    if(wasCurrent && wasCurrent.indexOf(KEY_PREFIX) === 0){
      if(!find(idOf(wasCurrent))){ if(deps.switchTab) deps.switchTab(CLAUDE_KEY); }
      else if(homeChanged.some(function(t){ return keyOf(t.id) === wasCurrent; })) render(wasCurrent);
    }
    return true;
  }
  // кнопки вкладок перестраиваются по порядку списка (в DOM — старые первыми, новая прямо перед «+»)
  function rebuildButtons(){
    var old = document.querySelectorAll('[id^="' + BTN_PREFIX + '"]');
    for(var i = 0; i < old.length; i++) if(old[i].parentNode) old[i].parentNode.removeChild(old[i]);
    tabs.forEach(buildButton);
    tabs.forEach(function(t){ syncIcon(t.id); });
    if(deps.refresh) deps.refresh();
    if(deps.getCurrentTab) applyActive(deps.getCurrentTab());
  }

  var syncTimer = null, lastPull = 0, listenerSet = false, retryLeft = 0;
  function syncListener(){ try{ reconcile(); }catch(e){} }
  // [pull] — заодно перечитать облако (не чаще раза в минуту); без pull — только сверка с тем, что уже пришло
  function syncSoon(pull){
    var m = mdApi();
    if(!m || !m.cardMetaStatus) return;
    if(!listenerSet && m.addCardMetaListener){ listenerSet = true; m.addCardMetaListener(syncListener); } // приход записей с другого устройства
    if(syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(function(){
      syncTimer = null;
      var st = m.cardMetaStatus();
      if(!st || !st.ready){
        // заметки ещё грузятся: пробуем снова несколько раз (синхронизация могла быть и не настроена — тогда тихо останавливаемся)
        if(retryLeft > 0){ retryLeft--; syncSoon(pull); }
        return;
      }
      try{ reconcile(); }catch(e){}
      var now = Date.now();
      if(pull && m.cardMetaPull && now - lastPull > PULL_MIN_MS){
        lastPull = now;
        m.cardMetaPull().then(function(){ try{ reconcile(); }catch(e){} }, function(){});
      }
    }, pull ? 1200 : 800);
  }

  // ---- «Ссылки»: внешние ссылки приложения ----
  // Зовёт my.js (window.__ltOpenLink, вызывается оболочкой): адрес ложится поверх истории вкладки. Возвращает ключ вкладки (my.js её открывает)
  // или "" — оболочка так не умеет / адрес не подходит (не https-адрес с точкой в имени узла): тогда ссылка уходит во внешнее приложение.
  function openLink(url){
    if(!linkOk()) return "";
    var u = normalizeUrl(url);
    if(!u) return "";
    try{ nativeShell().utabOpen(LINK_ID, u); }catch(e){ return ""; }
    linkUrl = u;
    if(formFor === LINK_ID) formFor = null; // новая ссылка — сразу страница, а не настройки
    lastRect = ""; // показанная страница получит прямоугольник заново
    return keyOf(LINK_ID);
  }
  // долгое нажатие на кнопку вкладки — закрыть все открытые ссылки (история и сохранённое место стираются; вкладка остаётся пустой)
  function onLinkLong(){
    if(!linkOk()) return;
    if(!homeOf(linkTab())) return;
    var btn = el(LINK_BTN_ID);
    if(deps.confirm) deps.confirm("Закрыть все открытые ссылки?", clearLinks, { anchorEl: btn, yesTitle: "Закрыть" });
    else clearLinks();
  }
  function clearLinks(){
    var b = bridge();
    if(activeId === LINK_ID) hide();
    if(b){ try{ b.utabRemove(LINK_ID); }catch(e){} }
    linkUrl = "";
    if(deps.getCurrentTab && deps.getCurrentTab() === keyOf(LINK_ID)) render(keyOf(LINK_ID)); // экран с подсказкой
  }

  function init(d){
    deps = d || {};
    tabs = load();
    stampTabs();
    ensureStyle();
    syncEdge();
    var add = el(ADD_BTN_ID);
    if(add && !add.__ltBound){
      add.__ltBound = true;
      add.addEventListener("click", onAddClick);
    }
    var lb = el(LINK_BTN_ID);
    if(lb && !lb.__ltBound){
      lb.__ltBound = true;
      bindLongPress(lb, onLinkLong); // до click: сработавшее долгое нажатие гасит последующий click
      lb.addEventListener("click", function(){
        // повторное нажатие на уже открытую вкладку: страница ↔ настройки (как у вкладок-сайтов)
        if(linkOk() && deps.getCurrentTab && deps.getCurrentTab() === keyOf(LINK_ID)){ toggleForm(LINK_ID); return; }
        if(deps.switchTab) deps.switchTab(keyOf(LINK_ID));
      });
    }
    tabs.forEach(buildButton);
    tabs.forEach(function(t){ syncIcon(t.id); });
    if(deps.refresh) deps.refresh();
    retryLeft = 12;
    syncSoon(true); // при запуске: догнать вкладки с других устройств
  }

  window.UserTabsMod = {
    init: init, isKey: isKey, keys: keys, buttonId: buttonId,
    render: render, onSwitch: onSwitch,
    hide: function(){ formFor = null; hide(); }, // окно настроек закрыли: при следующем открытии — сама вкладка, не форма
    applyVisibility: applyVisibility, applyActive: applyActive, syncSoon: syncSoon,
    openLink: openLink
  };
})();
