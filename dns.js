// dns.js — вкладка «DNS» (set2s_24), только Windows: свои адреса NextDNS и DNS по HTTPS. Версия: 1.0 (25.12)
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
      if(t === "Применяю…" && el("dnsMsg")) setTimeout(poll, 700);
    }, function(e){ say(e.message); });
  }
  function run(method, args){
    window.LifeTrackerWin.call(method, args).then(poll, function(e){ say(e.message); });
  }
  function render(){
    var c = el("settingsTabContent");
    if(!c) return;
    c.innerHTML = '<div style="padding:16px;max-width:520px"><h3>DNS</h3>' + FIELDS.map(function(f){
        return '<label style="display:block;margin:10px 0">' + f[1] +
          '<input type="text" id="dns_' + f[0] + '" spellcheck="false" autocomplete="off" style="display:block;width:100%;box-sizing:border-box;padding:8px;margin-top:4px"></label>';
      }).join("") +
      '<p><button type="button" id="dnsApply">Применить</button> <button type="button" id="dnsReset">Вернуть автоматически</button> <button type="button" id="dnsTest">Проверить</button></p>' +
      '<p id="dnsMsg"></p></div>';
    var v = load();
    FIELDS.forEach(function(f){ el("dns_" + f[0]).value = v[f[0]] || ""; });
    el("dnsApply").onclick = function(){
      var d = {};
      FIELDS.forEach(function(f){ d[f[0]] = el("dns_" + f[0]).value.trim(); });
      try{ localStorage.setItem(KEY, JSON.stringify(d)); }catch(e){}
      run("dnsApply", [d]);
    };
    el("dnsReset").onclick = function(){ run("dnsReset", []); };
    el("dnsTest").onclick = function(){ window.LifeTrackerWin.call("openExternal", ["https://test.nextdns.io"]).catch(function(){}); };
  }
  window.DnsTab = { render: render };
})();
