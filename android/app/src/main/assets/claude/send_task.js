/* send_task.js
   Версия: 2.0 (11.12)
   Версия: 1.7 (10.12) — КРИТИЧЕСКОЕ: агент получал сообщение с архивом, помеченным в чате «Больше недоступно», и «крутил» без файла, а очередь fix.zip (одна задача на всех агентов) стояла до 45 мин. Причины: (а) если кнопка «Отправить» не становилась активной 40 с (загрузка архива не закончилась или упала), скрипт всё равно слал сообщение клавишей Enter; (б) конец загрузки определялся только по отсутствию полосы прогресса — упавшая загрузка тоже без полосы. Теперь: упавшая/недоступная карточка вложения распознаётся (`BAD_RE`) до отправки — вложение убирается и прикрепляется заново (до 3 попыток); при неактивной кнопке «Отправить» с файлом Enter не нажимается; после отправки 10 с проверяется, не стала ли карточка архива в чате недоступной — тогда ответ агента останавливается, архив прикрепляется заново с пояснением ([healAfterSend], до 2 раз), а если не вышло — задача возвращается ошибкой и не держит очередь. Откат: send_task.js 1.6.
   Версия: 1.6 (07.12) — «доделать в том же диалоге»: перед тем как запомнить, сколько раз имя архива уже есть на странице (`baselineCount`), скрипт ждёт, пока история чата достроится (число упоминаний не меняется 2 с, не дольше 12 с). Раньше длинный чат дорисовывался уже ПОСЛЕ замера, прирост от самой истории принимался за прикреплённый архив — отправка шла без архива или с «не удалось прикрепить архив». Откат: send_task.js 1.5.
   Версия: 1.5 (02.12) — «доделать в том же диалоге» (`cfg.resume`, +N+ у задачи): отправка идёт в УЖЕ существующий чат агента. Архив ищется в поле ввода по ПРИРОСТУ упоминаний его имени на странице (в истории чата прежние архивы уже есть), отправка считается состоявшейся, когда поле ввода опустело (адрес /chat/… там с самого начала и ничего не доказывает). Адрес чата отдаётся и у задачи fix.zip. Откат: send_task.js 1.4.
   Версия: 1.4 (28.11) — «Обычная задача» (`cfg.plain`): архива нет (файл №0 не нужен), прикрепляются только картинки (если есть), без картинок вложений нет совсем; после отправки скрипт ждёт адрес чата и отдаёт его в статусе (`path`) — оболочка запоминает чат, чтобы fix.zip в нём не забирался автоматически. Откат: send_task.js 1.3.
   Версия: 1.3 (27.11) — защита от дублей сообщения: (а) одна отправка на попытку (`cfg.attempt`): повторные `__ltTaskStart`/`__ltTaskInit`/`__ltTaskPut`, пока отправка идёт, игнорируются; (б) метка «отправлено» в localStorage claude.ai: если страницу перезагрузили после нажатия «Отправить», та же попытка заново не уходит; (в) архив прикрепляется ОДНИМ способом — запасные (drop, paste) только если за 20 с вложения нет совсем; перед отправкой лишние копии вложения (по кнопке «Убрать» у каждой карточки) убираются; (г) текст: после вставки ждём, пока поле его примет, не печатаем второй раз, если длинный текст ушёл в карточку «вставленное», и проверяем, что текст не задвоен. Откат: send_task.js 1.2.
   Версия: 1.2 (25.11) — вместе с архивом в сообщение прикрепляются картинки задачи (cfg.images: [{name, type}], их байты приходят как файлы №1, №2 … — __ltTaskInit(size, idx) / __ltTaskPut(b64, idx); архив — файл №0). Все файлы кладутся в поле выбора файла одной пачкой; если картинку на странице не нашли, отправка идёт дальше, а в итоге (state "sent", msg) стоит предупреждение. Откат: send_task.js 1.1.
   Версия: 1.1 (24.11) — при сбое в сообщении добавляется «снимок» страницы (адрес, видимость, поле ввода, поля выбора файла, размер окна), чтобы было видно, на чём встало; имя файла ищется без учёта регистра; перед началом ждём, пока страница дозагрузится (readyState). Откат: send_task.js 1.0.
   Версия: 1.0 (24.11)
   Скрипт вкладки Claude (ClaudeTab.kt вставляет его в страницу claude.ai/new, когда сундучок у задачи отправляет её в Claude).
   Оболочка кладёт архив в страницу кусками base64 (window.__ltTaskInit / __ltTaskPut), затем зовёт window.__ltTaskStart(cfg):
   страница ждёт поле ввода нового чата, прикрепляет архив (поле <input type=file>; запасные пути — drop и paste), ждёт конца загрузки,
   вставляет текст задачи и нажимает «Отправить». Итог — window.__ltTask.status(): {reqId, state: "working" | "sent" | "error", msg}.
   Оболочка опрашивает статус сама. Поля claude.ai ищутся по нескольким признакам: вёрстка сайта меняется, поэтому каждый шаг проверяется. */
(function(){
  "use strict";
  if(window.__ltTaskPut) return;
  var bufs = {}, offs = {};
  var st = { reqId: "", state: "idle", msg: "", path: "" };
  var running = false, doneKey = "";
  var SENT_PREFIX = "__ltTaskSent_";
  var STAGE_SENT = "Отправлено, жду подтверждения"; // это слово ждёт и ClaudeTab.kt (STAGE_SENT): после него страницу заново не грузим

  // файл №idx: 0 — архив репозитория, 1… — картинки задачи
  window.__ltTaskInit = function(size, idx){
    if(running) return; // отправка в этой странице уже идёт: повторная передача файлов только сбила бы её
    idx = idx | 0; bufs[idx] = new Uint8Array(size); offs[idx] = 0;
  };
  window.__ltTaskPut = function(b64, idx){
    if(running) return;
    idx = idx | 0;
    var buf = bufs[idx]; if(!buf) return;
    var off = offs[idx], bin = atob(b64);
    for(var i = 0; i < bin.length; i++) buf[off++] = bin.charCodeAt(i);
    offs[idx] = off;
  };
  function fileReady(idx){ return !!bufs[idx] && offs[idx] === bufs[idx].length; }
  window.__ltTask = { status: function(){ return { reqId: st.reqId, state: st.state, msg: st.msg, path: st.path || "" }; } };

  function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  async function waitFor(fn, ms, step){
    var end = Date.now() + ms, v;
    while(Date.now() < end){
      try{ v = fn(); }catch(e){ v = null; }
      if(v) return v;
      await sleep(step || 300);
    }
    return null;
  }
  function norm(s){ return String(s || "").replace(/\s+/g, " ").trim(); }
  // это начало ошибки ждёт AgentRuns.kt (TOKENS_SEND_PREFIX): задача не ушла, потому что кончились токены — крестик, а не «!»
  var TOKENS_PREFIX = "токены кончились: ";
  // окно «Продолжайте общаться с Claude Pro» после нажатия «Отправить» (его видит и закрывает agent_state.js): строка окна или ""
  function paywallSince(t0){
    try{
      var a = window.__ltAgent, p = a && typeof a.paywall === "function" ? a.paywall() : null;
      return (p && p.at >= t0) ? String(p.line || "окно Claude Pro") : "";
    }catch(e){ return ""; }
  }

  // метка «эта попытка уже нажала «Отправить»»: живёт в localStorage claude.ai, переживает перезагрузку страницы
  function sentMark(key){ try{ return localStorage.getItem(SENT_PREFIX + key); }catch(e){ return null; } }
  function setSentMark(key){ try{ localStorage.setItem(SENT_PREFIX + key, String(Date.now())); }catch(e){} }
  function clearSentMark(key){ try{ localStorage.removeItem(SENT_PREFIX + key); }catch(e){} }
  function pruneMarks(){
    try{
      var now = Date.now(), del = [];
      for(var i = 0; i < localStorage.length; i++){
        var k = localStorage.key(i);
        if(k && k.indexOf(SENT_PREFIX) === 0 && now - (+localStorage.getItem(k) || 0) > 86400000) del.push(k);
      }
      del.forEach(function(k){ localStorage.removeItem(k); });
    }catch(e){}
  }

  function composer(){
    return document.querySelector('div[contenteditable="true"].ProseMirror') ||
           document.querySelector('[contenteditable="true"][role="textbox"]') ||
           document.querySelector('fieldset [contenteditable="true"]');
  }
  function composerText(){
    var c = composer();
    return c ? String(c.innerText || c.textContent || "").replace(/\s+/g, " ").trim() : "";
  }
  function composerRoot(){
    var c = composer(); if(!c) return document.body;
    return c.closest("fieldset") || c.closest("form") || (c.parentElement && c.parentElement.parentElement) || document.body;
  }
  // сколько раз имя файла встречается в тексте страницы
  function countOf(base){
    try{
      var t = String(document.body.innerText || "").toLowerCase(), b = String(base).toLowerCase(), n = 0, i = 0;
      if(!b) return 0;
      while((i = t.indexOf(b, i)) >= 0){ n++; i += b.length; }
      return n;
    }catch(e){ return 0; }
  }
  // baselineCount >= 0 — отправка в прежний чат: имя файла уже есть в истории, вложением считается только ПРИРОСТ упоминаний
  var baselineCount = -1;
  function hasAttachment(base){
    if(!base) return false;
    var n = countOf(base);
    return baselineCount >= 0 ? n > baselineCount : n > 0;
  }
  // длинный чат дорисовывается после появления поля ввода: ждём, пока число упоминаний имени не устоится (2 с без изменений, не дольше 12 с)
  async function settleHistory(base){
    if(!base) return;
    var last = countOf(base), stable = 0, start = Date.now();
    while(Date.now() - start < 12000 && stable < 2000){
      await sleep(400);
      var n = countOf(base);
      if(n === last) stable += 400; else { last = n; stable = 0; }
    }
  }
  // картинка видна в поле ввода: имя в тексте страницы или в подписях (alt / aria-label / title) миниатюры
  function hasImageNamed(name){
    var low = String(name).toLowerCase();
    if(hasAttachment(name)) return true;
    try{
      var els = composerRoot().querySelectorAll("[alt],[aria-label],[title]");
      for(var i = 0; i < els.length; i++){
        var t = ((els[i].getAttribute("alt") || "") + " " + (els[i].getAttribute("aria-label") || "") + " " + (els[i].getAttribute("title") || "")).toLowerCase();
        if(t.indexOf(low) >= 0) return true;
      }
    }catch(e){}
    return false;
  }
  // снимок страницы для сообщения об ошибке
  function diag(){
    try{
      return "адрес " + (location.pathname || "/") + ", страница " + document.visibilityState + ", поле ввода " + (composer() ? "есть" : "нет") +
        ", полей файла " + document.querySelectorAll('input[type="file"]').length + ", окно " + window.innerWidth + "x" + window.innerHeight;
    }catch(e){ return "снимок недоступен"; }
  }
  function loginPage(){
    var p = location.pathname || "";
    return p.indexOf("/login") === 0 || p.indexOf("/logout") === 0 || p.indexOf("/signup") === 0;
  }

  // ---------- прикрепление архива ----------
  function fileInput(){
    var list = document.querySelectorAll('input[type="file"]');
    for(var i = 0; i < list.length; i++){
      var acc = (list[i].getAttribute("accept") || "").toLowerCase();
      if(acc && acc.indexOf("image") >= 0 && acc.indexOf("pdf") < 0 && acc.indexOf("*") < 0 && acc.indexOf(".zip") < 0) continue; // только картинки — не годится
      return list[i];
    }
    return list.length ? list[0] : null;
  }
  // Основной способ — поле выбора файла, и ждём его долго: каждый запасной способ прикрепил бы файл ещё раз.
  // Запасные (drop, paste) включаются только если вложения нет совсем.
  async function attach(files, base){
    var dt = new DataTransfer();
    files.forEach(function(f){ dt.items.add(f); });
    var seen = function(){ return hasAttachment(base); };
    // 1) скрытое поле выбора файла
    var inp = fileInput();
    if(inp){
      try{
        inp.files = dt.files;
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        inp.dispatchEvent(new Event("change", { bubbles: true }));
      }catch(e){}
      if(await waitFor(seen, 20000, 400)) return true;
    }
    // 2) перетаскивание на поле ввода
    if(seen()) return true;
    var target = composerRoot();
    try{
      ["dragenter", "dragover", "drop"].forEach(function(t){
        target.dispatchEvent(new DragEvent(t, { dataTransfer: dt, bubbles: true, cancelable: true }));
      });
    }catch(e){}
    if(await waitFor(seen, 12000, 400)) return true;
    // 3) вставка файла как из буфера обмена
    if(seen()) return true;
    var c = composer();
    if(c){
      try{
        c.focus();
        c.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
      }catch(e){}
      if(await waitFor(seen, 12000, 400)) return true;
    }
    return false;
  }
  // загрузка закончена: полосы прогресса нет 1,5 с подряд (но не раньше чем через 2,5 с после появления файла).
  // Итог: "ok" — загружено; "bad" — карточка упала / стала недоступной; "timeout" — за отведённое время не закончилось.
  async function waitUploaded(ms, base){
    var start = Date.now(), calm = 0;
    while(Date.now() - start < ms){
      if(badCount(composerRoot(), base, false)) return "bad";
      var busy = composerRoot().querySelector('[role="progressbar"], [aria-busy="true"], progress');
      if(busy) calm = 0; else calm += 400;
      if(calm >= 1500 && Date.now() - start >= 2500) return "ok";
      await sleep(400);
    }
    return "timeout";
  }
  // Лишние копии вложения. У каждой карточки вложения своя кнопка «Убрать»; берём только те кнопки, чья карточка содержит имя файла
  // (если подписи кнопок не распознаются — ничего не трогаем). Первая копия остаётся, остальные убираются.
  var REMOVE_SEL = 'button[aria-label*="emove" i], button[aria-label*="Удал" i], button[aria-label*="Убрать" i]';
  function cardOf(btn, name){
    var low = String(name).toLowerCase(), el = btn;
    for(var up = 0; up < 6 && el.parentElement; up++){
      el = el.parentElement;
      if(el.querySelectorAll(REMOVE_SEL).length > 1) return null; // уже охватили несколько карточек
      if(String(el.innerText || el.textContent || "").toLowerCase().indexOf(low) >= 0) return el;
    }
    return null;
  }
  async function dropExtraCopies(name){
    var removed = 0;
    try{
      var mine = [];
      Array.prototype.slice.call(composerRoot().querySelectorAll(REMOVE_SEL)).forEach(function(b){
        if(cardOf(b, name)) mine.push(b);
      });
      for(var i = 1; i < mine.length; i++){ mine[i].click(); removed++; await sleep(400); }
    }catch(e){}
    return removed;
  }


  // ---------- упавшее / недоступное вложение ----------
  // claude.ai подписывает карточку файла, который не загрузился или пропал: «No longer available» / «Больше недоступно», «Upload failed» и т. п.
  var BAD_RE = /no longer available|больше недоступн|upload(ing)? failed|failed to (upload|process)|couldn.?t (upload|process)|unable to (upload|process)|не удалось (загрузить|обработать)|ошибка загрузки/i;
  // карточки (элементы), в которых есть такая подпись. needName: карточка должна содержать имя файла (по странице целиком — в старой истории чата есть чужие карточки);
  // без needName (поле ввода) годится любая подпись, кроме текста самого поля ввода. Обход по текстовым узлам — дёшево и в длинном чате.
  function badCards(root, base, needName){
    var res = [];
    try{
      var low = String(base || "").toLowerCase(), c = composer();
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
      while((n = w.nextNode())){
        var v = n.nodeValue;
        if(!v || v.length > 200 || !BAD_RE.test(v)) continue;
        if(c && c.contains(n)) continue;
        var el = n.parentElement, card = null;
        if(!needName) card = el;
        else{
          for(var up = 0; up < 6 && el; up++, el = el.parentElement){
            var t = String(el.textContent || "");
            if(t.length > 400) break;
            if(low && t.toLowerCase().indexOf(low) >= 0){ card = el; break; }
          }
        }
        if(card && res.indexOf(card) < 0) res.push(card);
      }
    }catch(e){}
    return res;
  }
  function badCount(root, base, needName){ return badCards(root, base, needName).length; }
  // убрать все вложения из поля ввода (по кнопке «Убрать» каждой карточки) и очистить текст
  async function clearAttachments(){
    for(var pass = 0; pass < 8; pass++){
      var btns = composerRoot().querySelectorAll(REMOVE_SEL);
      if(!btns.length) break;
      try{ btns[0].click(); }catch(e){}
      await sleep(500);
    }
    clearComposer();
    await sleep(300);
  }

  // ---------- текст ----------
  function clearComposer(){
    var c = composer(); if(!c) return;
    c.focus();
    try{ document.execCommand("selectAll", false, null); document.execCommand("delete", false, null); }catch(e){}
  }
  // длинный текст сайт может убрать в карточку «вставленное»: поле ввода остаётся пустым, а начало текста видно в превью карточки
  function pastedAsCard(want){
    try{
      var probe = want.slice(0, 30).toLowerCase();
      return probe.length >= 8 && norm(document.body.innerText).toLowerCase().indexOf(probe) >= 0;
    }catch(e){ return false; }
  }
  // Текст кладётся ровно один раз. Редактор принимает вставку не мгновенно, поэтому после неё ждём; печатаем запасным способом
  // только если за это время текста нет ни в поле, ни в карточке «вставленное».
  async function putText(text){
    var c = composer(); if(!c) return false;
    var want = norm(text);
    if(composerText()){ clearComposer(); await sleep(200); }
    c.focus();
    try{
      var dt = new DataTransfer();
      dt.setData("text/plain", text);
      c.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    }catch(e){}
    var ok = await waitFor(function(){ return composerText() || pastedAsCard(want); }, 2500, 250);
    if(!ok){
      c = composer(); if(!c) return false;
      try{ c.focus(); document.execCommand("selectAll", false, null); document.execCommand("insertText", false, text); }catch(e){}
      ok = await waitFor(function(){ return composerText() || pastedAsCard(want); }, 1500, 250);
    }
    if(!ok){
      c = composer(); if(!c) return false;
      c.textContent = text;
      c.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
      ok = await waitFor(function(){ return composerText(); }, 1000, 250);
    }
    if(!ok) return false;
    await sleep(600);
    // текст задвоился (вставка дошла позже запасного способа): очищаем и кладём один раз
    var got = composerText();
    if(want.length >= 20 && got.length >= want.length * 1.8){
      clearComposer(); await sleep(300);
      c = composer(); if(!c) return false;
      try{ c.focus(); document.execCommand("insertText", false, text); }catch(e){}
      if(!await waitFor(function(){ return composerText(); }, 1500, 250)){
        c = composer(); if(!c) return false;
        c.textContent = text;
        c.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
      }
    }
    return true;
  }
  function sendButton(){
    var c = composer(); if(!c) return null;
    var root = c.closest("fieldset") || c.closest("form") || c.parentElement;
    for(var up = 0; up < 6 && root && root.parentElement; up++){
      var b = root.querySelector('button[aria-label*="Send" i], button[aria-label*="Отправ" i], button[type="submit"]');
      if(b) return b;
      root = root.parentElement;
    }
    return null;
  }
  function sendReady(){
    var b = sendButton();
    return b && !b.disabled && b.getAttribute("aria-disabled") !== "true" ? b : null;
  }


  // ---------- архив в отправленном сообщении оказался недоступным ----------
  var STOP_SEL = 'button[aria-label*="Stop" i], button[aria-label*="Останов" i]';
  var HEAL_TEXT = "Архив репозитория в моём предыдущем сообщении не открылся (в чате он помечен как недоступный). Прикладываю его заново — работай по этому архиву и выполни задачу из предыдущего сообщения. Если уже начал по старому архиву — начни заново. Результат отдай как fix.zip.";
  // ждёт ms миллисекунд: не появилась ли в чате НОВАЯ недоступная карточка архива (больше, чем badBase)
  async function watchBad(base, badBase, ms){
    var end = Date.now() + ms;
    while(Date.now() < end){
      if(badCount(document.body, base, true) > badBase) return true;
      await sleep(1000);
    }
    return badCount(document.body, base, true) > badBase;
  }
  // останавливает ответ агента (он работает без архива), прикрепляет файлы заново и шлёт пояснение; true — новый архив открылся
  async function healAfterSend(files, base){
    for(var h = 1; h <= 2; h++){
      st.msg = "Архив в чате недоступен — останавливаю ответ и прикладываю заново (" + h + "/2)";
      var stop = document.querySelector(STOP_SEL);
      if(stop){ try{ stop.click(); }catch(e){} await waitFor(function(){ return !document.querySelector(STOP_SEL); }, 20000, 400); }
      await sleep(800);
      baselineCount = countOf(base);
      var before = badCount(document.body, base, true);
      if(!await attach(files, base)){ await clearAttachments(); continue; }
      if(await waitUploaded(75000, base) !== "ok"){ await clearAttachments(); continue; }
      await dropExtraCopies(base);
      if(!await putText(HEAL_TEXT)){ await clearAttachments(); continue; }
      var b = await waitFor(sendReady, 40000, 400);
      if(!b || badCount(composerRoot(), base, false)){ await clearAttachments(); continue; }
      b.click();
      if(!await waitFor(function(){ return !composerText(); }, 30000, 500)) continue;
      if(!await watchBad(base, before, 10000)) return true;
    }
    return false;
  }

  async function run(cfg){
    var key = String(cfg.attempt || cfg.reqId || "");
    var persist = !!cfg.attempt; // метка между перезагрузками — только у попытки с собственным номером (иначе повторная отправка той же задачи позже была бы заблокирована)
    pruneMarks();
    if(persist && sentMark(key)){
      st = { reqId: cfg.reqId, state: "sent", msg: "повторная отправка пропущена: эта задача уже ушла в чат" };
      return;
    }
    st = { reqId: cfg.reqId, state: "working", msg: "Жду страницу" };
    try{
      var plain = !!cfg.plain; // «Обычная задача»: без архива репозитория
      if(!plain && !fileReady(0)) throw new Error("архив не дошёл до страницы");
      var imgs = Array.isArray(cfg.images) ? cfg.images : [];
      for(var ii = 0; ii < imgs.length; ii++){
        if(!fileReady(ii + 1)) throw new Error("картинка «" + imgs[ii].name + "» не дошла до страницы");
      }
      await waitFor(function(){ return document.readyState === "complete"; }, 20000, 300);
      var c = await waitFor(function(){ return loginPage() ? "login" : composer(); }, 45000);
      if(c === "login" || loginPage()) throw new Error("во вкладке нет входа в Claude — войдите и повторите");
      if(!c) throw new Error("не нашёл поле ввода на странице claude.ai");
      // base — по чему узнаём вложение в странице; у обычной задачи это первая картинка (без картинок вложений нет, base пустой)
      var base = plain ? (imgs.length ? String(imgs[0].name) : "") : String(cfg.name || "archive.zip").replace(/\.zip$/i, "");
      var resume = !!cfg.resume; // доделать в прежнем чате
      if(resume){ await settleHistory(base); baselineCount = countOf(base); }else baselineCount = -1;
      var files = [];
      if(!plain) files.push(new File([bufs[0]], cfg.name || "archive.zip", { type: "application/zip", lastModified: Date.now() }));
      imgs.forEach(function(im, k){
        files.push(new File([bufs[k + 1]], im.name, { type: im.type || "image/png", lastModified: Date.now() }));
      });
      var warn = "", btn = null, cc = null, lastWhy = "", TRIES = 3;
      for(var tryN = 1; tryN <= TRIES; tryN++){
        if(tryN > 1){
          st.msg = "Вложение не прошло (" + lastWhy + "), прикрепляю заново: попытка " + tryN + " из " + TRIES;
          await clearAttachments();
          await sleep(1500);
          if(resume) baselineCount = countOf(base); // карточки убраны — замер заново
        }else{
          st.msg = plain ? (imgs.length ? "Прикрепляю картинки" : "Вставляю текст") : (imgs.length ? "Прикрепляю архив и картинки" : "Прикрепляю архив");
        }
        if(files.length){
          if(!await attach(files, base)){ lastWhy = plain ? "картинки не появились в поле ввода" : "архив не появился в поле ввода"; continue; }
          warn = "";
          if(imgs.length){
            // картинки пришли той же пачкой, что и архив: ждём их миниатюры; не дождались — шлём дальше, но говорим об этом
            await waitFor(function(){ return imgs.every(function(im){ return hasImageNamed(im.name); }); }, 8000, 400);
            var lost = imgs.filter(function(im){ return !hasImageNamed(im.name); }).map(function(im){ return im.name; });
            if(lost.length) warn = "не удалось подтвердить прикрепление картинок: " + lost.join(", ");
          }
          st.msg = plain ? "Жду загрузки картинок" : "Жду загрузки архива";
          var up = await waitUploaded(75000, base);
          if(up !== "ok"){ lastWhy = up === "bad" ? "claude.ai пометил файл недоступным" : "загрузка не закончилась за 75 с"; continue; }
          // лишние копии вложений (сайт мог принять один файл дважды) — убираем до отправки
          var extra = (!plain && base) ? await dropExtraCopies(base) : 0;
          for(var jj = 0; jj < imgs.length; jj++) extra += await dropExtraCopies(imgs[jj].name);
          if(extra) warn = (warn ? warn + "; " : "") + "убрано лишних копий вложений: " + extra;
        }
        st.msg = "Вставляю текст задачи";
        if(!await putText(String(cfg.text || ""))) throw new Error("не удалось вставить текст");
        st.msg = "Отправляю";
        btn = await waitFor(sendReady, 40000, 400);
        if(files.length){
          // с файлом сообщение уходит ТОЛЬКО по активной кнопке: Enter при незаконченной загрузке отправлял сообщение с недоступным архивом
          if(btn && badCount(composerRoot(), base, false)){ lastWhy = "карточка вложения с ошибкой"; btn = null; continue; }
          if(!btn){ lastWhy = "кнопка «Отправить» не стала активной (файл не принят)"; continue; }
        }
        break;
      }
      if(files.length && !btn) throw new Error((plain ? "картинки не прикрепились" : "архив не прикрепился") + " после " + TRIES + " попыток: " + lastWhy);
      cc = btn ? null : composer();
      if(!btn && !cc) throw new Error("кнопка «Отправить» не стала активной");
      var badBase = (!plain && base) ? badCount(document.body, base, true) : 0; // недоступные карточки архива, уже бывшие в истории чата
      // с этого мига сообщение может уйти: метка не даёт отправить то же самое после перезагрузки страницы
      if(persist) setSentMark(key);
      st.msg = STAGE_SENT;
      if(btn){
        btn.click();
      }else{
        ["keydown", "keypress", "keyup"].forEach(function(type){
          cc.dispatchEvent(new KeyboardEvent(type, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }));
        });
      }
      var sentAt = Date.now() - 2000, payLine = "";
      var sent = await waitFor(function(){
        if((payLine = paywallSince(sentAt))) return "pay";
        if(resume) return !composerText(); // адрес чата тут с самого начала, а имя файла уже в истории — о том, что сообщение ушло, говорит только опустевшее поле ввода
        return (location.pathname || "").indexOf("/chat/") === 0 || (!composerText() && !hasAttachment(base));
      }, 30000, 500);
      if(sent === "pay" || (!sent && (payLine = paywallSince(sentAt)))){
        if(persist) clearSentMark(key);
        throw new Error(TOKENS_PREFIX + payLine);
      }
      if(!sent){
        if(persist) clearSentMark(key);
        throw new Error("сообщение не отправилось");
      }
      // ждём, пока страница перейдёт в чат, и отдаём его адрес: у обычной задачи по нему оболочка отключает в этом чате автоскачивание fix.zip,
      // у fix.zip — запоминает чат агента, чтобы недоделанную задачу (+N+) можно было отправить в тот же диалог
      await waitFor(function(){ return (location.pathname || "").indexOf("/chat/") === 0; }, 15000, 300);
      st.path = location.pathname || "";
      // карточка архива в отправленном сообщении могла оказаться «Больше недоступно»: агент тогда работает без файла и не отдаёт fix.zip,
      // а очередь fix.zip (одна задача на всех агентов) стоит — лечим сразу, пока архив ещё в странице
      if(!plain && base && await watchBad(base, badBase, 10000)){
        if(!await healAfterSend(files, base)) throw new Error("архив в чате остался недоступным даже после повторной загрузки [чат " + st.path + "]");
        warn = (warn ? warn + "; " : "") + "архив в чате был недоступен — прикреплён заново";
      }
      st.state = "sent"; st.msg = warn;
    }catch(e){
      var em = String(e && e.message || e);
      st.state = "error"; st.msg = em.indexOf(TOKENS_PREFIX) === 0 ? em : em + " [" + diag() + "]";
    }
  }
  // Одна отправка на попытку: повторный вызов (страница загрузилась дважды, гонка потоков оболочки) ничего не делает.
  window.__ltTaskStart = function(cfg){
    var key = String((cfg && (cfg.attempt || cfg.reqId)) || "");
    if(!key || running || key === doneKey) return;
    running = true; doneKey = key;
    run(cfg).then(function(){ running = false; }, function(){ running = false; });
  };
})();
