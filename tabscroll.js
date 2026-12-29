/* ===========================================================================
   tabscroll.js
   Версия: 2.2 (29.12) — боковой ряд оставляет наверху место под значки заряда и звука (смартфон, `window.LtBatteryDock.reserve()`) и пустое место под ними; `TabScroll.refresh`, `TabScroll.fullTop`. Откат: tabscroll.js 2.1.
   Версия: 2.1 (29.12) — быстрая прокрутка бокового ряда: не пропадают вкладки. Допуск «1px» из `pageStops` применялся и к боковому ряду, где счёт идёт в местах: при одном лишнем месте остановка «0» выпадала (нижней вкладки не было видно), при лишних местах `k·cap+1` пропускалось одно место в середине. Допуск теперь свой для каждого ряда. Откат: tabscroll.js 2.0.
   Версия: 2.0 (28.12) — быстрая прокрутка (галочки на «Дополнительных возможностях», `deps.fast("bottom"|"side")`): ряд листается страницами без анимации, один жест (свайп, перетаскивание мышью, щелчок колеса) — одна страница; остановки считаются от домашнего края, поэтому обратно проходятся те же положения. Откат: tabscroll.js 1.3.
   Версия: 1.3 (07.12) — нижний ряд («Интернет», «Инструменты» и др. стоят в нём как язычки): уходящие за край язычки исчезают так же, как у боковых рядов, — не обрезаются, а сжимаются к краю окна (заливка и тень гаснут, вокруг значка остаётся ореол цвета фона); входящие растут от края. После жеста листания ряд докручивается до ближайшего язычка (200 мс), чтобы сжатого язычка не оставалось в покое. Нажатие на язычок ряд больше не листает. Ряд листается обычной прокруткой (modals.css `lt-gear-scroll`, my.js `updateGearRowScroll`), здесь — только вид краёв и докрутка: `gearUpdate()`. Откат: tabscroll.js 1.2.
   Версия: 1.2 (02.12) — запас прокрутки «вниз до середины»: когда ряд листается, его можно прокрутить дальше последней вкладки (у «Интернет» — кнопки «+»), пока она не опустится до середины видимой части; над ней остаются пустые невидимые места (заглушки) на всю длину запаса — там можно оставлять пустые места между вкладками при перестановке (`canGrow()`, tabreorder.js 2.2). Заплатка угла следует за верхней вкладкой (`viewTop()` учитывает запас, `deps.onView`). Откат: tabscroll.js 1.1.
   Версия: 1.1 (01.12) — (1) в ряд помещается на одну вкладку больше: раньше сверху резервировалось место под закругление угла окна (14px), из-за чего вкладка,
   которой хватало места, пряталась, а над рядом оставалась пустота; теперь верхняя вкладка может стоять вплотную к верхней кромке окна, а угол, как и до листания,
   закрывает заплатка. (2) Листание включено для всех боковых рядов набора 1: «Интернет», «Инструменты», «Задачи и активности», «Настройки и статистика»
   (см. `row()` в my.js). Откат: tabscroll.js 1.0.
   Версия: 1.0 (30.11) — листание боковых вкладок: если вкладок ряда больше, чем помещается между низом окна и верхней кромкой окна, ряд листается
   пальцем (мышью, колесом). Включалось для ряда «Интернет»; другие ряды подключаются строкой в `row()` (my.js, `TabScroll.init`).

   КАК ЭТО РАБОТАЕТ.
   Место. Вкладки стоят в #settingsTabs снизу вверх (flex-direction:column-reverse, прибит к низу окна). Нижняя вкладка — от самого низа окна, как и раньше; верхняя
   не должна выходить за верхнюю кромку окна (закруглённый угол под ней прикрывает заплатка). Отсюда
   ёмкость ряда: cap = floor((высота от низа до верха окна + зазор) / (длина вкладки + зазор)); длина вкладки зависит от настройки «Размер язычков»
   (--tab-len), поэтому ёмкость считается заново при каждом пересчёте геометрии окна. Пустые места (`.settings-tab-spacer`, `.settings-tab-gap`) тоже занимают
   место и листаются как обычные вкладки. Помещаются все (мест ≤ cap) — прокрутки нет, ряд выглядит как раньше.
   Прокрутка. Положение `s` — в местах (дробное во время жеста): 0 — первая вкладка внизу, s = мест − cap — последняя вкладка на самом верху. Весь ряд едет
   целиком (transform самого #settingsTabs), поэтому код перестановки (tabreorder.js) продолжает считать в координатах контейнера. Вкладки за пределами окна
   скрыты (класс `lt-ts-off`: visibility:hidden). Края — «вдаль»: вкладка, уходящая вниз, сжимается к нижней кромке, а входящая сверху растёт от верхней кромки
   (ни одна из них не заходит ни на закругление, ни ниже окна); у обеих по ходу движения пропадает/появляется заливка и тень вкладки, а вокруг значка, пока
   вкладки нет, виден ореол цвета её фона (радиальная заливка на самой кнопке).
   Остановка. Отпустили палец — прокрутка сама докручивается до ближайшего целого места (200 мс); промежуточное положение на экране не остаётся.
   Жесты: палец (touch) и мышь — перетаскивание по колонке вкладок, в том числе от пустого места; колесо мыши. Сдвиг до 8px — это ещё нажатие (вкладка
   открывается); после прокрутки нажатие, которым закончился жест, гасится. Долгое нажатие/перетаскивание вкладки (перестановка, tabreorder.js) не мешает: если
   язычок «поднят», прокрутка не начинается. Вибрации нет.
   Публично: window.TabScroll.{init, update, reveal, viewTop, capacity, bounds, isOn}.
     update() — пересчитать (my.js зовёт из updateSettingsCornerPatchHeight, то есть при любом изменении числа вкладок/размеров окна);
     reveal() — если активная вкладка сменилась и не видна, докрутить до неё (my.js зовёт из applySideActive);
     viewTop() — y верхней кромки самой верхней полной вкладки (для заплатки угла), null — прокрутка выключена;
     canGrow() — прокрутка включена и есть запас вниз до середины; capacity() — сколько мест помещается в ряд (tabreorder.js не создаёт пустое место-подсказку сверх этого числа), null — ряд не подключён;
     bounds() — границы видимой части в координатах контейнера {lo, hi} (tabreorder.js не даёт утащить вкладку за них), null — прокрутка выключена.
   Жесты — touch + мышь + колесо, без pointer events и без options-объекта в addEventListener (старый WebView, Android 5.0).
   Откат: убрать tabscroll.js из index.html/sw.js/tools/www-files.txt и вызовы TabScroll в my.js/tabreorder.js.
   =========================================================================== */
(function(){
  "use strict";

  var HOST_ID = "settingsTabs";
  var BOX_ID = "settingsModalBox";
  var SLOP = 8;             // сдвиг пальца, с которого жест считается прокруткой
  var SNAP_MS = 200;        // докрутка до ближайшего места
  var CLICK_GUARD_MS = 300; // сколько после прокрутки гасим click
  var BODY_FROM = 0.35;     // масштаб, при котором у вкладки уже нет заливки (и выше которого она проявляется)
  var HALO_SOLID = 0.62;    // доля радиуса ореола, залитая сплошным цветом

  var deps = null;
  var host = null;
  var box = null;
  var on = false;           // прокрутка сейчас включена (мест больше, чем помещается)
  var rowName = null;       // имя текущего ряда (deps.row()) или null
  var pos = {};             // ряд -> положение прокрутки (в местах), переживает смену ряда
  var s = 0;                // положение сейчас
  var smax = 0;
var nTotal = 0;           // сколько мест в ряду сейчас (для запаса прокрутки)
var head = 0;             // запас прокрутки: на сколько мест можно прокрутить дальше последней вкладки (до середины видимой части)
var inView = false;       // защита от повторного входа deps.onView
  var cap = 0;              // ёмкость ряда (0 — не измерена)
  var pitch = 0;            // длина вкладки + зазор
  var viewTopY = null;
  var lastActive = null;    // id активной вкладки, до которой уже докручивали
  var anim = null;
  var gesture = null;
  var guardUntil = 0;
  var lastTouchAt = 0;
  var wheelTimer = null;
  var dirty = [];           // вкладки, на которых стоят собственные стили краёв

  // ---- поддержка passive-опции (в старых WebView третий аргумент-объект читается как capture=true) ----
  var passiveOk = false;
  try{
    var o = Object.defineProperty({}, "passive", { get: function(){ passiveOk = true; return false; } });
    window.addEventListener("ts-test", null, o);
    window.removeEventListener("ts-test", null, o);
  }catch(e){}
  function noPassive(){ return passiveOk ? { passive: false } : false; }

  var FAST_SLOP = 16;        // быстрая прокрутка: сдвиг, с которого жест перелистывает страницу
  var WHEEL_QUIET_MS = 150;  // быстрая прокрутка: одна «порция» колеса/тачпада — одна страница

  function isFast(which){ try{ return !!(deps && deps.fast && deps.fast(which)); }catch(e){ return false; } }
  // «страницы»: остановки от домашнего края шагом в видимое число вкладок, последняя — вплотную к другому краю.
  // Они не зависят от направления, поэтому обратный путь проходит те же положения (8+4 туда — 4+8 обратно).
  function pageStops(lo, hi, step, fromHigh, eps){ // eps — допуск в тех же единицах, что lo/hi: полместа у бокового ряда, 1px у нижнего
    var res = [], v;
    if(hi - lo <= eps || !(step > 0)) return [lo];
    if(fromHigh){ for(v = hi; v > lo + eps; v -= step) res.unshift(v); res.unshift(lo); }
    else { for(v = lo; v < hi - eps; v += step) res.push(v); res.push(hi); }
    return res;
  }
  function nearestStop(stops, v){
    var best = stops[0];
    for(var i = 1; i < stops.length; i++) if(Math.abs(stops[i] - v) < Math.abs(best - v)) best = stops[i];
    return best;
  }
  function nextStop(stops, v, dir){
    var i;
    if(dir > 0){ for(i = 0; i < stops.length; i++) if(stops[i] > v + 0.5) return stops[i]; return stops[stops.length - 1]; }
    for(i = stops.length - 1; i >= 0; i--) if(stops[i] < v - 0.5) return stops[i];
    return stops[0];
  }
  function sideStops(){ return pageStops(0, Math.max(0, nTotal - cap), cap, false, 0.5); } // дом бокового ряда — низ
  // положение, в котором вкладка i видна: текущее, если видна, иначе ближайшая страница с ней
  function stopWith(i, cur){
    var stops = sideStops();
    cur = nearestStop(stops, cur);
    if(i >= cur && i <= cur + cap - 1) return cur;
    var fit = stops.filter(function(v){ return i >= v && i <= v + cap - 1; });
    return fit.length ? nearestStop(fit, cur) : cur;
  }

  function byId(id){ return document.getElementById(id); }
  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function now(){ return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function raf(fn){ return (window.requestAnimationFrame || function(f){ return setTimeout(function(){ f(now()); }, 16); })(fn); }
  function caf(id){ if(window.cancelAnimationFrame) window.cancelAnimationFrame(id); else clearTimeout(id); }
  function reorderBusy(){
    try{ return !!(window.TabReorder && window.TabReorder.busy && window.TabReorder.busy()); }catch(e){ return false; }
  }
  // язычок «поднят» долгим нажатием или уже тащится — это жест перестановки, не прокрутка
  function reorderArmed(){
    try{ return !!(window.TabReorder && window.TabReorder.armed && window.TabReorder.armed()); }catch(e){ return false; }
  }
  function shown(el){
    try{ return window.getComputedStyle(el).display !== "none"; }catch(e){ return el.offsetWidth > 0; }
  }
  function slotsOf(){
    var res = [];
    if(!host) return res;
    for(var i = 0; i < host.children.length; i++){
      var ch = host.children[i];
      if(ch.classList && ch.classList.contains("settings-tab") && shown(ch)) res.push(ch);
    }
    return res;
  }

  // ---- стиль ----
  function ensureStyle(){
    if(byId("tabScrollStyle")) return;
    var st = document.createElement("style");
    st.id = "tabScrollStyle";
    st.textContent =
      "#settingsTabs.lt-ts-on{touch-action:none;}" +
      ".settings-tabs-gear.lt-gear-fast{touch-action:none;scroll-behavior:auto;}" +
      ".lt-gear-fast > .settings-tab,#settingsTabs.lt-ts-fast > .settings-tab{transition:none !important;}" +
      "#settingsTabs.lt-ts-on .settings-tab.lt-ts-off{visibility:hidden !important;pointer-events:none !important;}";
    document.head.appendChild(st);
  }

  // ---- геометрия ----
  function measure(list){
    var frame = host.parentNode;
    var fr = frame.getBoundingClientRect();
    var br = box.getBoundingClientRect();
    var cs = window.getComputedStyle(host);
    var gap = parseFloat(cs.rowGap) || parseFloat(cs.gap) || 1;
    var len = list[0].offsetHeight;
    if(!(len > 0) || !(fr.height > 0)) return false;
    var areaTop = br.top; // верхняя вкладка может стоять вплотную к верхней кромке окна: закруглённый угол прикрывает заплатка (updateSettingsCornerPatchHeight), как и до листания
    var avail = fr.bottom - areaTop;
    pitch = len + gap;
    var dock = window.LtBatteryDock ? window.LtBatteryDock.reserve() : 0;
    if(dock > 0) avail -= dock + pitch + gap; // столбик значков и пустое место под ним
    cap = Math.max(1, Math.floor((avail + gap) / pitch + 1e-6));
    viewTopY = fr.bottom - (cap * pitch - gap);
    head = Math.ceil((cap - 1) / 2); // последнее место может опуститься до середины видимой части
    return true;
  }

  // ---- цвета ----
  function parseRgb(c){
    var m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s\/]+([\d.]+%?))?\s*\)$/.exec(String(c || ""));
    if(!m) return null;
    var a = 1;
    if(m[4] != null) a = m[4].slice(-1) === "%" ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return { r: +m[1], g: +m[2], b: +m[3], a: a };
  }
  // настоящий цвет заливки вкладки в её состоянии (обычная, выбранная, подсвеченная…): собственные стили краёв на миг снимаем
  function baseColor(el){
    var prev = el.style.getPropertyValue("background-color");
    var prio = el.style.getPropertyPriority("background-color");
    if(prev) el.style.removeProperty("background-color");
    var c = parseRgb(window.getComputedStyle(el).backgroundColor);
    if(prev) el.style.setProperty("background-color", prev, prio);
    return c;
  }
  function rgba(c, a){ return "rgba(" + c.r + "," + c.g + "," + c.b + "," + a + ")"; }

  // ---- собственные стили краёв ----
  function clearFx(el){
    if(!el.__tsFx) return;
    el.__tsFx = false;
    el.style.removeProperty("transform");
    el.style.removeProperty("transform-origin");
    el.style.removeProperty("background-color");
    el.style.removeProperty("background-image");
    el.style.removeProperty("box-shadow");
    el.style.removeProperty("opacity");
  }
  // k — масштаб (0…1), ty — смещение, origin — точка, к которой вкладка сжимается
  function applyFx(el, k, ty, origin, tx){
    var body = clamp((k - BODY_FROM) / (1 - BODY_FROM), 0, 1);
    var base = baseColor(el);
    el.__tsFx = true;
    el.style.setProperty("transform-origin", origin);
    el.style.setProperty("transform", (tx ? "translate(" + tx + "px," + ty + "px)" : "translateY(" + ty + "px)") + " scale(" + k + ")");
    if(base){
      el.style.setProperty("background-color", rgba(base, base.a * body), "important");
      el.style.setProperty("box-shadow", body >= 1 ? "calc(2px * var(--hand-sign, 1)) 2px 5px rgba(0,0,0,.3)" : "calc(2px * var(--hand-sign, 1)) 2px 5px rgba(0,0,0," + (0.3 * body) + ")", "important");
      var h = 1 - body;       // ореол цвета фона вокруг значка, пока вкладки (заливки) нет
      var solid = Math.round(HALO_SOLID * 100);
      el.style.setProperty("background-image",
        "radial-gradient(circle closest-side at 50% 50%," + rgba(base, h) + " " + solid + "%," + rgba(base, 0) + " 100%)", "important");
    } else {
      el.style.setProperty("opacity", String(clamp(k, 0, 1)));
    }
  }

  // ---- показ ----
  function setOff(el, off){
    var has = el.classList.contains("lt-ts-off");
    if(off && !has) el.classList.add("lt-ts-off");
    else if(!off && has) el.classList.remove("lt-ts-off");
  }
  function render(list){
    if(!on || !list) return;
    var shift = s * pitch;
    var tr = shift ? "translateY(" + shift + "px)" : "";
    if(host.style.transform !== tr) host.style.transform = tr;
    for(var i = 0; i < list.length; i++){
      var el = list[i];
      var p = i - s;
      if(p <= -1 || p >= cap){            // за пределами окна
        setOff(el, true);
        clearFx(el);
      } else if(p < 0){                   // уходит вниз: сжимается к нижней кромке окна
        var t = -p;
        setOff(el, false);
        applyFx(el, 1 - t, p * pitch, "50% 100%");
      } else if(p > cap - 1){             // входит сверху: растёт от верхней кромки области вкладок
        var e = cap - p;
        setOff(el, false);
        applyFx(el, e, pitch * (1 - e), "50% 0%");
      } else {
        setOff(el, false);
        clearFx(el);
      }
    }
    // собственные изменения не должны считаться «показом/скрытием язычков» наблюдателем tabreorder.js дважды в кадр — он и так сглаживает
  }
  function release(){
    if(host){
      host.classList.remove("lt-ts-on");
      host.classList.remove("lt-ts-fast");
      if(host.style.transform) host.style.transform = "";
      for(var i = 0; i < host.children.length; i++){
        var el = host.children[i];
        if(el.classList && el.classList.contains("lt-ts-off")) el.classList.remove("lt-ts-off");
        clearFx(el);
      }
    }
    on = false;
    smax = 0;
    nTotal = 0;
    s = 0;
    viewTopY = null;
    lastOver = 0;
  }
  function turnOff(){
    stopAnim();
    gesture = null;
    if(on || (host && host.classList.contains("lt-ts-on"))) release();
  }

  // на сколько мест верхняя вкладка ниже самого верха видимой части (запас прокрутки)
  function overshoot(){ return (on && nTotal > cap) ? Math.max(0, s - (nTotal - cap)) : 0; }
  var lastOver = 0;
  function notifyView(force){
    var o = overshoot();
    if(!force && o === 0 && lastOver === 0) return;
    lastOver = o;
    if(inView || !deps || !deps.onView) return;
    inView = true;
    try{ deps.onView(); }catch(e){}
    inView = false;
  }
  function setS(v, list){
    s = clamp(v, 0, smax);
    if(rowName) pos[rowName] = s;
    render(list || slotsOf());
    notifyView(false);
  }
  function stopAnim(){ if(anim){ caf(anim.id); anim = null; } }
  function animateTo(target, ms){
    stopAnim();
    target = clamp(Math.round(target), 0, smax);
    if(Math.abs(target - s) < 0.001 || !ms){ setS(target); return; }
    var from = s, t0 = now();
    var a = anim = { id: 0 };
    function step(){
      if(anim !== a) return;
      var k = clamp((now() - t0) / ms, 0, 1);
      var ease = 1 - Math.pow(1 - k, 3);
      if(k >= 1){ anim = null; setS(target); return; }
      setS(from + (target - from) * ease);
      a.id = raf(step);
    }
    a.id = raf(step);
  }

  // ---- пересчёт ----
  function update(){
    if(!deps) return;
    gearUpdate();
    if(reorderBusy()) return; // идёт перестановка: раскладка стоит
    host = host || byId(HOST_ID);
    box = box || byId(BOX_ID);
    if(!host || !box) return;
    var name = null;
    try{ name = (deps.row && deps.row()) || null; }catch(e){ name = null; }
    if(name !== rowName){
      stopAnim();
      if(on) release();
      rowName = name;
      lastActive = null;
    }
    if(!name || host.offsetWidth <= 0){
      cap = 0;
      if(on || host.classList.contains("lt-ts-on")) release();
      return;
    }
    var list = slotsOf();
    if(!list.length || !measure(list)){ cap = 0; if(on) release(); return; }
    if(list.length <= cap){ // помещаются — прокрутка не нужна
      stopAnim();
      if(on || host.classList.contains("lt-ts-on")) release();
      viewTopY = null;
      return;
    }
    ensureStyle();
    on = true;
    host.classList.add("lt-ts-on");
    nTotal = list.length;
    smax = list.length - cap + head;
    var cur = anim || gesture ? s : Math.round(clamp(pos[name] != null ? pos[name] : s, 0, smax));
    var active = null, ai = -1;
    for(var i = 0; i < list.length; i++){ if(list[i].classList.contains("active")){ active = list[i]; ai = i; break; } }
    var activeId = active ? active.id : null;
    var fast = isFast("side");
    host.classList.toggle("lt-ts-fast", fast);
    if(fast){
      stopAnim();
      cur = nearestStop(sideStops(), cur);
      if(!gesture && activeId && activeId !== lastActive) cur = stopWith(ai, cur);
    } else if(!anim && !gesture && activeId && activeId !== lastActive){
      // выбранная вкладка не видна (ряд только что открыли, вкладку выбрали кнопкой/ссылкой) — докручиваем до неё
      if(ai < cur) cur = ai;
      else if(ai > cur + cap - 1) cur = ai - cap + 1;
    }
    lastActive = activeId;
    s = clamp(cur, 0, smax);
    pos[name] = s;
    render(list);
  }

  // выбранная вкладка сменилась (например, ссылка открылась во вкладке «Ссылки», а ряд уже прокручен): докрутить до неё плавно
  function reveal(){
    if(!on || gesture || reorderBusy()) return;
    var list = slotsOf();
    var ai = -1, id = null;
    for(var i = 0; i < list.length; i++){ if(list[i].classList.contains("active")){ ai = i; id = list[i].id; break; } }
    if(ai < 0 || id === lastActive) return;
    lastActive = id;
    if(isFast("side")){ setS(stopWith(ai, s)); return; }
    var target = s;
    var cur = Math.round(s);
    if(ai < cur) target = ai;
    else if(ai > cur + cap - 1) target = ai - cap + 1;
    if(target !== s) animateTo(target, SNAP_MS);
  }

  // ---- жесты ----
  function inColumn(x, y){
    if(!on || !host) return false;
    var hr = host.getBoundingClientRect();
    var br = box.getBoundingClientRect();
    var fr = host.parentNode.getBoundingClientRect();
    return x >= hr.left - 2 && x <= hr.right + 2 && y >= br.top && y <= fr.bottom;
  }
  function begin(x, y, id){
    stopAnim();
    gesture = { sx: x, sy: y, s0: s, active: false, id: id, mouse: id === "mouse" };
  }
  function moveTo(x, y, e){
    var g = gesture;
    if(!g) return;
    if(reorderArmed()){ gesture = null; return; }
    if(g.paged){ if(e && e.cancelable) e.preventDefault(); return; } // быстрая прокрутка: один жест — одна страница
    if(!g.active){
      var dx = x - g.sx, dy = y - g.sy;
      if(Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
      if(Math.abs(dx) > Math.abs(dy)){ gesture = null; return; } // горизонтальный жест — не наш
      if(isFast("side")){
        if(Math.abs(dy) < FAST_SLOP) return;
        g.active = g.paged = true;
        setS(nextStop(sideStops(), s, dy > 0 ? 1 : -1));
        if(e && e.cancelable) e.preventDefault();
        return;
      }
      g.active = true;
      g.sy = y;      // отсчёт — от места, где жест стал прокруткой: без рывка
      g.s0 = s;
    }
    // палец вниз — ряд едет вниз: снизу уходит вкладка, сверху входит следующая
    setS(g.s0 + (y - g.sy) / pitch);
    if(e && e.cancelable) e.preventDefault();
  }
  function end(e){
    var g = gesture;
    gesture = null;
    if(!g || !g.active) return;
    guardUntil = Date.now() + CLICK_GUARD_MS;
    if(e && e.cancelable) e.preventDefault(); // без click и эмуляции мыши
    if(!g.paged) animateTo(s, SNAP_MS);
  }
  function touchById(list, id){
    for(var i = 0; list && i < list.length; i++) if(list[i].identifier === id) return list[i];
    return null;
  }
  function onTouchStart(e){
    lastTouchAt = Date.now();
    if(!on || gesture) return;
    if(e.touches.length !== 1) return;
    var t = e.touches[0];
    if(!inColumn(t.clientX, t.clientY)) return;
    begin(t.clientX, t.clientY, t.identifier);
  }
  function onTouchMove(e){
    if(!gesture || gesture.mouse) return;
    var t = touchById(e.touches, gesture.id) || touchById(e.changedTouches, gesture.id);
    if(!t) return;
    if(e.touches.length > 1){ gesture = null; return; }
    moveTo(t.clientX, t.clientY, e);
  }
  function onTouchEnd(e){
    if(!gesture || gesture.mouse) return;
    end(e);
  }
  function onMouseDown(e){
    if(e.button !== 0 || !on || gesture) return;
    if(Date.now() - lastTouchAt < 800) return; // эмуляция мыши после касания
    if(!inColumn(e.clientX, e.clientY)) return;
    begin(e.clientX, e.clientY, "mouse");
  }
  function onMouseMove(e){ if(gesture && gesture.mouse) moveTo(e.clientX, e.clientY, e); }
  function onMouseUp(e){ if(gesture && gesture.mouse) end(e); }
  function onWheel(e){
    if(!on || !inColumn(e.clientX, e.clientY)) return;
    var dy = e.deltaY;
    if(e.deltaMode === 1) dy *= 16;
    else if(e.deltaMode === 2) dy *= 120;
    if(!dy) return;
    stopAnim();
    if(isFast("side")){
      if(e.cancelable) e.preventDefault();
      if(!wheelTimer) setS(nextStop(sideStops(), s, dy < 0 ? 1 : -1));
      else clearTimeout(wheelTimer);
      wheelTimer = setTimeout(function(){ wheelTimer = null; }, WHEEL_QUIET_MS);
      return;
    }
    // колесо «вниз» листает содержимое вверх: к первым вкладкам; «вверх» — к следующим, скрытым сверху
    setS(s - dy / pitch);
    if(e.cancelable) e.preventDefault();
    if(wheelTimer) clearTimeout(wheelTimer);
    wheelTimer = setTimeout(function(){ wheelTimer = null; if(on && !gesture) animateTo(s, SNAP_MS); }, 140);
  }
  function onClickCapture(e){
    if(Date.now() >= guardUntil) return;
    var t = e.target;
    while(t && t !== host && t !== gear){ t = t.parentNode; }
    if(t){
      e.stopPropagation();
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }

  // ---- нижний ряд (1.3) ----
  // Ряд листается обычной прокруткой (overflow-x, класс lt-gear-scroll ставит my.js). Здесь — вид краёв: язычок, который заходит за край ряда, не обрезается,
  // а остаётся у края и сжимается (масштаб = видимая доля), с той же потерей заливки/тени и ореолом, что у боковых рядов (applyFx); и докрутка до язычка после жеста.
  var GEAR_ID = "settingsTabsGear";
  var gear = null;
  var gearTouch = false;
  var gearAnim = null;
  var gearTimer = null;
  function gearOn(){ return !!(gear && gear.classList.contains("lt-gear-scroll") && gear.offsetWidth > 0); }
  function gearTabs(){
    var res = [];
    if(!gear) return res;
    for(var i = 0; i < gear.children.length; i++){
      var ch = gear.children[i];
      if(ch.classList && ch.classList.contains("settings-tab") && ch.offsetWidth > 0) res.push(ch);
    }
    return res;
  }
  function gearClear(){
    if(!gear) return;
    for(var i = 0; i < gear.children.length; i++){
      var el = gear.children[i];
      if(el.__tsFx) clearFx(el);
    }
  }
  function gearFx(){
    if(!gear) return;
    if(!gearOn() || reorderBusy()){ gearClear(); return; }
    var sl = gear.scrollLeft, W = gear.clientWidth, list = gearTabs();
    for(var i = 0; i < list.length; i++){
      var el = list[i], w = el.offsetWidth;
      var left = el.offsetLeft - sl; // положение язычка от левой кромки ряда (по экрану; transform его не меняет)
      if(left < -0.5){
        var c = -left;
        if(c >= w - 1){ clearFx(el); continue; }
        applyFx(el, (w - c) / w, 0, "0% 0%", c);
      } else if(left + w > W + 0.5){
        var c2 = left + w - W;
        if(c2 >= w - 1){ clearFx(el); continue; }
        applyFx(el, (w - c2) / w, 0, "100% 0%", -c2);
      } else if(el.__tsFx){
        clearFx(el);
      }
    }
  }
  function gearStopAnim(){ if(gearAnim){ caf(gearAnim.id); gearAnim = null; } }
  // быстрая прокрутка нижнего ряда: остановки в scrollLeft; дом — край, на котором ряд открывается (на телефоне — дальний от первой вкладки)
  function gearStops(){
    var list = gearTabs();
    if(!list.length) return [0];
    var lo = Infinity, right = -Infinity, rtl = false, gap = 1;
    for(var i = 0; i < list.length; i++){
      lo = Math.min(lo, list[i].offsetLeft);
      right = Math.max(right, list[i].offsetLeft + list[i].offsetWidth);
    }
    try{
      var cs = window.getComputedStyle(gear);
      rtl = cs.direction === "rtl";
      gap = parseFloat(cs.columnGap) || parseFloat(cs.gap) || 1;
    }catch(e){}
    var pitchW = list[0].offsetWidth + gap, W = gear.clientWidth;
    var perPage = Math.max(1, Math.floor((W + gap) / pitchW + 0.05));
    var fromHigh = !!gear.__gearCapW !== rtl;
    return pageStops(lo, Math.max(lo, right - W), perPage * pitchW, fromHigh, 1);
  }
  function gearPage(dir){
    gear.scrollLeft = nextStop(gearStops(), gear.scrollLeft, dir);
    gearFx();
  }
  function gearAlign(){
    var on2 = gearOn() && isFast("bottom");
    if(gear.classList.contains("lt-gear-fast") !== on2) gear.classList.toggle("lt-gear-fast", on2);
    if(!on2 || reorderBusy()) return;
    gearStopAnim();
    var to = nearestStop(gearStops(), gear.scrollLeft);
    if(Math.abs(to - gear.scrollLeft) >= 1) gear.scrollLeft = to;
  }
  // жесты быстрой прокрутки (палец и мышь): ряд сам не едет, свайп сразу показывает соседнюю страницу
  var swipe = null;
  var gearWheelTimer = null;
  function swipeStart(x, y, mouse){ swipe = (gearOn() && isFast("bottom")) ? { x: x, y: y, mouse: mouse, paged: false } : null; }
  function swipeMove(x, y, e){
    if(!swipe) return;
    if(reorderArmed() || reorderBusy()){ swipe = null; return; }
    var dx = x - swipe.x, dy = y - swipe.y;
    if(!swipe.paged){
      if(Math.abs(dx) < FAST_SLOP || Math.abs(dx) < Math.abs(dy)) return;
      swipe.paged = true;
      gearPage(dx > 0 ? -1 : 1); // палец вправо — показываются вкладки слева
    }
    if(e.cancelable) e.preventDefault();
  }
  function swipeEnd(e){
    if(swipe && swipe.paged){
      guardUntil = Date.now() + CLICK_GUARD_MS;
      if(e.cancelable) e.preventDefault();
    }
    swipe = null;
  }
  function initGearFast(){
    gear.addEventListener("touchstart", function(e){
      lastTouchAt = Date.now();
      if(e.touches.length === 1) swipeStart(e.touches[0].clientX, e.touches[0].clientY, false);
      else swipe = null;
    }, true);
    gear.addEventListener("touchmove", function(e){ if(swipe && !swipe.mouse && e.touches.length === 1) swipeMove(e.touches[0].clientX, e.touches[0].clientY, e); }, noPassive());
    gear.addEventListener("touchend", function(e){ if(swipe && !swipe.mouse) swipeEnd(e); }, noPassive());
    gear.addEventListener("touchcancel", function(){ swipe = null; }, true);
    gear.addEventListener("mousedown", function(e){
      if(e.button === 0 && Date.now() - lastTouchAt >= 800) swipeStart(e.clientX, e.clientY, true);
    }, true);
    document.addEventListener("mousemove", function(e){ if(swipe && swipe.mouse) swipeMove(e.clientX, e.clientY, e); }, true);
    document.addEventListener("mouseup", function(e){ if(swipe && swipe.mouse) swipeEnd(e); }, true);
    gear.addEventListener("wheel", function(e){
      if(!gearOn() || !isFast("bottom")) return;
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if(!d) return;
      if(e.cancelable) e.preventDefault();
      if(!gearWheelTimer) gearPage(d > 0 ? 1 : -1);
      else clearTimeout(gearWheelTimer);
      gearWheelTimer = setTimeout(function(){ gearWheelTimer = null; }, WHEEL_QUIET_MS);
    }, noPassive());
  }
  function gearSnap(){
    gearTimer = null;
    if(!gearOn() || gearTouch || gearAnim || reorderBusy()) return;
    if(isFast("bottom")){ gearAlign(); gearFx(); return; }
    var sl = gear.scrollLeft, list = gearTabs(), best = null;
    for(var i = 0; i < list.length; i++){
      var left = list[i].offsetLeft - sl;
      if(best === null || Math.abs(left) < Math.abs(best)) best = left;
    }
    if(best === null || Math.abs(best) < 0.5) return;
    var from = sl, target = sl + best, t0 = now();
    var a = gearAnim = { id: 0 };
    function step(){
      if(gearAnim !== a) return;
      var k = clamp((now() - t0) / SNAP_MS, 0, 1);
      var ease = 1 - Math.pow(1 - k, 3);
      gear.scrollLeft = from + (target - from) * ease;
      if(k >= 1){ gearAnim = null; gearFx(); return; }
      a.id = raf(step);
    }
    a.id = raf(step);
  }
  function onGearScroll(){
    gearFx();
    if(gearTouch || gearAnim) return;
    if(gearTimer) clearTimeout(gearTimer);
    gearTimer = setTimeout(gearSnap, 140); // прокрутка (в т.ч. по инерции) утихла — докручиваем до ближайшего язычка; без прокрутки (просто нажатие) ряд не двигается
  }
  function gearUpdate(){
    if(!gear) gear = byId(GEAR_ID);
    if(!gear) return;
    ensureStyle();
    gearAlign();
    gearFx();
  }
  function initGear(){
    gear = byId(GEAR_ID);
    if(!gear) return;
    gear.addEventListener("scroll", onGearScroll);
    gear.addEventListener("touchstart", function(){ gearTouch = true; gearStopAnim(); if(gearTimer){ clearTimeout(gearTimer); gearTimer = null; } }, true);
    var up = function(){ gearTouch = false; };
    gear.addEventListener("touchend", up, true);
    gear.addEventListener("touchcancel", up, true);
    initGearFast();
    gearUpdate();
  }

  function init(d){
    if(deps) return;
    deps = d || {};
    try{ initGear(); }catch(e){}
    host = byId(HOST_ID);
    box = byId(BOX_ID);
    if(!host || !box) return;
    document.addEventListener("touchstart", onTouchStart, true);
    document.addEventListener("touchmove", onTouchMove, noPassive());
    document.addEventListener("touchend", onTouchEnd, noPassive());
    document.addEventListener("touchcancel", onTouchEnd, noPassive());
    document.addEventListener("mousedown", onMouseDown, true);
    document.addEventListener("mousemove", onMouseMove, true);
    document.addEventListener("mouseup", onMouseUp, true);
    document.addEventListener("wheel", onWheel, noPassive());
    document.addEventListener("click", onClickCapture, true);
    update();
  }

  window.TabScroll = {
    init: init,
    update: update,
    reveal: reveal,
    refresh: function(){ update(); notifyView(true); }, // изменилось место под значки над рядом
    fullTop: function(){ return on && host && host.offsetWidth > 0 ? viewTopY : null; }, // верх листаемого ряда без запаса прокрутки
    isOn: function(){ return on; },
    gearUpdate: gearUpdate, // нижний ряд: пересчитать вид краёв (my.js зовёт из updateGearRowScroll)
    viewTop: function(){ return on && viewTopY !== null ? viewTopY + overshoot() * pitch : null; },
    capacity: function(){ return rowName && cap > 0 ? cap : null; },
    canGrow: function(){ return !!(on && head > 0); }, // ряд листается и есть запас прокрутки: у открытого края можно оставлять новые пустые места
    bounds: function(){
      if(!on || !host) return null;
      var list = slotsOf();
      var a = Math.round(s), b = a + cap - 1;
      if(!list.length || !list[a]) return null;
      var lo;
      if(list[b]) lo = list[b].offsetTop;
      else { // за последним местом — пустой запас прокрутки: продолжаем сетку вкладок вверх
        var lastEl = list[list.length - 1];
        lo = lastEl.offsetTop - (b - (list.length - 1)) * pitch;
      }
      return { lo: lo, hi: list[a].offsetTop + list[a].offsetHeight };
    }
  };
})();
