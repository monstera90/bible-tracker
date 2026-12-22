// traffic.js — вкладка «Трафик» (set2s_22). Версия: 1.1 (22.12)
(function(){
  function mb(n){ return (n / 1048576).toFixed(1) + " МБ"; }
  function row(a, b){ return '<div style="display:flex;justify-content:space-between;gap:12px;padding:4px 0"><span>' + a + '</span><b>' + b + '</b></div>'; }
  function show(h){
    var c = document.getElementById("settingsTabContent");
    if(!c) return;
    c.innerHTML = '<div style="padding:16px"><h3>Трафик</h3>' + h + '<button type="button" id="trafficRefresh">Обновить</button></div>';
    document.getElementById("trafficRefresh").onclick = render;
  }
  function render(){
    var a = window.LifeTrackerNative, w = window.LifeTrackerWin;
    if(a && a.trafficGet){
      var d = JSON.parse(a.trafficGet());
      if(d.error) return show("<p>Система не отдала статистику.</p>");
      return show(d.days.map(function(x, i){
        return "<h4>" + (i ? "Вчера" : "Сегодня") + ", мобильный интернет</h4>" +
          row("Всего", mb(x.total)) + (x.back < 0 ? "" : row("из них в фоне", mb(x.back))) +
          row("Архивы репозитория, скачано (по любой сети)", mb(x.repo)) +
          row("Они же, загрузка в Claude (оценка)", mb(x.repo)) +
          x.hours.map(function(h){ return row("с " + new Date(h[0]).getHours() + ":00", mb(h[1])); }).join("");
      }).join(""));
    }
    if(w){
      return w.call("getTraffic").then(function(list){
        var out = "", day = new Date(); day.setHours(0,0,0,0);
        for(var i = 0; i < 2; i++){
          var to = new Date(day); to.setDate(to.getDate() + 1);
          var total = 0, cats = {}, hours = {};
          list.forEach(function(r){
            if(r[0] < +day || r[0] >= +to) return;
            total += r[2]; cats[r[1]] = (cats[r[1]] || 0) + r[2]; hours[r[0]] = (hours[r[0]] || 0) + r[2];
          });
          out += "<h4>" + (i ? "Вчера" : "Сегодня") + ", LifeTracker (любая сеть)</h4>" + row("Всего", mb(total)) +
            Object.keys(cats).map(function(k){ return row(k, mb(cats[k])); }).join("") +
            Object.keys(hours).sort().map(function(h){ return row("с " + new Date(+h).getHours() + ":00", mb(hours[h])); }).join("");
          day.setDate(day.getDate() - 1);
        }
        show(out + "<p>Подсчёт приблизительный: только полученное, без выгрузки (в том числе архивов в Claude) и незавершённых потоков.</p>");
      }, function(){ show("<p>Нужна новая сборка программы.</p>"); });
    }
    show("<p>Нужна новая версия приложения.</p>");
  }
  window.TrafficTab = { render: render };
})();
