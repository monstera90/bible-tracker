/* agent_state.js
   Версия: 2.1 (11.12) — время снятия лимита: понимает «resets 3pm» (час без минут), день недели («Mon 9:00», «в пятницу в 10:00»), «завтра / tomorrow» и «через 45 минут». Раньше при дне недели бралось ближайшее «9:00» — на недельном лимите приложение просыпалось на сутки раньше; час без минут не читался совсем. Откат: agent_state.js 2.0.
   Версия: 2.0 (11.12)
   Версия: 1.5 (01.12) — баг: токены кончились, а приложение считало, что кончились инструменты, и без конца нажимало «Далее». Причина: лимит токенов искался только при закрытом поле ввода (канал `!canType()`), а при открытом поле (плашка лимита + «Продолжить» / кнопка в чате) чат сходил за «tools»; к тому же TOOLS_RE ловил «reached … length» из сообщения о длине диалога. Теперь плашка лимита токенов ищется всегда и раньше «tools» (строки про инструменты / приостановленный ответ в «токены» не берутся). Откат: agent_state.js 1.4.
   Версия: 1.4 (29.11) — status() отдаёт stall: сколько мс ответ идёт («Стоп» на экране), а текст последнего ответа не меняется. Оболочка (ClaudeTab) по нему видит зависший поток (пропала сеть, страница скрыта) и перезагружает чат. Откат: agent_state.js 1.3.
   Версия: 1.3 (29.11) — kind "ask": Claude закончил ответ вопросом (последняя строка последнего ответа кончается на «?») или показал карточку с вариантами ответа (две и больше кнопок с короткими подписями в последнем ответе, в тексте есть «?»). status() отдаёт ask — начало строки вопроса (для проверки). Откат: agent_state.js 1.2.
   Версия: 1.2 (29.11) — kick(): оболочка (ClaudeTab) сама просит тик, когда приложение свёрнуто и таймеры скрытой страницы замедлены. Откат: agent_state.js 1.1.
   Версия: 1.1 (28.11) — плашка «Бесплатные сообщения недоступны до 22:00» (поле ввода при этом остаётся доступным) теперь определяется как «токены кончились» раньше проверки «инструменты кончились»; из строки плашки берётся время снятия лимита: status() отдаёт resetAt (мс, 0 — не распознано). Раньше такой чат считался «ждёт Далее», и приложение отправляло «Дальше» зря. Откат: agent_state.js 1.0.
   Версия: 1.0 (28.11)
   Скрипт вкладки Claude (ClaudeTab.kt вставляет его в страницу claude.ai после загрузки). Читает состояние чата для плашки агента в острове:
   kind "tokens" — токены кончились (лимит использования или предел длины диалога), ввод закрыт;
   kind "tools"  — у Claude кончились инструменты (или длина ответа), ответ остановлен и чат ждёт «Далее»;
   kind "ask"    — Claude задал вопрос и ждёт ответа человека (текстом или карточкой с вариантами);
   kind ""       — ничего из этого. gen — Claude сейчас пишет ответ.
   Наружу: window.__ltAgent.status() → {seq, kind, gen, chat, resetAt}; window.__ltAgent.next() → true, если «Далее» отправлено
   (нажимает кнопку «Продолжить» в чате, а если её нет — отправляет текст автоотправки через window.__ltAuto.sendNow). Сам ничего не нажимает. */
(function(){
  "use strict";
  if(window.__ltAgent) return;
  var POLL_MS = 2000;
  var STABLE_TICKS = 3;     // состояние должно продержаться ~6 с, прежде чем о нём сообщается (между вызовами инструментов кнопка «Стоп» пропадает на миг)
  var QUIET_MS = 15000;     // после «Далее» страница ещё показывает прежнее — это время молчим
  var ASK_TICKS = 2;        // вопрос определяется быстрее лимитов (~4 с): задача-«обычная» иначе успела бы получить галочку
  var MAX_LINE = 220;       // сообщения claude.ai об лимитах — короткие строки; длинные абзацы ответа не разбираем

  var TOKENS_RE = new RegExp(
    "(reached|hit|exceeded).{0,40}limit|limit.{0,80}reset|(message|usage) limit|" +
    "(достигли|исчерпали|превысили|достигнут).{0,40}лимит|лимит.{0,80}(сброс|обнов|восстан)|лимит сообщений|" +
    "(conversation|chat).{0,60}(maximum length|too long|length limit)|(максимальн|предельн).{0,30}длин", "i");
  var TOOLS_RE = new RegExp(
    "tool[- ]use (limit|maximum)|(limit|maximum|max)[^.\\n]{0,30}tool[- ]use|reached[^.\\n]{0,40}(tool|length)|" +
    "max(imum)? length for a message|paused (its|the) response|" +
    "(лимит|предел)[^.\\n]{0,40}инструмент|инструмент[^.\\n]{0,40}(лимит|исчерп|законч)|приостанов[^.\\n]{0,30}ответ", "i");
  // строка про инструменты / приостановленный ответ — это не «токены», даже если в ней есть слово «limit»
  var TOOLS_LINE_RE = /tool|инструмент|paused|приостанов/i;
  var CONT_RE = /^(continue|продолжить|далее|дальше)$/i;
  // кнопки ответа Claude, которые не являются вариантами ответа на вопрос
  var NOT_OPTION_RE = /^(copy|copied|retry|regenerate|share|edit|download|save|publish|open|view|show more|скопировать|копировать|скопировано|повторить|поделиться|изменить|редактировать|скачать|сохранить|опубликовать|открыть|показать ещё)$/i;
  var ASK_END_RE = /[?？][\s"'»”’)\]*_.!]*$/;
  // плашка бесплатного тарифа: поле ввода остаётся доступным, но сообщения не уходят до указанного времени
  var FREE_RE = new RegExp(
    "(бесплатн\\S*\\s+сообщени\\S*|free\\s+messages?)[^.\\n]{0,40}(недоступн|unavailable|not available|снова\\s+(станут\\s+)?доступн|available\\s+again)", "i");

  // окно-предложение «Продолжайте общаться с Claude Pro» (бесплатные сообщения кончились): закрываем его и считаем, что токены кончились
  var PAY_RE = /(claude\s*pro|план(ом)?\s+pro|plan\s+pro|pro\s+plan|upgrade\s+to\s+pro|перейти\s+на\s+pro|продолжайте\s+общаться|keep\s+chatting|out\s+of\s+free\s+messages|free\s+messages?|бесплатн\S*\s+сообщени)/i;
  var PAY_LIMIT_RE = /(бесплатн\S*\s+сообщени|free\s+messages?|лимит|limit|снова\s+(станут\s+)?доступн|available\s+again|reset)/i;
  var PAY_CLOSE_RE = /^(не\s+сейчас|not\s+now|maybe\s+later|позже|закрыть|close|dismiss|×|✕|x)$/i;
  var PAY_HOLD_MS = 6 * 3600000; // время снятия не прочитано — окно держит «токены» столько (или пока Claude снова не начнёт писать)
  var pay = null;           // {line, at, until} — окно было показано и закрыто

  var sig = "", sigAt = 0, stallAt = 0;
  var kind = "", cand = "", candN = 0, seq = 0, quietUntil = 0, gen = false, lastLine = "", resetAt = 0, askLine = "";

  function visible(el){ return !!(el && (el.offsetWidth || el.offsetHeight || (el.getClientRects && el.getClientRects().length))); }
  function txt(el){ return String(el.textContent || "").replace(/\s+/g, " ").trim(); }
  function inChat(){ return location.pathname.indexOf("/chat/") === 0; }
  function generating(){ return !!document.querySelector('button[aria-label*="Stop" i], button[aria-label*="Останов" i]'); }

  // подпись последнего ответа: меняется, пока поток живой (текст, блоки инструментов, мысли)
  function replySig(){
    var r = lastReply();
    if(!r) return "-";
    try{ return String((r.textContent || "").length) + ":" + r.getElementsByTagName("*").length; }catch(e){ return "-"; }
  }
  function composer(){
    return document.querySelector('div[contenteditable="true"].ProseMirror') ||
           document.querySelector('[contenteditable="true"][role="textbox"]') ||
           document.querySelector('fieldset [contenteditable="true"]');
  }
  function canType(){
    var c = composer();
    return !!c && c.getAttribute("contenteditable") !== "false";
  }
  // последние короткие строки страницы: плашки claude.ai («лимит достигнут», «ответ приостановлен») — отдельные короткие строки внизу чата
  function noticeLine(re, skip){
    var t = "";
    try{ t = String(document.body.innerText || ""); }catch(e){}
    var lines = t.slice(-2500).split(/\n+/);
    for(var i = lines.length - 1, n = 0; i >= 0 && n < 14; i--, n++){
      var l = lines[i];
      if(l.length <= MAX_LINE && re.test(l) && !(skip && skip.test(l))) return l;
    }
    return "";
  }
  function continueBtn(){
    var list = document.querySelectorAll('button,[role="button"]');
    for(var i = list.length - 1; i >= 0; i--){
      var b = list[i];
      if(!visible(b) || (b.closest && b.closest("code,pre"))) continue;
      var t = txt(b);
      if(t.length <= 20 && CONT_RE.test(t)) return b;
    }
    return null;
  }
  function fire(el){
    try{
      ["pointerdown", "mousedown", "pointerup", "mouseup"].forEach(function(type){
        el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
      });
    }catch(e){}
    try{ el.click(); }catch(e2){}
  }

  // последний ответ Claude на странице (контейнер сообщения); null — ответов нет
  function lastReply(){
    var sels = ['[data-is-streaming]', '.font-claude-response', '.font-claude-message'];
    for(var k = 0; k < sels.length; k++){
      var list = document.querySelectorAll(sels[k]);
      for(var i = list.length - 1; i >= 0; i--) if(visible(list[i])) return list[i];
    }
    return null;
  }
  // варианты ответа в карточке вопроса: видимые кнопки с короткой подписью (не «Копировать», не «Продолжить»), не в блоках кода
  function optionButtons(reply){
    var out = [], list = reply.querySelectorAll('button,[role="button"]');
    for(var i = 0; i < list.length; i++){
      var b = list[i];
      if(!visible(b) || (b.closest && b.closest("code,pre"))) continue;
      var t = txt(b);
      if(t.length < 1 || t.length > 80 || NOT_OPTION_RE.test(t) || CONT_RE.test(t)) continue;
      out.push(b);
    }
    return out;
  }
  // Claude ждёт ответа на вопрос: текст ответа кончается вопросом или в ответе карточка с вариантами и вопросительный знак
  function readAsk(){
    askLine = "";
    var reply = lastReply();
    if(!reply) return false;
    var text = "";
    try{ text = String(reply.innerText || reply.textContent || "").trim(); }catch(e){}
    if(!text) return false;
    var lines = text.split(/\n+/), last = "";
    for(var i = lines.length - 1; i >= 0; i--){ last = lines[i].trim(); if(last) break; }
    if(last && last.length <= 400 && ASK_END_RE.test(last)){ askLine = last.slice(0, 120); return true; }
    if(optionButtons(reply).length >= 2 && /[?？]/.test(text.slice(-600))){
      var q = text.slice(-600).split(/\n+/).filter(function(l){ return /[?？]/.test(l); });
      askLine = (q.length ? q[q.length - 1] : text.slice(-120)).trim().slice(0, 120);
      return true;
    }
    return false;
  }

  // день недели из строки плашки («Mon 9:00», «в пятницу в 10:00»): 0 (вс) … 6 (сб) как у Date.getDay(), -1 — не назван
  function weekdayOf(line){
    var en = /\b(sun(day)?|mon(day)?|tue(s|sday)?|wed(nesday)?|thu(r|rs|rsday)?|fri(day)?|sat(urday)?)\b/i.exec(line);
    if(en){ return {sun:0, mon:1, tue:2, wed:3, thu:4, fri:5, sat:6}[en[1].slice(0, 3).toLowerCase()]; }
    var ru = /(^|[^а-яё])(воскресень\S*|воскр|вс|понедельник\S*|пн|вторник\S*|вт|сред[аыу]|ср|четверг\S*|чт|пятниц\S*|пт|суббот\S*|сб)(?![а-яё])/i.exec(line);
    if(ru){
      var w = ru[2].toLowerCase();
      return w.indexOf("вос") === 0 || w === "вс" ? 0 : w.indexOf("по") === 0 || w === "пн" ? 1 : w.indexOf("вт") === 0 ? 2 :
             w.indexOf("ср") === 0 ? 3 : w.indexOf("че") === 0 || w === "чт" ? 4 : w.indexOf("пя") === 0 || w === "пт" ? 5 : 6;
    }
    return -1;
  }
  // время снятия лимита из строки плашки: «до 22:00», «until 5:00 PM», «resets 3pm», «Mon 9:00», «завтра в 9:00», «через 3 часа», «in 45 min»; не распознано — 0 (приложение возьмёт запасной срок)
  function parseResetAt(line){
    var now = Date.now(), t = 0, m, HOUR = 3600000;
    if((m = /(\d{1,2})[:.](\d{2})\s*([AaPp])\.?[Mm]?\.?/.exec(line) || /(\d{1,2})()\s*([AaPp])\.?[Mm]\b/.exec(line) || /(\d{1,2})[:.](\d{2})()/.exec(line))){
      var h = +m[1], mi = +m[2] || 0;
      if(m[3]){ var pm = /p/i.test(m[3]); if(pm && h < 12) h += 12; if(!pm && h === 12) h = 0; }
      if(h < 24 && mi < 60){
        var d = new Date(); d.setHours(h, mi, 0, 0);
        var wd = weekdayOf(line);
        if(wd >= 0){ d.setDate(d.getDate() + (wd - d.getDay() + 7) % 7); if(d.getTime() <= now) d.setDate(d.getDate() + 7); }
        else if(/\btomorrow\b|завтра/i.test(line)){ d.setDate(d.getDate() + 1); }
        else if(d.getTime() <= now){ d.setDate(d.getDate() + 1); }
        t = d.getTime();
      }
    } else if((m = /(\d+)\s*(hours?|hrs?|час)/i.exec(line))){
      t = now + (+m[1]) * HOUR;
      var mm = /(\d+)\s*(minutes?|mins?|мин)/i.exec(line);
      if(mm) t += (+mm[1]) * 60000;
    } else if((m = /(\d+)\s*(minutes?|mins?|мин)/i.exec(line))){
      t = now + (+m[1]) * 60000;
    }
    return (t > now && t < now + 48 * HOUR) ? t : 0;
  }

  // видимое окно-предложение Pro: диалог с текстом про Pro / бесплатные сообщения
  function paywallDialog(){
    var list = document.querySelectorAll('[role="dialog"],[role="alertdialog"],[aria-modal="true"]');
    for(var i = list.length - 1; i >= 0; i--){
      var d = list[i];
      if(!visible(d)) continue;
      var t = txt(d);
      if(t && t.length < 3000 && PAY_RE.test(t) && PAY_LIMIT_RE.test(t)) return d;
    }
    return null;
  }
  // строка окна, где сказано, когда сообщения снова будут доступны («Бесплатные сообщения снова станут доступны в 15:30, …»)
  function paywallLine(d){
    var t = "";
    try{ t = String(d.innerText || d.textContent || ""); }catch(e){}
    var lines = t.split(/\n+/).map(function(l){ return l.trim(); }).filter(Boolean);
    for(var i = 0; i < lines.length; i++) if(/\d{1,2}[:.]\d{2}|\d+\s*(час|hour|hr|мин|min)/i.test(lines[i]) && PAY_LIMIT_RE.test(lines[i])) return lines[i].slice(0, MAX_LINE);
    for(var j = 0; j < lines.length; j++) if(PAY_LIMIT_RE.test(lines[j])) return lines[j].slice(0, MAX_LINE);
    return (lines[0] || "Claude Pro").slice(0, MAX_LINE);
  }
  // закрыть окно: «Не сейчас» / крестик; не нашли кнопку — Escape
  function closePaywall(d){
    var best = null, list = d.querySelectorAll('button,[role="button"],a');
    for(var i = 0; i < list.length; i++){
      var b = list[i];
      if(!visible(b)) continue;
      var t = txt(b), al = String(b.getAttribute("aria-label") || "");
      if(/^(не\s+сейчас|not\s+now|maybe\s+later|позже)$/i.test(t)){ best = b; break; }
      if(!best && (PAY_CLOSE_RE.test(t) || /close|закры/i.test(al))) best = b;
    }
    if(best){ fire(best); return; }
    try{
      ["keydown", "keyup"].forEach(function(type){
        document.dispatchEvent(new KeyboardEvent(type, { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true }));
      });
    }catch(e){}
  }
  // окно показано — запоминаем строку и время снятия, закрываем; закрытое окно держит «токены» до снятия лимита
  function checkPaywall(){
    var d = paywallDialog();
    if(d){
      var line = paywallLine(d), r = parseResetAt(line), now = Date.now();
      pay = { line: line, at: now, until: r || now + PAY_HOLD_MS, resetAt: r };
      closePaywall(d);
    }
    if(pay && Date.now() >= pay.until) pay = null;
    return pay;
  }

  function readKind(){
    lastLine = "";
    askLine = "";
    if(!inChat() || generating()) return "";
    if(pay){ lastLine = pay.line; return "tokens"; } // окно Pro было и закрыто — токены кончились
    var fl = noticeLine(FREE_RE); // раньше всего: поле ввода при этом доступно, и без этой проверки чат сошёл бы за «ждёт Далее»
    if(fl){ lastLine = fl; return "tokens"; }
    // лимит токенов — раньше «tools» и независимо от поля ввода: при лимите поле часто остаётся доступным, а рядом может быть кнопка «Продолжить»
    var tl = noticeLine(TOKENS_RE, TOOLS_LINE_RE);
    if(tl){ lastLine = tl; return "tokens"; }
    if(!canType()){
      return readAsk() ? "ask" : ""; // карточка с вариантами может закрывать поле ввода
    }
    if(continueBtn() || noticeLine(TOOLS_RE)) return "tools";
    return readAsk() ? "ask" : "";
  }

  var lastTickAt = 0;
  function tick(){
    lastTickAt = Date.now();
    try{
      checkPaywall();
      gen = inChat() && generating();
      if(gen && pay && lastTickAt - pay.at > 20000) pay = null; // Claude снова пишет ответ — лимит снят
      if(gen){ var sg = replySig(); if(sg !== sig || !sigAt){ sig = sg; sigAt = lastTickAt; } stallAt = lastTickAt - sigAt; }
      else { sig = ""; sigAt = 0; stallAt = 0; }
      var k = Date.now() < quietUntil ? "" : readKind();
      if(k === cand) candN++; else { cand = k; candN = 1; }
      if(candN >= (k === "ask" ? ASK_TICKS : k ? STABLE_TICKS : 1) && k !== kind){ kind = k; seq++; resetAt = k === "tokens" ? ((pay && pay.resetAt) || parseResetAt(lastLine)) : 0; }
    }catch(e){}
  }

  function silence(){ quietUntil = Date.now() + QUIET_MS; kind = ""; cand = ""; candN = 0; resetAt = 0; seq++; }

  window.__ltAgent = {
    // Зовёт оболочка при свёрнутом приложении: страница скрыта, её таймеры замедлены (до раза в минуту) — тик делаем по просьбе оболочки, если свой запоздал.
    kick: function(){ if(Date.now() - lastTickAt > POLL_MS * 1.5) tick(); },
    // окно Pro (send_task.js спрашивает после нажатия «Отправить»): {line, at, resetAt} или null; видимое окно тут же закрывается
    paywall: function(){ try{ var p = checkPaywall(); return p ? { line: p.line, at: p.at, resetAt: p.resetAt } : null; }catch(e){ return null; } },
    status: function(){ return { seq: seq, kind: kind, gen: gen, chat: inChat(), resetAt: resetAt, ask: kind === "ask" ? askLine : "", stall: gen ? stallAt : 0 }; },
    next: function(){
      var ok = false;
      try{
        var b = continueBtn();
        if(b){ fire(b); ok = true; }
        else if(window.__ltAuto && typeof window.__ltAuto.sendNow === "function"){ ok = !!window.__ltAuto.sendNow(); }
      }catch(e){ ok = false; }
      if(ok) silence();
      return ok;
    }
  };
  setInterval(tick, POLL_MS);
  setTimeout(tick, 3000);
})();
