/* ===========================================================================
   claudetab.js
   Версия: 3.37 (30.12) — удержание значка агента показывает уведомление, когда он снова станет доступен. Откат: claudetab.js 3.36.
   Версия: 3.36 (30.12) — серый агент (удержание значка) возвращается сам, когда обновятся токены (лимит со страницы чата, «Привет» или последняя задача); ничего не известно — через 5 ч 1 мин. Откат: claudetab.js 3.35, my.js 207.0.
   Версия: 3.35 (28.12) — если оболочка обновляет страницу жестом «потянуть вниз» (hasPullRefresh), кнопки «Обновить страницу» и строки о ней в «Информации» нет. Старый APK и Windows — как раньше. Откат: claudetab.js 3.34.
   Версия: 3.34 (25.12) — тёмные темы: пока цвет страницы Claude не известен, подложка берёт цвет темы, а не белый. Откат: claudetab.js 3.33.

   Версия: 3.33 (25.12) — настройки: убраны лишние пояснения, подписи сокращены. Откат: claudetab.js 3.32.

   Версия: 3.32 (23.12) — Windows-клиент: «Привет» всем агентам и по расписанию берут мост через `bridge()` (раньше только `LifeTrackerNative`). В APK ничего не меняется. Откат: claudetab.js 3.31.
   Версия: 3.31 (23.12) — тёмные темы: белые меню, окна и поля берут цвет темы.
   Версия: 3.30 (21.12) — Windows-клиент (этап 6, шаг 6): на месте чата показывается предупреждение оболочки (поле `warn` в claudeGetState: нет сети, вкладка не открылась). В APK и в браузере ничего не меняется. Откат: claudetab.js 3.29.
   Версия: 3.29 (21.12) — Windows-клиент (windows/, этап 6, шаг 4): отправка задач агентам, очередь, перерывы и отправка по часам берут мост через `bridge()` (раньше только `LifeTrackerNative`). В APK и в браузере ничего не меняется. Откат: claudetab.js 3.27.
   Версия: 3.27 (21.12) — Windows-клиент (windows/, этап 6, шаг 1): `bridge()` берёт `window.LifeTrackerNative`, а если его нет — `window.LifeTrackerWinClaude` (синхронный мост оболочки Windows: claudeShow / claudeHide / claudeHome / claudeReload / claudeGetState). Остальные методы страница уже проверяет через typeof, поэтому на Windows пока одна вкладка и без очередей. В APK и в браузере ничего не меняется. Откат: claudetab.js 3.26.
   Версия: 3.26 (16.12) — выбор архива (fix.zip / fixit.zip) выглядит как список столов на вкладке «Стол»: отдельные кнопки одной ширины над «ящиком со стрелкой», без общей подложки и заголовка; «окно» прорезается под каждую кнопку. Откат: claudetab.js 3.25.
   Версия: 3.25 (16.12) — плашка выбора архива (fix.zip / fixit.zip) выглядит как плашка чемоданчика; убраны сиреневые уголки: скругление «окна» совпадает со скруглением плашки. Откат: claudetab.js 3.24.
   Версия: 3.24 (15.12) — убрана тонкая сиреневая линия между страницей Claude и рядом нижних вкладок (планшет, горизонтальный режим): высота страницы округлялась вниз (`floor`) и оставляла щель до 1 CSS-px; теперь вверх (`ceil`), как ширина в 3.23. Откат: claudetab.js 3.23.
   Версия: 3.23 (15.12) — убрана тонкая сиреневая линия между страницей Claude и колонкой вкладок агентов (планшет — горизонтально, телефон — вертикальный ряд): ширина страницы округлялась вниз и оставляла щель до 1 CSS-px у колонки; теперь края округляются наружу (`sizeAndPush`). Откат: claudetab.js 3.22.
   Версия: 3.22 (14.12) — `ClaudeTabMod.openAgents()`: открывает экран «Агенты» (не переключает обратно, если он уже открыт, в отличие от `toggleAgents`); зовёт my.js (`todayApiObject.openAgents`) по нажатию на карточку «Привет» на экране «Сегодня». Откат: claudetab.js 3.21.
   Версия: 3.21 (14.12)
   Версия: 3.20 (13.12) — кнопка «ящик со стрелкой вверх» (прикрепить архив репозитория к диалогу агента) больше не качает архив сразу: над кнопкой появляется плашка с выбором «fix.zip» (bible-tracker) или «fixit.zip» (swipeglide), и в диалог уходит выбранный архив (мост `claudeAttachRepoMode(mode)`; на старой оболочке без него кнопка работает как раньше — прикрепляет fix.zip). Плашка закрывается повторным нажатием на кнопку, выбором, нажатием мимо (на странице), через 10 с, при смене вкладки и повороте экрана; её прямоугольник добавляется к «окнам» (`claudeHoles`), иначе нативный claude.ai закрыл бы её. Откат: claudetab.js 3.19.
   Версия: 3.19 (13.12)
   Версия: 3.18 (13.12)
   Версия: 3.17 (12.12) — проект swipeglide (архив fixit.zip): `canFixit()`, `queueTask(…, plain, resume, mode)` / `queueTaskResume(…, mode)` с mode = "fixit" (мост claudeQueueTaskMode); на экране «Агенты» — кнопка «Закоммитить fixit.zip» под кнопкой fix.zip (мост commitFixitZip / commitFixitZipState, итог — «Последний результат» блока fixit); queueState возвращает mode "fixit". Откат: claudetab.js 3.16.
   Версия: 3.16 (12.12) — экран «Агенты», в самом низу: заголовок «Отправить всем агентам», под ним поле для текста и кнопка «Отправить». Текст уходит каждому агенту обычной задачей (без архива репозитория) в новый диалог через очередь оболочки (`queueTask`, режим «plain»): свободному агенту — сразу, занятому — когда освободится (очередь живёт в оболочке и идёт сама). Не получают текст агенты, выключенные вручную (серые) и те, у кого ждут токены (`tokenWaitEnd`); экран пишет, кому и почему не ушло. Набранный текст не пропадает при переходе в «i» и назад, после отправки поле очищается. Итоги этих отправок разбирает сам экран (`allOwn` в `taskPoll`), а не `my.js`, иначе на каждого агента всплывал бы тост. Откат: claudetab.js 3.15.
   Версия: 3.16 (15.12) — `uploadTaskFile`: файл из папки приложения (taskfiles.js 5.0) читается кусками по адресу (`toBlob` куска), а не через `FileReader.readAsDataURL(file.slice())`. Откат: claudetab.js 3.15.
   Версия: 3.15 (11.12) — файлы задачи (видео, документы и любые другие) уходят агенту вместе с архивом и картинками: `canSendFiles()` (в оболочке есть мосты `claudeTaskFile*`) и `uploadTaskFile(file)` → Promise со ссылкой `ref` (файл передаётся оболочке кусками по 384 КБ, не целиком; в списке вложений `sendTask`/`queueTask` он идёт записью {name, mime, ref} вместо {name, mime, b64}). Откат: claudetab.js 3.14.
   Версия: 3.14 (10.12) — список агентов и отключённых (серых) уходит оболочке для запросов со второго устройства, которые она выполняет без страницы (my.js `__ltAgentInboxWatchRefresh`, AgentInbox.kt 2.0): вызывается при добавлении/удалении вкладки (`saveTabs`) и при переключении агента (`toggleOff`). Откат: claudetab.js 3.13.
   Версия: 3.13 (09.12) — отправка простых задач по часам самой оболочкой, без страницы (ScheduledSend.kt, мост `scheduledSend*`): `canScheduleSend` / `scheduledSet` / `scheduledCancel` / `scheduledArmed` / `scheduledTake`, `pickFreeTabAt(at, skip, virt)` (какой агент будет свободен к сроку), `noteDispatched` («последний раз» и итог отправки, сделанной оболочкой, — как у `queueTask`); `onBeforePoll` — страница забирает ящик оболочки раньше, чем итоги отправок; `onLastSent` — «последний раз» агента изменился. Откат: claudetab.js 3.12.
   Версия: 3.12 (07.12) — график «Агенты не должны работать»: `ClaudeTabMod.restEndAt(t)` / `afterRest(t)` — конец перерыва, в который попадает ЛЮБОЙ момент t (не только «сейчас»; перерывы встык и через полночь учтены, как в AgentSchedule.kt). По ним my.js ставит на часы у задач время, когда агент реально начнёт работать (после перерыва), а не момент сброса токенов. Откат: claudetab.js 3.11.
   Версия: 3.11 (07.12) — удержание значка агента: серый/доступен переключается через 0,5 с (как раньше), крестик закрытия теперь через 2,5 с (было 1 с). Раньше на 1 с переключение серого откатывалось обратно, поэтому серого агента при обычном удержании не удавалось вернуть: теперь до 2,5 с можно спокойно отпустить палец после вибрации. Откат: claudetab.js 3.10.
   Версия: 3.10 (06.12) — боковой режим колонки агентов: (1) сиреневая полоса между страницей Claude и колонкой убрана — страница заканчивалась в 2 px от колонки («kr.left - 2»), а колонка снаружи окна не заходит на страницу, поэтому зазор теперь 2 px только когда колонка стоит внутри окна; (2) вкладки агентов стоят от самого низа, как у остальных рядов: две пустые ячейки снизу (`.claude-sub-gap`) в боковом режиме скрыты; (3) правый верхний угол страницы Claude скруглён оболочкой (ClaudeTab.kt 4.3). Откат: claudetab.js 3.9, ClaudeTab.kt 4.2.
   Версия: 3.9 (06.12) — вкладку Claude опустили в нижний ряд и боковой ряд закрыт: колонка вкладок агентов становится боковым рядом — стоит снаружи окна на месте обычных боковых вкладок (вид как у них, подложки нет), окно не растягивается (`claude-agents-side` на оверлее ставит my.js 171.7, `ClaudeTabMod.hasColumn`). Сами вкладки агентов в нижний ряд не переносятся. Если боковой ряд открыт — колонка стоит рядом с ним внутри окна, как раньше. Откат: claudetab.js 3.8.
   Версия: 3.8 (06.12) — «Привет» по расписанию: агентам без токенов он не пропадает — оболочка откладывает его и отправляет один раз сама, как только токены появятся (AgentHelloSchedule 1.5, поле `defer`). Под графиком к итогу добавляется строка: кому «Привет» уйдёт сам и не раньше какого времени. Откат: claudetab.js 3.7.
   Версия: 3.7 (06.12) — значок агента в ряду: удержание вдвое короче (0,5 с, с вибрацией) делает агента серым/доступным, прежнее удержание (1 с) снова показывает крестик закрытия вкладки (серый при этом не меняется). Откат: claudetab.js 3.6.
   Версия: 3.6 (06.12) — ручное «агент недоступен»: удержание значка агента в боковом ряду (раньше — закрытие вкладки) делает его серым и недоступным для задач (`isOff`/`toggleOff`, ключ `claudeTabOff_v1`), повторное удержание возвращает. Такого агента не берут `pickFreeTab`/«любой свободный», его кнопка в плашке сундучка не нажимается. С токенами это не связано: `tokenWaitEnd`, окна 5 ч 1 мин и «Привет» не меняются. Откат: claudetab.js 3.5.
   Версия: 3.5 (04.12) — нет интернета: `netOnline()` (мост `claudeNetOnline`, без метода — считается, что сеть есть); «Отправить всем «Привет»» без сети говорит об этом. Откат: claudetab.js 3.4.
   Версия: 3.4 (02.12) — остановка «токены кончились» передаёт в onTaskStop ещё и номер агента от оболочки (4-й аргумент). Откат: claudetab.js 3.3.
   Версия: 3.3 (02.12) — подложка под вкладками агентов 1–99 (`#claudeSubBackdrop`): верхний внешний угол скруглён на 14 px (`border-radius`, как у страницы вкладок-сайтов в usertabs.js), на странице Claude и на экранах «i» / «Агенты». Откат: claudetab.js 3.2.
   Версия: 3.2 (02.12) — «доделать в том же диалоге» (+N+ у задачи): `canResume` / `queueTaskResume` (мост claudeQueueTaskResume — задача fix.zip уходит в прежний чат агента с текстом «Доделай работу…» и свежим архивом) и опрос остановок «токены кончились» (мост claudeTaskStops, раз в 3 с и при возврате на страницу): `ClaudeTabMod.onTaskStop(taskId, tabId)` — my.js ставит у задачи +N+ и снимает сундучок. Откат: claudetab.js 3.1.
   Версия: 3.1 (01.12) — исправлена ошибка «commitPoll is not a function» (красная плашка JS ERROR): функция опроса коммитов fix.zip называлась так же, как переменная-таймер `commitPoll` (`var commitSince = 0, commitPoll = null`), и при запуске переменная затирала функцию. Функция переименована в `pollCommits`. Откат: claudetab.js 3.0.
   Версия: 3.0 (01.12) — экран «Агенты»: под кнопкой «Отправить всем «Привет»» — кнопка «Закоммитить fix.zip». По нажатию оболочка берёт fix.zip из папки «Загрузки» и коммитит его в репозиторий (мост `commitFixZip` / `commitFixZipState`, `AutoCommit.commitFromDownloads`); на кнопке «Коммичу…», под ней итог. Нет доступа ко всем файлам — оболочка откроет запрос, после выдачи нажмите кнопку ещё раз. Откат: claudetab.js 2.23.
   Версия: 2.23 (01.12) — «Привет» по расписанию теперь уходит и при закрытом приложении (оболочка держит страницы агентов в фоне, ClaudeTab 4.0): строка под графиком и экран «i» сообщают, что нужно разрешение «Поверх других приложений» (поле `overlay` из claudeHelloSchedGet), что для надёжности после перезагрузки стоит добавить на рабочий стол виджет «Стопка QR-карточек» (поле `widget`), и что делать, если приложение остановлено принудительно. Откат: claudetab.js 2.22.
   Версия: 2.22 (01.12) — экран «Агенты»: «Привет» по расписанию. Под каждым днём недели в графике — кнопка «+»: нажмите, выберите время, и в это время в этот день недели оболочка САМА отправит «Привет» всем агентам в фоне (мост `claudeHelloSchedGet` / `claudeHelloSchedSet`, `AgentHelloSchedule.kt`). Добавленное время — плашка: нажатие меняет время, «×» убирает. Под графиком строка состояния: ближайший «Привет», идущая отправка (кто ждёт и почему), итог последнего («отправлен всем» или кому не ушёл). Откат: claudetab.js 2.21.
   Версия: 2.21 (30.11) — экраны «i», «Агенты» и «Агенты — как это работает»: (1) фон экрана — цвет страницы Claude (`--claude-page-bg`), как у полосы за вкладками; (2) текст не заходит под вкладки агентов — у содержимого отступ до края колонки, подложка колонки на этих экранах ставится по рамке содержимого (раньше оставалась там, где её оставил показ страницы Claude, и резала текст); (3) тёмные темы: если тема приложения и страница Claude разные (тёмная тема — белая страница или наоборот), на этих экранах переопределяются цвета текста, акцента и кнопок, чтобы всё читалось. Откат: claudetab.js 2.20.
   Версия: 2.20 (30.11) — боковые поля страницы Claude уменьшены: оболочка (ClaudeTab.kt, `CROP_DP` = 11 dp, SiteWebView.setCrop) делает WebView шире видимой области на 11 dp с каждой стороны и не рисует эти края, так что поля поля ввода и текста сжимаются примерно втрое; сам claudetab.js не менялся, прямоугольник, который он отдаёт оболочке, прежний. Откат: ClaudeTab.kt/UserTabs.kt прежние, CROP_DP = 0f.
   Версия: 2.19 (30.11) — колонка вкладок агентов сдвинута на одну вкладку вверх: снизу две пустые ячейки вместо одной, «Агент 1» напротив третьей снизу вкладки бокового ряда (первой вкладки «Интернет»). Откат: claudetab.js 2.18.
   Версия: 2.18 (30.11) — (1) подложка доходит до самого низа страницы Claude (раньше обрывалась над нижним рядом кнопок, и за «домиком» оставалось незакрашенное место); кнопки нижнего ряда лежат выше подложки (z-index 5 против 1); (2) у вкладок агентов в боковой колонке убрана внешняя тень — на фоне цвета страницы она выглядела неестественно, остались тонкая окантовка. Тени в плашке выбора агента не тронуты. Откат: claudetab.js 2.17.
   Версия: 2.17 (30.11) — вертикальная полоса за вкладками агентов (между страницей Claude и краем окна) закрашена цветом самой страницы Claude (оболочка читает фон страницы, поле `bg` в `claudeGetState`; пока цвета нет — белый, как фон WebView), а у самих вкладок появилась тонкая окантовка (светлая в тёмной странице, тёмная в светлой), чтобы белое не сливалось с белым, а чёрное — с чёрным. Подложка — `#claudeSubBackdrop`. Откат: claudetab.js 2.16.
   Версия: 2.16 (30.11) — экран «Агенты»: (1) кнопки-таймеры стоят на одном расстоянии от «Агент 99:» — подписи с номерами 1–9 дополнены невидимой цифрой, колонки выровнены сеткой, расхождение начнётся только на «Агент 100»; (2) под кнопками агентов — график «Агенты не должны работать» (ПН–ВС, под каждым днём начало и конец перерыва, по умолчанию ПН–ПТ 15:00–21:00; нажатие на день включает/выключает перерыв). В перерыв задачи fix.zip не отдаются агентам, а ждут в очереди оболочки и уходят по одной с концом перерыва, в том числе при погашенном экране; обычные задачи, «Привет» и переписка в чатах от перерыва не зависят (мост `claudeRestGet` / `claudeRestSet`, `ClaudeTabMod.restState`). Откат: claudetab.js 2.15.
   Версия: 2.15 (30.11)
   Версия: 2.14 (30.11)
   Версия: 2.13 (30.11) — значок Claude агента, которому задачу сейчас отправить нельзя (не обновились токены: `tokenWaitEnd`), в боковом ряду вкладки становится блёклым (класс `waiting`), как в плашке сундучка; обновляется раз в 2 с, в том числе на экране «Агенты». Откат: claudetab.js 2.12.
   Версия: 2.12 (30.11) — токены кончились у агента (оболочка видит лимит на странице его чата, поле `tok` в `claudeHelloState`): `tokenWaitEnd` блокирует отправку задачи до их обновления, `pickFreeTab` / `nextFreeAt` такого агента не считают свободным, на экране «Агенты» на его кнопке время обновления токенов (закрашена). Откат: claudetab.js 2.11.
   Версия: 2.11 (30.11) — `tokenWaitEnd`: «Привет» больше не делает кнопку отправки задачи агенту недоступной; недоступен он только после задачи (цикл fix.zip), пока не обновятся токены. Откат: claudetab.js 2.10.
   Версия: 2.10 (30.11) — нижний ряд вкладки Claude: кнопка «ящик со стрелкой вверх» (`claudeAttachRepo`, мост 30.16) — скачать репозиторий с GitHub и прикрепить архив в ТЕКУЩИЙ диалог; сообщение не отправляется. Откат: claudetab.js 2.9.
   Версия: 2.9 (30.11) — экран «Агенты»: кнопка в клетке стоит вплотную к подписи «Агент N:» (а не у правого края); подписи одной ширины, кнопки в колонке ровно. Откат: claudetab.js 2.8.
   Версия: 2.8 (30.11) — экран «Агенты»: вместо списка — сетка в 2 колонки под кнопкой «Отправить всем «Привет»»: «Агент N:» и справа кнопка. Нет «Привета» и окна токенов — кнопка «Привет» (не закрашена, отправляет «Привет» только этому агенту); есть окно — та же кнопка закрашена и показывает время сброса токенов (не нажимается). Пояснение с экрана убрано в «i» (кнопка «i» рядом с домиком в нижнем ряду экрана «Агенты»). Откат: claudetab.js 2.7.
   Версия: 2.7 (29.11) — `ClaudeTabMod.tokenWaitEnd(tabId)`: когда у агента закончится ожидание токенов (окно 5 ч 1 мин от последней задачи или от «Привета»), или 0, если токены уже сброшены; по нему my.js делает кнопку отправки задачи этому агенту недоступной. Стиль `.claude-sub-tab.waiting` в плашке выбора агента. Откат: claudetab.js 2.6.
   Версия: 2.6 (29.11) — второй экран вкладки Claude («Агенты»): открывается повторным нажатием на язычок «Claude» (`ClaudeTabMod.toggleAgents`), кнопка «Отправить всем «Привет»» (мост `claudeHelloAll`): «Привет» уходит свободным агентам, агента не занимает, но у каждого сразу идёт окно токенов 5 ч 1 мин (экран показывает, когда токены обновятся). Если агенту потом дают задачу внутри окна «Привета», его «последний раз» (`claudeTabLastSent_v1`) считается от «Привета», а не от задачи (`helloStart`). Откат: claudetab.js 2.5.
   Версия: 2.5 (29.11)
   Версия: 2.4 (28.11) — очередь задач вкладки «Задачи в работе»: `canQueue()`, `queueTask(tabId, taskId, text, images, plain)` → "sent" | "queued" | "" (мост `claudeQueueTask`: свободному агенту задача уходит сразу, занятому — в очередь оболочки), `queueState()`, `queueCancel(id)`, `queueRelease(mode)`, `pollResults()`. Откат: claudetab.js 2.3.
   Версия: 2.3 (28.11) — `pickFreeTab(skip)`: необязательный список id вкладок, которые не брать (нужен отправке задачи по часам: пока предыдущая отправка ещё не отметила вкладку занятой, второй задаче она не достаётся). Без аргумента всё как раньше. Откат: claudetab.js 2.2.
   Версия: 2.2 (28.11) — опрос успешных коммитов fix.zip (мост `claudeTaskCommits`, раз в 3 с и при возврате на страницу): `ClaudeTabMod.onTaskCommit(taskId, tabId)` — my.js рисует у сундучка белую окантовку. Откат: claudetab.js 2.1.
   Версия: 2.1 (28.11) — учёт «когда вкладке Claude последний раз давали задачу через приложение» (localStorage `claudeTabLastSent_v1`, {id вкладки: время}, только это устройство) и выбор свободного агента: `pickFreeTab()` — вкладка, которой не давали задач последние 5 ч 1 мин (из нескольких — та, что простаивает дольше всех; не бывало задач — раньше всех), `nextFreeAt()` — когда освободится ближайшая. Время ставится при принятой оболочкой отправке и откатывается, если пришёл итог «не отправлено». Откат: claudetab.js 2.0.
   Версия: 2.0 (28.11) — `focusTab(id)`: выбрать вкладку ряда перед показом вкладки Claude (нажатие на карточку агента в острове открывает вкладку, где он работает). Откат: claudetab.js 1.9.
   Версия: 1.9 (28.11) — режим «Обычная задача»: `canSendPlain()` и `sendTask(tabId, taskId, text, images, plain)` — при plain задача уходит как есть (текст + картинки), без архива репозитория и без автокоммита (мост `claudeSendTaskPlain`). Стили второй плашки выбора режима. Откат: claudetab.js 1.8.
   Версия: 1.8 (27.11) — `sendTask`: пока задача с этим id отправляется (итог ещё не пришёл), повторный вызов не отправляет её второй раз и не увеличивает счётчик ожидания (защита от дубля сообщения в чате). Откат: claudetab.js 1.7.
   Версия: 1.7 (25.11) — отправка задачи с картинками: `sendTask(tabId, taskId, text, images)`, где images — [{name, mime, b64}] (мост `claudeSendTaskImages`); `canSendImages()` — есть ли такой метод в оболочке. Без картинок всё как раньше. Откат: claudetab.js 1.6.
   Версия: 1.6 (24.11) — отправка задачи в новый диалог выбранной вкладки Claude (сундучок у задачи, my.js): `ClaudeTabMod.sendTask(tabId, taskId, text)` → мост `claudeSendTask` (оболочка в фоне скачивает архив репозитория, открывает claude.ai/new в этой вкладке, прикрепляет архив и отправляет текст задачи); итог приходит опросом `claudeTaskResults` → `ClaudeTabMod.onTaskResult(taskId, ok, msg)`. Также наружу: `tabIds()` (номера вкладок для выбора), `canSendTask()`, `ensureStyle()`, `tabIconHtml(n)`. Нужен мост с методами claudeSendTask/claudeTaskResults (иначе выбор показывает пояснение).
   Версия: 1.5 (24.11) — ряд вкладок Claude внутри вкладки: колонка слева от бокового ряда (выходит из его вкладок, начиная со второй: нижняя вкладка бокового ряда стоит над нижним рядом кнопок приложения, из неё ничего не выходит). Первая вкладка нового ряда — прежняя «Claude» (вход общий, как раньше), над ней «+»: новая вкладка Claude БЕЗ входа, у каждой вкладки свой вход (профиль WebView, ClaudeTabs.kt/ClaudeTab.kt 1.8). Долгое нажатие на добавленную вкладку (1 с) → крестик, следующее нажатие закрывает её вместе со входом. Список вкладок — localStorage `claudeTabs_v1` ({tabs:[id], cur}), только на этом устройстве. Нужны методы моста claudeSelect/claudeRemove/claudeTabsSupported (иначе ряда нет, вкладка одна, как раньше). claude.ai укорачивается по колонке (она не должна лежать под нативным WebView).
   Версия: 1.4 (24.11) — убрана верхняя полоса («Что отправлять» + статус): текст автоотправки остаётся прежним (сохранённый, по умолчанию «Дальше»), статус автоотправки — во всплывающей подсказке кнопки «Авто». Добавлена кнопка «i» (самая левая в нижнем ряду): экран с короткими пояснениями ко всем кнопкам вкладки.
   Версия: 1.3 (20.11) — кнопки «Авто», «⏱ 5 ч», «Тест», «⟳» перенесены в нижний ряд (#siteFabRow, слева от «полного экрана» и «домика»), а claude.ai растянут на всю область и заходит под них: оболочка прорезывает «окна» под кнопки (мост claudeHoles, как у вкладок-сайтов; без него сайт заканчивается над рядом). Вверху остались только поле «Что отправлять» и статус (виден, пока включено «Авто»).
   Версия: 1.2 (03.11)
   Вкладка «Claude» (set2s_10, верхняя в вертикальном стеке второго набора, над «Карточками предметов»).
   Сам claude.ai показывает ОБОЛОЧКА: второй WebView поверх области #claudeTabView (мост LifeTrackerNative,
   версия 9: claudeShow/claudeHide/...). Здесь — только верхняя панель (автоотправка «Дальше» после снятия
   лимита) и пустая область, чей прямоугольник отправляется оболочке. В браузере (без моста) вкладка
   показывает пояснение. Точка входа — window.ClaudeTabMod.{render, onSwitch, hide}; my.js вызывает
   render из switchSettingsTab и onSwitch/hide при уходе с вкладки и закрытии окна настроек.
   =========================================================================== */
(function(){
  "use strict";
  var TAB = "set2s_10";
  var active = false;
  var timer = null;
  var lastRect = "";
  var lastPoll = 0;
  var TABS_KEY = "claudeTabs_v1";
  var MAIN = "main";
  var ID_OK = /^[a-z0-9]{1,24}$/;
  var OFF_MS = 500, LONG_MS = 2500, ARM_MS = 4000; // OFF_MS — удержание: серый/доступен; LONG_MS — удержание: крестик закрытия вкладки
  var extra = [];          // id добавленных вкладок (порядок создания)
  var curId = MAIN;        // выбранная вкладка ряда
  var armedId = null, armTimer = null;
  var multiCache = null;

  function loadTabs(){
    try{
      var o = JSON.parse(localStorage.getItem(TABS_KEY) || "{}");
      extra = (o && Array.isArray(o.tabs) ? o.tabs : []).filter(function(id, i, a){ return typeof id === "string" && ID_OK.test(id) && id !== MAIN && a.indexOf(id) === i; });
      curId = (o && typeof o.cur === "string" && (o.cur === MAIN || extra.indexOf(o.cur) >= 0)) ? o.cur : MAIN;
    }catch(e){ extra = []; curId = MAIN; }
  }
  // основное устройство: оболочка выбирает агента по номеру сама (запрос со второго устройства при закрытом приложении) — ей нужен свежий список агентов
  function inboxWatchRefresh(){ try{ if(typeof window.__ltAgentInboxWatchRefresh === "function") window.__ltAgentInboxWatchRefresh(); }catch(e){} }
  function saveTabs(){ try{ localStorage.setItem(TABS_KEY, JSON.stringify({ tabs: extra, cur: curId })); }catch(e){} inboxWatchRefresh(); }
  loadTabs();

  // несколько вкладок возможны, если оболочка новая и WebView умеет отдельные профили
  function multiOk(b){
    if(multiCache === null){
      multiCache = false;
      try{
        if(typeof b.claudeSelect === "function" && typeof b.claudeRemove === "function" && typeof b.claudeTabsSupported === "function") multiCache = !!b.claudeTabsSupported();
      }catch(e){}
    }
    return multiCache;
  }

  // APK 49+: страница обновляется жестом вниз — кнопка не нужна
  function pullRefresh(b){ return !!(b && typeof b.hasPullRefresh === "function"); }
  function bridge(){
    // APK: LifeTrackerNative. Windows-клиент (windows/): его там нет, но есть LifeTrackerWinClaude (claudeShow/Hide/Home/Reload/GetState); остальное ниже проверяется через typeof.
    var b = window.LifeTrackerNative || window.LifeTrackerWinClaude;
    return (b && typeof b.claudeShow === "function") ? b : null;
  }
  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
    });
  }
  function readState(){
    var b = bridge(); if(!b) return {};
    try{ return JSON.parse(b.claudeGetState() || "{}"); }catch(e){ return {}; }
  }
  function hhmm(ts){ var d = new Date(ts); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }

  function ensureStyle(){
    if(document.getElementById("claudeTabStyle")) return;
    var st = document.createElement("style");
    st.id = "claudeTabStyle";
    st.textContent =
      ".claude-tab-bar{display:flex;gap:6px;align-items:center;padding:6px 0;}" +
      ".claude-tab-bar input{flex:1 1 90px;min-width:70px;font:inherit;font-size:14px;padding:6px 10px;border-radius:8px;" +
      "border:1px solid var(--wood,#5b4a8a);background:var(--parchment,#f4f0f8);color:var(--wood,#5b4a8a);}" +
      ".claude-tab-status{flex:0 1 55%;min-width:0;font-size:12px;line-height:1.3;padding:5px 8px;border-radius:8px;" +
      "background:var(--popup-bg,#fffef8);border:1px solid var(--groove-shadow,#b9b0a0);color:var(--wood,#5b4a8a);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}" +
      ".claude-tab-status:empty{display:none;}" +
      "#claudeTabView{width:100%;box-sizing:border-box;}" +
      ".claude-sub-backdrop{position:absolute;z-index:1;pointer-events:none;background:var(--claude-page-bg,var(--theme-color,#fff));}" +
      ".claude-sub-tabs{position:absolute;inset-inline-end:0;bottom:0;z-index:3;display:flex;flex-direction:column-reverse;gap:1px;pointer-events:none;}" +
      ".claude-sub-tab,.claude-sub-gap{width:35px;height:var(--tab-len,60px);flex:0 0 var(--tab-len,60px);box-sizing:border-box;}" +
      ".claude-sub-gap{visibility:hidden;}" +
      ".claude-sub-tab{pointer-events:auto;position:relative;display:flex;align-items:center;justify-content:center;padding:0;margin:0;border:none;outline:none;" +
        "-webkit-appearance:none;appearance:none;-webkit-tap-highlight-color:transparent;cursor:pointer;" +
        "background:var(--tab-bg,var(--parchment));color:var(--wood);border-radius:0;border-start-start-radius:14px;border-end-start-radius:14px;" +
        "box-shadow:0 0 0 1px var(--claude-tab-edge,rgba(0,0,0,.28));}" +
      ".claude-sub-tab svg{width:26px;height:26px;}" +
      ".claude-sub-tab.active{background:var(--wood);color:var(--parchment);}" +
      ".claude-sub-tab .claude-sub-num{position:absolute;bottom:3px;inset-inline-start:5px;font-size:10px;line-height:1;font-weight:700;}" +
      ".claude-sub-tab.armed{background:#b23b3b;color:#fff;}" +
      // агент, которому задачу сейчас отправить нельзя (токены не обновились): значок в боковом ряду блёклый, как в плашке сундучка
      // колонка как боковой ряд (вкладка Claude в нижнем ряду, боковой ряд закрыт): снаружи окна, вид обычных боковых вкладок, подложки нет
      ".settings-modal-overlay.claude-agents-side .claude-sub-backdrop{display:none !important;}" +
      ".settings-modal-overlay.claude-agents-side .claude-sub-tabs{inset-inline-end:-35px;}" +
      ".settings-modal-overlay.claude-agents-side .claude-sub-gap{display:none;}" +
      ".settings-modal-overlay.claude-agents-side .claude-sub-tab{border-start-start-radius:0;border-end-start-radius:0;border-start-end-radius:14px;border-end-end-radius:14px;" +
        "box-shadow:calc(2px * var(--hand-sign, 1)) 2px 5px rgba(0,0,0,.3);}" +
      ".claude-sub-tabs .claude-sub-tab.waiting,.claude-sub-tabs .claude-sub-tab.off{opacity:.4;filter:grayscale(1);}" +
      // то же серое, что у кнопки в плашке сундучка, но непрозрачное: при opacity значок в ряду просвечивал и красился фоном за ним
      "@supports (background:color-mix(in srgb,red 40%,blue)){" +
        ".claude-sub-tabs .claude-sub-tab.waiting,.claude-sub-tabs .claude-sub-tab.off{opacity:1;filter:grayscale(1);" +
          "background:color-mix(in srgb,var(--tab-bg,var(--parchment)) 40%,var(--parchment));" +
          "color:color-mix(in srgb,var(--wood) 40%,var(--parchment));" +
          "box-shadow:0 0 0 1px var(--claude-tab-edge,rgba(0,0,0,.28));}" +
        ".claude-sub-tabs .claude-sub-tab.waiting.active,.claude-sub-tabs .claude-sub-tab.off.active{background:color-mix(in srgb,var(--wood) 40%,var(--parchment));color:var(--parchment);}" +
        ".settings-modal-overlay.claude-agents-side .claude-sub-tabs .claude-sub-tab.waiting,.settings-modal-overlay.claude-agents-side .claude-sub-tabs .claude-sub-tab.off{box-shadow:calc(2px * var(--hand-sign, 1)) 2px 5px rgba(0,0,0,.3);}" +
      "}" +
      // плашка выбора вкладки Claude для задачи (сундучок): те же кнопки, что в ряду вкладок, но россыпью
      ".claude-pick-overlay{position:fixed;inset:0;z-index:1700;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.35);padding:16px;box-sizing:border-box;}" +
      ".claude-pick{max-width:92vw;max-height:80vh;overflow:auto;box-sizing:border-box;padding:12px 14px 14px;border-radius:16px;background:var(--parchment,#f4f0f8);color:var(--wood,#5b4a8a);border:1px solid var(--wood,#5b4a8a);box-shadow:0 4px 18px rgba(0,0,0,.4);}" +
      ".claude-pick-title{font-size:14px;line-height:1.3;margin:0 0 10px;text-align:center;}" +
      ".claude-pick-note{font-size:13px;line-height:1.4;max-width:260px;}" +
      ".claude-pick-row{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;}" +
      ".claude-pick-row .claude-sub-tab{width:44px;height:56px;flex:0 0 44px;border-radius:12px;border:1px solid var(--wood,#5b4a8a);box-shadow:1px 2px 5px rgba(0,0,0,.3);}" +
      // агент, у которого ещё не сбросилось ожидание токенов: кнопка недоступна
      ".claude-pick-row .claude-sub-tab.waiting{opacity:.4;filter:grayscale(1);cursor:not-allowed;}" +
      ".claude-pick-row .claude-sub-tab.off{opacity:.4;filter:grayscale(1);cursor:not-allowed;}" +
      // вторая плашка: режим отправки (fix.zip / обычная задача)
      ".claude-pick-modes{display:flex;flex-direction:column;gap:8px;min-width:200px;}" +
      ".claude-pick-mode{display:block;width:100%;box-sizing:border-box;padding:12px 14px;border-radius:12px;border:1px solid var(--wood,#5b4a8a);background:var(--tab-bg,var(--parchment,#f4f0f8));color:var(--wood,#5b4a8a);font:inherit;font-size:15px;line-height:1.2;text-align:center;box-shadow:1px 2px 5px rgba(0,0,0,.3);cursor:pointer;-webkit-appearance:none;appearance:none;-webkit-tap-highlight-color:transparent;}" +
      ".claude-pick-mode:active{background:var(--wood,#5b4a8a);color:var(--parchment,#f4f0f8);}" +
      // выбор архива над кнопкой «ящик со стрелкой» — в стиле списка столов (desk.js: .desk-mi.desk-pgrow): отдельные кнопки, без подложки
      ".claude-attach-menu{position:fixed;z-index:1700;display:flex;flex-direction:column;box-sizing:border-box;}" +
      ".claude-attach-item{display:block;width:100%;height:34px;margin:0 0 2px;padding:0 14px;box-sizing:border-box;border-radius:8px;border:1px solid var(--groove-shadow,rgba(0,0,0,.35));background:var(--popup-bg,#fffef8);color:var(--wood,#5b4a8a);font-family:inherit;font-size:15px;line-height:1.2;text-align:left;white-space:nowrap;cursor:pointer;-webkit-appearance:none;appearance:none;-webkit-tap-highlight-color:transparent;}" +
      ".claude-attach-item:last-child{margin-bottom:0;}" +
      ".claude-attach-item:active{background:#7F00FF;border-color:#7F00FF;color:#fff;}" +
      // второй экран: агенты и «Привет»
      ".claude-agents-note{font-size:13px;line-height:1.4;margin:0 0 10px;}" +
      ".claude-agents-msg{font-size:13px;line-height:1.4;margin:10px 0 0;min-height:1em;}" +
      // сетка из 4 колонок (подпись, кнопка, подпись, кнопка): ширину подписей задаёт самая широкая — «Агент 99:» (номера 1–9 дополнены невидимой цифрой),
      // поэтому кнопки стоят вплотную и ровно в столбцах; сдвиг начнётся только на «Агент 100»
      ".claude-agents-grid{margin-top:12px;display:grid;grid-template-columns:max-content max-content max-content max-content;justify-content:start;align-items:center;column-gap:4px;row-gap:8px;}" +
      ".claude-agent-cell{display:contents;font-size:14px;line-height:1.2;}" +
      ".claude-agent-name{white-space:nowrap;font-weight:700;font-size:14px;line-height:1.2;font-variant-numeric:tabular-nums;}" +
      ".claude-agent-cell:nth-child(even) .claude-agent-name{margin-left:14px;}" +
      ".claude-agent-pad{visibility:hidden;}" +
      ".claude-agent-btn{flex:0 0 66px;width:66px;box-sizing:border-box;padding:7px 0;border-radius:10px;border:1px solid var(--wood,#5b4a8a);background:var(--tab-bg,var(--parchment,#f4f0f8));color:var(--wood,#5b4a8a);font:inherit;font-size:14px;line-height:1.2;text-align:center;box-shadow:1px 2px 5px rgba(0,0,0,.3);cursor:pointer;-webkit-appearance:none;appearance:none;-webkit-tap-highlight-color:transparent;}" +
      ".claude-agent-btn:active{background:var(--wood,#5b4a8a);color:var(--parchment,#f4f0f8);}" +
      ".claude-agent-btn.sent{background:var(--wood,#5b4a8a);color:var(--parchment,#f4f0f8);cursor:default;}" +
      // график «Агенты не должны работать»: 7 колонок (день, начало, конец перерыва)
      ".claude-rest-title{font-size:16px;line-height:1.3;margin:22px 0 6px;font-weight:700;}" +
      ".claude-rest-grid{margin-top:8px;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;}" +
      ".claude-rest-col{display:flex;flex-direction:column;gap:4px;min-width:0;}" +
      ".claude-rest-day,.claude-rest-time{display:block;box-sizing:border-box;width:100%;margin:0;padding:6px 0;border-radius:8px;border:1px solid var(--wood,#5b4a8a);background:var(--tab-bg,var(--parchment,#f4f0f8));color:var(--wood,#5b4a8a);font:inherit;font-size:13px;line-height:1.2;text-align:center;box-shadow:1px 2px 4px rgba(0,0,0,.25);-webkit-appearance:none;appearance:none;-webkit-tap-highlight-color:transparent;}" +
      ".claude-rest-day{font-weight:700;cursor:pointer;}" +
      ".claude-rest-day.on{background:var(--wood,#5b4a8a);color:var(--parchment,#f4f0f8);}" +
      ".claude-rest-time{position:relative;font-size:12px;font-variant-numeric:tabular-nums;cursor:pointer;overflow:hidden;}" +
      ".claude-rest-time input{position:absolute;top:0;left:0;width:100%;height:100%;margin:0;padding:0;border:0;opacity:0;cursor:pointer;}" +
      ".claude-rest-col.off .claude-rest-time{opacity:.4;box-shadow:none;cursor:default;}" +
      ".claude-rest-col.off .claude-rest-time input{cursor:default;}" +
      ".claude-hello-box{display:flex;flex-direction:column;gap:6px;margin-top:4px;padding-top:8px;border-top:1px dashed var(--wood,#5b4a8a);min-width:0;}" +
      ".claude-hello-chip,.claude-hello-add{position:relative;display:block;box-sizing:border-box;width:100%;margin:0;padding:6px 0;border-radius:8px;border:1px solid var(--wood,#5b4a8a);background:var(--tab-bg,var(--parchment,#f4f0f8));color:var(--wood,#5b4a8a);font-size:12px;line-height:1.2;text-align:center;font-variant-numeric:tabular-nums;cursor:pointer;box-shadow:1px 2px 4px rgba(0,0,0,.25);-webkit-tap-highlight-color:transparent;}" +
      ".claude-hello-add{font-size:17px;font-weight:700;line-height:1.1;}" +
      ".claude-hello-chip input,.claude-hello-add input{position:absolute;top:0;left:0;width:100%;height:100%;margin:0;padding:0;border:0;opacity:0;cursor:pointer;z-index:1;}" +
      ".claude-hello-x{position:absolute;z-index:2;top:-8px;right:-5px;width:20px;height:20px;padding:0;margin:0;border-radius:50%;border:1px solid var(--wood,#5b4a8a);background:var(--wood,#5b4a8a);color:var(--parchment,#f4f0f8);font-size:13px;line-height:16px;text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent;}" +
      // «Отправить всем агентам»: поле текста внизу экрана «Агенты»
      ".claude-all-text{display:block;box-sizing:border-box;width:100%;min-height:96px;margin:8px 0 10px;padding:10px 12px;border-radius:12px;border:1px solid var(--wood,#5b4a8a);background:var(--tab-bg,var(--parchment,#f4f0f8));color:var(--wood,#5b4a8a);font:inherit;font-size:15px;line-height:1.4;resize:vertical;box-shadow:1px 2px 5px rgba(0,0,0,.2);}" +
      ".claude-all-text::placeholder{color:var(--wood,#5b4a8a);opacity:.55;}" +
      ".claude-all-text:focus{outline:2px solid var(--wood,#5b4a8a);outline-offset:1px;}";
    document.head.appendChild(st);
  }

  // нижний ряд «полный экран + домик» (my.js, mountSiteFabRow)
  function mountFab(c){
    try{
      if(window.SiteTabFab) window.SiteTabFab.mount(c, function(){
        var b = bridge();
        if(b && typeof b.claudeHome === "function"){ try{ b.claudeHome(); }catch(e){} }
      });
    }catch(e){}
    mountAttachBtn();
  }
  // «ящик со стрелкой вверх» слева от «полного экрана»: скачать репозиторий с GitHub и прикрепить архив в ТЕКУЩИЙ диалог (сообщение не отправляется).
  // Ход и итог показывает оболочка всплывающими подсказками; без метода моста (старая оболочка) кнопки нет.
  function mountAttachBtn(){
    try{
      var b = bridge(), row = document.getElementById("siteFabRow");
      if(!row || !b || typeof b.claudeAttachRepo !== "function" || document.getElementById("claudeAttachRepoBtn")) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mdeditor-fab-btn";
      btn.id = "claudeAttachRepoBtn";
      btn.title = "Прикрепить репозиторий с GitHub к этому диалогу";
      btn.setAttribute("aria-label", btn.title);
      btn.innerHTML = ICON_ATTACH_REPO;
      btn.addEventListener("click", function(){ toggleAttachMenu(btn); });
      row.insertBefore(btn, row.firstChild);
    }catch(e){}
  }

  // список над кнопкой «ящик со стрелкой»: какой архив прикрепить — fix.zip (bible-tracker) или fixit.zip (swipeglide)
  var attachMenuTimer = null;
  function attachMenuEl(){ return document.getElementById("claudeAttachMenu"); }
  function attachMenuOutside(e){
    var m = attachMenuEl(), btn = document.getElementById("claudeAttachRepoBtn");
    if(m && m.contains(e.target)) return;
    if(btn && btn.contains(e.target)) return; // это нажатие обработает сама кнопка (закроет плашку)
    closeAttachMenu();
  }
  // noPush — не пересчитывать «окна» (вызов при уходе со страницы, когда claude.ai и так спрятан)
  function closeAttachMenu(noPush){
    if(attachMenuTimer){ clearTimeout(attachMenuTimer); attachMenuTimer = null; }
    document.removeEventListener("pointerdown", attachMenuOutside, true);
    var m = attachMenuEl();
    if(!m) return;
    if(m.parentNode) m.parentNode.removeChild(m);
    lastRect = ""; // «окно» под плашку больше не нужно
    if(noPush !== true) sizeAndPush();
  }
  function pickAttach(mode){
    closeAttachMenu();
    var b = bridge();
    if(!b) return;
    try{
      if(typeof b.claudeAttachRepoMode === "function") b.claudeAttachRepoMode(mode);
      else if(mode === "fix" && typeof b.claudeAttachRepo === "function") b.claudeAttachRepo();
    }catch(e){}
  }
  function toggleAttachMenu(btn){
    if(attachMenuEl()){ closeAttachMenu(); return; }
    var b = bridge();
    if(!b) return;
    // старая оболочка без выбора архива: как раньше, сразу fix.zip
    if(typeof b.claudeAttachRepoMode !== "function"){ try{ b.claudeAttachRepo(); }catch(e){} return; }
    ensureStyle();
    var m = document.createElement("div");
    m.id = "claudeAttachMenu";
    m.className = "claude-attach-menu";
    [["fix", "fix.zip", "Архив bible-tracker"], ["fixit", "fixit.zip", "Архив swipeglide"]].forEach(function(o){
      var it = document.createElement("button");
      it.type = "button";
      it.className = "claude-attach-item";
      it.textContent = o[1];
      it.title = o[2];
      it.addEventListener("click", function(){ pickAttach(o[0]); });
      m.appendChild(it);
    });
    document.body.appendChild(m);
    // над кнопкой, левым краем к ней, в пределах экрана
    var r = btn.getBoundingClientRect(), mr = m.getBoundingClientRect();
    var left = Math.max(8, Math.min(r.left, window.innerWidth - mr.width - 8));
    m.style.left = Math.round(left) + "px";
    m.style.bottom = Math.round(window.innerHeight - r.top + 2) + "px";
    document.addEventListener("pointerdown", attachMenuOutside, true);
    attachMenuTimer = setTimeout(function(){ closeAttachMenu(); }, 10000);
    lastRect = "";
    sizeAndPush(); // плашка лежит над нативным claude.ai: её прямоугольник уходит оболочке как «окно»
  }
  // прямоугольники пунктов списка в том же виде, что у кнопок ряда («x,y,w,h,r;…»); пятое число — скругление «окна», как у пункта; пусто, если списка нет
  function attachMenuHole(){
    var m = attachMenuEl();
    if(!m) return "";
    var out = [], items = m.querySelectorAll(".claude-attach-item");
    for(var i = 0; i < items.length; i++){
      var r = items[i].getBoundingClientRect();
      if(r.width > 0 && r.height > 0) out.push([r.left, r.top, r.width, r.height].map(function(n){ return Math.round(n * 10) / 10; }).join(",") + ",8");
    }
    return out.join(";");
  }

  // значки кнопок ряда — те же штрихи, что у остальных кнопок (16px, currentColor)
  function svg(d){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; }
  var ICON_SEND = svg('<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>');
  var ICON_RELOAD = svg('<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/>');

  var ICON_INFO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"></circle><path d="M12 11v6"></path><circle cx="12" cy="7.7" r="1" fill="currentColor" stroke="none"></circle></svg>';
  var ICON_HOME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>';

  // кнопка нижнего ряда (#siteFabRow, my.js mountSiteFabRow): встаёт левее «полного экрана»
  function addRowBtn(id, title, icon){
    var row = document.getElementById("siteFabRow");
    var bt = document.createElement("button");
    bt.type = "button";
    bt.className = "mdeditor-fab-btn";
    bt.id = id;
    if(title){ bt.title = title; bt.setAttribute("aria-label", title); }
    bt.innerHTML = icon;
    if(row) row.insertBefore(bt, document.getElementById("siteFullscreenBtn"));
    return bt;
  }

  // оболочка умеет «окна»: claude.ai растянут под кнопки нижнего ряда, а в местах кнопок не рисуется (сквозь окна видна страница)
  var holeSupport = null;
  function holesOk(b){
    if(holeSupport === null){
      holeSupport = false;
      if(typeof b.claudeHoles === "function"){ try{ holeSupport = !!b.claudeHoles(""); }catch(e){} }
    }
    return holeSupport;
  }
  // прямоугольники кнопок ряда: «x,y,w,h;x,y,w,h»
  function holesOf(row){
    var out = [], btns = row.querySelectorAll(".mdeditor-fab-btn");
    for(var i = 0; i < btns.length; i++){
      var r = btns[i].getBoundingClientRect();
      if(r.width > 0 && r.height > 0) out.push([r.left, r.top, r.width, r.height].map(function(n){ return Math.round(n * 10) / 10; }).join(","));
    }
    return out.join(";");
  }

  // ---------- ряд вкладок Claude (слева от бокового ряда) ----------
  var ICON_CLAUDE = svg('<path d="M4 5.5h16a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1h-8l-4.5 3.5V17H4a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1z"/><path d="M12 8v5M9.5 9.5l5 2M14.5 9.5l-5 2"/>');
  var ICON_ATTACH_REPO = svg('<path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/><path d="M12 15V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/>');
  var ICON_AGENTS = svg('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16.5 5.2a3 3 0 0 1 0 5.6"/><path d="M18 14.3c2 .8 3.5 2.8 3.5 5.7"/>');
  var ICON_PLUS = svg('<path d="M12 5v14M5 12h14"/>');
  var ICON_CROSS = svg('<path d="M6 6l12 12M18 6L6 18"/>');

  function subRow(){ return document.getElementById("claudeSubTabs"); }
  // колонка агентов появилась / исчезла / перерисовалась: my.js пересчитывает окно (боковой ряд или расширенное окно) и заплатку угла
  function rowChanged(){ try{ if(typeof api.onRowChange === "function") api.onRowChange(); }catch(e){} }
  // есть ли вообще колонка агентов (оболочка умеет несколько вкладок); my.js решает по этому, ставить ли её на место бокового ряда
  function hasColumn(){ var b = bridge(); return !!(b && multiOk(b)); }
  function unmountRow(){
    var r = subRow();
    if(r && r.parentNode) r.parentNode.removeChild(r);
    var bd = document.getElementById("claudeSubBackdrop");
    if(bd && bd.parentNode) bd.parentNode.removeChild(bd);
    armedId = null;
    if(armTimer){ clearTimeout(armTimer); armTimer = null; }
    rowChanged();
  }
  // колонка стоит в рамке окна (там же, где боковой ряд), прижата к низу; первая ячейка — пустая: напротив нижней вкладки бокового ряда ничего нет
  function mountRow(){
    var frame = document.querySelector(".settings-modal-frame");
    if(!frame) return;
    var r = subRow();
    if(!r){
      r = document.createElement("div");
      r.id = "claudeSubTabs";
      r.className = "claude-sub-tabs";
      frame.appendChild(r);
    }
    if(!document.getElementById("claudeSubBackdrop")){
      var bd = document.createElement("div");
      bd.id = "claudeSubBackdrop";
      bd.className = "claude-sub-backdrop";
      frame.insertBefore(bd, frame.firstChild);
    }
    paintRow();
  }
  function newId(){
    for(var n = 0; n < 20; n++){
      var id = Math.random().toString(36).slice(2, 8);
      if(ID_OK.test(id) && id !== MAIN && extra.indexOf(id) < 0) return id;
    }
    return "t" + Date.now().toString(36);
  }
  function paintRow(){
    var r = subRow();
    if(!r) return;
    r.innerHTML = "";
    // две пустые ячейки снизу: «Агент 1» стоит напротив третьей снизу вкладки бокового ряда (первой вкладки «Интернет»)
    for(var g = 0; g < 2; g++){
      var gap = document.createElement("div");
      gap.className = "claude-sub-gap";
      r.appendChild(gap);
    }
    var ids = [MAIN].concat(extra);
    ids.forEach(function(id, i){
      var bt = document.createElement("button");
      bt.type = "button";
      bt.className = "claude-sub-tab" + (id === curId ? " active" : "") + (id === armedId ? " armed" : "");
      bt.setAttribute("data-claude-tab", id);
      var t = id === armedId ? "Нажмите ещё раз, чтобы закрыть вкладку вместе с входом" : "Claude " + (i + 1) + (isOff(id) ? " — недоступен для задач (удержите, чтобы вернуть)" : "");
      bt.title = t; bt.setAttribute("aria-label", t);
      bt.innerHTML = (id === armedId ? ICON_CROSS : ICON_CLAUDE + '<span class="claude-sub-num">' + (i + 1) + '</span>');
      bindTab(bt, id);
      r.appendChild(bt);
    });
    var add = document.createElement("button");
    add.type = "button";
    add.className = "claude-sub-tab";
    add.id = "claudeSubAddBtn";
    add.title = "Новая вкладка Claude (без входа)"; add.setAttribute("aria-label", add.title);
    add.innerHTML = ICON_PLUS;
    add.addEventListener("click", addTab);
    r.appendChild(add);
    markWaiting();
    lastRect = ""; // колонка могла сдвинуться — пересчитать область claude.ai
    rowChanged();
  }
  // значки агентов, у которых не сбросилось ожидание токенов (tokenWaitEnd), — блёклые; зовётся при перерисовке ряда и по таймеру
  function markWaiting(){
    try{
      var r = subRow(); if(!r) return;
      var now = Date.now(), list = r.querySelectorAll("[data-claude-tab]");
      for(var i = 0; i < list.length; i++){
        var w = tokenWaitEnd(list[i].getAttribute("data-claude-tab")) > now;
        if(list[i].classList.contains("waiting") !== w) list[i].classList.toggle("waiting", w);
        var of = isOff(list[i].getAttribute("data-claude-tab")); // ручное «недоступен» — отдельно от токенов
        if(list[i].classList.contains("off") !== of) list[i].classList.toggle("off", of);
      }
    }catch(e){}
  }
  // уведомление вверху окна, как на «Выступающих» (.workbooks-toast): само исчезает через 4 с, нажатие убирает раньше
  var agentToastTimer = 0;
  function agentToastEl(){ return document.getElementById("claudeAgentToast"); }
  function hideAgentToast(){
    clearTimeout(agentToastTimer);
    var el = agentToastEl();
    if(!el) return;
    el.parentNode.removeChild(el);
    lastRect = ""; sizeAndPush();
  }
  function agentToast(id){
    hideAgentToast();
    var end = Math.max(offEnd(id), tokenWaitEnd(id));
    var el = document.createElement("div");
    el.id = "claudeAgentToast";
    el.className = "workbooks-toast";
    el.setAttribute("role", "status");
    el.textContent = "Агент " + ([MAIN].concat(extra).indexOf(id) + 1) + (end > Date.now() ? " снова станет доступен в " + hhmm(end) + "." : " снова доступен.");
    el.style.animation = "none"; // «окно» в нативной странице измеряется сразу
    el.addEventListener("click", function(e){ e.stopPropagation(); hideAgentToast(); });
    (document.getElementById("settingsModalBox") || document.body).appendChild(el);
    agentToastTimer = setTimeout(hideAgentToast, 4000);
    lastRect = ""; sizeAndPush();
  }
  // прямоугольник уведомления — «окно», иначе нативный claude.ai закрыл бы его
  function agentToastHole(){
    var el = agentToastEl(), r = el && el.getBoundingClientRect();
    return r && r.width > 0 && r.height > 0 ? [r.left, r.top, r.width, r.height].map(function(n){ return Math.round(n * 10) / 10; }).join(",") + ",8" : "";
  }
  function bindTab(bt, id){
    var timer2 = null, timer3 = null, longFired = false, toggled = false, prevOff = null;
    function buzz(){ try{ if(navigator.vibrate) navigator.vibrate(25); }catch(e){} }
    function start(){
      longFired = false; toggled = false;
      end();
      // ряд после переключения перерисован: отпускание мыши до старой кнопки не доходит — ловим на документе
      document.addEventListener("mouseup", end, { capture: true, once: true });
      // OFF_MS (0,5 с): серый/«недоступен» переключается (с вибрацией); LONG_MS (2,5 с): крестик закрытия вкладки — серый при этом откатывается
      timer2 = setTimeout(function(){ timer2 = null; longFired = true; toggled = true; prevOff = offLoad()[id]; toggleOff(id); buzz(); paintRow(); agentToast(id); }, OFF_MS);
      if(id !== MAIN) timer3 = setTimeout(function(){ timer3 = null; longFired = true; if(toggled){ offRestore(id, prevOff); toggled = false; } hideAgentToast(); buzz(); arm(id); }, LONG_MS);
    }
    function end(){
      if(timer2){ clearTimeout(timer2); timer2 = null; }
      if(timer3){ clearTimeout(timer3); timer3 = null; }
    }
    bt.addEventListener("touchstart", start, { passive: true });
    bt.addEventListener("touchend", end);
    bt.addEventListener("touchcancel", end);
    bt.addEventListener("touchmove", end, { passive: true });
    bt.addEventListener("mousedown", start);
    bt.addEventListener("mouseup", end);
    bt.addEventListener("mouseleave", end);
    bt.addEventListener("contextmenu", function(e){ e.preventDefault(); });
    bt.addEventListener("click", function(){
      if(longFired){ longFired = false; return; }
      if(armedId === id){ removeTab(id); return; }
      if(armedId){ armedId = null; paintRow(); }
      selectTab(id);
    });
  }
  function arm(id){
    armedId = id;
    paintRow();
    if(armTimer) clearTimeout(armTimer);
    armTimer = setTimeout(function(){ armTimer = null; armedId = null; paintRow(); }, ARM_MS);
  }
  function selectTab(id){
    if(id === curId) return;
    hideNative();
    curId = id;
    saveTabs();
    render();
  }
  function addTab(){
    var id = newId();
    extra.push(id);
    hideNative();
    curId = id;
    saveTabs();
    render();
  }
  function removeTab(id){
    var b = bridge();
    armedId = null;
    if(armTimer){ clearTimeout(armTimer); armTimer = null; }
    extra = extra.filter(function(x){ return x !== id; });
    try{ var oo = offLoad(); if(oo[id]){ delete oo[id]; localStorage.setItem(OFF_KEY, JSON.stringify(oo)); } }catch(e){}
    if(b){ try{ b.claudeRemove(id); }catch(e){} }
    if(curId === id){
      hideNative();
      curId = MAIN;
      saveTabs();
      render();
    }else{
      saveTabs();
      paintRow();
    }
  }

  function render(){
    var c = document.getElementById("settingsTabContent");
    if(!c) return;
    agentsOpen = false; stopAgentsTimer();
    clearScreen();
    var b = bridge();
    if(!b){
      c.innerHTML = '<div class="mood-diagram-empty">Вкладка Claude работает только в приложении (APK) с обновлённой оболочкой.</div>';
      mountFab(c);
      return;
    }
    ensureStyle();
    var multi = multiOk(b);
    if(multi){
      if(curId !== MAIN && extra.indexOf(curId) < 0) curId = MAIN;
      try{ b.claudeSelect(curId); }catch(e){}
    }
    var st = readState();
    var text = st.text || "Дальше";
    c.innerHTML = '<div id="claudeTabView"></div>';

    mountFab(c); // ряд кнопок создаётся здесь; свои кнопки встают в него левее «полного экрана» и «домика»
    var infoBtn = addRowBtn("claudeInfoBtn", "Информация", ICON_INFO);
    var reloadBtn = pullRefresh(b) ? null : addRowBtn("claudeReloadBtn", "Обновить страницу", ICON_RELOAD);
    infoBtn.addEventListener("click", function(){ renderInfo(); });
    if(reloadBtn) reloadBtn.addEventListener("click", function(){ try{ b.claudeReload(); }catch(e){} });

    if(multi) mountRow(); else unmountRow();
    refreshPageBg();
    updateStatus();
    active = true;
    lastRect = "";
    startTimer();
    sizeAndPush();
    setTimeout(sizeAndPush, 120);
  }

  // цвет страницы Claude (читает оболочка) → подложка за колонкой вкладок и цвет окантовки вкладок
  var pageBg = "";
  function parseRgb(c){
    var m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,\/]+([\d.]+%?))?\s*\)$/i.exec(String(c || "").trim());
    if(!m) return null;
    var a = m[4] === undefined ? 1 : (m[4].slice(-1) === "%" ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
    if(!(a > 0.5)) return null;
    return [+m[1], +m[2], +m[3]];
  }
  function applyPageBg(){
    var known = parseRgb(pageBg), rgb = known || cssVarRgb("--theme-color") || [255, 255, 255];
    var lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
    var root = document.documentElement;
    // цвет страницы ещё не известен — переменная не ставится: в CSS запасной цвет темы (тёмный в тёмных темах)
    if(known) root.style.setProperty("--claude-page-bg", "rgb(" + rgb.join(",") + ")");
    else root.style.removeProperty("--claude-page-bg");
    root.style.setProperty("--claude-tab-edge", lum < 0.5 ? "rgba(255,255,255,.4)" : "rgba(0,0,0,.28)");
  }
  function refreshPageBg(){
    var st = readState();
    var bg = st && typeof st.bg === "string" ? st.bg : "";
    if(bg !== pageBg){ pageBg = bg; applyPageBg(); }
  }
  // подложка: от края страницы Claude до края окна, по высоте страницы (r — прямоугольник страницы)
  function placeBackdrop(r){
    var bd = document.getElementById("claudeSubBackdrop");
    var frame = document.querySelector(".settings-modal-frame");
    if(!bd || !frame) return;
    var fr = frame.getBoundingClientRect(), c = document.getElementById("settingsTabContent");
    var cr = c ? c.getBoundingClientRect() : fr;
    var sr = subRow(), onRight = true;
    if(sr){ var kr = sr.getBoundingClientRect(); if(kr.width > 0) onRight = kr.left > (cr.left + cr.right) / 2; }
    var left, width;
    if(onRight){ left = r.right - fr.left; width = fr.width - left; }
    else{ left = 0; width = r.left - fr.left; }
    if(!(width > 0) || !(r.height > 0)){ bd.style.display = "none"; return; }
    var bottom = r.bottom;
    var height = bottom - r.top;
    if(!(height > 0)){ bd.style.display = "none"; return; }
    bd.style.display = "";
    bd.style.left = Math.round(left) + "px";
    bd.style.width = Math.ceil(width) + "px";
    bd.style.top = Math.round(r.top - fr.top) + "px";
    bd.style.height = Math.round(height) + "px";
    bd.style.borderRadius = onRight ? "0 14px 0 0" : "14px 0 0 0"; // верхний внешний угол скруглён, как у вкладок-сайтов
  }


  // ---------- экраны «i» / «Агенты» (без нативной страницы): фон как у страницы Claude, текст не заходит под колонку вкладок ----------
  var screenActive = false, screenTimer = null, screenSaved = null;
  function cssVarRgb(name){
    var v = "";
    try{ v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }catch(e){}
    if(v.charAt(0) === "#"){
      var h = v.slice(1);
      if(h.length === 3) h = h.replace(/./g, "$&$&");
      if(h.length >= 6) return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
    }
    return parseRgb(v);
  }
  function mixRgb(a, b, t){ return "rgb(" + [0, 1, 2].map(function(i){ return Math.round(a[i] * (1 - t) + b[i] * t); }).join(",") + ")"; }
  function lumOf(rgb){ return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255; }
  function screenVars(){
    var page = parseRgb(pageBg) || cssVarRgb("--theme-color") || [255, 255, 255];
    var pageDark = lumOf(page) < 0.5;
    var par = cssVarRgb("--parchment");
    var appDark = par ? lumOf(par) < 0.5 : false;
    if(appDark === pageDark) return {};
    var wood = cssVarRgb("--wood") || (pageDark ? [200, 190, 230] : [70, 60, 100]);
    var woodD = cssVarRgb("--wood-dark") || wood;
    var v = {};
    if(pageDark){ // светлая тема приложения, тёмная страница Claude
      v["--ink"] = "#ebe6da"; v["--ink-soft"] = "#b4b0a6";
      v["--wood"] = mixRgb(wood, [255, 255, 255], 0.5); v["--wood-dark"] = mixRgb(woodD, [255, 255, 255], 0.4);
      v["--tab-bg"] = mixRgb(page, [255, 255, 255], 0.1); v["--parchment"] = v["--tab-bg"];
      v["--groove-shadow"] = "#555"; v["--edge"] = "rgba(255,255,255,.2)";
    }else{ // тёмная тема приложения, светлая страница Claude
      v["--ink"] = "#1f1f1f"; v["--ink-soft"] = "#555555";
      v["--wood"] = mixRgb(wood, [0, 0, 0], 0.55); v["--wood-dark"] = mixRgb(woodD, [0, 0, 0], 0.55);
      v["--tab-bg"] = mixRgb(page, [0, 0, 0], 0.06); v["--parchment"] = v["--tab-bg"];
      v["--groove-shadow"] = "#bbbbbb"; v["--edge"] = "rgba(0,0,0,.2)";
    }
    v["--gold"] = v["--wood"];
    return v;
  }
  function layoutScreen(){
    if(!screenActive) return;
    var c = document.getElementById("settingsTabContent"), frame = document.querySelector(".settings-modal-frame");
    var sr = subRow(), bd = document.getElementById("claudeSubBackdrop");
    if(!c || !frame) return;
    var cr = c.getBoundingClientRect(), fr = frame.getBoundingClientRect();
    var kr = sr ? sr.getBoundingClientRect() : null;
    var onRight = true, padNeed = 0;
    if(kr && kr.width > 0){
      onRight = kr.left > (cr.left + cr.right) / 2;
      // содержимое кончается в 6 px от колонки вкладок
      padNeed = onRight ? Math.ceil(cr.right - kr.left + 6) : Math.ceil(kr.right - cr.left + 6);
    }
    var base = screenSaved ? screenSaved.basePad : 0;
    var pad = Math.max(base, padNeed);
    c.style.setProperty(onRight ? "padding-right" : "padding-left", pad + "px");
    c.style.removeProperty(onRight ? "padding-left" : "padding-right");
    if(bd){
      var left, width;
      if(kr && kr.width > 0){
        if(onRight){ left = kr.left - 2 - fr.left; width = fr.right - kr.left + 2; }
        else{ left = 0; width = kr.right + 2 - fr.left; }
      }else{ bd.style.display = "none"; return; }
      bd.style.display = "";
      bd.style.left = Math.round(left) + "px";
      bd.style.width = Math.ceil(width) + "px";
      bd.style.top = Math.round(cr.top - fr.top) + "px";
      bd.style.height = Math.round(cr.height) + "px";
      bd.style.borderRadius = onRight ? "0 14px 0 0" : "14px 0 0 0";
    }
  }
  function styleScreen(){
    var c = document.getElementById("settingsTabContent");
    if(!c) return;
    refreshPageBg();
    if(!screenSaved){
      var cs = getComputedStyle(c);
      screenSaved = {
        props: [],
        bg: c.style.getPropertyValue("background"), bgPrio: c.style.getPropertyPriority("background"),
        pl: c.style.getPropertyValue("padding-left"), pr: c.style.getPropertyValue("padding-right"),
        basePad: Math.max(parseFloat(cs.paddingRight) || 0, parseFloat(cs.paddingLeft) || 0)
      };
      // у боковой стороны колонки свой базовый отступ; берём тот, что у стороны без колонки (левша/правша не важен — обычно они равны)
    }
    screenSaved.props.forEach(function(p){ c.style.removeProperty(p); });
    screenSaved.props = [];
    c.style.setProperty("background", "var(--claude-page-bg,var(--theme-color,#fff))");
    var v = screenVars();
    Object.keys(v).forEach(function(k){ c.style.setProperty(k, v[k]); screenSaved.props.push(k); });
    screenActive = true;
    layoutScreen();
    if(!screenTimer){
      screenTimer = setInterval(function(){
        if(!screenActive) return;
        var before = pageBg;
        refreshPageBg();
        if(pageBg !== before) styleScreen(); else layoutScreen();
      }, 1000);
    }
  }
  function clearScreen(){
    screenActive = false;
    if(screenTimer){ clearInterval(screenTimer); screenTimer = null; }
    var c = document.getElementById("settingsTabContent");
    if(screenSaved && c){
      screenSaved.props.forEach(function(p){ c.style.removeProperty(p); });
      c.style.removeProperty("background");
      if(screenSaved.bg) c.style.setProperty("background", screenSaved.bg, screenSaved.bgPrio);
      c.style.removeProperty("padding-left"); c.style.removeProperty("padding-right");
      if(screenSaved.pl) c.style.setProperty("padding-left", screenSaved.pl);
      if(screenSaved.pr) c.style.setProperty("padding-right", screenSaved.pr);
    }
    screenSaved = null;
  }
  window.addEventListener("resize", layoutScreen);
  window.addEventListener("resize", function(){ closeAttachMenu(); });

  // область под полем ввода растягивается до низа содержимого вкладки (под кнопки); прямоугольник и «окна» под кнопки отправляются оболочке
  function sizeAndPush(){
    var c = document.getElementById("settingsTabContent");
    var v = document.getElementById("claudeTabView");
    var b = bridge();
    if(!active || !c || !v || !b) return;
    var cr = c.getBoundingClientRect();
    var pad = parseFloat(getComputedStyle(c).paddingBottom) || 0;
    var top = v.getBoundingClientRect().top;
    var bottom = cr.bottom - pad;
    // ряд вкладок стоит справа (или слева у левши) на краю содержимого: claude.ai не должен заходить под него — нативный WebView лежит поверх страницы
    var cs = getComputedStyle(c);
    var innerL = cr.left + (parseFloat(cs.paddingLeft) || 0), innerR = cr.right - (parseFloat(cs.paddingRight) || 0);
    var baseL = innerL;
    var sr = subRow();
    if(sr){
      var kr = sr.getBoundingClientRect();
      if(kr.width > 0){
        // колонка снаружи окна (боковой режим): страница доходит до неё вплотную, зазор 2 px нужен только когда колонка стоит внутри окна
        if(kr.left > (cr.left + cr.right) / 2) innerR = Math.min(innerR, kr.left - (kr.left >= cr.right - 0.5 ? 0 : 2));
        else innerL = Math.max(innerL, kr.right + (kr.right <= cr.left + 0.5 ? 0 : 2));
      }
    }
    // края страницы Claude округляются НАРУЖУ (влево — вниз, вправо — вверх): раньше ширина шла вниз (`floor`), и у колонки вкладок оставалась щель до 1 CSS-px (2–3 px экрана), сквозь которую виден фон окна — тонкая сиреневая линия
    var mL = Math.floor(innerL - baseL);
    v.style.marginLeft = mL + "px";
    v.style.width = Math.max(120, Math.ceil(innerR - baseL - mL)) + "px";
    var row = document.getElementById("siteFabRow");
    var holes = "";
    if(row){
      if(holesOk(b)) holes = [agentToastHole(), attachMenuHole(), holesOf(row)].filter(Boolean).join(";");
      else{ // без «окон» нативный WebView лежит поверх страницы — сайт заканчивается над рядом кнопок
        var rr = row.getBoundingClientRect();
        if(rr.height > 0) bottom = Math.min(bottom, rr.top - 4);
      }
    }
    // низ тоже округляется наружу (вверх): иначе над рядом нижних вкладок остаётся горизонтальная щель до 1 CSS-px — тонкая сиреневая линия
    var h = Math.max(160, Math.ceil(bottom - top));
    v.style.height = h + "px";
    var r = v.getBoundingClientRect();
    placeBackdrop(r);
    var key = [r.left, r.top, r.width, r.height].map(Math.round).join(",") + "|" + holes;
    if(key === lastRect) return;
    lastRect = key;
    try{ b.claudeShow(r.left, r.top, r.width, r.height); }catch(e){}
    if(holeSupport){ try{ b.claudeHoles(holes); }catch(e){} }
  }

  function statusText(){
    var st = readState(), s = st.status || {}, msg;
    if(!st.created) msg = "Страница загружается…";
    else if(!st.auto) msg = "Автоотправка выключена";
    else if(s.hit && s.resetAt) msg = "Лимит: жду до " + hhmm(s.resetAt) + (s.info ? " · " + s.info : "");
    else if(s.info) msg = s.info;
    else msg = "Автоотправка включена, лимит не обнаружен";
    return st.auto ? msg : "";
  }
  // полосы больше нет — статус виден в подсказке кнопки «Авто» (title)
  function updateStatus(){
    var autoBtn = document.getElementById("claudeAutoBtn");
    if(!autoBtn) return;
    var on = autoBtn.classList.contains("pressed");
    var t = "Авто: " + (on ? "вкл" : "выкл") + " — отправлять текст после снятия лимита";
    var stt = statusText();
    if(on && stt) t += ". " + stt;
    autoBtn.title = t; autoBtn.setAttribute("aria-label", t);
  }

  // экран «i»: короткие пояснения к кнопкам; нативный claude.ai на это время прячется, «домик» возвращает на вкладку
  function renderInfo(){
    var c = document.getElementById("settingsTabContent");
    if(!c) return;
    hideNative();
    function item(icon, txt){
      return '<div class="task-info-item"><div class="task-info-icon">' + icon + '</div><div class="task-info-text">' + txt + '</div></div>';
    }
    var fs = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>';
    c.innerHTML =
      '<h3 class="common-tab-title">Claude — кнопки</h3>' +
      '<div class="task-info-body">' +
        (pullRefresh(bridge()) ? '' : item(ICON_RELOAD, "Перезагружает страницу Claude.")) +
        item(fs, "Полный экран: скрывает строку состояния телефона.") +
        item(ICON_HOME, "Домик: возвращает на главную страницу Claude.") +
        item(ICON_AGENTS, "Повторное нажатие на язычок «Claude» открывает экран «Агенты»: «Привет» всем или каждому агенту отдельно, время сброса токенов у каждого. Подробности — в «i» на том экране.") +
        item(ICON_PLUS, "Ряд слева: «+» открывает ещё одну вкладку Claude без входа. Вход в каждой вкладке свой и сохраняется. Долгое нажатие на вкладку и ещё одно нажатие — закрыть её (первую закрыть нельзя).") +
      '</div>' +
      '<div class="mdeditor-fab-row">' +
        '<button type="button" class="mdeditor-fab-btn" id="claudeInfoHomeBtn" title="Назад к Claude">' + ICON_HOME + '</button>' +
      '</div>';
    document.getElementById("claudeInfoHomeBtn").addEventListener("click", function(){ render(); });
    styleScreen();
  }

  // ---------- второй экран: агенты и «Привет» ----------
  // «Отправить всем «Привет»»: оболочка (AgentHello) шлёт «Привет» в новый чат каждого свободного агента. Агента это не занимает —
  // он по-прежнему считается незадействованным, — но у него сразу идёт окно токенов 5 ч 1 мин: через это время токены обновятся.
  var agentsOpen = false, agentsTimer = null, agentsMsg = "";
  function stopAgentsTimer(){ if(agentsTimer){ clearInterval(agentsTimer); agentsTimer = null; } if(commitPoll){ clearTimeout(commitPoll); commitPoll = null; } if(commitFixitPoll){ clearTimeout(commitFixitPoll); commitFixitPoll = null; } }
  function helloBridge(){
    var b = bridge();
    return (b && typeof b.claudeHelloAll === "function" && typeof b.claudeHelloState === "function") ? b : null;
  }
  // {id вкладки: {at, end, pending, busy, err}}; пусто — оболочка не умеет или не ответила
  function helloState(){
    var b = helloBridge();
    if(!b) return {};
    try{
      var o = JSON.parse(b.claudeHelloState() || "{}");
      return (o && o.tabs && typeof o.tabs === "object") ? o.tabs : {};
    }catch(e){ return {}; }
  }
  // с какого момента считать окно токенов агента, которому сейчас дают задачу: если у него идёт окно от «Привета» — от «Привета», иначе от этой задачи
  function helloStart(tabId, now){
    var rec = helloState()[tabId];
    if(rec && rec.at > 0 && rec.end > now) return rec.at;
    return now;
  }
  function leftText(ms){
    var m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60);
    m = m % 60;
    return h > 0 ? (h + " ч " + m + " мин") : (m + " мин");
  }
  function agentName(id){ var i = tabIds().indexOf(id); return "Claude " + (i < 0 ? 1 : i + 1); }
  // что показывает кнопка агента: {t: текст, sent: закрашена ли}. Закрашена — токены уже идут к сбросу, показано время сброса.
  function agentBtn(id, rec, lm, now){
    if(rec && rec.pending) return { t: "…", sent: false, wait: true };
    var tok = (rec && typeof rec.tok === "number" && rec.tok > now) ? rec.tok : 0;
    if(tok) return { t: hhmm(tok), sent: true }; // токены кончились: на кнопке время, когда обновятся
    if(rec && rec.end > now) return { t: hhmm(rec.end), sent: true };
    var last = lastOf(lm, id);
    if(last && now - last < FREE_MS) return { t: hhmm(last + FREE_MS), sent: true }; // окно идёт от задачи
    return { t: "Привет", sent: false };
  }
  var lastAgentsHtml = "";
  function paintAgents(){
    var box = document.getElementById("claudeAgentsList");
    if(!box) return;
    var st = helloState(), lm = lastLoad(), now = Date.now(), html = "", err = "";
    tabIds().forEach(function(id, i){
      var r = st[id], v = agentBtn(id, r, lm, now);
      if(!v.sent && r && r.err && !r.pending) err = "Агент " + (i + 1) + ": «Привет» не отправлен — " + esc(r.err);
      html += '<div class="claude-agent-cell"><span class="claude-agent-name">Агент ' + (i + 1) + ':' + (i + 1 < 10 ? '<span class="claude-agent-pad" aria-hidden="true">0</span>' : '') + '</span>' +
        '<button type="button" class="claude-agent-btn' + (v.sent ? ' sent' : '') + '" data-id="' + esc(id) + '"' + ((v.sent || v.wait) ? ' disabled' : '') + '>' + v.t + '</button></div>';
    });
    if(html !== lastAgentsHtml){ box.innerHTML = html; lastAgentsHtml = html; }
    var msg = document.getElementById("claudeHelloMsg");
    if(msg) msg.textContent = agentsMsg || err;
    paintRestStatus();
    paintHelloStatus();
    paintCommit();
    paintCommitFixit();
    paintRuns();
    markWaiting();
  }
  // only — id одного агента (кнопка «Привет» в его клетке); без него — всем, у кого «Привета» ещё нет
  function sendHelloAll(only){
    var b = helloBridge();
    if(!b){ agentsMsg = "Нужна обновлённая оболочка приложения."; paintAgents(); return; }
    var lm = lastLoad(), now = Date.now(), skip = [];
    tabIds().forEach(function(id){
      var t = lastOf(lm, id);
      if((t && now - t < FREE_MS) || (only && id !== only)) skip.push(id); // окно уже идёт от задачи / «Привет» нужен не этому агенту
    });
    var res = {};
    try{ res = JSON.parse(b.claudeHelloAll(JSON.stringify(skip)) || "{}") || {}; }catch(e){ res = {}; }
    if(res.offline){ agentsMsg = "Нет интернета — «Привет» не отправлен."; paintAgents(); return; }
    function names(a){ return (Array.isArray(a) ? a : []).map(agentName).join(", "); }
    var out = [];
    if(res.sent && res.sent.length) out.push("Отправляю: " + names(res.sent) + ".");
    var rest = [];
    if(res.busy && res.busy.length) rest.push(names(res.busy) + " — работает над задачей");
    if(!only && res.skipped && res.skipped.length) rest.push(names(res.skipped) + " — токены ещё не обновились или окно уже идёт от задачи");
    if(res.active && res.active.length) rest.push(names(res.active) + " — «Привет» уже отправлен");
    if(rest.length) out.push("Пропущены: " + rest.join("; ") + ".");
    agentsMsg = out.length ? out.join(" ") : "Не удалось отправить «Привет».";
    paintAgents();
  }
  // ---------- «Закоммитить fix.zip» ----------
  // Кнопка под «Отправить всем «Привет»»: оболочка (AutoCommit.commitFromDownloads) берёт самый свежий fix.zip из «Загрузок» и коммитит его в репозиторий.
  // Ход и итог страница узнаёт опросом commitFixZipState: busy — идёт коммит; last — последний результат автокоммита (общий с настройками).
  var commitSince = 0, commitPoll = null;
  // Windows: острова нет, ход запусков агентов показывается здесь (в APK метода claudeRuns нет).
  function paintRuns(){
    var box = document.getElementById("claudeRunsList"), b = bridge(), list = [];
    if(!box || !b || typeof b.claudeRuns !== "function") return;
    try{ list = JSON.parse(b.claudeRuns()) || []; }catch(e){ list = []; }
    if(!Array.isArray(list)) list = list.list || [];
    var names = { Done: "готово", Error: "задача не выполнена", NoTokens: "кончились токены", Next: "ждёт «Далее»", Ask: "ждёт ответа" };
    var last = {};
    list.forEach(function(r){ if(!r.released) last[r.tab] = r; });
    var text = Object.keys(last).map(function(tab){
      var r = last[tab];
      return agentName(tab) + ": " + (r.state === "Run" ? "в работе, шаг " + r.step : (names[r.state] || r.state));
    }).join("\n");
    box.style.whiteSpace = "pre-line";
    if(box.textContent !== text) box.textContent = text;
  }
  function commitBridge(){
    var b = bridge();
    return (b && typeof b.commitFixZip === "function" && typeof b.commitFixZipState === "function") ? b : null;
  }
  function paintCommit(){
    var btn = document.getElementById("claudeCommitBtn"), msg = document.getElementById("claudeCommitMsg");
    if(!btn || !msg) return;
    var b = commitBridge(), st = {};
    if(b){ try{ st = JSON.parse(b.commitFixZipState() || "{}") || {}; }catch(e){ st = {}; } }
    var busy = !!st.busy;
    btn.disabled = busy;
    btn.textContent = busy ? "Коммичу…" : "Закоммитить fix.zip";
    if(busy){
      if(!commitPoll) commitPoll = setTimeout(function(){ commitPoll = null; paintCommit(); }, 700); // пока идёт коммит — опрос чаще
      return;
    }
    var last = st.last;
    if(commitSince && last && last.time >= commitSince){
      var t = String(last.text || "");
      msg.textContent = last.status === "ok" ? ("Закоммичено: " + t + ".") : last.status === "nothing" ? "Нечего коммитить: всё из fix.zip уже в репозитории." : ("Не удалось: " + t + ".");
    }
  }
  function commitFix(){
    var b = commitBridge(), msg = document.getElementById("claudeCommitMsg");
    if(!b){ if(msg) msg.textContent = "Нужна обновлённая оболочка приложения."; return; }
    commitSince = Date.now() - 1000; // запас на разницу в миллисекундах между страницей и оболочкой
    if(msg) msg.textContent = "";
    var ok = false;
    try{ ok = !!b.commitFixZip(); }catch(e){ ok = false; }
    if(!ok && msg){ msg.textContent = "Предыдущий коммит ещё идёт."; }
    paintCommit();
  }
  // ---------- «Закоммитить fixit.zip» (проект swipeglide) ----------
  // Как «Закоммитить fix.zip», но архив fixit.zip из «Загрузок» уходит в репозиторий блока «Автокоммит fixit.zip» (мост commitFixitZip / commitFixitZipState).
  var commitFixitSince = 0, commitFixitPoll = null;
  function commitFixitBridge(){
    var b = bridge();
    return (b && typeof b.commitFixitZip === "function" && typeof b.commitFixitZipState === "function") ? b : null;
  }
  function paintCommitFixit(){
    var btn = document.getElementById("claudeCommitFixitBtn"), msg = document.getElementById("claudeCommitFixitMsg");
    if(!btn || !msg) return;
    var b = commitFixitBridge(), st = {};
    if(b){ try{ st = JSON.parse(b.commitFixitZipState() || "{}") || {}; }catch(e){ st = {}; } }
    var busy = !!st.busy;
    btn.disabled = busy;
    btn.textContent = busy ? "Коммичу…" : "Закоммитить fixit.zip";
    if(busy){
      if(!commitFixitPoll) commitFixitPoll = setTimeout(function(){ commitFixitPoll = null; paintCommitFixit(); }, 700);
      return;
    }
    var last = st.last;
    if(commitFixitSince && last && last.time >= commitFixitSince){
      var t = String(last.text || "");
      msg.textContent = last.status === "ok" ? ("Закоммичено: " + t + ".") : last.status === "nothing" ? "Нечего коммитить: всё из fixit.zip уже в репозитории." : ("Не удалось: " + t + ".");
    }
  }
  function commitFixit(){
    var b = commitFixitBridge(), msg = document.getElementById("claudeCommitFixitMsg");
    if(!b){ if(msg) msg.textContent = "Нужна обновлённая оболочка приложения."; return; }
    commitFixitSince = Date.now() - 1000;
    if(msg) msg.textContent = "";
    var ok = false;
    try{ ok = !!b.commitFixitZip(); }catch(e){ ok = false; }
    if(!ok && msg){ msg.textContent = "Предыдущий коммит ещё идёт."; }
    paintCommitFixit();
  }
  // ---------- «Отправить всем агентам» ----------
  // Внизу экрана «Агенты»: поле и кнопка «Отправить». Текст уходит каждому агенту обычной задачей (без архива репозитория) в новый диалог через очередь
  // оболочки: свободному агенту — сразу, занятому — когда он освободится (очередь живёт в оболочке и идёт сама, пока страница спит).
  // Не получают: агенты, выключенные вручную (серые), и те, у кого ждут токены (tokenWaitEnd) — экран пишет, кому и почему не ушло.
  var allDraft = "", allMsg = "", allBase = "", allFails = [], allOwn = {}; // allOwn: id задачи → агент; итог таких задач разбирает этот экран
  function allCompose(){
    allMsg = allBase + (allFails.length ? (" Не удалось отправить: " + allFails.join("; ") + ".") : "");
    var el = document.getElementById("claudeAllMsg");
    if(el) el.textContent = allMsg;
  }
  function allSend(){
    var ta = document.getElementById("claudeAllText");
    if(ta) allDraft = ta.value;
    var text = String(allDraft || "").trim();
    allFails = [];
    if(!text){ allBase = "Введите текст."; allCompose(); return; }
    if(!canQueue()){ allBase = "Нужна обновлённая оболочка приложения."; allCompose(); return; }
    if(!netOnline()){ allBase = "Нет интернета — не отправлено."; allCompose(); return; }
    var now = Date.now(), stamp = now.toString(36), sent = [], waiting = [], tok = [], off = [], bad = [];
    tabIds().forEach(function(id, i){
      if(isOff(id)){ off.push(id); return; }
      if(tokenWaitEnd(id) > now){ tok.push(id); return; }
      var rid = "agentsall" + stamp + "x" + i, st = queueTask(id, rid, text, [], true);
      if(st === "sent") sent.push(id);
      else if(st === "queued") waiting.push(id);
      else { bad.push(id); return; }
      allOwn[rid] = id;
    });
    function names(a){ return a.map(agentName).join(", "); }
    var parts = [], skip = [];
    if(!sent.length && !waiting.length) parts.push("Никому не отправлено.");
    if(sent.length) parts.push("Отправляю: " + names(sent) + ".");
    if(waiting.length) parts.push("Ждут, пока агент освободится: " + names(waiting) + ".");
    if(tok.length) skip.push(names(tok) + " — токены ещё не обновились");
    if(off.length) skip.push(names(off) + " — выключен вручную");
    if(bad.length) skip.push(names(bad) + " — оболочка не приняла задачу");
    if(skip.length) parts.push("Пропущены: " + skip.join("; ") + ".");
    allBase = parts.join(" ");
    if(sent.length || waiting.length){ allDraft = ""; if(ta) ta.value = ""; } // ушло — поле очищаем; не ушло никому — текст остаётся
    allCompose();
  }
  // итог отправки одной такой задачи (taskPoll): не ушла — дописываем в сообщение под кнопкой
  function allResult(id, ok, msg){
    var tab = allOwn[id];
    delete allOwn[id];
    if(ok || !tab) return;
    allFails.push(agentName(tab) + (msg ? " — " + msg : ""));
    allCompose();
  }
  // ---------- график «Агенты не должны работать» ----------
  // Перерыв по дням недели (ПН…ВС): начало и конец. В перерыв задачи fix.zip не отдаются агентам, а ждут в очереди оболочки (ClaudeQueue) и уходят
  // по одной, когда перерыв кончится — оболочка делает это сама, и при погашенном экране. Обычные задачи, «Привет» и чаты перерывом не ограничены.
  // График хранится в оболочке (SharedPreferences): страница только показывает и меняет его.
  var REST_DAYS = ["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"];
  var restDays = null; // [{on, s, e}] — минуты от полуночи; null — оболочка не умеет или не ответила
  var restMsg = "";
  function restBridge(){
    var b = bridge();
    return (b && typeof b.claudeRestGet === "function" && typeof b.claudeRestSet === "function") ? b : null;
  }
  function restRead(){
    var b = restBridge();
    if(!b) return null;
    try{
      var o = JSON.parse(b.claudeRestGet() || "{}");
      return (o && Array.isArray(o.days) && o.days.length === 7) ? o : null;
    }catch(e){ return null; }
  }
  // {rest: сейчас перерыв, end: когда кончится (мс)}; без моста — перерыва нет
  function restState(){
    var o = restRead();
    return o ? { rest: !!o.rest, end: Number(o.end) || 0 } : { rest: false, end: 0 };
  }
  // Перерывы вокруг момента now (от вчерашних, заходящих за полночь, до недели вперёд): [[начало, конец)] в мс. Зеркало AgentSchedule.intervals (AgentSchedule.kt).
  function restIntervals(days, now){
    var out = [];
    for(var off = -9; off <= 9; off++){
      var base = new Date(now);
      base.setHours(0, 0, 0, 0);
      base.setDate(base.getDate() + off);
      var d = days[(base.getDay() + 6) % 7]; // ПН = 0 … ВС = 6
      if(!d || !d.on || d.s === d.e) continue;
      var st = new Date(base.getTime());
      st.setHours(Math.floor(d.s / 60), d.s % 60, 0, 0);
      var en = new Date(base.getTime());
      if(d.e < d.s) en.setDate(en.getDate() + 1);
      en.setHours(Math.floor(d.e / 60), d.e % 60, 0, 0);
      out.push([st.getTime(), en.getTime()]);
    }
    return out;
  }
  // Когда кончится перерыв, в котором находится момент t (с учётом перерывов встык); 0 — в момент t перерыва нет. Зеркало AgentSchedule.restEnd.
  function restEndFrom(days, t){
    var iv = restIntervals(days, t), cur = 0, i;
    for(i = 0; i < iv.length; i++) if(iv[i][0] <= t && t < iv[i][1] && iv[i][1] > cur) cur = iv[i][1];
    if(!cur) return 0;
    for(var g = 0; g < 20; g++){
      var next = cur;
      for(i = 0; i < iv.length; i++) if(iv[i][0] <= cur && cur < iv[i][1] && iv[i][1] > next) next = iv[i][1];
      if(next === cur) break;
      cur = next;
    }
    return cur;
  }
  // Конец перерыва для момента t (мс) по графику из оболочки; 0 — перерыва нет (или график недоступен: без моста перерыва нет)
  function restEndAt(t){
    t = Number(t) || 0;
    if(!(t > 0)) return 0;
    var o = restRead();
    return o ? restEndFrom(o.days, t) : 0;
  }
  // Когда агент реально сможет начать задачу fix.zip, если «хочет» в момент t: t, если перерыва нет, иначе конец перерыва
  function afterRest(t){
    var e = restEndAt(t);
    return e > t ? e : t;
  }
  function p2(n){ return (n < 10 ? "0" : "") + n; }
  function minText(m){ m = Math.max(0, Math.min(1439, Math.floor(Number(m) || 0))); return p2(Math.floor(m / 60)) + ":" + p2(m % 60); }
  function minParse(v){
    var m = /^(\d{1,2}):(\d{2})/.exec(String(v || ""));
    if(!m) return -1;
    var h = +m[1], mi = +m[2];
    return (h < 24 && mi < 60) ? h * 60 + mi : -1;
  }
  function restTimeCell(i, k, d){
    var v = minText(d[k]);
    return '<label class="claude-rest-time"><span>' + v + '</span><input type="time" step="60" value="' + v + '" data-day="' + i + '" data-k="' + k + '"' + (d.on ? '' : ' disabled') + '></label>';
  }
  // ---------- «Привет» по расписанию ----------
  // Под каждым днём графика — «+»: время, в которое в этот день недели оболочка (AgentHelloSchedule) сама отправит «Привет» всем агентам, в том числе
  // при свёрнутом приложении и погашенном экране. Расписание хранится в оболочке; страница только показывает и меняет его.
  var helloTimes = null; // [[минуты от полуночи] × 7] (ПН…ВС); null — оболочка не умеет или не ответила
  var helloMsg = "";
  var HELLO_MAX = 12;
  function helloSchedBridge(){
    var b = bridge();
    return (b && typeof b.claudeHelloSchedGet === "function" && typeof b.claudeHelloSchedSet === "function") ? b : null;
  }
  function helloSchedRead(){
    var b = helloSchedBridge();
    if(!b) return null;
    try{
      var o = JSON.parse(b.claudeHelloSchedGet() || "{}");
      return (o && Array.isArray(o.days) && o.days.length === 7) ? o : null;
    }catch(e){ return null; }
  }
  function helloNorm(list){
    var seen = {}, out = [];
    (Array.isArray(list) ? list : []).forEach(function(v){
      var m = Math.floor(Number(v));
      if(m >= 0 && m <= 1439 && !seen[m]){ seen[m] = 1; out.push(m); }
    });
    out.sort(function(a, b){ return a - b; });
    return out.slice(0, HELLO_MAX);
  }
  function helloLoad(){
    var o = helloSchedRead();
    helloTimes = o ? o.days.map(helloNorm) : null;
  }
  function helloSchedSave(){
    var b = helloSchedBridge();
    if(!b || !helloTimes) return;
    var ok = false;
    try{ ok = !!b.claudeHelloSchedSet(JSON.stringify(helloTimes)); }catch(e){ ok = false; }
    helloMsg = ok ? "" : "Не удалось сохранить расписание «Привета».";
    paintHelloStatus();
  }
  function helloCell(i){
    var list = (helloTimes && helloTimes[i]) || [], h = '<div class="claude-hello-box">';
    list.forEach(function(m, j){
      var v = minText(m);
      h += '<label class="claude-hello-chip"><span>' + v + '</span><input type="time" step="60" value="' + v + '" data-hday="' + i + '" data-hidx="' + j + '">' +
        '<button type="button" class="claude-hello-x" data-hdel="' + i + ':' + j + '" title="Убрать время">×</button></label>';
    });
    if(helloTimes && list.length < HELLO_MAX){
      h += '<label class="claude-hello-add" title="Добавить время «Привета»"><span>+</span><input type="time" step="60" value="" data-hday="' + i + '" data-hidx="new"></label>';
    }
    return h + '</div>';
  }
  function dayTimeText(ts){
    var d = new Date(ts), same = d.toDateString() === new Date().toDateString();
    return (same ? "" : REST_DAYS[(d.getDay() + 6) % 7] + " ") + hhmm(ts);
  }
  function helloNames(a){ return (Array.isArray(a) ? a : []).map(function(x){ return agentName(typeof x === "string" ? x : x.id); }); }
  // строка под графиком: ближайший «Привет», идущая отправка, итог последней
  function paintHelloStatus(){
    var el = document.getElementById("claudeHelloSchedStatus");
    if(!el) return;
    if(!helloSchedBridge()){ el.textContent = "Для «Привета» по расписанию нужна обновлённая оболочка приложения."; return; }
    var o = helloSchedRead(), parts = [];
    if(helloMsg) parts.push(helloMsg);
    if(o){
      var run = o.run, last = o.last, next = Number(o.next) || 0;
      var any = o.days.some(function(a){ return Array.isArray(a) && a.length > 0; });
      if(run){
        var w = (Array.isArray(run.wait) ? run.wait : []).map(function(x){ return agentName(x.id) + " — " + x.why; });
        if(run.noOverlay) parts.push("«Привет» в " + dayTimeText(run.slot) + " не отправлен: нужно разрешение «Поверх других приложений» (настройки Android → приложение → «Поверх других приложений»). Откройте приложение — «Привет» уйдёт сам.");
        else if(run.closed) parts.push("«Привет» в " + dayTimeText(run.slot) + " ещё не отправлен: приложение не смогло отправить его само. Откройте его — «Привет» уйдёт сам.");
        else parts.push("«Привет» в " + dayTimeText(run.slot) + " отправляется" + (w.length ? " (ждут: " + w.join("; ") + ")" : "") + ".");
      }else if(last && last.slot){
        var bad = Array.isArray(last.bad) ? last.bad : [], ok = helloNames(last.ok);
        var t = "«Привет» по расписанию в " + dayTimeText(last.slot) + ": ";
        if(last.closed) t += "не отправлен — приложение не смогло отправить его само.";
        else if(!bad.length) t += ok.length ? "отправлен всем агентам (" + ok.length + ")." : "отправлять было некому.";
        else t += (ok.length ? "отправлен: " + ok.join(", ") + "; " : "") + "не отправлен: " + bad.map(function(x){ return agentName(x.id) + " — " + x.why; }).join("; ") + ".";
        parts.push(t);
      }
      var later = Array.isArray(o.defer) ? o.defer : [];
      if(later.length){
        var lt = Math.min.apply(null, later.map(function(x){ return Number(x.at) || 0; }).filter(function(v){ return v > 0; }).concat([Infinity]));
        parts.push("«Привет» агентам без токенов (" + helloNames(later).join(", ") + ") уйдёт сам, как только токены появятся" + (isFinite(lt) && lt > Date.now() ? " (не раньше " + dayTimeText(lt) + ")" : "") + ".");
      }
      if(next) parts.push("Следующий «Привет»: " + dayTimeText(next) + ".");
      else if(!any) parts.push("Время «Привета» не задано: нажмите «+» под днём недели.");
      if(any){
        if(o.overlay === false) parts.push("Чтобы «Привет» уходил при закрытом приложении, включите разрешение «Поверх других приложений».");
        if(o.widget === false) parts.push("Для надёжности после перезагрузки добавьте на рабочий стол виджет «Стопка QR-карточек».");
      }
    }
    el.textContent = parts.join(" ");
  }
  function bindHello(){
    var box = document.getElementById("claudeRestGrid");
    if(!box) return;
    helloMsg = "";
    helloLoad();
    box.addEventListener("click", function(ev){
      var t = ev.target;
      if(!t || !t.getAttribute) return;
      var del = t.getAttribute("data-hdel");
      if(!del || !helloTimes) return;
      ev.preventDefault();
      ev.stopPropagation();
      var p = del.split(":"), i = +p[0], j = +p[1];
      if(!helloTimes[i] || !(j >= 0 && j < helloTimes[i].length)) return;
      helloTimes[i].splice(j, 1);
      helloSchedSave();
      paintRestGrid();
    });
    box.addEventListener("change", function(ev){
      var inp = ev.target;
      if(!inp || inp.tagName !== "INPUT" || !inp.getAttribute || inp.getAttribute("data-hday") === null || !helloTimes) return;
      var i = +inp.getAttribute("data-hday"), idx = inp.getAttribute("data-hidx"), m = minParse(inp.value);
      if(!helloTimes[i]) return;
      if(m < 0){ if(idx === "new") inp.value = ""; else inp.value = minText(helloTimes[i][+idx]); return; } // время стёрто — всё как было
      if(idx === "new") helloTimes[i].push(m); else helloTimes[i][+idx] = m;
      helloTimes[i] = helloNorm(helloTimes[i]);
      helloSchedSave();
      paintRestGrid();
    });
  }
  function paintRestGrid(){
    var box = document.getElementById("claudeRestGrid");
    if(!box || !restDays) return;
    var html = "";
    restDays.forEach(function(d, i){
      html += '<div class="claude-rest-col' + (d.on ? '' : ' off') + '">' +
        '<button type="button" class="claude-rest-day' + (d.on ? ' on' : '') + '" data-day="' + i + '">' + REST_DAYS[i] + '</button>' +
        restTimeCell(i, "s", d) + restTimeCell(i, "e", d) + helloCell(i) + '</div>';
    });
    box.innerHTML = html;
  }
  function restSave(){
    var b = restBridge();
    if(!b || !restDays) return;
    var ok = false;
    try{ ok = !!b.claudeRestSet(JSON.stringify(restDays.map(function(d){ return { on: !!d.on, s: d.s, e: d.e }; }))); }catch(e){ ok = false; }
    restMsg = ok ? "" : "Не удалось сохранить график.";
    paintRestStatus();
  }
  // строка под графиком: сейчас перерыв или рабочее время
  function paintRestStatus(){
    var el = document.getElementById("claudeRestStatus");
    if(!el) return;
    if(!restBridge()){ el.textContent = "Нужна обновлённая оболочка приложения."; return; }
    var st = restState(), t = "";
    if(st.rest && st.end){
      var d = new Date(st.end), same = d.toDateString() === new Date().toDateString();
      t = "Сейчас перерыв до " + (same ? "" : REST_DAYS[(d.getDay() + 6) % 7] + " ") + hhmm(st.end) + ": задачи fix.zip ждут в очереди.";
    }else{
      t = "Сейчас рабочее время: задачи fix.zip уходят агентам.";
    }
    el.textContent = restMsg ? restMsg + " " + t : t;
  }
  function bindRest(){
    var box = document.getElementById("claudeRestGrid");
    if(!box) return;
    restDays = null;
    var o = restRead();
    if(o){
      restDays = o.days.map(function(d){
        var s = minParse(minText(d && d.s)), e = minParse(minText(d && d.e));
        return { on: !!(d && d.on), s: s < 0 ? 900 : s, e: e < 0 ? 1260 : e };
      });
    }
    restMsg = "";
    bindHello(); // расписание «Привета»: читается до первой отрисовки графика
    paintRestGrid();
    paintRestStatus();
    paintHelloStatus();
    box.addEventListener("click", function(ev){
      var t = ev.target;
      while(t && t !== box && !(t.getAttribute && t.getAttribute("data-day") && t.tagName === "BUTTON")) t = t.parentNode;
      if(!t || t === box || !restDays) return;
      var d = restDays[+t.getAttribute("data-day")];
      if(!d) return;
      d.on = !d.on;
      paintRestGrid();
      restSave();
    });
    box.addEventListener("change", function(ev){
      var inp = ev.target;
      if(!inp || inp.tagName !== "INPUT" || !restDays) return;
      var d = restDays[+inp.getAttribute("data-day")], k = inp.getAttribute("data-k"), m = minParse(inp.value);
      if(!d || (k !== "s" && k !== "e")) return;
      if(m < 0){ inp.value = minText(d[k]); return; } // время стёрто — оставляем прежнее
      d[k] = m;
      var sp = inp.previousSibling;
      if(sp && sp.tagName === "SPAN") sp.textContent = minText(m);
      restSave();
    });
  }

  function renderAgents(){
    var c = document.getElementById("settingsTabContent");
    if(!c) return;
    ensureStyle();
    hideNative();
    stopAgentsTimer();
    agentsOpen = true;
    agentsMsg = "";
    allBase = ""; allFails = []; allMsg = "";
    lastAgentsHtml = "";
    commitSince = 0;
    if(commitPoll){ clearTimeout(commitPoll); commitPoll = null; }
    commitFixitSince = 0;
    if(commitFixitPoll){ clearTimeout(commitFixitPoll); commitFixitPoll = null; }
    c.innerHTML =
      '<h3 class="common-tab-title">Агенты Claude</h3>' +
      '<div class="task-info-body">' +
        '<button type="button" class="claude-pick-mode" id="claudeHelloAllBtn">Отправить всем «Привет»</button>' +
        '<div class="claude-agents-msg" id="claudeHelloMsg"></div>' +
        '<button type="button" class="claude-pick-mode" id="claudeCommitBtn">Закоммитить fix.zip</button>' +
        '<div class="claude-agents-msg" id="claudeCommitMsg"></div>' +
        '<button type="button" class="claude-pick-mode" id="claudeCommitFixitBtn">Закоммитить fixit.zip</button>' +
        '<div class="claude-agents-msg" id="claudeCommitFixitMsg"></div>' +
        '<div class="claude-agents-grid" id="claudeAgentsList"></div>' +
        '<div class="claude-agents-msg" id="claudeRunsList"></div>' +
        '<h4 class="claude-rest-title">Агенты не должны работать</h4>' +
        '<div class="claude-rest-grid" id="claudeRestGrid"></div>' +
        '<div class="claude-agents-msg" id="claudeRestStatus"></div>' +
        '<div class="claude-agents-msg" id="claudeHelloSchedStatus"></div>' +
        '<h4 class="claude-rest-title">Отправить всем агентам</h4>' +
        '<textarea class="claude-all-text" id="claudeAllText" rows="4" maxlength="100000" placeholder="Текст для всех агентов"></textarea>' +
        '<button type="button" class="claude-pick-mode" id="claudeAllBtn">Отправить</button>' +
        '<div class="claude-agents-msg" id="claudeAllMsg"></div>' +
      '</div>' +
      '<div class="mdeditor-fab-row">' +
        '<button type="button" class="mdeditor-fab-btn" id="claudeAgentsInfoBtn" title="Информация">' + ICON_INFO + '</button>' +
        '<button type="button" class="mdeditor-fab-btn" id="claudeAgentsHomeBtn" title="Назад к Claude">' + ICON_HOME + '</button>' +
      '</div>';
    document.getElementById("claudeHelloAllBtn").addEventListener("click", function(){ agentsMsg = ""; sendHelloAll(); });
    document.getElementById("claudeCommitBtn").addEventListener("click", commitFix);
    document.getElementById("claudeCommitFixitBtn").addEventListener("click", commitFixit);
    var allTa = document.getElementById("claudeAllText");
    allTa.value = allDraft; // набранное не пропадает при переходе в «i» и обратно
    allTa.addEventListener("input", function(){ allDraft = allTa.value; });
    document.getElementById("claudeAllBtn").addEventListener("click", allSend);
    document.getElementById("claudeAgentsList").addEventListener("click", function(e){
      var t = e.target;
      while(t && t !== this && !(t.getAttribute && t.getAttribute("data-id"))) t = t.parentNode;
      var id = t && t.getAttribute && t.getAttribute("data-id");
      if(id && !t.disabled){ agentsMsg = ""; sendHelloAll(id); }
    });
    bindRest();
    document.getElementById("claudeAgentsInfoBtn").addEventListener("click", renderAgentsInfo);
    document.getElementById("claudeAgentsHomeBtn").addEventListener("click", function(){ render(); });
    paintAgents();
    agentsTimer = setInterval(paintAgents, 2000);
    styleScreen();
  }
  // «i» экрана «Агенты»: как это работает; «домик» возвращает на экран «Агенты»
  function renderAgentsInfo(){
    var c = document.getElementById("settingsTabContent");
    if(!c) return;
    stopAgentsTimer();
    function item(icon, txt){
      return '<div class="task-info-item"><div class="task-info-icon">' + icon + '</div><div class="task-info-text">' + txt + '</div></div>';
    }
    c.innerHTML =
      '<h3 class="common-tab-title">Агенты — как это работает</h3>' +
      '<div class="task-info-body">' +
        item(ICON_AGENTS, "«Привет» не делает агента занятым: он по-прежнему свободен для задач. Но у него сразу начинается окно токенов 5 ч 1 мин — через это время токены обновятся. Дадите задачу раньше — отсчёт останется от «Привета».") +
        item(ICON_SEND, "«Отправить всем «Привет»» шлёт «Привет» всем агентам, у которых кнопка не закрашена и которые не работают над задачей.") +
        item(ICON_AGENTS, "«Агенты не должны работать»: под каждым днём недели — начало и конец перерыва (по умолчанию ПН–ПТ с 15:00 до 21:00). Нажмите на время, чтобы изменить, на название дня — чтобы выключить или включить перерыв в этот день. В перерыв задачи fix.zip, отправленные агентам или поставленные на это время, не уходят сразу, а встают в очередь и с концом перерыва отправляются по одной по мере продвижения очереди. Это работает и при заблокированном телефоне. Переписываться с агентами в чатах, отправлять «Обычную задачу» и «Привет» можно в любое время.") +
        item(ICON_SEND, "«Привет» по расписанию: нажмите «+» под днём недели и выберите время — в это время в этот день недели «Привет» уйдёт всем агентам сам, в фоне, при свёрнутом приложении и заблокированном телефоне. Приложение открывать не нужно: оно держит страницы агентов в фоне и отправляет «Привет» само, экран не включается. Для этого нужно разрешение «Поверх других приложений» (на Xiaomi/HyperOS — ещё «Автозапуск» и «Всплывающие окна в фоне»). После перезагрузки телефона расписание восстанавливает приложение; на Xiaomi/HyperOS это надёжно только с виджетом «Стопка QR-карточек» на рабочем столе — добавьте его, иначе откройте приложение один раз после включения телефона. Если приложение остановлено принудительно («Остановить» в настройках Android), будильники пропадают — это ограничение системы: откройте приложение, и расписание восстановится. Агент, который работает над задачей или у которого кончились токены, получит «Привет» позже — повтор идёт до 2 часов. Если время пропущено, потому что телефон был выключен (не больше 2 часов назад), «Привет» уйдёт при следующем запуске. Итог последней отправки виден под графиком.") +
        item(ICON_SEND, "«Закоммитить fix.zip»: берёт самый свежий fix.zip из папки «Загрузки» и коммитит его в репозиторий так же, как автокоммит (настройки и токен — те же). Итог виден под кнопкой. Если у приложения нет доступа ко всем файлам, откроется экран настроек: выдайте доступ и нажмите кнопку ещё раз.") +
        item(ICON_SEND, "«Закоммитить fixit.zip»: то же для проекта swipeglide — самый свежий fixit.zip из папки «Загрузки» коммитится в репозиторий из блока «Автокоммит fixit.zip (swipeglide)» (настройки на вкладке загрузок, токен общий с fix.zip). Нужна для первого коммита swipeglide и если файл не пришёл сам.") +
        item(ICON_SEND, "«Отправить всем агентам» (внизу экрана): впишите текст и нажмите «Отправить» — он уйдёт каждому агенту обычной задачей в новый диалог, без архива репозитория. Свободному агенту — сразу, занятому — когда освободится. Не получат текст агенты, выключенные вручную (серые), и те, у кого ждут токены; под кнопкой написано, кому и почему не ушло. После отправки поле очищается.") +
        item(ICON_PLUS, "У каждого агента своя кнопка. «Привет» (не закрашена) — нажмите, и «Привет» уйдёт только этому агенту. Закрашена — «Привет» ушёл (или агенту дали задачу), на кнопке время, когда токены сбросятся; повторно её нажать нельзя.") +
      '</div>' +
      '<div class="mdeditor-fab-row">' +
        '<button type="button" class="mdeditor-fab-btn" id="claudeAgentsInfoHomeBtn" title="Назад к агентам">' + ICON_HOME + '</button>' +
      '</div>';
    document.getElementById("claudeAgentsInfoHomeBtn").addEventListener("click", renderAgents);
    styleScreen();
  }
  // повторное нажатие на язычок «Claude»: открывает экран «Агенты», ещё одно — возвращает к Claude
  function toggleAgents(){
    if(!bridge()) return;
    if(agentsOpen) render(); else renderAgents();
  }
  // открыть экран «Агенты» из другого места (нажатие на карточку «Привет» на экране «Сегодня»); уже открыт — остаётся как есть
  function openAgents(){
    if(!bridge()) return;
    if(!agentsOpen) renderAgents();
  }

  // Windows: предупреждение видно, когда нативной страницы поверх области нет (не открылась или убрана за край)
  function paintWarn(){
    if(!window.LifeTrackerWinClaude) return;
    var v = document.getElementById("claudeTabView");
    if(!v) return;
    var w = String(readState().warn || "");
    if(v.textContent !== w) v.textContent = w;
    v.classList.toggle("mood-diagram-empty", !!w);
  }

  function startTimer(){
    if(timer) return;
    timer = setInterval(function(){
      sizeAndPush();
      var now = Date.now();
      if(now - lastPoll > 2000){ lastPoll = now; updateStatus(); markWaiting(); refreshPageBg(); paintWarn(); }
    }, 400);
    window.addEventListener("resize", sizeAndPush);
  }
  function stopTimer(){
    if(timer){ clearInterval(timer); timer = null; }
    window.removeEventListener("resize", sizeAndPush);
  }

  // спрятать нативный claude.ai (ряд вкладок остаётся: так нужно экрану «i» и переключению вкладок)
  function hideNative(){
    var was = active;
    active = false;
    closeAttachMenu(true);
    lastRect = "";
    stopTimer();
    var b = bridge();
    if(was && b){ try{ b.claudeHide(); }catch(e){} }
  }
  // уход с вкладки Claude или закрытие окна: прячется и ряд вкладок
  function hide(){
    agentsOpen = false; stopAgentsTimer();
    clearScreen();
    hideNative();
    unmountRow();
  }
  function onSwitch(tab){ if(tab !== TAB) hide(); }

  // ---------- отправка задачи в новый диалог вкладки Claude (сундучок у задачи) ----------
  // Номера для выбора: порядок вкладок ряда (1 — первая, «main»); без поддержки нескольких вкладок — только первая.
  function tabIds(){
    var b = bridge(), ids = [MAIN];
    try{ if(b && multiOk(b)) ids = ids.concat(extra); }catch(e){}
    return ids;
  }
  function canSendTask(){
    var b = bridge();
    return !!(b && typeof b.claudeSendTask === "function" && typeof b.claudeTaskResults === "function");
  }
  function canSendImages(){
    var b = bridge();
    return !!(canSendTask() && typeof b.claudeSendTaskImages === "function");
  }
  function canSendPlain(){
    var b = bridge();
    return !!(canSendTask() && typeof b.claudeSendTaskPlain === "function");
  }
  // файлы задачи (видео, документы…): оболочка принимает их кусками (мосты claudeTaskFile*)
  function canSendFiles(){
    var b = bridge();
    return !!(canSendTask() && typeof b.claudeTaskFileBegin === "function" && typeof b.claudeTaskFileAppend === "function" &&
      typeof b.claudeTaskFileFinish === "function" && typeof b.claudeTaskFileCancel === "function");
  }
  // передать File оболочке кусками; Promise со ссылкой ref (её кладут в список вложений: {name, mime, ref}). Файл целиком в память не читается
  var TASK_FILE_CHUNK = 384 * 1024; // кратно 3: куски base64 склеиваются без «хвостов»
  function uploadTaskFile(file){
    return new Promise(function(resolve, reject){
      var b = bridge(), ref = "";
      try{ ref = canSendFiles() ? String(b.claudeTaskFileBegin() || "") : ""; }catch(e){ ref = ""; }
      if(!ref){ reject(new Error("оболочка не приняла файл")); return; }
      var off = 0, size = file.size;
      function fail(err){ try{ b.claudeTaskFileCancel(ref); }catch(e){} reject(err); }
      function next(){
        if(off >= size){
          var r = null;
          try{ r = JSON.parse(String(b.claudeTaskFileFinish(ref) || "")); }catch(e){ r = null; }
          if(r && r.ok) resolve(ref); else fail(new Error((r && r.error) || "ошибка передачи файла"));
          return;
        }
        var end = Math.min(off + TASK_FILE_CHUNK, size), fr = new FileReader();
        fr.onload = function(){
          var u = String(fr.result || ""), i = u.indexOf(","), ok = false;
          try{ ok = !!b.claudeTaskFileAppend(ref, i >= 0 ? u.slice(i + 1) : ""); }catch(e){ ok = false; }
          if(!ok){ fail(new Error("запись файла прервана (нет места или файл слишком большой)")); return; }
          off = end;
          setTimeout(next, 0);
        };
        fr.onerror = function(){ fail(fr.error || new Error("не удалось прочитать файл")); };
        var part = file.slice(off, end);
        if(part && part.__native && typeof part.toBlob === "function"){ // файл из папки приложения (taskfiles.js): кусок читается по адресу, а не из Blob
          part.toBlob().then(function(pb){ fr.readAsDataURL(pb); }, function(e){ fail(e); });
        } else {
          fr.readAsDataURL(part);
        }
      }
      next();
    });
  }
  // очередь задач (оболочка держит её сама: страница в фоне засыпает, а агенты работают дальше)
  function canQueue(){
    var b = bridge();
    return !!(canSendTask() && b && typeof b.claudeQueueTask === "function" && typeof b.claudeQueueState === "function" && typeof b.claudeQueueCancel === "function");
  }
  // ждущие в очереди: массив [{id, tab, mode: "fix" | "fixit" | "plain", sending}] по порядку; null — спросить не удалось
  function queueState(){
    var b = bridge();
    if(!canQueue()) return null;
    try{
      var arr = JSON.parse(b.claudeQueueState() || "[]");
      return Array.isArray(arr) ? arr : null;
    }catch(e){ return null; }
  }
  function queueCancel(taskId){
    var b = bridge();
    if(!canQueue() || typeof taskId !== "string") return false;
    var ok = false;
    try{ ok = !!b.claudeQueueCancel(taskId); }catch(e){ ok = false; }
    if(ok){ // задача из очереди снята: она больше не «отправляется» (иначе повторная отправка в течение 6 минут не сработала бы) и вкладке не засчитана
      var fl = taskInflight[taskId];
      if(fl){
        var lm = lastLoad();
        if(lm[fl.tab] === fl.t){ if(fl.prev) lm[fl.tab] = fl.prev; else delete lm[fl.tab]; lastSave(lm); }
        delete taskInflight[taskId];
        if(taskPendingCount > 0) taskPendingCount--;
      }
    }
    return ok;
  }
  // «не ждать»: снять ожидание запусков, которые держат очередь mode ("fix" | "fixit" | "plain"); сколько снято
  function queueRelease(mode){
    var b = bridge();
    if(!canQueue() || typeof b.claudeQueueRelease !== "function") return 0;
    try{ return Number(b.claudeQueueRelease(mode === "plain" || mode === "fixit" ? mode : "fix")) || 0; }catch(e){ return 0; }
  }
  function tabIconHtml(n){ return ICON_CLAUDE + '<span class="claude-sub-num">' + n + '</span>'; }

  var taskPollTimer = null, taskPendingCount = 0;
  var taskInflight = {}; // id задачи → {t: когда отправили, tab: вкладка, prev: прежнее «последний раз» вкладки}; снимается, когда пришёл итог (или через 6 минут)

  // ---------- свободный агент ----------
  // Агент = вкладка Claude. Свободен, если последние 5 часов и 1 минуту ему не давались задачи через приложение.
  var LAST_KEY = "claudeTabLastSent_v1";
  var FREE_MS = (5 * 60 + 1) * 60 * 1000;
  function lastLoad(){
    try{
      var o = JSON.parse(localStorage.getItem(LAST_KEY) || "{}");
      return (o && typeof o === "object" && !Array.isArray(o)) ? o : {};
    }catch(e){ return {}; }
  }
  function lastSave(m){
    try{ localStorage.setItem(LAST_KEY, JSON.stringify(m)); }catch(e){}
    try{ if(api && typeof api.onLastSent === "function") api.onLastSent(); }catch(e2){} // кому отправка отдана к сроку, считали по «последнему разу»
  }
  function lastOf(m, id){ var v = m[id]; return (typeof v === "number" && isFinite(v) && v > 0) ? v : 0; }
  // свободная вкладка (id) или null; из нескольких — та, что простаивает дольше всех (при равенстве — первая в ряду)
  // ручное «агент недоступен» (удержание значка в ряду): только это устройство; снимается само, когда вернутся токены (не позже 5 ч 1 мин)
  var OFF_KEY = "claudeTabOff_v1";
  // {id: {u: серый до, s: когда отмечен}}; просроченные отметки снимаются здесь же
  function offLoad(){
    var o;
    try{ o = JSON.parse(localStorage.getItem(OFF_KEY) || "{}"); }catch(e){ return {}; }
    if(!o || typeof o !== "object" || Array.isArray(o)) return {};
    var now = Date.now(), changed = false, ended = [];
    Object.keys(o).forEach(function(id){
      var r = o[id];
      if(!r || !(r.u > 0)){ o[id] = { u: restoreAt(id, now), s: now }; changed = true; } // отметка прежней версии (без срока)
      else if(r.u <= now){ ended.push({ id: id, u: r.u, s: r.s }); delete o[id]; changed = true; }
    });
    if(changed) offSave(o);
    // токены вернулись: прежнее «последний раз» не должно и дальше держать значок блёклым
    if(ended.length){
      var lm = lastLoad(), moved = false;
      ended.forEach(function(x){
        var t = lastOf(lm, x.id);
        if(t && t <= x.s && t + FREE_MS > x.u){ lm[x.id] = x.u - FREE_MS - 1; moved = true; }
      });
      if(moved) lastSave(lm);
    }
    return o;
  }
  // до какого времени агент серый (мс), или 0
  function offEnd(id){ var r = offLoad()[String(id || MAIN)]; return r ? r.u : 0; }
  function isOff(id){ return offEnd(id) > 0; }
  function offSave(o){ try{ localStorage.setItem(OFF_KEY, JSON.stringify(o)); }catch(e){} }
  // когда вернутся токены: лимит со страницы чата; нет его — конец окна от «Привета» / последней задачи; ничего не известно — 5 ч 1 мин (и не дольше)
  function restoreAt(id, now){
    var end = tokOf(id, now);
    if(!end){
      var rec = helloState()[id], last = lastOf(lastLoad(), id);
      end = Math.max(rec && rec.end > now ? rec.end : 0, last ? last + FREE_MS : 0);
    }
    return end > now ? Math.min(end, now + FREE_MS) : now + FREE_MS;
  }
  function toggleOff(id){
    id = String(id || MAIN);
    var o = offLoad(), now = Date.now();
    if(o[id]) delete o[id]; else o[id] = { u: restoreAt(id, now), s: now };
    offSave(o);
    inboxWatchRefresh();
    return !!o[id];
  }
  // вернуть прежнюю отметку (удержание дошло до крестика: переключение на 0,5 с отменяется вместе со сроком)
  function offRestore(id, rec){
    var o = offLoad();
    if(rec) o[id] = rec; else delete o[id];
    offSave(o);
    inboxWatchRefresh();
  }
  function pickFreeTab(skip){
    var m = lastLoad(), now = Date.now(), best = null, bestT = Infinity;
    tabIds().forEach(function(id){
      if(skip && skip.indexOf(id) >= 0) return;
      if(isOff(id)) return;
      var t = lastOf(m, id);
      if(now - t > FREE_MS && t < bestT && !tokOf(id, now)){ best = id; bestT = t; }
    });
    return best;
  }
  // когда освободится ближайший агент (мс), или 0, если свободный уже есть / вкладок нет
  function nextFreeAt(){
    var m = lastLoad(), now = Date.now(), min = Infinity, ids = tabIds();
    for(var i = 0; i < ids.length; i++){
      var at = Math.max(lastOf(m, ids[i]) + FREE_MS, tokOf(ids[i], now), offEnd(ids[i]));
      if(at < now) return 0;
      if(at < min) min = at;
    }
    return min === Infinity ? 0 : min;
  }
  // когда у агента закончится ожидание токенов (мс), или 0, если агент доступен для задачи.
  // Только «последняя задача + 5 ч 1 мин» (после задачи, отданной внутри окна «Привета», «последняя задача» уже считается от «Привета»).
  // Сам «Привет» агента НЕ блокирует: окно от «Привета» только показывается на экране «Агенты».
  function tokenWaitEnd(tabId){
    var id = String(tabId || MAIN), now = Date.now(), end = 0;
    var last = lastOf(lastLoad(), id);
    if(last && last + FREE_MS > now) end = last + FREE_MS;
    var tok = tokOf(id, now);
    if(tok > end) end = tok;
    return end;
  }
  // до какого времени у агента кончились токены (оболочка видит лимит на странице чата агента), или 0
  function tokOf(id, now){
    var rec = helloState()[id];
    return (rec && typeof rec.tok === "number" && rec.tok > now) ? rec.tok : 0;
  }
  function taskPoll(){
    var b = bridge();
    if(!b || typeof b.claudeTaskResults !== "function") return;
    // итоги отправок, сделанных оболочкой по часам: сначала страница отмечает эти задачи у себя, потом разбирает их итоги (иначе итог придёт к задаче, которой «нет»)
    try{ if(api && typeof api.onBeforePoll === "function") api.onBeforePoll(); }catch(e0){}
    var arr = [];
    try{ arr = JSON.parse(b.claudeTaskResults() || "[]"); }catch(e){ arr = []; }
    if(!Array.isArray(arr)) arr = [];
    arr.forEach(function(r){
      if(!r || typeof r.id !== "string") return;
      if(taskPendingCount > 0) taskPendingCount--;
      var fl = taskInflight[r.id];
      if(fl && !r.ok){ // не отправлено — вкладка не получала задачу: возвращаем прежнее «последний раз», если его не перекрыла более новая отправка
        var lm = lastLoad();
        if(lm[fl.tab] === fl.t){ if(fl.prev) lm[fl.tab] = fl.prev; else delete lm[fl.tab]; lastSave(lm); }
      }
      delete taskInflight[r.id];
      if(allOwn[r.id]){ allResult(r.id, !!r.ok, String(r.msg || "")); return; } // «Отправить всем агентам»: итог показывает экран «Агенты», без тоста на каждого
      try{ if(typeof api.onTaskResult === "function") api.onTaskResult(r.id, !!r.ok, String(r.msg || "")); }catch(e){}
    });
    if(taskPendingCount <= 0 && taskPollTimer){ clearInterval(taskPollTimer); taskPollTimer = null; taskPendingCount = 0; }
  }
  function taskPollStart(){ if(!taskPollTimer) taskPollTimer = setInterval(taskPoll, 2000); }
  // true — оболочка приняла задачу (дальше всё в фоне; итог — onTaskResult)
  // images — необязательный массив [{name, mime, b64}] (картинки) и [{name, mime, ref}] (файлы, переданные через uploadTaskFile): всё уйдёт в чат вместе с архивом
  // plain — «Обычная задача»: текст и картинки уходят как есть, без архива репозитория; автокоммит в этом чате не работает
  function sendTask(tabId, taskId, text, images, plain){
    var b = bridge();
    if(!canSendTask() || typeof taskId !== "string" || !/^[A-Za-z0-9]{1,64}$/.test(taskId)) return false;
    if(taskInflight[taskId] && Date.now() - taskInflight[taskId].t < 6 * 60 * 1000) return true; // эта задача уже отправляется — второй раз не шлём
    var ok = false;
    try{
      if(plain){
        if(!canSendPlain()) return false;
        ok = !!b.claudeSendTaskPlain(String(tabId || MAIN), taskId, String(text || ""), JSON.stringify(images || []));
      }else if(images && images.length){
        if(!canSendImages()) return false;
        ok = !!b.claudeSendTaskImages(String(tabId || MAIN), taskId, String(text || ""), JSON.stringify(images));
      }else{
        ok = !!b.claudeSendTask(String(tabId || MAIN), taskId, String(text || ""));
      }
    }catch(e){ ok = false; }
    if(ok){
      var tid = String(tabId || MAIN), now = Date.now(), lm = lastLoad();
      var from = helloStart(tid, now); // окно токенов агента считается от «Привета», если он был внутри окна
      taskInflight[taskId] = { t: from, tab: tid, prev: lastOf(lm, tid) };
      lm[tid] = from;
      lastSave(lm);
      taskPendingCount++; taskPollStart();
    }
    return ok;
  }
  // то же, что sendTask, но через очередь оболочки: "sent" — ушла сразу, "queued" — ждёт агента / очереди fix.zip, "" — не принята.
  // Итог отправки (и сбой уже из очереди) приходит так же — через onTaskResult.
  // доделать в том же диалоге (у задачи стоит +N+): оболочка новая, умеет отправлять в прежний чат агента
  // есть ли сейчас интернет (Wi-Fi или мобильный); оболочка без метода — считаем, что есть
  function netOnline(){
    var b = bridge();
    try{ if(b && typeof b.claudeNetOnline === "function") return !!b.claudeNetOnline(); }catch(e){}
    return true;
  }
  function canResume(){
    var b = bridge();
    return !!(canQueue() && b && typeof b.claudeQueueTaskResume === "function");
  }
  // задачи проекта swipeglide (mode «fixit», архив fixit.zip) идут через отдельный мост claudeQueueTaskMode; без него (старая оболочка) не отправляются
  function canFixit(){
    var b = bridge();
    return !!(canQueue() && b && typeof b.claudeQueueTaskMode === "function");
  }
  // чего не хватает в настройках для задачи fixit.zip; пустая строка — всё готово (или спросить оболочку не удалось — тогда решает она сама)
  function fixitProblem(){
    var b = bridge(), a = null;
    try{ a = JSON.parse(b.autoCommitFixitGet() || "{}"); }catch(e){ return ""; }
    if(!a || typeof a.owner !== "string") return "";
    var miss = [];
    if(!a.owner.trim() || !String(a.repo || "").trim()) miss.push("не сохранены owner и repo");
    if(a.enabled !== true) miss.push("выключен переключатель");
    if(a.tokenSet !== true) miss.push("не задан токен GitHub");
    return miss.join(", ");
  }
  function queueTaskResume(tabId, taskId, text, images, mode){ return queueTask(tabId, taskId, text, images, false, true, mode); }
  function queueTask(tabId, taskId, text, images, plain, resume, mode){
    var b = bridge();
    if(!canQueue() || typeof taskId !== "string" || !/^[A-Za-z0-9]{1,64}$/.test(taskId)) return "";
    var fixit = mode === "fixit" && !plain;
    if(fixit && !canFixit()) return "";
    if(resume && !fixit && !canResume()) return "";
    var st = "";
    try{
      if(fixit) st = String(b.claudeQueueTaskMode(String(tabId || MAIN), taskId, String(text || ""), JSON.stringify(images || []), "fixit", !!resume) || "");
      else st = resume
        ? String(b.claudeQueueTaskResume(String(tabId || MAIN), taskId, String(text || ""), JSON.stringify(images || [])) || "")
        : String(b.claudeQueueTask(String(tabId || MAIN), taskId, String(text || ""), JSON.stringify(images || []), !!plain) || "");
    }catch(e){ st = ""; }
    if(st !== "sent" && st !== "queued") return "";
    // агент получил задачу (или она за ним закреплена в очереди): «последний раз» — как у sendTask; сбой отправки вернёт прежнее (taskPoll)
    var tid = String(tabId || MAIN), now = Date.now(), lm = lastLoad();
    var from = helloStart(tid, now); // окно токенов агента считается от «Привета», если он был внутри окна
    taskInflight[taskId] = { t: from, tab: tid, prev: lastOf(lm, tid) };
    lm[tid] = from;
    lastSave(lm);
    taskPendingCount++; taskPollStart(); // итог придёт, когда задача уйдёт (из очереди — позже)
    return st;
  }
  // кнопка-молния: оболочка умеет отправить сразу, мимо очереди, расписания и ожидания токенов (старая оболочка — нет)
  function canSendNow(){
    var b = bridge();
    return !!(b && typeof b.claudeSendTaskNow === "function");
  }
  // true — оболочка приняла задачу; mode "fix" | "fixit" | "plain", resume — доделать в прежнем диалоге
  function sendNow(tabId, taskId, text, images, mode, resume){
    var b = bridge();
    if(!canSendNow() || typeof taskId !== "string" || !/^[A-Za-z0-9]{1,64}$/.test(taskId)) return false;
    var tid = String(tabId || MAIN), ok = false;
    try{ ok = !!b.claudeSendTaskNow(tid, taskId, String(text || ""), JSON.stringify(images || []), String(mode || "fix"), !!resume); }catch(e){ ok = false; }
    if(!ok) return false;
    var now = Date.now(), lm = lastLoad(), from = helloStart(tid, now), fl = taskInflight[taskId];
    taskInflight[taskId] = { t: from, tab: tid, prev: (fl && fl.tab === tid) ? fl.prev : lastOf(lm, tid) };
    lm[tid] = from;
    lastSave(lm);
    if(!fl) taskPendingCount++;
    taskPollStart();
    return true;
  }
  // забрать итоги отправок сейчас (страница опрашивает, пока в очереди что-то ждёт)
  function pollResults(){ taskPollStart(); taskPoll(); }
  // успешные коммиты fix.zip: оболочка копит их, пока страница не заберёт (пережили и перезапуск приложения)
  function pollCommits(){
    var b = bridge();
    if(!b || typeof b.claudeTaskCommits !== "function") return;
    var arr = [];
    try{ arr = JSON.parse(b.claudeTaskCommits() || "[]"); }catch(e){ arr = []; }
    if(!Array.isArray(arr)) return;
    arr.forEach(function(r){
      if(!r) return;
      try{ if(typeof api.onTaskCommit === "function") api.onTaskCommit(String(r.id || ""), String(r.tab || ""), Number(r.t) || 0); }catch(e){}
    });
  }
  setInterval(pollCommits, 3000);
  setTimeout(pollCommits, 1500);
  try{ document.addEventListener("visibilitychange", function(){ if(!document.hidden) pollCommits(); }); }catch(e){}
  // остановки «токены кончились» (красный крестик в острове) у задач из сундучка: оболочка копит их, пока страница не заберёт
  function pollStops(){
    var b = bridge();
    if(!b || typeof b.claudeTaskStops !== "function" || typeof api.onTaskStop !== "function") return; // обработчика ещё нет — не забираем, пусть ждут в оболочке
    var arr = [];
    try{ arr = JSON.parse(b.claudeTaskStops() || "[]"); }catch(e){ arr = []; }
    if(!Array.isArray(arr)) return;
    arr.forEach(function(r){
      if(!r) return;
      try{ if(typeof api.onTaskStop === "function") api.onTaskStop(String(r.id || ""), String(r.tab || ""), Number(r.t) || 0, Number(r.n) || 0); }catch(e){}
    });
  }
  setInterval(pollStops, 3000);
  setTimeout(pollStops, 1700);
  try{ document.addEventListener("visibilitychange", function(){ if(!document.hidden) pollStops(); }); }catch(e){}
  // итоги прежних отправок (страницу могли перезагрузить, пока шла отправка)
  setTimeout(function(){ if(canSendTask()){ taskPendingCount = 1; taskPoll(); } }, 3000);

  // выбрать вкладку ряда (id или «main») без перерисовки: показ вкладки Claude (switchSettingsTab → render) подхватит выбор; неизвестный id — первая вкладка
  function focusTab(id){
    id = String(id || MAIN);
    if(id !== MAIN && extra.indexOf(id) < 0) loadTabs();
    if(id !== MAIN && extra.indexOf(id) < 0) id = MAIN;
    if(id === curId) return;
    if(active) hideNative();
    curId = id;
    saveTabs();
  }

  // ---------- отправка простых задач по часам самой оболочкой (ScheduledSend.kt) ----------
  // Страница, пока жива, сообщает оболочке готовые отправки (кому, когда, что); в срок оболочка отдаёт их очереди сама, без страницы, и кладёт итог в ящик.
  function schedBridge(){
    var b = bridge();
    return (b && typeof b.scheduledSendSet === "function" && typeof b.scheduledSendCancel === "function" && typeof b.scheduledSendArmed === "function" && typeof b.scheduledSendTake === "function" && canQueue()) ? b : null;
  }
  function canScheduleSend(){ return !!schedBridge(); }
  // полный список [{id, at, tab, plain, text}] заменяет прежний; true — оболочка приняла
  function scheduledSet(list){
    var b = schedBridge();
    if(!b) return false;
    try{ return !!b.scheduledSendSet(JSON.stringify(list || [])); }catch(e){ return false; }
  }
  function scheduledCancel(id){
    var b = schedBridge();
    if(!b || typeof id !== "string") return false;
    try{ return !!b.scheduledSendCancel(id); }catch(e){ return false; }
  }
  // {id задачи: срок (мс)} — за оболочкой числятся эти отправки
  function scheduledArmed(){
    var b = schedBridge(), out = {};
    if(!b) return out;
    try{
      var a = JSON.parse(b.scheduledSendArmed() || "[]");
      if(Array.isArray(a)) a.forEach(function(r){ if(r && typeof r.id === "string") out[r.id] = Number(r.at) || 0; });
    }catch(e){}
    return out;
  }
  // итоги отправок оболочки, которых страница ещё не видела: [{id, at, tab, plain, st, sentAt}]; ящик очищается
  function scheduledTake(){
    var b = schedBridge();
    if(!b) return [];
    try{
      var a = JSON.parse(b.scheduledSendTake() || "[]");
      return Array.isArray(a) ? a : [];
    }catch(e){ return []; }
  }
  // свободная к сроку at вкладка (id) или null — как pickFreeTab, но на момент at; virt — {id вкладки: когда ей уже назначена другая отправка}
  function pickFreeTabAt(at, skip, virt){
    var m = lastLoad(), best = null, bestT = Infinity, hs = helloState();
    tabIds().forEach(function(id){
      if(skip && skip.indexOf(id) >= 0) return;
      if(offEnd(id) > at) return; // к этому сроку ещё серый
      var t = (virt && typeof virt[id] === "number") ? virt[id] : lastOf(m, id);
      var rec = hs[id], tok = (rec && typeof rec.tok === "number") ? rec.tok : 0;
      if(at - t > FREE_MS && t < bestT && !(tok > at)){ best = id; bestT = t; }
    });
    return best;
  }
  // отправку задачи агенту tabId сделала оболочка в момент sentAt: «последний раз» и итог — как у queueTask (сбой отправки вернёт прежнее, taskPoll)
  function noteDispatched(tabId, taskId, sentAt){
    var tid = String(tabId || MAIN), t = Number(sentAt) || Date.now(), lm = lastLoad();
    var rec = helloState()[tid];
    var from = (rec && rec.at > 0 && rec.at <= t && rec.end > t) ? rec.at : t; // окно токенов считается от «Привета», если он был внутри окна
    taskInflight[taskId] = { t: from, tab: tid, prev: lastOf(lm, tid) };
    if(lastOf(lm, tid) < from){ lm[tid] = from; lastSave(lm); }
    taskPendingCount++; taskPollStart();
  }

  var api = { hasColumn: hasColumn, onRowChange: null, focusTab: focusTab, render: render, toggleAgents: toggleAgents, openAgents: openAgents, onSwitch: onSwitch, hide: hide,
    tabIds: tabIds, pickFreeTab: pickFreeTab, nextFreeAt: nextFreeAt, tokenWaitEnd: tokenWaitEnd, isOff: isOff, offEnd: offEnd, toggleOff: toggleOff, fixitProblem: fixitProblem, canSendTask: canSendTask, netOnline: netOnline, canSendImages: canSendImages, canSendFiles: canSendFiles, uploadTaskFile: uploadTaskFile, canSendPlain: canSendPlain, sendTask: sendTask, canQueue: canQueue, canResume: canResume, canFixit: canFixit, queueTask: queueTask, queueTaskResume: queueTaskResume, queueState: queueState, queueCancel: queueCancel, queueRelease: queueRelease, restState: restState, restEndAt: restEndAt, afterRest: afterRest, pollResults: pollResults, ensureStyle: ensureStyle, tabIconHtml: tabIconHtml, onTaskResult: null, onTaskCommit: null, onTaskStop: null };
  api.canSendNow = canSendNow; api.sendNow = sendNow;
  api.canScheduleSend = canScheduleSend; api.scheduledSet = scheduledSet; api.scheduledCancel = scheduledCancel; api.scheduledArmed = scheduledArmed; api.scheduledTake = scheduledTake;
  api.pickFreeTabAt = pickFreeTabAt; api.noteDispatched = noteDispatched; api.onBeforePoll = null; api.onLastSent = null;
  window.ClaudeTabMod = api;
})();
