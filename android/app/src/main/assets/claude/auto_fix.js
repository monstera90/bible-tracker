/* auto_fix.js
    Версия: 2.1 (16.12) — шаг 2 висел, пока человек не зайдёт на вкладку: о готовности архива скрипт узнавал только из нарисованной страницы, а страница не на экране могла не дорисовываться. Теперь, пока агент ждёт архив (`waiting`), скрипт раз в 20 с спрашивает диалог у самого claude.ai (serverCheck) и, если в последнем ответе отдан нужный zip и ответ закончен, скачивает его без участия карточки и кнопок. Нажатия на странице остались запасным путём. Откат: auto_fix.js 2.0.
   Версия: 2.0 (12.12) — задачи проекта swipeglide: карточка называется fixit.zip (`fixit (1).zip`, `fixit-1.zip`); какое имя искать, подсказывает оболочка (`window.__ltFixCfg.fixit`). fix.zip и fixit.zip не путаются: регулярные выражения не пересекаются. Откат: auto_fix.js 1.9.
   Версия: 1.9 (03.12) — ожидание между нажатием на карточку fix.zip и нажатием «Скачать» сокращено вдвое: WAIT_CLICK_MS 4 с → 2 с, кнопка «Скачать» нажимается сразу, как только открылся просмотр (раньше ждали все 4 с), а ход ожидания проверяется каждые 250 мс (раньше раз в секунду). Откат: auto_fix.js 1.8.
   Версия: 1.8 (01.12) — после окончательной неудачи скрипт не бросает карточку навсегда: пока оболочка сообщает «агент ждёт fix.zip» (`waiting`) и та же карточка на месте, через 90 с попытки начинаются заново (раньше, если страница была скрыта в свёрнутом приложении, шаг 2 висел до ручного скачивания). Откат: auto_fix.js 1.7.
   Версия: 1.7 (01.12) — автоскачивание больше не сдаётся с первой неудачи. Раньше скрипт ждал страницу через setInterval/setTimeout с жёстким лимитом (≈3 с + 12×0,7 с + 6 с); если страница в это время тормозила (рядом шло полноэкранное видео другой вкладки — все страницы приложения делят один процесс рендера, или таймеры скрытой страницы замедлены), лимит истекал, скрипт записывал ошибку, переставлял baseline и больше карточку не трогал: просмотр fix.zip оставался открытым, шаг 2 в острове вис, пока файл не скачивали руками. Теперь: (1) ожидание ведёт tick() по часам (Date.now), а не отдельные таймеры, и его подталкивает kick() оболочки; каждая фаза получает свежее окно с момента, когда страница реально отозвалась; (2) неудача не ставит baseline — карточка остаётся «новой», повтор через 5/10/20/30/60 с (до MAX_TRIES попыток), кнопка «Скачать» ищется в том числе среди уже открытых элементов (просмотр мог остаться открытым с прошлой попытки); (3) подсказка оболочки window.__ltFixCfg.waiting (агент ждёт fix.zip на шаге 2): ответ мог закончиться между двумя тиками замедленной страницы — рост числа карточек тогда не считается историей; (4) страж зависшего busy (3 мин). Откат: auto_fix.js 1.6.
   Причина «зависания» в целом — не в самом скрипте, а в том, что страница агента после отправки задачи паркуется за краем экрана и не рисуется (ClaudeTab 3.7 держит её нарисованной, пока у агента есть работа); повторы здесь — страховка, а диагностика (видимость и возраст последнего кадра) попадает в текст ошибки.
   Версия: 1.6 (29.11) — «видел ответ в процессе» и число карточек переживают перезагрузку страницы (sessionStorage): если чат завис и оболочка его перезагрузила, а fix.zip за это время появился, он скачивается сразу, а не считается «старой» карточкой истории. Откат: auto_fix.js 1.5.
   Версия: 1.5 (29.11) — kick(): тик по просьбе оболочки при свёрнутом приложении (таймеры скрытой страницы замедлены). Откат: auto_fix.js 1.4.
   Версия: 1.4 (25.11)
   1.4 (25.11): значок скачивания выбирается по положению на экране — в одной строке с карточкой fix.zip и правее названия (рядом бывают другие файлы и «Скачать все», их не трогаем).
   Версия: 1.3 (25.11)
   1.3 (25.11): значок/кнопка скачивания ищется не только внутри найденного блока карточки, но и в соседних элементах — поднимаемся по родителям, пока в них только одна карточка fix.zip (раньше блок был только «название + ZIP», а значок справа лежал снаружи и не находился, поэтому нажималась сама карточка и ничего не происходило). В тексте ошибки — что за блок найден.
   Версия: 1.2 (24.11)
   1.2 (24.11): метка window.__ltFixExpect (скачивание zip сразу после нажатия считается fix.zip, даже без имени); в тексте ошибки — что нажато и что появилось на экране.
   Версия: 1.1 (24.11)
   1.1 (24.11): карточка в claude.ai подписана «Fix / ZIP» (без «.zip»), значок скачивания без текста — поиск по подписи «ZIP» и имени «Fix», нажатие на значок справа.
   Скрипт вкладки Claude (ClaudeTab.kt вставляет его в страницу claude.ai после загрузки; перед ним подставляется `window.__ltFixCfg = {enabled: true|false};`).
   Автоскачивание fix.zip для автокоммита (AutoCommit.kt): когда агент закончил ответ и в диалоге ПОЯВИЛАСЬ новая карточка файла fix.zip,
   скрипт сам нажимает на неё (и на кнопку «Скачать», если она нужна). Дальше скачивание перехватывает приложение и коммитит файл.
   Старые карточки (история диалога, прокрутка, смена чата) не трогаются: нажатие бывает только после ответа, который скрипт видел «в процессе»,
   и только если число карточек выросло. Вёрстка claude.ai может меняться — разметка подбирается по тексту и aria-label (ES5).
   Наружу: window.__ltFix.status() → {seq, error, on}; приложение читает его и пишет ошибку в «Последний результат». */
(function(){
  "use strict";
  if(window.__ltFix) return;

  // fix.zip (bible-tracker) и fixit.zip (swipeglide) — разные имена: «fix…» не подходит под «fixit…» и наоборот. Какое ждём — подсказывает оболочка: __ltFixCfg.fixit
  var NAME_FIX = /^fix(\s*\(\d+\)|-\d+)?\.zip$/i, NAME_FIXIT = /^fixit(\s*\(\d+\)|-\d+)?\.zip$/i;
  var TITLE_FIX = /^fix(\s*\(\d+\)|-\d+)?(\.zip)?$/i, TITLE_FIXIT = /^fixit(\s*\(\d+\)|-\d+)?(\.zip)?$/i;
  function wantFixit(){ var c = window.__ltFixCfg || {}; return !!c.fixit; }
  function nameRe(){ return wantFixit() ? NAME_FIXIT : NAME_FIX; }
  function titleRe(){ return wantFixit() ? TITLE_FIXIT : TITLE_FIX; }
  function lbl(){ return wantFixit() ? "fixit.zip" : "fix.zip"; }
  var DL_RE = /(^|\s)(download|скачать|загрузить)(\s|$)|download|скачать/i;
  var POLL_MS = 1000;

  var baseline = -1, sawGen = false, stable = 0, lastPath = location.pathname, busy = false;
  var seq = 0, errText = "", lastClicked = "";
  var SAVE_KEY = "__ltFixState", SAVE_TTL = 3 * 3600 * 1000;
  // сохраняем только состояние «ответ шёл» — после перезагрузки страницы оно продолжается
  function save(){
    try{
      if(baseline >= 0 && sawGen) sessionStorage.setItem(SAVE_KEY, JSON.stringify({ path: location.pathname, baseline: baseline, t: Date.now() }));
      else sessionStorage.removeItem(SAVE_KEY);
    }catch(e){}
  }
  function loadSaved(){
    try{
      var o = JSON.parse(sessionStorage.getItem(SAVE_KEY) || "null");
      if(o && o.path === location.pathname && o.baseline >= 0 && Date.now() - o.t < SAVE_TTL) return o;
    }catch(e){}
    return null;
  }

  function enabled(){ var c = window.__ltFixCfg || {}; return !!c.enabled; }
  function visible(el){ return !!(el && (el.offsetWidth || el.offsetHeight || (el.getClientRects && el.getClientRects().length))); }
  function txt(el){ return String(el.textContent || "").replace(/\s+/g, " ").trim(); }

  function generating(){
    return !!document.querySelector('button[aria-label*="Stop" i], button[aria-label*="Останов" i]');
  }

  function inCode(el){ return !!(el.closest && el.closest("code,pre")); }
  function hasTitle(root){
    var list = root.querySelectorAll("div,span,p,a,h1,h2,h3,h4");
    for(var i = 0; i < list.length; i++){
      if(list[i].children.length === 0 && titleRe().test(txt(list[i]))) return true;
    }
    return false;
  }

  // Карточки файла fix.zip. Так их рисует claude.ai сейчас: крупное имя без расширения («Fix»), под ним подпись «ZIP», справа значок скачивания.
  // Запасной вариант: элемент с текстом «fix.zip» целиком. В коде/цитатах ничего не ищется.
  function cards(){
    var out = [], all = document.querySelectorAll("div,span,p");
    for(var i = 0; i < all.length; i++){
      var el = all[i];
      if(el.children.length !== 0 || inCode(el)) continue;
      var t = txt(el);
      if(/^zip$/i.test(t)){
        var e = el.parentElement;
        for(var up = 0; up < 5 && e && e !== document.body; up++){
          if(hasTitle(e)){ if(out.indexOf(e) === -1) out.push(e); break; }
          e = e.parentElement;
        }
      } else if(t.length <= 40 && nameRe().test(t)){
        var holder = el.parentElement || el;
        if(out.indexOf(holder) === -1 && !out.some(function(c){ return c.contains(el); })) out.push(holder);
      }
    }
    // вложенные дубли (внешний контейнер и внутренний) — оставляем самый внутренний
    return out.filter(function(c){
      for(var k = 0; k < out.length; k++){ if(out[k] !== c && c.contains(out[k])) return false; }
      return true;
    });
  }

  function clickable(el){
    var e = el;
    for(var up = 0; up < 6 && e && e !== document.body; up++){
      var tag = e.tagName;
      if(tag === "BUTTON" || tag === "A" || (e.getAttribute && e.getAttribute("role") === "button")) return e;
      e = e.parentElement;
    }
    return el;
  }
  function fire(el){
    try{
      ["pointerdown", "mousedown", "pointerup", "mouseup"].forEach(function(type){
        el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
      });
    }catch(e){}
    try{ el.click(); }catch(e2){}
  }

  function isDownloadControl(el){
    if(!visible(el)) return false;
    var label = (el.getAttribute("aria-label") || "") + " " + (el.getAttribute("title") || "");
    var t = txt(el);
    if(t.length > 30) t = "";
    if(el.tagName === "A" && (el.hasAttribute("download") || /^blob:/.test(el.getAttribute("href") || ""))) return true;
    return DL_RE.test(label + " " + t);
  }
  function controlsIn(root){
    var out = [], list = root.querySelectorAll('button,a,[role="menuitem"],[role="button"]');
    for(var i = 0; i < list.length; i++){ if(isDownloadControl(list[i])) out.push(list[i]); }
    return out;
  }
  function allControls(){ return document.querySelectorAll('button,a,[role="menuitem"],[role="button"]'); }

  function describe(el){
    var l = (el.getAttribute("aria-label") || el.getAttribute("title") || txt(el) || "").slice(0, 24);
    return el.tagName.toLowerCase() + (l ? "[" + l + "]" : "");
  }
  function newControls(snapshot){
    var all = allControls(), out = [];
    for(var i = 0; i < all.length && out.length < 6; i++){
      if(snapshot.indexOf(all[i]) === -1 && visible(all[i])) out.push(describe(all[i]));
    }
    return out.join(", ");
  }

  var MAX_TRIES = 6, RETRY_MS = [5000, 10000, 20000, 30000, 60000];
  var WAIT_CLICK_MS = 2000, WAIT_BTN_MS = 20000, WAIT_DL_MS = 10000, BUSY_MAX_MS = 180000;
  var attempt = 0, retryAt = 0, firstSnapshot = null, pend = null, busySince = 0, lastFail = "";

  function resetRetry(){ attempt = 0; retryAt = 0; firstSnapshot = null; pend = null; lastFail = ""; }
  function done(count){ baseline = count; sawGen = false; stable = 0; busy = false; resetRetry(); save(); }
  var lastFailCount = 0, lastFailAt = 0, REARM_MS = 90000;
  // Окончательная неудача не забывает карточку насовсем: пока агент всё ещё ждёт fix.zip (шаг 2), через REARM_MS попытки начинаются заново (tick).
  function fail(msg, count){ errText = "автоскачивание " + lbl() + ": " + msg; seq++; lastFailCount = count; lastFailAt = Date.now(); done(count); }
  // Диагностика для «Последнего результата»: рисует ли страница кадры (запаркованную за краем экрана Chromium не рисует) и видна ли она.
  var lastRaf = 0;
  function diag(){
    var vs = "?"; try{ vs = document.visibilityState; }catch(e){}
    return "страница " + vs + ", последний кадр " + (lastRaf ? Math.round((Date.now() - lastRaf) / 1000) + " с назад" : "не было");
  }
  function sampleFrame(){ try{ requestAnimationFrame(function(){ lastRaf = Date.now(); }); }catch(e){} }
  function waitingHint(){ var c = window.__ltFixCfg || {}; return !!c.waiting; }

  // Попытка не удалась: карточка остаётся «новой» (baseline не трогаем), повтор позже; после MAX_TRIES — сдаёмся с ошибкой.
  function failAttempt(msg, count){
    msg += "; " + diag();
    pend = null; busy = false; lastFail = msg;
    if(attempt >= MAX_TRIES){ fail(msg + " (попыток: " + attempt + ")", count); return; }
    retryAt = Date.now() + RETRY_MS[Math.min(attempt - 1, RETRY_MS.length - 1)];
  }

  function newDownloadControl(snapshot){
    var all = allControls();
    for(var i = 0; i < all.length; i++){
      if(snapshot.indexOf(all[i]) === -1 && isDownloadControl(all[i])) return all[i];
    }
    return null;
  }

  // Ход ожидания после нажатия — по часам, из tick(): страница могла тормозить, и тогда фаза начинается с момента, когда мы реально смогли её проверить.
  function advance(){
    var p = pend, now = Date.now();
    if(!p) return;
    if((window.__ltFixDl || 0) >= p.t0){ errText = ""; done(p.count); return; } // приложение уже забрало файл
    if(p.phase === "click"){            // нажали значок на карточке: ждём, не началось ли скачивание
      // нажатие могло открыть просмотр с кнопкой «Скачать» — нажимаем её сразу, не дожидаясь конца WAIT_CLICK_MS
      var quick = newDownloadControl(p.snapshot);
      if(quick){
        lastClicked = describe(quick);
        fire(quick);
        p.phase = "after"; p.until = now + WAIT_DL_MS;
        return;
      }
      if(now >= p.until){ p.phase = "button"; p.until = now + WAIT_BTN_MS; }
      return;
    }
    if(p.phase === "button"){           // нажатие открыло просмотр: ищем в нём кнопку «Скачать»
      var found = newDownloadControl(p.snapshot);
      if(found){
        fire(found);
        p.phase = "after"; p.until = now + WAIT_DL_MS;
        return;
      }
      if(now >= p.until){
        var nc = newControls(p.snapshot);
        failAttempt("после нажатия на " + (lastClicked || "карточку") + " не нашёл кнопку «Скачать»; нового на экране: " + (nc || "ничего"), p.count);
      }
      return;
    }
    if(p.phase === "after" && now >= p.until){
      failAttempt("нажал «Скачать», но скачивание не началось", p.count);
    }
  }

  // Значок скачивания лежит справа от названия (иногда снаружи найденного блока), а рядом могут быть другие файлы и «Скачать все».
  // Поэтому ищем по положению на экране: кнопка/значок в той же строке, что и карточка fix.zip, правее её названия; берём самый правый.
  function findCtrl(card){
    var r = card.getBoundingClientRect(), e = card;
    for(var up = 0; up < 6 && e && e !== document.body; up++){
      if(up > 0 && e.offsetHeight > 300) break;
      var cands = e.querySelectorAll('button,[role="button"],a,svg'), best = null, bestLeft = -1;
      for(var i = 0; i < cands.length; i++){
        var c = cands[i], el = (c.tagName.toLowerCase() === "svg") ? clickable(c) : c;
        if(!visible(el) || txt(el).length > 30) continue;
        if(el.tagName.toLowerCase() === "svg" && el.parentElement && el.parentElement.tagName === "BUTTON") continue;
        var rr = el.getBoundingClientRect(), cy = rr.top + rr.height / 2;
        if(cy < r.top - 12 || cy > r.bottom + 12) continue;   // другая строка (соседний файл, «Скачать все»)
        if(rr.left < r.left) continue;                         // значок типа файла слева от названия
        if(rr.left > bestLeft){ best = el; bestLeft = rr.left; }
      }
      if(best) return best;
      e = e.parentElement;
    }
    return null;
  }

  function start(card, count){
    busy = true; busySince = Date.now(); attempt++; retryAt = 0;
    try{ sessionStorage.removeItem(SAVE_KEY); }catch(e){} // нажатие началось — повторно после перезагрузки не нажимаем
    var t0 = Date.now();
    window.__ltFixExpect = t0; // приложению: ближайшее скачивание zip — это ожидаемый fix.zip, даже если имя файла не передалось
    // «Что было на экране до первого нажатия» — одно на все попытки: просмотр, оставшийся открытым с прошлой попытки, виден как новый.
    if(!firstSnapshot) firstSnapshot = Array.prototype.slice.call(allControls());
    var snapshot = firstSnapshot;
    // 0) повтор: просмотр уже открыт, кнопка «Скачать» на экране — нажимаем её, карточку не трогаем (повторное нажатие могло бы закрыть просмотр)
    if(attempt > 1){
      var open = newDownloadControl(snapshot);
      if(open){
        lastClicked = describe(open);
        fire(open);
        pend = { phase: "after", t0: t0, until: t0 + WAIT_DL_MS, count: count, snapshot: snapshot };
        startFast();
        return;
      }
    }
    // 1) значок/кнопка скачивания на карточке или рядом с ней
    var ctrl = findCtrl(card);
    if(ctrl){
      lastClicked = describe(ctrl);
      fire(ctrl);
      pend = { phase: "click", t0: t0, until: t0 + WAIT_CLICK_MS, count: count, snapshot: snapshot };
      startFast();
      return;
    }
    // 2) нажать на саму карточку и подождать, что появится
    lastClicked = "карточку (" + card.tagName.toLowerCase() + ", значка рядом нет)";
    fire(clickable(card));
    pend = { phase: "button", t0: t0, until: t0 + WAIT_BTN_MS, count: count, snapshot: snapshot };
    startFast();
  }

  // Пока идёт нажатие (pend), ход ожидания проверяем чаще раза в секунду: кнопка «Скачать» нажимается сразу, как появилась.
  var fastTimer = 0;
  function fastTick(){
    try{
      if(!pend){ clearInterval(fastTimer); fastTimer = 0; return; }
      advance();
    }catch(e){}
  }
  function startFast(){ if(!fastTimer) fastTimer = setInterval(fastTick, 250); }

  // ---------- проверка через сервер claude.ai: не зависит от того, нарисована ли страница ----------
  // Адреса внутренние (ими пользуется сам сайт). Не ответили — ошибка попадает в «Последний результат», а нажатия на странице работают как раньше.
  var SRV_MS = 20000, SRV_TIMEOUT_MS = 30000, TAKEN_KEY = "__ltFixSrv:";
  var srvAt = 0, srvBusy = 0, srvSig = "", srvPath = "", srvNote = "";

  function api(url){
    return fetch(url, { credentials: "include", cache: "no-store" }).then(function(r){
      if(!r.ok) throw new Error("ответ сервера " + r.status);
      return r;
    });
  }
  function orgIds(){
    var m = /(?:^|;\s*)lastActiveOrg=([^;]+)/.exec(document.cookie || "");
    if(m) return Promise.resolve([decodeURIComponent(m[1])]);
    return api("/api/organizations").then(function(r){ return r.json(); }).then(function(a){ return a.map(function(o){ return o.uuid; }); });
  }
  function loadChat(ids, conv, i){
    var base = "/api/organizations/" + encodeURIComponent(ids[i]);
    return api(base + "/chat_conversations/" + conv + "?tree=True&rendering_mode=messages&render_all_tools=true")
      .then(function(r){ return r.json(); })
      .then(function(chat){ return { base: base, chat: chat }; }, function(e){
        if(i + 1 < ids.length) return loadChat(ids, conv, i + 1);
        throw e;
      });
  }
  // последнее сообщение текущей ветки диалога
  function leaf(chat){
    var list = chat.chat_messages || [], id = chat.current_leaf_message_uuid;
    for(var i = list.length - 1; i >= 0; i--) if(list[i].uuid === id) return list[i];
    return list[list.length - 1] || null;
  }
  // путь отданного файла нужного имени: только поля file_path / filepaths (упоминание имени в тексте ответа не считается)
  function findFile(node, key){
    if(typeof node === "string"){
      if((key === "file_path" || key === "filepaths") && node.indexOf("/outputs/") !== -1 && nameRe().test(node.split("/").pop())) return node;
      return "";
    }
    if(!node || typeof node !== "object") return "";
    var keys = Object.keys(node), found = "";
    for(var i = 0; i < keys.length; i++){
      var f = findFile(node[keys[i]], Array.isArray(node) ? key : keys[i]);
      if(f) found = f;
    }
    return found;
  }
  function taken(id){ try{ return !!localStorage.getItem(TAKEN_KEY + id); }catch(e){ return false; } }

  // отдать файл приложению обычным скачиванием: его перехватит AutoCommit, как и после нажатия «Скачать»
  function hand(blob, name, id){
    if(busy || !waitingHint()) return; // пока качали, файл уже забрали нажатием на странице
    var t0 = Date.now(), url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name;
    busy = true; busySince = t0; retryAt = 0; srvPath = location.pathname;
    window.__ltFixExpect = t0;
    try{ localStorage.setItem(TAKEN_KEY + id, String(t0)); }catch(e){}
    pend = { phase: "after", t0: t0, until: t0 + WAIT_DL_MS, count: cards().length, snapshot: Array.prototype.slice.call(allControls()) };
    document.body.appendChild(a);
    a.click();
    a.parentNode.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(url); }, 300000);
    startFast();
  }

  function serverCheck(){
    var m = /^\/chat\/([0-9a-fA-F-]+)/.exec(location.pathname), now = Date.now();
    if(!m || now - srvAt < SRV_MS || (srvBusy && now - srvBusy < SRV_TIMEOUT_MS)) return;
    srvAt = now; srvBusy = now;
    var path = location.pathname, conv = m[1];
    orgIds().then(function(ids){ return loadChat(ids, conv, 0); }).then(function(res){
      var msg = leaf(res.chat);
      if(!msg || msg.sender !== "assistant" || taken(msg.uuid)) return;
      var file = findFile(msg.content, "");
      if(!file) return;
      // ответ закончен: сервер это сказал сам, или между двумя проверками он не менялся
      var sig = msg.uuid + ":" + JSON.stringify(msg.content).length;
      if(!msg.stop_reason && sig !== srvSig){ srvSig = sig; return; }
      return api(res.base + "/conversations/" + conv + "/wiggle/download-file?path=" + encodeURIComponent(file))
        .then(function(r){ return r.blob(); })
        .then(function(blob){ if(location.pathname === path) hand(blob, file.split("/").pop(), msg.uuid); });
    }).then(function(){ srvBusy = 0; }, function(e){
      srvBusy = 0;
      var note = "проверка " + lbl() + " через сервер: " + (e && e.message ? e.message : "ошибка");
      if(note !== srvNote){ srvNote = note; errText = note; seq++; }
    });
  }

  var lastTickAt = 0;
  function tick(){
    lastTickAt = Date.now();
    sampleFrame();
    try{
      if(!enabled()){ baseline = -1; resetRetry(); busy = false; return; }
      if(busy){
        if(pend){ advance(); if(busy && Date.now() - busySince <= BUSY_MAX_MS) return; }
        if(busy && Date.now() - busySince > BUSY_MAX_MS){ errText = "автоскачивание " + lbl() + ": ожидание зависло, начинаю заново"; seq++; busy = false; pend = null; }
        else if(busy) return;
      }
      if(location.pathname !== lastPath){ lastPath = location.pathname; lastFailCount = 0; baseline = -1; sawGen = false; stable = 0; resetRetry(); save(); }
      if(waitingHint()){
        if(srvPath){ srvPath = ""; baseline = cards().length; sawGen = false; } // в этом же диалоге ждём уже следующий архив
        serverCheck(); // раньше признаков на странице: у недорисованной они устаревшие (например, «Стоп» всё ещё горит)
      }
      var list = cards(), n = list.length;
      // файл уже забран через сервер: его карточка, дорисованная позже, второй раз не скачивается
      if(srvPath === location.pathname && !waitingHint()){ baseline = n; sawGen = false; stable = 0; return; }
      // повтор после неудачной попытки: карточка всё ещё «новая» (baseline не менялся)
      if(retryAt){
        if(Date.now() < retryAt) return;
        retryAt = 0;
        if(n > baseline && baseline >= 0) start(list[n - 1], n);
        else resetRetry();
        return;
      }
      if(baseline < 0){
        var sv = loadSaved();
        if(sv && n >= sv.baseline){ baseline = sv.baseline; sawGen = true; stable = 0; return; } // страницу перезагрузили посреди ответа
        baseline = n; sawGen = false; save(); return;
      }
      // сдались, а агент всё ещё ждёт fix.zip и та же карточка на месте — пробуем заново (страница могла быть скрыта, пока приложение свёрнуто)
      if(lastFailCount > 0){
        if(n !== lastFailCount) lastFailCount = 0;
        else if(waitingHint() && !generating() && Date.now() - lastFailAt > REARM_MS){ lastFailCount = 0; baseline = n - 1; sawGen = true; stable = 2; resetRetry(); save(); return; }
      }
      if(generating()){ if(!sawGen){ sawGen = true; save(); } stable = 0; return; }
      if(n < baseline){ baseline = n; if(sawGen) save(); return; }
      // агент ждёт fix.zip (шаг 2), а карточек стало больше: «идёт ответ» мы могли не застать (замедленная страница) — это новая карточка, не история
      if(!sawGen && n > baseline && waitingHint()){ sawGen = true; save(); }
      if(!sawGen){ if(n > baseline) baseline = n; return; } // карточки подгрузились сами (история), а не появились в ответе
      stable++;
      if(n > baseline){
        if(stable >= 2) start(list[n - 1], n);   // новая карточка в законченном ответе
      } else if(stable >= 4){
        sawGen = false; stable = 0; save();       // ответ закончился без файла
      }
    }catch(e){ errText = "автоскачивание " + lbl() + ": " + (e && e.message ? e.message : "ошибка"); seq++; busy = false; pend = null; }
  }

  window.__ltFix = {
    // Зовёт оболочка при свёрнутом приложении (таймеры скрытой страницы замедлены): тик, если свой запоздал.
    kick: function(){ if(Date.now() - lastTickAt > POLL_MS * 1.5) tick(); },
    status: function(){ return { seq: seq, error: errText, on: enabled(), attempt: attempt, retry: !!retryAt, lastFail: lastFail }; }
  };
  setInterval(tick, POLL_MS);
})();
