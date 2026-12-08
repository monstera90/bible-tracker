/* ===========================================================================
   today.js
   Версия: 12.4 (09.12) — меню «+» без рамки, подложки и тени: пиктограмма стоит над кнопкой сама. Откат: today.js 12.3.
   Версия: 12.3 (08.12) — зелёная карточка «дневник» под ИПКД убрана. В нижнем ряду экрана «Сегодня» (не на экране другого дня) рядом с «домиком» кнопка «+» (`todayAddBtn`): нажатие раскрывает над ней пиктограммы того, что можно добавить. Пока одна — «Запись того, что произошло» (то же лицо, что было у зелёной карточки: половина высоты и половина ширины обычной карточки, только пиктограмма); нажатие добавляет запись в ленту, как раньше делала карточка (`newDiaryEntry`). Остальные пиктограммы добавятся позже (`ADD_ITEMS`). Откат: today.js 12.2.
   Версия: 12.2 (08.12) — на экране «Вид карточек» галочка «Объединять задачи, которые были выполнены подряд» (localStorage `todayGroupDone_v1`, на этом устройстве; по умолчанию выключена). Включена — две и больше выполненных задач, идущих в ленте подряд (между ними нет других карточек), показываются одной серой строкой «12:30–14:00 12 задач выполнено» (`.today-auto-grp`, ключ `grp:<первая задача>`); нажатие раскрывает под ней строки этих задач (каждая раскрывается как обычно), повторное — сворачивает. Откат: today.js 12.1.
   Версия: 12.1 (08.12) — раскрытая карточка задачи — одна карточка, а не две: строка-язычок над ней (галочка, время, стрелка) в раскрытом виде скрыта (`.today-auto-task .tc.tc-open{display:none}`), время переехало в саму карточку — верхний ряд `.today-card-top`: слева «22:07 · Задача выполнена» (у задачи в работе — «время · надпись», напр. «Была отправлена агенту задача»), справа у выполненной — «Извлечь из архива». Нажатие на время/надпись (`.today-top-fold`) сворачивает карточку обратно в строку. Ряд в карточку задачи в работе вставляется после её отрисовки и возвращается, если my.js перерисовал карточку (MutationObserver, `api.taskFit` — my.js 182.3). Откат: today.js 12.0.
   Версия: 12.0 (08.12) — структурная правка: в нижнем ряду экрана «Сегодня» (и экрана дня с карты дней года) ещё одна кнопка — «Вид карточек» (значок с ползунками, `todayDefaultsBtn`). Она открывает экран, где для каждого вида карточек, которые умеют раскрываться, выбирается вид по умолчанию: «Свёрнута» или «Развёрнута» (события календаря, задачи, погода, записи дневника, ИПКД, отметки дня с подписью, строки автоматизаций). Карточки только со свёрнутым видом (привычки, трекеры занятий, настроение, новая заметка, «Привет» агентам) в списке не показываются — для них настройки нет. Выбор помнится на этом устройстве (localStorage `todayDefaults_v1`: {вид: "open"}, свёрнутая — значение по умолчанию и не хранится). Вид по умолчанию выдаётся карточке один раз, когда она впервые появилась на экране (`seedDefaults`, `dflSeen`): если человек потом сам свернул или развернул её, обновление ленты это не отменяет; «Развернуть все» / «Свернуть все» работают как раньше. «Назад» (системная кнопка, стрелка на экране) возвращает ленту на то же место (`savedScroll` / `restoreScroll`). Откат: today.js 11.1.
   Версия: 11.1 (08.12) — «назад» с карты привычки (и карты настроений) возвращает ленту «Сегодня» ровно в то место, откуда ушли: перед открытием карты запоминается прокрутка `#settingsTabContent` (`savedScroll`), после перерисовки экрана она ставится обратно (`restoreScroll`) — несколько раз за первую секунду, пока лента достраивается; если человек сам коснулся экрана, возврат прекращается. Откат: today.js 11.0.
   Версия: 11.0 (08.12) — структурная правка: нажатие на карточку настроения на экране «Сегодня» (и на экране дня с карты дней года) открывает «Карту настроений» — экран с сеткой квадратов (`openMoodMapHere`, `MapsNav.open("mood")`); «назад» возвращает на этот же экран, как у карты привычки. Карточка по-прежнему не раскрывается (`nochev`). Откат: today.js 10.4.
   Версия: 10.4 (08.12) — раскрытая карточка погоды без «хвоста»: язычок над ней (город · температура · осадки) убран — всё это уже есть внутри карточки, название города больше не повторяется. Сворачивается нажатием на саму карточку (или «Свернуть все»). Откат: today.js 10.3.
   Версия: 10.3 (08.12) — раскрытая серая карточка выполненной задачи: надпись «Задача выполнена» (`textCard`) ушла из шапки внутрь карточки — стоит сверху слева, справа от неё кнопка «Извлечь из архива» (`.today-done-top`, собирается в `doneTop` до `taskArchiveMount`); текст сдвинулся вниз, нижний ряд кнопок у такой карточки скрыт; в шапке раскрытой остаётся только время. Зачёркивания текста нет (modals.css 24.14). Откат: today.js 10.2.
   Версия: 10.2 (08.12) — правка четырёх пунктов: (1) нажатие на узкую карточку отметки привычки открывает карту этой привычки (`MapsNav.open("habit:<id>")`), карта прокручена к дню отметки, клетка дня подсвечена; «назад» возвращает на этот же экран («Сегодня» или день с карты дней года). (2) Трекеры занятий (тренировки, помодоро, чтение) больше не раскрываются — только узкая строка (`nochev`). (3) Внизу вместо двух кнопок «Развернуть все» / «Свернуть все» — одна (`todayToggleBtn`): нажатие разворачивает всё и меняет значок на «свернуть», следующее — сворачивает и возвращает значок «развернуть»; значки прежние, кнопка не закрашивается (без `.pressed`). (4) Отметка о новой заметке — узкая карточка цвета карточки этой заметки в «Моих заметках» (`color`/`shade` из `dayItems`, my.js 179.3), надпись «09:00 Новая заметка «Название»»; нажатие не раскрывает её, а сразу открывает заметку. Откат: today.js 10.1, my.js 179.2.
   Версия: 10.1 (08.12) — правка пяти ошибок экрана: (1) карточки, у которых раскрытие ничего не добавляет («Привет» агентам, настроение, отметка «прочитано N глав» без подписи), больше не раскрываются — у них только строка (`nochev`; «Развернуть все» их тоже не трогает). (2) Погода: раскрытая карточка — одна, настоящая; строка на время раскрытия превращается в язычок, выглядывающий над её верхним левым углом, нажатие на язычок снова сворачивает карточку до строки (раньше стояли две: строка и под ней карточка). (3) Любая отмеченная задача — серая архивная карточка (`taskArchiveHtml`), как на вкладке «Архив»: теперь так рисуются и выполненные задачи-мероприятия календаря (`CalendarTab.dayCards` → `tid`, calendar.js 19.2), и отметки «выполнена задача» (`dayItems` → `taskId`, my.js 179.2); одна задача за день — одна карточка (приоритет: задача агенту, затем мероприятие, затем отметка). Причина расхождения: эти два источника не знали id задачи и рисовали свои обычные карточки. (4) «Дополнительный счётчик» (счётчик часов) убран из экранов дней — и сегодняшнего, и прошлых (my.js 179.2). (5) Комментарий дня и комментарии карты над лентой убраны (`mountExtras`, `api.dayExtras` / `api.dayExtrasMount`) — есть заметка «Дневник». Откат: today.js 10.0, my.js 179.1, calendar.js 19.1.
   Версия: 10.0 (08.12) — структурная правка: в нижнем ряду экрана «Сегодня» (и экрана дня с карты дней года) две новые кнопки — «Развернуть все» и «Свернуть все» (`expandAll`, `collapseAll`). «Развернуть все»: у всех карточек средний вид — раскрытая строка (событие, трекер, заметка, ИПКД; «открывающие» раскрываются вместе, `tcAllOpen`), настоящая карточка задачи под строкой, полная карточка записи дневника (`diaryMed` + `mountDiary`). «Свернуть все»: у всех карточек малый вид (строка). Большой вид (правка текста) кнопки не открывают — только нажатие пальцем: карточка, которую сейчас правят, при «Развернуть все» не трогается, при «Свернуть все» правка закрывается (текст сохраняется). Запись дневника после правки возвращается в тот вид, в котором была. Откат: today.js 9.3.
   Версия: 9.3 (08.12) — правка: события календаря и задачи в ленте появлялись с запозданием: лента перерисовывалась только раз в 20 секунд. Теперь `TodayTab.tasksChanged` (120 мс, склейка вызовов) зовёт my.js при каждом приходе данных (облачная синхронизация, общие мероприятия и задачи группы), а раз в 20 секунд остаётся только подстраховка. Откат: today.js 9.2.
   Версия: 9.2 (08.12) — кнопка-фильтр в нижнем ряду экрана «Сегодня» (и экрана дня с карты дней года): нажатие раскрывает список видов карточек с галочками — «События календаря», «Скрытые события календаря», «Задачи» (задачи календаря, задачи агентам, закрытые задачи), «Служебные уведомления» («Привет» агентам), «Активности» (чтение, помодоро, тренировки), «Привычки», «Погода», «Записи дневника», «Отметки дня» (главы, цели, заметки, настроение), «ИПКД»; снятая галочка прячет такие карточки сразу, выбор помнится на этом устройстве (localStorage `todayFilter_v1`: {ключ: false}), пока что-то скрыто — кнопка «нажата»; «Показать всё» возвращает всё. Скрытое мероприятие-задача показывается, только если включены и «Скрытые события», и «Задачи». Новая запись дневника сама включает «Записи дневника». Откат: today.js 9.1.
   Версия: 9.1 (08.12) — «красная полоса» как в календаре: на сегодняшнем дне между прошедшими и будущими карточками стоит красная линия с меткой текущего времени (цвет и толщина — как у `.cal-wk-now`); метка обновляется раз в 20 секунд без перестройки карточек, линия переезжает, когда очередная карточка становится прошедшей. В нижнем ряду — кнопка «домик» (как `calendarHomeBtn`): плавно крутит ленту к красной линии (нет линии — наверх). Кнопка только на самом экране «Сегодня», на экране дня с карты дней года её нет. Откат: today.js 9.0.
   Версия: 9.0 (08.12) — структурная правка: все карточки экрана стали компактными (свёрнутый современный вид, высота как у карточки привычки: ширина / --tc-ratio / 4): значок-кружок вида карточки, время, название в одну строку, справа короткая пометка и стрелка. (1) Мероприятие календаря: нажатие раскладывает карточку до стандартного размера (ширина / --tc-ratio, как свёрнутая задача), второе нажатие открывает форму, стрелка сворачивает; одновременно раскрыта одна такая карточка. (2) Задача агенту по часам: компактная строка (цвет значка — приоритет задачи, значок — состояние, пометка — кто и что сделал), нажатие раскрывает настоящую карточку задачи под строкой (язычок-надпись заменён строкой), выполненная — серая. (3) «Привет» агентам и строки автоматизации без карточки, отметки привычек, погода, записи дневника (тап — правка в карточке задачи, как раньше), ИПКД и отметки дня — в той же компактной карточке; будущее — пунктиром; ИПКД, как мероприятие: нажатие раскрывает, второе открывает вкладку. (4) Новое: трекеры занятий из календаря (тренировки, помодоро, чтение; `CalendarTab.dayTrackers`, calendar.js 19.1) — карточки цвета трекера; отметки дня (прочитанные главы, закрытые задачи, цели, новые заметки, настроение) теперь и на самом экране «Сегодня», а не только на карте дней. Откат: today.js 8.1 и calendar.js 19.0.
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
   Экран дня «Карты дней года»: TodayTab.renderDay(api, dayTs) — тот же api плюс dayItems(dayTs) → [{at (0 — время неизвестно), kind: read|goal|task|note|mood, icon, title, sub?, note?, taskId? (kind task: id самой задачи)}] (что отмечено в день),
      openNote(имя) (нажатие на карточку новой заметки). Все необязательные.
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
  var ADD_BTN_ID = "todayAddBtn";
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

  var tcOpen = {};       // ключ карточки → раскрыта (компактные карточки ленты); сбрасывается при каждой полной отрисовке экрана
  var tcAllOpen = false; // нажата «Развернуть все»: «открывающие» карточки (событие, заметка, ИПКД) раскрыты вместе, а не по одной; снимается «Свернуть все» и полной отрисовкой
  var diaryMed = {};     // id записи дневника → показана средним видом (полная карточка записи); большой вид (правка) открывает только нажатие; сбрасывается при полной отрисовке
  var ipkdGo = null;     // что делает второе нажатие на раскрытую карточку ИПКД
  var TONE = { ok: "#2e9e6b", warn: "#e0a030", bad: "#e5534b", run: "#5b8def", up: "#a79fbd", agent: "#8d78df" };
  var KIND = { read: "#40d5b5", goal: "#ff9f43", task: "#9cdb4e", note: "#8d78df", mood: "#ff6fb5", diary: "#9cdb4e", wx: "#4db6e8", ipkd: "#8d78df" };
  var STAT_ICON = { read: "book", goal: "goal", task: "check", note: "note", mood: "smile" };
  var TRK_ICON = { workout: "pulse", pomodoro: "clock", read: "book" };
  // значки карточек: один штрих 1.9, одна сетка 24×24 (как значки кнопок приложения)
  var ICONS = {
    cal: '<rect x="4" y="5" width="16" height="15" rx="3"></rect><path d="M4 10h16M9 3v4M15 3v4"></path>',
    chat: '<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4 3v-3H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"></path>',
    send: '<path d="M21 3L10 14"></path><path d="M21 3l-7 18-4-7-7-4z"></path>',
    clock: '<circle cx="12" cy="12" r="8.5"></circle><path d="M12 7.5V12l3 2"></path>',
    pause: '<path d="M9 6v12M15 6v12"></path>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"></path>',
    cross: '<path d="M6 6l12 12M18 6L6 18"></path>',
    pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"></path>',
    cloud: '<path d="M7 18a4 4 0 0 1 0-8 5.5 5.5 0 0 1 10.6 1.5A3.3 3.3 0 0 1 17 18H7z"></path>',
    book: '<path d="M5 4h9a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4z"></path><path d="M5 17a3 3 0 0 1 3-3h9"></path>',
    pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"></path>',
    plus: '<circle cx="12" cy="12" r="8.5"></circle><path d="M12 8v8M8 12h8"></path>',
    goal: '<circle cx="12" cy="12" r="8.5"></circle><circle cx="12" cy="12" r="3.2"></circle>',
    note: '<path d="M7 3h7l4 4v14H7z"></path><path d="M14 3v4h4"></path>',
    smile: '<circle cx="12" cy="12" r="8.5"></circle><path d="M8.5 14c1 1.6 2.2 2.3 3.5 2.3s2.5-.7 3.5-2.3"></path><path d="M9.5 10h.01M14.5 10h.01"></path>'
  };
  var ADD_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"></path><path d="M5 12h14"></path></svg>'; // плюс
  var HOME_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.5L12 4l8 7.5"></path><path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9"></path><path d="M10 20v-5h4v5"></path></svg>'; // тот же «домик», что у calendarHomeBtn
  var FLT_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16l-6 7v6l-4 2v-8z"></path></svg>'; // воронка
  var DFL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h9"></path><path d="M17 7h3"></path><circle cx="15" cy="7" r="2"></circle><path d="M4 17h3"></path><path d="M11 17h9"></path><circle cx="9" cy="17" r="2"></circle></svg>'; // ползунки — «вид карточек по умолчанию»
  var BACK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"></path></svg>';
  var EXPAND_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 9l4-4 4 4"></path><path d="M8 15l4 4 4-4"></path></svg>'; // «развернуть все»: две стрелки врозь
  var COLLAPSE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5l4 4 4-4"></path><path d="M8 19l4-4 4 4"></path></svg>'; // «свернуть все»: две стрелки навстречу
  var NOW_ID = "todayNowLine";
  var NOW_HTML = '<div class="today-now" id="' + NOW_ID + '"><span class="today-now-t"></span><span class="today-now-l"></span></div>';
  var CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10l5 5 5-5"></path></svg>';
  function icon(name){
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || ICONS.check) + '</svg>';
  }
  // цвет значка на заливке: светлая заливка — тёмный значок, тёмная — белый ("#rrggbb" или "rgb(r, g, b)")
  function inkOn(col){
    var r = 0, g = 0, b = 0, m = String(col || "").match(/^#([0-9a-f]{6})$/i);
    if(m){ var n = parseInt(m[1], 16); r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255; }
    else{
      m = String(col || "").match(/rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/);
      if(!m) return "#fff";
      r = +m[1]; g = +m[2]; b = +m[3];
    }
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? "#2a2438" : "#fff";
  }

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
      // кнопка-фильтр: список раскрывается над ней вверх (кнопка стоит у нижнего края), как «выпадающий список» заголовка карт (mapsnav.js)
      ".today-flt-wrap{position:relative;display:block;pointer-events:none;}" +
      ".today-flt-menu{position:absolute;right:0;bottom:calc(100% + 8px);z-index:60;width:max-content;min-width:230px;max-width:min(86vw,320px);max-height:min(65vh,460px);overflow-y:auto;" +
        "padding:4px;background:var(--parchment);border:1px solid var(--groove-shadow);border-radius:12px;box-shadow:0 6px 18px rgba(0,0,0,.28);" +
        "font-family:\"Segoe UI\",\"Tahoma\",sans-serif;font-weight:normal;pointer-events:auto;}" +
      ".today-flt-item{display:flex;align-items:center;width:100%;box-sizing:border-box;padding:9px 10px;margin:0;background:none;border:none;border-radius:8px;" +
        "font-size:14px;color:var(--ink);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent;}" +
      ".today-flt-item:disabled{opacity:.4;cursor:default;}" +
      ".today-flt-box{flex-shrink:0;width:20px;height:20px;margin-right:10px;box-sizing:border-box;border:1.5px solid var(--groove-shadow);border-radius:5px;background:#fffef8;color:transparent;display:flex;align-items:center;justify-content:center;}" +
      ".today-flt-box svg{width:14px;height:14px;}" +
      ".today-flt-item.on .today-flt-box{background:var(--wood);border-color:var(--wood-dark);color:var(--parchment);}" +
      ".today-flt-t{min-width:0;display:block;}" +
      ".today-flt-t small{display:block;margin-top:1px;font-size:11.5px;opacity:.65;}" +
      ".today-flt-sep{height:1px;margin:4px 6px;background:var(--groove-shadow);opacity:.6;}" +
      ".today-flt-all .today-flt-t{color:var(--wood);font-weight:bold;}" +
      // экран «Вид карточек»: строка вида карточек и два варианта справа (без flex-gap — старый WebView)
      ".today-dfl-screen{padding-bottom:96px;}" +
      ".today-dfl-hint{margin:2px 0 10px;font-size:13px;line-height:1.35;color:var(--ink);opacity:.7;}" +
      ".today-dfl-row{display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--groove-shadow);}" +
      ".today-dfl-name{flex:1 1 auto;min-width:0;font-size:15px;color:var(--ink);}" +
      ".today-dfl-name small{display:block;margin-top:2px;font-size:11.5px;opacity:.65;}" +
      ".today-dfl-seg{flex:0 0 auto;display:flex;margin-left:10px;border:1px solid var(--groove-shadow);border-radius:9px;overflow:hidden;}" +
      ".today-dfl-opt{margin:0;padding:8px 11px;font-size:13px;background:none;border:none;border-radius:0;color:var(--ink);cursor:pointer;-webkit-tap-highlight-color:transparent;}" +
      ".today-dfl-opt+.today-dfl-opt{border-left:1px solid var(--groove-shadow);}" +
      ".today-dfl-opt.on{background:var(--wood);color:var(--parchment);font-weight:bold;}" +
      ".today-dfl-check{display:flex;align-items:center;padding:12px 0;border-bottom:1px solid var(--groove-shadow);font-size:15px;color:var(--ink);cursor:pointer;-webkit-tap-highlight-color:transparent;}" +
      ".today-dfl-check input{flex:0 0 auto;width:20px;height:20px;margin:0 10px 0 2px;}" +
      ".today-dfl-check span{flex:1 1 auto;min-width:0;}" +
      ".today-dfl-check small{display:block;margin-top:2px;font-size:11.5px;opacity:.65;}" +
      ".today-dfl-foot{margin-top:12px;font-size:12.5px;line-height:1.35;color:var(--ink);opacity:.6;}" +
      ".today-cards-tab .item-card:active{filter:brightness(.94);}" +
      // кнопка «дневник» — то же лицо, что у карточки «Мой дневник», но вдвое меньше по каждой стороне (ширину и --item-card-w ставит relayout) и только пиктограмма
      ".today-cards-tab .item-card.today-diary-btn{justify-self:start;}" +
      // меню «+»: над кнопкой вверх, ряд пиктограмм-плиток (плитка — половина ширины и высоты обычной карточки, размер ставит sizeAddTiles)
      ".today-add-menu{position:absolute;right:0;bottom:calc(100% + 8px);z-index:60;width:max-content;max-width:86vw;box-sizing:border-box;display:flex;flex-wrap:wrap;padding:0;" +
        "background:none;border:0;border-radius:0;box-shadow:none;pointer-events:auto;}" +
      ".today-add-menu .item-card.today-diary-btn{position:relative;margin:0 4px;cursor:pointer;flex:0 0 auto;}" +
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
      ".today-ipkd-row{overflow:hidden;padding:6px 0 6px;}" +
      ".today-cards-tab.today-has-ipkd .item-cards-grid{padding-top:2px;}" +
      ".today-cards-tab .item-cards-grid{padding-top:10px;}" +
      // блок «Автоматизации» под карточками: свой отступ вместо нижнего зазора сетки; без колонки дня зазор под нижний ряд кнопок — тут,
      // с колонкой его даёт ::after обёртки (components.css)
      ".today-cards-tab.today-has-auto .item-cards-grid{padding-bottom:6px;}" +
      // каждая строка блока — сама по себе блочный контекст (overflow:hidden), а не весь блок: рядом с колонкой календаря строка и карточка уже,
      // а ниже её конца — на всю ширину экрана (карточка берёт ширину у места, где встала; высота = ширина / --tc-ratio, как на вкладках задач)
      ".today-auto{overflow:visible;padding:0;}" +
      ".today-auto > div{overflow:hidden;}" +
      ".today-auto .today-auto-task .task-row.task-row-card{display:block;padding:0 0 4px;border:0;}" +
      ".today-task-slot{position:relative;z-index:1;}" +
      ".today-auto-task.is-done .task-body.task-card > .task-flag-dot{background:#d2d2d8 !important;}" +
      ".today-auto{padding-bottom:44px;}" +
      ".today-auto > .today-auto-wx{padding:2px 0 4px;}" +
      ".today-auto-wx .wx-card{display:block;}" +
      // экран дня: пустая сетка (кнопки записи нет) не занимает места; карточки того, что отмечено в день, — вид свёрнутой задачи с цветным корешком слева
      ".today-cards-tab .item-cards-grid:empty{display:none;}" +
      // ---- компактные карточки ленты (today.js 9.0): один вид для всех; высоту ставит fitCompact (свёрнутая — ширина / --tc-ratio / 4, раскрытая — ширина / --tc-ratio)
      ".today-auto > .today-auto-tc{padding:2px 0 4px;}" +
      ".today-auto > .tc-wrap{padding:2px 0 4px;overflow:visible;}" +
      ".tc{position:relative;box-sizing:border-box;width:100%;overflow:hidden;border-radius:14px;background:var(--parchment);color:var(--ink);border:2px solid var(--tc-line,#e9e0f1);font-family:\"Palatino Linotype\",Georgia,serif;font-size:var(--task-font-size,var(--mdeditor-font-size,14px));line-height:1.3;cursor:pointer;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-transition:height .2s ease,-webkit-filter .12s;transition:height .2s ease,filter .12s;}" +
      ".tc:active{-webkit-filter:brightness(.95);filter:brightness(.95);}" +
      ".tc[data-nochev]{cursor:default;}" +
      ".tc[data-diary],.tc[data-open]{cursor:pointer;}" +
      ".tc-head{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;box-sizing:border-box;padding:0 10px 0 8px;}" +
      ".tc-badge{-webkit-box-flex:0;-ms-flex:0 0 auto;flex:0 0 auto;display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;justify-content:center;box-sizing:border-box;width:26px;height:26px;margin-right:9px;border-radius:50%;background:var(--tc-line,#e9e0f1);color:inherit;}" +
      ".tc-badge svg{display:block;width:62%;height:62%;}" +
      ".tc-time{-webkit-box-flex:0;-ms-flex:0 0 auto;flex:0 0 auto;margin-right:8px;font-size:.8em;font-weight:700;font-variant-numeric:tabular-nums;opacity:.7;}" +
      ".tc-title{-webkit-box-flex:1;-ms-flex:1 1 auto;flex:1 1 auto;min-width:0;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}" +
      ".tc-meta{-webkit-box-flex:0;-ms-flex:0 0 auto;flex:0 0 auto;max-width:38%;margin-left:8px;font-size:.76em;opacity:.72;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}" +
      ".tc-x{display:none;}" +
      ".tc-open .tc-c{display:none;}" +
      ".tc-open .tc-x{display:block;-webkit-box-flex:1;-ms-flex:1 1 auto;flex:1 1 auto;min-width:0;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}" +
      ".tc-chev{-webkit-box-flex:0;-ms-flex:0 0 auto;flex:0 0 auto;width:20px;height:20px;margin-left:6px;opacity:.5;-webkit-transition:-webkit-transform .2s;transition:transform .2s;}" +
      ".tc-chev svg{display:block;width:100%;height:100%;}" +
      ".tc-open .tc-chev{-webkit-transform:rotate(180deg);transform:rotate(180deg);}" +
      ".tc-more{display:none;box-sizing:border-box;padding:2px 14px 0 18px;}" +
      ".tc-open .tc-more{display:block;}" +
      ".tc-more-t{display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word;font-weight:600;}" +
      ".tc-more-s{font-size:.85em;opacity:.75;word-break:break-word;margin-top:2px;}" +
      ".tc-gohint{position:absolute;right:12px;bottom:7px;font-size:.78em;font-weight:700;opacity:.85;}" +
      ".tc-fill{border-color:transparent;box-shadow:0 3px 0 var(--tc-shade,rgba(0,0,0,.16));}" +
      ".tc-fill .tc-badge{background:rgba(255,255,255,.26);}" +
      ".tc.today-ev-card{background:var(--cal-color,var(--wood));color:var(--cal-fg,var(--parchment));}" +
      ".tc.today-ev-card.cal-hid{background:var(--cal-hid,var(--cal-color,var(--wood))) !important;color:var(--cal-hid-fg,var(--cal-fg,var(--parchment))) !important;}" +
      ".tc.tc-trk{background:var(--cal-trk,#2e9e6b);color:var(--cal-trk-fg,var(--parchment));}" +
      ".tc.tc-up{border-style:dashed;background:transparent;color:var(--ink-soft,var(--ink));}" +
      ".tc-ipkd .tc-title,.tc-ipkd .tc-more-t{font-style:italic;font-weight:500;}" +
      ".tc-reg{height:0;overflow:hidden;-webkit-transition:height .22s ease;transition:height .22s ease;}" +
      ".tc-reg-in{padding-top:6px;}" +
      ".today-auto-task.is-done .tc{background-color:var(--parchment);background-image:linear-gradient(rgba(128,128,128,.08),rgba(128,128,128,.08));border-color:rgba(128,128,128,.22);}" +
      ".today-auto-task.is-done .tc-badge{background:#d2d2d8 !important;color:#fff !important;}" +
      ".today-auto-task.is-done .task-body.task-card > .task-actions{display:none;}" +
      ".today-card-top{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-flex:0;-ms-flex:0 0 auto;flex:0 0 auto;box-sizing:border-box;padding:8px var(--tc-pad-r,14px) 0 var(--tc-pad-l,27px);}" +
      ".today-top-fold{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-flex:1;-ms-flex:1 1 auto;flex:1 1 auto;min-width:0;margin:0 8px 0 0;padding:4px 0;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent;}" +
      ".today-top-time{-webkit-box-flex:0;-ms-flex:0 0 auto;flex:0 0 auto;margin-right:8px;font-weight:700;font-variant-numeric:tabular-nums;opacity:.7;}" +
      ".today-done-lbl{-webkit-box-flex:1;-ms-flex:1 1 auto;flex:1 1 auto;min-width:0;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}" +
      ".today-card-top:not(.today-done-top) .today-done-lbl{font-weight:600;font-size:.85em;opacity:.75;}" +
      // раскрытая задача — одна карточка: строки-язычка над ней нет, время и надпись — в её верхнем ряду (нажатие на них сворачивает)
      ".today-auto-task .tc.tc-open{display:none;}" +
      // выполненные подряд задачи одной строкой (галочка в «Вид карточек»): серая строка, под ней — строки задач
      ".today-auto-grp > .tc{background-color:var(--parchment);background-image:linear-gradient(rgba(128,128,128,.08),rgba(128,128,128,.08));border-color:rgba(128,128,128,.22);}" +
      ".today-auto-grp > .tc .tc-badge{background:#d2d2d8 !important;color:#fff !important;}" +
      ".today-auto-grp > .tc .tc-title{font-variant-numeric:tabular-nums;}" +
      ".today-auto-grp > .tc-reg > .tc-reg-in{padding:2px 0 0 10px;}" +
      ".today-auto-grp .tc-wrap{padding:2px 0 4px;}" +
      ".today-auto-task .tc-reg-in{padding-top:0;}" +
      ".today-auto-task.is-done .task-body.task-card{background-color:var(--parchment);background-image:linear-gradient(rgba(128,128,128,.08),rgba(128,128,128,.08));border-color:rgba(128,128,128,.22);}" +
      ".today-auto > .today-now{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;padding:3px 0 5px;overflow:visible;}" +
      ".today-now-t{-webkit-box-flex:0;-ms-flex:0 0 auto;flex:0 0 auto;padding:1px 8px;border-radius:10px;background:#d33;color:#fff;font:700 11px/16px \"Palatino Linotype\",Georgia,serif;font-variant-numeric:tabular-nums;}" +
      ".today-now-l{-webkit-box-flex:1;-ms-flex:1 1 auto;flex:1 1 auto;height:3px;margin-left:-1px;background:#d33;border-radius:2px;}" +
      // погода: раскрытая — одна настоящая карточка, а строка над ней становится язычком (нажатие на него сворачивает карточку до строки)
      ".today-auto-wx .tc.tc-open{display:none;}" + // раскрытая погода: язычка над карточкой нет, всё то же есть внутри неё
      ".today-auto-wx .tc-reg-in{padding-top:0;}" +
      ".today-auto-wx .wx-card{cursor:pointer;}";
    document.head.appendChild(st);
  }
  function grid(){ return document.getElementById(GRID_ID); }

  // ---------------------------------------------------------------- фильтр видимости карточек (кнопка в нижнем ряду)
  // ключ → показывать ли; хранится только то, что выключено ({ключ: false}); на этом устройстве, общий для «Сегодня» и экрана дня
  var FILTER_KEY = "todayFilter_v1";
  var FLT_BTN_ID = "todayFilterBtn";
  var FLT_DEFS = [
    { k: "ev",       t: "События календаря" },
    { k: "evHid",    t: "Скрытые события календаря" },
    { k: "tasks",    t: "Задачи", s: "календаря, агентам, закрытые" },
    { k: "service",  t: "Служебные уведомления", today: true },
    { k: "activity", t: "Активности", s: "чтение, помодоро, тренировки" },
    { k: "habit",    t: "Привычки" },
    { k: "weather",  t: "Погода" },
    { k: "diary",    t: "Записи дневника" },
    { k: "marks",    t: "Отметки дня", s: "главы, цели, заметки, настроение" },
    { k: "ipkd",     t: "ИПКД", today: true }
  ];
  var fltOff = null;     // кэш {ключ: true} — выключенные виды
  var fltMenu = null;    // раскрытый список
  var fltBound = false;  // нажатие мимо списка закрывает его (один обработчик на документ)
  var ipkdText = "";     // текст карточки ИПКД, когда он найден (чтобы вернуть карточку без повторного запроса)

  function fltLoad(){
    if(fltOff) return fltOff;
    var o = null;
    try{ o = JSON.parse(localStorage.getItem(FILTER_KEY) || "{}"); }catch(e){ o = null; }
    fltOff = {};
    if(o && typeof o === "object") Object.keys(o).forEach(function(k){ if(o[k] === false) fltOff[k] = true; });
    return fltOff;
  }
  function fltSave(){
    var o = {};
    Object.keys(fltLoad()).forEach(function(k){ o[k] = false; });
    try{ localStorage.setItem(FILTER_KEY, JSON.stringify(o)); }catch(e){}
  }
  function fltOn(k){ return !fltLoad()[k]; }
  function fltAnyOff(){
    var off = fltLoad();
    return FLT_DEFS.some(function(d){ return off[d.k] && !(d.today && viewTs); });
  }
  // виден ли элемент ленты при текущем выборе
  function fltShows(it){
    if(it.ev){
      var c = it.ev, hid = /\bcal-hid\b/.test(c.cls || "");
      if(hid && !fltOn("evHid")) return false;
      return c.task ? fltOn("tasks") : (hid || fltOn("ev"));
    }
    if(it.kind === "hello") return fltOn("service");
    if(it.hidEv && !fltOn("evHid")) return false; // отмеченная задача-мероприятие, скрытое в календаре
    if(it.kind === "task" || it.taskId) return fltOn("tasks");
    if(it.trk) return fltOn("activity");
    if(it.habit) return fltOn("habit");
    if(it.wx) return fltOn("weather");
    if(it.diaryId) return fltOn("diary");
    if(it.stat) return it.stat.kind === "task" ? fltOn("tasks") : fltOn("marks");
    return true;
  }
  function fltPaintBtn(){
    var b = document.getElementById(FLT_BTN_ID);
    if(!b) return;
    var any = fltAnyOff();
    if(any) b.classList.add("pressed"); else b.classList.remove("pressed");
    b.title = any ? "Часть карточек скрыта — настроить" : "Какие карточки показывать";
  }
  function fltClose(){
    if(fltMenu && fltMenu.parentNode) fltMenu.parentNode.removeChild(fltMenu);
    fltMenu = null;
    var b = document.getElementById(FLT_BTN_ID);
    if(b) b.setAttribute("aria-expanded", "false");
  }
  // ИПКД стоит вне ленты (строка над сеткой): прячем и возвращаем отдельно
  function syncIpkd(){
    var row = document.getElementById(IPKD_ID + "Row"), g = grid();
    if(!g || !g.parentNode) return;
    if(viewTs || !ipkdText || !fltOn("ipkd")){
      if(row && row.parentNode){
        row.parentNode.removeChild(row);
        g.parentNode.className = g.parentNode.className.replace(/\s*today-has-ipkd\b/g, "");
        relayout();
      }
      return;
    }
    if(!row && api) addIpkdRow(ipkdText, function(){ api.openIpkd(); });
  }
  function fltApply(){
    fltPaintBtn();
    syncIpkd();
    paintAuto();
  }
  function fltFillMenu(menu){
    var html = "", n = 0;
    FLT_DEFS.forEach(function(d){
      if(d.today && viewTs) return; // «Привета» агентам и ИПКД за прошлый день нет
      n++;
      html += '<button type="button" class="today-flt-item' + (fltOn(d.k) ? ' on' : '') + '" data-k="' + d.k + '" role="menuitemcheckbox" aria-checked="' + (fltOn(d.k) ? 'true' : 'false') + '">' +
        '<span class="today-flt-box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg></span>' +
        '<span class="today-flt-t">' + esc(d.t) + (d.s ? '<small>' + esc(d.s) + '</small>' : '') + '</span></button>';
    });
    html += '<div class="today-flt-sep"></div><button type="button" class="today-flt-item today-flt-all" data-all="1"' + (fltAnyOff() ? '' : ' disabled') + '><span class="today-flt-t">Показать всё</span></button>';
    menu.innerHTML = html;
  }
  function fltOpen(wrap){
    fltClose();
    addClose();
    var menu = document.createElement("div");
    menu.className = "today-flt-menu";
    menu.setAttribute("role", "menu");
    fltFillMenu(menu);
    menu.addEventListener("click", function(e){
      var t = e.target, it = t && t.closest ? t.closest(".today-flt-item") : null;
      e.stopPropagation(); // перерисованный список не должен считаться «нажатием мимо»
      if(!it || it.disabled) return;
      var off = fltLoad();
      if(it.getAttribute("data-all")){
        fltOff = {};
      }else{
        var k = it.getAttribute("data-k");
        if(off[k]) delete off[k]; else off[k] = true;
      }
      fltSave();
      fltFillMenu(menu); // список остаётся открытым: можно переключить несколько видов подряд
      fltApply();
    });
    wrap.appendChild(menu);
    fltMenu = menu;
    var b = document.getElementById(FLT_BTN_ID);
    if(b) b.setAttribute("aria-expanded", "true");
  }
  function fltBind(){
    var b = document.getElementById(FLT_BTN_ID);
    if(!b) return;
    b.addEventListener("click", function(e){
      e.stopPropagation();
      if(fltMenu) fltClose(); else fltOpen(b.parentNode);
    });
    fltPaintBtn();
    if(fltBound) return;
    fltBound = true;
    document.addEventListener("click", function(e){
      if(!fltMenu) return;
      var t = e.target;
      if(t && t.closest && t.closest(".today-flt-wrap")) return;
      fltClose();
    });
  }

  // ---------------------------------------------------------------- кнопка «+»: что можно добавить
  // пиктограммы меню; пока одна — запись того, что произошло (остальное добавится позже: новый пункт — новая строка здесь)
  var ADD_ITEMS = [
    { k: "diary", t: "Запись того, что произошло", run: function(){ newDiaryEntry(); } }
  ];
  var addMenu = null, addBound = false;
  function addClose(){
    if(addMenu && addMenu.parentNode) addMenu.parentNode.removeChild(addMenu);
    addMenu = null;
    var b = document.getElementById(ADD_BTN_ID);
    if(b) b.setAttribute("aria-expanded", "false");
  }
  // плитка-пиктограмма: то же лицо, что было у зелёной карточки «дневник», только пиктограмма
  function addTileNode(it){
    var node = (it.k === "diary" && api && api.cardNode) ? api.cardNode() : null;
    if(!node) return null;
    node.className += " today-diary-btn";
    node.title = it.t;
    node.setAttribute("aria-label", it.t);
    node.setAttribute("role", "menuitem");
    var front = node.querySelector(".item-card-front");
    if(front){
      Array.prototype.slice.call(front.children).forEach(function(ch){
        if(!(ch.classList && ch.classList.contains("item-card-icon"))) front.removeChild(ch);
      });
    }
    return node;
  }
  // половина ширины обычной карточки (по сетке экрана), как была у зелёной карточки
  function sizeAddTiles(){
    var g = grid();
    if(!g || !addMenu) return;
    var w = parseFloat(window.getComputedStyle(g).getPropertyValue("--item-card-w")) || 0;
    if(!(w > 0)) return;
    var half = Math.round(w / 2 * 100) / 100;
    Array.prototype.slice.call(addMenu.querySelectorAll(".item-card")).forEach(function(n){
      n.style.width = half + "px";
      n.style.setProperty("--item-card-w", half + "px");
    });
  }
  function addOpen(wrap){
    addClose();
    fltClose();
    var menu = document.createElement("div");
    menu.className = "today-add-menu";
    menu.setAttribute("role", "menu");
    ADD_ITEMS.forEach(function(it){
      var node = addTileNode(it);
      if(!node) return;
      node.addEventListener("click", function(e){
        e.stopPropagation();
        addClose();
        guarded(it.run)();
      });
      menu.appendChild(node);
    });
    if(!menu.firstChild) return;
    wrap.appendChild(menu);
    addMenu = menu;
    sizeAddTiles();
    var b = document.getElementById(ADD_BTN_ID);
    if(b) b.setAttribute("aria-expanded", "true");
  }
  function addBind(){
    var b = document.getElementById(ADD_BTN_ID);
    addMenu = null;
    if(b) b.addEventListener("click", function(e){
      e.stopPropagation();
      if(addMenu) addClose(); else addOpen(b.parentNode);
    });
    if(addBound) return;
    addBound = true;
    document.addEventListener("click", function(e){
      if(!addMenu) return;
      var t = e.target;
      if(t && t.closest && t.closest(".today-add-menu")) return;
      addClose();
    });
  }

  // ---------------------------------------------------------------- вид карточек по умолчанию (кнопка в нижнем ряду → экран настройки)
  // вид → открыта ли по умолчанию; хранятся только «развёрнутые» ({вид: "open"}), свёрнутая — по умолчанию; на этом устройстве, общий для «Сегодня» и экрана дня
  var DFL_KEY = "todayDefaults_v1";
  var DFL_DEFS = [ // только то, что умеет раскрываться (карточки с одним свёрнутым видом сюда не входят)
    { k: "ev",    t: "События календаря", s: "в том числе задачи календаря" },
    { k: "task",  t: "Задачи", s: "агентам и выполненные" },
    { k: "weather", t: "Погода" },
    { k: "diary", t: "Записи дневника" },
    { k: "ipkd",  t: "ИПКД" },
    { k: "marks", t: "Отметки дня", s: "цели, закрытые задачи, главы с подписью" },
    { k: "auto",  t: "Автоматизации", s: "что приложение сделало само" }
  ];
  var dflCache = null;
  var dflSeen = {};      // ключи карточек, которым вид по умолчанию уже выдан на этом экране (сбрасывается при полной отрисовке)
  function dflLoad(){
    if(dflCache) return dflCache;
    var o = null;
    try{ o = JSON.parse(localStorage.getItem(DFL_KEY) || "{}"); }catch(e){ o = null; }
    dflCache = {};
    if(o && typeof o === "object") Object.keys(o).forEach(function(k){ if(o[k] === "open") dflCache[k] = true; });
    return dflCache;
  }
  function dflSave(){
    var o = {};
    Object.keys(dflLoad()).forEach(function(k){ o[k] = "open"; });
    try{ localStorage.setItem(DFL_KEY, JSON.stringify(o)); }catch(e){}
  }
  var GRP_KEY = "todayGroupDone_v1"; // «Объединять задачи, которые были выполнены подряд» — "1" включено, нет ключа — выключено
  function grpOn(){ try{ return localStorage.getItem(GRP_KEY) === "1"; }catch(e){ return false; } }
  function grpSet(on){ try{ if(on) localStorage.setItem(GRP_KEY, "1"); else localStorage.removeItem(GRP_KEY); }catch(e){} }
  function dflOpen(cat){ return !!(cat && dflLoad()[cat]); }
  // к какому виду относится карточка (по ключу); пусто — карточка не раскрывается / настройки у неё нет
  function dflCat(key){
    key = String(key || "");
    if(key.indexOf("ev:") === 0) return "ev";
    if(key.indexOf("task:") === 0) return "task";
    if(key.indexOf("wx:") === 0) return "weather";
    if(key === "ipkd") return "ipkd";
    if(key.indexOf("diary:") === 0) return "diary";
    if(key.indexOf("stat:") === 0) return "marks";
    if(key.indexOf("auto:") === 0) return "auto";
    return "";
  }
  // «открывающие» карточки (событие, ИПКД, отметка с заметкой) обычно раскрыты по одной; если по умолчанию развёрнуты они — это правило не действует
  function dflAnyGoOpen(){ return dflOpen("ev") || dflOpen("ipkd") || dflOpen("marks"); }
  // новая на экране карточка получает вид по умолчанию один раз; дальше её вид — только то, что выбрал человек
  function seedDefaults(){
    tcFaces().forEach(function(f){
      var key = f.getAttribute("data-k");
      if(!key || dflSeen[key]) return;
      dflSeen[key] = 1;
      if(f.getAttribute("data-nochev")) return;
      if(dflOpen(dflCat(key))) tcOpen[key] = 1;
    });
  }
  function seedDiaryDefault(id){
    var k = "diary:" + id;
    if(dflSeen[k]) return;
    dflSeen[k] = 1;
    if(dflOpen("diary")) diaryMed[id] = 1;
  }
  function dflRender(c){
    var html = '<h3 class="common-tab-title">Вид карточек</h3><div class="today-dfl-screen" id="todayDefaultsScreen">' +
      '<div class="today-dfl-hint">Каким видом показывать карточки на экране «Сегодня», когда они появляются. Любую карточку можно раскрыть или свернуть нажатием.</div>';
    DFL_DEFS.forEach(function(d){
      var on = dflOpen(d.k);
      html += '<div class="today-dfl-row" data-k="' + d.k + '"><span class="today-dfl-name">' + esc(d.t) + (d.s ? '<small>' + esc(d.s) + '</small>' : '') + '</span>' +
        '<span class="today-dfl-seg"><button type="button" class="today-dfl-opt' + (on ? '' : ' on') + '" data-v="closed">Свёрнута</button>' +
        '<button type="button" class="today-dfl-opt' + (on ? ' on' : '') + '" data-v="open">Развёрнута</button></span></div>';
    });
    html += '<label class="today-dfl-check"><input type="checkbox" id="todayGrpDone"' + (grpOn() ? ' checked' : '') + '><span>Объединять задачи, которые были выполнены подряд<small>одна строка: «12:30–14:00 12 задач выполнено»</small></span></label>';
    html += '<div class="today-dfl-foot">Привычки, тренировки, настроение и новые заметки показываются только строкой — для них выбирать нечего.</div></div>' +
      '<div class="mdeditor-fab-row"><button type="button" class="mdeditor-fab-btn" id="todayDflBack" title="Назад" aria-label="Назад">' + BACK_SVG + '</button></div>';
    c.innerHTML = html;
    var scr = document.getElementById("todayDefaultsScreen");
    scr.addEventListener("click", function(e){
      var b = e.target && e.target.closest ? e.target.closest(".today-dfl-opt") : null;
      if(!b) return;
      var row = b.closest(".today-dfl-row"), k = row.getAttribute("data-k"), open = b.getAttribute("data-v") === "open";
      var m = dflLoad();
      if(open) m[k] = true; else delete m[k];
      dflSave();
      Array.prototype.forEach.call(row.querySelectorAll(".today-dfl-opt"), function(x){
        if((x.getAttribute("data-v") === "open") === open) x.classList.add("on"); else x.classList.remove("on");
      });
    });
    var gc = document.getElementById("todayGrpDone");
    if(gc) gc.addEventListener("change", function(){ grpSet(!!gc.checked); });
    document.getElementById("todayDflBack").addEventListener("click", function(){ try{ history.back(); }catch(err){} });
  }
  function openDefaults(){
    var c = scrollHost();
    if(!c || !api) return;
    var dm = dayMode, vt = viewTs, a = api, keepTop = savedScroll();
    fltClose();
    dflRender(c);
    c.scrollTop = 0;
    if(window.AppNav) window.AppNav.push(function(){
      if(!document.getElementById("todayDefaultsScreen")) return; // с экрана уже ушли на другую вкладку
      if(dm) renderDay(a, vt || Date.now()); else render(a);
      restoreScroll(keepTop);
    });
  }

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
      var H_T = "«Привет» агентам", st = "отправлен", tone = "ok";
      if(t > now){ out.push({ at: t, text: "Будет отправлен «Привет» всем агентам", up: true, kind: "hello", icon: "chat", title: H_T, status: "будет", tone: "up" }); return; }
      var addedAt = added ? Number(added[j]) || 0 : 0;
      if(addedAt && t <= addedAt) return; // время поставили уже после него — оболочка его не отправляла
      var run = o.run, last = o.last, text;
      if(run && Number(run.slot) === t){
        text = "Отправляется «Привет» всем агентам"; st = "отправляется"; tone = "run";
      }else if(last && Number(last.slot) === t){
        var bad = Array.isArray(last.bad) ? last.bad.length : 0, ok = Array.isArray(last.ok) ? last.ok.length : 0;
        var later = Array.isArray(o.defer) ? o.defer.filter(function(x){ return Number(x.slot) === t; }).length : 0; // ждут токенов: «Привет» уйдёт сам
        if(last.closed){ text = "«Привет» не был отправлен агентам"; st = "не отправлен"; tone = "bad"; }
        else if(!ok && bad){
          if(later >= bad){ text = "«Привет» пока не отправлен: уйдёт сам, когда появятся токены"; st = "ждёт токенов"; tone = "warn"; }
          else{ text = "«Привет» не был отправлен агентам"; st = "не отправлен"; tone = "bad"; }
        }
        else if(bad){
          if(later >= bad){ text = "«Привет» отправлен не всем агентам: остальным уйдёт сам, когда появятся токены"; st = "не всем, остальным позже"; tone = "warn"; }
          else{ text = "«Привет» был отправлен не всем агентам"; st = "не всем"; tone = "warn"; }
        }
        else if(!ok){ text = "«Привет» не был отправлен: агентов нет"; st = "агентов нет"; tone = "bad"; }
        else text = "Был отправлен «Привет» всем агентам";
      }else if(now - t < 120000){
        text = "Отправляется «Привет» всем агентам"; st = "отправляется"; tone = "run"; // срок только что наступил, оболочка ещё не начала запуск
      }else{
        text = "Был отправлен «Привет» всем агентам";
      }
      out.push({ at: t, text: text, up: false, kind: "hello", icon: "chat", title: H_T, status: st, tone: tone });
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
      var title = x.label || "без названия", q = "«" + title + "»", text, textCard, up = false, at = Number(x.at);
      var ic = "send", tone = "run", status = "";
      var who = x.n > 0 ? "Claude " + x.n : "";
      if(x.state === "planned"){ text = "Будет отправлена агенту задача " + q; textCard = "Будет отправлена агенту задача"; up = true; ic = "clock"; tone = "up"; status = "по часам"; }
      else if(x.state === "waiting"){ text = "Задача " + q + " ждёт свободного агента"; textCard = "Ждёт свободного агента задача"; up = true; ic = "pause"; tone = "up"; status = "ждёт агента"; }
      else if(x.state === "sent" && Number(x.done) > 0){ // агент выполнил (закоммитил fix.zip): запись стоит на время выполнения, времени отправки в ленте нет
        var by = "Агент" + (x.dn > 0 || x.n > 0 ? " Claude " + (x.dn > 0 ? x.dn : x.n) : "");
        text = by + " выполнил задачу " + q; textCard = by + " выполнил задачу";
        at = Number(x.done); ic = "check"; tone = "ok"; status = (x.dn > 0 || x.n > 0) ? "Claude " + (x.dn > 0 ? x.dn : x.n) + " выполнил" : "выполнено";
      }
      else if(x.state === "sent"){
        var wh = "агенту" + (x.n > 0 ? " Claude " + x.n : "");
        text = "Была отправлена " + wh + " задача " + q; textCard = "Была отправлена " + wh + " задача";
        status = who ? "→ " + who : "отправлена";
      }
      else{ text = "Задача " + q + " не была отправлена агенту"; textCard = "Не была отправлена агенту задача"; ic = "cross"; tone = "bad"; status = "не отправлена"; }
      out.push({ at: at, text: text, textCard: textCard, taskId: x.id ? String(x.id) : "", up: up, kind: "task", icon: ic, tone: tone, title: title, status: status });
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
      var at = Math.max(Number(c.at) || 0, day.start);
      if(c.task && c.tid && taskKindNow(c.tid) === "done"){ // отмеченная задача календаря — серая архивная карточка, как везде, а не цветной блок мероприятия
        var ttl = c.title || "Без названия";
        out.push({ at: at, text: "Выполнена задача «" + ttl + "»", textCard: "Задача выполнена", taskId: c.tid, up: false, kind: "task", icon: "check", tone: "ok", title: ttl, status: "выполнена", pri: 1, hidEv: /\bcal-hid\b/.test(c.cls || "") });
        return;
      }
      out.push({ at: at, text: "", ev: c, up: false });
    });
    return out;
  }

  // то, что отмечено в этот день (чтение, доп. счётчик, задачи, заметки, настроение): данные отдаёт api.dayItems(начало дня); только на экране дня
  function activityItems(day, now){
    var out = [], arr = [];
    try{ arr = (api && typeof api.dayItems === "function" && api.dayItems(day.start)) || []; }catch(e){ arr = []; }
    arr.forEach(function(x){
      if(!x || !x.title) return;
      var known = Number(x.at) > 0;
      if(x.kind === "task" && x.taskId && taskKindNow(String(x.taskId)) === "done"){ // отметка «выполнена задача» — сама задача: серая архивная карточка
        out.push({ at: known ? Number(x.at) : day.start, noTime: !known, text: "Выполнена задача «" + x.title + "»", textCard: "Задача выполнена", taskId: String(x.taskId), up: false, kind: "task", icon: "check", tone: "ok", title: x.title, status: "выполнена", pri: 2 });
        return;
      }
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
      out.push({ at: known ? Number(h.at) : day.start, noTime: !known, text: "", habit: h, up: false });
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
  // трекеры занятий из календаря (calendar.js dayTrackers: тренировки, помодоро, чтение): карточка встаёт по времени начала; начавшееся вчера — в начало дня
  function trackerItems(day, now){
    var out = [], CT = window.CalendarTab, list = [];
    if(!CT || typeof CT.dayTrackers !== "function") return out;
    try{ list = CT.dayTrackers(viewTs || now) || []; }catch(e){ list = []; }
    list.forEach(function(t){
      if(!t || !(Number(t.start) > 0)) return;
      out.push({ at: Math.max(Number(t.start), day.start), text: "", trk: t, up: false });
    });
    return out;
  }
  // за прошлый день ни «Привета» агентам, ни задач агентам по часам нет — только то, что было
  function sources(){
    return viewTs ? [diaryItems, eventItems, trackerItems, habitItems, weatherItems, activityItems] : [helloItems, taskItems, diaryItems, eventItems, trackerItems, habitItems, weatherItems, activityItems];
  }

  var allHidden = false; // в ленте есть карточки, но фильтр скрыл их все
  function collectAuto(){
    var day = dayInfo(), now = Date.now(), all = [];
    sources().forEach(function(src){
      try{ all = all.concat(src(day, now) || []); }catch(e){}
    });
    all.sort(function(a, b){ return a.at - b.at; });
    // одна отмеченная задача — одна карточка за день, даже если о ней знают сразу несколько источников (задача агенту, мероприятие календаря, отметка о выполнении):
    // остаются записи самого приоритетного источника (0 — агент, 1 — мероприятие, 2 — отметка)
    var bestPri = {}, kindOf = {};
    all.forEach(function(it){
      if(!it.taskId) return;
      if(!(it.taskId in kindOf)) kindOf[it.taskId] = taskKindNow(it.taskId);
      if(kindOf[it.taskId] !== "done") return;
      var p = it.pri || 0;
      if(!(it.taskId in bestPri) || p < bestPri[it.taskId]) bestPri[it.taskId] = p;
    });
    all = all.filter(function(it){ return !it.taskId || !(it.taskId in bestPri) || (it.pri || 0) === bestPri[it.taskId]; });
    var shown = all.filter(function(it){ try{ return fltShows(it); }catch(e){ return true; } });
    allHidden = !!all.length && !shown.length; // всё есть, но выключено фильтром
    return shown;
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
  // верхний ряд раскрытой карточки задачи: слева время и надпись («22:07 · Задача выполнена»; нажатие — свернуть карточку в строку), справа у выполненной —
  // кнопка «Извлечь из архива»; текст ниже. Строки-язычка над раскрытой карточкой нет — время только здесь
  function cardTop(wrap, body){
    if(!body || body.querySelector(".today-card-top")) return false;
    var row = document.createElement("div"), fold = document.createElement("button"), lb = document.createElement("span");
    var tm = wrap.getAttribute("data-tm") || "", btn = body.querySelector(".task-restore-btn");
    row.className = "today-card-top" + (btn ? " today-done-top" : "");
    fold.type = "button";
    fold.className = "today-top-fold";
    fold.setAttribute("aria-label", "Свернуть карточку");
    if(tm){ var t = document.createElement("span"); t.className = "today-top-time"; t.textContent = tm; fold.appendChild(t); }
    lb.className = "today-done-lbl";
    lb.textContent = wrap.getAttribute("data-lbl") || (btn ? "Задача выполнена" : "");
    fold.appendChild(lb);
    fold.addEventListener("click", function(e){
      e.preventDefault(); e.stopPropagation();
      regSet(wrap, false); fitCompact();
    });
    row.appendChild(fold);
    if(btn) row.appendChild(btn);
    var first = body.firstChild;
    while(first && first.nodeType === 1 && first.classList.contains("task-flag-dot")) first = first.nextSibling; // полоса приоритета — первой (она absolute)
    body.insertBefore(row, first);
    return true;
  }
  // карточку задачи в работе my.js перерисовывает сам (правка, кнопки): верхний ряд возвращаем и переподгоняем текст под него
  function watchTop(wrap, slot, body){
    if(slot._topObs){ try{ slot._topObs.disconnect(); }catch(e0){} slot._topObs = null; }
    if(!body || typeof MutationObserver === "undefined") return;
    var obs = new MutationObserver(function(){
      if(cardTop(wrap, body) && api && typeof api.taskFit === "function") api.taskFit(body);
    });
    try{ obs.observe(body, { childList: true }); slot._topObs = obs; }catch(e1){}
  }
  // карточка лежит в слоте под язычком (язычок — в разметке блока, его перерисовка карточки не трогает); выполненная — архивная карточка
  function mountCard(wrap){
    var id = wrap.getAttribute("data-tid");
    var slot = wrap.querySelector(".today-task-slot");
    if(!id || !api || !slot) return;
    if(wrap.getAttribute("data-kind") === "done"){
      if(slot._topObs){ try{ slot._topObs.disconnect(); }catch(e2){} slot._topObs = null; }
      slot.innerHTML = api.taskArchiveHtml(id);
      cardTop(wrap, slot.querySelector(".task-archive-body")); // время, надпись и «Извлечь из архива» — в верх карточки (до монтирования: обработчик кнопки вешается по её классу)
      try{ api.taskArchiveMount(id, function(){ afterCard(id); }); }catch(e0){}
    }else{
      slot.innerHTML = api.taskRowHtml(id);
      try{ api.taskMount(id, function(){ afterCard(id); }); }catch(e){}
      var tb = slot.querySelector(".task-body");
      if(cardTop(wrap, tb) && api && typeof api.taskFit === "function") api.taskFit(tb);
      watchTop(wrap, slot, tb);
    }
    autoSigs[id] = taskSigNow(id);
    updateTaskFace(wrap);
  }
  // строка-лицо задачи: цвет значка — приоритет задачи (полоса слева у настоящей карточки), считаем с неё; нет приоритета — цвет по состоянию (остаётся)
  function updateTaskFace(wrap){
    var badge = wrap.querySelector(".tc-badge"), slot = wrap.querySelector(".today-task-slot");
    if(!badge || !slot) return;
    var dot = slot.querySelector(".task-flag-dot"), col = "";
    function ok(c){ return c && c !== "transparent" && !/rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)/.test(c); }
    try{
      if(dot){
        col = window.getComputedStyle(dot).backgroundColor;
        if(!ok(col)){ var inner = dot.querySelector(".task-flag-dot-inner"); col = inner ? window.getComputedStyle(inner).backgroundColor : ""; }
      }
    }catch(e){ col = ""; }
    if(ok(col)){ badge.style.background = col; badge.style.color = inkOn(col); }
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
    var text = String(ta.value || "").replace(/\s+$/, ""), wrap = body.parentNode;
    if(diaryActiveId === id) diaryActiveId = "";
    if(!text.trim()){ diaryRemove(id); paintAuto(); return; }
    diarySetText(id, text);
    if(wrap) mountDiary(wrap); // запись снова компактная карточка (текст уже сохранён)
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
  // запись: компактная карточка (лицо); тап — правка в карточке задачи (поле ввода), потеря фокуса — снова компактная
  function diaryFaceHtml(e, at){
    var t = String(e.text || "").replace(/\s+/g, " ").trim();
    return tcCard({ key: "diary:" + e.id, cls: "tc-diary", attrs: ' data-diary="1"', icon: "pen", color: KIND.diary, time: hhmm(at), title: t || "Запись", nochev: true });
  }
  function mountDiary(wrap){
    var id = wrap.getAttribute("data-did"), e = id ? diaryGet(id) : null;
    if(!e) return;
    if(id !== diaryActiveId){
      seedDiaryDefault(id);
      if(diaryMed[id]){ mountDiaryEditor(wrap, id, e); return; } // средний вид: полная карточка записи; нажатие открывает правку (большой вид)
      wrap.innerHTML = diaryFaceHtml(e, Number(wrap.getAttribute("data-at")) || Number(e.at));
      var face = wrap.firstChild;
      face.addEventListener("click", function(){ startDiaryEdit(wrap, id); });
      fitCompact();
      return;
    }
    return mountDiaryEditor(wrap, id, e);
  }
  function startDiaryEdit(wrap, id){
    if(diaryEditing()){ try{ document.activeElement.blur(); }catch(err){} } // предыдущая правка сохранится и снова станет компактной
    var e = diaryGet(id);
    if(!e) return;
    diaryActiveId = id;
    var body = mountDiaryEditor(wrap, id, e);
    if(body) diaryOpen(body, id);
  }
  function mountDiaryEditor(wrap, id, e){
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
    if(!fltOn("diary")){ delete fltLoad().diary; fltSave(); fltPaintBtn(); } // скрытая фильтром запись была бы невидимой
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

  // ---------------------------------------------------------------- компактные карточки ленты
  var evItems = [];
  function evTimeText(c){
    var day = dayInfo();
    if(c.task || !(c.end > c.at)) return hhmm(c.at);
    if(c.at < day.start) return "до " + hhmm(c.end);
    if(c.end >= day.end) return "с " + hhmm(c.at);
    return hhmm(c.at) + "–" + hhmm(c.end);
  }
  // в свёрнутой карточке — только начало («до 11:30» у начавшегося вчера), полный отрезок — в раскрытой
  function evShortTime(c){
    var day = dayInfo();
    if(c.task || !(c.end > c.at)) return hhmm(c.at);
    if(c.at < day.start) return "до " + hhmm(c.end);
    return hhmm(c.at);
  }
  // o: key (уникальный ключ), cls, style, attrs (готовые атрибуты), icon (имя значка) или svg (готовый), color (заливка значка), time, title, meta (пометка справа),
  // range (надпись шапки раскрытой карточки), detail (готовая разметка тела раскрытой), go (второе нажатие «открывает»), goText, reg (раскрывается область под строкой), nochev (не раскрывается)
  function tcCard(o){
    var bs = o.color ? ' style="background:' + esc(o.color) + ';color:' + inkOn(o.color) + ';"' : '';
    var svg = o.svg ? o.svg : icon(o.icon);
    var more = (o.reg || (!o.detail && !o.go)) ? '' : '<div class="tc-more">' + (o.detail || '') + (o.go ? '<span class="tc-gohint">' + esc(o.goText || "Открыть") + ' ›</span>' : '') + '</div>';
    return '<div class="tc' + (o.cls ? ' ' + o.cls : '') + '" data-k="' + esc(o.key) + '"' + (o.reg ? ' data-reg="1"' : '') + (o.go ? ' data-go="1"' : '') +
      (o.nochev ? ' data-nochev="1"' : '') + (o.attrs || '') + (o.style ? ' style="' + esc(o.style) + '"' : '') + '>' +
      '<div class="tc-head"><span class="tc-badge"' + bs + '>' + svg + '</span>' +
      (o.time ? '<span class="tc-time tc-c">' + esc(o.time) + '</span>' : '') +
      '<span class="tc-title tc-c">' + esc(o.title || "") + '</span>' +
      (o.meta ? '<span class="tc-meta tc-c">' + esc(o.meta) + '</span>' : '') +
      '<span class="tc-x">' + esc(o.range || o.time || o.title || "") + '</span>' +
      (o.nochev ? '' : '<span class="tc-chev">' + CHEV + '</span>') + '</div>' + more + '</div>';
  }
  function tcFaces(){
    var g = grid(), host = g && g.parentNode;
    return host ? Array.prototype.slice.call(host.querySelectorAll(".tc")) : [];
  }
  // раскрыть/свернуть карточку с телом внутри (мероприятие, «Привет», трекер, ИПКД…); «открывающая» (go) раскрыта одна за раз
  function tcSetOpen(face, on){
    var key = face.getAttribute("data-k");
    if(on){
      tcOpen[key] = 1;
      face.classList.add("tc-open");
      if(face.getAttribute("data-go") && !tcAllOpen && !dflAnyGoOpen()){
        tcFaces().forEach(function(f){
          if(f !== face && f.getAttribute("data-go") && f.classList.contains("tc-open")){ delete tcOpen[f.getAttribute("data-k")]; f.classList.remove("tc-open"); }
        });
      }
    }else{
      delete tcOpen[key];
      face.classList.remove("tc-open");
    }
    fitCompact();
  }
  // раскрыть/свернуть область под строкой (настоящая карточка задачи, карточка погоды): высота едет от 0 до нужной и потом становится auto
  function regSet(wrap, on, instant){
    var face = wrap.querySelector(".tc"), reg = wrap.querySelector(".tc-reg");
    if(!face || !reg) return;
    var key = face.getAttribute("data-k");
    if(on){ tcOpen[key] = 1; face.classList.add("tc-open"); }
    else{ delete tcOpen[key]; face.classList.remove("tc-open"); }
    clearTimeout(reg._tcT);
    if(instant){
      reg.style.height = on ? "auto" : "0px";
      reg.style.overflow = on ? "visible" : "hidden";
      return;
    }
    reg.style.overflow = "hidden";
    if(on){
      reg.style.height = reg.scrollHeight + "px";
      reg._tcT = setTimeout(function(){ reg.style.height = "auto"; reg.style.overflow = "visible"; }, 260);
    }else{
      reg.style.height = reg.offsetHeight + "px";
      void reg.offsetHeight;
      reg.style.height = "0px";
    }
  }
  // нажатие на компактную карточку: первое раскрывает; у «открывающей» второе открывает форму/заметку/вкладку, стрелка сворачивает; у остальных второе сворачивает
  function tcTap(face, viaChev){
    if(!face || face.getAttribute("data-nochev")) return;
    var key = face.getAttribute("data-k"), open = !!tcOpen[key];
    if(face.getAttribute("data-reg")){ regSet(face.parentNode, !open); fitCompact(); return; } // строка погоды ⇄ язычок над карточкой: высота пересчитывается сразу
    if(!open){ tcSetOpen(face, true); return; }
    if(face.getAttribute("data-go") && !viaChev){ tcGo(face); return; }
    tcSetOpen(face, false);
  }
  function tcGo(face){
    var key = face.getAttribute("data-k");
    delete tcOpen[key];
    face.classList.remove("tc-open");
    fitCompact();
    guarded(function(){
      if(key === "ipkd"){ if(typeof ipkdGo === "function") ipkdGo(); return; }
      if(key.indexOf("ev:") === 0){ openEv(evItems[+face.getAttribute("data-i")]); return; }
      var nm = face.getAttribute("data-note");
      if(nm && api && typeof api.openNote === "function") api.openNote(nm);
    })();
  }
  // «Развернуть все» / «Свернуть все» (кнопки нижнего ряда). У карточки три вида: малый — строка; средний — полная карточка (раскрытая строка,
  // настоящая карточка задачи под строкой, карточка записи дневника); большой — правка текста, его кнопки не открывают, только нажатие пальцем
  function expandAll(){
    tcAllOpen = true;
    tcFaces().forEach(function(face){
      if(face.getAttribute("data-nochev") || face.classList.contains("tc-open")) return; // привычка и запись не раскрываются здесь; раскрытая (в том числе правится) — как есть
      if(face.getAttribute("data-reg")){ regSet(face.parentNode, true); return; }
      tcOpen[face.getAttribute("data-k")] = 1;
      face.classList.add("tc-open");
    });
    diaryWraps().forEach(function(w){
      var id = w.getAttribute("data-did");
      if(!id || id === diaryActiveId) return; // запись правится (большой вид) — не трогаем
      diaryMed[id] = 1;
      mountDiary(w);
    });
    fitCompact();
    fitWeather();
    diaryFitAll();
  }
  function collapseAll(){
    tcAllOpen = false;
    diaryMed = {};
    var ae = document.activeElement, box = document.getElementById(AUTO_ID);
    if(ae && box && box.contains(ae)){ try{ ae.blur(); }catch(e){} } // правка закрывается, текст сохраняется (blur у карточки задачи и записи)
    tcFaces().forEach(function(face){
      if(face.getAttribute("data-nochev") || !face.classList.contains("tc-open")) return;
      if(face.getAttribute("data-reg")){ regSet(face.parentNode, false); return; }
      face.classList.remove("tc-open");
    });
    tcOpen = {};
    diaryWraps().forEach(function(w){
      if(w.getAttribute("data-did") !== diaryActiveId) mountDiary(w);
    });
    fitCompact();
    diaryFitAll();
  }
  // одна кнопка вместо двух: значок показывает, что сделает нажатие (свёрнуто — «развернуть», развёрнуто — «свернуть»); кнопка не закрашивается
  function paintToggle(){
    var b = document.getElementById("todayToggleBtn");
    if(!b) return;
    var t = tcAllOpen ? "Свернуть все" : "Развернуть все";
    b.innerHTML = tcAllOpen ? COLLAPSE_SVG : EXPAND_SVG;
    b.title = t;
    b.setAttribute("aria-label", t + " карточки");
  }
  // после перестройки ленты раскрытые карточки снова раскрыты (без анимации)
  function applyOpenStates(){
    seedDefaults();
    tcFaces().forEach(function(f){
      var key = f.getAttribute("data-k");
      if(!tcOpen[key]) return;
      if(f.getAttribute("data-reg")) regSet(f.parentNode, true, true);
      else f.classList.add("tc-open");
    });
  }
  // размеры: свёрнутая — ширина строки / --tc-ratio / 4 (как карточка привычки), раскрытая — ширина / --tc-ratio (как свёрнутая задача); у карточек с областью под
  // строкой («задача», «погода») сама строка всегда свёрнутого размера. Число строк текста в раскрытой — сколько влезает над подсказкой «Открыть»
  function fitCompact(){
    var g = grid(), host = g && g.parentNode;
    if(!host) return;
    var ratio = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue("--tc-ratio")) || 2.113;
    var faces = host.querySelectorAll(".tc");
    for(var i = 0; i < faces.length; i++){
      var face = faces[i], par = face.parentNode, W = par ? par.clientWidth : 0;
      if(!(W > 0)) continue;
      var H = Math.max(34, Math.round(W / ratio / 4)), H4 = Math.max(H * 3, Math.round(W / ratio));
      var open = face.classList.contains("tc-open"), reg = !!face.getAttribute("data-reg");
      var head = face.querySelector(".tc-head"), badge = face.querySelector(".tc-badge");
      var Hf = H; // раскрытая погода: строка — язычок над карточкой, ниже обычной строки
      if(open && reg && par && /\btoday-auto-wx\b/.test(par.className || "")) Hf = Math.max(28, Math.round(H * 0.72));
      face.style.height = ((open && !reg) ? H4 : Hf) + "px";
      if(head) head.style.height = (Hf - 4) + "px";
      if(badge){ var sz = Math.max(18, Math.min(30, Math.round(Hf * 0.62))); badge.style.width = sz + "px"; badge.style.height = sz + "px"; }
      if(open && !reg){
        var more = face.querySelector(".tc-more"), mt = more && more.querySelector(".tc-more-t");
        if(mt){
          var ms = more.querySelector(".tc-more-s"), cs = window.getComputedStyle(mt), lh = parseFloat(cs.lineHeight);
          if(!(lh > 0)) lh = (parseFloat(cs.fontSize) || 14) * 1.3;
          var avail = H4 - H - 2 - 26 - (ms ? ms.offsetHeight + 2 : 0);
          var lines = Math.max(1, Math.floor(avail / lh));
          mt.style.webkitLineClamp = String(lines);
          mt.style.maxHeight = Math.round(lines * lh) + "px";
        }
      }
    }
  }
  // название и «сейчас» карточки погоды берём из её же разметки (api.weatherMarks отдаёт готовую карточку)
  function wxInfo(html){
    var d = document.createElement("div"), city = "", now = "";
    d.innerHTML = html;
    var c = d.querySelector(".wx-city"), t = d.querySelector(".wx-temp"), ds = d.querySelector(".wx-desc");
    if(c) city = c.textContent || "";
    if(t) now = t.textContent || "";
    if(ds && ds.textContent) now += (now ? ", " : "") + ds.textContent;
    return { city: city || "Погода", now: now };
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
  // позиция ленты: запоминаем прокрутку перед уходом на карту, после «назад» возвращаем в то же место.
  // Лента строится не за один кадр (карточки, колонки, подгонка размеров), поэтому позицию ставим несколько раз;
  // как только человек сам коснулся экрана — больше не трогаем.
  function scrollHost(){ return document.getElementById("settingsTabContent"); }
  function savedScroll(){ var c = scrollHost(); return c ? c.scrollTop : 0; }
  function restoreScroll(top){
    var c = scrollHost();
    if(!c || !(top > 0)) return;
    var stop = false;
    function halt(){ stop = true; c.removeEventListener("touchstart", halt, true); c.removeEventListener("wheel", halt, true); c.removeEventListener("mousedown", halt, true); }
    c.addEventListener("touchstart", halt, true);
    c.addEventListener("wheel", halt, true);
    c.addEventListener("mousedown", halt, true);
    function apply(){
      if(stop) return;
      var el = scrollHost();
      if(el !== c || !document.body.contains(c)){ halt(); return; } // ушли на другой экран
      if(Math.abs(c.scrollTop - top) > 0.5) c.scrollTop = top;
    }
    apply();
    if(window.requestAnimationFrame) requestAnimationFrame(apply);
    [60, 160, 320, 600, 1000].forEach(function(ms){ setTimeout(apply, ms); });
    setTimeout(halt, 1200);
  }
  // карта привычки (единый экран карт, mapsnav.js): прокручена к показанному дню, клетка дня подсвечена; «назад» — обратно на этот экран
  function openHabitMap(id){
    var MN = window.MapsNav;
    if(!id || !MN || typeof MN.open !== "function") return;
    var dm = dayMode, vt = viewTs, a = api, d = dayInfo(), keepTop = savedScroll();
    MN.open("habit:" + id);
    var sc = document.getElementById("habitMapScroll");
    if(!sc) return; // привычки уже нет — остаёмся здесь
    if(window.AppNav) window.AppNav.push(function(){
      if(!document.getElementById("habitMapScroll")) return; // с карты уже ушли на другую вкладку
      if(dm) renderDay(a, vt || Date.now()); else render(a);
      restoreScroll(keepTop);
    });
    var iso = d.y + "-" + p2(d.mo + 1) + "-" + p2(d.d);
    var cell = sc.querySelector('.year-grid-v-cell[data-iso="' + iso + '"]');
    if(!cell) return;
    // карта сама сначала уезжает вниз (к текущей неделе, itemcards.js scrollMapToBottom, пока не получит размер) — к дню отметки едем после неё, второй раз для надёжности
    function toCell(){
      if(!document.body.contains(cell)) return;
      try{
        var top = cell.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - Math.round(sc.clientHeight / 2);
        if(top < sc.scrollHeight - sc.clientHeight) sc.scrollTop = Math.max(0, top);
      }catch(e){}
    }
    setTimeout(toCell, 80);
    setTimeout(toCell, 400);
    cell.style.outline = "3px solid #d33";
    cell.style.outlineOffset = "1px";
    setTimeout(function(){ cell.style.outline = ""; cell.style.outlineOffset = ""; }, 2800);
  }
  // карта настроений (единый экран карт, mapsnav.js): сетка квадратов дней с цветами настроений; «назад» — обратно на этот экран
  function openMoodMapHere(){
    var MN = window.MapsNav;
    if(!MN || typeof MN.open !== "function") return;
    var dm = dayMode, vt = viewTs, a = api, keepTop = savedScroll();
    MN.open("mood");
    if(!document.getElementById("moodMapScroll")) return; // карта не открылась — остаёмся здесь
    if(window.AppNav) window.AppNav.push(function(){
      if(!document.getElementById("moodMapScroll")) return; // с карты уже ушли на другую вкладку
      if(dm) renderDay(a, vt || Date.now()); else render(a);
      restoreScroll(keepTop);
    });
  }
  function openEv(c){
    var CT = window.CalendarTab;
    if(!c || !CT || typeof CT.openOver !== "function") return;
    var ok = false;
    try{ ok = CT.openOver(c.id, c.at, function(){ paintAuto(); }); }catch(e){ ok = false; }
    if(!ok) paintAuto();
  }

  // экран дня без единой карточки: одна строка вместо пустого места
  function setEmpty(on){
    var g = grid();
    if(!g || !g.parentNode) return;
    var el = document.getElementById("todayDayEmpty");
    var hiddenAll = !!(on && allHidden); // фильтр скрыл всё — подсказка есть и на самом «Сегодня»
    on = !!(on && (hiddenAll || dayMode));
    var txt = hiddenAll ? "Все карточки скрыты кнопкой-фильтром внизу." : (viewTs ? "В этот день ничего не отмечено." : "Сегодня пока ничего не отмечено.");
    if(on && !el){
      el = document.createElement("div");
      el.id = "todayDayEmpty";
      el.className = "mood-diagram-empty";
      g.parentNode.appendChild(el);
    }
    if(on) el.textContent = txt;
    else if(el && el.parentNode) el.parentNode.removeChild(el);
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
    // выполненные подряд задачи (две и больше, между ними ничего нет) — одной строкой, если включена галочка в «Вид карточек»
    var gStart = {}, gEnd = {};
    if(grpOn()){
      var isDoneCard = function(it, i){ return !!(it && it.taskId && !it.up && kinds[it.taskId] === "done" && last[it.taskId] === i); };
      for(var gi = 0; gi < items.length;){
        if(!isDoneCard(items[gi], gi)){ gi++; continue; }
        var gj = gi;
        while(gj + 1 < items.length && isDoneCard(items[gj + 1], gj + 1)) gj++;
        if(gj > gi){ gStart[gi] = gj; gEnd[gj] = 1; }
        gi = gj + 1;
      }
    }
    var html = '';
    var evNew = []; // индексы data-i относятся к этому списку; evItems подменяем только когда DOM реально перестроен
    var nowTs = Date.now(), nowPut = false;
    var one = function(it, i){
      if(!viewTs && !nowPut && it.at > nowTs){ html += NOW_HTML; nowPut = true; } // красная линия — перед первой будущей карточкой
      var tm = it.noTime ? "" : hhmm(it.at);
      if(it.ev){
        var c = it.ev;
        html += '<div class="today-auto-tc">' + tcCard({
          key: "ev:" + c.id + "@" + c.at, cls: "tc-fill today-ev-card " + (c.cls || ""), style: c.css || "", attrs: ' data-i="' + evNew.length + '"',
          icon: "cal", time: evShortTime(c), title: c.title || "Без названия", range: evTimeText(c),
          detail: '<div class="tc-more-t">' + esc(c.title || "Без названия") + '</div>' + (c.task ? '<div class="tc-more-s">Задача календаря</div>' : ''),
          go: true, goText: "Открыть"
        }) + '</div>';
        evNew.push(c);
        return;
      }
      if(it.trk){
        var tk = it.trk;
        html += '<div class="today-auto-tc">' + tcCard({
          key: "trk:" + tk.src + "@" + tk.start, cls: "tc-fill tc-trk", style: tk.css || "", icon: TRK_ICON[tk.src] || "pulse",
          time: hhmm(it.at), title: tk.label, meta: tk.sub || "", nochev: true // трекер: в раскрытом виде смотреть нечего — только строка
        }) + '</div>';
        return;
      }
      if(it.habit){
        var hb = it.habit;
        html += '<div class="today-auto-tc">' + tcCard({
          key: "habit:" + hb.id + "@" + it.at, cls: "tc-fill tc-habit", style: "background:" + (hb.color || "#b9a1ff") + ";color:#fff;--tc-shade:" + (hb.shade || "#8d78df") + ";",
          svg: hb.svg || "", icon: "check", time: tm, title: hb.title || "Привычка", nochev: true,
          attrs: ' data-open="habit" data-hid="' + esc(hb.id) + '"' // нажатие — карта этой привычки
        }) + '</div>';
        return;
      }
      if(it.wx){ // карточка погоды: строка сверху, под ней (раскрыв) настоящая карточка, размер и вид как у карточки задачи (ставит fitWeather)
        var wi = wxInfo(it.wx.html);
        html += '<div class="tc-wrap today-auto-wx">' + tcCard({
          key: "wx:" + it.wx.id, reg: true, icon: "cloud", color: KIND.wx, time: tm, title: wi.city, meta: wi.now, range: wi.city + (wi.now ? " · " + wi.now : "")
        }) + '<div class="tc-reg"><div class="tc-reg-in">' + it.wx.html + '</div></div></div>';
        return;
      }
      if(it.stat && it.stat.kind === "note" && it.stat.note){ // новая заметка: узкая карточка цвета заметки; нажатие сразу открывает заметку
        var ns = it.stat, ncol = /^#[0-9a-fA-F]{6}$/.test(String(ns.color || "")) ? ns.color : "#7f00ff";
        html += '<div class="today-auto-tc">' + tcCard({
          key: "stat:note:" + it.at + ":" + ns.note, cls: "tc-fill tc-note", style: "background:" + ncol + ";color:" + inkOn(ncol) + ";--tc-shade:" + (ns.shade || ncol) + ";",
          icon: "note", time: tm, title: "Новая заметка «" + ns.note + "»", nochev: true,
          attrs: ' data-open="note" data-note="' + esc(ns.note) + '"'
        }) + '</div>';
        return;
      }
      if(it.stat){
        var s = it.stat, sk = STAT_ICON[s.kind] ? s.kind : "note", st = (s.icon ? s.icon + " " : "") + s.title;
        var plain = !s.sub && !s.note; // раскрытие ничего бы не добавило (настроение, «прочитано N глав») — только строка
        html += '<div class="today-auto-tc">' + tcCard({
          key: "stat:" + sk + ":" + it.at + ":" + s.title, cls: "tc-stat-" + sk, icon: STAT_ICON[sk], color: KIND[sk], time: tm, title: st, meta: s.sub || "", range: tm || "Отмечено",
          attrs: (s.note ? ' data-note="' + esc(s.note) + '"' : '') + (s.kind === "mood" ? ' data-open="mood"' : ''), nochev: plain, // настроение: нажатие — карта настроений
          detail: plain ? '' : '<div class="tc-more-t">' + esc(st) + '</div>' + (s.sub ? '<div class="tc-more-s">' + esc(s.sub) + '</div>' : ''),
          go: !!s.note, goText: "Открыть заметку"
        }) + '</div>';
        return;
      }
      if(it.diaryId){
        html += '<div class="today-auto-diary" data-did="' + esc(it.diaryId) + '" data-at="' + it.at + '"></div>';
        return;
      }
      var withCard = !!(it.taskId && last[it.taskId] === i);
      if(withCard){ // компактная строка задачи; под ней — настоящая карточка (раскрывается нажатием на строку)
        var kd = kinds[it.taskId];
        html += '<div class="tc-wrap today-auto-task' + (kd === "done" ? ' is-done' : '') + (it.up ? ' is-up' : '') + '" data-tid="' + esc(it.taskId) + '" data-kind="' + kd + '"' +  ' data-lbl="' + esc(it.textCard || (kd === "done" ? "Задача выполнена" : "")) + '" data-tm="' + esc(tm || "") + '">' +
          tcCard({ key: "task:" + it.taskId, cls: it.up ? "tc-up" : "", reg: true, icon: it.icon || "send", color: TONE[it.tone] || TONE.agent, time: tm, title: it.title || it.text, meta: it.status || "", range: kd === "done" ? tm : tm + " · " + it.textCard }) +
          '<div class="tc-reg"><div class="tc-reg-in"><div class="today-task-slot"></div></div></div></div>';
        return;
      }
      html += '<div class="today-auto-tc">' + tcCard({
        key: "auto:" + (it.kind || "x") + ":" + it.at + ":" + (it.title || it.text), cls: it.up ? "tc-up" : "", icon: it.icon || "send", color: TONE[it.tone] || TONE.agent,
        time: tm, title: it.title || it.text, meta: it.status || "", range: tm + (it.status ? " · " + it.status : ""),
        nochev: it.kind === "hello", // «Привет» агентам: в раскрытом виде нечего добавить — только строка
        detail: it.kind === "hello" ? '' : '<div class="tc-more-t">' + esc(it.text) + '</div>'
      }) + '</div>';
    };
    items.forEach(function(it, i){
      if(i in gStart){
        var gEndI = gStart[i], t0 = 0, t1 = 0;
        for(var k = i; k <= gEndI; k++){ var m = items[k]; if(m.noTime) continue; if(!t0) t0 = m.at; t1 = m.at; }
        var n = gEndI - i + 1, n10 = n % 10, n100 = n % 100;
        var word = (n10 === 1 && n100 !== 11) ? "задача" : (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) ? "задачи" : "задач";
        var span = t0 ? (hhmm(t0) === hhmm(t1) ? hhmm(t0) : hhmm(t0) + "–" + hhmm(t1)) : "";
        var gt = (span ? span + " " : "") + n + " " + word + " выполнено";
        if(!viewTs && !nowPut && it.at > nowTs){ html += NOW_HTML; nowPut = true; }
        html += '<div class="tc-wrap today-auto-grp">' +
          tcCard({ key: "grp:" + it.taskId, reg: true, icon: "check", color: TONE.ok, title: gt, range: gt }) +
          '<div class="tc-reg"><div class="tc-reg-in">';
      }
      one(it, i);
      if(gEnd[i]) html += '</div></div></div>';
    });
    if(!viewTs && !nowPut) html += NOW_HTML; // всё прошло — линия внизу
    var fresh = !box;
    if(fresh){
      box = document.createElement("div");
      box.id = AUTO_ID;
      box.className = "event-center today-auto";
      box.addEventListener("click", function(e){
        var t = e.target, face = t && t.closest ? t.closest(".tc") : null;
        if(!face){ // раскрытая погода: язычка нет — нажатие на саму карточку сворачивает её до строки
          var wxc = t && t.closest ? t.closest(".today-auto-wx .wx-card") : null, wxw = wxc && wxc.closest ? wxc.closest(".today-auto-wx") : null;
          if(wxw){ regSet(wxw, false); fitCompact(); }
          return;
        }
        if(face.getAttribute("data-diary")) return; // запись дневника: правку открывает её собственный обработчик
        var op = face.getAttribute("data-open");
        if(op === "habit"){ guarded(function(){ openHabitMap(face.getAttribute("data-hid")); })(); return; }
        if(op === "mood"){ guarded(function(){ openMoodMapHere(); })(); return; }
        if(op === "note"){ guarded(function(){ var nm = face.getAttribute("data-note"); if(nm && api && typeof api.openNote === "function") api.openNote(nm); })(); return; }
        tcTap(face, !!(t.closest && t.closest(".tc-chev")));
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
      applyOpenStates();
    }else{
      syncCards();
    }
    updateNowLine();
    if(host.className.indexOf("today-has-auto") < 0) host.className += " today-has-auto";
    if(fresh) relayout();
    else{ diaryFitAll(); fitCompact(); fitWeather(); }
  }

  // метка времени на красной линии (разметка линии в ленте не содержит текста, поэтому перестройки карточек из-за неё нет)
  function updateNowLine(){
    var el = document.getElementById(NOW_ID), t = el && el.querySelector(".today-now-t");
    if(t) t.textContent = hhmm(Date.now());
  }
  // «домик»: плавно к красной линии (на 35% высоты окна от верха), нет линии — наверх
  function goNow(){
    var c = document.getElementById("settingsTabContent"), line = document.getElementById(NOW_ID);
    if(!c) return;
    var top = 0;
    if(line) top = Math.max(0, line.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - Math.round(c.clientHeight * 0.35));
    try{ c.scrollTo({ top: top, behavior: "smooth" }); }catch(e){ c.scrollTop = top; }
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
    sizeAddTiles();
    fitCompact();
    fitWeather();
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
  // карточка ИПКД — отдельной строкой на всю ширину сразу под заголовком, выше колонки календаря и сетки карточек
  function addIpkdRow(text, onTap){
    var g = grid();
    if(!g || !g.parentNode || !text) return;
    var old = document.getElementById(IPKD_ID + "Row");
    if(old && old.parentNode) old.parentNode.removeChild(old);
    var row = document.createElement("div");
    row.className = "today-ipkd-row";
    row.id = IPKD_ID + "Row";
    row.innerHTML = tcCard({
      key: "ipkd", cls: "tc-ipkd", icon: "book", color: KIND.ipkd, title: String(text).replace(/\s+/g, " ").trim(), range: "ИПКД",
      detail: '<div class="tc-more-t"></div>', go: true, goText: "Открыть ИПКД"
    });
    row.querySelector(".tc-more-t").textContent = text;
    ipkdGo = onTap;
    row.firstChild.id = IPKD_ID;
    row.firstChild.addEventListener("click", function(ev){
      var t = ev.target;
      tcTap(row.firstChild, !!(t && t.closest && t.closest(".tc-chev")));
    });
    // первым в обёртке — выше колонки календаря (она float:right и вставлена первой), поэтому карточка на всю ширину, а колонка начинается под ней
    g.parentNode.insertBefore(row, g.parentNode.firstChild);
    if(g.parentNode.className.indexOf("today-has-ipkd") < 0) g.parentNode.className += " today-has-ipkd";
    applyOpenStates();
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
      '<div class="mdeditor-tab item-cards-tab today-cards-tab"><div class="item-cards-grid" id="' + GRID_ID + '"></div></div>' +
      '<div class="mdeditor-fab-row">' +
      '<button type="button" class="mdeditor-fab-btn" id="todayToggleBtn"></button>' +
      '<span class="today-flt-wrap"><button type="button" class="mdeditor-fab-btn" id="' + FLT_BTN_ID + '" aria-haspopup="menu" aria-expanded="false" aria-label="Какие карточки показывать">' + FLT_SVG + '</button></span>' +
      '<button type="button" class="mdeditor-fab-btn" id="todayDefaultsBtn" title="Вид карточек по умолчанию" aria-label="Вид карточек по умолчанию">' + DFL_SVG + '</button>' +
      (dayMode ? '' : '<span class="today-flt-wrap"><button type="button" class="mdeditor-fab-btn" id="' + ADD_BTN_ID + '" title="Добавить" aria-haspopup="menu" aria-expanded="false" aria-label="Добавить">' + ADD_SVG + '</button></span>') +
      (dayMode ? '' : '<button type="button" class="mdeditor-fab-btn" id="todayHomeBtn" title="Сейчас" aria-label="К текущему времени">' + HOME_SVG + '</button>') + '</div>';
    var homeBtn = document.getElementById("todayHomeBtn");
    if(homeBtn) homeBtn.addEventListener("click", goNow);
    var tglBtn = document.getElementById("todayToggleBtn");
    if(tglBtn) tglBtn.addEventListener("click", function(){
      if(tcAllOpen) collapseAll(); else expandAll();
      paintToggle();
    });
    var dflBtn = document.getElementById("todayDefaultsBtn");
    if(dflBtn) dflBtn.addEventListener("click", openDefaults);
    fltMenu = null;
    fltBind();
    addBind();
    document.getElementById("todayTitle").textContent = titleText();

    diaryActiveId = "";
    tcOpen = {};
    tcAllOpen = false;
    diaryMed = {};
    dflSeen = {};
    paintToggle();
    diaryPurgeEmpty();

    // ИПКД — только если публикация загружена и текст нашёлся; до ответа на экране ничего про неё нет (за прошлый день её нет вовсе)
    ipkdText = "";
    var p = null;
    try{ p = viewTs ? null : (api.ipkdPreview && api.ipkdPreview()); }catch(e){ p = null; }
    if(p && typeof p.then === "function"){
      p.then(function(text){
        if(token !== renderToken || !text || !grid()) return;
        ipkdText = String(text);
        if(fltOn("ipkd")) addIpkdRow(ipkdText, function(){ api.openIpkd(); });
      }, function(){});
    }
    paintAuto();
    // окно в первом кадре после смены вкладки может быть ещё без размера: пересчитываем колонки ещё раз, когда оно получит ширину
    if(window.requestAnimationFrame) requestAnimationFrame(relayout);
    setTimeout(relayout, 150);
    watch();
  }

  window.addEventListener("resize", function(){ relayout(); });

  window.TodayTab = { render: render, renderDay: renderDay, tasksChanged: tasksChanged, refreshTask: refreshTask };
})();
