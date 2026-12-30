package com.app.lifetracker
// Версия: 38.4 (29.12) — мост `audioCapture(on)` (AudioCapture.kt). Версию моста не меняет. Откат: NativeBridge.kt 38.3.
// Версия: 38.3 (29.12) — мосты `audioState`, `audioSet` (AudioRoute.kt). Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 38.2.
// Версия: 38.2 (23.12) — вкладка «Отложенные загрузки» (DeferredDownloads.kt): мосты `deferredGet/Save/SetParallel/AddLinks/Command`. Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 38.1.
// Версия: 34.2 (23.12) — `setCloudOff(on)`. Версию моста не меняет — страница проверяет наличие метода.
// Версия: 38.1 (18.12) — [setAgentInboxWatch] запускает/останавливает слежение за ящиком запросов агенту ([AgentInboxStream], [AgentKeepAlive.ensure]). Версию моста не меняет. Откат: NativeBridge.kt 38.0.
// Версия: 38.0 (18.12) — структурная правка: `lanGroup(groupId)` — страница сообщает код группы общих задач, оболочка ищет и принимает устройства участников по ключу группы ([LanSync.setGroup], LanWire 2.0). Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 37.0.
// Версия: 37.0 (16.12) — `claudeHoleRadius`: у окна вкладки Claude может быть своё скругление. Откат: NativeBridge.kt 36.2.
// Версия: 36.2 (16.12) — tfVersion = 2: по нему страница снова пробует встроенный плеер. Откат: NativeBridge.kt 36.1.
// Версия: 36.1 (15.12) — `tfPlayVideo` / `tfVideoPos`: видео задач играет системный плеер ([NativeVideoActivity]) прямо из папки приложения, если WebView не отдаёт адрес `./__tf/...` (планшет, Android 13: «код нет данных»). Откат: NativeBridge.kt 36.0.
// Версия: 36.0 (15.12) — структурная правка: файлы задач и заметок (видео, документы…) лежат в папке приложения, а не в OPFS ([TaskFileStore]): `tfVersion` / `tfList` / `tfBegin` / `tfAppend` / `tfFinish` / `tfAbort` / `tfRemove` / `tfCrc` / `tfOpenExternal` / `appendSaveTaskFile`. Страница читает их адресом `./__tf/<id>/...` (WebAssetServer 1.3, с перемоткой). Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 35.9.
// Версия: 35.9 (15.12) — `setVideoFullscreenOrientation(mode)`: страница сообщает оболочке, как повернуть экран на время полного экрана видео из карточки задачи ("landscape" | "portrait" | "" — сброс). Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 35.8.
// Версия: 35.8 (14.12)
// Версия: 35.7 (13.12) — `claudeAttachRepoMode(mode)`: то же, что `claudeAttachRepo()`, но с выбором архива: "fix" — bible-tracker (fix.zip), "fixit" — swipeglide (fixit.zip). Версию моста не меняет — страница проверяет наличие метода; без него кнопка прикрепляет fix.zip. Откат: NativeBridge.kt 35.6.
// Версия: 35.3 (13.12) — `setAgentInboxWatch` на основном устройстве один раз просит не ограничивать работу в фоне. Откат: NativeBridge.kt 35.2.
// Версия: 35.6 (13.12)
// Версия: 35.5 (12.12) — проект swipeglide (архив fixit.zip): `claudeQueueTaskMode(tabId, reqId, text, imagesJson, mode, resume)` (mode "fix" | "fixit" | "plain"), `autoCommitFixitGet` / `autoCommitFixitSave` (настройки блока «Автокоммит fixit.zip», токен общий с autoCommitSetToken), `commitFixitZip` / `commitFixitZipState` (кнопка «Закоммитить fixit.zip»). Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 35.4.
// Версия: 35.4 (11.12) — мост `beginSaveReplace(name)`: как beginSave, но прежний файл с тем же именем в целевой папке удаляется (без «(1)», «(2)»); им пользуются вкладки с графиками. Откат: NativeBridge.kt 35.3.
// Версия: 35.3 (11.12) — мост `claudeTaskFileBegin` / `claudeTaskFileAppend` / `claudeTaskFileFinish` / `claudeTaskFileCancel`: файлы задачи (видео, документы…) передаются оболочке кусками и уходят агенту в чат вместе с архивом ([ClaudeTaskFiles]). Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 35.2.
// Версия: 35.2 (10.12) — мост agentInboxDone / agentInboxAck: итоги запросов агенту со второго устройства, которые оболочка выполнила сама, без страницы ([AgentInbox]); страница отмечает по ним задачи и снимает запрос, не отправляя его второй раз. Откат: NativeBridge.kt 35.1.
// Версия: 35.1 (10.12) — `socketsHttpStart(reqJson)` / `socketsHttpResult(req)`: запросы вкладки «Розетки» (sockets.js) к облаку Tuya ([SocketsHttp]; облако не отдаёт CORS, страница сама обратиться не может). Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 35.0.
// Версия: 35.0 (10.12) — структурная правка: `appVideoSet` / `appVideoEnd` — видео из заметок и задач (taskfiles.js) сообщает странице-оболочке, что играет: остров рисует карточку видео с названием, «играет/пауза» и местом в ролике ([AppVideo]); кнопки острова возвращаются странице командой `window.__ltAppVideoCmd`. Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 34.5.
// Версия: 34.5 (09.12) — мост scheduledSendSet / scheduledSendCancel / scheduledSendArmed / scheduledSendTake: отправка простых задач по часам самой оболочкой (ScheduledSend.kt). Откат: NativeBridge.kt 34.4.
// Версия: 34.4 (09.12) — `islandGet()` отдаёт `supported` (есть ли на телефоне системный остров: HyperOS или Android 16+; [IslandSettings.systemSupported]), `islandSetSystem` на неподдерживаемом телефоне ничего не меняет; `focusPage()` — клавиатурный фокус Android главному WebView (вкладка «Стол»: горячие клавиши без нажатия на стол). Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 34.3.
// Версия: 34.3 (08.12) — `openStaged(title)`: открыть подготовленный через beginStage файл системным выбором программы (файлы, прикреплённые к задачам; [FileSaver.buildViewIntent]). Откат: NativeBridge.kt 34.2.
// Версия: 34.2 (08.12) — получение новой сборки APK с других устройств аккаунта: `apkSetPeer(on)` (галочка «Получать обновления приложения с других устройств этого аккаунта», поле `peer` в apkGetState()), `apkPeerOwnInfo()` / `apkPeerOwnChunk(offset, len)` (отдать свою сборку другому устройству кусками) и `apkPeerBegin(build, size, sha, name)` / `apkPeerWrite(offset, b64)` / `apkPeerFinish()` / `apkPeerAbort()` (принять чужую; [ApkUpdater] 2.3). Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 34.1.
// Версия: 34.1 (08.12) — `apkSetEarly(on)`: галочка «Я хочу получать все последние обновления первым» вкладки «Проверка обновлений» (без неё диалог о новой сборке APK — не чаще раза в неделю; [ApkUpdater.setEarly]). Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 34.0.
// Версия: 34.1 (08.12) — структурная правка: приём по Wi-Fi при заблокированном экране ([LanKeep]): `lanBackground(wanted)` / `lanBackgroundInfo()` / `lanWindowDone()` / `lanAskBatteryExempt()`. Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 34.0.
// Версия: 34.0 (07.12) — структурная правка: обмен между устройствами аккаунта по Wi-Fi / точке доступа без интернета ([LanSync], [LanWire]): `lanStart(syncId, deviceId)` / `lanStop()` / `lanGet()` / `lanHint(json)` / `lanRequest(reqId, peerId, path, body)` / `lanRespond(id, status, body)` / `lanRelease(id)` / `lanLog()`. Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 33.1.
// Версия: 33.1 (07.12)
// Версия: 33.0 (07.12)
// Версия: 32.0 (05.12) — структурная правка: `setAgentInboxWatch(json)` — страница основного устройства сообщает оболочке {db, syncId, deviceId}, чтобы раз в ~10 минут в уже работающем опросе по будильнику ([GroupWatcher]/[NotifyReceiver]) заглядывать в «ящик запросов агенту» облака ([AgentInbox]) и будить страницу, когда второе устройство отдало задачу агенту. Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 31.14.
// Версия: 31.14 (04.12) — `taskSendWakeSet(at)` (TaskSendWake): страница сообщает ближайший срок отправки задачи агенту по часам, оболочка ставит на него точный будильник и будит страницу в свёрнутом приложении. Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 31.13.
// Версия: 31.13 (04.12) — `claudeNetOnline()`: есть ли сейчас интернет (NetState); страница по нему не отправляет задачи агентам без сети. Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 31.12.
// Версия: 31.13 (07.12) — `automationWifiList()` / `automationWifiRequestPermission()`: события «Подключение к сети Wi-Fi» / «Отключение от сети Wi-Fi» вкладки «Автоматизация» (список сетей и запрос геолокации; [AutomationWifi]). Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 31.12.
// Версия: 31.12 (03.12) — `automationOpenDisplaySettings()` на Xiaomi / Redmi / Poco открывает настройки блокировки экрана (где «Режим в кармане»), у остальных — настройки экрана (логика в PocketMode.openSettings). Версию моста не меняет. Откат: NativeBridge.kt 31.11.
// Версия: 31.11 (03.12) — `automationColorLearn(on)` вместо `automationTileLearn(id, index, on)`: цвета значков «включён» / «выключен» запоминаются один раз для всей вкладки (шторка откроется, пользователь коснётся значка в нужном состоянии). Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 31.10.
// Версия: 31.10 (03.12) — `automationTileSetAction(id, index, action)` («toggle» / «on» / «off») и `automationTileLearn(id, index, on)` («запомнить цвет значка» в состоянии включён / выключен) — действия значков «Включить» / «Выключить» вкладки «Автоматизация». Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 31.9.
// Версия: 31.9 (03.12) — `automationOpenDisplaySettings()`: кнопка блока «Отключение режима в кармане» вкладки «Автоматизация» открывает системные настройки экрана. Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 31.8.
// Версия: 31.8 (03.12) — `automationSetBlockTouch(on)`: галочка вкладки «Автоматизация» «Блокировать действия пользователя на время выполнения действий» (состояние приходит в `automationGet().blockTouch`). Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 31.7.
// Версия: 31.7 (03.12) — убраны `automationSave` / `automationRunNow` / `automationTileClear` (встроенные «Режим полёта» и «Точка доступа» больше нет). Откат: NativeBridge.kt 31.6.
// Версия: 31.6 (03.12) — вкладка «Автоматизация», собственные карточки: `automationCustomSave(json)` / `automationCustomRun(id)` / `automationCustomTileDel(id, index)` (значок добавляется через `automationTeach("c:" + id)`); начало тренировки запускает карточки с событием «начало тренировки» ([AutomationCustom.onTrigger]). Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 31.5.
// Версия: 31.5 (03.12) — `automationTeach(feature)` / `automationTileClear(feature)`: показать службе, где в шторке плитка режима полёта / точки доступа (у плиток нет надписей). Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 31.4.
// Версия: 31.4 (02.12) — вкладка «Автоматизация»: `automationGet()` / `automationSave(json)` / `automationRunNow(feature, on)` / `automationDiag()` / `automationClearLog()` / `automationOpenAccessibility()` / `automationOpenAppInfo()` (AutomationSchedule, AutomationRunner): режим полёта и точка доступа по расписанию через службу доступности. Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 31.3.
// Версия: 31.3 (02.12) — `utabErasedGet(id)` / `utabErasedSet(id, at, rulesJson)`: список убранных на вкладке-сайте элементов целиком (с меткой времени) — страница отправляет его в облако вместе с записью вкладки и принимает с других устройств (UserTabs 9.4, usertabs.js 5.11). Версию моста не меняет: страница проверяет наличие методов. Откат: NativeBridge.kt 31.2.
// Версия: 31.2 (02.12) — `scrollCaptureLog()`: журнал длинного скриншота (InnerScrollCapture 3.0) для кнопки отладки. Версию моста не меняет: страница проверяет наличие метода. Откат: NativeBridge.kt 31.1.
// Версия: 31.1 (01.12)
// Версия: 31.0 (01.12) — `commitFixZip()` / `commitFixZipState()` (AutoCommit.commitFromDownloads): кнопка «Закоммитить fix.zip» на экране «Агенты» — архив из папки «Загрузки» коммитится в репозиторий. Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 30.21.
// Версия: 30.22 (02.12) — `floatingClockSetLocked(on)`: кнопка «Зафиксировать плавающий таймер» (FloatingClock.setLockedState); стили плавающих часов — 0..10 (11-й «Остров»). Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 30.21.
// Версия: 30.21 (01.12) — `utabErasedCount(id)` / `utabErasedClear(id)`: число элементов, убранных на вкладке-сайте удержанием и ластиком, и «вернуть всё» (UserTabs 9.1, ElementEraser). Версию моста не меняет: страница проверяет наличие метода.
// Версия: 30.21 (01.12) — `floatingClockSetStyle(style)` / `floatingClockPreviews()`: выбор из 10 стилей плавающих часов под галочкой и превью плашек. Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 30.20.
// Версия: 30.20 (30.11) — `floatingClockGet()` / `floatingClockSet(on)`: галочка «Отображать плавающие часы» во вкладке «Дополнительные возможности» (FloatingClock, FloatingClockService). Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 30.19.
// Версия: 30.19 (30.11) — `videoLinksGet()` / `videoLinksSet(target)` / `openVideoLink(url)`: выбор приложения для ссылок на видео (вкладка «Система») и открытие ссылки из страницы (кнопка «Продолжить» у задачи; VideoLinks). Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 30.18.
// Версия: 30.18 (30.11) — `setFullscreen` идёт через `MainActivity.applyFullscreenFromPage` (режим запоминается для следующего запуска, повтор того же режима ничего не пересчитывает). Версию моста не меняет. Откат: NativeBridge.kt 30.17.
// Версия: 30.18 (01.12) — `claudeHelloSchedGet()` / `claudeHelloSchedSet(json)` (AgentHelloSchedule): «Привет» всем агентам по расписанию — время по дням недели, оболочка шлёт сама в фоне. Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 30.17.
// Версия: 30.17 (30.11) — график «Агенты не должны работать»: `claudeRestGet()` / `claudeRestSet(json)` (AgentSchedule): дни недели и время перерыва, в перерыв fix.zip ждут в очереди ClaudeQueue. Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 30.16.
// Версия: 30.16 (30.11) — `claudeAttachRepo()`: кнопка «ящик со стрелкой вверх» нижнего ряда вкладки Claude — скачать архив репозитория с GitHub и прикрепить его в текущий диалог (ClaudeTabs.attachRepo). Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 30.15.
// Версия: 30.15 (29.11) — мост версии 46: `utabOpen(id, url)` — ссылка из приложения ложится поверх истории вкладки «Ссылки» ряда «Интернет» (UserTabs 9.0). Откат: NativeBridge.kt 30.14.
// Версия: 30.15 (29.11) — `claudeHelloAll(skipJson)` / `claudeHelloState()`: «Отправить всем «Привет»» на втором экране вкладки Claude (ClaudeTabs.sendHelloAll, AgentHello). Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 30.14.
// Версия: 30.14 (28.11) — очередь задач вкладки «Задачи в работе»: `claudeQueueTask` / `claudeQueueState` / `claudeQueueCancel` / `claudeQueueRelease` (ClaudeQueue). Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 30.13.
// Версия: 30.13 (28.11) — `agentHistoryTake()` / `agentHistoryAck(ns)` (мост 45): записи об агентах Claude («Агент 2 начал работать над задачей в 09:24 и закончил в 09:30») для журнала событий; очередь — AgentHistory. Откат: NativeBridge.kt 30.12.
// Версия: 30.13 (28.11) — `claudeTaskCommits()`: успешные коммиты fix.zip [{id, tab, t}] для белой окантовки сундучка (AutoCommit.takeTaskCommits). Версию моста не меняет. Откат: NativeBridge.kt 30.12.
// Версия: 30.12 (28.11) — `claudeSendTaskPlain(tabId, reqId, text, imagesJson)`: «Обычная задача» из сундучка — текст и картинки уходят в новый диалог как есть, без архива репозитория и без автокоммита fix.zip в этом чате. Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 30.11.
// Версия: 30.11 (25.11) — `claudeSendTaskImages(tabId, reqId, text, imagesJson)`: то же, что `claudeSendTask`, но с картинками задачи (JSON [{name, mime, b64}]) — они прикрепляются в чате рядом с архивом. Версию моста не меняет — страница проверяет наличие метода. Откат: NativeBridge.kt 30.10.
// Версия: 30.10 (24.11) — `autoCommitGet` / `autoCommitSave` / `autoCommitSetToken`: настройки автокоммита fix.zip (AutoCommit); токен в страницу не отдаётся. Версию моста не меняет. Откат: NativeBridge.kt 30.9.
// Версия: 30.10 (02.12) — `utabOwnLogin(id, on)` / `utabOwnLoginGet(id)` / `utabOwnLoginOk()`: «Вход только на этой вкладке» (UserTabs 9.5, отдельный профиль WebView). Версию моста не меняет: страница проверяет наличие метода.
// Версия: 30.9 (24.11) — `utabAdHide(id, on)` / `utabAdHideGet(id)`: скрытие пустых рекламных блоков на вкладке-сайте (UserTabs 8.9, AdHider). Версию моста не меняет: страница проверяет наличие метода.
// Версия: 30.8 (24.11) — `claudeSendTask(tabId, reqId, text)` / `claudeTaskResults()`: сундучок у задачи отправляет её в новый диалог выбранной вкладки Claude вместе с архивом репозитория (ClaudeTabs.sendTask, ClaudeTask.kt). Версию моста не меняет — страница проверяет наличие методов. Откат: NativeBridge.kt 30.7.
// Версия: 30.7 (22.11) — мост версии 44: `downloadStart` / `downloadStatus` / `downloadCancel` / `downloadRelease` — скачивание по запросу страницы через общий движок с показом в острове (Flibusta → библиотека «Книги»; PageHandoff, ТЗ TZ_downloads.md, этап 2). Откат: NativeBridge.kt 30.6.
// Версия: 30.6 (22.11) — мост версии 43: «Сохранение загрузок» (`downloadFoldersGet` / `downloadFolderPick` / `downloadFolderSetEnabled` / `downloadFolderReset` / `downloadFolderUseLibrary` / `downloadRuleAdd` / `downloadRuleRemove`; DownloadFolders) — ТЗ TZ_downloads.md, этап 4; `finishSave` называет в сообщении, куда сохранено. Откат: NativeBridge.kt 30.5.
// Версия: 30.5 (21.11) — мост версии 42: `downloadThreadsGet` / `downloadThreadsSet` — число потоков скачивания по умолчанию (ТЗ TZ_downloads.md, этап 1). Откат: NativeBridge.kt 30.4.
// Версия: 30.4 (21.11) — мост версии 41: `cardAlarmTap(id)` (решение по нажатию на карточку-будильник: 0 завести, 1 заглушить, 2 выключить, 3 ничего — одно для виджета и приложения) и `silenceCardAlarm(id)`. Откат: NativeBridge.kt 30.3.
// Версия: 30.3 (21.11) — мост версии 40: `widgetNoteTake` / `widgetNoteAck` (заметки, снятые с виджета двойным нажатием на карточку «Заметки»; QrWidgets.takeNoteRemove/ackNoteRemove). Откат: NativeBridge.kt 30.2.
// Версия: 30.3 (24.11) — `claudeTabsSupported()` / `claudeSelect(id)` / `claudeRemove(id)`: несколько вкладок Claude с отдельным входом (ClaudeTabs). Версию моста не меняет — страница проверяет наличие методов.
// Версия: 30.2 (20.11) — `claudeHoles(spec)`: окна под кнопки страницы в WebView вкладки Claude (claude.ai растянут под нижний ряд кнопок; Android 10+). Версию моста не меняет — страница проверяет наличие метода.
// Версия: 30.1 (19.11) — `widgetDiagLog()`: журнал диагностики виджетов для кнопки панели отладки (версию моста не меняет).
// Версия: 30.0 (15.11) — мост версии 38: `apkGetState` / `apkCheckNow` / `apkInstall` (обновление самого APK из GitHub Releases, ApkUpdater; вкладка «Проверка обновлений»).
// Версия: 29.0 (14.11) — мост версии 37: карточка «Как настроение?» в виджетах (`widgetMoodSet` / `widgetMoodTake` / `widgetMoodAck`; QrMood).
// Версия: 28.0 (14.11)
// Версия: 18.0 (03.11)
// Версия: 12.0 (31.10)
// Версия: 10.0 (27.10) — мост версии 17: вкладка «Тренировки» (workoutStart / workoutPause / workoutStop / workoutState / workoutTakeFinished / workoutAckFinished / openLocationSettings).
// Версия: 9.0 (26.10) — мост версии 16: `getScreenTimeTotals` (счётчики музыки и таймеров для «Трекера экранов», `ScreenTimeStats`).
// Версия: 8.0 (26.10) — мост версии 15: `musicHeadphones` (подключены ли наушники; для галочки «Наушники обязательны» в QR «Комбинированный»); `musicPlayTrack`/`musicPlayFolder` ставят громкость телефона.
// Версия: 7.0 (26.10) — мост версии 14: `musicPlayTrack` / `musicPlayFolder` (QR «Комбинированный»: трек или папка по id с зацикливанием и начальной громкостью).
// Версия: 6.0 (25.10) — мост версии 13: вкладка «Музыка» (musicGetFolder / musicPickFolder / musicList / musicPlay / musicToggle / musicNext / musicPrev / musicClose / musicState).
// Версия: 5.0 (24.10) — мост версии 12: setCardAlarm / cancelCardAlarm / getCardAlarms (будильники карточек, CardAlarms).
// Версия: 4.0 (24.10) — мост версии 11: startHiddenCardTimer (скрытый таймер карточки: без острова, плашки и уведомления «идёт»).
// Версия: 3.0 (24.10) — мост версии 10: restartForWebUpdate (перезапуск Activity, чтобы применилась скачанная веб-часть).
// Версия: 2.0 (21.10) — мост версии 9: вкладка Claude (claudeShow/claudeHide/claudeReload/claudeSetAuto/claudeGetState/claudeArm/claudeDisarm/claudeSendNow).
// Версия: 1.1 (18.10) — мост версии 8: createScanShortcut / openShortcutPermissionSettings.
// Версия: 1.0 (17.10) — мост версии 7: методы таймеров карточек (startCardTimer и др.).

import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.webkit.JavascriptInterface
import androidx.core.content.pm.PackageInfoCompat
import org.json.JSONObject

/**
 * Мост «веб → нативная оболочка»: в странице доступен как window.LifeTrackerNative.
 * Каждый метод помечен @JavascriptInterface и работает только пока загружена страница https://localhost.
 * Новые методы добавляются на своих шагах (скачивание, уведомления, share, полноэкранный режим и т.д.).
 */
class NativeBridge(private val activity: MainActivity) {

    @android.webkit.JavascriptInterface
    fun trafficGet(): String = TrafficMeter.json(activity)

    companion object {
        /**
         * 1: шаги 2-3 (статус-бар, live-update); 2: шаг 4 (сохранение, «Поделиться», полный экран, приём файлов);
         * 3: шаг 5 (нативные уведомления: напоминания, общие задачи, будильник, опрос при закрытом приложении);
         * 4: клавиатура поверх страницы (setKeyboardOverlay + window.__ltOnKeyboard): текст задачи поднимается над клавиатурой.
         * 5: copyText — копирование выделенного текста в буфер обмена (своя кнопка «Копировать» вместо системного меню).
         * 6: быстрая задача из ярлыка (takeQuickTasks / ackQuickTasks / setQuickTaskTheme): окно «Создать новую задачу»
         *    складывает задачи в очередь, страница забирает их в Inbox.
         * 7: таймеры карточек вкладки 9 (startCardTimer / pauseCardTimer / resumeCardTimer / cancelCardTimer / getCardTimers).
         * 8: ярлык сканера QR на рабочий стол (createScanShortcut / openShortcutPermissionSettings).
         * 9: вкладка Claude (claudeShow / claudeHide / claudeReload / claudeSetAuto / claudeGetState / claudeArm / claudeDisarm / claudeSendNow).
         * 10: вкладка «Проверка обновлений» (restartForWebUpdate; getWebUpdateState теперь отдаёт ещё и checkSeq).
         * 11: скрытый таймер карточки (startHiddenCardTimer).
         * 12: будильники карточек (setCardAlarm / cancelCardAlarm / getCardAlarms).
         * 24: `utabHoles(spec)` — окна под кнопки страницы в сайте вкладки-сайта (сайт растянут под кнопки; Android 10+).
         * 38: обновление самого APK (apkGetState / apkCheckNow / apkInstall; ApkUpdater).
         * 37: отметка настроения из виджета (`widgetMoodSet` / `widgetMoodTake` / `widgetMoodAck`; QrMood): страница сообщает время последней отметки и вносит в журнал настроения ответы с карточки «Как настроение?».
         * 36: `widgetWhy(cfgId)` — какая карточка сейчас наверху виджета конструктора и почему (QrWidgets.whyJson): страница пишет это в форме виджета; ручной приоритет карточки `prio` приходит в `widgetsSync`.
         * 35: будильники, заведённые/выключенные нажатием на карточку в виджете (`widgetAlarmTake` / `widgetAlarmAck`; QrWidgets): страница вносит их в журнал событий.
         * 34: задачи, отмеченные двойным нажатием на карточку в виджете (`widgetTaskTake` / `widgetTaskAck`; QrWidgets).
         * 33: оценка нагрузки тренировки из виджета (`widgetRpeSet` / `widgetRpeTake` / `widgetRpeAck`; QrRpe).
         * 31: виджеты рабочего стола «Стопка QR-карточек» (widgetsSync / widgetsState / widgetPin; QrWidgets).
         * 32: `widgetCardFired` — действие карточки сработало в приложении («После срабатывания» у карточки виджета).
         * 30: `pasteText()` — текст из буфера обмена (кнопка «Вставить» кругового меню выделения, ctxmenu.js).
         * 29: `musicDelete(folderId, trackId)` — удалить трек с устройства (вкладка «Музыка»); `allFilesState()` / `allFilesRequest()` — доступ ко всем файлам (AllFilesAccess).
         * 28: `workoutStartKind(kind)` — запись тренировки с видом "run" | "walk" | "bike" (у велосипеда выше предел скорости точки GPS; в записи поле `type`).
         * 27: вкладка «Система»: системный плавающий остров (islandGet / islandSetSystem / islandOpenOverlaySettings; IslandSettings).
         * 26: помодоро: законченные рабочие отрезки для календаря и «Истории» (pomodoroTakeFinished / pomodoroAckFinished).
         * 25: вкладка «Помодоро» (pomodoroStart / pomodoroPause / pomodoroPlus5 / pomodoroSkip / pomodoroStop / pomodoroState / pomodoroUi).
         * 23: `claudeHome()` — «домик» вкладки Claude (первый экран).
         * 22: вкладки-сайты ряда «Интернет» (utabShow / utabHide / utabGo / utabReload / utabRemove / utabGetState / utabGetIcon).
         * 21: способ усиления громкости (volumeBoostSetEngine: 0 — LoudnessEnhancer, 1 — DynamicsProcessing).
         * 20: вкладка «Система»: усиление громкости всей системы (volumeBoostGet / volumeBoostSet; 100/125/150/200 %).
         * 19: поиск по PDF (pdfGetFolder / pdfPickFolder / pdfListAll): папка с PDF и список файлов; сами файлы страница читает по https://localhost/__pdflib/<docId>.
         * 18: группа QR «Комбинированный» (comboGroupBegin / comboGroupEnd): таймеры, музыка и тренировка кода — одно целое (пауза и стоп общие, уведомления не смахиваются).
         * 45: `agentHistoryTake()` / `agentHistoryAck(ns)` — записи об работе агентов Claude (начал, токены кончились, закончил) для журнала событий страницы.
         * 44: `downloadStart(url, optsJson)` / `downloadStatus(req)` / `downloadCancel(req)` / `downloadRelease(req)` — скачивание по запросу страницы (Flibusta): движок + остров, готовый файл страница забирает по https://localhost/__dl/<req> (WebAssetServer, PageHandoff).
         * 43: «Сохранение загрузок» (`downloadFoldersGet` / `downloadFolderPick` / `downloadFolderSetEnabled` / `downloadFolderReset` / `downloadFolderUseLibrary` / `downloadRuleAdd` / `downloadRuleRemove`; DownloadFolders): папки по типам файлов и «свои форматы»; `finishSave` отдаёт странице `where` и `note`.
         * 42: `downloadThreadsGet()` / `downloadThreadsSet(n)` — число потоков скачивания по умолчанию, 2–8 (вкладка «Система»; FileDownloads).
         * 39: `widgetTimerTake()` / `widgetTimerAck(ns)` — таймеры, запущенные нажатием в виджете без окна: страница записывает их в журнал событий.
         * 17: вкладка «Тренировки» (workoutStart / workoutPause / workoutStop / workoutState / workoutTakeFinished / workoutAckFinished / openLocationSettings).
         * 16: `getScreenTimeTotals()` — накопленные устройством миллисекунды музыки и таймеров для вкладки «Трекер экранов».
         * 15: `musicHeadphones()` — подключены ли наушники; `volumePct` в `musicPlayTrack`/`musicPlayFolder` теперь громкость самого телефона.
         * 49: `hasPullRefresh()` — вкладки-сайты и «Claude» обновляются жестом вниз, страница убирает свои кнопки «Обновить».
         * 47: `utabTrimDp(id, dp)` / `utabTrimDpGet(id)` — бегунок «Обрезка полей» вкладки-сайта, 0–40 dp, по умолчанию 0 (usertabs.js 5.9, UserTabs.kt 9.3).
         * 46: `utabOpen(id, url)` — ссылка из приложения кладётся поверх истории вкладки «Ссылки» ряда «Интернет» (usertabs.js 5.6).
         * 14: `musicPlayTrack(trackId, loop, volumePct)` / `musicPlayFolder(folderId, loop, volumePct)` — трек или папка по id из QR «Комбинированный».
         * 13: вкладка «Музыка» (musicGetFolder / musicPickFolder / musicList / musicPlay / musicToggle / musicNext / musicPrev / musicClose / musicState).
         */
        const val BRIDGE_VERSION = 49
    }

    /** JSON: {"shell":"kotlin","versionName":"...","versionCode":N,"sdk":N}. Пустой объект, если страница не доверенная. */
    @JavascriptInterface
    fun getAppInfo(): String {
        if (!activity.pageTrusted) return "{}"
        return try {
            val info = activity.packageManager.getPackageInfo(activity.packageName, 0)
            JSONObject()
                .put("shell", "kotlin")
                .put("versionName", info.versionName ?: "")
                .put("versionCode", PackageInfoCompat.getLongVersionCode(info))
                .put("sdk", Build.VERSION.SDK_INT)
                .put("bridgeVersion", BRIDGE_VERSION)
                .toString()
        } catch (e: Exception) {
            "{}"
        }
    }

    /**
     * Страница сообщает, что успешно запустилась (my.js, после загрузки страницы и чтения version.json бандла).
     * Подтверждает пробный запуск скачанной версии веб-части (live-update, WebUpdater); иначе при следующем
     * запуске версия откатится на предыдущую рабочую.
     */
    @JavascriptInterface
    fun appReady(version: String?) {
        if (!activity.pageTrusted) return
        try {
            activity.webUpdater.confirm(version)
        } catch (e: Exception) {
            // Подтверждение не записалось: версия откатится при следующем запуске, приложение продолжает работать.
        }
    }

    /** JSON с состоянием live-update (для страницы диагностики). */
    @JavascriptInterface
    fun getWebUpdateState(): String {
        if (!activity.pageTrusted) return "{}"
        return try {
            activity.webUpdater.describe()
        } catch (e: Exception) {
            "{}"
        }
    }

    /** «Временно отключить синхронизацию через интернет-соединение»: автопроверки обновлений выключаются ([CloudOff]). */
    @JavascriptInterface
    fun setCloudOff(on: Boolean) {
        if (!activity.pageTrusted) return
        CloudOff.set(activity.applicationContext, on)
    }

    /** Запускает проверку обновления веб-части прямо сейчас (в фоне); результат виден в getWebUpdateState(). */
    @JavascriptInterface
    fun checkWebUpdateNow() {
        if (!activity.pageTrusted) return
        activity.webUpdater.checkInBackground(true)
    }

    /**
     * Перезапускает Activity: onCreate снова зовёт WebUpdater.startLaunch(), и скачанная (ожидающая) версия веб-части
     * становится активной без ожидания следующего холодного запуска. Процесс и данные приложения не затрагиваются.
     */
    @JavascriptInterface
    fun restartForWebUpdate() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.recreate() }
    }

    /** JSON с состоянием обновления самого APK (установленная и последняя сборка, ход скачивания; см. [ApkUpdater.describe]). */
    @JavascriptInterface
    fun apkGetState(): String {
        if (!activity.pageTrusted) return "{}"
        return try {
            ApkUpdater.describe(activity.applicationContext)
        } catch (e: Exception) {
            "{}"
        }
    }

    /** Запускает проверку новой сборки APK прямо сейчас (в фоне); итог виден в apkGetState() по счётчику checkSeq. */
    @JavascriptInterface
    fun apkCheckNow() {
        if (!activity.pageTrusted) return
        ApkUpdater.checkInBackground(activity.applicationContext, true)
    }

    /** «Получать все обновления первым»: true — диалог о каждой новой сборке APK, false — не чаще раза в неделю. Состояние — поле `early` в apkGetState(). */
    @JavascriptInterface
    fun apkSetEarly(on: Boolean) {
        if (!activity.pageTrusted) return
        ApkUpdater.setEarly(activity.applicationContext, on)
    }

    /** «Получать обновления приложения с других устройств этого аккаунта» (приём по Wi-Fi, [ApkUpdater.setPeer]). Состояние — поле `peer` в apkGetState(). */
    @JavascriptInterface
    fun apkSetPeer(on: Boolean) {
        if (!activity.pageTrusted) return
        ApkUpdater.setPeer(activity.applicationContext, on)
    }

    /** Своя установленная сборка для другого устройства: JSON {code, name, size, sha} или пустой объект, если отдавать нечего. */
    @JavascriptInterface
    fun apkPeerOwnInfo(): String {
        if (!activity.pageTrusted) return "{}"
        return try {
            ApkUpdater.peerOwnInfo(activity.applicationContext)
        } catch (e: Exception) {
            "{}"
        }
    }

    /** Кусок своей сборки в base64 (не больше ~768 КБ за раз); пустая строка — нечего отдавать. */
    @JavascriptInterface
    fun apkPeerOwnChunk(offset: Int, len: Int): String {
        if (!activity.pageTrusted) return ""
        return try {
            ApkUpdater.peerOwnChunk(activity.applicationContext, offset.toLong(), len)
        } catch (e: Exception) {
            ""
        }
    }

    /** Начать приём сборки с другого устройства: ok / have (такой файл уже есть) / причина отказа. */
    @JavascriptInterface
    fun apkPeerBegin(build: Int, size: Int, sha: String?, name: String?): String {
        if (!activity.pageTrusted) return "страница не доверенная"
        return try {
            ApkUpdater.peerBegin(activity.applicationContext, build.toLong(), size.toLong(), sha ?: "", name ?: "")
        } catch (e: Exception) {
            "ошибка: ${e.message ?: e.javaClass.simpleName}"
        }
    }

    /** Дописать кусок (base64) принимаемой сборки: ok или текст ошибки (приём при ошибке сбрасывается). */
    @JavascriptInterface
    fun apkPeerWrite(offset: Int, b64: String?): String {
        if (!activity.pageTrusted) return "страница не доверенная"
        return try {
            ApkUpdater.peerWrite(offset.toLong(), b64 ?: "")
        } catch (e: Exception) {
            "ошибка: ${e.message ?: e.javaClass.simpleName}"
        }
    }

    /** Закончить приём: проверить размер, SHA-256 и версию. ok — сборка найдена, дальше обычная кнопка «Скачать и установить». */
    @JavascriptInterface
    fun apkPeerFinish(): String {
        if (!activity.pageTrusted) return "страница не доверенная"
        return try {
            ApkUpdater.peerFinish(activity.applicationContext)
        } catch (e: Exception) {
            "ошибка: ${e.message ?: e.javaClass.simpleName}"
        }
    }

    /** Бросить приём (связь оборвалась): недокачанный файл удаляется. */
    @JavascriptInterface
    fun apkPeerAbort() {
        if (!activity.pageTrusted) return
        ApkUpdater.peerAbort()
    }

    /** Скачивает найденную сборку и открывает установщик: "ok" / "permission" (открыты настройки установки неизвестных приложений) / текст причины. */
    @JavascriptInterface
    fun apkInstall(): String {
        if (!activity.pageTrusted) return "страница не доверенная"
        return try {
            ApkUpdater.startInstall(activity)
        } catch (e: Exception) {
            "ошибка: ${e.message ?: e.javaClass.simpleName}"
        }
    }

    /** Самотест live-update на устройстве (без сети, в отдельной папке): текст с ✅/❌. */
    @JavascriptInterface
    fun runWebUpdateSelfTest(): String {
        if (!activity.pageTrusted) return "страница не доверенная"
        return try {
            activity.webUpdater.selfTest()
        } catch (e: Exception) {
            "самотест не запустился: $e"
        }
    }

    // ===== Шаг 4: сохранение файлов в «Загрузки» (куски base64 от native-shell.js) =====

    /** Начало сохранения файла в «Загрузки». Идентификатор сессии или "" при ошибке (страница тогда откатывается на старый путь). */
    @JavascriptInterface
    fun beginSave(name: String?): String {
        if (!activity.pageTrusted) return ""
        return activity.fileSaver.beginSave(name)
    }

    /** Как [beginSave], но файл с тем же именем в целевой папке сначала удаляется: новый встаёт на его место. */
    @JavascriptInterface
    fun beginSaveReplace(name: String?): String {
        if (!activity.pageTrusted) return ""
        return activity.fileSaver.beginSave(name, true)
    }

    /** Очередной кусок файла (base64 без префикса). false: запись не удалась, сессия отменена. */
    @JavascriptInterface
    fun appendSave(id: String?, base64: String?): Boolean {
        if (!activity.pageTrusted) return false
        return activity.fileSaver.append(id, base64)
    }

    /** Завершает сохранение. JSON {"ok":true,"name":"...","bytes":N} или {"ok":false,"error":"..."}; показывает уведомление «Сохранено». */
    @JavascriptInterface
    fun finishSave(id: String?): String {
        if (!activity.pageTrusted) return "{\"ok\":false,\"error\":\"страница не доверенная\"}"
        val result = activity.fileSaver.finish(id)
        try {
            val json = JSONObject(result)
            if (json.optBoolean("ok")) {
                val note = json.optString("note")
                val where = json.optString("where").ifEmpty { DownloadTarget.LABEL_DOWNLOADS }
                activity.toast((if (note.isNotEmpty()) note else "Сохранено в «$where»") + ": " + json.optString("name"))
            }
        } catch (e: Exception) {
            // результат всё равно возвращается странице
        }
        return result
    }

    /** Отмена сохранения или подготовки файла: недописанное удаляется. */
    @JavascriptInterface
    fun cancelSave(id: String?) {
        if (!activity.pageTrusted) return
        activity.fileSaver.cancel(id)
    }

    /** Короткое сообщение внизу экрана (ошибки сохранения и т.п.). */
    @JavascriptInterface
    fun showToast(text: String?) {
        if (!activity.pageTrusted || text.isNullOrEmpty()) return
        activity.toast(text.take(300))
    }

    // ===== Шаг 4: системное меню «Поделиться» (замена navigator.share, которого в WebView нет) =====

    /** Начало подготовки файла для «Поделиться». Дальше appendSave, затем finishStage (или cancelSave). */
    @JavascriptInterface
    fun beginStage(name: String?): String {
        if (!activity.pageTrusted) return ""
        return activity.fileSaver.beginStage(name)
    }

    /** Завершает подготовку файла для «Поделиться» (без уведомления «Сохранено»). Формат ответа как у finishSave. */
    @JavascriptInterface
    fun finishStage(id: String?): String {
        if (!activity.pageTrusted) return "{\"ok\":false,\"error\":\"страница не доверенная\"}"
        return activity.fileSaver.finish(id)
    }

    /** Открывает меню «Поделиться» для файлов, подготовленных через beginStage (title и text необязательны). */
    @JavascriptInterface
    fun shareStaged(title: String?, text: String?): Boolean {
        if (!activity.pageTrusted) return false
        val intent = activity.fileSaver.buildShareIntent(title, text) ?: return false
        return activity.startChooser(intent)
    }

    /** Открывает файл, подготовленный через beginStage, системным выбором программы («Открыть с помощью»): файлы, прикреплённые к задачам. */
    @JavascriptInterface
    fun openStaged(title: String?): Boolean {
        if (!activity.pageTrusted) return false
        val intent = activity.fileSaver.buildViewIntent(title) ?: return false
        return activity.startChooser(intent)
    }

    /** Меню «Поделиться» для текста или ссылки без файлов. */
    @JavascriptInterface
    fun shareText(title: String?, text: String?): Boolean {
        if (!activity.pageTrusted) return false
        if (text.isNullOrEmpty()) return false
        val send = android.content.Intent(android.content.Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(android.content.Intent.EXTRA_TEXT, text)
            if (!title.isNullOrEmpty()) putExtra(android.content.Intent.EXTRA_SUBJECT, title)
        }
        return activity.startChooser(android.content.Intent.createChooser(send, title ?: ""))
    }

    /** Сбрасывает подготовленные, но не отправленные файлы (например, при ошибке посреди подготовки). */
    @JavascriptInterface
    fun clearStaged() {
        if (!activity.pageTrusted) return
        activity.fileSaver.clearStaged()
    }

    // ===== Файлы задач и заметок в папке приложения (TaskFileStore) =====

    /** 1 — оболочка умеет хранить файлы задач у себя; 0 — страница не доверенная. */
    @JavascriptInterface
    fun tfVersion(): Int = if (activity.pageTrusted) 2 else 0 // 2: Range для ./__tf/ отдаётся правильно (WebAssetServer 1.4)

    /** JSON-массив [{id, name, size, mtime, crc}] (crc = -1, если ещё не посчитан). Пустая строка — список прочитать не удалось. */
    @JavascriptInterface
    fun tfList(): String {
        if (!activity.pageTrusted) return ""
        return try {
            TaskFileStore.listJson(activity)
        } catch (e: Exception) {
            ""
        }
    }

    /** Начало записи файла: JSON {"ok":true,"token":"..."} или {"ok":false,"error":"..."}. total — ожидаемый размер в байтах (0 — неизвестен). */
    @JavascriptInterface
    fun tfBegin(id: String?, name: String?, total: Double): String {
        if (!activity.pageTrusted) return "{\"ok\":false,\"error\":\"страница не доверенная\"}"
        return TaskFileStore.begin(activity, id, name, if (total > 0) total.toLong() else 0L)
    }

    /** Очередной кусок (base64 без префикса). false: запись не удалась, сессия отменена. */
    @JavascriptInterface
    fun tfAppend(token: String?, base64: String?): Boolean {
        if (!activity.pageTrusted) return false
        return TaskFileStore.append(token, base64)
    }

    /** Завершает запись и сверяет размер (expected < 0 — не сверять): JSON {"ok":true,"size":N,"crc":C} или {"ok":false,"error":"..."}. */
    @JavascriptInterface
    fun tfFinish(token: String?, expected: Double): String {
        if (!activity.pageTrusted) return "{\"ok\":false,\"error\":\"страница не доверенная\"}"
        return TaskFileStore.finish(activity, token, if (expected >= 0) expected.toLong() else -1L)
    }

    /** Отмена записи: недописанное удаляется. */
    @JavascriptInterface
    fun tfAbort(token: String?) {
        if (!activity.pageTrusted) return
        TaskFileStore.abort(token)
    }

    /** Удаляет файл. true — файла больше нет. */
    @JavascriptInterface
    fun tfRemove(id: String?): Boolean {
        if (!activity.pageTrusted) return false
        return TaskFileStore.remove(activity, id)
    }

    /** CRC32 файла числом в строке; пустая строка — файла нет или он не читается. Если CRC не сохранён, читает файл целиком. */
    @JavascriptInterface
    fun tfCrc(id: String?): String {
        if (!activity.pageTrusted) return ""
        val c = TaskFileStore.crc(activity, id)
        return if (c >= 0) c.toString() else ""
    }

    /** Открывает файл системным выбором программы («Открыть с помощью») прямо из папки приложения, без копии. */
    @JavascriptInterface
    fun tfOpenExternal(id: String?, title: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try {
            val file = TaskFileStore.fileFor(activity, id) ?: return false
            val uri = androidx.core.content.FileProvider.getUriForFile(activity, FileSaver.AUTHORITY, file)
            val view = android.content.Intent(android.content.Intent.ACTION_VIEW).apply {
                setDataAndType(uri, FileSaver.mimeForName(file.name))
                clipData = android.content.ClipData.newRawUri(file.name, uri)
                addFlags(android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            val chooser = android.content.Intent.createChooser(view, title ?: "")
                .addFlags(android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION)
            activity.startChooser(chooser)
        } catch (e: Exception) {
            false
        }
    }

    /**
     * Играет видео задачи встроенным системным плеером ([NativeVideoActivity]) прямо из папки приложения — минуя WebView.
     * [startMs] — с какого места начать (0 — с начала). false — файла нет или окно не открылось: страница отдаст файл выбору программы.
     */
    @JavascriptInterface
    fun tfPlayVideo(id: String?, title: String?, startMs: Int): Boolean {
        if (!activity.pageTrusted) return false
        return try {
            val file = TaskFileStore.fileFor(activity, id) ?: return false
            activity.runOnUiThread {
                try {
                    activity.startActivity(NativeVideoActivity.intentFor(activity, id ?: return@runOnUiThread, title ?: file.name, startMs))
                } catch (e: Exception) {
                    // окно не открылось — страница узнает об этом по отсутствию возврата; запасной путь у неё есть
                }
            }
            true
        } catch (e: Exception) {
            false
        }
    }

    /** Последнее место просмотра в системном плеере: "сек,длительность_сек" или "" (нет/сброшено). */
    @JavascriptInterface
    fun tfVideoPos(id: String?): String {
        if (!activity.pageTrusted || !TaskFileStore.validId(id)) return ""
        return NativeVideoActivity.lastPos(activity, id!!)
    }

    /** Дописывает файл задачи целиком в открытую сессию сохранения (beginSave): архив экспорта собирается без загрузки видео в страницу. */
    @JavascriptInterface
    fun appendSaveTaskFile(saveId: String?, id: String?): Boolean {
        if (!activity.pageTrusted) return false
        val file = TaskFileStore.fileFor(activity, id) ?: return false
        return activity.fileSaver.appendFile(saveId, file)
    }

    // ===== Шаг 4: полноэкранный режим (замена requestFullscreen) =====

    /** Включает/выключает полноэкранный режим: скрыты строка состояния и системная навигация, показываются свайпом с края. */
    @JavascriptInterface
    fun setFullscreen(enabled: Boolean) {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.applyFullscreenFromPage(enabled) }
    }

    /** Насколько окно поднялось из-за скрытой строки состояния, CSS px (0 — не поднималось). */
    @JavascriptInterface
    fun statusBarOffset(): Float = activity.statusOffsetDp

    /** Полноэкранный режим без строки состояния: системная навигация остаётся. */
    @JavascriptInterface
    fun setStatusBarHidden() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.applyFullscreenFromPage(true, true) }
    }

    /**
     * Режим «клавиатура поверх страницы» (аналог navigator.virtualKeyboard.overlaysContent): true — WebView не сжимается
     * клавиатурой, высота клавиатуры приходит странице через window.__ltOnKeyboard(cssPx); false — WebView сжимается, как раньше.
     */
    @JavascriptInterface
    fun setKeyboardOverlay(enabled: Boolean) {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.applyKeyboardOverlay(enabled) }
    }

    // ===== Шаг 4: приём файлов из «Поделиться» (замена Web Share Target) =====

    /** JSON-массив принятых файлов [{id, name, type, size}]. Повторный вызов тех же файлов не вернёт. */
    @JavascriptInterface
    fun takeSharedFiles(): String {
        if (!activity.pageTrusted) return "[]"
        return SharedInbox.takeJson()
    }

    /** Страница забрала файл (fetch ./__shared/<id>): временная копия удаляется. */
    @JavascriptInterface
    fun releaseSharedFile(id: String?) {
        if (!activity.pageTrusted || id == null) return
        SharedInbox.release(id)
    }

    // ===== Шаг 5: нативные уведомления (работают при закрытом приложении) =====

    /**
     * Состояние уведомлений, JSON: permission (уведомления разрешены), canRequest (можно показать системный запрос,
     * Android 13+), exactAlarm (точные будильники разрешены), batteryIgnored (приложение вне оптимизации батареи),
     * reminders (сколько напоминаний в оболочке), nextAt (ближайшее несработавшее, мс или 0), watching (следим за
     * общими задачами), pollLog (последние проходы опроса), manufacturer, sdk.
     */
    @JavascriptInterface
    fun getNotifyState(): String {
        if (!activity.pageTrusted) return "{}"
        return try {
            val ctx = activity.applicationContext
            val granted = NotifyHelper.enabled(ctx)
            val runtimeGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
                androidx.core.content.ContextCompat.checkSelfPermission(
                    ctx, android.Manifest.permission.POST_NOTIFICATIONS
                ) == android.content.pm.PackageManager.PERMISSION_GRANTED
            val power = ctx.getSystemService(android.content.Context.POWER_SERVICE) as android.os.PowerManager
            var next = 0L
            val reminders = NotifyStore.getReminders(ctx)
            for (r in reminders) {
                if (NotifyStore.firedAt(ctx, r.id) == r.at) continue
                if (next == 0L || r.at < next) next = r.at
            }
            JSONObject()
                .put("permission", granted)
                .put("canRequest", Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !runtimeGranted)
                .put("exactAlarm", ReminderScheduler.canScheduleExact(ctx))
                .put("batteryIgnored", Build.VERSION.SDK_INT < Build.VERSION_CODES.M || power.isIgnoringBatteryOptimizations(ctx.packageName))
                .put("reminders", reminders.size)
                .put("nextAt", next)
                .put("watching", NotifyStore.getWatch(ctx) != null)
                .put("pollLog", NotifyStore.pollLog(ctx))
                .put("manufacturer", Build.MANUFACTURER ?: "")
                .put("sdk", Build.VERSION.SDK_INT)
                .toString()
        } catch (e: Exception) {
            "{}"
        }
    }

    /** Системный запрос разрешения на уведомления (Android 13+). Ответ придёт в window.__ltOnNotifyPermission(granted). */
    @JavascriptInterface
    fun requestNotifyPermission() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.requestNotifyPermission() }
    }

    /** Открывает системные настройки уведомлений приложения (если разрешение выключено насовсем). */
    @JavascriptInterface
    fun openNotifySettings() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.openNotifySettings() }
    }

    /** Открывает настройки, где снимается ограничение работы в фоне (оптимизация батареи / автозапуск). */
    @JavascriptInterface
    fun openBackgroundSettings() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.openBackgroundSettings() }
    }

    /**
     * Страница присылает актуальный снимок напоминаний: JSON-массив [{id, at (мс), text}] — только невыполненные
     * задачи, по которым ещё не показывали напоминание. Заменяет прежний список целиком и пересчитывает будильник.
     */
    @JavascriptInterface
    fun setReminders(json: String?): Boolean {
        if (!activity.pageTrusted) return false
        val ctx = activity.applicationContext
        if (!NotifyStore.setReminders(ctx, json)) return false
        ReminderScheduler.scheduleNext(ctx)
        return true
    }

    /** Забирает {id: at} напоминаний, которые оболочка уже показала уведомлением (страница не покажет их повторно). */
    @JavascriptInterface
    fun takeFiredReminders(): String {
        if (!activity.pageTrusted) return "{}"
        return NotifyStore.takeFiredJson(activity.applicationContext)
    }

    /** Забирает очередь действий из уведомлений: [{taskId, action ("done"|"tomorrow"|""), kind, at}]. */
    @JavascriptInterface
    fun takeNotifyActions(): String {
        if (!activity.pageTrusted) return "[]"
        return NotifyStore.takeActionsJson(activity.applicationContext)
    }

    /** Убирает уведомление-напоминание задачи (задача выполнена или срок изменён в приложении). */
    @JavascriptInterface
    fun cancelReminderNotification(taskId: String?) {
        if (!activity.pageTrusted || taskId.isNullOrEmpty()) return
        NotifyHelper.cancelReminder(activity.applicationContext, taskId)
    }

    /** Показывает уведомление о новой общей задаче сейчас (страница получила её при обычной синхронизации). */
    @JavascriptInterface
    fun postGroupTaskNotification(title: String?, body: String?, taskId: String?, many: Boolean): Boolean {
        if (!activity.pageTrusted || taskId.isNullOrEmpty()) return false
        val ctx = activity.applicationContext
        if (!NotifyHelper.enabled(ctx)) return false
        return NotifyHelper.postGroupTask(ctx, title ?: "", body ?: "", taskId, many)
    }

    /**
     * Настройки слежения за общими задачами при закрытом приложении: JSON {groupId, db, deviceId, seenIds:[...],
     * names:{deviceId: имя}} или пустая строка / null (группы нет — слежение выключается).
     */
    @JavascriptInterface
    fun setGroupWatch(json: String?): Boolean {
        if (!activity.pageTrusted) return false
        val ctx = activity.applicationContext
        if (!NotifyStore.setWatch(ctx, json)) return false
        GroupWatcher.scheduleNextPoll(ctx)
        return true
    }

    /**
     * Слежение за «ящиком запросов агенту» при закрытом/свёрнутом приложении (только основное устройство): JSON {db, syncId, deviceId}
     * или пустая строка / null (устройство не основное или синхронизации нет — слежение выключается). Опрос идёт в том же будильнике, что и общие задачи.
     */
    @JavascriptInterface
    fun setAgentInboxWatch(json: String?): Boolean {
        if (!activity.pageTrusted) return false
        val ctx = activity.applicationContext
        if (!AgentInbox.setWatch(ctx, json)) return false
        GroupWatcher.scheduleNextPoll(ctx)
        // слежение включено — служба переднего плана с живым соединением к ящику (AgentInboxStream); выключено — служба сама остановится, поток закрываем сразу
        try {
            if (json.isNullOrEmpty()) AgentInboxStream.stop() else AgentInboxStream.restart(ctx)
            AgentKeepAlive.ensure(ctx)
        } catch (e: Exception) { }
        // основное устройство только принимает задачи и само их не отправляет — без этого окна его могли ни разу не спросить про экономию батареи
        if (!json.isNullOrEmpty()) activity.runOnUiThread { try { AgentKeepAlive.askBatteryExemptionOnce(activity) } catch (e: Exception) { } }
        return true
    }

    /** Итоги запросов агенту со второго устройства, выполненных оболочкой без страницы: JSON-массив [{id, t, tab, plain, st, sentAt}]. Не очищается — см. [agentInboxAck]. */
    @JavascriptInterface
    fun agentInboxDone(): String {
        if (!activity.pageTrusted) return "[]"
        return try { AgentInbox.doneJson(activity.applicationContext) } catch (e: Exception) { "[]" }
    }

    /** Страница отметила задачи у себя: убрать их итоги. [idsJson] — JSON-массив id задач. */
    @JavascriptInterface
    fun agentInboxAck(idsJson: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try { AgentInbox.ack(activity.applicationContext, idsJson) } catch (e: Exception) { false }
    }

    /** Забирает id общих задач, о которых оболочка уже уведомила (страница добавит их в свой список увиденных). */
    @JavascriptInterface
    fun takeGroupSeen(): String {
        if (!activity.pageTrusted) return "[]"
        return NotifyStore.takeSeenExportJson(activity.applicationContext)
    }

    /** Диагностика: поставить пробное напоминание через N секунд (id diag-test, при следующей синхронизации страницы пропадёт). */
    @JavascriptInterface
    fun scheduleTestReminder(seconds: Int): Boolean {
        if (!activity.pageTrusted) return false
        val ctx = activity.applicationContext
        val at = System.currentTimeMillis() + seconds.coerceIn(5, 3600) * 1000L
        NotifyStore.addReminder(ctx, NotifyStore.Reminder("diag-test", at, "Пробное напоминание"))
        ReminderScheduler.scheduleNext(ctx)
        return true
    }

    /** Диагностика: проверить общие задачи группы прямо сейчас (в фоне); результат виден в pollLog из getNotifyState. */
    @JavascriptInterface
    fun runGroupPollNow(): Boolean {
        if (!activity.pageTrusted) return false
        val ctx = activity.applicationContext
        Thread {
            try {
                GroupWatcher.poll(ctx, true)
            } catch (e: Exception) {
                NotifyStore.logPoll(ctx, "сбой опроса: " + (e.message ?: e.javaClass.simpleName))
            }
        }.start()
        return true
    }

    /** Кладёт текст в буфер обмена (кнопка «Копировать» в ридере, задачах и заметках). */
    @JavascriptInterface
    fun copyText(text: String?): Boolean {
        if (!activity.pageTrusted || text.isNullOrEmpty()) return false
        var ok = false
        val latch = java.util.concurrent.CountDownLatch(1)
        activity.runOnUiThread {
            try {
                val cm = activity.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                cm.setPrimaryClip(android.content.ClipData.newPlainText("text", text))
                ok = true
            } catch (e: Exception) {
                ok = false
            }
            latch.countDown()
        }
        latch.await(2, java.util.concurrent.TimeUnit.SECONDS)
        return ok
    }

    /** Текст из буфера обмена (кнопка «Вставить» кругового меню выделения). Пустая строка — буфер пуст или в нём не текст. */
    @JavascriptInterface
    fun pasteText(): String {
        if (!activity.pageTrusted) return ""
        var out = ""
        val latch = java.util.concurrent.CountDownLatch(1)
        activity.runOnUiThread {
            try {
                val cm = activity.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                val clip = cm.primaryClip
                if (clip != null && clip.itemCount > 0) {
                    out = clip.getItemAt(0).coerceToText(activity).toString()
                }
            } catch (e: Exception) {
                out = ""
            }
            latch.countDown()
        }
        latch.await(2, java.util.concurrent.TimeUnit.SECONDS)
        return out
    }

    // ===== Ярлык «Создать новую задачу» (QuickTaskActivity) =====

    /**
     * Очередь задач, созданных окном быстрой задачи, JSON-массив [{id, text, createdAt, flag?, work?, remindAt?}].
     * Очередь НЕ очищается: страница создаёт задачи и затем зовёт ackQuickTasks с id сохранённых.
     */
    @JavascriptInterface
    fun takeQuickTasks(): String {
        if (!activity.pageTrusted) return "[]"
        return QuickTaskStore.peekJson(activity.applicationContext)
    }

    /** Страница сохранила задачи из очереди: JSON-массив их id, они удаляются из очереди. */
    @JavascriptInterface
    fun ackQuickTasks(idsJson: String?) {
        if (!activity.pageTrusted) return
        QuickTaskStore.ack(activity.applicationContext, idsJson)
    }

    /** Цвета темы оформления для окна быстрой задачи: JSON {parchment, ink, inkSoft, wood, groove, joy} (CSS-цвета). */
    @JavascriptInterface
    fun setQuickTaskTheme(json: String?) {
        if (!activity.pageTrusted) return
        QuickTaskStore.setThemeJson(activity.applicationContext, json)
    }

    // ---------- таймеры карточек вкладки 9 (CardTimers; ТЗ карточек, шаг 5а) ----------

    /** Запускает (или перезапускает) таймер карточки на seconds секунд: отсчёт в шторке/острове, будильник, вибрация в конце. */
    @JavascriptInterface
    fun startCardTimer(id: String?, title: String?, seconds: Int): Boolean {
        if (!activity.pageTrusted || id == null) return false
        return CardTimers.start(activity.applicationContext, id, title ?: "", seconds.toLong())
    }

    /** Скрытый таймер карточки: идёт и срабатывает как обычный, но не показывается в острове, плашке и шторке (только конец). */
    @JavascriptInterface
    fun startHiddenCardTimer(id: String?, title: String?, seconds: Int): Boolean {
        if (!activity.pageTrusted || id == null) return false
        return CardTimers.start(activity.applicationContext, id, title ?: "", seconds.toLong(), true)
    }

    /**
     * QR «Комбинированный»: начало запуска действий. Всё, что стартует до comboGroupEnd (таймеры, музыка, тренировка), становится
     * одной группой: пауза и стоп любого участника действуют на всех, их уведомления нельзя смахнуть.
     */
    @JavascriptInterface
    fun comboGroupBegin() {
        if (!activity.pageTrusted) return
        ComboGroup.begin(activity.applicationContext)
    }

    /** Конец запуска. [workout]: "none" — тренировки нет или не началась; "expect" — начнётся позже (разрешение, окно ярлыка); "now" — уже идёт. */
    @JavascriptInterface
    fun comboGroupEnd(workout: String?) {
        if (!activity.pageTrusted) return
        ComboGroup.end(activity.applicationContext, workout)
    }

    @JavascriptInterface
    fun pauseCardTimer(id: String?) {
        if (!activity.pageTrusted || id == null) return
        CardTimers.pause(activity.applicationContext, id)
    }

    @JavascriptInterface
    fun resumeCardTimer(id: String?) {
        if (!activity.pageTrusted || id == null) return
        CardTimers.resume(activity.applicationContext, id)
    }

    @JavascriptInterface
    fun cancelCardTimer(id: String?) {
        if (!activity.pageTrusted || id == null) return
        CardTimers.cancel(activity.applicationContext, id)
    }

    /** Идущие и приостановленные таймеры: [{id, title, durationMs, running, endAt, remainingMs, now}] (now — часы устройства). */
    @JavascriptInterface
    fun getCardTimers(): String {
        if (!activity.pageTrusted) return "[]"
        return CardTimers.listJson(activity.applicationContext)
    }

    // ---------- будильники карточек вкладки 9 (CardAlarms) ----------

    /**
     * Заводит (или заводит заново) будильник карточки на ближайшее ЧЧ:ММ; everyMin — 0/5/15/30, times — повторов 0..4.
     * Возвращает момент первого звонка (мс) или 0, если параметры неверны.
     */
    @JavascriptInterface
    fun setCardAlarm(id: String?, title: String?, hour: Int, minute: Int, everyMin: Int, times: Int): Long {
        if (!activity.pageTrusted || id == null) return 0L
        return CardAlarms.set(activity.applicationContext, id, title ?: "", hour, minute, everyMin, times)
    }

    /** Нажатие на карточку-будильник: что делать — 0 завести, 1 заглушить звонок (повторы остаются), 2 выключить совсем, 3 ничего ([CardAlarms.tapDecision]). */
    @JavascriptInterface
    fun cardAlarmTap(id: String?): Int {
        if (!activity.pageTrusted || id == null) return CardAlarms.TAP_ARM
        return CardAlarms.tapDecision(activity.applicationContext, id)
    }

    /** Заглушить звонок будильника, не выключая его и повторы. */
    @JavascriptInterface
    fun silenceCardAlarm(id: String?) {
        if (!activity.pageTrusted || id == null) return
        CardAlarms.silence(activity.applicationContext, id)
    }

    @JavascriptInterface
    fun cancelCardAlarm(id: String?) {
        if (!activity.pageTrusted || id == null) return
        CardAlarms.cancel(activity.applicationContext, id)
    }

    /** Заведённые будильники: [{id, title, hour, minute, every, times, k, firstAt, nextAt, now}]. */
    @JavascriptInterface
    fun getCardAlarms(): String {
        if (!activity.pageTrusted) return "[]"
        return CardAlarms.listJson(activity.applicationContext)
    }

    // ---------- поиск по PDF (PdfLibrary; вкладка «Поиск») ----------

    /** JSON: {"set":true,"name":"..."} — папка с PDF выбрана; {"set":false} — нет. */
    @JavascriptInterface
    fun pdfGetFolder(): String {
        if (!activity.pageTrusted) return "{}"
        return PdfLibrary.folderJson(activity.applicationContext)
    }

    /** Открывает системное окно выбора папки; по результату страница получает window.__ltOnPdfFolder(true|false). */
    @JavascriptInterface
    fun pdfPickFolder(): Boolean {
        if (!activity.pageTrusted) return false
        activity.runOnUiThread { activity.pickPdfFolder() }
        return true
    }

    /** Все PDF выбранной папки и вложенных: {"ok":true,"items":[{"id","name","path","size","mtime"}]}. */
    @JavascriptInterface
    fun pdfListAll(): String {
        if (!activity.pageTrusted) return "{\"ok\":false}"
        return PdfLibrary.listAllJson(activity.applicationContext)
    }

    // ---------- вкладка «Музыка» (MusicLibrary / MusicPlayer; set2s_11) ----------

    /** JSON: {"set":true,"name":"..."} — папка с музыкой выбрана; {"set":false} — нет. */
    @JavascriptInterface
    fun musicGetFolder(): String {
        if (!activity.pageTrusted) return "{}"
        return MusicLibrary.folderJson(activity.applicationContext)
    }

    /** Открывает системное окно выбора папки; по результату страница получает window.__ltOnMusicFolder(true|false). */
    @JavascriptInterface
    fun musicPickFolder(): Boolean {
        if (!activity.pageTrusted) return false
        activity.runOnUiThread { activity.pickMusicFolder() }
        return true
    }

    /** Содержимое папки: {"ok":true,"items":[{"id","name","dir"}]}. Пустой/null docId — корень выбранной папки. */
    @JavascriptInterface
    fun musicList(docId: String?): String {
        if (!activity.pageTrusted) return "{\"ok\":false}"
        return MusicLibrary.listJson(activity.applicationContext, docId)
    }

    /** Играть трек [trackId] из папки [folderId]; дальше пойдут остальные файлы этой папки. */
    @JavascriptInterface
    fun musicPlay(folderId: String?, trackId: String?, folderName: String?): Boolean {
        if (!activity.pageTrusted || trackId == null) return false
        return MusicPlayer.play(activity.applicationContext, folderId, trackId, folderName ?: "")
    }

    /** Играть ОДИН трек по id документа (QR «Комбинированный»); [loop] — повторять; [volumePct] 0..100 — громкость плеера. */
    @JavascriptInterface
    fun musicPlayTrack(trackId: String?, loop: Boolean, volumePct: Int): Boolean {
        if (!activity.pageTrusted || trackId.isNullOrEmpty()) return false
        return MusicPlayer.playSingle(activity.applicationContext, trackId, loop, volumePct)
    }

    /** Подключены ли наушники (проводные, USB, Bluetooth). */
    @JavascriptInterface
    fun musicHeadphones(): Boolean {
        if (!activity.pageTrusted) return false
        return MusicPlayer.headphonesConnected(activity.applicationContext)
    }

    /** Играть все треки папки по id (пустой — выбранная папка целиком); [loop] — по кругу. */
    @JavascriptInterface
    fun musicPlayFolder(folderId: String?, loop: Boolean, volumePct: Int): Boolean {
        if (!activity.pageTrusted) return false
        return MusicPlayer.playFolder(activity.applicationContext, folderId, loop, volumePct)
    }

    @JavascriptInterface
    fun musicToggle() {
        if (!activity.pageTrusted) return
        MusicPlayer.toggle()
    }

    @JavascriptInterface
    fun musicNext() {
        if (!activity.pageTrusted) return
        MusicPlayer.next()
    }

    @JavascriptInterface
    fun musicPrev() {
        if (!activity.pageTrusted) return
        MusicPlayer.prev()
    }

    /** Закрыть воспроизведение (крестик на полосе плеера). */
    @JavascriptInterface
    fun musicClose() {
        if (!activity.pageTrusted) return
        MusicPlayer.close()
    }

    /**
     * Удалить трек [trackId] с устройства без вопросов (долгое нажатие на треке → крестик). Ответ: "ok" — удалён (из очереди
     * плеера тоже убран); "perm" — не хватило прав: страница просит «Доступ ко всем файлам» (`allFilesRequest`); "fail" — не вышло.
     * [folderId] — папка списка, из которого нажали (сейчас не нужна, оставлена для будущих действий файлового менеджера).
     */
    @JavascriptInterface
    fun musicDelete(folderId: String?, trackId: String?): String {
        if (!activity.pageTrusted || trackId.isNullOrEmpty()) return MusicLibrary.DEL_FAIL
        val res = MusicLibrary.delete(activity.applicationContext, trackId)
        if (res == MusicLibrary.DEL_OK) MusicPlayer.onTrackDeleted(trackId)
        return res
    }

    /** JSON {"granted":true|false,"sdk":N} — выдан ли доступ ко всем файлам. */
    @JavascriptInterface
    fun allFilesState(): String {
        if (!activity.pageTrusted) return "{}"
        return AllFilesAccess.stateJson(activity.applicationContext)
    }

    /** Запросить доступ ко всем файлам (на Android 11+ откроется экран настроек); ответ — window.__ltOnAllFiles(true|false). */
    @JavascriptInterface
    fun allFilesRequest(): Boolean {
        if (!activity.pageTrusted) return false
        activity.runOnUiThread { activity.requestAllFilesAccess() }
        return true
    }

    /** JSON {"music": мс, "timers": мс} — сколько этот телефон проиграл музыки и насчитали таймеры карточек (вкладка «Трекер экранов»). */
    @JavascriptInterface
    fun getScreenTimeTotals(): String {
        if (!activity.pageTrusted) return "{}"
        return ScreenTimeStats.totalsJson(activity.applicationContext)
    }

    /** JSON: {"active","playing","title","folder","index","count","id","error"}. */
    @JavascriptInterface
    fun musicState(): String {
        if (!activity.pageTrusted) return "{}"
        return MusicPlayer.stateJson()
    }

    // ---------- вкладка «Тренировки» (WorkoutTracker / WorkoutService) ----------

    /**
     * Начать запись тренировки («Поиск спутников»). Ответ: "ok" — запись началась; "permission" — запрошено разрешение на
     * геолокацию (после ответа запись начнётся сама, страница узнаёт это из workoutState); "gps_off" — GPS выключен;
     * "busy" — запись уже идёт; "denied" — страница не доверенная.
     */
    @JavascriptInterface
    fun workoutStart(): String = workoutStartKind(WorkoutTracker.KIND_RUN)

    /** То же с видом тренировки: "run" (бег), "walk" (ходьба), "bike" (велосипед); другое значение — бег. */
    @JavascriptInterface
    fun workoutStartKind(kind: String?): String {
        if (!activity.pageTrusted) return "denied"
        val k = WorkoutTracker.normKind(kind)
        if (WorkoutTracker.status != WorkoutTracker.ST_IDLE) return "busy"
        val ctx = activity.applicationContext
        if (!WorkoutService.hasLocationPermission(ctx)) {
            WorkoutTracker.nextKind = k
            activity.runOnUiThread { activity.requestLocationForWorkout() }
            return "permission"
        }
        if (!WorkoutService.gpsEnabled(ctx)) return "gps_off"
        if (!WorkoutTracker.begin(k)) return "busy"
        WorkoutService.refresh(ctx)
        AutomationCustom.onTrigger(ctx, AutomationCustom.TRIGGER_WORKOUT_START) // карточки «Автоматизации» с событием «начало тренировки»
        return "ok"
    }

    /** Пауза / продолжить. */
    @JavascriptInterface
    fun workoutPause() {
        if (!activity.pageTrusted) return
        WorkoutTracker.togglePause()
        WorkoutService.refresh(activity.applicationContext)
    }

    /** Остановить запись: true — тренировка сохранится (после сопоставления с картой), false — записывать было нечего. */
    @JavascriptInterface
    fun workoutStop(): Boolean {
        if (!activity.pageTrusted) return false
        val saved = WorkoutTracker.stop(activity.applicationContext)
        WorkoutService.refresh(activity.applicationContext)
        return saved
    }

    /** JSON: {"status":"idle|searching|running|paused|finishing","fix","sat","satTotal","totalMs","lostMs","distM","startedAt","gaps":[[с,по]],"pending"}. */
    @JavascriptInterface
    fun workoutState(): String {
        if (!activity.pageTrusted) return "{}"
        return WorkoutTracker.stateJson(activity.applicationContext)
    }

    /** JSON-массив готовых записей тренировок, которые страница ещё не сохранила. */
    @JavascriptInterface
    fun workoutTakeFinished(): String {
        if (!activity.pageTrusted) return "[]"
        WorkoutTracker.dropLegacyMatch(activity.applicationContext) // очередь сверки с картой от старых версий больше не нужна
        return WorkoutTracker.takeFinishedJson(activity.applicationContext)
    }

    /** Страница сохранила записи с этими id (JSON-массив строк) — убрать их из очереди оболочки. */
    @JavascriptInterface
    fun workoutAckFinished(idsJson: String?) {
        if (!activity.pageTrusted || idsJson == null) return
        WorkoutTracker.ackFinished(activity.applicationContext, idsJson)
    }

    /** Открывает системные настройки геолокации (включить GPS). */
    @JavascriptInterface
    fun openLocationSettings(): Boolean {
        if (!activity.pageTrusted) return false
        return try {
            val i = android.content.Intent(android.provider.Settings.ACTION_LOCATION_SOURCE_SETTINGS)
            i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
            activity.startActivity(i)
            true
        } catch (e: Exception) {
            false
        }
    }

    // ---------- ярлык сканера QR-кодов на рабочий стол (ScanShortcut; кнопка в «Дополнительных возможностях») ----------

    /** Просит рабочий стол закрепить ярлык «Сканер QR»: "requested" | "unsupported" | "failed" | "denied". */
    @JavascriptInterface
    fun createScanShortcut(): String {
        if (!activity.pageTrusted) return "denied"
        return ScanShortcut.requestPin(activity)
    }

    /** Открывает разрешения приложения (у Xiaomi — «Ярлыки на рабочем столе» в редакторе разрешений MIUI/HyperOS). */
    @JavascriptInterface
    fun openShortcutPermissionSettings(): Boolean {
        if (!activity.pageTrusted) return false
        return ScanShortcut.openPermissionSettings(activity)
    }

    // ---------- вкладка Claude (ClaudeTab; set2s_10) ----------

    /** Показывает WebView claude.ai в прямоугольнике (CSS-пиксели страницы приложения). */
    @JavascriptInterface
    fun claudeShow(x: Double, y: Double, w: Double, h: Double): Boolean {
        if (!activity.pageTrusted) return false
        activity.runOnUiThread { activity.claudeTab.show(x, y, w, h) }
        return true
    }

    /** Прячет WebView claude.ai (страница в нём продолжает жить — автоотправка работает). */
    @JavascriptInterface
    fun claudeHide() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.claudeTab.hide() }
    }

    /** Обновляются ли вкладки-сайты и «Claude» жестом «потянуть вниз» (PullRefresh.kt). */
    @JavascriptInterface
    fun hasPullRefresh(): Boolean = true

    @JavascriptInterface
    fun claudeReload() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.claudeTab.reload() }
    }

    /** Есть ли у `claudeHoles` пятое число — скругление окна. */
    @JavascriptInterface
    fun claudeHoleRadius(): Boolean = true

    /**
     * Окна под кнопки страницы во вкладке Claude: [spec] — «x,y,w,h;…» в CSS-пикселях страницы; пусто — окон нет. Возвращает true, если оболочка умеет окна
     * (Android 10+); иначе страница оставляет прежнюю раскладку — claude.ai заканчивается над рядом кнопок.
     */
    @JavascriptInterface
    fun claudeHoles(spec: String?): Boolean {
        if (!activity.pageTrusted || Build.VERSION.SDK_INT < 29) return false
        activity.runOnUiThread { activity.claudeTab.setHoles(spec) }
        return true
    }

    @JavascriptInterface
    fun claudeHome() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.claudeTab.goHome() }
    }

    /** Автоотправка: включена ли и какой текст слать после снятия лимита. */
    @JavascriptInterface
    fun claudeSetAuto(enabled: Boolean, text: String?) {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.claudeTab.setAuto(enabled, text) }
    }

    /** JSON: {"created":bool,"auto":bool,"text":"...","status":{...}} — статус читается из страницы раз в несколько секунд. */
    @JavascriptInterface
    fun claudeGetState(): String {
        if (!activity.pageTrusted) return "{}"
        return try { activity.claudeTab.stateJson() } catch (e: Exception) { "{}" }
    }

    /** Ручной таймер: отправить через N минут (запасной путь, если плашку лимита не удалось распознать). */
    @JavascriptInterface
    fun claudeArm(minutes: Int) {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.claudeTab.armTimer(minutes) }
    }

    @JavascriptInterface
    fun claudeDisarm() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.claudeTab.disarm() }
    }

    /** Можно ли открывать вкладки Claude с отдельным входом (нужны профили WebView). Нет метода или false — ряд вкладок не показывается. */
    @JavascriptInterface
    fun claudeTabsSupported(): Boolean {
        if (!activity.pageTrusted) return false
        return try { activity.claudeTab.supported() } catch (e: Exception) { false }
    }

    /** Текущая вкладка Claude: id вкладки ("main" — первая; остальные a-z0-9). Следующие вызовы claude* относятся к ней. */
    @JavascriptInterface
    fun claudeSelect(id: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try { activity.claudeTab.select(id) } catch (e: Exception) { false }
    }

    /** Закрыть вкладку Claude насовсем (вместе со входом). Первую ("main") закрыть нельзя. */
    @JavascriptInterface
    fun claudeRemove(id: String?) {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.claudeTab.remove(id) }
    }

    /**
     * Сундучок у задачи: в фоне скачать свежий архив репозитория и отправить его вместе с текстом задачи в НОВЫЙ диалог вкладки [tabId]
     * ("main" — первая). [reqId] — id задачи (a-zA-Z0-9). true — принято; итог приходит через [claudeTaskResults].
     */
    @JavascriptInterface
    fun claudeSendTask(tabId: String?, reqId: String?, text: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try { activity.claudeTab.sendTask(tabId, reqId, text) } catch (e: Exception) { false }
    }

    /**
     * То же, что [claudeSendTask], плюс картинки задачи: [imagesJson] — JSON-массив [{name, mime, b64}] (до 10 штук, до 24 МБ вместе);
     * они прикрепляются в чате вместе с архивом репозитория.
     */
    @JavascriptInterface
    fun claudeSendTaskImages(tabId: String?, reqId: String?, text: String?, imagesJson: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try { activity.claudeTab.sendTask(tabId, reqId, text, imagesJson) } catch (e: Exception) { false }
    }

    /**
     * «Обычная задача»: текст и картинки ([imagesJson] — [{name, mime, b64}], может быть пустым) уходят в новый диалог вкладки [tabId] как есть.
     * Архив репозитория не скачивается и не прикладывается, плашка агента не заводится, а fix.zip в этом чате автокоммитом не обрабатывается.
     */
    @JavascriptInterface
    fun claudeSendTaskPlain(tabId: String?, reqId: String?, text: String?, imagesJson: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try { activity.claudeTab.sendTask(tabId, reqId, text, imagesJson, true) } catch (e: Exception) { false }
    }

    /**
     * Файл задачи (видео, документ…) для агента, передача кусками: begin → append(ссылка, base64) … → finish. Возвращает ссылку (ref) или пустую строку при ошибке.
     * Потом файл указывается в списке вложений задачи записью {name, mime, ref} (до 30 МБ на файл, до 60 МБ вместе).
     */
    @JavascriptInterface
    fun claudeTaskFileBegin(): String {
        if (!activity.pageTrusted) return ""
        return try { ClaudeTaskFiles.begin(activity.applicationContext.cacheDir) } catch (e: Exception) { "" }
    }

    /** Очередной кусок файла (base64 без префикса). false — передача прервана, файл удалён. */
    @JavascriptInterface
    fun claudeTaskFileAppend(ref: String?, b64: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try { ClaudeTaskFiles.append(ref, b64) } catch (e: Exception) { false }
    }

    /** Конец передачи файла: JSON {"ok":true,"ref":"…","bytes":N} или {"ok":false,"error":"…"}. */
    @JavascriptInterface
    fun claudeTaskFileFinish(ref: String?): String {
        if (!activity.pageTrusted) return "{\"ok\":false,\"error\":\"нет доступа\"}"
        return try { ClaudeTaskFiles.finish(ref) } catch (e: Exception) { "{\"ok\":false,\"error\":\"ошибка\"}" }
    }

    /** Отмена передачи файла: недописанный файл удаляется. */
    @JavascriptInterface
    fun claudeTaskFileCancel(ref: String?) {
        if (!activity.pageTrusted) return
        try { ClaudeTaskFiles.cancel(ref) } catch (e: Exception) { }
    }

    /** Итоги фоновых отправок: JSON-массив [{id, ok, msg}], очередь очищается. */
    @JavascriptInterface
    fun claudeTaskResults(): String {
        if (!activity.pageTrusted) return "[]"
        return try { ClaudeTaskResults.take() } catch (e: Exception) { "[]" }
    }

    /**
     * Сундучок у задачи через очередь: свободному агенту (и, для fix.zip, свободной очереди) задача уходит сразу, иначе встаёт в очередь и уходит сама.
     * [plain] — «Обычная задача», иначе fix.zip. [imagesJson] — [{name, mime, b64}] или пусто. Возвращает "sent" (ушла сразу), "queued" (ждёт) или "" (не принята).
     * Итог отправки, как и раньше, приходит через [claudeTaskResults].
     */
    @JavascriptInterface
    fun claudeQueueTask(tabId: String?, reqId: String?, text: String?, imagesJson: String?, plain: Boolean): String {
        if (!activity.pageTrusted) return ""
        return try { ClaudeQueue.submit(activity.claudeTab, tabId, reqId, text, imagesJson, plain) } catch (e: Exception) { "" }
    }

    /**
     * «Доделать в том же диалоге» (у задачи стоит +N+): как [claudeQueueTask] для fix.zip, но задача уходит в прежний чат этого агента (если оболочка его помнит)
     * с текстом «Доделай работу…» и свежим архивом репозитория; нет прежнего чата — как новая задача с текстом [text]. Итог — через [claudeTaskResults].
     */
    @JavascriptInterface
    fun claudeQueueTaskResume(tabId: String?, reqId: String?, text: String?, imagesJson: String?): String {
        if (!activity.pageTrusted) return ""
        return try { ClaudeQueue.submit(activity.claudeTab, tabId, reqId, text, imagesJson, false, true) } catch (e: Exception) { "" }
    }

    /**
     * Кнопка-молния у задачи: отправить агенту [tabId] прямо сейчас — без очереди, без оглядки на график «Агенты не должны работать»,
     * ожидание токенов и занятость агента. [mode] "fix" | "fixit" | "plain"; [resume] — доделать в прежнем диалоге. true — задача принята.
     */
    @JavascriptInterface
    fun claudeSendTaskNow(tabId: String?, reqId: String?, text: String?, imagesJson: String?, mode: String?, resume: Boolean): Boolean {
        if (!activity.pageTrusted) return false
        val plain = mode == "plain"
        return try {
            ClaudeQueue.cancel(reqId) // ждущая в очереди запись этой задачи не должна уйти второй раз
            val ok = activity.claudeTab.sendTask(tabId, reqId, text, imagesJson, plain, resume && !plain, mode == "fixit")
            if (ok && !plain) AgentRuns.supersede(reqId ?: "") // прежний крестик этой задачи больше не держит агента и очередь
            ok
        } catch (e: Exception) { false }
    }

    /**
     * Очередь с явным режимом: [mode] "fix" (fix.zip, bible-tracker), "fixit" (fixit.zip, swipeglide) или "plain" («Обычная задача»); [resume] — доделать в прежнем диалоге
     * (только fix / fixit). Остальное как у [claudeQueueTask]. Возвращает "sent" | "queued" | "".
     */
    @JavascriptInterface
    fun claudeQueueTaskMode(tabId: String?, reqId: String?, text: String?, imagesJson: String?, mode: String?, resume: Boolean): String {
        if (!activity.pageTrusted) return ""
        val plain = mode == "plain"
        val fixit = mode == "fixit"
        return try { ClaudeQueue.submit(activity.claudeTab, tabId, reqId, text, imagesJson, plain, resume && !plain, fixit) } catch (e: Exception) { "" }
    }

    /** Остановки «токены кончились» у задач (красный крестик в острове), которых страница ещё не видела: JSON-массив [{id, tab, t}], очередь очищается. */
    @JavascriptInterface
    fun claudeTaskStops(): String {
        if (!activity.pageTrusted) return "[]"
        return try { ClaudeTaskChats.takeStops(activity.applicationContext) } catch (e: Exception) { "[]" }
    }

    /** Ждущие задачи по порядку: JSON-массив [{id, tab, mode ("fix" | "plain"), sending}]. */
    @JavascriptInterface
    fun claudeQueueState(): String {
        if (!activity.pageTrusted) return "[]"
        return try { ClaudeQueue.stateJson() } catch (e: Exception) { "[]" }
    }

    /** Убрать ждущую задачу [reqId] из очереди. true — убрана (ушедшую уже не вернуть). */
    @JavascriptInterface
    fun claudeQueueCancel(reqId: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try { ClaudeQueue.cancel(reqId) } catch (e: Exception) { false }
    }

    /** «Не ждать»: снять ожидание запусков, которые держат очередь [mode] ("fix", "fixit" или "plain"). Возвращает, сколько запусков снято. */
    @JavascriptInterface
    fun claudeQueueRelease(mode: String?): Int {
        if (!activity.pageTrusted) return 0
        return try { ClaudeQueue.release(mode) } catch (e: Exception) { 0 }
    }

    /** График «Агенты не должны работать»: JSON {days: [{on, s, e}] ПН…ВС (минуты от полуночи), rest: сейчас перерыв, end: когда он кончится (мс, 0 — нет)}. */
    @JavascriptInterface
    fun claudeRestGet(): String {
        if (!activity.pageTrusted) return "{}"
        return try { AgentSchedule.stateJson(activity.applicationContext) } catch (e: Exception) { "{}" }
    }

    /** Сохранить график: JSON-массив из 7 объектов {on, s, e} (ПН…ВС). true — сохранён; очередь и служба сразу пересчитываются. */
    @JavascriptInterface
    fun claudeRestSet(json: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try {
            val ok = AgentSchedule.save(activity.applicationContext, json)
            if (ok) ClaudeQueue.scheduleChanged()
            ok
        } catch (e: Exception) { false }
    }

    /**
     * Ближайший срок отправки задачи агенту по часам (мс, 0 — сроков нет): оболочка ставит точный будильник и в этот момент будит страницу,
     * даже если приложение свёрнуто (иначе страница стоит на паузе и задача ждёт, пока пользователь зайдёт сам). Страница шлёт при каждом пересчёте сроков.
     */
    @JavascriptInterface
    fun taskSendWakeSet(at: Double): Boolean {
        if (!activity.pageTrusted) return false
        return try { TaskSendWake.set(activity.applicationContext, if (at.isNaN() || at < 0.0) 0L else at.toLong()) } catch (e: Exception) { false }
    }

    // ---- отправка простых задач по часам самой оболочкой, без страницы ([ScheduledSend]) ----

    /** Готовые к отправке по часам задачи: JSON-массив [{id, at, tab, plain, text}] — полный список, заменяет прежний. true — принят. */
    @JavascriptInterface
    fun scheduledSendSet(json: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try { ScheduledSend.set(activity.applicationContext, json) } catch (e: Exception) { false }
    }

    /** Снять отправку задачи [id] (страница берёт её себе). true — была и снята. */
    @JavascriptInterface
    fun scheduledSendCancel(id: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try { ScheduledSend.cancel(activity.applicationContext, id) } catch (e: Exception) { false }
    }

    /** Что числится за оболочкой: JSON-массив [{id, at}]. */
    @JavascriptInterface
    fun scheduledSendArmed(): String {
        if (!activity.pageTrusted) return "[]"
        return try { ScheduledSend.armedJson(activity.applicationContext) } catch (e: Exception) { "[]" }
    }

    /** Итоги отправок оболочки, которых страница ещё не видела: JSON-массив [{id, at, tab, plain, st, sentAt}]; ящик очищается. */
    @JavascriptInterface
    fun scheduledSendTake(): String {
        if (!activity.pageTrusted) return "[]"
        return try { ScheduledSend.take(activity.applicationContext) } catch (e: Exception) { "[]" }
    }

    /** «Привет» по расписанию: JSON {days: [[минуты] ПН…ВС], next: ближайшее время (мс, 0 — нет), run: идущий запуск, last: итог последнего}. */
    @JavascriptInterface
    fun claudeHelloSchedGet(): String {
        if (!activity.pageTrusted) return "{}"
        return try { AgentHelloSchedule.stateJson(activity.applicationContext) } catch (e: Exception) { "{}" }
    }

    /**
     * Сохранить расписание «Привета»: JSON-массив из 7 массивов минут от полуночи (ПН…ВС). true — сохранено, будильник и служба сразу пересчитаны.
     * При первом сохранении (приложение на экране) один раз показывается системное окно «Не ограничивать работу в фоне»: без него в Doze будильник может опоздать.
     */
    @JavascriptInterface
    fun claudeHelloSchedSet(json: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try {
            val ok = AgentHelloSchedule.save(activity.applicationContext, json)
            if (ok) activity.runOnUiThread { try { AgentKeepAlive.askBatteryExemptionOnce(activity) } catch (e: Exception) { } }
            ok
        } catch (e: Exception) { false }
    }

    // ---------- вкладка «Автоматизация»: режим полёта и точка доступа по расписанию (служба доступности) ----------

    /** JSON состояния вкладки «Автоматизация»: правила, ближайшее действие, журнал, состояние службы доступности (см. AutomationSchedule.stateJson). */
    @JavascriptInterface
    fun automationGet(): String {
        if (!activity.pageTrusted) return "{}"
        return try { AutomationSchedule.stateJson(activity.applicationContext) } catch (e: Exception) { "{}" }
    }

    /** Сети Wi-Fi для выбора в событиях «Подключение к сети Wi-Fi» / «Отключение от сети Wi-Fi»: JSON `{perm: "none"|"fg"|"all", locOn, connected, current, ssids: []}` (см. AutomationWifi.listJson). */
    @JavascriptInterface
    fun automationWifiList(): String {
        if (!activity.pageTrusted) return "{}"
        return try { AutomationWifi.listJson(activity.applicationContext) } catch (e: Exception) { "{}" }
    }

    /** Системный запрос геолокации (без неё Android не называет Wi-Fi сети). Итог — window.__ltOnWifiPermission(true|false). */
    @JavascriptInterface
    fun automationWifiRequestPermission(): Boolean {
        if (!activity.pageTrusted) return false
        return try { activity.runOnUiThread { activity.requestLocationForWifi() }; true } catch (e: Exception) { false }
    }

    // ---------- вкладка «Отложенные загрузки» (DeferredDownloads) ----------

    /** JSON состояния вкладки, см. DeferredDownloads.stateJson. */
    @JavascriptInterface
    fun deferredGet(): String {
        if (!activity.pageTrusted) return "{}"
        return try { DeferredDownloads.stateJson(activity.applicationContext) } catch (e: Exception) { "{}" }
    }

    /** Весь список очередей (без ссылок). true — сохранено. */
    @JavascriptInterface
    fun deferredSave(json: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try { DeferredDownloads.saveQueues(activity.applicationContext, json) } catch (e: Exception) { false }
    }

    /** Галочка «Загружать несколько файлов одновременно». */
    @JavascriptInterface
    fun deferredSetParallel(on: Boolean): Boolean {
        if (!activity.pageTrusted) return false
        return try { DeferredDownloads.setParallel(activity.applicationContext, on); true } catch (e: Exception) { false }
    }

    /** Добавить ссылки в очередь; возвращает, сколько добавлено. */
    @JavascriptInterface
    fun deferredAddLinks(id: String?, text: String?): Int {
        if (!activity.pageTrusted || id.isNullOrEmpty() || text.isNullOrEmpty()) return 0
        return try { DeferredDownloads.addLinks(activity.applicationContext, id, text) } catch (e: Exception) { 0 }
    }

    /** Команда очереди: run / stop / clear / retry / del (с id ссылки). */
    @JavascriptInterface
    fun deferredCommand(id: String?, cmd: String?, itemId: String?): Boolean {
        if (!activity.pageTrusted || id.isNullOrEmpty() || cmd.isNullOrEmpty()) return false
        return try { DeferredDownloads.command(activity.applicationContext, id, cmd, itemId ?: ""); true } catch (e: Exception) { false }
    }

    /** «Что видит служба»: открыть шторку и записать в журнал надписи, которые в ней видны (для подбора названий плиток на этой прошивке). */
    @JavascriptInterface
    fun automationDiag(): Boolean {
        if (!activity.pageTrusted) return false
        return try { AutomationRunner.request(activity.applicationContext, AutomationRunner.DIAG, true, AutomationSchedule.SOURCE_MANUAL) } catch (e: Exception) { false }
    }

    /** «Показать плитку»: открывается шторка, пользователь касается нужной иконки — служба запоминает её место (AutomationTiles). true — задание принято. */
    @JavascriptInterface
    fun automationTeach(feature: String?): Boolean {
        if (!activity.pageTrusted || feature.isNullOrEmpty()) return false
        return try { AutomationRunner.requestTeach(activity.applicationContext, feature) } catch (e: Exception) { false }
    }

    /**
     * Сохранить собственные карточки вкладки «Автоматизация» (кнопка «+»): JSON-массив `[{id, title, trigger: "schedule"|"workout_start"|"workout_end"|"wifi_connect"|"wifi_disconnect", ssid (для событий Wi-Fi), enabled, rules:[{on, days}]}]` —
     * весь список целиком (чего нет, то удалено); значки карточек хранит оболочка. true — сохранено.
     */
    @JavascriptInterface
    fun automationCustomSave(json: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try { AutomationCustom.save(activity.applicationContext, json) } catch (e: Exception) { false }
    }

    /** «Проверить»: сразу нажать по очереди на все значки карточки [id]. true — задание принято службой, итог появится в журнале. */
    @JavascriptInterface
    fun automationCustomRun(id: String?): Boolean {
        if (!activity.pageTrusted || id.isNullOrEmpty()) return false
        return try { AutomationRunner.requestCustom(activity.applicationContext, id, AutomationSchedule.SOURCE_MANUAL) } catch (e: Exception) { false }
    }

    /** Убрать значок номер [index] (с нуля) у карточки [id]. (Добавляется значок через automationTeach("c:" + id).) */
    @JavascriptInterface
    fun automationCustomTileDel(id: String?, index: Int): Boolean {
        if (!activity.pageTrusted || id.isNullOrEmpty()) return false
        return try { AutomationCustom.removeTile(activity.applicationContext, AutomationCustom.keyOf(id), index) } catch (e: Exception) { false }
    }

    /** Действие значка номер [index] (с нуля) карточки [id]: «toggle» — нажать, «on» — включить, «off» — выключить (по цвету значка на снимке экрана). */
    @JavascriptInterface
    fun automationTileSetAction(id: String?, index: Int, action: String?): Boolean {
        if (!activity.pageTrusted || id.isNullOrEmpty() || action.isNullOrEmpty()) return false
        return try { AutomationCustom.setTileAction(activity.applicationContext, AutomationCustom.keyOf(id), index, action) } catch (e: Exception) { false }
    }

    /** «Запомнить цвет»: открыть шторку; пользователь касается любого значка, который сейчас включён ([on] = true) или выключен (false), — служба запоминает его цвет (общий для всех значков). true — задание принято. */
    @JavascriptInterface
    fun automationColorLearn(on: Boolean): Boolean {
        if (!activity.pageTrusted) return false
        return try { AutomationRunner.requestColorLearn(activity.applicationContext, on) } catch (e: Exception) { false }
    }

    /** Галочка «Блокировать действия пользователя на время выполнения действий» (одна на всю вкладку). */
    @JavascriptInterface
    fun automationSetBlockTouch(on: Boolean): Boolean {
        if (!activity.pageTrusted) return false
        return try { AutomationSchedule.setBlockTouch(activity.applicationContext, on); true } catch (e: Exception) { false }
    }

    @JavascriptInterface
    fun automationClearLog(): Boolean {
        if (!activity.pageTrusted) return false
        return try { AutomationSchedule.clearLog(activity.applicationContext); true } catch (e: Exception) { false }
    }

    /** Профиль автоматизаций этого устройства для облака (только карточки; цвета значков и разрешения не входят): JSON-массив, см. AutomationCustom.profileJson. */
    @JavascriptInterface
    fun automationProfileGet(): String {
        if (!activity.pageTrusted) return "[]"
        return try { AutomationCustom.profileJson(activity.applicationContext) } catch (e: Exception) { "[]" }
    }

    /** «Применить к этому устройству»: заменить карточки профилем [json] (см. AutomationCustom.applyProfile). Цвета значков и разрешения не меняются. true — применено. */
    @JavascriptInterface
    fun automationProfileApply(json: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try { AutomationCustom.applyProfile(activity.applicationContext, json) } catch (e: Exception) { false }
    }

    /** Подсказка для названия устройства: имя, которое владелец задал телефону (если система его отдаёт), иначе производитель и модель. */
    @JavascriptInterface
    fun automationDeviceHint(): String {
        if (!activity.pageTrusted) return ""
        var name = ""
        try { name = (android.provider.Settings.Global.getString(activity.applicationContext.contentResolver, "device_name") ?: "").trim() } catch (e: Exception) { }
        if (name.isEmpty()) {
            val man = Build.MANUFACTURER ?: ""
            val model = Build.MODEL ?: ""
            name = if (model.lowercase().startsWith(man.lowercase())) model else (man + " " + model)
            name = name.trim().replaceFirstChar { it.uppercase() }
        }
        return name.take(40)
    }

    /** Открыть системные настройки доступности (там включается «LifeTracker: автоматизация»). */
    @JavascriptInterface
    fun automationOpenAccessibility(): Boolean {
        if (!activity.pageTrusted) return false
        return try {
            activity.runOnUiThread {
                try { activity.startActivity(android.content.Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { }
            }
            true
        } catch (e: Exception) { false }
    }

    /** Открыть настройки, где лежит «режим в кармане»: у Xiaomi / Redmi / Poco — блокировка экрана, у остальных — экран. */
    @JavascriptInterface
    fun automationOpenDisplaySettings(): Boolean {
        if (!activity.pageTrusted) return false
        return try {
            activity.runOnUiThread {
                try { PocketMode.openSettings(activity) } catch (e: Exception) { }
            }
            true
        } catch (e: Exception) { false }
    }

    /** Открыть «Данные о приложении» (Android 13+: там в меню ⋮ нужно один раз выбрать «Разрешить ограниченные настройки», иначе службу доступности не включить). */
    @JavascriptInterface
    fun automationOpenAppInfo(): Boolean {
        if (!activity.pageTrusted) return false
        return try {
            activity.runOnUiThread {
                try {
                    val i = android.content.Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + activity.packageName))
                    activity.startActivity(i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (e: Exception) { }
            }
            true
        } catch (e: Exception) { false }
    }

    /**
     * «Отправить всем «Привет»»: каждому свободному агенту в новый чат уходит «Привет», агент при этом не занимается, но получает окно токенов 5 ч 1 мин.
     * [skipJson] — JSON-массив id вкладок, которым не отправлять (им уже давали задачу в этом окне). Возвращает JSON {sent, busy, active, skipped}.
     */
    @JavascriptInterface
    fun claudeNetOnline(): Boolean {
        if (!activity.pageTrusted) return true
        return try { NetState.online(activity.applicationContext) } catch (e: Exception) { true }
    }

    @JavascriptInterface
    fun claudeHelloAll(skipJson: String?): String {
        if (!activity.pageTrusted) return "{}"
        return try { activity.claudeTab.sendHelloAll(skipJson) } catch (e: Exception) { "{}" }
    }

    /**
     * Архив репозитория (GitHub, ветка main) прикрепляется в текущий диалог текущей вкладки Claude; сообщение не отправляется.
     * true — принято (ход и итог показывают подсказки приложения); false — нельзя сейчас (страница не загружена, идёт отправка задачи или прикрепление).
     */
    @JavascriptInterface
    fun claudeAttachRepo(): Boolean {
        if (!activity.pageTrusted) return false
        var ok = false
        val latch = java.util.concurrent.CountDownLatch(1)
        activity.runOnUiThread { try { ok = activity.claudeTab.attachRepo() } catch (e: Exception) { } finally { latch.countDown() } }
        latch.await(5, java.util.concurrent.TimeUnit.SECONDS)
        return ok
    }

    /**
     * Прикрепить архив к текущему диалогу текущей вкладки Claude с выбором: [mode] "fixit" — репозиторий swipeglide (fixit.zip),
     * иначе bible-tracker (fix.zip). true — принято (ход и итог показывают подсказки); false — нельзя сейчас или не заданы owner и repo для fixit.
     */
    @JavascriptInterface
    fun claudeAttachRepoMode(mode: String?): Boolean {
        if (!activity.pageTrusted) return false
        val fixit = mode == "fixit"
        var ok = false
        val latch = java.util.concurrent.CountDownLatch(1)
        activity.runOnUiThread { try { ok = activity.claudeTab.attachRepo(fixit) } catch (e: Exception) { } finally { latch.countDown() } }
        latch.await(5, java.util.concurrent.TimeUnit.SECONDS)
        return ok
    }

    /** Окна токенов от «Привета» по агентам: JSON {"tabs":{id:{at, end, pending, busy, err}}}. */
    @JavascriptInterface
    fun claudeHelloState(): String {
        if (!activity.pageTrusted) return "{}"
        return try { activity.claudeTab.helloState() } catch (e: Exception) { "{}" }
    }

    /** Успешные коммиты fix.zip, которых страница ещё не видела: JSON-массив [{id, tab, t}], очередь очищается. */
    @JavascriptInterface
    fun claudeTaskCommits(): String {
        if (!activity.pageTrusted) return "[]"
        return try { AutoCommit.takeTaskCommits(activity.applicationContext) } catch (e: Exception) { "[]" }
    }

    /**
     * «Закоммитить fix.zip»: самый свежий fix.zip из папки «Загрузки» коммитится в репозиторий в фоне (настройки и токен — как у автокоммита).
     * true — запущено; false — страница не доверенная или предыдущий ручной коммит ещё идёт. Итог — в [commitFixZipState].
     */
    @JavascriptInterface
    fun commitFixZip(): Boolean {
        if (!activity.pageTrusted) return false
        return try { AutoCommit.commitFromDownloads(activity) } catch (e: Exception) { false }
    }

    /** Ход ручного коммита: JSON {busy, last: {time, status: "ok"|"nothing"|"error", text}} — последний результат автокоммита (общий с настройками). */
    @JavascriptInterface
    fun commitFixZipState(): String {
        if (!activity.pageTrusted) return "{}"
        return try {
            val last = JSONObject(AutoCommit.stateJson(activity.applicationContext)).optJSONObject("last") ?: JSONObject()
            JSONObject().put("busy", AutoCommit.manualRunning()).put("last", last).toString()
        } catch (e: Exception) { "{}" }
    }

    /** «Закоммитить fixit.zip»: самый свежий fixit.zip из «Загрузок» коммитится в репозиторий swipeglide (настройки блока fixit, токен общий). Итог — в [commitFixitZipState]. */
    @JavascriptInterface
    fun commitFixitZip(): Boolean {
        if (!activity.pageTrusted) return false
        return try { AutoCommit.commitFromDownloads(activity, true) } catch (e: Exception) { false }
    }

    /** Ход ручного коммита fixit.zip: JSON {busy, last: {time, status, text}} — «Последний результат» блока fixit. */
    @JavascriptInterface
    fun commitFixitZipState(): String {
        if (!activity.pageTrusted) return "{}"
        return try {
            val last = JSONObject(AutoCommit.fixitStateJson(activity.applicationContext)).optJSONObject("last") ?: JSONObject()
            JSONObject().put("busy", AutoCommit.manualRunning()).put("last", last).toString()
        } catch (e: Exception) { "{}" }
    }

    /** Проверка: отправить текст в чат прямо сейчас. */
    @JavascriptInterface
    fun claudeSendNow() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.claudeTab.sendNow() }
    }

    // ---------- вкладки-сайты ряда «Интернет» (UserTabs; кнопка «+», usertabs.js) ----------

    /** Показывает WebView вкладки-сайта [id] в прямоугольнике (CSS-пиксели страницы приложения); [url] — адрес по умолчанию при первом открытии. */
    @JavascriptInterface
    fun utabShow(id: String?, url: String?, x: Double, y: Double, w: Double, h: Double): Boolean {
        if (!activity.pageTrusted || id == null) return false
        activity.runOnUiThread { activity.userTabs.show(id, url ?: "", x, y, w, h) }
        return true
    }

    /**
     * Окна под кнопки страницы: [spec] — «x,y,w,h;…» в CSS-пикселях страницы; пусто — окон нет. Возвращает true, если оболочка умеет окна
     * (Android 10+); иначе страница оставляет прежнюю раскладку — сайт заканчивается над рядом кнопок.
     */
    @JavascriptInterface
    fun utabHoles(spec: String?): Boolean {
        if (!activity.pageTrusted || Build.VERSION.SDK_INT < 29) return false
        activity.runOnUiThread { activity.userTabs.setHoles(spec) }
        return true
    }

    /** Прячет показанную вкладку-сайт (страница живёт за краем, место на ней сохраняется). */
    @JavascriptInterface
    fun utabHide() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.userTabs.hide() }
    }

    /**
     * Ссылка из приложения: страница кладётся ПОВЕРХ истории вкладки [id] («Ссылки» ряда «Интернет»), «назад» возвращает на прежнюю.
     * Сохранённая история и место не стираются (в отличие от [utabGo]). Адрес — только http/https (http поднимается до https).
     */
    @JavascriptInterface
    fun utabOpen(id: String?, url: String?) {
        if (!activity.pageTrusted || id == null) return
        activity.runOnUiThread { activity.userTabs.open(id, url ?: "") }
    }

    // ---------- ссылки на видео: приложение по выбору пользователя (VideoLinks; версию моста не меняет) ----------

    /** JSON {"target":"" | "ask" | "<пакет>", "missing":bool, "apps":[{"pkg","label","specific"}]}: что выбрано и какие приложения умеют открывать такие ссылки. */
    @JavascriptInterface
    fun videoLinksGet(): String {
        if (!activity.pageTrusted) return "{}"
        return try { VideoLinks.stateJson(activity.applicationContext) } catch (e: Exception) { "{}" }
    }

    /** Запоминает выбор: "" — вкладка «Ссылки» (как раньше), "ask" — спрашивать каждый раз, иначе имя пакета приложения. Возвращает то же, что [videoLinksGet]. */
    @JavascriptInterface
    fun videoLinksSet(target: String?): String {
        if (!activity.pageTrusted) return "{}"
        return try {
            VideoLinks.setTarget(activity.applicationContext, target)
            VideoLinks.stateJson(activity.applicationContext)
        } catch (e: Exception) { "{}" }
    }

    /** Открывает http/https-ссылку так же, как любую ссылку приложения: ссылка на видео — в выбранном приложении, остальные — по прежним правилам (MainActivity.openLink). */
    @JavascriptInterface
    fun openVideoLink(url: String?): Boolean {
        if (!activity.pageTrusted || url.isNullOrBlank()) return false
        val uri = try { Uri.parse(url.trim()) } catch (e: Exception) { return false }
        val scheme = uri.scheme?.lowercase()
        if (scheme != "http" && scheme != "https") return false
        activity.runOnUiThread { activity.openLink(uri) }
        return true
    }

    /** Новый адрес вкладки: сохранённое место сбрасывается, грузится новая страница. */
    @JavascriptInterface
    fun utabGo(id: String?, url: String?) {
        if (!activity.pageTrusted || id == null) return
        activity.runOnUiThread { activity.userTabs.go(id, url ?: "") }
    }

    @JavascriptInterface
    fun utabReload(id: String?) {
        if (!activity.pageTrusted || id == null) return
        activity.runOnUiThread { activity.userTabs.reload(id) }
    }

    /** Вкладку удалили: WebView, сохранённое состояние и значок пропадают. */
    @JavascriptInterface
    fun utabRemove(id: String?) {
        if (!activity.pageTrusted || id == null) return
        activity.runOnUiThread { activity.userTabs.remove(id) }
    }

    /** JSON: {"created":bool,"ready":bool,"shown":bool,"url":"...","title":"...","canGoBack":bool,"rev":N} — rev растёт, когда сайт отдал новый значок. */
    @JavascriptInterface
    fun utabGetState(id: String?): String {
        if (!activity.pageTrusted || id == null) return "{}"
        return try { activity.userTabs.stateJson(id) } catch (e: Exception) { "{}" }
    }

    /** Включает/выключает отдельный вход («Вход только на этой вкладке») на вкладке-сайте [id]; страница вкладки пересоздаётся. */
    @JavascriptInterface
    fun utabOwnLogin(id: String?, on: Boolean) {
        if (!activity.pageTrusted || id == null) return
        activity.runOnUiThread { activity.userTabs.setOwnLogin(id, on) }
    }

    /** Включён ли отдельный вход на вкладке-сайте [id] (по умолчанию нет). */
    @JavascriptInterface
    fun utabOwnLoginGet(id: String?): Boolean {
        if (!activity.pageTrusted || id == null) return false
        return try { activity.userTabs.ownLogin(id) } catch (e: Exception) { false }
    }

    /** Умеет ли WebView отдельные профили (иначе галочку не показываем). */
    @JavascriptInterface
    fun utabOwnLoginOk(): Boolean {
        if (!activity.pageTrusted) return false
        return try { activity.userTabs.ownLoginSupported() } catch (e: Throwable) { false }
    }

    /** Включает/выключает скрытие пустых рекламных блоков на вкладке-сайте [id]; действует на открытую страницу сразу. */
    @JavascriptInterface
    fun utabAdHide(id: String?, on: Boolean) {
        if (!activity.pageTrusted || id == null) return
        activity.runOnUiThread { activity.userTabs.setAdHide(id, on) }
    }

    /** Скрываются ли пустые рекламные блоки на вкладке-сайте [id] (по умолчанию да). */
    @JavascriptInterface
    fun utabAdHideGet(id: String?): Boolean {
        if (!activity.pageTrusted || id == null) return true
        return try { activity.userTabs.adHide(id) } catch (e: Exception) { true }
    }

    /** Включает/выключает уменьшение полей на вкладке-сайте [id]; действует на открытую страницу сразу. */
    @JavascriptInterface
    fun utabTrim(id: String?, on: Boolean) {
        if (!activity.pageTrusted || id == null) return
        activity.runOnUiThread { activity.userTabs.setTrim(id, on) }
    }

    /** Убираются ли поля на вкладке-сайте [id] (по умолчанию да). */
    @JavascriptInterface
    fun utabTrimGet(id: String?): Boolean {
        if (!activity.pageTrusted || id == null) return true
        return try { activity.userTabs.trim(id) } catch (e: Exception) { true }
    }

    /** Ширина обрезки полей на вкладке-сайте [id], dp с каждой стороны (0 — выкл.); действует на открытую страницу сразу. */
    @JavascriptInterface
    fun utabTrimDp(id: String?, dp: Int) {
        if (!activity.pageTrusted || id == null) return
        activity.runOnUiThread { activity.userTabs.setTrimDp(id, dp) }
    }

    /** Ширина обрезки полей на вкладке-сайте [id], dp (по умолчанию 0). */
    @JavascriptInterface
    fun utabTrimDpGet(id: String?): Int {
        if (!activity.pageTrusted || id == null) return 0
        return try { activity.userTabs.trimDp(id) } catch (e: Exception) { 0 }
    }

    /** Сколько элементов страниц убрано на вкладке-сайте [id] удержанием и ластиком (UserTabs 9.1, ElementEraser). */
    @JavascriptInterface
    fun utabErasedCount(id: String?): Int {
        if (!activity.pageTrusted || id == null) return 0
        return try { activity.userTabs.erasedCount(id) } catch (e: Exception) { 0 }
    }

    /** Возвращает всё, что убрано на вкладке-сайте [id]; открытая страница меняется сразу. */
    @JavascriptInterface
    fun utabErasedClear(id: String?) {
        if (!activity.pageTrusted || id == null) return
        activity.runOnUiThread { activity.userTabs.clearErased(id) }
    }

    /** Список убранного на вкладке-сайте [id] целиком: `{"at":метка,"r":[{"h","s"}]}` (для синхронизации между устройствами). */
    @JavascriptInterface
    fun utabErasedGet(id: String?): String {
        if (!activity.pageTrusted || id == null) return "{}"
        return try { activity.userTabs.erasedJson(id) } catch (e: Exception) { "{}" }
    }

    /** Принимает список убранного с другого устройства ([at] — его метка, [rulesJson] — массив правил); берётся, только если новее своего. */
    @JavascriptInterface
    fun utabErasedSet(id: String?, at: Double, rulesJson: String?) {
        if (!activity.pageTrusted || id == null || rulesJson == null) return
        activity.runOnUiThread { activity.userTabs.setErased(id, at.toLong(), rulesJson) }
    }

    /** Значок сайта как data:image/png;base64 (пусто, пока сайт его не отдал). */
    @JavascriptInterface
    fun utabGetIcon(id: String?): String {
        if (!activity.pageTrusted || id == null) return ""
        return try { activity.userTabs.iconDataUrl(id) } catch (e: Exception) { "" }
    }

    /** Цвет статус-бара: "#rrggbb", "#rgb" или "rgb(r, g, b)". Значок светлый/тёмный выбирается по яркости цвета. */
    @JavascriptInterface
    fun setStatusBarColor(color: String?) {
        if (!activity.pageTrusted) return
        val parsed = parseCssColor(color) ?: return
        activity.runOnUiThread { activity.applyStatusBarColor(parsed) }
    }

    private fun parseCssColor(source: String?): Int? {
        val value = source?.trim() ?: return null
        if (value.isEmpty()) return null

        val rgb = Regex("""rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})""").find(value)
        if (rgb != null) {
            val (r, g, b) = rgb.destructured
            return Color.rgb(r.toInt().coerceIn(0, 255), g.toInt().coerceIn(0, 255), b.toInt().coerceIn(0, 255))
        }

        var hex = value
        if (Regex("^#[0-9a-fA-F]{3}$").matches(hex)) {
            hex = "#" + hex.substring(1).map { "$it$it" }.joinToString("")
        }
        return try {
            Color.parseColor(hex) or 0xFF000000.toInt()
        } catch (e: IllegalArgumentException) {
            null
        }
    }

    // ---------- вкладка «Помодоро» (PomodoroTimer / PomodoroService; set2s_16) ----------

    /**
     * Начать сессию: [task] — название задачи, длительности в минутах, [cycles] — рабочих циклов до длинного перерыва.
     * Повторный вызов начинает сессию заново. Возвращает состояние, как [pomodoroState].
     */
    @JavascriptInterface
    fun pomodoroStart(task: String?, workMin: Int, shortMin: Int, longMin: Int, cycles: Int): String {
        if (!activity.pageTrusted) return "{}"
        val ctx = activity.applicationContext
        PomodoroTimer.start(ctx, task, workMin, shortMin, longMin, cycles)
        return PomodoroTimer.stateJson(ctx)
    }

    /** Пауза / продолжить (в ожидании после перерыва ничего не делает). */
    @JavascriptInterface
    fun pomodoroPause(): String {
        if (!activity.pageTrusted) return "{}"
        val ctx = activity.applicationContext
        PomodoroTimer.togglePause(ctx)
        return PomodoroTimer.stateJson(ctx)
    }

    /** «+5 минут»: продлевает фазу; в первую минуту перерыва возвращает к работе ещё на 5 минут. */
    @JavascriptInterface
    fun pomodoroPlus5(): String {
        if (!activity.pageTrusted) return "{}"
        val ctx = activity.applicationContext
        PomodoroTimer.plus5(ctx)
        return PomodoroTimer.stateJson(ctx)
    }

    /** Пропустить перерыв / начать работу после перерыва (во время работы ничего не делает). */
    @JavascriptInterface
    fun pomodoroSkip(): String {
        if (!activity.pageTrusted) return "{}"
        val ctx = activity.applicationContext
        PomodoroTimer.skip(ctx)
        return PomodoroTimer.stateJson(ctx)
    }

    @JavascriptInterface
    fun pomodoroStop(): String {
        if (!activity.pageTrusted) return "{}"
        val ctx = activity.applicationContext
        PomodoroTimer.stop(ctx)
        return PomodoroTimer.stateJson(ctx)
    }

    /**
     * JSON: {"active","workMin","shortMin","longMin","cycles","now"} и, пока сессия идёт, ещё {"phase":"work|short|long|wait",
     * "running","endAt","leftMs","totalMs","waitSince","phaseStart","flashUntil","cycle","task"}. Время — часы телефона (мс).
     */
    @JavascriptInterface
    fun pomodoroState(): String {
        if (!activity.pageTrusted) return "{}"
        return PomodoroTimer.stateJson(activity.applicationContext)
    }

    /** JSON-массив законченных рабочих отрезков помодоро, которые страница ещё не сохранила: [{"id","task","start","end"}] (мс). */
    @JavascriptInterface
    fun pomodoroTakeFinished(): String {
        if (!activity.pageTrusted) return "[]"
        return PomodoroTimer.takeFinishedJson(activity.applicationContext)
    }

    /** Страница сохранила отрезки с этими id (JSON-массив строк) — убрать их из очереди оболочки. */
    @JavascriptInterface
    fun pomodoroAckFinished(idsJson: String?) {
        if (!activity.pageTrusted || idsJson == null) return
        PomodoroTimer.ackFinished(activity.applicationContext, idsJson)
    }

    /** Страница сообщает (раз в секунду), что вкладка «Помодоро» на экране: пока это так, плашка в приложении скрыта. */
    @JavascriptInterface
    fun pomodoroUi(open: Boolean) {
        if (!activity.pageTrusted) return
        PomodoroTimer.uiOpen = open
    }

    // ---------- вкладка «Система»: усиление громкости (VolumeBoost; set2s_15) ----------

    /** JSON: {"pct":100|125|150|200,"works":true|false,"error":"..."}; works — эффект сейчас реально включён. */
    @JavascriptInterface
    fun volumeBoostGet(): String {
        if (!activity.pageTrusted) return "{}"
        return VolumeBoost.stateJson(activity.applicationContext)
    }

    /** Выбрать усиление (100/125/150/200 %); возвращает состояние, как [volumeBoostGet]. */
    @JavascriptInterface
    fun volumeBoostSet(pct: Int): String {
        if (!activity.pageTrusted) return "{}"
        return VolumeBoost.set(activity.applicationContext, pct)
    }

    /** Способ усиления: 0 — LoudnessEnhancer, 1 — DynamicsProcessing; возвращает состояние, как [volumeBoostGet]. */
    @JavascriptInterface
    fun volumeBoostSetEngine(engine: Int): String {
        if (!activity.pageTrusted) return "{}"
        return VolumeBoost.setEngine(activity.applicationContext, engine)
    }

    // ---------- вкладка «Система»: системный плавающий остров (IslandSettings; мост ≥27) ----------

    private fun islandJson(): String {
        val ctx = activity.applicationContext
        val overlay = try {
            Build.VERSION.SDK_INT < Build.VERSION_CODES.M || android.provider.Settings.canDrawOverlays(ctx)
        } catch (e: Exception) {
            false
        }
        return JSONObject().put("system", IslandSettings.systemEnabled(ctx)).put("supported", IslandSettings.systemSupported(ctx)).put("overlay", overlay).toString()
    }

    /** JSON: {"system":true|false,"supported":true|false,"overlay":true|false}; system — отдавать ли острова системе, supported — есть ли на телефоне системный остров (HyperOS или Android 16+; иначе system всегда false и менять его нельзя), overlay — выдано ли «Поверх других приложений». */
    @JavascriptInterface
    fun islandGet(): String {
        if (!activity.pageTrusted) return "{}"
        return islandJson()
    }

    /** Включить/выключить системный плавающий остров; идущим таймерам, помодоро и секундомеру тут же пересобираются службы. Возвращает состояние, как [islandGet]. */
    @JavascriptInterface
    fun islandSetSystem(on: Boolean): String {
        if (!activity.pageTrusted) return "{}"
        val ctx = activity.applicationContext
        IslandSettings.setSystemEnabled(ctx, on)
        try {
            CardTimers.onIslandSettingChanged(ctx)
            if (StopwatchTimer.isActive(ctx)) StopwatchService.refresh(ctx)
            if (PomodoroTimer.isActive(ctx)) PomodoroService.refresh(ctx)
        } catch (e: Exception) {
            // службы подхватят настройку на следующем тике
        }
        return islandJson()
    }

    /** Клавиатурный фокус Android — главному WebView (страница приложения снова получает клавиши физической клавиатуры, например после вкладки-сайта). */
    @JavascriptInterface
    fun focusPage() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.focusPageView() }
    }

    /** Открыть экран разрешения «Поверх других приложений» (на Xiaomi — «Отображение всплывающих окон»): без него плашка вне приложения не рисуется. */
    @JavascriptInterface
    fun islandOpenOverlaySettings() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { InAppIsland.openOverlaySettings(activity.applicationContext) }
    }

    // ---------- видео из заметок и задач на плавающем острове (AppVideo; методы проверяются страницей) ----------

    /**
     * Видео из заметки или задачи играет / стоит на паузе (taskfiles.js; вызывается при смене состояния и раз в секунду, пока идёт).
     * [source] — «Заметки» / «Задачи» (вторая строка карточки), [posMs] / [durMs] — место и длина ролика (длина 0 — неизвестна),
     * [tabKey] — вкладка для нажатия на карточку (пусто — никуда). Остров сам заберёт состояние за полсекунды.
     */
    @JavascriptInterface
    fun appVideoSet(title: String?, source: String?, playing: Boolean, posMs: Double, durMs: Double, tabKey: String?) {
        if (!activity.pageTrusted) return
        val key = (tabKey ?: "").trim()
        val keyOk = key.length <= 60 && key.all { it in 'a'..'z' || it in 'A'..'Z' || it in '0'..'9' || it == '_' }
        // команды острова («Пауза/Играть», «Стоп») уходят странице; в строку скрипта попадают только константы AppVideo
        AppVideo.sender = { cmd -> activity.runPageJs("window.__ltAppVideoCmd && window.__ltAppVideoCmd('" + cmd + "')", null) }
        AppVideo.set(
            title ?: "", source ?: "", playing,
            if (posMs.isNaN()) 0L else posMs.toLong(),
            if (durMs.isNaN() || durMs.isInfinite()) 0L else durMs.toLong(),
            if (keyOk) key else "",
            SystemClock.elapsedRealtime()
        )
    }

    /** Видео из заметки или задачи кончилось, закрыто или пропало вместе с плеером: карточка с острова уходит. */
    @JavascriptInterface
    fun appVideoEnd() {
        if (!activity.pageTrusted) return
        AppVideo.end()
    }

    /**
     * Перед requestFullscreen у видео в карточке задачи (taskfiles.js): как повернуть экран на время полного экрана — "landscape" или
     * "portrait" (вертикальное видео); пусто — сбросить (полный экран не открылся). Действует на ближайший полноэкранный показ; при выходе
     * из него ориентация возвращается ([MainActivity.showSiteFullscreen] / hideSiteFullscreen). Метод проверяется страницей.
     */
    @JavascriptInterface
    fun setVideoFullscreenOrientation(mode: String?) {
        if (!activity.pageTrusted) return
        activity.setPageVideoFsOrientation(if (mode == "portrait" || mode == "landscape") mode else "")
    }

    // ---------- вкладка «Дополнительные возможности»: плавающие часы (FloatingClock; метод проверяется страницей) ----------

    /** JSON: {"on":true|false,"overlay":true|false,"running":true|false}; on — галочка, overlay — выдано ли «Поверх других приложений», running — окно с часами сейчас на экране. */
    @JavascriptInterface
    fun floatingClockGet(): String {
        if (!activity.pageTrusted) return "{}"
        return FloatingClock.stateJson(activity.applicationContext)
    }

    /** Включить/выключить плавающие часы (запускает или останавливает службу); возвращает состояние, как [floatingClockGet]. */
    @JavascriptInterface
    fun floatingClockSet(on: Boolean): String {
        if (!activity.pageTrusted) return "{}"
        return FloatingClock.set(activity.applicationContext, on)
    }

    /** Зафиксировать / освободить плавающий таймер (не принимает нажатия, стоит в левом верхнем углу над часами); возвращает состояние, как [floatingClockGet]. */
    @JavascriptInterface
    fun floatingClockSetLocked(on: Boolean): String {
        if (!activity.pageTrusted) return "{}"
        return FloatingClock.setLockedState(activity.applicationContext, on)
    }

    /** Выбрать стиль плавающих часов (0..10); возвращает состояние, как [floatingClockGet]. */
    @JavascriptInterface
    fun floatingClockSetStyle(style: Int): String {
        if (!activity.pageTrusted) return "{}"
        return FloatingClock.setStyleState(activity.applicationContext, style)
    }

    /** Размер плавающих часов, % (100 — наименьший: высота окна равна высоте плавающего острова); возвращает состояние, как [floatingClockGet]. */
    @JavascriptInterface
    fun floatingClockSetSize(percent: Int): String {
        if (!activity.pageTrusted) return "{}"
        return FloatingClock.setSizeState(activity.applicationContext, percent)
    }

    /** JSON-массив из 11 картинок `data:image/png;base64,…` — превью стилей плавающих часов (рисуются на главном потоке). */
    @JavascriptInterface
    fun floatingClockPreviews(): String {
        if (!activity.pageTrusted) return "[]"
        var out = "[]"
        val latch = java.util.concurrent.CountDownLatch(1)
        activity.runOnUiThread {
            try {
                out = FloatingClock.previewsJson(activity.applicationContext)
            } catch (e: Exception) {
                out = "[]"
            }
            latch.countDown()
        }
        latch.await(5, java.util.concurrent.TimeUnit.SECONDS)
        return out
    }

    // ---------- обмен с другими устройствами аккаунта по Wi-Fi / точке доступа (LanSync; методы проверяются страницей) ----------

    /** Запускает приём и поиск устройств этого аккаунта в локальной сети. JSON состояния, как [lanGet]; {"running":false}, если не вышло. */
    @JavascriptInterface
    fun lanStart(syncId: String?, deviceId: String?): String {
        if (!activity.pageTrusted) return "{\"running\":false}"
        return try {
            LanSync.start(activity.applicationContext, syncId ?: "", deviceId ?: "")
            LanSync.stateJson()
        } catch (e: Exception) { "{\"running\":false}" }
    }

    @JavascriptInterface
    fun lanStop() {
        if (!activity.pageTrusted) return
        try { LanSync.stop() } catch (e: Exception) { }
    }

    /** JSON: {running, port, ips:[свои адреса], peers:[{id, ip, port, ageMs}]}. */
    @JavascriptInterface
    fun lanGet(): String {
        if (!activity.pageTrusted) return "{\"running\":false}"
        return try { LanSync.stateJson() } catch (e: Exception) { "{\"running\":false}" }
    }

    /** Адреса других устройств из облака: JSON {"ips":["192.168.1.5",…], "port":47821}. Нужны для маячков и пробных подключений. */
    @JavascriptInterface
    fun lanHint(json: String?) {
        if (!activity.pageTrusted) return
        try {
            val o = org.json.JSONObject(json ?: "{}")
            val arr = o.optJSONArray("ips")
            val ips = ArrayList<String>()
            if (arr != null) for (i in 0 until arr.length()) ips.add(arr.optString(i, ""))
            LanSync.setHints(ips, o.optInt("port", 0))
        } catch (e: Exception) { }
    }

    /** Код группы общих задач ("" — группы нет): оболочка находит и принимает устройства участников группы по ключу, построенному на коде группы. */
    @JavascriptInterface
    fun lanGroup(groupId: String?) {
        if (!activity.pageTrusted) return
        try { LanSync.setGroup(groupId ?: "") } catch (e: Exception) { }
    }

    /** Запрос устройству [peerId]; когда ответ готов, страница получает `LanSync.onResponse(reqId, статус)` (0 — не дошли) и читает тело на `__lan/out/<reqId>`. */
    @JavascriptInterface
    fun lanRequest(reqId: Int, peerId: String?, path: String?, body: String?) {
        if (!activity.pageTrusted) return
        LanSync.requestAsync(reqId, peerId ?: "", path ?: "", (body ?: "").toByteArray(Charsets.UTF_8))
    }

    /** Прямой приём файла задачи [id] от устройства [peerId] в папку приложения ([LanFetch]); ход — [lanFetchState]. */
    @JavascriptInterface
    fun lanFetchFile(reqId: Int, peerId: String?, id: String?, name: String?, max: Double) {
        if (!activity.pageTrusted) return
        LanFetch.start(activity.applicationContext, reqId, peerId ?: "", id ?: "", name ?: "", if (max > 0) max.toLong() else 0L)
    }

    /** JSON: {s: run|ok|unsupported|gone|toobig|error, d, t, e}. */
    @JavascriptInterface
    fun lanFetchState(reqId: Int): String {
        if (!activity.pageTrusted) return "{\"s\":\"error\"}"
        return LanFetch.stateJson(reqId)
    }

    /** Ответ страницы на входящий запрос [id] (`LanSync.onRequest`). */
    @JavascriptInterface
    fun lanRespond(id: Int, status: Int, body: String?) {
        if (!activity.pageTrusted) return
        LanSync.respond(id, status, (body ?: "").toByteArray(Charsets.UTF_8))
    }

    /** Освободить тело ответа [id] после того, как страница его прочитала. */
    @JavascriptInterface
    fun lanRelease(id: Int) {
        if (!activity.pageTrusted) return
        LanSync.release(id)
    }

    /** Страница: нужно ли держать приём по Wi-Fi при погашенном экране и свёрнутом приложении (обе галочки включены). JSON состояния, как [lanBackgroundInfo]. */
    @JavascriptInterface
    fun lanBackground(wanted: Boolean): String {
        if (!activity.pageTrusted) return "{}"
        return try {
            LanKeep.setWanted(activity.applicationContext, wanted)
            LanKeep.statusJson(activity.applicationContext)
        } catch (e: Exception) { "{}" }
    }

    /** JSON: {wanted, foreground, serviceUp, charging, battery, saver, periodMin, exempt} — для строки под галочкой в настройках. */
    @JavascriptInterface
    fun lanBackgroundInfo(): String {
        if (!activity.pageTrusted) return "{}"
        return try { LanKeep.statusJson(activity.applicationContext) } catch (e: Exception) { "{}" }
    }

    /** Страница: со всеми найденными устройствами сверились — окно сверки в фоне можно закрыть раньше срока. */
    @JavascriptInterface
    fun lanWindowDone() {
        if (!activity.pageTrusted) return
        try { LanKeep.windowDone(activity.applicationContext) } catch (e: Exception) { }
    }

    /** Один раз за установку показать системное окно «Не ограничивать работу в фоне» (без него в Doze окна сверки пропускаются). */
    @JavascriptInterface
    fun lanAskBatteryExempt() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread {
            try { AgentKeepAlive.askBatteryExemptionOnce(activity) } catch (e: Exception) { }
        }
    }

    /** JSON-массив последних строк журнала обмена по Wi-Fi (для панели отладки). */
    @JavascriptInterface
    fun lanLog(): String {
        if (!activity.pageTrusted) return "[]"
        return try { LanSync.logJson() } catch (e: Exception) { "[]" }
    }

    // ---------- скачивание файлов (мост ≥42) ----------

    /** Число потоков по умолчанию для скачивания «В N потоков» (2–8, по умолчанию 4). 0 — страница не доверенная. */
    @JavascriptInterface
    fun downloadThreadsGet(): Int {
        if (!activity.pageTrusted) return 0
        return FileDownloads.threads(activity.applicationContext)
    }

    /** Сохранить число потоков по умолчанию (приводится к 2–8); возвращает сохранённое значение. */
    @JavascriptInterface
    fun downloadThreadsSet(n: Int): Int {
        if (!activity.pageTrusted) return 0
        return FileDownloads.setThreads(activity.applicationContext, n)
    }

    // ---------- скачивание по запросу страницы (мост ≥44; PageHandoff, DownloadLauncher.startForPage) ----------

    /**
     * Запускает скачивание по адресу [url] через общий движок (разведка, окно «Обычное / В N потоков», остров). [optsJson]: `{"name":"Книга.fb2","referer":"https://…"}`.
     * Возвращает `{"ok":true,"req":"<id>"}` или `{"ok":false,"error":"…"}`. Ход — `downloadStatus(req)`; готовый файл — `fetch("./__dl/<req>")`.
     */
    @JavascriptInterface
    fun downloadStart(url: String?, optsJson: String?): String {
        if (!activity.pageTrusted) return org.json.JSONObject().put("ok", false).put("error", "Страница не доверенная").toString()
        val u = url?.trim().orEmpty()
        if (!u.startsWith("http://", ignoreCase = true) && !u.startsWith("https://", ignoreCase = true)) {
            return org.json.JSONObject().put("ok", false).put("error", "Адрес не http/https").toString()
        }
        var name = ""
        var referer = ""
        try {
            val o = org.json.JSONObject(optsJson ?: "{}")
            name = DownloadLogic.safeName(o.optString("name")).takeIf { o.optString("name").isNotBlank() } ?: ""
            referer = o.optString("referer")
        } catch (e: Exception) {
            // без параметров: имя даст сервер
        }
        val app = activity.applicationContext
        val req = PageHandoff.create(app, name)
        activity.runOnUiThread { DownloadLauncher.startForPage(activity, u, name, referer, req) }
        return org.json.JSONObject().put("ok", true).put("req", req.id).toString()
    }

    /** Ход запроса: `{"ok":true,"state":"asking|running|done|failed|canceled","phase":"queued|running|paused|waiting","pct":45,"done":…,"total":…,"threads":N,"error":"…"}`. */
    @JavascriptInterface
    fun downloadStatus(req: String?): String {
        if (!activity.pageTrusted) return org.json.JSONObject().put("ok", false).put("error", "Страница не доверенная").toString()
        return PageHandoff.statusJson(req)
    }

    /** Отмена запроса (окно выбора, закачка): файлы удаляются. */
    @JavascriptInterface
    fun downloadCancel(req: String?): Boolean {
        if (!activity.pageTrusted) return false
        PageHandoff.cancel(activity.applicationContext, req)
        return true
    }

    /** Страница закончила с запросом (забрала файл или показала ошибку): временный файл удаляется, карточка с ошибкой убирается из острова. */
    @JavascriptInterface
    fun downloadRelease(req: String?): Boolean {
        if (!activity.pageTrusted) return false
        PageHandoff.release(activity.applicationContext, req)
        return true
    }

    // ---------- «Сохранение загрузок»: папки по типам файлов (мост ≥43; DownloadFolders, DownloadRules) ----------

    /**
     * Всё для вкладки «Сохранение загрузок»: {"categories":[{key,title,formats,set,enabled,label,ok}], "rules":[{ext,set,enabled,label,ok,overrides?}],
     * "music":{set,name}, "pdf":{set,name}, "maxRules":50, "maxFormatLen":16, "sdk":N}. Ключи записей для остальных методов: `cat:<key>` и `rule:<ext>`.
     */
    @JavascriptInterface
    fun downloadFoldersGet(): String {
        if (!activity.pageTrusted) return "{}"
        return DownloadFolders.stateJson(activity.applicationContext)
    }

    /**
     * «Автокоммит fix.zip» (AutoCommit): состояние для настроек. JSON {"enabled","owner","repo","branch","tokenSet","secureOk",
     * "last":{"time","status","text"}}. Сам токен странице не отдаётся никогда. Версию моста не меняет — страница проверяет наличие методов.
     */
    @JavascriptInterface
    fun autoCommitGet(): String {
        if (!activity.pageTrusted) return "{}"
        return try { AutoCommit.stateJson(activity.applicationContext) } catch (e: Exception) { "{}" }
    }

    /** Сохраняет owner / repo / branch (пусто → main) и переключатель «Автокоммит fix.zip». */
    @JavascriptInterface
    fun autoCommitSave(owner: String?, repo: String?, branch: String?, enabled: Boolean): Boolean {
        if (!activity.pageTrusted) return false
        return try { AutoCommit.save(activity.applicationContext, owner, repo, branch, enabled); true } catch (e: Exception) { false }
    }

    /** «Автокоммит fixit.zip (swipeglide)»: состояние блока. JSON как у [autoCommitGet]; tokenSet — общий токен. */
    @JavascriptInterface
    fun autoCommitFixitGet(): String {
        if (!activity.pageTrusted) return "{}"
        return try { AutoCommit.fixitStateJson(activity.applicationContext) } catch (e: Exception) { "{}" }
    }

    /** Сохраняет owner / repo / branch (пусто → main) и переключатель «Автокоммит fixit.zip». Токен задаётся [autoCommitSetToken] (общий). */
    @JavascriptInterface
    fun autoCommitFixitSave(owner: String?, repo: String?, branch: String?, enabled: Boolean): Boolean {
        if (!activity.pageTrusted) return false
        return try { AutoCommit.saveFixit(activity.applicationContext, owner, repo, branch, enabled); true } catch (e: Exception) { false }
    }

    /** Записывает токен GitHub в защищённое хранилище (пустая строка стирает). false — хранилище недоступно. */
    @JavascriptInterface
    fun autoCommitSetToken(token: String?): Boolean {
        if (!activity.pageTrusted) return false
        return try { AutoCommit.setToken(activity.applicationContext, token) } catch (e: Exception) { false }
    }

    /** Открывает системное окно выбора папки для записи [key]; по результату страница получает window.__ltOnDownloadFolder(key, true|false). */
    @JavascriptInterface
    fun downloadFolderPick(key: String?): Boolean {
        if (!activity.pageTrusted || key.isNullOrBlank()) return false
        activity.runOnUiThread { activity.pickDownloadFolder(key) }
        return true
    }

    /** Переключатель «Включено» записи [key] (включить можно только при выбранной папке). Возвращает новое состояние. */
    @JavascriptInterface
    fun downloadFolderSetEnabled(key: String?, on: Boolean): Boolean {
        if (!activity.pageTrusted || key.isNullOrBlank()) return false
        return DownloadFolders.setEnabled(activity.applicationContext, key, on)
    }

    /** «Сбросить»: папка записи [key] забыта, файлы этого типа снова идут в «Загрузки». */
    @JavascriptInterface
    fun downloadFolderReset(key: String?): Boolean {
        if (!activity.pageTrusted || key.isNullOrBlank()) return false
        return DownloadFolders.reset(activity.applicationContext, key)
    }

    /** «Взять папку из вкладки «Музыка» / «PDF»» (which = "music" | "pdf"). false — папки нет или на неё нет права записи. */
    @JavascriptInterface
    fun downloadFolderUseLibrary(key: String?, which: String?): Boolean {
        if (!activity.pageTrusted || key.isNullOrBlank() || which.isNullOrBlank()) return false
        return DownloadFolders.useLibrary(activity.applicationContext, key, which)
    }

    /** Новое правило «своего формата»: {"ok":true,"ext":"zip","overrides":"Архивы"?} или {"ok":false,"error":"...","exists":true?}. Папку страница просит следом (downloadFolderPick("rule:<ext>")). */
    @JavascriptInterface
    fun downloadRuleAdd(ext: String?, replace: Boolean): String {
        if (!activity.pageTrusted) return "{\"ok\":false}"
        return DownloadFolders.addRule(activity.applicationContext, ext, replace)
    }

    @JavascriptInterface
    fun downloadRuleRemove(ext: String?): Boolean {
        if (!activity.pageTrusted) return false
        return DownloadFolders.removeRule(activity.applicationContext, ext)
    }

    // ---------- карточки заряда на вкладке «Карточки предметов» ----------

    /** Куда играют плееры приложения и есть ли наушники ([AudioRoute.state]). */
    @JavascriptInterface
    fun audioState(): String {
        if (!activity.pageTrusted) return "{}"
        return try {
            AudioRoute.state(activity.applicationContext).toString()
        } catch (e: Exception) {
            "{}"
        }
    }

    /** «hp» — в наушники, «spk» — в динамик. */
    @JavascriptInterface
    fun audioSet(out: String) {
        if (!activity.pageTrusted || (out != "hp" && out != "spk")) return
        AudioRoute.choose(out == "hp")
    }

    /** Звук вкладок-сайтов в динамик через захват: включить (спросит согласие) или выключить ([AudioCapture]). */
    @JavascriptInterface
    fun audioCapture(on: Boolean) {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { if (on) AudioCapture.start(activity) else AudioCapture.stop(activity) }
    }

    /** JSON заряда телефона и Bluetooth-устройств ([QrBattery.snapshot]). Версию моста не меняет — страница проверяет наличие метода. */
    @JavascriptInterface
    fun batteryState(): String {
        if (!activity.pageTrusted) return "{}"
        return try {
            val app = activity.applicationContext
            QrBattery.register(app) // заряд устройства приходит вещанием — приёмник нужен и без виджета
            QrBattery.snapshot(app).toString()
        } catch (e: Exception) {
            "{}"
        }
    }

    /** Запросить доступ «Устройства поблизости» (Android 12+) — по нажатию на карточку заряда. */
    @JavascriptInterface
    fun batteryAskPermission() {
        if (!activity.pageTrusted) return
        activity.runOnUiThread { activity.requestBluetoothForWidget() }
    }

    // ---------- виджеты «Стопка QR-карточек» (мост ≥31) ----------

    /** Страница присылает все виджеты конструктора и картинки лиц карточек (widgets.js). true — принято. */
    @JavascriptInterface
    fun widgetsSync(json: String?): Boolean {
        if (!activity.pageTrusted) return false
        val ok = QrWidgets.sync(activity.applicationContext, json)
        // галочку «Отображать заряд аккумулятора» включили — просим доступ к Bluetooth (заряд наушников)
        if (ok && QrWidgets.consumeBatteryAsk(activity.applicationContext)) activity.runOnUiThread { activity.requestBluetoothForWidget() }
        return ok
    }

    /** {"sdk","canPin","placed":{id виджета конструктора: число экземпляров на рабочем столе}}. */
    @JavascriptInterface
    fun widgetsState(): String {
        if (!activity.pageTrusted) return "{}"
        return try {
            QrWidgets.stateJson(activity.applicationContext)
        } catch (e: Exception) {
            "{}"
        }
    }

    /** Действие карточки [cardId] сработало в приложении: в виджетах, где у неё выбрано «скрывать» или «в конец», стопка обновится. */
    @JavascriptInterface
    fun widgetCardFired(cardId: String?) {
        if (!activity.pageTrusted || cardId.isNullOrEmpty()) return
        try {
            QrWidgets.onCardFired(activity.applicationContext, cardId)
        } catch (e: Exception) {
            // виджеты не должны мешать приложению
        }
    }

    /** Страница сообщает, какая тренировка ждёт оценки нагрузки (id записи; пусто — никакая): карточка «Как тренировка?» в виджетах встаёт наверх или уходит. */
    @JavascriptInterface
    fun widgetRpeSet(recordId: String?) {
        if (!activity.pageTrusted) return
        try {
            if (QrRpe.setFromPage(activity.applicationContext, recordId)) QrWidgets.onRpeChanged(activity.applicationContext)
        } catch (e: Exception) {
            // виджеты не должны мешать приложению
        }
    }

    /** JSON `[{id, rpe, at}]` — оценки, поставленные кнопками карточки в виджете и ещё не применённые к записям. */
    @JavascriptInterface
    fun widgetRpeTake(): String {
        if (!activity.pageTrusted) return "[]"
        return try {
            QrRpe.takeAnswers(activity.applicationContext)
        } catch (e: Exception) {
            "[]"
        }
    }

    /** Страница применила оценки к записям с этими id (JSON-массив) — убрать их из очереди. */
    @JavascriptInterface
    fun widgetRpeAck(idsJson: String?) {
        if (!activity.pageTrusted) return
        try {
            QrRpe.ackAnswers(activity.applicationContext, idsJson)
        } catch (e: Exception) {
            // повторится
        }
    }

    /** Страница сообщает время (мс) последней отметки настроения, 0 — отметок нет: карточка «Как настроение?» в виджетах появляется в 20:30 только если сегодня отметок не было. */
    @JavascriptInterface
    fun widgetMoodSet(lastMarkAt: String?) {
        if (!activity.pageTrusted) return
        try {
            if (QrMood.setFromPage(activity.applicationContext, lastMarkAt)) QrWidgets.onMoodChanged(activity.applicationContext)
        } catch (e: Exception) {
            // виджеты не должны мешать приложению
        }
    }

    /** JSON `[{k, at}]` — настроения (ключ чувства и время нажатия), отмеченные кнопками карточки в виджете и ещё не внесённые в журнал настроения. */
    @JavascriptInterface
    fun widgetMoodTake(): String {
        if (!activity.pageTrusted) return "[]"
        return try {
            QrMood.takeAnswers(activity.applicationContext)
        } catch (e: Exception) {
            "[]"
        }
    }

    /** Страница внесла отметки с этими временами `at` (JSON-массив чисел) — убрать их из очереди. */
    @JavascriptInterface
    fun widgetMoodAck(atsJson: String?) {
        if (!activity.pageTrusted) return
        try {
            QrMood.ackAnswers(activity.applicationContext, atsJson)
        } catch (e: Exception) {
            // повторится
        }
    }

    /** JSON-массив id задач, которые отметили выполненными двойным нажатием на карточку задачи в виджете и которые страница ещё не применила. */
    @JavascriptInterface
    fun widgetTaskTake(): String {
        if (!activity.pageTrusted) return "[]"
        return try {
            QrWidgets.takeTaskDone(activity.applicationContext)
        } catch (e: Exception) {
            "[]"
        }
    }

    /** Страница отметила задачи с этими id (JSON-массив) — убрать их из очереди. */
    @JavascriptInterface
    fun widgetTaskAck(idsJson: String?) {
        if (!activity.pageTrusted) return
        try {
            QrWidgets.ackTaskDone(activity.applicationContext, idsJson)
        } catch (e: Exception) {
            // повторится
        }
    }

    /** JSON-массив {w, k}: заметки, снятые с виджета двойным нажатием на карточку «Заметки» (w — id виджета конструктора, k — ключ заметки), которые страница ещё не применила. */
    @JavascriptInterface
    fun widgetNoteTake(): String {
        if (!activity.pageTrusted) return "[]"
        return try {
            QrWidgets.takeNoteRemove(activity.applicationContext)
        } catch (e: Exception) {
            "[]"
        }
    }

    /** Страница убрала эти заметки из виджетов (JSON-массив {w, k}) — убрать их из очереди. */
    @JavascriptInterface
    fun widgetNoteAck(json: String?) {
        if (!activity.pageTrusted) return
        try {
            QrWidgets.ackNoteRemove(activity.applicationContext, json)
        } catch (e: Exception) {
            // повторится
        }
    }

    /** JSON-массив {n,key,text,at} — записи об работе агентов Claude, ещё не внесённые страницей в журнал событий. */
    @JavascriptInterface
    fun agentHistoryTake(): String {
        if (!activity.pageTrusted) return "[]"
        return try {
            AgentHistory.take(activity.applicationContext)
        } catch (e: Exception) {
            "[]"
        }
    }

    /** Страница внесла записи с номерами `n` (JSON-массив) — убираем их из очереди. */
    @JavascriptInterface
    fun agentHistoryAck(nsJson: String?) {
        if (!activity.pageTrusted) return
        try {
            AgentHistory.ack(activity.applicationContext, nsJson)
        } catch (e: Exception) {
            // повторим
        }
    }

    /** JSON-массив запусков таймеров {n,id,title,sec,ts} нажатием в виджете без окна, ещё не записанных страницей в журнал событий. */
    @JavascriptInterface
    fun widgetTimerTake(): String {
        if (!activity.pageTrusted) return "[]"
        return try {
            QrWidgets.takeTimerEvents(activity.applicationContext)
        } catch (e: Exception) {
            "[]"
        }
    }

    /** Страница записала запуски с номерами `n` (JSON-массив) — убираем их из очереди. */
    @JavascriptInterface
    fun widgetTimerAck(nsJson: String?) {
        if (!activity.pageTrusted) return
        try {
            QrWidgets.ackTimerEvents(activity.applicationContext, nsJson)
        } catch (e: Exception) {
            // повторим
        }
    }

    /** JSON-массив записей {n,id,on,title,ts[,at,h,m,every,times]} о будильниках, заведённых/выключенных нажатием в виджете и ещё не внесённых страницей в журнал. */
    @JavascriptInterface
    fun widgetAlarmTake(): String {
        if (!activity.pageTrusted) return "[]"
        return try {
            QrWidgets.takeAlarmEvents(activity.applicationContext)
        } catch (e: Exception) {
            "[]"
        }
    }

    /** Страница внесла записи с этими номерами `n` (JSON-массив) — убрать их из очереди. */
    @JavascriptInterface
    fun widgetAlarmAck(nsJson: String?) {
        if (!activity.pageTrusted) return
        try {
            QrWidgets.ackAlarmEvents(activity.applicationContext, nsJson)
        } catch (e: Exception) {
            // повторится
        }
    }

    /** `{"key","title","reason"}` — карточка наверху виджета конструктора [cfgId] и причина («Идёт тренировка», «Будильник через 25 мин»); `key` пуст — ничего не выделено; `{}` — виджета нет. */
    @JavascriptInterface
    fun widgetWhy(cfgId: String?): String {
        if (!activity.pageTrusted || cfgId.isNullOrEmpty()) return "{}"
        return try {
            QrWidgets.whyJson(activity.applicationContext, cfgId).ifEmpty { "{}" }
        } catch (e: Exception) {
            "{}"
        }
    }

    /** Журнал диагностики виджетов (QrWidgets.diag, файл qrdiag.log): текст для кнопки отладки; пусто — ничего не писалось. Версию моста не меняет: страница проверяет наличие метода. */
    @JavascriptInterface
    fun widgetDiagLog(): String {
        if (!activity.pageTrusted) return ""
        return try { QrWidgets.diagText(activity.applicationContext) } catch (e: Exception) { "" }
    }

    /** Журнал длинного скриншота (InnerScrollCapture.log): текст для кнопки отладки; пусто — система ни разу не обращалась к приложению за прокруткой. */
    @JavascriptInterface
    fun scrollCaptureLog(): String {
        if (!activity.pageTrusted) return ""
        return try { InnerScrollCapture.logText() } catch (e: Exception) { "" }
    }

    /** Просит рабочий стол поставить виджет: "requested" | "unsupported" | "missing" | "failed". */
    @JavascriptInterface
    fun widgetPin(widgetId: String?): String {
        if (!activity.pageTrusted || widgetId.isNullOrEmpty()) return "failed"
        return QrWidgets.requestPin(activity.applicationContext, widgetId)
    }

    // ---------- вкладка «Розетки» (sockets.js; SocketsHttp) ----------

    /**
     * Запрос к облаку Tuya (только адреса Tuya, https). [reqJson]: `{"method":"GET","url":"https://…","headers":{…},"body":"…"}`.
     * Возвращает `{"ok":true,"req":"<номер>"}` или `{"ok":false,"error":"…"}`; ответ — `socketsHttpResult(req)`.
     */
    @JavascriptInterface
    fun socketsHttpStart(reqJson: String?): String {
        if (!activity.pageTrusted) return org.json.JSONObject().put("ok", false).put("error", "Страница не доверенная").toString()
        return try { SocketsHttp.start(reqJson) } catch (e: Exception) { org.json.JSONObject().put("ok", false).put("error", "Не удалось начать запрос").toString() }
    }

    /** Ответ на запрос: `{"pending":true}`, пока идёт; затем `{"ok":true,"status":200,"body":"…"}` или `{"ok":false,"error":"…"}` (один раз). */
    @JavascriptInterface
    fun socketsHttpResult(req: String?): String {
        if (!activity.pageTrusted) return org.json.JSONObject().put("ok", false).put("error", "Страница не доверенная").toString()
        return try { SocketsHttp.result(req) } catch (e: Exception) { org.json.JSONObject().put("ok", false).put("error", "Нет ответа").toString() }
    }

    /** Вход в почту и запрос токенов (mail.js, MailAuth.kt). */
    @JavascriptInterface
    fun mailAuthStart(url: String?, host: String?): String =
        if (!activity.pageTrusted) "{\"ok\":false,\"error\":\"Страница не доверенная\"}"
        else try { MailAuth.start(activity, url ?: "", host ?: "") } catch (e: Exception) { "{\"ok\":false,\"error\":\"Не удалось начать вход\"}" }

    @JavascriptInterface
    fun mailAuthResult(): String = if (activity.pageTrusted) MailAuth.result() else "{\"ok\":false}"

    @JavascriptInterface
    fun mailTokenStart(url: String?, body: String?): String =
        if (activity.pageTrusted) MailAuth.tokenStart(url ?: "", body ?: "") else "{\"ok\":false,\"error\":\"Страница не доверенная\"}"

    @JavascriptInterface
    fun mailTokenResult(): String = if (activity.pageTrusted) MailAuth.tokenResult() else "{\"ok\":false}"
}
