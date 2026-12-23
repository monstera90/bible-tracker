/* ===========================================================================
   deferred.js
   Версия: 1.1 (23.12) — работает и в Windows-клиенте (мост window.LifeTrackerWinDeferred, windows/src/deferred.rs); там нет событий
   тренировки. Откат: deferred.js 1.0.
   Версия: 1.0 (23.12) — вкладка «Отложенные загрузки» (set2s_23, кнопка settingsTabSet2Btn23, режим колеса).
   Списки прямых ссылок, которые скачиваются, когда выполнено условие — те же, что на вкладке «Автоматизация»:
   по расписанию, начало / окончание тренировки, подключение к сети Wi-Fi / отключение от неё. Качает оболочка Android
   (мосты deferredGet / deferredSave / deferredSetParallel / deferredAddLinks / deferredCommand, DeferredDownloads.kt);
   страница только показывает и передаёт изменения. Всё хранится на этом телефоне.
   Точка входа — window.DeferredTabMod.render(); my.js зовёт её из switchSettingsTab.
   =========================================================================== */
(function(){
  "use strict";

  var ROOT_ID = "dfrRoot";
  var TRIGGERS = [
    { key: "schedule", title: "По расписанию" },
    { key: "workout_start", title: "Начало тренировки" },
    { key: "workout_end", title: "Окончание тренировки" },
    { key: "wifi_connect", title: "Подключение к сети Wi-Fi" },
    { key: "wifi_disconnect", title: "Отключение от сети Wi-Fi" }
  ];
  var DAY_NAMES = ["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"];
  var MAX_RULES = 8;
  var MAX_QUEUES = 20;
  var CHEV_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg>';
  var PLUS_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"></path><path d="M5 12h14"></path></svg>';

  var openId = "";        // развёрнутый список (один)
  var drafts = {};        // то, что введено в поле ссылок, но ещё не добавлено
  var statusText = "";
  var statusCls = "";
  var timer = 0;
  var lastShape = "";     // отпечаток того, что требует полной перерисовки
  var delArm = "", delArmAt = 0;

  function isWin(){ return !window.LifeTrackerNative && !!window.LifeTrackerWin; }
  function bridge(){
    var b = window.LifeTrackerNative || window.LifeTrackerWinDeferred; // APK или Windows-клиент
    return (b && typeof b.deferredGet === "function") ? b : null;
  }
  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
    });
  }
  function read(){
    var b = bridge(); if(!b) return null;
    try{
      var st = JSON.parse(b.deferredGet() || "{}");
      return Array.isArray(st.queues) ? st : null;
    }catch(e){ return null; }
  }
  function isWifi(k){ return k === "wifi_connect" || k === "wifi_disconnect"; }
  function p2(n){ return (n < 10 ? "0" : "") + n; }
  function minToStr(m){ return p2(Math.floor(m / 60)) + ":" + p2(m % 60); }
  function strToMin(s){
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(s || ""));
    if(!m || +m[1] > 23 || +m[2] > 59) return -1;
    return (+m[1]) * 60 + (+m[2]);
  }
  function newId(){ return "q" + Date.now().toString(36) + Math.floor(Math.random() * 36).toString(36); }

  function ensureStyle(){
    if(document.getElementById("dfrStyle")) return;
    var st = document.createElement("style");
    st.id = "dfrStyle";
    var box = "border:1px solid var(--wood,#8f7fb8);border-radius:10px;background:var(--popup-bg,#fff);color:var(--ink,#3b3350);font:inherit;font-size:16px;padding:5px 8px;";
    st.textContent =
      ".dfr-card{border:1px solid var(--wood,#8f7fb8);border-radius:12px;padding:10px 12px;margin:0 0 10px;background:var(--parchment,#f4f0f8);}" +
      ".dfr-top{display:flex;align-items:center;gap:10px;}" +
      ".dfr-headtxt{flex:1;min-width:0;cursor:pointer;}" +
      ".dfr-name{font-size:15px;font-weight:700;color:var(--ink,#3b3350);}" +
      ".dfr-sum{font-size:12px;color:var(--ink-soft,#6a6080);margin:2px 0 0;line-height:1.3;word-break:break-word;}" +
      ".dfr-hint{font-size:13px;color:var(--ink-soft,#6a6080);margin:0 0 8px;line-height:1.4;}" +
      ".dfr-chev{flex-shrink:0;width:30px;height:30px;padding:3px;border-radius:9px;border:1px solid var(--wood,#8f7fb8);background:var(--parchment,#f4f0f8);color:var(--wood-dark,#6a5a91);cursor:pointer;}" +
      ".dfr-chev svg{width:20px;height:20px;}.dfr-chev.open{transform:rotate(180deg);}" +
      ".dfr-switch{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--ink,#3b3350);flex-shrink:0;}" +
      ".dfr-switch input,.dfr-check input{width:22px;height:22px;flex-shrink:0;accent-color:var(--wood,#8f7fb8);}" +
      ".dfr-check{display:flex;align-items:center;gap:10px;font-size:14px;color:var(--ink,#3b3350);margin:0 0 12px;}" +
      ".dfr-title{flex:1;min-width:0;font-weight:700;" + box + "}" +
      ".dfr-line{display:flex;align-items:center;gap:8px;margin:8px 0 6px;font-size:14px;color:var(--ink,#3b3350);}" +
      ".dfr-line .lbl{min-width:70px;}" +
      ".dfr-line select,.dfr-line input[type=text]{flex:1;min-width:0;" + box + "}" +
      ".dfr-line input[type=time]{" + box + "}" +
      ".dfr-links{width:100%;box-sizing:border-box;min-height:84px;resize:vertical;white-space:pre;" + box + "font-size:14px;}" +
      ".dfr-sec{border-top:1px dashed var(--wood,#8f7fb8);margin:10px 0 0;padding:8px 0 0;}" +
      ".dfr-days{display:flex;flex-wrap:wrap;gap:5px;margin:2px 0 6px;}" +
      ".dfr-day{font:inherit;font-size:12px;font-weight:700;min-width:38px;padding:7px 4px;border-radius:9px;border:1px solid var(--wood,#8f7fb8);background:var(--parchment,#f4f0f8);color:var(--wood-dark,#6a5a91);cursor:pointer;}" +
      ".dfr-day.on{background:var(--wood,#8f7fb8);color:var(--parchment,#f4f0f8);}" +
      ".dfr-btns{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0;}" +
      ".dfr-btn{font:inherit;font-size:13px;font-weight:600;padding:8px 10px;border-radius:10px;border:1px solid var(--wood,#8f7fb8);background:var(--parchment,#f4f0f8);color:var(--wood-dark,#6a5a91);cursor:pointer;}" +
      ".dfr-btn.main{background:var(--wood,#8f7fb8);color:var(--parchment,#f4f0f8);}" +
      ".dfr-btn.danger{color:var(--status-err,#b0432e);border-color:var(--status-err,#b0432e);}" +
      ".dfr-item{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid rgba(143,127,184,.35);}" +
      ".dfr-item .txt{flex:1;min-width:0;font-size:13px;color:var(--ink,#3b3350);word-break:break-all;line-height:1.3;}" +
      ".dfr-item .st{font-size:12px;color:var(--ink-soft,#6a6080);}" +
      ".dfr-item .st.ok{color:var(--status-ok,#2fa15f);}.dfr-item .st.err{color:var(--status-err,#b0432e);}" +
      ".dfr-item .dfr-btn{padding:4px 10px;flex-shrink:0;}" +
      ".dfr-status{font-size:13px;min-height:18px;margin:6px 0 0;color:var(--ink-soft,#6a6080);}" +
      ".dfr-status.ok{color:var(--status-ok,#2fa15f);}.dfr-status.err{color:var(--status-err,#b0432e);}" +
      ".dfr-pad{height:48px;}";
    document.head.appendChild(st);
  }

  function setStatus(text, cls){
    statusText = text || ""; statusCls = cls || "";
    var el = document.getElementById("dfrStatus");
    if(el){ el.className = "dfr-status " + statusCls; el.textContent = statusText; }
  }

  // ---------- разметка ----------

  function counts(q){
    var n = { done: 0, bad: 0, all: q.items.length };
    q.items.forEach(function(it){
      if(it.state === "done") n.done++;
      else if(it.state === "failed") n.bad++;
    });
    return n;
  }
  function summary(q){
    var t = q.trigger;
    TRIGGERS.forEach(function(x){ if(x.key === q.trigger) t = x.title; });
    if(isWifi(q.trigger)) t += q.ssid ? ": " + q.ssid : " (сеть не выбрана)";
    if(q.trigger === "schedule") t += q.rules.length ? ": " + q.rules.map(function(r){ return minToStr(r.on); }).join(", ") : " (время не задано)";
    var n = counts(q);
    var s = t + " · " + (n.all ? "скачано " + n.done + " из " + n.all : "ссылок нет");
    if(n.bad) s += " · ошибок: " + n.bad;
    if(q.active) s += q.waiting ? " · ждёт сеть" : " · скачивается";
    return s;
  }
  function itemStatus(it){
    if(it.state === "done") return ["ok", "✓ скачан"];
    if(it.state === "failed") return ["err", "✗ " + (it.error || "ошибка")];
    if(it.state === "canceled") return ["err", "отменён"];
    if(it.state === "running") return ["", it.progress || "начинается…"];
    return ["", "ждёт"];
  }
  function itemsHtml(q){
    if(!q.items.length) return '<div class="dfr-hint" style="margin:6px 0 0;">Ссылок пока нет.</div>';
    return q.items.map(function(it){
      var s = itemStatus(it);
      return '<div class="dfr-item"><div class="txt">' + esc(it.name || it.url) + '<div class="st ' + s[0] + '">' + esc(s[1]) + '</div></div>' +
        '<button type="button" class="dfr-btn danger" data-act="del" data-i="' + esc(it.id) + '" aria-label="Убрать ссылку">✕</button></div>';
    }).join("");
  }

  function wifiHtml(q){
    var b = bridge(), info = {};
    try{ info = JSON.parse(b.automationWifiList() || "{}"); }catch(e){}
    var names = Array.isArray(info.ssids) ? info.ssids.slice() : [];
    if(q.ssid && names.indexOf(q.ssid) < 0) names.push(q.ssid);
    var opts = '<option value="">— выберите сеть —</option>' + names.map(function(n){
      return '<option value="' + esc(n) + '"' + (q.ssid === n ? " selected" : "") + '>' + esc(n) + (info.current === n ? " (сейчас)" : "") + '</option>';
    }).join("");
    var h = '<label class="dfr-line"><span class="lbl">Сеть</span><select class="dfr-ssid">' + opts + '</select></label>' +
      '<div class="dfr-line"><span class="lbl">Вручную</span><input type="text" class="dfr-ssid-man" maxlength="64" placeholder="Название сети" autocapitalize="off" autocomplete="off" spellcheck="false">' +
      '<button type="button" class="dfr-btn" data-act="ssid-set">Задать</button></div>';
    var perm = info.perm || "none";
    if(isWin()){
      if(perm === "none") h += '<div class="dfr-hint">Windows не называет сеть: включите доступ к расположению (в том числе для классических приложений).</div>' +
        '<div class="dfr-btns"><button type="button" class="dfr-btn main" data-act="perm">Открыть параметры Windows</button></div>';
      h += '<div class="dfr-btns"><button type="button" class="dfr-btn" data-act="refresh">Обновить список сетей</button></div>';
    } else if(perm === "none"){
      h += '<div class="dfr-hint">Чтобы называть сети Wi-Fi, Android требует доступ к геолокации.</div>' +
        '<div class="dfr-btns"><button type="button" class="dfr-btn main" data-act="perm">Разрешить геолокацию</button></div>';
    } else {
      if(info.locOn === false) h += '<div class="dfr-hint">Геолокация телефона выключена — без неё Android не называет сети.</div>';
      if(perm === "fg") h += '<div class="dfr-hint">Чтобы сеть узнавалась, когда приложение закрыто, выберите «Разрешения» → «Геопозиция» → «Разрешить всегда».</div>' +
        '<div class="dfr-btns"><button type="button" class="dfr-btn" data-act="app-info">Данные о приложении</button></div>';
      h += '<div class="dfr-btns"><button type="button" class="dfr-btn" data-act="refresh">Обновить список сетей</button></div>';
    }
    if(q.trigger === "wifi_connect") h += '<div class="dfr-hint" style="margin:6px 0 0;">Вышли из этой сети — загрузки встают на паузу и продолжаются при возвращении.</div>';
    else h += '<div class="dfr-hint" style="margin:6px 0 0;">После отключения файлы качаются через то подключение, что есть, в том числе мобильный интернет.</div>';
    return h;
  }

  function cardHtml(q){
    var open = openId === q.id;
    var chev = '<button type="button" class="dfr-chev' + (open ? " open" : "") + '" data-act="toggle" aria-label="' + (open ? "Свернуть" : "Развернуть") + '">' + CHEV_SVG + '</button>';
    var sw = '<label class="dfr-switch"><span>Вкл</span><input type="checkbox" class="dfr-on"' + (q.enabled ? " checked" : "") + '></label>';
    var h = '<div class="dfr-card" data-q="' + esc(q.id) + '"><div class="dfr-top">' + chev;
    if(!open){
      return h + '<div class="dfr-headtxt" data-act="toggle"><div class="dfr-name">' + esc(q.title || "Без названия") + '</div><div class="dfr-sum">' + esc(summary(q)) + '</div></div>' + sw + '</div></div>';
    }
    h += '<input type="text" class="dfr-title" maxlength="60" placeholder="Заглавие" value="' + esc(q.title) + '">' + sw + '</div>';
    h += '<label class="dfr-line"><span class="lbl">Событие</span><select class="dfr-trig">' + TRIGGERS.filter(function(t){ return !isWin() || t.key.indexOf("workout") !== 0; }).map(function(t){
      return '<option value="' + t.key + '"' + (q.trigger === t.key ? " selected" : "") + '>' + t.title + '</option>';
    }).join("") + '</select></label>';
    if(isWifi(q.trigger)) h += wifiHtml(q);
    if(q.trigger === "schedule"){
      q.rules.forEach(function(r, i){
        h += '<div class="dfr-sec" data-r="' + i + '"><label class="dfr-line"><span class="lbl">Начать в</span><input type="time" class="dfr-time" value="' + minToStr(r.on) + '"></label><div class="dfr-days">' +
          DAY_NAMES.map(function(n, d){ return '<button type="button" class="dfr-day' + ((r.days & (1 << d)) ? " on" : "") + '" data-act="day" data-d="' + d + '">' + n + '</button>'; }).join("") +
          '</div><button type="button" class="dfr-btn danger" data-act="rule-del">Удалить время</button></div>';
      });
      if(q.rules.length < MAX_RULES) h += '<div class="dfr-btns"><button type="button" class="dfr-btn main" data-act="rule-add">+ Время</button></div>';
    }
    h += '<div class="dfr-sec"><textarea class="dfr-links" placeholder="Прямые ссылки на файлы, по одной в строке" autocapitalize="off" autocomplete="off" spellcheck="false">' + esc(drafts[q.id] || "") + '</textarea>' +
      '<div class="dfr-btns"><button type="button" class="dfr-btn main" data-act="add">Добавить ссылки</button></div>' +
      '<div class="dfr-items">' + itemsHtml(q) + '</div></div>';
    var n = counts(q);
    h += '<div class="dfr-btns">' +
      (q.active ? '<button type="button" class="dfr-btn" data-act="stop">Остановить и выключить</button>' : (n.all > n.done ? '<button type="button" class="dfr-btn" data-act="run">Скачать сейчас</button>' : "")) +
      (n.bad && !q.active ? '<button type="button" class="dfr-btn" data-act="retry">Повторить неудачные</button>' : "") +
      (n.done ? '<button type="button" class="dfr-btn" data-act="clear">Убрать скачанные</button>' : "") +
      '<button type="button" class="dfr-btn danger" data-act="q-del">Удалить список</button></div></div>';
    return h;
  }

  // то, при изменении чего карточки перерисовываются целиком (ход скачивания меняет только список ссылок)
  function shape(st){
    return JSON.stringify(st.queues.map(function(q){
      var n = counts(q);
      return [q.id, q.active, q.enabled, n.done, n.bad, n.all];
    }));
  }

  function render(){
    var c = document.getElementById("settingsTabContent");
    if(!c) return;
    ensureStyle();
    var head = '<h3 class="common-tab-title">Отложенные загрузки</h3>';
    if(!bridge()){
      c.innerHTML = head + '<div class="mood-diagram-empty">Требуется обновить приложение. Вкладка работает в приложениях для Android и Windows с обновлённой оболочкой.</div>';
      return;
    }
    var st = read();
    if(!st){
      c.innerHTML = head + '<div class="mood-diagram-empty">Не удалось получить настройки.</div>';
      return;
    }
    lastShape = shape(st);
    c.innerHTML = '<div id="' + ROOT_ID + '">' + head +
      '<label class="dfr-check"><input type="checkbox" class="dfr-parallel"' + (st.parallel ? " checked" : "") + '><span>Загружать несколько файлов одновременно</span></label>' +
      (st.queues.length ? st.queues.map(cardHtml).join("") : '<div class="dfr-hint">Нажмите «+», выберите условие и добавьте ссылки. Файлы скачаются, когда условие выполнится.</div>') +
      '<div class="dfr-hint">' + (isWin() ? "Файлы сохраняются в «Загрузки». Программа должна быть запущена (можно в трее), а компьютер не спать." : "Файлы сохраняются в «Загрузки» или в папки с вкладки «Сохранение загрузок».") + '</div>' +
      '<div class="dfr-status ' + statusCls + '" id="dfrStatus">' + esc(statusText) + '</div>' +
      '<div class="dfr-pad"></div>' +
      '<div class="mdeditor-fab-row"><button type="button" class="mdeditor-fab-btn" data-act="q-add" title="Новый список" aria-label="Новый список">' + PLUS_SVG + '</button></div></div>';
    bind();
    startTimer();
  }

  // ---------- обновление хода ----------

  function startTimer(){
    if(timer) return;
    timer = setInterval(tick, 1500);
  }
  function tick(){
    var root = document.getElementById(ROOT_ID);
    if(!root){ clearInterval(timer); timer = 0; return; }
    if(document.hidden) return;
    var st = read(); if(!st) return;
    var a = document.activeElement;
    var typing = a && root.contains(a) && /^(TEXTAREA|SELECT|INPUT)$/.test(a.tagName) && a.type !== "checkbox";
    if(shape(st) !== lastShape && !typing){ render(); return; }
    st.queues.forEach(function(q){
      var card = root.querySelector('[data-q="' + q.id + '"]'); if(!card) return;
      var list = card.querySelector(".dfr-items");
      if(list){ var h = itemsHtml(q); if(list._h !== h){ list.innerHTML = h; list._h = h; } }
      var sum = card.querySelector(".dfr-sum");
      if(sum) sum.textContent = summary(q);
    });
  }

  // ---------- изменения ----------

  // изменить списки функцией fn и сохранить целиком (ссылки оболочка хранит сама)
  function update(fn){
    var st = read(); if(!st) return false;
    var list = st.queues.map(function(q){
      return { id: q.id, title: q.title, trigger: q.trigger, ssid: q.ssid, enabled: q.enabled, rules: q.rules };
    });
    fn(list);
    var ok = false;
    try{ ok = bridge().deferredSave(JSON.stringify(list)); }catch(e){}
    if(!ok) setStatus("Не удалось сохранить.", "err");
    return ok;
  }
  function edit(id, fn){
    return update(function(list){
      list.forEach(function(q){ if(q.id === id) fn(q); });
    });
  }
  function setSsid(id, name){
    edit(id, function(q){
      q.ssid = name;
      if(!name) q.enabled = false;
    });
    render();
  }
  function command(id, cmd, item){
    try{ bridge().deferredCommand(id, cmd, item || ""); }catch(e){}
    render();
  }

  function closest(t, sel){
    while(t && t.nodeType === 1){
      if(t.matches(sel)) return t;
      t = t.parentNode;
    }
    return null;
  }

  function onClick(ev){
    var t = closest(ev.target, "[data-act]");
    if(!t) return;
    var act = t.getAttribute("data-act");
    var card = closest(t, "[data-q]");
    var id = card ? card.getAttribute("data-q") : "";
    var sec = closest(t, "[data-r]");
    var r = sec ? +sec.getAttribute("data-r") : -1;
    if(act === "toggle"){
      openId = openId === id ? "" : id; setStatus(""); render();
    } else if(act === "q-add"){
      var nid = newId();
      var full = false;
      update(function(list){
        if(list.length >= MAX_QUEUES){ full = true; return; }
        list.push({ id: nid, title: "", trigger: "wifi_connect", ssid: "", enabled: false, rules: [] });
      });
      if(full) setStatus("Не больше " + MAX_QUEUES + " списков.", "err"); else openId = nid;
      render();
    } else if(act === "add"){
      var box = card.querySelector(".dfr-links");
      var n = 0;
      try{ n = bridge().deferredAddLinks(id, box.value); }catch(e){}
      if(n){ delete drafts[id]; setStatus("Добавлено ссылок: " + n + ".", "ok"); }
      else setStatus("Нет новых ссылок. Нужны адреса, начинающиеся с https:// или http://", "err");
      render();
    } else if(act === "run" || act === "stop" || act === "clear" || act === "retry"){
      command(id, act);
    } else if(act === "del"){
      command(id, "del", t.getAttribute("data-i"));
    } else if(act === "q-del"){
      if(delArm !== id || Date.now() - delArmAt > 4000){
        delArm = id; delArmAt = Date.now();
        t.textContent = "Точно удалить?";
        return;
      }
      delArm = ""; openId = ""; delete drafts[id];
      update(function(list){
        for(var i = list.length - 1; i >= 0; i--) if(list[i].id === id) list.splice(i, 1);
      });
      render();
    } else if(act === "rule-add"){
      edit(id, function(q){
        var on = 2 * 60; // новое время не должно совпадать с имеющимся: одинаковые оболочка склеивает
        while(q.rules.some(function(x){ return x.on === on; })) on = (on + 60) % 1440;
        q.rules.push({ on: on, days: 127 });
      }); render();
    } else if(act === "rule-del"){
      edit(id, function(q){ q.rules.splice(r, 1); }); render();
    } else if(act === "day"){
      var bit = 1 << (+t.getAttribute("data-d"));
      edit(id, function(q){
        var days = q.rules[r].days ^ bit;
        if(days) q.rules[r].days = days; // хотя бы один день должен остаться
      });
      render();
    } else if(act === "ssid-set"){
      var man = card.querySelector(".dfr-ssid-man").value.trim();
      if(man) setSsid(id, man);
    } else if(act === "perm"){
      try{ bridge().automationWifiRequestPermission(); }catch(e){}
    } else if(act === "app-info"){
      try{ bridge().automationOpenAppInfo(); }catch(e){}
    } else if(act === "refresh"){
      render();
    }
  }

  function onChange(ev){
    var t = ev.target;
    var card = closest(t, "[data-q]");
    var id = card ? card.getAttribute("data-q") : "";
    if(t.classList.contains("dfr-parallel")){
      try{ bridge().deferredSetParallel(t.checked); }catch(e){}
      render();
    } else if(t.classList.contains("dfr-on")){
      var problem = "";
      edit(id, function(q){
        if(t.checked && isWifi(q.trigger) && !q.ssid) problem = "Сначала выберите сеть Wi-Fi.";
        else if(t.checked && q.trigger === "schedule" && !q.rules.length) problem = "Сначала добавьте время.";
        else q.enabled = t.checked;
      });
      if(problem) openId = id;
      setStatus(problem, problem ? "err" : "");
      render();
    } else if(t.classList.contains("dfr-title")){
      edit(id, function(q){ q.title = t.value; });
    } else if(t.classList.contains("dfr-trig")){
      edit(id, function(q){ q.trigger = t.value; q.enabled = false; });
      setStatus("Событие изменено. Включите список переключателем «Вкл».", "");
      render();
    } else if(t.classList.contains("dfr-ssid")){
      setSsid(id, t.value);
    } else if(t.classList.contains("dfr-time")){
      var m = strToMin(t.value);
      var r = +closest(t, "[data-r]").getAttribute("data-r");
      if(m >= 0) edit(id, function(q){ q.rules[r].on = m; });
    }
  }

  function onInput(ev){
    if(!ev.target.classList.contains("dfr-links")) return;
    var card = closest(ev.target, "[data-q]");
    if(card) drafts[card.getAttribute("data-q")] = ev.target.value;
  }

  function bind(){
    var root = document.getElementById(ROOT_ID);
    if(!root) return;
    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
    root.addEventListener("input", onInput);
  }

  // ответ системы на запрос геолокации получает и «Автоматизация» (automation.js загружен раньше), и эта вкладка
  var prevOnWifi = window.__ltOnWifiPermission;
  window.__ltOnWifiPermission = function(granted){
    if(prevOnWifi) prevOnWifi(granted);
    if(document.getElementById(ROOT_ID)) render();
  };

  window.DeferredTabMod = { render: function(){
    openId = ""; statusText = ""; statusCls = "";
    var open = read();
    if(open && open.queues.length === 1) openId = open.queues[0].id;
    render();
  } };
})();
