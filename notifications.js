/* ===========================================================================
   notifications.js
   Версия: 5.3 (20.12) — Windows-клиент (windows/): пока окно не на переднем плане (трей, свёрнуто, активно другое окно), напоминания показывает оболочка (тост), а страница свою карточку откладывает — как при `document.hidden` в APK (`shellBackground`, опрос `LifeTrackerWinNotify.isBackground`). В APK и в браузере объекта нет, ничего не меняется. Откат: notifications.js 5.2.
   Версия: 5.2 (09.12) — простые отправки по часам делает сама оболочка (ScheduledSend.kt, my.js): `schedule()` сообщает ей список через `deps.armSends` и не просит будильник будить страницу по тем отправкам, которые оболочка взяла на себя; `runSends()` первым делом забирает итоги оболочки (`deps.reconcileSends`). Остальные отправки (картинки, «+N+», перерыв, другое устройство, нет свободного агента) идут как раньше: будильник будит страницу (5.1). Откат: notifications.js 5.1.
   Версия: 5.1 (04.12) — отправка задачи агенту «по часам» при свёрнутом приложении: срок наступал, а задача уходила, только когда пользователь заходил в приложение (в свёрнутом APK страница стоит на паузе, её таймеры — тоже). Теперь `schedule` сообщает оболочке ближайший срок отправки (`pushSendWake` → `LifeTrackerNative.taskSendWakeSet`), оболочка ставит на него точный будильник и в этот момент будит страницу вызовом `window.__ltSendWake` (в `start`) — наступившие сроки уходят через `runSends` как обычно. Срок со статусом «ждём агента» (`sendRetry`) тоже идёт будильником. Откат: notifications.js 5.0.
   Версия: 5.0 (28.11) — структурная правка: срок у ЗАДАЧИ (не карточки) больше не напоминание, а время отправки задачи свободному агенту Claude. Новый dep `sendDueTask(task, at)` (my.js) → `{state: "sent" | "skip" | "wait", retryAt}`; новая функция `runSends` (зовётся в начале каждого `tick`, в том числе когда приложение не на экране) вызывает его для наступивших сроков; "wait" (нет свободного агента) — повтор в `retryAt`, срок «показанным» не помечается. Уведомления и карточки-напоминания по задачам не показываются, в оболочку (`pushNative`) задачи не уходят — только карточки вкладки 9, их напоминания прежние. Без dep `sendDueTask` всё работает как в 4.5. Откат: notifications.js 4.5.
   Версия: 4.5 (24.10) — в журнале событий у карточек «Было/Будет показано напоминание «…»» без «по карточке».
   Версия: 4.4 (24.10) — `pushNative` передаёт оболочке `repeatKind` (карточка «Напоминание»).
   Версия: 4.3 (24.10) — события для центра событий (`eventlog.js`): `logReminderShown`, провайдер предстоящих напоминаний (`EventLog.setUpcomingProvider`), запись напоминаний, показанных оболочкой.
   Версия: 4.2 (17.10) — структурная правка: напоминания карточек вкладки 9 (id вида `card:<id>`, их отдаёт getRemindableTasks из my.js): клик по уведомлению ведёт к карточке (`openCardFromReminder`), у карточек нет «Готово/Завтра» (в окне, в браузерном уведомлении) и показывается плашка вместо карточки задачи; в снимок для оболочки добавлено `repeatDays`; в окне даты/времени слева появляется кнопка «повтор» (`opts.onRepeat`, периоды 1,2,3,5,10,14,21,30,60,90,180 дней, после 180 и долгое удержание — выключение). Откат: notifications.js 4.1.
   Версия: 4.1 (07.10) — шаг 5 переезда в APK (ПЕРЕЕЗД_В_APK.md): в нативной оболочке (есть window.LTNotify, см.
   native-shell.js) напоминания показывает ОБОЛОЧКА — точным будильником, при закрытом приложении тоже. Страница лишь
   присылает ей снимок напоминаний (pushNative: невыполненные задачи со сроком, которые ещё не показаны) и настройки
   слежения за общими задачами (dep getGroupWatch), а забирает обратно: что уже показано (чтобы не дублировать карточкой),
   нажатия «✓ Готово»/«Завтра» и клики по уведомлениям (syncFromNative → handleNotificationAction). Пока приложение на
   экране, срабатывание остаётся за страницей (карточка внутри приложения, как раньше). В браузере (PWA) ничего не
   изменилось. Новые deps: getGroupWatch. Исправлено: snoozeTask/completeTask теперь реально передаются из my.js.
   Версия: 4.0 (29.09) — структурная правка (ТЗ пользователя от 29.09): (1) плашка даты/времени без галочки: нажатие на часы задачи само ставит напоминание на «сегодня + 30 минут» (`defaultTimestamp`), плашка открывается уже с этими датой и временем; любое изменение даты/времени в плашке сохраняется сразу (`commit`), клик мимо плашки просто закрывает её; снять — долгое нажатие на часы; (2) плашка закрывается свайпом по любому месту мимо неё (touchstart/touchmove на документе, порог `SWIPE_CLOSE_PX`); (3) потеря разрешения на уведомления — сразу запрос заново (`ensurePermission`: при старте, возврате в приложение и первом касании); (4) плашка следует за кнопкой через `opts.getAnchorEl` (строка перерисовывается после каждого сохранения). Экспорт: + requestPermissionIfNeeded, defaultTimestamp.
   Версия: 3.4 (21.09) — галочка плашки даты/времени стала таким же круглым пузырём, как пузырь даты (класс `.reminder-bubble .reminder-bubble-date`, вместо `.mdeditor-fab-btn`); размер `--rb` замеряется временной пробной кнопкой `.mdeditor-fab-btn` внутри плашки.
   Версия: 3.3 (19.09) — из плашки выбора даты/времени убран крестик: остались
   пузыри даты и времени и галочка; отмена — клик мимо плашки (или «Назад»).
   Версия: 3.2 (19.09) — структурная правка: (1) вторая кнопка уведомления —
   «Завтра» (action "tomorrow": напоминание переносится на завтра в то же время
   суток, приложение выходит вперёд, плашка с новым сроком), вместо «Отложить»
   (короткую отсрочку теперь делает системное меню Android; пузыри 30/60/2/8/24
   остаются в карточке после клика по самому уведомлению); (2) при открытии
   задачи из уведомления/карточки её текст мигает — серый/чёрный три раза
   (flashTask, класс .task-text-flash в modals.css). Новые функции:
   tomorrowSameTime, flashTask, openTaskAndFlash.
   Версия: 3.1 (19.09) — структурная правка: у системного уведомления две
   кнопки — «✓ Готово» (action "done": задача выполнена) и «Отложить» (action
   "snooze" — с 3.2 заменена на «Завтра»), плюс
   вибрация (NOTIFY_VIBRATE) и renotify. Новые функции getNotificationActions,
   handleNotificationAction.
   Парная правка sw.js сделана: notificationclick кладёт в кэш "reminder-click-temp"
   {taskId, action, at} (см. consumePendingClick).
   Версия: 3.0 (19.09) — структурная правка: карточка-напоминание внутри
   приложения (showTaskCard/hideTaskCard) — текст задачи +
   пузыри «отложить» 30, 60 (минут) и 2, 8, 24 (часов) + крестик (закрыть) +
   галочка (задача выполнена). Показывается: когда напоминание сработало при
   открытом приложении (системное уведомление в этом случае не дублируется),
   когда системных уведомлений нет (нет разрешения), и после клика по
   системному уведомлению (Android не умеет в уведомлении столько кнопок —
   поэтому после клика открывается задача и над ней эта карточка). Новые деп-ы:
   snoozeTask(id, ts), completeTask(id).
   Версия: 2.1 (19.09) — плашка: высота пузырей = высота кнопок крестик/галочка
   (замер в момент показа, CSS-переменная --rb); затемнения нет (клик мимо — по
   документу, гасится и означает отмену); плашка стоит НАД кнопкой-часами задачи
   (opts.anchorEl из my.js), серединой ровно над ней, смещается только если у
   края экрана не помещается; следует за прокруткой; нет якоря — как раньше у
   нижнего края/над клавиатурой.
   Версия: 2.0 (19.09) — структурная правка: диалог напоминания переделан из
   модального окна в компактную плашку (как единая плашка-подтверждение
   openAppConfirmBar в my.js): прижата к правому краю, стоит над клавиатурой
   (если она открыта) либо у нижнего края, затемнение позади. Ряд слева
   направо: круглый пузырь даты (иконка календаря, после выбора — число), овальный
   пузырь времени (иконка часов, после выбора — 8:00/23:00), крестик-отмена,
   галочка-сохранить. Клик мимо (по затемнению) = крестик. Кнопки «Удалить
   напоминание» в плашке нет — напоминание снимается долгим нажатием на часы в строке
   задачи. Новые внутренние функции: closeBar, placeBar.
   Версия: 1.0 (19.09) — новый файл. ТЗ пользователя от 19.09: напоминание для
   задачи на конкретные дату и время. ВСЕ уведомления приложения (в том числе
   будущие) живут в этом файле — my.js лишь хранит поле задачи и рисует
   пиктограмму-часы.

   Что здесь есть сейчас:
   1) Плашка выбора даты и времени (openReminderDialog). Два пузыря
      «Дата»/«Время»; по нажатию открывается НАТИВНОЕ окно Android (календарь /
      часы — как в приложениях Google), поэтому свой календарь не пишем.
      Скрытые <input type="date">/<input type="time"> лежат в самой плашке,
      showPicker() зовётся прямо из клика по кнопке (нужен жест пользователя).
   2) Планировщик (start/schedule/tick): раз в ≤30 сек и точно к ближайшему
      сроку проверяет задачи с полем c.remindAt (мс, локальное время) и
      показывает уведомление. Проверка также срабатывает при возврате в
      приложение (visibilitychange/focus/pageshow) и при запуске — так
      просроченные, пока приложение было закрыто, напоминания показываются
      при первом же открытии.
   3) Показ: системное уведомление через ServiceWorkerRegistration.
      showNotification (единственный способ на Android), если разрешение
      выдано; иначе — плашка внутри приложения (showBanner).
   4) Клик по уведомлению: sw.js (notificationclick) кладёт id задачи во
      временный кэш "reminder-click-temp" и будит страницу сообщением
      REMINDER_CLICK; страница забирает запись (consumePendingClick) и
      открывает вкладку с задачей через деп openTaskFromReminder — тот же
      приём, что у share-target (кэш вместо адресной строки, чтобы холодный
      запуск работал офлайн).

   ⚠️ Ограничение платформы: без своего сервера PWA не может гарантированно
   показать уведомление в точное время, когда приложение ПОЛНОСТЬЮ закрыто
   (запланированные уведомления Chrome не поддерживает, push требует
   серверной части). Пока приложение открыто/в фоне — срабатывает вовремя; при
   закрытом — при следующем открытии. Доставка при закрытом приложении —
   отдельная задача (нужен серверный компонент).

   С 5.0 у ЗАДАЧ срок — время отправки свободному агенту Claude (runSends), уведомления по задачам не показываются; напоминания остались только у карточек вкладки 9.
   Данные: c.remindAt у задачи (число, мс; null/нет — срока нет).
   Какие уведомления УЖЕ показаны — localStorage "taskRemindersFired_v1"
   ({id: remindAt}, только на этом устройстве): если срок поменяли — значение
   отличается и уведомление сработает заново.

   Контракт deps: modalBox, modalOverlay, modalHeader, bindClose, closeModal
   (после v2.0 плашкой не используются, оставлены для совместимости),
   getRemindableTasks() -> [{id, c}], openTaskFromReminder(id),
   snoozeTask(id, ts) — новый срок напоминания, completeTask(id) — задача выполнена.
   Экспорт: start, schedule, openReminderDialog, formatReminder, isSupported,
   showBanner.
   =========================================================================== */

window.initNotificationsModule = function(deps){
  "use strict";
  var modalBox = deps.modalBox;
  var modalOverlay = deps.modalOverlay;
  var modalHeader = deps.modalHeader;
  var bindClose = deps.bindClose;
  var closeModal = deps.closeModal;
  var getRemindableTasks = deps.getRemindableTasks;
  var openTaskFromReminder = deps.openTaskFromReminder || function(){};
  var openCardFromReminder = deps.openCardFromReminder || function(){}; // напоминания карточек (id «card:<id>»)
  function isCardId(id){ return String(id || "").indexOf("card:") === 0; }
  // срок задачи (не карточки) — время отправки агенту, а не напоминание (см. runSends)
  function isSendTask(t){ return !!sendDueTask && !!t && !isCardId(t.id); }
  var snoozeTask = deps.snoozeTask || function(){};
  var completeTask = deps.completeTask || function(){};
  var getGroupWatch = deps.getGroupWatch || function(){ return null; };
  var sendDueTask = deps.sendDueTask || null; // отправка задачи агенту в заданное время (my.js); null — задачи напоминают, как раньше
  var armSends = deps.armSends || null;           // (items [{task, at}]) → {id: true}: какие отправки взяла на себя оболочка (my.js, claudeScheduledSync)
  var reconcileSends = deps.reconcileSends || null; // забрать итоги отправок, сделанных оболочкой (my.js, claudeScheduledReconcile)

  // Нативная оболочка (APK): уведомления показывает она. null — обычный браузер/PWA.
  var NT = (window.LTNotify && window.LTNotify.available) ? window.LTNotify : null;
  // Windows-клиент: окно не на переднем плане — напоминание показывает оболочка (тост), страница откладывает карточку. Вне Windows-клиента всегда false.
  function shellBackground(){
    try{ return !!(window.LifeTrackerWinNotify && typeof window.LifeTrackerWinNotify.isBackground === "function" && window.LifeTrackerWinNotify.isBackground()); }
    catch(e){ return false; }
  }

  var FIRED_KEY = "taskRemindersFired_v1";
  var FIRED_KEEP_MS = 60 * 24 * 60 * 60 * 1000; // забываем записи старше ~двух месяцев
  var CLICK_CACHE = "reminder-click-temp";      // то же имя в sw.js
  var CLICK_KEY = "click";
  var TICK_MAX_MS = 30000;
  var MAX_SINGLE_NOTIFICATIONS = 8;
  var NOTIFY_VIBRATE = [250, 120, 250, 120, 500]; // рисунок вибрации, мс (вибрация/пауза/...)
  var LATE_MS = 2 * 60 * 1000;                  // «просрочено» — дописываем исходное время

  function log(msg){
    if(window.Debug && window.Debug.log) window.Debug.log("notifications: " + msg);
  }

  // ---------------------------------------------------------------- время

  function pad2(n){ return (n < 10 ? "0" : "") + n; }
  function toDateValue(ts){
    var d = new Date(ts);
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }
  function toTimeValue(ts){
    var d = new Date(ts);
    return pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }
  // "YYYY-MM-DD" + "HH:MM" -> мс (локальное время устройства); NaN при мусоре
  function parseLocal(dateStr, timeStr){
    var dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || "");
    var tm = /^(\d{2}):(\d{2})/.exec(timeStr || "");
    if(!dm || !tm) return NaN;
    return new Date(+dm[1], +dm[2] - 1, +dm[3], +tm[1], +tm[2], 0, 0).getTime();
  }
  function formatDateLong(ts){
    try{
      return new Date(ts).toLocaleDateString("ru-RU", {weekday: "short", day: "numeric", month: "long", year: "numeric"});
    }catch(e){ return toDateValue(ts); }
  }
  // короткая подпись для подсказки кнопки и текста уведомления: «19 сентября, 15:30»
  // (год добавляется, только если он не текущий)
  function formatReminder(ts){
    var d = new Date(ts);
    var opts = {day: "numeric", month: "long"};
    if(d.getFullYear() !== new Date().getFullYear()) opts.year = "numeric";
    var datePart;
    try{ datePart = d.toLocaleDateString("ru-RU", opts); }catch(e){ datePart = toDateValue(ts); }
    return datePart + ", " + toTimeValue(ts);
  }
  // стартовое значение для нового напоминания: сейчас + 30 минут (секунды обнуляются,
  // чтобы показанное время совпадало со временем срабатывания)
  var DEFAULT_OFFSET_MIN = 30;
  function defaultTimestamp(){
    var d = new Date(Date.now() + DEFAULT_OFFSET_MIN * 60000);
    d.setSeconds(0, 0);
    return d.getTime();
  }

  // ------------------------------------------------------- разрешение/показ

  function isSupported(){ return !!NT || typeof Notification !== "undefined"; }

  // Разрешение в оболочке: системный запрос — один раз за запуск; если выключено насовсем — плашка, по нажатию
  // открываются настройки уведомлений приложения.
  var nativePermAsked = false, nativeDeniedShown = false;
  function nativeEnsurePermission(){
    var st = NT.state();
    if(!st || st.permission) return;
    if(st.canRequest && !nativePermAsked){ nativePermAsked = true; NT.requestPermission(); return; }
    if(nativeDeniedShown) return;
    nativeDeniedShown = true;
    showBanner("Уведомления выключены для приложения — напоминания придут только внутри него. Нажмите, чтобы открыть настройки.",
      function(){ NT.openNotifySettings(); }, true);
  }

  var permRequestPending = false;
  var deniedBannerShown = false;
  function requestPermissionIfNeeded(){
    if(!isSupported()) return;
    if(NT){ nativeEnsurePermission(); return; }
    if(Notification.permission === "default"){
      if(permRequestPending) return;
      permRequestPending = true;
      try{
        var p = Notification.requestPermission();
        if(p && p.then){
          p.then(function(result){
            permRequestPending = false;
            if(result !== "granted") showBanner("Уведомления не разрешены — напоминание покажется только внутри приложения.");
          }, function(){ permRequestPending = false; });
        }else{
          permRequestPending = false; // старый колбэчный вариант API
        }
      }catch(e){ permRequestPending = false; log("requestPermission: " + (e && e.message ? e.message : e)); }
    }else if(Notification.permission === "denied"){
      showBanner("Уведомления запрещены в настройках браузера — напоминание покажется только внутри приложения.");
    }
  }
  // ТЗ 29.09: если приложение потеряло разрешение (статус снова «default») — сразу просим заново.
  // «denied» повторным запросом не исправить (браузер его не покажет) — только один раз за сеанс
  // напоминаем плашкой. Если запрос без касания браузер проигнорировал — повторяем на первом касании.
  function ensurePermission(){
    if(!isSupported()) return;
    if(NT){ nativeEnsurePermission(); return; }
    if(Notification.permission === "default") requestPermissionIfNeeded();
    else if(Notification.permission === "denied" && !deniedBannerShown){
      deniedBannerShown = true;
      showBanner("Уведомления запрещены в настройках браузера — включите их для приложения, иначе напоминания покажутся только внутри него.");
    }
  }

  var bannerEl = null, bannerTimer = null;
  function hideBanner(){
    if(bannerTimer){ clearTimeout(bannerTimer); bannerTimer = null; }
    if(bannerEl && bannerEl.parentNode) bannerEl.parentNode.removeChild(bannerEl);
    bannerEl = null;
  }
  // плашка внутри приложения: запасной путь, когда системное уведомление
  // недоступно; onTap (необязательный) — например, открыть задачу
  function showBanner(text, onTap, sticky){
    hideBanner();
    bannerEl = document.createElement("div");
    bannerEl.className = "app-reminder-banner";
    bannerEl.textContent = text;
    bannerEl.addEventListener("click", function(){
      hideBanner();
      if(onTap) onTap();
    });
    document.body.appendChild(bannerEl);
    if(!sticky) bannerTimer = setTimeout(hideBanner, 8000);
  }

  function cleanText(text){
    var t = String(text || "").replace(/!\[\[[^\]]*\]\]/g, "[изображение]").replace(/\s+/g, " ").trim();
    if(!t) return "Задача без названия";
    return t.length > 140 ? t.slice(0, 137) + "…" : t;
  }

  function showSystemNotification(title, options){
    var canUseSw = "serviceWorker" in navigator && (location.protocol === "http:" || location.protocol === "https:");
    if(canUseSw){
      // ready может не разрешиться, если воркер не зарегистрирован — не ждём дольше 3 сек
      var timeout = new Promise(function(_, reject){ setTimeout(function(){ reject(new Error("sw not ready")); }, 3000); });
      return Promise.race([navigator.serviceWorker.ready, timeout]).then(function(reg){
        return reg.showNotification(title, options);
      });
    }
    return new Promise(function(resolve){
      // конструктор Notification не принимает actions (TypeError) — убираем
      var plain = {};
      Object.keys(options).forEach(function(k){ if(k !== "actions") plain[k] = options[k]; });
      var n = new Notification(title, plain);
      n.onclick = function(){
        try{ window.focus(); }catch(e){}
        if(options.data && options.data.taskId) openFromNotification(options.data.taskId);
        n.close();
      };
      resolve();
    });
  }

  // ----------------------------------------------- карточка-напоминание

  var SNOOZE_OPTIONS = [
    {label: "30", minutes: 30,      title: "Отложить на 30 минут"},
    {label: "60", minutes: 60,      title: "Отложить на 60 минут"},
    {label: "2",  minutes: 2 * 60,  title: "Отложить на 2 часа", afterSep: true},
    {label: "8",  minutes: 8 * 60,  title: "Отложить на 8 часов"},
    {label: "24", minutes: 24 * 60, title: "Отложить на 24 часа"}
  ];
  var stackEl = null;
  var cardEls = {}; // taskId -> элемент карточки

  function ensureStack(){
    if(stackEl && stackEl.parentNode) return stackEl;
    stackEl = document.createElement("div");
    stackEl.className = "app-reminder-stack";
    document.body.appendChild(stackEl);
    return stackEl;
  }
  function hideTaskCard(id){
    var el = cardEls[id];
    if(el && el.parentNode) el.parentNode.removeChild(el);
    delete cardEls[id];
    if(stackEl && !stackEl.children.length && stackEl.parentNode){
      stackEl.parentNode.removeChild(stackEl);
      stackEl = null;
    }
  }

  // text — уже очищенный текст задачи; at — исходный срок (для подписи просроченных)
  function showTaskCard(id, text, at){
    hideTaskCard(id);
    var body = text;
    if(at && Date.now() - at > LATE_MS) body += "\n(" + formatReminder(at) + ")";
    var card = document.createElement("div");
    card.className = "app-reminder-card";
    var textEl = document.createElement("div");
    textEl.className = "app-reminder-card-text";
    textEl.textContent = body;
    card.appendChild(textEl);

    var row = document.createElement("div");
    row.className = "app-reminder-card-row";
    SNOOZE_OPTIONS.forEach(function(o){
      if(o.afterSep){
        var sep = document.createElement("span");
        sep.className = "app-reminder-card-sep";
        row.appendChild(sep);
      }
      var b = document.createElement("button");
      b.type = "button";
      b.className = "reminder-bubble reminder-bubble-snooze";
      b.textContent = o.label;
      b.title = o.title;
      b.addEventListener("click", function(e){
        e.stopPropagation();
        hideTaskCard(id);
        snoozeTask(id, Date.now() + o.minutes * 60000);
        schedule();
      });
      row.appendChild(b);
    });
    var spacer = document.createElement("span");
    spacer.className = "app-reminder-card-spacer";
    row.appendChild(spacer);
    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "mdeditor-fab-btn";
    closeBtn.title = "Закрыть";
    closeBtn.innerHTML = ICON_CROSS;
    closeBtn.addEventListener("click", function(e){ e.stopPropagation(); hideTaskCard(id); });
    row.appendChild(closeBtn);
    var doneBtn = document.createElement("button");
    doneBtn.type = "button";
    doneBtn.className = "mdeditor-fab-btn";
    doneBtn.title = "Задача выполнена";
    doneBtn.innerHTML = ICON_CHECK;
    doneBtn.addEventListener("click", function(e){
      e.stopPropagation();
      hideTaskCard(id);
      completeTask(id);
      schedule();
    });
    row.appendChild(doneBtn);
    card.appendChild(row);

    // тап по тексту — открыть задачу (карточка закрывается)
    textEl.addEventListener("click", function(){
      hideTaskCard(id);
      openTaskAndFlash(id);
    });
    ensureStack().appendChild(card);
    cardEls[id] = card;
    // размер пузырей = размер кнопок крестик/галочка
    var h = doneBtn.getBoundingClientRect().height;
    if(h > 0) card.style.setProperty("--rb", Math.round(h * 10) / 10 + "px");
  }

  // ------------------------------------------- мигание текста задачи

  // серый/чёрный три раза (CSS-анимация .task-text-flash), чтобы среди всех
  // строк сразу было видно, какая задача пришла из уведомления. Строка
  // появляется не сразу (переключение вкладки + прокрутка к ней в
  // openReminderTask), поэтому ищем её до ~2.5 сек и стартуем не раньше
  // чем через 350 мс, когда прокрутка уже встала на место
  var FLASH_START_MIN_MS = 350;
  var FLASH_GIVE_UP_MS = 2500;
  function flashTask(id, giveUpMs){
    var startedAt = Date.now();
    var giveUp = giveUpMs || FLASH_GIVE_UP_MS;
    (function attempt(){
      var el = null;
      var rows = document.querySelectorAll('.task-body[data-id="' + id + '"]');
      for(var i = 0; i < rows.length && !el; i++){
        if(rows[i].offsetParent === null) continue;
        el = rows[i].querySelector(".task-text-view") || rows[i].querySelector(".task-editable");
      }
      var waited = Date.now() - startedAt;
      if(el && waited >= FLASH_START_MIN_MS){
        el.classList.remove("task-text-flash");
        void el.offsetWidth; // перезапуск анимации
        el.classList.add("task-text-flash");
        el.addEventListener("animationend", function done(){
          el.classList.remove("task-text-flash");
          el.removeEventListener("animationend", done);
        });
        return;
      }
      if(waited < giveUp) setTimeout(attempt, 100);
    })();
  }
  // giveUpMs: общая задача из уведомления, пришедшего при закрытом приложении, подтягивается из сети после открытия
  // вкладки — строку ждём дольше
  function openTaskAndFlash(id, giveUpMs){
    openTaskFromReminder(id);
    flashTask(id, giveUpMs);
  }

  function findTask(id){
    var list = [];
    try{ list = getRemindableTasks() || []; }catch(e){}
    for(var i = 0; i < list.length; i++){ if(list[i].id === id) return list[i]; }
    return null;
  }

  // две кнопки уведомления: «✓ Готово» и «Завтра» (Chrome для Android показывает не больше двух;
  // Notification.maxActions = 0 — кнопок нет вообще)
  function getNotificationActions(){
    var max = (typeof Notification !== "undefined" && typeof Notification.maxActions === "number") ? Notification.maxActions : 2;
    var all = [
      {action: "done", title: "✓ Готово"},
      {action: "tomorrow", title: "Завтра"}
    ];
    return all.slice(0, Math.max(0, max));
  }

  // завтра в то же время суток, что было у напоминания (нет срока — как сейчас)
  function tomorrowSameTime(baseTs){
    var b = new Date(baseTs || Date.now());
    var d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(b.getHours(), b.getMinutes(), 0, 0);
    return d.getTime();
  }

  // что делать после клика по уведомлению или его кнопке
  function handleNotificationAction(id, action, kind, at){
    // карточка вкладки 9: у неё нет «Готово/Завтра», клик по уведомлению ведёт к карточке в сетке (с жирной обводкой)
    if(isCardId(id)){ if(!action) openCardFromReminder(String(id).slice(5)); return; }
    // уведомление о новой общей задаче (my.js, 28.09): только открыть вкладку и
    // подсветить строку — без карточки-напоминания (отложить/готово там не нужны)
    if(kind === "group-task-new"){ openTaskAndFlash(id, NT ? 10000 : 0); return; }
    if(action === "done"){
      var t = findTask(id);
      var text = t ? cleanText(t.c && t.c.text) : "";
      completeTask(id);
      schedule();
      showBanner("Задача выполнена" + (text ? ": " + text : ""));
      return;
    }
    if(action === "tomorrow"){
      var task = findTask(id);
      if(!task || (task.c && task.c.checked === true)) return;
      // в оболочке срок «завтра» уже посчитан и записан там (at) — берём его, чтобы данные и будильник совпали
      var ts = (typeof at === "number" && at > 0) ? at : tomorrowSameTime(getRemindAt(task));
      snoozeTask(id, ts);
      schedule();
      showBanner("Напоминание перенесено на " + formatReminder(ts) + ": " + cleanText(task.c && task.c.text));
      return;
    }
    openFromNotification(id); // клик по самому уведомлению
  }

  // клик по системному уведомлению: открыть задачу и показать над ней карточку
  function openFromNotification(id){
    openTaskAndFlash(id);
    var t = findTask(id);
    if(t && !(t.c && t.c.checked === true)) showTaskCard(id, cleanText(t.c && t.c.text), null);
  }

  // у задач — «по задаче «…»», у карточек — просто «напоминание «…»» (без «по карточке»)
  function reminderPhrase(id, text){ return "напоминание " + (isCardId(id) ? "" : "по задаче ") + "«" + text + "»"; }
  function logReminderShown(id, text, at){
    try{
      if(window.EventLog) window.EventLog.add("Было показано " + reminderPhrase(id, text), {at: at, key: "reminder:" + id + ":" + at});
    }catch(e){}
  }
  // предстоящие напоминания для центра событий
  try{
    if(window.EventLog) window.EventLog.setUpcomingProvider(function(){
      var out = [], now = Date.now(), fired = loadFired(), tasks = [];
      try{ tasks = getRemindableTasks() || []; }catch(e){}
      tasks.forEach(function(t){
        var at = getRemindAt(t);
        if(at == null || at <= now || (t.c && t.c.checked === true) || fired[t.id] === at) return;
        out.push({at: at, text: isSendTask(t) ? "Будет отправлена агенту задача «" + cleanText(t.c && t.c.text) + "»" : "Будет показано " + reminderPhrase(t.id, cleanText(t.c && t.c.text))});
      });
      return out;
    });
  }catch(e){}

  function notifyTask(task, at){
    var id = task.id;
    var text = cleanText(task.c && task.c.text);
    logReminderShown(id, text, at);
    // карточка вкладки 9 (приложение открыто и на виду): плашка с названием, тап — к карточке; кнопок «Готово/Завтра» нет
    if(isCardId(id) && (NT || document.visibilityState === "visible")){
      showBanner("Напоминание: " + text, function(){ openCardFromReminder(String(id).slice(5)); }, true);
      return;
    }
    // оболочка (APK): системное уведомление показывает она; страница отвечает только за карточку на экране
    if(NT){ showTaskCard(id, text, at); return; }
    // приложение открыто и на виду — системное уведомление не нужно (оно
    // только продублировало бы карточку): показываем карточку с кнопками
    if(document.visibilityState === "visible"){ showTaskCard(id, text, at); return; }
    var body = text;
    if(Date.now() - at > LATE_MS) body += "\n(" + formatReminder(at) + ")";
    var canSystem = isSupported() && Notification.permission === "granted";
    var fallback = function(){ showTaskCard(id, text, at); };
    if(!canSystem){ fallback(); return; }
    showSystemNotification("Напоминание", {
      body: body,
      tag: "task-reminder-" + id,
      icon: "./icon-192x192.png",
      badge: "./icon-192x192.png",
      data: {taskId: id},
      requireInteraction: true,
      vibrate: NOTIFY_VIBRATE,
      renotify: true, // тот же tag (повторное срабатывание после отсрочки) снова подаст сигнал
      actions: isCardId(id) ? [] : getNotificationActions()
    }).catch(function(e){
      log("showNotification: " + (e && e.message ? e.message : e));
      fallback();
    });
  }

  // ------------------------------------------------------------ планировщик

  function loadFired(){
    try{
      var raw = localStorage.getItem(FIRED_KEY);
      var obj = raw ? JSON.parse(raw) : {};
      return (obj && typeof obj === "object") ? obj : {};
    }catch(e){ return {}; }
  }
  function saveFired(obj){
    try{ localStorage.setItem(FIRED_KEY, JSON.stringify(obj)); }catch(e){}
  }
  function getRemindAt(task){
    var v = task && task.c ? task.c.remindAt : null;
    return (typeof v === "number" && isFinite(v) && v > 0) ? v : null;
  }

  var timer = null;
  var sendRetry = {}; // id задачи → когда повторить отправку (свободного агента не было); только в памяти

  // Срок отправки задачи агенту — оболочке (APK): страница в свёрнутом приложении стоит на паузе, её таймер не сработает; точный будильник оболочки разбудит
  // страницу (window.__ltSendWake) в нужный момент. 0 — сроков нет. Шлём при каждом пересчёте: оболочка сама отличает «то же время» (будильник уже стоит).
  function pushSendWake(at, taskCount){
    var b = window.LifeTrackerNative;
    if(!b || typeof b.taskSendWakeSet !== "function") return;
    // сразу после запуска задачи могли ещё не загрузиться — пустой список не должен снять будильник
    if(!taskCount && Date.now() - moduleStartedAt < NATIVE_EMPTY_GRACE_MS) return;
    try{ b.taskSendWakeSet(at == null ? 0 : Math.round(at)); }catch(e){ log("taskSendWakeSet: " + (e && e.message ? e.message : e)); }
  }

  function schedule(){
    if(timer){ clearTimeout(timer); timer = null; }
    var now = Date.now();
    var fired = loadFired();
    var nextDue = null, nextSend = null;
    var tasks = [];
    try{ tasks = getRemindableTasks() || []; }catch(e){}
    var sends = [];
    tasks.forEach(function(t){
      var at = getRemindAt(t);
      if(at == null || (t.c && t.c.checked === true) || fired[t.id] === at) return;
      if(isSendTask(t) && (sendRetry[t.id] || 0) > at) at = sendRetry[t.id]; // ждём освобождения агента
      if(nextDue == null || at < nextDue) nextDue = at;
      if(isSendTask(t)) sends.push({task: t, at: at});
    });
    // простые отправки оболочка делает сама, без страницы (ScheduledSend.kt): список ей — всегда, пока задачи точно загружены; будить страницу по ним не нужно
    var shellOwned = {};
    if(armSends && (tasks.length || Date.now() - moduleStartedAt >= NATIVE_EMPTY_GRACE_MS)){
      try{ shellOwned = armSends(sends) || {}; }catch(e){ log("armSends: " + (e && e.message ? e.message : e)); shellOwned = {}; }
    }
    sends.forEach(function(it){
      if(shellOwned[it.task.id]) return;
      if(nextSend == null || it.at < nextSend) nextSend = it.at; // ближайшая отправка агенту, которую делает страница — её оболочка ждёт будильником
    });
    pushSendWake(nextSend, tasks.length);
    var delay = TICK_MAX_MS;
    if(nextDue != null) delay = Math.min(Math.max(nextDue - now, 500), TICK_MAX_MS);
    timer = setTimeout(tick, delay);
    pushNative();
  }

  // ------------------------------------------------------- оболочка (APK)

  // Снимок для оболочки: невыполненные задачи со сроком, по которым страница ещё НЕ показывала напоминание
  // (иначе оболочка повторила бы уже показанное). Шлётся только при изменении. До первого syncFromNative не шлём —
  // нельзя затереть срок «Завтра», выбранный в уведомлении, пока приложение было закрыто.
  var nativeReady = false;
  var moduleStartedAt = Date.now();
  var NATIVE_EMPTY_GRACE_MS = 8000; // пока задачи могли ещё не загрузиться, пустой список оболочке не шлём
  var lastPushedReminders = null, lastPushedWatch = null;
  function pushNative(){
    if(!NT || !nativeReady) return;
    try{
      var fired = loadFired();
      var list = [];
      var tasks = [];
      try{ tasks = getRemindableTasks() || []; }catch(e){}
      // Пустой список сразу после запуска — скорее всего, данные ещё не прочитаны: не затираем напоминания оболочки.
      if(!tasks.length && Date.now() - moduleStartedAt < NATIVE_EMPTY_GRACE_MS) return;
      tasks.forEach(function(t){
        var at = getRemindAt(t);
        if(at == null || (t.c && t.c.checked === true) || fired[t.id] === at) return;
        if(isSendTask(t)) return; // отправка по времени идёт из страницы, оболочка уведомление по задаче не показывает
        var item = {id: t.id, at: at, text: cleanText(t.c && t.c.text)};
        var rd = t.c && t.c.repeatDays;
        if(typeof rd === "number" && rd > 0) item.repeatDays = rd; // повторяющееся напоминание карточки: оболочка сама сдвигает срок
        var rk = t.c && t.c.repeatKind;
        if(typeof rk === "string" && rk) item.repeatKind = rk;   // «Напоминание» (hour/8h/day/week/month/year): оболочка считает следующий срок сама
        list.push(item);
      });
      list.sort(function(a, b){ return a.at - b.at || (a.id < b.id ? -1 : 1); });
      var json = JSON.stringify(list);
      if(json !== lastPushedReminders && NT.setReminders(list)) lastPushedReminders = json;

      var watch = null;
      try{ watch = getGroupWatch(); }catch(e){}
      var watchJson = watch ? JSON.stringify(watch) : "";
      if(watchJson !== lastPushedWatch && NT.setGroupWatch(watch)) lastPushedWatch = watchJson;
    }catch(e){ log("pushNative: " + (e && e.message ? e.message : e)); }
  }

  // Что произошло без страницы: показанные оболочкой напоминания (в «уже показано», чтобы не дублировать карточкой),
  // затем нажатия кнопок и клики по уведомлениям. Порядок важен: срок «Завтра» применяется до отправки нового снимка.
  function syncFromNative(){
    if(!NT) return;
    try{
      var firedNative = NT.takeFired();
      var keys = Object.keys(firedNative || {});
      if(keys.length){
        var fired = loadFired();
        var known = {};
        try{ (getRemindableTasks() || []).forEach(function(t){ known[t.id] = t; }); }catch(e){}
        keys.forEach(function(k){
          if(typeof firedNative[k] !== "number") return;
          fired[k] = firedNative[k];
          if(known[k]) logReminderShown(k, cleanText(known[k].c && known[k].c.text), firedNative[k]); // показала оболочка при закрытом приложении
        });
        saveFired(fired);
      }
      var actions = NT.takeActions() || [];
      actions.forEach(function(a){
        if(!a || !a.taskId) return;
        try{ handleNotificationAction(a.taskId, a.action || "", a.kind || "", a.at); }
        catch(e){ log("action: " + (e && e.message ? e.message : e)); }
      });
    }catch(e){ log("syncFromNative: " + (e && e.message ? e.message : e)); }
  }

  // Наступившие сроки задач: отправка свободному агенту (my.js, sendDueTask). Не зависит от того, на экране страница или нет.
  // Срок помечается «обработанным» только когда итог окончательный (отправлено / отправлять нельзя); «wait» — повтор позже.
  function runSends(){
    if(reconcileSends){ try{ reconcileSends(); }catch(e){ log("reconcileSends: " + (e && e.message ? e.message : e)); } } // итоги отправок оболочки — раньше, чем страница решает, что отправлять
    if(!sendDueTask) return;
    var now = Date.now();
    var fired = loadFired();
    var changed = false;
    var due = [];
    var tasks = [];
    try{ tasks = getRemindableTasks() || []; }catch(e){}
    tasks.forEach(function(t){
      if(!isSendTask(t)) return;
      var at = getRemindAt(t);
      if(at == null || (t.c && t.c.checked === true) || at > now || fired[t.id] === at) return;
      if((sendRetry[t.id] || 0) > now) return;
      due.push({task: t, at: at});
    });
    due.sort(function(a, b){ return a.at - b.at; });
    due.forEach(function(d){
      var r = null;
      try{ r = sendDueTask(d.task, d.at); }
      catch(e){ log("sendDueTask: " + (e && e.message ? e.message : e)); r = {state: "skip"}; }
      if(r && r.state === "wait"){
        sendRetry[d.task.id] = (typeof r.retryAt === "number" && r.retryAt > now) ? r.retryAt : now + 30000;
      }else{
        delete sendRetry[d.task.id];
        fired[d.task.id] = d.at;
        changed = true;
      }
    });
    if(changed) saveFired(fired);
  }

  function tick(){
    runSends();
    if(NT){
      syncFromNative();
      // приложение не на экране: напоминания показывает оболочка, карточка покажется при возврате
      if(document.hidden || shellBackground()){ schedule(); return; }
    }
    var now = Date.now();
    var fired = loadFired();
    var changed = false;
    var due = [];
    var tasks = [];
    try{ tasks = getRemindableTasks() || []; }catch(e){}
    tasks.forEach(function(t){
      var at = getRemindAt(t);
      if(at == null || (t.c && t.c.checked === true)) return;
      if(isSendTask(t)) return; // это отправка агенту — runSends
      if(at <= now && fired[t.id] !== at) due.push({task: t, at: at});
    });
    Object.keys(fired).forEach(function(k){
      if(typeof fired[k] !== "number" || fired[k] < now - FIRED_KEEP_MS){ delete fired[k]; changed = true; }
    });
    due.sort(function(a, b){ return a.at - b.at; });
    // помечаем «показано» ДО показа — повторный tick не продублирует
    due.forEach(function(d){ fired[d.task.id] = d.at; changed = true; });
    if(changed) saveFired(fired);
    due.slice(0, MAX_SINGLE_NOTIFICATIONS).forEach(function(d){ notifyTask(d.task, d.at); });
    if(due.length > MAX_SINGLE_NOTIFICATIONS){
      showBanner("Ещё напоминаний: " + (due.length - MAX_SINGLE_NOTIFICATIONS), null, true);
    }
    schedule();
  }

  // ----------------------------------------------------- клик по уведомлению

  function consumePendingClick(){
    if(!("caches" in window) || !window.caches) return;
    caches.open(CLICK_CACHE).then(function(cache){
      return cache.match(CLICK_KEY).then(function(resp){
        if(!resp) return;
        return resp.json().then(function(data){
          cache.delete(CLICK_KEY);
          if(data && data.taskId) handleNotificationAction(data.taskId, data.action || "", data.kind || "");
        });
      });
    }).catch(function(e){ log("consumePendingClick: " + (e && e.message ? e.message : e)); });
  }

  var started = false;
  function start(){
    if(started) return;
    started = true;
    // оболочка будит страницу точным будильником в срок отправки задачи (приложение свёрнуто, страница на паузе): сразу проверяем сроки
    window.__ltSendWake = function(){ try{ tick(); }catch(e){ log("__ltSendWake: " + (e && e.message ? e.message : e)); } };
    document.addEventListener("visibilitychange", function(){ if(!document.hidden){ ensurePermission(); tick(); } });
    window.addEventListener("focus", function(){ ensurePermission(); tick(); });
    window.addEventListener("pageshow", function(){ ensurePermission(); tick(); });
    // первое касание: запрос без жеста Chrome может молча отклонить — тогда повторяем уже с жестом
    document.addEventListener("pointerdown", function(){ ensurePermission(); }, {capture: true, once: true});
    if("serviceWorker" in navigator){
      navigator.serviceWorker.addEventListener("message", function(event){
        if(event.data && event.data.type === "REMINDER_CLICK") consumePendingClick();
      });
    }
    if(NT){
      NT.onPermission(function(granted){
        if(granted){ nativeDeniedShown = false; pushNative(); }
        else{ nativePermAsked = true; nativeEnsurePermission(); }
      });
      // клик по уведомлению / кнопка, пока приложение запущено: применить сразу
      NT.onAction(function(){ syncFromNative(); schedule(); });
      syncFromNative();
      nativeReady = true;
    }
    consumePendingClick();
    ensurePermission();
    tick();
  }

  // ------------------------------------------------------------------ плашка

  var ICON_CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12"></path><path d="M18 6L6 18"></path></svg>';
  var ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l5 5L20 6"></path></svg>';
  var ICON_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"></circle><path d="M12 7.5V12l3 2"></path></svg>';
  var ICON_CALENDAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14.5" rx="2"></rect><path d="M4 10h16"></path><path d="M8 3.5V7"></path><path d="M16 3.5V7"></path></svg>';

  // те же отступы, что у единой плашки-подтверждения в my.js (openAppConfirmBar)
  var BAR_BOTTOM_NO_KB_PX = 59; // 47px системная плашка + 12px зазор
  var BAR_GAP_PX = 10;          // зазор над клавиатурой
  var barEl = null, barCleanup = null;

  function closeBar(){
    if(barCleanup){ barCleanup(); barCleanup = null; }
    if(barEl && barEl.parentNode) barEl.parentNode.removeChild(barEl);
    barEl = null;
  }

  // Положение плашки. Есть якорь (кнопка-часы): середина плашки ровно над
  // серединой кнопки, смещаем по горизонтали только если у края экрана не
  // помещается; по вертикали — прямо над кнопкой, а если сверху нет места —
  // под ней. Якоря нет (или он пропал из DOM) — у нижнего края / над клавиатурой.
  var EDGE_PX = 8;      // минимальный зазор до края экрана
  var ANCHOR_GAP_PX = 6;
  function placeBar(el, anchor){
    var kbTop = (window.AppKeyboard && window.AppKeyboard.getTop) ? window.AppKeyboard.getTop() : null;
    var vw = window.innerWidth, vh = window.innerHeight;
    var limitBottom = (kbTop != null) ? kbTop : vh;
    var r = (anchor && anchor.isConnected) ? anchor.getBoundingClientRect() : null;
    if(!r || (r.width === 0 && r.height === 0)){
      var bottom = (kbTop != null)
        ? Math.max(0, vh - kbTop) + BAR_GAP_PX
        : BAR_BOTTOM_NO_KB_PX;
      el.style.left = "auto";
      el.style.right = "8px";
      el.style.top = "auto";
      el.style.bottom = Math.round(bottom) + "px";
      return;
    }
    var w = el.offsetWidth, h = el.offsetHeight;
    var left = r.left + r.width / 2 - w / 2;
    left = Math.max(EDGE_PX, Math.min(left, vw - w - EDGE_PX));
    var top = r.top - ANCHOR_GAP_PX - h;
    if(top < EDGE_PX) top = r.bottom + ANCHOR_GAP_PX;               // сверху не влезает — под кнопкой
    if(top + h > limitBottom - EDGE_PX) top = Math.max(EDGE_PX, limitBottom - EDGE_PX - h);
    el.style.right = "auto";
    el.style.bottom = "auto";
    el.style.left = Math.round(left) + "px";
    el.style.top = Math.round(top) + "px";
  }

  function openNativePicker(input){
    try{
      if(typeof input.showPicker === "function"){ input.showPicker(); return; }
    }catch(e){}
    try{ input.focus(); input.click(); }catch(e){}
  }

  // opts: {anchorEl (кнопка-часы|null), getAnchorEl() (актуальная кнопка — строка перерисовывается
  // после каждого сохранения, старая кнопка пропадает из DOM), currentTs (число|null), onSave(ts), onClear(),
  //        repeatDays (число, только для карточек), onRepeat(days) — если задан, слева в плашке кнопка «повтор»}
  // onClear сейчас не вызывается (напоминание снимается долгим нажатием на часы), оставлен в контракте.
  // ТЗ 29.09: нет текущего напоминания — оно сразу ставится на «сейчас + 30 минут» (нажатие на часы и есть
  // подтверждение), а изменения даты/времени сохраняются сразу; галочки нет.
  var SWIPE_CLOSE_PX = 10;
  var REPEAT_STEPS = [1, 2, 3, 5, 10, 14, 21, 30, 60, 90, 180]; // период повтора в днях (ТЗ карточек, часть 11)
  var REPEAT_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"></path><path d="M20 4v4.5h-4.5"></path></svg>';
  function openReminderDialog(opts){
    closeBar();
    var hasCurrent = typeof opts.currentTs === "number" && opts.currentTs > 0;
    var startTs = hasCurrent ? opts.currentTs : defaultTimestamp();
    var selDate = toDateValue(startTs);
    var selTime = toTimeValue(startTs);

    var bar = document.createElement("div");
    bar.className = "app-confirm-bar app-reminder-bar";
    function curAnchor(){
      var a = opts.getAnchorEl ? opts.getAnchorEl() : (opts.anchorEl || null);
      return a || null;
    }
    bar.setAttribute("role", "dialog");
    var hasRepeat = typeof opts.onRepeat === "function";
    var repeatDays = hasRepeat ? (opts.repeatDays | 0) : 0;
    bar.innerHTML =
      (hasRepeat ? '<button type="button" class="reminder-bubble reminder-bubble-repeat" id="mRemRepeatBtn" title="Повтор"></button>' : '') +
      '<button type="button" class="reminder-bubble reminder-bubble-date" id="mRemDateBtn" title="Дата"></button>' +
      '<button type="button" class="reminder-bubble reminder-bubble-time" id="mRemTimeBtn" title="Время"></button>' +
      '<input type="date" class="reminder-hidden-input" id="mRemDateInput" tabindex="-1" aria-hidden="true">' +
      '<input type="time" class="reminder-hidden-input" id="mRemTimeInput" tabindex="-1" aria-hidden="true">';
    document.body.appendChild(bar);
    barEl = bar;
    // высота пузырей = высота кнопок .mdeditor-fab-btn (components.css) — замеряем и отдаём в CSS
    var probe = document.createElement("button");
    probe.type = "button";
    probe.className = "mdeditor-fab-btn";
    probe.style.visibility = "hidden";
    bar.appendChild(probe);
    var fabH = probe.getBoundingClientRect().height;
    bar.removeChild(probe);
    if(fabH > 0) bar.style.setProperty("--rb", Math.round(fabH * 10) / 10 + "px");

    var dateBtn = bar.querySelector("#mRemDateBtn");
    var timeBtn = bar.querySelector("#mRemTimeBtn");
    var dateInput = bar.querySelector("#mRemDateInput");
    var timeInput = bar.querySelector("#mRemTimeInput");
    var repeatBtn = bar.querySelector("#mRemRepeatBtn");
    dateInput.min = toDateValue(Date.now());
    var savedDate = selDate, savedTime = selTime; // последнее СОХРАНЁННОЕ значение (откат при неверном)

    function refresh(){
      dateInput.value = selDate;
      timeInput.value = selTime;
      dateBtn.textContent = String(parseInt(selDate.slice(8, 10), 10));
      dateBtn.title = formatDateLong(parseLocal(selDate, "00:00"));
      dateBtn.classList.add("is-set");
      timeBtn.textContent = parseInt(selTime.slice(0, 2), 10) + ":" + selTime.slice(3, 5);
      timeBtn.title = "Время " + selTime;
      timeBtn.classList.add("is-set");
      dateBtn.classList.remove("is-invalid");
      timeBtn.classList.remove("is-invalid");
      if(repeatBtn){
        repeatBtn.innerHTML = REPEAT_ICON_SVG + (repeatDays > 0 ? '<span class="rb-repeat-days">' + repeatDays + '</span>' : '');
        repeatBtn.classList.toggle("is-set", repeatDays > 0);
        repeatBtn.classList.toggle("has-days", repeatDays > 0);
        repeatBtn.title = repeatDays > 0 ? "Повтор каждые " + repeatDays + " дн. (удерживайте — выключить)" : "Повтор выключен";
      }
      if(barEl === bar) placeBar(bar, curAnchor()); // ширина плашки могла измениться
    }
    refresh();

    placeBar(bar, curAnchor());
    var vk = navigator.virtualKeyboard;
    var onPlace = function(){ placeBar(bar, curAnchor()); };
    if(vk) vk.addEventListener("geometrychange", onPlace);
    window.addEventListener("resize", onPlace);
    window.addEventListener("scroll", onPlace, true); // список задач прокручивается — плашка следует за часами
    window.addEventListener("popstate", closeBar);
    // клик мимо плашки = закрыть (значения уже сохранены); сам клик гасим, чтобы он не сработал на том,
    // что под пальцем. Подключаем на следующем такте: клик, открывший плашку, ещё не закончил распространяться
    var onOutside = function(e){
      if(bar.contains(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      closeBar();
    };
    // свайп по любому месту мимо плашки — тоже закрыть (сам свайп не гасим: список продолжает прокручиваться)
    var swipeXY = null;
    var onTouchStart = function(e){
      if(bar.contains(e.target) || !e.touches || e.touches.length !== 1){ swipeXY = null; return; }
      swipeXY = {x: e.touches[0].clientX, y: e.touches[0].clientY};
    };
    var onTouchMove = function(e){
      if(!swipeXY || !e.touches || !e.touches.length) return;
      var dx = e.touches[0].clientX - swipeXY.x, dy = e.touches[0].clientY - swipeXY.y;
      if(Math.sqrt(dx * dx + dy * dy) > SWIPE_CLOSE_PX){ swipeXY = null; closeBar(); }
    };
    var outsideTimer = setTimeout(function(){
      document.addEventListener("click", onOutside, true);
      document.addEventListener("touchstart", onTouchStart, {capture: true, passive: true});
      document.addEventListener("touchmove", onTouchMove, {capture: true, passive: true});
    }, 0);
    barCleanup = function(){
      clearTimeout(outsideTimer);
      document.removeEventListener("click", onOutside, true);
      document.removeEventListener("touchstart", onTouchStart, true);
      document.removeEventListener("touchmove", onTouchMove, true);
      if(vk) vk.removeEventListener("geometrychange", onPlace);
      window.removeEventListener("resize", onPlace);
      window.removeEventListener("scroll", onPlace, true);
      window.removeEventListener("popstate", closeBar);
    };

    // нажатие на плашку не отнимает фокус у поля задачи (иначе клавиатура закроется и всё «поедет»)
    bar.addEventListener("mousedown", function(e){ e.preventDefault(); });

    // сохранение: вызывается при открытии (нет напоминания) и после каждого изменения даты/времени
    function commit(){
      var ts = parseLocal(selDate, selTime);
      if(isNaN(ts) || ts <= Date.now()){
        // время в прошлом — не сохраняем, возвращаем прежнее значение и коротко подсвечиваем виновника
        var dateBad = selDate !== toDateValue(Date.now());
        selDate = savedDate; selTime = savedTime;
        refresh();
        dateBtn.classList.toggle("is-invalid", dateBad);
        timeBtn.classList.toggle("is-invalid", !dateBad);
        setTimeout(function(){ dateBtn.classList.remove("is-invalid"); timeBtn.classList.remove("is-invalid"); }, 700);
        return false;
      }
      savedDate = selDate; savedTime = selTime;
      requestPermissionIfNeeded(); // здесь ещё жест пользователя
      if(opts.onSave) opts.onSave(ts);
      schedule();
      if(barEl === bar) placeBar(bar, curAnchor());
      return true;
    }
    if(repeatBtn){
      // нажатие — следующий период по кругу (1,2,3,5,10,14,21,30,60,90,180, затем выключено); удержание — выключить
      var setRepeat = function(d){ repeatDays = d; refresh(); try{ opts.onRepeat(d); }catch(e){} schedule(); };
      // удержание и правый клик — одинаково (press.js): выключить повтор
      var holdPress = LTPress.bind(repeatBtn, { ms: 450, blockAll: true, onLong: function(){ if(repeatDays > 0) setRepeat(0); } });
      repeatBtn.addEventListener("click", function(){
        if(holdPress.consume()) return;
        var i = REPEAT_STEPS.indexOf(repeatDays);
        setRepeat(i < 0 ? REPEAT_STEPS[0] : (i + 1 < REPEAT_STEPS.length ? REPEAT_STEPS[i + 1] : 0));
      });
    }
    dateBtn.addEventListener("click", function(){ openNativePicker(dateInput); });
    timeBtn.addEventListener("click", function(){ openNativePicker(timeInput); });
    function onDate(){ if(dateInput.value && dateInput.value !== selDate){ selDate = dateInput.value; refresh(); commit(); } }
    function onTime(){ if(timeInput.value && timeInput.value !== selTime){ selTime = timeInput.value; refresh(); commit(); } }
    dateInput.addEventListener("change", onDate);
    timeInput.addEventListener("change", onTime);
    // (событие input не слушаем: пока крутится выбор времени, он стреляет на каждом шаге — сохраняем только по change)

    if(!hasCurrent) commit(); // нажатие на часы = подтверждение: сегодня + 30 минут уже стоит
  }

  return {
    start: start,
    schedule: schedule,
    openReminderDialog: openReminderDialog,
    formatReminder: formatReminder,
    isSupported: isSupported,
    requestPermissionIfNeeded: requestPermissionIfNeeded,
    defaultTimestamp: defaultTimestamp,
    showBanner: showBanner
  };
};
