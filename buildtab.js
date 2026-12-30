// buildtab.js — вкладка «Сборка» (set2s_27), только Windows: локальная сборка APK и клиента. Версия: 1.0 (30.12)
(function(){
  if(!window.LifeTrackerWin){
    var s = document.createElement("style");
    s.textContent = "#settingsTabSet2Btn27{display:none !important}";
    document.head.appendChild(s);
    return;
  }
  var KEY = "ltBuild_v1";
  var PARTS = [["git","Git","≈40 МБ"],["python","Python","≈12 МБ"],["jdk","JDK 17 (ARM64)","≈180 МБ"],["gradle","Gradle 9.6.0","≈140 МБ"],
    ["sdk","Android SDK","≈300 МБ"],["msvc","Microsoft Build Tools","≈2–3 ГБ"],["rust","Rust","≈300 МБ"],
    ["source","Исходники (или обновить)","≈20 МБ"],["libs","Библиотеки Gradle и Rust","≈0,5–1 ГБ"]];
  var FIELDS = [["repo","Репозиторий (владелец/имя)","text"],["build","Номер сборки (больше последнего на GitHub)","number"],
    ["keystore","Полный путь к файлу ключа (.p12)","text"],["alias","Алиас ключа","text"],["password","Пароль ключа (не сохраняется)","password"],
    ["message","Сообщение коммита","text"]];
  var timer = 0;
  function el(id){ return document.getElementById("lb_" + id); }
  function btn(act, text){ return '<button type="button" data-act="' + act + '">' + text + '</button> '; }
  function values(){
    var v = {};
    FIELDS.forEach(function(f){ v[f[0]] = el(f[0]).value; });
    return v;
  }
  function save(){
    var v = values();
    delete v.password; delete v.message;
    try{ localStorage.setItem(KEY, JSON.stringify(v)); }catch(e){}
  }
  function say(t){ if(el("msg")) el("msg").textContent = t; }
  function poll(){
    clearTimeout(timer);
    if(!el("log")) return;
    window.LifeTrackerWin.call("buildState").then(function(r){
      if(!el("log")) return;
      el("log").textContent = r.log;
      el("log").scrollTop = el("log").scrollHeight;
      say(r.running ? "Выполняется…" : "");
      PARTS.forEach(function(p){ el("ok_" + p[0]).textContent = r.done.indexOf(p[0]) >= 0 ? "✓" : ""; });
      if(r.running) timer = setTimeout(poll, 1500);
    }, function(){ say("Обновите программу для Windows."); });
  }
  function run(act){
    if(act === "stop"){ window.LifeTrackerWin.call("buildStop").then(poll, function(e){ say(e.message); }); return; }
    if(act === "commit" && el("message").value.trim() === ""){ say("Напишите сообщение коммита."); return; }
    save();
    window.LifeTrackerWin.call("buildRun", [act, values()]).then(poll, function(e){ say(e.message); });
  }
  function render(){
    var c = document.getElementById("settingsTabContent");
    if(!c) return;
    c.innerHTML = '<div style="padding:16px;max-width:560px"><h3>Компоненты</h3>' +
      PARTS.map(function(p){
        return '<p style="display:flex;gap:8px;align-items:center;margin:8px 0"><span style="flex:1">' + p[1] + ' (' + p[2] + ') <b id="lb_ok_' + p[0] + '"></b></span>' + btn(p[0], "Скачать") + '</p>';
      }).join("") +
      '<h3>Сборка</h3>' + FIELDS.map(function(f){
        return '<label style="display:block;margin:10px 0">' + f[1] + '<input id="lb_' + f[0] + '" type="' + f[2] +
          '" spellcheck="false" autocomplete="off" style="display:block;width:100%;box-sizing:border-box;padding:8px;margin-top:4px"></label>';
      }).join("") +
      '<p>' + btn("apk", "Собрать APK") + btn("win", "Собрать Windows") + btn("stop", "Остановить") + btn("open", "Открыть папку") + '</p>' +
      '<p>' + btn("commit", "Закоммитить на GitHub") + '</p><p id="lb_msg"></p>' +
      '<pre id="lb_log" style="max-height:320px;overflow:auto;white-space:pre-wrap;word-break:break-all;user-select:text"></pre></div>';
    var v = {};
    try{ v = JSON.parse(localStorage.getItem(KEY)) || {}; }catch(e){}
    FIELDS.forEach(function(f){ el(f[0]).value = v[f[0]] || ""; });
    Array.prototype.forEach.call(c.querySelectorAll("[data-act]"), function(b){
      b.onclick = function(){ run(b.getAttribute("data-act")); };
    });
    poll();
  }
  window.BuildTab = { render: render };
})();
