/* hotkeys.js
   Версия: 2.3 (23.12) — эмулированный щипок помечен ltPinch, чтобы стол не принимал его за касание и не глушил мышь.
   Версия: 2.2 (21.12)
   Версия: 1.7 (15.12) — Ctrl+N на экране «Все задачи проекта»: новая задача проекта. Там своя кнопка «+» (`#taskProjectCreateFab`, my.js `openTaskNextPicker`; общая `#taskAddFab` на этом экране скрыта), и клавиша её не находила — ничего не происходило. Теперь нажимается именно она, как пальцем (новая задача привязана к проекту, прокрутка к ней, фокус); работает и когда курсор в строке задачи. Остальные экраны не менялись. Откат: hotkeys.js 1.6.
   Версия: 1.6 (06.12) — горячие клавиши с буквами (Ctrl+N, Ctrl+F) теперь работают и на русской/украинской раскладке: если `ev.key` не латинская буква/цифра, берётся физическая клавиша из `ev.code` (`keyOfEvent`). Раньше на «Столе» (и на вкладках задач) Ctrl+N при включённой кириллице приходил как «ctrl+т», не находился в реестре и ничего не делал. Откат: hotkeys.js 1.5.
   Версия: 1.5 (06.12) — Ctrl+N на вкладке «Стол»: новая задача (нажимает кнопку «Новая задача» `#deskNewTaskBtn`, как палец; desk.js 14.0). Работает и когда на столе выбрана карточка (при выборе панель с кнопкой скрыта, поэтому видимость кнопки не проверяется — достаточно, что стол на экране) и когда курсор в карточке задачи; пока на столе открыто окно (выбор карточки, выбор задачи, ввод текста) — клавиша ничего не делает. Откат: hotkeys.js 1.4.
   Версия: 1.4 (17.11) — Ctrl+N: новая задача на вкладке задач (нажимает кнопку «+» #taskAddFab, как палец: тот же код создания строки, тег, прокрутка, фокус). Работает и когда курсор в строке задачи (прежняя строка при этом сохраняется кнопкой). Откат: hotkeys.js 1.3.
   Версия: 1.3 (16.11) — `HotkeysMod.press(combo)`: вход для оболочки (APK) — Ctrl+стрелки, Ctrl+1…9 и Ctrl+F работают и на вкладках-сайтах, где клавиши ловит их собственный WebView. Откат: hotkeys.js 1.2.
   Версия: 1.2 (16.11) — Ctrl+1…Ctrl+9: прямой переход на N-й язычок нижнего ряда (по порядку на экране; нет такого номера — ничего не делает). Стрелки Ctrl+←/→/↑/↓ остались как были. Откат: hotkeys.js 1.1.
   Версия: 1.1 (16.11) — Ctrl+←/→/↑/↓ работают и в полноэкранном режиме / режиме чтения (язычки там спрятаны: измерение идёт с временно снятым `.reading-mode-active`, `measureWithTabsRevealed`); новая клавиша Ctrl+F — включить/выключить полноэкранный режим (`window.DisplayMode.toggleFullscreen` из my.js; работает и если режим включён кнопкой на экране). Откат: hotkeys.js 1.0.
   Версия: 1.0 (15.11) — горячие клавиши физической (bluetooth) клавиатуры. Первые четыре: Ctrl+←/→ — по язычкам нижнего ряда, Ctrl+↑/↓ — по язычкам бокового ряда.

   Как это устроено
   - Модуль ничего не знает о внутренностях my.js: он работает с тем, что видно на экране, и «нажимает» на язычки так же, как палец (element.click()). Поэтому все
     побочные эффекты обычного нажатия (включение бокового ряда, запоминание вкладки, подсветка, сохранение позиции) срабатывают сами.
   - Текущий язычок определяется по классу .active — его уже ведёт my.js (updateBottomGearButtons / applySideActive).
   - Порядок язычков берётся с экрана (по координатам), а не из списков в коде: переставили язычки (tabreorder.js), скрыли вкладку, добавили сайт в ряд «Интернет» —
     клавиши подхватывают это без правок.
   - Горячие клавиши работают только при открытом окне настроек (в нём живут все вкладки) и не срабатывают, пока курсор в поле ввода или редакторе
     (там Ctrl+стрелки — переход по словам, их отбирать нельзя).

   Как добавить новую горячую клавишу
     HotkeysMod.register("ctrl+shift+k", function(ev){ ...; return true; });   // true — «обработано» (браузерное действие отменяется)
     HotkeysMod.register("ctrl+s", fn, { inEditable: true });                  // inEditable: true — работать и в полях ввода
     HotkeysMod.register("ctrl+arrowup", fn, { always: true });                // always: true — не требовать открытого окна настроек
   Комбинация — модификаторы в любом порядке (ctrl, alt, shift, meta) и клавиша по значению KeyboardEvent.key в нижнем регистре (arrowup, k, f5, ...).
*/
(function(){
  "use strict";

  var ADD_BTN_ID = "settingsTabUserAddBtn"; // «+» ряда «Интернет»: создаёт вкладку-сайт, обходить её клавишами нельзя
  var SIDE_ROWS = ["settingsTabs", "settingsTabsSet2"];      // боковые ряды наборов 1 и 2 (виден один)
  var BOTTOM_ROWS = ["settingsTabsGear", "settingsTabsGearSet2"]; // нижние ряды наборов 1 и 2 (виден один)

  // ---------- реестр ----------
  var registry = Object.create(null);

  function normalize(combo){
    var parts = String(combo || "").toLowerCase().split("+").map(function(s){ return s.trim(); }).filter(Boolean);
    if(!parts.length) return "";
    var key = parts.pop();
    var mods = [];
    ["ctrl", "alt", "shift", "meta"].forEach(function(m){ if(parts.indexOf(m) !== -1) mods.push(m); });
    return mods.concat([key]).join("+");
  }
  // Правый Alt (AltGr): `ev.altKey` у него бывает false (раскладка считает его третьим уровнем), на Windows он приходит как Ctrl+Alt. Поэтому: AltGraph = Alt, Ctrl от AltGr отбрасываем,
  // а для цифр дополнительно помним, что физическая клавиша Alt (AltLeft/AltRight) сейчас зажата.
  var altHeld = false;
  function trackAlt(ev, down){
    var c = ev.code || "", k = ev.key || "";
    if(c === "AltRight" || c === "AltLeft" || k === "Alt" || k === "AltGraph") altHeld = down;
  }
  window.addEventListener("keydown", function(ev){ trackAlt(ev, true); }, true);
  window.addEventListener("keyup", function(ev){ trackAlt(ev, false); }, true);
  window.addEventListener("blur", function(){ altHeld = false; });
  document.addEventListener("visibilitychange", function(){ altHeld = false; });
  function comboOfEvent(ev){
    var mods = [];
    var gr = !!(ev.getModifierState && ev.getModifierState("AltGraph"));
    var key = keyOfEvent(ev);
    var ctrl = !!ev.ctrlKey && !gr;
    var alt = !!ev.altKey || gr;
    if(!alt && !ctrl && !ev.metaKey && altHeld && /^[0-9]$/.test(key)) alt = true;
    if(ctrl) mods.push("ctrl");
    if(alt) mods.push("alt");
    if(ev.shiftKey) mods.push("shift");
    if(ev.metaKey) mods.push("meta");
    return mods.concat([key]).join("+");
  }
  // Клавиша события. На русской/украинской и других не латинских раскладках `ev.key` для Ctrl+N — «т», для Ctrl+F — «а», и комбинация не находилась в реестре
  // (клавиша «ничего не делала»). Физическая клавиша (`ev.code`: KeyN, Digit1) от раскладки не зависит — берём букву/цифру из неё, если `key` не латинская буква или цифра.
  function keyOfEvent(ev){
    var k = String(ev.key || "").toLowerCase(), c = String(ev.code || "");
    if(k.length === 1 && !/[a-z0-9]/.test(k)){
      var m = /^Key([A-Z])$/.exec(c) || /^Digit([0-9])$/.exec(c);
      if(m) return m[1].toLowerCase();
    }
    return k;
  }
  function register(combo, handler, opts){
    var id = normalize(combo);
    if(!id || typeof handler !== "function") return false;
    registry[id] = { handler: handler, inEditable: !!(opts && opts.inEditable), always: !!(opts && opts.always) };
    return true;
  }
  function unregister(combo){ delete registry[normalize(combo)]; }

  // ---------- состояние экрана ----------
  function settingsOpen(){
    var ov = document.getElementById("settingsModalOverlay");
    return !!ov && ov.classList.contains("open");
  }
  function isEditable(el){
    if(!el || el.nodeType !== 1) return false;
    var tag = el.tagName;
    if(tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if(el.isContentEditable) return true;
    return !!(el.closest && el.closest("[contenteditable=''],[contenteditable='true'],.cm-editor"));
  }
  function shown(el){ return !!el && el.getClientRects().length > 0; }

  // ---------- обход язычков ----------
  // видимый ряд из пары (набор 1 / набор 2)
  function visibleRow(ids){
    for(var i = 0; i < ids.length; i++){
      var el = document.getElementById(ids[i]);
      if(el && shown(el)) return el;
    }
    return null;
  }
  // язычки, на которые можно перейти: видимые, не декоративные, не промежуток, не скрытые пользователем, не «+»
  function usableTabs(row, axis){
    if(!row) return [];
    var list = Array.prototype.filter.call(row.querySelectorAll(".settings-tab"), function(b){
      if(b.id === ADD_BTN_ID) return false;
      if(b.disabled) return false;
      if(b.getAttribute("aria-hidden") === "true") return false;
      var c = b.classList;
      if(c.contains("settings-tab-decor") || c.contains("settings-tab-gap") || c.contains("settings-tab-user-hidden")) return false;
      return shown(b);
    });
    list.sort(function(a, b){
      var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      return axis === "x" ? (ra.left - rb.left) : (ra.top - rb.top);
    });
    return list;
  }
  // В полноэкранном режиме и режиме чтения ряды язычков спрятаны (display:none, класс .reading-mode-active на окне настроек) — у них нет размеров, и ни «видимость», ни
  // порядок по координатам не определить. Поэтому измерение идёт с временно снятым классом: всё в одном синхронном проходе, кадр между снятием и возвратом не рисуется,
  // человек ничего не видит. Само нажатие на язычок делается уже после возврата класса — как будто ряды и не показывались.
  function measureWithTabsRevealed(fn){
    var ov = document.getElementById("settingsModalOverlay");
    var hidden = !!ov && ov.classList.contains("reading-mode-active");
    if(hidden) ov.classList.remove("reading-mode-active");
    try{ return fn(); }
    finally{ if(hidden) ov.classList.add("reading-mode-active"); }
  }
  // шаг по кругу: dir = +1 (дальше по экрану: вправо / вниз) или -1 (назад: влево / вверх)
  function stepRow(ids, axis, dir){
    var btn = measureWithTabsRevealed(function(){
      var list = usableTabs(visibleRow(ids), axis);
      if(!list.length) return false;
      var cur = -1;
      for(var i = 0; i < list.length; i++){ if(list[i].classList.contains("active")){ cur = i; break; } }
      var next;
      if(cur === -1) next = dir > 0 ? 0 : list.length - 1;
      else next = (cur + dir + list.length) % list.length;
      if(list.length === 1 && cur === 0) return null; // единственный язычок — переходить некуда, но клавишу не отдаём странице
      return list[next];
    });
    if(btn === false) return false;
    if(btn) { try{ btn.click(); }catch(e){} }
    return true;
  }

  // ---------- первые горячие клавиши ----------
  register("ctrl+arrowright", function(){ return stepRow(BOTTOM_ROWS, "x", +1); });
  register("ctrl+arrowleft",  function(){ return stepRow(BOTTOM_ROWS, "x", -1); });
  register("ctrl+arrowdown",  function(){ return stepRow(SIDE_ROWS, "y", +1); });
  register("ctrl+arrowup",    function(){ return stepRow(SIDE_ROWS, "y", -1); });

  // Ctrl+1…Ctrl+9 — перейти сразу на N-й язычок нижнего ряда (порядок — как на экране слева направо). Если язычков меньше N, клавиша ничего не делает, но и странице не уходит.
  function jumpRow(ids, axis, n){
    var btn = measureWithTabsRevealed(function(){
      var list = usableTabs(visibleRow(ids), axis);
      return list[n - 1] || null;
    });
    if(btn && !btn.classList.contains("active")){ try{ btn.click(); }catch(e){} }
    return true;
  }
  [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(function(n){
    register("ctrl+" + n, function(){ return jumpRow(BOTTOM_ROWS, "x", n); });
  });

  // Ctrl+N — новая задача. Нажимает ту же кнопку «+» (#taskAddFab), что и палец, поэтому всё остальное (тег фильтра, прокрутка к новой строке, фокус, сохранение уже набранной строки)
  // делает прежний обработчик. Клавиша срабатывает только там, где кнопка «+» сейчас видна (вкладки задач и экран «Все задачи проекта» со своей «+»; на «Общих задачах» у наблюдателя, в заметках, книгах и на карточке
  // проекта кнопки нет — тогда клавиша ничего не делает). Работает и в строке задачи, чтобы можно было сразу набирать следующую.
  register("ctrl+n", function(){
    // «Стол»: та же кнопка «Новая задача», что и под пальцем (новая пустая задача сразу в правке; проект — страницы стола). Кнопка может быть скрыта вместе с панелью
    // (выбрана карточка/рисунок) — важно только, что стол сейчас на экране
    var dn = document.getElementById("deskNewTaskBtn"), droot = document.getElementById("deskTabRoot");
    if(dn && droot && shown(droot)){
      if(droot.querySelector(".desk-dlg.on, .desk-pick.on, .desk-tp.on")) return true; // открыто окно стола — не мешаем ему (и браузеру новое окно не открываем)
      try{ dn.click(); }catch(e){ return false; }
      return true;
    }
    // «Все задачи проекта»: у экрана своя кнопка «+» (создаёт задачу, привязанную к проекту); общая #taskAddFab здесь скрыта. Кнопка есть в DOM только пока экран открыт
    var pfab = document.getElementById("taskProjectCreateFab");
    if(pfab && shown(pfab)){
      try{ pfab.click(); }catch(e){ return false; }
      return true;
    }
    var fab = document.getElementById("taskAddFab");
    if(!fab || !fab.classList.contains("visible") || !shown(fab)) return false;
    try{ fab.click(); }catch(e){ return false; }
    return true;
  }, { inEditable: true });

  // Ctrl+F — полноэкранный режим: первое нажатие включает, повторное выключает. Работает и тогда, когда режим включён кнопкой на экране (общий флаг, одна и та же
  // функция, что у кнопки в нижней панели: my.js → window.DisplayMode). Не требует открытого окна настроек и работает в полях ввода (браузерный поиск по Ctrl+F здесь отдан приложению).
  register("ctrl+f", function(){
    var dm = window.DisplayMode;
    if(!dm || typeof dm.toggleFullscreen !== "function") return false;
    dm.toggleFullscreen();
    return true;
  }, { always: true, inEditable: true });

  // ---------- диспетчер ----------
  document.addEventListener("keydown", function(ev){
    if(ev.defaultPrevented || ev.isComposing || ev.repeat) return;
    if(!ev.key) return;
    var entry = registry[comboOfEvent(ev)];
    if(!entry) return;
    if(!entry.always && !settingsOpen()) return;
    if(!entry.inEditable && isEditable(ev.target)) return;
    var handled = false;
    try{ handled = entry.handler(ev) === true; }catch(e){ try{ console.error("[hotkeys]", e); }catch(_){} }
    if(handled){ ev.preventDefault(); ev.stopPropagation(); }
  }, true);

  // Нажатие из оболочки: на вкладках-сайтах и «Claude» клавиши ловит их собственный WebView, страница приложения события не получает — оболочка присылает комбинацию сама
  // (`ctrl+arrowright`, `ctrl+3`, …). Поле ввода уже проверено на стороне сайта, поэтому здесь его нет; остальные условия те же, что у обычного нажатия.
  function press(combo){
    var entry = registry[normalize(combo)];
    if(!entry) return false;
    if(!entry.always && !settingsOpen()) return false;
    var handled = false;
    try{ handled = entry.handler({ key: String(combo).split("+").pop(), fromNative: true, preventDefault: function(){}, stopPropagation: function(){} }) === true; }catch(e){ try{ console.error("[hotkeys]", e); }catch(_){} }
    return handled;
  }

  window.HotkeysMod = { register: register, unregister: unregister, press: press };

  // ---------- щипок на тачпаде (Windows) ----------
  // WebView2/Chromium присылает щипок тачпада как wheel с ctrlKey (так же приходит Ctrl+колесо). Превращаем его в касание двумя
  // «пальцами» под курсором — тогда работают те же обработчики щипка, что и на сенсорном экране (стол, окно книги, PDF и т. д.).
  // Кто обрабатывает такой wheel сам (календарь, фоторедактор, просмотр картинки), вызывает preventDefault — их не трогаем.
  // Касания — обычные события с полями touches/changedTouches: на ПК без сенсорного экрана Touch и TouchEvent в Chromium не существует.
  if(/Windows/i.test(navigator.userAgent)){
    var GAP = 100;        // начальное расстояние между «пальцами», px
    var IDLE_MS = 220;    // столько тишины — жест окончен
    var pinch = null;     // { el, x, y, s, used, timer, ids }
    var nextId = 9000;
    var inApp = function(){ return !!window.LifeTrackerWin; };

    var finger = function(p, i, x){
      return { identifier: p.ids[i], target: p.el, clientX: x, clientY: p.y, pageX: x + window.scrollX, pageY: p.y + window.scrollY, screenX: x, screenY: p.y, radiusX: 1, radiusY: 1, force: 1 };
    };
    var pair = function(p){ var h = GAP * p.s / 2; return [finger(p, 0, p.x - h), finger(p, 1, p.x + h)]; };
    // true — обработчик вызвал preventDefault, то есть жест кому-то нужен
    var send = function(p, type, touches, changed){
      var ev = new Event(type, { bubbles: true, cancelable: true, composed: true });
      var def = function(k, v){ try{ Object.defineProperty(ev, k, { value: v }); }catch(err){} };
      def("ltPinch", true); // не настоящее касание: мышь сразу после щипка не игнорируется (desk.js)
      def("touches", touches); def("targetTouches", touches); def("changedTouches", changed);
      def("ctrlKey", false); def("shiftKey", false); def("altKey", false); def("metaKey", false);
      return !p.el.dispatchEvent(ev);
    };
    var finish = function(){
      var p = pinch;
      if(!p) return;
      pinch = null;
      clearTimeout(p.timer);
      send(p, "touchend", [], pair(p));
    };

    var logged = 0;
    var note = function(txt){ try{ if(logged < 12 && window.Debug && window.Debug.log){ logged++; window.Debug.log("щипок: " + txt); } }catch(err){} };
    if(inApp()) note("оболочка Windows" + (window.LifeTrackerWin.pinchZoom ? ", масштаб WebView2 включён" : " СТАРАЯ: масштаб WebView2 выключен, щипок не придёт — обновите exe"));
    window.addEventListener("wheel", function(e){
      if(e.ctrlKey) note("wheel ctrl dy=" + (Math.round(e.deltaY * 100) / 100) + " отменён=" + e.defaultPrevented + " на " + ((e.target && e.target.id) || (e.target && e.target.className) || (e.target && e.target.tagName)));
      if(!e.ctrlKey || e.defaultPrevented){ finish(); return; }
      if(inApp()) e.preventDefault(); // в приложении щипок и Ctrl+колесо не должны менять масштаб всей страницы
      var p = pinch;
      if(!p){
        var el = document.elementFromPoint(e.clientX, e.clientY);
        if(!el) return;
        p = pinch = { el: el, x: e.clientX, y: e.clientY, s: 1, used: false, timer: 0, ids: [nextId++, nextId++] };
        // сначала один «палец» точно под курсором (выбирает предмет, как касание), затем второй
        var one = finger(p, 0, p.x);
        send(p, "touchstart", [one], [one]);
        var two = pair(p);
        if(send(p, "touchstart", two, [two[1]])) p.used = true;
      }
      var k = e.deltaMode === 1 ? 16 : 1; // дельта в строках → примерно в пикселях
      var dy = Math.max(-30, Math.min(30, e.deltaY * k));
      p.s = Math.max(0.1, Math.min(10, p.s * Math.exp(-dy * 0.01)));
      var now = pair(p);
      if(send(p, "touchmove", now, now)) p.used = true;
      // в обычном браузере браузерный масштаб гасим только там, где щипок кому-то нужен
      if(p.used) e.preventDefault();
      clearTimeout(p.timer);
      p.timer = setTimeout(finish, IDLE_MS);
    }, { passive: false });
    window.addEventListener("mousedown", finish, true);
    window.addEventListener("blur", finish);
    // сенсорный экран: щипок двумя пальцами не должен масштабировать всю страницу (масштаб WebView2 включён ради тачпада)
    if(inApp()){
      var st = document.createElement("style");
      st.textContent = "html,body{touch-action:pan-x pan-y;}";
      (document.head || document.documentElement).appendChild(st);
    }
    // масштаб страницы клавишами (Ctrl + «+», «−», «0») в приложении не нужен
    window.addEventListener("keydown", function(e){
      if(!inApp() || !e.ctrlKey || e.altKey) return;
      if(e.key === "+" || e.key === "=" || e.key === "-" || e.key === "_" || e.key === "0" || e.code === "NumpadAdd" || e.code === "NumpadSubtract") e.preventDefault();
    }, true);
  }
})();
