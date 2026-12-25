/* ===========================================================================
   sockets.js
   Версия: 1.4 (25.12) — Windows-клиент: запросы к Tuya идут через мост `LifeTrackerWin` (socketsHttpStart / socketsHttpResult,
   windows/src/sockets.rs). Нужны новые exe и веб-часть. Откат: sockets.js 1.3.
   Версия: 1.3 (25.12) — убраны пояснения в настройках. Откат: sockets.js 1.2.
   Версия: 1.2 (25.12) — настройки: убраны лишние пояснения, подписи сокращены. Откат: sockets.js 1.1.

   Версия: 1.1 (10.12) — данные розеток ездят между устройствами одного аккаунта: настройки Tuya (шестерёнка: регион, Access ID,
   Access Secret, UID) и карточки розеток (название, ID устройства, код выключателя). Это личные записи движка синхронизации
   (тот же приём, что у раскладки «Стола»): /syncs/<код>/sockets/settings и /syncs/<код>/sockets/dev-<id карточки> = {c,t},
   где c зашифровано личным ключом (AES-GCM, ключ из кода синхронизации — syncengine_personalcrypto.js). Побеждает запись с большей
   меткой; удаление карточки — тумбстоун; две карточки на одну и ту же розетку (добавили на разных устройствах до синхронизации)
   сворачиваются в одну (остаётся с меньшим id — на всех устройствах одинаково). НЕ ездят: состояние розетки (вкл/выкл/в сети) и
   таймеры — они у каждого устройства свои (иначе таймер сработал бы дважды). Мост к облаку — my.js (раздел «РОЗЕТКИ: СИНХРОНИЗАЦИЯ»),
   сюда он отдаёт API через SocketsTabMod.attachSync(). Без кода синхронизации всё работает как раньше, только локально.
   Откат: sockets.js 1.0 и my.js 187.3 (ключи localStorage socketsSettings_v1 / socketsDevices_v1 не менялись).
   Версия: 1.0 (09.12) — новый файл: вкладка «Розетки» (set2s_21, кнопка settingsTabSet2Btn21; боковой ряд «Инструменты»,
   самая нижняя). Умные розетки Tuya (Smart Life / Tuya Smart): включение и выключение с карточки и отложенное
   срабатывание «через N минут». Откат: удалить файл и его подключение (index.html, sw.js, tools/www-files.txt, my.js 185.2).

   Нижний ряд — как на других вкладках (.mdeditor-fab-row, кнопки .mdeditor-fab-btn): слева направо
     «Настройки» (шестерёнка) · «+» (добавить розетку) · «домик».
   «Домик» на списке прокручивает вверх, на любом другом экране возвращает к списку.

   Карточка розетки — та же карточка, что у задач (классы .task-row-card / .task-card из modals.css: тот же размер,
   соотношение сторон, рамка и цветная полоса слева). Полоса: зелёная — включена, красная — нет связи, цвет темы — выключена.
   В карточке: название, состояние, строка таймера; внизу слева «таймер» и «обновить», справа большая кнопка питания.
   Нажатие на текст карточки открывает правку (название, ID устройства, код выключателя, удаление).

   Облако Tuya (OpenAPI): ключи вводятся на экране настроек и хранятся на этом устройстве (localStorage:
   socketsSettings_v1); с 1.1 они же уходят на другие устройства аккаунта в зашифрованном виде (см. выше). В код и в экспорт не попадают. Подпись запросов (HMAC-SHA256) считает эта
   страница; сам запрос уходит через мост оболочки `socketsHttpStart` / `socketsHttpResult` (SocketsHttp.kt): облако Tuya не
   отдаёт заголовков CORS, из страницы напрямую его не позвать. Без нового APK вкладка открывается, но сообщает, что нужна
   новая оболочка.
     - состояние:  GET  /v1.0/devices/{id}                (online + status)
     - команда:    POST /v1.0/devices/{id}/commands       {"commands":[{"code":"switch_1","value":true}]}
     - список:     GET  /v1.0/users/{uid}/devices         (необязательно: поиск розеток в аккаунте при добавлении)
   Код выключателя (switch_1 / switch …) определяется сам по состоянию устройства; при необходимости его можно вписать вручную.

   Отложенное срабатывание: в карточке хранится «когда и что» (d.timer = {at, action}); раз в секунду проверка по часам
   (`tick`), а не обратный отсчёт — поэтому пауза страницы время не «теряет». Таймер переживает перезапуск приложения.
   Правило безопасности: если срок прошёл, а приложение его не видело дольше 10 минут (было закрыто), «включить» пропускается
   (позднее включение может быть опасным), «выключить» выполняется сразу. Пока приложение закрыто, таймер сам не сработает —
   для этого нужен таймер в оболочке (следующий шаг).

   «Условия — если, то» (автоматизации по событиям) пока не программируются: по ТЗ на этой вкладке их ещё нет.

   Точка входа — window.SocketsTabMod.render(); my.js зовёт её из switchSettingsTab.
   =========================================================================== */
(function(){
  "use strict";

  var ROOT_ID = "sockRoot";
  var LS_SETTINGS = "socketsSettings_v1";
  var LS_DEVICES = "socketsDevices_v1";
  var LATE_ON_MS = 10 * 60 * 1000;   // «включить» позже этого срока после назначенного — пропускаем
  var AUTO_REFRESH_MS = 45000;       // как часто обновлять состояние, пока открыт список
  var RETRY_MS = 20000;              // пауза между повторами неудавшейся команды таймера
  var MAX_TRIES = 6;                 // сколько раз пробуем выполнить таймер
  var MAX_MINUTES = 1440;            // не дольше суток
  var NEED_APK = "Запросы к Tuya работают только в приложении (APK) с обновлённой оболочкой — обновите приложение.";

  var REGIONS = [
    { key: "eu",  name: "Центральная Европа",  host: "https://openapi.tuyaeu.com" },
    { key: "weu", name: "Западная Европа",     host: "https://openapi-weaz.tuyaeu.com" },
    { key: "us",  name: "Западная Америка",    host: "https://openapi.tuyaus.com" },
    { key: "ueu", name: "Восточная Америка",   host: "https://openapi-ueaz.tuyaus.com" },
    { key: "in",  name: "Индия",               host: "https://openapi.tuyain.com" },
    { key: "sg",  name: "Сингапур",            host: "https://openapi-sg.iotbing.com" },
    { key: "cn",  name: "Китай",               host: "https://openapi.tuyacn.com" }
  ];

  function svg(body, sw){
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 1.8) + '" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
  }
  var ICON = {
    power: svg('<path d="M12 3v8"></path><path d="M6.6 6.6a8 8 0 1 0 10.8 0"></path>', 2),
    clock: svg('<circle cx="12" cy="12" r="8.5"></circle><path d="M12 7.5V12l3 2"></path>'),
    refresh: svg('<path d="M20 12a8 8 0 1 1-2.4-5.7"></path><path d="M20 4v4.6h-4.6"></path>', 1.9),
    plus: svg('<path d="M12 5v14"></path><path d="M5 12h14"></path>'),
    home: svg('<path d="M4 11.5L12 4l8 7.5"></path><path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9"></path><path d="M10 20v-5h4v5"></path>', 1.7),
    gear: svg('<circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>', 1.5)
  };

  // ------------------------------------------------------------------ хранение

  function lsGet(key){
    try{ return JSON.parse(localStorage.getItem(key) || "null"); }catch(e){ return null; }
  }
  function lsSet(key, val){
    try{ localStorage.setItem(key, JSON.stringify(val)); }catch(e){}
  }
  function loadSettings(){
    var o = lsGet(LS_SETTINGS);
    if(!o || typeof o !== "object") o = {};
    return {
      region: typeof o.region === "string" && regionByKey(o.region) ? o.region : "eu",
      clientId: String(o.clientId || ""),
      secret: String(o.secret || ""),
      uid: String(o.uid || "")
    };
  }
  function saveSettings(){ lsSet(LS_SETTINGS, settings); syncLocal(); }
  function loadDevices(){
    var arr = lsGet(LS_DEVICES);
    var res = [];
    if(!Array.isArray(arr)) return res;
    arr.forEach(function(o){
      if(!o || typeof o !== "object" || !o.id || !o.devId) return;
      var tm = null;
      if(o.timer && typeof o.timer === "object" && isFinite(o.timer.at) && (o.timer.action === "on" || o.timer.action === "off")){
        tm = { at: Number(o.timer.at), action: o.timer.action, tries: Number(o.timer.tries) || 0, next: Number(o.timer.next) || 0 };
      }
      res.push({
        id: String(o.id).replace(/[^A-Za-z0-9_-]/g, ""),
        name: String(o.name || "Розетка"),
        devId: String(o.devId),
        code: String(o.code || ""),
        on: o.on === true ? true : (o.on === false ? false : null),
        online: o.online === true ? true : (o.online === false ? false : null),
        t: Number(o.t) || 0,
        timer: tm,
        note: String(o.note || ""),
        err: ""
      });
    });
    return res;
  }
  function persistDevices(){
    lsSet(LS_DEVICES, devices.map(function(d){
      return { id: d.id, name: d.name, devId: d.devId, code: d.code, on: d.on, online: d.online, t: d.t, timer: d.timer, note: d.note };
    }));
  }
  function saveDevices(){ persistDevices(); syncLocal(); }

  var settings = loadSettings();
  var devices = loadDevices();
  var screen = { name: "main" };   // main | add | edit | settings | timer
  var statusText = "", statusCls = "";
  var busy = {};        // id → идёт команда
  var firing = {};      // id → идёт выполнение таймера
  var tokenCache = null;
  var refreshAt = 0;
  var delArmId = "", delArmAt = 0;
  var foundList = [];
  var tmAction = "off";

  // ------------------------------------------------------------------ синхронизация между устройствами (1.1)
  // Что едет: запись "settings" ({region, clientId, secret, uid}) и по записи "dev-<id>" на карточку ({id, name, devId, code}).
  // Метаданные (только на этом устройстве, localStorage socketsSyncMeta_v1): t — метка каждой записи, sig — то, что мы в последний раз
  // отправили/приняли (по нему видно, что карточку правили), нет sig у записи dev-* с меткой t — карточка удалена здесь.
  var LS_SYNCMETA = "socketsSyncMeta_v1";
  var syncApi = null;     // { enabled(), save(id, c, t), remove(id, t), cloudSoon(), pull() } — отдаёт my.js
  var meta = loadMeta();

  function plainObj(o){ return (o && typeof o === "object" && !Array.isArray(o)) ? o : {}; }
  function loadMeta(){
    var o = plainObj(lsGet(LS_SYNCMETA));
    return { t: plainObj(o.t), sig: plainObj(o.sig) };
  }
  function saveMeta(){ lsSet(LS_SYNCMETA, meta); }
  function nextT(prev){ var n = Date.now(); return n > prev ? n : prev + 1; }
  function setRec(){
    return { region: settings.region, clientId: settings.clientId, secret: settings.secret, uid: settings.uid };
  }
  function devRec(d){ return { id: d.id, name: d.name, devId: d.devId, code: d.code }; }
  function settingsEmpty(){ return !settings.clientId && !settings.secret && !settings.uid; }
  function validDevRec(c, id){
    return !!c && typeof c === "object" && String(c.id) === id && /^[A-Za-z0-9_-]{6,64}$/.test(String(c.devId || "")) &&
      (!c.code || /^[A-Za-z0-9_]{1,40}$/.test(String(c.code)));
  }

  // изменения на этом устройстве → в store движка (и дальше в облако)
  function syncLocal(){
    if(!syncApi || !syncApi.enabled()) return;
    var changed = false, seen = {};
    function put(rid, rec){
      var sig = JSON.stringify(rec);
      if(meta.sig[rid] === sig) return;
      var t = nextT(Number(meta.t[rid]) || 0);
      meta.t[rid] = t; meta.sig[rid] = sig; changed = true;
      syncApi.save(rid, rec, t);
    }
    if(meta.sig.settings !== undefined || !settingsEmpty()) put("settings", setRec()); // пустые настройки нового устройства чужие не затирают
    devices.forEach(function(d){ var rid = "dev-" + d.id; seen[rid] = true; put(rid, devRec(d)); });
    Object.keys(meta.sig).forEach(function(rid){
      if(rid.indexOf("dev-") !== 0 || seen[rid]) return;
      var t = nextT(Number(meta.t[rid]) || 0);   // карточку удалили здесь — тумбстоун
      meta.t[rid] = t; delete meta.sig[rid]; changed = true;
      syncApi.remove(rid, t);
    });
    if(changed){ saveMeta(); syncApi.cloudSoon(); }
  }

  // сменился код синхронизации (подключились / создали новый): отправить всё, что есть, с прежними метками
  function resyncAll(){
    if(!syncApi || !syncApi.enabled()) return;
    function push(rid, rec){
      var t = Number(meta.t[rid]) || nextT(0);
      meta.t[rid] = t; meta.sig[rid] = JSON.stringify(rec);
      syncApi.save(rid, rec, t);
    }
    if(meta.sig.settings !== undefined || !settingsEmpty()) push("settings", setRec());
    devices.forEach(function(d){ push("dev-" + d.id, devRec(d)); });
    saveMeta();
    syncLocal();
    syncApi.cloudSoon();
  }

  // чужие записи из облака (my.js отдаёт снимок store: [{id, c, t, dead}])
  function applyRemote(recs){
    if(!recs || !recs.length) return;
    var devChanged = false, setChanged = false, metaChanged = false;
    recs.forEach(function(r){
      if(!r || typeof r.id !== "string" || !isFinite(r.t)) return;
      var rid = r.id, rt = Number(r.t);
      if((Number(meta.t[rid]) || 0) >= rt) return;           // у нас то же или новее
      if(rid === "settings"){
        var c = r.c;
        if(r.dead || !c || typeof c !== "object") return;
        settings.region = typeof c.region === "string" && regionByKey(c.region) ? c.region : "eu";
        settings.clientId = String(c.clientId || "");
        settings.secret = String(c.secret || "");
        settings.uid = String(c.uid || "");
        lsSet(LS_SETTINGS, settings);
        tokenCache = null;
        meta.t.settings = rt; meta.sig.settings = JSON.stringify(setRec());
        setChanged = true; metaChanged = true;
        return;
      }
      if(rid.indexOf("dev-") !== 0) return;
      var id = rid.slice(4), d = findDev(id);
      if(r.dead){
        if(d){ devices = devices.filter(function(x){ return x.id !== id; }); devChanged = true; }
        meta.t[rid] = rt; delete meta.sig[rid]; metaChanged = true;
        return;
      }
      var cd = r.c;
      if(!validDevRec(cd, id)) return;
      if(!d){
        var dup = null;
        devices.forEach(function(x){ if(!dup && x.devId === String(cd.devId) && x.id !== id) dup = x; });
        if(dup){
          // одна розетка добавлена на двух устройствах под разными id: на всех устройствах остаётся карточка с меньшим id
          if(dup.id < id){
            var tt = nextT(rt);
            meta.t[rid] = tt; delete meta.sig[rid]; metaChanged = true;
            if(syncApi && syncApi.enabled()) syncApi.remove(rid, tt);
            return;
          }
          devices = devices.filter(function(x){ return x !== dup; });
          var td = nextT(Number(meta.t["dev-" + dup.id]) || 0);
          meta.t["dev-" + dup.id] = td; delete meta.sig["dev-" + dup.id]; metaChanged = true;
          if(syncApi && syncApi.enabled()) syncApi.remove("dev-" + dup.id, td);
          d = { id: id, name: "", devId: "", code: "", on: dup.on, online: dup.online, t: dup.t, timer: dup.timer, note: dup.note, err: "" };
        } else {
          d = { id: id, name: "", devId: "", code: "", on: null, online: null, t: 0, timer: null, note: "", err: "" };
        }
        devices.push(d);
      } else if(d.devId !== String(cd.devId)){
        d.on = null; d.online = null; d.err = ""; d.timer = null; d.note = "";
      }
      d.name = String(cd.name || "Розетка");
      d.devId = String(cd.devId);
      d.code = String(cd.code || "");
      meta.t[rid] = rt; meta.sig[rid] = JSON.stringify(devRec(d));
      devChanged = true; metaChanged = true;
    });
    if(devChanged) persistDevices();
    if(metaChanged) saveMeta();
    if(!devChanged && !setChanged) return;
    if(screen.name === "main" && $(ROOT_ID)){
      render();
      if(configured()) refreshAll(true);
    }
  }

  function regionByKey(k){
    for(var i = 0; i < REGIONS.length; i++) if(REGIONS[i].key === k) return REGIONS[i];
    return null;
  }
  function configured(){ return !!(settings.clientId && settings.secret); }
  function findDev(id){
    for(var i = 0; i < devices.length; i++) if(devices[i].id === id) return devices[i];
    return null;
  }
  function newId(){ return "k" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function enc(s){ return encodeURIComponent(String(s)); }
  function $(id){ return document.getElementById(id); }
  function pad2(n){ return (n < 10 ? "0" : "") + n; }
  function msgOf(e){ return (e && e.message) ? e.message : String(e || "Ошибка"); }

  // ------------------------------------------------------------------ сеть: подпись и запросы к Tuya

  function nativeBridge(){
    var b = window.LifeTrackerNative;
    if(b && typeof b.socketsHttpStart === "function" && typeof b.socketsHttpResult === "function") return b;
    var w = window.LifeTrackerWin;   // Windows: те же два метода, но ответ приходит промисом
    if(!w) return null;
    return {
      socketsHttpStart: function(req){ return w.call("socketsHttpStart", [req]); },
      socketsHttpResult: function(id){ return w.call("socketsHttpResult", [id]); }
    };
  }

  // Один https-запрос: через оболочку (APK); в браузере — обычный fetch (облако Tuya CORS не разрешает, так что там это лишь попытка).
  function httpCall(method, url, headers, body){
    var b = nativeBridge();
    if(!b){
      if(typeof fetch !== "function") return Promise.reject(new Error(NEED_APK));
      var init = { method: method, headers: headers };
      if(body) init.body = body;
      return fetch(url, init).then(function(r){
        return r.text().then(function(t){ return { status: r.status, body: t }; });
      }, function(){ throw new Error(NEED_APK); });
    }
    // APK отвечает сразу строкой, Windows — промисом: Promise.resolve принимает оба варианта
    function ask(fn){
      return new Promise(function(resolve){ resolve(fn()); }).then(function(raw){
        return JSON.parse(raw || "{}");
      }).catch(function(e){
        var old = /не поддерживается на Windows/.test(msgOf(e));
        throw new Error(old ? "Для розеток нужна новая версия программы — обновите LifeTracker." : "Оболочка не ответила");
      });
    }
    return ask(function(){
      return b.socketsHttpStart(JSON.stringify({ method: method, url: url, headers: headers, body: body || "" }));
    }).then(function(start){
      if(!start.ok) throw new Error(start.error || "Не удалось отправить запрос");
      var t0 = Date.now();
      function poll(){
        return ask(function(){ return b.socketsHttpResult(start.req); }).then(function(r){
          if(r.pending){
            if(Date.now() - t0 > 30000) throw new Error("Облако Tuya не отвечает");
            return new Promise(function(next){ setTimeout(next, 120); }).then(poll);
          }
          if(!r.ok) throw new Error(r.error || "Нет связи с облаком Tuya");
          return { status: r.status, body: r.body };
        });
      }
      return poll();
    });
  }

  function utf8(s){ return new TextEncoder().encode(s); }
  function toHex(buf){
    var a = new Uint8Array(buf), s = "";
    for(var i = 0; i < a.length; i++) s += (a[i] < 16 ? "0" : "") + a[i].toString(16);
    return s;
  }
  function cryptoOk(){ return !!(window.crypto && window.crypto.subtle && typeof TextEncoder !== "undefined"); }
  function sha256Hex(s){ return window.crypto.subtle.digest("SHA-256", utf8(s)).then(toHex); }
  function hmacHexUpper(key, msg){
    return window.crypto.subtle.importKey("raw", utf8(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]).then(function(k){
      return window.crypto.subtle.sign("HMAC", k, utf8(msg));
    }).then(function(b){ return toHex(b).toUpperCase(); });
  }
  function nonce(){
    var s = "";
    for(var i = 0; i < 4; i++) s += Math.floor(Math.random() * 0xffffffff).toString(16);
    return s;
  }

  // Запрос с подписью (https://developer.tuya.com — «Signature»): строка для подписи
  //   client_id + [access_token] + t + nonce + (METHOD \n SHA256(body) \n [заголовки подписи — нет] \n путь?запрос)
  function signedRequest(method, path, bodyObj, token){
    if(!cryptoOk()) return Promise.reject(new Error("Нет криптографии в этом окне (нужен https://localhost)"));
    var reg = regionByKey(settings.region) || REGIONS[0];
    var body = bodyObj ? JSON.stringify(bodyObj) : "";
    var t = String(Date.now()), n = nonce();
    return sha256Hex(body).then(function(bh){
      var toSign = method + "\n" + bh + "\n" + "\n" + path;
      return hmacHexUpper(settings.secret, settings.clientId + (token || "") + t + n + toSign);
    }).then(function(sign){
      var headers = { client_id: settings.clientId, sign: sign, t: t, sign_method: "HMAC-SHA256", nonce: n };
      if(token) headers.access_token = token;
      if(body) headers["Content-Type"] = "application/json";
      return httpCall(method, reg.host + path, headers, body);
    }).then(function(r){
      var j;
      try{ j = JSON.parse(r.body); }catch(e){ throw new Error("Непонятный ответ облака Tuya (код " + r.status + ")"); }
      return j;
    });
  }

  function explain(j){
    var code = j && j.code, text = (j && j.msg) ? String(j.msg) : "";
    if(code === 1004) return "Неверная подпись: проверьте Access ID, Access Secret и дата-центр в настройках.";
    if(code === 1005) return "Неверный Access ID (Client ID).";
    if(code === 1106) return "Нет доступа к устройству: в проекте на iot.tuya.com привяжите аккаунт приложения (Devices → Link App Account) и проверьте дата-центр.";
    if(code === 1109 || code === 1100) return "Неверные параметры запроса" + (text ? ": " + text : "") + ".";
    if(code === 2001 || code === 2008) return "Устройство не в сети или не принимает эту команду" + (text ? " (" + text + ")" : "") + ".";
    if(code === 28841002 || code === 28841101) return "В проекте на iot.tuya.com не подключён нужный сервис (Service API → IoT Core, Authorization Token Management).";
    return "Tuya: " + (text || "ошибка") + (code != null ? " (код " + code + ")" : "");
  }

  function getToken(){
    var key = settings.clientId + "|" + settings.region;
    if(tokenCache && tokenCache.key === key && tokenCache.exp - Date.now() > 60000) return Promise.resolve(tokenCache.token);
    return signedRequest("GET", "/v1.0/token?grant_type=1", null, "").then(function(j){
      if(!j || !j.success || !j.result || !j.result.access_token){ var e = new Error(explain(j)); e.code = j && j.code; throw e; }
      var ttl = Number(j.result.expire_time) || 7200;
      tokenCache = { key: key, token: String(j.result.access_token), exp: Date.now() + ttl * 1000 };
      return tokenCache.token;
    });
  }

  // Запрос к облаку с токеном; при «токен недействителен» (1010 / 1011) один раз берём новый и повторяем.
  function call(method, path, bodyObj){
    if(!configured()) return Promise.reject(new Error("Сначала введите ключи Tuya в настройках (кнопка с шестерёнкой)."));
    function attempt(retry){
      return getToken().then(function(token){
        return signedRequest(method, path, bodyObj, token);
      }).then(function(j){
        if(j && j.success) return j.result;
        var code = j && j.code;
        if(!retry && (code === 1010 || code === 1011)){ tokenCache = null; return attempt(true); }
        var e = new Error(explain(j));
        e.code = code;
        throw e;
      });
    }
    return attempt(false);
  }

  // ------------------------------------------------------------------ работа с устройствами

  function detectCode(list){
    if(!Array.isArray(list)) return "";
    var best = "";
    for(var i = 0; i < list.length; i++){
      var it = list[i];
      if(!it || typeof it.code !== "string" || typeof it.value !== "boolean") continue;
      if(!/^switch(_\d+)?$/.test(it.code)) continue;
      if(it.code === "switch_1") return it.code;
      if(!best) best = it.code;
    }
    return best;
  }
  function applyInfo(d, info){
    if(!info || typeof info !== "object") return;
    d.online = info.online === false ? false : true;
    var st = Array.isArray(info.status) ? info.status : [];
    if(!d.code) d.code = detectCode(st);
    for(var i = 0; i < st.length; i++){
      if(st[i] && st[i].code === d.code && typeof st[i].value === "boolean"){ d.on = st[i].value; break; }
    }
    d.t = Date.now();
    d.err = "";
  }

  function refreshDevice(d){
    if(!configured()) return Promise.resolve();
    if(d._ref) return d._ref;
    d._ref = call("GET", "/v1.0/devices/" + enc(d.devId)).then(function(info){
      applyInfo(d, info);
    }).catch(function(e){
      d.err = msgOf(e);
    }).then(function(){
      d._ref = null;
      saveDevices();
      updateCard(d);
    });
    return d._ref;
  }
  function refreshAll(force){
    if(!configured() || !devices.length) return Promise.resolve();
    var now = Date.now();
    if(!force && now - refreshAt < 4000) return Promise.resolve();
    refreshAt = now;
    var list = devices.slice(), i = 0;
    function worker(){
      if(i >= list.length) return Promise.resolve();
      var d = list[i++];
      return refreshDevice(d).then(worker);
    }
    return Promise.all([worker(), worker()]).then(function(){
      for(var k = 0; k < list.length; k++){
        if(list[k].err){ setStatus("«" + list[k].name + "»: " + list[k].err, "err"); return; }
      }
    });
  }
  function ensureCode(d){
    if(d.code) return Promise.resolve();
    return refreshDevice(d).then(function(){
      if(!d.code) throw new Error(d.err || "Не удалось определить выключатель розетки: впишите код выключателя в правке розетки (обычно switch_1).");
    });
  }
  function sendPower(d, on){
    return call("POST", "/v1.0/devices/" + enc(d.devId) + "/commands", { commands: [{ code: d.code, value: !!on }] }).then(function(res){
      if(res === false) throw new Error("Розетка не приняла команду");
    });
  }

  // ------------------------------------------------------------------ сообщения

  function toast(text){
    var N = window.LifeTrackerNative;
    var shown = false;
    try{ if(window.LTShortToast){ window.LTShortToast(String(text), 4000); shown = true; } }catch(e0){}
    try{ if(!shown && N && typeof N.showToast === "function") N.showToast(String(text)); }catch(e){}
    if($(ROOT_ID)) setStatus(text, "ok");
  }
  function setStatus(text, cls){
    statusText = text || "";
    statusCls = cls || "";
    var el = $("sockStatus");
    if(el){ el.className = "sock-status " + statusCls; el.textContent = statusText; }
  }

  // ------------------------------------------------------------------ таймер

  function fmtLeft(ms){
    var s = Math.max(0, Math.round(ms / 1000));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    return h ? (h + ":" + pad2(m) + ":" + pad2(ss)) : (pad2(m) + ":" + pad2(ss));
  }
  function timerText(d){
    if(d.timer) return (d.timer.action === "on" ? "Включится" : "Выключится") + " через " + fmtLeft(d.timer.at - Date.now());
    return d.note || "";
  }

  function fire(d, now){
    var tm = d.timer;
    if(!tm) return;
    if(tm.action === "on" && now - tm.at > LATE_ON_MS){
      d.timer = null;
      d.note = "Таймер «включить» пропущен: приложение было неактивно";
      saveDevices();
      updateCard(d);
      toast("Розетка «" + d.name + "»: таймер «включить» пропущен — приложение было неактивно.");
      return;
    }
    firing[d.id] = true;
    var want = tm.action === "on";
    ensureCode(d).then(function(){ return sendPower(d, want); }).then(function(){
      d.on = want; d.online = true; d.err = ""; d.timer = null; d.note = "";
      saveDevices();
      toast("Розетка «" + d.name + "» " + (want ? "включена" : "выключена") + " по таймеру.");
    }).catch(function(e){
      tm.tries = (tm.tries || 0) + 1;
      if(tm.tries >= MAX_TRIES){
        d.timer = null;
        d.note = "Таймер не выполнен: " + msgOf(e);
        toast("Розетка «" + d.name + "»: таймер не выполнен — " + msgOf(e));
      } else {
        tm.next = Date.now() + RETRY_MS;
      }
      saveDevices();
    }).then(function(){
      firing[d.id] = false;
      updateCard(d);
      if(screen.name === "timer" && screen.id === d.id) render();
    });
  }

  function tick(){
    if(!devices.length) return;
    var now = Date.now();
    devices.forEach(function(d){
      if(d.timer && now >= d.timer.at && now >= (d.timer.next || 0) && !firing[d.id]) fire(d, now);
    });
    var root = $(ROOT_ID);
    if(!root) return;
    if(screen.name === "main"){
      devices.forEach(function(d){
        var el = root.querySelector('.task-row[data-sid="' + d.id + '"] [data-role="timer"]');
        if(!el) return;
        var tx = timerText(d);
        if(el.textContent !== tx) el.textContent = tx;
      });
    } else if(screen.name === "timer"){
      var d2 = findDev(screen.id), el2 = $("sockTmLeft");
      if(d2 && el2 && d2.timer) el2.textContent = timerText(d2);
    }
  }

  // ------------------------------------------------------------------ вёрстка

  function ensureStyle(){
    if($("sockStyle")) return;
    var st = document.createElement("style");
    st.id = "sockStyle";
    st.textContent =
      ".sock-root{padding-bottom:4px;}" +
      ".sock-hint,.sock-status{font-size:13px;line-height:1.4;margin:6px 14px;color:var(--ink-soft,#6a6080);word-break:break-word;}" +
      ".sock-status{min-height:18px;}" +
      ".sock-status.ok{color:var(--status-ok,#2fa15f);}" +
      ".sock-status.err{color:var(--status-err,#b0432e);}" +
      ".sock-empty{margin:18px 14px;font-size:14px;line-height:1.45;color:var(--ink-soft,#6a6080);}" +
      ".sock-pad{height:56px;}" +
      ".sock-text{cursor:pointer;}" +
      ".sock-name{font-weight:600;word-break:break-word;}" +
      ".sock-state,.sock-timer{font-size:.86em;color:var(--ink-soft,#6a6080);}" +
      ".sock-timer:empty{display:none;}" +
      ".sock-card .task-icon-btn{cursor:pointer;color:var(--ink);}" +
      ".sock-card .task-icon-btn.sock-on{background:var(--wood);border-color:var(--wood);color:var(--parchment);}" +
      ".sock-card .task-icon-btn.sock-armed{border-color:var(--wood);}" +
      ".sock-card .task-icon-btn.sock-busy{opacity:.4;pointer-events:none;}" +
      ".sock-card .task-actions-r .task-icon-btn{width:calc(var(--tc-btn) * 1.35);height:calc(var(--tc-btn) * 1.35);}" +
      ".sock-card .task-actions-r .task-icon-btn svg{width:calc(var(--tc-btn) * .75);height:calc(var(--tc-btn) * .75);}" +
      ".sock-form{padding:2px 14px 0;}" +
      ".sock-lbl{display:block;margin:12px 0 4px;font-size:13px;color:var(--ink-soft,#6a6080);}" +
      ".sock-in{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:9px 10px;border-radius:10px;border:2px solid var(--parchment-dark,#e9e0f1);background:var(--parchment,#f4f0f8);color:var(--ink,#3b3350);}" +
      ".sock-in.mono{font-family:monospace;font-size:14px;}" +
      ".sock-line{display:flex;align-items:center;gap:8px;margin:10px 0 0;font-size:14px;color:var(--ink,#3b3350);}" +
      ".sock-line input[type=checkbox]{width:20px;height:20px;accent-color:var(--wood,#8f7fb8);}" +
      ".sock-btns{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0;}" +
      ".sock-btn{font:inherit;font-size:14px;font-weight:600;padding:9px 14px;border-radius:10px;border:1px solid var(--wood,#8f7fb8);background:var(--parchment,#f4f0f8);color:var(--wood-dark,#6a5a91);cursor:pointer;}" +
      ".sock-btn.main{background:var(--wood,#8f7fb8);color:var(--parchment,#f4f0f8);}" +
      ".sock-btn.danger{color:var(--status-err,#b0432e);border-color:var(--status-err,#b0432e);}" +
      ".sock-btn.sel{background:var(--wood,#8f7fb8);color:var(--parchment,#f4f0f8);}" +
      ".sock-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0;}" +
      ".sock-chip{font:inherit;font-size:13px;font-weight:600;min-width:46px;padding:7px 8px;border-radius:9px;border:1px solid var(--wood,#8f7fb8);background:var(--parchment,#f4f0f8);color:var(--wood-dark,#6a5a91);cursor:pointer;}" +
      ".sock-found{margin:8px 0 0;}" +
      ".sock-found-row{display:block;width:100%;text-align:left;font:inherit;font-size:14px;padding:9px 10px;margin:0 0 6px;border-radius:10px;border:1px solid var(--wood,#8f7fb8);background:var(--parchment,#f4f0f8);color:var(--ink,#3b3350);cursor:pointer;}" +
      ".sock-found-row small{display:block;color:var(--ink-soft,#6a6080);font-size:12px;}" +
      ".sock-note{font-size:13px;line-height:1.45;color:var(--ink-soft,#6a6080);margin:12px 0 0;}" +
      ".sock-big{font-size:22px;font-weight:700;color:var(--ink,#3b3350);margin:12px 0 0;}";
    document.head.appendChild(st);
  }

  function fabRow(inner){ return '<div class="mdeditor-fab-row">' + inner + '</div>'; }
  function fabBtn(act, title, icon){
    return '<button type="button" class="mdeditor-fab-btn" data-act="' + act + '" title="' + esc(title) + '" aria-label="' + esc(title) + '">' + icon + '</button>';
  }
  function statusEl(){ return '<div class="sock-status ' + statusCls + '" id="sockStatus">' + esc(statusText) + '</div>'; }

  function stateText(d){
    if(d.online === false) return "Не в сети";
    if(d.on === true) return "Включена";
    if(d.on === false) return "Выключена";
    return d.err ? "Нет данных" : "Состояние неизвестно";
  }

  function cardHtml(d){
    var flag = d.online === false ? " flag-red" : (d.on === true ? " flag-green" : "");
    var isBusy = !!busy[d.id];
    var pwr = '<button type="button" class="task-icon-btn sock-pwr' + (d.on === true ? " sock-on" : "") + (isBusy ? " sock-busy" : "") + '" data-act="power" data-sid="' + d.id +
      '" title="' + (d.on === true ? "Выключить" : "Включить") + '" aria-label="' + (d.on === true ? "Выключить" : "Включить") + '">' + ICON.power + '</button>';
    var tmr = '<button type="button" class="task-icon-btn sock-tm' + (d.timer ? " sock-on" : "") + '" data-act="timer" data-sid="' + d.id +
      '" title="Включить или выключить через…" aria-label="Таймер">' + ICON.clock + '</button>';
    var rfs = '<button type="button" class="task-icon-btn sock-rf' + (d._ref ? " sock-busy" : "") + '" data-act="refresh" data-sid="' + d.id +
      '" title="Обновить состояние" aria-label="Обновить состояние">' + ICON.refresh + '</button>';
    return '<div class="task-row task-row-card" data-sid="' + d.id + '">' +
      '<div class="task-body task-card sock-card" data-sid="' + d.id + '">' +
        '<span class="task-flag-dot' + flag + '"></span>' +
        '<div class="task-text-view sock-text" data-act="edit" data-sid="' + d.id + '">' +
          '<div class="sock-name">' + esc(d.name) + '</div>' +
          '<div class="sock-state" data-role="state">' + esc(stateText(d)) + '</div>' +
          '<div class="sock-timer" data-role="timer">' + esc(timerText(d)) + '</div>' +
        '</div>' +
        '<div class="task-actions"><span class="task-actions-l">' + tmr + rfs + '</span><span class="task-actions-r">' + pwr + '</span></div>' +
      '</div>' +
    '</div>';
  }

  function mainHtml(){
    var body;
    if(!devices.length){
      body = '<div class="sock-empty">Розеток пока нет. Нажмите «+», чтобы добавить розетку Tuya.</div><div class="sock-pad"></div>';
    } else {
      body = '<div class="task-list task-grid-list" id="sockList">' + devices.map(cardHtml).join("") + '</div><div class="task-list-bottom-spacer"></div>';
    }
    var hint = configured() ? "" : '<div class="sock-hint">Чтобы управлять розетками, введите ключи Tuya в настройках (шестерёнка внизу).</div>';
    return '<div id="' + ROOT_ID + '" class="sock-root">' +
      '<h3 class="common-tab-title">Розетки</h3>' +
      hint + statusEl() + body +
      fabRow(fabBtn("settings", "Настройки розеток", ICON.gear) + fabBtn("add", "Добавить розетку", ICON.plus) + fabBtn("home", "К началу списка", ICON.home)) +
    '</div>';
  }

  function formHtml(){
    var edit = screen.name === "edit";
    var d = edit ? findDev(screen.id) : null;
    if(edit && !d){ screen = { name: "main" }; return mainHtml(); }
    var canFind = !edit && configured() && !!settings.uid;
    return '<div id="' + ROOT_ID + '" class="sock-root">' +
      '<h3 class="common-tab-title">' + (edit ? "Розетка" : "Новая розетка") + '</h3>' +
      '<div class="sock-form">' +
        (canFind ? '<div class="sock-btns" style="margin-top:4px"><button type="button" class="sock-btn" data-act="form-find">Найти розетки в аккаунте Tuya</button></div><div class="sock-found" id="sockFound"></div>' : '') +
        '<label class="sock-lbl" for="sockFName">Название</label>' +
        '<input class="sock-in" id="sockFName" type="text" maxlength="60" placeholder="Например, Чайник" value="' + esc(d ? d.name : "") + '">' +
        '<label class="sock-lbl" for="sockFDev">ID устройства (Device ID)</label>' +
        '<input class="sock-in mono" id="sockFDev" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="например, bf1234abcd5678efgh" value="' + esc(d ? d.devId : "") + '">' +
        '<label class="sock-lbl" for="sockFCode">Код выключателя (необязательно)</label>' +
        '<input class="sock-in mono" id="sockFCode" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="определится сам, обычно switch_1" value="' + esc(d ? d.code : "") + '">' +
        '<div class="sock-btns">' +
          '<button type="button" class="sock-btn main" data-act="form-save">' + (edit ? "Сохранить" : "Добавить") + '</button>' +
          (edit ? '<button type="button" class="sock-btn danger" data-act="form-del" id="sockDelBtn">Удалить розетку</button>' : '') +
        '</div>' +
        (canFind || !edit ? '' : '') +
        statusEl() +
      '</div>' +
      '<div class="sock-pad"></div>' +
      fabRow(fabBtn("home", "Назад к розеткам", ICON.home)) +
    '</div>';
  }

  function settingsHtml(){
    var opts = REGIONS.map(function(r){
      return '<option value="' + r.key + '"' + (r.key === settings.region ? " selected" : "") + '>' + esc(r.name) + '</option>';
    }).join("");
    return '<div id="' + ROOT_ID + '" class="sock-root">' +
      '<h3 class="common-tab-title">Розетки — настройки</h3>' +
      '<div class="sock-form">' +
        '<label class="sock-lbl" for="sockSRegion">Дата-центр проекта Tuya</label>' +
        '<select class="sock-in" id="sockSRegion">' + opts + '</select>' +
        '<label class="sock-lbl" for="sockSId">Access ID (Client ID)</label>' +
        '<input class="sock-in mono" id="sockSId" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(settings.clientId) + '">' +
        '<label class="sock-lbl" for="sockSSecret">Access Secret (Client Secret)</label>' +
        '<input class="sock-in mono" id="sockSSecret" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(settings.secret) + '">' +
        '<label class="sock-line"><input type="checkbox" id="sockSShow" data-act="set-show"> Показать секрет</label>' +
        '<label class="sock-lbl" for="sockSUid">UID пользователя (необязательно — для поиска розеток в аккаунте)</label>' +
        '<input class="sock-in mono" id="sockSUid" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(settings.uid) + '">' +
        '<div class="sock-btns">' +
          '<button type="button" class="sock-btn main" data-act="set-save">Сохранить</button>' +
          '<button type="button" class="sock-btn" data-act="set-test">Проверить подключение</button>' +
        '</div>' +
        statusEl() +
      '</div>' +
      '<div class="sock-pad"></div>' +
      fabRow(fabBtn("home", "Назад к розеткам", ICON.home)) +
    '</div>';
  }

  function timerHtml(){
    var d = findDev(screen.id);
    if(!d){ screen = { name: "main" }; return mainHtml(); }
    var chips = [1, 5, 10, 15, 30, 60, 120].map(function(m){
      return '<button type="button" class="sock-chip" data-act="tm-chip" data-min="' + m + '">' + (m >= 60 ? (m / 60) + " ч" : m + " мин") + '</button>';
    }).join("");
    tmAction = d.on === true ? "off" : (d.on === false ? "on" : "off");
    var active = d.timer ? '<div class="sock-big" id="sockTmLeft">' + esc(timerText(d)) + '</div>' +
      '<div class="sock-btns"><button type="button" class="sock-btn danger" data-act="tm-cancel">Отменить таймер</button></div>' : '';
    return '<div id="' + ROOT_ID + '" class="sock-root">' +
      '<h3 class="common-tab-title">Таймер: ' + esc(d.name) + '</h3>' +
      '<div class="sock-form">' +
        active +
        '<span class="sock-lbl">Что сделать</span>' +
        '<div class="sock-btns" style="margin-top:0">' +
          '<button type="button" class="sock-btn' + (tmAction === "on" ? " sel" : "") + '" data-act="tm-act" data-v="on">Включить</button>' +
          '<button type="button" class="sock-btn' + (tmAction === "off" ? " sel" : "") + '" data-act="tm-act" data-v="off">Выключить</button>' +
        '</div>' +
        '<label class="sock-lbl" for="sockTmMin">Через сколько минут (1–' + MAX_MINUTES + ')</label>' +
        '<input class="sock-in" id="sockTmMin" type="number" inputmode="numeric" min="1" max="' + MAX_MINUTES + '" step="1" placeholder="например, 30">' +
        '<div class="sock-chips">' + chips + '</div>' +
        '<div class="sock-btns"><button type="button" class="sock-btn main" data-act="tm-start">' + (d.timer ? "Заменить таймер" : "Запустить таймер") + '</button></div>' +
        statusEl() +
      '</div>' +
      '<div class="sock-pad"></div>' +
      fabRow(fabBtn("home", "Назад к розеткам", ICON.home)) +
    '</div>';
  }

  // ------------------------------------------------------------------ отрисовка и события

  function render(){
    var c = $("settingsTabContent");
    if(!c) return;
    ensureStyle();
    var html;
    if(screen.name === "add" || screen.name === "edit") html = formHtml();
    else if(screen.name === "settings") html = settingsHtml();
    else if(screen.name === "timer") html = timerHtml();
    else html = mainHtml();
    c.innerHTML = html;
    bind();
    if(screen.name === "main") refreshAll(false);
  }

  function go(next){
    screen = next;
    delArmId = "";
    statusText = ""; statusCls = "";
    render();
  }

  // Заменить одну карточку на месте (без перерисовки списка и без сдвига прокрутки).
  function updateCard(d){
    if(screen.name !== "main") return;
    var root = $(ROOT_ID);
    if(!root) return;
    var row = root.querySelector('.task-row[data-sid="' + d.id + '"]');
    if(!row || !row.parentNode) return;
    var tmp = document.createElement("div");
    tmp.innerHTML = cardHtml(d);
    if(tmp.firstChild) row.parentNode.replaceChild(tmp.firstChild, row);
  }

  function scrollBoxOf(el){
    var p = el;
    while(p && p !== document.body){
      var cs = window.getComputedStyle(p);
      if(/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight) return p;
      p = p.parentElement;
    }
    return null;
  }

  function bind(){
    var root = $(ROOT_ID);
    if(!root) return;
    root.addEventListener("click", function(ev){
      var t = ev.target && ev.target.closest ? ev.target.closest("[data-act]") : null;
      if(!t || !root.contains(t)) return;
      onAct(t.getAttribute("data-act"), t.getAttribute("data-sid") || "", t);
    });
  }

  function onAct(act, sid, el){
    var d = sid ? findDev(sid) : null;
    if(act === "home"){
      if(screen.name === "main"){
        var box = scrollBoxOf($(ROOT_ID));
        if(box){ if(box.scrollTo) box.scrollTo({ top: 0, behavior: "smooth" }); else box.scrollTop = 0; }
      } else go({ name: "main" });
    }
    else if(act === "add") go({ name: "add" });
    else if(act === "settings") go({ name: "settings" });
    else if(act === "edit" && d) go({ name: "edit", id: d.id });
    else if(act === "timer" && d) go({ name: "timer", id: d.id });
    else if(act === "power" && d) onPower(d);
    else if(act === "refresh" && d){ updateCard(d); refreshDevice(d).then(function(){ if(d.err) setStatus("«" + d.name + "»: " + d.err, "err"); else setStatus("", ""); }); updateCard(d); }
    else if(act === "form-save") onFormSave();
    else if(act === "form-del") onFormDelete();
    else if(act === "form-find") onFind();
    else if(act === "found-pick") onFoundPick(parseInt(el.getAttribute("data-i"), 10));
    else if(act === "set-show"){ var sec = $("sockSSecret"); if(sec) sec.type = el.checked ? "text" : "password"; }
    else if(act === "set-save"){ readSettings(); setStatus("Сохранено.", "ok"); }
    else if(act === "set-test") onTest();
    else if(act === "tm-act") onTmAct(el.getAttribute("data-v"));
    else if(act === "tm-chip"){ var inp = $("sockTmMin"); if(inp) inp.value = el.getAttribute("data-min"); }
    else if(act === "tm-start") onTmStart();
    else if(act === "tm-cancel") onTmCancel();
  }

  // ---- питание

  function onPower(d){
    if(busy[d.id]) return;
    if(!configured()){ setStatus("Сначала введите ключи Tuya в настройках (кнопка с шестерёнкой).", "err"); return; }
    var want = d.on === true ? false : true;
    busy[d.id] = true;
    updateCard(d);
    ensureCode(d).then(function(){ return sendPower(d, want); }).then(function(){
      d.on = want; d.online = true; d.err = ""; d.note = "";
      saveDevices();
      setStatus("", "");
    }).catch(function(e){
      setStatus("«" + d.name + "»: " + msgOf(e), "err");
    }).then(function(){
      busy[d.id] = false;
      updateCard(d);
      setTimeout(function(){ refreshDevice(d); }, 1500);
    });
  }

  // ---- форма добавления / правки

  function onFormSave(){
    var name = ($("sockFName").value || "").trim() || "Розетка";
    var devId = ($("sockFDev").value || "").trim();
    var code = ($("sockFCode").value || "").trim();
    if(!devId){ setStatus("Впишите ID устройства.", "err"); return; }
    if(!/^[A-Za-z0-9_-]{6,64}$/.test(devId)){ setStatus("ID устройства — латинские буквы и цифры, без пробелов.", "err"); return; }
    if(code && !/^[A-Za-z0-9_]{1,40}$/.test(code)){ setStatus("Код выключателя — латинские буквы, цифры и «_» (например, switch_1).", "err"); return; }
    if(screen.name === "edit"){
      var d = findDev(screen.id);
      if(!d){ go({ name: "main" }); return; }
      var changedDev = d.devId !== devId;
      d.name = name; d.devId = devId;
      d.code = code || (changedDev ? "" : d.code);
      if(changedDev){ d.on = null; d.online = null; d.err = ""; d.timer = null; d.note = ""; }
      saveDevices();
      go({ name: "main" });
      refreshDevice(d);
      return;
    }
    for(var i = 0; i < devices.length; i++){
      if(devices[i].devId === devId){ setStatus("Эта розетка уже добавлена: «" + devices[i].name + "».", "err"); return; }
    }
    var nd = { id: newId(), name: name, devId: devId, code: code, on: null, online: null, t: 0, timer: null, note: "", err: "" };
    devices.push(nd);
    saveDevices();
    go({ name: "main" });
    refreshDevice(nd);
  }

  function onFormDelete(){
    var d = findDev(screen.id);
    if(!d) return;
    var now = Date.now(), btn = $("sockDelBtn");
    if(delArmId !== d.id || now - delArmAt > 3000){
      delArmId = d.id; delArmAt = now;
      if(btn) btn.textContent = "Точно удалить?";
      setStatus("Нажмите ещё раз, чтобы удалить розетку «" + d.name + "» (сама розетка в Tuya не удаляется).", "");
      return;
    }
    devices = devices.filter(function(x){ return x.id !== d.id; });
    saveDevices();
    go({ name: "main" });
  }

  function onFind(){
    var box = $("sockFound");
    if(!box) return;
    box.innerHTML = '<div class="sock-note" style="margin-top:6px">Ищу…</div>';
    call("GET", "/v1.0/users/" + enc(settings.uid) + "/devices").then(function(res){
      var list = Array.isArray(res) ? res : ((res && Array.isArray(res.devices)) ? res.devices : []);
      list = list.filter(function(x){ return x && x.id; });
      list.sort(function(a, b){
        var pa = (a.category === "cz" || a.category === "pc") ? 0 : 1, pb = (b.category === "cz" || b.category === "pc") ? 0 : 1;
        return pa - pb;
      });
      foundList = list;
      if(!$("sockFound")) return;
      if(!list.length){ $("sockFound").innerHTML = '<div class="sock-note" style="margin-top:6px">В аккаунте устройств не найдено. Проверьте UID и дата-центр в настройках.</div>'; return; }
      $("sockFound").innerHTML = list.map(function(x, i){
        var kind = (x.category === "cz") ? "розетка" : ((x.category === "pc") ? "удлинитель" : "устройство");
        return '<button type="button" class="sock-found-row" data-act="found-pick" data-i="' + i + '">' + esc(x.name || x.id) +
          '<small>' + kind + ' · ' + (x.online === false ? "не в сети" : "в сети") + '</small></button>';
      }).join("");
    }).catch(function(e){
      if($("sockFound")) $("sockFound").innerHTML = '<div class="sock-status err">' + esc(msgOf(e)) + '</div>';
    });
  }
  function onFoundPick(i){
    var x = foundList[i];
    if(!x) return;
    var n = $("sockFName"), dv = $("sockFDev"), cd = $("sockFCode");
    if(n && !n.value.trim()) n.value = String(x.name || "");
    if(dv) dv.value = String(x.id);
    if(cd && !cd.value.trim()) cd.value = detectCode(x.status) || "";
    setStatus("Выбрано: «" + (x.name || x.id) + "». Нажмите «Добавить».", "ok");
  }

  // ---- настройки

  function readSettings(){
    var reg = $("sockSRegion"), id = $("sockSId"), sec = $("sockSSecret"), uid = $("sockSUid");
    if(reg) settings.region = regionByKey(reg.value) ? reg.value : "eu";
    if(id) settings.clientId = id.value.trim();
    if(sec) settings.secret = sec.value.trim();
    if(uid) settings.uid = uid.value.trim();
    saveSettings();
    tokenCache = null;
  }
  function onTest(){
    readSettings();
    if(!configured()){ setStatus("Впишите Access ID и Access Secret.", "err"); return; }
    setStatus("Проверяю подключение…", "");
    getToken().then(function(){
      if(!settings.uid){ setStatus("Подключение работает. Укажите UID, если хотите искать розетки в аккаунте.", "ok"); return null; }
      return call("GET", "/v1.0/users/" + enc(settings.uid) + "/devices").then(function(res){
        var list = Array.isArray(res) ? res : ((res && Array.isArray(res.devices)) ? res.devices : []);
        setStatus("Подключение работает. Устройств в аккаунте: " + list.length + ".", "ok");
      });
    }).catch(function(e){
      setStatus(msgOf(e), "err");
    });
  }

  // ---- таймер

  function onTmAct(v){
    tmAction = v === "on" ? "on" : "off";
    var root = $(ROOT_ID);
    if(!root) return;
    var btns = root.querySelectorAll('[data-act="tm-act"]');
    for(var i = 0; i < btns.length; i++){
      if(btns[i].getAttribute("data-v") === tmAction) btns[i].classList.add("sel"); else btns[i].classList.remove("sel");
    }
  }
  function onTmStart(){
    var d = findDev(screen.id);
    if(!d) return;
    var inp = $("sockTmMin");
    var m = inp ? parseInt(inp.value, 10) : NaN;
    if(!isFinite(m) || m < 1 || m > MAX_MINUTES){ setStatus("Введите число минут от 1 до " + MAX_MINUTES + ".", "err"); return; }
    if(!configured()){ setStatus("Сначала введите ключи Tuya в настройках (кнопка с шестерёнкой).", "err"); return; }
    d.timer = { at: Date.now() + m * 60000, action: tmAction, tries: 0, next: 0 };
    d.note = "";
    saveDevices();
    go({ name: "main" });
    toast("Розетка «" + d.name + "»: " + (tmAction === "on" ? "включится" : "выключится") + " через " + m + " мин.");
  }
  function onTmCancel(){
    var d = findDev(screen.id);
    if(!d) return;
    d.timer = null; d.note = "";
    saveDevices();
    go({ name: "main" });
  }

  // ------------------------------------------------------------------ фоновая работа модуля

  setInterval(tick, 1000);
  setInterval(function(){
    if(!document.hidden && screen.name === "main" && $(ROOT_ID)) refreshAll(true);
  }, AUTO_REFRESH_MS);
  // Вернулись в приложение: сразу проверить сроки таймеров (раз в секунду страница в фоне может не просыпаться)
  document.addEventListener("visibilitychange", function(){
    if(!document.hidden) tick();
  });

  // вход на вкладку из my.js: всегда начинается со списка
  window.SocketsTabMod = {
    // 1.1: мост к облаку из my.js (см. «РОЗЕТКИ: СИНХРОНИЗАЦИЯ»)
    attachSync: function(api){
      syncApi = api;
      syncLocal();            // то, что уже было на этом устройстве, но ещё не уходило
      try{ api.pull(); }catch(e){}
    },
    applyRemote: applyRemote,
    resyncAll: resyncAll,
    render: function(){
      if(syncApi){ try{ syncApi.pull(); }catch(e){} }   // открыли вкладку — подтянуть чужие правки
      screen = { name: "main" };
      delArmId = "";
      statusText = ""; statusCls = "";
      render();
    }
  };
})();
