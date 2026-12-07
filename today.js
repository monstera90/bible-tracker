/* ===========================================================================
   today.js
   Версия: 8.1 (07.12) — серый цвет выполненной задачи (карточка и язычок) сделан намного бледнее: заливка, рамка и полоса слева. Откат: today.js 8.0.
   Версия: 8.0 (07.12) — структурная правка: задача агенту по часам не исчезает после выполнения. (1) Надпись «10:01 Была отправлена агенту Claude 8 задача» — теперь язычок, выглядывающий из-за карточки задачи (не выше 1/5 её высоты, не больше 1/4; без цветной полосы слева; весь текст внутри карточек, вне их текста нет): `fitTaskTabs`, `.today-task-tab`. (2) Когда агент закоммитил fix.zip, язычок меняется на «12:02 Агент Claude 9 выполнил задачу», а карточка переходит на время выполнения (копии на времени отправки нет): время даёт журнал отправок (`api.agentTasksToday`: поле `done`, номер агента `dn`, my.js 178.0). (3) Когда задачу отметили выполненной (она ушла в архив), карточка остаётся на месте, но серая — её архивная версия (`api.taskKind` / `taskArchiveHtml` / `taskArchiveMount`, та же разметка, что на вкладке «Архив»); серым становится и язычок. Время не меняется: выполнена в 12:02 — там и стоит, даже если отмечена позже. Откат: today.js 7.3 и my.js 177.4.
   Версия: 7.3 (07.12) — карточка погоды в ленте дня: каждый просмотр погоды (скан QR, нажатие на карточку во вкладке «Карточки предметов» или в виджете, кнопка «Показать») появляется на экране «Сегодня» отдельной карточкой по времени просмотра, с погодой на тот момент (значения сохраняются, свежие просмотры не перезаписывают старые). Размер и вид — как у карточки задачи (`.wx-card`, components.css 28.2; ширина строки, высота = ширина / --tc-ratio, `fitWeather`). Источник `weatherItems` (данные — `api.weatherMarks(dayTs)` и `api.weatherFit`, my.js 177.3 / itemcards.js 57.0); работает и на экране дня «Карты дней года». Откат: today.js 7.2.
   Версия: 7.2 (07.12) — карточка отметки привычки в ленте дня: если за день отмечена привычка (любым способом — скан, нажатие, карта дней, виджет), в ленте стоит её карточка по времени отметки (отметка задним числом или без времени — в начале дня). Заливка — цвет, выбранный у привычки (без цвета — сиреневый по умолчанию), значок календаря с галочкой и название — как на карточке привычки, надписи белые; ширина — вся строка, высота вдвое меньше карточки мероприятия календаря (ширина / --tc-ratio / 4). Источник `habitItems` (данные — `api.habitMarks(dayTs)`, my.js 177.2 / itemcards.js 56.1). Откат: today.js 7.1.
   Версия: 7.1 (07.12) — крестик «удалить» у карточки записи дневника снова стоит там же, где часы у карточки задачи (справа внизу, поле 12px): карточке больше не достаётся `padding-bottom`/`top` от общей подгонки кнопок задач (my.js 177.1) + страховка в CSS и сброс в `diaryFit`. Откат: today.js 7.0.
   Версия: 7.0 (07.12) — экран дня «Карты дней года»: нажатие на день карты открывает не статистику, а такой же экран, как «Сегодня», только за выбранный день (`TodayTab.renderDay(api, dayTs)`). Заголовок — «Вторник, 3 ноября 2026» (за сегодня — «Сегодня, 7 декабря» и весь экран «Сегодня»: «Привет» агентам, задачи агентам, ИПКД, кнопка записи). Лента дня — карточки по времени: мероприятия календаря, записи дневника и то, что отмечено в этот день: прочитанные главы, доп. счётчик, задачи целей, выполненные задачи, новые заметки (нажатие открывает заметку), настроение (источник `activityItems`, данные — `api.dayItems(dayTs)`). Над лентой — комментарий дня и комментарии карты (`api.dayExtras` / `api.dayExtrasMount`). Нет ничего — «В этот день ничего не отмечено». Откат: today.js 6.0.
   Версия: 6.0 (07.12) — (1) заголовок «Сегодняшняя история» убран. (2) Карточки мероприятий календаря стали частью единой ленты дня: больше не отдельный блок под кнопкой «дневник» и не два ряда, а строка на всю ширину, как карточка задачи, высотой вдвое меньше свёрнутой задачи (ширина / `--tc-ratio` / 2); вид тот же (заливка и цвет текста — как в календаре, время и название, нажатие открывает мероприятие). Лента сортируется по времени: мероприятия, записи дневника, строки автоматизаций и карточки задач агентам встают друг между другом (10:00 мероприятие — 12:00 запись — 13:00 мероприятие); новые виды карточек добавляются как источник в `SOURCES` (функция (day, now) → [{at, …}]). Мероприятие, начавшееся вчера, стоит в начале дня. Откат: today.js 5.0.
   Версия: 5.0 (06.12) — (1) тонкая колонка календаря справа убрана; вместо неё под кнопкой «дневник» карточки сегодняшних мероприятий (`CalendarTab.dayCards`): то же соотношение сторон, что у свёрнутой задачи (`--tc-ratio`, высота = ширина / --tc-ratio), заливка — цвет мероприятия в календаре (личное / общее / задача / скрытое / прошедшее — как блок в календаре), цвет текста — как в календаре (`--cal-*-fg`); в карточке время и название; нажатие открывает именно это мероприятие поверх экрана (`CalendarTab.openOver`), выход из формы — обратно на «Сегодня»; блок виден, только если на сегодня есть нескрытые мероприятия, обновляется раз в 20 секунд, при возврате в приложение и после закрытия формы. (2) Крестик «удалить» у карточки записи стоит ровно там же, где часы у карточки задачи (тот же ряд кнопок `.task-actions-r`, те же размеры, поле 12px снизу и справа `--tc-pad-r`) — в обычном и развёрнутом виде. (3) Поле записи при вводе поднимается над клавиатурой тем же механизмом, что задачи (my.js `initTaskKeyboardLift`, `.today-diary-edit`): клавиатура перекрывает страницу, нижний ряд вкладок остаётся на месте; фокус без собственной прокрутки браузера (`focusNoScroll`), у новой записи подъём пересчитывается `AppKeyboard.settleNewRow`. Откат: today.js 4.3.
   Версия: 4.3 (06.12)
   Версия: 4.2 (06.12) — «Привет» по расписанию: если не ушёл только агентам без токенов, строка истории так и говорит («уйдёт сам, когда появятся токены»), а не «не был отправлен» (AgentHelloSchedule 1.5, поле `defer`). Откат: today.js 4.1.
   Версия: 4.1 (05.12) — структурная правка: (1) блок «Автоматизации» назван «Сегодняшняя история»; (2) карточка «Мой дневник» на экране заменена кнопкой: те же пропорции и вид (лицо карточки, цвет), но вдвое меньше по каждой стороне (в 4 раза меньше по площади) и только пиктограмма, без надписи; (3) нажатие на кнопку добавляет в «Сегодняшнюю историю» карточку записи — вид свёрнутой задачи (то же соотношение сторон `--tc-ratio`, рамка, шрифт), корешок салатовый (#9cdb4e из палитры карточек itemcards.js), внизу справа одна круглая кнопка «удалить» (кнопок задач нет). Карточка встаёт по времени создания среди строк истории (после прошедшего, перед будущим), появляется сразу развёрнутой с фокусом в поле; тап по свёрнутой разворачивает её для правки; потеря фокуса (тап мимо) сохраняет текст и сворачивает; пустая запись после потери фокуса удаляется. Записи хранятся на устройстве (localStorage `todayDiaryEntries_v1`: [{id, at, text}]), показываются за сегодняшний день. Нажатие на кнопку больше не открывает заметку дня (она открывается из виджета/карточки «Мой дневник» в «Карточках предметов»). Откат: today.js 4.0.
   Версия: 4.0 (05.12)
   Версия: 3.3 (05.12) — карточка ИПКД: размер шрифта берётся не от задач (`--task-font-size`), а от размера текста области чтения — общей переменной `--mdeditor-font-size` («Аа», как в ридере книг и в заметках; запасное значение 15.5px, как у них); текст карточки — курсивом. Число строк в карточке по-прежнему считает fitIpkd по фактической высоте строки, поэтому при другом размере шрифта обрезка пересчитывается сама (экран перерисовывается при каждом заходе на «Сегодня»). Откат: today.js 3.2.
   Версия: 3.2 (05.12) — карточка ИПКД: убрана цветная полоса слева; карточка на всю ширину экрана (одна на строку при любой ширине, пропорции как у свёрнутой задачи сохранены: высота = ширина / --tc-ratio); колонка календаря на сегодня начинается сразу под ней (карточка стоит в `.today-cards-tab` ПЕРЕД колонкой), карточки и блок «Автоматизации» по-прежнему обтекают колонку. Откат: today.js 3.1.
   Версия: 3.1 (05.12) — карточка ИПКД теперь в стиле свёрнутой задачи (тот же размер, рамка, цветная полоса слева, шрифт задач): стоит сразу под заголовком с датой, над карточками, без надписи «ИПКД»; показывает абзац, который идёт сразу за датой на том месте, куда открывается ИПКД (текст отдаёт my.js: `api.ipkdPreview`). Нажатие открывает ИПКД, как раньше. Нет публикации или текста — карточки нет совсем. Откат: today.js 3.0.
   Версия: 3.0 (05.12) — структурная правка: под карточками блок «Автоматизации» — что приложение делает само СЕГОДНЯ, по времени, одной строкой на событие: прошедшее — «Был отправлен «Привет» всем агентам», будущее (серым, как «предстоящее» на вкладке «События») — «Будет отправлен «Привет» всем агентам». Без технических подробностей (таймеры, ключи, повторы) — они остаются на вкладке «События». Сейчас два источника: «Привет» по расписанию (мост `claudeHelloSchedGet`: время на сегодня, поле `added` — когда время добавлено, `last`/`run` — итог) и задачи, отправляемые агентам по часам (`api.agentTasksToday`: запланированные, ждущие агента, отправленные). Нет ни одной строки — блока нет. Блок обновляется раз в 20 секунд и при возврате в приложение. Новый источник — функция в массиве `SOURCES`. Откат: today.js 2.1.
   Версия: 2.1 (05.12) — справа на экране «Сегодня» тонкая полоска календаря на сегодня — та же колонка дня, что в сегодняшней заметке (calendar.js `mountDayColumn`, стили `.cal-daycol` в components.css): float справа у края окна, карточки её обтекают, сетка пересчитывает колонки под оставшуюся ширину; нет ни одного нескрытого мероприятия — полоски нет, карточки на всю ширину. Откат: today.js 2.0.
   Версия: 2.0 (05.12) — карта дней «Мой дневник» убрана с экрана: теперь она один из пунктов единого экрана карт (mapsnav.js, выпадающий список
   в заголовке: привычки, «Карта настроений», «Мой дневник», «Карта дней года»). На экране — только карточки, сеткой и ровно того же размера, что
   все карточки приложения (колонки и ширину считает itemcards.js `applySizeTo`, как для вкладки «Карточки предметов»). Откат: today.js 1.0.
   Экран «Сегодня» (вкладка set2s_20, кнопка settingsTabSet2Btn20; нижний язычок, по умолчанию второй слева).
   Вверху заголовок с сегодняшним числом («Сегодня, 25 июля»). Карточки:
     1) «Мой дневник» — нажатие открывает заметку на сегодняшний день (есть — открывается, нет — создаётся; то же, что скан её QR-кода);
     2) ИПКД — карточка в стиле свёрнутой задачи сразу под заголовком (выше карточек), без надписи: в ней текст, с которого открывается сегодняшний день
        в ИПКД; нажатие открывает вкладку ИПКД. Карточка появляется ТОЛЬКО если публикация ИПКД загружена на устройство и текст нашёлся; пока этого нет, на
        экране нет ни карточки, ни пустого места, ни подсказки — как будто её не существует. Проверяется при каждой отрисовке экрана
        (загрузили публикацию на вкладке ИПКД — вернулись на «Сегодня» — карточка уже здесь).
   Точка входа — window.TodayTab.render(api); my.js зовёт её из switchSettingsTab (renderSettingsTabToday). api:
     cardNode() — лицо карточки «Мой дневник»; run() — нажатие на неё;
     ipkdPreview() — Promise<string>: текст карточки ИПКД; "" — публикации нет или текст не нашёлся (карточки нет); openIpkd() — открыть вкладку ИПКД;
     applySize(el) — выставить колонки и ширину карточки для сетки el.
     agentTasksToday() — задачи агентам «по часам» на сегодня: [{id, at, label, state: "planned" | "waiting" | "sent" | "skip", n}] (необязательно).
     taskAlive(id), taskRowHtml(id), taskMount(id, onAfter), taskSig(id) — (необязательно) настоящая карточка задачи под язычком-надписью: та же задача, тот же код
     и те же кнопки, что на вкладках задач и на столе (my.js: buildTaskRowHtml + renderTaskRowView); сделано здесь — делается везде. Без них строка называет задачу в кавычках.
     taskKind(id) → "live" | "done" | "gone", taskArchiveHtml(id), taskArchiveMount(id, onAfter) — (необязательно) выполненная задача остаётся серой архивной карточкой; без них она, как раньше, исчезает.
     agentTasksToday() у отправленной записи может нести done (мс — когда агент выполнил) и dn (номер агента): запись стоит в ленте на время done.
   Экран дня «Карты дней года»: TodayTab.renderDay(api, dayTs) — тот же api плюс dayItems(dayTs) → [{at (0 — время неизвестно), kind: read|service|goal|task|note|mood, icon, title, sub?, note?}] (что отмечено в день),
      dayExtras(dayTs) → {note, comments} и dayExtrasMount(dayTs) (комментарий дня и комментарии карты над лентой), openNote(имя) (нажатие на карточку новой заметки). Все необязательные.
   Наружу: TodayTab.tasksChanged() — состав задач изменился (выполнена/удалена где угодно); TodayTab.refreshTask(id) — у задачи изменился вид карточки.
   Число в заголовке обновляется при смене суток (раз в минуту и при возврате в приложение).
   Стили вставляет сам модуль; без flex-gap и inset (старый WebView Android 5.0).
   =========================================================================== */
(function(){
  "use strict";

  var GRID_ID = "todayCardsGrid";
  var IPKD_ID = "todayIpkdCard";
  var STYLE_ID = "todayTabStyle";
  var DIARY_BTN_ID = "todayDiaryBtn";
  var DIARY_KEY = "todayDiaryEntries_v1"; // [{id, at, text}] — записи «Сегодняшней истории» (только на этом устройстве)
  var CROSS_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12"></path><path d="M18 6L6 18"></path></svg>'; // тот же крестик, что у кнопки «удалить» задачи (my.js CROSS_SMALL_ICON_SVG)
  var MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

  var api = null;
  var shownDay = "";
  var busyUntil = 0;
  var watching = false;
  var renderToken = 0; // ответ проверки ИПКД от устаревшей отрисовки игнорируется
  var diaryActiveId = ""; // запись, которая сейчас правится (пустая запись без правки не показывается и стирается)
  var dayMode = false;   // экран открыт с карты дней года (renderDay), а не вкладкой «Сегодня»
  var viewTs = 0;        // начало показанного дня (мс); 0 — сегодня
  var hasExtras = false; // над лентой есть комментарий дня / комментарии карты

  function dayKey(){
    var d = new Date();
    return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate();
  }
  var WEEKDAYS = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];
  function titleText(){
    if(viewTs){
      var v = new Date(viewTs);
      return WEEKDAYS[v.getDay()] + ", " + v.getDate() + " " + MONTHS[v.getMonth()] + " " + v.getFullYear();
    }
    var d = new Date();
    return "Сегодня, " + d.getDate() + " " + MONTHS[d.getMonth()];
  }
  function ensureStyle(){
    if(document.getElementById(STYLE_ID)) return;
    var st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent =
      ".today-cards-tab .item-card:active{filter:brightness(.94);}" +
      // кнопка «дневник» — то же лицо, что у карточки «Мой дневник», но вдвое меньше по каждой стороне (ширину и --item-card-w ставит relayout) и только пиктограмма
      ".today-cards-tab .item-card.today-diary-btn{justify-self:start;}" +
      ".today-diary-btn .item-card-front{padding:0;}" +
      ".today-diary-btn .item-card-icon{width:calc(var(--item-card-w, 56px) * .52);height:calc(var(--item-card-w, 56px) * .52);margin:0;}" +
      // корешок слева, как у карточки задачи: полоса цвета тени карточки (цвет самой карточки задаёт applyCardLook), пиктограмма — по центру остального поля
      ".today-diary-btn::before{content:\"\";position:absolute;left:0;top:0;bottom:0;width:calc(var(--item-card-w, 56px) * .14);background:var(--card-shade, #8d78df);z-index:1;pointer-events:none;}" +
      ".today-diary-btn .item-card-front{padding-left:calc(var(--item-card-w, 56px) * .14);}" +
      // карточка записи в «Сегодняшней истории» — вид свёрнутой задачи (modals.css, `.task-body.task-card`), корешок салатовый, внизу справа только «удалить»
      ".today-auto > .today-auto-diary{padding:2px 0 4px;}" +
      ".today-auto-diary .task-body.task-card{position:relative;cursor:pointer;-webkit-tap-highlight-color:transparent;}" +
      ".today-auto-diary .task-body.task-card{padding-bottom:0 !important;}" +
      ".today-auto-diary .task-body.task-card > .task-actions{top:auto !important;margin:auto 0 0;}" +
      ".today-auto-diary .task-body.task-card > .comment-card-strip.today-diary-strip{background:#9cdb4e;}" +
      ".today-auto-diary .task-body.task-card > .task-text-view{white-space:pre-wrap;}" +
      ".today-auto-diary .today-diary-edit{box-sizing:border-box;display:block;flex:1 0 auto;width:100%;min-height:1.5em;margin:0;padding:5px var(--tc-pad-r,14px) 0 var(--tc-pad-l,23px);border:0;border-radius:0;outline:none;background:transparent;resize:none;overflow:hidden;font:inherit;color:inherit;line-height:inherit;-webkit-appearance:none;appearance:none;}" +
      ".today-auto-diary .today-diary-edit::placeholder{color:var(--ink-soft,#888);opacity:.7;}" +
      // карточка ИПКД — вид свёрнутой задачи (modals.css, блок «КАРТОЧКА ЗАДАЧИ»: те же переменные --tc-*, рамка, скругление, шрифт задач), но без цветной
      // полосы слева; ширина — вся строка (колонка календаря стоит под ней), высота — ширина / --tc-ratio (ставит fitIpkd: aspect-ratio есть не везде)
      ".today-ipkd-row{overflow:hidden;padding:6px 0 6px;}" +
      ".today-ipkd-card{position:relative;box-sizing:border-box;width:100%;overflow:hidden;background:var(--parchment);border:2px solid var(--tc-line,#e9e0f1);border-radius:14px;cursor:pointer;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;font-family:\"Palatino Linotype\",Georgia,serif;font-size:var(--mdeditor-font-size,15.5px);font-style:italic;line-height:1.5;color:var(--ink);}" +
      ".today-ipkd-card:active{filter:brightness(.96);}" +
      ".today-ipkd-text{box-sizing:border-box;margin:0;padding:5px var(--tc-pad-r,14px) 0 var(--tc-pad-r,14px);overflow:hidden;word-break:break-word;display:-webkit-box;-webkit-box-orient:vertical;}" +
      ".today-cards-tab.today-has-ipkd .item-cards-grid{padding-top:2px;}" +
      ".today-cards-tab .item-cards-grid{padding-top:10px;}" +
      // блок «Автоматизации» под карточками: свой отступ вместо нижнего зазора сетки; без колонки дня зазор под нижний ряд кнопок — тут,
      // с колонкой его даёт ::after обёртки (components.css)
      ".today-cards-tab.today-has-auto .item-cards-grid{padding-bottom:6px;}" +
      // каждая строка блока — сама по себе блочный контекст (overflow:hidden), а не весь блок: рядом с колонкой календаря строка и карточка уже,
      // а ниже её конца — на всю ширину экрана (карточка берёт ширину у места, где встала; высота = ширина / --tc-ratio, как на вкладках задач)
      ".today-auto{overflow:visible;padding:0;}" +
      ".today-auto > div{overflow:hidden;}" +
      ".today-auto > .today-auto-task{padding:0;}" +
      ".today-auto .today-auto-task .task-row.task-row-card{display:block;padding:0 0 4px;border:0;}" +
      // надпись про задачу — язычок, выглядывающий из-за её карточки: те же рамка и фон, что у карточки, без цветной полосы слева; карточка (слот) лежит выше и закрывает низ язычка;
      // видимую высоту и размер шрифта ставит fitTaskTabs (не выше 1/4 высоты карточки)
      ".today-task-slot{position:relative;z-index:1;}" +
      ".today-task-tab{position:relative;z-index:0;box-sizing:border-box;margin:0 10px -14px;padding:0 12px 14px;border:2px solid var(--tc-line,#e9e0f1);border-bottom:0;border-radius:12px 12px 0 0;background:var(--parchment);color:var(--ink);font-family:\"Palatino Linotype\",Georgia,serif;font-size:12px;overflow:hidden;}" +
      ".today-task-tab-in{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;line-height:18px;height:18px;}" +
      ".today-auto-task.is-up .today-task-tab-in{color:var(--ink-soft,var(--ink));}" +
      // выполненная и отмеченная задача: серая карточка (архивная версия) и серый язычок над ней
      ".today-auto-task.is-done .today-task-tab,.today-auto-task.is-done .task-body.task-card{background-color:var(--parchment);background-image:linear-gradient(rgba(128,128,128,.08),rgba(128,128,128,.08));border-color:rgba(128,128,128,.22);}" +
      ".today-auto-task.is-done .today-task-tab-in{color:var(--ink-soft,var(--ink));}" +
      ".today-auto-task.is-done .task-body.task-card > .task-flag-dot{background:#d2d2d8 !important;}" +
      ".today-auto{padding-bottom:44px;}" +
      // карточки мероприятий календаря — часть общей ленты дня: ширина как у карточки задачи (вся строка), высота вдвое меньше (ставит fitEvents),
      // вид свёрнутой задачи (рамка, скругление, шрифт задач), заливка и цвет текста — как у блока в календаре
      ".today-auto > .today-auto-ev{padding:2px 0 4px;}" +
      ".today-ev-card{position:relative;box-sizing:border-box;display:block;width:100%;overflow:hidden;margin:0;padding:6px 12px 4px;border:2px solid var(--tc-line,#e9e0f1);border-radius:14px;background:var(--cal-color,var(--wood));color:var(--cal-fg,var(--parchment));cursor:pointer;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;font-family:\"Palatino Linotype\",Georgia,serif;font-size:var(--task-font-size,var(--mdeditor-font-size,14px));line-height:1.35;}" +
      ".today-ev-card.cal-hid{background:var(--cal-hid,var(--cal-color,var(--wood))) !important;color:var(--cal-hid-fg,var(--cal-fg,var(--parchment))) !important;}" +
      ".today-ev-card:active{filter:brightness(.94);}" +
      ".today-ev-time{font-size:.8em;font-weight:bold;opacity:.85;font-variant-numeric:tabular-nums;}" +
      ".today-ev-title{overflow:hidden;word-break:break-word;display:-webkit-box;-webkit-box-orient:vertical;}" +
      // карточка отметки привычки — лицо карточки привычки (значок и название, белым на цвете привычки) строкой на всю ширину; высота — вдвое меньше карточки мероприятия (ставит fitHabits)
      ".today-auto > .today-auto-wx{padding:2px 0 4px;}" +
      ".today-auto-wx .wx-card{display:block;}" +
      ".today-auto > .today-auto-habit{padding:2px 0 5px;}" +
      ".today-habit-card{position:relative;box-sizing:border-box;display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;width:100%;overflow:hidden;margin:0;padding:0 12px;border:0;border-radius:14px;background:#b9a1ff;color:#fff;box-shadow:0 3px 0 var(--card-shade,#8d78df);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;}" +
      ".today-habit-icon{-webkit-box-flex:0;-ms-flex:0 0 auto;flex:0 0 auto;width:20px;height:20px;margin-right:10px;}" +
      ".today-habit-icon svg{display:block;width:100%;height:100%;}" +
      ".today-habit-title{-webkit-box-flex:1;-ms-flex:1 1 auto;flex:1 1 auto;min-width:0;font-family:\"Palatino Linotype\",Georgia,serif;font-size:var(--task-font-size,var(--mdeditor-font-size,14px));line-height:1.25;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}" +
      // экран дня: пустая сетка (кнопки записи нет) не занимает места; карточки того, что отмечено в день, — вид свёрнутой задачи с цветным корешком слева
      ".today-cards-tab .item-cards-grid:empty{display:none;}" +
      ".today-auto > .today-auto-stat{padding:2px 0 4px;}" +
      ".today-stat-card{position:relative;box-sizing:border-box;display:block;width:100%;overflow:hidden;margin:0;padding:6px 12px 6px 20px;border:2px solid var(--tc-line,#e9e0f1);border-radius:14px;background:var(--parchment);color:var(--ink);}" +
      ".today-stat-card::before{content:\"\";position:absolute;left:0;top:0;bottom:0;width:7px;background:#9cdb4e;}" +
      ".today-stat-read::before{background:#40d5b5;}.today-stat-service::before{background:#ffd23f;}.today-stat-goal::before{background:#ff9f43;}" +
      ".today-stat-task::before{background:#9cdb4e;}.today-stat-note::before{background:#8d78df;}.today-stat-mood::before{background:#ff6fb5;}" +
      ".today-stat-card[data-note]{cursor:pointer;-webkit-tap-highlight-color:transparent;}.today-stat-card[data-note]:active{filter:brightness(.94);}" +
      ".today-stat-time{font-size:.8em;font-weight:bold;opacity:.85;font-variant-numeric:tabular-nums;}" +
      ".today-stat-text{word-break:break-word;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;}" +
      ".today-stat-sub{font-size:.85em;opacity:.7;word-break:break-word;}" +
      "#todayDayExtras{padding:2px 0 6px;}";
    document.head.appendChild(st);
  }
  function grid(){ return document.getElementById(GRID_ID); }

  // ---------------------------------------------------------------- блок «Автоматизации»
  // Каждый источник — функция (day, now) → [{at, text, up}]: at — время события (мс), text — фраза целиком, up — событие ещё впереди или не закончено
  // (серым). day = {y, mo, d, wd (ПН = 0), start, end}. Источник не должен кидать исключение; сбой одного не прячет остальные.
  var AUTO_ID = "todayAutoBox";
  var autoSkel = "";   // разметка блока без самих карточек: пока она та же, DOM не трогаем (карточки живые, их нельзя пересоздавать каждые 20 секунд)
  var autoSigs = {};   // id задачи → отпечаток вида её карточки (api.taskSig) на момент последней отрисовки

  function p2(n){ return (n < 10 ? "0" : "") + n; }
  function hhmm(ts){ var d = new Date(ts); return p2(d.getHours()) + ":" + p2(d.getMinutes()); }
  function dayInfo(){
    var d = viewTs ? new Date(viewTs) : new Date();
    return {
      y: d.getFullYear(), mo: d.getMonth(), d: d.getDate(), wd: (d.getDay() + 6) % 7,
      start: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
      end: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
    };
  }
  function esc(t){
    return String(t == null ? "" : t).replace(/[&<>"']/g, function(ch){
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  // «Привет» всем агентам по расписанию (оболочка, AgentHelloSchedule): время на сегодня и итог. Нет моста (браузер, старая оболочка) — источника нет.
  function helloItems(day, now){
    var b = window.LifeTrackerNative, out = [], o = null;
    if(!b || typeof b.claudeHelloSchedGet !== "function") return out;
    try{ o = JSON.parse(b.claudeHelloSchedGet() || "{}"); }catch(e){ o = null; }
    if(!o || !Array.isArray(o.days) || o.days.length !== 7 || !Array.isArray(o.days[day.wd])) return out;
    var times = o.days[day.wd];
    var added = (Array.isArray(o.added) && Array.isArray(o.added[day.wd])) ? o.added[day.wd] : null; // у старой оболочки поля нет
    times.forEach(function(m, j){
      m = Math.floor(Number(m));
      if(!(m >= 0 && m <= 1439)) return;
      var t = new Date(day.y, day.mo, day.d, Math.floor(m / 60), m % 60).getTime();
      if(t > now){ out.push({ at: t, text: "Будет отправлен «Привет» всем агентам", up: true }); return; }
      var addedAt = added ? Number(added[j]) || 0 : 0;
      if(addedAt && t <= addedAt) return; // время поставили уже после него — оболочка его не отправляла
      var run = o.run, last = o.last, text;
      if(run && Number(run.slot) === t){
        text = "Отправляется «Привет» всем агентам";
      }else if(last && Number(last.slot) === t){
        var bad = Array.isArray(last.bad) ? last.bad.length : 0, ok = Array.isArray(last.ok) ? last.ok.length : 0;
        var later = Array.isArray(o.defer) ? o.defer.filter(function(x){ return Number(x.slot) === t; }).length : 0; // ждут токенов: «Привет» уйдёт сам
        if(last.closed) text = "«Привет» не был отправлен агентам";
        else if(!ok && bad) text = (later >= bad) ? "«Привет» пока не отправлен: уйдёт сам, когда появятся токены" : "«Привет» не был отправлен агентам";
        else if(bad) text = (later >= bad) ? "«Привет» отправлен не всем агентам: остальным уйдёт сам, когда появятся токены" : "«Привет» был отправлен не всем агентам";
        else if(!ok) text = "«Привет» не был отправлен: агентов нет";
        else text = "Был отправлен «Привет» всем агентам";
      }else if(now - t < 120000){
        text = "Отправляется «Привет» всем агентам"; // срок только что наступил, оболочка ещё не начала запуск
      }else{
        text = "Был отправлен «Привет» всем агентам";
      }
      out.push({ at: t, text: text, up: false });
    });
    return out;
  }

  // задачи, отправляемые агентам по часам (my.js, agentTasksToday). text — фраза с названием задачи в кавычках (когда карточку показать нельзя),
  // textCard — та же фраза без названия: задача стоит под ней настоящей карточкой
  function taskItems(day, now){
    var out = [], arr = [];
    try{ arr = (api && typeof api.agentTasksToday === "function" && api.agentTasksToday()) || []; }catch(e){ arr = []; }
    arr.forEach(function(x){
      if(!x || !(Number(x.at) > 0)) return;
      var q = "«" + (x.label || "без названия") + "»", text, textCard, up = false, at = Number(x.at);
      if(x.state === "planned"){ text = "Будет отправлена агенту задача " + q; textCard = "Будет отправлена агенту задача"; up = true; }
      else if(x.state === "waiting"){ text = "Задача " + q + " ждёт свободного агента"; textCard = "Ждёт свободного агента задача"; up = true; }
      else if(x.state === "sent" && Number(x.done) > 0){ // агент выполнил (закоммитил fix.zip): запись стоит на время выполнения, времени отправки в ленте нет
        var by = "Агент" + (x.dn > 0 || x.n > 0 ? " Claude " + (x.dn > 0 ? x.dn : x.n) : "");
        text = by + " выполнил задачу " + q; textCard = by + " выполнил задачу";
        at = Number(x.done);
      }
      else if(x.state === "sent"){
        var who = "агенту" + (x.n > 0 ? " Claude " + x.n : "");
        text = "Была отправлена " + who + " задача " + q; textCard = "Была отправлена " + who + " задача";
      }
      else{ text = "Задача " + q + " не была отправлена агенту"; textCard = "Не была отправлена агенту задача"; }
      out.push({ at: at, text: text, textCard: textCard, taskId: x.id ? String(x.id) : "", up: up });
    });
    return out;
  }

  // ---- записи пользователя («дневник» дня): кнопка на экране добавляет запись, она встаёт в историю по времени создания
  function diaryLoad(){
    var a = null;
    try{ a = JSON.parse(localStorage.getItem(DIARY_KEY) || "[]"); }catch(e){ a = null; }
    if(!Array.isArray(a)) return [];
    return a.filter(function(x){ return x && x.id && Number(x.at) > 0; });
  }
  function diarySave(list){
    try{
      if(list.length > 500) list = list.slice(list.length - 500);
      localStorage.setItem(DIARY_KEY, JSON.stringify(list));
    }catch(e){}
  }
  function diaryGet(id){
    var list = diaryLoad();
    for(var i = 0; i < list.length; i++) if(list[i].id === id) return list[i];
    return null;
  }
  function diarySetText(id, text){
    var list = diaryLoad();
    for(var i = 0; i < list.length; i++) if(list[i].id === id){ list[i].text = text; diarySave(list); return; }
  }
  function diaryRemove(id){
    diarySave(diaryLoad().filter(function(x){ return x.id !== id; }));
  }
  // пустые записи (кроме той, что правится сейчас) — след оборванной правки: стираем
  function diaryPurgeEmpty(){
    var list = diaryLoad(), keep = list.filter(function(x){ return String(x.text || "").trim() || x.id === diaryActiveId; });
    if(keep.length !== list.length) diarySave(keep);
  }
  function diaryItems(day, now){
    var out = [];
    diaryLoad().forEach(function(x){
      var at = Number(x.at);
      if(at < day.start || at >= day.end) return;
      if(!String(x.text || "").trim() && x.id !== diaryActiveId) return;
      out.push({ at: at, text: "", diaryId: String(x.id), up: false });
    });
    return out;
  }

  // мероприятия календаря на сегодня (calendar.js dayCards): карточки в той же ленте, что записи и задачи; начавшееся вчера встаёт в начало дня
  function eventItems(day, now){
    var out = [], CT = window.CalendarTab;
    if(!CT || typeof CT.dayCards !== "function") return out;
    var list = [];
    try{ list = CT.dayCards(viewTs || now) || []; }catch(e){ list = []; }
    list.forEach(function(c){
      if(!c) return;
      out.push({ at: Math.max(Number(c.at) || 0, day.start), text: "", ev: c, up: false });
    });
    return out;
  }

  // то, что отмечено в этот день (чтение, доп. счётчик, задачи, заметки, настроение): данные отдаёт api.dayItems(начало дня); только на экране дня
  function activityItems(day, now){
    var out = [], arr = [];
    if(!dayMode) return out;
    try{ arr = (api && typeof api.dayItems === "function" && api.dayItems(day.start)) || []; }catch(e){ arr = []; }
    arr.forEach(function(x){
      if(!x || !x.title) return;
      var known = Number(x.at) > 0;
      out.push({ at: known ? Number(x.at) : day.start, noTime: !known, text: "", stat: x, up: false });
    });
    return out;
  }
  // отметки привычек за день (itemcards.js habitMarks): карточка встаёт по времени отметки; нет времени — в начало дня
  function habitItems(day, now){
    var out = [], arr = [];
    try{ arr = (api && typeof api.habitMarks === "function" && api.habitMarks(day.start)) || []; }catch(e){ arr = []; }
    arr.forEach(function(h){
      if(!h || !h.id) return;
      var known = Number(h.at) >= day.start && Number(h.at) < day.end;
      out.push({ at: known ? Number(h.at) : day.start, text: "", habit: h, up: false });
    });
    return out;
  }
  // просмотры погоды за день (itemcards.js weatherMarks): по карточке на каждый просмотр, в ленте — по времени просмотра
  function weatherItems(day, now){
    var out = [], arr = [];
    try{ arr = (api && typeof api.weatherMarks === "function" && api.weatherMarks(day.start)) || []; }catch(e){ arr = []; }
    arr.forEach(function(w){
      if(!w || !w.id || !w.html) return;
      out.push({ at: Number(w.at) || day.start, text: "", wx: w, up: false });
    });
    return out;
  }
  // за прошлый день ни «Привета» агентам, ни задач агентам по часам нет — только то, что было
  function sources(){
    return viewTs ? [diaryItems, eventItems, habitItems, weatherItems, activityItems] : [helloItems, taskItems, diaryItems, eventItems, habitItems, weatherItems, activityItems];
  }

  function collectAuto(){
    var day = dayInfo(), now = Date.now(), all = [];
    sources().forEach(function(src){
      try{ all = all.concat(src(day, now) || []); }catch(e){}
    });
    all.sort(function(a, b){ return a.at - b.at; });
    return all;
  }
  // ---- настоящие карточки задач под строками автоматизации
  function taskAliveNow(id){
    try{ return !!(id && api && typeof api.taskAlive === "function" && typeof api.taskRowHtml === "function" && typeof api.taskMount === "function" && api.taskAlive(id)); }catch(e){ return false; }
  }
  // что с задачей сейчас: "live" — в работе (карточка с кнопками), "done" — отмечена выполненной, лежит в архиве (серая архивная карточка), "gone" — удалена
  function taskKindNow(id){
    if(!id || !api) return "gone";
    try{
      if(typeof api.taskKind === "function"){
        var k = api.taskKind(id);
        if(k === "live") return taskAliveNow(id) ? "live" : "gone";
        if(k === "done" && typeof api.taskArchiveHtml === "function" && typeof api.taskArchiveMount === "function") return "done";
        return "gone";
      }
    }catch(e){}
    return taskAliveNow(id) ? "live" : "gone";
  }
  function taskSigNow(id){
    try{ return api && typeof api.taskSig === "function" ? String(api.taskSig(id)) : ""; }catch(e){ return ""; }
  }
  function cardWraps(){
    var box = document.getElementById(AUTO_ID);
    return box ? Array.prototype.slice.call(box.querySelectorAll(".today-auto-task")) : [];
  }
  function cardWrap(id){
    var list = cardWraps();
    for(var i = 0; i < list.length; i++) if(list[i].getAttribute("data-tid") === id) return list[i];
    return null;
  }
  // в карточке идёт правка текста (поле в фокусе): перерисовывать её нельзя — оборвётся ввод
  function cardEditing(wrap){
    var ae = document.activeElement;
    return !!(wrap && ae && wrap.contains(ae) && ae.className && String(ae.className).indexOf("task-editable") !== -1);
  }
  function diaryEditing(){
    var ae = document.activeElement;
    return !!(ae && ae.className && String(ae.className).indexOf("today-diary-edit") !== -1);
  }
  function anyCardEditing(){
    if(diaryEditing()) return true;
    var list = cardWraps();
    for(var i = 0; i < list.length; i++) if(cardEditing(list[i])) return true;
    return false;
  }
  // карточка лежит в слоте под язычком (язычок — в разметке блока, его перерисовка карточки не трогает); выполненная — архивная карточка
  function mountCard(wrap){
    var id = wrap.getAttribute("data-tid");
    var slot = wrap.querySelector(".today-task-slot");
    if(!id || !api || !slot) return;
    if(wrap.getAttribute("data-kind") === "done"){
      slot.innerHTML = api.taskArchiveHtml(id);
      try{ api.taskArchiveMount(id, function(){ afterCard(id); }); }catch(e0){}
    }else{
      slot.innerHTML = api.taskRowHtml(id);
      try{ api.taskMount(id, function(){ afterCard(id); }); }catch(e){}
    }
    autoSigs[id] = taskSigNow(id);
    fitTaskTabs();
  }
  // действие в карточке (выполнена, возвращена из архива, удалена, перенесена, приоритет…): состояние задачи сменилось (в работе / серая / нет) — перестраиваем блок,
  // иначе перерисовываем карточку
  function afterCard(id){
    if(!grid()) return;
    var w = cardWrap(id);
    if(!w || w.getAttribute("data-kind") !== taskKindNow(id)){ paintAuto(); return; }
    mountCard(w);
  }
  // карточки, у которых вид задачи изменился где-то ещё (вкладка задач, стол, агент, другое устройство), перерисовываются; правка не прерывается
  function syncCards(){
    var list = cardWraps();
    for(var i = 0; i < list.length; i++){
      var id = list[i].getAttribute("data-tid");
      if(id && autoSigs[id] !== taskSigNow(id) && !cardEditing(list[i])) mountCard(list[i]);
    }
  }
  function refreshTask(id){
    if(!api || !grid() || !id) return;
    var w = cardWrap(String(id));
    if(!w) return;
    if(w.getAttribute("data-kind") !== taskKindNow(String(id))){ paintAuto(); return; }
    if(!cardEditing(w)) mountCard(w);
  }
  var tasksTimer = null;
  function tasksChanged(){
    if(tasksTimer) return;
    tasksTimer = setTimeout(function(){
      tasksTimer = null;
      if(api && grid()) paintAuto();
    }, 120);
  }

  // ---- карточка записи: вид свёрнутой задачи (modals.css `.task-body.task-card`), корешок салатовый, внизу справа только «удалить»
  function diaryWraps(){
    var box = document.getElementById(AUTO_ID);
    return box ? Array.prototype.slice.call(box.querySelectorAll(".today-auto-diary")) : [];
  }
  function diaryWrap(id){
    var list = diaryWraps();
    for(var i = 0; i < list.length; i++) if(list[i].getAttribute("data-did") === id) return list[i];
    return null;
  }
  // высота свёрнутой карточки = ширина / --tc-ratio (как у задач; aspect-ratio есть не везде), число строк текста — сколько влезает над кнопкой;
  // развёрнутая растёт по тексту, но не ниже свёрнутой
  function diaryFit(body){
    if(!body) return;
    var w = body.offsetWidth;
    if(!(w > 0)) return;
    var ratio = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue("--tc-ratio")) || 2.113;
    var h = Math.round(w / ratio);
    body.style.paddingBottom = ""; // остаток от подгонки задач (my.js) — кнопки всегда у нижнего края, как у карточки задачи
    var acts = body.querySelector(".task-actions");
    if(acts) acts.style.top = "";
    if(body.classList.contains("task-card-open")){
      body.style.height = "";
      body.style.minHeight = h + "px";
      var ta = body.querySelector(".today-diary-edit");
      if(ta){ ta.style.height = "auto"; ta.style.height = ta.scrollHeight + "px"; }
      return;
    }
    body.style.minHeight = "";
    body.style.height = h + "px";
    var view = body.querySelector(".task-text-view");
    if(!view) return;
    var cs = window.getComputedStyle(view);
    var lh = parseFloat(cs.lineHeight);
    if(!(lh > 0)) lh = (parseFloat(cs.fontSize) || 14) * 1.5;
    var lines = Math.max(1, Math.floor((view.clientHeight - 5) / lh));
    view.style.webkitLineClamp = String(lines);
    view.style.lineClamp = String(lines);
  }
  function diaryFitAll(){
    diaryWraps().forEach(function(w){ diaryFit(w.querySelector(".task-body")); });
  }
  function diaryShowText(body, text){
    var view = body.querySelector(".task-text-view");
    if(view) view.textContent = text || "";
  }
  // свернуть: текст сохранён, поле заменено обычным видом; пустая запись стирается
  function diaryClose(body, id){
    var ta = body.querySelector(".today-diary-edit");
    if(!ta || !diaryGet(id)) return;
    if(!document.body.contains(body)) return; // карточку убрали вместе с перестройкой блока: текст уже сохранён при вводе
    var text = String(ta.value || "").replace(/\s+$/, "");
    if(diaryActiveId === id) diaryActiveId = "";
    if(!text.trim()){ diaryRemove(id); paintAuto(); return; }
    diarySetText(id, text);
    var view = document.createElement("div");
    view.className = "task-text-view task-text-clamped";
    view.textContent = text;
    body.replaceChild(view, ta);
    body.classList.remove("task-card-open");
    diaryFit(body);
  }
  // подъём над клавиатурой считает my.js (initTaskKeyboardLift), как для задач: браузер своей прокруткой к полю не вмешивается
  function focusNoScroll(el){
    if(window.AppKeyboard && navigator.virtualKeyboard){ try{ el.focus({ preventScroll: true }); return; }catch(e){} }
    try{ el.focus(); }catch(e2){}
  }
  function diaryOpen(body, id, fresh){
    if(!body || body.classList.contains("task-card-open")) return;
    var e = diaryGet(id), view = body.querySelector(".task-text-view");
    if(!e || !view) return;
    diaryActiveId = id;
    var ta = document.createElement("textarea");
    ta.className = "today-diary-edit";
    ta.rows = 1;
    ta.value = e.text || "";
    ta.placeholder = "Что произошло?";
    body.classList.add("task-card-open");
    body.replaceChild(ta, view);
    diaryFit(body);
    var armedAt = 0;
    var del = body.querySelector(".task-delete-btn");
    if(del){ // нажатие на «удалить» не должно сперва сворачивать карточку (у неё сдвинулись бы кнопки)
      ["pointerdown", "touchstart", "mousedown"].forEach(function(ev){ del.addEventListener(ev, function(){ armedAt = Date.now(); }, true); });
    }
    ta.addEventListener("input", function(){
      diaryFit(body);
      diarySetText(id, ta.value); // сохраняем при вводе: если приложение закроют, текст не потеряется
    });
    ta.addEventListener("blur", function(ev){
      if(Date.now() - armedAt < 700 || (ev && ev.relatedTarget === del)) return;
      diaryClose(body, id);
    });
    focusNoScroll(ta);
    if(fresh && window.AppKeyboard && window.AppKeyboard.settleNewRow){ try{ window.AppKeyboard.settleNewRow(); }catch(e3){} }
    try{ ta.setSelectionRange(ta.value.length, ta.value.length); }catch(err){}
  }
  function mountDiary(wrap){
    var id = wrap.getAttribute("data-did"), e = id ? diaryGet(id) : null;
    if(!e) return;
    wrap.innerHTML =
      '<div class="task-body task-card" data-did="' + esc(id) + '">' +
        '<span class="comment-card-strip today-diary-strip"></span>' +
        '<div class="task-text-view task-text-clamped"></div>' +
        '<div class="task-actions"><span class="task-actions-l"></span><span class="task-actions-r">' +
          '<button type="button" class="task-icon-btn task-delete-btn" title="Удалить" aria-label="Удалить">' + CROSS_SVG + '</button>' +
        '</span></div>' +
      '</div>';
    var body = wrap.firstChild;
    diaryShowText(body, e.text);
    body.addEventListener("click", function(ev){
      if(ev.target && ev.target.closest && ev.target.closest(".task-delete-btn")) return;
      diaryOpen(body, id);
    });
    var del = body.querySelector(".task-delete-btn");
    del.addEventListener("mousedown", function(ev){ ev.preventDefault(); }); // фокус из поля не отнимаем
    del.addEventListener("click", function(ev){
      ev.stopPropagation();
      diaryRemove(id);
      if(diaryActiveId === id) diaryActiveId = "";
      var ta = body.querySelector(".today-diary-edit");
      if(ta){ try{ ta.blur(); }catch(err){} } // запись уже стёрта — diaryClose ничего не делает
      paintAuto();
    });
    diaryFit(body);
    return body;
  }
  // нажатие на кнопку: новая запись встаёт в историю по времени, сразу развёрнута и с фокусом в поле
  function newDiaryEntry(){
    if(diaryEditing()){ try{ document.activeElement.blur(); }catch(err){} } // предыдущая правка сохранится и свернётся
    var list = diaryLoad();
    var e = { id: "d" + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36), at: Date.now(), text: "" };
    list.push(e);
    diarySave(list);
    diaryActiveId = e.id;
    paintAuto();
    var w = diaryWrap(e.id);
    if(w) diaryOpen(w.querySelector(".task-body"), e.id, true);
  }

  // ---------------------------------------------------------------- карточки мероприятий календаря в ленте
  var evItems = [];
  function evTimeText(c){
    var day = dayInfo();
    if(c.task || !(c.end > c.at)) return hhmm(c.at);
    if(c.at < day.start) return "до " + hhmm(c.end);
    if(c.end >= day.end) return "с " + hhmm(c.at);
    return hhmm(c.at) + "–" + hhmm(c.end);
  }
  // ширина — вся строка ленты (как у карточки задачи), высота — вдвое меньше свёрнутой задачи: ширина / --tc-ratio / 2
  function fitEvents(){
    var box = document.getElementById(AUTO_ID);
    if(!box) return;
    var ratio = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue("--tc-ratio")) || 2.113;
    var cards = box.querySelectorAll(".today-ev-card");
    for(var i = 0; i < cards.length; i++){
      var card = cards[i], wrap = card.parentNode, W = wrap ? wrap.clientWidth : 0;
      if(!(W > 0)) continue;
      var h = Math.round(W / ratio / 2);
      card.style.height = h + "px";
      var title = card.querySelector(".today-ev-title"), time = card.querySelector(".today-ev-time");
      if(!title) continue;
      var cs = window.getComputedStyle(title), lh = parseFloat(cs.lineHeight);
      if(!(lh > 0)) lh = (parseFloat(cs.fontSize) || 14) * 1.35;
      var avail = card.clientHeight - 6 - 4 - (time ? time.offsetHeight : 0);
      var lines = Math.max(1, Math.floor(avail / lh));
      title.style.webkitLineClamp = String(lines);
      title.style.maxHeight = Math.round(lines * lh) + "px";
    }
  }
  // карточка отметки привычки: ширина — вся строка, высота — вдвое меньше карточки мероприятия (ширина / --tc-ratio / 4); значок по высоте
  function fitHabits(){
    var box = document.getElementById(AUTO_ID);
    if(!box) return;
    var ratio = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue("--tc-ratio")) || 2.113;
    var cards = box.querySelectorAll(".today-habit-card");
    for(var i = 0; i < cards.length; i++){
      var card = cards[i], wrap = card.parentNode, W = wrap ? wrap.clientWidth : 0;
      if(!(W > 0)) continue;
      var h = Math.round(W / ratio / 4);
      card.style.height = h + "px";
      var ic = card.querySelector(".today-habit-icon");
      if(ic){ var sz = Math.max(12, Math.round(h * 0.6)); ic.style.width = sz + "px"; ic.style.height = sz + "px"; }
    }
  }
  // карточка погоды — как карточка задачи: ширина — вся строка ленты, высота = ширина / --tc-ratio, шрифт от ширины (api.weatherFit)
  function fitWeather(){
    var box = document.getElementById(AUTO_ID);
    if(!box || !api || typeof api.weatherFit !== "function") return;
    var cards = box.querySelectorAll(".today-auto-wx .wx-card");
    for(var i = 0; i < cards.length; i++){
      var wrap = cards[i].parentNode, W = wrap ? wrap.clientWidth : 0;
      if(W > 0) api.weatherFit(cards[i], W);
    }
  }
  // язычок над карточкой задачи: выглядывает не выше 1/5 высоты свёрнутой карточки (ширина / --tc-ratio), но не больше 1/4; текст в одну строку целиком внутри язычка
  // (шрифт уменьшается, если место тесное). Низ язычка спрятан за карточкой (отрицательный отступ в CSS), поэтому высота = видимая часть + 14px под карточкой
  function fitTaskTabs(){
    var box = document.getElementById(AUTO_ID);
    if(!box) return;
    var ratio = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue("--tc-ratio")) || 2.113;
    var wraps = box.querySelectorAll(".today-auto-task");
    for(var i = 0; i < wraps.length; i++){
      var wrap = wraps[i], tab = wrap.querySelector(".today-task-tab"), inner = wrap.querySelector(".today-task-tab-in"), slot = wrap.querySelector(".today-task-slot");
      if(!tab || !inner || !slot) continue;
      var W = wrap.clientWidth;
      if(!(W > 0)) continue;
      var h = W / ratio;
      var base = parseFloat(window.getComputedStyle(slot).fontSize) || 14;
      var fs = Math.max(9, Math.min(base * 0.85, 13));
      var vis = Math.round(Math.min(h / 5, fs * 2.4));
      vis = Math.max(vis, Math.round(fs * 1.7));
      vis = Math.min(vis, Math.floor(h / 4));
      if(vis < fs * 1.5) fs = Math.max(8, Math.floor(vis / 1.5));
      tab.style.height = (vis + 14) + "px";
      tab.style.fontSize = fs + "px";
      inner.style.height = (vis - 2) + "px";
      inner.style.lineHeight = (vis - 2) + "px";
    }
  }
  function openEv(c){
    var CT = window.CalendarTab;
    if(!c || !CT || typeof CT.openOver !== "function") return;
    var ok = false;
    try{ ok = CT.openOver(c.id, c.at, function(){ paintAuto(); }); }catch(e){ ok = false; }
    if(!ok) paintAuto();
  }

  // экран дня без единой карточки и без комментария: одна строка вместо пустого места
  function setEmpty(on){
    var g = grid();
    if(!g || !g.parentNode) return;
    var el = document.getElementById("todayDayEmpty");
    on = !!(on && dayMode && !hasExtras);
    if(on && !el){
      el = document.createElement("div");
      el.id = "todayDayEmpty";
      el.className = "mood-diagram-empty";
      el.textContent = viewTs ? "В этот день ничего не отмечено." : "Сегодня пока ничего не отмечено.";
      g.parentNode.appendChild(el);
    }else if(!on && el && el.parentNode){
      el.parentNode.removeChild(el);
    }
  }
  // комментарий дня и комментарии карты над лентой (разметку и правку отдаёт my.js: api.dayExtras / api.dayExtrasMount)
  function mountExtras(){
    hasExtras = false;
    var g = grid();
    if(!dayMode || !g || !g.parentNode || !api || typeof api.dayExtras !== "function") return;
    var ts = viewTs || dayInfo().start, x = null;
    try{ x = api.dayExtras(ts); }catch(e){ x = null; }
    if(!x || (!x.note && !x.comments)) return;
    var box = document.createElement("div");
    box.id = "todayDayExtras";
    box.innerHTML = (x.note ? '<div class="year-day-note-section" id="yearDayNoteSection"></div>' : '') +
      (x.comments ? '<div class="year-day-note-section" id="yearCustomCommentsSection"></div>' : '');
    g.parentNode.insertBefore(box, g.nextSibling);
    hasExtras = true;
    try{ if(typeof api.dayExtrasMount === "function") api.dayExtrasMount(ts); }catch(e2){}
  }

  // блок под сеткой карточек; пусто — блока нет (как у карточки «ИПКД»: ни заголовка, ни пустого места)
  function paintAuto(){
    var g = grid();
    if(!g || !g.parentNode) return;
    var host = g.parentNode, box = document.getElementById(AUTO_ID);
    var items = collectAuto();
    setEmpty(!items.length);
    if(!items.length){
      if(box && box.parentNode){
        box.parentNode.removeChild(box);
        host.className = host.className.replace(/\s*today-has-auto\b/g, "");
        autoSkel = "";
        relayout();
      }
      return;
    }
    // карточка — под последней строкой каждой задачи (одна задача — одна карточка), надпись стоит язычком над ней; выполненная и отмеченная задача остаётся серой
    // архивной карточкой; задачи нет (удалена) — строка называет её в кавычках
    var last = {}, kinds = {};
    items.forEach(function(it, i){
      if(!it.taskId) return;
      if(!(it.taskId in kinds)) kinds[it.taskId] = taskKindNow(it.taskId);
      if(kinds[it.taskId] !== "gone") last[it.taskId] = i;
    });
    var html = '';
    var evNew = []; // индексы data-i относятся к этому списку; evItems подменяем только когда DOM реально перестроен
    items.forEach(function(it, i){
      if(it.ev){
        var c = it.ev;
        html += '<div class="today-auto-ev"><div class="today-ev-card ' + esc(c.cls) + '" data-i="' + evNew.length + '"' + (c.css ? ' style="' + esc(c.css) + '"' : '') + '>' +
          '<div class="today-ev-time">' + esc(evTimeText(c)) + '</div><div class="today-ev-title">' + esc(c.title || "Без названия") + '</div></div></div>';
        evNew.push(c);
        return;
      }
      if(it.habit){
        var hb = it.habit;
        html += '<div class="today-auto-habit"><div class="today-habit-card" style="background:' + esc(hb.color || "#b9a1ff") + ';--card-shade:' + esc(hb.shade || "#8d78df") + ';">' +
          '<span class="today-habit-icon">' + (hb.svg || "") + '</span><span class="today-habit-title">' + esc(hb.title || "Привычка") + '</span></div></div>';
        return;
      }
      if(it.wx){ // карточка погоды: размер и вид как у карточки задачи (ставит fitWeather), снимок погоды на момент просмотра
        html += '<div class="today-auto-wx">' + it.wx.html + '</div>';
        return;
      }
      if(it.stat){
        var s = it.stat;
        html += '<div class="today-auto-stat"><div class="today-stat-card today-stat-' + esc(s.kind || "") + '"' + (s.note ? ' data-note="' + esc(s.note) + '"' : '') + '>' +
          (it.noTime ? '' : '<div class="today-stat-time">' + hhmm(it.at) + '</div>') +
          '<div class="today-stat-text">' + (s.icon ? esc(s.icon) + ' ' : '') + esc(s.title) + '</div>' +
          (s.sub ? '<div class="today-stat-sub">' + esc(s.sub) + '</div>' : '') + '</div></div>';
        return;
      }
      if(it.diaryId){
        html += '<div class="event-row"><span class="event-time">' + hhmm(it.at) + '</span></div><div class="today-auto-diary" data-did="' + esc(it.diaryId) + '"></div>';
        return;
      }
      var withCard = !!(it.taskId && last[it.taskId] === i);
      if(withCard){
        var kd = kinds[it.taskId];
        html += '<div class="today-auto-task' + (kd === "done" ? ' is-done' : '') + (it.up ? ' is-up' : '') + '" data-tid="' + esc(it.taskId) + '" data-kind="' + kd + '">' +
          '<div class="today-task-tab"><span class="today-task-tab-in"><span class="event-time">' + hhmm(it.at) + '</span> ' + esc(it.textCard) + '</span></div>' +
          '<div class="today-task-slot"></div></div>';
        return;
      }
      html += '<div class="event-row' + (it.up ? ' event-row-upcoming' : '') + '"><span class="event-time">' + hhmm(it.at) + '</span> ' + esc(it.text) + '</div>';
    });
    var fresh = !box;
    if(fresh){
      box = document.createElement("div");
      box.id = AUTO_ID;
      box.className = "event-center today-auto";
      box.addEventListener("click", function(e){
        var card = e.target && e.target.closest ? e.target.closest(".today-ev-card") : null;
        if(card) openEv(evItems[+card.getAttribute("data-i")]);
        var sc = e.target && e.target.closest ? e.target.closest(".today-stat-card") : null;
        var nm = sc ? sc.getAttribute("data-note") : "";
        if(nm && api && typeof api.openNote === "function") guarded(function(){ api.openNote(nm); })();
      });
      host.appendChild(box);
    }
    if(fresh || html !== autoSkel){
      if(!fresh && anyCardEditing()) return; // правка в карточке: блок перестроим при следующем обновлении
      box.innerHTML = html;
      autoSkel = html;
      evItems = evNew;
      cardWraps().forEach(mountCard);
      diaryWraps().forEach(mountDiary);
      try{ window.CalendarTab.paintColors(box); }catch(e){}
    }else{
      syncCards();
    }
    if(host.className.indexOf("today-has-auto") < 0) host.className += " today-has-auto";
    if(fresh) relayout();
    else{ diaryFitAll(); fitEvents(); fitHabits(); fitWeather(); fitTaskTabs(); }
  }

  // нажатие на карточку; двойное нажатие не должно дважды открывать заметку/вкладку
  function guarded(fn){
    return function(){
      var now = Date.now();
      if(now < busyUntil) return;
      busyUntil = now + 800;
      try{ fn(); }catch(e){}
    };
  }
  function relayout(){
    var g = grid();
    if(g && api && api.applySize) api.applySize(g);
    sizeDiaryBtn();
    fitEvents();
    fitHabits();
    fitWeather();
    fitTaskTabs();
    fitIpkd();
    diaryFitAll();
  }
  // кнопка «дневник» — та же карточка, но вдвое меньше по каждой стороне (в 4 раза по площади): ширину и --item-card-w берём от сетки
  function sizeDiaryBtn(){
    var g = grid(), b = document.getElementById(DIARY_BTN_ID);
    if(!g || !b) return;
    var w = parseFloat(window.getComputedStyle(g).getPropertyValue("--item-card-w")) || 0;
    if(!(w > 0)) return;
    var half = Math.round(w / 2 * 100) / 100;
    b.style.width = half + "px";
    b.style.setProperty("--item-card-w", half + "px");
  }
  // высота карточки ИПКД = ширина / --tc-ratio (как у свёрнутой задачи) и число строк текста, которое в неё влезает (остальное обрезается)
  function fitIpkd(){
    var card = document.getElementById(IPKD_ID), text = card && card.querySelector(".today-ipkd-text");
    if(!card || !text) return;
    var w = card.offsetWidth;
    if(!(w > 0)) return;
    var ratio = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue("--tc-ratio")) || 2.113;
    card.style.height = Math.round(w / ratio) + "px";
    var cs = window.getComputedStyle(text);
    var lh = parseFloat(cs.lineHeight);
    if(!(lh > 0)) lh = (parseFloat(cs.fontSize) || 14) * 1.5;
    var lines = Math.max(1, Math.floor((card.clientHeight - 5 - 8) / lh));
    text.style.webkitLineClamp = String(lines);
    text.style.maxHeight = (lines * lh + 5) + "px";
  }
  // карточка ИПКД — отдельной строкой на всю ширину сразу под заголовком, выше колонки календаря и сетки карточек
  function addIpkdRow(text, onTap){
    var g = grid();
    if(!g || !g.parentNode || !text) return;
    var old = document.getElementById(IPKD_ID + "Row");
    if(old && old.parentNode) old.parentNode.removeChild(old);
    var row = document.createElement("div");
    row.className = "today-ipkd-row";
    row.id = IPKD_ID + "Row";
    row.innerHTML = '<div class="today-ipkd-card" id="' + IPKD_ID + '"><div class="today-ipkd-text"></div></div>';
    row.querySelector(".today-ipkd-text").textContent = text;
    row.firstChild.addEventListener("click", guarded(onTap));
    // первым в обёртке — выше колонки календаря (она float:right и вставлена первой), поэтому карточка на всю ширину, а колонка начинается под ней
    g.parentNode.insertBefore(row, g.parentNode.firstChild);
    if(g.parentNode.className.indexOf("today-has-ipkd") < 0) g.parentNode.className += " today-has-ipkd";
    relayout();
  }
  // лицо карточки «Мой дневник» без надписи (только пиктограмма); нажатие — новая запись в «Сегодняшней истории»
  function addDiaryBtn(){
    var node = api && api.cardNode ? api.cardNode() : null;
    if(!node) return;
    node.id = DIARY_BTN_ID;
    node.className += " today-diary-btn";
    node.title = "Новая запись";
    node.setAttribute("aria-label", "Новая запись в сегодняшней истории");
    var front = node.querySelector(".item-card-front");
    if(front){
      Array.prototype.slice.call(front.children).forEach(function(ch){
        if(!(ch.classList && ch.classList.contains("item-card-icon"))) front.removeChild(ch);
      });
    }
    addCard(node, newDiaryEntry);
  }
  function addCard(node, onTap){
    var g = grid();
    if(!g || !node) return;
    node.addEventListener("click", guarded(onTap));
    g.appendChild(node);
    relayout();
  }

  // смена суток при открытом экране: число в заголовке и текст карточки ИПКД (блок «Автоматизации» перерисовывается в watch)
  function checkDay(){
    if(!api || !grid() || dayMode || dayKey() === shownDay) return;
    render(api);
  }
  function watch(){
    if(watching) return;
    watching = true;
    // раз в 20 секунд: смена суток (число в заголовке) и блок «Автоматизации» (будущее становится прошедшим)
    setInterval(function(){ checkDay(); paintAuto(); }, 20000);
    document.addEventListener("visibilitychange", function(){
      if(document.visibilityState === "visible"){ checkDay(); paintAuto(); }
    });
  }

  function render(a){
    dayMode = false;
    viewTs = 0;
    build(a);
  }
  // экран дня с карты дней года: сегодня — тот же полный экран «Сегодня», другой день — его лента карточек
  function renderDay(a, ts){
    var n = new Date(), today = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
    var d = new Date(Number(ts) || today), s = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    dayMode = true;
    viewTs = (s === today) ? 0 : s;
    build(a);
  }
  function build(a){
    var c = document.getElementById("settingsTabContent");
    if(!c) return;
    if(a) api = a;
    ensureStyle();
    var token = ++renderToken;
    if(!api){
      c.innerHTML =
        '<h3 class="common-tab-title">Сегодня</h3>' +
        '<div class="mood-diagram-empty">Экран «Сегодня» сейчас недоступен.</div>';
      return;
    }
    shownDay = dayKey();
    // обёртка и сетка — те же классы, что у вкладки «Карточки предметов»: поля и ширина карточки совпадают
    c.innerHTML =
      '<h3 class="common-tab-title" id="todayTitle"></h3>' +
      '<div class="mdeditor-tab item-cards-tab today-cards-tab"><div class="item-cards-grid" id="' + GRID_ID + '"></div></div>';
    document.getElementById("todayTitle").textContent = titleText();

    diaryActiveId = "";
    diaryPurgeEmpty();
    if(!viewTs) addDiaryBtn(); // новая запись — только в сегодняшний день

    // ИПКД — только если публикация загружена и текст нашёлся; до ответа на экране ничего про неё нет (за прошлый день её нет вовсе)
    var p = null;
    try{ p = viewTs ? null : (api.ipkdPreview && api.ipkdPreview()); }catch(e){ p = null; }
    if(p && typeof p.then === "function"){
      p.then(function(text){
        if(token !== renderToken || !text || !grid()) return;
        addIpkdRow(String(text), function(){ api.openIpkd(); });
      }, function(){});
    }
    mountExtras();
    paintAuto();
    // окно в первом кадре после смены вкладки может быть ещё без размера: пересчитываем колонки ещё раз, когда оно получит ширину
    if(window.requestAnimationFrame) requestAnimationFrame(relayout);
    setTimeout(relayout, 150);
    watch();
  }

  window.addEventListener("resize", function(){ relayout(); });

  window.TodayTab = { render: render, renderDay: renderDay, tasksChanged: tasksChanged, refreshTask: refreshTask };
})();
