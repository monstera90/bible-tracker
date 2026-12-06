/* ===========================================================================
   tabreorder.js
   Версия: 2.5 (06.12) — порядок и перенос язычков, пришедшие из облака посреди перетаскивания, больше не теряются: `applyAll` во время жеста запоминает вызов и повторяется после броска (раньше такой вызов просто пропускался до следующего слияния). Сохранение на этом устройстве (`__tabOrder:<зона>`, `__tabHome` → облако) проверено: уходят обе зоны, откуда и куда. Откат: tabreorder.js 2.4.
   Версия: 2.4 (06.12) — пока язычок тащат через нижний ряд (или внутри него), остальные язычки ряда НЕ меняют ширину. Причина: у язычков нижнего ряда `flex:0 1 60px` с минимумом 34px (modals.css), и каждое появление/уход язычка или пустого места-подсказки заставляло ряд пересчитывать ширину всех язычков, чтобы всё поместилось — ряд «дышал» под пальцем, а язычки двигаются сами. Теперь на время жеста ширина язычков ряда замораживается в пикселях (`freezeRow`/`fitFrozen`: прибывшему язычку и пустому месту достаётся оставшееся место, не меньше 34px; `roomForMore` считает по настоящей занятой ширине), а после броска снимается (`unfreezeAll`). Откат: tabreorder.js 2.3.
   Версия: 2.3 (05.12) — перенос язычков между боковым и нижним рядом: язычок бокового ряда можно утащить вниз, в нижний ряд, и поставить между любыми нижними язычками; перенесённый вниз — обратно в любой открытый боковой ряд (не обязательно прежний). Родные нижние язычки («Задачи и активности», «Настройки и статистика», «Инструменты», «Интернет», «Заметки» и др.) в боковой ряд не уходят. Кому какой ряд разрешён, где «живёт» язычок и какой боковой ряд сейчас открыт — решает my.js (`deps.canMove`, `deps.sideZone`, `deps.moveTab`); при запуске и после слияния с облаком кнопки встают в контейнер своей зоны (`relocateZone`). Без этих deps перенос выключен. Откат: tabreorder.js 2.2.
   Версия: 2.2 (02.12) — в ряду, который листается, у открытого края можно создавать пустое место-подсказку и сверх числа вкладок, которое помещается в ряд (у ряда есть запас прокрутки до середины, tabscroll.js 1.2: прокрутите ряд вниз и бросьте язычок на пустое место); предел — MAX_SPACERS пустых мест на зону. Откат: tabreorder.js 2.1.
   Версия: 2.1 (30.11) — совместно с листанием боковых вкладок (tabscroll.js): если ряд листается, язычок нельзя утащить за видимую часть (`deps.bounds`), пустое место-подсказка на открытом краю не создаётся сверх числа вкладок, которое помещается в ряд (`deps.capacity`); `TabReorder.armed()` — язычок «поднят» (листание в этот момент не начинается). Без этих deps поведение прежнее. Откат: tabreorder.js 2.0.
   Версия: 2.0 (30.11) — перетаскивание между наборами одной стороны + пустые места между язычками.
   (1.1 (07.11): перестановка внутри одной группы.)

   Перестановка язычков окна настроек: долгое нажатие (≈0,45 с) поднимает язычок, дальше его можно тащить пальцем (мышью) и бросить на
   нужное место.

   ЗОНЫ. Язычки делятся на зоны — «стороны»: нижний ряд; боковой ряд «Настройки и статистика» (наборы «Статистика» и «Настройки» вместе);
   боковой ряд «Задачи и активности» (наборы «Активности» и «Задачи» вместе); «Инструменты»; «Интернет». Внутри одной зоны язычки
   переставляются свободно, в том числе между наборами; зоны между собой не смешиваются. Состав зон отдаёт my.js
   (`TabReorder.init({getGroups})`, функция `tabReorderGroups`):
     { имя зоны: {host: id контейнера, ids: [id кнопок], legacy: [{key, ids}], gap: id старого общего промежутка} }
   `legacy` — прежние группы зоны (до 2.0 порядок хранился по ним), `gap` — прежний единственный невидимый промежуток между наборами.

   МЕЖДУ РЯДАМИ (2.3). Язычок, который `deps.canMove(id)` разрешает переносить, можно утащить из бокового ряда вниз, на нижний ряд, и обратно. Какой ряд под пальцем,
   определяет `zoneAt`: палец опустился ниже верхней кромки нижнего ряда (с запасом `CROSS_PAD`) — это нижний ряд (зона «bottom»); палец вышел из нижнего ряда вверх
   и стоит над колонкой боковых язычков — это открытый сейчас боковой ряд (`deps.sideZone()` — имя его зоны; если боковой ряд не открыт, в боковой ряд перенести нельзя).
   При смене ряда кнопка переезжает в контейнер новой зоны (у открытого края), меняет вид (класс `settings-tab-gear` — у нижних язычков) и дальше ставится на место
   тем же кодом перестановки. Бросили в другом ряду — `deps.moveTab(id, имя зоны)` запоминает «дом» язычка, затем сохраняются порядки обеих зон (откуда и куда).
   Состав зон (`getGroups`) теперь зависит от того, где «живут» перенесённые язычки, поэтому берётся заново при каждом обращении.

   ПУСТЫЕ МЕСТА. Между язычками можно оставлять пустое место — отсутствующий язычок (сколько угодно, пока хватает места на экране).
   Пустое место — кнопка-пустышка `.settings-tab-spacer` (класс `.settings-tab-gap` у неё тоже есть, поэтому горячие клавиши, список
   «Скрытие вкладок» и прочий код её не считают вкладкой). Как это делается: пока язычок тащат, у открытого края зоны (сверху бокового ряда,
   слева нижнего) появляется одно пунктирное свободное место; язычок можно перетащить туда — освободившееся место остаётся пустым.
   Перетаскивание на пустое место меняет язычок и пустышку местами, остальные язычки не двигаются; перетаскивание на другой язычок сдвигает
   тех, кто между ними, как раньше. Пустые места у самого края (у угла и за последним язычком) не хранятся: у угла их быть не может,
   за последним — бессмысленны. Чтобы убрать пустое место, перетащите соседний язычок на него.
   Пустышка показывается, только когда по обе стороны от неё (внутри зоны) есть видимые язычки: скрыли язычок («Скрытие вкладок»,
   выключенные задачи) — пустое место рядом с ним схлопывается.

   Порядок = порядок кнопок в DOM внутри их контейнера: переставляются только кнопки зоны (и её пустышки), каждая встаёт на место (слот)
   другой, поэтому остальные кнопки контейнера остаются там, где были. Остальной код (самая нижняя вкладка ряда, список «Скрытие вкладок»)
   читает DOM и порядок подхватывает сам. Кнопки вне зон («+» ряда «Интернет») не двигаются и не двигают.
   Хранение отдаёт my.js: `deps.loadOrder()` → {ключ: [id кнопок в порядке DOM, пустое место — «_»]}, `deps.saveOrder(имя зоны, [...])`
   (порядок лежит в state и едет в облако), `deps.hasOrder(имя зоны)` (есть ли сохранённая раскладка). Без этих deps — запасной
   localStorage `bibleTabOrder_v1`. Пока для зоны нет сохранённой раскладки, работают прежние порядки по группам (`legacy`), а между
   наборами стоит прежний общий промежуток (`gap`); при первом перетаскивании он превращается в обычное пустое место зоны.
   Кнопки, которых в списке нет (вкладка-сайт другого устройства, новая вкладка), остаются там, куда их вставили. Новые кнопки подхватывает
   MutationObserver.
   Жесты — touch + мышь, без pointer events и без options-объекта в addEventListener (старый WebView, Android 5.0).
   Публично: window.TabReorder.{init, busy, apply, layout, hasLayout}; `busy()` — идёт перетаскивание (usertabs.js в это время не обрабатывает долгое нажатие на «Ссылках»); `layout()` — пересчитать показ пустышек (my.js зовёт после смены режимов рядов); `hasLayout(имя зоны)` — у зоны есть своя
   раскладка (my.js тогда не показывает прежний общий промежуток).
   =========================================================================== */
(function(){
  "use strict";

  var STORE_KEY = "bibleTabOrder_v1";
  var SP = "_";             // пустое место в сохранённом порядке
  var MAX_SPACERS = 40;     // предел пустых мест на зону при чтении порядка (защита от мусора из облака)
  var HOLD_MS = 450;        // сколько держать, чтобы язычок «поднялся»
  var HOLD_SLOP = 10;       // сдвиг до подъёма, после которого жест считается прокруткой/обычным нажатием
  var DRAG_SLOP = 6;        // сдвиг после подъёма, с которого начинается перетаскивание
  var CLICK_GUARD_MS = 250; // сколько после перетаскивания гасим click
  var CROSS_PAD = 8;        // запас (px) у верхней кромки нижнего ряда: палец должен зайти в другой ряд заметно, а не касанием кромки
  var SIDE_HOST = "settingsTabs";
  var GEAR_HOST = "settingsTabsGear";

  var deps = null;
  var applyWaiting = false; // applyAll позвали во время перетаскивания (например, слияние с облаком): повторить после броска
  var frozenHosts = [];     // горизонтальные ряды, у которых на время жеста заморожена ширина язычков (freezeRow)
  var st = null;            // состояние жеста: {el, g, name, host, axis, ...}
  var dragging = false;
  var lastTouchAt = 0;
  var clickGuardUntil = 0;
  var applying = false;
  var observer = null;
  var layoutObserver = null;
  var obsTimer = null;
  var layoutTimer = null;
  var pending = {};         // зоны, у которых во время перетаскивания прежний промежуток уже заменён пустышкой
  var spacerSeq = 0;

  // ---- поддержка passive-опции (в старых WebView третий аргумент-объект читается как capture=true) ----
  var passiveOk = false;
  try{
    var o = Object.defineProperty({}, "passive", { get: function(){ passiveOk = true; return false; } });
    window.addEventListener("tr-test", null, o);
    window.removeEventListener("tr-test", null, o);
  }catch(e){}
  function noPassive(){ return passiveOk ? { passive: false } : false; }

  function byId(id){ return document.getElementById(id); }
  function groups(){
    var gs = {};
    try{ gs = (deps && deps.getGroups && deps.getGroups()) || {}; }catch(e){ gs = {}; }
    for(var name in gs){
      if(Object.prototype.hasOwnProperty.call(gs, name)) gs[name].name = name;
    }
    return gs;
  }
  function visible(el){ return !!el && el.offsetWidth > 0 && el.offsetHeight > 0; }
  // «показан» — по собственному display кнопки (не зависит от предков: режим чтения прячет весь ряд, а раскладка зон от этого не меняется)
  function shown(el){
    try{ return window.getComputedStyle(el).display !== "none"; }catch(e){ return visible(el); }
  }
  function isTab(el){ return !!el && el.nodeType === 1 && el.classList && el.classList.contains("settings-tab"); }
  function isSpacer(el){ return !!el && el.nodeType === 1 && el.classList && el.classList.contains("settings-tab-spacer"); }
  function tabOf(node){
    while(node && node.nodeType === 1){ if(isTab(node)) return node; node = node.parentNode; }
    return null;
  }
  function groupNameOf(el, gs){
    for(var name in gs){
      if(!Object.prototype.hasOwnProperty.call(gs, name)) continue;
      if(gs[name].ids.indexOf(el.id) !== -1) return name;
    }
    return null;
  }
  function axisOfHost(hostId){
    return (hostId === "settingsTabsGear" || hostId === "settingsTabsGearSet2") ? "x" : "y";
  }
  // открытый край зоны (там, куда ряд может расти): у бокового ряда — конец DOM (верх), у нижнего — начало DOM (слева); угол — противоположный край
  function openAtDomEnd(z){ return axisOfHost(z.host) === "y"; }
  // копия зоны с добавленным (addId) язычком: пока язычок тащат в другой ряд, в составе этой зоны его ещё нет — my.js узнаёт о переносе только при броске
  function cloneZone(z, addId){
    var c = {};
    for(var k in z) if(Object.prototype.hasOwnProperty.call(z, k)) c[k] = z[k];
    c.ids = z.ids.slice();
    if(addId && c.ids.indexOf(addId) === -1) c.ids.push(addId);
    return c;
  }
  // вид кнопки: у язычков нижнего ряда класс settings-tab-gear (лежачий язычок, modals.css), у боковых его нет
  function setGearLook(el, on){ try{ el.classList.toggle("settings-tab-gear", !!on); }catch(e){} }

  // кнопки зоны в порядке DOM: её язычки и её пустышки (только прямые потомки контейнера)
  function membersOf(z){
    var host = byId(z.host);
    if(!host) return [];
    var res = [];
    for(var i = 0; i < host.children.length; i++){
      var ch = host.children[i];
      if(isSpacer(ch)){
        if(ch.getAttribute("data-lt-zone") === z.name) res.push(ch);
      } else if(ch.id && z.ids.indexOf(ch.id) !== -1){
        res.push(ch);
      }
    }
    return res;
  }
  function tabsOf(z){ return membersOf(z).filter(function(el){ return !isSpacer(el); }); }
  function membersByIds(hostId, ids){
    var host = byId(hostId);
    if(!host) return [];
    var res = [];
    for(var i = 0; i < host.children.length; i++){
      var ch = host.children[i];
      if(ch.id && ids.indexOf(ch.id) !== -1) res.push(ch);
    }
    return res;
  }

  // ---- пустые места ----
  function makeSpacer(z){
    var b = document.createElement("button");
    b.type = "button";
    b.id = "lt-spacer-" + z.name + "-" + (++spacerSeq);
    b.className = "settings-tab settings-tab-gap settings-tab-spacer" + (axisOfHost(z.host) === "x" ? " settings-tab-gear" : "");
    b.setAttribute("tabindex", "-1");
    b.setAttribute("aria-hidden", "true");
    b.setAttribute("data-lt-zone", z.name);
    b.style.display = "none";
    return b;
  }
  function removeEl(el){ if(el && el.parentNode) el.parentNode.removeChild(el); }
  // пустые места у самого края (раньше первого и позже последнего язычка зоны в DOM) не нужны
  function trimExtremes(z){
    var mem = membersOf(z), a = -1, b = -1;
    mem.forEach(function(el, i){ if(!isSpacer(el)){ if(a < 0) a = i; b = i; } });
    mem.forEach(function(el, i){ if(isSpacer(el) && (a < 0 || i < a || i > b)) removeEl(el); });
  }
  // показ пустышек: обычно — только между видимыми язычками зоны; у поднятого язычка (идёт перетаскивание) — ещё и свободное место на открытом краю
  // ---- заморозка ширины язычков горизонтального ряда на время жеста ----
  function shownNow(el){ return !!el && el.style.display !== "none" && el.offsetWidth > 0; }
  function freezeEl(el){
    var w = el.getBoundingClientRect().width;
    if(!(w > 0)) return;
    el.setAttribute("data-lt-fz", "1");
    el.style.setProperty("flex", "0 0 " + w + "px");
    el.style.setProperty("width", w + "px");
    el.style.setProperty("min-width", w + "px");
  }
  // замораживает всех, кто сейчас виден; тот, кто появится позже (прибывший язычок, пустое место), замораживается в fitFrozen по той ширине, что ему досталась
  function freezeRow(host){
    if(!host || frozenHosts.indexOf(host) !== -1) return;
    frozenHosts.push(host);
    for(var i = 0; i < host.children.length; i++) if(shownNow(host.children[i])) freezeEl(host.children[i]);
  }
  function fitFrozen(){
    frozenHosts.forEach(function(host){
      // сначала снимаем заморозку с тех, кого уже спрятали, — иначе при показе они вернутся со старой шириной
      for(var i = 0; i < host.children.length; i++){
        var ch = host.children[i];
        if(ch.style.display === "none" && ch.getAttribute("data-lt-fz")) unfreezeEl(ch);
      }
      for(var j = 0; j < host.children.length; j++){
        var c = host.children[j];
        if(!c.getAttribute("data-lt-fz") && shownNow(c)) freezeEl(c);
      }
    });
  }
  function unfreezeEl(el){
    el.removeAttribute("data-lt-fz");
    el.style.removeProperty("flex");
    el.style.removeProperty("width");
    el.style.removeProperty("min-width");
  }
  function unfreezeAll(){
    frozenHosts.forEach(function(host){
      for(var i = 0; i < host.children.length; i++) if(host.children[i].getAttribute("data-lt-fz")) unfreezeEl(host.children[i]);
    });
    frozenHosts = [];
  }
  function layoutZone(z){
    var mem = membersOf(z);
    var first = -1, last = -1;
    mem.forEach(function(el, i){
      if(isSpacer(el) || !shown(el)) return;
      if(first < 0) first = i;
      last = i;
    });
    var live = !!(dragging && st && st.name === z.name);
    var domEnd = openAtDomEnd(z);
    var changed = false;
    mem.forEach(function(el, i){
      if(!isSpacer(el)) return;
      var on;
      if(first < 0) on = false;
      else if(live) on = domEnd ? (i > first) : (i < last);
      else on = (i > first && i < last);
      var want = on ? "flex" : "none";
      if(el.style.display !== want){ el.style.display = want; changed = true; }
    });
    if(changed && frozenHosts.length) fitFrozen();
    return changed;
  }
  function layoutAll(){
    if(!deps) return;
    var changed = false;
    try{
      var gs = groups();
      for(var name in gs){
        if(!Object.prototype.hasOwnProperty.call(gs, name)) continue;
        if(layoutZone(gs[name])) changed = true;
      }
    }catch(e){}
    if(changed && deps.onChange){ try{ deps.onChange(); }catch(e){} }
  }
  function scheduleLayout(){
    if(layoutTimer) clearTimeout(layoutTimer);
    layoutTimer = setTimeout(function(){ layoutTimer = null; if(!dragging) layoutAll(); }, 30);
  }

  // ---- хранение ----
  function readStore(){
    if(deps && deps.loadOrder){
      try{ var d = deps.loadOrder(); return (d && typeof d === "object") ? d : {}; }catch(e){ return {}; }
    }
    try{ var o = JSON.parse(localStorage.getItem(STORE_KEY) || "{}"); return (o && typeof o === "object") ? o : {}; }catch(e){ return {}; }
  }
  function writeStore(o){
    try{ localStorage.setItem(STORE_KEY, JSON.stringify(o)); }catch(e){}
  }
  function hasLayout(name){
    if(pending[name]) return true;
    if(deps && deps.hasOrder){
      try{ return !!deps.hasOrder(name); }catch(e){ return false; }
    }
    var s = readStore()[name];
    return !!(s && s.length);
  }
  // порядок зоны для сохранения: id язычков и «_» на месте пустышек, в порядке DOM
  function tokensOf(z){
    return membersOf(z).map(function(el){ return isSpacer(el) ? SP : el.id; });
  }
  function saveZone(z){
    var tokens = tokensOf(z);
    if(deps && deps.saveOrder){
      try{ deps.saveOrder(z.name, tokens); }catch(e){}
      return;
    }
    var o = readStore();
    o[z.name] = tokens;
    writeStore(o);
  }

  // ---- перестановка: каждая кнопка встаёт на место (слот) другой, остальной DOM контейнера не трогаем ----
  function permute(current, desired){
    var parent = current[0] && current[0].parentNode;
    if(!parent || current.length !== desired.length) return false;
    var changed = [];
    for(var i = 0; i < current.length; i++) if(current[i] !== desired[i]) changed.push(i);
    if(!changed.length) return false;
    var slots = {};
    changed.forEach(function(i){
      var mark = document.createComment("tab-slot");
      parent.insertBefore(mark, current[i]);
      slots[i] = mark;
    });
    changed.forEach(function(i){ parent.removeChild(current[i]); });
    changed.forEach(function(i){
      parent.insertBefore(desired[i], slots[i]);
      parent.removeChild(slots[i]);
    });
    return true;
  }

  // порядок язычков по списку: кнопки не из списка остаются на своих местах
  function orderTabsBy(cur, ids){
    var known = cur.filter(function(el){ return ids.indexOf(el.id) !== -1; });
    if(known.length < 2) return false;
    var byIdMap = {};
    known.forEach(function(el){ byIdMap[el.id] = el; });
    var wanted = [];
    ids.forEach(function(id){ if(byIdMap[id] && wanted.indexOf(byIdMap[id]) === -1) wanted.push(byIdMap[id]); });
    if(wanted.length !== known.length) return false;
    // позиции known в cur -> те же слоты, но в желаемом порядке
    var desired = cur.slice();
    var k = 0;
    for(var i = 0; i < cur.length; i++){
      if(ids.indexOf(cur[i].id) !== -1) desired[i] = wanted[k++];
    }
    return permute(cur, desired);
  }

  // где стоят пустые места: «id предыдущего известного язычка|сколько подряд»; края (до первого и после последнего язычка) не считаются
  function spacerPlan(tokens, isKnown){
    var plan = [], prev = null, pend = 0;
    tokens.forEach(function(t){
      if(t === SP){ pend++; return; }
      if(!isKnown(t)) return;
      if(prev && pend) plan.push({ id: prev, n: Math.min(pend, MAX_SPACERS) });
      prev = t; pend = 0;
    });
    return plan;
  }
  function planKey(plan){ return plan.map(function(p){ return p.id + "|" + p.n; }).join(","); }
  function planTotal(plan){ return plan.reduce(function(s, p){ return s + p.n; }, 0); }

  // сохранённая раскладка зоны -> DOM (язычки и пустые места)
  function applyZoneSaved(z, saved){
    var changed = false;
    var ids = saved.filter(function(t){ return t !== SP; });
    var cur = tabsOf(z);
    if(orderTabsBy(cur, ids)) changed = true;
    var knownIds = {};
    cur.forEach(function(el){ if(ids.indexOf(el.id) !== -1) knownIds[el.id] = true; });
    function isKnown(id){ return !!knownIds[id]; }
    var want = spacerPlan(saved, isKnown);
    var curSpacers = membersOf(z).filter(isSpacer);
    var have = spacerPlan(tokensOf(z), isKnown);
    if(planKey(want) === planKey(have) && planTotal(want) === curSpacers.length) return changed;
    curSpacers.forEach(removeEl);
    want.forEach(function(p){
      var anchor = byId(p.id);
      if(!anchor || !anchor.parentNode) return;
      var after = anchor;
      for(var i = 0; i < p.n; i++){
        var sp = makeSpacer(z);
        after.parentNode.insertBefore(sp, after.nextSibling);
        after = sp;
      }
    });
    return true;
  }
  // кнопка зоны стоит не в контейнере зоны (вкладку перенесли в другой ряд — на этом или другом устройстве): переставляем её к открытому краю контейнера зоны
  // (дальше её ставит на место сохранённый порядок зоны). Кнопки других наборов (не из #settingsTabs / #settingsTabsGear) не трогаем.
  function relocateZone(z){
    var host = byId(z.host);
    if(!host) return false;
    var changed = false;
    z.ids.forEach(function(id){
      var el = byId(id);
      if(!el || !el.parentNode || el.parentNode === host) return;
      var pid = el.parentNode.id;
      if(pid !== SIDE_HOST && pid !== GEAR_HOST) return;
      var mem = membersOf(z).filter(function(m){ return m !== el; });
      if(mem.length){
        if(openAtDomEnd(z)) mem[mem.length - 1].parentNode.insertBefore(el, mem[mem.length - 1].nextSibling);
        else mem[0].parentNode.insertBefore(el, mem[0]);
      } else {
        host.appendChild(el);
      }
      setGearLook(el, axisOfHost(z.host) === "x");
      changed = true;
    });
    return changed;
  }
  // раскладки зоны ещё нет — прежние порядки по группам
  function applyLegacy(z, saved, ids){
    var cur = membersByIds(z.host, ids);
    if(cur.length < 2 || !saved || !saved.length) return false;
    return orderTabsBy(cur, saved.filter(function(t){ return t !== SP; }));
  }
  function applyZone(z, store){
    var saved = store[z.name];
    if(saved && saved.length) return applyZoneSaved(z, saved);
    var changed = false;
    (z.legacy || []).forEach(function(l){
      if(applyLegacy(z, store[l.key], l.ids)) changed = true;
    });
    return changed;
  }
  function applyAll(){
    if(dragging){ applyWaiting = true; return; } // порядок пришёл из облака посреди жеста — применим сразу после броска (finish)
    if(applying) return;
    applying = true;
    var changed = false;
    try{
      var gs = groups(), store = readStore();
      for(var rn in gs){
        if(!Object.prototype.hasOwnProperty.call(gs, rn)) continue;
        if(relocateZone(gs[rn])) changed = true; // сначала язычки встают в контейнеры своих зон, потом — по порядку
      }
      for(var name in gs){
        if(!Object.prototype.hasOwnProperty.call(gs, name)) continue;
        if(applyZone(gs[name], store)) changed = true;
      }
    }catch(e){}
    applying = false;
    try{ layoutAll(); }catch(e){}
    if(changed && deps && deps.onChange){ try{ deps.onChange(); }catch(e){} }
  }

  // ---- стили ----
  function ensureStyle(){
    if(byId("tabReorderStyle")) return;
    var s = document.createElement("style");
    s.id = "tabReorderStyle";
    s.textContent =
      ".settings-tab.lt-tab-ready{box-shadow:0 0 0 2px var(--wood, #5b4a8a), 0 4px 10px rgba(0,0,0,.35) !important;}" +
      ".settings-tab.lt-tab-dragging{z-index:30;box-shadow:0 0 0 2px var(--wood, #5b4a8a), 0 8px 18px rgba(0,0,0,.45) !important;transition:none !important;}" +
      ".lt-tab-reordering .settings-tab{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;}" +
      // пустое место: на месте, но не видно и не нажимается; пока тащат язычок — пунктирная рамка, чтобы было видно, куда можно бросить
      ".settings-tab.settings-tab-spacer{visibility:hidden;pointer-events:none;box-shadow:none !important;}" +
      "html.lt-tab-reordering .settings-tab.settings-tab-spacer{visibility:visible !important;background:transparent !important;box-shadow:none !important;" +
      "outline:1.5px dashed var(--wood, #5b4a8a);outline-offset:-5px;opacity:.55;}";
    document.head.appendChild(s);
  }

  // ---- геометрия (offset* не зависит от transform; координаты — физические, поэтому раскладка левши не мешает) ----
  function startOf(el, axis){ return axis === "y" ? el.offsetTop : el.offsetLeft; }
  function sizeOf(el, axis){ return axis === "y" ? el.offsetHeight : el.offsetWidth; }
  function centerOf(el, axis){ return startOf(el, axis) + sizeOf(el, axis) / 2; }
  function pointerLocal(p, axis){
    var r = st.host.getBoundingClientRect();
    return axis === "y" ? (p.clientY - r.top - (st.host.clientTop || 0)) : (p.clientX - r.left - (st.host.clientLeft || 0));
  }
  // d — смещение вдоль ряда, c — поперёк (нужно только язычку, который можно перенести в другой ряд: он «плывёт» за пальцем и поперёк ряда)
  function setTranslate(el, axis, d, c){
    c = c || 0;
    el.style.transform = (axis === "y" ? ("translate(" + c + "px," + d + "px)") : ("translate(" + d + "px," + c + "px)")) + " scale(1.08)";
  }

  // смещение поперёк ряда: где палец относительно центра язычка в его слоте (offset* не зависит от transform)
  function crossOffset(p, axis){
    var r = st.host.getBoundingClientRect();
    if(axis === "y") return p.clientX - (r.left + (st.host.clientLeft || 0) + st.el.offsetLeft + st.el.offsetWidth / 2);
    return p.clientY - (r.top + (st.host.clientTop || 0) + st.el.offsetTop + st.el.offsetHeight / 2);
  }
  function clearSiblingMotion(){
    if(!st) return;
    membersOf(st.g).forEach(function(el){
      if(el === st.el) return;
      if(el.__trFlipT){ clearTimeout(el.__trFlipT); el.__trFlipT = null; }
      el.style.transition = "";
      el.style.transform = "";
    });
  }
  // мягкий переезд остальных кнопок на новые места
  function flip(members, oldPos){
    var axis = st.axis;
    var moved = [];
    members.forEach(function(el){
      if(el === st.el || !visible(el)) return;
      var d = oldPos[el.id] - startOf(el, axis);
      if(!d) return;
      el.style.transition = "none";
      el.style.transform = (axis === "y" ? "translateY(" : "translateX(") + d + "px)";
      moved.push(el);
    });
    if(!moved.length) return;
    void st.host.offsetWidth; // принудительная раскладка: начальное смещение зафиксировано
    moved.forEach(function(el){
      if(el.__trFlipT) clearTimeout(el.__trFlipT);
      el.style.transition = "transform 140ms ease";
      el.style.transform = "";
      el.__trFlipT = setTimeout(function(){ el.style.transition = ""; el.__trFlipT = null; }, 200);
    });
  }

  // ---- свободное место на открытом краю (пока язычок тащат) ----
  // пустышки за последним язычком зоны (любым, в том числе скрытым — пустые места рядом со скрытым язычком не трогаем) в сторону открытого края
  function trailingSpacers(z){
    var mem = membersOf(z);
    var order = openAtDomEnd(z) ? mem : mem.slice().reverse(); // открытый край — в конце массива
    var lastTab = -1;
    order.forEach(function(el, i){ if(!isSpacer(el)) lastTab = i; });
    return order.slice(lastTab + 1).filter(isSpacer);
  }
  function roomForMore(){
    var host = st.host;
    if(st.axis === "y"){
      // ряд, который листается (tabscroll.js): место есть, пока вместе с новым помещается в видимую часть (не заходя на закругление угла окна)
      var capN = null;
      try{ capN = deps.capacity ? deps.capacity(host.id) : null; }catch(err){ capN = null; }
      if(capN != null){
        var cnt = 0;
        for(var c = 0; c < host.children.length; c++){ if(shown(host.children[c])) cnt++; }
        if(cnt + 1 <= capN) return true;
        // ряд листается и есть запас прокрутки (tabscroll.js 1.2): место можно создать за видимой частью — до него докрутят
        var grow = false;
        try{ grow = !!(deps.canGrow && deps.canGrow(host.id)); }catch(err){ grow = false; }
        if(!grow) return false;
        return membersOf(st.g).filter(isSpacer).length < MAX_SPACERS;
      }
      var r = host.getBoundingClientRect();
      var any = null;
      for(var i = 0; i < host.children.length; i++){ if(visible(host.children[i])){ any = host.children[i]; break; } }
      var pitch = (any ? any.offsetHeight : 60) + 1;
      return r.top - pitch >= 0; // следующее место не уйдёт выше верха экрана
    }
    var n = 0, used = 0;
    for(var j = 0; j < host.children.length; j++){ if(shown(host.children[j])){ n++; used += host.children[j].getBoundingClientRect().width + 1; } }
    var parent = host.offsetParent;
    var avail = (parent ? parent.clientWidth : (window.innerWidth || 0)) - 1;
    if(frozenHosts.indexOf(host) !== -1) return used + 34 <= avail + 1; // ширина заморожена: считаем по занятому месту, а не по минимуму
    return (n + 1) * 35 - 1 <= avail; // язычки ряда сжимаются не меньше чем до 34px (.settings-tab-gear, modals.css)
  }
  // у открытого края всегда ровно одно свободное место (если есть куда расти); возвращает true, если DOM поменялся
  function ensureLookahead(){
    var z = st.g, changed = false;
    var t = trailingSpacers(z);
    for(var i = 1; i < t.length; i++){ removeEl(t[i]); changed = true; }
    if(!t.length && roomForMore()){
      var mem = membersOf(z);
      if(mem.length){
        var sp = makeSpacer(z);
        if(openAtDomEnd(z)){
          var lastM = mem[mem.length - 1];
          lastM.parentNode.insertBefore(sp, lastM.nextSibling);
        } else {
          mem[0].parentNode.insertBefore(sp, mem[0]);
        }
        changed = true;
      }
    }
    if(changed) layoutZone(z);
    return changed;
  }
  // у угла (с якорного края) пустого места быть не может
  function anchorEndOk(order){
    var shownOnes = order.filter(visible);
    if(!shownOnes.length) return true;
    var edge = openAtDomEnd(st.g) ? shownOnes[0] : shownOnes[shownOnes.length - 1];
    return !isSpacer(edge);
  }

  // ---- жест ----
  function pointOf(e){
    var t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
    return t || e;
  }
  function cleanupReady(){
    if(!st) return;
    if(st.timer){ clearTimeout(st.timer); st.timer = null; }
    st.el.classList.remove("lt-tab-ready");
  }
  // перенос между рядами разрешён, только если my.js умеет его принять (canMove + moveTab) и разрешил именно этот язычок
  function canCross(el){
    try{ return !!(deps && deps.canMove && deps.moveTab && deps.canMove(el.id)); }catch(err){ return false; }
  }
  function begin(e, isTouch){
    if(st || !deps) return;
    if(isTouch && e.touches && e.touches.length !== 1) return;
    var el = tabOf(e.target);
    if(!el || el.classList.contains("settings-tab-decor") || el.classList.contains("settings-tab-gap")) return;
    var gs = groups();
    var name = groupNameOf(el, gs);
    if(!name) return;
    var host = el.parentNode;
    if(!host || host.id !== gs[name].host) return;
    var vis = tabsOf(gs[name]).filter(visible);
    var cross = canCross(el);
    if(vis.indexOf(el) === -1) return;
    if(vis.length < 2 && !cross) return;
    var p = pointOf(e);
    st = {
      el: el, name: name, g: gs[name], host: host,
      axis: axisOfHost(host.id),
      sx: p.clientX, sy: p.clientY, ready: false, grab: 0, isTouch: isTouch, moved: false, changed: false,
      cross: cross,            // язычок можно перенести в другой ряд (deps.canMove)
      srcName: name,           // зона, откуда язычок взяли
      touched: {},             // зоны, которых коснулась перестановка (их порядок сохраняем при броске)
      convs: {}                // зона → пустышка, которая заменила прежний общий промежуток на время перетаскивания
    };
    st.touched[name] = true;
    st.timer = setTimeout(function(){
      if(!st || dragging) return;
      st.ready = true;
      st.grab = pointerLocal({ clientX: st.sx, clientY: st.sy }, st.axis) - centerOf(st.el, st.axis);
      st.el.classList.add("lt-tab-ready");
      document.documentElement.classList.add("lt-tab-reordering");
      try{ if(navigator.vibrate) navigator.vibrate(12); }catch(err){}
    }, HOLD_MS);
    if(isTouch){
      el.addEventListener("touchmove", onTouchMove, noPassive());
      el.addEventListener("touchend", onTouchEnd, noPassive());
      el.addEventListener("touchcancel", onTouchEnd, noPassive());
    } else {
      document.addEventListener("mousemove", onMouseMove, true);
      document.addEventListener("mouseup", onMouseUp, true);
    }
  }

  function notifyChange(){
    if(deps && deps.onChange){ try{ deps.onChange(); }catch(err){} }
  }
  // у зоны ещё нет своей раскладки: прежний общий промежуток между наборами заменяется обычным пустым местом зоны
  function convertLegacyGap(z){
    if(!z.gap || hasLayout(z.name) || st.convs[z.name]) return;
    var host = byId(z.host);
    var gap = byId(z.gap);
    if(!gap || !host || gap.parentNode !== host) return;
    var sp = makeSpacer(z);
    gap.parentNode.insertBefore(sp, gap);
    st.convs[z.name] = sp;
    pending[z.name] = true;
    notifyChange(); // my.js прячет прежний промежуток
  }

  function startDrag(){
    dragging = true;
    st.moved = true;
    st.el.classList.remove("lt-tab-ready");
    st.el.classList.add("lt-tab-dragging");
    if(st.axis === "x") freezeRow(st.host); // нижний ряд: язычки не пересчитывают ширину, пока кто-то тащится
    convertLegacyGap(st.g);
    layoutZone(st.g);
    ensureLookahead();
    layoutZone(st.g);
    fitFrozen();
  }

  function move(p, e){
    if(!st) return;
    var dx = Math.abs(p.clientX - st.sx), dy = Math.abs(p.clientY - st.sy);
    if(!st.ready){
      // палец уехал до подъёма — обычное нажатие/прокрутка, жест отменяется
      if(dx > HOLD_SLOP || dy > HOLD_SLOP) finish(false);
      return;
    }
    if(!dragging){
      if(dx < DRAG_SLOP && dy < DRAG_SLOP) return;
      startDrag();
    }
    if(e && e.cancelable) e.preventDefault();
    if(st.cross){
      var nz = zoneAt(p);
      if(nz && nz.name !== st.name) switchZone(nz);
    }
    update(p);
  }

  // ---- перенос язычка в другой ряд (2.3) ----
  // какой ряд сейчас под пальцем: зона нижнего ряда, зона открытого бокового ряда или null (остаёмся в своём ряду).
  // Из бокового ряда в нижний — палец зашёл в нижний ряд; из нижнего в боковой — вышел вверх над колонку боковых язычков (запас CROSS_PAD с каждой стороны, чтобы не дёргало на границе).
  function zoneAt(p){
    var gearEl = byId(GEAR_HOST), sideEl = byId(SIDE_HOST);
    var gr = gearEl ? gearEl.getBoundingClientRect() : null;
    var sr = sideEl ? sideEl.getBoundingClientRect() : null;
    var gOk = !!gr && gr.width > 0 && gr.height > 0;
    var sOk = !!sr && sr.width > 0 && sr.height > 0;
    var gs = groups();
    if(st.name !== "bottom"){
      if(gOk && gs.bottom && p.clientY >= gr.top + CROSS_PAD) return gs.bottom;
      return null;
    }
    var sn = null;
    try{ sn = deps.sideZone ? deps.sideZone() : null; }catch(err){ sn = null; }
    if(gOk && sOk && sn && gs[sn] && p.clientY < gr.top - CROSS_PAD && p.clientX >= sr.left - CROSS_PAD && p.clientX <= sr.right + CROSS_PAD) return gs[sn];
    return null;
  }
  // язычок уходит из своего ряда в зону nz: кнопка переезжает в контейнер новой зоны (к открытому краю), старая зона убирает подсказки,
  // дальше язычок ставится на место обычной перестановкой (update)
  function switchZone(nz){
    var s = st, el = s.el, oldZ = s.g;
    var host = byId(nz.host);
    if(!host) return;
    clearSiblingMotion();
    convertLegacyGap(nz); // у новой зоны ещё нет своей раскладки — прежний промежуток между наборами станет обычным пустым местом
    if(axisOfHost(nz.host) === "x") freezeRow(host); // нижний ряд принимает язычок: у остальных ширина не меняется
    if(el.parentNode) el.parentNode.removeChild(el);
    if(el.getAttribute("data-lt-fz")) unfreezeEl(el); // у перенесённого язычка своя ширина — ему достанется свободное место нового ряда
    el.style.transform = "";
    el.style.transition = "";
    s.name = nz.name;
    s.g = cloneZone(nz, el.id);
    s.host = host;
    s.axis = axisOfHost(nz.host);
    s.grab = 0;
    s.touched[oldZ.name] = true;
    s.touched[nz.name] = true;
    s.changed = true;
    trimExtremes(oldZ);
    layoutZone(oldZ);
    var mem = membersOf(s.g).filter(function(m){ return m !== el; });
    if(mem.length){
      if(openAtDomEnd(s.g)) mem[mem.length - 1].parentNode.insertBefore(el, mem[mem.length - 1].nextSibling);
      else mem[0].parentNode.insertBefore(el, mem[0]);
    } else {
      host.appendChild(el);
    }
    setGearLook(el, s.axis === "x");
    layoutZone(s.g);
    ensureLookahead();
    layoutZone(s.g);
    fitFrozen();
  }

  // положение поднятого язычка за пальцем + обмен местами с соседями (и с пустыми местами)
  function update(p){
    var axis = st.axis, el = st.el;
    ensureLookahead();
    for(var guard = 0; guard < 4; guard++){
      var members = membersOf(st.g);
      var vis = members.filter(visible);
      if(vis.length < 2 && !st.cross) return;
      // границы зоны (видимые члены, включая пустые места): язычок за них не выходит
      var lo = Infinity, hi = -Infinity;
      vis.forEach(function(m){ lo = Math.min(lo, startOf(m, axis)); hi = Math.max(hi, startOf(m, axis) + sizeOf(m, axis)); });
      // ряд листается (tabscroll.js): за видимую часть язычок не уходит — иначе он «пропал» бы за краем окна
      var bnd = null;
      try{ bnd = (axis === "y" && deps.bounds) ? deps.bounds(st.host.id) : null; }catch(err){ bnd = null; }
      if(bnd){ lo = Math.max(lo, bnd.lo); hi = Math.min(hi, bnd.hi); }
      var half = sizeOf(el, axis) / 2;
      var vRaw = pointerLocal(p, axis) - st.grab;             // где должен быть центр язычка
      var v = Math.max(lo + half, Math.min(hi - half, vRaw));
      var cd = centerOf(el, axis);                            // центр его слота в раскладке
      // кого мы «перешагнули» (центр соседа пройден) — берём самого дальнего
      var target = null;
      vis.forEach(function(o){
        if(o === el) return;
        var co = centerOf(o, axis);
        var passed = (co > cd && v >= co) || (co < cd && v <= co);
        if(!passed) return;
        if(!target || Math.abs(co - cd) > Math.abs(centerOf(target, axis) - cd)) target = o;
      });
      var moved = false;
      if(target){
        var oldPos = {};
        vis.forEach(function(m){ oldPos[m.id] = startOf(m, axis); });
        var order = members.slice();
        var di = order.indexOf(el), tiOrig = members.indexOf(target);
        if(isSpacer(target)){
          // пустое место: язычок и пустышка меняются местами, остальные не двигаются
          order[di] = target;
          order[tiOrig] = el;
        } else {
          // другой язычок: тот, кто между ними, сдвигается (как раньше)
          var after = di < tiOrig;
          order.splice(di, 1);
          var ti = order.indexOf(target);
          order.splice(after ? ti + 1 : ti, 0, el);
        }
        if(anchorEndOk(order) && permute(members, order)){
          el.style.transform = "";
          flip(order, oldPos);
          st.changed = true;
          moved = true;
          ensureLookahead();
          layoutZone(st.g);
        }
      }
      if(moved) continue; // раскладка поменялась — меряем заново
      if(st.cross){
        // язычок, который можно перенести в другой ряд, «плывёт» за пальцем и за пределами своего ряда (и поперёк него)
        setTranslate(el, axis, vRaw - cd, crossOffset(p, axis));
      } else {
        setTranslate(el, axis, v - cd);
      }
      return;
    }
  }

  function finish(drop){
    if(!st) return;
    var s = st;
    var wasDragging = dragging;
    cleanupReady();
    s.el.removeEventListener("touchmove", onTouchMove, noPassive());
    s.el.removeEventListener("touchend", onTouchEnd, noPassive());
    s.el.removeEventListener("touchcancel", onTouchEnd, noPassive());
    document.removeEventListener("mousemove", onMouseMove, true);
    document.removeEventListener("mouseup", onMouseUp, true);
    clearSiblingMotion();
    s.el.classList.remove("lt-tab-dragging");
    s.el.style.transform = "";
    s.el.style.transition = "";
    document.documentElement.classList.remove("lt-tab-reordering");
    dragging = false;
    st = null;
    unfreezeAll(); // жест закончен: ряд снова сам подбирает ширину язычков
    if(applyWaiting){ applyWaiting = false; scheduleApply(); } // порядок/перенос язычков с другого устройства, пришедший во время жеста, не теряется
    if(wasDragging){
      clickGuardUntil = Date.now() + CLICK_GUARD_MS;
      var crossed = s.name !== s.srcName;                  // язычок бросили в другом ряду, не в том, откуда взяли
      var keep = (drop !== false) && (s.changed || crossed);
      s.touched[s.name] = true;
      if(keep && crossed){
        try{ deps.moveTab(s.el.id, s.name); }catch(err){}  // my.js запоминает, где теперь «живёт» язычок (и после этого меняется состав зон)
      }
      var gs2 = groups(), saved = {};
      Object.keys(s.touched).forEach(function(nm){
        var z = gs2[nm];
        if(!z) return;
        trimExtremes(z);                                   // свободное место у края не сохраняем
        if(keep){ saveZone(z); saved[nm] = true; }
      });
      Object.keys(s.convs).forEach(function(nm){
        if(!saved[nm]) removeEl(s.convs[nm]);              // ничего не поменяли — прежний промежуток остаётся
        pending[nm] = false;
      });
      Object.keys(s.touched).forEach(function(nm){ pending[nm] = false; if(gs2[nm]) layoutZone(gs2[nm]); });
      notifyChange();                  // заплатки углов и т.п. пересчитываются по новым местам; my.js заново решает про прежний промежуток
    }
  }

  // ---- обработчики ----
  function onTouchMove(e){ if(!st) return; move(pointOf(e), e); }
  function onTouchEnd(e){
    var wasDragging = dragging;
    if(wasDragging && e && e.cancelable) e.preventDefault(); // без click и эмуляции мыши
    finish(true);
  }
  function onMouseMove(e){ if(!st) return; move(e, e); }
  function onMouseUp(){ finish(true); }

  function onTouchStart(e){ lastTouchAt = Date.now(); begin(e, true); }
  function onMouseDown(e){
    if(e.button !== 0) return;
    if(Date.now() - lastTouchAt < 800) return; // эмуляция мыши после касания
    begin(e, false);
  }
  function onContextMenu(e){
    if(!(st && (st.ready || dragging))) return;
    if(tabOf(e.target)) e.preventDefault();
  }
  function onClickCapture(e){
    if(Date.now() < clickGuardUntil && tabOf(e.target)){
      e.stopPropagation();
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }

  function scheduleApply(){
    if(obsTimer) clearTimeout(obsTimer);
    obsTimer = setTimeout(function(){ obsTimer = null; applyAll(); }, 60);
  }

  function init(d){
    if(deps) return;
    deps = d || {};
    ensureStyle();
    ["settingsTabs", "settingsTabsGear"].forEach(function(id){
      var host = byId(id);
      if(!host) return;
      host.addEventListener("touchstart", onTouchStart, true);
      host.addEventListener("mousedown", onMouseDown, true);
      host.addEventListener("contextmenu", onContextMenu, true);
    });
    document.addEventListener("click", onClickCapture, true);
    applyAll();
    // новые кнопки (вкладки-сайты) встают на сохранённое место, когда появляются
    if(window.MutationObserver){
      observer = new MutationObserver(function(){ if(!applying && !dragging) scheduleApply(); });
      // показ/скрытие язычков (style/class) меняет и показ пустых мест между ними
      layoutObserver = new MutationObserver(function(){ if(!dragging) scheduleLayout(); });
      ["settingsTabs", "settingsTabsGear"].forEach(function(id){
        var host = byId(id);
        if(!host) return;
        observer.observe(host, { childList: true });
        layoutObserver.observe(host, { childList: true, attributes: true, subtree: true, attributeFilter: ["style", "class"] });
      });
    }
  }

  window.TabReorder = {
    init: init,
    busy: function(){ return dragging; }, // идёт перетаскивание (поднятый, но не сдвинутый язычок не считается)
    armed: function(){ return !!(st && (st.ready || dragging)); }, // язычок поднят долгим нажатием (или уже тащится): это жест перестановки
    apply: applyAll,
    layout: function(){ if(deps && !dragging) layoutAll(); },
    hasLayout: hasLayout
  };
})();
