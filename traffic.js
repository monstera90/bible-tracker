// traffic.js — вкладка «Трафик» (set2s_22). Версия: 1.0 (22.12)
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
          row("Всего", mb(x.total)) + row("из них в фоне", mb(x.back)) +
          row("Архивы репозитория, скачано (по любой сети)", mb(x.repo)) +
          row("Они же, загрузка в Claude (оценка)", mb(x.repo)) +
          x.hours.map(function(h){ return row("с " + new Date(h[0]).getHours() + ":00", mb(h[1])); }).join("");
      }).join(""));
    }
    if(w){
      return w.call("getTraffic").then(function(n){
        show(row("Скачано файлами с запуска (репозиторий, обновления)", mb(n)) + "<p>Расход вкладок Claude, сайтов и облака на Windows пока не измеряется.</p>");
      }, function(){ show("<p>Нужна новая сборка программы.</p>"); });
    }
    show("<p>Нужна новая версия приложения.</p>");
  }
  window.TrafficTab = { render: render };
})();
