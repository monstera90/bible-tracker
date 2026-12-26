// leantab.js — вкладка «Lean» (set2s_25). Версия: 1.0 (26.12)
// Код проверяется на сервере live.lean-lang.org (lean4web): WebSocket + протокол LSP. Нужен интернет.
(function(){
  var HOST = "wss://live.lean-lang.org/websocket/";
  var KEY = "ltLeanCode_v1", PKEY = "ltLeanProject_v1";
  var EXAMPLE = [
    "inductive Choice | one | two", "  deriving DecidableEq", "open Choice", "",
    "def payoff : Choice → Choice → Nat", "  | one, one => 1000000", "  | one, two => 0", "  | two, one => 1001000", "  | two, two => 1000", "",
    "def other : Choice → Choice", "  | one => two", "  | two => one", "",
    "def evidential (p : Nat) (c : Choice) : Nat :=", "  p * payoff c c + (10000 - p) * payoff c (other c)", "",
    "theorem one_better (p : Nat) (h₁ : 5005 < p) (h₂ : p ≤ 10000) :", "    evidential p one > evidential p two := by",
    "  simp only [evidential, other, payoff]", "  omega", "",
    "def causal (q : Nat) (c : Choice) : Nat :=", "  q * payoff c one + (10000 - q) * payoff c two", "",
    "theorem two_better (q : Nat) (h : q ≤ 10000) :", "    causal q two > causal q one := by",
    "  simp only [causal, payoff]", "  omega", "",
    "theorem can_escape (pred : Choice) : ∃ c : Choice, c ≠ pred := by", "  cases pred",
    "  · exact ⟨two, by decide⟩", "  · exact ⟨one, by decide⟩", "",
    "#eval evidential 9900 one", "#eval evidential 9900 two", ""].join("\n");
  var ws = null, timer = 0, status = "", messages = [];

  function el(id){ return document.getElementById(id); }
  function get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function set(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }

  function paint(){
    var out = el("leanOut");
    if(!out) return;
    el("leanStatus").textContent = status;
    el("leanRun").textContent = ws ? "Остановить" : "Запустить";
    out.textContent = "";
    messages.forEach(function(d){
      var box = document.createElement("div");
      var color = d.severity === 1 ? "var(--danger)" : d.severity === 2 ? "var(--warn)" : "var(--xp-green)";
      box.style.cssText = "border-left:4px solid " + color + ";padding:4px 8px;margin:8px 0;white-space:pre-wrap;overflow-wrap:anywhere;font:13px monospace;user-select:text;cursor:pointer";
      var line = d.range.start.line, col = d.range.start.character;
      box.textContent = "Строка " + (line + 1) + ":" + (col + 1) + "\n" + d.message;
      box.onclick = function(){ jump(line, col); };
      out.appendChild(box);
    });
  }

  function jump(line, col){
    var t = el("leanCode"), lines = t.value.split("\n"), pos = col;
    for(var i = 0; i < line && i < lines.length; i++) pos += lines[i].length + 1;
    t.focus();
    t.setSelectionRange(pos, pos);
    t.scrollTop = Math.max(0, (line - 3) * 20);
  }

  function stop(text){
    clearTimeout(timer);
    var s = ws;
    ws = null;
    if(s){ s.onopen = s.onmessage = s.onclose = s.onerror = null; try{ s.close(); }catch(e){} }
    status = text;
    paint();
  }

  function run(){
    if(ws) return stop("Остановлено.");
    var code = el("leanCode").value;
    if(!code.trim()){ status = "Вставьте код."; return paint(); }
    var project = el("leanProject").value;
    var uri = "file:///" + project + "/" + project + ".lean";
    messages = [];
    var s;
    try{ s = new WebSocket(HOST + project); }catch(e){ return stop("Не удалось подключиться."); }
    ws = s;
    status = "Подключение…";
    paint();
    timer = setTimeout(function(){ stop("Сервер не ответил за 3 минуты."); }, 180000);
    function send(m){ m.jsonrpc = "2.0"; s.send(JSON.stringify(m)); }
    s.onopen = function(){
      send({ id: 1, method: "initialize", params: { processId: null, rootUri: "file:///" + project, capabilities: {}, initializationOptions: { hasWidgets: false } } });
    };
    s.onmessage = function(ev){
      var m = JSON.parse(ev.data);
      if(m.method === "textDocument/publishDiagnostics"){
        if(m.params.uri !== uri) return;
        messages = m.params.diagnostics.slice().sort(function(a, b){ return a.range.start.line - b.range.start.line; });
        paint();
      } else if(m.method && m.id !== undefined){
        send({ id: m.id, result: null }); // запросы сервера к клиенту
      } else if(m.id === 1){
        if(m.error) return stop("Ошибка сервера: " + m.error.message);
        send({ method: "initialized", params: {} });
        send({ method: "textDocument/didOpen", params: { textDocument: { uri: uri, languageId: "lean4", version: 1, text: code }, dependencyBuildMode: "never" } });
        send({ id: 2, method: "textDocument/waitForDiagnostics", params: { uri: uri, version: 1 } });
        status = "Lean проверяет код…";
        paint();
      } else if(m.id === 2){
        if(m.error) return stop("Ошибка сервера: " + m.error.message);
        // последние сообщения могут прийти чуть позже ответа
        setTimeout(function(){
          if(ws !== s) return;
          var errors = messages.filter(function(d){ return d.severity === 1; }).length;
          stop(errors ? "Ошибок: " + errors : "Проверено, ошибок нет.");
        }, 500);
      }
    };
    s.onerror = function(){ stop("Нет связи с сервером. Проверьте интернет."); };
    s.onclose = function(){ stop("Сервер закрыл соединение."); };
  }

  function render(){
    var c = el("settingsTabContent");
    if(!c) return;
    var btn = ' type="button" style="padding:8px 14px"';
    c.innerHTML = '<div style="padding:12px;display:flex;flex-direction:column;gap:8px">' +
      '<h3 style="margin:0">Lean 4</h3>' +
      '<textarea id="leanCode" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" placeholder="Вставьте код Lean" style="width:100%;box-sizing:border-box;height:45vh;font:13px/20px monospace;padding:8px;color:var(--ink);background:var(--parchment);border:1px solid var(--wood);border-radius:8px;resize:vertical"></textarea>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px"><button id="leanRun"' + btn + '></button>' +
      '<select id="leanProject" title="Библиотека"><option value="Stable">Без библиотек</option><option value="MathlibDemo">С Mathlib</option></select>' +
      '<button id="leanExample"' + btn + '>Пример: Ньюком</button><button id="leanClear"' + btn + '>Очистить</button></div>' +
      '<div id="leanStatus" role="status"></div><div id="leanOut"></div></div>';
    var t = el("leanCode"), p = el("leanProject");
    t.value = get(KEY) || "";
    p.value = get(PKEY) || "Stable";
    function replace(v){
      if(t.value.trim() && t.value !== EXAMPLE && !this.dataset.sure){ this.dataset.sure = "1"; this.textContent = "Стереть код?"; return; }
      this.textContent = this.id === "leanClear" ? "Очистить" : "Пример: Ньюком";
      delete this.dataset.sure;
      stop("");
      messages = [];
      t.value = v;
      set(KEY, v);
      paint();
    }
    t.oninput = function(){ set(KEY, t.value); };
    p.onchange = function(){ set(PKEY, p.value); };
    el("leanRun").onclick = run;
    el("leanExample").onclick = function(){ replace.call(this, EXAMPLE); };
    el("leanClear").onclick = function(){ replace.call(this, ""); };
    paint();
  }
  window.LeanTab = { render: render };
})();
