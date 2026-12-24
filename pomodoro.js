/* ===========================================================================
   pomodoro.js
   Версия: 3.2 (24.12) — мост Windows виден острову (window.__ltPomoWin).
   Версия: 3.1 (21.12) — Windows-клиент (windows/, этап 5): там нет LifeTrackerNative, поэтому тот же мост помодоро собран здесь же на странице
   (`makeWinBridge`, переходы как в PomodoroTimer.kt), состояние в localStorage, тосты конца фазы показывает оболочка (LifeTrackerWinNotify.setTimer).
   В APK и браузере ничего не меняется. Откат: pomodoro.js 3.0.
   Версия: 3.0 (05.12) — вкладки «Помодоро» (set2s_16) больше нет: помодоро — карточка в «QR-кодах» (itemcards.js, тип `pomodoro`, форма с
   интервалами, «Таймер» → «Помодоро» в меню «+»). Настройки (название, работа, короткий и длинный перерыв, циклов до длинного) лежат в самой карточке,
   поэтому ходят через облако и попадают в экспорт; прежние `pomodoroCfg_v1` не используются. Этот модуль остался оболочкой над мостом Android:
   `start(cfg, cardId)` запускает сессию, `active()` отдаёт состояние (для лица карточки), `openSession()` открывает окно сессии поверх приложения:
   кольцо прогресса, остаток времени, название задачи, «цикл N из M», кнопки «Пауза», «+5 минут», «Пропустить перерыв» («Начать работу» после
   перерыва) и «Завершить». Нажатие на раскрытую карточку помодоро в острове (`__ltOpenTab("set2s_16")` в my.js) открывает «QR-коды» и это же окно.
   Сам таймер, будильник конца фазы, вибрация, плашка в приложении и остров Xiaomi — в оболочке (PomodoroTimer.kt, PomodoroService.kt, мост
   LifeTrackerNative версии 25: pomodoroStart / pomodoroPause / pomodoroPlus5 / pomodoroSkip / pomodoroStop / pomodoroState / pomodoroUi). Страница
   только показывает состояние и шлёт команды; время считает по часам телефона (endAt/waitSince из состояния), состояние перечитывает раз в секунду.
   В браузере без моста карточка показывает пояснение.
   Какая карточка запустила идущую сессию, помнит `pomodoroCardId_v1` (localStorage, только на устройстве): по нему лицо карточки показывает ход
   сессии, а чужие карточки видят «занято». Сессия в оболочке одна.
   Законченные рабочие отрезки (мост ≥26: pomodoroTakeFinished / pomodoroAckFinished): оболочка копит их в очереди (работа кончилась
   сама или нажато «Завершить»; короче минуты не записывается), страница забирает их в `drain`, кладёт в личный state через
   хранилище от my.js (`setStore`, ключ `pomo:<id>` = {task, start, end}; едет в облако) и пишет в «Историю» («Пользователь начал
   работу над «…» и закончил её в 8:00»; запись журнала — только на том устройстве, где отрезок забран). Календарь («Трекеры
   занятий») читает их через `records()`.
   Точка входа — window.PomodoroTab.{available,limits,start,active,openSession,closeSession,sync,setStore,drain,records}; my.js зовёт sync и drain —
   из __ltOnAppResume. Откат: pomodoro.js 2.1 (вернуть вкладку: кнопку settingsTabSet2Btn16 в index.html и ветку set2s_16 в my.js).
   Стили вставляет сам модуль; без flex-gap, grid и inset (старый WebView Android 5.0).
   =========================================================================== */
(function(){
  "use strict";

  var ROOT_ID = "pomodoroTabRoot";
  var CARD_KEY = "pomodoroCardId_v1"; // id карточки, запустившей идущую сессию (только на этом устройстве)
  var OVERLAY_ID = "pomodoroOverlay";
  var CIRC = 553; // длина окружности кольца: 2π · 88
  var POLL_MS = 1000;
  var TICK_MS = 250;
  var PULSE_MS = 60000;

  // [мин, макс, шаг]
  var LIMITS = { work: [5, 90, 5], short: [1, 30, 1], long: [5, 60, 5], cycles: [2, 8, 1] };
  var DEFAULTS = { work: 25, short: 5, long: 15, cycles: 4 };

  var st = null;        // последнее состояние от оболочки (null — сессии нет)
  var shape = "";       // что сейчас нарисовано (перерисовываем целиком только при смене)
  var pollTimer = null;
  var tickTimer = null;
  var lastForcePoll = 0;
  var stopArmedAt = 0;

  // ---------- мост Windows-клиента (на странице) ----------
  var winBridge = null;
  function makeWinBridge(){
    var KEY = "pomodoroWinState_v1", DONE = "pomodoroWinDone_v1", MIN = 60000, PLUS = 5 * MIN;
    function read(k, d){ try{ return JSON.parse(localStorage.getItem(k)) || d; }catch(e){ return d; } }
    function write(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
    var s = read(KEY, { active: false });

    // тосты ставятся заранее: конец работы и конец следующего за ней перерыва
    function toasts(){
      var N = window.LifeTrackerWinNotify;
      if(!N || typeof N.setTimer !== "function") return;
      var run = s.active && s.running && s.phase !== "wait";
      var isLong = s.phase === "long" || (s.phase === "work" && s.cycle % s.cycles === 0);
      var rest = isLong ? s.longMin : s.shortMin;
      var task = s.task ? "\n" + s.task : "";
      if(run && s.phase === "work") N.setTimer("tm:pomo-work", s.endAt, "Работа закончена — перерыв " + rest + " мин" + task);
      else N.cancelTimer("tm:pomo-work");
      if(run) N.setTimer("tm:pomo-break", s.phase === "work" ? s.endAt + rest * MIN : s.endAt, "Перерыв закончился" + task);
      else N.cancelTimer("tm:pomo-break");
    }
    function commit(){ write(KEY, s); toasts(); }
    function record(at){
      if(!s.active || s.phase !== "work" || !(s.phaseStart > 0) || at - s.phaseStart < MIN) return;
      var arr = read(DONE, []), id = "po" + s.phaseStart;
      if(arr.some(function(r){ return r.id === id; })) return;
      arr.push({ id: id, task: s.task, start: s.phaseStart, end: at });
      write(DONE, arr.slice(-200));
    }
    function phase(name, at, ms){
      s.phase = name; s.running = true; s.totalMs = ms; s.leftMs = ms;
      s.endAt = ms ? at + ms : 0; s.phaseStart = at; s.waitSince = name === "wait" ? at : 0; s.flashUntil = 0;
    }
    // догнать все фазы, срок которых уже вышел (окно было свёрнуто, компьютер спал)
    function advance(){
      var now = Date.now(), changed = false;
      for(var i = 0; i < 8 && s.active && s.running && s.phase !== "wait" && s.endAt <= now; i++){
        var at = s.endAt;
        if(s.phase === "work"){
          record(at);
          var isLong = s.cycle % s.cycles === 0;
          phase(isLong ? "long" : "short", at, (isLong ? s.longMin : s.shortMin) * MIN);
          s.flashUntil = at + 3000;
        }else{
          s.cycle = s.phase === "long" ? 1 : s.cycle + 1;
          phase("wait", at, 0);
        }
        changed = true;
      }
      if(changed) commit();
    }
    function state(){ advance(); return JSON.stringify(s); }

    var api = {
      pomodoroStart: function(task, work, shortM, longM, cycles){
        advance();
        record(Date.now());
        s = { active: true, task: String(task || "").trim().slice(0, 60), workMin: work, shortMin: shortM, longMin: longM, cycles: cycles, cycle: 1 };
        phase("work", Date.now(), work * MIN);
        commit();
        return state();
      },
      pomodoroState: state,
      pomodoroPause: function(){
        advance();
        if(s.active && s.phase !== "wait"){
          if(s.running){ s.leftMs = Math.max(s.endAt - Date.now(), 0); s.running = false; s.flashUntil = 0; }
          else{ s.endAt = Date.now() + s.leftMs; s.running = true; }
          commit();
        }
        return state();
      },
      pomodoroPlus5: function(){
        advance();
        if(s.active && s.phase !== "wait"){
          var now = Date.now();
          if(s.phase !== "work" && s.running && now - s.phaseStart < MIN) phase("work", now, PLUS);
          else{
            s.totalMs += PLUS;
            if(s.running) s.endAt += PLUS; else s.leftMs += PLUS;
          }
          commit();
        }
        return state();
      },
      pomodoroSkip: function(){
        advance();
        if(s.active && s.phase !== "work"){
          if(s.phase !== "wait") s.cycle = s.phase === "long" ? 1 : s.cycle + 1;
          phase("work", Date.now(), s.workMin * MIN);
          commit();
        }
        return state();
      },
      pomodoroStop: function(){
        advance();
        record(s.running ? Math.min(Date.now(), s.endAt) : Date.now());
        s.active = false; s.running = false;
        commit();
        return state();
      },
      pomodoroUi: function(){},
      pomodoroTakeFinished: function(){ advance(); return JSON.stringify(read(DONE, [])); },
      pomodoroAckFinished: function(json){
        var ids = JSON.parse(json);
        write(DONE, read(DONE, []).filter(function(r){ return ids.indexOf(r.id) < 0; }));
      }
    };
    setInterval(function(){ advance(); drain(); }, 5000);
    window.__ltPomoWin = api; // для острова Windows (windows/src/island.rs)
    return api;
  }
  function shell(){
    if(window.LifeTrackerNative) return window.LifeTrackerNative;
    if(!window.LifeTrackerWin) return null;
    if(!winBridge) winBridge = makeWinBridge();
    return winBridge;
  }

  function bridge(){
    var b = shell();
    return (b && typeof b.pomodoroStart === "function" && typeof b.pomodoroState === "function") ? b : null;
  }
  // очередь законченных рабочих отрезков есть у оболочки с мостом ≥26
  function nativeDone(){
    var b = shell();
    return (b && typeof b.pomodoroTakeFinished === "function" && typeof b.pomodoroAckFinished === "function") ? b : null;
  }
  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
    });
  }
  function pad2(n){ return n < 10 ? "0" + n : String(n); }
  // как XiaomiIsland.clockText: М:СС или Ч:ММ:СС, округление вверх
  function clock(ms){
    var s = Math.ceil(ms / 1000);
    if(s < 0) s = 0;
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h > 0 ? h + ":" + pad2(m) + ":" + pad2(sec) : m + ":" + pad2(sec);
  }
  function elapsed(ms){ return clock(Math.floor(ms / 1000) * 1000); }

  // ---------- какая карточка запустила сессию ----------
  function getCard(){ try{ return localStorage.getItem(CARD_KEY) || ""; }catch(e){ return ""; } }
  function setCard(id){ try{ if(id) localStorage.setItem(CARD_KEY, String(id)); else localStorage.removeItem(CARD_KEY); }catch(e){} }

  // ---------- состояние ----------
  function parse(json){
    try{
      var o = JSON.parse(json || "{}");
      return (o && o.active) ? o : null;
    }catch(e){ return null; }
  }
  function derive(s, now){
    var wait = s.phase === "wait";
    var paused = !s.running && !wait;
    var left = wait ? 0 : (s.running ? Math.max(s.endAt - now, 0) : (s.leftMs || 0));
    var over = wait ? Math.max(now - s.waitSince, 0) : 0;
    var flash = !!s.flashUntil && now < s.flashUntil && s.phase !== "work";
    var undo = s.phase !== "work" && !wait && s.running && (now - s.phaseStart) < 60000;
    return { wait: wait, paused: paused, left: left, over: over, flash: flash, undo: undo };
  }

  // ---------- стили ----------
  function ensureStyle(){
    if(document.getElementById("pomodoroTabStyle")) return;
    var st0 = document.createElement("style");
    st0.id = "pomodoroTabStyle";
    st0.textContent =
      ".pomo-overlay{position:fixed;top:0;right:0;bottom:0;left:0;z-index:100000;display:flex;flex-direction:column;box-sizing:border-box;padding:10px 14px 14px;overflow-y:auto;-webkit-overflow-scrolling:touch;background:var(--parchment,#f4f0f8);}" +
      ".pomo-top{display:flex;align-items:center;justify-content:space-between;flex:0 0 auto;margin:0 0 6px;}" +
      ".pomo-top h3{margin:0;font-size:18px;color:var(--ink,#3b3350);}" +
      ".pomo-close{font:inherit;font-size:22px;line-height:1;width:40px;height:40px;border-radius:50%;cursor:pointer;border:1px solid var(--wood,#8f7fb8);background:transparent;color:var(--wood-dark,#6a5a91);padding:0;}" +
      ".pomo-root{--pomo:#e24a33;--pomo-soft:rgba(226,74,51,.10);display:flex;flex-direction:column;flex:1 0 auto;}" +
      ".pomo-root::after{content:\"\";display:block;flex:0 0 auto;height:12px;}" +
      ".pomo-phase-short{--pomo:#5fbf98;--pomo-soft:rgba(95,191,152,.14);}" +
      ".pomo-phase-long{--pomo:#7c9fd8;--pomo-soft:rgba(124,159,216,.16);}" +
      ".pomo-phase-wait{--pomo:#d6a24a;--pomo-soft:rgba(214,162,74,.14);}" +
      ".pomo-paused{--pomo:#8f8f8f;--pomo-soft:rgba(143,143,143,.10);}" +
      ".pomo-card{margin-top:auto;padding:14px 12px 16px;border-radius:18px;background:var(--pomo-soft);text-align:center;transition:background .6s;}" +
      ".pomo-label{font-size:15px;font-weight:700;color:var(--pomo);margin:0 0 8px;letter-spacing:.02em;transition:color .6s;}" +
      ".pomo-ringwrap{position:relative;width:72%;max-width:250px;margin:0 auto;}" +
      ".pomo-ring{display:block;width:100%;height:auto;}" +
      ".pomo-track{fill:none;stroke:rgba(128,128,128,.22);stroke-width:12;}" +
      ".pomo-prog{fill:none;stroke:var(--pomo);stroke-width:12;stroke-linecap:round;transition:stroke .6s;}" +
      ".pomo-center{position:absolute;top:0;right:0;bottom:0;left:0;display:flex;flex-direction:column;align-items:center;justify-content:center;}" +
      ".pomo-time{font-size:44px;font-weight:700;line-height:1.1;color:var(--ink,#3b3350);font-variant-numeric:tabular-nums;}" +
      ".pomo-cap{font-size:12px;color:var(--ink-soft,#6a6080);margin-top:4px;padding:0 14px;line-height:1.25;}" +
      ".pomo-task{font-size:16px;font-weight:600;color:var(--ink,#3b3350);margin:12px 0 2px;word-wrap:break-word;}" +
      ".pomo-cycle{font-size:13px;color:var(--ink-soft,#6a6080);margin:2px 0 0;}" +
      ".pomo-dots{margin:8px 0 0;line-height:1;}" +
      ".pomo-dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin:0 4px;background:rgba(128,128,128,.28);}" +
      ".pomo-dot.done{background:var(--pomo);}" +
      ".pomo-dot.cur{background:transparent;border:2px solid var(--pomo);box-sizing:border-box;}" +
      ".pomo-hint{font-size:14px;color:var(--ink,#3b3350);margin:12px 8px 0;line-height:1.35;}" +
      ".pomo-btns{margin:14px 0 0;}" +
      ".pomo-btn{font:inherit;font-size:14px;font-weight:600;padding:10px 14px;margin:4px;border-radius:12px;cursor:pointer;" +
        "border:1px solid var(--pomo);background:transparent;color:var(--pomo);transition:color .6s,border-color .6s;}" +
      ".pomo-btn.main{background:var(--pomo);color:#fff;}" +
      ".pomo-stop{font:inherit;font-size:13px;background:none;border:none;color:var(--ink-soft,#6a6080);margin:10px 0 0;padding:6px 10px;cursor:pointer;text-decoration:underline;}" +
      ".pomo-stop.armed{color:#b0432e;font-weight:600;}" +
      "@keyframes pomoPulse{0%,100%{opacity:1}50%{opacity:.5}}" +
      "@keyframes pomoGlow{0%,100%{opacity:1;stroke-width:12}50%{opacity:.55;stroke-width:15}}" +
      ".pomo-pulse .pomo-prog{animation:pomoPulse 2s ease-in-out infinite;}" +
      ".pomo-flash .pomo-prog{animation:pomoGlow .9s ease-in-out infinite;}" +
      ".pomo-flash .pomo-time{color:var(--pomo);}";
    document.head.appendChild(st0);
  }

  // ---------- рисование ----------
  function phaseLabel(s, d){
    if(d.flash) return "Готово";
    if(d.paused) return "Пауза · " + (s.phase === "work" ? "работа" : "перерыв");
    if(s.phase === "work") return "Работа";
    if(s.phase === "short") return "Короткий перерыв";
    if(s.phase === "long") return "Длинный перерыв";
    return "Перерыв закончился";
  }
  function caption(s, d){
    if(d.flash) return "хорошая работа — пора отдохнуть";
    if(d.paused) return "время стоит";
    if(s.phase === "work") return "до конца работы";
    if(s.phase === "short") return "до конца перерыва";
    if(s.phase === "long") return "до следующего цикла";
    return "прошло после перерыва";
  }
  function hint(s, d){
    if(d.flash || s.phase === "short") return "Встань, выпей воды, посмотри вдаль.";
    if(s.phase === "long") return "Длинный перерыв: пройдись, потянись, отдохни как следует. Скоро новый цикл.";
    if(d.wait) return "Перерыв закончился. Когда будешь готов — начинай работу.";
    return "";
  }
  function dotsHtml(s){
    var done = (s.phase === "short" || s.phase === "long") ? s.cycle : s.cycle - 1;
    var out = "";
    for(var i = 1; i <= s.cycles; i++){
      var cls = i <= done ? "done" : (i === s.cycle && s.phase === "work" ? "cur" : "");
      out += '<span class="pomo-dot ' + cls + '"></span>';
    }
    return out;
  }
  function activeShape(s, d){
    return ["a", s.phase, s.running ? 1 : 0, d.flash ? 1 : 0, d.undo ? 1 : 0, s.cycle, s.cycles, s.task, stopArmedAt ? 1 : 0].join("|");
  }
  function activeHtml(s, d){
    var main, sub;
    if(d.wait){
      main = '<button type="button" class="pomo-btn main" data-act="skip">Начать работу</button>';
      sub = "";
    }else{
      main = '<button type="button" class="pomo-btn main" data-act="pause">' + (d.paused ? "Продолжить" : "Пауза") + '</button>' +
        '<button type="button" class="pomo-btn" data-act="plus">' + (d.undo ? "Ещё 5 минут работы" : "+5 минут") + '</button>';
      sub = s.phase === "work" ? "" : '<button type="button" class="pomo-btn" data-act="skip">Пропустить перерыв</button>';
    }
    var h = hint(s, d);
    return '<div class="pomo-card">' +
        '<div class="pomo-label" id="pomoLabel">' + esc(phaseLabel(s, d)) + '</div>' +
        '<div class="pomo-ringwrap">' +
          '<svg class="pomo-ring" viewBox="0 0 200 200" aria-hidden="true">' +
            '<circle class="pomo-track" cx="100" cy="100" r="88"></circle>' +
            '<circle class="pomo-prog" id="pomoProg" cx="100" cy="100" r="88" transform="rotate(-90 100 100)" stroke-dasharray="' + CIRC + '" stroke-dashoffset="0"></circle>' +
          '</svg>' +
          '<div class="pomo-center"><div class="pomo-time" id="pomoTime"></div><div class="pomo-cap" id="pomoCap">' + esc(caption(s, d)) + '</div></div>' +
        '</div>' +
        (s.task ? '<div class="pomo-task">' + esc(s.task) + '</div>' : '') +
        '<div class="pomo-cycle">Цикл ' + s.cycle + ' из ' + s.cycles + '</div>' +
        '<div class="pomo-dots">' + dotsHtml(s) + '</div>' +
        (h ? '<div class="pomo-hint">' + esc(h) + '</div>' : '') +
        '<div class="pomo-btns">' + main + sub + '</div>' +
        '<button type="button" class="pomo-stop' + (stopArmedAt ? " armed" : "") + '" data-act="stop">' + (stopArmedAt ? "Нажми ещё раз, чтобы завершить" : "Завершить сессию") + '</button>' +
      '</div>';
  }
  // перерисовка целиком — только когда изменилась «форма» экрана; секундные изменения идут через updateDynamic
  function paint(){
    var root = document.getElementById(ROOT_ID);
    if(!root) return;
    if(!st){ closeSession(); return; } // сессия кончилась или остановлена — окно закрывается
    var now = Date.now();
    var d = derive(st, now), key = activeShape(st, d);
    if(key !== shape){
      shape = key;
      root.innerHTML = activeHtml(st, d);
    }
    updateDynamic(root, now, d);
  }

  function updateDynamic(root, now, d){
    if(!st) return;
    if(!d) d = derive(st, now);
    var cls = "pomo-root pomo-phase-" + st.phase;
    if(d.paused) cls += " pomo-paused";
    if(d.flash) cls += " pomo-flash";
    else if(!d.paused && !d.wait && d.left > 0 && d.left <= PULSE_MS) cls += " pomo-pulse";
    if(root.className !== cls) root.className = cls;
    var t = document.getElementById("pomoTime");
    if(t){
      var txt = d.flash ? "Готово" : (d.wait ? "+" + elapsed(d.over) : clock(d.left));
      if(t.textContent !== txt) t.textContent = txt;
    }
    var p = document.getElementById("pomoProg");
    if(p){
      var frac = d.wait ? 1 : (st.totalMs > 0 ? Math.max(0, Math.min(1, d.left / st.totalMs)) : 0);
      p.setAttribute("stroke-dashoffset", String(CIRC * (1 - frac)));
    }
    // срок вышел, а оболочка ещё не переключила фазу — спрашиваем сразу, а не через секунду
    if(!d.wait && st.running && d.left <= 0 && now - lastForcePoll > 700){ lastForcePoll = now; poll(); }
  }

  // ---------- опрос оболочки ----------
  function isVisible(root){
    if(!root || document.hidden) return false;
    try{ return root.offsetParent !== null && root.getBoundingClientRect().width > 0; }catch(e){ return true; }
  }
  function stopTimers(){
    if(pollTimer){ clearInterval(pollTimer); pollTimer = null; }
    if(tickTimer){ clearInterval(tickTimer); tickTimer = null; }
  }
  function startTimers(){
    stopTimers();
    pollTimer = setInterval(poll, POLL_MS);
    tickTimer = setInterval(function(){
      var root = document.getElementById(ROOT_ID);
      if(!root){ return; }
      if(stopArmedAt && Date.now() - stopArmedAt > 3000){ stopArmedAt = 0; paint(); return; }
      updateDynamic(root, Date.now(), null);
    }, TICK_MS);
  }
  function poll(){
    var b = bridge();
    if(!b) return;
    var root = document.getElementById(ROOT_ID);
    // плашка в приложении скрыта, пока вкладка на экране (оболочка сбрасывает флаг при сворачивании — шлём каждую секунду)
    try{ b.pomodoroUi(isVisible(root)); }catch(e){}
    if(!root){ stopTimers(); return; }
    setState(parse(b.pomodoroState()));
    if(Date.now() - lastDrainAt > DRAIN_EVERY_MS) drain(); // рабочая фаза кончилась при открытой вкладке — отрезок сразу в календарь и «Историю»
  }
  function setState(s){
    st = s;
    if(!s){ stopArmedAt = 0; setCard(""); }
    paint();
  }

  // ---------- законченные рабочие отрезки: календарь и «История» ----------
  var STORE = null;        // хранилище от my.js: list() → [{id, task, start, end}], put(id, data)
  var lastDrainAt = 0;
  var DRAIN_EVERY_MS = 5000;

  function clockLabel(ts){ var d = new Date(ts); return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }

  // строка «Истории»; ключ записи — id отрезка, поэтому повторный забор того же отрезка второй раз не пишется
  function logWork(id, c){
    var EL = window.EventLog;
    if(!EL || typeof EL.add !== "function") return;
    var what = c.task ? "над «" + c.task + "»" : "по таймеру помодоро";
    try{ EL.add("Пользователь начал работу " + what + " и закончил её в \u27E6" + clockLabel(c.end) + "\u27E7", { at: c.end, key: "pomodoro:" + id, bold: true }); }catch(e){}
  }

  function drain(){
    var n = nativeDone();
    if(!n || !STORE) return;
    lastDrainAt = Date.now();
    var arr;
    try{ arr = JSON.parse(String(n.pomodoroTakeFinished())); }catch(e){ return; }
    if(!Array.isArray(arr) || !arr.length) return;
    var have = {};
    STORE.list().forEach(function(r){ have[r.id] = true; });
    var ids = [];
    arr.forEach(function(r){
      if(!r || typeof r.id !== "string" || typeof r.start !== "number" || typeof r.end !== "number") return;
      if(!have[r.id]){
        var c = { task: String(r.task || "").slice(0, 60), start: r.start, end: r.end };
        try{ STORE.put(r.id, c); }catch(e){ return; }
        have[r.id] = true;
        logWork(r.id, c);
      }
      ids.push(r.id);
    });
    if(ids.length){ try{ n.pomodoroAckFinished(JSON.stringify(ids)); }catch(e){} }
  }

  // для календаря («трекеры занятий»): [{id, task, start, end}], новые сверху
  function records(){
    if(!STORE) return [];
    return STORE.list().filter(function(r){
      return r && typeof r.start === "number" && typeof r.end === "number" && r.end > r.start;
    }).map(function(r){
      return { id: r.id, task: String(r.task || ""), start: r.start, end: r.end };
    }).sort(function(a, b){ return b.start - a.start; });
  }

  // ---------- команды ----------
  function command(name){
    var b = bridge();
    if(!b || typeof b[name] !== "function") return;
    var ret = "";
    try{ ret = b[name](); }catch(e){}
    setState(parse(ret));
  }
  function onClick(ev){
    var t = ev.target;
    while(t && t.id !== ROOT_ID && !(t.getAttribute && t.getAttribute("data-act"))) t = t.parentNode;
    if(!t || t.id === ROOT_ID) return;
    var act = t.getAttribute("data-act");
    if(act === "pause"){
      command("pomodoroPause");
    }else if(act === "plus"){
      command("pomodoroPlus5");
    }else if(act === "skip"){
      command("pomodoroSkip");
    }else if(act === "stop"){
      if(stopArmedAt && Date.now() - stopArmedAt < 3000){
        stopArmedAt = 0;
        shape = "";
        command("pomodoroStop");
        setCard("");
      }else{
        stopArmedAt = Date.now();
        paint();
      }
    }
  }

  // ---------- вход ----------
  function limit(k, v){
    var lim = LIMITS[k];
    v = Math.round(Number(v));
    if(!isFinite(v)) v = DEFAULTS[k];
    return Math.max(lim[0], Math.min(lim[1], v));
  }
  // можно ли вообще запускать помодоро (есть оболочка с мостом)
  function available(){ return !!bridge(); }

  // Запуск сессии из карточки: cfg = {task, work, short, long, cycles}; true — оболочка приняла
  function start(cfg, cardId){
    var b = bridge();
    if(!b) return false;
    cfg = cfg || {};
    var ret = "";
    try{
      ret = b.pomodoroStart(String(cfg.task || "").slice(0, 60), limit("work", cfg.work), limit("short", cfg.short), limit("long", cfg.long), limit("cycles", cfg.cycles));
    }catch(e){ return false; }
    var s = parse(ret);
    if(!s) return false;
    setCard(cardId || "");
    return true;
  }

  // Состояние идущей сессии для лица карточки: null — сессии нет
  function active(){
    var b = bridge();
    if(!b) return null;
    var s = parse(b.pomodoroState());
    if(!s){ if(getCard()) setCard(""); return null; }
    var d = derive(s, Date.now());
    return {
      cardId: getCard(), phase: String(s.phase || ""), running: !!s.running, wait: d.wait, paused: d.paused,
      leftMs: d.left, totalMs: Number(s.totalMs) || 0, endAt: Number(s.endAt) || 0,
      cycle: s.cycle | 0, cycles: s.cycles | 0, task: String(s.task || "")
    };
  }

  // Окно сессии поверх приложения; false — сессии нет (или нет моста)
  function openSession(){
    var b = bridge();
    if(!b) return false;
    var s = parse(b.pomodoroState());
    if(!s) return false;
    ensureStyle();
    closeSession(true);
    var ov = document.createElement("div");
    ov.id = OVERLAY_ID;
    ov.className = "pomo-overlay";
    ov.innerHTML = '<div class="pomo-top"><h3>Помодоро</h3><button type="button" class="pomo-close" data-close="1" aria-label="Закрыть">\u00D7</button></div>' +
      '<div id="' + ROOT_ID + '" class="pomo-root"></div>';
    document.body.appendChild(ov);
    ov.addEventListener("click", function(ev){ // «×» в шапке окна (делегирование: кнопка может перерисоваться)
      var t = ev.target;
      while(t && t !== ov){
        if(t.getAttribute && t.getAttribute("data-close")){ closeSession(); return; }
        t = t.parentNode;
      }
    });
    var root = document.getElementById(ROOT_ID);
    root.addEventListener("click", onClick);
    st = s;
    shape = "";
    stopArmedAt = 0;
    paint();
    try{ b.pomodoroUi(true); }catch(e){}
    startTimers();
    drain();
    return true;
  }

  function closeSession(silent){
    var ov = document.getElementById(OVERLAY_ID);
    stopTimers();
    if(ov && ov.parentNode) ov.parentNode.removeChild(ov);
    if(ov && !silent){
      var b = bridge();
      if(b){ try{ b.pomodoroUi(false); }catch(e){} }
    }
  }

  // вернулись в приложение: сразу перечитать состояние (оболочка при сворачивании сбросила «вкладка на экране»)
  function sync(){
    drain();
    if(document.getElementById(ROOT_ID)) poll();
  }

  window.PomodoroTab = {
    available: available,
    limits: LIMITS,
    defaults: DEFAULTS,
    start: start,
    active: active,
    openSession: openSession,
    closeSession: closeSession,
    sync: sync,
    setStore: function(s){ STORE = s; },
    drain: drain,
    records: records
  };
})();
