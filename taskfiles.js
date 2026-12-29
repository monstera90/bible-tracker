/* ===========================================================================
   taskfiles.js
   Файлы, прикреплённые к задачам и заметкам: видео и любые другие (архивы, документы, звук и т.д.).
   Версия: 7.4 (29.12) — Windows: файл больше 32 МБ читался не целиком («файл прочитан не полностью», кнопка «Т» и др.): `rangeBytes` дочитывает остаток. Откат: taskfiles.js 7.3.
   Версия: (24.12) — видео из заметок и задач на плавающем острове Windows (islandBridge). Откат: прежний taskfiles.js.
   Версия: 7.3 (28.12) — кнопка «+30» (вперёд на 30 с) в плеере карточки (файл и ссылка), перед «На весь экран». Откат: taskfiles.js 7.2.
   Версия: 7.2 (25.12) — развёрнутый ролик по ссылке, рамка которого пропала из карточки без «стоп», возвращается стоп-кадром при следующем проходе `hydrate`. Откат: taskfiles.js 7.1.
   Версия: 7.1 (21.12) — Windows: ролик по ссылке открывался заметно дольше, чем на Android. Плеер сервиса видео прогревается заранее (`warmLinkPlayer`):
   соединения и файлы плеера загружаются скрытой рамкой без запуска, когда на экране появился квадрат ролика и когда на него навели мышь. Откат: taskfiles.js 7.0.
   Версия: 7.0 (21.12) — нажатие на файл, которого ещё нет на этом устройстве, сразу просит его по Wi-Fi и пишет, что мешает (`notHere`, зависимость
   `onMissingClick`). Нужны my.js 201.0, lansync.js 3.0, lanchannels.js 2.0. Откат: taskfiles.js 6.3.
   Версия: 6.3 (20.12) — Windows-клиент (windows/, PLAN_WINDOWS.md, этап 2а): файлы задач лежат в папке приложения на диске, как в APK. Оболочка Windows не создаёт `LifeTrackerNative` (по нему my.js считает, что он в APK), поэтому её синхронный мост tf* — `window.LifeTrackerWinSync` (те же методы и ответы) — берётся только тогда, когда `LifeTrackerNative` нет: `nbridge()`, `flagKey()`, `openExternal()`. В APK и в браузере ничего не меняется (там либо `LifeTrackerNative`, либо ни того ни другого, и всё идёт через OPFS). Старая оболочка Windows без `LifeTrackerWinSync` работает через OPFS, как раньше. Откат: taskfiles.js 6.2 (файлы в папке приложения Windows при этом перестанут быть видны — перед откатом дождитесь, пока переезд закончится).
   Версия: 6.2 (17.12)
   Версия: 6.1 (17.12) — место просмотра и стоп-кадры видео передаются на другие устройства аккаунта. Нужен my.js 198.4.
   Версия: 6.0 (17.12) — ролик по ссылке: (1) в полосе кнопок появилась «шестерёнка» качества (`linkQuality`): плеер перезагружается с того же места со своими родными кнопками, качество выбирается в его меню (из кода сервис задавать качество не даёт); слева сверху остаются «галочка» (вернуть кнопки приложения, без перезагрузки), «на весь экран» и «стоп»; (2) стоп-кадр заполняет всю карточку (класс `tf-frozen-link`). Нужен components.css 29.0. Откат: taskfiles.js 5.11 и components.css 28.18.
   Версия: 5.11 (16.12) — ролик по ссылке: (1) пауза/играть и остров показывали не то, что делает плеер: ждали сообщение `infoDelta`, а плеер присылает `infoDelivery`, поэтому место и состояние не обновлялись, а время досчитывалось само; (2) при масштабе стола кадр отставал от карточки — слой получает тот же масштаб и переставляется сразу при правке стиля предков; (3) скруглены углы окна; (4) касания по видео на столе идут столу — щипок меняет размер карточки, за кадр она перетаскивается. Нужны desk.js 18.8, components.css 28.18, sw.js. Откат: taskfiles.js 5.10.
   Версия: 5.10 (16.12) — ролик по ссылке: (1) был звук без картинки — слой с плеером `#tfLinkHost` лежал под окном настроек (z-index 900 против 1000), теперь поверх него (1000), а когда карточку закрывает окно/диалог или окно настроек закрыто, слой уезжает за экран (`linkCovered`); (2) у плеера нет своих кнопок — теперь управление как у видео из файла: кнопки поверх кадра (играть/пауза, перемотка, время, на весь экран, стоп), нажатие по кадру — пауза/играть, панель прячется через 2,6 с игры; родные кнопки плеера сервиса выключены (`controls=0`); (3) кадр в карточке того же размера, что стоп-кадр `.tf-frozen` (`--tfv-h`), поэтому развёрнутая карточка не меняет высоту при заморозке и запуске; через 20 с паузы плеер освобождается, остаётся обложка с названием, нажатие — с того же места (5.9). Нужны components.css 28.17, sw.js. Откат: taskfiles.js 5.9.
   Версия: 5.9 (16.12) — развёрнутое видео в карточке задачи не сворачивается до «стоп»: через 20 с паузы (а также когда запустили другое видео или карточка пропала из экрана) плеер освобождается, а на его месте остаётся стоп-кадр `.tf-frozen` с названием (из метаданных файла, иначе имя файла); нажатие по кадру — играть с того же места. Переживает перерисовку и перезапуск (`tf_frozen_v1`, только это устройство). То же для роликов по ссылке. Нужны components.css 28.16, sw.js. Откат: taskfiles.js 5.8.
   Версия: 5.8 (16.12) — стол: играющее видео перетаскивается за кадр; место остановки не затирается, если переход на него не случился с первого раза (повтор). Нужен desk.js 17.10. Откат: taskfiles.js 5.7.
   Версия: 5.7 (16.12) — ролик по ссылке не запускался на Android 16: плеер встраивается в чужой iframe, и WebView главного окна блокировал его автозапуск (нужен MainActivity.kt 22.5: mediaPlaybackRequiresUserGesture = false), а если плеер не отвечал или не мог стартовать (отказ встраивания, нет ответа), карточка просто висела с обложкой. Теперь у встроенного плеера есть сторож: нет ни одного сообщения от плеера за 10 с, или ролик так и не пошёл за 25 с — окно закрывается и ссылка открывается обычным путём (`deps.openLink`: вкладка «Ссылки», выбранное приложение или системный выбор), причина пишется в журнал. Откат: taskfiles.js 5.6.
   Версия: 5.6 (15.12) — ссылка на ролик в тексте задачи (my.js 197.3: `taskTextInner` → `linkSquareHtml`) — квадрат с обложкой и «плеем», как у видео из файлов; нажатие разворачивает в карточке встроенный плеер сервиса видео (`openLinkPlayer`): в карточке остаётся рамка `.tf-linkvid` (кадр 16:9 и нижняя полоса с названием, временем и «стоп»), а сам `iframe` живёт в постоянном слое `#tfLinkHost` поверх неё (`linkTrack` следит за рамкой и обрезает слой по прокручиваемым родителям). Поэтому при смене вкладки `iframe` не пересоздаётся и играет дальше: слой уезжает за экран, остров оболочки показывает «Задачи · играет» (название — из плеера), «Пауза» и «Стоп» на острове работают; когда карточка задачи снова рисуется, рамка возвращается (`tryRemountLinkPlayer` из `hydrate`). Без оболочки (нет острова) плеер, потерявший карточку, закрывается через 2,5 с. Управление плеером и чтение места — через `postMessage` (без внешних скриптов). Место запоминается: в самой задаче (`c.vpos`, мост `deps.videoPosGet/videoPosSave`, едет между устройствами; пишется при паузе, «стопе», окончании и не чаще раза в 30 с) и локально (`tf_vidpos_v1`, ключ «v:<id>»); следующий запуск идёт с этого места, дошло до конца — с начала. Ролик, который нельзя встроить, открывается обычной ссылкой (`deps.openLink`). Рамка и квадрат — components.css 28.15. Слово сервиса в коде не пишется (собирается из частей). Нужны my.js 197.3, components.css 28.15, sw.js. Откат: taskfiles.js 5.5.
   Версия: 5.6 (16.12) — видео снова играет в карточке на планшете: причина была в оболочке (WebAssetServer 1.4). С новой оболочкой (tfVersion 2) прежний переход на системный плеер забывается. Откат: taskfiles.js 5.5.
   Версия: 5.5 (15.12) — видео из задач на планшете (Android 13, HyperOS 1): окно просмотра и плеер в карточке писали «встроенный плеер не открыл этот файл (код нет данных)». Причина: WebView планшета не получает данные видео по адресу `./__tf/<id>/<имя>` (метаданных нет, а ответ на Range старый WebView обрабатывает плохо), а запасной путь «из памяти» читал файл тем же адресом (`rangeBytes`) и ломался вместе с ним. Правка: при таком сбое видео играет нативный плеер оболочки (`tfPlayVideo` → NativeVideoActivity на системном MediaPlayer, файл по настоящему пути — как у обычных плееров), без ожидания и без попытки «из памяти»; устройство запоминает это (`tf_native_player`) и дальше открывает видео сразу в нём; место остановки забирается из оболочки (`tfVideoPos`). В журнал при сбое пишется «probe:» — версия WebView и ответ оболочки на Range. Нужны оболочка (NativeBridge 36.1, NativeVideoActivity 1.0, AndroidManifest.xml) и sw.js. Откат: taskfiles.js 5.4.
   Версия: 5.4 (15.12) — видео в карточке задачи не показывалось на планшете (Android 13): высота плеера держалась только на CSS `aspect-ratio`, а на старом WebView он не работает (в плеере заметки это учтено — там padding-top), плеер схлопывался в нулевую высоту. Теперь высота считается в пикселях (`--tfv-h`, `layoutStage`: по пропорциям кадра, не выше `--tfv-maxh`) и пересчитывается при загрузке метаданных, повороте экрана и возврате плеера в карточку. Нужны taskfiles.js и components.css 28.14. Откат: taskfiles.js 5.3.
   Версия: 5.3 (15.12) — видео в карточке на столе планшета: время в плеере переписывалось на каждое `timeupdate` (около 4 раз в секунду) даже без изменения, и каждая такая запись будила наблюдатель my.js (обход вкладки и перекладка всего стола); теперь строка пишется, только когда изменилась (раз в секунду), а сам плеер наблюдатель my.js 197.1 не трогает. В журнал «card open» добавлено `where=desk|list` — по нему видно, откуда открыт плеер. Нужны my.js 197.1, desk.js 17.9. Откат: taskfiles.js 5.2.
   Версия: 5.2 (15.12) — видео из задач не запускалось на планшете (Android 13, HyperOS 1), хотя на телефоне играло: адрес `./__tf/<id>/<имя>` с перемоткой там мог «зависнуть» без всякой ошибки (старый WebView плохо читает ответ оболочки с Range, а у записей экрана «moov» в конце файла) — `error` не приходил, и запасные ходы (из памяти, системный плеер) не включались. Правки: (1) сторож старта: если за 6 с после установки адреса не пришли метаданные, это считается сбоем — как ошибка плеера (карточка и окно просмотра): вторая попытка — файл целиком в память (читается кусками по 4 МБ, а не одним буфером), потом системный плеер; (2) устройство запоминает, что адрес папки приложения у него не играет (`tf_nativemedia_bad`), и дальше такое видео (до 300 МБ) сразу играет из памяти, без первой неудачной попытки; (3) при второй попытке плеер уже не ждёт `error`: сбой старта в обоих плеерах обрабатывается одинаково. Нужен только taskfiles.js (и sw.js для обновления кэша). Откат: taskfiles.js 5.1.
   Версия: 5.1 (15.12) — видео из карточки задачи (1) не останавливается при смене вкладки: карточку убирают из страницы, браузер ставит видео на паузу и через 2,5 с плеер закрывался; теперь плеер переезжает в скрытый постоянный контейнер `#tfParkHost` и играет дальше (звук идёт, остров оболочки показывает «Задачи · играет», «Стоп» и «Пауза» на острове работают), а когда карточка задачи снова рисуется, плеер возвращается в неё (`tryRemountCardPlayer`); (2) помнит место остановки: позиция каждого видео хранится по id файла (`localStorage` «tf_vidpos_v1», до 200 записей) и пишется раз в ~3 с, при паузе, «стопе», смене вкладки и уходе со страницы; при следующем запуске (в карточке и в окне просмотра) видео стартует с этого места; дошло до конца (или осталось меньше 2 с) — место сбрасывается. Нужен только taskfiles.js. Откат: taskfiles.js 5.0.
   Версия: 5.0 (15.12) — структурная правка: в APK файлы лежат в обычной папке приложения (`files/taskfiles/<id>/<имя>`, оболочка: TaskFileStore.kt, мост `tf*`), а не в OPFS браузерного движка. У файла настоящий путь: страница получает адрес `./__tf/<id>/<имя>` с перемоткой (WebAssetServer 1.3, Range → 206), видео играет в <video> без blob-ссылок и без загрузки в память; системный плеер и «Открыть с помощью» получают файл напрямую (`tfOpenExternal`). Читаем из обоих мест (сначала из папки приложения), пишем в папку приложения; отказала оболочка — файл пишется в OPFS, как раньше, и не теряется. Переезд: при старте файлы из OPFS копируются в папку приложения (`migrateToNative`), старая копия стирается только после проверки размера и CRC32; любая ошибка оставляет файл в OPFS, переезд повторится при следующем запуске. Wi-Fi и облако идут через те же `adapter()` (чтение кусками по Range, приём кусками через мост), экспорт отдаёт файлы папки приложения с `native` и `crc` (архив собирается с копированием с диска, my.js 196.0, native-shell.js 2.4). Без оболочки (обычный браузер) и со старой оболочкой без моста всё работает через OPFS, как раньше. Нужны оболочка (NativeBridge 36.0, WebAssetServer 1.3, MainActivity 22.4, FileSaver 2.3, file_paths.xml), my.js 196.0, native-shell.js 2.4. Откат: taskfiles.js 4.1 (файлы в папке приложения при этом перестанут быть видны — перед откатом дождитесь, пока переезд закончится, или верните и оболочку).
   Версия: 4.1 (15.12)
   Версия: 4.0 (15.12) — видео из задач играет прямо в карточке (`openCardPlayer`/`mountCardPlayer`, у карточки класс `task-card-video`): нажатие на квадрат видео в карточке задачи (вкладки задач, стол, задача в заметке, поиск) разворачивает плеер `.tf-cardvid` на всю площадь карточки над нижним рядом кнопок — карточка немного вырастает, у вертикального видео высота ограничена (`--tfv-maxh`: не выше 60% экрана и 1,15 ширины карточки). Играет сразу; нажатие мимо его не останавливает, нажатие по кадру — пауза/играть. Кнопки: играть/пауза, перемотка, «на весь экран» (Fullscreen API на самом плеере: в APK оболочка сама поворачивает экран под кадр — `LifeTrackerNative.setVideoFullscreenOrientation`, в браузере `screen.orientation.lock`; при выходе ориентация возвращается; если полный экран недоступен — прежнее окно просмотра с того же места), «стоп» — плеер сворачивается обратно в квадратик (то же делает «Стоп» на острове). Карточку могут перерисовать, пока видео играет: плеер переезжает в новую карточку той же задачи и продолжает (`tryRemountCardPlayer` из `hydrateOne`), не вернулся за 2,5 с — сворачивается. Вне карточек (форма календаря и т.п.) остаётся окно просмотра `showViewer`. Нужны components.css 28.12, my.js 195.2 (`.tf-cardvid` в `TASK_GESTURE_IGNORE_SEL`), sw.js; для поворота экрана — оболочка (MainActivity 22.3, NativeBridge 35.9). Откат: taskfiles.js 3.2.
   Версия: 3.2 (15.12) — видео из задач не открывалось во встроенном окне («Встроенный плеер не открыл этот файл»), хотя в других проигрывателях играет. Правки: (1) окно просмотра (`showViewer`) теперь сообщает <video> тип файла по расширению (`mediaMime`, как плеер заметки): раньше blob-ссылка шла без типа; (2) сбой воспроизведения больше не уводит в «Выберите программу» сразу: сначала вторая попытка — файл целиком в память (до 300 МБ), и только потом системный выбор; в сообщении и в журнале теперь код ошибки плеера; устаревшие события ошибки уже закрытого окна больше не закрывают новое; (3) `addFile` проверяет, что сохранённый файл по размеру совпал с выбранным, при расхождении копирует заново кусками, а неполную копию не оставляет — раньше обрезанный файл молча попадал в задачу. Откат: taskfiles.js 3.1.
   Версия: 3.1 (14.12) — голосовые сообщения в задачах и комментариях: запись из скрепки задачи (`recordVoice(onFile, onEnd)` — второй аргумент вызывается, когда полоска записи закрылась, с признаком «файл получен»), а квадрат голосового («Голосовое дд.мм чч.мм.weba») — красный микрофон; нажатие на него играет/ставит на паузу прямо в карточке (кольцо прогресса `--tv-p`, классы `task-voice-active`/`task-voice-playing`), без открытия окна просмотра; остальные звуковые файлы по-прежнему открываются в окне просмотра. Нужны my.js 193.0, components.css 28.7. Откат: taskfiles.js 3.0.
   Версия: 3.0 (14.12) — структурная правка: в заметках любой звук играет прямо в тексте узким плеером, как голосовые записи «Сегодня» («играть/пауза», полоса перемотки, длительность; удержание — крестик удаления), и добавлена запись голоса (`recordVoice`, пункт скрепки «Голосовая запись»). Запись — обычное вложение «⟦id|Голосовое дд.мм чч.мм.weba⟧» (вид `tfile`, синхронизируется как файлы); расширение `weba`, а не `webm`, чтобы не считаться видео. Нужен mdeditor.js 30.0, components.css 28.6. Откат: taskfiles.js 2.1.
   Версия: 2.1 (11.12) — квадрат файла, которого нет на этом устройстве, просит my.js сходить за ним по Wi-Fi сразу (зависимость `onMissing`, lansync.js 1.4 `want`), а не ждать плановой сверки. Нужен my.js 187.8. Откат: taskfiles.js 2.0.
   Версия: 2.0 (10.12) — структурная правка: видео из заметок и задач показывается на плавающем острове оболочки (как видео вкладок-сайтов): название файла, «Заметки/Задачи · играет/пауза · место / длина», кнопки «Пауза/Играть» и «Стоп». Плеер заметки и окно просмотра видео задачи сообщают состояние мостом `appVideoSet` / `appVideoEnd` (NativeBridge 35.0; место в ролике — раз в секунду, смена «играет/пауза» сразу), а кнопки острова возвращаются в `window.__ltAppVideoCmd` (`toggle` / `close`). На острове одно видео — запущенное последним; конец ролика, закрытие окна, уничтожение плеера, уход со страницы убирают карточку. Без оболочки ничего не меняется. Новое: `islandReport`, `islandEnd`, `bindViewerIsland`, `bindIslandPage`. Откат: taskfiles.js 1.1.
   Версия: 1.1 (09.12) — вложения в заметки «Моего блокнота». `mountNote(host, id, имя)` рисует вложение внутри заметки: у видео — простой
   плеер (кнопка «играть/пауза» и линия перемотки, больше ничего; кадр-обложка, файл подключается только при первом нажатии), у остальных
   файлов — карточка с той же пиктограммой, что у задач, и именем под ней. Нажатие на карточку — `open` (встроенными средствами, иначе
   системный выбор программы). `deleteForText(текст, id заметки)` теперь учитывает и тексты заметок (`getAllTexts` может вернуть null —
   «заметки ещё не загружены»: тогда ничего не стираем). Новое: `getFile`, `hasFile`, `TOKEN_SRC`, `isVideoName`. Откат: taskfiles.js 1.0.
   Версия 1.0 (08.12) — первая версия (задачи).

   Как это устроено.
   * В тексте задачи (и заметки) вложение — маркер «⟦id|имя файла⟧» (картинки по-прежнему «![[имя]]»; их этот модуль не трогает).
     Скобки ⟦ ⟧ выбраны намеренно: ни разметка, ни ссылки на заметки их не знают.
   * Сам файл лежит в папке приложения (APK: `files/taskfiles/<id>/<имя>`) или, без оболочки, в OPFS: папка taskfiles/, имя «<id>__<имя>». id — случайный (не хэш содержимого: хэш большого видео
     без потоковой SHA-256 посчитать нельзя, а файл целиком в память не грузим).
   * Два вида для синхронизации: «tvideo» (видео) и «tfile» (всё остальное). Вид определяется по расширению имени, поэтому
     на всех устройствах одинаков. Оба вида подключены к общему реестру файлов my.js (FILE_REGISTRY_ADAPTERS) и к каналам Wi-Fi:
       - Wi-Fi / точка доступа: файл любого размера, кусками, без загрузки целиком в память (у адаптера есть
         readLocalSlice и beginIncoming — lanchannels.js пользуется ими, если они есть);
       - облако (RTDB): только небольшие файлы (лимит FILE_SYNC_SIZE_LIMIT_BYTES в my.js) и только если включена облачная
         синхронизация изображений — тот же общий механизм, что у картинок.
   * В списке задач вложение — квадрат (как у картинки): у видео кадр из ролика с «плеем», у остальных пиктограмма по
     виду файла (архив, документ, таблица, презентация, pdf, звук, книга, приложение, текст) с расширением внизу.
   * Нажатие: видео и звук играют во встроенном окне, картинки открываются просмотром, небольшие текстовые файлы
     читаются в окне, pdf/epub/fb2 — читалкой приложения; всё остальное — системный выбор программы
     (мост оболочки openStaged, native-shell.js: window.LTOpenFileExternal). В браузере без оболочки файл скачивается.
   * Удаление: файл стирается вместе с владельцем (deleteForText), если на него нет ссылок в других задачах/комментариях.
   Подключение: TaskFiles.init({...}) из my.js (зависимости перечислены у init).
   =========================================================================== */
(function (global) {
  "use strict";

  var DIR_NAME = "taskfiles";
  var THUMB_DIR_NAME = "taskfiles_thumbs"; // кадры видео, только на этом устройстве (в экспорт и синхронизацию не входят)
  var KIND_VIDEO = "tvideo";
  var KIND_FILE = "tfile";
  var MAX_WHOLE_BYTES = 24 * 1024 * 1024; // целиком в память читаем только небольшие файлы (облачный путь)
  var TEXT_VIEW_MAX = 1024 * 1024;        // текстовые файлы крупнее в окне не показываем — внешней программой
  var ID_RE = /^[a-z0-9]{8,24}$/;
  var INDEX_TTL_MS = 2000;

  var deps = {
    escapeHtml: function (s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"}[c]; }); },
    toast: function () {},
    log: function () {},
    onAdded: null,        // (kind, id, name, size) — файл сохранён локально: зарегистрировать для синхронизации
    onRemoved: null,      // (kind, id) — файл удалён локально: «надгробие» для остальных устройств
    onMissing: null,      // () — в задаче показан квадрат файла, которого нет на этом устройстве: my.js идёт за ним по Wi-Fi
    getAllTexts: null,    // (id заметки, которую не считать) → [тексты всех задач, комментариев и заметок] или null (заметки не загружены) — чтобы не стереть файл, на который ещё есть ссылка
    openImage: null,      // (blobUrl, name) — просмотр картинки
    openBook: null        // (File) — читалка приложения для pdf/epub/fb2
  };
  function init(d) {
    if (d) Object.keys(d).forEach(function (k) { deps[k] = d[k]; });
    bindClicks();
    bindIslandPage();
    bindFsEvents();
    bindLinkMessages();
    // в APK: файлы, что ещё лежат в OPFS, переезжают в папку приложения (после того как страница отрисовалась и успокоилась)
    if (nativeOn()) setTimeout(function () { migrateToNative().catch(function (e) { log("переезд: " + (e && e.message ? e.message : e)); }); }, 8000);
  }
  function esc(s) { return deps.escapeHtml(s == null ? "" : String(s)); }
  function log(msg) { try { deps.log("TaskFiles: " + msg); } catch (e) {} }

  // ------------------------------------------------------------------ виды файлов

  var EXT = {
    video: "mp4 m4v mov webm mkv avi 3gp 3g2 mpg mpeg wmv flv ogv",
    audio: "mp3 m4a aac ogg oga opus weba wav flac amr mid midi wma",
    image: "jpg jpeg png gif webp bmp svg heic heif avif",
    archive: "zip rar 7z tar gz tgz bz2 xz zst iso cab",
    pdf: "pdf",
    doc: "doc docx odt rtf pages",
    sheet: "xls xlsx ods csv tsv numbers",
    slides: "ppt pptx odp key",
    book: "epub fb2 mobi azw azw3 djvu",
    apk: "apk apks xapk aab",
    text: "txt md log json xml yaml yml ini conf cfg html htm css js py kt java c h cpp sh bat sql"
  };
  var EXT_MAP = {};
  Object.keys(EXT).forEach(function (cat) { EXT[cat].split(" ").forEach(function (e) { EXT_MAP[e] = cat; }); });

  function extOf(name) {
    var m = /\.([A-Za-z0-9]{1,8})$/.exec(String(name || ""));
    return m ? m[1].toLowerCase() : "";
  }
  function categoryOf(name) { return EXT_MAP[extOf(name)] || "other"; }
  function kindOf(name) { return categoryOf(name) === "video" ? KIND_VIDEO : KIND_FILE; }
  function isImageFile(file) {
    if (!file) return false;
    if (file.type && file.type.indexOf("image/") === 0) return true;
    return categoryOf(file.name) === "image" && !file.type;
  }

  function safeName(n) {
    n = String(n == null ? "" : n).replace(/[\\\/:*?"<>|\u27e6\u27e7\u0000-\u001f]/g, "_").replace(/\s+/g, " ").trim().replace(/^\.+/, "");
    if (!n) n = "файл";
    if (n.length > 120) {
      var m = /(\.[A-Za-z0-9]{1,8})$/.exec(n), ext = m ? m[1] : "";
      n = n.slice(0, 120 - ext.length) + ext;
    }
    return n;
  }
  function newId() {
    var s = Date.now().toString(36);
    while (s.length < 14) s += Math.floor(Math.random() * 36).toString(36);
    return s.slice(0, 16);
  }
  function makeToken(id, name) { return "\u27e6" + id + "|" + safeName(name) + "\u27e7"; }
  function tokenRe() { return /\u27e6([a-z0-9]{8,24})\|([^\u27e6\u27e7\n]*)\u27e7/g; }

  // Достаёт маркеры вложений из одной строки: {files: [{id, name}], text: строка без маркеров}
  function parseLine(line) {
    var files = [];
    var text = String(line == null ? "" : line).replace(tokenRe(), function (m, id, name) {
      files.push({ id: id, name: name });
      return "";
    });
    return { files: files, text: text };
  }
  function idsInText(text) {
    var out = [], seen = {}, re = tokenRe(), m;
    while ((m = re.exec(String(text || "")))) {
      if (!seen[m[1]]) { seen[m[1]] = 1; out.push(m[1]); }
    }
    return out;
  }

  // ------------------------------------------------------------------ хранилище

  // Два места хранения.
  //  * Папка приложения на диске (оболочка APK: мост tf*, TaskFileStore.kt, `files/taskfiles/<id>/<имя>`): у файла настоящий путь, страница
  //    читает его обычным адресом `./__tf/<id>/<имя>` с перемоткой — видео играет без blob-ссылок и без загрузки в память. Основное место.
  //  * OPFS браузерного движка (папка taskfiles/, имя «<id>__<имя>»): обычный браузер без оболочки (там моста нет) и файлы, которые ещё
  //    не переехали в папку приложения (переезд — `migrateToNative`, при старте в APK).
  // Читаем из обоих (сначала из папки приложения), пишем в папку приложения; если оболочка запись отвергла — файл не теряется, а
  // пишется в OPFS, как раньше. Старая копия в OPFS стирается только после того, как копия в папке приложения проверена по размеру и CRC32.

  var dirP = null, thumbDirP = null;
  function rootDir() {
    if (!navigator.storage || !navigator.storage.getDirectory) return Promise.reject(new Error("Браузер не поддерживает OPFS."));
    return navigator.storage.getDirectory();
  }
  function getDir() {
    if (!dirP) {
      dirP = rootDir().then(function (r) { return r.getDirectoryHandle(DIR_NAME, { create: true }); }).catch(function (e) { dirP = null; throw e; });
    }
    return dirP;
  }
  function getThumbDir() {
    if (!thumbDirP) {
      thumbDirP = rootDir().then(function (r) { return r.getDirectoryHandle(THUMB_DIR_NAME, { create: true }); }).catch(function (e) { thumbDirP = null; throw e; });
    }
    return thumbDirP;
  }

  // ---- мост к папке приложения
  var nativeOnCache = null;
  // Мост к папке приложения: в APK — LifeTrackerNative, в Windows-клиенте — LifeTrackerWinSync (синхронный мост оболочки, windows/src/taskfiles.rs).
  function nativeHost() { return global.LifeTrackerNative || global.LifeTrackerWinSync || null; }
  function nbridge() {
    var b = nativeHost();
    return (b && typeof b.tfVersion === "function" && typeof b.tfBegin === "function" && typeof b.tfAppend === "function" &&
      typeof b.tfFinish === "function" && typeof b.tfAbort === "function" && typeof b.tfList === "function" && typeof b.tfRemove === "function") ? b : null;
  }
  function nativeOn() {
    if (nativeOnCache !== null) return nativeOnCache;
    var b = nbridge(), ok = false;
    if (b) { try { ok = (b.tfVersion() | 0) >= 1; } catch (e) { ok = false; } }
    nativeOnCache = ok;
    return ok;
  }
  function parseJson(s) { try { return JSON.parse(s); } catch (e) { return null; } }
  function nbBegin(id, name, total) {
    var r = parseJson(nbridge().tfBegin(id, name, total || 0));
    if (!r || !r.ok || !r.token) throw new Error(r && r.error ? r.error : "оболочка не начала запись");
    return r.token;
  }
  function nbAppend(token, b64) {
    if (!nbridge().tfAppend(token, b64)) throw new Error("запись в папку приложения прервалась (нет места?)");
  }
  function nbFinish(token, expected) {
    var r = parseJson(nbridge().tfFinish(token, expected));
    if (!r || !r.ok) throw new Error(r && r.error ? r.error : "запись не завершилась");
    return r;
  }
  function nbAbort(token) { try { nbridge().tfAbort(token); } catch (e) {} }

  var CH_BYTES = 1536 * 1024; // кусок для моста (в base64 ~2 МБ)
  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { var s = String(r.result || ""), i = s.indexOf(","); resolve(i >= 0 ? s.slice(i + 1) : ""); };
      r.onerror = function () { reject(r.error || new Error("не удалось прочитать файл")); };
      r.readAsDataURL(blob);
    });
  }
  var CRC_TABLE = null;
  function crcUpdate(crc, u8) {
    if (!CRC_TABLE) {
      CRC_TABLE = new Uint32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        CRC_TABLE[n] = c >>> 0;
      }
    }
    for (var i = 0; i < u8.length; i++) crc = CRC_TABLE[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8);
    return crc;
  }
  // CRC32 файла (File/NativeFile) кусками, без загрузки целиком. Promise<number>
  function crcOfFile(f) {
    var crc = 0xFFFFFFFF, pos = 0, CH = 4 * 1024 * 1024;
    function step() {
      if (pos >= f.size) return Promise.resolve((crc ^ 0xFFFFFFFF) >>> 0);
      var end = Math.min(pos + CH, f.size);
      return f.slice(pos, end).arrayBuffer().then(function (buf) {
        crc = crcUpdate(crc, new Uint8Array(buf));
        pos = end;
        return step();
      });
    }
    return step();
  }

  // Файл из папки приложения: похож на File (name, size, type, slice, arrayBuffer, text), но читается кусками по адресу ./__tf/<id>/<имя> —
  // в память целиком не загружается. `__url` у целого файла — тот самый адрес для <video>/<audio>/<img> (у куска его нет).
  function nativeUrl(id, name) { return global.location.origin + "/__tf/" + encodeURIComponent(id) + "/" + encodeURIComponent(name); }
  // Оболочка вправе отдать за раз меньше, чем просили (Windows — не больше 32 МБ за ответ, MAX_CHUNK в windows/src/taskfiles.rs):
  // остаток дочитываем следующими запросами.
  function rangeBytes(url, start, endExcl) {
    if (endExcl <= start) return Promise.resolve(new ArrayBuffer(0));
    var total = endExcl - start, out = null, done = 0;
    function step() {
      var from = start + done;
      return fetch(url, { headers: { Range: "bytes=" + from + "-" + (endExcl - 1) }, cache: "no-store" }).then(function (r) {
        if (r.status !== 206 && r.status !== 200) throw new Error("файл не прочитался (код " + r.status + ")");
        return r.arrayBuffer().then(function (buf) {
          if (r.status === 200 && (from > 0 || buf.byteLength > endExcl - from)) buf = buf.slice(from, endExcl); // сервер отдал целиком
          var got = buf.byteLength;
          if (!got || got > total - done) throw new Error("файл прочитан не полностью");
          if (!done && got === total) return buf; // всё пришло одним ответом — без лишней копии
          if (!out) out = new Uint8Array(total);
          out.set(new Uint8Array(buf), done);
          done += got;
          return done < total ? step() : out.buffer;
        });
      });
    }
    return step();
  }
  function NativeFile(e, start, end) {
    this.__native = true;
    this.__e = e;
    this.__start = start || 0;
    this.__end = end == null ? e.size : end;
    this.size = this.__end - this.__start;
    this.name = e.name;
    this.type = mediaMime(e.name) || "";
    this.lastModified = e.mtime || 0;
    if (this.__start === 0 && this.__end === e.size) this.__url = nativeUrl(e.id, e.name);
  }
  NativeFile.prototype.slice = function (a, b) {
    var s = this.size;
    a = a == null ? 0 : a; b = b == null ? s : b;
    if (a < 0) a = Math.max(0, s + a);
    if (b < 0) b = Math.max(0, s + b);
    a = Math.min(a, s); b = Math.min(Math.max(b, a), s);
    return new NativeFile(this.__e, this.__start + a, this.__start + b);
  };
  NativeFile.prototype.arrayBuffer = function () { return rangeBytes(nativeUrl(this.__e.id, this.__e.name), this.__start, this.__end); };
  NativeFile.prototype.text = function () { return this.arrayBuffer().then(function (b) { return new TextDecoder("utf-8").decode(b); }); };
  // в память кусками по 4 МБ (Blob из частей), а не одним огромным буфером: на планшете с небольшой памятью цельный буфер не выделялся
  NativeFile.prototype.toBlob = function (type) {
    var self = this, parts = [], pos = this.__start, end = this.__end, url = nativeUrl(this.__e.id, this.__e.name), STEP = 4 * 1024 * 1024;
    function step() {
      if (pos >= end) return Promise.resolve(new Blob(parts, { type: type || self.type || "" }));
      var to = Math.min(end, pos + STEP);
      return rangeBytes(url, pos, to).then(function (b) { parts.push(b); pos = to; return step(); });
    }
    return step();
  };
  // этот адрес (`./__tf/…`) у данного устройства не играл (WebView не отдал видео по Range) — дальше такое видео играем из памяти
  var NATIVE_BAD_KEY = "tf_nativemedia_bad";
  // Оболочка с tfVersion >= 2 отдаёт диапазоны правильно: отметки «здесь не играет», поставленные старой оболочкой, не действуют
  function flagKey(k) {
    var v = 0;
    try { v = nativeHost().tfVersion() | 0; } catch (e) {}
    return v >= 2 ? k + "_v2" : k;
  }
  function nativeMediaBad() { try { return global.localStorage.getItem(flagKey(NATIVE_BAD_KEY)) === "1"; } catch (e) { return false; } }
  function markNativeMediaBad() { try { global.localStorage.setItem(flagKey(NATIVE_BAD_KEY), "1"); } catch (e) {} }

  // ---- нативный плеер оболочки (NativeVideoActivity): видео по настоящему пути файла, мимо сети WebView
  var NATIVE_PLAYER_KEY = "tf_native_player";
  function nativePlayerOn() { try { return global.localStorage.getItem(flagKey(NATIVE_PLAYER_KEY)) === "1"; } catch (e) { return false; } }
  function markNativePlayer() { try { global.localStorage.setItem(flagKey(NATIVE_PLAYER_KEY), "1"); } catch (e) {} }
  function canPlayNative(file) {
    var b = global.LifeTrackerNative;
    return !!(file && file.__native && file.__e && b && typeof b.tfPlayVideo === "function");
  }
  // запускает нативный плеер; true — окно открыто (посыл ушёл), false — нельзя или не вышло (дальше прежний запасной путь)
  function playNative(file, name, posId) {
    if (!canPlayNative(file)) return false;
    var ok = false, startMs = Math.round(posGet(posId) * 1000);
    try { ok = !!global.LifeTrackerNative.tfPlayVideo(file.__e.id, name || file.name, startMs); } catch (e) { ok = false; }
    log("native player: " + (ok ? "open" : "failed") + " " + (name || file.name) + " size=" + file.size + " start=" + startMs + "ms");
    if (ok) bindNativePosSync(file.__e.id, posId);
    return ok;
  }
  // вернулись из нативного плеера — забираем место остановки (его хранит оболочка) в общую запись «tf_vidpos_v1»
  function bindNativePosSync(nid, posId) {
    if (!posId) return;
    var onVis = function () {
      if (global.document.visibilityState !== "visible") return;
      global.document.removeEventListener("visibilitychange", onVis);
      setTimeout(function () {
        try {
          var s = String(global.LifeTrackerNative.tfVideoPos(nid) || "");
          if (!s) return;
          var a = s.split(","), t = parseFloat(a[0]), d = parseFloat(a[1]);
          if (isFinite(t) && isFinite(d)) posSaveRaw(posId, t, d);
        } catch (e) {}
      }, 300);
    };
    global.document.addEventListener("visibilitychange", onVis);
  }
  // для журнала: версия WebView и что ответила оболочка на Range — по этому видно, дошёл ли заголовок и отдан ли кусок
  function probeNative(file, code) {
    try {
      var ua = (global.navigator && global.navigator.userAgent) || "", mv = /Chrome\/([\d.]+)/.exec(ua), wv = mv ? mv[1] : "?";
      var url = file.__url || nativeUrl(file.__e.id, file.__e.name);
      fetch(url, { headers: { Range: "bytes=0-1" }, cache: "no-store" }).then(function (r) {
        log("probe: webview=" + wv + " status=" + r.status + " content-range=" + r.headers.get("Content-Range") + " length=" + r.headers.get("Content-Length") + " code=" + code);
      }, function (e) { log("probe: fetch failed (" + (e && e.message ? e.message : e) + ") webview=" + wv + " code=" + code); });
    } catch (e0) {}
  }
  // сторож старта: адрес подключён, а метаданных нет (ни `error`, ни данных) — старый WebView молча «висит»; через ms зовём onStall
  var START_WATCH_MS = 6000;
  function armStartWatch(m, isDead, onStall) {
    var t = 0, done = false, evs = ["loadedmetadata", "loadeddata", "canplay", "playing", "error"];
    function clear() { if (done) return; done = true; clearTimeout(t); evs.forEach(function (n) { try { m.removeEventListener(n, clear); } catch (e) {} }); }
    evs.forEach(function (n) { m.addEventListener(n, clear); });
    t = setTimeout(function () {
      if (done) return;
      clear();
      if (isDead() || m.readyState >= 1) return;
      onStall();
    }, START_WATCH_MS);
    return clear;
  }

  // ---- ссылки и копии (общие для файлов OPFS и папки приложения)
  function isBlobUrl(u) { return typeof u === "string" && u.indexOf("blob:") === 0; }
  function freeUrl(u) { if (isBlobUrl(u)) { try { URL.revokeObjectURL(u); } catch (e) {} } }
  // адрес для <video>/<audio>/<img>: у файла папки приложения — его собственный (с перемоткой), у файла OPFS — blob-ссылка
  function srcUrl(f, type) {
    if (f && f.__native && f.__url) return f.__url;
    var b = f;
    if (type && f) { try { b = new Blob([f], { type: type }); } catch (e) { b = f; } }
    return URL.createObjectURL(b);
  }
  // File с нужным именем и типом (у файла папки приложения имя и тип уже верные)
  function namedFile(f, name, type) {
    if (f && f.__native) return f;
    try { return new File([f], name, { type: type || f.type || "" }); } catch (e) { return f; }
  }
  // настоящий Blob (для читалки книг и т.п.): файл папки приложения читается в память — только для небольших файлов
  function realBlob(f, type) { return (f && f.__native) ? f.toBlob(type) : Promise.resolve(f); }

  // ---- список файлов
  var indexCache = null, indexAt = 0, nativeCache = null, nativeAt = 0;
  function invalidate() { indexCache = null; nativeCache = null; }
  function nativeEntries() {
    if (!nativeOn()) return Promise.resolve([]);
    if (nativeCache && Date.now() - nativeAt < INDEX_TTL_MS) return Promise.resolve(nativeCache);
    return new Promise(function (resolve, reject) {
      var s = "";
      try { s = nbridge().tfList(); } catch (e) { reject(e); return; }
      var arr = s ? parseJson(s) : null;
      if (!arr || !Array.isArray(arr)) { reject(new Error("не удалось прочитать список файлов оболочки")); return; }
      var out = [];
      arr.forEach(function (r) {
        if (r && ID_RE.test(String(r.id || "")) && r.name) out.push({ id: r.id, name: r.name, file: r.id + "__" + r.name, where: "native", size: Number(r.size) || 0, mtime: Number(r.mtime) || 0, crc: Number(r.crc) });
      });
      nativeCache = out; nativeAt = Date.now();
      resolve(out);
    });
  }
  function opfsEntries() {
    return getDir().then(function (dir) {
      var out = [], it = dir.entries();
      function next() {
        return it.next().then(function (r) {
          if (r.done) return out;
          var key = r.value[0], h = r.value[1], m = /^([a-z0-9]{8,24})__(.+)$/.exec(key);
          if (h && h.kind === "file" && m) out.push({ id: m[1], name: m[2], file: key, where: "opfs" });
          return next();
        });
      }
      return next();
    });
  }
  // Список файлов: [{id, name, file, where: "native" | "opfs"}]. Файл, который есть в обоих местах (идёт переезд), — из папки приложения.
  function listFiles() {
    if (indexCache && Date.now() - indexAt < INDEX_TTL_MS) return Promise.resolve(indexCache);
    return Promise.all([
      nativeEntries().catch(function (e) { log("список файлов оболочки: " + (e && e.message ? e.message : e)); return []; }),
      opfsEntries().catch(function (e) { if (nativeOn()) return []; throw e; })
    ]).then(function (r) {
      var seen = {}, out = [];
      r[0].concat(r[1]).forEach(function (e) { if (!seen[e.id]) { seen[e.id] = 1; out.push(e); } });
      indexCache = out; indexAt = Date.now();
      return out;
    });
  }
  function findEntry(id) {
    return listFiles().then(function (list) {
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    });
  }
  function opfsFileOf(e) {
    return getDir().then(function (dir) { return dir.getFileHandle(e.file, { create: false }); }).then(function (fh) { return fh.getFile(); });
  }
  function fileOfEntry(e) { return e.where === "native" ? Promise.resolve(new NativeFile(e)) : opfsFileOf(e); }
  function getFileById(id) {
    return findEntry(id).then(function (e) { return e ? fileOfEntry(e) : null; }).catch(function () { return null; });
  }
  function hasFile(id) { return findEntry(id).then(function (e) { return !!e; }, function () { return false; }); }

  function arrived(id) {
    invalidate();
    try { refresh(id); } catch (e) {}
  }

  // Сохраняет выбранный пользователем файл. Содержимое пишется кусками (File → папка приложения), в память целиком не грузится.
  // После записи размер копии сверяется с размером выбранного файла: при расхождении ошибка, неполная копия стирается.
  // Если оболочка запись отвергла (нет места, сбой) — файл пишется в OPFS, как раньше, чтобы не потеряться (позже переедет сам).
  // Resolve: {id, name, kind, size, token}
  function writeWhole(fh, file) {
    return fh.createWritable().then(function (w) {
      return w.write(file).then(function () { return w.close(); }, function (e) {
        try { w.abort(); } catch (e2) {}
        throw e;
      });
    });
  }
  function writeChunked(fh, file) {
    return fh.createWritable().then(function (w) {
      var pos = 0, CH = 4 * 1024 * 1024;
      function step() {
        if (pos >= file.size) return w.close();
        var at = pos, end = Math.min(pos + CH, file.size);
        return file.slice(at, end).arrayBuffer().then(function (buf) {
          if (buf.byteLength !== end - at) throw new Error("файл прочитан не полностью");
          pos = end;
          return w.write({ type: "write", position: at, data: buf });
        }).then(step);
      }
      return step().catch(function (e) { try { w.abort(); } catch (e2) {} throw e; });
    });
  }
  function savedSizeIs(fh, size) {
    return fh.getFile().then(function (f) { return f.size === size; }, function () { return false; });
  }
  function addOpfs(id, name, file) {
    var key = id + "__" + name;
    var dirRef = null;
    return getDir().then(function (dir) { dirRef = dir; return dir.getFileHandle(key, { create: true }); }).then(function (fh) {
      return writeWhole(fh, file).then(function () { return savedSizeIs(fh, file.size); }).then(function (ok) {
        if (ok) return;
        log("addFile: размер копии не совпал с " + file.size + " байт, копирую кусками");
        return writeChunked(fh, file).then(function () { return savedSizeIs(fh, file.size); }).then(function (ok2) {
          if (!ok2) throw new Error("файл сохранился не полностью — выберите его ещё раз");
        });
      });
    }).catch(function (e) {
      try { if (dirRef) dirRef.removeEntry(key).catch(function () {}); } catch (e2) {}
      throw e;
    });
  }
  // запись выбранного файла в папку приложения кусками; Promise<{size, crc}>
  function addNative(id, name, file) {
    var token = null, pos = 0;
    try { token = nbBegin(id, name, file.size); } catch (e) { return Promise.reject(e); }
    function step() {
      if (pos >= file.size) return Promise.resolve();
      var at = pos, end = Math.min(pos + CH_BYTES, file.size);
      return blobToBase64(file.slice(at, end)).then(function (b64) {
        nbAppend(token, b64);
        pos = end;
        return step();
      });
    }
    return step().then(function () { return nbFinish(token, file.size); }).then(function (r) {
      if (r.size !== file.size) throw new Error("файл сохранился не полностью — выберите его ещё раз");
      return r;
    }).catch(function (e) { nbAbort(token); throw e; });
  }
  function addFile(file) {
    var name = safeName(file && file.name);
    var id = newId();
    var job;
    if (nativeOn()) {
      job = addNative(id, name, file).catch(function (e) {
        log("addFile: папка приложения не приняла файл (" + (e && e.message ? e.message : e) + "), пишу в OPFS");
        return addOpfs(id, name, file);
      });
    } else {
      job = addOpfs(id, name, file);
    }
    return job.then(function () {
      invalidate();
      var kind = kindOf(name);
      try { if (deps.onAdded) deps.onAdded(kind, id, name, file.size); } catch (e) { log("onAdded: " + (e && e.message ? e.message : e)); }
      return { id: id, name: name, kind: kind, size: file.size, token: makeToken(id, name) };
    });
  }

  // Стирает файл из обоих мест. Метка в removedAt нужна переезду: файл, удалённый посреди переноса, не должен «воскреснуть».
  var removedAt = {};
  function removeFromOpfs(id) {
    return opfsEntries().then(function (list) {
      return getDir().then(function (dir) {
        return Promise.all(list.filter(function (e) { return e.id === id; }).map(function (e) { return dir.removeEntry(e.file).catch(function () {}); }));
      });
    }).catch(function () {});
  }
  function removeById(id) {
    removedAt[id] = Date.now();
    return listFiles().then(function (list) {
      var e = null;
      for (var i = 0; i < list.length; i++) if (list[i].id === id) { e = list[i]; break; }
      if (!e) return null;
      if (nativeOn()) { try { nbridge().tfRemove(id); } catch (eN) { log("removeById: " + (eN && eN.message ? eN.message : eN)); } }
      return removeFromOpfs(id).then(function () {
        invalidate();
        removeThumb(id);
        var u = urlCache[id]; if (u) { freeUrl(u); delete urlCache[id]; }
        return e;
      });
    });
  }

  // Файлы удалённой задачи/комментария: стираем те, на которые нет ссылок в остальных текстах.
  // Вызывать ПОСЛЕ того, как владелец убран из state (как MdEditor.deleteImagesOfText).
  // excludeNoteId — id удаляемой заметки, если она ещё числится в списке заметок (её текст владельцем уже не считается).
  function deleteForText(text, excludeNoteId) {
    var ids = idsInText(text);
    if (!ids.length) return Promise.resolve();
    var still = {};
    try {
      var all = deps.getAllTexts ? deps.getAllTexts(excludeNoteId) : [];
      // null — не все тексты известны (заметки ещё не загружены): лучше оставить файл, чем стереть нужный
      if (all === null) { log("deleteForText: тексты заметок ещё не загружены, файлы оставлены"); return Promise.resolve(); }
      all.forEach(function (t) { idsInText(t).forEach(function (x) { still[x] = 1; }); });
    } catch (e) {}
    return ids.reduce(function (p, id) {
      return p.then(function () {
        if (still[id]) return null;
        return removeById(id).then(function (e) {
          if (e && deps.onRemoved) { try { deps.onRemoved(kindOf(e.name), id); } catch (e2) {} }
        });
      });
    }, Promise.resolve()).catch(function (e) { log("deleteForText: " + (e && e.message ? e.message : e)); });
  }

  // приём файла по Wi-Fi/из облака целиком: в папку приложения, при сбое — в OPFS
  function saveIncomingOpfs(id, nm, bytes) {
    return getDir().then(function (dir) { return dir.getFileHandle(id + "__" + nm, { create: true }); }).then(function (fh) {
      return fh.createWritable();
    }).then(function (w) {
      return w.write(bytes).then(function () { return w.close(); }, function (e) { try { w.abort(); } catch (e2) {} throw e; });
    });
  }
  function saveIncomingNative(id, nm, bytes) {
    var u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), token = null, pos = 0;
    try { token = nbBegin(id, nm, u8.length); } catch (e) { return Promise.reject(e); }
    function step() {
      if (pos >= u8.length) return Promise.resolve();
      var end = Math.min(pos + CH_BYTES, u8.length), part = u8.subarray(pos, end);
      return blobToBase64(new Blob([part])).then(function (b64) { nbAppend(token, b64); pos = end; return step(); });
    }
    return step().then(function () { return nbFinish(token, u8.length); }).catch(function (e) { nbAbort(token); throw e; });
  }
  // приём кусками (Wi-Fi) в папку приложения: куски идут по очереди, файл появляется только после finish() с проверкой размера
  function beginIncomingNative(id, nm, total) {
    var token = nbBegin(id, nm, total), chain = Promise.resolve(), closed = false;
    return {
      write: function (bytes) {
        chain = chain.then(function () {
          if (closed) throw new Error("приём файла уже закрыт");
          var u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
          return blobToBase64(new Blob([u8])).then(function (b64) { nbAppend(token, b64); });
        });
        return chain;
      },
      finish: function () {
        return chain.then(function () { closed = true; nbFinish(token, total > 0 ? total : -1); arrived(id); });
      },
      abort: function () {
        if (closed) return Promise.resolve();
        closed = true;
        return chain.catch(function () {}).then(function () { nbAbort(token); });
      }
    };
  }

  // ------------------------------------------------------------------ адаптеры реестра файлов и каналов Wi-Fi (my.js)

  function adapter(kind) {
    return {
      getLocalManifest: function () {
        return listFiles().then(function (list) {
          var m = {};
          list.forEach(function (e) { if (kindOf(e.name) === kind) m[e.id] = e.name; });
          return m;
        });
      },
      // целиком — только для облачного пути (небольшие файлы)
      readLocalBytes: function (id) {
        return getFileById(id).then(function (f) {
          if (!f) throw new Error("taskfile_missing");
          if (f.size > MAX_WHOLE_BYTES) throw new Error("taskfile_too_big");
          return f.arrayBuffer();
        });
      },
      // кусок файла для Wi-Fi: {total, bytes}
      readLocalSlice: function (id, name, o, n) {
        return getFileById(id).then(function (f) {
          if (!f) return null;
          if (o >= f.size) return { total: f.size, bytes: new Uint8Array(0) };
          return f.slice(o, Math.min(o + n, f.size)).arrayBuffer().then(function (b) { return { total: f.size, bytes: new Uint8Array(b) }; });
        });
      },
      saveIncoming: function (id, name, bytes) {
        if (!ID_RE.test(id)) return Promise.reject(new Error("taskfile_bad_id"));
        var nm = safeName(name);
        var job = nativeOn() ? saveIncomingNative(id, nm, bytes).catch(function (e) {
          log("saveIncoming: папка приложения не приняла файл (" + (e && e.message ? e.message : e) + "), пишу в OPFS");
          return saveIncomingOpfs(id, nm, bytes);
        }) : saveIncomingOpfs(id, nm, bytes);
        return job.then(function () { arrived(id); });
      },
      // приём кусками (Wi-Fi): файл появляется в папке только после finish()
      beginIncoming: function (id, name, total) {
        if (!ID_RE.test(id)) return Promise.reject(new Error("taskfile_bad_id"));
        var nm = safeName(name);
        if (nativeOn()) {
          try { return Promise.resolve(beginIncomingNative(id, nm, total)); }
          catch (e) { log("beginIncoming: папка приложения не приняла файл (" + (e && e.message ? e.message : e) + "), пишу в OPFS"); }
        }
        return getDir().then(function (dir) { return dir.getFileHandle(id + "__" + nm, { create: true }); }).then(function (fh) {
          return fh.createWritable();
        }).then(function (w) {
          var done = false;
          return {
            write: function (bytes) { return w.write(bytes); },
            finish: function () { done = true; return w.close().then(function () { arrived(id); }); },
            abort: function () { if (done) return Promise.resolve(); done = true; return Promise.resolve(w.abort()).catch(function () {}); }
          };
        });
      },
      removeLocal: function (id) {
        return removeById(id).then(function () { try { refresh(id); } catch (e) {} });
      }
    };
  }

  // ------------------------------------------------------------------ переезд из OPFS в папку приложения

  // При старте в APK все файлы, что ещё лежат в OPFS, копируются в папку приложения. Старая копия стирается ТОЛЬКО после проверки новой:
  // размер совпал с размером исходного файла и CRC32 принятых оболочкой байтов совпал с CRC32 исходных. Любая ошибка — файл остаётся
  // на месте (читается из OPFS, как раньше), переезд повторится при следующем запуске. Файл, удалённый пользователем посреди переезда,
  // не воскрешается. Пока переезд идёт, файлы доступны из обоих мест.
  var migration = { running: false, total: 0, moved: 0, failed: 0 };
  function nativeCrcOf(id) {
    try { var s = nbridge().tfCrc(id); return s ? (Number(s) >>> 0) : null; } catch (e) { return null; }
  }
  function nativeEntryOf(id) {
    invalidate();
    return nativeEntries().then(function (list) {
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    });
  }
  // Promise<boolean>: файл перенесён и проверен (или удалён пользователем в процессе); false — остался в OPFS
  function migrateOne(e, startedAt) {
    var file = null, crc = 0xFFFFFFFF, token = null;
    function gone() { return removedAt[e.id] && removedAt[e.id] >= startedAt; }
    function dropOld() {
      return getDir().then(function (dir) { return dir.removeEntry(e.file); }).then(function () { invalidate(); return true; });
    }
    function verifyAndDrop(jsCrc) {
      return nativeEntryOf(e.id).then(function (ne) {
        if (!ne || ne.size !== file.size) throw new Error("после копирования размер в папке приложения не совпал");
        var nc = nativeCrcOf(e.id);
        if (nc === null || nc !== (jsCrc >>> 0)) throw new Error("после копирования CRC32 не совпал");
        if (gone()) { try { nbridge().tfRemove(e.id); } catch (e1) {} return dropOld(); }
        return dropOld();
      });
    }
    function copy() {
      var pos = 0;
      token = nbBegin(e.id, e.name, file.size);
      function step() {
        if (pos >= file.size) return Promise.resolve();
        var end = Math.min(pos + CH_BYTES, file.size);
        return file.slice(pos, end).arrayBuffer().then(function (buf) {
          if (buf.byteLength !== end - pos) throw new Error("файл прочитан не полностью");
          crc = crcUpdate(crc, new Uint8Array(buf));
          return blobToBase64(new Blob([buf]));
        }).then(function (b64) {
          nbAppend(token, b64);
          pos = end;
          return step();
        });
      }
      return step().then(function () {
        var r = nbFinish(token, file.size);
        token = null;
        var jsCrc = (crc ^ 0xFFFFFFFF) >>> 0;
        if (r.size !== file.size) throw new Error("оболочка записала " + r.size + " байт вместо " + file.size);
        if ((r.crc >>> 0) !== jsCrc) throw new Error("CRC32 записанного не совпал с исходным");
        return jsCrc;
      });
    }
    return opfsFileOf(e).then(function (f) {
      file = f;
      return nativeEntryOf(e.id);
    }).then(function (ne) {
      // такой файл уже есть в папке приложения (прошлый переезд оборвался на удалении старой копии): сверяем, а не копируем заново
      if (ne && ne.size === file.size) {
        var nc = nativeCrcOf(e.id);
        if (nc !== null) {
          return crcOfFile(file).then(function (c) {
            if (c === nc) return verifyAndDrop(c);
            return copy().then(verifyAndDrop);
          });
        }
      }
      return copy().then(verifyAndDrop);
    }).then(function () { return true; }, function (err) {
      if (token) { nbAbort(token); token = null; }
      log("переезд «" + e.name + "»: " + (err && err.message ? err.message : err) + " — файл остаётся в OPFS");
      return false;
    });
  }
  function migrateToNative() {
    if (migration.running || !nativeOn()) return Promise.resolve(migration);
    migration.running = true;
    var startedAt = Date.now();
    migration.total = 0; migration.moved = 0; migration.failed = 0;
    return opfsEntries().catch(function () { return []; }).then(function (list) {
      if (!list.length) return;
      migration.total = list.length;
      log("переезд: файлов в OPFS — " + list.length);
      try { deps.toast("Переношу файлы задач в память приложения (" + list.length + ")…"); } catch (e) {}
      return list.reduce(function (p, e) {
        return p.then(function () {
          return migrateOne(e, startedAt).then(function (ok) { if (ok) migration.moved++; else migration.failed++; });
        });
      }, Promise.resolve()).then(function () {
        log("переезд закончен: перенесено " + migration.moved + ", осталось в OPFS " + migration.failed);
        try {
          if (migration.failed) deps.toast("Перенесено файлов: " + migration.moved + ". " + migration.failed + " останутся на месте и переедут при следующем запуске.");
          else deps.toast("Файлы задач перенесены в память приложения: " + migration.moved + ".");
        } catch (e) {}
        invalidate();
      });
    }).catch(function (e) { log("переезд: " + (e && e.message ? e.message : e)); }).then(function () {
      migration.running = false;
      return migration;
    });
  }

  // ------------------------------------------------------------------ пиктограммы

  var COLORS = {
    video: "#37474f", audio: "#8e44ad", archive: "#8d6e63", pdf: "#c0392b", doc: "#2e6fd0", sheet: "#2e8b57",
    slides: "#e67e22", text: "#607d8b", book: "#6d4c41", apk: "#2fa561", image: "#00897b", other: "#7f8c8d"
  };
  var GLYPHS = {
    video: '<path d="M19 14l12 7-12 7z" fill="COLOR"/>',
    audio: '<circle cx="20" cy="26" r="3.2" fill="COLOR"/><path d="M23.2 26V14l8 2.5" fill="none" stroke="COLOR" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    archive: '<path d="M22 12h4v3h-4zM24 15h4v3h-4zM22 18h4v3h-4zM24 21h4v3h-4z" fill="COLOR"/><rect x="21.5" y="24.5" width="7" height="5" rx="1.5" fill="none" stroke="COLOR" stroke-width="1.8"/>',
    pdf: '<path d="M15 15h18M15 20h18M15 25h12" fill="none" stroke="COLOR" stroke-width="2.2" stroke-linecap="round"/>',
    doc: '<path d="M15 15h18M15 20h18M15 25h12" fill="none" stroke="COLOR" stroke-width="2.2" stroke-linecap="round"/>',
    sheet: '<rect x="14" y="12" width="20" height="17" fill="none" stroke="COLOR" stroke-width="2"/><path d="M14 17.7h20M14 23.3h20M24 12v17" fill="none" stroke="COLOR" stroke-width="1.8"/>',
    slides: '<rect x="14" y="12" width="20" height="14" rx="1.5" fill="none" stroke="COLOR" stroke-width="2"/><path d="M24 26v3M20 29h8" fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"/>',
    text: '<path d="M20 14l-5 5.5 5 5.5M28 14l5 5.5-5 5.5" fill="none" stroke="COLOR" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    book: '<path d="M14 14c4-1 8-1 10 1 2-2 6-2 10-1v13c-4-1-8-1-10 1-2-2-6-2-10-1z" fill="none" stroke="COLOR" stroke-width="2" stroke-linejoin="round"/><path d="M24 15v13" stroke="COLOR" stroke-width="2"/>',
    apk: '<path d="M24 11l9 4.5v9L24 29l-9-4.5v-9z" fill="none" stroke="COLOR" stroke-width="2" stroke-linejoin="round"/><path d="M15 15.5l9 4.5 9-4.5M24 20v9" fill="none" stroke="COLOR" stroke-width="1.8"/>',
    image: '<circle cx="19" cy="17" r="2.6" fill="COLOR"/><path d="M13 29l7-8 5 5 3-3 6 6z" fill="COLOR"/>',
    other: '<path d="M16 15h16M16 20h16M16 25h9" fill="none" stroke="COLOR" stroke-width="2.2" stroke-linecap="round"/>'
  };
  function iconSvg(cat, ext) {
    var c = COLORS[cat] || COLORS.other;
    var g = (GLYPHS[cat] || GLYPHS.other).replace(/COLOR/g, c);
    var label = String(ext || "").slice(0, 4).toUpperCase();
    return '<svg viewBox="0 0 48 48" aria-hidden="true">' +
      '<path d="M10 4h20l10 10v30a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#fff" stroke="' + c + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M30 4v10h10" fill="none" stroke="' + c + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      g +
      (label ? '<rect x="8" y="32" width="32" height="12" fill="' + c + '"/><text x="24" y="41.2" text-anchor="middle" font-size="8.5" font-family="sans-serif" font-weight="700" fill="#fff">' + esc(label) + '</text>' : '') +
      '</svg>';
  }
  var PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="rgba(0,0,0,.55)"/><path d="M9.5 7.5l7 4.5-7 4.5z" fill="#fff"/></svg>';

  // ------------------------------------------------------------------ квадратики в тексте задач

  // Начальная разметка (пиктограмма); кадр видео и «нет файла» подставляет hydrate.
  // Классы task-img-wrap (+ side-item у задач) дают тот же размер и поведение (клик не раскрывает строку), что и у картинок.
  // голосовое сообщение (запись из скрепки): красный квадрат с микрофоном, играет по нажатию прямо в карточке
  function isVoiceName(name) { return categoryOf(name) === "audio" && VOICE_NAME_RE.test(String(name || "")); }
  var VOICE_ICON = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="3" y="3" width="42" height="42" rx="10" fill="#e5534b"/>' +
    '<rect x="18.5" y="9" width="11" height="19" rx="5.5" fill="#fff"/>' +
    '<path d="M13 23a11 11 0 0 0 22 0M24 34v6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>';
  function squareInner(cat, name) { return isVoiceName(name) ? VOICE_ICON : iconSvg(cat, extOf(name)); }
  function squareHtml(id, name, side) {
    var cat = categoryOf(name);
    return '<span class="task-img-wrap task-file-wrap' + (side ? ' task-img-side-item' : '') + ' task-file-' + cat + (isVoiceName(name) ? ' task-file-voice' : '') + '" data-file-id="' + esc(id) +
      '" data-file-name="' + esc(name) + '" data-file-cat="' + cat + '" title="' + esc(name) + '">' + squareInner(cat, name) + '</span>';
  }

  var urlCache = {};   // id → blob-url кадра видео
  var thumbQueue = Promise.resolve();
  var THUMB_MAX = 1280, THUMB_EXT = ".hq.jpg"; // новое имя — старые мелкие обложки пересоздаются сами

  function makeVideoThumb(file) {
    return new Promise(function (resolve) {
      var url = null, v = document.createElement("video"), done = false, timer = null;
      function fin(blob) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { v.removeAttribute("src"); v.load(); } catch (e) {}
        freeUrl(url);
        resolve(blob || null);
      }
      try { url = srcUrl(file); } catch (e) { fin(null); return; }
      v.muted = true; v.preload = "metadata"; v.playsInline = true;
      timer = setTimeout(function () { fin(null); }, 9000);
      v.onerror = function () { fin(null); };
      v.onloadeddata = function () {
        try { v.currentTime = Math.min(1, (v.duration || 2) / 4); } catch (e) { fin(null); }
      };
      v.onseeked = function () {
        try {
          var w = v.videoWidth, h = v.videoHeight;
          if (!w || !h) { fin(null); return; }
          var s = Math.min(1, THUMB_MAX / Math.max(w, h)), c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
          c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
          c.toBlob(function (b) { fin(b); }, "image/jpeg", 0.9);
        } catch (e) { fin(null); }
      };
      v.src = url;
    });
  }
  function readThumb(id) {
    return getThumbDir().then(function (dir) { return dir.getFileHandle(id + THUMB_EXT, { create: false }); }).then(function (fh) { return fh.getFile(); }).catch(function () { return null; });
  }
  function saveThumb(id, blob) {
    return getThumbDir().then(function (dir) { return dir.getFileHandle(id + THUMB_EXT, { create: true }); }).then(function (fh) {
      return fh.createWritable();
    }).then(function (w) { return w.write(blob).then(function () { return w.close(); }); }).catch(function () {});
  }
  function removeThumb(id) {
    return getThumbDir().then(function (dir) { return Promise.all([THUMB_EXT, ".jpg"].map(function (x) { return dir.removeEntry(id + x).catch(function () {}); })); /* ".jpg" — прежняя мелкая обложка */ }).catch(function () {});
  }
  // Blob-url кадра видео: из кэша на диске, иначе делаем кадр (по одному за раз — несколько видеодекодеров разом телефон не любит)
  function getThumbUrl(id) {
    if (urlCache[id]) return Promise.resolve(urlCache[id]);
    var job = thumbQueue.then(function () {
      if (urlCache[id]) return urlCache[id];
      return readThumb(id).then(function (f) {
        if (f) return f;
        return getFileById(id).then(function (file) {
          if (!file) return null;
          return makeVideoThumb(file).then(function (blob) {
            if (blob) removeThumb(id).then(function () { saveThumb(id, blob); }); // заодно убираем прежнюю мелкую
            return blob;
          });
        });
      }).then(function (blob) {
        if (!blob) return null;
        urlCache[id] = URL.createObjectURL(blob);
        return urlCache[id];
      });
    }).catch(function () { return null; });
    thumbQueue = job.then(function () {}, function () {});
    return job;
  }

  function hydrateOne(wrap) {
    var id = wrap.getAttribute("data-file-id"), cat = wrap.getAttribute("data-file-cat");
    wrap.setAttribute("data-file-ready", "1");
    if (cat === "video") { try { tryRemountCardPlayer(wrap, id); showFrozen(wrap); } catch (eR) {} } // карточку перерисовали: вернуть плеер или стоп-кадр
    hasFile(id).then(function (ok) {
      if (!document.body.contains(wrap)) return;
      wrap.classList.toggle("task-file-missing", !ok);
      wrap.classList.toggle("task-file-loaded", ok);
      if (!ok) { try { if (deps.onMissing) deps.onMissing(); } catch (e) {} } // файла нет на этом устройстве — сходить за ним по Wi-Fi сразу
      if (!ok || cat !== "video") return;
      getThumbUrl(id).then(function (url) {
        if (!document.body.contains(wrap) || !url) {
          if (document.body.contains(wrap) && !wrap.querySelector(".task-file-play")) wrap.insertAdjacentHTML("beforeend", '<span class="task-file-play">' + PLAY_SVG + '</span>');
          return;
        }
        wrap.innerHTML = '<img src="' + url + '" alt="">' + '<span class="task-file-play">' + PLAY_SVG + '</span>';
        wrap.classList.add("task-file-thumb");
      });
    });
  }
  function hydrate(scopeRoot) {
    var root = scopeRoot && scopeRoot.querySelectorAll ? scopeRoot : document;
    var wraps = root.querySelectorAll('.task-file-wrap[data-file-id]:not([data-file-ready])');
    for (var i = 0; i < wraps.length; i++) hydrateOne(wraps[i]);
    var lws = root.querySelectorAll('.task-link-wrap[data-vid]:not([data-file-ready])');
    for (var j = 0; j < lws.length; j++) { lws[j].setAttribute("data-file-ready", "1"); try { var li = lws[j].querySelector("img"); if (li) bindLinkThumb(li, lws[j].getAttribute("data-vid")); tryRemountLinkPlayer(lws[j]); showFrozen(lws[j]); } catch (eL) {} }
    // уже подключённый квадрат, у развёрнутой карточки которого пропала рамка (а запись о ней есть), — возвращаем стоп-кадр
    var ready = root.querySelectorAll('.task-link-wrap[data-vid][data-file-ready]');
    for (var k = 0; k < ready.length; k++) { try { showFrozen(ready[k]); } catch (eF) {} }
    if (lws.length && global.LifeTrackerWinSync) { var wv = lws[0].getAttribute("data-vid"); setTimeout(function () { warmLinkPlayer(wv); }, 3000); }
  }
  // Файл появился/пропал (пришёл по Wi-Fi или из облака, удалён): перерисовать его квадратики
  var changeListeners = [];
  function subscribe(fn) {
    changeListeners.push(fn);
    return function () { var i = changeListeners.indexOf(fn); if (i >= 0) changeListeners.splice(i, 1); };
  }
  function refresh(id) {
    changeListeners.slice().forEach(function (fn) { try { fn(id); } catch (e) {} });
    var wraps = document.querySelectorAll('.task-file-wrap[data-file-id="' + id + '"]');
    for (var i = 0; i < wraps.length; i++) {
      var w = wraps[i], name = w.getAttribute("data-file-name") || "", cat = w.getAttribute("data-file-cat") || "other";
      w.removeAttribute("data-file-ready");
      w.classList.remove("task-file-thumb", "task-file-missing", "task-file-loaded");
      w.innerHTML = squareInner(cat, name);
    }
    if (wraps.length) hydrate(document);
  }

  // ------------------------------------------------------------------ плавающий остров (оболочка APK)

  // Состояние видео из заметок и задач — на плавающий остров оболочки (мост appVideoSet / appVideoEnd, NativeBridge 35.0): название,
  // «играет/пауза», место в ролике. Так же остров показывает видео вкладок-сайтов. Кнопки острова («Пауза/Играть», «Стоп») возвращаются
  // командами в window.__ltAppVideoCmd. На острове одно видео: то, что запущено последним; пауза уступившего место видео остров не трогает.
  // Без оболочки (обычный браузер) моста нет — всё это ничего не делает.
  var islandOwner = null; // кто сейчас на острове: { toggle(), stop() } — плеер заметки или окно просмотра видео задачи
  var islandSentAt = 0;
  var ISLAND_EVERY_MS = 1000; // место в ролике на остров — не чаще раза в секунду (смена «играет/пауза» уходит сразу)
  function islandBridge() {
    var b = global.LifeTrackerNative;
    // Windows: состояние складывается на странице, остров забирает его сам (island.rs, FEED_JS)
    if (!b && global.LifeTrackerWinMusic) b = global.__ltWinAppVideo || (global.__ltWinAppVideo = {
      s: null,
      appVideoSet: function (title, source, playing, pos, dur, tab) { this.s = { appvideo: true, title: title, source: source, playing: playing, pos: pos, dur: dur, tab: tab }; },
      appVideoEnd: function () { this.s = null; }
    });
    return (b && typeof b.appVideoSet === "function" && typeof b.appVideoEnd === "function") ? b : null;
  }
  // st: { name, source, tabKey, playing, pos (с), dur (с) }; force — без ограничения частоты
  function islandReport(owner, st, force) {
    var b = islandBridge();
    if (!b) return;
    if (st.playing) islandOwner = owner;
    else if (islandOwner !== owner) return; // пауза того, кто уже уступил место другому видео (или закрыт с острова), остров не касается
    var now = Date.now();
    if (!force && now - islandSentAt < ISLAND_EVERY_MS) return;
    islandSentAt = now;
    var d = st.dur;
    try {
      b.appVideoSet(String(st.name || ""), String(st.source || ""), !!st.playing,
        Math.max(0, Math.round((isFinite(st.pos) ? st.pos : 0) * 1000)),
        (isFinite(d) && d > 0) ? Math.round(d * 1000) : 0,
        String(st.tabKey || ""));
    } catch (e) { log("остров: " + (e && e.message ? e.message : e)); }
  }
  function islandEnd(owner) {
    if (islandOwner !== owner) return;
    islandOwner = null;
    var b = islandBridge();
    if (b) { try { b.appVideoEnd(); } catch (e) {} }
  }
  // команда с кнопок острова
  global.__ltAppVideoCmd = function (cmd) {
    var o = islandOwner;
    if (!o) return false;
    try {
      if (cmd === "toggle" && o.toggle) { o.toggle(); return true; }
      if (cmd === "close" && o.stop) { o.stop(); return true; }
    } catch (e) { log("команда острова: " + (e && e.message ? e.message : e)); }
    return false;
  };
  // страница уходит (перезагрузка): остров не должен держать карточку видео, которого уже нет
  var islandPageBound = false;
  function bindIslandPage() {
    if (islandPageBound) return;
    islandPageBound = true;
    global.addEventListener("pagehide", function () {
      var b = islandBridge();
      islandOwner = null;
      if (b) { try { b.appVideoEnd(); } catch (e) {} }
    });
  }
  // окно просмотра видео задачи: те же события, что у плеера заметки
  function bindViewerIsland(owner, media, name) {
    function rep(force) {
      if (viewer !== owner) return; // окно уже закрыто: события снятого видео на остров не идут
      islandReport(owner, { name: name, source: "Задачи", tabKey: "", playing: !media.paused && !media.ended, pos: media.currentTime, dur: media.duration }, force);
    }
    owner.toggle = function () {
      if (media.paused) { var pr = media.play(); if (pr && pr.catch) pr.catch(function () {}); }
      else media.pause();
    };
    owner.stop = function () { goBackOrClose(); };
    media.addEventListener("play", function () { rep(true); });
    media.addEventListener("pause", function () { rep(true); });
    media.addEventListener("seeked", function () { rep(true); });
    media.addEventListener("timeupdate", function () { rep(false); });
    media.addEventListener("ended", function () { if (viewer === owner) islandEnd(owner); });
    media.addEventListener("error", function () { islandEnd(owner); });
    if (!media.paused) rep(true); // autoplay мог начаться до подписки
  }

  // ------------------------------------------------------------------ открытие

  var viewer = null;
  function closeViewer() {
    var v = viewer;
    if (!v) return;
    viewer = null;
    try { islandEnd(v); } catch (e0) {} // видео задачи закрыто — карточка с острова уходит
    try { var m = v.overlay.querySelector("video,audio"); if (m) { if (v.posId) posSaveVideo(v.posId, m); m.pause(); m.removeAttribute("src"); m.load(); } } catch (e) {}
    freeUrl(v.url);
    if (v.overlay.parentNode) v.overlay.parentNode.removeChild(v.overlay);
  }
  function showViewer(file, name, kind, posId) {
    closeViewer();
    freezeCardPlayer(); // видео в карточке и окно просмотра вместе не играют
    freezeLinkPlayer();
    if (kind === "video" && nativePlayerOn() && playNative(file, name, posId)) return; // на этом устройстве WebView видео из папки приложения не отдаёт — играет нативный плеер
    var mime = file.type || mediaMime(name);
    var url = srcUrl(file, mime); // у файла папки приложения — его адрес с перемоткой; у файла OPFS — blob-ссылка с типом по расширению
    var overlay = document.createElement("div");
    overlay.className = "task-file-viewer";
    overlay.innerHTML =
      '<div class="task-file-viewer-bar"><span class="task-file-viewer-name">' + esc(name) + '</span>' +
      '<button type="button" class="task-file-viewer-btn" data-act="ext" title="Открыть в другой программе">⧉</button>' +
      '<button type="button" class="task-file-viewer-btn" data-act="close" title="Закрыть">✕</button></div>' +
      '<div class="task-file-viewer-body"></div>';
    var body = overlay.querySelector(".task-file-viewer-body");
    var failed = false;
    if (kind === "text") {
      var pre = document.createElement("pre");
      pre.className = "task-file-viewer-text";
      body.appendChild(pre);
      file.text().then(function (t) { pre.textContent = t; }, function () { pre.textContent = "Не удалось прочитать файл."; });
    } else {
      var m = document.createElement(kind === "audio" ? "audio" : "video");
      m.className = "task-file-viewer-media";
      m.controls = true; m.autoplay = true; m.playsInline = true; m.src = url;
      if (kind === "video" && posId) {
        m.addEventListener("loadedmetadata", function () { posRestore(posId, m); });
        var posAt = 0;
        m.addEventListener("timeupdate", function () { if (!posAt || Date.now() - posAt > 3000) { posAt = Date.now(); posSaveVideo(posId, m); } });
        m.addEventListener("pause", function () { posSaveVideo(posId, m); });
        m.addEventListener("ended", function () { posSaveVideo(posId, m); });
      }
      var attempt = 0;
      function giveUp(code) {
        if (failed) return;
        failed = true;
        if (kind === "video" && playNative(file, name, posId)) { markNativePlayer(); closeViewer(); return; }
        // формат не поддержан встроенным плеером — отдаём системному выбору программы
        closeViewer();
        deps.toast("Встроенный плеер не открыл этот файл (код " + code + "). Выберите программу.");
        openExternal(file, name);
      }
      m.addEventListener("error", function () {
        if (failed || viewer !== st) return; // окно уже закрыто или заменено другим — старое событие ошибки не в счёт
        var err = m.error, code = err ? err.code : 0;
        if (code === 1) return; // MEDIA_ERR_ABORTED: загрузку прервали сами
        log("viewer error: code=" + code + " msg=" + (err && err.message ? err.message : "") + " type=" + mime + " size=" + file.size + " attempt=" + attempt);
        failStart(code);
      });
      // старт «завис» без ошибки (старый WebView и адрес папки приложения): считаем сбоем, как ошибку плеера
      var watchStart = function () {
        armStartWatch(m, function () { return failed || viewer !== st; }, function () {
          log("viewer stall: no metadata, type=" + mime + " size=" + file.size + " attempt=" + attempt);
          failStart("нет данных");
        });
      };
      var failStart = function (code) {
        if (failed || viewer !== st) return;
        if (kind === "video" && canPlayNative(file)) {
          // WebView адрес папки приложения не отдал; «из памяти» читает тот же адрес и ломается вместе с ним — сразу нативный плеер
          probeNative(file, code);
          try { posSaveVideo(posId, m); } catch (eP) {}
          if (playNative(file, name, posId)) { failed = true; markNativePlayer(); closeViewer(); return; }
        }
        if (attempt === 0 && file.size > 0 && file.size <= VIEWER_MEM_MAX) {
          // вторая попытка: файл целиком в память — минуя blob, который ссылается на файл в OPFS
          attempt = 1;
          var memP = (file.__native && file.toBlob) ? file.toBlob(mime || (kind === "audio" ? "" : "video/mp4"))
            : file.arrayBuffer().then(function (buf) { return new Blob([buf], { type: mime || (kind === "audio" ? "" : "video/mp4") }); });
          memP.then(function (blob) {
            if (failed || viewer !== st) return;
            var u2 = URL.createObjectURL(blob);
            var old = st.url;
            st.url = u2;
            m.__posDone = false;
            m.src = u2;
            watchStart();
            if (file.__native) m.addEventListener("loadedmetadata", function onMeta() { m.removeEventListener("loadedmetadata", onMeta); markNativeMediaBad(); });
            var pr = m.play();
            if (pr && pr.catch) pr.catch(function () {});
            freeUrl(old);
          }, function () { giveUp(code); });
          return;
        }
        giveUp(code);
      };
      body.appendChild(m);
      watchStart();
    }
    overlay.addEventListener("click", function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest("[data-act]") : null;
      if (!b) return;
      var act = b.getAttribute("data-act");
      if (act === "close") { goBackOrClose(); }
      else if (act === "ext") { openExternal(file, name); }
    });
    document.body.appendChild(overlay);
    var st = { overlay: overlay, url: url, restore: null, posId: (kind === "video" ? posId : "") };
    st.restore = function () { if (viewer === st) closeViewer(); };
    viewer = st;
    try { if (global.AppNav && typeof global.AppNav.push === "function") global.AppNav.push(st.restore); } catch (e) {}
    if (kind === "video" && m) bindViewerIsland(st, m, name);
  }
  // кнопка «закрыть»: если запись в общем стеке «назад» наша — снимаем её историей, иначе закрываем напрямую
  function goBackOrClose() {
    var st = viewer;
    if (!st) return;
    try {
      if (global.AppNav && global.AppNav.top && global.AppNav.top() === st.restore) { history.back(); return; }
    } catch (e) {}
    closeViewer();
  }

  function openExternal(file, name) {
    if (file && file.__native && file.__e) {
      // файл лежит в папке приложения: системному выбору программы отдаём его напрямую, без копии
      var nbx = nativeHost(), okN = false;
      if (nbx && typeof nbx.tfOpenExternal === "function") { try { okN = !!nbx.tfOpenExternal(file.__e.id, name || file.name); } catch (eN) { okN = false; } }
      if (okN) return Promise.resolve();
      return realBlob(file).then(function (b) {
        var f2 = b;
        try { f2 = new File([b], name || file.name, { type: b.type || "" }); } catch (eF) {}
        return openExternal(f2, name);
      }).catch(function (e) { deps.toast("Не удалось открыть файл: " + (e && e.message ? e.message : e)); });
    }
    if (typeof global.LTOpenFileExternal === "function") {
      return Promise.resolve(global.LTOpenFileExternal(file, name)).catch(function (e) {
        deps.toast("Не удалось открыть файл: " + (e && e.message ? e.message : e));
      });
    }
    // браузер без оболочки: обычное скачивание
    try {
      var url = URL.createObjectURL(file), a = document.createElement("a");
      a.href = url; a.download = name; a.style.display = "none";
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 4000);
    } catch (e2) { deps.toast("Не удалось открыть файл."); }
    return Promise.resolve();
  }

  // Пользователь нажал на файл, которого здесь нет: попросить его по Wi-Fi и сказать, чего ждать
  function notHere(name) {
    var extra = "";
    try { if (deps.onMissingClick) extra = deps.onMissingClick(kindOf(name || "")) || ""; } catch (e) {}
    deps.toast("Файл ещё не получен на это устройство." + extra);
  }

  // Открыть вложение: встроенными средствами, если умеем, иначе — выбор программы
  function open(id, name) {
    return getFileById(id).then(function (file) {
      if (!file) { notHere(name); return; }
      name = name || (file.name || "").replace(/^[a-z0-9]{8,24}__/, "") || "файл";
      var cat = categoryOf(name);
      var named = namedFile(file, name, file.type || "");
      if (cat === "video") return showViewer(named, name, "video", id);
      if (cat === "audio") return showViewer(named, name, "audio");
      if (cat === "image" && deps.openImage) {
        var u = srcUrl(named);
        deps.openImage(u, name);
        return;
      }
      if (cat === "text" && file.size <= TEXT_VIEW_MAX) return showViewer(named, name, "text");
      if ((cat === "pdf" || /\.(epub|fb2)$/i.test(name)) && deps.openBook) {
        return realBlob(named).then(function (b) {
          var bf = b;
          if (named.__native) { try { bf = new File([b], name, { type: b.type || "" }); } catch (eF) {} } // читалке нужен настоящий File
          deps.openBook(bf);
        }).catch(function (e3) {
          log("openBook: " + (e3 && e3.message ? e3.message : e3));
          return openExternal(named, name);
        });
      }
      return openExternal(named, name);
    }).catch(function (e) {
      deps.toast("Не удалось открыть файл: " + (e && e.message ? e.message : e));
    });
  }

  // ------------------------------------------------------------------ вложения внутри заметок (редактор «Моего блокнота», mdeditor.js)

  var VIDEO_MIME = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", "3gp": "video/3gpp", "3g2": "video/3gpp2", ogv: "video/ogg", mkv: "video/x-matroska", mpg: "video/mpeg", mpeg: "video/mpeg", avi: "video/x-msvideo" };
  var AUDIO_MIME = { mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", weba: "audio/webm", flac: "audio/flac" };
  var VIEWER_MEM_MAX = 300 * 1024 * 1024; // вторая попытка воспроизведения грузит файл в память — только до этого размера
  function mediaMime(name) { var e = extOf(name); return VIDEO_MIME[e] || AUDIO_MIME[e] || ""; }
  var SVG_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';
  var SVG_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>';
  var activePlayer = null; // играет одно видео за раз: запуск второго ставит первое на паузу

  function stopEvents(el, types) {
    types.forEach(function (t) { el.addEventListener(t, function (e) { e.stopPropagation(); }); });
  }

  // Простой плеер: «играть/пауза» и линия перемотки. Файл подключается к <video> только при первом нажатии (в заметке может быть
  // много видео, декодер на каждое телефон не потянет); до этого вместо кадра — обложка (кадр ролика, он же у квадратика в задачах).
  function createPlayer(host, id, name) {
    var root = document.createElement("span");
    root.className = "note-video";
    root.innerHTML =
      '<span class="note-video-cap">' +
        '<span class="note-video-stage">' +
          '<video class="note-video-el" playsinline preload="none"></video>' +
          '<img class="note-video-poster" alt="" style="display:none">' +
          '<span class="note-video-big">' + SVG_PLAY + '</span>' +
        '</span>' +
        '<span class="note-video-bar">' +
          '<button type="button" class="note-video-btn" title="Играть">' + SVG_PLAY + '</button>' +
          '<input type="range" class="note-video-seek" min="0" max="1000" step="1" value="0" title="Перемотка">' +
        '</span>' +
      '</span>';
    host.appendChild(root);
    var stage = root.querySelector(".note-video-stage"), video = root.querySelector("video"), poster = root.querySelector("img"),
        btn = root.querySelector(".note-video-btn"), seek = root.querySelector(".note-video-seek");
    var url = null, loading = null, dragging = false, pendingFrac = null, destroyed = false, failed = false, fileRef = null, playing = false;
    var api = { pause: function () { try { video.pause(); } catch (e) {} }, destroy: null, toggle: null, stop: null };
    // остров оболочки: состояние берём у самого <video> (а не из флага playing, он обновляется событиями позже)
    function island(force) {
      if (destroyed) return;
      islandReport(api, { name: name, source: "Заметки", tabKey: "set2s_1", playing: !video.paused && !video.ended, pos: video.currentTime, dur: video.duration }, force);
    }

    // касания по плееру не должны двигать курсор редактора и листать вкладки приложения
    stopEvents(root, ["mousedown", "touchstart", "touchmove", "pointerdown", "contextmenu"]);

    // Пропорции кадра: высота сцены — через padding-top в процентах (aspect-ratio на старых WebView не работает);
    // --arw (ширина/высота) ограничивает ширину высоких кадров, чтобы плеер не занимал больше ~70% экрана по высоте
    function setRatio(w, h) {
      if (w > 0 && h > 0) {
        root.style.setProperty("--arp", (h / w * 100).toFixed(3) + "%");
        root.style.setProperty("--arw", (w / h).toFixed(4));
      }
    }
    function setPlaying(v) {
      playing = v;
      root.classList.toggle("note-video-playing", v);
      btn.innerHTML = v ? SVG_PAUSE : SVG_PLAY;
      btn.title = v ? "Пауза" : "Играть";
    }
    function ensureSrc() {
      if (url) return Promise.resolve(true);
      if (loading) return loading;
      loading = getFileById(id).then(function (f) {
        if (destroyed) return false;
        if (!f) { notHere(name); return false; }
        var type = f.type || VIDEO_MIME[extOf(name)] || "";
        fileRef = namedFile(f, name, type);
        url = srcUrl(f, type);
        video.preload = "metadata";
        video.src = url;
        return true;
      }).catch(function () { return false; }).then(function (ok) { loading = null; return ok; });
      return loading;
    }
    function play() {
      if (activePlayer && activePlayer !== api) activePlayer.pause();
      ensureSrc().then(function (ok) {
        if (!ok || destroyed) return;
        var pr = video.play();
        if (pr && pr.catch) pr.catch(function () {}); // сбой формата придёт событием error ниже; прерванный pause() запуск — не ошибка
      });
    }
    function toggle() { if (playing) api.pause(); else play(); }
    api.toggle = toggle;
    api.stop = function () { api.pause(); islandEnd(api); }; // «Стоп» на острове: пауза и карточка уходит (в заметке видео остаётся на паузе)

    btn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); toggle(); });
    stage.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); toggle(); });

    // перемотка: двигаем ползунок — сразу переходим в нужное место; если файл ещё не подключён, подключаем и переходим, как только известна длина
    function seekTo(frac) {
      var d = video.duration;
      if (url && isFinite(d) && d > 0) { try { video.currentTime = frac * d; } catch (e) {} return; }
      pendingFrac = frac;
      ensureSrc();
    }
    seek.addEventListener("input", function () { dragging = true; seekTo(seek.value / 1000); });
    seek.addEventListener("change", function () { dragging = false; });
    seek.addEventListener("pointerup", function () { dragging = false; });
    seek.addEventListener("pointercancel", function () { dragging = false; });
    seek.addEventListener("click", function (e) { e.stopPropagation(); });

    video.addEventListener("loadedmetadata", function () {
      setRatio(video.videoWidth, video.videoHeight);
      if (pendingFrac != null && isFinite(video.duration) && video.duration > 0) {
        try { video.currentTime = pendingFrac * video.duration; } catch (e) {}
        pendingFrac = null;
      }
    });
    video.addEventListener("loadeddata", function () { poster.style.display = "none"; });
    video.addEventListener("play", function () { activePlayer = api; pauseAudios(null); setPlaying(true); island(true); });
    video.addEventListener("playing", function () { poster.style.display = "none"; setPlaying(true); });
    video.addEventListener("pause", function () { if (activePlayer === api) activePlayer = null; setPlaying(false); island(true); });
    video.addEventListener("seeked", function () { island(true); });
    video.addEventListener("ended", function () { if (activePlayer === api) activePlayer = null; setPlaying(false); islandEnd(api); });
    video.addEventListener("timeupdate", function () {
      island(false);
      if (dragging) return;
      var d = video.duration;
      if (isFinite(d) && d > 0) seek.value = String(Math.round(video.currentTime / d * 1000));
    });
    video.addEventListener("error", function () {
      if (destroyed || failed || !url) return;
      failed = true;
      setPlaying(false);
      islandEnd(api);
      // формат не поддержан встроенным плеером — системный выбор программы (как у задач)
      deps.toast("Встроенный плеер не открыл этот файл. Выберите программу.");
      if (fileRef) openExternal(fileRef, name);
    });

    // обложка (кадр ролика) — по одному за раз, как квадратики задач
    getThumbUrl(id).then(function (u) {
      if (destroyed || !u || (url && video.readyState >= 2)) return;
      poster.onload = function () { if (!url || !video.videoWidth) setRatio(poster.naturalWidth, poster.naturalHeight); };
      poster.src = u;
      poster.style.display = "";
    });

    api.destroy = function () {
      islandEnd(api); // плеер заметки уничтожен (заметку закрыли, видео стёрли) — карточка с острова уходит
      destroyed = true;
      if (activePlayer === api) activePlayer = null;
      try { video.pause(); video.removeAttribute("src"); video.load(); } catch (e) {}
      freeUrl(url);
      url = null;
      if (root.parentNode) root.parentNode.removeChild(root);
    };
    return api;
  }

  // ------------------------------------------------------------------ видео прямо в карточке задачи (4.0)

  // Нажатие на квадрат видео в карточке задачи (вкладки задач, стол, задача в заметке, поиск…) не открывает окно на весь экран,
  // а разворачивает плеер внутри самой карточки: он занимает всю её площадь над нижним рядом кнопок (на время просмотра карточка
  // немного вырастает по высоте; у вертикального видео высота ограничена), играет сразу и не останавливается от нажатия мимо.
  // Кнопки плеера: играть/пауза, перемотка, «на весь экран» (с поворотом экрана под кадр; при выходе ориентация возвращается),
  // «стоп» — плеер сворачивается обратно в квадратик. Вне карточек (форма календаря и т.п.) остаётся прежнее окно просмотра.
  // Карточку могут перерисовать, пока видео играет (синхронизация, смена цвета полосы…): плеер переезжает в новую карточку той же
  // задачи (tryRemountCardPlayer из hydrateOne) и продолжает; не вернулся за 2,5 с (вкладку сменили, задачу удалили) — сворачивается.
  var cardVid = null;     // { id, name, card, stage, video, … } — одно видео в карточке за раз
  var cardVidSeq = 0;
  var SVG_STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor"/></svg>';
  var SVG_FS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h5v2H7v3H5V5zm9 0h5v5h-2V7h-3V5zM5 14h2v3h3v2H5v-5zm12 0h2v5h-5v-2h3v-3z" fill="currentColor"/></svg>';
  var SVG_GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
  var SVG_DONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var SVG_FS_EXIT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v3H5v2h5V5H8zm8 0h-2v5h5V8h-3V5zM5 14v2h3v3h2v-5H5zm9 0v5h2v-3h3v-2h-5z" fill="currentColor"/></svg>';

  function directChild(el, cls) {
    var k = el.children;
    for (var i = 0; i < k.length; i++) if (k[i].classList && k[i].classList.contains(cls)) return k[i];
    return null;
  }
  // карточка задачи, в которой лежит этот квадрат (только обычный вид: в правке текста плеера в карточке нет)
  function cardOfWrap(wrap) {
    if (!wrap || !wrap.closest || wrap.closest(".task-editable")) return null;
    var card = wrap.closest(".task-body.task-card");
    if (!card || !wrap.closest(".task-text-view")) return null;
    return card;
  }
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function exitFs() {
    var ex = document.exitFullscreen || document.webkitExitFullscreen;
    if (!ex || !fsElement()) return;
    try { var p = ex.call(document); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }
  // оболочка APK сама поворачивает экран на время полного экрана (MainActivity.showSiteFullscreen); mode: "landscape" | "portrait" | "" (сброс)
  function nativeFsMode(mode) {
    var b = global.LifeTrackerNative;
    if (b && typeof b.setVideoFullscreenOrientation === "function") {
      try { b.setVideoFullscreenOrientation(mode); return true; } catch (e) {}
    }
    return false;
  }
  // обычный браузер: поворот через Screen Orientation API (работает только в полном экране)
  function lockOrientation(cv, mode) {
    if (cv.nativeOri) return;
    try {
      var so = global.screen && global.screen.orientation;
      if (!so || !so.lock) return;
      var p = so.lock(mode);
      cv.locked = true;
      if (p && p.catch) p.catch(function () { cv.locked = false; });
    } catch (e) {}
  }
  function unlockOrientation(cv) {
    if (!cv.locked) return;
    cv.locked = false;
    try { global.screen.orientation.unlock(); } catch (e) {}
  }
  function enterFs(cv) {
    var v = cv.video, st = cv.stage;
    var mode = (v.videoWidth > 0 && v.videoHeight > v.videoWidth) ? "portrait" : "landscape";
    var req = st.requestFullscreen || st.webkitRequestFullscreen;
    if (!req) { fsFailed(cv); return; }
    cv.nativeOri = nativeFsMode(mode);
    var p;
    try { p = req.call(st); } catch (e) { fsFailed(cv); return; }
    if (p && p.then) p.then(function () { if (!cv.dead) lockOrientation(cv, mode); }, function () { fsFailed(cv); });
    else lockOrientation(cv, mode);
  }
  // полный экран недоступен — то же видео в окне просмотра приложения (оно и так на весь экран), с того же места
  function fsFailed(cv) {
    if (cv.dead) return;
    nativeFsMode("");
    var pos = cv.video.currentTime || 0, file = cv.file, name = cv.name;
    showViewer(file, name, "video"); // карточка остаётся развёрнутой стоп-кадром
    try {
      var m = viewer && viewer.overlay ? viewer.overlay.querySelector("video") : null;
      if (m && pos > 0) m.addEventListener("loadedmetadata", function () { try { m.currentTime = pos; } catch (e) {} }, { once: true });
    } catch (e2) {}
  }
  var fsEventsBound = false;
  function bindFsEvents() {
    if (fsEventsBound) return;
    fsEventsBound = true;
    function onChange() {
      var cv = cardVid;
      if (!cv) return;
      var on = fsElement() === cv.stage;
      cv.stage.classList.toggle("tfv-fs", on);
      var fb = cv.stage.querySelector('[data-act="fs"]');
      if (fb) { fb.innerHTML = on ? SVG_FS_EXIT : SVG_FS; fb.title = on ? "Выйти из полного экрана" : "На весь экран"; }
      if (!on) { unlockOrientation(cv); nativeFsMode(""); }
      if (cv.showBar) cv.showBar();
    }
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
  }

  // ---- место остановки видео: id файла → [секунды, длина, время записи]
  var POS_KEY = "tf_vidpos_v1", POS_MAX = 200;
  function posLoad() {
    try { var o = JSON.parse(global.localStorage.getItem(POS_KEY) || "{}"); return (o && typeof o === "object") ? o : {}; } catch (e) { return {}; }
  }
  function posGet(id) {
    if (!id) return 0;
    var m = posLoad()[id];
    return (m && m[0] > 0) ? m[0] : 0;
  }
  // сохраняет место; у <video>, чьи метаданные ещё не загружены, ничего не трогает (иначе затёрли бы запись нулём)
  function posSaveVideo(id, v) {
    try {
      if (!id || !v || v.readyState < 1) return;
      if (v.__posWant > 0) { // переход на сохранённое место ещё не состоялся — не затираем его началом ролика
        if (v.currentTime < v.__posWant - 3) return;
        v.__posWant = 0;
      }
      posSaveRaw(id, v.currentTime, v.duration);
    } catch (e) {}
  }
  function posSaveRaw(id, t, d) {
    try {
      if (!id || !(t >= 0) || !isFinite(d) || d < 0) return;
      var nv = (t < 1 || d <= 0 || t >= d - 2) ? 0 : Math.round(t * 10) / 10; // начало или конец — начинать заново
      // этот плеер с прошлой записи не сдвинулся — не затираем более свежее место с другого устройства
      if (posSeen[id] !== undefined && Math.abs(posSeen[id] - nv) < 1) return;
      var o = posLoad();
      if (nv === 0 && !o[id]) return;
      o[id] = [nv, Math.round(d), Date.now(), 1]; // 0 храним: «с начала» тоже передаётся
      posStore(o);
      posSeen[id] = nv;
      posQueue(id);
    } catch (e) {}
  }
  function posStore(o) {
    var keys = Object.keys(o);
    if (keys.length > POS_MAX) {
      keys.sort(function (a, b) { return (o[a][2] || 0) - (o[b][2] || 0); });
      for (var i = 0; i < keys.length - POS_MAX; i++) delete o[keys[i]];
    }
    global.localStorage.setItem(POS_KEY, JSON.stringify(o));
  }
  // место, выбранное не плеером (окно «Видео в задаче»)
  function noteLinkPos(videoId, sec) {
    try {
      var id = "v:" + videoId, o = posLoad(), old = o[id];
      if (!(sec >= 0) || (old && Math.abs(old[0] - sec) < 1)) return;
      o[id] = [Math.floor(sec), old ? old[1] : 0, Date.now(), 1];
      posStore(o);
      posSeen[id] = Math.floor(sec);
      posQueue(id);
    } catch (e) {}
  }

  // ---- передача места и стоп-кадров между устройствами аккаунта: ветки "playpos" (часто, мелкие) и "playview" (редко, с кадром)
  var SYNC_AT_KEY = "tf_syncat_v1", POS_SEND_MS = 10000;
  var posSeen = {}, posSentAt = {}, posTimers = {}, frozenSeen = {}, syncAtCache = null;
  function syncAt() {
    if (!syncAtCache) {
      try { syncAtCache = JSON.parse(global.localStorage.getItem(SYNC_AT_KEY) || "{}") || {}; } catch (e) { syncAtCache = {}; }
    }
    return syncAtCache;
  }
  function syncAtStore() { try { global.localStorage.setItem(SYNC_AT_KEY, JSON.stringify(syncAt())); } catch (e) {} }
  function recId(key) { return String(key).replace(/[.#$\[\]\/\u0000-\u001f\u007f]/g, "_"); }
  function stateSend(branch, key, content, t) {
    try {
      var id = recId(key);
      content.k = key;
      if (!deps.stateSave || !deps.stateSave(branch, id, content, t)) return;
      syncAt()[branch + "/" + id] = t;
      syncAtStore();
    } catch (e) {}
  }
  function posSend(key) {
    clearTimeout(posTimers[key]);
    delete posTimers[key];
    var m = posLoad()[key];
    if (!m) return;
    posSentAt[key] = Date.now();
    stateSend("playpos", key, { p: m[0], d: m[1] }, m[2] || 1);
  }
  function posQueue(key) {
    var wait = (posSentAt[key] || 0) + POS_SEND_MS - Date.now();
    if (wait <= 0) posSend(key);
    else if (!posTimers[key]) posTimers[key] = setTimeout(function () { posSend(key); }, wait);
  }
  function posFlushSend() { Object.keys(posTimers).forEach(posSend); }
  function frozenSend(key, rec) {
    stateSend("playview", key, rec ? { title: rec.title, img: rec.img, ar: rec.ar } : { off: 1 }, rec ? (rec.ts || 1) : Date.now());
  }
  function applyPos(c, t) {
    var o = posLoad(), old = o[c.k];
    if (old && (old[2] || 0) > t) return;
    o[c.k] = [Number(c.p) || 0, Number(c.d) || 0, t, 1];
    posStore(o);
    clearTimeout(posTimers[c.k]);
    delete posTimers[c.k];
    var p = o[c.k][0];
    if (cardVid && !cardVid.dead && cardVid.id === c.k && cardVid.video.paused && cardVid.video.readyState >= 1) {
      posSeen[c.k] = p;
      try { cardVid.video.currentTime = p; } catch (e) {}
    }
    // плеер по ссылке на паузе — в стоп-кадр: при запуске начнёт с нового места
    if (linkVid && !linkVid.dead && "v:" + linkVid.vid === c.k && !linkVid.playing && !fsElement()) {
      linkVid.gotInfo = false;
      freezeLinkPlayer();
    }
  }
  function applyFrozen(c, t) {
    var key = c.k, part = String(key).split("|"), o = frozenAll(), old = o[key];
    if (old && (old.ts || 0) > t) return;
    var drop = function (k) { delete o[k]; delete frozenSeen[k]; frozenViews(k).forEach(removeStageFrom); };
    if (c.off) { if (old) { drop(key); frozenStore(); } return; }
    if (part[2]) { // в карточке одно развёрнутое видео — остаётся более свежее
      var newer = false;
      Object.keys(o).forEach(function (k) {
        if (k === key || k.split("|")[2] !== part[2]) return;
        if ((o[k].ts || 0) > t) newer = true; else drop(k);
      });
      if (newer) return;
    }
    o[key] = { title: c.title || "", img: c.img || "", ar: c.ar || 0, ts: t };
    frozenViews(key).forEach(removeStageFrom);
    frozenStore();
    showFrozenAll(part[0], part[1]);
  }
  // записи хранилища движка: { id, c, t, dead }
  function applyState(branch, records) {
    var at = syncAt(), changed = false;
    (records || []).forEach(function (r) {
      if (!r || r.dead || !r.c || typeof r.c.k !== "string") return;
      var ak = branch + "/" + r.id;
      if (r.t <= (at[ak] || 0)) return;
      at[ak] = r.t;
      changed = true;
      try { if (branch === "playpos") applyPos(r.c, r.t); else applyFrozen(r.c, r.t); }
      catch (e) { log("sync: " + (e && e.message ? e.message : e)); }
    });
    if (changed) syncAtStore();
  }
  // после сверки с облаком: отправить то, чего там ещё нет (накоплено до обновления или без синхронизации)
  function resyncState(branch, records) {
    var have = {};
    (records || []).forEach(function (r) { have[r.id] = true; });
    var o = branch === "playpos" ? posLoad() : frozenAll();
    Object.keys(o).forEach(function (k) {
      if (have[recId(k)]) return;
      if (branch === "playpos") posSend(k); else frozenSend(k, o[k]);
    });
  }
  function resetState() { syncAtCache = {}; syncAtStore(); }
  // при загрузке метаданных переходит на сохранённое место (один раз на <video>)
  function posRestore(id, v) {
    try {
      if (v.__posDone) return;
      v.__posDone = true;
      var t = posGet(id), d = v.duration;
      v.__posWant = 0;
      if (!(t > 0 && isFinite(d) && t < d - 2)) return;
      v.__posWant = t;
      v.currentTime = t;
      // часть WebView переход сразу после метаданных теряет: повторяем, когда ролик пошёл (не больше трёх раз)
      var tries = 0;
      var again = function () {
        if (v.__posWant > 0 && v.currentTime < v.__posWant - 3 && tries < 3) { tries++; try { v.currentTime = v.__posWant; } catch (e) {} return; }
        v.__posWant = 0;
        v.removeEventListener("canplay", again); v.removeEventListener("playing", again);
      };
      v.addEventListener("canplay", again); v.addEventListener("playing", again);
    } catch (e) {}
  }
  var posBound = false;
  function bindPosFlush() {
    if (posBound) return;
    posBound = true;
    var flush = function () {
      try {
        if (cardVid && !cardVid.dead) { posSaveVideo(cardVid.id, cardVid.video); rememberCard(cardVid); }
        if (linkVid && !linkVid.dead) linkPosPersist(linkVid, true);
        if (viewer && viewer.posId) { var m = viewer.overlay.querySelector("video"); if (m) posSaveVideo(viewer.posId, m); }
        posFlushSend();
      } catch (e) {}
    };
    global.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", function () { if (document.hidden) flush(); });
  }

  // ---- плеер без карточки (вкладку сменили): держим <video> в скрытом постоянном контейнере, чтобы он продолжал играть
  function parkHost() {
    var h = document.getElementById("tfParkHost");
    if (!h) {
      h = document.createElement("div");
      h.id = "tfParkHost";
      h.setAttribute("aria-hidden", "true");
      h.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none;z-index:-1";
      document.body.appendChild(h);
    }
    return h;
  }
  function parkCardPlayer(cv) {
    if (cv.dead) return;
    cv.parked = true;
    cv.resume = false;
    if (cv.card) { try { cv.card.classList.remove("task-card-video"); } catch (e) {} }
    cv.card = null;
    try { posSaveVideo(cv.id, cv.video); } catch (e1) {}
    parkHost().appendChild(cv.stage);
    if (cv.play) cv.play(); // браузер уже поставил снятое видео на паузу — продолжаем
  }

  // ------------------------------------------------------------------ стоп-кадр: развёрнутое видео без плеера (5.9)

  // Видео остаётся развёрнутым в карточке, пока не нажат «стоп». Сам плеер при этом долго не живёт: на паузе дольше FREEZE_MS
  // (или когда запустили другое видео, карточка ушла с экрана) он освобождается, а вместо него — картинка последнего кадра с названием.
  // Что развёрнуто — в localStorage (только это устройство): «вид|id|задача» → { title, img, ar, ts }.
  var FROZEN_KEY = "tf_frozen_v1", FROZEN_MAX = 12, FREEZE_MS = 20000, FROZEN_W = 960;
  function frozenKey(kind, id, task) { return kind + "|" + id + "|" + (task || ""); }
  var frozenCache = null;
  function frozenAll() {
    if (!frozenCache) {
      try { frozenCache = JSON.parse(global.localStorage.getItem(FROZEN_KEY) || "{}") || {}; } catch (e) { frozenCache = {}; }
    }
    return frozenCache;
  }
  function frozenStore(send) {
    var o = frozenAll(), keys = Object.keys(o);
    if (keys.length > FROZEN_MAX) {
      keys.sort(function (a, b) { return (o[a].ts || 0) - (o[b].ts || 0); });
      for (var i = 0; i < keys.length - FROZEN_MAX; i++) { delete o[keys[i]]; if (send) frozenSend(keys[i], null); }
    }
    try { global.localStorage.setItem(FROZEN_KEY, JSON.stringify(o)); }
    catch (e) { // место кончилось — храним без картинок
      try {
        var lite = {};
        Object.keys(o).forEach(function (k) { lite[k] = { title: o[k].title, ar: o[k].ar, ts: o[k].ts, img: "" }; });
        global.localStorage.setItem(FROZEN_KEY, JSON.stringify(lite));
      } catch (e2) {}
    }
  }
  function frozenPut(kind, id, task, data) {
    var o = frozenAll(), key = frozenKey(kind, id, task), old = o[key];
    var sig = [data.title || "", data.img ? data.img.length + ":" + data.img.slice(-64) : "", data.ar || 0].join("|");
    if (old && data.img && frozenSeen[key] === sig) return; // тот же кадр этого устройства — не затираем более свежий с другого
    frozenSeen[key] = sig;
    if (task) Object.keys(o).forEach(function (k) { if (k !== key && k.split("|")[2] === task) { delete o[k]; frozenSend(k, null); } }); // в карточке одно развёрнутое видео
    var prev = old || {};
    var rec = { title: data.title || prev.title || "", img: data.img || prev.img || "", ar: data.ar || prev.ar || 0, ts: Date.now() };
    if (old && old.title === rec.title && old.img === rec.img && old.ar === rec.ar) { frozenStore(true); return; }
    o[key] = rec;
    frozenStore(true);
    frozenSend(key, rec);
  }
  function frozenViews(key) {
    return Array.prototype.filter.call(document.querySelectorAll(".tf-frozen"), function (el) { return el.getAttribute("data-frozen") === key; });
  }
  function removeStageFrom(stage) {
    var card = stage.parentNode;
    if (!card) return;
    card.removeChild(stage);
    if (!directChild(card, "tf-cardvid")) card.classList.remove("task-card-video");
  }
  function frozenForget(kind, id, task) {
    var key = frozenKey(kind, id, task);
    delete frozenAll()[key];
    delete frozenSeen[key];
    frozenStore();
    frozenSend(key, null);
    frozenViews(key).forEach(removeStageFrom);
  }
  function grabFrame(v) {
    try {
      if (!v || v.readyState < 2 || !v.videoWidth) return "";
      var k = Math.min(1, FROZEN_W / v.videoWidth), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(v.videoWidth * k)); c.height = Math.max(1, Math.round(v.videoHeight * k));
      c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.8);
    } catch (e) { return ""; }
  }
  function rememberCard(cv) {
    if (!cv || cv.dead) return;
    frozenPut("f", cv.id, cv.taskId, { title: cv.title, img: grabFrame(cv.video), ar: cv.ar });
  }
  function sizeFrozen(stage) {
    var ar = Number(stage.getAttribute("data-ar")) || (16 / 9), sw = stage.clientWidth;
    if (!(sw > 0)) return;
    var maxh = Math.round(Math.min((global.innerHeight || 700) * 0.6, sw * 1.15));
    var h = Math.max(60, Math.min(maxh, Math.round(sw / ar))) + "px";
    if (stage.style.getPropertyValue("--tfv-h") === h) return;
    stage.style.setProperty("--tfv-maxh", maxh + "px");
    stage.style.setProperty("--tfv-h", h);
  }
  var frozenResizeBound = false;
  // карточка с этим квадратом должна быть развёрнута — рисуем стоп-кадр
  function showFrozen(wrap) {
    var link = wrap.classList.contains("task-link-wrap"), kind = link ? "l" : "f";
    var id = wrap.getAttribute(link ? "data-vid" : "data-file-id"), card = cardOfWrap(wrap);
    if (!card || !id || directChild(card, "tf-cardvid")) return;
    var task = card.getAttribute("data-id") || "", rec = frozenAll()[frozenKey(kind, id, task)];
    if (!rec) return;
    var live = link ? linkVid : cardVid; // плеер этого видео жив (переезжает или играет в скрытом контейнере) — стоп-кадр не нужен
    if (live && !live.dead && (link ? live.vid : live.id) === id && live.taskId === task) return;
    var name = wrap.getAttribute("data-file-name") || "";
    var stage = document.createElement("div");
    stage.className = "tf-cardvid tf-frozen" + (link ? " tf-frozen-link" : "");
    stage.setAttribute("data-frozen", frozenKey(kind, id, task));
    stage.setAttribute("data-ar", String(rec.ar || 0));
    stage.innerHTML =
      '<img class="tf-frozen-img" alt="">' +
      '<span class="tf-frozen-title"></span>' +
      '<span class="tf-cardvid-big">' + SVG_PLAY + '</span>' +
      '<span class="tf-cardvid-bar"><button type="button" class="tf-cardvid-btn" data-act="stop" title="Стоп">' + SVG_STOP + '</button></span>';
    var img = stage.querySelector("img"), title = stage.querySelector(".tf-frozen-title");
    title.textContent = rec.title || (link ? "Видео по ссылке" : baseName(name));
    function cover() { // кадр не сняли — обложка с квадратика
      if (link) { img.src = linkThumbUrl(id); bindLinkThumb(img, id); return; }
      getThumbUrl(id).then(function (u) { if (u) img.src = u; }, function () {});
    }
    if (rec.img) img.src = rec.img; else cover();
    img.addEventListener("load", function () {
      if (!Number(stage.getAttribute("data-ar")) && img.naturalHeight) stage.setAttribute("data-ar", String(img.naturalWidth / img.naturalHeight));
      sizeFrozen(stage);
    });
    if (!link && !rec.title) {
      getFileById(id).then(function (f) { return f ? mediaTitle(f, name) : ""; }).then(function (t) {
        if (!t) return;
        title.textContent = t;
        if (frozenAll()[frozenKey(kind, id, task)]) frozenPut(kind, id, task, { title: t });
      });
    }
    stopEvents(stage, ["pointerdown", "contextmenu", "dblclick"]);
    ["mousedown", "touchstart", "touchmove"].forEach(function (t) { // на столе за кадр карточку перетаскивают (как у плеера)
      stage.addEventListener(t, function (e) {
        var bar = e.target && e.target.closest && e.target.closest(".tf-cardvid-bar");
        if (bar || !stage.closest("#deskTabRoot")) e.stopPropagation();
      }, { passive: true });
    });
    stage.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      var host = stage.parentNode;
      if (e.target && e.target.closest && e.target.closest('[data-act="stop"]')) { frozenForget(kind, id, task); return; }
      if (!host) return;
      if (link) openLinkPlayer(host, wrap); else openCardPlayer(host, id, name);
    });
    placeStage(card, stage);
    sizeFrozen(stage);
    if (global.ResizeObserver) new global.ResizeObserver(function () { sizeFrozen(stage); }).observe(stage);
    else {
      setTimeout(function () { sizeFrozen(stage); }, 60);
      if (!frozenResizeBound) {
        frozenResizeBound = true;
        global.addEventListener("resize", function () { Array.prototype.forEach.call(document.querySelectorAll(".tf-frozen"), sizeFrozen); });
      }
    }
  }
  function showFrozenAll(kind, id) {
    var sel = kind === "l" ? ".task-link-wrap[data-vid]" : ".task-file-wrap[data-file-id]";
    var attr = kind === "l" ? "data-vid" : "data-file-id";
    Array.prototype.forEach.call(document.querySelectorAll(sel), function (w) { if (w.getAttribute(attr) === id) showFrozen(w); });
  }

  // ---- название видео из полей самого файла (MP4/MOV «title», MKV/WebM Title, AVI INAM); нет поля — имя файла без расширения
  function baseName(name) { return String(name || "").replace(/\.[^.]{1,5}$/, ""); }
  function readAt(file, off, len) {
    return file.slice(off, Math.min(file.size, off + len)).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function decodeText(u8) {
    var enc = "utf-8";
    if (u8.length > 1 && u8[0] === 0xFE && u8[1] === 0xFF) enc = "utf-16be";
    else if (u8.length > 1 && u8[0] === 0xFF && u8[1] === 0xFE) enc = "utf-16le";
    try { return new TextDecoder(enc).decode(u8).replace(/\u0000[\s\S]*$/, "").replace(/\s+/g, " ").trim(); } catch (e) { return ""; }
  }
  function be32(u, i) { return u[i] * 16777216 + (u[i + 1] << 16) + (u[i + 2] << 8) + u[i + 3]; }
  function fourcc(u, i) { return String.fromCharCode(u[i], u[i + 1], u[i + 2], u[i + 3]); }
  // боксы MP4 в [from, to): [{type, start (начало содержимого), end}]
  function mp4Boxes(file, from, to) {
    var out = [];
    function step(off) {
      if (off + 8 > to || out.length > 200) return Promise.resolve(out);
      return readAt(file, off, 16).then(function (h) {
        if (h.length < 8) return out;
        var size = be32(h, 0), head = 8;
        if (size === 1 && h.length >= 16) { size = be32(h, 8) * 4294967296 + be32(h, 12); head = 16; }
        else if (size === 0) size = to - off;
        if (size < head) return out;
        out.push({ type: fourcc(h, 4), start: off + head, end: Math.min(to, off + size) });
        return step(off + size);
      });
    }
    return step(from);
  }
  function boxOf(list, type) { for (var i = 0; i < list.length; i++) if (list[i].type === type) return list[i]; return null; }
  function boxBytes(file, b, skip) { return readAt(file, b.start + skip, Math.max(0, Math.min(2048, b.end - b.start - skip))); }
  function mp4Data(file, item) { // значение элемента ilst лежит в боксе data: 4 байта тип, 4 язык, текст
    return mp4Boxes(file, item.start, item.end).then(function (kids) {
      var d = boxOf(kids, "data");
      return d ? boxBytes(file, d, 8).then(decodeText) : "";
    });
  }
  function mp4Meta(file, meta) {
    return readAt(file, meta.start, 8).then(function (h) {
      var from = meta.start + (h.length >= 8 && fourcc(h, 4) === "hdlr" ? 0 : 4); // у QuickTime нет version/flags
      return mp4Boxes(file, from, meta.end);
    }).then(function (kids) {
      var ilst = boxOf(kids, "ilst"), keys = boxOf(kids, "keys");
      if (!ilst) return "";
      return mp4Boxes(file, ilst.start, ilst.end).then(function (items) {
        var nam = boxOf(items, "\u00a9nam");
        if (nam) return mp4Data(file, nam);
        if (!keys) return "";
        return readAt(file, keys.start, Math.min(16384, keys.end - keys.start)).then(function (k) {
          var n = k.length >= 8 ? be32(k, 4) : 0, p = 8;
          for (var i = 1; i <= n && p + 8 <= k.length; i++) {
            var len = be32(k, p);
            if (len < 8) break;
            var key = decodeText(k.subarray(p + 8, p + len));
            if (/(^|\.)title$/.test(key)) {
              for (var j = 0; j < items.length; j++) {
                var t = items[j].type;
                if (t.charCodeAt(0) * 16777216 + (t.charCodeAt(1) << 16) + (t.charCodeAt(2) << 8) + t.charCodeAt(3) === i) return mp4Data(file, items[j]);
              }
            }
            p += len;
          }
          return "";
        });
      });
    });
  }
  function mp4Title(file) {
    return mp4Boxes(file, 0, file.size).then(function (top) {
      var moov = boxOf(top, "moov");
      if (!moov) return "";
      return mp4Boxes(file, moov.start, moov.end).then(function (kids) {
        var udta = boxOf(kids, "udta"), meta = boxOf(kids, "meta");
        function fromMoovMeta() { return meta ? mp4Meta(file, meta) : ""; }
        if (!udta) return fromMoovMeta();
        return mp4Boxes(file, udta.start, udta.end).then(function (u) {
          var um = boxOf(u, "meta"), nam = boxOf(u, "\u00a9nam"), titl = boxOf(u, "titl");
          return Promise.resolve(um ? mp4Meta(file, um) : "").then(function (t) {
            if (t) return t;
            if (nam) return boxBytes(file, nam, 4).then(decodeText); // QuickTime: 2 байта длина, 2 язык
            if (titl) return boxBytes(file, titl, 6).then(decodeText); // 3GPP: version/flags + язык
            return fromMoovMeta();
          });
        });
      });
    });
  }
  // MKV/WebM: Segment → Info → Title
  function ebmlHead(u) {
    function vint(i, keepMark) {
      var first = u[i], mask = 0x80, len = 1;
      while (len <= 8 && !(first & mask)) { mask >>= 1; len++; }
      if (len > 8 || i + len > u.length) return null;
      var val = keepMark ? first : first & (mask - 1), all = !keepMark && (first & (mask - 1)) === mask - 1;
      for (var k = 1; k < len; k++) { val = val * 256 + u[i + k]; if (u[i + k] !== 255) all = false; }
      return { val: val, len: len, unknown: all };
    }
    var id = u.length ? vint(0, true) : null;
    var size = id && id.len < u.length ? vint(id.len, false) : null;
    return size ? { id: id.val, size: size.val, unknown: size.unknown, head: id.len + size.len } : null;
  }
  function mkvTitle(file) {
    function walk(off, end, depth, n) {
      if (off >= end || n > 100) return Promise.resolve("");
      return readAt(file, off, 16).then(function (h) {
        var e = ebmlHead(h);
        if (!e) return "";
        var body = off + e.head, stop = e.unknown ? end : Math.min(end, body + e.size);
        if (e.id === 0x18538067 || e.id === 0x1549A966) return walk(body, stop, depth + 1, 0); // Segment, Info
        if (e.id === 0x7BA9) return readAt(file, body, Math.min(2048, e.size)).then(decodeText);
        if (e.id === 0x1F43B675 || e.unknown) return ""; // пошли кадры — названия не было
        return walk(stop, end, depth, n + 1);
      });
    }
    return walk(0, file.size, 0, 0);
  }
  function aviTitle(file) {
    return readAt(file, 0, 65536).then(function (u) {
      for (var i = 12; i + 8 < u.length; i++) {
        if (fourcc(u, i) === "INAM") {
          var len = u[i + 4] + (u[i + 5] << 8) + (u[i + 6] << 16);
          return decodeText(u.subarray(i + 8, i + 8 + Math.min(len, 2048)));
        }
      }
      return "";
    });
  }
  function mediaTitle(file, name) {
    var ext = extOf(name), job;
    try {
      if (/^(mp4|m4v|mov|3gp|3g2)$/.test(ext)) job = mp4Title(file);
      else if (ext === "mkv" || ext === "webm") job = mkvTitle(file);
      else if (ext === "avi") job = aviTitle(file);
      else job = Promise.resolve("");
    } catch (e) { job = Promise.resolve(""); }
    return job.then(function (t) { return t || baseName(name); }, function () { return baseName(name); });
  }

  // свернуть плеер обратно в квадратик — только по «стоп» (и когда файл не играется вовсе)
  function closeCardPlayer() {
    var cv = cardVid;
    if (!cv) return;
    dropCardPlayer();
    frozenForget("f", cv.id, cv.taskId);
  }
  // освободить плеер, оставив видео развёрнутым стоп-кадром
  function freezeCardPlayer() {
    var cv = cardVid;
    if (!cv) return;
    rememberCard(cv);
    dropCardPlayer();
    showFrozenAll("f", cv.id);
  }
  // убрать сам плеер
  function dropCardPlayer() {
    var cv = cardVid;
    if (!cv) return;
    cardVid = null;
    cv.dead = true;
    clearTimeout(cv.idleT); clearTimeout(cv.lostT); clearTimeout(cv.freezeT); clearInterval(cv.watch);
    try { if (fsElement() === cv.stage) exitFs(); } catch (e0) {}
    unlockOrientation(cv);
    try { islandEnd(cv); } catch (e1) {}
    if (activePlayer === cv) activePlayer = null;
    try { posSaveVideo(cv.id, cv.video); posFlushSend(); } catch (e1b) {} // «стоп» запоминает место
    try { cv.video.pause(); cv.video.removeAttribute("src"); cv.video.load(); } catch (e2) {}
    revokeLater(cv.url);
    if (cv.stage.parentNode) cv.stage.parentNode.removeChild(cv.stage);
    if (cv.card) cv.card.classList.remove("task-card-video");
  }

  function placeStage(card, stage) {
    var tv = directChild(card, "task-text-view");
    if (tv) card.insertBefore(stage, tv);
    else card.insertBefore(stage, directChild(card, "task-actions"));
    card.classList.add("task-card-video");
  }

  // карточку перерисовали, и в ней снова появился квадрат этого видео — плеер переезжает в новую карточку и продолжает играть
  function tryRemountCardPlayer(wrap, id) {
    var cv = cardVid;
    if (!cv || cv.dead || cv.id !== id || (cv.stage.isConnected && !cv.parked)) return;
    var card = cardOfWrap(wrap);
    if (!card || directChild(card, "tf-cardvid")) return;
    if (cv.taskId && card.getAttribute("data-id") !== cv.taskId) return;
    clearTimeout(cv.lostT); cv.lostT = 0;
    var wasParked = cv.parked;
    cv.movingUntil = Date.now() + 600; // перенос из контейнера: возможную «паузу» от переноса не считаем нажатием пользователя
    cv.parked = false;
    placeStage(card, cv.stage);
    cv.card = card;
    if (cv.layout) cv.layout();
    if (wasParked && cv.wants && cv.video.paused) { cv.resume = false; if (cv.play) cv.play(); }
    else if (cv.resume) { cv.resume = false; if (cv.play) cv.play(); }
  }

  function openCardPlayer(card, id, name) {
    if (cardVid && cardVid.id === id && cardVid.card === card && cardVid.stage.isConnected) return Promise.resolve();
    var seq = ++cardVidSeq;
    freezeCardPlayer();
    freezeLinkPlayer();
    closeViewer();
    if (activePlayer) activePlayer.pause();
    pauseAudios(null);
    return getFileById(id).then(function (f) {
      if (seq !== cardVidSeq) return; // пока читали файл, нажали другое видео
      if (!f) { notHere(name); return; }
      if (!card.isConnected) return; // карточку успели перерисовать
      if (nativePlayerOn() && playNative(f, name, id)) return; // на этом устройстве WebView видео из папки приложения не отдаёт — играет нативный плеер
      var type = f.type || VIDEO_MIME[extOf(name)] || "";
      // небольшое видео играем из памяти, а не прямо из файла в OPFS: blob-ссылка на файл OPFS после «стоп» и нового запуска могла
      // перестать читаться (файл не менялся, ошибка плеера); копия в памяти от этого не зависит
      if (f.__native && f.size > 0 && f.size <= VIEWER_MEM_MAX && nativeMediaBad()) { // на этом устройстве адрес папки приложения не играл — сразу из памяти
        return f.toBlob(type).then(function (blob) {
          if (seq !== cardVidSeq || !card.isConnected) return;
          if (blob.size !== f.size) throw new Error("файл прочитан не полностью");
          mountCardPlayer(card, id, name, f, blob);
        });
      }
      if (!f.__native && f.size > 0 && f.size <= CARD_MEM_MAX) { // файл из папки приложения играет своим адресом с перемоткой — в память не копируем
        return f.arrayBuffer().then(function (buf) {
          if (seq !== cardVidSeq || !card.isConnected) return;
          if (buf.byteLength !== f.size) throw new Error("файл прочитан не полностью");
          mountCardPlayer(card, id, name, f, new Blob([buf], { type: type }));
        });
      }
      mountCardPlayer(card, id, name, f, null);
    }).catch(function (e) {
      deps.toast("Не удалось открыть файл: " + (e && e.message ? e.message : e));
    });
  }

  var SKIP_SEC = 30; // кнопка «+30» обоих плееров карточки
  var CARD_MEM_MAX = 96 * 1024 * 1024; // видео в карточке до этого размера играет из памяти (см. openCardPlayer)
  // blob-ссылку после «стоп» снимаем не сразу: плеер мог ещё дочитывать файл, а обрыв чтения у файла OPFS ломает следующий запуск
  function revokeLater(u) { if (isBlobUrl(u)) setTimeout(function () { freeUrl(u); }, 4000); }

  function mountCardPlayer(card, id, name, file, memBlob) {
    var type = file.type || VIDEO_MIME[extOf(name)] || "";
    var named = namedFile(file, name, type);
    var url;
    if (!memBlob && file.__native && file.__url) url = file.__url; // файл папки приложения: сам адрес, с перемоткой
    else {
      var blob = memBlob;
      if (!blob) { try { blob = new Blob([file], { type: type }); } catch (e2) { blob = file; } }
      url = URL.createObjectURL(blob);
    }
    log("card open: " + name + " size=" + file.size + " mtime=" + file.lastModified + " src=" + (memBlob ? "memory" : "file") + " where=" + (card.closest("#deskTabRoot") ? "desk" : "list"));
    var stage = document.createElement("div");
    stage.className = "tf-cardvid";
    stage.innerHTML =
      '<video class="tf-cardvid-el" playsinline webkit-playsinline preload="auto"></video>' +
      '<span class="tf-cardvid-big">' + SVG_PLAY + '</span>' +
      '<span class="tf-cardvid-bar">' +
        '<button type="button" class="tf-cardvid-btn" data-act="toggle" title="Пауза">' + SVG_PAUSE + '</button>' +
        '<input type="range" class="tf-cardvid-seek" min="0" max="1000" step="1" value="0" title="Перемотка">' +
        '<span class="tf-cardvid-time">0:00</span>' +
        '<button type="button" class="tf-cardvid-btn tf-cardvid-skip" data-act="skip" title="Вперёд на 30 секунд">+30</button>' +
        '<button type="button" class="tf-cardvid-btn" data-act="fs" title="На весь экран">' + SVG_FS + '</button>' +
        '<button type="button" class="tf-cardvid-btn" data-act="stop" title="Стоп">' + SVG_STOP + '</button>' +
      '</span>';
    var video = stage.querySelector("video"), btn = stage.querySelector('[data-act="toggle"]'),
        seek = stage.querySelector(".tf-cardvid-seek"), timeEl = stage.querySelector(".tf-cardvid-time");
    var cv = {
      id: id, name: name, card: card, taskId: card.getAttribute("data-id") || "", stage: stage, video: video, url: url, file: named,
      dead: false, wants: false, resume: false, dragging: false, idleT: 0, lostT: 0, watch: 0, locked: false, nativeOri: false, ratioKnown: false,
      pause: null, play: null, toggle: null, stop: null, showBar: null
    };

    function playing() { return !video.paused && !video.ended; }
    function paint() {
      var p = playing();
      stage.classList.toggle("tfv-playing", p);
      btn.innerHTML = p ? SVG_PAUSE : SVG_PLAY;
      btn.title = p ? "Пауза" : "Играть";
    }
    // панель кнопок прячется через 2,6 с игры (на паузе висит), нажатие по кадру показывает её снова
    function showBar() {
      stage.classList.remove("tfv-idle");
      clearTimeout(cv.idleT);
      if (playing() && !cv.dragging) {
        cv.idleT = setTimeout(function () { if (!cv.dead && playing() && !cv.dragging) stage.classList.add("tfv-idle"); }, 2600);
      }
    }
    function island(force) {
      if (cv.dead) return;
      islandReport(cv, { name: name, source: "Задачи", tabKey: "", playing: playing(), pos: video.currentTime, dur: video.duration }, force);
    }
    // высота плеера: по пропорциям кадра, но не выше ~60% экрана и ~1,15 ширины карточки (вертикальное видео не растягивает задачу)
    // Высота — явными пикселями (`--tfv-h`), а не через CSS aspect-ratio: на старом WebView (планшет, Android 13) aspect-ratio не работает,
    // а всё внутри плеера лежит поверх (absolute) — плеер схлопывался в нулевую высоту, видео шло «в никуда» (кадра и кнопок не видно).
    function layoutStage() {
      var ar = cv.ar || (16 / 9);
      var sw = stage.clientWidth || (cv.card && cv.card.clientWidth) || 0;
      if (!(sw > 0)) return; // плеер сейчас не в странице (скрытый контейнер) — вернётся в карточку, тогда посчитаем
      var maxh = Math.round(Math.min((global.innerHeight || 700) * 0.6, sw * 1.15));
      stage.style.setProperty("--tfv-maxh", maxh + "px");
      stage.style.setProperty("--tfv-h", Math.max(60, Math.min(maxh, Math.round(sw / ar))) + "px");
    }
    function setRatio(w, h) {
      if (!(w > 0 && h > 0)) return;
      cv.ar = w / h;
      stage.style.setProperty("--tfv-ar", cv.ar.toFixed(4));
      layoutStage();
    }
    cv.layout = layoutStage;
    global.addEventListener("resize", function onRs() { if (cv.dead) { global.removeEventListener("resize", onRs); return; } layoutStage(); });
    function tryPlay() {
      if (cv.dead) return;
      if (activePlayer && activePlayer !== cv) activePlayer.pause();
      var pr = video.play();
      if (pr && pr.catch) pr.catch(function () { paint(); }); // запуск не разрешён — остаётся кнопка «играть»
    }
    function togglePlay() { if (playing()) video.pause(); else tryPlay(); }
    // пауза дольше FREEZE_MS — плеер освобождается (на полном экране и при перемотке ждём дальше)
    function armFreeze() {
      clearTimeout(cv.freezeT);
      cv.freezeT = setTimeout(function () {
        if (cv.dead || cardVid !== cv || playing()) return;
        if (cv.dragging || fsElement() === stage) { armFreeze(); return; }
        freezeCardPlayer();
      }, FREEZE_MS);
    }
    function scheduleLost() {
      if (cv.card) cv.card.classList.remove("task-card-video"); // плеер снят с карточки (её перерисовали): пока он не вернулся, карточка обычного размера
      clearTimeout(cv.lostT);
      cv.lostT = setTimeout(function () { cv.lostT = 0; if (!cv.dead && !stage.isConnected) freezeCardPlayer(); }, 2500);
    }
    cv.showBar = showBar;
    cv.play = tryPlay;
    cv.toggle = togglePlay;
    cv.pause = function () { try { video.pause(); } catch (e) {} };
    cv.stop = closeCardPlayer; // «Стоп» на острове — как «стоп» плеера: сворачиваем в квадратик

    // касания по плееру не должны листать вкладки, двигать карточку на столе и открывать правку/«выполнено» задачи
    stopEvents(stage, ["pointerdown", "contextmenu", "dblclick"]);
    // на столе кадр не глушит нажатие и сдвиг: за него карточку перетаскивают (desk.js); нижняя панель и полный экран — только плееру
    ["mousedown", "touchstart", "touchmove"].forEach(function (t) {
      stage.addEventListener(t, function (e) {
        var bar = e.target && e.target.closest && e.target.closest(".tf-cardvid-bar");
        if (bar || fsElement() === stage || !stage.closest("#deskTabRoot")) e.stopPropagation();
      }, { passive: true });
    });
    stage.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      var tg = e.target;
      if (tg && tg.closest && tg.closest(".tf-cardvid-seek")) { showBar(); return; }
      var b = tg && tg.closest ? tg.closest("[data-act]") : null;
      var act = b ? b.getAttribute("data-act") : "";
      if (act === "stop") { closeCardPlayer(); return; }
      if (act === "skip") { // +30 с; длина ещё не известна — перематывать некуда
        var vd = video.duration;
        if (isFinite(vd) && vd > 0) {
          video.__posWant = 0; // место выбрал сам пользователь
          try { video.currentTime = Math.min(vd, video.currentTime + SKIP_SEC); } catch (e1) {}
        }
        showBar(); return;
      }
      if (act === "fs") { if (fsElement() === stage) exitFs(); else enterFs(cv); showBar(); return; }
      togglePlay(); showBar(); // кнопка «играть/пауза» и нажатие по самому кадру
    });
    seek.addEventListener("input", function () {
      cv.dragging = true; video.__posWant = 0; showBar(); // пользователь сам выбрал место
      var d = video.duration;
      if (isFinite(d) && d > 0) { try { video.currentTime = seek.value / 1000 * d; } catch (e) {} }
    });
    ["change", "pointerup", "pointercancel", "touchend"].forEach(function (t) {
      seek.addEventListener(t, function () { cv.dragging = false; showBar(); });
    });

    var scrolled = false;
    video.addEventListener("loadedmetadata", function () {
      posRestore(id, video); // с места прошлой остановки
      cv.ratioKnown = true;
      setRatio(video.videoWidth, video.videoHeight);
      if (!scrolled && !card.closest("#deskTabRoot")) { // карточка выросла вниз — показываем её целиком (на столе список не прокручивается)
        scrolled = true;
        setTimeout(function () { try { if (!cv.dead && card.isConnected) card.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) {} }, 60);
      }
    });
    video.addEventListener("play", function () { clearTimeout(cv.freezeT); cv.wants = true; activePlayer = cv; pauseAudios(null); paint(); showBar(); island(true); });
    video.addEventListener("playing", paint);
    video.addEventListener("pause", function () {
      if (activePlayer === cv) activePlayer = null;
      if (cv.dead) return;
      if (cv.movingUntil && Date.now() < cv.movingUntil && cv.wants) { cv.resume = false; tryPlay(); return; } // пауза от переноса плеера между карточкой и контейнером
      if (!stage.isConnected) { // карточку убрали (перерисовали или сменили вкладку): браузер ставит снятое видео на паузу
        cv.resume = cv.wants;
        if (cv.wants) { parkCardPlayer(cv); return; } // играло — не останавливаем, играет дальше в скрытом контейнере
        scheduleLost(); return;
      }
      posSaveVideo(id, video); posFlushSend();
      cv.wants = false; paint(); showBar(); island(true);
      rememberCard(cv); armFreeze();
    });
    video.addEventListener("seeked", function () { island(true); if (!playing()) armFreeze(); });
    video.addEventListener("ended", function () {
      if (activePlayer === cv) activePlayer = null;
      posSaveVideo(id, video); // дошло до конца — место сбрасывается
      cv.wants = false; paint(); stage.classList.remove("tfv-idle"); islandEnd(cv);
      rememberCard(cv); armFreeze();
    });
    video.addEventListener("timeupdate", function () {
      island(false);
      if (!cv.posAt || Date.now() - cv.posAt > 3000) { cv.posAt = Date.now(); posSaveVideo(id, video); }
      var d = video.duration, t = video.currentTime, known = isFinite(d) && d > 0;
      if (!cv.dragging && known) seek.value = String(Math.round(t / d * 1000));
      var tt = fmtTime(t) + (known ? " / " + fmtTime(d) : "");
      if (timeEl.textContent !== tt) timeEl.textContent = tt; // запись той же строки заново — это изменение DOM, а время меняется раз в секунду, не четыре
    });
    var attempt = 0;
    function giveUp(code, fresh) {
      if (cv.dead) return;
      if (playNative(file, name, id)) { markNativePlayer(); closeCardPlayer(); return; }
      closeCardPlayer();
      deps.toast("Встроенный плеер не открыл этот файл (код " + code + "). Выберите программу.");
      openExternal(fresh || named, name);
    }
    video.addEventListener("error", function () {
      if (cv.dead || cardVid !== cv) return;
      var err = video.error, code = err ? err.code : 0;
      if (code === 1) return; // MEDIA_ERR_ABORTED: загрузку прервали сами
      log("card video error: code=" + code + " msg=" + (err && err.message ? err.message : "") + " type=" + type + " size=" + file.size + " attempt=" + attempt);
      failStart(code);
    });
    // старт «завис» без ошибки: считаем сбоем так же, как ошибку плеера
    function watchStart() {
      armStartWatch(video, function () { return cv.dead || cardVid !== cv; }, function () {
        log("card video stall: no metadata for " + START_WATCH_MS + "ms, type=" + type + " size=" + file.size + " attempt=" + attempt + " src=" + (attempt ? "retry" : (memBlob ? "memory" : "file")));
        failStart("нет данных");
      });
    }
    function failStart(code) {
      if (cv.dead || cardVid !== cv) return;
      if (canPlayNative(file)) {
        // WebView адрес папки приложения не отдал; «из памяти» читает тот же адрес и ломается вместе с ним — сразу нативный плеер
        probeNative(file, code);
        posSaveVideo(id, video);
        if (playNative(file, name, id)) { markNativePlayer(); closeCardPlayer(); return; }
      }
      if (attempt === 0) {
        attempt = 1; // вторая попытка: файл читаем заново (старый «снимок» файла OPFS мог устареть) и играем из памяти
        getFileById(id).then(function (f2) {
          if (cv.dead) return;
          if (!f2) { giveUp(code); return; }
          log("card retry: size=" + f2.size + " mtime=" + f2.lastModified);
          var fresh = namedFile(f2, name, type);
          var apply = function (b) {
            if (cv.dead) return;
            var u2 = (typeof b === "string") ? b : URL.createObjectURL(b), old = cv.url;
            cv.url = u2;
            video.__posDone = false; // новый адрес стартует с нуля — снова переходим на сохранённое место
            video.src = u2;
            watchStart();
            tryPlay();
            revokeLater(old);
          };
          if (f2.size > 0 && f2.size <= VIEWER_MEM_MAX) {
            var memT = (f2.__native && f2.toBlob) ? f2.toBlob(type || "video/mp4") : f2.arrayBuffer().then(function (buf) { return new Blob([buf], { type: type || "video/mp4" }); });
            memT.then(function (blob) {
              if (f2.__native) { // из памяти сыграло там, где адрес папки приложения не сыграл, — запоминаем для этого устройства
                video.addEventListener("loadedmetadata", function onMeta() { video.removeEventListener("loadedmetadata", onMeta); markNativeMediaBad(); });
              }
              apply(blob);
            }, function () { giveUp(code, fresh); });
          } else if (f2.__native && f2.__url) apply(f2.__url + "?retry=" + Date.now());
          else apply(new Blob([f2], { type: type }));
        }, function () { giveUp(code); });
        return;
      }
      giveUp(code);
    }

    var old = directChild(card, "tf-cardvid"), oldImg = old && old.querySelector(".tf-frozen-img");
    if (oldImg && oldImg.src) video.poster = oldImg.src; // пока грузится, виден тот же стоп-кадр
    if (old) card.removeChild(old);
    placeStage(card, stage);
    cardVid = cv;
    frozenPut("f", id, cv.taskId, {}); // развёрнуто до «стоп» — в том числе после перезапуска
    mediaTitle(file, name).then(function (t) { cv.title = t; if (!cv.dead) frozenPut("f", id, cv.taskId, { title: t }); });
    bindPosFlush();
    // пока кадр не загружен — пропорции 16:9, дальше по обложке (она у квадратика уже есть), потом по самому ролику
    setRatio(16, 9);
    video.src = url;
    watchStart();
    getThumbUrl(id).then(function (u) {
      if (cv.dead || !u) return;
      try { if (!video.poster) video.poster = u; } catch (e) {}
      var im = new Image();
      im.onload = function () { if (!cv.dead && !cv.ratioKnown) setRatio(im.naturalWidth, im.naturalHeight); };
      im.src = u;
    });
    // плеер остался без карточки, а нового квадрата так и не появилось (карточка пропала без «паузы», например видео стояло на паузе) — убираем
    cv.watch = setInterval(function () {
      if (cv.dead) { clearInterval(cv.watch); return; }
      if (!stage.isConnected && !cv.lostT) scheduleLost();
    }, 3000);
    paint();
    tryPlay();
  }

  // ------------------------------------------------------------------ звук внутри заметок: узкий плеер, как у голосовых «Сегодня»

  // Audio живёт отдельно от виджета редактора: CodeMirror уничтожает виджеты при прокрутке, а звук должен играть дальше.
  // Когда плееров на экране не осталось, а заметку закрыли или запись из неё стёрли (opts.alive() = false), звук останавливается.
  var AUDIO_MIME = { mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", weba: "audio/webm", wav: "audio/wav", flac: "audio/flac", amr: "audio/amr" };
  var VOICE_NAME_RE = /^Голосовое [\d. ]+\.(weba|m4a|ogg)$/;
  var audios = {}; // id → состояние звука

  function fmtTime(sec) {
    sec = Math.max(0, Math.round(isFinite(sec) ? sec : 0));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return (h ? h + ":" + (m < 10 ? "0" : "") : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }
  function audioState(id, name) {
    return audios[id] || (audios[id] = { id: id, name: name, a: null, url: "", file: null, views: [], loading: false, ready: false, failed: false, want: false, seekTo: null, alive: null });
  }
  function audioPaint(s) { s.views.forEach(function (v) { v.paint(); }); paintVoiceSquares(s); }
  // квадраты голосовых сообщений в карточках задач: кольцо прогресса и «играет / на паузе» (состояние берётся из общего Audio записи)
  function paintVoiceSquares(s, off) {
    var list;
    try { list = document.querySelectorAll('.task-file-voice[data-file-id="' + s.id + '"]'); } catch (e) { return; }
    if (!list.length) return;
    var a = off ? null : s.a, d = a && isFinite(a.duration) && a.duration > 0 ? a.duration : 0, cur = a && s.ready ? (a.currentTime || 0) : 0;
    var playing = !!(a && s.ready && !a.paused && !a.ended), active = playing || cur > 0.05;
    var p = d > 0 ? Math.max(0, Math.min(100, cur / d * 100)) : 0;
    for (var i = 0; i < list.length; i++) {
      list[i].classList.toggle("task-voice-playing", playing);
      list[i].classList.toggle("task-voice-active", active);
      list[i].style.setProperty("--tv-p", p + "%");
    }
  }
  function audioRelease(id) {
    var s = audios[id];
    if (!s) return;
    delete audios[id];
    s.want = false;
    if (s.a) { try { s.a.pause(); s.a.removeAttribute("src"); s.a.load(); } catch (e) {} }
    freeUrl(s.url);
    paintVoiceSquares(s, true);
  }
  function pauseAudios(exceptId) {
    Object.keys(audios).forEach(function (k) {
      if (k === exceptId) return;
      var s = audios[k];
      s.want = false;
      if (s.a && !s.a.paused) { try { s.a.pause(); } catch (e) {} }
    });
  }
  function audioOrphaned(s) {
    if (s.views.length) return false;
    try { return !(s.alive && s.alive()); } catch (e) { return true; }
  }
  function audioStart(s) {
    if (!s.a) return;
    if (activePlayer) activePlayer.pause(); // видео и звук вместе не играют
    pauseAudios(s.id);
    try { var pr = s.a.play(); if (pr && pr.catch) pr.catch(function () { audioPaint(s); }); } catch (e) {}
  }
  function audioFail(s) {
    s.failed = true; s.ready = false;
    audioPaint(s);
    if (!s.want) return; // при простой загрузке молчим; программу предлагаем только после нажатия
    s.want = false;
    deps.toast("Встроенный плеер не открыл этот файл. Выберите программу.");
    if (s.file) openExternal(s.file, s.name);
  }
  function audioLoad(s) {
    if (s.a || s.loading || s.failed) return;
    s.loading = true;
    getFileById(s.id).then(function (f) {
      s.loading = false;
      if (audios[s.id] !== s || !f) return;
      var type = AUDIO_MIME[extOf(s.name)] || f.type || "";
      s.file = namedFile(f, s.name, type);
      var a = s.a = new Audio();
      try { s.url = srcUrl(f, type); } catch (e2) { s.url = URL.createObjectURL(f); }
      a.preload = "metadata";
      function ready() {
        if (s.ready || audios[s.id] !== s) return;
        s.ready = true;
        if (s.seekTo != null && isFinite(a.duration) && a.duration > 0) { try { a.currentTime = s.seekTo * a.duration; } catch (e) {} }
        s.seekTo = null;
        audioPaint(s);
        if (s.want) { s.want = false; audioStart(s); }
      }
      a.addEventListener("loadedmetadata", function () {
        if (isFinite(a.duration) && a.duration > 0) { ready(); return; }
        // у записи MediaRecorder в webm нет длительности — выясняем её перемоткой в конец (иначе не перематывается)
        var once = false;
        function back() {
          if (once) return;
          once = true;
          a.removeEventListener("timeupdate", back);
          try { a.currentTime = 0; } catch (e) {}
          ready();
        }
        a.addEventListener("timeupdate", back);
        setTimeout(back, 1500);
        try { a.currentTime = 1e7; } catch (e) { back(); }
      });
      a.addEventListener("timeupdate", function () {
        if (audios[s.id] !== s) return;
        if (audioOrphaned(s)) { audioRelease(s.id); return; }
        audioPaint(s);
      });
      a.addEventListener("play", function () { audioPaint(s); });
      a.addEventListener("pause", function () { audioPaint(s); });
      a.addEventListener("ended", function () { try { a.currentTime = 0; } catch (e) {} audioPaint(s); });
      a.addEventListener("error", function () { if (audios[s.id] === s) audioFail(s); });
      a.src = s.url;
      try { a.load(); } catch (e3) {}
    }).catch(function () { s.loading = false; });
  }
  function audioToggle(s) {
    if (s.failed) { if (s.file) openExternal(s.file, s.name); return; }
    if (s.ready && s.a) { if (s.a.paused) audioStart(s); else s.a.pause(); return; }
    s.want = true;
    audioLoad(s);
  }

  // Нажатие на квадрат голосового сообщения в карточке задачи: играть / пауза (файла на устройстве ещё нет — как у любого файла: open).
  function voiceSquareToggle(id, name) {
    hasFile(id).then(function (ok) {
      if (!ok) { open(id, name); return; }
      var s = audioState(id, name);
      s.alive = function () {
        try { return !!document.querySelector('.task-file-voice[data-file-id="' + id + '"]'); } catch (e) { return false; }
      };
      audioToggle(s);
    });
  }

  // opts: { alive() — запись всё ещё в открытой заметке; onDelete() — убрать запись из заметки }
  function createAudio(host, id, name, opts) {
    var root = document.createElement("span");
    root.className = "note-audio";
    root.setAttribute("data-lt-noctx", "1");
    root.innerHTML =
      (VOICE_NAME_RE.test(name) ? "" : '<span class="note-audio-name">' + esc(name) + '</span>') +
      '<span class="note-audio-bar">' +
        '<button type="button" class="note-audio-btn"></button>' +
        '<input type="range" class="note-audio-seek" min="0" max="1000" step="1" value="0" title="Перемотка">' +
        '<span class="note-audio-dur">…</span>' +
      '</span>';
    host.appendChild(root);
    var btn = root.querySelector(".note-audio-btn"), seek = root.querySelector(".note-audio-seek"), dur = root.querySelector(".note-audio-dur");
    var s = audioState(id, name), dragging = false, holdTimer = null, holdX = 0, holdY = 0, cross = null, heldAt = 0;
    if (opts.alive) s.alive = opts.alive;
    var view = {
      paint: function () {
        var a = s.a, d = a && isFinite(a.duration) && a.duration > 0 ? a.duration : 0, cur = a && s.ready ? (a.currentTime || 0) : 0;
        var playing = !!(a && s.ready && !a.paused && !a.ended), want = playing ? "pause" : "play";
        if (btn.getAttribute("data-st") !== want) {
          btn.setAttribute("data-st", want);
          btn.innerHTML = playing ? SVG_PAUSE : SVG_PLAY;
          btn.title = playing ? "Пауза" : "Играть";
          btn.setAttribute("aria-label", btn.title);
        }
        if (!dragging) {
          var p = d > 0 ? Math.max(0, Math.min(1000, Math.round(cur / d * 1000))) : 0;
          seek.value = String(p);
          seek.style.setProperty("--na-p", (p / 10) + "%");
        }
        dur.textContent = s.failed ? "—" : (!s.ready ? "…" : ((cur > 0.05 || playing) ? fmtTime(cur) + " / " + fmtTime(d) : fmtTime(d)));
      }
    };
    s.views.push(view);

    stopEvents(root, ["mousedown", "touchstart", "touchmove", "pointerdown"]);
    btn.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      if (audios[id] !== s) { s = audioState(id, name); s.alive = opts.alive; s.views.push(view); }
      audioToggle(s);
    });
    seek.addEventListener("input", function () {
      dragging = true;
      var frac = seek.value / 1000;
      seek.style.setProperty("--na-p", (frac * 100) + "%");
      if (s.ready && s.a && isFinite(s.a.duration) && s.a.duration > 0) { try { s.a.currentTime = frac * s.a.duration; } catch (e) {} }
      else { s.seekTo = frac; audioLoad(s); }
    });
    ["change", "pointerup", "pointercancel"].forEach(function (t) { seek.addEventListener(t, function () { dragging = false; }); });

    // удержание — крестик удаления (как у голосовых «Сегодня»): нажатие убирает запись сразу
    function hideCross() {
      if (!cross) return;
      document.removeEventListener("pointerdown", outside, true);
      if (cross.parentNode) cross.parentNode.removeChild(cross);
      cross = null;
    }
    function outside(e) { if (cross && e.target !== cross) setTimeout(hideCross, 300); }
    function showCross() {
      if (cross || !opts.onDelete) return;
      heldAt = Date.now();
      try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {}
      cross = document.createElement("button");
      cross.type = "button";
      cross.className = "note-audio-x";
      cross.title = "Удалить запись";
      cross.setAttribute("aria-label", "Удалить запись");
      cross.textContent = "✕";
      cross.addEventListener("click", function (e) {
        e.preventDefault(); e.stopPropagation();
        if (Date.now() - heldAt < 350) return; // отпускание того же долгого нажатия
        hideCross();
        audioRelease(id);
        opts.onDelete();
      });
      root.querySelector(".note-audio-bar").appendChild(cross);
      document.addEventListener("pointerdown", outside, true);
    }
    function holdEnd() { clearTimeout(holdTimer); holdTimer = null; }
    root.addEventListener("pointerdown", function (e) {
      if (e.target === seek || e.target === cross || e.button > 0) return;
      holdEnd();
      holdX = e.clientX; holdY = e.clientY;
      holdTimer = setTimeout(showCross, 500);
    });
    root.addEventListener("pointermove", function (e) { if (holdTimer && (Math.abs(e.clientX - holdX) > 10 || Math.abs(e.clientY - holdY) > 10)) holdEnd(); });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (t) { root.addEventListener(t, holdEnd); });
    root.addEventListener("contextmenu", function (e) { e.preventDefault(); e.stopPropagation(); holdEnd(); showCross(); });
    root.addEventListener("click", function (e) { e.stopPropagation(); });

    view.paint();
    audioLoad(s);

    return {
      destroy: function () {
        holdEnd(); hideCross();
        var i = s.views.indexOf(view);
        if (i >= 0) s.views.splice(i, 1);
        var st = s;
        setTimeout(function () { // пауза — на пересборку виджета редактором
          if (audios[id] !== st || st.views.length) return;
          if (!st.a || st.a.paused || audioOrphaned(st)) audioRelease(id);
        }, 300);
        if (root.parentNode) root.parentNode.removeChild(root);
      }
    };
  }

  // ------------------------------------------------------------------ запись голоса

  var recording = null;
  var REC_PAUSE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>';
  var REC_STOP_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>';
  var REC_MIC_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';

  function canRecord() {
    try { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && global.MediaRecorder); } catch (e) { return false; }
  }
  function voiceName(at, mime) {
    function p(n) { return (n < 10 ? "0" : "") + n; }
    var ext = /mp4/.test(mime) ? "m4a" : (/ogg/.test(mime) ? "ogg" : "weba");
    return "Голосовое " + p(at.getDate()) + "." + p(at.getMonth() + 1) + " " + p(at.getHours()) + "." + p(at.getMinutes()) + "." + ext;
  }
  // Показывает полоску записи (время, пауза, стоп) и по «стоп» отдаёт готовый File в onFile.
  function recordVoice(onFile, onEnd) {
    function ended(had) { try { if (onEnd) onEnd(!!had); } catch (e) {} }
    if (recording) { ended(false); return; }
    if (!canRecord()) { deps.toast("Запись голоса здесь недоступна."); ended(false); return; }
    var r = recording = { at: new Date(), chunks: [], acc: 0, seg: 0, paused: false, closing: false, mr: null, stream: null, tick: null };
    pauseAudios(null);
    if (activePlayer) activePlayer.pause();
    var bar = document.createElement("div");
    bar.className = "note-rec";
    bar.innerHTML =
      '<span class="note-rec-dot"></span><span class="note-rec-time">Включаю микрофон…</span>' +
      '<button type="button" class="mdeditor-fab-btn note-rec-pause" title="Пауза" aria-label="Пауза" disabled>' + REC_PAUSE_SVG + '</button>' +
      '<button type="button" class="mdeditor-fab-btn note-rec-stop" title="Стоп и сохранить" aria-label="Стоп и сохранить">' + REC_STOP_SVG + '</button>';
    document.body.appendChild(bar);
    var time = bar.querySelector(".note-rec-time"), pauseBtn = bar.querySelector(".note-rec-pause");
    function elapsed() { return r.acc + (r.seg ? Date.now() - r.seg : 0); }
    function paint() { if (r.mr) time.textContent = fmtTime(Math.floor(elapsed() / 1000)) + (r.paused ? " · пауза" : ""); }
    function close() {
      clearInterval(r.tick);
      try { if (r.stream) r.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      if (bar.parentNode) bar.parentNode.removeChild(bar);
      if (recording === r) recording = null;
    }
    function finish() {
      if (r.closing) return;
      r.closing = true;
      var ms = elapsed();
      function done() {
        var mime = (r.mr && r.mr.mimeType) || "audio/webm";
        close();
        if (!r.chunks.length || ms < 400) { ended(false); return; } // пустая или случайная запись не сохраняется
        try { onFile(new File(r.chunks, voiceName(r.at, mime), { type: mime })); } finally { ended(true); }
      }
      if (r.mr && r.mr.state !== "inactive") {
        r.mr.onstop = done;
        try { r.mr.stop(); } catch (e) { done(); }
      } else done();
    }
    bar.querySelector(".note-rec-stop").addEventListener("click", finish);
    pauseBtn.addEventListener("click", function () {
      if (!r.mr || r.closing) return;
      try {
        if (r.paused) { r.mr.resume(); r.paused = false; r.seg = Date.now(); }
        else { r.mr.pause(); r.acc += Date.now() - r.seg; r.seg = 0; r.paused = true; }
      } catch (e) {}
      pauseBtn.innerHTML = r.paused ? REC_MIC_SVG : REC_PAUSE_SVG;
      pauseBtn.title = r.paused ? "Продолжить запись" : "Пауза";
      pauseBtn.setAttribute("aria-label", pauseBtn.title);
      bar.classList.toggle("paused", r.paused);
      paint();
    });
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      r.stream = stream;
      if (r.closing) { close(); ended(false); return; } // «стоп» нажали раньше, чем ответил микрофон
      var types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"], mime = "";
      for (var i = 0; i < types.length && !mime; i++) if (global.MediaRecorder.isTypeSupported && global.MediaRecorder.isTypeSupported(types[i])) mime = types[i];
      r.mr = mime ? new global.MediaRecorder(stream, { mimeType: mime }) : new global.MediaRecorder(stream);
      r.mr.ondataavailable = function (ev) { if (ev.data && ev.data.size > 0) r.chunks.push(ev.data); };
      r.mr.start(1000);
      r.seg = Date.now();
      r.tick = setInterval(paint, 250);
      pauseBtn.disabled = false;
      paint();
    }).catch(function (e) {
      log("микрофон: " + (e && e.message ? e.message : e));
      close();
      deps.toast("Нет доступа к микрофону");
      ended(false);
    });
  }

  // Карточка файла (не видео, а также видео, которого ещё нет на устройстве): пиктограмма по виду файла + имя под ней
  function noteCardHtml(id, name) {
    return '<span class="note-file-card" title="' + esc(name) + '">' + squareHtml(id, name, false) +
      '<span class="note-file-name">' + esc(name) + '</span></span>';
  }

  // Рисует вложение в host (элемент виджета редактора). Возвращает функцию «убрать»: вызывать, когда виджет уничтожается.
  // Следит за появлением/удалением файла на устройстве (пришёл по Wi-Fi, стёрт): видео из карточки становится плеером и обратно.
  function mountNote(host, id, name, opts) {
    name = name || "файл";
    opts = opts || {};
    var cat = categoryOf(name), isVideo = cat === "video", isAudio = cat === "audio";
    var st = { dead: false, player: null, unsub: null };
    function showCard() {
      if (st.player) { st.player.destroy(); st.player = null; }
      host.innerHTML = noteCardHtml(id, name);
      var card = host.querySelector(".note-file-card");
      if (card) card.addEventListener("click", function (e) {
        if (e.target && e.target.closest && e.target.closest(".task-file-wrap")) return; // по самому квадрату открывает общий обработчик
        e.preventDefault(); e.stopPropagation();
        open(id, name);
      });
      setTimeout(function () { if (!st.dead) hydrate(host); }, 0);
    }
    function sync() {
      if (st.dead || !(isVideo || isAudio)) return;
      hasFile(id).then(function (ok) {
        if (st.dead) return;
        if (ok && !st.player) { host.innerHTML = ""; st.player = isAudio ? createAudio(host, id, name, opts) : createPlayer(host, id, name); }
        else if (!ok && st.player) { if (isAudio) audioRelease(id); showCard(); }
      });
    }
    showCard();
    sync();
    st.unsub = subscribe(function (changed) { if (changed === id) sync(); });
    return function () {
      st.dead = true;
      if (st.unsub) st.unsub();
      if (st.player) { st.player.destroy(); st.player = null; }
    };
  }

  // ------------------------------------------------------------------ ролик по ссылке: встроенный плеер сервиса видео

  // Ссылку на ролик в тексте задачи my.js (taskTextInner) показывает квадратом с обложкой, как видео из файлов. Нажатие разворачивает в
  // карточке рамку `.tf-linkvid` (кадр 16:9 и нижняя полоса с названием, временем и «стоп»), а сам <iframe> плеера живёт в постоянном слое
  // #tfLinkHost поверх этой рамки: <iframe>, снятый со страницы или перенесённый, перезагружается и замолкает, а карточку при смене вкладки
  // убирают. Слой следит за рамкой (linkTrack); нет рамки на экране — уезжает за экран и продолжает играть. Игрой управляем и читаем
  // место через postMessage плеера (enablejsapi), внешние скрипты не нужны. Одно такое видео за раз, вместе с видео из файлов не играет.
  // Слово сервиса в коде не пишется (просьба автора) — адрес собирается из частей.
  var VBASE = "you" + "tube";
  var LINK_HOST_ID = "tfLinkHost";
  var linkVid = null;   // { vid, list, taskId, stage, view, frame, card, cur, dur, state, playing, … }
  var linkSeq = 0;

  // от лучшей обложки к запасной: не у каждого ролика есть крупные
  var LINK_THUMBS = ["maxresdefault", "hq720", "sddefault", "hqdefault"], linkThumbAt = {};
  function linkThumbUrl(id) { return "https://i.ytimg.com/vi/" + encodeURIComponent(id) + "/" + LINK_THUMBS[linkThumbAt[id] || 0] + ".jpg"; }
  // нет такого размера — ошибка или серая заглушка 120×90: берём следующий
  function bindLinkThumb(img, id) {
    function next() {
      var at = LINK_THUMBS.findIndex(function (n) { return img.src.indexOf("/" + n + ".") >= 0; });
      if (at < 0 || at >= LINK_THUMBS.length - 1) { img.style.display = "none"; return; }
      if (global.navigator && global.navigator.onLine === false) { img.style.display = "none"; return; }
      linkThumbAt[id] = Math.max(linkThumbAt[id] || 0, at + 1);
      img.src = linkThumbUrl(id);
    }
    function check() { if (img.naturalWidth <= 120) next(); }
    img.addEventListener("error", next);
    img.addEventListener("load", check);
    if (img.complete && img.getAttribute("src")) { if (img.naturalWidth) check(); else next(); }
  }
  function linkWatchUrl(id, list, sec) {
    return "https://www." + VBASE + ".com/watch?v=" + encodeURIComponent(id) + (list ? "&list=" + encodeURIComponent(list) : "") + (sec > 0 ? "&t=" + Math.floor(sec) + "s" : "");
  }
  function linkEmbedUrl(lv, sec) {
    var u = "https://www." + VBASE + ".com/embed/" + encodeURIComponent(lv.vid) + "?enablejsapi=1&playsinline=1&autoplay=1&rel=0&modestbranding=1&fs=0&disablekb=1&iv_load_policy=3&controls=" + (lv.native ? 1 : 0);
    if (lv.list) u += "&list=" + encodeURIComponent(lv.list);
    if (sec > 0) u += "&start=" + Math.floor(sec);
    try { if (global.location && /^https?:/.test(global.location.origin)) u += "&origin=" + encodeURIComponent(global.location.origin); } catch (e) {}
    return u;
  }
  // квадрат в тексте задачи: обложка ролика (нет сети — тёмный квадрат) и «плей»; hydrate подцепляет к нему уже играющий плеер
  function linkSquareHtml(vid, side, start, list) {
    return '<span class="task-img-wrap task-file-wrap task-link-wrap' + (side ? ' task-img-side-item' : '') + '" data-vid="' + esc(vid) +
      '" data-vid-start="' + (start > 0 ? Math.floor(start) : 0) + '" data-vid-list="' + esc(list || "") + '" title="Видео по ссылке">' +
      '<img src="' + esc(linkThumbUrl(vid)) + '" alt="">' +
      '<span class="task-file-play">' + PLAY_SVG + '</span></span>';
  }

  function linkHost() {
    var h = document.getElementById(LINK_HOST_ID);
    if (!h) {
      h = document.createElement("div");
      h.id = LINK_HOST_ID;
      // z-index 1000 — как у окна настроек (#settingsModalOverlay, раньше стояло 900, и плеер оказывался ПОД окном: звук есть, кадра нет); слой стоит позже окна в body, поэтому поверх него
      h.style.cssText = "position:fixed;left:-4000px;top:0;width:320px;height:180px;z-index:1000;background:#000;overflow:hidden;display:none;transform-origin:0 0";
      document.body.appendChild(h);
      try { document.dispatchEvent(new CustomEvent("tf-link-layer", { detail: h })); } catch (e) {} // стол подключает к слою свои жесты (desk.js)
    }
    return h;
  }
  // слой за экран: <iframe> остаётся на странице и играет
  function linkPark(lv) {
    var h = linkHost();
    h.style.left = "-4000px"; h.style.top = "0px"; h.style.width = "320px"; h.style.height = "180px"; h.style.clipPath = "none"; h.style.transform = "none";
    if (lv) lv.geo = "";
  }
  // видимая часть рамки: пересечение с экраном и с прокручиваемыми/обрезающими родителями; null — не видна
  function linkVisibleRect(el, r) {
    var L = Math.max(0, r.left), T = Math.max(0, r.top), R = Math.min(global.innerWidth || 0, r.right), B = Math.min(global.innerHeight || 0, r.bottom);
    var p = el.parentElement;
    while (p && p !== document.body && p !== document.documentElement) {
      var cs = global.getComputedStyle(p);
      if (/(auto|scroll|hidden|clip)/.test(cs.overflowX + " " + cs.overflowY)) {
        var pr = p.getBoundingClientRect();
        L = Math.max(L, pr.left); T = Math.max(T, pr.top); R = Math.min(R, pr.right); B = Math.min(B, pr.bottom);
      }
      p = p.parentElement;
    }
    return (R - L > 2 && B - T > 2) ? { l: L, t: T, r: R, b: B } : null;
  }
  function linkStopTrack(lv) {
    if (!lv) return;
    lv.tracking = false;
    if (lv.raf) { cancelAnimationFrame(lv.raf); lv.raf = 0; }
    if (lv.tm) { clearTimeout(lv.tm); lv.tm = 0; }
    if (lv.mo) lv.mo.disconnect();
  }
  // Карточку двигает и масштабирует transform её предков (стол), а слой плеера лежит отдельно. Следующего кадра не ждём: правка стиля
  // любого предка переставляет слой сразу, до отрисовки, — иначе кадр видео отстаёт от карточки.
  function linkWatch(lv) {
    if (!global.MutationObserver) return;
    if (!lv.mo) lv.mo = new global.MutationObserver(function () { if (!lv.dead && lv.tracking && lv.stage.isConnected && lv.geo && !fsElement()) linkGeometry(lv); });
    lv.mo.disconnect();
    for (var p = lv.stage; p && p !== document.body; p = p.parentElement) lv.mo.observe(p, { attributes: true, attributeFilter: ["style", "class"] });
  }
  // Слой имеет размер рамки в раскладке (без масштаба), а масштаб получает тем же transform: плеер внутри не перестраивается на каждом
  // кадре щипка, кнопки и скругления уменьшаются вместе с карточкой. false — рамки на экране нет.
  function linkGeometry(lv) {
    var view = lv.view, h = linkHost(), r = view.getBoundingClientRect();
    var vr = (r.width > 2 && r.height > 2) ? linkVisibleRect(view, r) : null;
    var w = view.offsetWidth, ht = view.offsetHeight;
    if (!vr || !(w > 0) || !(ht > 0)) return null;
    var geo = [r.left, r.top, r.width, r.height, vr.l, vr.t, vr.r, vr.b].map(function (n) { return n.toFixed(1); }).join(",");
    if (geo !== lv.geo) {
      lv.geo = geo;
      var kx = r.width / w, ky = r.height / ht;
      h.style.left = r.left + "px"; h.style.top = r.top + "px"; h.style.width = w + "px"; h.style.height = ht + "px";
      h.style.transform = "scale(" + kx.toFixed(5) + "," + ky.toFixed(5) + ")";
      h.style.borderRadius = global.getComputedStyle(lv.stage).borderTopLeftRadius;
      h.style.clipPath = "inset(" + ((vr.t - r.top) / ky) + "px " + ((r.right - vr.r) / kx) + "px " + ((r.bottom - vr.b) / ky) + "px " + ((vr.l - r.left) / kx) + "px)";
    }
    return vr;
  }
  function linkStartTrack(lv) {
    linkStopTrack(lv);
    lv.tracking = true;
    linkWatch(lv);
    linkTrack();
  }
  function linkTrack() {
    var lv = linkVid;
    if (!lv || lv.dead || !lv.tracking) return;
    lv.raf = 0; lv.tm = 0;
    var st = lv.stage, view = lv.view;
    if (!st.isConnected || !view) { // карточку убрали (вкладку сменили, перерисовали): слой за экран, ждём, пока карточка вернётся
      linkPark(lv);
      lv.tracking = false;
      if (lv.card) { try { lv.card.classList.remove("task-card-video"); } catch (e0) {} }
      if (!islandBridge() && !lv.lostT) { // без острова остановить фоновый ролик нечем — закрываем, если карточка не вернулась
        lv.lostT = setTimeout(function () { lv.lostT = 0; if (!lv.dead && !lv.stage.isConnected) freezeLinkPlayer(); }, 2500);
      }
      return;
    }
    var h = linkHost(), fe = fsElement();
    if (fe && (fe === lv.frame || fe === h)) { lv.raf = requestAnimationFrame(linkTrack); return; } // «на весь экран» самого плеера — слой не трогаем
    var vr = linkGeometry(lv);
    if (!vr) { linkPark(lv); lv.tm = setTimeout(linkTrack, 250); return; } // вкладка скрыта / рамка прокручена за край
    var nowT = Date.now();
    if (!lv.covAt || nowT - lv.covAt > 200) { lv.covAt = nowT; lv.covered = linkCovered(lv, vr); }
    if (lv.covered) { linkPark(lv); lv.tm = setTimeout(linkTrack, 250); return; } // рамку закрыло окно, диалог или окно настроек закрыто
    lv.raf = requestAnimationFrame(linkTrack);
  }

  // ---- обмен с плеером
  function linkPost(lv, obj) {
    try { lv.frame.contentWindow.postMessage(JSON.stringify(obj), "*"); } catch (e) {}
  }
  function linkCmd(lv, func, args) { linkPost(lv, { event: "command", func: func, args: args || [], id: lv.seq, channel: "widget" }); }
  function linkListen(lv) { linkPost(lv, { event: "listening", id: lv.seq, channel: "widget" }); }

  // Слой плеера лежит на странице отдельно от карточки, поэтому сам «не знает», что карточку закрыло окно, диалог или что окно настроек закрыто
  // (оно скрыто прозрачностью, а не удалено). Смотрим, что лежит под слоем в центре видимой рамки: если это не рамка плеера — слой уезжает за экран.
  function linkCovered(lv, vr) {
    try {
      if (!document.elementsFromPoint) return false;
      var x = (vr.l + vr.r) / 2, y = (vr.t + vr.b) / 2, h = document.getElementById(LINK_HOST_ID);
      var list = document.elementsFromPoint(x, y);
      for (var i = 0; i < list.length; i++) {
        var el = list[i];
        if (h && (el === h || h.contains(el))) continue;
        return !(lv.stage === el || lv.stage.contains(el));
      }
    } catch (e) {}
    return false;
  }
  // плеер начинает присылать состояние после «listening»; повторяем, пока не ответит
  function linkListenStart(lv) {
    clearInterval(lv.listenT);
    lv.gotMsg = false; lv.subscribed = false; lv.listenTries = 0;
    lv.listenT = setInterval(function () {
      if (lv.dead || lv.gotMsg || ++lv.listenTries > 25) { clearInterval(lv.listenT); return; }
      linkListen(lv);
    }, 600);
  }
  // Качество: задать его из кода встроенный плеер не даёт, выбрать можно только в его собственном меню. Первый раз плеер
  // перезагружается с того же места со своими кнопками, а наш слой перестаёт перехватывать касания. Дальше — без перезагрузки.
  function linkQuality(lv) {
    if (lv.dead || !lv.ctl) return;
    lv.ctl.classList.add("tfv-native");
    if (lv.native) return;
    lv.native = true;
    var at = linkShownTime(lv);
    linkPosPersist(lv, true);
    clearTimeout(lv.freezeT); lv.freezeT = 0;
    clearTimeout(lv.watchT1); clearTimeout(lv.watchT2);
    lv.cur = at; lv.curAt = Date.now(); lv.state = -1;
    lv.resumeAt = at > 5 ? at : 0; lv.resumeUntil = Date.now() + 10000; // пока новый плеер не дошёл до места, его «0» не записываем
    linkListenStart(lv);
    var url = linkEmbedUrl(lv, at);
    try { lv.frame.contentWindow.location.replace(url); } // без новой записи в истории (системное «назад»)
    catch (e) { lv.frame.src = url; }
    log("link quality: native controls at=" + Math.floor(at));
  }
  // время с поправкой на то, сколько прошло с последнего сообщения плеера (сообщения приходят раз в полсекунды-секунду)
  function linkShownTime(lv) {
    var t = lv.cur;
    // досчитываем только при настоящем воспроизведении (не при буферизации) и не дольше 1,5 с: замолчавший плеер не «идёт»
    if (lv.state === 1 && lv.curAt) t += Math.min(1.5, (Date.now() - lv.curAt) / 1000);
    if (lv.dur > 0 && t > lv.dur) t = lv.dur;
    return t > 0 ? t : 0;
  }
  // кнопки поверх кадра: значок «играть/пауза», большая кнопка, перемотка и время
  function linkPaint(lv) {
    var ctl = lv.ctl;
    if (!ctl) return;
    var p = lv.state === 1 || lv.state === 3;
    ctl.classList.toggle("tfv-playing", p);
    var btn = ctl.querySelector('[data-act="toggle"]');
    if (btn && btn.getAttribute("data-p") !== (p ? "1" : "0")) {
      btn.setAttribute("data-p", p ? "1" : "0");
      btn.innerHTML = p ? SVG_PAUSE : SVG_PLAY;
      btn.title = p ? "Пауза" : "Играть";
    }
    var known = lv.dur > 0, shown = linkShownTime(lv);
    var sk = ctl.querySelector(".tf-cardvid-seek");
    if (sk && !lv.dragging && known) sk.value = String(Math.round(Math.min(1, shown / lv.dur) * 1000));
    var tm = ctl.querySelector(".tf-cardvid-time");
    if (tm) {
      var tt = fmtTime(shown) + (known ? " / " + fmtTime(lv.dur) : "");
      if (tm.textContent !== tt) tm.textContent = tt;
    }
  }
  // «на весь экран»: на весь экран разворачивается слой плеера вместе с кнопками (как у видео из файла — сам кадр карточки)
  function linkToggleFs(lv) {
    var h = document.getElementById(LINK_HOST_ID);
    if (!h || lv.dead) return;
    if (fsElement() === h) { exitFs(); return; }
    var req = h.requestFullscreen || h.webkitRequestFullscreen;
    function fail() {
      nativeFsMode("");
      try { linkCmd(lv, "pauseVideo"); } catch (e0) {}
      try { deps.toast("Полный экран недоступен — открываю ссылку."); } catch (e1) {}
      try { if (deps.openLink) deps.openLink(linkWatchUrl(lv.vid, lv.list, lv.cur > 0 ? lv.cur : 0)); } catch (e2) {}
    }
    if (!req) { fail(); return; }
    nativeFsMode("landscape");
    try {
      var pr = req.call(h);
      if (pr && pr.catch) pr.catch(fail);
    } catch (e) { fail(); }
  }
  var linkFsBound = false;
  function bindLinkFs() {
    if (linkFsBound) return;
    linkFsBound = true;
    function onChange() {
      var lv = linkVid;
      if (!lv || lv.dead || !lv.ctl) return;
      var h = document.getElementById(LINK_HOST_ID), on = !!h && fsElement() === h;
      Array.prototype.forEach.call(lv.ctl.querySelectorAll('[data-act="fs"]'), function (fb) {
        fb.innerHTML = on ? SVG_FS_EXIT : SVG_FS; fb.title = on ? "Выйти из полного экрана" : "На весь экран";
      });
      if (h) { if (on) { h.style.clipPath = "none"; h.style.transform = "none"; h.style.borderRadius = "0"; } else lv.geo = ""; } // вышли — linkTrack снова ставит слой на рамку
      if (!on) nativeFsMode("");
      if (lv.showBar) lv.showBar();
    }
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
  }

  // место: сначала запись самой задачи (в т.ч. 0 = «с начала»), потом локальная, потом время из ссылки
  function linkPosGet(taskId, vid) {
    var v = null, m = posLoad()["v:" + vid];
    if (m && m[3]) return m[0]; // с временем записи: общее для устройств аккаунта
    try { if (taskId && deps.videoPosGet) v = deps.videoPosGet(taskId, vid); } catch (e) {}
    if (typeof v === "number" && isFinite(v) && v >= 0) return v;
    var l = posGet("v:" + vid);
    return l > 0 ? l : null;
  }
  function linkPosPersist(lv, final) {
    try {
      if (!lv || !lv.gotInfo || !(lv.cur >= 0) || !(lv.dur > 0)) return; // длина ещё не пришла — место не пишем (запись стёрлась бы)
      var d = lv.dur, done = lv.state === 0 || (isFinite(d) && d > 0 && lv.cur >= d - 5);
      var sec = (done || lv.cur < 2) ? 0 : Math.floor(lv.cur);
      posSaveRaw("v:" + lv.vid, sec, d);
      var now = Date.now();
      if (!final && lv.taskAt && now - lv.taskAt < 30000) return; // в задачу — не чаще раза в 30 с (каждая запись уходит в синхронизацию)
      if (sec === lv.taskVal || (sec === 0 && lv.taskVal == null)) return;
      lv.taskAt = now; lv.taskVal = sec;
      if (lv.taskId && deps.videoPosSave) deps.videoPosSave(lv.taskId, lv.vid, sec);
    } catch (e) {}
  }
  function linkIsland(lv, force) {
    if (lv.dead) return;
    islandReport(lv, { name: lv.name || "Видео по ссылке", source: "Задачи", tabKey: "", playing: !!lv.playing, pos: lv.cur, dur: lv.dur }, force);
  }
  // свежие данные плеера → полоса, остров, запись места
  function linkRefresh(lv) {
    if (lv.dead) return;
    var playing = lv.state === 1 || lv.state === 3; // 3 — буферизация, ролик «играет»
    var was = !!lv.playing;
    lv.playing = playing;
    if (playing || lv.state === 2) lv.everPlayed = true; // 2 — пауза: значит, уже играл
    if (playing && !was) lv.curAt = Date.now(); // отсчёт времени между сообщениями плеера идёт только пока играет
    try { linkPaint(lv); if (playing !== was && lv.showBar) lv.showBar(); } catch (e0) {}
    var now = Date.now();
    // пауза или конец дольше FREEZE_MS — плеер освобождается, в карточке остаётся стоп-кадр
    if (lv.state === 2 || lv.state === 0) {
      if (!lv.freezeT) lv.freezeT = setTimeout(function () {
        lv.freezeT = 0;
        if (lv.dead || linkVid !== lv || (lv.state !== 2 && lv.state !== 0)) return;
        if (!fsElement()) freezeLinkPlayer();
      }, FREEZE_MS);
    } else if (lv.freezeT) { clearTimeout(lv.freezeT); lv.freezeT = 0; }
    if (playing && !was) { activePlayer = lv; pauseAudios(null); linkIsland(lv, true); }
    else if (!playing && was) {
      if (activePlayer === lv) activePlayer = null;
      linkPosPersist(lv, true); posFlushSend();
      if (lv.state === 0) { try { islandEnd(lv); } catch (e1) {} } else linkIsland(lv, true);
    } else if (playing) {
      linkIsland(lv, false);
      if (!lv.posAt || now - lv.posAt > 3000) { lv.posAt = now; linkPosPersist(lv, false); }
    }
  }
  function linkApply(lv, info) {
    if (!info || typeof info !== "object") return;
    if (lv.resumeAt > 0 && (info.currentTime >= lv.resumeAt - 3 || Date.now() > lv.resumeUntil)) lv.resumeAt = 0;
    if (!lv.resumeAt && typeof info.currentTime === "number" && isFinite(info.currentTime)) { lv.cur = info.currentTime; lv.curAt = Date.now(); lv.gotInfo = true; }
    if (typeof info.duration === "number" && info.duration > 0) lv.dur = info.duration;
    if (typeof info.playerState === "number") lv.state = info.playerState;
    if (lv.state !== lv.loggedState) { lv.loggedState = lv.state; log("link state: " + lv.state + " at " + Math.floor(lv.cur || 0)); }
    if (info.videoData && info.videoData.title && lv.name !== String(info.videoData.title)) { lv.name = String(info.videoData.title); rememberLink(lv); }
    linkRefresh(lv);
  }
  // ролик нельзя встроить (владелец запретил, удалён…) — обычная ссылка
  function linkFailed(lv, code, why) {
    if (lv.dead) return;
    var url = linkWatchUrl(lv.vid, lv.list, lv.cur > 0 ? lv.cur : 0);
    log("ролик по ссылке не открылся во встроенном плеере: код " + code);
    closeLinkPlayer();
    try { deps.toast(why || "Этот ролик нельзя проиграть во встроенном плеере — открываю ссылку."); } catch (e) {}
    try { if (deps.openLink) deps.openLink(url); } catch (e2) {}
  }
  var linkMsgBound = false;
  function bindLinkMessages() {
    if (linkMsgBound) return;
    linkMsgBound = true;
    global.addEventListener("message", function (e) {
      var lv = linkVid;
      if (!lv || lv.dead || !lv.frame || e.source !== lv.frame.contentWindow) return;
      var d = e.data;
      if (typeof d === "string") { if (d.charAt(0) !== "{") return; try { d = JSON.parse(d); } catch (x) { return; } }
      if (!d || typeof d !== "object") return;
      lv.gotMsg = true;
      if (!lv.subscribed) { lv.subscribed = true; linkCmd(lv, "addEventListener", ["onStateChange"]); linkCmd(lv, "addEventListener", ["onError"]); }
      if (d.event === "onStateChange") { if (typeof d.info === "number") linkApply(lv, { playerState: d.info }); }
      else if (d.event === "initialDelivery" || d.event === "infoDelivery") linkApply(lv, d.info);
      else if (d.event === "onError") linkFailed(lv, d.info);
    });
  }

  // ---- рамка в карточке
  // слой сообщает столу, какой карточке он принадлежит: касания по видео стол считает касаниями по ней (перенос, щипок)
  function linkAnchor(lv) {
    var h = linkHost();
    h.__tfAnchor = lv.stage;
    if (lv.stage.closest("#deskTabRoot")) h.setAttribute("data-desk", "1"); else h.removeAttribute("data-desk");
  }
  function placeLinkStage(lv, card) {
    placeStage(card, lv.stage);
    lv.card = card;
    lv.view = lv.stage.querySelector(".tf-linkvid-view");
    linkAnchor(lv);
    clearTimeout(lv.lostT); lv.lostT = 0;
    sizeFrozen(lv.stage); // высота кадра — та же, что у стоп-кадра (по ширине новой карточки)
    linkStartTrack(lv);
  }
  // карточку перерисовали (или вернулись на вкладку), и в ней снова квадрат этого ролика — рамка возвращается, слой встаёт на место
  function tryRemountLinkPlayer(wrap) {
    var lv = linkVid;
    if (!lv || lv.dead || wrap.getAttribute("data-vid") !== lv.vid) return;
    if (lv.stage.isConnected && lv.card && lv.card.isConnected) return;
    var card = cardOfWrap(wrap);
    if (!card || directChild(card, "tf-cardvid")) return;
    if (lv.taskId && card.getAttribute("data-id") !== lv.taskId) return;
    placeLinkStage(lv, card);
  }

  function closeLinkPlayer() {
    var lv = linkVid;
    if (!lv) return;
    dropLinkPlayer();
    frozenForget("l", lv.vid, lv.taskId);
  }
  function rememberLink(lv) {
    var rec = { title: lv.name, ar: 16 / 9 };
    frozenPut("l", lv.vid, lv.taskId, rec);
  }
  function freezeLinkPlayer() {
    var lv = linkVid;
    if (!lv) return;
    rememberLink(lv);
    dropLinkPlayer();
    showFrozenAll("l", lv.vid);
  }
  function dropLinkPlayer() {
    var lv = linkVid;
    if (!lv) return;
    linkVid = null;
    lv.dead = true;
    clearTimeout(lv.freezeT);
    linkStopTrack(lv);
    clearTimeout(lv.lostT); clearInterval(lv.listenT); clearTimeout(lv.watchT1); clearTimeout(lv.watchT2);
    clearInterval(lv.tickT); clearTimeout(lv.idleT);
    try { if (lv.ro) lv.ro.disconnect(); } catch (e00) {}
    try { linkPosPersist(lv, true); posFlushSend(); } catch (e0) {}
    try { var fe0 = fsElement(); if (fe0 && (fe0 === lv.frame || fe0 === document.getElementById(LINK_HOST_ID))) { exitFs(); nativeFsMode(""); } } catch (e1) {}
    try { islandEnd(lv); } catch (e2) {}
    if (activePlayer === lv) activePlayer = null;
    try { lv.frame.src = "about:blank"; } catch (e3) {}
    var h = document.getElementById(LINK_HOST_ID);
    if (h) { h.innerHTML = ""; h.style.display = "none"; h.__tfAnchor = null; h.removeAttribute("data-desk"); }
    if (lv.stage.parentNode) lv.stage.parentNode.removeChild(lv.stage);
    if (lv.card) { try { lv.card.classList.remove("task-card-video"); } catch (e4) {} }
  }

  // ---- прогрев плеера (только Windows-клиент): первая загрузка плеера в WebView2 шла заметно дольше, чем на Android.
  // Скрытая рамка без autoplay заранее открывает соединения и кладёт файлы плеера в кэш; сама удаляется.
  var warmAt = 0, warmFrame = null, warmLinked = false;
  function warmLinkPlayer(vid) {
    try {
      if (!global.LifeTrackerWinSync || !vid || warmFrame || linkVid) return;
      if (global.navigator && global.navigator.onLine === false) return;
      if (warmAt && Date.now() - warmAt < 240000) return;
      warmAt = Date.now();
      if (!warmLinked) {
        warmLinked = true;
        ["https://www." + VBASE + ".com", "https://i.ytimg.com"].forEach(function (href) {
          var l = document.createElement("link");
          l.rel = "preconnect"; l.href = href;
          document.head.appendChild(l);
        });
      }
      var fr = document.createElement("iframe");
      fr.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      fr.setAttribute("aria-hidden", "true");
      fr.tabIndex = -1;
      fr.style.cssText = "position:fixed;left:-4000px;top:0;width:320px;height:180px;border:0;visibility:hidden";
      fr.src = "https://www." + VBASE + ".com/embed/" + encodeURIComponent(vid) + "?playsinline=1&rel=0";
      warmFrame = fr;
      document.body.appendChild(fr);
      setTimeout(function () { if (fr.parentNode) fr.parentNode.removeChild(fr); warmFrame = null; }, 12000);
    } catch (e) {}
  }

  function openLinkSquare(wrap) {
    var card = cardOfWrap(wrap);
    if (card) { openLinkPlayer(card, wrap); return; }
    // вне карточки задачи (форма календаря и т.п.) встроенного места нет — обычная ссылка
    try {
      if (deps.openLink) deps.openLink(linkWatchUrl(wrap.getAttribute("data-vid"), wrap.getAttribute("data-vid-list") || "", Number(wrap.getAttribute("data-vid-start")) || 0));
    } catch (e) {}
  }

  function openLinkPlayer(card, wrap) {
    var vid = wrap.getAttribute("data-vid"), list = wrap.getAttribute("data-vid-list") || "", start = Number(wrap.getAttribute("data-vid-start")) || 0;
    if (!vid) return;
    var taskId = card.getAttribute("data-id") || "";
    var cur = linkVid;
    if (cur && !cur.dead && cur.vid === vid && cur.taskId === taskId) { // этот ролик уже идёт: рамка просто возвращается в нажатую карточку
      if (!(cur.stage.isConnected && cur.card === card)) placeLinkStage(cur, card);
      return;
    }
    freezeLinkPlayer();
    freezeCardPlayer();
    closeViewer();
    if (activePlayer) activePlayer.pause();
    pauseAudios(null);
    var saved = linkPosGet(taskId, vid), from = saved != null ? saved : start;
    var stage = document.createElement("div");
    stage.className = "tf-cardvid tf-linkvid";
    stage.innerHTML = '<div class="tf-linkvid-view"></div>'; // пустая рамка в карточке: плеер и кнопки лежат в слое #tfLinkHost поверх неё
    var lv = {
      seq: ++linkSeq, vid: vid, list: list, taskId: taskId, stage: stage, view: stage.querySelector(".tf-linkvid-view"), frame: null, card: card,
      name: "", cur: from, dur: 0, state: -1, playing: false, gotInfo: false, gotMsg: false, dead: false, tracking: false,
      raf: 0, tm: 0, lostT: 0, listenT: 0, geo: "", posAt: 0, taskAt: 0, taskVal: (saved != null ? Math.floor(saved) : null), listenTries: 0, everPlayed: false, watchT1: 0, watchT2: 0,
      native: false, resumeAt: 0, resumeUntil: 0, dragging: false, curAt: 0, idleT: 0, tickT: 0, ro: null, ctl: null, showBar: null, covAt: 0, covered: false,
      pause: null, toggle: null, stop: null
    };
    lv.pause = function () { linkCmd(lv, "pauseVideo"); };
    lv.toggle = function () { linkCmd(lv, (lv.state === 1 || lv.state === 3) ? "pauseVideo" : "playVideo"); };
    lv.stop = closeLinkPlayer; // «Стоп» на острове — как «стоп» в рамке
    stopEvents(stage, ["mousedown", "touchstart", "touchmove", "pointerdown", "contextmenu", "dblclick"]);
    stage.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); }); // нажатия по кадру принимает слой с кнопками (он лежит поверх)
    var h = linkHost();
    h.innerHTML = "";
    h.style.display = "block";
    var fr = document.createElement("iframe");
    fr.setAttribute("allow", "autoplay; fullscreen; picture-in-picture; encrypted-media");
    fr.setAttribute("allowfullscreen", "");
    fr.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    fr.setAttribute("title", "Видео по ссылке");
    fr.style.cssText = "border:0;width:100%;height:100%;display:block;background:#000";
    lv.frame = fr;
    fr.addEventListener("load", function () { if (!lv.dead) linkListen(lv); });
    linkListenStart(lv);

    // кнопки поверх кадра — те же, что у видео из файла (.tf-cardvid-*): играть/пауза, перемотка, время, на весь экран, стоп
    var ctl = document.createElement("div");
    ctl.className = "tf-linkctl";
    ctl.innerHTML =
      '<span class="tf-cardvid-big">' + SVG_PLAY + '</span>' +
      '<span class="tf-cardvid-bar">' +
        '<button type="button" class="tf-cardvid-btn" data-act="toggle" data-p="0" title="Играть">' + SVG_PLAY + '</button>' +
        '<input type="range" class="tf-cardvid-seek" min="0" max="1000" step="1" value="0" title="Перемотка">' +
        '<span class="tf-cardvid-time">0:00</span>' +
        '<button type="button" class="tf-cardvid-btn tf-cardvid-skip" data-act="skip" title="Вперёд на 30 секунд">+30</button>' +
        '<button type="button" class="tf-cardvid-btn" data-act="quality" title="Качество">' + SVG_GEAR + '</button>' +
        '<button type="button" class="tf-cardvid-btn" data-act="fs" title="На весь экран">' + SVG_FS + '</button>' +
        '<button type="button" class="tf-cardvid-btn" data-act="stop" title="Стоп">' + SVG_STOP + '</button>' +
      '</span>' +
      // кнопки на время родного управления плеера (выбор качества)
      '<span class="tf-cardvid-bar tf-linkctl-native">' +
        '<button type="button" class="tf-cardvid-btn" data-act="ours" title="Готово">' + SVG_DONE + '</button>' +
        '<button type="button" class="tf-cardvid-btn" data-act="fs" title="На весь экран">' + SVG_FS + '</button>' +
        '<button type="button" class="tf-cardvid-btn" data-act="stop" title="Стоп">' + SVG_STOP + '</button>' +
      '</span>';
    lv.ctl = ctl;
    var seek = ctl.querySelector(".tf-cardvid-seek");
    // панель прячется через 2,6 с игры (на паузе висит), нажатие по кадру показывает её снова
    lv.showBar = function () {
      ctl.classList.remove("tfv-idle");
      clearTimeout(lv.idleT);
      if (lv.playing && !lv.dragging) {
        lv.idleT = setTimeout(function () { if (!lv.dead && lv.playing && !lv.dragging) ctl.classList.add("tfv-idle"); }, 2600);
      }
    };
    stopEvents(ctl, ["mousedown", "touchstart", "touchmove", "pointerdown", "contextmenu", "dblclick"]);
    ctl.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      var tg = e.target;
      if (tg && tg.closest && tg.closest(".tf-cardvid-seek")) { lv.showBar(); return; }
      var b = tg && tg.closest ? tg.closest("[data-act]") : null;
      var act = b ? b.getAttribute("data-act") : "";
      if (act === "stop") { closeLinkPlayer(); return; }
      if (act === "fs") { linkToggleFs(lv); lv.showBar(); return; }
      if (act === "quality") { linkQuality(lv); return; }
      if (act === "skip") { // +30 с
        if (lv.dur > 0) {
          var to = Math.min(lv.dur, linkShownTime(lv) + SKIP_SEC);
          lv.cur = to; lv.curAt = Date.now();
          linkCmd(lv, "seekTo", [to, true]);
          linkPaint(lv); linkIsland(lv, true);
        }
        lv.showBar(); return;
      }
      if (act === "ours") { ctl.classList.remove("tfv-native"); lv.showBar(); return; }
      lv.toggle(); lv.showBar(); // кнопка «играть/пауза» и нажатие по самому кадру
    });
    seek.addEventListener("input", function () {
      lv.dragging = true; lv.showBar();
      if (lv.dur > 0) {
        var s = seek.value / 1000 * lv.dur;
        lv.cur = s; lv.curAt = Date.now();
        linkPaint(lv);
        linkCmd(lv, "seekTo", [s, false]);
      }
    });
    ["change", "pointerup", "pointercancel", "touchend"].forEach(function (ev) {
      seek.addEventListener(ev, function () {
        if (!lv.dragging) return;
        lv.dragging = false;
        if (lv.dur > 0) { var s = seek.value / 1000 * lv.dur; lv.cur = s; lv.curAt = Date.now(); linkCmd(lv, "seekTo", [s, true]); }
        lv.showBar();
      });
    });
    lv.tickT = setInterval(function () { if (!lv.dead && lv.playing && !lv.dragging) linkPaint(lv); }, 500); // время и линия перемотки идут плавно между сообщениями плеера

    linkVid = lv;
    bindPosFlush();
    bindLinkFs();
    var old = directChild(card, "tf-cardvid");
    if (old) card.removeChild(old);
    placeStage(card, stage);
    linkAnchor(lv);
    sizeFrozen(stage); // та же высота, что у стоп-кадра: карточка не прыгает при заморозке и запуске
    if (global.ResizeObserver) { lv.ro = new global.ResizeObserver(function () { sizeFrozen(stage); }); lv.ro.observe(stage); }
    else setTimeout(function () { sizeFrozen(stage); }, 60);
    rememberLink(lv);
    linkPark(lv);
    fr.src = linkEmbedUrl(lv, from);
    h.appendChild(fr);
    h.appendChild(ctl);
    linkPaint(lv);
    linkStartTrack(lv);
    // Сторож: плеер, который молчит (отказ встраивания, нет сети) или не может стартовать, не должен оставлять карточку с одной обложкой.
    lv.watchT1 = setTimeout(function () {
      if (!lv.dead && !lv.gotMsg) linkFailed(lv, "нет ответа плеера", "Плеер не ответил — открываю ссылку.");
    }, 10000);
    lv.watchT2 = setTimeout(function () {
      if (!lv.dead && !lv.everPlayed) linkFailed(lv, "ролик не пошёл (состояние " + lv.state + ")", "Видео не запустилось во встроенном плеере — открываю ссылку.");
    }, 25000);
    log("link open: " + vid + " from=" + Math.floor(from));
  }


  var clicksBound = false;
  function bindClicks() {
    if (clicksBound) return;
    clicksBound = true;
    // навели мышь на квадрат ролика — прогреваем плеер до нажатия (Windows)
    document.addEventListener("pointerover", function (ev) {
      var hw = ev.target && ev.target.closest ? ev.target.closest(".task-link-wrap[data-vid]") : null;
      if (hw) warmLinkPlayer(hw.getAttribute("data-vid"));
    }, { capture: true, passive: true });
    document.addEventListener("click", function (ev) {
      var lw = ev.target && ev.target.closest ? ev.target.closest(".task-link-wrap[data-vid]") : null;
      if (lw) { ev.preventDefault(); ev.stopPropagation(); openLinkSquare(lw); return; } // ролик по ссылке
      var w = ev.target && ev.target.closest ? ev.target.closest(".task-file-wrap[data-file-id]") : null;
      if (!w) return;
      ev.preventDefault();
      ev.stopPropagation();
      var wid = w.getAttribute("data-file-id"), wnm = w.getAttribute("data-file-name") || "";
      if (isVoiceName(wnm)) { voiceSquareToggle(wid, wnm); return; }
      if (categoryOf(wnm) === "video") { // видео в карточке задачи играет прямо в карточке; вне карточки (форма календаря…) — окно просмотра
        var card = cardOfWrap(w);
        if (card) { openCardPlayer(card, wid, wnm); return; }
      }
      open(wid, wnm);
    }, true);
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && viewer) goBackOrClose();
    });
  }

  global.TaskFiles = {
    arrived: arrived,
    init: init,
    KIND_VIDEO: KIND_VIDEO,
    KIND_FILE: KIND_FILE,
    ID_RE: ID_RE,
    adapter: adapter,
    addFile: addFile,
    deleteForText: deleteForText,
    parseLine: parseLine,
    idsInText: idsInText,
    makeToken: makeToken,
    squareHtml: squareHtml,
    linkSquareHtml: linkSquareHtml,
    closeLinkPlayer: closeLinkPlayer,
    hydrate: hydrate,
    refresh: refresh,
    open: open,
    closeCardPlayer: closeCardPlayer,
    mountNote: mountNote,
    canRecord: canRecord,
    recordVoice: recordVoice,
    isVoiceName: isVoiceName,
    getFile: getFileById,
    hasFile: hasFile,
    isVideoName: function (name) { return categoryOf(name) === "video"; },
    TOKEN_SRC: "\u27e6([a-z0-9]{8,24})\\|([^\u27e6\u27e7\\n]*)\u27e7",
    isImageFile: isImageFile,
    categoryOf: categoryOf,
    kindOf: kindOf,
    safeName: safeName,
    // файлы для экспорта: [{name: «<id>__<имя>», blob: File | файл папки приложения, native?: {id, size}, crc?: число}] — без загрузки в память.
    // У файла из папки приложения есть `native` и (если оболочка его знает) `crc`: архив собирается с копированием файла прямо с диска.
    listForExport: function () {
      return listFiles().then(function (list) {
        return Promise.all(list.map(function (e) {
          return fileOfEntry(e).then(function (f) {
            var rec = { name: e.file, blob: f };
            if (e.where === "native") {
              rec.native = { id: e.id, size: f.size };
              var c = (typeof e.crc === "number" && e.crc >= 0) ? e.crc : nativeCrcOf(e.id);
              if (c !== null && c >= 0) rec.crc = c >>> 0;
            }
            return rec;
          }).catch(function () { return null; });
        }));
      }).then(function (arr) { return arr.filter(function (x) { return !!x; }); }).catch(function () { return []; });
    },
    // перенос файлов из OPFS в папку приложения (при старте в APK запускается сам); Promise<{running, total, moved, failed}>
    migrate: migrateToNative,
    migrationState: function () { return { running: migration.running, total: migration.total, moved: migration.moved, failed: migration.failed }; },
    applyState: applyState,
    resyncState: resyncState,
    resetState: resetState,
    noteLinkPos: noteLinkPos,
    // где лежат файлы: "native" (папка приложения) или "opfs" (браузер без оболочки)
    storage: function () { return nativeOn() ? "native" : "opfs"; },
    // файлы из архива экспорта (имя «<id>__<имя>»): добавляет недостающие и регистрирует для синхронизации; Resolve: сколько добавлено
    restoreFromEntries: function (entries) {
      var added = 0;
      return listFiles().then(function (list) {
        var have = {};
        list.forEach(function (e) { have[e.id] = true; });
        return entries.reduce(function (p, en) {
          return p.then(function () {
            var m = /^([a-z0-9]{8,24})__(.+)$/.exec(String(en.name || ""));
            if (!m || have[m[1]]) return null;
            return adapter(kindOf(m[2])).saveIncoming(m[1], m[2], en.data).then(function () {
              have[m[1]] = true; added++;
              try { if (deps.onAdded) deps.onAdded(kindOf(m[2]), m[1], safeName(m[2]), en.data.byteLength); } catch (e) {}
            }).catch(function (e) { log("restore: " + (e && e.message ? e.message : e)); });
          });
        }, Promise.resolve());
      }).then(function () { return added; }, function () { return added; });
    }
  };
})(window);
