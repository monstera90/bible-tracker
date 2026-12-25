// dns.js — вкладка «DNS» (set2s_24), только Windows: свои адреса NextDNS и DNS по HTTPS. Версия: 1.2 (25.12)
// 1.2: раздел «Заблокированные адреса» — список adblock.txt. Нужна новая сборка Windows-программы. Откат: dns.js 1.1.
(function(){
  if(!window.LifeTrackerWin){
    var s = document.createElement("style");
    s.textContent = "#settingsTabSet2Btn24{display:none !important}";
    document.head.appendChild(s);
    return;
  }
  var KEY = "ltDns_v1";
  var FIELDS = [["v4a","IPv4: предпочтительный DNS"],["v4b","IPv4: дополнительный DNS"],["v6a","IPv6: предпочтительный DNS"],
    ["v6b","IPv6: дополнительный DNS"],["doh","Шаблон DNS по HTTPS"]];
  function load(){ try{ return JSON.parse(localStorage.getItem(KEY)) || {}; }catch(e){ return {}; } }
  function el(id){ return document.getElementById(id); }
  function say(t){ var m = el("dnsMsg"); if(m) m.textContent = t; }
  function poll(){
    window.LifeTrackerWin.call("dnsState").then(function(t){
      say(t);
      if(t === "Подождите…" && el("dnsMsg")) setTimeout(poll, 700);
    }, function(e){ say(e.message); });
  }
  function run(method, args){
    window.LifeTrackerWin.call(method, args).then(poll, function(e){ say(e.message); });
  }
  // Список заблокированных доменов для вкладок-сайтов (windows/src/adblock.rs).
  function renderBlockList(){
    var box = el("adblockText"), btn = el("adblockSave"), msg = el("adblockMsg");
    window.LifeTrackerWin.call("adblockGet").then(function(t){
      box.value = t; box.disabled = false; btn.disabled = false;
    }, function(){ msg.textContent = "Чтобы редактировать список, обновите программу для Windows."; });
    btn.onclick = function(){
      window.LifeTrackerWin.call("adblockSave", [box.value]).then(function(){
        msg.textContent = "Сохранено. Чтобы список начал действовать, выйдите из программы через значок в трее и запустите её снова.";
      }, function(e){ msg.textContent = e.message; });
    };
  }
  function render(){
    var c = el("settingsTabContent");
    if(!c) return;
    c.innerHTML = '<div style="padding:16px;max-width:520px"><h3>DNS</h3>' + FIELDS.map(function(f){
        return '<label style="display:block;margin:10px 0">' + f[1] +
          '<input type="text" id="dns_' + f[0] + '" spellcheck="false" autocomplete="off" style="display:block;width:100%;box-sizing:border-box;padding:8px;margin-top:4px"></label>';
      }).join("") +
      '<p><button type="button" id="dnsApply">Применить</button> <button type="button" id="dnsReset">Вернуть автоматически</button> <button type="button" id="dnsTest">Проверить</button></p>' +
      '<p id="dnsMsg" style="white-space:pre-wrap;word-break:break-all;user-select:text"></p>' +
      '<h3 style="margin-top:28px">Заблокированные адреса</h3>' +
      '<p>По одному адресу в строке, поддомены блокируются вместе с ним. Действует на вкладках-сайтах.</p>' +
      '<textarea id="adblockText" rows="10" spellcheck="false" autocomplete="off" disabled style="display:block;width:100%;box-sizing:border-box;padding:8px;resize:vertical"></textarea>' +
      '<p><button type="button" id="adblockSave" disabled>Сохранить список</button></p>' +
      '<p id="adblockMsg" style="white-space:pre-wrap"></p></div>';
    var v = load();
    FIELDS.forEach(function(f){ el("dns_" + f[0]).value = v[f[0]] || ""; });
    el("dnsApply").onclick = function(){
      var d = {};
      FIELDS.forEach(function(f){ d[f[0]] = el("dns_" + f[0]).value.trim(); });
      try{ localStorage.setItem(KEY, JSON.stringify(d)); }catch(e){}
      run("dnsApply", [d]);
    };
    el("dnsReset").onclick = function(){ run("dnsReset", []); };
    el("dnsTest").onclick = function(){ run("dnsTest", []); };
    renderBlockList();
  }
  window.DnsTab = { render: render };
})();
