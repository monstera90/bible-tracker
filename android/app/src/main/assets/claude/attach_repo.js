/* attach_repo.js
   Версия: 1.0 (30.11) — кнопка «ящик со стрелкой вверх» в нижнем ряду вкладки Claude: архив репозитория прикрепляется в ТЕКУЩИЙ диалог (поле ввода открытого чата), сообщение НЕ отправляется.
   Оболочка (ClaudeTab.attachRepo) скачивает архив с GitHub и кладёт его в страницу кусками base64 (window.__ltAttachInit / __ltAttachPut), затем зовёт window.__ltAttachStart({name}).
   Итог — window.__ltAttach.status(): {state: "working" | "done" | "error", msg}. Способы прикрепления те же, что в send_task.js: поле <input type=file>, запасные — drop и paste (только если вложение не появилось).
   Вложение считается появившимся, когда имя файла встречается на странице чаще, чем до прикрепления (такой же архив мог быть прикреплён и раньше). */
(function(){
  "use strict";
  var buf = null, off = 0, running = false;
  var st = { state: "idle", msg: "" };

  window.__ltAttachInit = function(size){
    if(running) return;
    buf = new Uint8Array(size); off = 0;
  };
  window.__ltAttachPut = function(b64){
    if(running || !buf) return;
    var bin = atob(b64);
    for(var i = 0; i < bin.length; i++) buf[off++] = bin.charCodeAt(i);
  };
  window.__ltAttach = { status: function(){ return { state: st.state, msg: st.msg }; } };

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
  function composer(){
    return document.querySelector('div[contenteditable="true"].ProseMirror') ||
           document.querySelector('[contenteditable="true"][role="textbox"]') ||
           document.querySelector('fieldset [contenteditable="true"]');
  }
  function composerRoot(){
    var c = composer(); if(!c) return document.body;
    return c.closest("fieldset") || c.closest("form") || (c.parentElement && c.parentElement.parentElement) || document.body;
  }
  function countOcc(name){
    try{
      var t = String(document.body.innerText || "").toLowerCase(), low = String(name).toLowerCase(), n = 0, i = -1;
      while((i = t.indexOf(low, i + 1)) >= 0) n++;
      return n;
    }catch(e){ return 0; }
  }
  function diag(){
    try{
      return "адрес " + (location.pathname || "/") + ", страница " + document.visibilityState + ", поле ввода " + (composer() ? "есть" : "нет") +
        ", полей файла " + document.querySelectorAll('input[type="file"]').length;
    }catch(e){ return "снимок недоступен"; }
  }
  function loginPage(){
    var p = location.pathname || "";
    return p.indexOf("/login") === 0 || p.indexOf("/logout") === 0 || p.indexOf("/signup") === 0;
  }
  function fileInput(){
    var list = document.querySelectorAll('input[type="file"]');
    for(var i = 0; i < list.length; i++){
      var acc = (list[i].getAttribute("accept") || "").toLowerCase();
      if(acc && acc.indexOf("image") >= 0 && acc.indexOf("pdf") < 0 && acc.indexOf("*") < 0 && acc.indexOf(".zip") < 0) continue; // только картинки — не годится
      return list[i];
    }
    return list.length ? list[0] : null;
  }
  // Основной способ — поле выбора файла (ждём его долго); запасные — только если вложения нет совсем: каждый прикрепил бы файл ещё раз
  async function attach(file, name, before){
    var dt = new DataTransfer();
    dt.items.add(file);
    var seen = function(){ return countOcc(name) > before; };
    var inp = fileInput();
    if(inp){
      try{
        inp.files = dt.files;
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        inp.dispatchEvent(new Event("change", { bubbles: true }));
      }catch(e){}
      if(await waitFor(seen, 20000, 400)) return true;
    }
    if(seen()) return true;
    var target = composerRoot();
    try{
      ["dragenter", "dragover", "drop"].forEach(function(t){
        target.dispatchEvent(new DragEvent(t, { dataTransfer: dt, bubbles: true, cancelable: true }));
      });
    }catch(e){}
    if(await waitFor(seen, 12000, 400)) return true;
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
  // загрузка закончена: полосы прогресса нет 1,5 с подряд (но не раньше чем через 2,5 с)
  async function waitUploaded(ms){
    var start = Date.now(), calm = 0;
    while(Date.now() - start < ms){
      var busy = composerRoot().querySelector('[role="progressbar"], [aria-busy="true"], progress');
      if(busy) calm = 0; else calm += 400;
      if(calm >= 1500 && Date.now() - start >= 2500) return true;
      await sleep(400);
    }
    return false;
  }

  window.__ltAttachStart = async function(cfg){
    if(running) return;
    running = true;
    st = { state: "working", msg: "" };
    try{
      if(loginPage()) throw new Error("сначала войдите в Claude");
      if(!buf || off !== buf.length) throw new Error("архив не дошёл до страницы");
      var name = (cfg && cfg.name) || "repo.zip";
      if(!(await waitFor(composer, 30000, 400))) throw new Error("не нашёл поле ввода сообщения");
      var before = countOcc(name);
      var file = new File([buf], name, { type: "application/zip" });
      if(!(await attach(file, name, before))) throw new Error("архив не прикрепился");
      await waitUploaded(90000);
      st = { state: "done", msg: "" };
    }catch(e){
      st = { state: "error", msg: String((e && e.message) || e) + " (" + diag() + ")" };
    }
    buf = null; off = 0;
    running = false;
  };
})();
