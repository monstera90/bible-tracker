/* ===========================================================================
   mdeditor.js
   Версия: 33.0 (30.12) — getImageSize (чистка вложений в «Архиве», my.js 207.0). Откат: mdeditor.js 32.5.
   Версия: 32.5 (24.12) — «Аа» (книги, заметки): над ползунком кнопки «Ж» и «К» — весь текст зависимых экранов жирным и/или курсивом (localStorage `textStyle_v1`, классы `lt-bold`/`lt-italic` на <html>). Нужны my.js 203.2, components.css 29.7. Откат: mdeditor.js 32.4.
   Версия: 32.4 (24.12) — «Аа» в Windows-клиенте: общий размер шрифта (книги, заметки) до 80 px; задачи и остальные платформы — как раньше, до 47.5 px. Нужны my.js 203.1, components.css 29.6. Откат: mdeditor.js 32.3.
   Версия: 32.3 (23.12) — ползунок «Аа»: максимальный размер шрифта поднят с 27.5 до 47.5 px (`FONT_SIZE_MAX_STEP` 12 → 32). Откат: mdeditor.js 32.2.
   Версия: 32.2 (21.12)
   Версия: 32.0 (14.12) — структурная правка: задача в заметке — настоящая задача. Строка «- [ ] текст {{task:id}}» привязана к записи задачи: невыполненная появляется во «Входящих» (оттуда её переносят на любую вкладку), выполненная остаётся в заметке карточкой «как в Архиве» и лежит в Архиве (одна и та же запись; вытеснение из показа Архива на заметку не влияет; отметить невыполненной — снова во «Входящих»). В режиме «без кода» строка целиком заменяется настоящей карточкой задачи с полным набором кнопок (`NoteTaskCardWidget`, рисует my.js 195.0 `deps.noteTasks.mount`). Новые функции: `reconcileNoteTasks` (сверка строки с записью: кто менялся с прошлой сверки, тот и побеждает, запись главнее; неотмеченная строка без метки получает запись во «Входящих»; удалённая невыполненная задача убирает свою строку; выполненная строка остаётся, даже если запись удалена), `mountNoteTaskCard`, `scheduleNoteTaskRefresh`. «+ → Задача» создаёт запись сразу и открывает правку в карточке. Старые кнопки «✓ в архив»/«→ перенести» (`TaskActionsWidget`) не рисуются, если my.js передал `deps.noteTasks`. Нужны my.js 195.0 и components.css 28.11. Откат: mdeditor.js 31.2.
   Версия: 31.2 (14.12) — после перемещения заметки в другую папку (`moveNoteToFolder`) список остаётся на том же месте: прокрутка запоминается перед перерисовкой и возвращается после (раньше список бросало в начало). Откат: mdeditor.js 31.1.
   Версия: 31.1 (14.12) — задачи «- [ ] текст» в заметке выглядят как карточка задачи на вкладках задач (стили — components.css 28.10): рамка, скругление, пергамент, цветная полоса слева, нижний ряд круглых кнопок; кнопки лежат в `.task-actions-l`. Откат: mdeditor.js 31.0.
   Версия: 31.0 (14.12) — структурная правка: в списке скрепки новый пункт «Задача» (`addNoteTaskAtCursor`): на место курсора ложится отдельная строка «- [ ] » (выделенный текст становится текстом задачи); в режиме «без кода» она сразу рисуется задачей с кнопками. Откат: mdeditor.js 30.2.
   Версия: 30.2 (14.12) — баг: у задач «- [ ] текст» в режиме «без кода» не показывались кнопки (причина — в components.css 28.9: общий `.task-actions` абсолютно позиционирован и уносил группу кнопок за пределы строки). Добавлена кнопка «Копировать» (`cm-md-task-copy-btn`, через `LTCopyText`), она теперь есть и у отмеченной задачи «[x]»; «В архив»/«Перенести» — только у неотмеченной. Нужен components.css 28.9. Откат: mdeditor.js 30.1.
   Версия: 30.1 (14.12) — «Заметки-карточки»: в меню долгого нажатия карточки заметки новая кнопка со стрелкой вправо (`.mdeditor-notemove-btn`, `openNoteMovePicker`): плашка-список всех папок, включая вложенные и пустые (корень — первым пунктом, текущая папка залита цветом), выбор переносит заметку (`moveNoteToFolder` — смена `path` записи). Откат: mdeditor.js 30.0.
   Версия: 30.0 (14.12) — структурная правка: в списке скрепки новый пункт «Голосовая запись» (`addNoteVoiceAtCursor`): запись ложится вложением на место курсора; если заметку за время записи закрыли — дописывается в её конец. Звук в заметке играет плеером; крестик по удержанию убирает запись из текста и стирает файл (`removeNoteAttachment`). Нужен taskfiles.js 3.0. Откат: mdeditor.js 29.3.
   Версия: 29.3 (14.12) — кнопка «+» на экранах «Заметки-карточки» и «Список моих заметок» (`renderListScreen`) больше не создаёт заметку сразу: нажатие раскрывает плашку с пунктами «Заметка» и «Папка» (`mdNotesAddMenu`, тот же вид, что у меню воронки и PDF). «Заметка» — прежний диалог имени (`openNewNoteDialog`), «Папка» — такой же диалог для имени папки (`openNewFolderDialog` → `createFolderInPath`). Пустая папка хранится в `LTNoteCards` (my.js 191.1: `addFolder`/`listFolders`/`removeFolders`) и добавляется в дерево в `buildTreeFromNotes`; при удалении папки её запись убирается. Нужен my.js 191.1. Откат: mdeditor.js 29.2.
   Версия: 29.2 (11.12) — адаптер картинок (`saveIncoming`) после сохранения принятой картинки зовёт `window.__retryTaskImageHydration(имя)`: картинка в задаче/комментарии, пришедшая по Wi-Fi, заменяет заглушку-скрепку сразу (раньше это делал только облачный путь). Нужен my.js 187.8. Откат: mdeditor.js 29.1.
   Версия: 29.1 (10.12) — кнопки «+» и скрепка в нижнем ряду заметок объединены в одну: пиктограмма скрепки, по нажатию список «Файл» / «Таймер» (`mdEditorImageBtn` + `mdEditorPlusMenu`, выбор файла — `pickNoteFile`). Кнопки `mdEditorPlusBtn` больше нет. Откат: mdeditor.js 29.0.
   Версия: 29.0 (09.12) — структурная правка: в заметки можно прикреплять видео и любые другие файлы (taskfiles.js 1.1, то же хранилище и те же пиктограммы, что у задач). Скрепка в нижнем ряду теперь принимает любой файл: картинка идёт прежним путём (`![[имя]]`), всё остальное — `insertFileAtCursor`: файл сохраняется через `TaskFiles.addFile`, в текст на место курсора ложится запись «⟦id|имя⟧» отдельной строкой. В режиме «без кода» запись — виджет `NoteFileWidget` (`TaskFiles.mountNote`): у видео простой плеер (играть/пауза и линия перемотки), у остальных файлов карточка с пиктограммой и именем; нажатие открывает файл встроенными средствами, а если их нет — системный выбор программы. Строка из одних вложений получает `cm-md-file-line` (как у картинки), абзац после неё — красную строку. Удаление заметки стирает и её файлы (`TaskFiles.deleteForText`, если на них нет других ссылок); новая `getAllNoteTexts` отдаёт тексты заметок taskfiles.js. Нужны taskfiles.js 1.1, my.js 183.0, components.css. Откат: mdeditor.js 28.1.
   Версия: 28.1 (08.12) — отметка «новая заметка» (`recordNoteCreated`) теперь получает id заметки (все пять мест создания): экран «Сегодня» по нему прячет отметку удалённой заметки и показывает новое имя после переименования (my.js 182.1). Откат: mdeditor.js 28.0.
   Версия: 28.0 (08.12)
   Версия: 27.3 (02.12) — скрепка «Вставить картинку» в заметках возвращена в нижний ряд (правка 27.2 отменена: скрепка перенесена в карточку задачи, my.js 162.4). Откат: mdeditor.js 27.2.
   Версия: 27.1 (01.12) — `ctxSelectAll`: выделить весь текст открытой заметки (круговое меню, ctxmenu.js 2.4). Откат: mdeditor.js 27.0.
   Версия: 27.0 (30.11)
   Версия: 26.0 (29.11) — структурная правка: вкладки заметок («Мои заметки», «Закладки», «Забытые») открываются и работают БЕЗ настроенной синхронизации — локально, только на этом устройстве (раньше без `syncId` показывался экран «настройте синхронизацию»). `initNotesModule` и старт модуля всегда грузят IndexedDB-кэш (`preloadNotesCache`); облачные push/pull без `syncId` и раньше молча пропускались. Метка `mdNotesOwner_v1` (localStorage, `ensureNotesOwner`): «local» — заметки созданы без синхронизации, «acc» — принадлежат аккаунту (в т.ч. у отключённого устройства). Новое `MdEditor.onSyncEnabled()` (my.js, handleCreateCode): после создания кода все локальные заметки заново ставятся в очередь и уходят в облако (dirty-флаги движка живут только в памяти). `resetLocalNotesForAccountSwitch` при метке «local» ничего не стирает: заметки отправляются в подключаемый аккаунт и сливаются с его заметками; при «acc» — обнуляет, как раньше (чужие заметки в новый аккаунт не утекают). `renderSetupScreen` теперь только «Загрузка…». Откат: mdeditor.js 25.14, my.js 156.2.
   Версия: 25.14 (23.11) — «Заметки-карточки», фильтр по цвету теперь работает по ВСЕМ заметкам, а не только по текущей папке: в списке цветов — цвета всех заметок (кроме лежащих в скрытых папках на «.»), а выбранный цвет показывает в одной общей выдаче все заметки этого цвета из любых папок; папок в такой выдаче нет (`allNoteFiles`). Заголовок выдачи — «Заметки-карточки»; PDF печатает ту же выдачу. Откат: mdeditor.js 25.13.
   Версия: 25.13 (21.11) — размер шрифта задач отдельный: `taskFontSizeStep`/`applyTaskFontSize`/`getTaskFontSizeStep`/`setTaskFontSizeStep` (ключ IndexedDB `taskFontSizeStep`, переменная `--task-font-size`); `bindFontSizeBar` принимает getStep. Откат: mdeditor.js 25.12.
   Версия: 25.12 (21.11) — только комментарии: карточка «Сегодня» теперь «Мой дневник» (itemcards.js 49.6). Код не менялся.
   Версия: 25.11 (21.11) — из нижнего ряда открытой заметки убрана кнопка «Копировать» (`#mdEditorCopyBtn`, её обработчик и строка в окне подсказки): копирование есть в круговом контекстном меню (ctxmenu.js). Откат: mdeditor.js 25.10.
   Версия: 25.10 (21.11) — «Заметки-карточки»: кнопка «PDF» в нижнем ряду (`#mdNotesPdfBtn`, самая левая; на Android 5 её нет, как и во вкладке «QR-коды») и меню «Большие (4) / Средние (12) / Маленькие (24) на лист» — `exportNotesPdf`: лист с QR-кодами заметок `lt://v1/note/<id>` и названием под каждым (тот же писатель листов `CardPdf` из cardpdf.js, что и у карточек «QR-кодов»). Печатаются заметки, которые сейчас показаны на экране: текущая папка и выбранный цвет фильтра (папки и заметки с id, который не принимает сканер, пропускаются). Заметки никуда не переносятся. Откат: mdeditor.js 25.9.
   Версия: 25.9 (21.11) — карточки-заметки: одно нажатие открывает заметку (после 400 мс), два подряд убирают её из всех виджетов (`noteCardTap`, `LTNoteCards.dropFromWidgets`). Откат: mdeditor.js 25.8.
   Версия: 25.8 (19.11) — «Заметки-карточки»: кнопка-воронка в нижнем ряду (`#mdNotesFilterBtn`, значок тот же, что у воронки вкладки «QR-коды»; сразу слева от кнопки режима) — фильтр заметок по цвету карточки: список раскрывается над кнопкой и показывает только те цвета, которые реально выбраны у заметок текущей папки (`LTNoteCards.getColor`), плюс «Все цвета»; выбранный цвет оставляет в списке только заметки этого цвета (папки остаются), кнопка при этом нажата. Выбор живёт до перезагрузки (`noteColorFilter`); если цвета в этой папке уже нет — фильтр не действует. Откат: mdeditor.js 25.7.
   Версия: 25.7 (19.11) — только комментарии: «режим чтения» в пояснениях к кнопкам справа от «домика» заменён на «полноэкранный режим» (режима чтения в приложении нет; класс окна `reading-mode-active` — историческое имя, его ставит только полноэкранный режим). Код не менялся.
   Версия: 25.6 (19.11) — класс `fab-row-ext` на нижнем ряду, где есть кнопка справа от «домика» (в полноэкранном режиме ряд сдвигается на её ширину, modals.css 22.5). Откат: mdeditor.js 25.5.
   Версия: 25.5 (19.11) — в нижнем ряду списка заметок (оба режима) слева от «домика» кнопка полноэкранного режима (`#mdNotesFullscreenBtn`, `window.LTFullscreen` из my.js). Откат: mdeditor.js 25.4.
   Версия: 25.4 (18.11) — экран «Карточка заметки» (`openNoteCardForm`): над палитрой цвета выбор времени суток приоритета заметки — «Не выбрано», «Утро», «Обед», «Вечер», «Все время» (`timeChipsHtml`, `LTNoteCards.getTime/setTime/timeOptions`); выбор сохраняется сразу. Откат: mdeditor.js 25.3.
   Версия: 25.3 (18.11) — «Заметки-карточки»: долгое удержание заметки показывает четыре кнопки (2×2): «Показывать в виджете» (`LTNoteCards.pickWidget` — выбор виджета, как у книг-карточек), «Настройки карточки» (экран `openNoteCardForm` с палитрой цвета — той же, что у карточек QR, через `LTNoteCards.paletteHtml`), закладка и удаление. Цвет заметки (`LTNoteCards.getColor/setColor`, хранится в облаке) красит карточку (`--note-bg`/`--note-shade`) и её лицо в виджете. `isNotesReady` — для виджетов. Откат: mdeditor.js 25.2.
   Версия: 25.2 (18.11)
   Версия: 25.1 (17.11)
   Версия: 25.1 (17.11) — заголовок корня списка заметок — название режима: «Список моих заметок» / «Заметки-карточки» (в папке — имя папки). Откат: mdeditor.js 25.0.
   Версия: 25.0 (17.11) — структурная правка: у списка заметок два режима — «Список моих заметок» (как был) и «Заметки-карточки» (карточки как у вкладки QR-кодов, цвет и выступ как у виджета; пиктограмма заметки/папки + название). Кнопка режима `mdNotesViewModeBtn` стоит слева от «+» и показывает режим, В КОТОРЫЙ переключит клик; в режиме карточек слева от неё кнопка размера `mdNotesSizeBtn` (ползунок 0,7–2, `mdNotesSizeBar`). Выбор и масштаб — localStorage (`mdNotesViewMode_v1`, `mdNotesCardsSize_v1`). Откат: mdeditor.js 24.1.
   Версия: 24.1 (15.11) — белый экран после ухода в другое приложение и возврата: `flushPendingSyncNow` (my.js) при сворачивании звал `flushPendingMdEditorEdit`, а та уничтожала CodeMirror (`destroyEditor`, cmView = null) при том, что экран заметки оставался на месте; возврат целиком зависел от перемонтирования по таймерам, а `rememberScrollBeforeHide` в `onAppPause` не видел редактора (editorIsShown требует cmView). Новая `flushOnAppPause` только сохраняет и отправляет правки, редактор не трогает; экспорт `MdEditor.flushOnAppPause`. Откат: mdeditor.js 24.0.
   Версия: 17.1 (28.10) — «Сегодня»: `createDatedNote` запоминает созданную заметку как последнюю открытую (`persistDocStateNow`), `resumeLastNoteOrShowList` не перебивает заметку, открытую за время чтения `lastNote` (вместо заметки 28.10 открывалась вчерашняя 27.10).
   Версия: 17.0 (27.10) — структурная правка: комментарий дня «Карты дней года» хранится в заметке этого дня (имя `дд.мм.гггг`, папка `notes`): публичные `getDayNote`/`getDayNoteId`/`setDayNote`/`importDayNote`/`getDayNotesByDay` (+ `dayNoteRec`, `replaceNoteBody`, `noteBodyOnly`). Удаление заметки = удаление комментария. Откат: mdeditor.js 16.1.
   Версия: 16.1 (27.10) — `bindNoteHoldMarker`: в режиме кода (`codeMode`) удержание/протяжка не подчёркивает и не оборачивает слова в «==».
   Версия: 16.0 (26.10) — структурная правка: публичная `getBookmarkedNotes()` (заметки со вкладки «Закладки» — [{id, name}]; нужна выбору «Открыть закладку» в «Комбинированном», itemcards.js 28.0). Откат: mdeditor.js 15.0.
   Версия: 15.0 (21.10) — структурная правка: `prepareImageFile` (+ `loadImageForRecompress`/`canvasToBlob`/`readFileBytes`, константы `IMG_RECOMPRESS_*`) — пережатие картинок задач без видимой потери (длинная сторона до 2560px, JPEG 0,92, PNG с прозрачностью остаётся PNG, малые файлы не трогаются); экспорт `MdEditor.prepareImageFile`. Откат: mdeditor.js 14.0.
   Версия: 14.0 (21.10) — структурная правка: кнопка QR в нижнем ряду редактора (`mdEditorQrBtn`, плашка `#mdEditorQrPlaque` над рядом): первое нажатие переносит заметку в папку `cards-notes` (папку создаёт сама) и показывает QR `lt://v1/note/<id заметки>`, повторное — показывает/прячет код; новые `noteQrText`/`noteHasQr`/`qrFolderName`/`moveNoteToQrFolder`/`toggleNoteQr`/`openNoteByQr` (публично). Скрытые заметки-карточки УБРАНЫ: `CARD_NOTES_PATH`, `isCardNoteRec` (осталась `isCardMetaRec` — только записи самих карточек), `cardNoteHomeHook`, `createCardNote`/`renameCardNote`/`deleteCardNote`/`openCardNote`/`closeCardNote`; прежние скрытые заметки один раз переносятся в `cards-notes` (`migrateLegacyCardNotes`). `renderListScreen` берёт свежий узел папки после перестройки дерева. Откат: mdeditor.js 13.1.
   Версия: 13.1 (20.10) — `createDatedNote`: если заметка с сегодняшней датой в имени уже есть, она открывается на редактирование, новая не создаётся.
   Версия: 13.0 (20.10) — структурная правка: `createDatedNote` (+ `datedNoteFolderName`) — обычная заметка блокнота с сегодняшней датой в имени (`дд.мм.гггг`, при совпадении — « (2)»…) в папке `notes` в корне (регистр существующей папки сохраняется; нет папки — создаётся самим путём заметки), сразу открывается на редактирование; зовёт itemcards.js при скане карточки «Заметка с датой». В публичном API. Откат: mdeditor.js 12.0.
   Версия: 12.0 (17.10) — структурная правка: синхронизация записей карточек вкладки 9 (вариант А ТЗ, 12.4): каждая карточка — ещё одна скрытая запись `notesMap` (`CARD_META_PATH`, id `cm<id карточки>`, имя `card:<id>`, текст — JSON карточки); API `cardMetaStatus`/`cardMetaPull`/`cardMetaAll`/`cardMetaSave`/`cardMetaRemove`/`setCardMetaListener`; такие записи скрыты везде, где скрыты заметки-карточки, не попадают в индекс имён, экспорт .zip/notesIndex и в «замену всех заметок» при импорте (туда же теперь не попадают и тела заметок-карточек). Откат: mdeditor.js 11.0.
   Версия: 11.0 (16.10) — структурная правка: заметки-карточки вкладки 9 («Карточки предметов», itemcards.js): скрытый путь `CARD_NOTES_PATH` (не показываются в списке, поиске, «забытых»), `createCardNote`/`renameCardNote`/`deleteCardNote`/`openCardNote`/`closeCardNote`, домик редактора такой заметки возвращает к сетке карточек (`cardNoteHomeHook`). Откат: mdeditor.js 10.1.
   Версия: 10.1 (16.10) — возврат в заметку после сворачивания: `currentScrollPercent` возвращает null, пока область не имеет геометрии (приложение свёрнуто — `visibilitychange`/`pagehide` приходят уже после скрытия WebView), `flushDocStateNow` в этом случае не затирает сохранённый процент прокрутки нулём (раньше запоминалось «начало заметки»); `rememberScrollBeforeHide` не затирает ранее запомненную прокрутку, если измерить её сейчас нельзя; касание экрана сбрасывает запомненную прокрутку.
   Версия: 10.0 (14.10) — «Аа»: вместо кнопок «+»/«−» ползунок размера шрифта (стиль ползунка размера значков задач): новые `setFontSizeStep(step)` (абсолютный шаг, сохраняется как раньше) и `bindFontSizeBar(popup, bar, applyStep)` (общая привязка ползунка `.fontsize-bar` для заметки, задач и ридера книг; в `MdEditor` отдаются `setFontSizeStep`/`bindFontSizeBar`); в попапе «Аа» заметки осталась кнопка переносов слов, ползунок — `#mdEditorFontSizeBar` после ряда кнопок. Откат: mdeditor.js 9.0.
   Версия: 9.0 (14.10) — маркер по удержанию в режиме чтения: `bindNoteHoldMarker(view)` (слово подсвечивается, протяжка растягивает, при отпускании оборачивается в «==»), движок жеста — `window.LTHold` из my.js; откат — mdeditor.js 8.0.
   Версия: 8.0 (12.10) — кнопка «Копировать» `#mdEditorCopyBtn` (`COPY_ICON_SVG`) в нижнем ряду заметки слева от маркера, копирует выделение CodeMirror через `window.LTCopyText` (my.js).
   Версия: 7.6 (11.10) — в возвращаемом объекте `onAppPause`/`onAppResume` (сворачивание/возврат из APK без visibilitychange); при возврате без запомненной прокрутки область возвращается к строке с кареткой, а не в начало.
   Версия: 7.5 (11.10) — `replaceAllNotesFromEntries` (импорт категории «Заметки») больше не снимает закладки заметок: раньше каждая закладка заменялась записью {c:false} с текущим временем — она затирала закладки из импортируемого архива и уходила в облако (закладки исчезали на всех устройствах); теперь после замены набор перечитывается из state.
   Версия: 7.4 (08.10) — картинки удаляются вместе с владельцем, автоматической «корзины сирот» больше нет: `maybeRunImageCleanup` ничего не делает (её раньше дёргали старт, сверка заметок и `retryImageCleanup`), новая `deleteImagesOfText(text, excludeNoteId)` стирает картинки `![[имя]]` из текста удалённой задачи/комментария/заметки (если на них нет других ссылок), `deleteNoteRecord(id, withImages)` зовёт её при удалении заметки из списка и папки. Причина: чистка судила по неполному снимку данных и ставила в облаке метку удаления, которая стирала картинку на всех устройствах.
   Версия: 7.3 (03.10) — экран закладок: под основной закладкой книги кнопка «Восстановить предыдущее место, где была закладка» (появляется, если закладка перескочила на 2+ главы; `it.canRestorePrev` из my.js, dep `restoreBookPrevMain`); кнопка стоит внутри строки перед разделителем, зазор до него 2px. Функции не менялись.
   Версия: 7.2 (30.09) — в нижнем ряду редактора добавлена кнопка полноэкранного режима (`#mdEditorFullscreenBtn`, `.fullscreen-mode-btn`, миниатюра смартфона) сразу слева от «домика»; режим чтения — следующая, только тап (удержания больше нет); строка про полноэкранный режим в инструкции заметок; dep `handleFullscreenBtnTap`.
   Версия: 7.1 (30.09) — кнопка режима чтения (`#mdEditorReadingBtn`) в ряду редактора переставлена: теперь сразу слева от «домика» (была после «Скачать .md»).
   Версия: 7.0 (30.09) — структурная правка (ТЗ пользователя от 30.09): попап «Ж» убран — в ряду кнопок редактора четыре отдельные кнопки Ж/К/П/Ч (`#mdEditorFmtBoldBtn`/`…ItalicBtn`/`…UnderlineBtn`/`…StrikeBtn`), `formatPanelOpen`, `#mdEditorFormatWrap/-Popup/-Btn` удалены; в инструкции «Форматирование заметок» — про четыре кнопки и свайп по ряду (сам ползунок ряда — `initFabRowSlider` в my.js).
   Версия: 6.7 (29.09) — вкладка «Закладки» (`renderBookmarksList`): два отдельных списка с подписями «Закладки в заметках» и «Закладки в книгах» (пустой список скрыт), вместо одного смешанного.
   Версия: 6.6 (28.09) — ПЕРЕНОСЫ СЛОВ (ТЗ пользователя от 28.09): в попап «Аа» заметки добавлена
   кнопка `#mdEditorHyphensBtn` (класс `hyphens-btn` — клик и иконку ведёт my.js, см. раздел
   «ПЕРЕНОСЫ СЛОВ» там); в экспорт MdEditor — `captureScrollAnchor()`: запоминает позицию
   документа у верхнего края области (CodeMirror posAtCoords/coordsAtPos) и отдаёт
   `{restore}` — my.js зовёт после переключения переносов, чтобы текст не «уезжал».
   Версия: 6.5 (23.09) — TASK_UNIFIED_SYNC.md, шаг 5, находка 3 (верификация,
   23.09): новая resetLocalNotesForAccountSwitch() (экспорт MdEditor.*) —
   закрывает открытую заметку, binding.destroy(), notesMap.clear(),
   немедленный flushNotesCacheNow() (notesCache_v1 не остаётся с заметками
   прошлого аккаунта даже при перезагрузке посреди процесса), сброс
   nameIndex/дерева, binding пересоздаётся (createNotesBindingInstance),
   сразу binding.pullNow(). Вызывается ЕДИНСТВЕННО из my.js joinWithCode —
   см. my.js. Создание binding вынесено в createNotesBindingInstance(), чтобы
   пересоздавать его с теми же опциями.
   Версия: 6.4 (21.09) — если все 4 попытки загрузить codemirror_bundle.js и запасной
   esm.sh тоже не сработали, текст ошибки теперь называет реальную причину вместо
   голого «не удалось загрузить»: ответ сервера (HTTP-код и content-type), лежит ли
   файл в кэше приложения, управляет ли страницей service worker, есть ли сеть у
   браузера (cmDiagnose). Ничего в самой загрузке (loadCMLocal, retry-цепочка) не
   менялось — диагностика собирается только один раз, перед показом ошибки.
   Версия: 6.3 (21.09) — загрузка CodeMirror после обновления приложения больше не
   требует ручных действий: loadCM делает до 4 попыток загрузить локальный
   codemirror_bundle.js (обычный import(), затем чтение файла через fetch/Cache Storage
   и import() из blob: — повторный import() того же адреса после сбоя браузер может не
   повторять), а если и это не вышло — mountEditor сам повторяет загрузку в фоне
   (событие online, смена service worker, возврат в приложение, таймер) и собирает
   редактор без перезапуска. Функции добавлены: cmDelay, cmValidate, cmReadBundleText,
   cmImportViaBlob, loadCMLocal, scheduleEditorAutoRetry.
   Версия: 6.2 (21.09) — CodeMirror 6 теперь берётся из ЛОКАЛЬНОГО файла проекта
   codemirror_bundle.js (state+view+commands в одном бандле, лежит рядом с
   index.html и входит в ASSETS sw.js), а не с esm.sh при каждом запуске —
   редактор работает без интернета. esm.sh остаётся запасным путём только на
   случай, если локального файла в проекте ещё нет. Бандл собран один раз в
   Termux (esbuild). Функций не добавилось/не убавилось.
   Версия: 6.1 (20.09) — ТЗ пользователя от 20.09: на вкладке «Закладки» у книжных
   закладок кнопка-карандаш «Редактировать» (openBookmarkRenameDialog,
   deps.renameBookMarginBookmark) — ручное имя закладки.
   Версия: 6.0 (20.09) — структурная правка: белый экран после сворачивания
   (п.2 ТЗ от 20.09) теперь сохраняет ТОЧНОЕ положение экрана — прокрутка
   запоминается в пикселях в момент сворачивания (rememberScrollBeforeHide,
   scrollBeforeHide) и возвращается на возврате и после перемонтирования
   (applyScrollTop, restoreScrollAfterMount); пинок перерисовки больше не
   прячет редактор через display:none (это могло сбросить прокрутку) — теперь
   visibility; в лог отладки пишется прокрутка до/после. Не трогаем прокрутку,
   если пользователь уже коснулся экрана.
   Версия: 5.0 (20.09) — структурная правка (ТЗ пользователя от 20.09, пять
   пунктов по заметкам/режиму чтения): (1) размер шрифта «Аа» теперь СВОЙ у
   режима чтения и свой у обычного режима (fontSizeStep / fontSizeStepReading,
   getActiveFontSizeStep; ключи IndexedDB fontSizeStep / fontSizeStepReading);
   при входе/выходе из режима чтения my.js зовёт MdEditor.applyFontSize() —
   шрифт сразу возвращается к тому, что был для этого режима; (2) белый экран
   после сворачивания приложения с открытой заметкой — на возврат
   (visibilitychange/pageshow) scheduleEditorRepairAfterResume перерисовывает
   область и перемонтирует редактор (remountEditorInPlace) — то же, что
   происходит при уходе на другую вкладку и возврате; (3) кнопка «i» в нижнем
   ряду заметки — экран-инструкция по форматированию (openNoteInfoScreen/
   closeNoteInfoScreen/renderNoteInfoScreen, флаг noteInfoOpen; deps
   INFO_ICON_SVG); (4) ссылки [[ ]] в шапке заметки — по левому краю
   (components.css, .mdeditor-links-row); (5) подъём текста над клавиатурой в
   заметке — в my.js (initTaskKeyboardLift), здесь ничего не менялось.
   Версия: 4.0 (19.09) — TASK_UNIFIED_SYNC.md, шаг 5.2: облачная синхронизация
   заметок переведена на общий sync-engine (см. syncengine.js/
   syncengine_notescrypto.js/syncengine_notesbinding.js, шаги 1 и 5.1).
   Убраны markNoteDirty/dirtyNoteIds/scheduleNotesCloudPush/pushDirtyNotes/
   syncNotesFromCloud и их таймеры — их место заняла единая точка мутации
   binding.save/remove (см. "Sync-engine заметок" ниже) и binding.pushNow/
   syncNow/retryPushOnReconnect. Формат данных в облаке, notesMap, IndexedDB-
   кэш (notesCache_v1) НЕ изменились — меняется только "труба". Решения
   пользователя из шага 5.2: (1) reconcile — выключен (ровно старое
   поведение); (2) удаление тела заметки — одним PATCH со значением null
   вместо отдельного DELETE (см. syncengine_notesbinding.js 1.1). my.js не
   тронут — deps (fetchCloudPath/patchCloud/deleteCloudPath/getSyncId/
   notesPushDebounceMs/notesRetryDelays) там уже были ровно те, что нужны
   binding'у. getNotesCryptoKey/encryptNotePayload/decryptNotePayload (и их
   b64FromBuf/bufFromB64) больше НЕ вызываются — шифрование теперь внутри
   binding'а через syncengine_notescrypto.js; функции оставлены как мёртвый
   код осознанно (уборка — шаг 14 общего ТЗ), не трогать формат — старые
   офлайн-клиенты по-прежнему могут на них ссылаться до перезагрузки.
   Версия: 3.3 (19.09) — confirmDeleteNote/confirmDeleteFolder/
   showOverwriteConfirmDialog/showImagesFirstConnectWarning переведены с
   карточки .mdeditor-cleanup-overlay/-card на единую плашку-подтверждение
   my.js (window.AppConfirmBar.open/close) — та же плашка теперь и у
   удаления задачи в my.js. Сигнатуры функций не изменились (Promise/
   callback — как раньше).
   Версия: 3.2 (19.09) — режим «оффлайн» (ТЗ пользователя от 19.09, галочка
   «Использовать приложение в оффлайн режиме» в my.js): isOnline() теперь берёт
   deps.isNetworkAvailable (navigator.onLine && !режим оффлайн), поэтому облачный
   цикл заметок (pushDirtyNotes/syncNotesFromCloud) молча пропускается; loadCM
   сбрасывает закэшированный неудачный import(), чтобы после снятия галочки
   CodeMirror можно было загрузить без перезагрузки страницы.
   Версия: 3.1 (19.09) — кнопка режима чтения в нижнем ряду редактора заметки
   (между "Скачать .md" и "Ж"); deps: toggleReadingMode, applyReadingModeVisual.
   Версия: 3.0 (18.09)
   Вкладка "Мои заметки" (первая боковая вкладка второго набора,
   settingsTabSet2Btn1 / "set2s_1") — работа с .md заметками в стиле
   Obsidian. Вынесена в отдельный файл по тому же образцу, что и
   Workbooks/JwlMerge/EpubSplit/ImgResize (см. my.js).

   Коротко о принципе редактора (подробности — в исходном ТЗ):
   один и тот же документ показывается в двух режимах ("без кода" и "с
   кодом") БЕЗ переключения между textarea и HTML-рендером — это одно и то
   же поле CodeMirror 6, режим "без кода" просто включает decorations,
   которые визуально скрывают служебные символы разметки (**, [[, ]], ==,
   #, >) и стилизуют содержимое, не трогая сам текст документа. Именно поэтому
   при переключении режима нет "скачков" — позиция курсора и видимая
   область не пересчитываются, потому что документ не меняется, меняется
   только его декорирование.

   Decorations всегда считаются от содержимого документа, а не от того, где
   сейчас стоит курсор (в отличие от настоящего Obsidian): открытая
   [[ссылка]] или **жирный текст** остаются decorированными, даже если
   курсор внутри них — почитать/убрать служебные символы можно, переключив
   документ в режим "с кодом". Это осознанное упрощение (см. ТЗ).

   CodeMirror 6 подключается динамически (dynamic import()) из локального
   файла codemirror_bundle.js (с 21.09; раньше — с esm.sh, теперь только запасной
   путь) — пакетов ровно три: @codemirror/state, @codemirror/view,
   @codemirror/commands (без @codemirror/lang-markdown — разметка достаточно
   простая и разбирается собственными регулярками, см. ниже), версии
   зафиксированы через ?deps=, чтобы esm.sh не подтянул конфликтующие
   версии @codemirror/state под /view и /commands.
   =========================================================================== */


window.initMdEditorModule = function(deps){
  "use strict";
  var escapeHtml = deps.escapeHtml;
  var PAPERCLIP_ICON_SVG = deps.PAPERCLIP_ICON_SVG;
  // распознавание ссылок на Библию (то же, что и в "Карте дней года", см.
  // SCRIPTURE_RE/BOOK_ALIASES/scriptureRefLink в my.js) — regexSource
  // приходит строкой, здесь собирается СВОЙ экземпляр RegExp с флагом "g",
  // чтобы не делить mutable lastIndex с регэкспом из my.js.
  var SCRIPTURE_RE = deps.scriptureRegexSource ? new RegExp(deps.scriptureRegexSource, "g") : null;
  var BOOK_ALIASES = deps.bookAliases || null;
  var scriptureRefLink = deps.scriptureRefLink || null;
  var scriptureSpans = deps.scriptureSpans || null;
  // для задач формата "- [ ] текст" в режиме "без кода" (см.
  // TaskActionsWidget/decorateLine в makeLivePreviewExtension ниже) — те же
  // иконки и действия, что и у обычных задач на вкладках задач (см. ТЗ
  // пользователя от 30.08: кнопки/разделители как во вкладках задач,
  // перенос ОДНОСТОРОННИЙ, отметка "[x]" отправляет в архив).
  var CHECK_ICON_SVG = deps.CHECK_ICON_SVG || "";
  var ARROW_MOVE_ICON_SVG = deps.ARROW_MOVE_ICON_SVG || "";
  // крестик удаления заметки в общем списке (см. renderListScreen ниже) —
  // та же иконка, что и у "Удалить навсегда" в архиве задач (my.js),
  // передана через deps, а не своя копия.
  var DELETE_ICON_SVG = deps.DELETE_ICON_SVG || "";
  var createArchivedTaskWithText = deps.createArchivedTaskWithText || null;
  var openTaskMoveTargetPicker = deps.openTaskMoveTargetPicker || null;

  // ---------------------------------------------------------------------
  // ЗАДАЧИ В ЗАМЕТКЕ (32.0). Строка «- [ ] текст {{task:id}}» — НАСТОЯЩАЯ задача (та же запись, что лежит во «Входящих», а выполненная — в
  // Архиве), а не копия: в режиме «без кода» вместо строки рисуется карточка этой задачи с тем же видом и тем же набором кнопок, что на вкладках
  // задач (рисует my.js: deps.noteTasks.mount). Подход тот же, что у задачи, которая одновременно в проекте и на «Столе»: одна запись, несколько
  // мест показа. Невыполненная задача из заметки появляется во «Входящих» (оттуда её переносят на любую вкладку — в заметке она остаётся той же
  // карточкой); выполненная не исчезает — в заметке остаётся карточкой «как в Архиве» и одновременно лежит в Архиве; вытеснение из показа Архива
  // (там видны последние 50) на заметку не влияет; отметить её невыполненной — она снова во «Входящих».
  // Текст строки — зеркало записи (переводы строк склеены пробелом), нужное, чтобы заметка читалась и без приложения и чтобы выполненная
  // строка не потерялась, если запись удалена. Сверка строка ↔ запись — reconcileNoteTasks ниже: кто из двоих изменился с прошлой сверки, тот и
  // побеждает (запись главнее), удалённая невыполненная задача убирает свою строку, неотмеченная строка без метки получает запись во «Входящих».
  // ---------------------------------------------------------------------
  var noteTasksApi = deps.noteTasks || null;
  var NOTE_TASK_LINE_RE = /^(\s*[-*]\s+\[)([ xX])(\]\s*)(.*)$/;
  var NOTE_TASK_TOKEN_RE = /\s*\{\{task:([A-Za-z0-9_-]{4,48})\}\}\s*$/;
  var NOTE_TASK_MISSING_WAIT_MS = 90000; // записи по метке нет: ждём, не придёт ли она с другого устройства, и только потом создаём
  function parseNoteTaskLine(text){
    var m = NOTE_TASK_LINE_RE.exec(text);
    if(!m) return null;
    var rest = m[4], tok = NOTE_TASK_TOKEN_RE.exec(rest);
    return { prefix: m[1], checked: m[2] !== " ", text: (tok ? rest.slice(0, tok.index) : rest).replace(/\s+$/, ""), id: tok ? tok[1] : null };
  }
  function buildNoteTaskLine(prefix, checked, text, id){
    return prefix + (checked ? "x" : " ") + "] " + text + (text ? " " : "") + "{{task:" + id + "}}";
  }
  function noteTaskMirror(t){ return String(t == null ? "" : t).replace(/\s*\n+\s*/g, " ").trim(); }
  function noteTaskLog(msg){ try{ if(window.Debug && window.Debug.log) window.Debug.log("ЗадачиВЗаметке: " + msg); }catch(e){} }

  var noteTaskCards = new Map();    // id задачи -> Set(запись о нарисованной карточке)
  var pendingNoteTaskEdit = {};     // id -> true: карточка только что создана плюсом — открыть в ней правку
  var ntSync = {};                  // id -> {line, rec, checked}: как строка и запись выглядели при последней сверке (по ним понятно, кто менялся)
  var ntSyncFileId = null;          // заметка, к которой относится ntSync
  var ntMissingSince = {};          // id -> когда впервые не нашли запись
  var ntReconcileTimer = 0;
  var noteTaskRefreshTimer = 0, noteTaskRefreshIds = {}, noteTaskRefreshAll = false, noteTaskRefreshForce = false;

  function registerNoteTaskCard(e){
    var set = noteTaskCards.get(e.id);
    if(!set){ set = new Set(); noteTaskCards.set(e.id, set); }
    set.add(e);
  }
  function unregisterNoteTaskCard(e){
    e.dead = true;
    var set = noteTaskCards.get(e.id);
    if(set){ set.delete(e); if(!set.size) noteTaskCards.delete(e.id); }
    if(e.ro){ try{ e.ro.disconnect(); }catch(x){} e.ro = null; }
  }
  function noteTaskCardEditing(e){
    var ed = e.wrap && e.wrap.querySelector ? e.wrap.querySelector(".task-editable") : null;
    return !!(ed && ed.isContentEditable);
  }
  function findNoteTaskLine(id){
    if(!cmView) return null;
    var doc = cmView.state.doc;
    var key = "{{task:" + id + "}}";
    for(var n = 1; n <= doc.lines; n++){
      var ln = doc.line(n);
      if(ln.text.indexOf(key) < 0) continue;
      var p = parseNoteTaskLine(ln.text);
      if(p && p.id === id) return { line: ln, p: p };
    }
    return null;
  }
  // правки документа от сверки не попадают в историю отмены: «отменить» не должно откатывать служебное выравнивание строки
  function dispatchNoteTaskChanges(changes){
    if(!cmView || !changes || !changes.length) return;
    var spec = { changes: changes };
    try{ spec.annotations = cmModules.state.Transaction.addToHistory.of(false); }catch(e){}
    cmView.dispatch(spec);
  }
  function removeNoteTaskLine(id){
    var f = findNoteTaskLine(id);
    if(!f || !cmView) return;
    var doc = cmView.state.doc, from = f.line.from, to = f.line.to;
    if(to < doc.length) to++; else if(from > 0) from--;
    dispatchNoteTaskChanges([{ from: from, to: to, insert: "" }]);
  }
  // «вернуть» выполненную строку, у которой записи нет: задача создаётся заново во «Входящих», строка получает новую метку
  function restoreNoteTaskFallback(oldId, text){
    if(!noteTasksApi) return;
    var f = findNoteTaskLine(oldId);
    if(!f) return;
    var mir = noteTaskMirror(text);
    var newId = noteTasksApi.createWithText(text);
    ntSync[newId] = { line: mir, rec: mir, checked: false };
    dispatchNoteTaskChanges([{ from: f.line.from, to: f.line.to, insert: buildNoteTaskLine(f.p.prefix, false, mir, newId) }]);
  }
  function mountNoteTaskCard(entry){
    if(!noteTasksApi || entry.dead || !entry.wrap.isConnected) return;
    var found = findNoteTaskLine(entry.id);
    var fbText = found ? found.p.text : entry.text, fbChecked = found ? found.p.checked : entry.checked;
    try{
      noteTasksApi.mount(entry.wrap, entry.id, {
        text: fbText,
        checked: fbChecked,
        onAfter: function(kind){ noteTaskCardAfter(entry, kind); },
        onRestoreFallback: function(text){ restoreNoteTaskFallback(entry.id, text); }
      });
    }catch(e){
      entry.wrap.textContent = fbText;
      noteTaskLog("карточка не нарисована: " + (e && e.message ? e.message : e));
    }
    entry.sig = noteTasksApi.sig(entry.id);
    if(!entry.ro && typeof ResizeObserver !== "undefined"){
      entry.ro = new ResizeObserver(function(){ if(cmView) cmView.requestMeasure(); });
      entry.ro.observe(entry.wrap);
    }
    if(cmView) cmView.requestMeasure();
    if(pendingNoteTaskEdit[entry.id]){
      delete pendingNoteTaskEdit[entry.id];
      try{ noteTasksApi.edit(entry.id, function(){ noteTaskCardAfter(entry, null); }); }catch(e2){}
    }
  }
  function scheduleMountNoteTaskCard(entry, tries){
    tries = tries || 0;
    var run = function(){
      if(entry.dead) return;
      if(!entry.wrap.isConnected){ if(tries < 40) scheduleMountNoteTaskCard(entry, tries + 1); return; }
      mountNoteTaskCard(entry);
    };
    if(window.requestAnimationFrame) window.requestAnimationFrame(run); else setTimeout(run, 16);
  }
  // действие в карточке, поменявшее её вид (выполнено, перенос, приоритет…): карточку рисуем заново, строку сверяем с записью
  function noteTaskCardAfter(entry, kind){
    if(kind === "deleted"){ removeNoteTaskLine(entry.id); return; }
    scheduleNoteTaskRefresh(entry.id, true);
    scheduleNoteTaskReconcile(150);
  }
  function scheduleNoteTaskRefresh(id, force){
    if(id) noteTaskRefreshIds[id] = true; else noteTaskRefreshAll = true;
    if(force) noteTaskRefreshForce = true;
    if(noteTaskRefreshTimer) return;
    noteTaskRefreshTimer = setTimeout(function(){
      noteTaskRefreshTimer = 0;
      var all = noteTaskRefreshAll, ids = noteTaskRefreshIds, frc = noteTaskRefreshForce;
      noteTaskRefreshIds = {}; noteTaskRefreshAll = false; noteTaskRefreshForce = false;
      if(!noteTasksApi) return;
      noteTaskCards.forEach(function(set, cid){
        if(!all && !ids[cid]) return;
        set.forEach(function(e){
          if(e.dead || !e.wrap.isConnected || noteTaskCardEditing(e)) return; // карточку, которую правят, не трогаем
          if(!frc && noteTasksApi.sig(e.id) === e.sig) return;
          mountNoteTaskCard(e);
        });
      });
    }, 60);
  }
  function scheduleNoteTaskReconcile(ms){
    if(!noteTasksApi) return;
    if(ntReconcileTimer) clearTimeout(ntReconcileTimer);
    ntReconcileTimer = setTimeout(function(){
      ntReconcileTimer = 0;
      try{ reconcileNoteTasks(); }catch(e){ noteTaskLog("сверка: " + (e && e.message ? e.message : e)); }
    }, ms == null ? 700 : ms);
  }
  function reconcileNoteTasks(){
    if(!noteTasksApi || !cmView || !openFile) return;
    if(ntSyncFileId !== openFile.id){ ntSync = {}; ntMissingSince = {}; ntSyncFileId = openFile.id; }
    var doc = cmView.state.doc;
    var headLine = doc.lineAt(cmView.state.selection.main.head).number;
    var typing = !!cmView.hasFocus;
    var changes = [], seen = {}, retryIn = 0;
    for(var n = 1; n <= doc.lines; n++){
      var line = doc.line(n);
      if(line.text.indexOf("[") < 0) continue;
      var p = parseNoteTaskLine(line.text);
      if(!p) continue;
      var dup = false;
      if(p.id){
        if(seen[p.id]) dup = true; else seen[p.id] = true;
      }
      // --- строка без метки (или повторная метка у скопированной строки): невыполненная становится новой задачей во «Входящих»
      if(!p.id || dup){
        if(p.checked){
          if(dup) changes.push({ from: line.from, to: line.to, insert: p.prefix + "x] " + p.text });
          continue;
        }
        if(!p.text) { if(dup) changes.push({ from: line.from, to: line.to, insert: p.prefix + " ] " }); continue; }
        if(n === headLine && typing) continue; // строку ещё набирают — привяжем, когда курсор уйдёт
        var newId = noteTasksApi.createWithText(p.text);
        ntSync[newId] = { line: p.text, rec: noteTaskMirror(p.text), checked: false };
        changes.push({ from: line.from, to: line.to, insert: buildNoteTaskLine(p.prefix, false, p.text, newId) });
        continue;
      }
      var id = p.id, info = noteTasksApi.info(id);
      if(info.kind === "unknown" || info.kind === "none") continue; // задачи с облака ещё не сверены / не личная задача
      if(info.kind === "missing"){
        var now = Date.now();
        if(!ntMissingSince[id]) ntMissingSince[id] = now;
        var left = NOTE_TASK_MISSING_WAIT_MS - (now - ntMissingSince[id]);
        if(left > 0){ retryIn = retryIn ? Math.min(retryIn, left + 500) : left + 500; continue; }
        noteTasksApi.adopt(id, p.text, p.checked); // под тем же id: если настоящая запись придёт, они сольются в одну
        delete ntMissingSince[id];
        var ai = noteTasksApi.info(id);
        ntSync[id] = { line: p.text, rec: noteTaskMirror(ai.text), checked: p.checked };
        continue;
      }
      delete ntMissingSince[id];
      if(info.kind === "deleted"){
        if(p.checked) continue; // выполненная остаётся в заметке выполненной, даже если запись удалили (например, из Архива)
        var from = line.from, to = line.to;
        if(to < doc.length) to++; else if(from > 0) from--;
        changes.push({ from: from, to: to, insert: "" }); // невыполненную удалили из задач — убираем и её строку
        continue;
      }
      // --- запись есть
      var recMirror = noteTaskMirror(info.text), recChecked = info.checked === true;
      var s = ntSync[id], wantText, wantChecked;
      if(!s){
        wantText = recMirror; wantChecked = recChecked; // первый раз видим в этой сессии: запись главнее
      }else{
        var recEdited = (recMirror !== s.rec) || (recChecked !== s.checked);
        var lineEdited = (p.text !== s.line) || (p.checked !== s.checked);
        if(recEdited){
          wantText = recMirror; wantChecked = recChecked;
        }else if(lineEdited){
          wantText = p.text; wantChecked = p.checked;
          if(!wantText && recMirror){ wantText = recMirror; }              // текст стёрли целиком — не оставляем пустую задачу, возвращаем текст записи
          else if(wantText !== recMirror) noteTasksApi.setText(id, wantText); // строку правили руками (режим кода) — переносим в запись
          if(wantChecked !== recChecked) noteTasksApi.setChecked(id, wantChecked);
        }else{
          wantText = p.text; wantChecked = p.checked;
        }
      }
      if(wantText !== p.text || wantChecked !== p.checked){
        changes.push({ from: line.from, to: line.to, insert: buildNoteTaskLine(p.prefix, wantChecked, wantText, id) });
      }
      var cur = noteTasksApi.info(id);
      ntSync[id] = { line: wantText, rec: noteTaskMirror(cur.text), checked: cur.checked === true };
    }
    if(changes.length) dispatchNoteTaskChanges(changes);
    if(retryIn) scheduleNoteTaskReconcile(retryIn);
  }
  if(noteTasksApi){
    // задачи изменились где угодно (вкладки, Архив, другое устройство): карточки в открытой заметке перерисовываются, строки сверяются с записями
    noteTasksApi.onChange(function(id){
      if(!cmView) return;
      scheduleNoteTaskRefresh(id, false);
      scheduleNoteTaskReconcile(id ? 400 : 700);
    });
  }
  var refitAllVisibleTaskBodies = deps.refitAllVisibleTaskBodies || function(){};
  // Режим чтения (ТЗ пользователя от 19.09) — сам флаг/оверлей/пересчёт
  // высоты окна живут в my.js (toggleReadingMode), здесь только кнопка в
  // нижнем ряду редактора заметки: между "Скачать .md" и "Ж". Иконку/title
  // кнопке выставляет applyReadingModeVisual из my.js (по классу
  // .reading-mode-btn) — одно место на все такие кнопки приложения.
  var toggleReadingMode = deps.toggleReadingMode || function(){};
  var applyReadingModeVisual = deps.applyReadingModeVisual || function(){};
  // ⚠️ ДОБАВЛЕНО (27.09, ТЗ пользователя, my.js): долгое нажатие на ту же
  // кнопку включает полноэкранный режим (my.js: enterFullscreenDisplayMode/
  // exitToNormalDisplayMode/handleReadingBtnTap/handleReadingBtnHold), обычный
  // клик по-прежнему toggleReadingMode. bindTapOrHold — общий хелпер тап/
  // удержание оттуда же; getFullscreenModeActive нужен getActiveFontSizeStep
  // ниже — у полноэкранного режима свой размер шрифта не заводится, берётся
  // тот же fontSizeStepReading, что и у режима чтения.
  var getFullscreenModeActive = deps.getFullscreenModeActive || function(){ return false; };
  var bindTapOrHold = deps.bindTapOrHold || function(el, onTap){ if(el) el.addEventListener("click", onTap); };
    var handleFullscreenBtnTap = deps.handleFullscreenBtnTap || function(){};
  // Кнопка «i» в нижнем ряду редактора заметки (ТЗ пользователя от 20.09) —
  // та же пиктограмма, что у «i» на вкладках задач (INFO_ICON_SVG в my.js).
  var INFO_ICON_SVG = deps.INFO_ICON_SVG || "i";
  var getSyncedBookmarkNames = deps.getSyncedBookmarkNames || function(){ return []; };
  var setSyncedBookmark = deps.setSyncedBookmark || function(){};
  var recordNoteCreated = deps.recordNoteCreated || function(){};
  // Единая точка входа для переключения вкладок настроек (см. switchSettingsTab
  // в my.js) — нужна здесь, чтобы клик по заметке из "Закладок"/"Забытых"
  // (вложенных экранов поверх set2s_2/set2s_4) переключал подсветку вкладки
  // на "Мой блокнот" (set2s_1) точно так же, как это делает клик по [[ссылке]]
  // из другой вкладки в my.js. Раньше эти экраны просто выставляли внутреннюю
  // activeMdTab = "editor" напрямую — render() внутри модуля после этого
  // рисовал открытую заметку правильно, но currentSettingsTab/DOM-подсветка
  // боковых иконок в my.js про это ничего не знали и оставались на прежней
  // вкладке (ТЗ пользователя от 08.09: "выделение не переключилось").
  var switchSettingsTab = deps.switchSettingsTab || function(){};
  // ---------------------------------------------------------------------
  // Книжные закладки "на полях" (READER_PLAN.md, Этап D, шаг 15, 11.09) —
  // сами данные и хранилище книг живут в my.js (см. bookStateKey/
  // getBookMarginBookmarksForList и т.д. там же), сюда передаются только
  // три узкие функции, тем же приёмом, что и облачные заметки ниже:
  // getBookMarginBookmarks(cb) — асинхронно отдаёт плоский список записей
  // {hash, bookmarkId, position, addedAt, bookName} по ВСЕМ книгам сразу
  // (используется в renderBookmarksScreen ниже, объединённо с закладками-
  // заметками); openBookMarginBookmark(hash, position) — переключает на
  // вкладку книг и прокручивает ридер к нужному абзацу;
  // removeBookMarginBookmark(hash, bookmarkId) — снимает закладку (клик по
  // активной пиктограмме закладки в списке, тот же приём, что и
  // toggleBookmarkNote у обычных заметок).
  var getBookMarginBookmarks = deps.getBookMarginBookmarks || function(cb){ cb([]); };
  var openBookMarginBookmark = deps.openBookMarginBookmark || function(){};
  var removeBookMarginBookmark = deps.removeBookMarginBookmark || function(){};
  // renameBookMarginBookmark(hash, bookmarkId, name) -> true/false — ручное
  // переименование книжной закладки (ТЗ 20.09, кнопка-карандаш в строке
  // на вкладке «Закладки»); ручное имя имеет приоритет над автоматическим.
  var renameBookMarginBookmark = deps.renameBookMarginBookmark || function(){ return false; };
  // restoreBookPrevMain(hash) -> true/false — вернуть основную закладку книги на прежнее место
  // (кнопка под основной закладкой на вкладке «Закладки»; бэкап и логика — в my.js).
  var restoreBookPrevMain = deps.restoreBookPrevMain || function(){ return false; };
  // ---------------------------------------------------------------------
  // ОБЛАЧНОЕ ХРАНЕНИЕ ЗАМЕТОК С ШИФРОВАНИЕМ (см. TASK_MDNOTES_CLOUD.md,
  // шаг 1 "Ядро", 05.09). Firebase-специфика (URL, /syncs/<id>) осознанно
  // остаётся внутри my.js — сюда передаются только узкие функции, уже
  // привязанные к ветке /notes(Meta) ТЕКУЩЕГО syncId устройства (раздел 2
  // ТЗ: "свой fetchCloudBlob-подобный запрос для /notes").
  // ---------------------------------------------------------------------
  var getSyncId = deps.getSyncId || function(){ return null; };
  var openSyncModal = deps.openSyncModal || function(){};
  var fetchCloudPath = deps.fetchCloudPath || function(){ return Promise.reject(new Error("no_sync")); };
  var patchCloud = deps.patchCloud || function(){ return Promise.reject(new Error("no_sync")); };
  var deleteCloudPath = deps.deleteCloudPath || function(){ return Promise.reject(new Error("no_sync")); };
  var loadQrLib = deps.loadQrLib || function(){ return window.QRCode ? Promise.resolve() : Promise.reject(new Error("no_qr")); };
  var generateId = deps.generateId || function(){ return "n" + Date.now().toString(36) + Math.random().toString(36).slice(2,10); };
  var NOTES_PUSH_DEBOUNCE_MS = deps.notesPushDebounceMs || 400;
  var NOTES_RETRY_DELAYS = deps.notesRetryDelays || [5000, 15000, 40000, 90000];
  // deps.isNetworkAvailable (my.js) = navigator.onLine
  function isOnline(){ return deps.isNetworkAvailable ? deps.isNetworkAvailable() : navigator.onLine; }
  // Импорт/экспорт .md/.zip заметок (TASK_MDNOTES_CLOUD.md, шаг 2) —
  // используем общий самописный ZIP-парсер проекта напрямую через window,
  // тем же способом, каким его используют workbooks.js/s89fill.js (свой
  // экземпляр deps сюда не заводим, MiniZip — общая утилита без состояния).
  var MiniZip = window.MiniZip || null;

  // ---------------------------------------------------------------------
  // Метаданные заметки (дата создания/редактирования[/открытия]) — ТЗ
  // пользователя от 04.09, дата открытия добавлена 05.09. Хранятся ПЕРВОЙ
  // строкой самого .md файла в служебном формате
  // "%%meta:ДД.ММ.ГГГГ:ДД.ММ.ГГГГ[:ДД.ММ.ГГГГ]%%" (создание:редактирование
  // [:открытие]) — часть обычного документа CodeMirror, поэтому видны как
  // есть в режиме "с кодом" и скрываются decoration'ом в режиме "без кода"
  // (см. decorateLine/META_LINE_RE ниже в makeLivePreviewExtension). Само
  // поле над текстом заметки (#mdEditorDatesRow, см. renderEditorScreen) —
  // это ОТДЕЛЬНЫЙ, нередактируемый элемент интерфейса, просто прочитавший
  // эти даты; сама строка метаданных не редактируется вручную.
  //
  // "%%...%%" — родной синтаксис комментария Obsidian (скрыт в Reading
  // View, виден серым в Source/Live Preview), поэтому сама эта строка не
  // портит открытие заметок в настоящем Obsidian. Но это ОБЫЧНАЯ первая
  // строка документа, а не YAML frontmatter (не "---"), поэтому если у
  // заметки, перенесённой из Obsidian, УЖЕ есть свой frontmatter
  // ("---\n...\n---" первой секцией) — при первом автосохранении здесь
  // (см. flushAutosaveNow) наша строка допишется ПЕРЕД ним, и Obsidian
  // перестанет распознавать этот frontmatter как properties (первой
  // строкой файла у него по спецификации должно быть "---"). На сами
  // данные пользователя это не влияет (ничего не удаляется, страница
  // читается как обычный текст), но это стоит иметь в виду при переносе
  // существующего Obsidian-vault — при желании можно отдельно обсудить
  // защиту от этого случая.
  //
  // Дата открытия НЕ показывается пользователю нигде в интерфейсе (ТЗ
  // 05.09) — только хранится на будущее внутри самого файла (третье поле)
  // и используется для сортировки "Забытых заметок" через быстрый
  // отдельный индекс (см. openedIndex ниже), а не через чтение этого поля
  // из каждого файла на диске.
  //
  // Заметки, созданные ДО появления этой функции, не трогаются на диске,
  // пока их не откроют и не отредактируют хотя бы раз (см. ТЗ) — метаданные
  // им проставляются при первом реальном автосохранении текста (см.
  // flushAutosaveNow). До этого момента в поле дат используется виртуальная
  // "давность 6 месяцев" — см. LEGACY_META_DATE_RU/virtualLegacyDatePairRu()
  // ниже. ВАЖНО (баг, найден пользователем 05.09): эта дата — ОДНА
  // ЗАФИКСИРОВАННАЯ константа (посчитана один раз, на день введения этой
  // функции), а НЕ "сегодня минус 6 месяцев" пересчитываемая каждый день —
  // иначе разные заметки, впервые открытые/отредактированные в разные дни,
  // получали бы РАЗНЫЕ "даты создания", что бессмысленно (это не настоящая
  // история, а условная общая метка "старая заметка"). В "Забытых
  // заметках" (см. virtualLegacyOpenedMs ниже) используется отдельная,
  // по-прежнему рекалькулируемая версия — там это лишь порядок сортировки,
  // а не значение, которое пишется на диск и должно быть стабильным.
  var META_LINE_RE = /^%%meta:(\d{2}\.\d{2}\.\d{4}):(\d{2}\.\d{2}\.\d{4})(?::(\d{2}\.\d{2}\.\d{4}))?%%\n?/;
  function pad2(n){ return (n < 10 ? "0" : "") + n; }
  function formatDateRu(d){
    return pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + "." + d.getFullYear();
  }
  function todayRu(){ return formatDateRu(new Date()); }
  // opened необязателен — вызовы buildMetaLine ДО появления этой функции
  // (и код, которому дата открытия не важна) продолжают писать 2-польный
  // формат; следующее реальное автосохранение (flushAutosaveNow) само
  // допишет 3-е поле.
  function buildMetaLine(created, updated, opened){
    return "%%meta:" + created + ":" + updated + (opened ? ":" + opened : "") + "%%\n";
  }
  // распарсенные метаданные из НАЧАЛА текста заметки, либо null, если их
  // ещё нет (старая заметка, ни разу не редактированная после появления
  // этой функции). opened === null, если заметка ещё в старом 2-польном
  // формате (записана до 05.09, но уже была хоть раз отредактирована).
  function parseNoteMeta(text){
    var m = META_LINE_RE.exec(text || "");
    if(!m) return null;
    return { created: m[1], updated: m[2], opened: m[3] || null, raw: m[0] };
  }
  // Фиксированная дата-заглушка для старых заметок без метастроки —
  // посчитана ОДИН РАЗ (день введения этой функции, 05.09.2026, минус
  // 6 месяцев) и одинакова для всех таких заметок, когда бы их ни открыли
  // или отредактировали (см. пояснение выше). Раньше пересчитывалась как
  // "сегодня минус 6 месяцев" при каждом вызове — из-за этого разные
  // заметки получали разные "даты создания" в зависимости от дня первого
  // редактирования (баг, найден пользователем 05.09).
  var LEGACY_META_DATE_RU = "05.03.2026";
  // виртуальная пара дат для заметок без метаданных — см. пояснение выше
  function virtualLegacyDatePairRu(){
    return { created: LEGACY_META_DATE_RU, updated: LEGACY_META_DATE_RU };
  }
  // то же самое, но как ms-таймстамп — для заметок без записи в openedIndex
  // (см. loadForgottenNotesData ниже)
  function virtualLegacyOpenedMs(){
    var d = new Date();
    d.setMonth(d.getMonth() - 6);
    return d.getTime();
  }
  // даты заметки для отображения/расчётов — реальные метаданные, если они
  // есть, иначе виртуальная "давность 6 месяцев" (см. выше)
  function getNoteDatesRu(text){
    var meta = parseNoteMeta(text);
    return meta ? { created: meta.created, updated: meta.updated } : virtualLegacyDatePairRu();
  }
  // разбор "ДД.ММ.ГГГГ" в Date (полночь) — нужен для сравнения давности
  // (см. "Забытые заметки", renderSettingsTabForgottenNotes ниже)
  function parseRuDate(s){
    var m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s || "");
    if(!m) return null;
    return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  }

  // Ищет библейскую ссылку в строке, под которой находится offset (символ
  // клика) — используется и для decorations (см. makeLivePreviewExtension),
  // и для обработки клика (см. handleMouseDown).
  function findScriptureRefAt(lineText, offset){
    if(!scriptureSpans) return null;
    var spans = scriptureSpans(lineText);
    for(var k = 0; k < spans.length; k++){
      if(offset >= spans[k].start && offset <= spans[k].end) return spans[k];
    }
    return null;
  }

  // Открывает найденную ссылку тем же способом, что и обычные внешние
  // ссылки/ссылки на Библию в остальном приложении (target="_blank") —
  // сама ссылка ведёт на jw.org finder, который на устройстве с
  // установленной JW Library открывается в ней (та же схема, что уже
  // работает в "Карте дней года"). Если в найденной ссылке нет номера
  // стиха (просто "Книга 6" или диапазон глав "Книга 6-7" без двоеточия) —
  // scriptureRefLink сама открывает всю первую главу целиком (см. её
  // определение в my.js).
  function openScriptureLink(sp){
    if(!scriptureRefLink || !sp || !sp.canonical) return;
    var link = scriptureRefLink(sp.canonical, sp.chapter, sp.v1, sp.v2);
    if(link) window.open(link, "_blank", "noopener,noreferrer");
  }

  // ---------------------------------------------------------------------
  // Пиктограммы (тот же стиль, что и у остальных вкладок: viewBox 24×24,
  // stroke="currentColor")
  // ---------------------------------------------------------------------
  var HOME_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M4 11.5L12 4l8 7.5"></path>' +
      '<path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9"></path>' +
      '<path d="M10 20v-5h4v5"></path>' +
    '</svg>';
  // закладка (лента/флажок) — единая пиктограмма для ВСЕХ мест, где можно
  // добавить заметку в закладки или увидеть, что она уже там (см. ТЗ
  // пользователя: "пусть пиктограмма активной закладки будет везде
  // одинаковой") — строка списка (после долгого нажатия, см.
  // renderListScreen), шапка открытой заметки (renderEditorScreen) и сама
  // вкладка "Закладки" (renderBookmarksScreen). Активное/неактивное
  // состояние — не отдельная иконка, а инверсия заливки (см.
  // .mdeditor-bookmark-btn.active в components.css: пустой контур —
  // не в закладках, залитый — в закладках).
  // карандаш — кнопка «Редактировать» имя книжной закладки (ТЗ 20.09)
  var PENCIL_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M12 20h9"></path>' +
      '<path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>' +
    '</svg>';
  var BOOKMARK_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M6.5 3.5h11a1 1 0 0 1 1 1V21l-6.5-4-6.5 4V4.5a1 1 0 0 1 1-1z"></path>' +
    '</svg>';
  // миниатюра ЗАКРЫТОЙ книги (READER_PLAN.md, Этап D, шаг 15, 11.09) —
  // отличает книжные закладки "на полях" от закладок-заметок в общем
  // списке "Закладки" (BOOKMARK_ICON_SVG выше). Сознательно другой контур,
  // не READER_TEXT_ICON_SVG (раскрытая книга, my.js) — та означает
  // "переключиться на текст книги" в самом ридере, здесь нужна именно
  // ЗАКРЫТАЯ книга как нейтральная пиктограмма типа записи в списке.
  var BOOK_BOOKMARK_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M4.5 4.5a1.5 1.5 0 0 1 1.5-1.5h12.5v18H6a1.5 1.5 0 0 1-1.5-1.5v-15z"></path>' +
      '<path d="M18.5 3v18"></path>' +
      '<line x1="7.5" y1="7" x2="14.5" y2="7"></line>' +
      '<line x1="7.5" y1="10.2" x2="14.5" y2="10.2"></line>' +
    '</svg>';
  // Раскрытая книга — основная закладка книги (ТЗ от 12.09, addBookBookmark/
  // getMainBookBookmark в my.js), вместо BOOK_BOOKMARK_ICON_SVG (закрытая
  // книга) у той единственной закладки на книгу, что отмечена как основная.
  // Раньше здесь была корона (CROWN_ICON_SVG) — убрана полностью 15.09
  // (неудобная пиктограмма, ТЗ пользователя).
  var OPEN_BOOK_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M12 6.2c-1.8-1.4-4.1-2.2-6.5-2.2a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1c2.4 0 4.7.8 6.5 2.2"></path>' +
      '<path d="M12 6.2c1.8-1.4 4.1-2.2 6.5-2.2a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1c-2.4 0-4.7.8-6.5 2.2"></path>' +
      '<path d="M12 6.2V21.2"></path>' +
    '</svg>';
  // папка — переиспользуем ровно тот же контур, что и у вкладки-заглушки
  // "projects" (#settingsTabProjectsBtn в index.html), для единообразия
  var FOLDER_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M4 6a1 1 0 0 1 1-1h4l2 2h8a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6z"></path>' +
    '</svg>';
  var FILE_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M6 3h9l4 4v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"></path>' +
      '<path d="M15 3v4h4"></path>' +
      '<line x1="7.5" y1="11" x2="14" y2="11"></line>' +
      '<line x1="7.5" y1="15" x2="14" y2="15"></line>' +
    '</svg>';
  // картинка — для строк-изображений в списке (та же папка, где лежат
  // .md заметки) и как заглушка-иконка, пока сама картинка не загрузилась
  var IMAGE_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<rect x="3" y="4" width="18" height="16" rx="2"></rect>' +
      '<circle cx="8.5" cy="9.5" r="1.6"></circle>' +
      '<path d="M21 16l-5.5-5.5a1.5 1.5 0 0 0-2.1 0L4 20"></path>' +
    '</svg>';
  // "код" — переключиться в режим "с кодом" (показан, когда сейчас активен
  // режим "без кода")
  var CODE_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M9 6l-5.5 6L9 18"></path>' +
      '<path d="M15 6l5.5 6-5.5 6"></path>' +
    '</svg>';
  // "глаз" — переключиться в режим "без кода" (показан, когда сейчас
  // активен режим "с кодом")
  var EYE_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M2 12c2.5-5 7-8 10-8s7.5 3 10 8c-2.5 5-7 8-10 8s-7.5-3-10-8z"></path>' +
      '<circle cx="12" cy="12" r="3"></circle>' +
    '</svg>';
  // "+" — кнопка "новая заметка" в ряду плавающих кнопок списка (см.
  // renderListScreen/openNewNoteDialog ниже, ТЗ пользователя от 05.09),
  // слева от домика.
  var PLUS_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<line x1="12" y1="5" x2="12" y2="19"></line>' +
      '<line x1="5" y1="12" x2="19" y2="12"></line>' +
    '</svg>';
  // корзина — кнопка "удалить неиспользуемые файлы" (см. openCleanupDialog
  // ниже, ТЗ пользователя от 04.09), только в корне списка
  var TRASH_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M4 7h16"></path>' +
      '<path d="M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7"></path>' +
      '<path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"></path>' +
      '<path d="M10 11v6"></path>' +
      '<path d="M14 11v6"></path>' +
    '</svg>';
  // стрелка вниз в лоток — "скачать" (см. downloadSingleNote/downloadAllNotesZip
  // ниже, ТЗ TASK_MDNOTES_CLOUD.md раздел 6): одна и та же пиктограмма для
  // скачивания и одной заметки (кнопка в шапке открытой заметки), и всего
  // блокнота целиком (кнопка внизу общего списка).
  var DOWNLOAD_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M12 3v11"></path>' +
      '<path d="M7.5 10.5L12 15l4.5-4.5"></path>' +
      '<path d="M4.5 18.5h15"></path>' +
    '</svg>';
  // Маркер (выделитель текста) — та же пиктограмма, что READER_SELECT_ICON_SVG
  // в my.js (кнопка "Выделить текст" у книжного ридера): физически
  // продублирована здесь тем же приёмом, что и READER_HOME_ICON_SVG/HOME_ICON_SVG
  // (заводить деп ради одной иконки не стоит) — визуально одна и та же
  // пиктограмма в двух местах проекта. В отличие от ридера книг (кнопка
  // "взводится", затем выделение текста), здесь кнопка работает как и
  // остальные кнопки форматирования (Ж/К/П/Ч): сначала выделяешь текст в
  // редакторе, затем жмёшь кнопку — она оборачивает выделение в "==...=="
  // (см. bindFormatBtn/wrapCmSelection выше, синтаксис "==" уже
  // поддержан decorations — см. highlightMark/scanPair в
  // makeLivePreviewExtension ниже, класс .cm-md-mark в components.css).
  var HIGHLIGHT_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M4 20h6"></path>' +
      '<path d="M6.5 17.5L16 8l3 3-9.5 9.5H6.5v-3z"></path>' +
      '<path d="M14 6l4 4"></path>' +
    '</svg>';
  // Кнопка "Поделиться" в полноэкранном просмотре картинки (openImageViewer
  // ниже) — стандартная андроид-пиктограмма "коробка со стрелкой вверх".
  // «Копировать» — слева от маркера в нижнем ряду заметки (та же пиктограмма, что в my.js/index.html).
  var COPY_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path></svg>';
  var QR_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="6" height="6" rx="1"></rect><rect x="14.5" y="3.5" width="6" height="6" rx="1"></rect><rect x="3.5" y="14.5" width="6" height="6" rx="1"></rect><path d="M14.5 14.5h2.5v2.5"></path><path d="M20.5 14.5v.01"></path><path d="M14.5 20.5h.01"></path><path d="M17 20.5h3.5V17"></path></svg>';
  var SHARE_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M12 15V4"></path>' +
      '<path d="M7.5 8.5L12 4l4.5 4.5"></path>' +
      '<path d="M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12"></path>' +
    '</svg>';

  // ---------------------------------------------------------------------
  // IndexedDB — хранение directory handle между сессиями. FileSystem*Handle
  // структурно клонируем, поэтому его можно класть в IndexedDB напрямую.
  // ---------------------------------------------------------------------
  var DB_NAME = "mdEditorDB", STORE_NAME = "handles";
  // Соединение открывается один раз и переиспользуется всеми idbGet/idbSet
  // за сессию — раньше indexedDB.open() вызывался заново на КАЖДЫЙ вызов
  // (а их немало уже при самом старте: fontSizeStep, bookmarks, root,
  // теперь ещё и treeShape ниже), это лишний асинхронный круг на пустом
  // месте (см. ТЗ пользователя от 31.08). При ошибке открытия dbPromise
  // сбрасывается, чтобы следующий вызов мог попробовать снова, а не
  // навсегда застрять с отклонённым промисом.
  var dbPromise = null;
  function openDb(){
    if(dbPromise) return dbPromise;
    dbPromise = new Promise(function(resolve, reject){
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function(){ req.result.createObjectStore(STORE_NAME); };
      req.onsuccess = function(){ resolve(req.result); };
      req.onerror = function(){ dbPromise = null; reject(req.error); };
    });
    return dbPromise;
  }
  function idbGet(key){
    return openDb().then(function(db){
      return new Promise(function(resolve, reject){
        var tx = db.transaction(STORE_NAME, "readonly");
        var r = tx.objectStore(STORE_NAME).get(key);
        r.onsuccess = function(){ resolve(r.result || null); };
        r.onerror = function(){ reject(r.error); };
      });
    }).catch(function(){ return null; });
  }
  function idbSet(key, value){
    return openDb().then(function(db){
      return new Promise(function(resolve, reject){
        var tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(value, key);
        tx.oncomplete = function(){ resolve(); };
        tx.onerror = function(){ reject(tx.error); };
      });
    });
  }

  // ---------------------------------------------------------------------
  // Индекс дат открытия заметок (ТЗ пользователя от 05.09) — один маленький
  // объект { "имя заметки в нижнем регистре": ms-таймстамп } в IndexedDB
  // (ключ OPENED_INDEX_KEY), а не отдельный файл на диске через SAF: сама
  // задача была в том, чтобы "Забытые заметки" не трогали диск на каждый
  // файл (см. loadForgottenNotesData ниже) — чтение ОДНОГО ключа
  // IndexedDB кардинально быстрее, чем 315 отдельных getFile() через
  // SAF-провайдер, и укладывается в доли секунды. Дублирующая копия даты
  // открытия ВНУТРИ самого .md файла (3-е поле строки метаданных, см.
  // buildMetaLine/parseNoteMeta выше) пишется на будущее (на случай,
  // если этот индекс когда-то понадобится восстановить) — но пишется не
  // сразу при открытии (это означало бы диск-запись на каждый простой
  // просмотр заметки), а заодно со следующим реальным автосохранением
  // текста (см. flushAutosaveNow), так что может немного отставать от
  // реальной последней даты открытия — это нормально, авторитетный
  // источник для сортировки и для счётчика "N/M" — именно этот индекс,
  // а не содержимое файлов.
  var OPENED_INDEX_KEY = "openedIndex";
  var openedIndexCache = null;    // объект после первой загрузки за сессию
  var openedIndexLoadPromise = null;
  function loadOpenedIndex(){
    if(openedIndexCache) return Promise.resolve(openedIndexCache);
    if(!openedIndexLoadPromise){
      openedIndexLoadPromise = idbGet(OPENED_INDEX_KEY).then(function(v){
        openedIndexCache = (v && typeof v === "object") ? v : {};
        openedIndexLoadPromise = null;
        return openedIndexCache;
      });
    }
    return openedIndexLoadPromise;
  }
  // вызывается из openNoteByEntry/createAndOpenNote при каждом открытии —
  // не блокирует открытие заметки (запись в IndexedDB уходит в фоне);
  // ошибка записи молча игнорируется (не критично — при следующем
  // открытии "Забытых" просто останется чуть более старая метка)
  function recordNoteOpened(name){
    var key = (name || "").toLowerCase();
    if(!key) return;
    loadOpenedIndex().then(function(idx){
      idx[key] = Date.now();
      idbSet(OPENED_INDEX_KEY, idx).catch(function(){});
    });
  }

  // ---------------------------------------------------------------------
  // Динамическая загрузка CodeMirror 6 (один раз на сессию)
  // ---------------------------------------------------------------------
  var cmModules = null, cmModulesPromise = null;
  // Основной путь — локальный бандл (лежит в проекте, кэшируется вместе с остальными
  // файлами, интернет не нужен). Он экспортирует ровно три пространства имён:
  // state, view, commands (esbuild-бандл). esm.sh — запасной путь на
  // случай, если файла codemirror_bundle.js в проекте ещё нет.
  var CM_LOCAL_URL = "./codemirror.bundle.js";
  function loadCMFromEsmSh(){
    return Promise.all([
      import("https://esm.sh/@codemirror/state@6"),
      import("https://esm.sh/@codemirror/view@6?deps=@codemirror/state@6"),
      import("https://esm.sh/@codemirror/commands@6?deps=@codemirror/state@6,@codemirror/view@6")
    ]).then(function(mods){
      return { state: mods[0], view: mods[1], commands: mods[2] };
    });
  }
  // Повторные попытки загрузить локальный бандл (мс до попытки): сразу; через 0.7 с;
  // через 1.8 с; через 4 с. Нужны в первые секунды после обновления приложения — новый
  // mdeditor.js уже работает, а новый service worker ещё докачивает файлы в кэш.
  var CM_RETRY_DELAYS = [0, 700, 1800, 4000];
  var CM_LOADING_TEXT = "Загружаю редактор…";
  function cmDelay(ms){
    return new Promise(function(resolve){ setTimeout(resolve, ms); });
  }
  function cmValidate(m){
    if(!m || !m.state || !m.view || !m.commands) throw new Error("codemirror_bundle.js: нет экспортов state/view/commands");
    return { state: m.state, view: m.view, commands: m.commands };
  }
  // Текст бандла: сначала обычный fetch (через service worker/сеть), при неудаче —
  // напрямую из Cache Storage (минуя service worker: там файл уже может лежать, даже
  // если сам запрос по какой-то причине не прошёл).
  function cmReadBundleText(bypassHttpCache){
    function check(res){
      if(!res || !res.ok) throw new Error("HTTP " + (res ? res.status : "нет ответа"));
      return res.text().then(function(t){
        if(!t || t.length < 1000 || t.charAt(0) === "<") throw new Error("файл пустой или не является JS");
        return t;
      });
    }
    return fetch(CM_LOCAL_URL, bypassHttpCache ? { cache: "reload" } : undefined).then(check).catch(function(fetchErr){
      if(!window.caches || !window.caches.match) throw fetchErr;
      return window.caches.match(CM_LOCAL_URL).then(check).catch(function(){ throw fetchErr; });
    });
  }
  // import() из blob:-адреса — у него каждый раз новый адрес, поэтому не упирается в
  // запомненный браузером неудачный import() того же ./codemirror_bundle.js.
  // Бандл самодостаточный (esbuild, без внешних import), поэтому из blob: работает так же.
  function cmImportViaBlob(bypassHttpCache){
    return cmReadBundleText(bypassHttpCache).then(function(text){
      var blobUrl = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
      function revoke(){ try{ URL.revokeObjectURL(blobUrl); }catch(e){} }
      return import(blobUrl).then(function(m){ revoke(); return m; }, function(err){ revoke(); throw err; });
    });
  }
  function loadCMLocal(){
    function attempt(i){
      return cmDelay(CM_RETRY_DELAYS[i]).then(function(){
        if(i === 1 && !statusMessage) setStatus(CM_LOADING_TEXT, false);
        var p = (i === 0) ? import(CM_LOCAL_URL) : cmImportViaBlob(i >= 2);
        return p.then(cmValidate);
      }).catch(function(err){
        if(i + 1 < CM_RETRY_DELAYS.length) return attempt(i + 1);
        throw err;
      });
    }
    return attempt(0);
  }
  // Состояние на момент окончательного сбоя (все 4 попытки + esm.sh не сработали) —
  // одной строкой в текст ошибки, чтобы было видно, что именно не так: реальный ответ
  // сервера, лежит ли файл в кэше приложения, управляет ли страницей service worker.
  // Каждая проверка независима и не бросает исключений — сама диагностика не должна
  // ломать показ исходной ошибки.
  function cmDiagnose(){
    var parts = [];
    function step(fn){ return Promise.resolve().then(fn).then(function(t){ if(t) parts.push(t); }, function(){}); }
    return Promise.all([
      // HEAD напрямую — если service worker перехватывает, это всё равно покажет,
      // отвечает ли сеть/сервер как таковой.
      step(function(){
        return fetch(CM_LOCAL_URL, { method: "HEAD", cache: "no-store" }).then(function(r){
          return "сервер: HTTP " + r.status + " " + (r.headers.get("content-type") || "без типа");
        }, function(e){ return "сервер: нет ответа (" + (e && e.message ? e.message : e) + ")"; });
      }),
      step(function(){
        if(!window.caches || !window.caches.match) return "";
        return window.caches.match(CM_LOCAL_URL).then(function(r){ return "в кэше приложения: " + (r ? "да" : "нет"); });
      })
    ]).then(function(){
      parts.push("service worker: " + (navigator.serviceWorker && navigator.serviceWorker.controller ? "управляет страницей" : "не управляет страницей"));
      parts.push(navigator.onLine === false ? "браузер: офлайн" : "браузер: онлайн");
      return parts.join("; ");
    });
  }
  function loadCM(){
    if(cmModulesPromise) return cmModulesPromise;
    cmModulesPromise = loadCMLocal().catch(function(localErr){
      return loadCMFromEsmSh().catch(function(netErr){
        return cmDiagnose().then(function(diag){
          throw new Error("не удалось загрузить " + CM_LOCAL_URL + " (" + (localErr && localErr.message ? localErr.message : localErr) + "; " + diag + ")");
        });
      });
    }).then(function(mods){
      cmModules = mods;
      if(statusMessage === CM_LOADING_TEXT) setStatus("", false);
      return cmModules;
    }, function(err){
      // неудачная загрузка не должна залипать до перезагрузки страницы —
      // следующий вызов попробует снова
      cmModulesPromise = null;
      if(statusMessage === CM_LOADING_TEXT) setStatus("", false);
      throw err;
    });
    return cmModulesPromise;
  }

  // Фоновая автоповторная загрузка редактора: если loadCM не справился (первые секунды
  // после обновления, нет сети), mountEditor вызывает это, и редактор собирается сам, как
  // только бандл становится доступен — по событию online, смене service worker (новая
  // версия взяла управление и положила файл в кэш), возврату в приложение или таймеру
  // (каждые 5 с, не более 12 раз). Прекращается, когда заметку закрыли/переключили.
  var editorRetry = null;
  function scheduleEditorAutoRetry(file){
    if(editorRetry){ editorRetry.file = file; return; }
    var st = { file: file, count: 0, busy: false, timer: null };
    editorRetry = st;
    var sw = (navigator.serviceWorker && navigator.serviceWorker.addEventListener) ? navigator.serviceWorker : null;
    function onVisible(){ if(!document.hidden) trigger(); }
    function stop(){
      if(editorRetry !== st) return;
      editorRetry = null;
      clearTimeout(st.timer);
      window.removeEventListener("online", trigger);
      document.removeEventListener("visibilitychange", onVisible);
      if(sw) sw.removeEventListener("controllerchange", trigger);
    }
    function next(){
      clearTimeout(st.timer);
      if(st.count >= 12){ stop(); return; }
      st.timer = setTimeout(trigger, 5000);
    }
    function trigger(){
      if(editorRetry !== st || st.busy) return;
      if(!openFile || openFile !== st.file || cmView || !document.getElementById("mdEditorHost")){ stop(); return; }
      st.busy = true;
      st.count++;
      clearTimeout(st.timer);
      loadCM().then(function(){
        st.busy = false;
        var same = editorRetry === st && openFile === st.file && !cmView;
        stop();
        if(same){
          if(statusIsError && String(statusMessage).indexOf("Не удалось загрузить редактор") === 0) setStatus("", false);
          mountEditor();
        }
      }, function(){
        st.busy = false;
        next();
      });
    }
    window.addEventListener("online", trigger);
    document.addEventListener("visibilitychange", onVisible);
    if(sw) sw.addEventListener("controllerchange", trigger);
    next();
  }

  // ---------------------------------------------------------------------
  // Состояние модуля (живёт между переключениями вкладок в рамках одной
  // открытой страницы — так же, как у настоящего Obsidian, вкладка не
  // "забывает" открытую заметку, просто уходя на соседнюю вкладку настроек)
  // ---------------------------------------------------------------------

  // ---------------------------------------------------------------------
  // Состояние модуля (живёт между переключениями вкладок в рамках одной
  // открытой страницы). ЗАМЕТКИ (см. TASK_MDNOTES_CLOUD.md) — единственный
  // источник истины: notesMap, Map noteId -> {id,name,path,text,t,deleted}.
  // Дерево папок каждый раз ПЕРЕСТРАИВАЕТСЯ из notesMap (см.
  // buildTreeFromNotes ниже), а не обходом файловой системы, как раньше.
  // ---------------------------------------------------------------------
  var initStarted = false;
  var notesReady = false;        // true после первой загрузки локального кэша заметок
  // Кэш грузится сразу при старте модуля (см. preloadNotesCache/вызов внизу
  // файла), а не лениво по первому открытию вкладки, как было раньше —
  // иначе "Мои заметки" был единственным местом в приложении, где список
  // на экране не появлялся мгновенно (задачи всегда доступны сразу, т.к.
  // их state читается синхронно из localStorage при загрузке страницы;
  // у заметок IndexedDB асинхронна по своей природе, но раз она стартует
  // заранее, к моменту реального открытия вкладки уже готова).
  var notesMap = new Map();
  var rootTree = null;           // {name, path, folders:[...], files:[{name,id}], parent}
  var currentDirNode = null;     // текущая открытая "папка" в списке
  var nameIndex = new Map();     // имя_в_нижнем_регистре -> noteId (уникальность имени по всему дереву, раздел 2 ТЗ)
  // Индекс картинок (TASK_MDNOTES_CLOUD.md, шаг 3, 05.09) —
  // имя_в_нижнем_регистре -> {handle: FileSystemFileHandle, name}, строится
  // рекурсивным обходом отдельной папки с изображениями (см.
  // buildImageIndex/imagesDirHandle ниже). До первого подключения папки (или
  // пока не подтверждены права после перезапуска) остаётся пустым — decorations
  // (см. makeLivePreviewExtension) ничего не находят и показывают плейсхолдер
  // "не найдено" (см. loadImageInto/ImageWidget).
  var imageIndex = new Map();
  var imageUrlCache = new Map();
  var IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|svg|bmp)$/i;
  // ---------------------------------------------------------------------
  // Манифест хэшей картинок (ТЗ пользователя от 14.09: облачная
  // синхронизация картинок заметок нужна так же, как у книг). Тот же
  // приём, что и у books/.manifest.json в my.js (см. "ХРАНИЛИЩЕ КНИГ" —
  // getBooksDirHandle/loadBooksManifest/sha256Hex): плоский JSON
  // hash -> имя файла В КОРНЕ images/, обновляется при каждом добавлении/
  // удалении. Ведётся ВСЕГДА, а не только при включённой синхронизации —
  // так же, как манифест дедупликации книг: это локальная инфраструктура,
  // облако лишь читает её через адаптер "images" (см. конец файла,
  // registerFileRegistryAdapter). Своя копия sha256Hex — тот же принцип
  // независимых копий мелких утилит, что и у ZIP-ридеров epubsplit.js/
  // jwlmerge.js.
  // ---------------------------------------------------------------------
  var IMAGES_MANIFEST_NAME = ".manifest.json";
  // Для предупреждения о превышении лимита синхронизации (раздел 7 ТЗ
  // TASK_FILE_SYNC_RTDB.md, шаг 5, 16.09) — та же форма множественного
  // числа, что и FILE_FORMS у книг в my.js, только для картинок.
  var IMAGE_FORMS = ["картинка", "картинки", "картинок"];
  function sha256Hex(buffer){
    return crypto.subtle.digest("SHA-256", buffer).then(function(digest){
      var bytes = new Uint8Array(digest), hex = "";
      for(var i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, "0");
      return hex;
    });
  }
  function loadImagesManifest(dir){
    return dir.getFileHandle(IMAGES_MANIFEST_NAME, { create: false }).then(function(fh){
      return fh.getFile().then(function(f){ return f.text(); });
    }).then(function(text){
      try{
        var m = JSON.parse(text);
        return (m && typeof m === "object") ? m : {};
      }catch(e){ return {}; }
    }).catch(function(){ return {}; }); // манифеста ещё нет (первая картинка) — пустой
  }
  function saveImagesManifest(dir, manifest){
    return dir.getFileHandle(IMAGES_MANIFEST_NAME, { create: true }).then(function(fh){
      return fh.createWritable();
    }).then(function(w){
      return w.write(JSON.stringify(manifest)).then(function(){ return w.close(); });
    });
  }
  // Считает хэш buf (ArrayBuffer), прописывает hash->finalName в манифест
  // и регистрирует файл в облачном реестре (deps.registerFileInRegistry,
  // no-op без активной синхронизации — см. my.js). Вызывается после
  // КАЖДОЙ успешной записи файла в images/ — insertImageAtCursor/
  // saveImageBytes/handleImportImagesZip/replaceAllImagesFromEntries.
  function recordImageAdded(finalName, buf){
    return sha256Hex(buf).then(function(hash){
      return getImagesDirHandle().then(function(dir){
        return loadImagesManifest(dir).then(function(manifest){
          manifest[hash] = finalName;
          return saveImagesManifest(dir, manifest);
        });
      }).then(function(){
        if(deps.registerFileInRegistry) deps.registerFileInRegistry("images", hash, finalName, buf.byteLength);
        return hash;
      });
    }).catch(function(e){
      if(window.Debug) window.Debug.log("recordImageAdded(" + finalName + "): " + (e && e.message ? e.message : e));
    });
  }
  // ⚠️ ДОБАВЛЕНО (18.09, найдена настоящая причина TASK_FIX_TASK_IMAGE_LOSS.md,
  // четырнадцатый проход). Манифест .manifest.json пополняется ТОЛЬКО изнутри
  // recordImageAdded — то есть только для картинок, вставленных ПОСЛЕ того,
  // как появился сам хэш-манифест (14.09). У картинок, оказавшихся в
  // images/ (OPFS) любым более ранним путём (вставлены до 14.09, до перехода
  // на OPFS 09.09, или recordImageAdded по какой-то причине не отработал) —
  // хэша в манифесте нет и никогда не появится сам собой: файл при этом
  // прекрасно виден и отображается локально (imageIndex/buildImageIndex
  // ищут по ИМЕНИ, без хэша), поэтому на устройстве-источнике всё выглядит
  // нормально. А my.js:syncFileRegistry берёт список хэшей для облачного
  // backfill (версия 23.0) СТРОГО из этого манифеста (Object.keys(manifest))
  // — если хэша там нет, файла для облака как бы не существует вообще,
  // сколько ни жди циклов синхронизации. Сам backfill в my.js (23.0)
  // работает верно — ему просто ни разу не давали полный список.
  //
  // reconcileImagesManifest досчитывает недостающее: сверяет имена файлов,
  // реально лежащих в images/ (imageIndex, обход по факту), с именами,
  // уже упомянутыми как значения в манифесте — для каждого "лишнего" файла
  // считает хэш и дописывает в манифест. Вызывается из адаптера
  // getLocalManifest (см. registerFileRegistryAdapter("images", ...) ниже),
  // то есть перед КАЖДОЙ облачной сверкой my.js:syncFileRegistry — но
  // реально досчитывает файлы только один раз за сессию (memoized-промис
  // manifestReconcilePromise), дальше новые файлы и так сразу попадают в
  // манифест через recordImageAdded в момент вставки.
  var manifestReconcilePromise = null;
  function reconcileImagesManifest(dir){
    if(manifestReconcilePromise) return manifestReconcilePromise;
    manifestReconcilePromise = (imageIndexBuilt ? Promise.resolve() : buildImageIndex()).then(function(){
      return loadImagesManifest(dir).then(function(manifest){
        var knownNames = {}; // имя_в_нижнем_регистре -> true, уже есть как значение в манифесте
        Object.keys(manifest).forEach(function(h){
          if(manifest[h]) knownNames[String(manifest[h]).toLowerCase()] = true;
        });
        var missing = [];
        imageIndex.forEach(function(item){
          if(!knownNames[item.name.toLowerCase()]) missing.push(item);
        });
        if(!missing.length) return manifest;
        var chain = Promise.resolve();
        missing.forEach(function(item){
          chain = chain.then(function(){
            return item.handle.getFile().then(function(f){ return f.arrayBuffer(); }).then(function(buf){
              return sha256Hex(buf).then(function(hash){
                // Если хэш уже занят другим именем (дубликат содержимого,
                // добавленный раньше и уже учтённый) — не перетираем,
                // манифест хранит одно имя на хэш, второе имя всё равно
                // ссылается на те же байты.
                if(!manifest[hash]) manifest[hash] = item.name;
              });
            }).catch(function(e){
              if(window.Debug) window.Debug.log("reconcileImagesManifest (" + item.name + "): " + (e && e.message ? e.message : e));
            });
          });
        });
        return chain.then(function(){
          return saveImagesManifest(dir, manifest).then(function(){ return manifest; });
        });
      });
    }).catch(function(e){
      manifestReconcilePromise = null; // разрешаем повторить на следующей сверке
      if(window.Debug) window.Debug.log("reconcileImagesManifest: " + (e && e.message ? e.message : e));
      return loadImagesManifest(dir);
    });
    return manifestReconcilePromise;
  }
  // Убирает finalName из манифеста и (если удалось найти хэш) ставит
  // тумбстоун в облаке — вызывается из deleteImageFile и cleanupOrphanedImages
  // ПОСЛЕ того, как файл реально стёрт с диска.
  function recordImageRemoved(finalName){
    return getImagesDirHandle().then(function(dir){
      return loadImagesManifest(dir).then(function(manifest){
        var hash = null;
        Object.keys(manifest).forEach(function(h){
          if(manifest[h] === finalName){ hash = h; delete manifest[h]; }
        });
        return saveImagesManifest(dir, manifest).then(function(){ return hash; });
      });
    }).then(function(hash){
      if(hash && deps.registerFileDeletion) deps.registerFileDeletion("images", hash);
    }).catch(function(e){
      if(window.Debug) window.Debug.log("recordImageRemoved(" + finalName + "): " + (e && e.message ? e.message : e));
    });
  }
  // ---------------------------------------------------------------------
  // Папка с локальными изображениями (READER_PLAN.md, Этап A, шаг 1, 09.09)
  // — независима от облачного хранения ТЕКСТА заметок (тот идёт отдельным
  // путём, см. "Облачное хранение заметок" ниже). Сами байты картинок
  // ВРЕМЕННО и В ЗАШИФРОВАННОМ виде ретранслируются между устройствами
  // через Realtime Database (см. registerFileRegistryAdapter("images", ...)
  // в конце этого файла) — тот же реестр+реле (`files`/`fileBlobs`/
  // `fileRequests`), что и у книг в my.js (TASK_FILE_SYNC_RTDB.md).
  // Firebase Storage в проекте не используется вообще (отменён ещё на
  // уровне решения, раздел 1 того ТЗ) — байты идут base64-строкой прямо в
  // RTDB, точечным GET/PATCH/DELETE, без постоянной подписки на fileBlobs.
  // Раньше это была папка на
  // диске пользователя через File System Access API (showDirectoryPicker) —
  // с системным диалогом выбора, ручным переподключением после отзыва прав
  // и заглушкой-плейсхолдером на этот случай. Теперь это подпапка `images/`
  // в OPFS (Origin Private File System, `navigator.storage.getDirectory()`)
  // — область, которую сам пользователь через файловый менеджер не видит и
  // не выбирает; создаётся автоматически при первом обращении, доступ к ней
  // не запрашивается и не может быть отозван браузером, поэтому весь код
  // "прав"/"переподключения папки" ниже (в отличие от старой версии) не
  // нужен — есть просто handle, который либо уже получен, либо ещё
  // получается (см. getImagesDirHandle).
  // ---------------------------------------------------------------------
  var imagesDirHandle = null;      // FileSystemDirectoryHandle | null (подпапка images/ в OPFS)
  var imagesDirReadyPromise = null; // промис текущего/последнего getImagesDirHandle()
  var imageIndexBuilt = false;     // хоть раз просканировали успешно
  var imageIndexBuilding = false;
  // реестр смонтированных DOM-узлов картинки/плейсхолдера — тем же приёмом,
  // что и linkNodesByHref у ссылок (см. ниже, makeLivePreviewExtension):
  // позволяет ПОДМЕНИТЬ плейсхолдер на настоящую картинку на месте, без
  // пересборки decorations, когда папка подключается уже после того, как
  // заметка отрисована (раздел 9 ТЗ: "без перезагрузки заметки целиком").
  var imageNodesByName = new Map(); // имя_в_нижнем_регистре -> Set<{wrap, img}>
  function registerImageNode(name, entry){
    var set = imageNodesByName.get(name);
    if(!set){ set = new Set(); imageNodesByName.set(name, set); }
    set.add(entry);
  }
  function unregisterImageNode(name, entry){
    var set = imageNodesByName.get(name);
    if(set){ set.delete(entry); if(!set.size) imageNodesByName.delete(name); }
  }
  var IMAGES_WARNED_KEY = "imagesCleanupWarned";
  var imageCleanupInFlight = false;
  // "Продолжить с той же заметки и с того же места" — по решению
  // пользователя от 05.09 (переход на облако) это ТЕПЕРЬ ЛОКАЛЬНАЯ функция
  // устройства, а не синхронизируется между устройствами (раньше ехала
  // файлом через Syncthing вместе с самими заметками — этого канала больше
  // нет). Хранится только в IndexedDB (idbSet("lastNote", ...)).
  var docState = { screen: null, id: null, name: null, cursorPos: 0, scrollPercent: null, updatedAt: 0 };
  var noteInfoOpen = false;       // открыт экран-инструкция «Форматирование заметок» поверх открытой заметки (кнопка «i»)
  var screen = "setup";          // "setup" (нет синхронизации/не готово) | "list" | "editor"
  var attachPickerBusy = false;
  var statusMessage = "", statusIsError = false;
  var openFile = null;           // {id,name,path,text,dirty,cursorPos,scrollPercent}
  var cmView = null;
  var mdEditorImageResizeObserver = null; // пересчёт cm-md-image-float при изменении ширины редактора, см. mountEditor/destroyEditor
  // Какая из ДВУХ боковых вкладок второго набора сейчас показывает
  // содержимое этого модуля — "editor" для "Моих заметок" (set2s_1) и
  // "bookmarks" для вкладки "Закладки" (set2s_2). Обе вкладки делят один и
  // тот же notesMap/nameIndex/openFile.
  var activeMdTab = "editor";

  // ---- закладки заметок (см. ТЗ пользователя: вкладка "Закладки",
  // долгое нажатие в общем списке, кнопка в шапке открытой заметки) —
  // множество имён заметок в нижнем регистре (имена внутри одного
  // "блокнота" уникальны без учёта регистра, см. nameIndex/buildIndex
  // выше, поэтому имени достаточно как ключа — путь/handle не нужны,
  // сама запись при показе списка закладок ищется в nameIndex заново, см.
  // renderBookmarksScreen). Сохраняется в IndexedDB (тем же способом, что
  // и fontSizeStep/dirHandle выше), поэтому переживает перезапуск
  // приложения. ----
  var bookmarkedNames = new Set();
  // какие строки основного списка сейчас показывают кнопку закладки
  // ВРЕМЕННО, после долгого нажатия, хотя заметка ещё не добавлена в
  // закладки (см. ТЗ: "по умолчанию эта кнопка не показывается,
  // показывается только для тех заметок, которые добавлены в закладки" —
  // долгое нажатие раскрывает её для добавления). Живёт только в памяти,
  // сама принадлежность к закладкам хранится в bookmarkedNames выше.
  var revealedBookmarkRows = new Set();
  // те же долгие нажатия, но для СТРОК-ПАПОК в общем списке (см. ТЗ
  // пользователя от 06.09: крестик удаления, как у заметок, только для
  // удаления папки целиком со всем её содержимым) — отдельный Set, чтобы
  // не путать ключи с именами заметок: у папки ключ — её `path` (уникален
  // и стабилен в пределах дерева, в отличие от имени, которое не
  // проверяется на уникальность между папками).
  var revealedFolderDeleteRows = new Set();
  // ---- слушатель прокрутки, скрывающий временно раскрытые кнопки
  // (revealedBookmarkRows/revealedFolderDeleteRows выше) при прокрутке
  // списка "Мои заметки" (ТЗ пользователя от 08.09, второй заход по шагу
  // 1: держал палец, появились кнопки — начал скроллить — кнопки должны
  // спрятаться). Хранится тем же приёмом, что и mdEditorScrollContainer/
  // mdEditorScrollHandler ниже (у редактора заметки) — старый слушатель
  // снимается перед тем, как повесить новый, иначе при каждом
  // renderListScreen() на #settingsTabContent копился бы очередной
  // дубликат (сам контейнер не пересоздаётся между рендерами вкладки,
  // меняется только его innerHTML).
  var mdListRevealScrollContainer = null;
  var mdListRevealScrollHandler = null;

  // Оборачивает текущее выделение в CodeMirror маркерами форматирования
  // (см. кнопки "Ж"/"К"/"П"/"Ч" в renderEditorScreen выше и ТЗ
  // пользователя от 31.08). Если выделения нет — ничего не делает
  // (оборачивать в пустые маркеры нечего). После вставки курсор/выделение
  // переносится на обёрнутый текст (это внутреннее состояние CM,
  // state.selection, живёт и без DOM-фокуса).
  // БЕЗ cmView.focus() (убран 14.09, ТЗ пользователя): раньше эта строка
  // возвращала DOM-фокус редактору, чтобы можно было сразу продолжить
  // печатать — но на телефоне DOM-фокус на CodeMirror автоматически
  // поднимает системную клавиатуру, а preventDefault на mousedown/click
  // кнопок попапа (см. bindFormatBtn) её не останавливает, потому что
  // фокус здесь ставился программно, уже ПОСЛЕ этих событий. Из-за этого
  // при каждом выборе стиля в попапе "Ж/К/П/Ч" клавиатура выезжала заново
  // и перекрывала сам попап. dispatch() выше обновляет и текст, и рендер
  // CM независимо от фокуса — визуально обёртка применяется как и раньше,
  // просто без принудительного фокуса и без непрошеной клавиатуры.
  function wrapCmSelection(prefix, suffix){
    if(!cmView) return;
    var sel = cmView.state.selection.main;
    if(sel.from === sel.to) return;
    var text = cmView.state.sliceDoc(sel.from, sel.to);
    cmView.dispatch({
      changes: { from: sel.from, to: sel.to, insert: prefix + text + suffix },
      selection: { anchor: sel.from, head: sel.from + prefix.length + text.length + suffix.length }
    });
  }

  // Маркер по удержанию в режиме чтения (14.10): удержание 250 мс на слове подсвечивает его, протяжка пальца вниз/вверх
  // растягивает подсветку по словам в пределах абзаца (строки CodeMirror), при отпускании слова оборачиваются в «==»
  // (то же, что кнопка-маркер). Движок жеста — window.LTHold из my.js (run/hlRender/hlClear); здесь только сессия на
  // координатах CodeMirror. Работает ТОЛЬКО пока включён режим чтения/полноэкранный (см. getReadingModeActive,
  // getFullscreenModeActive); в обычном редактировании долгое нажатие остаётся системным (каретка, выделение).
  function bindNoteHoldMarker(view){
    // Общая подготовка для удержания (касание) и правого клика (мышь / «Меню»): {session, commit} или null, если здесь маркер не нужен.
    function prepare(e){
      if(!window.LTHold) return null;
      if(!(getReadingModeActive() || getFullscreenModeActive())) return null;
      // В режиме кода («Переключить режим кода») удержание ничего не подчёркивает: маркер «==» только при закрытом режиме кода.
      if(codeMode) return null;
      var tg = e.target;
      if(tg && tg.closest && tg.closest("a, button, input, select, textarea")) return null;
      var a = null, lx = 0, ly = 0;
      function wordAt(pos){ return view.state.wordAt(pos); }
      function render(from, to){
        var d1 = view.domAtPos(from), d2 = view.domAtPos(to), r = document.createRange();
        try { r.setStart(d1.node, d1.offset); r.setEnd(d2.node, d2.offset); } catch(eR){ return; }
        window.LTHold.hlRender(r, view.scrollDOM, "fmt");
      }
      function update(){
        if(!a) return;
        var pos = view.posAtCoords({ x: lx, y: ly });
        if(pos == null) return;
        var from = a.from, to = a.to;
        if(pos < a.from){
          if(pos < a.line.from) from = a.line.from;
          else { var w = wordAt(pos); from = (w && w.from >= a.line.from) ? w.from : pos; }
        } else if(pos > a.to){
          if(pos > a.line.to) to = a.line.to;
          else { var w2 = wordAt(pos); to = (w2 && w2.to <= a.line.to) ? w2.to : pos; }
        }
        a.cur = { from: from, to: to };
        render(from, to);
      }
      var session = {
        begin: function(x, y){
          var pos = view.posAtCoords({ x: x, y: y });
          if(pos == null) return false;
          var line = view.state.doc.lineAt(pos);
          var w = wordAt(pos);
          if(!w || w.empty || w.from < line.from || w.to > line.to) return false;
          var re = /==([^=\n]+?)==/g, m;
          while((m = re.exec(line.text))){
            var ms = line.from + m.index, me = ms + m[0].length;
            if(pos >= ms && pos <= me) return false; // слово уже выделено маркером
          }
          a = { from: w.from, to: w.to, line: line, cur: { from: w.from, to: w.to } };
          lx = x; ly = y;
          render(w.from, w.to);
          return true;
        },
        move: function(x, y){ lx = x; ly = y; update(); },
        update: update,
        end: function(){ var c = a && a.cur; a = null; window.LTHold.hlClear(); return c; },
        cancel: function(){ a = null; window.LTHold.hlClear(); }
      };
      function commit(c){
        if(!c) return;
        var from = c.from, to = c.to, txt = view.state.sliceDoc(from, to);
        var lead = txt.length - txt.replace(/^\s+/, "").length;
        var trail = txt.length - txt.replace(/\s+$/, "").length;
        from += lead; to -= trail;
        if(from >= to) return;
        if(view.state.sliceDoc(from, to).indexOf("==") !== -1) return;
        view.dispatch({ changes: [{ from: from, insert: "==" }, { from: to, insert: "==" }] });
      }
      return { session: session, commit: commit };
    }
    view.dom.addEventListener("touchstart", function(e){
      if(!e.touches || e.touches.length !== 1) return;
      var h = prepare(e);
      if(!h) return;
      window.LTHold.run(e, view.contentDOM, h.session, h.commit, view.scrollDOM);
    }, { passive: true });
    // правый клик мышью / клавиша «Меню» — то же, что удержание (отмечается слово под указателем), но сразу
    view.dom.addEventListener("contextmenu", function(e){
      if(!window.LTPress || !window.LTPress.fromMouse(e)) return;
      var h = prepare(e);
      if(!h) return;
      e.preventDefault();
      if(!h.session.begin(e.clientX, e.clientY)) return;
      h.commit(h.session.end());
    });
  }

  // ---------------------------------------------------------------------
  // Доступ к папке `images/` в OPFS (READER_PLAN.md, шаг 1, 09.09).
  // navigator.storage.getDirectory() возвращает корень origin-приватного
  // хранилища без диалога и без запроса прав — getDirectoryHandle с
  // {create:true} создаёт подпапку `images/`, если её ещё не было. Никакого
  // queryPermission/requestPermission здесь не нужно: OPFS не спрашивает
  // разрешения и не отзывает их (в отличие от File System Access API,
  // который использовался раньше) — по крайней мере на устройстве получить
  // handle получится всегда, если только сам браузер не поддерживает OPFS
  // вовсе. imagesDirReadyPromise — чтобы параллельные вызовы (например,
  // клик по скрепке "Вставить картинку" сразу после старта модуля) не
  // порождали несколько параллельных getDirectoryHandle().
  // ---------------------------------------------------------------------
  function getImagesDirHandle(){
    if(imagesDirHandle) return Promise.resolve(imagesDirHandle);
    if(!imagesDirReadyPromise){
      if(!navigator.storage || !navigator.storage.getDirectory){
        imagesDirReadyPromise = Promise.reject(new Error("Браузер не поддерживает OPFS."));
      } else {
        imagesDirReadyPromise = navigator.storage.getDirectory().then(function(root){
          return root.getDirectoryHandle("images", { create: true });
        }).then(function(handle){
          imagesDirHandle = handle;
          return handle;
        }).catch(function(e){
          imagesDirReadyPromise = null; // разрешаем попробовать ещё раз позже
          throw e;
        });
      }
    }
    return imagesDirReadyPromise;
  }

  // Вызывается один раз при старте модуля (см. конец файла) — получает
  // handle папки images/ в OPFS и сразу же строит индекс картинок и
  // запускает корзину сирот, если пора (см. maybeRunImageCleanup ниже).
  // Никакого системного диалога и жеста пользователя для этого не нужно.
  function initImagesStorage(){
    return getImagesDirHandle().then(function(){
      return buildImageIndex().then(maybeRunImageCleanup);
    }).catch(function(e){
      if(window.Debug) window.Debug.log("initImagesStorage: " + (e && e.message ? e.message : e));
    });
  }

  // Рекурсивный обход папки с изображениями — собирает ПЛОСКИЙ индекс
  // имя_в_нижнем_регистре -> {handle, name} по всем вложенным подпапкам
  // (раздел 8 ТЗ: "поиск... по всем подпапкам рекурсивно"), без привязки к
  // какой-либо конкретной подпапке (в отличие от старой схемы с
  // обязательной "files"). Коллизия имени между разными подпапками
  // (одинаковое имя файла в двух местах) разрешается в пользу
  // последнего найденного — на практике это не должно происходить, т.к.
  // ![[имя]] в заметках и так не различает подпапки.
  function buildImageIndex(){
    if(!imagesDirHandle) return Promise.resolve();
    imageIndexBuilding = true;
    var newIndex = new Map();
    function walk(dirHandle){
      return dirHandle.entries ? walkEntries(dirHandle) : Promise.resolve();
    }
    async function walkEntries(dirHandle){
      // Правка 06.09: ошибка чтения ОДНОЙ подпапки/файла (например, права
      // пропали именно на неё, или временный сбой файловой системы)
      // раньше роняла весь обход целиком — .catch() у всей цепочки внизу
      // ловил это, и newIndex НИКОГДА не применялся (imageIndex оставался
      // старым), из-за чего файлы, добавленные в папку после последнего
      // ПОЛНОСТЬЮ успешного скана, навсегда оставались заглушкой, хотя
      // реально лежали на диске. Теперь сбой одной подпапки просто
      // пропускает её (с логом в Debug) и не мешает остальному дереву —
      // всё, что реально прочиталось, попадает в индекс.
      try{
        for await (var entry of dirHandle.entries()){
          var name = entry[0], handle = entry[1];
          if(handle.kind === "directory"){
            await walkEntries(handle);
          } else if(handle.kind === "file" && IMAGE_EXT_RE.test(name)){
            newIndex.set(name.toLowerCase(), { handle: handle, name: name });
          }
        }
      } catch(e){
        if(window.Debug) window.Debug.log("buildImageIndex: подпапка \"" + (dirHandle && dirHandle.name) + "\" не прочиталась целиком: " + (e && e.message ? e.message : e));
      }
    }
    return walk(imagesDirHandle).then(function(){
      imageIndex = newIndex;
      imageIndexBuilt = true;
      imageIndexBuilding = false;
      // Сбрасываем только кэш НЕУДАЧНЫХ попыток (error:true) — успешные
      // url-записи трогать не нужно, blob-URL всё ещё валиден. Без этого
      // сброса loadImageInto (см. выше) навсегда отдаёт плейсхолдер для
      // файла, который хоть раз не нашёлся в индексе, даже после
      // успешного переподключения папки (правка 06.09, баг с "мёртвым"
      // плейсхолдером после клика по скрепке внутри самого плейсхолдера).
      imageUrlCache.forEach(function(v, k){
        if(v && v.error) imageUrlCache.delete(k);
      });
      refreshMountedImageNodes();
    }).catch(function(e){
      imageIndexBuilding = false;
      setStatus("Не удалось прочитать папку с изображениями: " + (e && e.message ? e.message : e), true);
    });
  }

  // READER_PLAN.md, Этап B, шаг 5 (11.09) — плоский список байтов всех
  // картинок для общего ZIP-бэкапа (кнопка "Скачать" в модалке
  // синхронизации, см. bindExportButton в my.js). Переиспользует уже
  // построенный imageIndex (см. buildImageIndex выше) — если индекс ещё
  // не готов (экспорт запущен раньше initImagesStorage), сперва строит
  // его. Подпапки в индексе уже развёрнуты в плоский список (см.
  // комментарий у buildImageIndex) — в архив картинки кладутся тем же
  // плоским списком, без вложенных путей. Возвращает
  // Promise<Array<{name, data:Uint8Array}>>, при ошибке — пустой массив
  // (не должна ронять остальной экспорт).
  function getImageFilesForExport(){
    return getImagesDirHandle().then(function(){
      return imageIndexBuilt ? Promise.resolve() : buildImageIndex();
    }).then(function(){
      var entries = [];
      imageIndex.forEach(function(item){ entries.push(item); });
      // Каждый файл читаем со своим .catch: сбой одного файла (например,
      // гонка с корзиной сирот, физически удаляющей файл в этот же момент)
      // не должен ронять Promise.all целиком и обнулять экспорт остальных,
      // исправных картинок (баг от 14.09) — сбойный файл просто пропускаем
      // (null), затем отфильтровываем пропуски.
      return Promise.all(entries.map(function(item){
        return item.handle.getFile().then(function(f){ return f.arrayBuffer(); }).then(function(buf){
          return { name: item.name, data: new Uint8Array(buf) };
        }).catch(function(e){
          if(window.Debug) window.Debug.log("getImageFilesForExport (" + item.name + "): " + (e && e.message ? e.message : e));
          return null;
        });
      })).then(function(results){
        return results.filter(function(r){ return r !== null; });
      });
    }).catch(function(e){
      if(window.Debug) window.Debug.log("getImageFilesForExport: " + (e && e.message ? e.message : e));
      return [];
    });
  }

  // Собирает разметку плейсхолдера прямо внутри wrapEl (переиспользуем
  // тот же <span>, а не пересоздаём его — иначе он выпал бы из
  // imageNodesByName). Форма/цвет — раздел 9 ТЗ: прямоугольник 16:9,
  // скруглённые углы, прозрачный фон, тонкая рамка в тон обычной
  // (см. .cm-md-image-missing* в components.css), без акцентного цвета
  // (это обычное ожидаемое состояние, не ошибка). На уровне модуля (не
  // внутри makeLivePreviewExtension), т.к. вызывается и из ImageWidget
  // (там), и из refreshMountedImageNodes (здесь, вне CodeMirror-области
  // видимости).
  // С переходом на OPFS (READER_PLAN.md, шаг 1, 09.09) папка `images/`
  // доступна всегда и не требует подключения/переподтверждения прав —
  // единственная причина показать эту заглушку теперь в том, что файла с
  // таким именем реально нет в OPFS (был удалён, или ссылка битая).
  // Кнопки-скрепки для переподключения папки здесь больше нет — нечего
  // переподключать (раньше была, см. историю проекта:
  // reconnectPlaceholderImagesFolder/pickNewImagesFolder — оба убраны в
  // этом же шаге).
  function buildImagePlaceholder(wrapEl, name){
    wrapEl.className = "cm-md-image-wrap cm-md-image-missing";
    wrapEl.innerHTML = '<span class="cm-md-image-missing-caption"></span>';
    var captionEl = wrapEl.querySelector(".cm-md-image-missing-caption");
    captionEl.textContent = "Изображение не найдено";
    // Правка 06.09 №4 (сохранена и здесь): стиль подписи задан ЗДЕСЬ,
    // напрямую через .style, а не только через класс
    // .cm-md-image-missing-caption в CSS — подпись трижды подряд не
    // показывалась на устройстве пользователя при том, что класс и цвет в
    // CSS были на вид верными; раз причина не находится по коду,
    // инлайн-стиль исключает саму возможность, что её перебивает какое-то
    // не найденное правило каскада (специфичность инлайн-стиля выше
    // любого класса).
    captionEl.style.cssText = "min-width:0;font-family:'Palatino Linotype',Georgia,serif;" +
      "font-size:13px;font-style:italic;color:#6b5d4f;text-align:center;" +
      "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:inline-block;";
  }
  // Подменяет содержимое wrapEl на настоящую картинку — общая точка и
  // для первого показа, и для "починки" плейсхолдера на месте (см.
  // refreshMountedImageNodes ниже).
  function setWrapToImage(wrapEl, url, name){
    wrapEl.className = "cm-md-image-wrap";
    wrapEl.innerHTML = "";
    var img = document.createElement("img");
    img.className = "cm-md-image";
    img.alt = name;
    // Реальный размер (а значит и решение float/block) известен только
    // после загрузки. requestAnimationFrame — чтобы clientWidth строки
    // успел посчитаться после того, как узел реально встал в DOM.
    img.addEventListener("load", function(){
      requestAnimationFrame(function(){ applyImageFloatLayout(wrapEl); });
    });
    img.src = url;
    // Клик по картинке в заметке — полноэкранный просмотр с зумом (см.
    // openImageViewer ниже). stopPropagation, чтобы клик не долетал до
    // общего обработчика редактора (handleMouseDown) — тот и так
    // игнорирует этот виджет (ignoreEvent у ImageWidget), но на всякий
    // случай, раз здесь вешаем свой независимый слушатель.
    img.addEventListener("click", function(ev){
      ev.stopPropagation();
      openImageViewer(url, name);
    });
    wrapEl.appendChild(img);
    if(wrapEl.mdImageEntry) wrapEl.mdImageEntry.loaded = true;
  }
  // Множество имён, для которых сейчас уже идёт чтение файла (getFile()) —
  // ключ и здесь, и в imageUrlCache/imageIndex один и тот же
  // (имя_в_нижнем_регистре). Нужно, чтобы НЕ запускать второе параллельное
  // чтение того же файла, если loadImageInto вызвали на него ещё раз, пока
  // первое чтение не завершилось (например, из-за повторного
  // refreshMountedImageNodes — см. cleanupOrphanedImages ниже: если бы оба
  // чтения пошли параллельно с разными handle на один файл, конкурентный
  // обход директории мог подвесить оба навсегда, оставляя wrap в
  // состоянии "loading" без кнопки и без картинки).
  var imageLoadPromises = new Map();
  function loadImageInto(name, wrapEl){
    var key = name.toLowerCase();
    var cached = imageUrlCache.get(key);
    if(cached){
      if(cached.url) setWrapToImage(wrapEl, cached.url, name);
      else {
        buildImagePlaceholder(wrapEl, name);
        if(wrapEl.mdImageEntry) wrapEl.mdImageEntry.loaded = false;
      }
      return;
    }
    var found = imageIndex && imageIndex.get(key);
    if(!found){
      imageUrlCache.set(key, { error: true });
      buildImagePlaceholder(wrapEl, name);
      if(wrapEl.mdImageEntry) wrapEl.mdImageEntry.loaded = false;
      return;
    }
    wrapEl.className = "cm-md-image-wrap cm-md-image-loading";
    wrapEl.innerHTML = "";
    var pending = imageLoadPromises.get(key);
    if(!pending){
      pending = found.handle.getFile().then(function(f){
        var result = { url: URL.createObjectURL(f) };
        imageUrlCache.set(key, result);
        return result;
      }).catch(function(){
        var result = { error: true };
        imageUrlCache.set(key, result);
        return result;
      });
      pending.then(function(){ imageLoadPromises.delete(key); });
      imageLoadPromises.set(key, pending);
    }
    pending.then(function(result){
      if(result.url) setWrapToImage(wrapEl, result.url, name);
      else {
        buildImagePlaceholder(wrapEl, name);
        if(wrapEl.mdImageEntry) wrapEl.mdImageEntry.loaded = false;
      }
    });
  }

  // Точечно подгружает картинку в УЖЕ смонтированные плейсхолдеры/узлы
  // (см. imageNodesByName/registerImageNode выше) после того, как индекс
  // пересобрался — без пересборки CodeMirror decorations и без перезагрузки
  // заметки целиком (раздел 9 ТЗ). Чинит только те узлы, у которых сейчас
  // нет валидного <img> (плейсхолдер "не найдено") — уже загруженную
  // картинку трогать незачем.
  function refreshMountedImageNodes(){
    imageNodesByName.forEach(function(set, key){
      set.forEach(function(entry){
        if(entry.loaded) return;
        loadImageInto(entry.name, entry.wrap);
      });
    });
  }

  // ---------------------------------------------------------------------
  // Полноэкранный просмотр вставленной в заметку картинки (клик по
  // .cm-md-image, см. setWrapToImage выше). Масштаб — колёсиком мыши или
  // сведением/разведением пальцев, перетаскивание — мышью или пальцем
  // (единый код через Pointer Events: и мышь, и палец приходят одним и
  // тем же набором событий, второй одновременный указатель — это щипок).
  // Выход — клик мимо картинки (по фону) или кнопка/жест "Назад" на
  // Android; клик по самой картинке просмотр не закрывает.
  //
  // "Назад" регистрируется в ОБЩЕМ стеке навигации приложения через
  // window.AppNav.push (см. pushMdNav выше и window.AppNav в my.js) — тем
  // же приёмом, что и открытие самой заметки (openNoteById). Раньше здесь
  // был отдельный самодельный history.pushState/popstate — из-за этого
  // ОДНО нажатие "назад" срабатывало сразу в двух местах: и в своём
  // слушателе (закрывал просмотр), и в общем слушателе my.js (снимал со
  // стека и откатывал шаг "открыть заметку"), так что "назад" закрывало
  // просмотр И одновременно уводило в список заметок за одно нажатие.
  // Через AppNav такого нет: это одна запись в ОДНОМ общем стеке, "назад"
  // снимает только её.
  //
  // Клик мимо картинки закрывает оверлей напрямую, не трогая историю —
  // как и у остальных "отмен по клику" в этом файле (см. finish(false) в
  // startRename): оставшаяся запись в стеке потом съест один лишующий
  // назад, который ничего не покажет — тот же принятый в этом файле
  // компромисс, что и у отмены переименования, а не баг именно здесь.
  // ---------------------------------------------------------------------
  var imgViewerState = null; // не null, пока оверлей открыт
  function closeImageViewer(){
    var st = imgViewerState;
    if(!st) return;
    imgViewerState = null;
    if(st.overlay.parentNode) st.overlay.parentNode.removeChild(st.overlay);
  }
  // Кнопка "Поделиться" в полноэкранном просмотре (ТЗ пользователя от
  // 15.09) — работает и для картинок заметок, и для картинок книжного
  // ридера, и для картинок задач: все они попадают сюда через один и тот
  // же openImageViewer(url, name), где url — blob:-ссылка на файл из OPFS
  // (см. loadImageUrl/imageUrlCache выше). fetch по blob:-ссылке отдаёт
  // обратно тот же Blob без повторного чтения файла с диска — так из
  // ссылки восстанавливается File для navigator.share. Кнопка добавляется
  // в разметку только если браузер вообще поддерживает Web Share API —
  // на неподдерживающих браузерах (десктоп, старые Android-браузеры) её
  // просто нет, вместо неактивной кнопки с алертом. Правка от 15.09:
  // кнопка перенесена из правого верхнего угла в правый нижний — до
  // верхнего угла неудобно дотягиваться одной рукой при просмотре.
  function shareViewedImage(url, name){
    var fileName = name || "image.jpg";
    fetch(url).then(function(r){ return r.blob(); }).then(function(blob){
      var file = new File([blob], fileName, { type: blob.type || "image/jpeg" });
      if(navigator.canShare && !navigator.canShare({ files: [file] })){
        return;
      }
      return navigator.share({ files: [file], title: fileName });
    }).catch(function(err){
      // AbortError — пользователь сам закрыл системное меню "Поделиться",
      // это не ошибка.
      if(err && err.name !== "AbortError") console.error("Не удалось поделиться картинкой:", err);
    });
  }
  function openImageViewer(url, name){
    if(imgViewerState) closeImageViewer();
    var overlay = document.createElement("div");
    overlay.className = "mdeditor-imgview-overlay";
    var img = document.createElement("img");
    img.className = "mdeditor-imgview-img";
    img.alt = name || "";
    overlay.appendChild(img);
    if(navigator.share){
      var shareBtn = document.createElement("button");
      shareBtn.type = "button";
      shareBtn.className = "mdeditor-imgview-share-btn";
      shareBtn.title = "Поделиться";
      shareBtn.innerHTML = SHARE_ICON_SVG;
      shareBtn.style.cssText = "position:fixed;bottom:16px;right:16px;width:44px;height:44px;" +
        "border-radius:50%;background:rgba(0,0,0,0.55);border:none;color:#fff;" +
        "display:flex;align-items:center;justify-content:center;z-index:10001;padding:0;";
      shareBtn.addEventListener("click", function(ev){
        ev.stopPropagation();
        shareViewedImage(url, name);
      });
      overlay.appendChild(shareBtn);
    }
    document.body.appendChild(overlay);

    var scale = 1, tx = 0, ty = 0, fitW = 0, fitH = 0;
    function applyTransform(){
      img.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + scale + ")";
    }
    // Размер картинки "по размеру экрана" (до зума) — нужен для того,
    // чтобы ограничивать перетаскивание (clamp ниже), меряем без
    // текущего transform, иначе зум/сдвиг исказили бы измерение.
    function measureFit(){
      var prevTransform = img.style.transform;
      img.style.transform = "none";
      var r = img.getBoundingClientRect();
      fitW = r.width; fitH = r.height;
      img.style.transform = prevTransform;
    }
    function clamp(){
      var vw = window.innerWidth, vh = window.innerHeight;
      var maxX = Math.max(0, (fitW * scale - vw) / 2);
      var maxY = Math.max(0, (fitH * scale - vh) / 2);
      tx = Math.max(-maxX, Math.min(maxX, tx));
      ty = Math.max(-maxY, Math.min(maxY, ty));
    }
    // Держит одну и ту же точку картинки под курсором/пальцами при смене
    // масштаба (иначе зум "уезжал" бы от того места, куда смотрит
    // пользователь) — prevX/prevY и newX/newY совпадают для колёсика
    // мыши (курсор не двигается), но различаются при щипке (двигаются
    // оба пальца, и середина между ними вместе с ними).
    function zoomAt(prevX, prevY, newX, newY, factor){
      var cx = window.innerWidth / 2, cy = window.innerHeight / 2;
      var ix = (prevX - cx - tx) / scale, iy = (prevY - cy - ty) / scale;
      scale = Math.max(1, Math.min(8, scale * factor));
      tx = (newX - cx) - ix * scale;
      ty = (newY - cy) - iy * scale;
      if(scale <= 1){ scale = 1; tx = 0; ty = 0; }
      clamp();
      applyTransform();
    }
    img.addEventListener("load", measureFit);
    img.src = url;
    if(img.complete) measureFit();

    img.addEventListener("wheel", function(ev){
      ev.preventDefault();
      // щипок тачпада приходит с ctrlKey и мелкими шагами — ему нужен больший коэффициент
      var factor = ev.ctrlKey ? Math.exp(-Math.max(-30, Math.min(30, ev.deltaY)) * 0.01) : Math.exp(-ev.deltaY * 0.0015);
      zoomAt(ev.clientX, ev.clientY, ev.clientX, ev.clientY, factor);
    }, { passive: false });

    var activePointers = new Map(); // pointerId -> {x,y}, 1 = перетаскивание, 2 = щипок
    var pinchPrevDist = 0, pinchPrevMid = null;
    function midOf(a, b){ return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
    function distOf(a, b){ return Math.hypot(a.x - b.x, a.y - b.y); }
    img.addEventListener("pointerdown", function(ev){
      ev.stopPropagation();
      img.setPointerCapture(ev.pointerId);
      activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if(activePointers.size === 2){
        var pts = Array.from(activePointers.values());
        pinchPrevDist = distOf(pts[0], pts[1]);
        pinchPrevMid = midOf(pts[0], pts[1]);
      }
      img.classList.add("mdeditor-imgview-dragging");
    });
    img.addEventListener("pointermove", function(ev){
      if(!activePointers.has(ev.pointerId)) return;
      var prev = activePointers.get(ev.pointerId);
      activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if(activePointers.size === 1){
        tx += ev.clientX - prev.x;
        ty += ev.clientY - prev.y;
        clamp();
        applyTransform();
      } else if(activePointers.size === 2){
        var pts = Array.from(activePointers.values());
        var newDist = distOf(pts[0], pts[1]);
        var newMid = midOf(pts[0], pts[1]);
        if(pinchPrevDist > 0 && pinchPrevMid){
          zoomAt(pinchPrevMid.x, pinchPrevMid.y, newMid.x, newMid.y, newDist / pinchPrevDist);
        }
        pinchPrevDist = newDist;
        pinchPrevMid = newMid;
      }
    });
    function endPointer(ev){
      activePointers.delete(ev.pointerId);
      if(activePointers.size < 2){ pinchPrevDist = 0; pinchPrevMid = null; }
      if(activePointers.size === 0) img.classList.remove("mdeditor-imgview-dragging");
    }
    img.addEventListener("pointerup", endPointer);
    img.addEventListener("pointercancel", endPointer);

    // Клик по самой картинке просмотр не закрывает (иначе им нельзя было
    // бы пользоваться) — закрытие только по клику вне картинки, на фон.
    img.addEventListener("click", function(ev){ ev.stopPropagation(); });
    overlay.addEventListener("click", function(){ closeImageViewer(); });

    if(window.AppNav && typeof window.AppNav.push === "function"){
      window.AppNav.push(closeImageViewer);
    }
    imgViewerState = { overlay: overlay };
  }

  // Разовое предупреждение (раздел 8 ТЗ) — с 19.09 единая плашка-
  // подтверждение my.js (window.AppConfirmBar, см. её же у confirmDeleteNote
  // ниже), раньше была карточка .mdeditor-cleanup-overlay/-card.
  function showImagesFirstConnectWarning(callback){
    window.AppConfirmBar.open(
      "Изображения, которых нет в заметках, будут удаляться из этой папки. Продолжить?",
      function(){ callback(true); },
      { yesTitle:"Продолжить", onCancel:function(){ callback(false); } }
    );
  }

  // Гарантирует, что handle папки images/ в OPFS получен, прежде чем
  // открывать выбор файла картинки (кнопка-скрепка "Вставить картинку", см.
  // insertImageAtCursor ниже) — обычно он уже получен при старте модуля
  // (см. initImagesStorage), это просто подстраховка на случай, если клик
  // пришёлся раньше, чем тот успел отработать. Никакого системного диалога
  // выбора папки и никакого пользовательского жеста для этого не нужно —
  // единственная причина вернуть false — реальная ошибка доступа к OPFS.
  function ensureImagesReady(){
    return getImagesDirHandle().then(function(){ return true; }).catch(function(){ return false; });
  }

  // Подбирает свободное имя файла картинки вида "имя (2).ext", "имя (3).ext",
  // с сохранением расширения.
  function suggestFreeImageName(name){
    var extM = /^(.*)(\.[^.]+)$/.exec(name);
    var base = extM ? extM[1] : name, ext = extM ? extM[2] : "";
    var m = /^(.*) \((\d+)\)$/.exec(base);
    var stem = m ? m[1] : base;
    var n = m ? Number(m[2]) + 1 : 2;
    var candidate;
    do{
      candidate = stem + " (" + n + ")" + ext;
      n++;
    } while(imageIndex.has(candidate.toLowerCase()));
    return candidate;
  }

  // Отдаёт blob-URL картинки по имени (та же папка images/ и тот же кэш
  // URL — imageUrlCache/imageIndex/imageLoadPromises, — что использует
  // "Мой блокнот" для превью "![[имя]]" в живом просмотре, см.
  // loadImageInto выше) — используется задачами/комментариями (my.js,
  // hydrateTaskImages) для показа вставленных туда картинок без
  // собственного доступа к внутренностям этого модуля. Promise<string|null>
  // (null — картинки с таким именем нет в images/ или её не удалось
  // прочитать).
  function getImageBlobUrl(name){
    var key = name.toLowerCase();
    var cached = imageUrlCache.get(key);
    if(cached) return Promise.resolve(cached.url || null);
    var found = imageIndex && imageIndex.get(key);
    if(!found) return Promise.resolve(null);
    var pending = imageLoadPromises.get(key);
    if(!pending){
      pending = found.handle.getFile().then(function(f){
        var result = { url: URL.createObjectURL(f) };
        imageUrlCache.set(key, result);
        return result;
      }).catch(function(){
        var result = { error: true };
        imageUrlCache.set(key, result);
        return result;
      });
      pending.then(function(){ imageLoadPromises.delete(key); });
      imageLoadPromises.set(key, pending);
    }
    return pending.then(function(result){ return result.url || null; });
  }

  // Копирует выбранный файл В КОРЕНЬ подключённой папки с изображениями
  // (раздел 8 ТЗ: без принудительной подпапки) и вставляет "![[имя]]" в
  // позицию курсора текущей заметки. Имя, уже занятое в imageIndex (в т.ч.
  // в другой подпапке — индекс плоский по всей папке), получает суффикс
  // "(2)" и т.д. через suggestFreeImageName выше, а не молча
  // перезаписывает существующий файл.
  // Место вставки запоминается в момент нажатия на скрепку (imageInsertTarget): пока открыт системный выбор файла,
  // приложение уходит на паузу, __ltOnAppPause уничтожает редактор (flushPendingMdEditorEdit → destroyEditor,
  // cmView = null), а после возврата он пересобирается с задержкой — поэтому вставка ждёт новый cmView.
  var imageInsertTarget = null; // { file: openFile, from, to }
  function rememberImageInsertTarget(){
    imageInsertTarget = null;
    if(!openFile) return;
    var from = typeof openFile.cursorPos === "number" ? openFile.cursorPos : 0, to = from;
    if(cmView){
      try{ var sel = cmView.state.selection.main; from = sel.from; to = sel.to; }catch(e){}
    }
    imageInsertTarget = { file: openFile, from: from, to: to };
  }
  // Имя файла от системного выбора Android бывает пустым, без расширения («image:1234») или со знаками, ломающими ![[…]]
  function imageFileNameFor(file){
    var n = String(file.name || "").replace(/[\[\]\/\\:*?"<>|]/g, "_").replace(/^\s+|\s+$/g, "");
    if(!/\.[A-Za-z0-9]{2,5}$/.test(n)){
      var t = String(file.type || "").toLowerCase();
      var ext = t === "image/png" ? ".png" : t === "image/gif" ? ".gif" : t === "image/webp" ? ".webp" : t === "image/heic" ? ".heic" : t === "image/svg+xml" ? ".svg" : ".jpg";
      n = (n || ("image-" + Date.now())) + ext;
    }
    return n;
  }
  function placeImageLink(target, insertText, tries){
    tries = tries || 0;
    var f = target.file;
    if(openFile === f && screen === "editor" && !noteInfoOpen){
      if(cmView && !editorNotMounted()){
        var len = cmView.state.doc.length;
        var from = Math.min(target.from, len), to = Math.min(Math.max(target.to, from), len);
        cmView.dispatch({
          changes: { from: from, to: to, insert: insertText },
          selection: { anchor: from + insertText.length }
        });
        cmView.focus();
        return;
      }
      if(tries < 80){ setTimeout(function(){ placeImageLink(target, insertText, tries + 1); }, 100); return; }
    }
    // редактор не собрался (или заметку уже закрыли) — ссылка пишется прямо в текст заметки
    var t = String(f.text || "");
    var a = Math.min(target.from, t.length), b = Math.min(Math.max(target.to, a), t.length);
    f.text = t.slice(0, a) + insertText + t.slice(b);
    f.cursorPos = a + insertText.length;
    f.dirty = false;
    editNoteRecordText(f.id, f.text);
    if(openFile === f && screen === "editor" && !noteInfoOpen) remountEditorInPlace(null);
  }
  var plusMenuBound = false;
  // «+ → Таймер»: окно создаёт новый таймер, запись кладётся на место курсора; сама запись — единственное место, где таймер хранится.
  // Перед записью и после неё при необходимости ставится перевод строки: карточка стоит отдельной строкой, текст ниже её обтекает.
  function addNoteTimerAtCursor(){
    rememberImageInsertTarget(); // место вставки запоминается до окна: пока оно открыто, редактор может пересобраться
    var target = imageInsertTarget;
    imageInsertTarget = null;
    if(!target || !target.file){ setStatus("Не удалось добавить таймер: заметка не открыта.", true); return; }
    openNoteTimerDialog({ title: "", seconds: 300 }, function(r){
      var full = (cmView && openFile === target.file) ? cmView.state.doc.toString() : String(target.file.text || "");
      var before = target.from > 0 ? full.charAt(target.from - 1) : "\n";
      var after = full.charAt(target.to);
      var ins = (before === "\n" ? "" : "\n") + noteTimerToken(newNoteTimerId(), r.seconds, r.title) + (after === "\n" ? "" : "\n");
      placeImageLink(target, ins, 0);
    });
  }
  // «+ → Задача»: на место курсора ложится строка «- [ ] » (та же разметка, что рисуется задачей с кнопками, см. TASK_LINE_RE). Выделенный
  // текст становится текстом задачи. Строка всегда отдельная: перед ней и после неё при необходимости ставится перевод строки.
  function addNoteTaskAtCursor(){
    rememberImageInsertTarget();
    var target = imageInsertTarget;
    imageInsertTarget = null;
    if(!target || !target.file){ setStatus("Не удалось добавить задачу: заметка не открыта.", true); return; }
    var full = (cmView && openFile === target.file) ? cmView.state.doc.toString() : String(target.file.text || "");
    var before = target.from > 0 ? full.charAt(target.from - 1) : "\n";
    var after = full.charAt(target.to);
    var sel = full.slice(target.from, target.to).replace(/\s*\n\s*/g, " ").trim();
    var taskLine = "- [ ] " + sel;
    if(noteTasksApi){
      // сразу настоящая задача во «Входящих»; без выделенного текста — пустая, и в её карточке сразу открывается правка
      var tid = sel ? noteTasksApi.createWithText(sel) : noteTasksApi.createFresh();
      ntSync[tid] = { line: sel, rec: noteTaskMirror(sel), checked: false };
      if(!sel) pendingNoteTaskEdit[tid] = true;
      taskLine = buildNoteTaskLine("- [", false, sel, tid);
    }
    var ins = (before === "\n" ? "" : "\n") + taskLine + (after === "" || after === "\n" ? "" : "\n");
    placeImageLink(target, ins, 0);
  }
  // «+ → Голосовая запись»: полоска записи — в taskfiles.js; готовая запись вставляется как обычный файл туда, где сейчас курсор.
  function addNoteVoiceAtCursor(){
    if(!openFile || !window.TaskFiles) return;
    var noteId = openFile.id;
    window.TaskFiles.recordVoice(function(file){
      if(openFile && openFile.id === noteId && screen === "editor"){
        rememberImageInsertTarget();
        insertFileAtCursor(file);
        return;
      }
      // заметку за время записи закрыли — дописываем в конец, запись не теряется
      window.TaskFiles.addFile(file).then(function(res){
        if(!appendTextToNoteId(noteId, res.token)) window.TaskFiles.deleteForText(res.token);
      }).catch(function(e){
        setStatus("Не удалось сохранить запись: " + (e && e.message ? e.message : e), true);
      });
    });
  }
  // Крестик на плеере: убрать запись «⟦id|имя⟧» из текста (ближайшее к плееру вхождение) и стереть файл, если ссылок не осталось.
  function removeNoteAttachment(view, host, id){
    if(!openFile || view !== cmView) return;
    var doc = view.state.doc.toString(), re = new RegExp("\u27e6" + id + "\\|[^\u27e6\u27e7\\n]*\u27e7", "g"), m, best = null, pos = 0;
    try{ pos = view.posAtDOM(host); }catch(e){}
    while((m = re.exec(doc))){
      if(!best || Math.abs(m.index - pos) < Math.abs(best.index - pos)) best = m;
    }
    if(!best) return;
    var from = best.index, to = from + best[0].length;
    // запись стояла отдельной строкой — убираем и перевод строки
    if((from === 0 || doc.charAt(from - 1) === "\n") && doc.charAt(to) === "\n") to++;
    view.dispatch({ changes: { from: from, to: to, insert: "" } });
    openFile.text = view.state.doc.toString();
    editNoteRecordText(openFile.id, openFile.text);
    window.TaskFiles.deleteForText(best[0]);
  }
  function insertImageAtCursor(file){
    var target = imageInsertTarget;
    imageInsertTarget = null;
    if(!target && openFile) target = { file: openFile, from: (typeof openFile.cursorPos === "number" ? openFile.cursorPos : 0), to: (typeof openFile.cursorPos === "number" ? openFile.cursorPos : 0) };
    if(!target || !target.file){ setStatus("Не удалось вставить картинку: заметка не открыта.", true); return; }
    ensureImagesReady().then(function(ok){
      if(!ok || !imagesDirHandle) throw new Error("Хранилище изображений недоступно.");
      var baseName = imageFileNameFor(file);
      var finalName = imageIndex.has(baseName.toLowerCase()) ? suggestFreeImageName(baseName) : baseName;
      // Читаем байты один раз (не file напрямую в writable.write) — тот же
      // ArrayBuffer идёт и на запись, и на хэш для облачного манифеста
      // (recordImageAdded, ТЗ пользователя от 14.09).
      return file.arrayBuffer().then(function(buf){
        return imagesDirHandle.getFileHandle(finalName, { create: true }).then(function(fileHandle){
          return fileHandle.createWritable().then(function(writable){
            return writable.write(buf).then(function(){ return writable.close(); });
          }).then(function(){ return fileHandle; });
        }).then(function(fileHandle){
          imageIndex.set(finalName.toLowerCase(), { handle: fileHandle, name: finalName });
          recordImageAdded(finalName, buf);
          placeImageLink(target, "![[" + finalName + "]]", 0);
          // Раздел 7 ТЗ (TASK_FILE_SYNC_RTDB.md, шаг 5, 16.09): картинка
          // больше лимита сохранится локально как обычно (гейт внутри
          // registerFileInRegistry в my.js её просто не отправит в облачный
          // реестр), но пользователя об этом стоит предупредить — тем же
          // текстом, что и у книг (handleImportBooksFile в my.js).
          if(deps.fileExceedsSyncSizeLimit && deps.fileExceedsSyncSizeLimit(buf.byteLength)){
            setStatus(deps.getFileSyncSizeWarning ? deps.getFileSyncSizeWarning() : "Файл слишком большой и не будет синхронизирован автоматически.", false);
          }
        });
      });
    }).catch(function(e){
      setStatus("Не удалось сохранить картинку: " + (e && e.message ? e.message : e), true);
    });
  }

  // Видео и любые другие файлы (архив, документ, звук…): файл сохраняется в хранилище вложений (taskfiles.js — то же, что у задач; оно же
  // регистрирует файл для передачи по Wi-Fi), а в текст заметки на место курсора ложится запись «⟦id|имя⟧» отдельной строкой.
  // Место вставки запомнено заранее (rememberImageInsertTarget): пока шла запись большого файла, редактор мог пересобраться.
  function insertFileAtCursor(file){
    var target = imageInsertTarget;
    imageInsertTarget = null;
    if(!target && openFile) target = { file: openFile, from: (typeof openFile.cursorPos === "number" ? openFile.cursorPos : 0), to: (typeof openFile.cursorPos === "number" ? openFile.cursorPos : 0) };
    if(!target || !target.file){ setStatus("Не удалось вставить файл: заметка не открыта.", true); return; }
    if(!window.TaskFiles){ setStatus("Не удалось сохранить файл: модуль вложений не загружен.", true); return; }
    setStatus("Сохраняю файл «" + (file.name || "файл") + "»…", false);
    window.TaskFiles.addFile(file).then(function(res){
      var full = (cmView && openFile === target.file) ? cmView.state.doc.toString() : String(target.file.text || "");
      var before = target.from > 0 ? full.charAt(target.from - 1) : "\n";
      var after = full.charAt(target.to);
      // карточка стоит отдельной строкой (как таймер): при необходимости ставится перевод строки до и после записи
      var ins = (before === "\n" ? "" : "\n") + res.token + (after === "\n" ? "" : "\n");
      placeImageLink(target, ins, 0);
      setStatus("", false);
    }).catch(function(e){
      setStatus("Не удалось сохранить файл: " + (e && e.message ? e.message : e), true);
    });
  }

  // READER_PLAN.md, Этап D, шаг 14 (11.09) — та же запись файла в корень
  // images/ (OPFS) и то же разрешение коллизий имён (suggestFreeImageName),
  // что и у insertImageAtCursor выше, но БЕЗ курсора CodeMirror и БЕЗ
  // вставки "![[имя]]" куда бы то ни было — вызывающий код (книжный ридер,
  // my.js) сам решает, в какую заметку дописать ссылку (см.
  // toggleBookReaderImagePin/appendTextToNoteId). Принимает сырые байты
  // (Uint8Array) вместо File — у ридера нет File, картинка распакована из
  // base64 внутри fb2. Возвращает Promise<string> — реальное сохранённое
  // имя (могло получить суффикс "(2)" при коллизии).
  function saveImageBytes(name, bytes, contentType){
    return ensureImagesReady().then(function(ready){
      if(!ready || !imagesDirHandle) throw new Error("Папка изображений недоступна.");
      var finalName = imageIndex.has(name.toLowerCase()) ? suggestFreeImageName(name) : name;
      return imagesDirHandle.getFileHandle(finalName, { create: true }).then(function(fileHandle){
        return fileHandle.createWritable().then(function(writable){
          return writable.write(new Blob([bytes], { type: contentType })).then(function(){ return writable.close(); });
        }).then(function(){ return fileHandle; });
      }).then(function(fileHandle){
        imageIndex.set(finalName.toLowerCase(), { handle: fileHandle, name: finalName });
        var buf = bytes.buffer ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) : bytes;
        recordImageAdded(finalName, buf);
        return finalName;
      });
    });
  }

  // Пережатие картинки перед сохранением в images/ (картинки ЗАДАЧ, кнопка-скрепка в my.js). Цель — меньше
  // места в OPFS и в облаке (лимит синка файла ~7 МБ), но БЕЗ видимой потери качества: длинная сторона
  // не меньше 2560px, JPEG качеством 0,92, уменьшение ступенями вдвое (на старом WebView одноразовое
  // сжатие в разы даёт «лесенку»), у картинок с прозрачностью остаётся PNG. Файл, который и так небольшой
  // (до 1,5 МБ) и не крупнее 2560px, не трогается вовсе. Если результат не меньше оригинала хотя бы на 10%
  // или что-то пошло не так — возвращается оригинал. gif/svg/webp не трогаются (анимация, вектор).
  // Promise<{bytes:Uint8Array, name:string, type:string}> — никогда не реджектится.
  var IMG_RECOMPRESS_MAX_SIDE = 2560;
  var IMG_RECOMPRESS_SKIP_BYTES = 1536 * 1024;
  var IMG_RECOMPRESS_JPEG_Q = 0.92;
  function readFileBytes(file){
    return new Promise(function(resolve, reject){
      var r = new FileReader();
      r.onload = function(){ resolve(new Uint8Array(r.result)); };
      r.onerror = function(){ reject(r.error || new Error("read")); };
      r.readAsArrayBuffer(file);
    });
  }
  function loadImageForRecompress(file){
    if(window.createImageBitmap){
      return window.createImageBitmap(file, { imageOrientation: "from-image" }).catch(function(){
        return window.createImageBitmap(file);
      }).then(function(bmp){
        return { src: bmp, w: bmp.width, h: bmp.height, close: function(){ try{ bmp.close(); }catch(e){} } };
      });
    }
    return new Promise(function(resolve, reject){
      var url = URL.createObjectURL(file);
      var im = new Image();
      im.onload = function(){ resolve({ src: im, w: im.naturalWidth, h: im.naturalHeight, close: function(){ URL.revokeObjectURL(url); } }); };
      im.onerror = function(){ URL.revokeObjectURL(url); reject(new Error("decode")); };
      im.src = url;
    });
  }
  function canvasToBlob(canvas, type, q){
    return new Promise(function(resolve){
      if(canvas.toBlob){ canvas.toBlob(function(b){ resolve(b); }, type, q); return; }
      try{
        var d = canvas.toDataURL(type, q), parts = d.split(","), bin = atob(parts[1]), arr = new Uint8Array(bin.length);
        for(var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        resolve(new Blob([arr], { type: type }));
      }catch(e){ resolve(null); }
    });
  }
  function prepareImageFile(file){
    var original = function(){
      return readFileBytes(file).then(function(bytes){ return { bytes: bytes, name: file.name, type: file.type }; });
    };
    var type = (file.type || "").toLowerCase();
    if(type !== "image/jpeg" && type !== "image/png") return original();
    var loaded = null;
    return loadImageForRecompress(file).then(function(li){
      loaded = li;
      var w = li.w, h = li.h;
      if(!w || !h) return original();
      var scale = Math.min(1, IMG_RECOMPRESS_MAX_SIDE / Math.max(w, h));
      if(scale === 1 && file.size <= IMG_RECOMPRESS_SKIP_BYTES) return original();
      var tw = Math.max(1, Math.round(w * scale)), th = Math.max(1, Math.round(h * scale));
      // ступенчатое уменьшение: каждый шаг не более чем вдвое
      var cur = li.src, cw = w, ch = h;
      while(cw / 2 > tw || ch / 2 > th){
        var nw = Math.max(tw, Math.round(cw / 2)), nh = Math.max(th, Math.round(ch / 2));
        var c2 = document.createElement("canvas"); c2.width = nw; c2.height = nh;
        var x2 = c2.getContext("2d"); x2.imageSmoothingEnabled = true;
        if("imageSmoothingQuality" in x2) x2.imageSmoothingQuality = "high";
        x2.drawImage(cur, 0, 0, cw, ch, 0, 0, nw, nh);
        cur = c2; cw = nw; ch = nh;
      }
      var canvas = document.createElement("canvas"); canvas.width = tw; canvas.height = th;
      var ctx = canvas.getContext("2d"); ctx.imageSmoothingEnabled = true;
      if("imageSmoothingQuality" in ctx) ctx.imageSmoothingQuality = "high";
      ctx.drawImage(cur, 0, 0, cw, ch, 0, 0, tw, th);
      // есть ли прозрачность (только для PNG): по уменьшенной копии, чтобы не гонять все пиксели
      var hasAlpha = false;
      if(type === "image/png"){
        try{
          var sw2 = Math.min(tw, 64), sh2 = Math.min(th, 64);
          var probe = document.createElement("canvas"); probe.width = sw2; probe.height = sh2;
          var pc = probe.getContext("2d"); pc.drawImage(canvas, 0, 0, tw, th, 0, 0, sw2, sh2);
          var px = pc.getImageData(0, 0, sw2, sh2).data;
          for(var i = 3; i < px.length; i += 4){ if(px[i] < 250){ hasAlpha = true; break; } }
        }catch(eA){ hasAlpha = true; } // не смогли проверить — безопаснее считать прозрачной (останется PNG)
      }
      var outType = hasAlpha ? "image/png" : "image/jpeg";
      if(outType === "image/jpeg"){
        // JPEG без альфы: белая подложка на случай полупрозрачных краёв
        var flat = document.createElement("canvas"); flat.width = tw; flat.height = th;
        var fc = flat.getContext("2d"); fc.fillStyle = "#fff"; fc.fillRect(0, 0, tw, th); fc.drawImage(canvas, 0, 0);
        canvas = flat;
      }
      return canvasToBlob(canvas, outType, IMG_RECOMPRESS_JPEG_Q).then(function(blob){
        if(!blob || blob.size > file.size * 0.9) return original();
        return readFileBytes(blob).then(function(bytes){
          var name = file.name;
          if(outType !== type){ name = name.replace(/\.[^.\/\\]*$/, "") + ".jpg"; }
          return { bytes: bytes, name: name, type: outType };
        });
      });
    }).catch(function(){
      return original();
    }).then(function(res){
      if(loaded) loaded.close();
      return res;
    });
  }

  // Открепление иллюстрации (READER_PLAN.md, Этап D, шаг 14) — в отличие от
  // обычной корзины сирот (cleanupOrphanedImages, отложенная и молчаливая),
  // здесь файл удаляется СРАЗУ И ЯВНО по требованию (второе нажатие на
  // кнопку-кнопку в ридере), а не когда-нибудь потом фоново. Ошибка (файла
  // уже нет — например, гонка с корзиной сирот) не считается сбоем: цель
  // "файла с этим именем в images/ быть не должно" уже достигнута.
  function deleteImageFile(name){
    return getImagesDirHandle().then(function(dir){
      return dir.removeEntry(name).catch(function(){});
    }).then(function(){
      imageIndex.delete(name.toLowerCase());
      refreshMountedImageNodes();
      return recordImageRemoved(name); // тумбстоун в облаке (ТЗ пользователя от 14.09)
    });
  }

  // Множество имён картинок, реально встречающихся в тексте заметок
  // (![[имя]], тот же регэксп, что и у decorateLine/imgRe в
  // makeLivePreviewExtension ниже) — по ВСЕМ заметкам пользователя,
  // источник текста — notesMap (облачные/кэшированные записи), а не файлы
  // на диске (раздел 10 ТЗ: старая логика читала это через
  // fileHandle.getFile() по nameIndex, теперь заметки и так уже в памяти).
  var MEDIA_REF_RE = /!\[\[([^\[\]\n]+)\]\]/g;
  // Задачи/комментарии (my.js) тоже могут содержать вставленную картинку
  // "![[имя]]" (кнопка-скрепка, см. initTaskGlobalToolbar в my.js) — раньше
  // сюда попадали только тексты заметок notesMap, из-за чего картинка,
  // вставленная ТОЛЬКО в задачу, считалась "сиротой" и удалялась отсюда же,
  // ниже, при каждом перезапуске приложения. deps.getExternalMediaTexts
  // (my.js) отдаёт массив таких текстов — сканируем тем же MEDIA_REF_RE.
  var getExternalMediaTexts = deps.getExternalMediaTexts || function(){ return []; };
  // Флаг "список используемых картинок мог измениться с прошлого прохода
  // корзины сирот" (ТЗ пользователя от 14.09, оптимизация производительности
  // без риска дрейфа — полный обход OPFS-папки images/ дорог, поэтому
  // пропускаем его, если точно ничего не менялось; сам расчёт referenced
  // при реальном запуске по-прежнему считается заново из notesMap, а не
  // из накопленного счётчика — это и защищает от дрейфа). true по
  // умолчанию — первый запуск после старта модуля всегда полноценный.
  // Взводится: каждая точка CRUD заметок (создание/правка/удаление/импорт/
  // переименование/дописывание книжных иллюстраций — createNoteRecord/
  // renameNoteRecord/editNoteRecordText/deleteNoteRecord/
  // propagateRenameInMemory/createImportedNoteRecord, см. "Sync-engine
  // заметок" выше — с шага 5.2 каждая из них зовёт markReferencedNamesDirty()
  // явно, рядом с binding.save/remove) и handleNotesRemoteApplied (правки,
  // пришедшие с другого устройства через binding — notesMap там уже обновлён
  // адаптером движка, отдельного пуша чужой правки обратно в облако это не
  // вызывает, т.к. mergeIncoming не трогает dirty входящей записи). Сбрасывается
  // в false только после реально завершённого обхода папки в
  // cleanupOrphanedImages. ПРОБЕЛ: картинки, вставленные ТОЛЬКО в задачу/
  // комментарий (my.js, кнопка-скрепка в initTaskGlobalToolbar) — этот флаг
  // не взводят сами по себе; со стороны my.js нужен симметричный вызов
  // markReferencedNamesDirty()
  // (или её экспорт из публичного API) там, где меняется текст
  // задачи/комментария с вставленной картинкой — иначе такая правка не
  // будет учтена оптимизацией до следующего перезапуска приложения.
  var referencedNamesDirty = true;
  function markReferencedNamesDirty(){ referencedNamesDirty = true; }
  function collectReferencedMediaNames(excludeNoteId){
    var names = new Set();
    function scanText(text){
      if(!text) return;
      MEDIA_REF_RE.lastIndex = 0;
      var m;
      while((m = MEDIA_REF_RE.exec(text))){
        names.add(m[1].trim().toLowerCase());
        if(m[0].length === 0) MEDIA_REF_RE.lastIndex++;
      }
    }
    notesMap.forEach(function(rec, nid){
      if(!rec || rec.deleted || !rec.text) return;
      if(excludeNoteId != null && nid === excludeNoteId) return; // удаляемая заметка уже не владелец картинок
      scanText(rec.text);
    });
    getExternalMediaTexts().forEach(scanText);
    return names;
  }
  // Тексты всех живых заметок — taskfiles.js по ним решает, нужен ли ещё файл (excludeNoteId — удаляемая заметка не в счёт).
  // null — заметки ещё не загружены: судить о «файл больше не нужен» рано.
  function getAllNoteTexts(excludeNoteId){
    if(!notesReady) return null;
    var out = [];
    notesMap.forEach(function(rec, nid){
      if(!rec || rec.deleted || !rec.text) return;
      if(excludeNoteId != null && nid === excludeNoteId) return;
      out.push(rec.text);
    });
    return out;
  }

  // Корзина неиспользуемых картинок (раздел 10 ТЗ, замена старого
  // openCleanupDialog) — работает молча и полностью автономно: без
  // диалога подтверждения по существу удаления, без списка на экране.
  // Условие запуска — папка images/ в OPFS получена (imagesDirHandle); с
  // переходом на OPFS (READER_PLAN.md, шаг 1) прав на неё больше нет и
  // проверять нечего — единственное, что здесь остаётся синхронизировать с
  // пользователем — разовое предупреждение о самом факте автоудаления (см.
  // ниже), т.к. раньше оно было завязано на клик по кнопке подключения
  // папки, а такой кнопки больше нет.
  function cleanupOrphanedImages(){
    if(!imagesDirHandle) return Promise.resolve();
    if(imageCleanupInFlight) return Promise.resolve();
    // ⚠️ ИСПРАВЛЕНО (16.09, ТЗ пользователя — пропадали картинки из личных
    // задач): getExternalMediaTexts (collectTaskAndCommentTextsForMediaScan
    // в my.js) читает `state` синхронно и НЕ знает, что при старте
    // приложения `state` — это локальный кэш, а облачная синхронизация
    // задач (doCloudSync в my.js) в этот момент ещё может идти по сети.
    // mdeditor.js готовится к своей первой чистке полностью локально
    // (OPFS+IndexedDB, без сети) и обычно успевает РАНЬШЕ, чем долетит
    // ответ doCloudSync — снимок "используемых" картинок в этот момент не
    // содержит задачу/комментарий, добавленные на другом устройстве, и её
    // картинка удаляется как "сирота", хотя реально используется (тот же
    // класс гонки, что и hadFetchError у заметок в syncNotesFromCloud, но
    // для облака ЗАДАЧ, о котором mdeditor.js раньше вообще не знал).
    // deps.isTaskStateReady (передаётся из my.js) — true, если синхронизация
    // задач не настроена вовсе, либо хотя бы один цикл doCloudSync в этой
    // сессии уже завершился (успехом, оффлайном или окончательной ошибкой).
    // my.js сам зовёт deps.retryImageCleanup (см. публичный API ниже) сразу
    // после того, как флаг становится true — чтобы отложенная в эту секунду
    // чистка не потерялась до следующего изменения заметки.
    // ⚠️ ДОБАВЛЕНО (диагностика 27.09, ТЗ пользователя — картинка общей
    // задачи пропала локально на устройстве, которое её добавило, "через
    // время"; момент поймать логом не удалось, поэтому логируем состояние
    // всех гейтов прямо здесь на каждый запуск — при следующем повторении
    // лог покажет, был ли пропуск по isTaskStateReady/referencedNamesDirty,
    // или чистка реально прошла и что именно удалила (см. walkAndClean
    // ниже)).
    var isTaskStateReadyNow = !deps.isTaskStateReady || deps.isTaskStateReady();
    if(window.Debug) window.Debug.log("cleanupOrphanedImages: старт — isTaskStateReady=" + isTaskStateReadyNow + ", referencedNamesDirty=" + referencedNamesDirty);
    if(deps.isTaskStateReady && !deps.isTaskStateReady()){
      if(window.Debug) window.Debug.log("cleanupOrphanedImages: пропущена — isTaskStateReady=false (синхронизация личных задач ещё не завершила первый цикл)");
      return Promise.resolve();
    }
    // Оптимизация производительности (ТЗ пользователя от 14.09): полный
    // рекурсивный обход OPFS-папки images/ ниже (walkAndClean) может быть
    // дорогим при большой папке — фризы. Если с прошлого ПОЛНОСТЬЮ
    // завершённого прохода ни одна заметка не менялась (ни локально, ни с
    // облака — см. markReferencedNamesDirty у markNoteDirty и в
    // syncNotesFromCloud), список используемых картинок точно тот же, что
    // и в прошлый раз — обходить диск заново незачем, пропускаем.
    if(!referencedNamesDirty){
      if(window.Debug) window.Debug.log("cleanupOrphanedImages: пропущена — referencedNamesDirty=false (список используемых картинок не менялся с прошлого полного прохода)");
      return Promise.resolve();
    }
    imageCleanupInFlight = true;
    function runDeletion(){
      var referenced = collectReferencedMediaNames();
      if(window.Debug) window.Debug.log("cleanupOrphanedImages: снимок используемых картинок — " + referenced.size + " имён (заметки notesMap=" + notesMap.size + ", внешние тексты задач/комментариев учтены через getExternalMediaTexts)");
      // Флаг сбрасываем СРАЗУ после снятия снимка referenced (а не после
      // асинхронного обхода ниже) — любая правка заметки, случившаяся уже
      // ПОСЛЕ этого снимка (пока идёт обход диска), взведёт флаг заново
      // через markNoteDirty/syncNotesFromCloud и будет учтена на
      // следующем проходе, а не потеряется.
      referencedNamesDirty = false;
      var deletedAny = false;
      async function walkAndClean(dirHandle){
        for await (var entry of dirHandle.entries()){
          var name = entry[0], handle = entry[1];
          if(handle.kind === "directory"){
            await walkAndClean(handle);
          } else if(handle.kind === "file" && IMAGE_EXT_RE.test(name)){
            if(!referenced.has(name.toLowerCase())){
              if(window.Debug) window.Debug.log("cleanupOrphanedImages: удаляю \"" + name + "\" — не найдено в снимке используемых картинок (" + referenced.size + " имён)");
              try{
                await dirHandle.removeEntry(name);
                deletedAny = true;
                await recordImageRemoved(name); // тумбстоун в облаке (ТЗ пользователя от 14.09)
              }catch(e){ /* гонка — пропускаем молча */ }
            }
          }
        }
      }
      return walkAndClean(imagesDirHandle).then(function(){
        imageCleanupInFlight = false;
        // Пересканируем индекс, только если что-то реально удалили — если
        // сирот не было, индекс и так уже актуален (его только что
        // построил buildImageIndex перед вызовом корзины), а лишний
        // повторный обход папки только заново дёргал бы
        // refreshMountedImageNodes() ещё раз поверх уже загружающихся
        // картинок (см. imageLoadPromises выше — само по себе это теперь
        // безопасно, но обход папки всё равно не нужен, если удалять
        // было нечего).
        if(deletedAny) return buildImageIndex();
      }).catch(function(){ imageCleanupInFlight = false; });
    }
    // Разовое предупреждение (раздел 8 ТЗ): раньше показывалось перед
    // ПЕРВЫМ ЖЕ подключением папки на этом устройстве (клик по кнопке —
    // гарантированно было куда встроить карточку, см.
    // showImagesFirstConnectWarning выше). С OPFS (шаг 1, 09.09) доступ к
    // папке получается автоматически, без клика — поэтому показываем
    // предупреждение перед первым же запуском корзины, но только если
    // сейчас открыто окно настроек (есть куда встроить карточку); если нет
    // — просто пропускаем удаление в этот раз и попробуем снова при
    // следующей проверке (см. maybeRunImageCleanup), когда пользователь
    // окажется на вкладке заметок.
    return idbGet(IMAGES_WARNED_KEY).then(function(warned){
      if(warned) return runDeletion();
      var box = document.querySelector(".settings-modal-box");
      if(!box){ imageCleanupInFlight = false; return; }
      return new Promise(function(resolve){
        showImagesFirstConnectWarning(function(confirmed){
          if(!confirmed){ imageCleanupInFlight = false; resolve(); return; }
          idbSet(IMAGES_WARNED_KEY, true).catch(function(){});
          resolve(runDeletion());
        });
      });
    });
  }

  // Запускает корзину сирот, только когда есть и папка картинок (OPFS), и
  // уже загруженный список заметок (иначе "неиспользуемых" посчитать не
  // из чего, и можно случайно удалить то, что используется в заметках, ещё
  // не подтянутых из офлайн-кэша/облака) — вызывается после
  // buildImageIndex() и после готовности notesMap (см. initNotesModule).
  //
  // ВАЖНО: buildImageIndex() перед этим уже успел синхронно запустить
  // refreshMountedImageNodes(), а значит для только что показанных
  // картинок в imageLoadPromises (см. loadImageInto) прямо сейчас могут
  // висеть незавершённые getFile()-чтения. Если сразу после этого
  // cleanupOrphanedImages() начнёт удалять другие файлы В ТОЙ ЖЕ папке —
  // конкурентное чтение+удаление внутри одной директории подвисает
  // навсегда, и картинка так и остаётся в состоянии "загрузка". Поэтому
  // ждём завершения ВСЕХ уже запущенных чтений и только потом запускаем
  // корзину — чтение и удаление в одной папке больше никогда не идут
  // одновременно.
  function maybeRunImageCleanup(){
    // 08.10: автоматическая «корзина сирот» ОТКЛЮЧЕНА. Она решала «картинка не используется» по
    // тому, что устройство успело загрузить к этому моменту (общие задачи группы, недогруженные
    // заметки, правки с другого устройства), и после ошибки ставила в облаке метку удаления
    // (recordImageRemoved → registerFileDeletion), которая стирала картинку на ВСЕХ устройствах.
    // Теперь картинку удаляет само действие, удалившее владельца (deleteImagesOfText ниже).
    // Имя и вызовы сохранены, чтобы не трогать места, откуда её дёргали; cleanupOrphanedImages
    // оставлена в файле для возможной ручной кнопки «Убрать неиспользуемые» (с предпросмотром).
  }

  // Удаляет картинки ![[имя]] из текста только что удалённого владельца (задача, комментарий,
  // заметка). Вызывать ПОСЛЕ того, как владелец убран из state/notesMap: картинка, на которую
  // осталась ссылка где-либо ещё (excludeNoteId — id удаляемой заметки, если она ещё в notesMap),
  // не трогается. Пока заметки не загружены (notesReady=false) или нет папки images/ — ничего не
  // делает (лучше оставить файл, чем стереть нужный). Удаление идёт после завершения всех чтений
  // в папке (чтение и удаление в одной директории одновременно подвисают), по одному файлу, через deleteImageFile (она же ставит метку удаления в облаке,
  // чтобы остальные устройства стёрли файл у себя).
  // размер картинки в байтах; null — файла на этом устройстве нет
  function getImageSize(name){
    var item = imageIndex.get(String(name).trim().toLowerCase());
    if(!item) return Promise.resolve(null);
    return item.handle.getFile().then(function(f){ return f.size; }, function(){ return null; });
  }
  function deleteImagesOfText(text, excludeNoteId){
    if(!text || !notesReady || !imagesDirHandle) return Promise.resolve();
    var names = [], seen = {}, m;
    MEDIA_REF_RE.lastIndex = 0;
    while((m = MEDIA_REF_RE.exec(String(text)))){
      var k = m[1].trim().toLowerCase();
      if(k && !seen[k]){ seen[k] = 1; names.push(k); }
      if(m[0].length === 0) MEDIA_REF_RE.lastIndex++;
    }
    if(!names.length) return Promise.resolve();
    return Promise.all(Array.from(imageLoadPromises.values())).catch(function(){}).then(function(){
      var still = collectReferencedMediaNames(excludeNoteId);
      return names.reduce(function(p, key){
        return p.then(function(){
          if(still.has(key)) return;
          var item = imageIndex.get(key);
          if(!item) return;
          if(window.Debug) window.Debug.log("deleteImagesOfText: удаляю \"" + item.name + "\" вместе с владельцем");
          return deleteImageFile(item.name).catch(function(){});
        });
      }, Promise.resolve());
    }).then(function(){ referencedNamesDirty = true; }).catch(function(){});
  }

  var livePreviewCompartment = null;
  var codeMode = false;
  var saveTimer = null;
  // ---- поле связей заметки (см. refreshLinksField/renderLinksField
  // ниже) — строка под заголовком со всеми исходящими [[ссылками]] из
  // текста текущей заметки. linksDebounceTimer откладывает пересчёт до
  // паузы в наборе текста (та же задержка, что и у автосохранения).
  var linksDebounceTimer = null;
  var renaming = false;
  // если "открыть заметку по имени снаружи" (см. openNoteExternally ниже)
  // пришло РАНЬШЕ, чем закончилась инициализация (папка ещё не выбрана/не
  // просканирована, initFromStoredHandle ещё выполняется) — запоминаем имя
  // здесь и открываем сразу по готовности (см. конец initFromStoredHandle)
  var pendingExternalOpen = null;
  // Промис ТЕКУЩЕГО фонового полного сканирования папки (см. rescan() и
  // initFromStoredHandle ниже) — пока список показан мгновенно из кэша
  // прошлого сканирования (см. shapeToStubNode), у части строк ещё нет
  // настоящего FileSystemHandle; клик по такой строке просто ждёт этот
  // промис вместо ошибки (см. openStubItemWhenReady). null, когда фонового
  // сканирования сейчас не идёт.
  var pendingRescanPromise = null;
  // взводится openNoteExternally перед открытием заметки по [[ссылке]],
  // пришедшей СНАРУЖИ модуля (из другой вкладки) — само открытие заметки
  // в этом случае не отдельный шаг "назад" внутри блокнота, а продолжение
  // ОДНОГО клика по ссылке: переход уже зарегистрирован снаружи вызовом
  // switchSettingsTab (см. initAutoFormatting/switchSettingsTab в my.js),
  // и "назад" должен вести прямо туда, откуда кликнули по ссылке, а не в
  // список заметок блокнота. См. pushMdNav ниже.
  var suppressNextNavPush = false;
  // Шаг «назад», который кладёт автовозврат к последней заметке при первом заходе на вкладку (`resumeLastNoteOrShowList`): если
  // сразу после него снаружи открыли заметку дня (календарь, карточка «Мой дневник»), этот шаг лишний — его пропускаем (`createDatedNote`).
  var lastPushedNavFn = null, resumeNavFn = null;
  // ---- размер шрифта (кнопка "Аа") — "единица" равна FONT_SIZE_STEP_PX,
  // применяется через CSS-переменную --mdeditor-font-size, выставляемую
  // на :root (document.documentElement), а не только на хост редактора —
  // это ЕДИНАЯ настройка на всё приложение (см. applyFontSize ниже и ТЗ
  // пользователя от 31.08: "Аа" должна менять шрифт сразу и в "Моём
  // блокноте", и на вкладках задач, чтобы он был одинаков везде — сама
  // "Аа" продублирована там же, слева от "+", см. initTaskGlobalToolbar в
  // my.js). За исходный (шаг 0) берётся текущий стандартный размер
  // FONT_SIZE_BASE_PX. Сохраняется в IndexedDB (как и dirHandle выше),
  // поэтому переживает перезапуск приложения — грузится и применяется
  // сразу при создании модуля (см. IIFE сразу после объявлений ниже), а
  // не только при первом открытии вкладки "Мои заметки", иначе задачи,
  // открытые раньше блокнота, короткое время показывались бы со старым
  // размером. ----
  var FONT_SIZE_BASE_PX = 15.5;
  var FONT_SIZE_STEP_PX = 1;
  var FONT_SIZE_MIN_STEP = -6;
  var TASK_FONT_SIZE_MAX_STEP = 32; // задачи: 15.5 + 32 = 47.5px
  // Общий размер («Аа»: книги, заметки и всё, что читает --mdeditor-font-size): в Windows-клиенте до 80px, на остальных до 47.5px.
  // Шаг целый, поэтому на Windows верхний шаг 65 даёт 80.5px и обрезается до FONT_SIZE_MAX_PX (см. fontSizePx).
  var FONT_SIZE_WIN = /Windows NT/i.test(navigator.userAgent);
  var FONT_SIZE_MAX_PX = FONT_SIZE_WIN ? 80 : 47.5;
  var FONT_SIZE_MAX_STEP = FONT_SIZE_WIN ? 65 : TASK_FONT_SIZE_MAX_STEP;
  function fontSizePx(step){ return Math.min(FONT_SIZE_MAX_PX, FONT_SIZE_BASE_PX + step * FONT_SIZE_STEP_PX); }
  var fontSizeStep = 0;
  // ТЗ пользователя от 20.09: у режима чтения (полноэкранный режим, флаг и
  // переключатель — в my.js, getReadingModeActive/toggleReadingMode) СВОЙ
  // размер шрифта, независимый от обычного: регулировка «Аа» в режиме чтения
  // не трогает обычный размер и наоборот; при входе/выходе из режима чтения
  // размер сразу возвращается к тому, что был выставлен для ЭТОГО режима
  // (my.js зовёт applyFontSize из toggleReadingMode). null — режим чтения ни
  // разу не регулировали отдельно: пока так, он показывает тот же размер, что
  // и обычный (чтобы после обновления шрифт не «прыгнул»); первая же правка в
  // режиме чтения отталкивается от него и сохраняется уже отдельно. Оба
  // размера по-прежнему ЕДИНЫЕ на всё приложение (заметки, задачи, книги,
  // поиск — все читают одну переменную --mdeditor-font-size).
  var fontSizeStepReading = null;
  var getReadingModeActive = deps.getReadingModeActive || function(){ return false; };
  var fontSizePanelOpen = false; // временные кнопки "+"/"-" сейчас показаны?

  // Пересчитывает подгонку кнопок ВСЕХ уже отрисованных строк задач при
  // каждом изменении размера шрифта — не только по клику "Аа"/"+"/"-"
  // (changeFontSizeStep ниже), но и при самом первом, АСИНХРОННОМ
  // применении сохранённого размера при старте (см. idbGet ниже): до того,
  // как он придёт из IndexedDB, задачи успевают отрисоваться с временным
  // размером по умолчанию (FONT_SIZE_BASE_PX, шаг 0) — см. комментарий
  // выше про "короткое время показывались бы со старым размером". Именно
  // в этот момент .task-actions (см. fitTaskActions в my.js) уже
  // подогнаны под ЭТУ, временную, разбивку текста на строки; когда чуть
  // позже применяется настоящий сохранённый размер и текст перетекает
  // по-другому, без повторного вызова refitAllVisibleTaskBodies кнопки
  // остаются на старом месте — отсюда и лишний перенос кнопок на
  // отдельную строку даже там, где после реального размера шрифта места
  // достаточно (см. ТЗ пользователя от 31.08).
  function clampFontSizeStep(v){
    return Math.max(FONT_SIZE_MIN_STEP, Math.min(FONT_SIZE_MAX_STEP, v));
  }
  // шаг, действующий ПРЯМО СЕЙЧАС — по флагу режима чтения из my.js
  // ⚠️ ИЗМЕНЕНО (27.09, ТЗ пользователя): полноэкранный режим (getFullscreenModeActive)
  // своего отдельного размера не имеет — использует тот же fontSizeStepReading,
  // что и режим чтения.
  function getActiveFontSizeStep(){
    if((getReadingModeActive() || getFullscreenModeActive()) && fontSizeStepReading !== null) return fontSizeStepReading;
    return fontSizeStep;
  }
  // Размер шрифта ЗАДАЧ — отдельный от остального приложения (заметки, ридер, обзор…): шаг taskFontSizeStep (ключ IndexedDB
  // taskFontSizeStep), CSS-переменная --task-font-size на <html>; от режима чтения/полного экрана не зависит. Ползунок «Аа»
  // на вкладках задач меняет только его. При первом запуске берёт текущий общий шаг, чтобы вид задач не скакнул.
  var taskFontSizeStep = 0;
  function applyTaskFontSize(){
    var px = (FONT_SIZE_BASE_PX + taskFontSizeStep * FONT_SIZE_STEP_PX) + "px";
    document.documentElement.style.setProperty("--task-font-size", px);
    refitAllVisibleTaskBodies();
  }
  function getTaskFontSizeStep(){ return taskFontSizeStep; }
  function setTaskFontSizeStep(step){
    step = Math.round(Number(step));
    if(!isFinite(step)) return taskFontSizeStep;
    step = Math.min(TASK_FONT_SIZE_MAX_STEP, clampFontSizeStep(step));
    if(step === taskFontSizeStep) return step;
    taskFontSizeStep = step;
    idbSet("taskFontSizeStep", taskFontSizeStep).catch(function(){});
    applyTaskFontSize();
    return taskFontSizeStep;
  }
  // начертание общего текста («Ж»/«К» над ползунком «Аа»): своё на каждом устройстве, стили — в components.css
  var TEXT_STYLE_KEY = "textStyle_v1";
  var textStyle = {bold:false, italic:false};
  try{
    var savedStyle = JSON.parse(localStorage.getItem(TEXT_STYLE_KEY) || "{}");
    textStyle.bold = !!savedStyle.bold;
    textStyle.italic = !!savedStyle.italic;
  }catch(e){}
  function applyTextStyle(){
    var cl = document.documentElement.classList;
    cl.toggle("lt-bold", textStyle.bold);
    cl.toggle("lt-italic", textStyle.italic);
  }
  // around(change) — обёртка вызывающего (ридер книг держит место чтения)
  function addTextStyleButtons(bar, around){
    if(bar.querySelector(".textstyle-row")) return;
    var row = document.createElement("div");
    row.className = "textstyle-row";
    [["bold","Ж","Жирный"],["italic","К","Курсив"]].forEach(function(d){
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "textstyle-btn textstyle-btn-" + d[0];
      btn.textContent = d[1];
      btn.title = d[2];
      function mark(){
        btn.classList.toggle("active", textStyle[d[0]]);
        btn.setAttribute("aria-pressed", String(textStyle[d[0]]));
      }
      mark();
      btn.addEventListener("mousedown", function(e){ e.preventDefault(); });
      btn.addEventListener("click", function(e){
        e.stopPropagation();
        function change(){
          textStyle[d[0]] = !textStyle[d[0]];
          try{ localStorage.setItem(TEXT_STYLE_KEY, JSON.stringify(textStyle)); }catch(err){}
          applyTextStyle();
          refitAllVisibleTaskBodies();
          mark();
        }
        if(around) around(change); else change();
      });
      row.appendChild(btn);
    });
    bar.appendChild(row);
  }
  function applyFontSize(){
    applyTextStyle();
    var px = fontSizePx(getActiveFontSizeStep()) + "px";
    document.documentElement.style.setProperty("--mdeditor-font-size", px);
    refitAllVisibleTaskBodies();
  }
  function changeFontSizeStep(delta){
    var reading = getReadingModeActive() || getFullscreenModeActive(); // 27.09 — см. getActiveFontSizeStep выше
    var next = getActiveFontSizeStep() + delta;
    if(next < FONT_SIZE_MIN_STEP || next > FONT_SIZE_MAX_STEP) return;
    if(reading){
      fontSizeStepReading = next;
      idbSet("fontSizeStepReading", fontSizeStepReading).catch(function(){});
    } else {
      fontSizeStep = next;
      idbSet("fontSizeStep", fontSizeStep).catch(function(){});
    }
    applyFontSize();
  }
  // Абсолютный шаг (ползунок «Аа»): то же, что changeFontSizeStep, но не «на столько-то», а «ровно такой».
  // Режим чтения/обычный — как в changeFontSizeStep. Возвращает шаг, который действует после вызова.
  function setFontSizeStep(step){
    step = Math.round(Number(step));
    if(!isFinite(step)) return getActiveFontSizeStep();
    step = clampFontSizeStep(step);
    if(step === getActiveFontSizeStep()) return step;
    changeFontSizeStep(step - getActiveFontSizeStep());
    return getActiveFontSizeStep();
  }
  function fontSizeStepLabel(step){
    var px = Math.round(fontSizePx(step) * 10) / 10;
    return String(px).replace(".", ",") + " px";
  }
  // Привязка ползунка размера шрифта `.fontsize-bar` к попапу «Аа» (попап — `.mdeditor-fontsize-popup`, в нём кнопка
  // переносов слов; ползунок — отдельный элемент окна, см. index.html/#taskFontSizeBar и modals.css). Ползунок виден,
  // пока открыт попап: вызывающий код зовёт возвращённую функцию после каждого открытия/закрытия попапа.
  // applyStep(step) — как применить новый шаг (по умолчанию setFontSizeStep; ридер книг передаёт свой — с якорем места
  // чтения). Возвращает sync() — выставить видимость и значение по состоянию попапа.
  function bindFontSizeBar(popup, bar, applyStep, getStep, aroundStyle){
    if(!bar) return function(){};
    getStep = getStep || getActiveFontSizeStep; // задачи передают свой шаг (getTaskFontSizeStep)
    if(getStep === getActiveFontSizeStep) addTextStyleButtons(bar, aroundStyle); // у задач своих «Ж»/«К» нет
    var range = bar.querySelector(".fontsize-bar-range");
    var val = bar.querySelector(".fontsize-bar-val");
    function show(){
      var st = getStep();
      if(range){
        range.min = String(FONT_SIZE_MIN_STEP);
        range.max = String(getStep === getTaskFontSizeStep ? TASK_FONT_SIZE_MAX_STEP : FONT_SIZE_MAX_STEP);
        range.value = String(st);
      }
      if(val) val.textContent = fontSizeStepLabel(st);
    }
    function sync(){
      var open = !!(popup && popup.classList.contains("open"));
      bar.classList.toggle("open", open);
      if(open) show();
    }
    if(range && !range.__ltFontBound){
      range.__ltFontBound = true;
      // ползунок не должен отнимать фокус у редактируемого поля (иначе строка задачи пересохранится и перерисуется)
      range.addEventListener("mousedown", function(e){ e.preventDefault(); });
      range.addEventListener("input", function(){
        var st = parseInt(range.value, 10);
        if(!isFinite(st)) return;
        (applyStep || setFontSizeStep)(st);
        if(val) val.textContent = fontSizeStepLabel(getStep());
      });
    }
    sync();
    return sync;
  }
  // применяется сразу, не дожидаясь открытия вкладки "Мои заметки" (см.
  // пояснение выше) — idbGet/idbSet объявлены ниже как function-декларации
  // и поэтому уже доступны здесь благодаря hoisting.
  // (idbGet превращает сохранённый 0 в null — для шага задач нужен «сырой» чтец idbGetRaw)
  Promise.all([idbGet("fontSizeStep"), idbGet("fontSizeStepReading"), idbGetRaw("taskFontSizeStep")]).then(function(saved){
    if(typeof saved[0] === "number" && isFinite(saved[0])) fontSizeStep = clampFontSizeStep(saved[0]);
    if(typeof saved[1] === "number" && isFinite(saved[1])) fontSizeStepReading = clampFontSizeStep(saved[1]);
    if(typeof saved[2] === "number" && isFinite(saved[2])) taskFontSizeStep = Math.min(TASK_FONT_SIZE_MAX_STEP, clampFontSizeStep(saved[2]));
    else { taskFontSizeStep = Math.min(TASK_FONT_SIZE_MAX_STEP, fontSizeStep); idbSet("taskFontSizeStep", taskFontSizeStep).catch(function(){}); } // первый запуск: как было
    applyFontSize();
    applyTaskFontSize();
  }).catch(function(){ applyFontSize(); applyTaskFontSize(); });
  // закладки — теперь читаются из синхронизируемого state my.js (см.
  // getSyncedBookmarkNames/setSyncedBookmark выше), а не из IndexedDB:
  // state уже загружен из localStorage синхронно к моменту вызова
  // initMdEditorModule, поэтому, в отличие от fontSizeStep выше, здесь
  // не нужно ждать асинхронного idbGet — значение доступно сразу же.
  bookmarkedNames = new Set(getSyncedBookmarkNames());
  // Одноразовая миграция закладок, оставшихся в IndexedDB с ДО того, как
  // они стали синхронизироваться в облаке (см. ТЗ пользователя от
  // 01.09) — если в синхронизируемом state закладок ещё нет, а в
  // IndexedDB что-то лежит, переносим их туда. Сразу же очищаем сам
  // ключ IndexedDB (idbSet("bookmarks", [])) — иначе, если человек потом
  // ДЕЙСТВИТЕЛЬНО уберёт все закладки (то есть в state и вправду 0), эта
  // же миграция при следующем запуске снова прочитала бы старый ключ и
  // ошибочно вернула бы удалённые закладки обратно.
  if(bookmarkedNames.size === 0){
    idbGet("bookmarks").then(function(savedNames){
      if(!Array.isArray(savedNames) || !savedNames.length) return;
      savedNames.forEach(function(n){
        bookmarkedNames.add(n);
        setSyncedBookmark(n, true);
      });
      idbSet("bookmarks", []).catch(function(){});
      if(initStarted) render();
    }).catch(function(){});
  }
  // Переключает принадлежность заметки к закладкам и точечно обновляет
  // все места, где её кнопка закладки сейчас видна — БЕЗ полной
  // перерисовки экрана открытой заметки (иначе пришлось бы пересоздавать
  // CodeMirror, см. renderEditorScreen/mountEditor). Список (обычный или
  // сама вкладка "Закладки") перерисовать целиком безопасно — там нет
  // "живого" редактора.
  function toggleBookmarkNote(name){
    var key = name.toLowerCase();
    var nowBookmarked;
    if(bookmarkedNames.has(key)){
      bookmarkedNames.delete(key);
      nowBookmarked = false;
      // при снятии закладки кнопка должна вернуться к дефолтному скрытому
      // состоянию в общем списке, а не просто стать "неактивной" — иначе
      // она осталась бы видна (пустым контуром) там, где её когда-то
      // раскрыли долгим нажатием, хотя по ТЗ по умолчанию она скрыта и
      // видна только для заметок, которые ДЕЙСТВИТЕЛЬНО в закладках.
      revealedBookmarkRows.delete(key);
    } else {
      bookmarkedNames.add(key);
      nowBookmarked = true;
    }
    setSyncedBookmark(key, nowBookmarked);
    var container = document.getElementById("settingsTabContent");
    if(!container) return;
    if(screen === "editor" && openFile && openFile.name.toLowerCase() === key){
      var hdrBtn = document.getElementById("mdEditorBookmarkBtn");
      if(hdrBtn) hdrBtn.classList.toggle("active", bookmarkedNames.has(key));
    }
    if(activeMdTab === "bookmarks") renderBookmarksScreen(container);
    else if(activeMdTab === "forgotten") renderForgottenNotesScreen(container);
    else if(screen === "list") renderListScreen(container);
  }

  // Вызывается снаружи (см. rerenderAllFromState в my.js) каждый раз,
  // когда облачная синхронизация приносит state, отличающийся от
  // локального — например, закладку добавили на другом устройстве.
  // Перечитывает список закладок из state и, если сейчас открыт список
  // заметок или сама вкладка "Закладки"/открытая заметка с изменившейся
  // отметкой, перерисовывает нужное место — тем же точечным способом,
  // что и toggleBookmarkNote выше (никогда не трогая "живой" редактор
  // ради самой заметки, только её кнопку закладки).
  function refreshBookmarksFromState(){
    var fresh = new Set(getSyncedBookmarkNames());
    var changed = fresh.size !== bookmarkedNames.size;
    if(!changed){
      fresh.forEach(function(k){ if(!bookmarkedNames.has(k)) changed = true; });
    }
    if(!changed) return;
    bookmarkedNames = fresh;
    var container = document.getElementById("settingsTabContent");
    if(!container) return;
    if(screen === "editor" && openFile){
      var hdrBtn = document.getElementById("mdEditorBookmarkBtn");
      if(hdrBtn) hdrBtn.classList.toggle("active", bookmarkedNames.has(openFile.name.toLowerCase()));
    }
    if(activeMdTab === "bookmarks") renderBookmarksScreen(container);
    else if(activeMdTab === "forgotten") renderForgottenNotesScreen(container);
    else if(screen === "list") renderListScreen(container);
  }

  function escName(s){ return escapeHtml ? escapeHtml(s) : String(s); }

  // Регистрирует один шаг навигации внутри "Моих заметок" в общем стеке
  // "назад" (см. window.AppNav в my.js) — если он есть; съедает ОДНО
  // ожидающее подавление (см. suppressNextNavPush выше), чтобы переход,
  // пришедший снаружи по [[ссылке]], не задваивал запись в истории.
  function pushMdNav(restoreFn){
    if(suppressNextNavPush){ suppressNextNavPush = false; return; }
    resumeNavFn = null; // любой новый шаг: шаг автовозврата уже не последний
    if(window.AppNav && typeof window.AppNav.push === "function"){
      window.AppNav.push(restoreFn);
      lastPushedNavFn = restoreFn;
    }
  }

  function setStatus(msg, isError){
    statusMessage = msg || "";
    statusIsError = !!isError;
    var el = document.getElementById("mdEditorStatus");
    if(el){
      el.textContent = statusMessage;
      el.classList.toggle("error", statusIsError);
    }
  }

  // ---------------------------------------------------------------------
  // ОБЛАЧНОЕ ХРАНЕНИЕ ЗАМЕТОК (TASK_MDNOTES_CLOUD.md, шаг 1 "Ядро").
  // Формат узла в облаке:
  //   /syncs/<id>/notesMeta/<noteId> = { t: <ms>, deleted: true|false }
  //   /syncs/<id>/notes/<noteId>     = { iv: "<base64>", data: "<base64>" }
  // notesMeta — ОТКРЫТЫМ текстом (id + время правки + флаг удаления) — это
  // и есть "лёгкий запрос" из раздела 4.1 ТЗ: один GET по всем заметкам без
  // единого байта текста. notes/<id> — шифроблок AES-GCM-256 (ключ —
  // SHA-256(syncId), раздел 1 ТЗ), внутри JSON {name, path, text}: решено
  // шифровать name и path вместе с текстом одним и тем же ключом/IV.
  // ---------------------------------------------------------------------

  // ---- шифрование ----
  // ⚠️ МЁРТВЫЙ КОД с шага 5.2 (19.09): getNotesCryptoKey/b64FromBuf/
  // bufFromB64/encryptNotePayload/decryptNotePayload ниже больше НИКЕМ не
  // вызываются — то же самое (тот же формат {iv, data}, тот же ключ
  // SHA-256(syncId)) теперь делает syncengine_notescrypto.js внутри
  // binding'а (см. "Sync-engine заметок" ниже, makeHooks). Оставлены
  // намеренно нетронутыми, удаление — шаг 14 общего ТЗ (уборка), не сейчас.
  var notesCryptoKeyPromise = null, notesCryptoSyncId = null;
  function getNotesCryptoKey(){
    var id = getSyncId();
    if(!id) return Promise.reject(new Error("no_sync"));
    if(notesCryptoKeyPromise && notesCryptoSyncId === id) return notesCryptoKeyPromise;
    notesCryptoSyncId = id;
    notesCryptoKeyPromise = crypto.subtle.digest("SHA-256", new TextEncoder().encode(id)).then(function(hash){
      return crypto.subtle.importKey("raw", hash, {name:"AES-GCM"}, false, ["encrypt","decrypt"]);
    });
    return notesCryptoKeyPromise;
  }
  function b64FromBuf(buf){
    var bytes = new Uint8Array(buf), bin = "";
    for(var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function bufFromB64(b64){
    var bin = atob(b64), arr = new Uint8Array(bin.length);
    for(var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr.buffer;
  }
  // Свой случайный IV (12 байт) на каждую операцию — не переиспользуется
  // (раздел 1 ТЗ).
  function encryptNotePayload(payload){
    return getNotesCryptoKey().then(function(key){
      var iv = crypto.getRandomValues(new Uint8Array(12));
      var data = new TextEncoder().encode(JSON.stringify(payload));
      return crypto.subtle.encrypt({name:"AES-GCM", iv:iv}, key, data).then(function(cipher){
        return { iv: b64FromBuf(iv.buffer), data: b64FromBuf(cipher) };
      });
    });
  }
  function decryptNotePayload(enc){
    return getNotesCryptoKey().then(function(key){
      return crypto.subtle.decrypt({name:"AES-GCM", iv: new Uint8Array(bufFromB64(enc.iv))}, key, bufFromB64(enc.data)).then(function(buf){
        return JSON.parse(new TextDecoder().decode(buf));
      });
    });
  }

  // ---- локальный офлайн-кэш заметок (IndexedDB) — расшифрованные
  // заметки, чтобы список/чтение работали сразу при холодном старте без
  // сети (раздел 3 ТЗ) ----
  var NOTES_CACHE_KEY = "notesCache_v1";
  var notesCacheSaveTimer = null;
  function persistNotesCache(){
    var plain = {};
    notesMap.forEach(function(rec, id){ plain[id] = rec; });
    idbSet(NOTES_CACHE_KEY, plain).catch(function(){});
  }
  function scheduleNotesCachePersist(){
    if(notesCacheSaveTimer) clearTimeout(notesCacheSaveTimer);
    notesCacheSaveTimer = setTimeout(persistNotesCache, 300);
  }
  // Принудительный, немедленный сброс этого debounce — вызывается при
  // visibilitychange/pagehide (см. ниже), тем же приёмом, что и
  // flushPendingSyncNow у общего state в my.js (там localStorage.setItem
  // делается синхронно в обход debounce). Без этого правка, сделанная
  // офлайн прямо перед сворачиванием/заморозкой вкладки, могла бы не
  // попасть ни в облако (сети нет), ни в этот локальный кэш (300мс
  // таймер не успел сработать) — и потеряться безвозвратно.
  function flushNotesCacheNow(){
    if(notesCacheSaveTimer){ clearTimeout(notesCacheSaveTimer); notesCacheSaveTimer = null; }
    persistNotesCache();
  }
  function loadNotesCache(){
    return idbGet(NOTES_CACHE_KEY).then(function(plain){
      if(!plain || typeof plain !== "object") return;
      Object.keys(plain).forEach(function(id){
        var rec = plain[id];
        if(!rec) return;
        notesMap.set(id, rec);
        if(!rec.deleted && rec.name && !isCardMetaRec(rec)) nameIndex.set(rec.name.toLowerCase(), id);
      });
    }).catch(function(){});
  }


  // ---------------------------------------------------------------------
  // ТЗ ПЕРЕЕЗД_В_APK, шаг 2а (06.10.2026), 12.5.3, 12.5.7, 12.5.11.
  // Экспорт/импорт настроек устройства из IndexedDB mdEditorDB (белый список) и индекс id заметок.
  // Все функции читают/пишут через те же openDb/idbSet — второго независимого открытия базы нет.
  // Экспорт ТОЛЬКО читает.
  // ---------------------------------------------------------------------
  var DEVICE_SETTINGS_IDB_KEYS = ["fontSizeStep", "fontSizeStepReading", "taskFontSizeStep", "lastNote", "openedIndex"];
  // idbGet превращает любое «ложное» значение (например, шаг шрифта 0) в null; для выгрузки
  // нужно отличать «ключа нет» от 0, поэтому здесь свой чтец без такого приведения.
  function idbGetRaw(key){
    return openDb().then(function(db){
      return new Promise(function(resolve, reject){
        var tx = db.transaction(STORE_NAME, "readonly");
        var r = tx.objectStore(STORE_NAME).get(key);
        r.onsuccess = function(){ resolve(r.result); };
        r.onerror = function(){ reject(r.error); };
      });
    }).catch(function(){ return undefined; });
  }
  // true/false; null — локальный кэш заметок ещё не загружен (ответ неизвестен, вызывающий код не должен
  // считать заметку отсутствующей).
  function noteExistsById(id){
    if(!id) return false;
    if(!notesReady) return null;
    var rec = notesMap.get(id);
    return !!(rec && !rec.deleted && rec.name);
  }
  // [{path, name, id}] по всем живым заметкам — раздел notesIndex в data.json.
  function getNotesIndexForExport(){
    var out = [];
    notesMap.forEach(function(rec, id){
      if(!rec || rec.deleted || !rec.name || isCardMetaRec(rec)) return;
      out.push({ path: rec.path || "", name: rec.name, id: id });
    });
    return out;
  }
  // Promise<{ключ: значение}> — только ключи, реально лежащие в базе; значения копируются через JSON,
  // чтобы в архив не попало ничего, кроме простых данных.
  function getDeviceSettingsForExport(){
    return Promise.all(DEVICE_SETTINGS_IDB_KEYS.map(function(k){ return idbGetRaw(k); })).then(function(vals){
      var out = {};
      DEVICE_SETTINGS_IDB_KEYS.forEach(function(k, i){
        var v = vals[i];
        if(v === undefined || v === null) return;
        try{ out[k] = JSON.parse(JSON.stringify(v)); }catch(e){}
      });
      return out;
    });
  }
  // Применяет только ключи из белого списка и только значения ожидаемого типа; остальное
  // игнорируется. Promise<число применённых ключей>.
  function applyDeviceSettingsFromImport(obj){
    if(!obj || typeof obj !== "object") return Promise.resolve(0);
    var jobs = [];
    DEVICE_SETTINGS_IDB_KEYS.forEach(function(k){
      if(!Object.prototype.hasOwnProperty.call(obj, k)) return;
      var v = obj[k];
      var ok = (k === "fontSizeStep" || k === "fontSizeStepReading" || k === "taskFontSizeStep")
        ? (typeof v === "number" && isFinite(v))
        : (v && typeof v === "object" && !Array.isArray(v));
      if(!ok) return;
      jobs.push(idbSet(k, v));
    });
    return Promise.all(jobs).then(function(){ return jobs.length; });
  }
  // Все ключи хранилища handles — для самопроверки полноты экспорта (12.5.11, п.2).
  function listDeviceSettingsKeys(){
    return openDb().then(function(db){
      return new Promise(function(resolve, reject){
        var tx = db.transaction(STORE_NAME, "readonly");
        var r = tx.objectStore(STORE_NAME).getAllKeys();
        r.onsuccess = function(){ resolve(r.result || []); };
        r.onerror = function(){ reject(r.error); };
      });
    }).catch(function(){ return []; });
  }
  // Как persistNotesCache, но возвращает Promise: импорт ждёт запись кэша заметок ПЕРЕД
  // перезагрузкой страницы (иначе заметки, которые ещё не ушли в облако, можно потерять).
  function persistNotesNow(){
    if(notesCacheSaveTimer){ clearTimeout(notesCacheSaveTimer); notesCacheSaveTimer = null; }
    var plain = {};
    notesMap.forEach(function(rec, id){ plain[id] = rec; });
    return idbSet(NOTES_CACHE_KEY, plain);
  }

  // ---- «Владелец» локальных заметок (локальный режим без синхронизации) ----
  // "local" — заметки созданы на устройстве, где синхронизации никогда не было: при её включении они остаются и
  // уходят в облако (создание кода) или сливаются с заметками аккаунта (подключение по коду).
  // "acc" — заметки принадлежат аккаунту (были синхронизированы, в том числе у отключённого устройства): при
  // подключении к ДРУГОМУ аккаунту обнуляются, как и раньше (находка 3 шага 5) — чужие заметки в новый аккаунт не утекут.
  var NOTES_OWNER_KEY = "mdNotesOwner_v1";
  function getNotesOwner(){ try{ return localStorage.getItem(NOTES_OWNER_KEY) || ""; }catch(e){ return ""; } }
  function setNotesOwner(v){ try{ localStorage.setItem(NOTES_OWNER_KEY, v); }catch(e){} }
  function hasLiveNotes(){
    var any = false;
    notesMap.forEach(function(rec){ if(rec && !rec.deleted && rec.name) any = true; });
    return any;
  }
  // Вызывается один раз после загрузки кэша. Метка ещё не стоит: синхронизация есть, или в кэше уже лежат заметки (кэш
  // старой версии: заметки были с синхронизацией, потом её отключили) — это заметки аккаунта; пусто и без синхронизации —
  // дальше заметки будут чисто локальными.
  function ensureNotesOwner(){
    if(getNotesOwner()) return;
    setNotesOwner((getSyncId() || hasLiveNotes()) ? "acc" : "local");
  }
  // Все живые записи — заново в очередь на отправку (dirty-флаги движка живут только в памяти, поэтому заметки,
  // созданные до включения синхронизации, сами в облако не попадут).
  function markAllLiveNotesDirty(){
    notesMap.forEach(function(rec, id){
      if(!rec || rec.deleted || !rec.name) return;
      try{ binding.save(id, { name: rec.name, path: rec.path, text: rec.text }); }catch(e){}
    });
  }
  // my.js зовёт после создания кода синхронизации на этом устройстве (handleCreateCode): локальные заметки уходят в облако.
  function onSyncEnabled(){
    setNotesOwner("acc");
    if(!notesReady) return;
    markAllLiveNotesDirty();
    binding.pushNow().catch(function(){});
  }

  // Единая точка предзагрузки: вызывается один раз при старте модуля (см.
  // низ файла), а также из initNotesModule на случай, если синхронизация
  // была настроена уже ПОСЛЕ старта модуля (тогда getSyncId() при первом
  // вызове внизу файла ещё возвращал null, и предзагрузка не запускалась).
  // notesCachePreloadPromise защищает от повторной загрузки — второй и
  // последующие вызовы просто возвращают тот же промис.
  var notesCachePreloadPromise = null;
  function preloadNotesCache(){
    if(notesCachePreloadPromise) return notesCachePreloadPromise;
    notesCachePreloadPromise = loadNotesCache().then(function(){
      ensureNotesOwner();
      rebuildTree();
      notesReady = true;
      migrateLegacyCardNotes();
      maybeRunImageCleanup(); // папка картинок могла быть готова раньше notesMap
    });
    return notesCachePreloadPromise;
  }

  // ---- дерево папок из notesMap.path (раздел 2 ТЗ: "папка" — это просто
  // общий префикс path у нескольких заметок, реальной файловой системы
  // больше нет) ----
  // Записи самих карточек вкладки 9 (itemcards.js) для синхронизации (ТЗ карточек, 12.4, вариант А): JSON карточки в text, id записи
  // «cm» + id карточки (одинаковый на всех устройствах — две копии одной карточки не плодятся). Обычные записи notesMap
  // (синхронизируются вместе с заметками), но с особым путём: в списке, поиске и «забытых» не показываются.
  var CARD_META_PATH = "\u0001cardmeta";
  function isCardMetaRec(rec){ return !!rec && rec.path === CARD_META_PATH; }
  // Прежний скрытый путь тел заметок-карточек (функцию убрали): записи с ним один раз переносятся в папку QR-заметок.
  var LEGACY_CARD_NOTES_PATH = "\u0001cards";
  function buildTreeFromNotes(){
    var root = { name: "", path: "", folders: [], files: [] };
    var folderCache = { "": root };
    function getFolderNode(pathStr){
      pathStr = pathStr || "";
      if(folderCache[pathStr]) return folderCache[pathStr];
      var parts = pathStr.split("/").filter(Boolean);
      var cur = root, curPath = "";
      for(var i = 0; i < parts.length; i++){
        curPath = curPath ? curPath + "/" + parts[i] : parts[i];
        if(folderCache[curPath]){ cur = folderCache[curPath]; continue; }
        var node = { name: parts[i], path: curPath, folders: [], files: [], parent: cur };
        cur.folders.push(node);
        folderCache[curPath] = node;
        cur = node;
      }
      return cur;
    }
    notesMap.forEach(function(rec, id){
      if(!rec || rec.deleted || !rec.name || isCardMetaRec(rec)) return;
      var folder = getFolderNode(rec.path);
      folder.files.push({ name: rec.name, id: id });
    });
    // пустые папки, созданные кнопкой «+» → «Папка» (у заметок их нет, поэтому хранятся отдельно — LTNoteCards в my.js)
    try{
      var folderApi = window.LTNoteCards;
      if(folderApi && typeof folderApi.listFolders === "function"){
        folderApi.listFolders().forEach(function(p){ getFolderNode(p); });
      }
    }catch(e){}
    return root;
  }
  // Цепочка имён папок от корня до узла — используется, чтобы после
  // перестроения дерева (новый объект, старые ссылки на узлы не годятся)
  // найти "то же самое" место, а не сбрасывать пользователя в корень.
  function folderPath(node){
    var path = [];
    var n = node;
    while(n && n.parent){ path.unshift(n.name); n = n.parent; }
    return path;
  }
  function findNodeByPath(root, path){
    var n = root;
    for(var i = 0; i < path.length; i++){
      var found = null;
      for(var j = 0; j < n.folders.length; j++){
        if(n.folders[j].name === path[i]){ found = n.folders[j]; break; }
      }
      if(!found) return null;
      n = found;
    }
    return n;
  }
  function rebuildTree(){
    var oldPath = currentDirNode ? folderPath(currentDirNode) : null;
    rootTree = buildTreeFromNotes();
    currentDirNode = oldPath ? (findNodeByPath(rootTree, oldPath) || rootTree) : rootTree;
  }
  // Уникальность имени по ВСЕМУ дереву без учёта регистра (раздел 2 ТЗ:
  // перелинковка [[имя]] требует, чтобы двух заметок с одинаковым именем
  // не существовало одновременно).
  function isNoteNameTaken(name, exceptId){
    var id = nameIndex.get((name || "").toLowerCase());
    return !!(id && id !== exceptId);
  }

  // ---------------------------------------------------------------------
  // Sync-engine заметок (TASK_UNIFIED_SYNC.md, шаг 5.2, поверх шага 5.1) —
  // заменяет старую пару "dirtyNoteIds + markNoteDirty + pushDirtyNotes +
  // syncNotesFromCloud". Единственная точка мутации теперь binding.save/
  // remove (изменить и поставить в очередь на отправку — один вызов, как и
  // у остальных сторов проекта). notesMap/IndexedDB-кэш/облачный формат не
  // изменились — адаптер движка (syncengine_notesbinding.js) пишет в
  // notesMap НА МЕСТЕ, синхронно внутри save()/remove() (контракт сверен
  // тестами модуля). nameIndex и markReferencedNamesDirty остаются здесь —
  // движок про них не знает.
  // ---------------------------------------------------------------------
  // Вынесено в функцию (шаг 5, находка 3 — очистка notesCache_v1 при смене
  // syncId): resetLocalNotesForAccountSwitch ниже пересоздаёт binding с теми
  // же опциями, чтобы получить чистый внутренний движок (своё dirty-
  // состояние с нуля) вместо ручной чистки — у engine всё равно нет API для
  // сброса стора.
  function createNotesBindingInstance(){
    return window.SyncEngineNotesBinding.createNotesBinding({
      io: { fetchCloudPath: fetchCloudPath, patchCloud: patchCloud, deleteCloudPath: deleteCloudPath },
      makeHooks: window.SyncEngineNotesCrypto.makeNotesHooks,
      getSyncId: getSyncId,
      notesMap: notesMap,
      isOnline: isOnline,
      debounceMs: NOTES_PUSH_DEBOUNCE_MS,
      retryDelays: NOTES_RETRY_DELAYS,
      // Решение пользователя (шаг 5.2, п.1): оставить выключенным — ровно
      // старое поведение (syncNow = pull, без досылки "локально новее
      // облака"). Находка 3 (верификация шага 5, 23.09) подтвердила, что
      // notesCache_v1/notesMap не были изолированы по syncId — теперь это
      // закрыто resetLocalNotesForAccountSwitch (см. ниже), а не reconcile;
      // включать reconcile — отдельный, самостоятельный вопрос.
      reconcile: false,
      schedulePersist: scheduleNotesCachePersist,
      persistNow: flushNotesCacheNow,
      onRemoteApplied: handleNotesRemoteApplied,
      log: function(msg){ if(window.Debug) window.Debug.log(msg); }
    });
  }
  var binding = createNotesBindingInstance();

  // Чужая правка, применённая pull'ом (см. onRemoteApplied в контракте
  // binding'а) — notesMap уже обновлён адаптером ДО этого вызова; здесь
  // только то, что раньше делал inline-код внутри syncNotesFromCloud:
  // nameIndex, markReferencedNamesDirty (картинка могла появиться/
  // пропасть), открытая заметка (обновить на месте или закрыть, если её
  // удалили с другого устройства и в ней нет несохранённых правок).
  // rebuildTree()/render() — за вызывающим кодом (syncNotesOnTabEnter),
  // одним разом на весь пул, а не на каждую применённую запись отдельно.
  function handleNotesRemoteApplied(evt){
    var id = evt.id, rec = evt.rec, prev = evt.prev, deleted = evt.deleted;
    if(prev && prev.name) nameIndex.delete(prev.name.toLowerCase());
    if(!deleted && rec && rec.name && !isCardMetaRec(rec)) nameIndex.set(rec.name.toLowerCase(), id);
    markReferencedNamesDirty();
    if(isCardMetaRec(rec) || isCardMetaRec(prev)) scheduleCardMetaNotify();
    if(!deleted && rec && rec.path === LEGACY_CARD_NOTES_PATH) setTimeout(migrateLegacyCardNotes, 0); // старая версия на другом устройстве прислала скрытую заметку-карточку
    if(!(openFile && openFile.id === id && !openFile.dirty)) return;
    if(deleted){
      openFile = null;
      destroyEditor();
      screen = "list";
      persistListScreenIfList();
      setStatus("Эта заметка была удалена на другом устройстве.", false);
    } else if(cmView && rec){
      openFile.text = rec.text;
      openFile.path = rec.path;
      cmView.dispatch({ changes: { from: 0, to: cmView.state.doc.length, insert: rec.text } });
      refreshDatesField();
    }
  }

  // ---------------------------------------------------------------------
  // Сброс локальных заметок при смене аккаунта синхронизации (TASK_UNIFIED_
  // SYNC.md, шаг 5, находка 3 верификации 23.09) — вызывается ИЗ my.js,
  // ЕДИНСТВЕННО из joinWithCode (подключение по чужому коду), симметрично
  // personalShadowStateReplaced() для личных задач. У mdeditor.js свой
  // ПОЛНОСТЬЮ ОТДЕЛЬНЫЙ офлайн-кэш (mdEditorDB/notesCache_v1) и свой канал
  // синхронизации (notes/notesMeta вырезаны из fetchCloudBlob в joinWithCode
  // через stripCloudReservedSubtrees) — на момент joinWithCode новых заметок
  // под рукой ещё нет, сверяться не с чем (в отличие от личных задач, где
  // новый state уже приехал в том же вызове), поэтому корректный вариант —
  // обнулить локальное и подтянуть заметки нового аккаунта с нуля. НЕ
  // вызывается из «Отключить синхронизацию»/создания кода первым устройством
  // — там локальный прогресс должен сохраняться, это уже правильно работает.
  // ---------------------------------------------------------------------
  function resetLocalNotesForAccountSwitch(){
    if(getNotesOwner() === "local" && notesReady){
      // Заметки созданы без синхронизации и ни к какому аккаунту не принадлежат: не стираем, а отправляем в
      // подключаемый аккаунт и подтягиваем его заметки (id у заметок уникальны, перетереть друг друга не могут).
      setNotesOwner("acc");
      binding.destroy();
      binding = createNotesBindingInstance();
      markAllLiveNotesDirty();
      binding.syncNow().then(function(){
        rebuildTree();
        if(screen === "list") render();
      }).catch(function(){});
      return;
    }
    setNotesOwner("acc");
    if(openFile){
      openFile = null;
      destroyEditor();
    }
    binding.destroy(); // снимает таймеры/подписку на dirty — ничего не долетит от старого аккаунта
    cardMetaPulledOk = false; // записи карточек нового аккаунта ещё не подтянуты — «исчезла в облаке» судить рано
    notesMap.clear();
    flushNotesCacheNow(); // синхронно, в обход debounce — даже перезагрузка посреди процесса не оставит чужие заметки на диске
    nameIndex.clear();
    screen = "list";
    noteInfoOpen = false;
    setStatus("", false);
    rebuildTree(); // rootTree/currentDirNode пересобираются из уже пустого notesMap
    render();
    binding = createNotesBindingInstance(); // свежий движок — своё dirty-состояние с нуля, чистить engine отдельно не нужно
    binding.pullNow(); // сразу забрать заметки нового аккаунта, не ждать следующего открытия вкладки
  }

  // ---- CRUD над notesMap — синхронные, локальные правки; в облако уходят
  // debounce-пушем внутри binding'а (см. выше) ----
  function createNoteRecord(name, path, initialBody){
    var id = generateId();
    var today = todayRu();
    var text = buildMetaLine(today, today, today) + (initialBody || "");
    binding.save(id, { name: name, path: path || "", text: text });
    var rec = notesMap.get(id);
    nameIndex.set(name.toLowerCase(), id);
    markReferencedNamesDirty();
    return rec;
  }
  function renameNoteRecord(id, newName){
    var rec = notesMap.get(id);
    if(!rec) return false;
    nameIndex.delete(rec.name.toLowerCase());
    binding.save(id, { name: newName, path: rec.path, text: rec.text });
    nameIndex.set(newName.toLowerCase(), id);
    markReferencedNamesDirty();
    return true;
  }
  function editNoteRecordText(id, newText){
    var rec = notesMap.get(id);
    if(!rec) return;
    binding.save(id, { name: rec.name, path: rec.path, text: newText });
    markReferencedNamesDirty();
  }
  // withImages=true — удаление заметки пользователем (список, папка): картинки из её текста
  // удаляются вместе с ней. Замена заметок при импорте архива зовёт без флага — картинки там
  // приходят из того же архива.
  function deleteNoteRecord(id, withImages){
    var rec = notesMap.get(id);
    if(!rec) return;
    var ownText = rec.text;
    nameIndex.delete(rec.name.toLowerCase());
    binding.remove(id);
    markReferencedNamesDirty();
    if(withImages){
      deleteImagesOfText(ownText, id);
      if(window.TaskFiles) window.TaskFiles.deleteForText(ownText, id); // видео и файлы заметки (taskfiles.js), если на них нет других ссылок
    }
  }
  // Правки в тексте ДРУГИХ заметок при переименовании (замена [[старое]] на
  // [[новое]] — существовавшая и раньше фича, см. историю правок) — теперь
  // просто синхронный проход по notesMap в памяти, без файлового I/O.
  function propagateRenameInMemory(oldName, newName){
    var esc = oldName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    var re = new RegExp("\\[\\[(" + esc + ")\\]\\]", "gi");
    notesMap.forEach(function(rec, id){
      if(rec.deleted || !rec.text) return;
      re.lastIndex = 0;
      if(!re.test(rec.text)) return;
      re.lastIndex = 0;
      rec.text = rec.text.replace(re, "[[" + newName + "]]");
      binding.save(id, { name: rec.name, path: rec.path, text: rec.text });
      markReferencedNamesDirty();
      if(openFile && openFile.id === id){
        openFile.text = rec.text;
        if(cmView) cmView.dispatch({ changes: { from: 0, to: cmView.state.doc.length, insert: rec.text } });
      }
    });
  }

  // ---------------------------------------------------------------------
  // ИМПОРТ / ЭКСПОРТ .md И .zip (TASK_MDNOTES_CLOUD.md, шаг 2 "Интерфейс
  // списка", раздел 5-7 ТЗ). Кнопки — последние элементы прокручиваемого
  // списка заметок, см. renderListScreen ниже; кнопка скачивания ОДНОЙ
  // заметки — в шапке открытой заметки, см. renderEditorScreen.
  // ---------------------------------------------------------------------

  // Скачивание произвольного Blob — общий приём (createObjectURL + клик по
  // временной невидимой ссылке), используется и для .md, и для .zip ниже.
  function triggerBlobDownload(blob, filename){
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(function(){
      if(a.parentNode) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    }, 0);
  }

  // Заметка -> имя файла .md внутри архива, с учётом её "папки" (path,
  // см. buildTreeFromNotes выше) — сохраняем структуру дерева в zip
  // (раздел 6 ТЗ: "с сохранением структуры папок через MiniZip.createZip").
  function noteZipEntryName(rec){
    return (rec.path ? rec.path + "/" : "") + rec.name + ".md";
  }

  // Раздел 6 ТЗ: скачать ОДНУ открытую заметку как .md-файл — кнопка в
  // шапке экрана редактора (см. renderEditorScreen).
  function downloadSingleNote(){
    if(!openFile) return;
    var blob = new Blob([openFile.text], { type: "text/markdown;charset=utf-8" });
    triggerBlobDownload(blob, openFile.name + ".md");
  }

  // Плоский список {name, data:Uint8Array} по всем незаметкам-неудалённым
  // записям notesMap, с сохранением структуры папок в имени (см.
  // noteZipEntryName выше) — общий код для кнопки "Скачать все заметки"
  // (downloadAllNotesZip ниже, раздел 6 ТЗ) и для общего ZIP-бэкапа
  // (READER_PLAN.md, Этап B, шаг 5, 11.09; см. getNotesFilesForExport в
  // публичном API и bindExportButton в my.js). Заметки в памяти уже
  // расшифрованы (см. комментарий у downloadAllNotesZip) — здесь никакой
  // отдельной расшифровки не требуется.
  function buildNotesFileList(){
    var files = [];
    notesMap.forEach(function(rec){
      if(!rec || rec.deleted || !rec.name || isCardMetaRec(rec)) return;
      files.push({ name: noteZipEntryName(rec), data: new TextEncoder().encode(rec.text || "") });
    });
    return files;
  }

  // Раздел 6 ТЗ: скачать ВСЕ заметки пользователя как .zip, расшифровывая
  // на лету (заметки в памяти, notesMap, УЖЕ расшифрованы — шифруется
  // только то, что уходит/приходит из Firebase, см. encryptNotePayload/
  // decryptNotePayload выше) — с сохранением структуры папок.
  function downloadAllNotesZip(){
    if(!MiniZip){
      setStatus("Не удалось собрать .zip: модуль ZIP не загружен.", true);
      return;
    }
    var files = buildNotesFileList();
    if(!files.length){
      setStatus("Заметок пока нет — нечего скачивать.", true);
      return;
    }
    try{
      var zipBytes = MiniZip.createZip(files);
      var blob = new Blob([zipBytes], { type: "application/zip" });
      triggerBlobDownload(blob, "Мои заметки.zip");
    }catch(e){
      setStatus("Не удалось собрать .zip: " + (e && e.message ? e.message : e), true);
    }
  }

  // ---- импорт: создание записи заметки БЕЗ форсирования строки метаданных
  // (в отличие от createNoteRecord выше, которая пишет её сразу для
  // ЗАВЕДОМО новой пустой заметки) — импортированный текст сохраняется как
  // есть; своя строка метаданных допишется при первом реальном
  // автосохранении, как и у любой "старой" заметки без неё (см.
  // parseNoteMeta/virtualLegacyDatePairRu выше). ----
  // 06.10 (ТЗ ПЕРЕЕЗД_В_APK, шаг 2а, 12.5.3): необязательный preferredId — id заметки из архива
  // (раздел notesIndex в data.json). Используется, только если он безопасен для пути в облаке и не
  // занят ЖИВОЙ заметкой (запись-тумбстоун с тем же id оживает: адаптер движка при put снимает
  // deleted, а saveRecord ставит новую метку времени). Иначе, как раньше, выдаётся новый id.
  var IMPORTED_NOTE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
  // 08.10 (ТЗ ПЕРЕЕЗД_В_APK, шаг 6, 12.12): skipCreatedRecord — не писать в state запись «новая заметка»
  // (recordNoteCreated). При восстановлении из архива настоящие записи notecreated:<день>-<суффикс> с
  // исходными датами приходят вместе с state, а новая запись с сегодняшним днём искажала бы «Карту дней
  // года» (все заметки «создавались» в день импорта) и уходила бы в облако. Для обычного импорта .md/.zip
  // (applyEntries) параметр не передаётся: такие заметки действительно новые.
  function createImportedNoteRecord(name, path, text, preferredId, skipCreatedRecord){
    var id = null;
    if(typeof preferredId === "string" && IMPORTED_NOTE_ID_RE.test(preferredId)){
      var occupied = notesMap.get(preferredId);
      if(!occupied || occupied.deleted) id = preferredId;
    }
    if(!id) id = generateId();
    binding.save(id, { name: name, path: path || "", text: text || "" });
    var rec = notesMap.get(id);
    nameIndex.set(name.toLowerCase(), id);
    markReferencedNamesDirty();
    if(!skipCreatedRecord) recordNoteCreated(name, rec && rec.id);
    return rec;
  }

  // ---------------------------------------------------------------------
  // Подтверждение перезаписи при импорте (раздел 5 ТЗ пересмотрен
  // пользователем 06.09: вместо диалога "что делать с ЭТОЙ заметкой" по
  // каждому конфликту — импорт всегда заменяет заметки, совпавшие по
  // имени, текстом из файла/архива. Если совпадений вообще нет — импорт
  // идёт молча, без единого диалога. Если хотя бы одно совпадение есть —
  // одно общее предупреждение на весь импорт, до того как что-либо
  // изменится: пользователь либо подтверждает замену всех совпавших
  // разом, либо отменяет весь импорт целиком (частичной отмены нет).
  // С 19.09 единая плашка-подтверждение my.js (window.AppConfirmBar), раньше
  // была карточка .mdeditor-cleanup-overlay/-card, как у openNewNoteDialog
  // выше. Возвращает Promise<boolean> (true — подтверждено).
  // ---------------------------------------------------------------------
  function showOverwriteConfirmDialog(count){
    return new Promise(function(resolve){
      var text = count === 1
        ? 'Заметка с таким именем уже есть в блокноте — она будет заменена версией из файла. Продолжить?'
        : 'Заметок с такими же именами уже ' + count + ' — они будут заменены версиями из файла/архива. Продолжить?';
      window.AppConfirmBar.open(text, function(){ resolve(true); }, {
        yesTitle: "Заменить",
        onCancel: function(){ resolve(false); }
      });
    });
  }

  // Простое информационное окно с одной кнопкой "Понятно" — тот же
  // .mdeditor-cleanup-card, что и у диалогов выше, но без выбора (раздел 5
  // ТЗ: предупреждение, что картинки/прочие файлы из архива не перенесены).
  function showImportInfoDialog(message){
    var box = document.querySelector(".settings-modal-box");
    if(!box) return;
    var overlay = document.createElement("div");
    overlay.className = "mdeditor-cleanup-overlay";
    var card = document.createElement("div");
    card.className = "mdeditor-cleanup-card";
    card.innerHTML =
      '<div class="mdeditor-cleanup-title"></div>' +
      '<div class="mdeditor-cleanup-actions">' +
        '<button type="button" class="mdeditor-cleanup-cancel mdeditor-cleanup-primary" id="mdEditorImportInfoOk">Понятно</button>' +
      '</div>';
    card.querySelector(".mdeditor-cleanup-title").textContent = message;
    overlay.appendChild(card);
    box.appendChild(overlay);
    function close(){ if(overlay.parentNode) overlay.parentNode.removeChild(overlay); }
    document.getElementById("mdEditorImportInfoOk").addEventListener("click", close);
    overlay.addEventListener("click", function(ev){ if(ev.target === overlay) close(); });
  }

  // Импортирует набор записей {name, path, text} (одна для .md-файла,
  // несколько для .zip — см. вызовы ниже). Раздел 5 ТЗ пересмотрен
  // пользователем 06.09: конфликт имени больше не разбирается по одной
  // заметке за раз — заметки, совпавшие по имени с уже существующими,
  // всегда ЗАМЕНЯЮТСЯ текстом из импорта. Если совпадений вообще нет —
  // импорт применяется сразу, без единого диалога (см.
  // showOverwriteConfirmDialog выше). Если совпадения есть — сначала одно
  // общее предупреждение на весь импорт; отмена — отменяет импорт
  // целиком, ничего не меняя (частичного импорта при отмене нет).
  // Возвращает Promise<{imported, replaced, cancelled}>.
  function importNoteEntries(entries){
    var conflictCount = 0;
    for(var j = 0; j < entries.length; j++){
      if(isNoteNameTaken(entries[j].name)) conflictCount++;
    }
    function applyEntries(){
      var imported = 0, replaced = 0;
      entries.forEach(function(entry){
        var name = entry.name, path = entry.path, text = entry.text;
        var existingId = isNoteNameTaken(name) ? nameIndex.get(name.toLowerCase()) : null;
        if(existingId){
          editNoteRecordText(existingId, text);
          replaced++;
        } else {
          createImportedNoteRecord(name, path, text);
          imported++;
        }
      });
      return { imported: imported, replaced: replaced, cancelled: false };
    }
    if(!conflictCount) return Promise.resolve(applyEntries());
    return showOverwriteConfirmDialog(conflictCount).then(function(confirmed){
      if(!confirmed) return { imported: 0, replaced: 0, cancelled: true };
      return applyEntries();
    });
  }

  // READER_PLAN.md, Этап B, шаг 6 (11.09) — категория "Заметки" выборочного
  // импорта общего ZIP-бэкапа (см. applyImportSelection в my.js). В отличие
  // от importNoteEntries выше (которая заменяет только заметки, СОВПАВШИЕ
  // по имени, и оставляет остальные как есть), эта категория полностью
  // заменяет заметки на устройстве: сначала мягко удаляются (deleteNoteRecord
  // — штатный уход в синхронизацию как soft-delete) вообще ВСЕ текущие
  // заметки, затем все записи из архива добавляются как новые
  // (createImportedNoteRecord), без диалога подтверждения — пользователь
  // уже подтвердил замену на экране выбора категорий импорта. entries —
  // [{name, path, text}], тот же формат, что строит handleImportFile из
  // MiniZip.extractMarkdownFiles.
  function replaceAllNotesFromEntries(entries){
    var existingIds = [];
    notesMap.forEach(function(rec, id){
      if(rec && !rec.deleted && !isCardMetaRec(rec)) existingIds.push(id); // записи и тела карточек вкладки 9 импорт заметок не трогает
    });
    existingIds.forEach(function(id){
      var rec = notesMap.get(id);
      if(rec) revealedBookmarkRows.delete(rec.name.toLowerCase());
      // Закладки здесь НЕ снимаются (до 7.5 для каждой заметки писалось {c:false} с текущим временем: это затирало
      // закладки из только что импортированного архива и уходило в облако — закладки исчезали на всех устройствах).
      // Закладки привязаны к имени и остаются в state; после замены заметок набор перечитывается из него.
      deleteNoteRecord(id);
    });
    entries.forEach(function(entry){
      createImportedNoteRecord(entry.name, entry.path, entry.text, entry.id, true);
    });
    bookmarkedNames = new Set(getSyncedBookmarkNames());
    rebuildTree();
    var container = document.getElementById("settingsTabContent");
    if(container) render();
  }

  // Обрабатывает выбранный пользователем файл (.md или .zip) — точка входа
  // для кнопки "Загрузить .md или .zip" (см. renderListScreen ниже).
  // targetNode — текущая открытая "папка" (одиночный .md кладётся в неё;
  // структура папок ИЗ .zip самодостаточна и используется как есть,
  // раздел 5 ТЗ, поэтому targetNode для .zip не участвует).
  function handleImportFile(file, targetNode){
    var lowerName = (file.name || "").toLowerCase();
    if(lowerName.endsWith(".zip")){
      if(!MiniZip){
        setStatus("Не удалось прочитать .zip: модуль ZIP не загружен.", true);
        return;
      }
      file.arrayBuffer().then(function(buf){
        return MiniZip.extractMarkdownFiles(buf);
      }).then(function(result){
        var entries = result.mdFiles.map(function(f){
          var slash = f.path.lastIndexOf("/");
          var dir = slash >= 0 ? f.path.slice(0, slash) : "";
          var base = slash >= 0 ? f.path.slice(slash + 1) : f.path;
          var noteName = base.replace(/\.md$/i, "").trim() || "Без названия";
          return { name: noteName, path: dir, text: f.text };
        });
        if(!entries.length){
          setStatus("В архиве не найдено файлов .md.", true);
          return;
        }
        return importNoteEntries(entries).then(function(summary){
          if(summary.cancelled){
            setStatus("Импорт отменён.", false);
            return;
          }
          rebuildTree();
          var container = document.getElementById("settingsTabContent");
          if(container) render();
          setStatus("Импортировано: " + summary.imported +
            (summary.replaced ? ", заменено: " + summary.replaced : "") + ".", false);
          if(result.hasOtherFiles){
            showImportInfoDialog("В архиве были и другие файлы (например, картинки) — они не перенесены. Изображения в «Моих заметках» подключаются отдельно, через папку картинок.");
          }
        });
      }).catch(function(e){
        setStatus("Не удалось прочитать .zip: " + (e && e.message ? e.message : e), true);
      });
      return;
    }
    if(lowerName.endsWith(".md")){
      file.text().then(function(text){
        var noteName = file.name.replace(/\.md$/i, "").trim() || "Без названия";
        return importNoteEntries([{ name: noteName, path: targetNode ? targetNode.path : "", text: text }]);
      }).then(function(summary){
        if(summary.cancelled){
          setStatus("Загрузка отменена.", false);
          return;
        }
        rebuildTree();
        render();
        if(summary.replaced) setStatus("Заметка заменена.", false);
        else setStatus("Заметка загружена.", false);
      }).catch(function(e){
        setStatus("Не удалось прочитать файл: " + (e && e.message ? e.message : e), true);
      });
      return;
    }
    setStatus("Выберите файл .md или .zip.", true);
  }

  // Обрабатывает .zip с картинками — точка входа для кнопки "Загрузить
  // zip картинок" (см. renderListScreen выше, READER_PLAN.md, шаг 2). В
  // отличие от handleImportFile (заметки, MiniZip.extractMarkdownFiles),
  // здесь нужны произвольные БИНАРНЫЕ записи архива —
  // MiniZip.extractAllFiles (minizip.js), с фильтром по IMAGE_EXT_RE уже
  // здесь, а не в minizip.js. Файлы кладутся В КОРЕНЬ images/ (OPFS), той
  // же логикой разрешения конфликта имён, что и вставка одной картинки
  // через скрепку (suggestFreeImageName/insertImageAtCursor выше) —
  // запись из архива, чьё имя уже занято в imageIndex, получает суффикс
  // "(2)" и т.д., а не молча перезаписывает существующий файл. Структура
  // папок внутри архива не сохраняется (папка images/ плоская по смыслу,
  // см. imageIndex/buildImageIndex) — берётся только имя файла без пути.
  // Файлы записываются последовательно, не параллельно: suggestFreeImageName
  // читает imageIndex, который здесь же и пополняется по ходу — при
  // параллельной записи два одноимённых файла из одного архива могли бы
  // получить одно и то же предложенное имя "(2)" и затереть друг друга.
  function handleImportImagesZip(file){
    if(!MiniZip || !MiniZip.extractAllFiles){
      setStatus("Не удалось прочитать .zip: модуль ZIP не загружен.", true);
      return;
    }
    ensureImagesReady().then(function(ready){
      if(!ready){
        setStatus("Не удалось получить доступ к хранилищу картинок.", true);
        return;
      }
      return file.arrayBuffer().then(function(buf){
        return MiniZip.extractAllFiles(buf);
      }).then(function(entries){
        var imageEntries = entries.filter(function(e){ return IMAGE_EXT_RE.test(e.path); });
        var otherCount = entries.length - imageEntries.length;
        if(!imageEntries.length){
          setStatus("В архиве не найдено картинок.", true);
          return;
        }
        var added = 0, tooBig = 0;
        function next(i){
          if(i >= imageEntries.length){
            refreshMountedImageNodes();
            var msg = "Загружено картинок: " + added +
              (otherCount ? " (пропущено файлов другого типа: " + otherCount + ")" : "") + ".";
            // Раздел 7 ТЗ (TASK_FILE_SYNC_RTDB.md, шаг 5, 16.09) — тот же
            // приём, что у пакетного импорта книг (handleImportBooksFile,
            // my.js): гейт по размеру срабатывает сам по себе внутри
            // registerFileInRegistry, здесь только сводное предупреждение.
            if(tooBig && deps.fileExceedsSyncSizeLimit){
              msg += " Слишком большие для автосинхронизации, перенесите вручную: " + tooBig +
                " " + (deps.pluralRu ? deps.pluralRu(tooBig, IMAGE_FORMS) : "картинок") + ".";
            }
            setStatus(msg, false);
            return;
          }
          var entry = imageEntries[i];
          var baseName = entry.path.slice(entry.path.lastIndexOf("/") + 1);
          var finalName = imageIndex.has(baseName.toLowerCase()) ? suggestFreeImageName(baseName) : baseName;
          imagesDirHandle.getFileHandle(finalName, { create: true }).then(function(fileHandle){
            return fileHandle.createWritable().then(function(writable){
              return writable.write(entry.data).then(function(){ return writable.close(); });
            }).then(function(){ return fileHandle; });
          }).then(function(fileHandle){
            imageIndex.set(finalName.toLowerCase(), { handle: fileHandle, name: finalName });
            recordImageAdded(finalName, entry.data.buffer ?
              entry.data.buffer.slice(entry.data.byteOffset, entry.data.byteOffset + entry.data.byteLength) : entry.data);
            if(deps.fileExceedsSyncSizeLimit && deps.fileExceedsSyncSizeLimit(entry.data.byteLength)) tooBig++;
            added++;
            next(i + 1);
          }).catch(function(e){
            setStatus("Не удалось сохранить \"" + baseName + "\": " + (e && e.message ? e.message : e), true);
          });
        }
        next(0);
      });
    }).catch(function(e){
      setStatus("Не удалось прочитать .zip: " + (e && e.message ? e.message : e), true);
    });
  }

  // READER_PLAN.md, Этап B, шаг 6 (11.09) — стирает ВСЕ записи в корне
  // images/ (OPFS), включая вложенные подпапки (buildImageIndex ходит по
  // ним рекурсивно, поэтому удаление подпапок делаем recursive:true) —
  // подготовка к категории "Картинки заметок" выборочного импорта общего
  // ZIP-бэкапа (см. replaceAllImagesFromEntries ниже).
  function clearImagesDir(){
    return getImagesDirHandle().then(function(dir){
      var names = [];
      async function collect(){
        for await (var entry of dir.entries()){ names.push(entry[0]); }
      }
      return collect().then(function(){
        return names.reduce(function(p, name){
          return p.then(function(){
            return dir.removeEntry(name, { recursive: true }).catch(function(){});
          });
        }, Promise.resolve());
      });
    });
  }

  // READER_PLAN.md, Этап B, шаг 6 (11.09) — категория "Картинки заметок"
  // выборочного импорта общего ZIP-бэкапа (см. applyImportSelection в
  // my.js): полностью заменяет содержимое images/ файлами из архива.
  // Сначала стирает всё текущее (clearImagesDir выше), затем пишет файлы
  // ПОСЛЕДОВАТЕЛЬНО (не параллельно — та же причина, что и у
  // handleImportImagesZip выше: imageIndex пополняется по ходу записи) в
  // корень images/ — в архиве картинки и так плоские (см.
  // getImageFilesForExport), поэтому вложенные пути не восстанавливаются.
  // entries — [{name, data:Uint8Array}].
  function replaceAllImagesFromEntries(entries){
    return getImagesDirHandle().then(function(){
      return clearImagesDir();
    }).then(function(){
      imageIndex = new Map();
      function next(i){
        if(i >= entries.length) return Promise.resolve();
        var entry = entries[i];
        return imagesDirHandle.getFileHandle(entry.name, { create: true }).then(function(fh){
          return fh.createWritable().then(function(w){
            return w.write(entry.data).then(function(){ return w.close(); });
          }).then(function(){ return fh; });
        }).then(function(fh){
          imageIndex.set(entry.name.toLowerCase(), { handle: fh, name: entry.name });
          var buf = entry.data.buffer ?
            entry.data.buffer.slice(entry.data.byteOffset, entry.data.byteOffset + entry.data.byteLength) : entry.data;
          return recordImageAdded(entry.name, buf).then(function(){ return next(i + 1); });
        });
      }
      return next(0);
    }).then(function(){
      refreshMountedImageNodes();
    });
  }

  // ---- облачный пуш/пул заметок — теперь целиком внутри binding'а
  // (debounce/повтор с нарастающей паузой/лёгкий notesMeta+точечная
  // загрузка тел — см. "Sync-engine заметок" выше и
  // syncengine_notesbinding.js): binding.pushNow({keepalive})/
  // binding.pullNow()/binding.syncNow() заменяют прежние
  // scheduleNotesCloudPush/pushDirtyNotes/syncNotesFromCloud. ----

  // ---------------------------------------------------------------------
  // Точки входа вкладок — вызываются из switchSettingsTab при каждом
  // открытии. Состояние (notesMap/открытая заметка) переживает
  // переключения между вкладками настроек в рамках одной сессии.
  // ---------------------------------------------------------------------
  // раздел 4.1 ТЗ: лёгкая сверка с облаком (метаданные всех заметок, точечно
  // текст только у изменившихся, см. binding.syncNow()/pullNow выше) —
  // обязательна при КАЖДОМ переходе на вкладку "Мои заметки"/"Закладки"/
  // "Забытые заметки", а не только при самом первом её открытии за сессию
  // (это было упущено — initNotesModule ниже запускался лишь один раз, под
  // флагом initStarted, и на повторные заходы на вкладку сверка вообще не
  // срабатывала). Не блокирует немедленный локальный рендер из кэша —
  // сверка идёт фоном, экран обновляется только если результат реально
  // что-то изменил и мы всё ещё на подходящем экране (список/закладки/
  // забытые — не поверх активно открытого редактора; обновление самой
  // открытой заметки — внутри handleNotesRemoteApplied выше).
  function syncNotesOnTabEnter(){
    if(!getSyncId() || !notesReady) return;
    // Сверка реестра картинок (ТЗ пользователя от 14.09) — та же лёгкая
    // фоновая проверка, что и у книг в renderSettingsTabBooks (my.js), не
    // блокирует рендер списка заметок ниже.
    if(deps.syncFileRegistry) deps.syncFileRegistry("images").then(buildImageIndex);
    binding.syncNow().then(function(result){
      rebuildTree();
      // Если хотя бы одна заметка не подтянулась (result.pull.hadFetchError) —
      // notesMap неполон, и collectReferencedMediaNames недосчитается
      // картинок из непришедшего текста. Лучше пропустить корзину сирот в
      // этом цикле и попробовать на следующей сверке, чем удалить
      // реально используемую картинку (баг от 14.09).
      if(result && result.pull && !result.pull.hadFetchError) cardMetaPulledOk = true;
      if(!result || !result.pull || !result.pull.hadFetchError){
        maybeRunImageCleanup(); // свежие заметки с облака могли изменить список используемых картинок
      }
      // "Забытые заметки" кэширует список в forgottenNotesData (см. выше) и
      // сам его не перечитывает при простом render() — без явного сброса
      // фоновая сверка не долистнула бы туда новые/удалённые заметки.
      if(activeMdTab === "forgotten") forgottenNotesData = null;
      if(screen === "list" || activeMdTab === "bookmarks" || activeMdTab === "forgotten") render();
    });
  }

  // ---------------------------------------------------------------------
  // Обмен заметками по Wi-Fi (my.js, lanchannels.js): лёгкий список «id → метка», точечная выдача записей и приём чужих.
  // Работают только когда кэш заметок загружен (notesReady) и есть код синхронизации; иначе список пуст и ничего не принимается.
  // ---------------------------------------------------------------------
  function lanNotesReady(){ return !!(notesReady && getSyncId()); }
  function lanNotesIndex(){ return lanNotesReady() ? binding.listIndex() : Promise.resolve({}); }
  function lanNotesGet(ids){ return lanNotesReady() ? binding.exportRecords(ids) : Promise.resolve([]); }
  // Перерисовка списка после приёма — только если экран заметок сейчас на месте и в нём ничего не вводят
  function lanRefreshNotesUi(){
    try{
      rebuildTree();
      if(!mdTabShown) return;
      var container = document.getElementById("settingsTabContent");
      if(!container || document.getElementById("noteCardForm")) return;
      var ae = document.activeElement;
      if(ae && container.contains(ae) && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) return;
      if(!(screen === "list" || activeMdTab === "bookmarks" || activeMdTab === "forgotten")) return;
      if(activeMdTab === "forgotten") forgottenNotesData = null;
      render();
    }catch(e){ if(window.Debug) window.Debug.log("lanRefreshNotesUi: " + (e && e.message ? e.message : e)); }
  }
  function lanNotesPut(records){
    if(!lanNotesReady()) return Promise.resolve({ applied: 0, skipped: 0, ids: [] });
    return binding.ingestRecords(records).then(function(r){
      if(r && r.applied) lanRefreshNotesUi();
      return r;
    });
  }

  function renderSettingsTabMdEditor(){
    activeMdTab = "editor";
    var container = document.getElementById("settingsTabContent");
    if(!container) return;
    if(!initStarted){
      initStarted = true;
      container.innerHTML = '<div class="mdeditor-tab mdeditor-hint">Загрузка…</div>';
      initNotesModule();
      return;
    }
    render();
    syncNotesOnTabEnter();
  }
  function renderSettingsTabMdBookmarks(){
    activeMdTab = "bookmarks";
    var container = document.getElementById("settingsTabContent");
    if(!container) return;
    if(!initStarted){
      initStarted = true;
      container.innerHTML = '<div class="mdeditor-tab mdeditor-hint">Загрузка…</div>';
      initNotesModule();
      return;
    }
    render();
    syncNotesOnTabEnter();
  }

  // Загрузка локального кэша (мгновенно, офлайн) + первая фоновая сверка с
  // облаком, см. syncNotesOnTabEnter выше (тот же вызов используется и здесь,
  // и при каждом последующем переходе на вкладку). Без syncId вкладка не
  // работает (раздел 1 ТЗ) — экран объясняет это и предлагает настроить
  // синхронизацию, а не заводит отдельный контур.
  function initNotesModule(){
    // Без syncId заметки работают локально (только на этом устройстве, без облака) — экран «настройте синхронизацию»
    // больше не нужен; сверка syncNotesOnTabEnter сама молча пропускается, пока syncId нет.
    preloadNotesCache().then(function(){
      resumeLastNoteOrShowList();
      syncNotesOnTabEnter();
    });
  }

  // Открывает заметку по имени СНАРУЖИ модуля (клик по [[ссылке]] из
  // другой вкладки, см. handleLinkClick/initAutoFormatting в my.js).
  // Плоский список всех незаметок для вкладки "Поиск" (search.js, ТЗ
  // пользователя от 08.09) — id/имя/текст, без служебных полей. Пусто, пока
  // notesMap ещё не готов (нет синхронизации/кэш не загружен) — search.js
  // в этом случае просто ничего не найдёт, как и остальные вкладки этого
  // модуля до готовности notesReady.
  function getSearchableNotes(){
    var out = [];
    if(!notesReady) return out;
    notesMap.forEach(function(rec){
      if(rec && !rec.deleted && rec.name && !isCardMetaRec(rec)) out.push({ id: rec.id, name: rec.name, text: rec.text || "" });
    });
    return out;
  }

  function openNoteExternally(name){
    suppressNextNavPush = true;
    if(!notesReady){
      pendingExternalOpen = name;
      return;
    }
    handleLinkClick(name);
  }

  // То же самое, что и openNoteExternally выше, но по id и с подсветкой —
  // для вкладки "Поиск" (search.js, ТЗ пользователя от 08.09, второй
  // заход): переход туда уже сам по себе один шаг "назад" (switchSettingsTab
  // на set2s_3, см. my.js) — без suppressNextNavPush список заметок
  // добавил бы ЕЩЁ один шаг (list -> editor, см. pushMdNav), и "назад" из
  // открытой заметки вёл бы сперва в список заметок, а не сразу в
  // результаты поиска, как попросили.
  function openNoteByIdExternally(id, highlightWords){
    suppressNextNavPush = true;
    openNoteById(id, null, null, highlightWords);
  }

  var mdTabShown = false; // экран заметок сейчас на экране (render() рисовал, со вкладки ещё не уходили) — нужно приёму по Wi-Fi, чтобы не перерисовать чужую вкладку
  function render(){
    var container = document.getElementById("settingsTabContent");
    if(!container) return;
    mdTabShown = true;
    if(window.Debug && activeMdTab === "forgotten"){
      window.Debug.log("forgotten:render() called", { hasRootTree: !!rootTree, screen: screen });
    }
    // вкладка "Закладки" (set2s_2) показывается вместо обычного списка,
    // но только когда папка уже выбрана и просканирована (rootTree
    // готов) — иначе (первый запуск/нужно заново подтвердить доступ)
    // ниже сработает тот же экран настройки папки, что и у "Моего
    // блокнота" (общий для обеих вкладок, см. activeMdTab выше).
    if(activeMdTab === "bookmarks" && rootTree){ renderBookmarksScreen(container); return; }
    // вкладка "Забытые заметки" (set2s_4, ТЗ пользователя от 04.09) — по
    // тому же принципу, что и "Закладки" выше: отдельный экран поверх
    // обычного списка/редактора, показывается только когда папка уже
    // выбрана и просканирована.
    if(activeMdTab === "forgotten" && rootTree){ renderForgottenNotesScreen(container); return; }
    // экран-инструкция «i» живёт только поверх открытой заметки — ушли из неё
    // (список, другая заметка, удаление) — флаг сам гаснет
    if(screen !== "editor" || !openFile) noteInfoOpen = false;
    if(screen === "editor" && openFile && noteInfoOpen) renderNoteInfoScreen(container);
    else if(screen === "editor" && openFile) renderEditorScreen(container);
    else if(screen === "list" && currentDirNode) renderListScreen(container);
    else renderSetupScreen(container);
  }

  // ---------------------------------------------------------------------
  // Экран "нет синхронизации" / загрузки — заметки доступны и работают
  // ТОЛЬКО если на устройстве уже настроена обычная синхронизация (раздел
  // 1 ТЗ): без неё нет syncId, а значит и ключа шифрования.
  // ---------------------------------------------------------------------
  // Заголовок вкладки «Заметки» (у «Книг» — свой нижний язычок и свой заголовок)
  function notesHeadHtml(){
    return '<h3 class="common-tab-title">Мои заметки</h3>';
  }
  function renderSetupScreen(container){
    container.innerHTML = '<div class="mdeditor-tab">' + notesHeadHtml() + '<div class="mdeditor-hint">Загрузка…</div></div>';
  }

  // ---------------------------------------------------------------------
  // Экран списка тем: алфавитный список внутри текущей "папки" (то есть
  // внутри общего префикса path, см. buildTreeFromNotes выше) — файлы из
  // вложенных папок в общий список НЕ попадают, вместо них показывается
  // сама папка; "домик" всегда ведёт в корень.
  // ---------------------------------------------------------------------
  // ---------- режимы показа списка заметок: «Список моих заметок» (по умолчанию) и «Заметки-карточки» ----------
  // Режим и масштаб карточек хранятся на устройстве (localStorage). Кнопка нижнего ряда показывает режим, В КОТОРЫЙ
  // переключит клик (как в списке книг); кнопка размера и ползунок — только в режиме карточек (как во вкладке QR-кодов).
  var NOTES_VIEW_KEY = "mdNotesViewMode_v1";   // "list" | "cards"
  var NOTES_CARDS_SIZE_KEY = "mdNotesCardsSize_v1";
  var NOTES_CARDS_SIZE_MIN = 0.5, NOTES_CARDS_SIZE_MAX = 2;
  var NOTES_CARD_BASE_PX = 110, NOTES_CARD_GAP_PX = 2; // как у карточек QR (itemcards.js applySize) и книг
  var NOTES_VIEW_CARDS_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="15" rx="3"></rect><line x1="8" y1="21" x2="16" y2="21"></line></svg>';
  var NOTES_VIEW_LIST_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="20" y2="6"></line><line x1="4" y1="12" x2="20" y2="12"></line><line x1="4" y1="18" x2="20" y2="18"></line></svg>';
  var NOTES_SIZE_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="12" rx="1.5"></rect><rect x="13" y="9" width="8" height="12" rx="1.5"></rect></svg>';
  var NOTES_FILTER_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-7 8.5V20l-4-2v-4.5L3 5z"></path></svg>'; // воронка — та же, что у фильтра вкладки «QR-коды» (itemcards.js FILTER_ICON_SVG)
  // фильтр «Заметок-карточек» по цвету карточки: "#rrggbb" (как отдаёт LTNoteCards.getColor) или "" — все цвета; только в памяти, до перезагрузки
  var noteColorFilter = "";
  var noteColorMenuBound = false;
  function noteColorOf(noteId){
    try{ var api = window.LTNoteCards; return api && typeof api.getColor === "function" ? String(api.getColor(noteId) || "").toLowerCase() : ""; }catch(e){ return ""; }
  }
  // порядок цветов в списке фильтра — как радуга: по тону, серые (насыщенность почти нулевая) в конце; при равном тоне — тёмные раньше светлых
  function noteColorSortKey(hex){
    var r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2, h = 0;
    if(d < 0.08) return [1, 0, l];
    if(mx === r) h = ((g - b) / d + 6) % 6; else if(mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    return [0, h * 60, l];
  }
  function noteColorsSorted(list){
    return list.slice().sort(function(a, b){
      var x = noteColorSortKey(a), y = noteColorSortKey(b);
      return (x[0] - y[0]) || (x[1] - y[1]) || (x[2] - y[2]);
    });
  }
  // все заметки из всех папок (кроме лежащих в скрытых папках на «.», которых в списке не видно) — для фильтра по цвету
  function allNoteFiles(){
    var out = [];
    notesMap.forEach(function(rec, id){
      if(!rec || rec.deleted || !rec.name || isCardMetaRec(rec)) return;
      var parts = String(rec.path || "").split("/").filter(Boolean);
      for(var i = 0; i < parts.length; i++){ if(parts[i].charAt(0) === ".") return; }
      out.push({ type: "file", name: rec.name, id: id });
    });
    return out;
  }
  function closeNoteColorMenu(){
    var m = document.getElementById("mdNotesColorMenu");
    if(m) m.style.display = "none";
  }
  // ---- лист с QR-кодами заметок (кнопка `mdNotesPdfBtn`, только в режиме «Заметки-карточки») ----
  var NOTES_PDF_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7.5A1.5 1.5 0 0 0 6 4.5v15A1.5 1.5 0 0 0 7.5 21h9a1.5 1.5 0 0 0 1.5-1.5V7z"></path><path d="M14 3v4h4"></path><path d="M9 12.5h6"></path><path d="M9 15.5h6"></path><path d="M9 18h3"></path></svg>'; // та же, что у кнопки PDF вкладки «QR-коды» (itemcards.js PDF_ICON_SVG)
  var notesPdfBusy = false;
  var notesPdfMenuBound = false;
  var notesAddMenuBound = false; // плашка «Заметка / Папка» у кнопки «+»: один слушатель на документ
  function isAndroid5Notes(){ return /Android [1-5]\./.test(navigator.userAgent || ""); } // Android 5: PDF не реализуется (решение заказчика, ТЗ 16.10.2026)
  function closeNotesAddMenu(){
    var m = document.getElementById("mdNotesAddMenu");
    if(m) m.style.display = "none";
  }
  function closeNotesPdfMenu(){
    if(notesPdfBusy) return; // во время сборки меню остаётся — на нём строка «Готовлю…»
    var m = document.getElementById("mdNotesPdfMenu");
    if(m) m.style.display = "none";
  }
  function notesPdfTodayIso(){
    var d = new Date(), p = function(n){ return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  // files — [{id, name}] заметок, которые сейчас на экране; perPage — 4 | 12 | 24
  function exportNotesPdf(files, perPage){
    if(notesPdfBusy) return;
    // сканер и оболочка принимают только такие id (см. toggleNoteQr)
    var list = (files || []).filter(function(f){ return f && /^[A-Za-z0-9]{4,32}$/.test(String(f.id)); });
    if(!list.length){ (window.ltSay || window.alert.bind(window))("Здесь нет заметок, для которых можно собрать PDF."); return; }
    if(!window.CardPdf){ (window.ltSay || window.alert.bind(window))("Модуль PDF не загружен."); return; }
    var forPdf = list.map(function(f){ return { id: f.id, title: f.name, qr: noteQrText(f.id) }; });
    function setStatus(t){
      var st = document.getElementById("mdNotesPdfStatus");
      if(st){ st.style.display = t ? "block" : "none"; st.textContent = t || ""; }
    }
    function setButtons(disabled){
      var m = document.getElementById("mdNotesPdfMenu");
      if(!m) return;
      var bs = m.querySelectorAll("button");
      for(var i = 0; i < bs.length; i++) bs[i].disabled = disabled;
    }
    notesPdfBusy = true; setButtons(true); setStatus("Готовлю PDF…");
    loadQrLib().then(function(){
      return window.CardPdf.build(forPdf, perPage, { onProgress: function(done, total){ setStatus("Готовлю PDF… " + done + " из " + total); } });
    }).then(function(blob){
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "notes-qr-" + notesPdfTodayIso() + ".pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function(){ URL.revokeObjectURL(url); }, 4000); // в APK скачивание перехватывает native-shell.js — даём ему время забрать Blob
    }).catch(function(err){
      console.error(err);
      (window.ltSay || window.alert.bind(window))("Не удалось собрать PDF.");
    }).then(function(){
      notesPdfBusy = false; setButtons(false); setStatus("");
      closeNotesPdfMenu();
    });
  }
  var NOTE_WIDGET_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h6v6h-6z"></path><path d="M14 4h6v6h-6z"></path><path d="M4 14h6v6h-6z"></path><path d="M14 17h6"></path><path d="M17 14v6"></path></svg>'; // как у карточки книги (my.js BOOK_WIDGET_ICON_SVG)
  var NOTE_CARD_SETTINGS_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="20" y2="6"></line><line x1="4" y1="12" x2="20" y2="12"></line><line x1="4" y1="18" x2="20" y2="18"></line><circle cx="9" cy="6" r="2" fill="currentColor"></circle><circle cx="15" cy="12" r="2" fill="currentColor"></circle><circle cx="8" cy="18" r="2" fill="currentColor"></circle></svg>'; // «Настройки карточки»: форма с палитрой цвета (позже и другие настройки)
  var NOTE_MOVE_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="12" x2="19" y2="12"></line><polyline points="13 6 19 12 13 18"></polyline></svg>';
  function getNotesViewMode(){
    try{ return localStorage.getItem(NOTES_VIEW_KEY) === "cards" ? "cards" : "list"; }catch(e){ return "list"; }
  }
  function setNotesViewMode(m){ try{ localStorage.setItem(NOTES_VIEW_KEY, m === "cards" ? "cards" : "list"); }catch(e){} }
  function getNotesCardsScale(){
    var v = 1;
    try{ v = parseFloat(localStorage.getItem(NOTES_CARDS_SIZE_KEY)); }catch(e){}
    if(!isFinite(v)) v = 1;
    return Math.min(NOTES_CARDS_SIZE_MAX, Math.max(NOTES_CARDS_SIZE_MIN, v));
  }
  function setNotesCardsScale(v){ try{ localStorage.setItem(NOTES_CARDS_SIZE_KEY, String(v)); }catch(e){} }
  // ширина карточки: тот же расчёт, что applySize у «Карточек предметов» — база 110px × ползунок, целое число колонок, всю ширину занимают карточки
  function applyNotesCardsSize(gridEl){
    if(!gridEl) return;
    var inner = gridEl.clientWidth;
    if(!(inner > 40)) inner = 329; // область вкладки ещё не измерима: запасное значение (экран ~390px)
    var base = NOTES_CARD_BASE_PX * getNotesCardsScale();
    var cols = Math.max(1, Math.floor((inner + NOTES_CARD_GAP_PX) / (base + NOTES_CARD_GAP_PX)));
    var w = (inner - NOTES_CARD_GAP_PX * (cols - 1)) / cols;
    gridEl.style.setProperty("--item-card-cols", String(cols));
    gridEl.style.setProperty("--item-card-w", (Math.floor(w * 100) / 100) + "px");
  }
  // длинное слово названия не рвётся, а ужимает шрифт (до 0,075 ширины карточки); не влезло и так — рвётся по буквам
  function fitNoteCardText(gridEl){
    if(!gridEl || !gridEl.querySelectorAll) return;
    var nodes = gridEl.querySelectorAll(".item-card-title");
    for(var i = 0; i < nodes.length; i++){
      var el = nodes[i];
      el.style.fontSize = "";
      el.classList.remove("item-card-title-brk");
      if(!el.clientWidth || !(el.scrollWidth > el.clientWidth + 1)) continue;
      var card = el.closest ? el.closest(".item-card") : null;
      var cw = card ? card.clientWidth : 0;
      var size = parseFloat(window.getComputedStyle(el).fontSize) || 0;
      if(!cw || !size) continue;
      var minSize = cw * 0.075;
      while(el.scrollWidth > el.clientWidth + 1 && size > minSize){ size -= 0.5; el.style.fontSize = size + "px"; }
      if(el.scrollWidth > el.clientWidth + 1) el.classList.add("item-card-title-brk");
    }
  }
  var notesCardsResizeTimer = null;
  window.addEventListener("resize", function(){ // поворот экрана: колонки пересчитываются
    if(notesCardsResizeTimer) clearTimeout(notesCardsResizeTimer);
    notesCardsResizeTimer = setTimeout(function(){
      var g = document.getElementById("mdEditorList");
      if(g && g.classList.contains("note-cards-grid")){ applyNotesCardsSize(g); fitNoteCardText(g); }
    }, 120);
  });

  // ---------- «Заметки-карточки»: кнопки меню долгого удержания, цвет карточки и экран «Настройки карточки» ----------
  // «Показывать в виджете» и «Настройки карточки» раскрываются и прячутся вместе с кнопкой удаления
  function revealNoteExtraBtns(rowEl, on){
    var b = rowEl.querySelectorAll(".mdeditor-widget-btn, .mdeditor-notecard-btn, .mdeditor-notemove-btn");
    for(var i = 0; i < b.length; i++) b[i].classList.toggle("visible", !!on);
  }
  // свой цвет заметки (выбирается на экране «Настройки карточки», хранится в my.js — LTNoteCards): заливка и цветной выступ снизу; без цвета — как раньше
  function applyNoteCardColor(cardEl, noteId){
    var api = window.LTNoteCards, look = null;
    try{ look = api ? api.getLook(noteId) : null; }catch(e){ look = null; }
    if(look){
      cardEl.style.setProperty("--note-bg", look.bg);
      cardEl.style.setProperty("--note-shade", look.shade);
      cardEl.style.setProperty("--card-shade", look.shade);
    } else {
      cardEl.style.removeProperty("--note-bg");
      cardEl.style.removeProperty("--note-shade");
      cardEl.style.removeProperty("--card-shade");
    }
  }
  // чипы выбора времени суток приоритета заметки: «Не выбрано», утро, обед, вечер, все время (LTNoteCards.timeOptions — часы те же, что в конструкторе виджетов)
  function timeChipsHtml(api){
    var opts = [];
    try{ opts = api && api.timeOptions ? api.timeOptions() : []; }catch(e){ opts = []; }
    return opts.map(function(o){
      return '<div class="note-time-chip" data-k="' + o.k + '">' + o.label + (o.hint ? '<small>' + o.hint + ' ч</small>' : '') + '</div>';
    }).join("");
  }
  // Экран «Карточка заметки»: образец карточки и палитра цвета — ровно та же, что в формах карточек QR и в конструкторе виджетов
  // (itemcards.js CARD_PALETTE_COLS, разметка — LTNoteCards.paletteHtml): правка палитры там меняет и этот экран. Выбор сохраняется сразу.
  // Подменяет #settingsTabContent целиком; «назад» и «домик» возвращают к списку заметок.
  function openNoteCardForm(it){
    var container = document.getElementById("settingsTabContent");
    var api = window.LTNoteCards;
    if(!container || !api || !it || it.type !== "file") return;
    var prevDirNode = currentDirNode;
    pushMdNav(function(){ currentDirNode = prevDirNode; screen = "list"; render(); });
    container.innerHTML =
      '<div class="mdeditor-tab note-card-form" id="noteCardForm">' +
        '<h3 class="common-tab-title">Карточка заметки</h3>' +
        '<div class="note-card-form-name" id="noteCardFormName"></div>' +
        '<div class="note-card-form-preview"><div class="mdeditor-row item-card note-card" id="noteCardFormPreview">' +
          '<div class="item-card-front"><div class="item-card-icon">' + FILE_ICON_SVG + '</div><div class="item-card-title" id="noteCardFormPreviewTitle"></div></div>' +
        '</div></div>' +
        '<div class="note-card-form-sec">Время приоритета</div>' +
        '<div class="note-time-chips" id="noteCardTimes">' + timeChipsHtml(api) + '</div>' +
        '<div class="note-card-form-hint">Когда заметка встаёт наверх стопки в виджете (при «Переключении по релевантности»).</div>' +
        api.paletteHtml() +
        '<div class="mdeditor-fab-row">' +
          '<button type="button" class="mdeditor-fab-btn" id="noteCardFormHomeBtn" title="К списку заметок">' + HOME_ICON_SVG + '</button>' +
        '</div>' +
      '</div>';
    document.getElementById("noteCardFormName").textContent = it.name;
    document.getElementById("noteCardFormPreviewTitle").textContent = it.name;
    var preview = document.getElementById("noteCardFormPreview");
    var colorsEl = document.getElementById("noteCardColors");
    // что выбрано: свой цвет заметки, а без него — тот, которым карточка рисуется по умолчанию (фиолетовый #7f00ff из палитры)
    function shownColor(){ return api.getColor(it.id) || "#7f00ff"; }
    var timesEl = document.getElementById("noteCardTimes");
    function refreshTimes(){
      if(!timesEl) return;
      var cur = api.getTime(it.id) || "", cs = timesEl.querySelectorAll(".note-time-chip");
      for(var i = 0; i < cs.length; i++) cs[i].classList.toggle("on", (cs[i].getAttribute("data-k") || "") === cur);
    }
    refreshTimes();
    if(timesEl) timesEl.addEventListener("click", function(e){
      var c = e.target.closest(".note-time-chip");
      if(!c) return;
      api.setTime(it.id, c.getAttribute("data-k") || ""); // «Не выбрано» — пусто
      refreshTimes();
    });
    function refresh(){
      applyNoteCardColor(preview, it.id);
      if(!colorsEl) return;
      var cur = shownColor(), bs = colorsEl.querySelectorAll(".habit-color");
      for(var i = 0; i < bs.length; i++) bs[i].classList.toggle("selected", bs[i].getAttribute("data-color") === cur);
    }
    refresh();
    if(colorsEl) colorsEl.addEventListener("click", function(e){
      var b = e.target.closest(".habit-color");
      if(!b) return;
      api.setColor(it.id, b.getAttribute("data-color") || ""); // пустой квадрат (сиреневый) — вернуть цвет по умолчанию
      refresh();
    });
    var homeBtn = document.getElementById("noteCardFormHomeBtn");
    if(homeBtn) homeBtn.addEventListener("click", function(){
      pushMdNav(function(){ openNoteCardForm(it); }); // «назад» из списка вернёт на эту форму
      currentDirNode = prevDirNode;
      screen = "list";
      render();
    });
  }

  function renderListScreen(container){
    // дерево могли перестроить (перенос заметки в папку QR-заметок, приход правок): узел папки берём заново по пути
    currentDirNode = findNodeByPath(rootTree, folderPath(currentDirNode)) || rootTree;
    var node = currentDirNode;
    var visibleFolders = node.folders.filter(function(fo){
      return fo.name.charAt(0) !== ".";
    });
    var folderItems = visibleFolders.map(function(fo){ return { type: "folder", name: fo.name, node: fo }; });
    var fileItems = node.files.map(function(f){ return { type: "file", name: f.name, id: f.id }; });
    folderItems.sort(function(a, b){ return a.name.localeCompare(b.name, "ru", { sensitivity: "base" }); });
    fileItems.sort(function(a, b){
      var da = /^\d/.test(a.name) ? 1 : 0;
      var db = /^\d/.test(b.name) ? 1 : 0;
      if(da !== db) return da - db;
      return a.name.localeCompare(b.name, "ru", { sensitivity: "base" });
    });
    var items = folderItems.concat(fileItems);
    var cardsMode = getNotesViewMode() === "cards"; // «Заметки-карточки» вместо «Списка моих заметок»
    // фильтр по цвету работает по ВСЕМ заметкам (из любых папок): в списке цветов — цвета всех заметок; выбранный цвет заменяет
    // содержимое папки общей выдачей заметок этого цвета, без папок
    var colorsHere = [], activeColor = "";
    if(cardsMode){
      var seenColors = {};
      var everyFile = allNoteFiles();
      everyFile.forEach(function(f){
        f.color = noteColorOf(f.id);
        if(f.color && !seenColors[f.color]){ seenColors[f.color] = true; colorsHere.push(f.color); }
      });
      colorsHere = noteColorsSorted(colorsHere);
      if(noteColorFilter && seenColors[noteColorFilter]) activeColor = noteColorFilter;
      if(activeColor){
        fileItems = everyFile.filter(function(f){ return f.color === activeColor; });
        fileItems.sort(function(a, b){
          var da = /^\d/.test(a.name) ? 1 : 0;
          var db = /^\d/.test(b.name) ? 1 : 0;
          if(da !== db) return da - db;
          return a.name.localeCompare(b.name, "ru", { sensitivity: "base" });
        });
        items = fileItems;
      } else {
        fileItems.forEach(function(f){ f.color = noteColorOf(f.id); });
      }
    }

    var isRoot = (node === rootTree);
    // Есть ли хоть одна незыделенная заметка ВООБЩЕ (не только в текущей
    // папке) — определяет, показывать ли кнопку "Скачать .zip" (раздел 7
    // ТЗ: скачивать целиком нечего, пока заметок нет вообще ни одной).
    // Кнопка "Загрузить" показывается всегда, включая самый первый пустой
    // экран (раздел 7 ТЗ).
    var hasAnyNotes = false;
    notesMap.forEach(function(rec){ if(rec && !rec.deleted && rec.name && !isCardMetaRec(rec)) hasAnyNotes = true; });
    var html = '<div class="mdeditor-tab">';
    html += (isRoot || activeColor) ? '<h3 class="common-tab-title">' + (cardsMode ? 'Заметки-карточки' : 'Список моих заметок') + '</h3>' : '<h3 class="common-tab-title">' + escName(node.name) + '</h3>'; // заголовок корня (и общей выдачи по цвету) — название режима
    if(!items.length){
      html += '<div class="mdeditor-empty">' + (isRoot ? "Заметок пока нет." : "Здесь пока пусто.") + '</div>';
    } else {
      html += cardsMode
        ? '<div class="mdeditor-list item-cards-grid note-cards-grid" id="mdEditorList"></div>'
        : '<div class="mdeditor-list mdeditor-list-grid" id="mdEditorList"></div>';
    }
    // Строка статуса — сюда попадают результаты импорта/экспорта
    // (см. handleImportFile/downloadAllNotesZip выше): "Импортировано: N",
    // ошибки чтения файла и т.п. Тот же #mdEditorStatus/setStatus, что и в
    // экране открытой заметки, просто на этом экране своя копия разметки.
    html += '<div class="mdeditor-status" id="mdEditorStatus"></div>';
    // Кнопки загрузки/скачивания — часть обычного потока страницы, НЕ
    // floating (раздел 7 ТЗ: "физически являются последними элементами
    // прокручиваемого списка"), поэтому просто идут дальше по разметке
    // .mdeditor-tab, а не в .mdeditor-fab-row (тот — position:absolute).
    // Стиль переиспользован у "Начать"/"Скачать" остальных вкладок
    // (.workbooks-run-btn, components.css), как и попросили — свой стиль
    // не изобретаем.
    html += '<div class="mdeditor-list-actions">';
    html += '<button type="button" class="workbooks-run-btn mdeditor-list-action-btn" id="mdEditorImportBtn">Загрузить .md или .zip, содержащий файлы .md</button>';
    if(hasAnyNotes){
      html += '<button type="button" class="workbooks-run-btn mdeditor-list-action-btn" id="mdEditorExportZipBtn">Скачать .zip, содержащий файлы .md</button>';
      // Шаг 7 READER_PLAN.md (11.09): уточнение, что это сухие .md-файлы без
      // картинок и медиа — сама кнопка и её поведение не меняются, отдельно
      // от общего ZIP-бэкапа (модалка синхронизации, там папки notes/tasks/
      // images/books/ вместе).
      html += '<p class="mdeditor-hint" style="margin:4px 0 0 0;">Это сухие .md-файлы заметок, без картинок и другого медиа.</p>';
    }
    // Кнопка "Указать папку с локальными изображениями" убрана
    // (READER_PLAN.md, шаг 1, 09.09) — картинки теперь в OPFS (images/),
    // доступ к которой не выбирается пользователем и не требует кнопки.
    // "Загрузить zip картинок" (READER_PLAN.md, шаг 2, 09.09) — тот же
    // стиль/размер/расположение, что и у кнопки загрузки заметок выше, но
    // не завязана на неё: распаковывает .zip и кладёт все картинки прямо
    // в images/ (OPFS), см. handleImportImagesZip ниже.
    html += '<button type="button" class="workbooks-run-btn mdeditor-list-action-btn" id="mdEditorImportImagesZipBtn">Загрузить zip картинок</button>';
    html += '</div>';
    html += '<input type="file" accept=".md,.zip,text/markdown,application/zip" id="mdEditorImportInput" style="display:none;">';
    html += '<input type="file" accept=".zip,application/zip" id="mdEditorImportImagesZipInput" style="display:none;">';
    html += '<div class="mdeditor-fab-row' + (cardsMode ? ' fab-row-ext' : '') + '">';
    // размер карточек — только в режиме «Заметки-карточки»; кнопка режима — сразу слева от «+» и показывает режим, В КОТОРЫЙ переключит клик
    // PDF с QR-кодами заметок — самая левая кнопка ряда (как у вкладки «QR-коды»: PDF стоит перед размером); меню раскрывается над кнопкой вправо
    if(cardsMode && !isAndroid5Notes()){
      html += '<span class="item-filter-wrap"><div class="item-type-menu item-filter-menu" id="mdNotesPdfMenu" style="display:none;">' +
        '<button type="button" class="workbooks-run-btn" data-per="4">Большие (4 на лист)</button>' +
        '<button type="button" class="workbooks-run-btn" data-per="12">Средние (12 на лист)</button>' +
        '<button type="button" class="workbooks-run-btn" data-per="24">Маленькие (24 на лист)</button>' +
        '<div class="item-pdf-status" id="mdNotesPdfStatus" style="display:none;"></div>' +
      '</div><button type="button" class="mdeditor-fab-btn" id="mdNotesPdfBtn" title="PDF с QR-кодами заметок для печати">' + NOTES_PDF_ICON_SVG + '</button></span>';
    }
    if(cardsMode) html += '<button type="button" class="mdeditor-fab-btn" id="mdNotesSizeBtn" title="Размер карточек">' + NOTES_SIZE_ICON_SVG + '</button>';
    // воронка — фильтр по цвету карточки; список раскрывается над кнопкой (обёртка и стиль — как у воронки «QR-кодов»)
    if(cardsMode){
      html += '<span class="item-filter-wrap"><div class="item-type-menu item-filter-menu note-color-menu" id="mdNotesColorMenu" style="display:none;">';
      if(colorsHere.length){
        html += '<button type="button" class="workbooks-run-btn' + (activeColor ? '' : ' selected') + '" data-note-color="">Все цвета</button><div class="note-color-swatches">';
        colorsHere.forEach(function(c){
          html += '<button type="button" class="note-color-swatch' + (c === activeColor ? ' selected' : '') + '" data-note-color="' + c + '" style="background:' + c + ';" title="' + c + '" aria-label="Цвет ' + c + '"></button>';
        });
        html += '</div>';
      } else {
        html += '<div class="note-color-empty">Цвета заметкам ещё не выбраны</div>';
      }
      html += '</div><button type="button" class="mdeditor-fab-btn' + (activeColor ? ' pressed' : '') + '" id="mdNotesFilterBtn" title="Фильтр по цвету">' + NOTES_FILTER_ICON_SVG + '</button></span>';
    }
    html += '<button type="button" class="mdeditor-fab-btn" id="mdNotesViewModeBtn" title="' + (cardsMode ? 'Список моих заметок' : 'Заметки-карточки') + '">' + (cardsMode ? NOTES_VIEW_LIST_ICON_SVG : NOTES_VIEW_CARDS_ICON_SVG) + '</button>';
    // «+» раскрывает плашку с двумя пунктами — «Заметка» и «Папка» (обёртка и вид — как у воронки и PDF); имя запрашивает уже выбранный диалог
    html += '<span class="item-filter-wrap"><div class="item-type-menu item-filter-menu" id="mdNotesAddMenu" style="display:none;min-width:120px;">' +
      '<button type="button" class="workbooks-run-btn" data-add="note">Заметка</button>' +
      '<button type="button" class="workbooks-run-btn" data-add="folder">Папка</button>' +
    '</div><button type="button" class="mdeditor-fab-btn" id="mdEditorNewNoteBtn" title="Добавить">' + PLUS_ICON_SVG + '</button></span>';
    // «Закладки» — сразу слева от «домика» (экран со списком закладок заметок и книг)
    html += '<button type="button" class="mdeditor-fab-btn" id="mdEditorBookmarksBtn" title="Закладки">' + BOOKMARK_ICON_SVG + '</button>';
    if(window.LTFullscreen) html += window.LTFullscreen.btnHtml("mdNotesFullscreenBtn"); // полноэкранный режим — сразу слева от «домика»
    html += '<button type="button" class="mdeditor-fab-btn" id="mdEditorHomeBtn" title="К списку заметок">' + HOME_ICON_SVG + '</button>';
    html += '</div>';
    if(cardsMode){
      html += '<div class="fontsize-bar" id="mdNotesSizeBar">' +
        '<span class="task-iconsize-dot task-iconsize-dot-s"></span>' +
        '<input type="range" class="fontsize-bar-range" id="mdNotesSizeRange" min="' + NOTES_CARDS_SIZE_MIN + '" max="' + NOTES_CARDS_SIZE_MAX + '" step="0.05" value="1" aria-label="Размер карточек">' +
        '<span class="task-iconsize-dot task-iconsize-dot-l"></span>' +
        '<span class="fontsize-bar-val" id="mdNotesSizeVal"></span>' +
      '</div>';
    }
    html += '</div>';
    container.innerHTML = html;

    if(window.LTFullscreen) window.LTFullscreen.bind("mdNotesFullscreenBtn");
    var viewModeBtn = document.getElementById("mdNotesViewModeBtn");
    if(viewModeBtn){
      viewModeBtn.addEventListener("click", function(){
        setNotesViewMode(cardsMode ? "list" : "cards");
        render();
      });
    }
    var pdfBtn = document.getElementById("mdNotesPdfBtn");
    var pdfMenu = document.getElementById("mdNotesPdfMenu");
    if(pdfBtn && pdfMenu){
      pdfBtn.addEventListener("click", function(){
        var sb1 = document.getElementById("mdNotesSizeBar");
        if(sb1) sb1.classList.remove("open");
        closeNoteColorMenu();
        closeNotesAddMenu();
        var open = pdfMenu.style.display !== "flex";
        if(open) pdfMenu.style.display = "flex"; else closeNotesPdfMenu();
      });
      pdfMenu.addEventListener("click", function(e){
        var b = e.target.closest("button[data-per]");
        if(!b) return;
        // печатаются заметки, которые сейчас на экране: текущая папка и выбранный цвет (папки в лист не попадают)
        exportNotesPdf(fileItems, parseInt(b.dataset.per, 10));
      });
      if(!notesPdfMenuBound){
        notesPdfMenuBound = true; // один слушатель на документ: экран перерисовывается часто
        document.addEventListener("pointerdown", function(e){
          var m = document.getElementById("mdNotesPdfMenu");
          if(!m || m.style.display !== "flex") return;
          var t = e.target;
          if(t && t.closest && t.closest(".item-filter-wrap")) return;
          closeNotesPdfMenu();
        }, true);
      }
    }
    var colorFilterBtn = document.getElementById("mdNotesFilterBtn");
    var colorMenu = document.getElementById("mdNotesColorMenu");
    if(colorFilterBtn && colorMenu){
      colorFilterBtn.addEventListener("click", function(){
        var open = colorMenu.style.display !== "flex";
        var sb0 = document.getElementById("mdNotesSizeBar");
        if(sb0) sb0.classList.remove("open");
        closeNotesPdfMenu();
        closeNotesAddMenu();
        colorMenu.style.display = open ? "flex" : "none";
      });
      colorMenu.addEventListener("click", function(e){
        var b = e.target.closest("[data-note-color]");
        if(!b) return;
        var c = b.getAttribute("data-note-color") || "";
        noteColorFilter = (c && c === noteColorFilter) ? "" : c; // повторное нажатие на выбранный цвет снимает фильтр
        render();
      });
      if(!noteColorMenuBound){
        noteColorMenuBound = true; // один слушатель на документ: экран перерисовывается часто
        document.addEventListener("pointerdown", function(e){
          var m = document.getElementById("mdNotesColorMenu");
          if(!m || m.style.display !== "flex") return;
          var t = e.target;
          if(t && t.closest && t.closest(".item-filter-wrap")) return;
          m.style.display = "none";
        }, true);
      }
    }
    var sizeBtn = document.getElementById("mdNotesSizeBtn");
    var sizeBar = document.getElementById("mdNotesSizeBar");
    var sizeRange = document.getElementById("mdNotesSizeRange");
    var sizeVal = document.getElementById("mdNotesSizeVal");
    if(sizeBtn && sizeBar && sizeRange && sizeVal){
      var showSizeVal = function(){ sizeVal.textContent = Math.round(getNotesCardsScale() * 100) + "%"; };
      sizeBtn.addEventListener("click", function(){
        closeNoteColorMenu();
        closeNotesPdfMenu();
        closeNotesAddMenu();
        var open = !sizeBar.classList.contains("open");
        sizeBar.classList.toggle("open", open);
        if(open){ sizeRange.value = String(getNotesCardsScale()); showSizeVal(); }
      });
      sizeRange.addEventListener("mousedown", function(e){ e.preventDefault(); });
      sizeRange.addEventListener("input", function(){
        var v = parseFloat(sizeRange.value);
        if(!isFinite(v)) return;
        setNotesCardsScale(v);
        var g = document.getElementById("mdEditorList");
        applyNotesCardsSize(g); fitNoteCardText(g); showSizeVal();
      });
    }

    var importInput = document.getElementById("mdEditorImportInput");
    var importBtn = document.getElementById("mdEditorImportBtn");
    if(importBtn && importInput){
      importBtn.addEventListener("click", function(){ importInput.click(); });
      importInput.addEventListener("change", function(){
        var file = importInput.files && importInput.files[0];
        importInput.value = ""; // разрешаем выбрать тот же файл ещё раз
        if(file) handleImportFile(file, node);
      });
    }
    var exportZipBtn = document.getElementById("mdEditorExportZipBtn");
    if(exportZipBtn){
      exportZipBtn.addEventListener("click", downloadAllNotesZip);
    }

    var importImagesZipBtn = document.getElementById("mdEditorImportImagesZipBtn");
    var importImagesZipInput = document.getElementById("mdEditorImportImagesZipInput");
    if(importImagesZipBtn && importImagesZipInput){
      importImagesZipBtn.addEventListener("click", function(){ importImagesZipInput.click(); });
      importImagesZipInput.addEventListener("change", function(){
        var file = importImagesZipInput.files && importImagesZipInput.files[0];
        importImagesZipInput.value = ""; // разрешаем выбрать тот же файл ещё раз
        if(file) handleImportImagesZip(file);
      });
    }

    var newNoteBtn = document.getElementById("mdEditorNewNoteBtn");
    var addMenu = document.getElementById("mdNotesAddMenu");
    if(newNoteBtn && addMenu){
      newNoteBtn.addEventListener("click", function(){
        var open = addMenu.style.display !== "flex";
        var sbAdd = document.getElementById("mdNotesSizeBar");
        if(sbAdd) sbAdd.classList.remove("open");
        closeNotesPdfMenu();
        closeNoteColorMenu();
        addMenu.style.display = open ? "flex" : "none";
      });
      addMenu.addEventListener("click", function(e){
        var b = e.target.closest("button[data-add]");
        if(!b) return;
        addMenu.style.display = "none";
        if(b.getAttribute("data-add") === "folder") openNewFolderDialog(node); else openNewNoteDialog(node); // имя спрашивает выбранный диалог
      });
      if(!notesAddMenuBound){
        notesAddMenuBound = true;
        document.addEventListener("pointerdown", function(e){
          var m = document.getElementById("mdNotesAddMenu");
          if(!m || m.style.display !== "flex") return;
          var tg = e.target;
          if(tg && tg.closest && tg.closest(".item-filter-wrap")) return;
          m.style.display = "none";
        }, true);
      }
    }

    var bookmarksBtn = document.getElementById("mdEditorBookmarksBtn");
    if(bookmarksBtn){
      bookmarksBtn.addEventListener("click", function(){ switchSettingsTab("set2s_2"); });
    }

    var homeBtn = document.getElementById("mdEditorHomeBtn");
    if(homeBtn){
      homeBtn.addEventListener("click", function(){
        if(!isRoot){
          var prevDirNode = currentDirNode;
          pushMdNav(function(){ currentDirNode = prevDirNode; render(); });
          currentDirNode = rootTree;
          render();
        } else {
          var sc = document.getElementById("settingsTabContent");
          if(sc) sc.scrollTop = 0;
        }
      });
    }

    var listEl = document.getElementById("mdEditorList");
    if(listEl){
      if(cardsMode) applyNotesCardsSize(listEl);
      items.forEach(function(it, idx){
        var row = document.createElement("div");
        // карточка — тоже .mdeditor-row: долгое нажатие, клики и кнопки «закладка»/«удалить» работают те же, что в списке
        row.className = cardsMode ? "mdeditor-row item-card note-card" + (it.type === "folder" ? " note-card-folder" : "") : "mdeditor-row";
        row.dataset.index = String(idx);
        var isNote = (it.type === "file");
        var iconSvg = it.type === "folder" ? FOLDER_ICON_SVG : FILE_ICON_SVG;
        row.innerHTML = (cardsMode ? '<div class="item-card-front"><div class="item-card-icon">' + iconSvg + '</div><div class="item-card-title"></div></div>' : iconSvg + '<span class="mdeditor-row-name"></span>') +
          (isNote ?
            (cardsMode
              ? '<div class="note-card-actions"><button type="button" class="mdeditor-widget-btn" title="Показывать в виджете">' + NOTE_WIDGET_ICON_SVG + '</button><button type="button" class="mdeditor-notecard-btn" title="Настройки карточки">' + NOTE_CARD_SETTINGS_ICON_SVG + '</button><button type="button" class="mdeditor-notemove-btn" title="Переместить в папку">' + NOTE_MOVE_ICON_SVG + '</button><button type="button" class="mdeditor-bookmark-btn" title="Закладка">' + BOOKMARK_ICON_SVG + '</button><button type="button" class="mdeditor-delete-btn" title="Удалить">' + DELETE_ICON_SVG + '</button></div>'
              : '<button type="button" class="mdeditor-delete-btn" title="Удалить">' + DELETE_ICON_SVG + '</button><button type="button" class="mdeditor-bookmark-btn" title="Закладка">' + BOOKMARK_ICON_SVG + '</button>') :
            '<button type="button" class="mdeditor-delete-btn" title="Удалить папку">' + DELETE_ICON_SVG + '</button>');
        row.querySelector(cardsMode ? ".item-card-title" : ".mdeditor-row-name").textContent = it.name;
        if(isNote){
          var key = it.name.toLowerCase();
          var bmBtn = row.querySelector(".mdeditor-bookmark-btn");
          var bookmarked = bookmarkedNames.has(key);
          bmBtn.classList.toggle("active", bookmarked);
          bmBtn.classList.toggle("visible", bookmarked || revealedBookmarkRows.has(key));
          var delBtn = row.querySelector(".mdeditor-delete-btn");
          delBtn.classList.toggle("visible", revealedBookmarkRows.has(key));
          revealNoteExtraBtns(row, revealedBookmarkRows.has(key));
          if(cardsMode) applyNoteCardColor(row, it.id);
        } else {
          var folderDelBtn = row.querySelector(".mdeditor-delete-btn");
          folderDelBtn.classList.toggle("visible", revealedFolderDeleteRows.has(it.node.path));
        }
        listEl.appendChild(row);
      });
      if(cardsMode) fitNoteCardText(listEl);

      // долгое нажатие (касание / левая кнопка мыши) и правый клик — одинаково (press.js)
      var press = LTPress.bind(listEl, { sel: ".mdeditor-row", ms: 350, blockAll: true, onLong: function(info){
        var rowEl = info.el;
        var it = items[Number(rowEl.dataset.index)];
        if(!it || (it.type !== "file" && it.type !== "folder")) return;
        if(it.type === "file"){
          var key = it.name.toLowerCase();
          revealedBookmarkRows.add(key);
          var bmBtn = rowEl.querySelector(".mdeditor-bookmark-btn");
          if(bmBtn) bmBtn.classList.add("visible");
          var delBtn = rowEl.querySelector(".mdeditor-delete-btn");
          if(delBtn) delBtn.classList.add("visible");
          revealNoteExtraBtns(rowEl, true);
        } else {
          revealedFolderDeleteRows.add(it.node.path);
          var folderDelBtn = rowEl.querySelector(".mdeditor-delete-btn");
          if(folderDelBtn) folderDelBtn.classList.add("visible");
        }
      } });

      function hideRevealedBookmarkRows(){
        if(!revealedBookmarkRows.size && !revealedFolderDeleteRows.size) return;
        revealedBookmarkRows.clear();
        revealedFolderDeleteRows.clear();
        var rows = listEl.querySelectorAll(".mdeditor-row");
        rows.forEach(function(rowEl){
          var it = items[Number(rowEl.dataset.index)];
          if(!it) return;
          if(it.type === "file"){
            var key = it.name.toLowerCase();
            var bmBtn = rowEl.querySelector(".mdeditor-bookmark-btn");
            if(bmBtn) bmBtn.classList.toggle("visible", bookmarkedNames.has(key));
            var delBtn = rowEl.querySelector(".mdeditor-delete-btn");
            if(delBtn) delBtn.classList.remove("visible");
            revealNoteExtraBtns(rowEl, false);
          } else {
            var folderDelBtn = rowEl.querySelector(".mdeditor-delete-btn");
            if(folderDelBtn) folderDelBtn.classList.remove("visible");
          }
        });
      }

      listEl.addEventListener("click", function(e){
        var rowEl = e.target.closest(".mdeditor-row");
        if(!rowEl) return;
        var it = items[Number(rowEl.dataset.index)];
        if(!it) return;
        if(e.target.closest(".mdeditor-delete-btn")){
          press.reset();
          if(it.type === "folder") confirmDeleteFolder(it, node);
          else confirmDeleteNote(it, node);
          return;
        }
        var noteWidgetBtn = e.target.closest(".mdeditor-widget-btn");
        if(noteWidgetBtn){
          press.reset();
          if(it.type === "file" && window.LTNoteCards) window.LTNoteCards.pickWidget(it.id, it.name, noteWidgetBtn);
          return;
        }
        if(e.target.closest(".mdeditor-notecard-btn")){
          press.reset();
          if(it.type === "file") openNoteCardForm(it);
          return;
        }
        var noteMoveBtn = e.target.closest(".mdeditor-notemove-btn");
        if(noteMoveBtn){
          press.reset();
          if(it.type === "file") openNoteMovePicker(it, noteMoveBtn);
          return;
        }
        if(e.target.closest(".mdeditor-bookmark-btn")){
          toggleBookmarkNote(it.name);
          return;
        }
        hideRevealedBookmarkRows();
        if(press.consume()) return;
        if(it.type === "folder"){
          var prevDirNode = currentDirNode;
          pushMdNav(function(){ currentDirNode = prevDirNode; render(); });
          currentDirNode = it.node;
          render();
        } else if(cardsMode && window.LTNoteCards && typeof window.LTNoteCards.dropFromWidgets === "function"){
          noteCardTap(it); // «Заметки-карточки» — как в виджете: одно нажатие открывает, два подряд убирают из всех виджетов
        } else {
          openNoteById(it.id);
        }
      });

      container.addEventListener("click", function(e){
        if(!e.target.closest(".mdeditor-row")) hideRevealedBookmarkRows();
      });

      // Прокрутка списка тоже должна прятать раскрытые кнопки — иначе
      // после долгого нажатия они остаются висеть поверх соседних строк
      // и во время скролла (ТЗ пользователя от 08.09). Слушатель — на
      // #settingsTabContent (реальный прокручиваемый элемент вкладки, не
      // сам .mdeditor-list), тем же приёмом снятия старого перед новым,
      // что и у mdEditorScrollContainer/mdEditorScrollHandler в редакторе
      // заметки (см. ниже по файлу) — иначе при каждом renderListScreen()
      // копился бы очередной дубликат слушателя на одном и том же узле.
      var scrollHost = document.getElementById("settingsTabContent");
      if(scrollHost){
        if(mdListRevealScrollContainer && mdListRevealScrollHandler){
          mdListRevealScrollContainer.removeEventListener("scroll", mdListRevealScrollHandler);
        }
        mdListRevealScrollHandler = function(){ hideRevealedBookmarkRows(); };
        mdListRevealScrollContainer = scrollHost;
        scrollHost.addEventListener("scroll", mdListRevealScrollHandler, { passive: true });
      }
    }
  }

  // Перенос заметки в другую папку (стрелка в меню долгого удержания карточки): плашка-список всех папок, включая вложенные и пустые
  // (дерево из buildTreeFromNotes), первым пунктом — корень. Папка — лишь общий префикс path, поэтому перенос = смена path записи.
  function collectFolderPaths(root){
    var out = [];
    (function walk(n){
      n.folders.forEach(function(f){
        if(String(f.path).charAt(0) === "\u0001") return; // служебные пути (скрытые записи) не показываем
        out.push(f.path);
        walk(f);
      });
    })(root);
    out.sort(function(a, b){ return a.toLowerCase() < b.toLowerCase() ? -1 : (a.toLowerCase() > b.toLowerCase() ? 1 : 0); });
    return out;
  }
  function moveNoteToFolder(id, newPath){
    var rec = notesMap.get(id);
    if(!rec || rec.deleted) return false;
    newPath = newPath || "";
    if((rec.path || "") === newPath) return false;
    binding.save(id, { name: rec.name, path: newPath, text: rec.text });
    rebuildTree();
    var container = document.getElementById("settingsTabContent");
    if(container){
      // список перерисовывается заново и сбрасывал прокрутку в начало — запоминаем место и возвращаем (заметка из списка ушла, остальные остаются на своих местах)
      var keepTop = container.scrollTop;
      renderListScreen(container);
      container.scrollTop = keepTop;
      if(window.requestAnimationFrame) requestAnimationFrame(function(){
        var c2 = document.getElementById("settingsTabContent");
        if(c2 && screen === "list" && Math.abs(c2.scrollTop - keepTop) > 1) c2.scrollTop = keepTop;
      });
    }
    return true;
  }
  function openNoteMovePicker(it, anchorBtn){
    if(!it || !window.AppConfirmBar || !window.AppConfirmBar.openGrid) return;
    var rec = notesMap.get(it.id);
    if(!rec || rec.deleted) return;
    var cur = rec.path || "";
    var items = [{ key: "\u0000root", title: "Без папки (корень)", text: "↑ Корень", current: cur === "" }];
    collectFolderPaths(rootTree).forEach(function(pth){
      var depth = pth.split("/").length - 1;
      var last = pth.split("/").pop();
      items.push({ key: pth, title: pth, text: (depth ? new Array(depth + 1).join("\u2003") + "↳ " : "") + last, current: pth === cur });
    });
    window.AppConfirmBar.openGrid(anchorBtn, items, function(key){
      moveNoteToFolder(it.id, key === "\u0000root" ? "" : key);
    }, { label: "Переместить в папку", text: "Переместить в:", column: true });
  }
  // Нажатие на карточку-заметку (режим «Заметки-карточки»), как в виджете: одно нажатие (после ожидания NOTE_DOUBLE_MS) открывает заметку,
  // два подряд — убирают её из всех виджетов, куда она добавлена (LTNoteCards.dropFromWidgets)
  var NOTE_DOUBLE_MS = 400; // то же, что ScanActivity.HABIT_DOUBLE_MS в виджете
  var noteTapWait = { id: "", timer: 0 };
  function noteCardTap(it){
    if(noteTapWait.timer && noteTapWait.id === it.id){
      clearTimeout(noteTapWait.timer); noteTapWait.timer = 0; noteTapWait.id = "";
      try{ window.LTNoteCards.dropFromWidgets(it.id); }catch(e){}
      return;
    }
    if(noteTapWait.timer) clearTimeout(noteTapWait.timer);
    noteTapWait.id = it.id;
    noteTapWait.timer = setTimeout(function(){ noteTapWait.timer = 0; noteTapWait.id = ""; openNoteById(it.id); }, NOTE_DOUBLE_MS);
  }

  // Диалог ручного имени книжной закладки (ТЗ 20.09) — тот же вид карточки,
  // что и openNewNoteDialog. onSubmit(name) вызывается с непустым именем.
  function openBookmarkRenameDialog(currentName, onSubmit){
    var box = document.querySelector(".settings-modal-box");
    if(!box) return;
    var overlay = document.createElement("div");
    overlay.className = "mdeditor-cleanup-overlay";
    var card = document.createElement("div");
    card.className = "mdeditor-cleanup-card";
    card.innerHTML =
      '<div class="mdeditor-cleanup-title">Имя закладки</div>' +
      '<input type="text" class="mdeditor-cleanup-input" id="mdBookmarkRenameInput">' +
      '<div class="mdeditor-cleanup-actions">' +
        '<button type="button" class="mdeditor-cleanup-cancel" id="mdBookmarkRenameCancel">Отмена</button>' +
        '<button type="button" class="mdeditor-cleanup-cancel mdeditor-cleanup-primary" id="mdBookmarkRenameOk">Сохранить</button>' +
      '</div>';
    overlay.appendChild(card);
    box.appendChild(overlay);
    function close(){ if(overlay.parentNode) overlay.parentNode.removeChild(overlay); }
    overlay.addEventListener("click", function(ev){ if(ev.target === overlay) close(); });
    var input = document.getElementById("mdBookmarkRenameInput");
    input.value = currentName || "";
    input.focus();
    input.select();
    function submit(){
      var name = (input.value || "").trim();
      if(!name){ input.style.borderColor = "var(--danger, #c0392b)"; return; }
      close();
      onSubmit(name);
    }
    document.getElementById("mdBookmarkRenameCancel").addEventListener("click", close);
    document.getElementById("mdBookmarkRenameOk").addEventListener("click", submit);
    document.getElementById("mdBookmarkRenameOk").addEventListener("mousedown", function(ev){ ev.preventDefault(); });
    input.addEventListener("keydown", function(ev){
      if(ev.key === "Enter"){ ev.preventDefault(); submit(); }
      else if(ev.key === "Escape"){ ev.preventDefault(); close(); }
    });
  }

  function openNewNoteDialog(targetNode){
    var box = document.querySelector(".settings-modal-box");
    if(!box) return;
    var overlay = document.createElement("div");
    overlay.className = "mdeditor-cleanup-overlay";
    var card = document.createElement("div");
    card.className = "mdeditor-cleanup-card";
    card.innerHTML =
      '<div class="mdeditor-cleanup-title">Имя новой заметки</div>' +
      '<input type="text" class="mdeditor-cleanup-input" id="mdEditorNewNoteInput">' +
      '<div class="mdeditor-cleanup-actions">' +
        '<button type="button" class="mdeditor-cleanup-cancel" id="mdEditorNewNoteCancel">Отмена</button>' +
        '<button type="button" class="mdeditor-cleanup-cancel mdeditor-cleanup-primary" id="mdEditorNewNoteCreate">Создать</button>' +
      '</div>';
    overlay.appendChild(card);
    box.appendChild(overlay);

    function close(){ if(overlay.parentNode) overlay.parentNode.removeChild(overlay); }
    overlay.addEventListener("click", function(ev){ if(ev.target === overlay) close(); });

    var input = document.getElementById("mdEditorNewNoteInput");
    input.focus();

    function submit(){
      var name = (input.value || "").trim();
      if(!name) return;
      if(isNoteNameTaken(name)){
        input.style.borderColor = "var(--danger, #c0392b)";
        return;
      }
      close();
      createAndOpenNoteInPath(name, targetNode);
    }
    document.getElementById("mdEditorNewNoteCancel").addEventListener("click", close);
    document.getElementById("mdEditorNewNoteCreate").addEventListener("click", submit);
    document.getElementById("mdEditorNewNoteCreate").addEventListener("mousedown", function(ev){ ev.preventDefault(); });
    input.addEventListener("keydown", function(ev){
      if(ev.key === "Enter"){ ev.preventDefault(); submit(); }
      else if(ev.key === "Escape"){ ev.preventDefault(); close(); }
    });
  }

  // Диалог имени новой папки (кнопка «+» → «Папка»): тот же вид карточки, что у openNewNoteDialog. Имя — непустое, без «/»,
  // не с точки (такие папки в списке скрыты) и не повторяет имя соседней папки (без учёта регистра).
  function isFolderNameTaken(targetNode, name){
    var low = String(name || "").toLowerCase();
    var list = targetNode && targetNode.folders ? targetNode.folders : [];
    return list.some(function(f){ return String(f.name || "").toLowerCase() === low; });
  }
  function openNewFolderDialog(targetNode){
    var box = document.querySelector(".settings-modal-box");
    if(!box) return;
    var overlay = document.createElement("div");
    overlay.className = "mdeditor-cleanup-overlay";
    var card = document.createElement("div");
    card.className = "mdeditor-cleanup-card";
    card.innerHTML =
      '<div class="mdeditor-cleanup-title">Имя новой папки</div>' +
      '<input type="text" class="mdeditor-cleanup-input" id="mdEditorNewFolderInput">' +
      '<div class="mdeditor-cleanup-actions">' +
        '<button type="button" class="mdeditor-cleanup-cancel" id="mdEditorNewFolderCancel">Отмена</button>' +
        '<button type="button" class="mdeditor-cleanup-cancel mdeditor-cleanup-primary" id="mdEditorNewFolderCreate">Создать</button>' +
      '</div>';
    overlay.appendChild(card);
    box.appendChild(overlay);

    function close(){ if(overlay.parentNode) overlay.parentNode.removeChild(overlay); }
    overlay.addEventListener("click", function(ev){ if(ev.target === overlay) close(); });

    var input = document.getElementById("mdEditorNewFolderInput");
    input.focus();
    input.addEventListener("input", function(){ input.style.borderColor = ""; });

    function submit(){
      var name = (input.value || "").trim();
      if(!name) return;
      if(name.indexOf("/") >= 0 || name.charAt(0) === "." || isFolderNameTaken(targetNode, name)){
        input.style.borderColor = "var(--danger, #c0392b)";
        return;
      }
      close();
      createFolderInPath(name, targetNode);
    }
    document.getElementById("mdEditorNewFolderCancel").addEventListener("click", close);
    document.getElementById("mdEditorNewFolderCreate").addEventListener("click", submit);
    document.getElementById("mdEditorNewFolderCreate").addEventListener("mousedown", function(ev){ ev.preventDefault(); });
    input.addEventListener("keydown", function(ev){
      if(ev.key === "Enter"){ ev.preventDefault(); submit(); }
      else if(ev.key === "Escape"){ ev.preventDefault(); close(); }
    });
  }

  // Создаёт пустую папку внутри текущей: запись о ней хранит LTNoteCards (my.js), дерево перестраивается и список рисуется заново.
  function createFolderInPath(name, targetNode){
    var base = targetNode ? targetNode.path : "";
    var path = base ? base + "/" + name : name;
    var api = window.LTNoteCards;
    if(api && typeof api.addFolder === "function") api.addFolder(path);
    noteColorFilter = ""; // при фильтре по цвету папок в списке нет — сбрасываем, чтобы новая папка была видна
    rebuildTree();
    var container = document.getElementById("settingsTabContent");
    if(container) renderListScreen(container);
  }

  // ---------------------------------------------------------------------
  // Удаление заметки из общего списка — крестик, появляющийся вместе с
  // кнопкой закладки по долгому нажатию (см. renderListScreen выше, ТЗ
  // пользователя от 05.09). С 19.09 подтверждение — единая плашка my.js
  // (window.AppConfirmBar), раньше была карточка .mdeditor-cleanup-overlay/
  // -card, как у openNewNoteDialog/openCleanupDialog ниже.
  // ---------------------------------------------------------------------
  function confirmDeleteNote(it, node){
    window.AppConfirmBar.open(
      'Удалить заметку «' + it.name + '»?',
      function(){ deleteNoteEntry(it, node); },
      { yesTitle:"Удалить" }
    );
  }

  function deleteNoteEntry(it, node){
    var key = it.name.toLowerCase();
    // Крестик в шапке ОТКРЫТОЙ заметки (ТЗ пользователя от 13.09) удаляет
    // ту же заметку, что сейчас в редакторе — экран нужно сперва аккуратно
    // закрыть (та же уборка, что у "Домика"/goHome выше, кроме
    // flushAutosaveNow/binding.pushNow — сохранять и слать в облако правки
    // в СЕЙЧАС УДАЛЯЕМУЮ запись незачем, достаточно снять таймер), иначе
    // renderListScreen ниже подменит #settingsTabContent целиком, а
    // CodeMirror (cmView) и его слушатели останутся висеть отсоединёнными
    // от DOM, и screen/openFile так и будут указывать на уже удалённую
    // заметку. При удалении из общего списка (обычный путь, крестик по
    // долгому нажатию) screen уже "list"/openFile уже null — условие
    // просто не сработает.
    if(screen === "editor" && openFile && openFile.id === it.id){
      if(saveTimer){ clearTimeout(saveTimer); saveTimer = null; }
      destroyEditor();
      openFile = null;
      screen = "list";
    }
    deleteNoteRecord(it.id, true);
    if(bookmarkedNames.has(key)){
      bookmarkedNames.delete(key);
      setSyncedBookmark(key, false);
    }
    revealedBookmarkRows.delete(key);
    rebuildTree();
    var container = document.getElementById("settingsTabContent");
    if(container) renderListScreen(container);
  }

  // ---------------------------------------------------------------------
  // Удаление папки целиком — тот же крестик по долгому нажатию, что и у
  // заметок (ТЗ пользователя от 06.09), только удаляет ВСЕ заметки, чей
  // `path` совпадает с папкой или лежит внутри неё (включая вложенные
  // подпапки) — папки как отдельной сущности в хранилище нет (раздел 2
  // ТЗ: папка — это просто общий префикс `path`, см. buildTreeFromNotes),
  // поэтому "удалить папку" на практике значит "удалить эти заметки".
  // ---------------------------------------------------------------------
  function collectNoteIdsInFolder(folderPathStr){
    var ids = [];
    notesMap.forEach(function(rec, id){
      if(!rec || rec.deleted || !rec.name) return;
      if(rec.path === folderPathStr || (rec.path && rec.path.indexOf(folderPathStr + "/") === 0)){
        ids.push(id);
      }
    });
    return ids;
  }

  function confirmDeleteFolder(it, node){
    var count = collectNoteIdsInFolder(it.node.path).length;
    var text = count > 0
      ? 'Удалить папку «' + it.name + '» и все заметки внутри неё (' + count + ')? Это нельзя отменить.'
      : 'Удалить пустую папку «' + it.name + '»?';
    window.AppConfirmBar.open(text, function(){ deleteFolderEntry(it, node); }, { yesTitle:"Удалить" });
  }

  function deleteFolderEntry(it, node){
    var ids = collectNoteIdsInFolder(it.node.path);
    ids.forEach(function(id){
      var rec = notesMap.get(id);
      if(rec){
        var key = rec.name.toLowerCase();
        if(bookmarkedNames.has(key)){
          bookmarkedNames.delete(key);
          setSyncedBookmark(key, false);
        }
        revealedBookmarkRows.delete(key);
      }
      deleteNoteRecord(id, true);
    });
    revealedFolderDeleteRows.delete(it.node.path);
    try{ if(window.LTNoteCards && typeof window.LTNoteCards.removeFolders === "function") window.LTNoteCards.removeFolders(it.node.path); }catch(e){} // запись пустой папки (и вложенных) больше не нужна
    rebuildTree();
    var container = document.getElementById("settingsTabContent");
    if(container) renderListScreen(container);
  }

  // Закладки-заметки (без книжных, см. ниже) — та же сортировка, что и
  // раньше (цифры в конце, иначе по алфавиту, ru).
  function collectNoteBookmarkItems(){
    var items = [];
    bookmarkedNames.forEach(function(key){
      var id = nameIndex.get(key);
      var rec = id ? notesMap.get(id) : null;
      if(rec && !rec.deleted) items.push({ type: "note", name: rec.name, id: id });
    });
    return items;
  }

  function sortBookmarkItems(items){
    items.sort(function(a, b){
      var na = a.type === "note" ? a.name : a.bookName;
      var nb = b.type === "note" ? b.name : b.bookName;
      var da = /^\d/.test(na) ? 1 : 0;
      var db = /^\d/.test(nb) ? 1 : 0;
      if(da !== db) return da - db;
      return na.localeCompare(nb, "ru", { sensitivity: "base" });
    });
    return items;
  }

  // Строит и монтирует списки закладок (с 29.09 — два отдельных списка:
  // «Закладки в заметках» #mdBookmarksNotesList и «Закладки в книгах»
  // #mdBookmarksBooksList, внутри каждого сортировка по-прежнему общая —
  // см. sortBookmarkItems выше) внутрь уже
  // существующего контейнера #mdBookmarksNotesSection/#mdBookmarksBooksSection/#mdBookmarksEmpty ИЛИ
  // (isFirstPaint=true) отрисовывает всю разметку экрана заново — см.
  // renderBookmarksScreen ниже: первый проход рисует разметку целиком
  // (пока книжные закладки ещё не подъехали асинхронно из OPFS), второй
  // проход (после getBookMarginBookmarks) просто перестраивает список.
  function renderBookmarksList(container, items, isFirstPaint){
    sortBookmarkItems(items);
    if(isFirstPaint){
      // ---- ТЗ пользователя от 08.09 (шаг 2): список закладок прижат к
      // нижней части окна вкладки — при малом числе закладок под
      // заголовком остаётся пустое место, а сам список растёт вверх от
      // нижнего края по мере добавления новых закладок ("заполняется
      // снизу"). Заголовок при этом должен оставаться на обычном месте
      // сверху, поэтому в отличие от остального mdeditor.js (там на экран
      // приходится один .mdeditor-tab) здесь их два, оба — прямые дети
      // #settingsTabContent: первый — просто заголовок в обычном потоке,
      // второй — сам список с классом settings-content-bottom
      // (margin-top:auto у #settingsTabContent — flex-column, тот же
      // приём, что и у renderSetupScreen выше и у отметки настроения в
      // mood.js). Порядок внутри списка не меняется — как и раньше, по
      // алфавиту; "снизу" — это про положение всего блока в окне, а не про
      // порядок добавления закладок.
      var html = '<div class="mdeditor-tab">';
      html += '<h3 class="common-tab-title">Закладки</h3>';
      html += '</div>';
      html += '<div class="mdeditor-tab settings-content-bottom" id="mdBookmarksBottom">';
      html += '<div class="mdeditor-empty" id="mdBookmarksEmpty" style="display:none;">Пока нет ни одной закладки.<br>Чтобы добавить: удержите заметку в общем списке или нажмите на значок закладки в открытой заметке — либо на кнопку закладки в нижнем ряду при чтении книги.</div>';
      // ТЗ 29.09: два отдельных списка с подписями — «Закладки в заметках» и
      // «Закладки в книгах» (раньше обе категории шли одним списком вперемешку).
      // Пустая секция целиком скрывается; если пусты обе — виден #mdBookmarksEmpty.
      var subStyle = 'font-weight:600;font-size:0.95em;color:var(--ink-soft);margin:10px 4px 6px;';
      html += '<div id="mdBookmarksNotesSection" style="display:none;">' +
        '<div class="mdeditor-bookmarks-subtitle" style="' + subStyle + '">Закладки в заметках</div>' +
        '<div class="mdeditor-list" id="mdBookmarksNotesList"></div></div>';
      html += '<div id="mdBookmarksBooksSection" style="display:none;">' +
        '<div class="mdeditor-bookmarks-subtitle" style="' + subStyle + '">Закладки в книгах</div>' +
        '<div class="mdeditor-list" id="mdBookmarksBooksList"></div></div>';
      html += '</div>';
      container.innerHTML = html;
    }
    var emptyEl = document.getElementById("mdBookmarksEmpty");
    var notesSectionEl = document.getElementById("mdBookmarksNotesSection");
    var booksSectionEl = document.getElementById("mdBookmarksBooksSection");
    var notesListEl = document.getElementById("mdBookmarksNotesList");
    var booksListEl = document.getElementById("mdBookmarksBooksList");
    if(!emptyEl || !notesSectionEl || !booksSectionEl || !notesListEl || !booksListEl) return; // экран успели покинуть между проходами
    notesListEl.innerHTML = "";
    booksListEl.innerHTML = "";
    var hasBooks = items.some(function(x){ return x.type === "book"; });
    var hasNotes = items.some(function(x){ return x.type !== "book"; });
    emptyEl.style.display = (hasNotes || hasBooks) ? "none" : "";
    notesSectionEl.style.display = hasNotes ? "" : "none";
    booksSectionEl.style.display = hasBooks ? "" : "none";
    if(!hasNotes && !hasBooks) return;
    items.forEach(function(it){
      var row = document.createElement("div");
      row.className = "mdeditor-row";
      // Основная закладка книги (it.isMain, см. getMainBookBookmark в
      // my.js) — корона вместо обычной пиктограммы закрытой книги (ТЗ от
      // 12.09); закладки-заметки эту развилку не затрагивают.
      var icon = it.type === "book" ? (it.isMain ? OPEN_BOOK_ICON_SVG : BOOK_BOOKMARK_ICON_SVG) : FILE_ICON_SVG;
      // У книжных закладок слева от кнопки «убрать» — карандаш «Редактировать»
      // (ТЗ 20.09): ручное имя, приоритетнее автоматического.
      var editBtnHtml = it.type === "book"
        ? '<button type="button" class="mdeditor-bookmark-btn visible mdeditor-bookmark-edit-btn" title="Редактировать имя">' + PENCIL_ICON_SVG + '</button>'
        : '';
      row.innerHTML = icon + '<span class="mdeditor-row-name"></span>' + editBtnHtml +
        '<button type="button" class="mdeditor-bookmark-btn active visible mdeditor-bookmark-remove-btn" title="Убрать из закладок">' + BOOKMARK_ICON_SVG + '</button>';
      // Книжная закладка теперь показывает СВОЁ имя (введённое пользователем
      // при сохранении, см. openBookBookmarkNameDialog в my.js) первой
      // строкой, а название книги — второй, мельче (ТЗ от 12.09). У
      // закладок-заметок — просто имя заметки, как и раньше.
      var nameEl = row.querySelector(".mdeditor-row-name");
      if(it.type === "book"){
        // display:flex/column — гарантия того, что имя закладки и название
        // книги стоят одно НАД другим (первая строка/вторая строка), а не
        // рядом на одной строке, независимо от того, что зададут внешние
        // .mdeditor-row-name-main/-sub в components.css (ТЗ пользователя,
        // название книги должно быть именно второй строкой, ниже).
        nameEl.style.display = "flex";
        nameEl.style.flexDirection = "column";
        var mainSpan = document.createElement("span");
        mainSpan.className = "mdeditor-row-name-main";
        mainSpan.textContent = it.name || it.bookName;
        var subSpan = document.createElement("span");
        subSpan.className = "mdeditor-row-name-sub";
        subSpan.style.fontSize = "0.85em";
        subSpan.style.opacity = "0.7";
        // availableLocally=false (my.js, getBookMarginBookmarksForList) —
        // закладка синхронизирована, но файл книги на ЭТОМ устройстве ещё
        // не скачан (реле байтов через RTDB, см. "ХРАНИЛИЩЕ КНИГ" в my.js,
        // синхронизирует файл отдельно и медленнее, чем саму запись
        // закладки) — сообщаем об этом прямо в списке, не только по клику
        // (см. openBookMarginBookmark в my.js).
        subSpan.textContent = it.bookName + (it.availableLocally === false ? " — нет на этом устройстве" : "");
        nameEl.appendChild(mainSpan);
        nameEl.appendChild(subSpan);
        // Кнопка возврата на прежнее место — под текстом основной закладки, внутри её строки, то есть
        // перед разделителем строки. Нижний отступ строки обнулён, зазор до разделителя — ровно 2px.
        if(it.isMain && it.canRestorePrev){
          row.style.paddingBottom = "0";
          var restoreBtn = document.createElement("button");
          restoreBtn.type = "button";
          restoreBtn.className = "mdeditor-bookmark-restore-btn";
          restoreBtn.textContent = "Восстановить предыдущее место, где была закладка";
          if(it.prevName) restoreBtn.title = "Прежнее место: " + it.prevName;
          restoreBtn.style.cssText = "align-self:flex-start;text-align:left;margin:6px 0 2px;padding:3px 10px;" +
            "font:inherit;font-size:0.8em;line-height:1.25;color:var(--ink-soft);background:transparent;" +
            "border:1px solid var(--wood);border-radius:12px;cursor:pointer;";
          restoreBtn.addEventListener("click", function(ev){
            ev.stopPropagation();
            if(!restoreBookPrevMain(it.hash)) return;
            // Список книжных закладок читаем заново — основная закладка и её «прежнее место» поменялись.
            getBookMarginBookmarks(function(bookItems){
              if(activeMdTab !== "bookmarks") return;
              if(document.getElementById("settingsTabContent") !== container) return;
              var rest = items.filter(function(x){ return x.type !== "book"; });
              renderBookmarksList(container, rest.concat(bookItems), false);
            });
          });
          nameEl.appendChild(restoreBtn);
        }
      } else {
        nameEl.textContent = it.name;
      }
      row.addEventListener("click", function(){
        if(it.type === "book"){
          // openBookMarginBookmark сама переключает вкладку на книги и
          // прокручивает ридер к нужному абзацу (my.js) — здесь дополнительно
          // ничего переключать не нужно (в отличие от заметок ниже, где
          // switchSettingsTab нужен явно для подсветки боковой иконки).
          activeMdTab = "editor";
          openBookMarginBookmark(it.hash, it.position);
          return;
        }
        // switchSettingsTab("set2s_1") — тот же вызов, что и у клика по
        // [[ссылке]] из другой вкладки в my.js: переключает и внутренний
        // activeMdTab (через renderSettingsTabMdEditor), и DOM-подсветку
        // боковой иконки "Мой блокнот"/currentSettingsTab в my.js. Просто
        // activeMdTab = "editor" (как было раньше) чинило только отрисовку
        // ВНУТРИ вкладки (см. render() и его проверку activeMdTab ===
        // "bookmarks" РАНЬШЕ screen/openFile) — снаружи иконка "Закладки"
        // оставалась подсвеченной (ТЗ пользователя от 08.09: "выделение не
        // переключилось").
        switchSettingsTab("set2s_1");
        openNoteById(it.id);
      });
      var editBtn = row.querySelector(".mdeditor-bookmark-edit-btn");
      if(editBtn){
        editBtn.addEventListener("click", function(e){
          e.stopPropagation();
          openBookmarkRenameDialog(it.name || it.bookName, function(newName){
            if(renameBookMarginBookmark(it.hash, it.bookmarkId, newName) === false) return;
            it.name = newName;
            it.nameManual = true;
            renderBookmarksList(container, items, false);
          });
        });
      }
      row.querySelector(".mdeditor-bookmark-remove-btn").addEventListener("click", function(e){
        e.stopPropagation();
        if(it.type === "book"){
          removeBookMarginBookmark(it.hash, it.bookmarkId);
          items = items.filter(function(x){ return x !== it; });
          renderBookmarksList(container, items, false);
          return;
        }
        toggleBookmarkNote(it.name);
      });
      (it.type === "book" ? booksListEl : notesListEl).appendChild(row);
    });
  }

  // Экран "Закладки" — заметки рисуются сразу (синхронно, из уже
  // загруженных в память notesMap/bookmarkedNames), книжные закладки "на
  // полях" (READER_PLAN.md, шаг 15) подъезжают следом асинхронно (чтение
  // манифеста книг в OPFS через getBookMarginBookmarks, my.js) и
  // перестраивают список вторым проходом — той же двухфазной схемой, что
  // renderSettingsTabBooks в my.js рисует список книг. activeMdTab-проверка
  // в колбэке — на случай, если пользователь успел уйти со вкладки
  // "Закладки" до того, как OPFS ответил.
  function renderBookmarksScreen(container){
    var noteItems = collectNoteBookmarkItems();
    renderBookmarksList(container, noteItems.slice(), true);
    getBookMarginBookmarks(function(bookItems){
      if(activeMdTab !== "bookmarks") return;
      if(document.getElementById("settingsTabContent") !== container) return;
      renderBookmarksList(container, noteItems.concat(bookItems), false);
    });
  }

  // ---------------------------------------------------------------------
  // Вкладка "Забытые заметки" (4-я вкладка вертикального стека второго
  // набора, set2s_4 — ТЗ пользователя от 04.09). Стиль текста/кнопок/
  // подписей взят у "Объединение заметок" (см. workbooks-title и
  // .settings-content-bottom в jwlmerge.js), строка списка — тот же вид,
  // что и в "Моих заметках" (.mdeditor-row/.mdeditor-list, включая
  // закладку по долгому нажатию, см. renderListScreen выше), пилюли
  // периода — тот же вид и поведение, что и на вкладке "Обзор"
  // (.review-pill/.review-pills, см. renderReviewTabContent в my.js: клик
  // по пилюле пересчитывает список сразу, без переоткрытия вкладки).
  //
  // "Забытая" = дата последнего ОТКРЫТИЯ заметки (не редактирования, ТЗ
  // пользователя от 05.09) старше выбранного периода. Список — ВСЕ заметки
  // во всех папках (тот же плоский nameIndex, что и для [[ссылок]]), не
  // только текущая. Даты открытия берутся ОДИН раз при каждом открытии
  // вкладки из openedIndex (см. forgottenNotesData/loadOpenedIndex ниже,
  // сбрасывается в null при каждом заходе на вкладку) — это чтение одного
  // маленького объекта из IndexedDB, а не файлов с диска, поэтому
  // укладывается в доли секунды даже на большой библиотеке; переключение
  // пилюль внутри уже открытой вкладки только перефильтровывает уже
  // прочитанное.
  // Пороги — календарные месяцы (setMonth), а не фиксированное число дней:
  // "2 месяца назад" от 31 марта и от 30 апреля — разные даты, и это
  // важнее на длинных интервалах (полгода/год), чем на "2 неделях" раньше.
  // Фильтрация — ПОЛОСАМИ (band), не кумулятивная: пилюля "2 мес."
  // показывает заметки, не открывавшиеся от 2 до 6 месяцев (до границы
  // следующей пилюли), "6 мес." — от 6 месяцев до года, "1 год" — год и
  // дальше без верхней границы. Раньше было кумулятивно ("не открывалось
  // ХОТЯ БЫ N назад"), из-за чего "2 мес." включала в себя всё то же, что
  // и "6 мес."/"1 год", и пилюли выглядели одинаково (ТЗ пользователя от
  // 05.09, схема с полосами на таймлайне).
  function monthsAgoTs(n){
    var d = new Date();
    d.setMonth(d.getMonth() - n);
    return d.getTime();
  }
  var FORGOTTEN_PERIODS = [
    { key: "2m", label: "2 мес.", months: 2 },
    { key: "6m", label: "6 мес.", months: 6 },
    { key: "1y", label: "1 год", months: 12 }
  ];
  // Полоса для пилюли под индексом periodIndex — от её порога до порога
  // следующей по старшинству пилюли (у последней верхней границы нет,
  // см. пояснение у самой фильтрации ниже). Вынесено в отдельную функцию,
  // т.к. используется дважды: для самого списка на экране и для
  // автовыбора первой непустой пилюли при заходе на вкладку (см.
  // renderSettingsTabForgottenNotes, ТЗ пользователя от 05.09).
  function filterForgottenByPeriod(items, periodIndex){
    var period = FORGOTTEN_PERIODS[periodIndex];
    var thresholdTs = monthsAgoTs(period.months);
    var nextPeriod = FORGOTTEN_PERIODS[periodIndex + 1];
    var nextThresholdTs = nextPeriod ? monthsAgoTs(nextPeriod.months) : null;
    return items.filter(function(it){
      if(it.openedTs > thresholdTs) return false;
      if(nextThresholdTs !== null && it.openedTs <= nextThresholdTs) return false;
      return true;
    });
  }
  // Первая непустая пилюля (по возрастанию давности) для данного набора
  // заметок, или -1, если пусты все три полосы (в теории невозможно, если
  // в библиотеке вообще есть заметки, — учтено экраном как отдельный
  // случай, см. renderForgottenNotesScreen).
  function pickFirstNonEmptyPeriodIndex(items){
    for(var i = 0; i < FORGOTTEN_PERIODS.length; i++){
      if(filterForgottenByPeriod(items, i).length > 0) return i;
    }
    return -1;
  }
  var forgottenSelectedPeriod = "2m";
  var forgottenNotesData = null; // null — ещё не прочитано (см. loadForgottenNotesData) в этом заходе на вкладку; после — { items, matchedCount, total }
  // защита от повторного запуска чтения поверх уже идущего (см. пояснение
  // у renderForgottenNotesScreen ниже — раньше двойной render() в
  // initFromStoredHandle из-за кэша-"слепка" запускал loadForgottenNotesData
  // ДВАЖДЫ параллельно, что и было настоящей причиной затянутой загрузки)
  var forgottenLoadPromise = null;

  function renderSettingsTabForgottenNotes(){
    activeMdTab = "forgotten";
    var container = document.getElementById("settingsTabContent");
    if(!container) return;
    if(!initStarted){
      initStarted = true;
      container.innerHTML = '<div class="mdeditor-tab mdeditor-hint">Загрузка…</div>';
      initNotesModule();
      return;
    }
    forgottenSelectedPeriod = "2m";
    forgottenNotesData = null;
    render();
    syncNotesOnTabEnter();
  }

  // Не читает ни одного файла и не обращается к сети — просто проход по
  // notesMap в памяти (раздел 05.09 ТЗ про производительность этой
  // вкладки полностью применим и здесь: заметки уже загружены заранее).
  async function loadForgottenNotesData(){
    var entries = [];
    notesMap.forEach(function(rec, id){
      if(!rec || rec.deleted || !rec.name || isCardMetaRec(rec)) return;
      entries.push({ name: rec.name, id: id });
    });
    var openedIndex = await loadOpenedIndex();
    var virtualMs = virtualLegacyOpenedMs();
    var matchedCount = 0;
    var results = entries.map(function(entry){
      var key = entry.name.toLowerCase();
      var hasReal = Object.prototype.hasOwnProperty.call(openedIndex, key) && typeof openedIndex[key] === "number";
      if(hasReal) matchedCount++;
      return { name: entry.name, entry: entry.id, openedTs: hasReal ? openedIndex[key] : virtualMs };
    });
    results.sort(function(a, b){ return a.openedTs - b.openedTs; });
    return { items: results, matchedCount: matchedCount, total: entries.length };
  }

  function renderForgottenNotesScreen(container){
    if(forgottenNotesData === null){
      if(window.Debug) window.Debug.log("forgotten:render:loading-branch", { alreadyInFlight: !!forgottenLoadPromise });
      container.innerHTML = '<div class="mdeditor-tab mdeditor-hint">Загрузка…</div>';
      // если чтение уже идёт (см. forgottenLoadPromise выше) — просто
      // подписываемся на РЕЗУЛЬТАТ ТОГО ЖЕ вызова, а не запускаем вторую
      // независимую загрузку поверх первой (именно это раньше и
      // происходило при двойном render() из initFromStoredHandle, см.
      // пояснение у forgottenLoadPromise выше)
      if(!forgottenLoadPromise){
        forgottenLoadPromise = loadForgottenNotesData();
      }
      forgottenLoadPromise.then(function(data){
        forgottenLoadPromise = null;
        // пока читали — могли уйти с вкладки; тогда результат уже не нужен
        if(activeMdTab !== "forgotten") return;
        forgottenNotesData = data;
        // Автовыбор пилюли ровно один раз, сразу после свежей загрузки
        // (не при каждой перерисовке — переключение вкладок сбрасывает
        // forgottenSelectedPeriod на "2m" и обнуляет forgottenNotesData
        // выше, в renderSettingsTabForgottenNotes, так что этот блок
        // выполняется один раз на заход на вкладку): если у "2 мес."
        // пусто — переключаемся на "6 мес.", если и там пусто — на
        // "1 год". Если пусты все три полосы — оставляем последнюю
        // пилюлю ("1 год") выбранной, экран покажет отдельное сообщение
        // о том, что забытых заметок вообще нет ни в одной полосе (ТЗ
        // пользователя от 05.09: такого не может быть, но на всякий
        // случай обработано явно, а не тихо остаётся на пустой "2 мес.").
        var autoIndex = pickFirstNonEmptyPeriodIndex(data.items);
        forgottenSelectedPeriod = FORGOTTEN_PERIODS[autoIndex >= 0 ? autoIndex : FORGOTTEN_PERIODS.length - 1].key;
        render();
      }).catch(function(e){
        forgottenLoadPromise = null;
        // раньше при любой ошибке внутри загрузки экран так и оставался
        // молча висеть на "Загрузка…" без объяснений (непойманный отказ
        // промиса, см. ТЗ пользователя от 05.09) — теперь хотя бы видно,
        // что что-то пошло не так, и можно повторить
        if(activeMdTab !== "forgotten") return;
        if(window.Debug) window.Debug.log("forgotten:load:CATCH (не должно было сюда дойти после withTimeout)", e && (e.message || String(e)));
        container.innerHTML = '<div class="mdeditor-tab mdeditor-hint">Не удалось прочитать список заметок' +
          (e && e.message ? " (" + escName(e.message) + ")" : "") + '.</div>';
      });
      return;
    }

    var periodIndex = 0;
    for(var pi = 0; pi < FORGOTTEN_PERIODS.length; pi++){
      if(FORGOTTEN_PERIODS[pi].key === forgottenSelectedPeriod){ periodIndex = pi; break; }
    }
    var items = filterForgottenByPeriod(forgottenNotesData.items, periodIndex);

    // Счётчик покрытия индекса дат открытия (ТЗ пользователя от 05.09):
    // "315/315" — у всех заметок уже есть настоящая дата открытия;
    // "308/315" — у 7 её ещё нет (используется виртуальная "6 месяцев
    // назад", см. loadForgottenNotesData), они станут учтены сами по себе,
    // как только пользователь их откроет хотя бы раз. Строка не нужна,
    // когда список пуст — там просто нечего "покрывать" на экране (ТЗ
    // пользователя от 05.09).
    var coverageLine = !items.length ? "" : '<div class="mdeditor-hint" style="margin:8px 0 0 0;font-size:0.85em;opacity:0.7;">' +
      'Данные об открытии: ' + forgottenNotesData.matchedCount + '/' + forgottenNotesData.total +
      (forgottenNotesData.matchedCount < forgottenNotesData.total ? ' (для остальных — оценка «6 мес.»)' : '') +
      '</div>';

    // Пилюли переключателя периода вынесены из обычного потока вкладки
    // (были в самом низу, после списка и строки покрытия, прижаты через
    // margin-top:auto у .settings-content-bottom — до них приходилось
    // докручивать длинный список) — теперь это отдельный плавающий ряд
    // (.mdeditor-forgotten-pills, см. modals.css), который всегда виден
    // поверх списка независимо от прокрутки, тем же приёмом, что и
    // .mdeditor-fab-row (position:absolute от .settings-modal-box, ТЗ
    // пользователя от 05.09). Кнопки внутри — те же .review-pill, что и
    // раньше, стиль не меняется.
    var pillsHtml = '<div class="mdeditor-forgotten-pills" id="mdForgottenPills">' + FORGOTTEN_PERIODS.map(function(p){
      return '<button type="button" class="review-pill' + (p.key === forgottenSelectedPeriod ? " active" : "") + '" data-period="' + p.key + '">' + escName(p.label) + '</button>';
    }).join("") + '</div>';

    var html = '<div class="mdeditor-tab mdeditor-forgotten-tab">';
    html += '<h3 class="common-tab-title">Забытые заметки</h3>';
    if(!items.length){
      // Крайний случай (в теории невозможен, если в библиотеке вообще
      // есть заметки, — см. пояснение у pickFirstNonEmptyPeriodIndex
      // выше): пусты ВСЕ три полосы, а не только выбранная сейчас —
      // тогда обычное "за период нет" вводило бы в заблуждение (можно
      // было бы подумать, что стоит попробовать другую пилюлю), поэтому
      // отдельное сообщение (ТЗ пользователя от 05.09).
      var allEmpty = pickFirstNonEmptyPeriodIndex(forgottenNotesData.items) === -1;
      html += '<div class="mdeditor-empty">' + (allEmpty ?
        'Забытых заметок нет ни в одной из полос — похоже, все заметки открывались недавно.' :
        'За выбранный период забытых заметок нет.') + '</div>';
    } else {
      html += '<div class="mdeditor-list mdeditor-list-grid" id="mdForgottenList"></div>';
    }
    html += coverageLine;
    html += '</div>';
    html += pillsHtml;
    container.innerHTML = html;

    var listEl = document.getElementById("mdForgottenList");
    if(listEl){
      items.forEach(function(it){
        var row = document.createElement("div");
        row.className = "mdeditor-row";
        var key = it.name.toLowerCase();
        var bookmarked = bookmarkedNames.has(key);
        row.innerHTML = FILE_ICON_SVG + '<span class="mdeditor-row-name"></span>' +
          '<button type="button" class="mdeditor-bookmark-btn' + (bookmarked ? " active visible" : "") + '" title="Закладка">' + BOOKMARK_ICON_SVG + '</button>';
        row.querySelector(".mdeditor-row-name").textContent = it.name;
        row.addEventListener("click", function(){
          // switchSettingsTab("set2s_1") — тот же фикс, что и в
          // renderBookmarksScreen выше (ТЗ пользователя от 08.09: подсветка
          // боковой иконки в my.js не переключалась при открытии заметки из
          // "Забытых"/"Закладок", т.к. менялась только внутренняя
          // activeMdTab, а не currentSettingsTab/DOM-класс "active" в my.js).
          switchSettingsTab("set2s_1");
          openNoteById(it.entry);
        });
        row.querySelector(".mdeditor-bookmark-btn").addEventListener("click", function(e){
          e.stopPropagation();
          // сама перерисовка строки (снятие/наведение "активности" кнопки)
          // происходит внутри toggleBookmarkNote — она уже знает про
          // activeMdTab === "forgotten" (см. правку в toggleBookmarkNote
          // выше) и сама вызовет renderForgottenNotesScreen заново
          toggleBookmarkNote(it.name);
        });
        listEl.appendChild(row);
      });
    }

    Array.prototype.forEach.call(container.querySelectorAll(".review-pill"), function(btn){
      btn.addEventListener("click", function(){
        forgottenSelectedPeriod = btn.getAttribute("data-period");
        render();
      });
    });
  }

  // ---------------------------------------------------------------------
  // Экран-инструкция «Форматирование заметок» (кнопка «i» в нижнем ряду
  // заметки, ТЗ пользователя от 20.09) — по образцу «Кнопки задач»
  // (renderTaskInfoScreen в my.js, те же классы .task-info-* из modals.css):
  // подменяет #settingsTabContent целиком, внизу один настоящий «домик»,
  // остальные пиктограммы просто нарисованы (<span>, без обработчиков).
  // Заметка при этом «закрывается» так же, как при уходе на другую вкладку
  // (правки сброшены, редактор разобран, позиция курсора/прокрутки записана
  // в openFile) и на возврате собирается заново через обычный render().
  // ---------------------------------------------------------------------
  function openNoteInfoScreen(){
    if(!openFile) return;
    var prevOpenFile = openFile;
    flushAutosaveNow(); // текст + курсор + прокрутка
    destroyEditor();
    // «Действие ВПЕРЁД»: системная кнопка «назад» вернёт в заметку
    pushMdNav(function(){
      openFile = prevOpenFile;
      screen = "editor";
      noteInfoOpen = false;
      render();
    });
    noteInfoOpen = true;
    render();
  }
  function closeNoteInfoScreen(){
    if(!noteInfoOpen || !openFile) return;
    var prevOpenFile = openFile;
    // возврат с экрана «i» в заметку — тоже шаг вперёд: «назад» из заметки
    // снова открывает инструкцию (тот же приём, что у домика в renderTaskInfoScreen)
    pushMdNav(function(){
      flushAutosaveNow();
      destroyEditor();
      openFile = prevOpenFile;
      screen = "editor";
      noteInfoOpen = true;
      render();
    });
    noteInfoOpen = false;
    render();
  }

  function renderNoteInfoScreen(container){
    // декоративная «кнопка» (26×26, как настоящая кнопка ряда) и «метка» —
    // просто символ разметки без рамки; обе в колонке значков .task-info-icon
    function btnIcon(inner, extraCls){
      return '<span class="note-info-btn' + (extraCls ? " " + extraCls : "") + '">' + inner + '</span>';
    }
    function markIcon(txt){
      return '<span class="note-info-mark">' + escapeHtml(txt) + '</span>';
    }
    function code(txt){
      return '<span class="note-info-code">' + escapeHtml(txt) + '</span>';
    }
    function row(iconHtml, html){
      return '<div class="task-info-item"><div class="task-info-icon">' + iconHtml + '</div><div class="task-info-text">' + html + '</div></div>';
    }
    // строка внутри пункта: мини-кнопка + что она ставит
    function subRow(btnHtml, html){
      return '<div class="note-info-sub">' + btnHtml + '<span>' + html + '</span></div>';
    }
    var doneIcon = '<span class="task-icon-btn">' + CHECK_ICON_SVG + '</span>';
    var moveIcon = '<span class="task-icon-btn">' + ARROW_MOVE_ICON_SVG + '</span>';

    var html = '';
    // --- разметка в тексте ---
    html += row(markIcon("#"),
      "Заголовок: " + code("# ") + ", " + code("## ") + " или " + code("### ") +
      " в начале строки (после знака — пробел). Чем меньше решёток, тем крупнее заголовок.");
    html += row(markIcon(">"),
      "Цитата: " + code("> ") + " в начале строки — вся строка оформляется как цитата.");
    html += row(markIcon("•"),
      "Список: " + code("- ") + " или " + code("* ") + " и пробел в начале строки — маркированный пункт; " +
      code("1. ") + " или " + code("1) ") + " — нумерованный.");
    html += row(markIcon("[ ]"),
      "Задача прямо в заметке: " + code("- [ ] текст") + ". Справа от неё появляются две кнопки: " + doneIcon +
      " — отметить выполненной (в заметке " + code("[ ]") + " станет " + code("[x]") +
      ", а сама задача уйдёт в архив задач) и " + moveIcon +
      " — перенести на выбранную вкладку задач (сама заметка не меняется, это односторонний перенос).");
    html += row(markIcon("[["),
      "Ссылка на другую заметку: " + code("[[название]]") + ". Нажатие открывает заметку с таким названием, а если её ещё нет — создаёт новую. " +
      "Все заметки, на которые ссылается эта, показываются в шапке под названием — нажатие по названию тоже открывает её.");
    html += row(btnIcon(PAPERCLIP_ICON_SVG),
      "Картинка: " + code("![[имя.png]]") + ". Скрепка → «Файл» вставляет картинку в то место, где стоит курсор.");
    html += row(btnIcon(PAPERCLIP_ICON_SVG),
      "Видео и файлы: тот же пункт «Файл» вставляет и видео, и архив, документ, звук — любой файл. Видео в заметке — плеер с кнопкой «играть/пауза» и линией перемотки. " +
      "Звук — плеер прямо в тексте; долгое нажатие показывает крестик удаления. Скрепка → «Голосовая запись» — записать голосом. " +
      "Остальные файлы — значок с именем: нажатие открывает файл в приложении, если оно умеет, а если нет — предлагает выбрать программу. В тексте это " + code("⟦…⟧") + ". " +
      "Видео между устройствами передаются только по Wi-Fi.");
    html += row(btnIcon(PAPERCLIP_ICON_SVG),
      "Таймер: скрепка → «Таймер» создаёт новый таймер прямо в заметке (название и время). Он виден карточкой, текст заметки её обтекает. " +
      "Нажатие по карточке запускает и останавливает таймер, долгое нажатие — изменить или удалить. В тексте это " + code("{{timer:…}}") + ".");
    html += row(markIcon("www"),
      "Адреса сайтов (" + code("https://…") + ", " + code("www.…") + ") и ссылки на стихи Библии (например «Матфея 5:3») распознаются сами — ничего набирать не нужно.");

    // --- выделенный текст: кнопки Ж / К / П / Ч и маркер ---
    html += row(btnIcon("Ж", "fmt-btn-bold"),
      "Оформление выделенного текста: сначала выделите текст, затем нажмите нужную из четырёх кнопок — Ж, К, П или Ч. " +
      "Ряд кнопок длиннее экрана: проведите по нему пальцем слева направо — покажутся самые левые кнопки, справа налево — ряд вернётся к «домику». " +
      "То же оформление можно набрать вручную:" +
      subRow(btnIcon("Ж", "fmt-btn-bold"), code("**жирный**")) +
      subRow(btnIcon("К", "fmt-btn-italic"), code("*курсив*") + " или " + code("_курсив_")) +
      subRow(btnIcon("П", "fmt-btn-underline"), code("++подчёркнутый++")) +
      subRow(btnIcon("Ч", "fmt-btn-strike"), code("~~зачёркнутый~~")));
    html += row(btnIcon(HIGHLIGHT_ICON_SVG),
      "Текстовыделитель: выделите текст и нажмите кнопку — он будет выделен цветом. В тексте это " + code("==выделенный==") + ".");

    html += row(btnIcon(QR_ICON_SVG),
      "QR-код заметки: при первом нажатии заметка получает код и переходит в папку «cards-notes» (папка создаётся сама), код показывается над рядом кнопок. " +
      "Повторное нажатие показывает его снова, тап по коду прячет. Распечатайте код — сканер в «Карточках предметов» откроет эту заметку.");

    // --- остальные кнопки нижнего ряда ---
    html += row(btnIcon(CODE_ICON_SVG),
      "Переключает режим показа: без символов разметки (красиво оформленный текст) и «с кодом» — видны все " +
      code("**") + ", " + code(">") + ", " + code("[[ ]]") + ". Удобно, когда нужно поправить сами символы. Иконка меняется на глаз " +
      "(" + '<span class="note-info-inline">' + EYE_ICON_SVG + '</span>' + "), пока показан код.");
    html += row(btnIcon("Аа"),
      "Размер шрифта: ползунок (влево — мельче, вправо — крупнее) и кнопка переносов слов, размер один и тот же на всех вкладках приложения. В полноэкранном режиме (кнопка ниже) размер запоминается отдельно от обычного.");
    html += row(btnIcon("", "fullscreen-mode-btn"),
      "Полноэкранный режим: прячет строку состояния и ряды вкладок; повторное нажатие возвращает всё обратно.");
    html += row(btnIcon(DOWNLOAD_ICON_SVG), "Скачивает эту заметку файлом .md.");
    html += row(btnIcon(HOME_ICON_SVG), "Возвращает к списку заметок.");

    container.innerHTML =
      '<h3 class="common-tab-title">Форматирование заметок</h3>' +
      '<div class="task-info-body">' + html + '</div>' +
      '<div class="mdeditor-fab-row">' +
        '<button type="button" class="mdeditor-fab-btn" id="mdEditorInfoHomeBtn" title="Назад к заметке">' + HOME_ICON_SVG + '</button>' +
      '</div>';
    container.scrollTop = 0;
    applyReadingModeVisual(); // иконка декоративной кнопки режима чтения (.reading-mode-btn)
    var homeBtn = document.getElementById("mdEditorInfoHomeBtn");
    if(homeBtn) homeBtn.addEventListener("click", closeNoteInfoScreen);
  }

  function renderEditorScreen(container){
    fontSizePanelOpen = false; // экран перерисован заново — попап "+"/"-" каждый раз стартует закрытым
    container.innerHTML =
      '<div class="mdeditor-tab mdeditor-editor-tab">' +
        '<div class="mdeditor-title-row" id="mdEditorTitleRow">' +
          '<span class="mdeditor-title" id="mdEditorTitle" title="Нажмите, чтобы переименовать"></span>' +
          '<button type="button" class="mdeditor-delete-btn visible" id="mdEditorDeleteBtn" title="Удалить заметку">' + DELETE_ICON_SVG + '</button>' +
          '<button type="button" class="mdeditor-bookmark-btn visible" id="mdEditorBookmarkBtn" title="Закладка">' + BOOKMARK_ICON_SVG + '</button>' +
        '</div>' +
        '<div class="mdeditor-dates-row" id="mdEditorDatesRow"></div>' +
        '<div class="mdeditor-links-row" id="mdEditorLinksRow"></div>' +
        '<div class="mdeditor-status" id="mdEditorStatus"></div>' +
        '<div class="mdeditor-editor-host" id="mdEditorHost"></div>' +
        '<input type="file" id="mdEditorImageInput" style="display:none;">' +
        '<div class="mdeditor-fab-row fab-row-ext">' +
          '<button type="button" class="mdeditor-fab-btn" id="mdEditorInfoBtn" title="Как работает форматирование">' + INFO_ICON_SVG + '</button>' +
          '<button type="button" class="mdeditor-fab-btn" id="mdEditorDownloadBtn" title="Скачать .md">' + DOWNLOAD_ICON_SVG + '</button>' +
          '<button type="button" class="mdeditor-fab-btn mdeditor-fab-btn-text fmt-btn-bold" id="mdEditorFmtBoldBtn" title="Жирный">Ж</button>' +
          '<button type="button" class="mdeditor-fab-btn mdeditor-fab-btn-text fmt-btn-italic" id="mdEditorFmtItalicBtn" title="Курсив">К</button>' +
          '<button type="button" class="mdeditor-fab-btn mdeditor-fab-btn-text fmt-btn-underline" id="mdEditorFmtUnderlineBtn" title="Подчёркнутый">П</button>' +
          '<button type="button" class="mdeditor-fab-btn mdeditor-fab-btn-text fmt-btn-strike" id="mdEditorFmtStrikeBtn" title="Зачёркнутый">Ч</button>' +
          '<button type="button" class="mdeditor-fab-btn" id="mdEditorHighlightBtn" title="Выделить текст">' + HIGHLIGHT_ICON_SVG + '</button>' +
          '<span class="mdeditor-fontsize-wrap" id="mdEditorFontSizeWrap">' +
            '<div class="mdeditor-fontsize-popup" id="mdEditorFontSizePopup">' +
              '<button type="button" class="mdeditor-fab-btn hyphens-btn" id="mdEditorHyphensBtn" title="Переносы слов"></button>' +
            '</div>' +
            '<button type="button" class="mdeditor-fab-btn mdeditor-fab-btn-text" id="mdEditorFontSizeBtn" title="Размер шрифта">Аа</button>' +
          '</span>' +
          // Скрепка — «Добавить в заметку»: список раскрывается над кнопкой — «Файл» (картинка, видео, любой файл), «Голосовая запись», «Таймер» или «Задача»
          '<span class="item-filter-wrap"><div class="item-type-menu item-filter-menu" id="mdEditorPlusMenu" style="display:none;">' +
            '<button type="button" class="workbooks-run-btn" data-act="file">Файл</button>' +
            (window.TaskFiles && window.TaskFiles.canRecord() ? '<button type="button" class="workbooks-run-btn" data-act="voice">Голосовая запись</button>' : '') +
            '<button type="button" class="workbooks-run-btn" data-act="timer">Таймер</button>' +
            '<button type="button" class="workbooks-run-btn" data-act="task">Задача</button>' +
          '</div><button type="button" class="mdeditor-fab-btn" id="mdEditorImageBtn" title="Добавить в заметку: файл, голосовую запись, таймер или задачу">' + PAPERCLIP_ICON_SVG + '</button></span>' +
          '<button type="button" class="mdeditor-fab-btn" id="mdEditorQrBtn" title="QR-код заметки">' + QR_ICON_SVG + '</button>' +
          '<button type="button" class="mdeditor-fab-btn" id="mdEditorModeBtn" title="Переключить режим кода">' + (codeMode ? EYE_ICON_SVG : CODE_ICON_SVG) + '</button>' +
          // полноэкранный режим — сразу слева от «домика»
          '<button type="button" class="mdeditor-fab-btn fullscreen-mode-btn" id="mdEditorFullscreenBtn" title="Полноэкранный режим"></button>' +
          '<button type="button" class="mdeditor-fab-btn" id="mdEditorHomeBtn2" title="К списку заметок">' + HOME_ICON_SVG + '</button>' +
        '</div>' +
        // ползунок размера шрифта («Аа») — отдельный элемент рядом с рядом кнопок (ряд двигается свайпом, ползунок нет)
        '<div class="fontsize-bar" id="mdEditorFontSizeBar">' +
          '<span class="task-iconsize-dot task-iconsize-dot-s"></span>' +
          '<input type="range" class="fontsize-bar-range" id="mdEditorFontSizeRange" min="-6" max="12" step="1" value="0" aria-label="Размер шрифта">' +
          '<span class="task-iconsize-dot task-iconsize-dot-l"></span>' +
          '<span class="fontsize-bar-val" id="mdEditorFontSizeVal"></span>' +
        '</div>' +
        // плашка с QR-кодом заметки — отдельный элемент над рядом (ряд двигается свайпом, плашка стоит на месте)
        '<div class="mdeditor-qr-plaque" id="mdEditorQrPlaque"></div>' +
      '</div>';
    document.getElementById("mdEditorTitle").textContent = openFile.name;
    applyFontSize();

    // кнопка закладки в шапке — второй способ добавить/убрать заметку из
    // закладок (см. ТЗ пользователя), всегда видна (класс "visible" уже в
    // разметке выше), активность показана заливкой значка (см.
    // .mdeditor-bookmark-btn.active в components.css) — та же пиктограмма
    // и тот же переключатель toggleBookmarkNote, что и в общем списке/на
    // вкладке "Закладки".
    // Один делегированный обработчик клика по полю связей — переживает
    // любое количество перерисовок содержимого строки (см. renderLinksField
    // выше), в отличие от прежних addEventListener на каждый отдельный
    // .mdeditor-links-item, которые терялись при повторной перерисовке.
    var linksRow = document.getElementById("mdEditorLinksRow");
    if(linksRow){
      linksRow.addEventListener("click", function(ev){
        var item = ev.target.closest ? ev.target.closest(".mdeditor-links-item") : null;
        if(!item) return;
        handleLinkClick(item.getAttribute("data-name"));
      });
    }
    var editorBmBtn = document.getElementById("mdEditorBookmarkBtn");
    if(editorBmBtn){
      editorBmBtn.classList.toggle("active", bookmarkedNames.has(openFile.name.toLowerCase()));
      editorBmBtn.addEventListener("click", function(e){
        e.stopPropagation();
        toggleBookmarkNote(openFile.name);
      });
    }
    // Крестик удаления — второй способ удалить заметку (ТЗ пользователя от
    // 13.09), слева от закладки. Переиспользует тот же диалог
    // подтверждения и ту же deleteNoteEntry, что и крестик в общем списке
    // (см. confirmDeleteNote/deleteNoteEntry ниже) — второй параметр там
    // node, строка списка, которой здесь нет, передаём null: он и в списке
    // никак не используется внутри deleteNoteEntry. deleteNoteEntry сама
    // умеет закрыть редактор, если удаляемая заметка сейчас в нём открыта
    // (см. её начало).
    var editorDelBtn = document.getElementById("mdEditorDeleteBtn");
    if(editorDelBtn){
      editorDelBtn.addEventListener("click", function(e){
        e.stopPropagation();
        if(openFile) confirmDeleteNote(openFile, null);
      });
    }

    // "Аа" — левее скрепки (см. ТЗ пользователя от 31.08): клик открывает
    // над кнопкой две временные "+"/"-", повторный клик по "Аа" их
    // прячет — единственный способ закрыть попап (клик мимо НЕ закрывает
    // его, так и было заказано). "+"/"-" меняют fontSizeStep на одну
    // единицу (см. changeFontSizeStep выше) и сохраняются в IndexedDB, за
    // исходный размер (шаг 0) принят текущий стандартный (см.
    // FONT_SIZE_BASE_PX выше).
    // 14.10: вместо «+»/«−» — ползунок #mdEditorFontSizeBar (bindFontSizeBar выше), виден вместе с попапом.
    var mdFontPopupEl = document.getElementById("mdEditorFontSizePopup");
    var syncMdFontBar = bindFontSizeBar(mdFontPopupEl, document.getElementById("mdEditorFontSizeBar"), setFontSizeStep);
    document.getElementById("mdEditorFontSizeBtn").addEventListener("click", function(){
      fontSizePanelOpen = !fontSizePanelOpen;
      if(mdFontPopupEl) mdFontPopupEl.classList.toggle("open", fontSizePanelOpen);
      syncMdFontBar();
    });

    // «Ж»/«К»/«П»/«Ч» — форматирование выделенного текста, четыре отдельные
    // кнопки в ряду левее текстовыделителя (ТЗ пользователя от 30.09; раньше —
    // одна «Ж» с попапом): один клик сразу оборачивает выделение. mousedown с
    // preventDefault не обязателен (CodeMirror не теряет выделение при уходе
    // фокуса), но держит курсор/скролл редактора на месте.
    function bindFormatBtn(id, prefix, suffix){
      var btn = document.getElementById(id);
      if(!btn) return;
      btn.addEventListener("mousedown", function(e){ e.preventDefault(); });
      btn.addEventListener("click", function(){
        wrapCmSelection(prefix, suffix);
      });
    }
    bindFormatBtn("mdEditorFmtBoldBtn", "**", "**");
    bindFormatBtn("mdEditorFmtItalicBtn", "*", "*");
    bindFormatBtn("mdEditorFmtUnderlineBtn", "++", "++");
    bindFormatBtn("mdEditorFmtStrikeBtn", "~~", "~~");

    // "Маркер" — отдельная кнопка на самой панели (рядом с Ж/К/П/Ч), тот же
    // внешний вид, что у кнопки "Выделить текст" в книжном ридере (см.
    // HIGHLIGHT_ICON_SVG выше). В отличие от ридера книг кнопка не
    // "взводится" — сначала выделяешь текст в редакторе, потом жмёшь кнопку,
    // и она сразу оборачивает выделение в "==...==" (та же механика
    // выделения, что и у Ж/К/П/Ч, см. wrapCmSelection/bindFormatBtn выше).
    // mousedown с preventDefault — чтобы клик по кнопке не сбрасывал
    // выделение в CodeMirror до срабатывания click.
    var highlightBtn = document.getElementById("mdEditorHighlightBtn");
    if(highlightBtn){
      highlightBtn.addEventListener("mousedown", function(e){ e.preventDefault(); });
      highlightBtn.addEventListener("click", function(){ wrapCmSelection("==", "=="); });
    }

    // "скрепка" — правее "Аа", левее переключателя кода (см. ТЗ
    // пользователя от 31.08), в том же стиле .mdeditor-fab-btn, что и
    // остальные кнопки ряда. Вставляет картинку, выбранную через системный
    // диалог выбора файла, в место курсора — сама картинка при этом
    // копируется В КОРЕНЬ папки images/ в OPFS (без принудительной
    // подпапки) через insertImageAtCursor ниже. ensureImagesReady на
    // практике почти всегда уже готов мгновенно (handle получен ещё при
    // старте модуля, см. initImagesStorage) — здесь просто подстраховка на
    // случай самого первого клика до его завершения.
    // Скрепка — выпадающий список «Добавить в заметку»: «Файл» (системный выбор: картинка, видео или любой файл) и «Таймер».
    // «Таймер» не выбирается из существующих: окно создаёт новый, запись `{{timer:…}}` ложится в текст заметки на место курсора
    // (тем же способом, что и картинка: placeImageLink). ensureImagesReady на практике почти всегда уже готов мгновенно
    // (handle получен ещё при старте модуля, см. initImagesStorage) — здесь просто подстраховка на случай самого первого клика.
    function pickNoteFile(){
      rememberImageInsertTarget(); // до диалога: пока он открыт, редактор будет уничтожен паузой приложения
      ensureImagesReady().then(function(ok){
        if(!ok){
          setStatus("Не удалось получить доступ к хранилищу изображений в этом браузере.", true);
          return;
        }
        var input = document.getElementById("mdEditorImageInput");
        if(input) input.click();
      });
    }
    var plusBtn = document.getElementById("mdEditorImageBtn"), plusMenu = document.getElementById("mdEditorPlusMenu");
    if(plusBtn && plusMenu){
      plusBtn.addEventListener("mousedown", function(e){ e.preventDefault(); });
      plusBtn.addEventListener("click", function(){
        plusMenu.style.display = plusMenu.style.display === "flex" ? "none" : "flex";
      });
      plusMenu.addEventListener("click", function(e){
        var b = e.target.closest ? e.target.closest("button[data-act]") : null;
        if(!b) return;
        plusMenu.style.display = "none";
        var act = b.getAttribute("data-act");
        if(act === "timer") addNoteTimerAtCursor();
        else if(act === "file") pickNoteFile();
        else if(act === "voice") addNoteVoiceAtCursor();
        else if(act === "task") addNoteTaskAtCursor();
      });
      if(!plusMenuBound){
        plusMenuBound = true; // один слушатель на документ: экран перерисовывается часто
        document.addEventListener("pointerdown", function(e){
          var m = document.getElementById("mdEditorPlusMenu");
          if(!m || m.style.display !== "flex") return;
          var t = e.target;
          if(t && t.closest && t.closest(".item-filter-wrap")) return;
          m.style.display = "none";
        }, true);
      }
    }

    document.getElementById("mdEditorImageInput").addEventListener("change", function(){
      var input = document.getElementById("mdEditorImageInput");
      var file = input.files && input.files[0];
      input.value = ""; // разрешаем выбрать тот же файл ещё раз
      if(!file) return;
      // не картинка (видео, архив, документ…) — вложение-файл: taskfiles.js, запись «⟦id|имя⟧»
      if(window.TaskFiles && !window.TaskFiles.isImageFile(file)) insertFileAtCursor(file);
      else insertImageAtCursor(file);
    });

    document.getElementById("mdEditorDownloadBtn").addEventListener("click", downloadSingleNote);
    document.getElementById("mdEditorQrBtn").addEventListener("click", toggleNoteQr);
    document.getElementById("mdEditorQrPlaque").addEventListener("click", hideNoteQr); // тап по плашке — спрятать

    // Кнопка «i» — экран-инструкция по форматированию (ТЗ пользователя от
    // 20.09), тем же приёмом, что «i» на вкладках задач (renderTaskInfoScreen
    // в my.js): подменяет содержимое вкладки, внизу один «домик» — назад к
    // заметке. mousedown с preventDefault — как у остальных кнопок ряда, чтобы
    // не забирать фокус/выделение у CodeMirror до самого клика.
    var infoBtn = document.getElementById("mdEditorInfoBtn");
    if(infoBtn){
      infoBtn.addEventListener("mousedown", function(e){ e.preventDefault(); });
      infoBtn.addEventListener("click", openNoteInfoScreen);
    }

    var fullscreenBtnE = document.getElementById("mdEditorFullscreenBtn");
    if(fullscreenBtnE){
      fullscreenBtnE.addEventListener("mousedown", function(e){ e.preventDefault(); });
      bindTapOrHold(fullscreenBtnE, handleFullscreenBtnTap, function(){});
    }
    applyReadingModeVisual();


    document.getElementById("mdEditorHomeBtn2").addEventListener("click", function(){
      var prevScreen = screen, prevDirNode = currentDirNode, prevOpenFile = openFile;
      pushMdNav(function(){
        flushAutosaveNow();
        destroyEditor();
        openFile = prevOpenFile;
        currentDirNode = prevDirNode;
        screen = prevScreen;
        fixDeadOpenFile();
        render();
        persistListScreenIfList(); // вернулись «назад» к списку — после перезапуска откроется список, а не последняя заметка
      });
      goHome();
    });
    document.getElementById("mdEditorModeBtn").addEventListener("click", function(){
      setCodeMode(!codeMode);
      var btn = document.getElementById("mdEditorModeBtn");
      if(btn) btn.innerHTML = codeMode ? EYE_ICON_SVG : CODE_ICON_SVG;
      // поле связей не показывается в режиме "с кодом" (см. ТЗ
      // пользователя от 31.08) — сама разметка/список уже посчитаны,
      // тут только скрыть/показать строку, без пересчёта.
      applyLinksFieldVisibility();
    });
    document.getElementById("mdEditorTitle").addEventListener("click", startRename);

    mountEditor();
    applyLinksFieldVisibility();
    refreshLinksField();
    refreshDatesField();
  }

  // Поле дат над заметкой (#mdEditorDatesRow, см. renderEditorScreen выше)
  // — просто две даты через " · ", без подписей, по центру (ТЗ
  // пользователя от 04.09): дата создания слева, редактирования справа,
  // совпадают, если заметку ни разу не редактировали. Источник — метаданные
  // из текста заметки, либо виртуальная "давность 6 месяцев" для старых
  // заметок без метаданных (см. getNoteDatesRu выше).
  function refreshDatesField(){
    var row = document.getElementById("mdEditorDatesRow");
    if(!row || !openFile) return;
    var dates = getNoteDatesRu(openFile.text);
    row.textContent = dates.created + " · " + dates.updated;
  }


  // ---- синхронизация записей карточек (вкладка 9, itemcards.js; ТЗ карточек 12.4, вариант А) ----
  // Хранилище для itemcards.js остаётся localStorage (быстрое синхронное чтение); здесь — зеркало в notesMap,
  // которое движок заметок шифрует, отправляет и принимает так же, как заметки (last-write-wins, тумбстоуны).
  var cardMetaPulledOk = false;   // с момента запуска (или смены аккаунта) облако заметок успешно прочитано целиком
  var cardMetaListener = null;
  var cardMetaExtraListeners = []; // дополнительные слушатели (вкладки-сайты «Интернет», usertabs.js): слот cardMetaListener занят itemcards.js
  var cardMetaNotifyTimer = null;
  function cardMetaRecId(cardId){ return "cm" + cardId; }
  function scheduleCardMetaNotify(){
    if(!cardMetaListener && !cardMetaExtraListeners.length) return;
    if(cardMetaNotifyTimer) clearTimeout(cardMetaNotifyTimer);
    cardMetaNotifyTimer = setTimeout(function(){
      cardMetaNotifyTimer = null;
      if(cardMetaListener){ try{ cardMetaListener(); }catch(e){} }
      cardMetaExtraListeners.slice().forEach(function(fn){ try{ fn(); }catch(e){} });
    }, 300);
  }
  function setCardMetaListener(fn){ cardMetaListener = typeof fn === "function" ? fn : null; }
  function addCardMetaListener(fn){
    if(typeof fn === "function" && cardMetaExtraListeners.indexOf(fn) === -1) cardMetaExtraListeners.push(fn);
  }
  // ready — заметки загружены и настроена синхронизация (без неё зеркало не ведём: dirty-флаги движка живут только
  // в памяти, запись «в никуда» потом не догнать); pulled — облако уже прочитано целиком (можно считать «удалена на другом устройстве»).
  function cardMetaStatus(){
    return { ready: !!(notesReady && getSyncId()), pulled: cardMetaPulledOk };
  }
  function cardMetaPull(){
    if(!notesReady || !getSyncId()) return Promise.resolve(false);
    return binding.syncNow().then(function(result){
      var ok = !!(result && result.pull && !result.pull.hadFetchError);
      if(ok) cardMetaPulledOk = true;
      return ok;
    }, function(){ return false; });
  }
  // [{...запись карточки}] по всем живым записям карточек; битый JSON пропускается
  function cardMetaAll(){
    var out = [];
    notesMap.forEach(function(rec){
      if(!rec || rec.deleted || !isCardMetaRec(rec) || !rec.text) return;
      try{
        var c = JSON.parse(rec.text);
        if(c && typeof c === "object" && typeof c.id === "string") out.push(c);
      }catch(e){}
    });
    return out;
  }
  function cardMetaSave(card){
    if(!card || typeof card.id !== "string" || !notesReady) return false;
    var text = JSON.stringify(card);
    var id = cardMetaRecId(card.id);
    var cur = notesMap.get(id);
    if(cur && !cur.deleted && cur.text === text) return true; // без изменений — лишний push не нужен
    binding.save(id, { name: "card:" + card.id, path: CARD_META_PATH, text: text });
    return true;
  }
  function cardMetaRemove(cardId){
    var id = cardMetaRecId(cardId);
    var cur = notesMap.get(id);
    if(!cur || cur.deleted) return;
    binding.remove(id);
  }

  // ---- заметка с датой (карточка «Заметка с датой», itemcards.js) ----
  // Обычная заметка блокнота (не скрытая заметка карточки): имя — сегодняшняя дата, путь — папка `notes` в корне. Папки как
  // отдельной сущности нет (дерево строится из путей заметок), поэтому «создать папку» = положить заметку по этому пути.
  // Если в корне уже есть папка notes (в любом регистре) — берём её написание, чтобы не плодить «Notes» и «notes».
  var DATED_NOTE_FOLDER = "notes";
  function datedNoteFolderName(){
    var found = null;
    notesMap.forEach(function(rec){
      if(found || !rec || rec.deleted || !rec.name || isCardMetaRec(rec)) return;
      var first = String(rec.path || "").split("/")[0];
      if(first && first.toLowerCase() === DATED_NOTE_FOLDER) found = first;
    });
    return found || DATED_NOTE_FOLDER;
  }
  // true — заметка создана и открыта; false — заметки ещё не загружены (вызывающий повторит позже)
  // dayTs — начало нужного дня (мс); без него — сегодня. Вход снаружи (календарь, карточка «Мой дневник»): переход на вкладку заметок уже шаг «назад».
  function createDatedNote(dayTs){
    if(!notesReady) return false;
    // автовозврат к последней заметке успел положить свой шаг ровно перед этим открытием — он лишний («назад» вёл бы в список заметок)
    if(resumeNavFn && window.AppNav && window.AppNav.top && window.AppNav.top() === resumeNavFn) resumeNavFn.__navSkip = true;
    resumeNavFn = null;
    var base = (typeof dayTs === "number" && isFinite(dayTs) && dayTs > 0) ? formatDateRu(new Date(dayTs)) : todayRu();
    // заметка на сегодня уже есть (имена уникальны по всему блокноту) — открываем её, новую не создаём
    var existingId = nameIndex.get(base.toLowerCase());
    var existing = existingId ? notesMap.get(existingId) : null;
    if(existing && !existing.deleted && !isCardMetaRec(existing)){
      activeMdTab = "editor";
      openNoteByIdExternally(existingId);
      return true;
    }
    var name = base, n = 2;
    while(isNoteNameTaken(name)){ name = base + " (" + n + ")"; n++; }
    var folder = datedNoteFolderName();
    var rec = createNoteRecord(name, folder);
    recordNoteCreated(name, rec && rec.id);
    recordNoteOpened(name);
    rebuildTree();
    activeMdTab = "editor";
    // «назад» из заметки ведёт в список этой папки (там заметка и лежит)
    var folderNode = findNodeByPath(rootTree, [folder]);
    if(folderNode) currentDirNode = folderNode;
    var prevScreen = screen, prevDirNode = currentDirNode, prevOpenFile = openFile;
    var prevScrollTop = null;
    if(prevScreen === "list"){
      var scrollHost = document.getElementById("settingsTabContent");
      if(scrollHost) prevScrollTop = scrollHost.scrollTop;
    }
    // вход снаружи (календарь, карточка «Мой дневник»): переход на вкладку заметок уже шаг «назад» — второго (в список) не добавляем, как в openNoteByIdExternally
    suppressNextNavPush = true;
    pushMdNav(function(){
      flushAutosaveNow();
      dropEmptyOpenNote();
      binding.pushNow({keepalive:true});
      destroyEditor();
      openFile = prevOpenFile;
      currentDirNode = prevDirNode;
      screen = prevScreen;
      fixDeadOpenFile();
      render();
      persistListScreenIfList(); // вернулись «назад» к списку — после перезапуска откроется список, а не последняя заметка
      if(prevScrollTop !== null){
        var restoredScrollHost = document.getElementById("settingsTabContent");
        if(restoredScrollHost) restoredScrollHost.scrollTop = prevScrollTop;
      }
    });
    flushAutosaveNow();
    binding.pushNow({keepalive:true});
    destroyEditor();
    openFile = { id: rec.id, name: rec.name, path: rec.path, text: rec.text, dirty: false };
    screen = "editor";
    render();
    // как в openNoteById: иначе «последней открытой» остаётся вчерашняя заметка и при запуске модуля она открывается поверх новой
    persistDocStateNow({ screen: "editor", id: rec.id, name: rec.name, cursorPos: 0, scrollPercent: null });
    return true;
  }
  // ---- комментарий дня «Карты дней года» = заметка этого дня ----
  // Комментарий к дню хранится в обычной заметке блокнота: имя — дата дня `дд.мм.гггг` (как у «Заметки с датой»), путь — папка
  // `notes` в корне. Заметка есть — комментарий есть, заметку удалили — комментария нет. Текст комментария = тело заметки без
  // служебной строки %%meta…%%. Свои «Новые заметки» в активность дня такая заметка не пишет (recordNoteCreated не зовётся):
  // иначе она дублировала бы сам комментарий в карточке дня.
  function dayNoteName(dayTs){ return formatDateRu(new Date(Number(dayTs))); }
  function noteBodyOnly(text){
    var m = META_LINE_RE.exec(text || "");
    return m ? String(text).slice(m[0].length) : String(text || "");
  }
  function dayNoteRec(dayTs){
    if(!notesReady) return null;
    var id = nameIndex.get(dayNoteName(dayTs).toLowerCase());
    var rec = id ? notesMap.get(id) : null;
    return (rec && !rec.deleted && rec.name && !isCardMetaRec(rec)) ? rec : null;
  }
  // текст комментария дня; "" — заметки нет или она пустая; null — заметки ещё не загружены (судить рано)
  function getDayNote(dayTs){
    if(!notesReady) return null;
    var rec = dayNoteRec(dayTs);
    return rec ? noteBodyOnly(rec.text).trim() : "";
  }
  function getDayNoteId(dayTs){
    var rec = dayNoteRec(dayTs);
    return rec ? rec.id : null;
  }
  // заменить тело заметки, оставив строку метаданных (дата правки — сегодня); открытую сейчас заметку обновляет и в редакторе
  function replaceNoteBody(rec, body){
    var m = META_LINE_RE.exec(rec.text || "");
    var head = "";
    if(m) head = (m[2] === todayRu()) ? m[0] : buildMetaLine(m[1], todayRu(), m[3] || null);
    var newText = head + body;
    editNoteRecordText(rec.id, newText);
    if(openFile && openFile.id === rec.id){
      openFile.text = newText;
      if(cmView) cmView.dispatch({ changes: { from: 0, to: cmView.state.doc.length, insert: newText } });
    }
  }
  // записать комментарий дня; пустой текст удаляет заметку дня. false — заметки ещё не загружены (вызывающий пишет по-старому).
  function setDayNote(dayTs, text){
    if(!notesReady) return false;
    var body = String(text || "").trim();
    var rec = dayNoteRec(dayTs);
    if(!body){
      // заметка открыта в редакторе — не вырываем её из-под курсора, только очищаем тело
      if(rec){
        if(openFile && openFile.id === rec.id) replaceNoteBody(rec, "");
        else { deleteNoteRecord(rec.id, true); rebuildTree(); }
      }
      return true;
    }
    if(rec){
      if(noteBodyOnly(rec.text).trim() !== body) replaceNoteBody(rec, body);
      return true;
    }
    createNoteRecord(dayNoteName(dayTs), datedNoteFolderName(), body);
    rebuildTree();
    return true;
  }
  // перенос старого комментария (state «hournote:») в заметку дня: заметки нет — создаётся; есть и в ней уже этот текст — ничего;
  // есть с другим текстом — старый комментарий дописывается в конец, ничего не теряется. false — заметки ещё не загружены.
  function importDayNote(dayTs, text){
    if(!notesReady) return false;
    var body = String(text || "").trim();
    if(!body) return true;
    var rec = dayNoteRec(dayTs);
    if(!rec) return setDayNote(dayTs, body);
    if(noteBodyOnly(rec.text).indexOf(body) !== -1) return true;
    return appendTextToNoteId(rec.id, body);
  }
  // { начало дня (мс): полный текст } по всем заметкам с именем-датой — для экспорта
  function getDayNotesByDay(){
    var out = {};
    if(!notesReady) return out;
    notesMap.forEach(function(rec){
      if(!rec || rec.deleted || !rec.name || isCardMetaRec(rec)) return;
      var m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(rec.name);
      if(!m) return;
      var d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
      if(d.getDate() !== Number(m[1])) return; // 31.02.… и подобное — не дата
      var body = noteBodyOnly(rec.text).trim();
      if(body) out[d.getTime()] = body;
    });
    return out;
  }
  // Перенос заметок-дат («Мой дневник») в записи «Что произошло»: take(начало дня, текст, id, keep) сохраняет запись и возвращает true,
  // если она точно сохранена. keep — в заметке есть вложения или задачи: её не удаляем, чтобы не потерять картинки, файлы и задачи.
  function moveDayNotes(take){
    if(!notesReady) return false;
    var drop = [];
    notesMap.forEach(function(rec, id){
      if(!rec || rec.deleted || !rec.name || isCardMetaRec(rec) || (openFile && openFile.id === id)) return;
      var m = /^(\d{2})\.(\d{2})\.(\d{4})(?: \(\d+\))?$/.exec(rec.name);
      if(!m) return;
      var d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
      if(d.getDate() !== Number(m[1])) return;
      var body = noteBodyOnly(rec.text).trim();
      if(!body) return;
      var keep = /!?\[\[|!\[|\]\(|^\s*[-*] \[.\]/m.test(body);
      if(take(d.getTime(), body, id, keep) && !keep) drop.push(id);
    });
    drop.forEach(function(id){ deleteNoteRecord(id, false); });
    if(drop.length) rebuildTree();
    return true;
  }
  // дни с написанной заметкой: {начало дня (мс): id заметки}; пустые заметки не считаются; null — заметки ещё не загружены
  function getDayNoteIdsByDay(){
    if(!notesReady) return null;
    var out = {};
    notesMap.forEach(function(rec){
      if(!rec || rec.deleted || !rec.name || isCardMetaRec(rec)) return;
      var m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(rec.name);
      if(!m) return;
      var d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
      if(d.getDate() !== Number(m[1])) return; // 31.02.… и подобное — не дата
      if(noteBodyOnly(rec.text).trim()) out[d.getTime()] = rec.id;
    });
    return out;
  }
  // ---- QR-код заметки (кнопка `mdEditorQrBtn` в нижнем ряду редактора) ----
  // QR любой заметки — `lt://v1/note/<id заметки>` (разбор — cardscan.js, открытие — itemcards.js через `openNoteByQr`).
  // Отдельной записи «у заметки есть QR» нет: заметка «имеет код», когда лежит в папке QR_NOTES_FOLDER (в корне или глубже).
  // Первое нажатие кнопки переносит её туда; папку создавать отдельно не нужно (папок как сущностей нет — это префикс пути заметок),
  // а признак ездит между устройствами вместе с путём заметки.
  var QR_NOTES_FOLDER = "cards-notes";
  var NOTE_QR_PREFIX = "lt://v1/note/";
  function noteQrText(id){ return NOTE_QR_PREFIX + id; }
  // если в корне уже есть такая папка (в любом регистре) — берём её написание, чтобы не плодить «Cards-notes» и «cards-notes»
  function qrFolderName(){
    var found = null;
    notesMap.forEach(function(rec){
      if(found || !rec || rec.deleted || !rec.name || isCardMetaRec(rec)) return;
      var first = String(rec.path || "").split("/")[0];
      if(first && first.toLowerCase() === QR_NOTES_FOLDER) found = first;
    });
    return found || QR_NOTES_FOLDER;
  }
  function noteHasQr(rec){
    return !!rec && String(rec.path || "").split("/")[0].toLowerCase() === QR_NOTES_FOLDER;
  }
  // перенос записи в папку QR-заметок (текст берётся из notesMap — вызывающий сначала сбрасывает автосохранение)
  function moveNoteToQrFolder(id){
    var rec = notesMap.get(id);
    if(!rec || rec.deleted) return false;
    if(noteHasQr(rec)) return true;
    binding.save(id, { name: rec.name, path: qrFolderName(), text: rec.text });
    return true;
  }
  // Заметки прежних скрытых карточек (путь LEGACY_CARD_NOTES_PATH) становятся обычными заметками в папке QR-заметок.
  function migrateLegacyCardNotes(){
    if(!notesReady) return;
    var ids = [];
    notesMap.forEach(function(rec, id){
      if(rec && !rec.deleted && rec.path === LEGACY_CARD_NOTES_PATH) ids.push(id);
    });
    if(!ids.length) return;
    var folder = qrFolderName();
    ids.forEach(function(id){
      var rec = notesMap.get(id);
      if(rec) binding.save(id, { name: rec.name, path: folder, text: rec.text });
    });
    rebuildTree();
    if(openFile && notesMap.get(openFile.id)) openFile.path = notesMap.get(openFile.id).path;
  }
  // Открыть заметку по скану её QR (itemcards.js). true — открыта; false — заметки ещё не загружены или такой нет на устройстве.
  function openNoteByQr(id){
    if(!notesReady) return false;
    var rec = notesMap.get(id);
    if(!rec || rec.deleted || isCardMetaRec(rec)) return false;
    activeMdTab = "editor";
    openNoteByIdExternally(id);
    return true;
  }
  function hideNoteQr(){
    var plaque = document.getElementById("mdEditorQrPlaque");
    if(!plaque) return;
    plaque.classList.remove("open");
    plaque.innerHTML = "";
    plaque.style.width = "";
    plaque.style.height = "";
  }
  // Плашка: квадрат шириной с окно заметки (минус отступы по краям), стоит над рядом кнопок на расстоянии --fab-gap; на низком
  // экране ограничена высотой окна. Фон светлый независимо от темы — иначе код не читается.
  function showNoteQr(plaque, id){
    plaque.innerHTML = "";
    plaque.classList.add("open");
    plaque.style.width = "";
    plaque.style.height = "";
    var parent = plaque.offsetParent || plaque.parentNode;
    var side = plaque.clientWidth;
    var bottom = parseFloat(window.getComputedStyle(plaque).bottom) || 0;
    var room = (parent && parent.clientHeight ? parent.clientHeight : 0) - bottom - 7;
    if(room > 60 && room < side) side = Math.floor(room);
    side = Math.max(120, side);
    plaque.style.width = side + "px";
    plaque.style.height = side + "px";
    var inner = Math.max(80, side - 24); // 12px подложки с каждой стороны
    loadQrLib().then(function(){
      if(!plaque.classList.contains("open")) return;
      try{ new window.QRCode(plaque, { text: noteQrText(id), width: inner, height: inner, colorDark: "#000000", colorLight: "#ffffff" }); }
      catch(e){ plaque.textContent = "QR недоступен"; }
    }).catch(function(){ plaque.textContent = "QR недоступен"; });
  }
  function toggleNoteQr(){
    var plaque = document.getElementById("mdEditorQrPlaque");
    if(!plaque || !openFile) return;
    if(plaque.classList.contains("open")){ hideNoteQr(); return; }
    if(!/^[A-Za-z0-9]{4,32}$/.test(String(openFile.id))){ setStatus("Для этой заметки QR-код недоступен.", true); return; } // сканер и оболочка принимают только такие id
    flushAutosaveNow(); // перенос пишет текст из notesMap — правки из редактора должны попасть туда раньше
    if(!noteHasQr(notesMap.get(openFile.id)) && moveNoteToQrFolder(openFile.id)){
      var moved = notesMap.get(openFile.id);
      if(moved) openFile.path = moved.path;
      rebuildTree();
    }
    showNoteQr(plaque, openFile.id);
  }

  // ---- пустые заметки не сохраняются ----
  // При уходе из заметки (назад, «домик», другая вкладка) заметка без единого знака текста удаляется сама. Строка метаданных
  // `%%meta:…%%` (даты создания/правки/открытия) за текст не считается. Текстом считаются буквы любых алфавитов, цифры, иероглифы,
  // эмодзи и любые другие знаки вне латиницы/кириллицы-пунктуации; пробелы, переводы строк, ASCII-знаки препинания и разметка
  // (`#`, `-`, `*`, `>`…) — нет. Скрытые заметки-карточки не трогаются.
  function noteTextHasContent(text){
    var body = noteBodyOnly(text);
    for(var i = 0; i < body.length; i++){
      var ch = body.charAt(i), code = body.charCodeAt(i);
      if(ch.toLowerCase() !== ch.toUpperCase()) return true;      // буква (латиница, кириллица, греческий…)
      if(code >= 48 && code <= 57) return true;                    // цифра
      if(code >= 0x0370 && !(code >= 0x2000 && code <= 0x2BFF) && !(code >= 0x3000 && code <= 0x303F) && !(code >= 0xFE00 && code <= 0xFE0F) && !(code >= 0xFF00 && code <= 0xFF0F) && code !== 0xFEFF) return true; // нерегистровые письменности, эмодзи
    }
    return false;
  }
  function noteAlive(id){ var r = notesMap.get(id); return !!r && !r.deleted; }
  // true — открытая заметка была пустой и удалена (openFile обнулён). Вызывать после flushAutosaveNow и до destroyEditor.
  function dropEmptyOpenNote(){
    if(!openFile || screen !== "editor") return false;
    var rec = notesMap.get(openFile.id);
    if(!rec || rec.deleted || isCardMetaRec(rec)) return false;
    var text = cmView ? cmView.state.doc.toString() : (rec.text || "");
    if(noteTextHasContent(text)) return false;
    if(saveTimer){ clearTimeout(saveTimer); saveTimer = null; }
    deleteNoteRecord(openFile.id, true);
    openFile = null;
    return true;
  }
  // после возврата «назад» к заметке, которую успели удалить как пустую: вместо неё — список
  function fixDeadOpenFile(){
    if(openFile && !noteAlive(openFile.id)){ openFile = null; if(screen === "editor") screen = "list"; }
  }

  function goHome(){
    flushAutosaveNow();
    dropEmptyOpenNote();
    binding.pushNow({keepalive:true});
    destroyEditor();
    openFile = null;
    currentDirNode = rootTree;
    screen = "list";
    render();
    persistDocStateNow({ screen: "list", id: null, name: null, cursorPos: 0, scrollPercent: null });
  }

  // Жест/кнопка "назад" внутри "Моих заметок" теперь не обрабатывается
  // отдельной функцией — каждый шаг навигации (открытие/закрытие заметки,
  // переход в папку/из папки, начало переименования) сам регистрирует
  // свою отмену в общем стеке навигации в момент перехода (см. pushMdNav
  // выше и window.AppNav в my.js), так что "назад" срабатывает
  // единообразно со всем остальным приложением.

  // ---- переименование через шапку (замена заголовка на поле ввода) ----
  function startRename(){
    if(renaming || !openFile) return;
    renaming = true;
    pushMdNav(function(){ renaming = false; render(); });
    var row = document.getElementById("mdEditorTitleRow");
    var titleEl = document.getElementById("mdEditorTitle");
    if(!row || !titleEl) return;
    var input = document.createElement("input");
    input.type = "text";
    input.className = "mdeditor-title-input";
    input.value = openFile.name;
    var okBtn = document.createElement("button");
    okBtn.type = "button"; okBtn.className = "mdeditor-title-confirm"; okBtn.title = "Сохранить имя"; okBtn.innerHTML = "&#10003;";
    var cancelBtn = document.createElement("button");
    cancelBtn.type = "button"; cancelBtn.className = "mdeditor-title-cancel"; cancelBtn.title = "Отмена"; cancelBtn.innerHTML = "&times;";

    // На время редактирования заголовка крестик удаления и пиктограмма
    // закладки временно скрываются — иначе появляющаяся галочка
    // сохранения оказывается под кнопкой удаления (ТЗ пользователя
    // от 15.09). Возврат к обычному виду — через render() внутри finish()
    // ниже, который перерисовывает всю шапку заново.
    var delBtn = document.getElementById("mdEditorDeleteBtn");
    var bmBtn = document.getElementById("mdEditorBookmarkBtn");
    if(delBtn) delBtn.style.display = "none";
    if(bmBtn) bmBtn.style.display = "none";

    row.replaceChild(input, titleEl);
    row.appendChild(okBtn);
    row.appendChild(cancelBtn);
    input.focus();
    input.select();

    function finish(commit){
      renaming = false;
      if(commit) commitRename(input.value);
      else render();
    }
    okBtn.addEventListener("click", function(){ finish(true); });
    cancelBtn.addEventListener("click", function(){ finish(false); });
    // mousedown с preventDefault ДО click — иначе на телефоне первый тап по
    // кнопке сначала уводит фокус с поля ввода (закрывается виртуальная
    // клавиатура), из-за чего разметка сдвигается ДО того, как успевает
    // сработать сам клик — палец в этот момент уже промахивается мимо
    // сдвинувшейся кнопки, и клик пропадает: приходилось нажимать "птичку"
    // второй раз, уже когда клавиатура закрыта и всё устоялось (ТЗ
    // пользователя от 31.08). preventDefault на mousedown не даёт полю
    // потерять фокус раньше времени, поэтому сдвига до клика не происходит.
    okBtn.addEventListener("mousedown", function(ev){ ev.preventDefault(); });
    cancelBtn.addEventListener("mousedown", function(ev){ ev.preventDefault(); });
    input.addEventListener("keydown", function(ev){
      if(ev.key === "Enter"){ ev.preventDefault(); finish(true); }
      else if(ev.key === "Escape"){ ev.preventDefault(); finish(false); }
    });
  }

  function commitRename(newNameRaw){
    var newName = (newNameRaw || "").trim();
    if(!newName || newName === openFile.name){ render(); return; }
    if(isNoteNameTaken(newName, openFile.id)){
      setStatusAndRerenderTitle("Заметка с таким именем уже есть.", true);
      return;
    }
    var oldName = openFile.name;
    renameNoteRecord(openFile.id, newName);
    openFile.name = newName;
    if(bookmarkedNames.has(oldName.toLowerCase())){
      bookmarkedNames.delete(oldName.toLowerCase());
      bookmarkedNames.add(newName.toLowerCase());
      setSyncedBookmark(oldName.toLowerCase(), false);
      setSyncedBookmark(newName.toLowerCase(), true);
    }
    propagateRenameInMemory(oldName, newName);
    rebuildTree();
    setStatusAndRerenderTitle("Переименовано.", false);
    render();
  }

  function setStatusAndRerenderTitle(msg, isError){
    setStatus(msg, isError);
  }

  // ---------------------------------------------------------------------
  // Открытие заметки — id вместо fileHandle/dirHandle (раздел 2 ТЗ). Закрытие
  // ПРЕДЫДУЩЕЙ открытой заметки шлёт её в облако немедленно (раздел 4.1 ТЗ:
  // "при закрытии открытой заметки"), не дожидаясь debounce.
  // ---------------------------------------------------------------------
  // searchHighlightWords/searchHighlightForNoteId (ТЗ пользователя от
  // 08.09, вкладка "Поиск" в search.js) — необязательный 4-й параметр
  // openNoteById: список слов (уже разбитых/приведённых к нижнему
  // регистру запроса), найденных при поиске по заметкам. Запоминаются
  // здесь и используются один раз при следующем mountEditor() ниже, чтобы
  // декоративно подсветить бледно-сиреневым все их вхождения в открытом
  // документе (без влияния на форматирование/функции, см. ТЗ) — само
  // выделение живёт, пока эта конкретная заметка открыта, и не
  // пересчитывается заново при обычном открытии той же заметки не из
  // поиска (highlightWords тогда просто не передан/пуст).
  var searchHighlightWords = [];
  var searchHighlightForNoteId = null;
  function openNoteById(id, restorePos, scrollPercent, highlightWords){
    noteInfoOpen = false; // открывается заметка — экран «i» (если был) закрыт
    var rec = notesMap.get(id);
    if(!rec || rec.deleted){
      setStatus("Заметка не найдена.", true);
      return;
    }
    searchHighlightWords = (highlightWords && highlightWords.length) ? highlightWords : [];
    searchHighlightForNoteId = searchHighlightWords.length ? id : null;
    var prevScreen = screen, prevDirNode = currentDirNode, prevOpenFile = openFile;
    var prevScrollTop = null;
    if(prevScreen === "list"){
      var scrollHost = document.getElementById("settingsTabContent");
      if(scrollHost) prevScrollTop = scrollHost.scrollTop;
    }
    pushMdNav(function(){
      flushAutosaveNow();
      dropEmptyOpenNote();
      binding.pushNow({keepalive:true});
      destroyEditor();
      openFile = prevOpenFile;
      currentDirNode = prevDirNode;
      screen = prevScreen;
      fixDeadOpenFile();
      render();
      persistListScreenIfList(); // вернулись «назад» к списку — после перезапуска откроется список, а не последняя заметка
      if(prevScrollTop !== null){
        var restoredScrollHost = document.getElementById("settingsTabContent");
        if(restoredScrollHost) restoredScrollHost.scrollTop = prevScrollTop;
      }
    });
    flushAutosaveNow();
    binding.pushNow({keepalive:true});
    destroyEditor();
    var pos = typeof restorePos === "number" ? Math.max(0, Math.min(restorePos, rec.text.length)) : 0;
    var pct = typeof scrollPercent === "number" ? Math.max(0, Math.min(1, scrollPercent)) : null;
    openFile = { id: id, name: rec.name, path: rec.path, text: rec.text, dirty: false, cursorPos: pos, scrollPercent: pct };
    screen = "editor";
    recordNoteOpened(rec.name);
    render();
    persistDocStateNow({ screen: "editor", id: id, name: rec.name, cursorPos: pos, scrollPercent: pct });
  }

  function createAndOpenNoteInPath(name, targetNode){
    var path = targetNode ? targetNode.path : "";
    if(isNoteNameTaken(name)){
      setStatus("Заметка с таким именем уже есть.", true);
      return;
    }
    var rec = createNoteRecord(name, path);
    recordNoteCreated(name, rec && rec.id);
    recordNoteOpened(name);
    rebuildTree();
    var prevScreen = screen, prevDirNode = currentDirNode, prevOpenFile = openFile;
    var prevScrollTop = null;
    if(prevScreen === "list"){
      var scrollHost = document.getElementById("settingsTabContent");
      if(scrollHost) prevScrollTop = scrollHost.scrollTop;
    }
    pushMdNav(function(){
      flushAutosaveNow();
      dropEmptyOpenNote();
      binding.pushNow({keepalive:true});
      destroyEditor();
      openFile = prevOpenFile;
      currentDirNode = prevDirNode;
      screen = prevScreen;
      fixDeadOpenFile();
      render();
      persistListScreenIfList(); // вернулись «назад» к списку — после перезапуска откроется список, а не последняя заметка
      if(prevScrollTop !== null){
        var restoredScrollHost = document.getElementById("settingsTabContent");
        if(restoredScrollHost) restoredScrollHost.scrollTop = prevScrollTop;
      }
    });
    flushAutosaveNow();
    binding.pushNow({keepalive:true});
    destroyEditor();
    openFile = { id: rec.id, name: rec.name, path: rec.path, text: rec.text, dirty: false };
    screen = "editor";
    render();
  }

  // Создаёт заметку с ГОТОВЫМ телом текста (а не пустую, как
  // createAndOpenNoteInPath выше) и сразу открывает её на редактирование —
  // используется кнопкой "Сохранить в Мои заметки" вкладки "Извлечение
  // субтитров" в my.js (ТЗ пользователя от 07.09). Заметка всегда создаётся
  // в корне дерева, как и при создании по клику на несуществующую
  // [[ссылку]] (см. handleLinkClick ниже) — своего выбора папки у кнопки
  // нет. Проверка занятого имени — на стороне вызывающего (см.
  // isNoteNameTaken в публичном API), чтобы модалка ввода имени в my.js
  // могла подсветить поле и не закрываться, не переключая вкладку заранее.
  function createAndOpenNoteWithText(name, text){
    if(isNoteNameTaken(name)) return false;
    var rec = createNoteRecord(name, "", text);
    recordNoteCreated(name, rec && rec.id);
    recordNoteOpened(name);
    rebuildTree();
    var prevScreen = screen, prevDirNode = currentDirNode, prevOpenFile = openFile;
    var prevScrollTop = null;
    if(prevScreen === "list"){
      var scrollHost = document.getElementById("settingsTabContent");
      if(scrollHost) prevScrollTop = scrollHost.scrollTop;
    }
    pushMdNav(function(){
      flushAutosaveNow();
      dropEmptyOpenNote();
      binding.pushNow({keepalive:true});
      destroyEditor();
      openFile = prevOpenFile;
      currentDirNode = prevDirNode;
      screen = prevScreen;
      fixDeadOpenFile();
      render();
      persistListScreenIfList(); // вернулись «назад» к списку — после перезапуска откроется список, а не последняя заметка
      if(prevScrollTop !== null){
        var restoredScrollHost = document.getElementById("settingsTabContent");
        if(restoredScrollHost) restoredScrollHost.scrollTop = prevScrollTop;
      }
    });
    flushAutosaveNow();
    binding.pushNow({keepalive:true});
    destroyEditor();
    openFile = { id: rec.id, name: rec.name, path: rec.path, text: rec.text, dirty: false };
    screen = "editor";
    render();
    return true;
  }

  // Создаёт заметку с ПУСТЫМ телом и НЕ переключает экран на редактор —
  // используется книжным ридером (my.js, READER_PLAN.md, Этап D, шаг 13):
  // заметка книги создаётся один раз при первом подчёркивании, пользователь
  // при этом остаётся в ридере (в отличие от createAndOpenNoteWithText выше,
  // которая создана для кнопки "Сохранить в Мои заметки" и специально
  // переключает на экран редактирования). Сам текст подчёркиваний дописывается
  // отдельно через appendTextToNoteId ниже. Проверка занятого имени — тем же
  // приёмом, что у createAndOpenNoteWithText (на стороне вызывающего доступна
  // через isNoteNameTaken в публичном API). Возвращает id новой заметки или
  // null, если имя уже занято.
  function createNoteSilently(name){
    if(isNoteNameTaken(name)) return null;
    var rec = createNoteRecord(name, "");
    recordNoteCreated(name, rec && rec.id);
    rebuildTree();
    return rec.id;
  }

  // Дописывает текст в САМЫЙ КОНЕЦ существующей заметки по id, без анализа/
  // сопоставления текущего содержимого (READER_PLAN.md, шаг 13: каждое новое
  // подчёркивание дописывается так, даже если пользователь менял заметку
  // вручную). Разделитель — одна пустая строка ПЕРЕД добавляемым текстом,
  // кроме случая, когда тело заметки после строки метаданных ещё пустое
  // (самая первая запись) — тогда без лишней пустой строки сразу после
  // %%meta:...%%. Если заметка сейчас открыта в редакторе — обновляет и
  // openFile.text, и сам CodeMirror-документ, тем же приёмом, что
  // propagateRenameInMemory выше. Возвращает false, если заметка не найдена.
  function appendTextToNoteId(id, extra){
    var rec = notesMap.get(id);
    if(!rec || rec.deleted) return false; // 06.10: тумбстоун — заметки фактически нет (12.5.3, п.2)
    var m = META_LINE_RE.exec(rec.text || "");
    var metaLen = m ? m[0].length : 0;
    var head = rec.text.slice(0, metaLen);
    var body = rec.text.slice(metaLen);
    var sep = body.trim().length ? "\n\n" : "";
    var newText = head + body + sep + extra;
    editNoteRecordText(id, newText);
    if(openFile && openFile.id === id){
      openFile.text = newText;
      if(cmView) cmView.dispatch({ changes: { from: 0, to: cmView.state.doc.length, insert: newText } });
    }
    return true;
  }

  // Обратная операция к appendTextToNoteId — открепление иллюстрации
  // (READER_PLAN.md, Этап D, шаг 14): убирает ровно ОДНО вхождение exact
  // ("![[имя]]") из текста заметки. Сначала пробует убрать вместе с
  // пустой строкой-разделителем ПЕРЕД ней (ровно то, что appendTextToNoteId
  // добавил при вставке) — так после удаления не остаётся двойного
  // пустого места; если такой связки не нашлось (например, это была самая
  // первая запись в заметке, без разделителя, или пользователь потом сам
  // отредактировал текст вокруг) — убирает просто exact без разделителя.
  // Возвращает false, если заметка не найдена или exact в ней не найден.
  function removeTextFromNoteId(id, exact){
    var rec = notesMap.get(id);
    if(!rec) return false;
    var text = rec.text || "";
    var withSep = "\n\n" + exact;
    var idx = text.indexOf(withSep);
    var cut = withSep;
    if(idx === -1){
      idx = text.indexOf(exact);
      cut = exact;
      if(idx === -1) return false;
    }
    var newText = text.slice(0, idx) + text.slice(idx + cut.length);
    editNoteRecordText(id, newText);
    if(openFile && openFile.id === id){
      openFile.text = newText;
      if(cmView) cmView.dispatch({ changes: { from: 0, to: cmView.state.doc.length, insert: newText } });
    }
    return true;
  }

  function handleLinkClick(name){
    var trimmed = (name || "").trim();
    if(!trimmed || !notesReady) return;
    var id = nameIndex.get(trimmed.toLowerCase());
    if(id) openNoteById(id);
    else createAndOpenNoteInPath(trimmed, null);
  }

  // ---------------------------------------------------------------------
  // Поле связей заметки — строка под заголовком (см. #mdEditorLinksRow в
  // renderEditorScreen выше), автоматически собранная из ИСХОДЯЩИХ
  // [[ссылок]] текущего текста и ВХОДЯЩИХ ("обратных") ссылок — других
  // заметок, у которых в тексте есть [[эта заметка]]. Сама по себе не
  // редактируется — единственный способ убрать ссылку из поля — убрать
  // её из текста заметки (своей или чужой), см. ТЗ пользователя от
  // 31.08. Не показывается в режиме "с кодом" (см. applyLinksFieldVisibility
  // и клик по mdEditorModeBtn выше).
  // ---------------------------------------------------------------------

  // Все обычные [[ссылки]] в тексте (без учёта встроенных картинок
  // "![[имя]]" — та же логика различения по ведущему "!", что и в
  // buildDecorations/imgRe ниже, но здесь достаточно простого
  // negative lookbehind вместо ручного разбора claims). Возвращает
  // ИМЕНА КАК НАПИСАНЫ в тексте (обрезанные по краям), без дедупликации.
  var OUTGOING_LINK_RE = /(?<!!)\[\[([^\[\]\n]+)\]\]/g;
  function extractOutgoingLinkNames(text){
    var out = [];
    if(!text) return out;
    OUTGOING_LINK_RE.lastIndex = 0;
    var m;
    while((m = OUTGOING_LINK_RE.exec(text))){
      var nm = m[1].trim();
      if(nm) out.push(nm);
      if(m[0].length === 0) OUTGOING_LINK_RE.lastIndex++;
    }
    return out;
  }

  function resolveLinkDisplayName(rawName){
    var trimmed = (rawName || "").trim();
    if(!trimmed) return trimmed;
    var id = nameIndex.get(trimmed.toLowerCase());
    var rec = id ? notesMap.get(id) : null;
    return rec ? rec.name : trimmed;
  }

  function applyLinksFieldVisibility(){
    var row = document.getElementById("mdEditorLinksRow");
    if(row) row.classList.toggle("code-hidden", codeMode);
  }

  function scheduleLinksFieldRefresh(){
    if(linksDebounceTimer) clearTimeout(linksDebounceTimer);
    linksDebounceTimer = setTimeout(function(){ refreshLinksField(); }, 700);
  }

  function sortedLinkNames(map){
    var names = Array.from(map.values());
    names.sort(function(a, b){ return a.localeCompare(b, "ru"); });
    return names;
  }

  // Пересобирает и перерисовывает поле связей текущей открытой заметки —
  // ТОЛЬКО исходящие [[ссылки]] из ЖИВОГО текста в CodeMirror, простым
  // синхронным regex по уже загруженному тексту, без единого обращения к
  // файловой системе.
  //
  // Раньше здесь ВТОРЫМ, асинхронным проходом досчитывались ещё и
  // ВХОДЯЩИЕ ("обратные") ссылки — для этого при КАЖДОМ открытии заметки
  // приходилось читать содержимое ВСЕХ .md файлов в блокноте целиком
  // (см. историю правок). На больших блокнотах это означало десятки/сотни
  // параллельных чтений файлов через File System Access API при каждом
  // открытии заметки — и именно это оказалось причиной ощутимых зависаний
  // (список переставал откликаться на нажатия, пока шёл обход) — см. ТЗ
  // пользователя от 31.08: "не нужно пересчитывать все файлы сразу".
  // Обратные ссылки убраны совсем, а не заменены на кэш — кэш всё равно
  // потребовал бы хотя бы ОДИН полный обход всех файлов, чтобы его
  // построить (та же тяжёлая операция, просто отложенная), а поддержание
  // его в актуальном состоянии (правки в ЛЮБОЙ другой заметке могут
  // добавить/убрать ссылку на текущую) потребовало бы либо пересчитывать
  // его заново на каждое сохранение любого файла, либо жить с устаревшими
  // данными — в обоих случаях выигрыш по сравнению с "просто не считать"
  // сомнительный, а сложность заметно выше.
  function refreshLinksField(){
    if(!openFile) return;
    var text = cmView ? cmView.state.doc.toString() : openFile.text;
    var outgoingRaw = extractOutgoingLinkNames(text);
    var selfKey = openFile.name.toLowerCase();
    var map = new Map(); // ключ — имя в нижнем регистре, значение — имя для показа
    outgoingRaw.forEach(function(raw){
      var key = raw.toLowerCase();
      if(!key || key === selfKey) return; // ссылка заметки саму на себя в поле не показываем
      if(!map.has(key)) map.set(key, resolveLinkDisplayName(raw));
    });
    renderLinksField(sortedLinkNames(map));
  }

  function renderLinksField(names){
    var row = document.getElementById("mdEditorLinksRow");
    if(!row) return;
    if(!names.length){
      row.innerHTML = "";
      applyLinksFieldVisibility();
      return;
    }
    row.innerHTML = names.map(function(nm){
      return '<span class="mdeditor-links-item" data-name="' + escapeHtml(nm) + '">' + escapeHtml(nm) + '</span>';
    }).join('<span class="mdeditor-links-sep">|</span>');
    // Клик обрабатывается ОДНИМ делегированным слушателем на самой строке
    // #mdEditorLinksRow (см. renderEditorScreen ниже), а не отдельным
    // addEventListener на каждый .mdeditor-links-item здесь — поле связей
    // перерисовывается ДВАЖДЫ (сразу исходящие ссылки, затем ещё раз, когда
    // подтянутся входящие, см. refreshLinksField выше), и старые
    // прибиндженные сюда обработчики каждый раз молча терялись вместе со
    // старой разметкой (innerHTML). Раньше именно из-за этого клик по
    // ссылке в шапке иногда не срабатывал ("ничего не дало", см. ТЗ
    // пользователя от 31.08) — переход по [[ссылке]] ПРЯМО В ТЕКСТЕ этой
    // проблемы не имел, т.к. там клик ловится один раз на весь
    // CodeMirror-хост (см. handleMouseDown), а не на сами ссылки.
    applyLinksFieldVisibility();
  }

  // ---------------------------------------------------------------------
  // Автосохранение — пишем на диск через createWritable()/write()/close()
  // с небольшой задержкой после последнего изменения; принудительный сброс
  // (flushAutosaveNow) вызывается перед уходом со вкладки/сменой заметки —
  // тем же приёмом, что и flushPendingTaskEdits/flushPendingCommentEdits
  // в my.js (см. flushPendingMdEditorEdit ниже).
  // ---------------------------------------------------------------------
  function scheduleAutosave(){
    if(!openFile) return;
    openFile.dirty = true;
    // сохраняется молча (см. ТЗ пользователя от 31.08) — статус
    // "Сохранение…" больше не показывается, только реальная ошибка
    // сохранения (см. setStatus(..., true) в flushAutosaveNow ниже).
    if(saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function(){ flushAutosaveNow(); }, 700);
  }

  // Некоторые источники (сайт/приложение JW Library при копировании
  // стиха, автозамена на телефоне и т.п.) подставляют вместо обычного
  // пробела "неразрывные" юникод-пробелы — глазами они неотличимы от
  // обычного, но браузер не переносит строку в этом месте. Из-за этого
  // слово перед таким пробелом иногда целиком уезжает на новую строку,
  // хотя по ширине ещё помещалось бы (переносится не оно само, а весь
  // "склеенный" им кусок текста). Чистим такие пробелы на обычные при
  // каждом автосохранении — file на диске сам "лечится" по мере
  // редактирования заметок; открытые сейчас в редакторе места
  // подхватят это уже при следующем открытии заметки.
  var INVISIBLE_SPACE_RE = /[\u00A0\u202F\u2007\u2060]/g;
  function stripInvisibleSpaces(str){
    return str.replace(INVISIBLE_SPACE_RE, " ");
  }

  // У части заметок в тексте остался лишний "/" прямо перед [[ссылкой]] —
  // след старого формата ссылок на тему (см. ТЗ пользователя от 31.08,
  // скриншот с "/[[себялюбие]]"): само по себе "/" здесь ничего не
  // значит и в текущем формате [[Название]] не участвует, поэтому просто
  // убирается, чтобы получилось "[[Название]]". Чистится тем же приёмом,
  // что и невидимые пробелы выше — при каждом автосохранении.
  var STRAY_SLASH_BEFORE_LINK_RE = /\/\[\[/g;
  function stripStraySlashBeforeLinks(str){
    return str.replace(STRAY_SLASH_BEFORE_LINK_RE, "[[");
  }

  // ---------------------------------------------------------------------
  // "Продолжить с той же заметки и с того же места" — по решению
  // пользователя от 05.09 (переход на облако) ТОЛЬКО локально на этом
  // устройстве: раньше это ехало файлом .mdeditor-state.json вместе с
  // самими заметками через Syncthing — этого канала больше нет, а
  // заводить для него отдельный облачный путь пользователь не захотел.
  // ---------------------------------------------------------------------
  var mdEditorScrollContainer = null;
  var mdEditorScrollHandler = null;
  var docStateSaveTimer = null;
  function persistDocStateNow(patch){
    for(var k in patch){ if(patch.hasOwnProperty(k)) docState[k] = patch[k]; }
    docState.updatedAt = Date.now();
    idbSet("lastNote", docState).catch(function(){});
  }
  function persistListScreenIfList(){
    if(screen === "list") persistDocStateNow({ screen: "list", id: null, name: null, cursorPos: 0, scrollPercent: null });
  }
  function currentScrollPercent(){
    var sc = document.getElementById("settingsTabContent");
    if(!sc) return null;
    // Приложение свёрнуто/WebView скрыт — у области нет геометрии (clientHeight 0, редактор без размеров): процент
    // недостоверен (раньше здесь получался 0 и запоминалось «начало заметки», на возврате заметка открывалась с начала).
    var hostEl = document.getElementById("mdEditorHost");
    if(!(sc.clientHeight > 0) || !hostEl || !hostEl.getClientRects().length) return null;
    var max = sc.scrollHeight - sc.clientHeight;
    if(max <= 0) return 0;
    return Math.max(0, Math.min(1, sc.scrollTop / max));
  }
  function flushDocStateNow(){
    if(docStateSaveTimer){ clearTimeout(docStateSaveTimer); docStateSaveTimer = null; }
    if(!openFile || !cmView) return;
    var pos = cmView.state.selection.main.head;
    var pct = currentScrollPercent();
    if(pct === null){
      // измерить нельзя — оставляем прежнее запомненное значение, а не затираем его
      pct = (docState.id === openFile.id && typeof docState.scrollPercent === "number") ? docState.scrollPercent
        : (typeof openFile.scrollPercent === "number" ? openFile.scrollPercent : null);
    }
    openFile.cursorPos = pos;
    openFile.scrollPercent = pct;
    persistDocStateNow({ screen: "editor", id: openFile.id, name: openFile.name, cursorPos: pos, scrollPercent: pct });
  }
  function scheduleDocStateSave(){
    if(docStateSaveTimer) clearTimeout(docStateSaveTimer);
    docStateSaveTimer = setTimeout(flushDocStateNow, 500);
  }
  // Только это устройство (см. решение пользователя от 05.09) — просто
  // читаем IndexedDB, файла на диске больше нет вовсе.
  function resumeLastNoteOrShowList(){
    var openAtStart = openFile;
    return idbGet("lastNote").then(function(v){
      // за время чтения успели открыть другую заметку (например, «Мой дневник» на холодном старте) — вчерашнюю поверх неё не возвращаем
      if(openFile !== openAtStart) return;
      if(v && typeof v === "object"){
        for(var k in v){ if(v.hasOwnProperty(k)) docState[k] = v[k]; }
      }
      if(docState.screen === "editor" && docState.id && notesMap.has(docState.id) && !notesMap.get(docState.id).deleted){
        lastPushedNavFn = null;
        openNoteById(docState.id, docState.cursorPos, docState.scrollPercent);
        resumeNavFn = lastPushedNavFn;
      } else {
        screen = "list";
        render();
      }
    }).catch(function(){
      if(openFile !== openAtStart) return;
      screen = "list";
      render();
    });
  }

  // ---------------------------------------------------------------------
  // Автосохранение — теперь просто обновляет notesMap в памяти и ставит
  // заметку "грязной" для облачного пуша (раздел 3 ТЗ), вместо записи на
  // диск через createWritable()/write()/close(); никакой ретрай-логики на
  // случай "протухшего" handle больше не нужно — handle'ов не осталось.
  // ---------------------------------------------------------------------
  function flushAutosaveNow(){
    if(saveTimer){ clearTimeout(saveTimer); saveTimer = null; }
    flushDocStateNow();
    if(!openFile || !cmView || !openFile.dirty) return;
    var raw = stripStraySlashBeforeLinks(stripInvisibleSpaces(cmView.state.doc.toString()));

    var meta = parseNoteMeta(raw);
    var today = todayRu();
    var bodyText = meta ? raw.slice(meta.raw.length) : raw;
    var createdForMeta = meta ? meta.created : virtualLegacyDatePairRu().created;
    var openedKey = (openFile.name || "").toLowerCase();
    var openedTsForMeta = (openedIndexCache && openedIndexCache[openedKey]) ? openedIndexCache[openedKey] : Date.now();
    var openedForMeta = formatDateRu(new Date(openedTsForMeta));
    var metaLine = buildMetaLine(createdForMeta, today, openedForMeta);
    var text = metaLine + bodyText;

    if(text !== raw){
      var oldMetaLen = meta ? meta.raw.length : 0;
      cmView.dispatch({ changes: { from: 0, to: oldMetaLen, insert: metaLine } });
    }

    openFile.dirty = false;
    openFile.text = text;
    editNoteRecordText(openFile.id, text);
    refreshDatesField();
    setStatus("", false);
  }

  // Уход со вкладки "Мои заметки"/"Закладки" на другую вкладку настроек, при
  // открытой заметке — тоже "уход с экрана редактора" (раздел 4.1 ТЗ),
  // поэтому шлёт правки в облако немедленно, а не по debounce.
  function flushPendingMdEditorEdit(){
    mdTabShown = false;
    flushAutosaveNow();
    if(dropEmptyOpenNote()){ screen = "list"; persistListScreenIfList(); } // пустая заметка при уходе с вкладки удаляется, вернёмся к списку
    binding.pushNow({keepalive:true});
    destroyEditor();
    noteInfoOpen = false; // экран «i» при уходе на другую вкладку не запоминается
  }

  // Сворачивание/блокировка приложения (my.js flushPendingSyncNow): правки сохраняются и уходят в облако, но редактор остаётся
  // живым — экран заметки на месте, и после возврата рисовать нечего заново. В отличие от flushPendingMdEditorEdit (уход
  // со вкладки) здесь нет destroyEditor, удаления пустой заметки и сброса экрана «i».
  function flushOnAppPause(){
    flushAutosaveNow();
    binding.pushNow({keepalive:true});
  }

  // Календарь на сегодня в ежедневной заметке (заметка с именем сегодняшней даты `дд.мм.гггг`): плавающая колонка справа, текст её обтекает
  // (calendar.js `mountDayColumn`, стили `.cal-daycol`/`.daycal-on` в components.css). Колонка живёт, пока жив host редактора.
  var dayCal = null;
  function isTodayDailyNote(){ return !!(openFile && String(openFile.name || "") === todayRu()); }
  function unmountDayCalendar(){
    if(dayCal){ try{ dayCal.destroy(); }catch(e){} dayCal = null; }
  }
  function mountDayCalendar(host){
    unmountDayCalendar();
    if(!host || !isTodayDailyNote()) return;
    var CT = window.CalendarTab;
    if(!CT || !CT.mountDayColumn) return;
    try{
      // форма мероприятия открывается слоем поверх заметки: правки текста перед этим сохраняем
      dayCal = CT.mountDayColumn(host, { day: Date.now(), beforeForm: function(){ flushAutosaveNow(); }, onLayout: function(){ if(cmView) cmView.requestMeasure(); } });
    }catch(e){ dayCal = null; }
    if(dayCal && cmView) cmView.requestMeasure(); // редактор стал обтекать колонку — перемерить строки
  }

  function destroyEditor(){
    unmountDayCalendar();
    if(cmView){ cmView.destroy(); cmView = null; }
    if(mdEditorImageResizeObserver){ mdEditorImageResizeObserver.disconnect(); mdEditorImageResizeObserver = null; }
    if(linksDebounceTimer){ clearTimeout(linksDebounceTimer); linksDebounceTimer = null; }
    if(mdEditorScrollContainer && mdEditorScrollHandler){
      mdEditorScrollContainer.removeEventListener("scroll", mdEditorScrollHandler);
    }
    mdEditorScrollContainer = null;
    mdEditorScrollHandler = null;
  }

  // ---------------------------------------------------------------------
  // Decorations режима "без кода" — построены поверх видимых строк
  // (view.visibleRanges), пересчитываются на каждое изменение документа
  // или прокрутку (см. update ниже) — CodeMirror 6 сам инкрементально
  // перерисовывает только то, что видно, поэтому лишних оптимизаций не
  // требуется (см. ТЗ).
  //
  // Клик по [[ссылке]] определяется отдельно, простым регэкспом по строке
  // под курсором (см. handleMouseDown) — не зависит от decorations и
  // работает в обоих режимах.
  // ---------------------------------------------------------------------

  // ---- встроенные картинки: обтекание текстом (см. .cm-md-image-float в
  // components.css). Вынесено на уровень модуля (а не внутрь
  // makeLivePreviewExtension), т.к. relayoutImageFloats вызывается также
  // из mountEditor() через ResizeObserver — при ширине редактора,
  // изменившейся не из-за ввода текста (поворот планшета, изменение
  // ширины окна настроек и т.п.). ----
  // Порог в 150px — не CSS (обычный float обтекается при ЛЮБОМ оставшемся
  // месте, хоть 5px, и текст превращается в узкую нечитаемую колонку),
  // поэтому решение "включать float или нет" считаем сами: доступная
  // ширина строки минус фактическая ширина картинки (⩽600px, см.
  // .cm-md-image-wrap) должна быть не меньше порога. wrap.parentElement
  // — это сам .cm-line редактора: его clientWidth не зависит от того,
  // floated картинка внутри него или нет (float не меняет ширину
  // собственного родителя), так что измерение не "скачет" при
  // переключении класса туда-обратно.
  var IMAGE_FLOAT_MIN_GAP = 150;
  var IMAGE_MAX_WIDTH = 600;
  function applyImageFloatLayout(wrap){
    var img = wrap.querySelector(".cm-md-image");
    var line = wrap.parentElement;
    if(!img || !img.naturalWidth || !line) return;
    var lineWidth = line.clientWidth;
    if(!lineWidth) return;
    var imgWidth = Math.min(img.naturalWidth, IMAGE_MAX_WIDTH, lineWidth);
    wrap.classList.toggle("cm-md-image-float", (lineWidth - imgWidth) >= IMAGE_FLOAT_MIN_GAP);
  }
  // Пересчёт всех картинок сразу — при изменении ширины редактора
  // (поворот планшета, изменение ширины окна настроек и т.п., см.
  // ResizeObserver в mountEditor). Картинки, которые ещё не
  // загрузились (img.naturalWidth === 0), applyImageFloatLayout молча
  // пропускает — досчитаются сами по своему load (ниже).
  function relayoutImageFloats(host){
    var wraps = host.querySelectorAll(".cm-md-image-wrap");
    for(var i = 0; i < wraps.length; i++) applyImageFloatLayout(wraps[i]);
  }

  // ---- таймеры в заметке: запись `{{timer:id|секунды|название}}` прямо в тексте заметки (нигде больше не хранится).
  // В режиме «без кода» запись превращается в карточку (TimerWidget в makeLivePreviewExtension), которая обтекается
  // текстом так же, как картинка (float:left, components.css `.cm-md-timer-wrap`). Отсчёт, остров и вибрация — те же, что у
  // карточек-таймеров (window.LTNoteTimers из my.js → itemcards.js). Нажатие — пуск/стоп, долгое нажатие — правка и удаление. ----
  var NOTE_TIMER_MAX_SEC = 24 * 3600;
  var NOTE_TIMER_TITLE_MAX = 40;
  var NOTE_TIMER_TOKEN_SRC = "\\{\\{timer:([A-Za-z0-9]{4,16})\\|(\\d{1,6})\\|([^{}|\\n]*)\\}\\}";
  var NOTE_TIMER_ONLY_RE = /^\s*(\{\{timer:[A-Za-z0-9]{4,16}\|\d{1,6}\|[^{}|\n]*\}\}\s*)+$/;
  // вложения-файлы «⟦id|имя⟧» (taskfiles.js): регэксп записи берётся у модуля (TaskFiles.TOKEN_SRC), строка из одних вложений — ниже
  function noteFileTokenRe(){ return (window.TaskFiles && window.TaskFiles.TOKEN_SRC) ? new RegExp(window.TaskFiles.TOKEN_SRC, "g") : null; }
  var NOTE_FILE_ONLY_RE = /^\s*(\u27e6[a-z0-9]{8,24}\|[^\u27e6\u27e7\n]*\u27e7\s*)+$/;
  function cleanNoteTimerTitle(t){
    var x = String(t == null ? "" : t).replace(/[{}|\r\n]+/g, " ").replace(/\s+/g, " ").replace(/^ | $/g, "").slice(0, NOTE_TIMER_TITLE_MAX);
    if(/[\uD800-\uDBFF]$/.test(x)) x = x.slice(0, -1); // парный знак (эмодзи) не режется пополам
    return x.replace(/ $/, "");
  }
  function noteTimerToken(id, seconds, title){
    return "{{timer:" + id + "|" + (seconds | 0) + "|" + cleanNoteTimerTitle(title) + "}}";
  }
  function newNoteTimerId(){
    var abc = "abcdefghjkmnpqrstuvwxyz23456789", buf = new Uint8Array(8), out = "";
    if(window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(buf);
    else for(var i = 0; i < 8; i++) buf[i] = Math.floor(Math.random() * 256);
    for(var j = 0; j < 8; j++) out += abc.charAt(buf[j] % abc.length);
    return out;
  }
  // Окно «Таймер»: название и время (часы, минуты, секунды). init — {title, seconds}; onSave({title, seconds});
  // onDelete — только при правке готового таймера (кнопка «Удалить»). Открывается поверх, редактор не трогает.
  function openNoteTimerDialog(init, onSave, onDelete){
    var old = document.getElementById("noteTimerDialog");
    if(old && old.parentNode) old.parentNode.removeChild(old);
    var sec0 = Math.max(0, (init && init.seconds) | 0);
    var ov = document.createElement("div");
    ov.className = "note-timer-overlay";
    ov.id = "noteTimerDialog";
    function field(k, v, unit, max){
      return '<label class="note-timer-field"><input type="number" inputmode="numeric" class="item-form-title note-timer-num" data-k="' + k +
        '" min="0" max="' + max + '" value="' + v + '"><span>' + unit + '</span></label>';
    }
    ov.innerHTML =
      '<div class="note-timer-dialog" role="dialog" aria-label="Таймер">' +
        '<h3 class="note-timer-heading">' + (onDelete ? 'Таймер' : 'Новый таймер') + '</h3>' +
        '<input type="text" class="item-form-title note-timer-title" maxlength="' + NOTE_TIMER_TITLE_MAX + '" placeholder="Название (необязательно)">' +
        '<div class="note-timer-time">' +
          field("h", Math.floor(sec0 / 3600), "ч", 24) +
          field("m", Math.floor(sec0 % 3600 / 60), "мин", 59) +
          field("s", sec0 % 60, "сек", 59) +
        '</div>' +
        '<div class="note-timer-err" id="noteTimerErr"></div>' +
        '<div class="note-timer-btns">' +
          (onDelete ? '<button type="button" class="workbooks-run-btn note-timer-del" data-act="del">Удалить</button>' : '') +
          '<button type="button" class="workbooks-run-btn" data-act="cancel">Отмена</button>' +
          '<button type="button" class="workbooks-run-btn note-timer-ok" data-act="ok">Готово</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    var titleIn = ov.querySelector(".note-timer-title");
    titleIn.value = cleanNoteTimerTitle(init && init.title);
    function num(k){
      var el = ov.querySelector('.note-timer-num[data-k="' + k + '"]');
      var v = parseInt(el && el.value, 10);
      return isNaN(v) || v < 0 ? 0 : v;
    }
    function close(){ if(ov.parentNode) ov.parentNode.removeChild(ov); document.removeEventListener("keydown", onKey, true); }
    function onKey(e){ if(e.key === "Escape"){ e.stopPropagation(); close(); } }
    document.addEventListener("keydown", onKey, true);
    ov.addEventListener("click", function(e){
      if(e.target === ov){ close(); return; }
      var b = e.target.closest ? e.target.closest("button[data-act]") : null;
      if(!b) return;
      var act = b.getAttribute("data-act");
      if(act === "cancel"){ close(); return; }
      if(act === "del"){ close(); if(onDelete) onDelete(); return; }
      var total = num("h") * 3600 + num("m") * 60 + num("s");
      var err = document.getElementById("noteTimerErr");
      if(total < 1){ if(err) err.textContent = "Задайте время больше нуля."; return; }
      if(total > NOTE_TIMER_MAX_SEC){ if(err) err.textContent = "Не больше 24 часов."; return; }
      close();
      onSave({ title: cleanNoteTimerTitle(titleIn.value), seconds: total });
    });
    setTimeout(function(){ try{ titleIn.focus(); }catch(e){} }, 50);
  }

  // ---- заголовки вставленных ссылок (см. LinkWidget/getLinkWidget внутри
  // makeLivePreviewExtension ниже) — реестр реально смонтированных DOM-
  // узлов на уровне модуля, а не внутри makeLivePreviewExtension, т.к. она
  // вызывается заново при каждом mountEditor()/переключении режима "без
  // кода"/"с кодом" (см. mountEditor/setCodeMode ниже): подписка на
  // deps.onLinkTitleResolved должна случиться РОВНО ОДИН РАЗ за всё время
  // жизни модуля, иначе на каждый повторный вызов копился бы ещё один
  // обработчик и заголовок обновлялся бы по нескольку раз подряд. Сам
  // реестр обновлять DOM точечно, без пересборки decorations, тоже может в
  // любой момент — CodeMirror decorations нельзя точечно пересчитать без
  // полного docChanged, а тут достаточно поменять textContent. ----
  var linkNodesByHref = new Map(); // href -> Set<HTMLElement>
  function registerLinkNode(href, el){
    var set = linkNodesByHref.get(href);
    if(!set){ set = new Set(); linkNodesByHref.set(href, set); }
    set.add(el);
  }
  function unregisterLinkNode(href, el){
    var set = linkNodesByHref.get(href);
    if(set){ set.delete(el); if(!set.size) linkNodesByHref.delete(href); }
  }
  if(deps.onLinkTitleResolved){
    deps.onLinkTitleResolved(function(href){
      var set = linkNodesByHref.get(href);
      if(!set) return;
      var info = deps.autoLinkTitle(href); // текущий (уже свежий) текст
      set.forEach(function(el){ el.textContent = info.text; });
    });
  }

  function makeLivePreviewExtension(cm){
    var Decoration = cm.view.Decoration, ViewPlugin = cm.view.ViewPlugin, WidgetType = cm.view.WidgetType;
    var RangeSetBuilder = cm.state.RangeSetBuilder;

    // строка-задача в стиле Obsidian: "- [ ] текст" (не отмечена) или
    // "- [x] текст" (отмечена) — группы: 1) всё до "[" включительно,
    // 2) сам символ отметки (" "/"x"/"X"), 3) "]" и пробелы после него,
    // 4) сам текст задачи. Раздельные группы 1/2/3 (а не один общий
    // "маркер") нужны, чтобы точно знать АБСОЛЮТНУЮ позицию символа
    // отметки в документе — так кнопка "✓" ниже может править именно его,
    // не трогая остальную строку (см. TaskActionsWidget).
    var TASK_LINE_RE = /^(\s*[-*]\s+\[)([ xX])(\]\s*)(.*)$/;

    function BulletWidget(){}
    BulletWidget.prototype = Object.create(WidgetType.prototype);
    BulletWidget.prototype.toDOM = function(){
      var span = document.createElement("span");
      span.className = "cm-md-bullet";
      span.textContent = "• ";
      return span;
    };
    BulletWidget.prototype.eq = function(){ return true; };
    var bulletWidgetInstance = new BulletWidget();

    // ---- встроенные картинки: ![[имя.ext]] (тот же двойной-скобочный
    // синтаксис, что и у ссылок на заметки [[имя]], плюс "!" — как в
    // Obsidian). Сама картинка читается лениво через imageIndex (см.
    // buildImageIndex/imagesDirHandle выше) и кэшируется в imageUrlCache по
    // имени, чтобы не перечитывать файл на каждую перестройку decorations
    // (она происходит при любом изменении документа, даже не в этой
    // строке). applyImageFloatLayout/relayoutImageFloats вынесены на
    // уровень модуля — см. выше перед makeLivePreviewExtension.
    //
    // Плейсхолдер отсутствующей картинки (раздел 9 ТЗ) — показывается,
    // если папка с картинками не подключена ИЛИ подключена, но именно этот
    // файл в ней не найден. wrap регистрируется в imageNodesByName (см.
    // выше), чтобы после успешного подключения папки (см.
    // refreshMountedImageNodes) картинка могла подгрузиться НА МЕСТО
    // плейсхолдера, без пересборки decorations и без перезагрузки заметки
    // целиком. ----
    function ImageWidget(name){ this.name = name; }
    ImageWidget.prototype = Object.create(WidgetType.prototype);
    ImageWidget.prototype.eq = function(other){ return other.name === this.name; };
    ImageWidget.prototype.toDOM = function(){
      var wrap = document.createElement("span");
      wrap.className = "cm-md-image-wrap";
      var entry = { wrap: wrap, name: this.name, loaded: false };
      wrap.mdImageEntry = entry;
      registerImageNode(this.name.toLowerCase(), entry);
      loadImageInto(this.name, wrap);
      return wrap;
    };
    ImageWidget.prototype.destroy = function(dom){
      var entry = dom.mdImageEntry;
      if(entry) unregisterImageNode(this.name.toLowerCase(), entry);
    };
    ImageWidget.prototype.ignoreEvent = function(){ return true; };
    var imageWidgetCache = new Map(); // имя -> ImageWidget (переиспользуем, чтобы eq() совпадал между перестройками)
    function getImageWidget(name){
      var w = imageWidgetCache.get(name);
      if(!w){ w = new ImageWidget(name); imageWidgetCache.set(name, w); }
      return w;
    }
    // buildImagePlaceholder/setWrapToImage/loadImageInto вынесены на
    // уровень модуля (см. выше, рядом с registerImageNode) — они не
    // используют ничего из CodeMirror и должны быть видны также из
    // refreshMountedImageNodes, который живёт на уровне модуля, а не
    // внутри makeLivePreviewExtension (исправление бага "loadImageInto is
    // not defined": функции звались оттуда, но были объявлены только
    // здесь, во вложенной области видимости).

    // ---- таймер в заметке `{{timer:id|секунды|название}}` — карточка-таймер, обтекаемая текстом (см. noteTimerToken выше) ----
    function findNoteTimerRange(wrapEl, id){
      if(!cmView) return null;
      var doc = cmView.state.doc, pos = -1;
      try{ pos = cmView.posAtDOM(wrapEl); }catch(e){}
      var re = new RegExp("\\{\\{timer:" + id + "\\|\\d{1,6}\\|[^{}|\\n]*\\}\\}");
      var m;
      if(pos >= 0){
        var line = doc.lineAt(Math.min(pos, doc.length));
        m = re.exec(line.text);
        if(m) return { from: line.from + m.index, to: line.from + m.index + m[0].length };
      }
      m = re.exec(doc.toString());
      return m ? { from: m.index, to: m.index + m[0].length } : null;
    }
    function editNoteTimer(wrapEl, spec){
      openNoteTimerDialog({ title: spec.title, seconds: spec.seconds }, function(r){
        var rg = findNoteTimerRange(wrapEl, spec.id);
        if(!rg || !cmView) return;
        try{ if(window.LTNoteTimers) window.LTNoteTimers.cancel(spec.id); }catch(e){} // время или название изменились — идущий отсчёт снимается
        cmView.dispatch({ changes: { from: rg.from, to: rg.to, insert: noteTimerToken(spec.id, r.seconds, r.title) } });
      }, function(){
        var rg = findNoteTimerRange(wrapEl, spec.id);
        try{ if(window.LTNoteTimers) window.LTNoteTimers.cancel(spec.id); }catch(e){}
        if(!rg || !cmView) return;
        cmView.dispatch({ changes: { from: rg.from, to: rg.to, insert: "" } });
      });
    }
    function TimerWidget(id, seconds, title){ this.id = id; this.seconds = seconds; this.title = title; }
    TimerWidget.prototype = Object.create(WidgetType.prototype);
    TimerWidget.prototype.eq = function(o){ return o.id === this.id && o.seconds === this.seconds && o.title === this.title; };
    TimerWidget.prototype.ignoreEvent = function(){ return true; };
    TimerWidget.prototype.toDOM = function(){
      var spec = { id: this.id, seconds: this.seconds, title: this.title };
      var wrap = document.createElement("span");
      wrap.className = "cm-md-timer-wrap";
      var card = document.createElement("span");
      wrap.appendChild(card);
      var ok = false;
      try{ ok = !!(window.LTNoteTimers && window.LTNoteTimers.mount(card, spec)); }catch(e){ ok = false; }
      if(!ok){ card.className = "item-card item-card-timer"; card.textContent = "Таймер " + (spec.title || ""); }
      // нажатие — пуск/стоп; удержание — правка; сдвиг пальца (прокрутка) ничего не делает
      var holdT = 0, held = false, moved = false, sx = 0, sy = 0;
      wrap.addEventListener("pointerdown", function(e){
        held = false; moved = false; sx = e.clientX; sy = e.clientY;
        clearTimeout(holdT);
        holdT = setTimeout(function(){ holdT = 0; held = true; editNoteTimer(wrap, spec); }, 550);
      });
      wrap.addEventListener("pointermove", function(e){
        if(Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8){ moved = true; clearTimeout(holdT); holdT = 0; }
      });
      wrap.addEventListener("pointerup", function(){
        var wasHold = held;
        if(holdT){ clearTimeout(holdT); holdT = 0; }
        if(wasHold || moved) return;
        try{ if(window.LTNoteTimers) window.LTNoteTimers.toggle(spec); }catch(e){}
      });
      wrap.addEventListener("pointercancel", function(){ clearTimeout(holdT); holdT = 0; moved = true; });
      wrap.addEventListener("contextmenu", function(e){ e.preventDefault(); });
      return wrap;
    };
    var timerWidgetCache = new Map(); // запись -> TimerWidget (чтобы eq() совпадал между перестройками)
    function getTimerWidget(id, seconds, title){
      var key = id + "|" + seconds + "|" + title;
      var w = timerWidgetCache.get(key);
      if(!w){ w = new TimerWidget(id, seconds, title); timerWidgetCache.set(key, w); }
      return w;
    }

    // ---- вложение-файл в заметке «⟦id|имя⟧» (taskfiles.js): у видео простой плеер, у остального — карточка с пиктограммой и именем ----
    function NoteFileWidget(id, name){ this.id = id; this.name = name; }
    NoteFileWidget.prototype = Object.create(WidgetType.prototype);
    NoteFileWidget.prototype.eq = function(o){ return o.id === this.id && o.name === this.name; };
    NoteFileWidget.prototype.ignoreEvent = function(){ return true; };
    NoteFileWidget.prototype.toDOM = function(view){
      var host = document.createElement("span");
      host.className = "cm-md-file-wrap";
      try{
        var id = this.id, noteId = openFile ? openFile.id : null;
        host._unmount = window.TaskFiles.mountNote(host, id, this.name, {
          alive: function(){ return !!(cmView && openFile && openFile.id === noteId && cmView.state.doc.toString().indexOf("\u27e6" + id + "|") >= 0); },
          onDelete: function(){ removeNoteAttachment(view, host, id); }
        });
      }catch(e){ host.textContent = this.name; }
      return host;
    };
    NoteFileWidget.prototype.destroy = function(dom){
      try{ if(dom && dom._unmount) dom._unmount(); }catch(e){}
    };
    var noteFileWidgetCache = new Map(); // id|имя -> NoteFileWidget (чтобы eq() совпадал между перестройками)
    function getNoteFileWidget(id, name){
      var key = id + "|" + name;
      var w = noteFileWidgetCache.get(key);
      if(!w){ w = new NoteFileWidget(id, name); noteFileWidgetCache.set(key, w); }
      return w;
    }

    // ---- заголовок вставленной ссылки (YouTube/публикации/домен, см.
    // autoLinkTitle в my.js, передан сюда как deps.autoLinkTitle) — по
    // образцу ImageWidget выше, но проще (не читает файлы, ссылка уже
    // готова: настоящий <a target="_blank">, клик обрабатывает браузер
    // нативно, свой обработчик не нужен). Текст внутри уже смонтированного
    // узла не пересоздаётся новым экземпляром виджета — обновляется прямо
    // в DOM через registerLinkNode/onLinkTitleResolved (см. реестр на
    // уровне модуля выше), поэтому eq() ниже сравнивает и текст тоже: пока
    // текст совпадает, CodeMirror переиспользует старый DOM-узел (и он
    // остаётся в реестре), а как только текст обновится — старый виджет
    // выпадет из кеша (см. getLinkWidget), CodeMirror пересоздаст DOM,
    // сработает destroy() старого узла и toDOM() нового.
    function LinkWidget(href, initialText){
      this.href = href;
      this.text = initialText;
    }
    LinkWidget.prototype = Object.create(WidgetType.prototype);
    LinkWidget.prototype.eq = function(other){ return other.href === this.href && other.text === this.text; };
    LinkWidget.prototype.toDOM = function(){
      var a = document.createElement("a");
      a.href = this.href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.className = "auto-link resource-link";
      a.textContent = this.text;
      registerLinkNode(this.href, a);
      return a;
    };
    LinkWidget.prototype.destroy = function(dom){ unregisterLinkNode(this.href, dom); };
    LinkWidget.prototype.ignoreEvent = function(){ return true; }; // как у ImageWidget/TaskActionsWidget — не мешать клику браузера по <a>
    var linkWidgetCache = new Map(); // href -> LinkWidget (текст внутри не подменяем в существующем экземпляре — см. eq() выше)
    function getLinkWidget(href, text){
      var w = linkWidgetCache.get(href);
      if(!w || w.text !== text){ w = new LinkWidget(href, text); linkWidgetCache.set(href, w); }
      return w;
    }

    // ---- кнопки задачи "- [ ] текст" (см. TASK_LINE_RE выше) — те же
    // классы, что и у строки обычной задачи на вкладках задач (см.
    // .task-actions/.task-icon-btn в modals.css), чтобы выглядело
    // единообразно (см. ТЗ). Показывается только у НЕ отмеченной задачи —
    // у отмеченной ("[x]") показывать уже нечего, она и так уже отправлена
    // в архив в момент отметки (см. "✓" ниже).
    //   "✓" ("В архив")   — как и у обычной задачи: сразу создаёт запись
    //                        в архиве (createArchivedTaskWithText) и,
    //                        чтобы в самой заметке было видно, что задача
    //                        обработана, правит "[ ]" на "[x]" прямо в
    //                        документе (единственная правка документа, на
    //                        которую способны эти кнопки).
    //   "→" ("Перенести") — открывает тот же пикер выбора вкладки, что и у
    //                        обычной задачи, и создаёт НА ВЫБРАННОЙ вкладке
    //                        новую (ещё не отмеченную) задачу с этим
    //                        текстом. Сама заметка при этом не меняется —
    //                        перенос из блокнота на вкладку задач
    //                        ОДНОСТОРОННИЙ, обратно такая задача уже не
    //                        возвращается и никак с исходной строкой не
    //                        связана (см. ТЗ).
    function TaskActionsWidget(checkPos, text, checked){
      this.checkPos = checkPos;
      this.text = text;
      this.checked = !!checked;
    }
    TaskActionsWidget.prototype = Object.create(WidgetType.prototype);
    TaskActionsWidget.prototype.eq = function(other){
      return other.checkPos === this.checkPos && other.text === this.text && other.checked === this.checked;
    };
    // как и у ImageWidget выше — клики/т.п. по кнопкам обрабатываются
    // самим виджетом напрямую, CodeMirror их трогать не должен (иначе
    // попытался бы поставить курсор туда же, куда кликнули)
    TaskActionsWidget.prototype.ignoreEvent = function(){ return true; };
    TaskActionsWidget.prototype.toDOM = function(){
      var self = this;
      var wrap = document.createElement("span");
      wrap.className = "task-actions cm-md-task-actions";
      // кнопки лежат в .task-actions-l — так же, как у карточки обычной задачи (my.js taskCardize)
      var left = document.createElement("span");
      left.className = "task-actions-l";
      wrap.appendChild(left);
      // «Копировать» — у любой задачи-строки (в т.ч. отмеченной), как .task-copy-btn у обычной задачи
      var copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "task-icon-btn cm-md-task-copy-btn";
      copyBtn.title = "Копировать";
      copyBtn.innerHTML = COPY_ICON_SVG;
      copyBtn.addEventListener("click", function(ev){
        ev.preventDefault();
        if(!self.text) return;
        try{ window.LTCopyText(self.text); }
        catch(e){
          try{ if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(self.text); }catch(e2){}
        }
      });
      // «В архив» и «Перенести» — только у ещё не отмеченной задачи
      if(!self.checked){
        var doneBtn = document.createElement("button");
        doneBtn.type = "button";
        doneBtn.className = "task-icon-btn cm-md-task-done-btn";
        doneBtn.title = "В архив";
        doneBtn.innerHTML = CHECK_ICON_SVG;
        doneBtn.addEventListener("click", function(ev){
          ev.preventDefault();
          if(createArchivedTaskWithText) createArchivedTaskWithText(self.text);
          if(cmView){
            cmView.dispatch({ changes: { from: self.checkPos, to: self.checkPos + 1, insert: "x" } });
          }
        });
        left.appendChild(doneBtn);
        if(openTaskMoveTargetPicker){
          var moveBtn = document.createElement("button");
          moveBtn.type = "button";
          moveBtn.className = "task-icon-btn cm-md-task-move-btn";
          moveBtn.title = "Перенести";
          moveBtn.innerHTML = ARROW_MOVE_ICON_SVG;
          moveBtn.addEventListener("click", function(ev){
            ev.preventDefault();
            openTaskMoveTargetPicker(self.text);
          });
          left.appendChild(moveBtn);
        }
      }
      left.appendChild(copyBtn);
      return wrap;
    };

    // ---- карточка задачи в заметке (см. «ЗАДАЧИ В ЗАМЕТКЕ» выше): вместо всей строки «- [ ] текст {{task:id}}». Содержимое рисует my.js
    // (deps.noteTasks.mount) и перерисовывает при каждом изменении записи; сам виджет ничего не хранит, кроме id и запасного текста строки.
    function NoteTaskCardWidget(id, text, checked){ this.id = id; this.text = text; this.checked = !!checked; }
    NoteTaskCardWidget.prototype = Object.create(WidgetType.prototype);
    NoteTaskCardWidget.prototype.eq = function(o){
      if(o.id !== this.id) return false;
      var info = noteTasksApi ? noteTasksApi.info(this.id) : null;
      if(info && info.kind === "live") return true; // карточка живая: вид берётся из записи, правка строки-зеркала её не пересоздаёт
      return o.text === this.text && o.checked === this.checked;
    };
    NoteTaskCardWidget.prototype.ignoreEvent = function(){ return true; };
    NoteTaskCardWidget.prototype.toDOM = function(){
      var wrap = document.createElement("span");
      wrap.className = "cm-md-taskcard-wrap";
      var entry = { wrap: wrap, id: this.id, text: this.text, checked: this.checked, sig: null, ro: null, dead: false };
      wrap.mdTaskCard = entry;
      registerNoteTaskCard(entry);
      scheduleMountNoteTaskCard(entry, 0);
      return wrap;
    };
    NoteTaskCardWidget.prototype.destroy = function(dom){
      var e = dom && dom.mdTaskCard;
      if(e) unregisterNoteTaskCard(e);
    };
    var noteTaskCardLineDeco = Decoration.line({ attributes: { class: "cm-md-taskcard-line" } });

    var headingLineDeco = [
      Decoration.line({ attributes: { class: "cm-md-h1" } }),
      Decoration.line({ attributes: { class: "cm-md-h2" } }),
      Decoration.line({ attributes: { class: "cm-md-h3" } })
    ];
    var boldMark = Decoration.mark({ class: "cm-md-bold" });
    var italicMark = Decoration.mark({ class: "cm-md-italic" });
    var highlightMark = Decoration.mark({ class: "cm-md-mark" });
    // зачёркнутый ("~~текст~~") / подчёркнутый ("++текст++" — своё
    // обозначение, см. кнопки "Ч"/"П" в renderEditorScreen и ТЗ
    // пользователя от 31.08).
    var strikeMark = Decoration.mark({ class: "cm-md-strike" });
    var underlineMark = Decoration.mark({ class: "cm-md-underline" });
    var linkMark = Decoration.mark({ class: "cm-md-link" });
    // ссылка на Библию, найденная в свободном тексте ("Матфея 5:3" и т.п.,
    // см. SCRIPTURE_RE/findScriptureRefAt выше) — используется ТОТ ЖЕ
    // класс ("auto-link scripture-link"), что и везде в проекте (см.
    // единое правило .auto-link.scripture-link в components.css и
    // scripturifyHtml/initAutoScriptureLinks в my.js) — один стиль
    // ссылки на Библию везде, а не отдельный для блокнота. Сам клик
    // обрабатывается в handleMouseDown ниже.
    var scriptureLinkMark = Decoration.mark({ class: "auto-link scripture-link" });
    var quoteLineDeco = Decoration.line({ attributes: { class: "cm-md-quote" } });
    // строка-задача (см. TASK_LINE_RE выше) — отдельно для отмеченной и
    // не отмеченной (разное оформление текста, см. components.css), плюс
    // ДВЕ отдельные строчные decoration для верхнего/нижнего разделителя
    // (см. .cm-md-task-sep-top/-bottom в components.css) — добавляются
    // НЕЗАВИСИМО друг от друга и не на каждую строку-задачу, а только с
    // той стороны, где соседняя строка документа НЕ такая же задача (см.
    // prevIsTaskLine/nextIsTaskLine в buildDecorations ниже) — так у двух
    // идущих подряд задач между ними остаётся ровно ОДИН разделитель, а не
    // два слипшихся (см. ТЗ пользователя от 30.08).
    var taskLineDecoUnchecked = Decoration.line({ attributes: { class: "cm-md-task-line cm-md-task-unchecked" } });
    var taskLineDecoChecked = Decoration.line({ attributes: { class: "cm-md-task-line cm-md-task-checked" } });
    var taskSepTopDeco = Decoration.line({ attributes: { class: "cm-md-task-sep-top" } });
    var taskSepBottomDeco = Decoration.line({ attributes: { class: "cm-md-task-sep-bottom" } });
    // "красная строка" — отступ первой строки абзаца (см. ТЗ: примерно
    // 2 пробела), только у обычного текста (не у заголовков/цитат/списков,
    // у них уже своя, другая логика начала строки)
    var paraStartLineDeco = Decoration.line({ attributes: { class: "cm-md-para-start" } });
    // нумерованный список ("1. ", "2. ", ... или "1) ", "2) ", ...) — в
    // отличие от маркера "-"/"*" сама цифра НЕ скрывается (порядковый
    // номер — это содержимое, а не просто оформление), только красится тем
    // же цветом, что и маркер "•" у обычного списка.
    var numListMark = Decoration.mark({ class: "cm-md-bullet" });
    // строка ЛЮБОГО пункта списка — маркированного ("-"/"*") или
    // нумерованного ("1.", "2.", ...) — получает и "красную строку" (та же
    // .cm-md-para-start, что и у обычного абзаца, но применяется к
    // КАЖДОМУ пункту, а не только к первой строке после пустой), и
    // отдельный класс с отступом МЕЖДУ пунктами (.cm-md-list-line в
    // components.css) — без него соседние пункты списка визуально
    // склеивались в один абзац, если между ними нет пустой строки.
    var listLineDeco = Decoration.line({ attributes: { class: "cm-md-para-start cm-md-list-line" } });
    // пустая строка между абзацами — уменьшенный межстрочный интервал (см.
    // .cm-md-blank-line в components.css), чтобы промежуток между абзацами
    // был вдвое компактнее обычного расстояния между строками
    var blankLineDeco = Decoration.line({ attributes: { class: "cm-md-blank-line" } });
    // строка, ЦЕЛИКОМ состоящая из одной картинки ("![[имя]]", возможно с
    // пробелами вокруг) — реальный видимый размер задаёт сама картинка
    // (виджет), а обычный line-height строки (как у текстовой строки)
    // сверху добавлял ЛИШНЕЕ зарезервированное место над и под ней — это
    // и была основная причина большого отступа, а не margin у
    // .cm-md-image-wrap (см. components.css); line-height:0 у самой строки
    // убирает этот лишний зазор, оставляя только собственные размеры
    // картинки и её небольшой margin.
    var imageLineDeco = Decoration.line({ attributes: { class: "cm-md-image-line" } });
    // строка целиком из таймеров (см. NOTE_TIMER_ONLY_RE): как у картинки, пустая высота строки не нужна — карточка плавает слева
    var timerLineDeco = Decoration.line({ attributes: { class: "cm-md-timer-line" } });
    // строка целиком из вложений-файлов (видео-плеер, карточка файла): как у картинки, пустая высота строки не нужна
    var fileLineDeco = Decoration.line({ attributes: { class: "cm-md-file-line" } });
    var hideDeco = Decoration.replace({});
    var bulletDeco = Decoration.replace({ widget: bulletWidgetInstance });
    // строка метаданных (дата создания/редактирования, см. META_LINE_RE
    // выше в начале модуля) — ВСЕГДА первая строка документа, если есть.
    // В режиме "без кода" полностью скрывается (сами даты показаны
    // отдельным нередактируемым полем #mdEditorDatesRow, см.
    // renderEditorScreen/refreshDatesField) — ТЗ пользователя от 04.09:
    // "отображать можно, разве что в коде, в тексте не нужно".
    var META_LINE_EXACT_RE = /^%%meta:\d{2}\.\d{2}\.\d{4}:\d{2}\.\d{2}\.\d{4}(?::\d{2}\.\d{2}\.\d{4})?%%$/;
    // Возврат к line-декорации + CSS-классу (.cm-md-meta-hidden в
    // components.css, display:none — правило там ЕСТЬ и работает).
    // Предыдущая попытка (Decoration.replace с block:true) ломала
    // редактор с первого же нажатия клавиши: CodeMirror 6 запрещает
    // блочные decorations, объявленные из ViewPlugin ("RangeError: Block
    // decorations may not be specified via plugins") — их можно отдавать
    // только из StateField. Настоящая причина видимости строки была не
    // в CSS и не в способе скрытия, а в стартовой позиции курсора (см.
    // initialPos/minCursorPos в mountEditor) — она уже исправлена.
    var hiddenMetaLineDeco = Decoration.line({ attributes: { class: "cm-md-meta-hidden" } });

    function decorateLine(builder, lineText, lineFrom, isParaStart, prevIsTaskLine, nextIsTaskLine){
      if(lineText.trim() === ""){
        builder.add(lineFrom, lineFrom, blankLineDeco);
        return;
      }
      var claims = [];
      function tryClaim(start, end, emit){
        for(var i = 0; i < claims.length; i++){
          if(start < claims[i].end && end > claims[i].start) return;
        }
        claims.push({ start: start, end: end, emit: emit });
      }
      function scanPair(regex, delimLen, markDeco){
        var m;
        regex.lastIndex = 0;
        while((m = regex.exec(lineText))){
          (function(a, b){
            tryClaim(a, b, function(){
              builder.add(lineFrom + a, lineFrom + a + delimLen, hideDeco);
              builder.add(lineFrom + a + delimLen, lineFrom + b - delimLen, markDeco);
              builder.add(lineFrom + b - delimLen, lineFrom + b, hideDeco);
            });
          })(m.index, m.index + m[0].length);
          if(m[0].length === 0) regex.lastIndex++;
        }
      }

      var mHead = /^(#{1,3})(\s+)/.exec(lineText);
      var mQuote = null, mList = null, mNum = null, mTask = null, taskChecked = false, taskBoundId = null;
      // строка целиком — одна картинка (без остального текста рядом);
      // проверяется независимо от остальной цепочки mHead/mQuote/mList/
      // mNum ниже, конфликтов с ними быть не может (эти маркеры никогда
      // не начинаются с "![[")
      var mImgOnly = /^\s*!\[\[[^\[\]\n]+\]\]\s*$/.test(lineText);
      if(mHead){
        var hideEnd = mHead[0].length;
        tryClaim(0, hideEnd, function(){
          builder.add(lineFrom, lineFrom + hideEnd, hideDeco);
        });
      } else {
        mQuote = /^(\s*>+ ?)/.exec(lineText);
        if(mQuote){
          var qEnd = mQuote[0].length;
          tryClaim(0, qEnd, function(){
            builder.add(lineFrom, lineFrom + qEnd, hideDeco);
          });
        } else {
          // "- [ ] текст" / "- [x] текст" — проверяется РАНЬШЕ обычного
          // маркированного списка ниже (иначе "[ ]"/"[x]" остались бы
          // просто текстом внутри обычного пункта списка, см. ТЗ)
          mTask = TASK_LINE_RE.exec(lineText);
          if(mTask){
            taskChecked = mTask[2] === "x" || mTask[2] === "X";
            // скрывается ВЕСЬ маркер целиком — "- [ ] "/"- [x] " (кнопки и
            // разделители вместо него достраивает decoration строки ниже,
            // см. taskLineDecoUnchecked/taskLineDecoChecked и
            // TaskActionsWidget выше)
            var tHideEnd = mTask[1].length + 1 + mTask[3].length;
            var tTok = noteTasksApi ? NOTE_TASK_TOKEN_RE.exec(mTask[4]) : null;
            if(tTok){
              // задача, привязанная к записи (метка {{task:id}}): вся строка целиком — карточка этой задачи
              taskBoundId = tTok[1];
              var bText = mTask[4].slice(0, tTok.index).replace(/\s+$/, "");
              tryClaim(0, lineText.length, function(){
                builder.add(lineFrom, lineFrom + lineText.length, Decoration.replace({ widget: new NoteTaskCardWidget(taskBoundId, bText, taskChecked) }));
              });
            }else{
              tryClaim(0, tHideEnd, function(){
                builder.add(lineFrom, lineFrom + tHideEnd, hideDeco);
              });
            }
          } else {
            mList = /^(\s*)([-*])(\s+)/.exec(lineText);
            if(mList){
              var s = mList[1].length, e = mList[0].length;
              tryClaim(s, e, function(){
                builder.add(lineFrom + s, lineFrom + e, bulletDeco);
              });
            } else {
              mNum = /^(\s*)(\d{1,4}[.)])(\s+)/.exec(lineText);
              if(mNum){
                var nMarkStart = mNum[1].length, nMarkEnd = nMarkStart + mNum[2].length;
                tryClaim(nMarkStart, nMarkEnd, function(){
                  builder.add(lineFrom + nMarkStart, lineFrom + nMarkEnd, numListMark);
                });
              }
            }
          }
        }
      }

      // встроенная картинка — раньше остальных scanPair (в т.ч. раньше
      // обычных [[ссылок]]), чтобы "!" тоже попал в claim и вся запись
      // ![[имя]] целиком превратилась в widget, а не в скрытый "!" рядом
      // с обычной decorированной ссылкой на несуществующую заметку
      var imgRe = /!\[\[([^\[\]\n]+)\]\]/g, mImg;
      imgRe.lastIndex = 0;
      while((mImg = imgRe.exec(lineText))){
        (function(a, b, imgName){
          tryClaim(a, b, function(){
            builder.add(lineFrom + a, lineFrom + b, Decoration.replace({ widget: getImageWidget(imgName) }));
          });
        })(mImg.index, mImg.index + mImg[0].length, mImg[1].trim());
        if(mImg[0].length === 0) imgRe.lastIndex++;
      }

      // таймеры `{{timer:id|секунды|название}}` — тоже раньше остальной разметки: вся запись целиком становится карточкой
      var tmRe = new RegExp(NOTE_TIMER_TOKEN_SRC, "g"), mTm;
      while((mTm = tmRe.exec(lineText))){
        (function(a, b, id, sec, title){
          tryClaim(a, b, function(){
            builder.add(lineFrom + a, lineFrom + b, Decoration.replace({ widget: getTimerWidget(id, sec, title) }));
          });
        })(mTm.index, mTm.index + mTm[0].length, mTm[1], parseInt(mTm[2], 10) || 0, mTm[3]);
      }

      // вложения-файлы `⟦id|имя⟧` (видео-плеер, карточка файла) — тоже раньше остальной разметки
      var nfRe = noteFileTokenRe(), mNf;
      if(nfRe && window.TaskFiles.mountNote){
        while((mNf = nfRe.exec(lineText))){
          (function(a, b, id, nm){
            tryClaim(a, b, function(){
              builder.add(lineFrom + a, lineFrom + b, Decoration.replace({ widget: getNoteFileWidget(id, nm) }));
            });
          })(mNf.index, mNf.index + mNf[0].length, mNf[1], mNf[2]);
        }
      }

      // ссылки на Библию ("Матфея 5:3", "Быт. 1:1-2" и т.п.) — раньше
      // обычных **жирный**/*курсив* и т.д., чтобы служебные символы
      // разметки внутри найденной ссылки (крайне маловероятно, но
      // возможно) не перехватили её часть себе
      if(scriptureSpans){
        scriptureSpans(lineText).forEach(function(sp){
          tryClaim(sp.start, sp.end, function(){
            builder.add(lineFrom + sp.start, lineFrom + sp.end, scriptureLinkMark);
          });
        });
      }

      // обычные ссылки http(s)://, www. (тот же приём "заявок", что и у
      // остальных блоков decorateLine) — строго ПОСЛЕ ссылок на Библию и
      // ПЕРЕД scanPair(**жирный** и т.д.) ниже: иначе "_"/"*", случайно
      // попавшие в query-строку URL, перехватились бы italic-регэкспами
      // раньше, чем URL успеет заявить на себя весь диапазон. Заголовок —
      // через deps.autoLinkTitle (см. my.js): для YouTube асинхронно (сеть,
      // временная заглушка на время загрузки), для остального сразу.
      var urlRe = /((?:https?:\/\/|www\.)[^\s<]+)/gi, mUrl;
      var LINKIFY_TRAIL_RE = /[.,;:!?)\]}'"]+$/; // тот же паттерн отсечения хвостовой пунктуации, что и в my.js
      urlRe.lastIndex = 0;
      while((mUrl = urlRe.exec(lineText))){
        (function(raw0, a){
          var trailM = raw0.match(LINKIFY_TRAIL_RE);
          var trail = trailM ? trailM[0] : "";
          var core = trail ? raw0.slice(0, raw0.length - trail.length) : raw0;
          if(!core) return;
          var b = a + core.length;
          tryClaim(a, b, function(){
            var href = /^https?:\/\//i.test(core) ? core : "https://" + core;
            var info = deps.autoLinkTitle ? deps.autoLinkTitle(href) : { text: href };
            builder.add(lineFrom + a, lineFrom + b, Decoration.replace({ widget: getLinkWidget(href, info.text) }));
          });
        })(mUrl[0], mUrl.index);
        if(mUrl[0].length === 0) urlRe.lastIndex++;
      }

      scanPair(/\*\*([^*\n]+?)\*\*/g, 2, boldMark);
      scanPair(/==([^=\n]+?)==/g, 2, highlightMark);
      scanPair(/~~([^~\n]+?)~~/g, 2, strikeMark);
      scanPair(/\+\+([^+\n]+?)\+\+/g, 2, underlineMark);
      scanPair(/\[\[([^\[\]\n]+)\]\]/g, 2, linkMark);
      scanPair(/\*([^*\n]+?)\*/g, 1, italicMark);
      scanPair(/_([^_\n]+?)_/g, 1, italicMark);

      claims.sort(function(a, b){ return a.start - b.start; });
      if(mHead) builder.add(lineFrom, lineFrom, headingLineDeco[mHead[1].length - 1]);
      else if(mQuote) builder.add(lineFrom, lineFrom, quoteLineDeco);
      else if(mTask && taskBoundId){
        builder.add(lineFrom, lineFrom, noteTaskCardLineDeco);
      }
      else if(mTask){
        builder.add(lineFrom, lineFrom, taskChecked ? taskLineDecoChecked : taskLineDecoUnchecked);
        // разделитель сверху/снизу — только там, где соседняя строка сама
        // не такая же задача (см. пояснение у taskSepTopDeco выше)
        if(!prevIsTaskLine) builder.add(lineFrom, lineFrom, taskSepTopDeco);
        if(!nextIsTaskLine) builder.add(lineFrom, lineFrom, taskSepBottomDeco);
      }
      else if(mList) builder.add(lineFrom, lineFrom, listLineDeco);
      else if(mNum) builder.add(lineFrom, lineFrom, listLineDeco);
      else if(mImgOnly) builder.add(lineFrom, lineFrom, imageLineDeco);
      else if(NOTE_TIMER_ONLY_RE.test(lineText)) builder.add(lineFrom, lineFrom, timerLineDeco);
      else if(NOTE_FILE_ONLY_RE.test(lineText) && window.TaskFiles && window.TaskFiles.mountNote) builder.add(lineFrom, lineFrom, fileLineDeco);
      else if(isParaStart) builder.add(lineFrom, lineFrom, paraStartLineDeco);
      claims.forEach(function(c){ c.emit(); });
      // кнопки "✓"/"→" — только у ещё не отмеченной задачи (см. пояснение
      // у TaskActionsWidget выше), точкой в самом конце строки, чтобы
      // "подверстывались" к тексту тем же приёмом, что и .task-actions на
      // вкладках задач (float:right, см. components.css)
      if(mTask && !noteTasksApi){ // старые кнопки «в архив»/«перенести» — только если my.js не передал deps.noteTasks (иначе строка станет настоящей задачей)
        var widgetPos = lineFrom + lineText.length;
        builder.add(widgetPos, widgetPos, Decoration.widget({
          widget: new TaskActionsWidget(lineFrom + mTask[1].length, mTask[4], taskChecked),
          side: 1
        }));
      }
    }

    function buildDecorations(view){
      var builder = new RangeSetBuilder();
      var doc = view.state.doc;
      for(var i = 0; i < view.visibleRanges.length; i++){
        var vr = view.visibleRanges[i];
        var pos = vr.from;
        for(;;){
          var line = doc.lineAt(pos);
          // начало абзаца: непустая строка, а перед ней — пустая строка,
          // ЛИБО самое начало документа, ЛИБО (специально для этого) сразу
          // заголовок ("# ...") или строка-иллюстрация ("![[имя]]") без
          // пустой строки-разделителя — раньше в этих двух случаях красная
          // строка не появлялась, хотя абзац фактически начинался заново
          // сразу после заголовка/картинки. Смотрим соседнюю строку
          // напрямую по документу, а не по уже пройденным строкам этого
          // цикла, чтобы работало одинаково с любого места прокрутки, а не
          // только с самого верха заметки.
          // строка метаданных (см. META_LINE_EXACT_RE выше) — только если
          // она реально первая строка документа, полностью скрывается,
          // остальная разметка/decorations для неё не считаются
          if(line.from === 0 && META_LINE_EXACT_RE.test(line.text)){
            builder.add(line.from, line.from, hiddenMetaLineDeco);
            if(line.to >= vr.to || line.to >= doc.length) break;
            pos = line.to + 1;
            continue;
          }
          var isParaStart = line.text.trim() !== "";
          if(isParaStart && line.from !== 0){
            var prevText = doc.lineAt(line.from - 1).text;
            isParaStart = prevText.trim() === "" ||
              /^(#{1,3})(\s+)/.test(prevText) ||
              /^\s*!\[\[[^\[\]\n]+\]\]\s*$/.test(prevText) ||
              NOTE_FILE_ONLY_RE.test(prevText) ||
              // скрытая строка метаданных (см. выше) не должна считаться
              // "непустым" предыдущим абзацем — иначе самый первый видимый
              // абзац заметки навсегда терял бы "красную строку"
              (doc.lineAt(line.from - 1).from === 0 && META_LINE_EXACT_RE.test(prevText));
          }
          // соседняя строка документа (не обязательно видимая) — тоже
          // задача "- [ ]"/"- [x]"? см. taskSepTopDeco/taskSepBottomDeco
          // выше: разделитель между двумя задачами подряд должен быть
          // только один, а не два слипшихся.
          var prevIsTaskLine = line.from !== 0 && TASK_LINE_RE.test(doc.lineAt(line.from - 1).text);
          var nextIsTaskLine = line.to < doc.length && TASK_LINE_RE.test(doc.lineAt(line.to + 1).text);
          decorateLine(builder, line.text, line.from, isParaStart, prevIsTaskLine, nextIsTaskLine);
          if(line.to >= vr.to || line.to >= doc.length) break;
          pos = line.to + 1;
        }
      }
      return builder.finish();
    }

    function Plugin(view){ this.decorations = buildDecorations(view); }
    Plugin.prototype.update = function(u){
      if(u.docChanged || u.viewportChanged) this.decorations = buildDecorations(u.view);
    };

    return ViewPlugin.fromClass(Plugin, { decorations: function(p){ return p.decorations; } });
  }

  function handleMouseDown(ev, view){
    if(ev.button !== 0 || ev.altKey || ev.ctrlKey || ev.metaKey) return false;
    // Клик-переход по [[ссылкам]]/стихам работает только в режиме
    // просмотра ("глаз", codeMode === false). В режиме кода текст
    // редактируется как есть (видна и синтаксическая обвязка "[[",
    // "![[" и т.п.) — переход по клику там мешает ставить курсор,
    // поэтому в codeMode целиком отключён (ТЗ пользователя от 06.09).
    if(codeMode) return false;
    var pos = view.posAtCoords({ x: ev.clientX, y: ev.clientY });
    if(pos == null) return false;
    var line = view.state.doc.lineAt(pos);
    var offset = pos - line.from;
    // (?<!!) — не совпадать с внутренней частью "![[имя]]" (встроенная
    // картинка): без этого клик по картинке (виджет в режиме просмотра
    // мапится курсором на "[[имя]]" внутри "![[имя]]") ошибочно попадал
    // сюда как обычная ссылка на заметку и, если такой заметки не было,
    // создавал пустой документ через handleLinkClick. Картинки кликом
    // никогда не должны открывать/создавать заметку — ни в режиме кода,
    // ни в режиме просмотра (в режиме кода сюда не доходит из-за
    // возврата выше, а в режиме просмотра — благодаря этому лукбихайнду).
    var re = /(?<!!)\[\[([^\[\]\n]+)\]\]/g;
    var m;
    while((m = re.exec(line.text))){
      var a = m.index, b = a + m[0].length;
      if(offset >= a && offset <= b){
        ev.preventDefault();
        handleLinkClick(m[1]);
        return true;
      }
    }
    var scr = findScriptureRefAt(line.text, offset);
    if(scr){
      ev.preventDefault();
      openScriptureLink(scr);
      return true;
    }
    return false;
  }

  function setCodeMode(value){
    codeMode = value;
    if(!cmView || !cmModules || !livePreviewCompartment) return;
    cmView.dispatch({
      effects: livePreviewCompartment.reconfigure(codeMode ? [] : [makeLivePreviewExtension(cmModules)])
    });
  }

  // ---------------------------------------------------------------------
  // Поиск вхождений слов из searchHighlightWords в тексте документа —
  // тот же алгоритм префиксного совпадения по границам слова, что и в
  // search.js (ищем "заметка"/"заметки" по префиксу "заметк"): слово
  // документа подходит, если оно НАЧИНАЕТСЯ с одного из искомых слов.
  // Возвращает массив {from,to} по всем найденным словам, отсортированный
  // по позиции — ровно то, что нужно RangeSetBuilder ниже (принимает
  // диапазоны только по возрастанию, без пересечений).
  // ---------------------------------------------------------------------
  var SEARCH_WORD_TOKEN_RE = /[a-zA-Zа-яёА-ЯЁ0-9]+/g;
  function findSearchHighlightRanges(text, words){
    var ranges = [];
    if(!text || !words || !words.length) return ranges;
    SEARCH_WORD_TOKEN_RE.lastIndex = 0;
    var m;
    while((m = SEARCH_WORD_TOKEN_RE.exec(text))){
      var lower = m[0].toLowerCase();
      for(var i = 0; i < words.length; i++){
        if(lower.indexOf(words[i]) === 0){
          ranges.push({ from: m.index, to: m.index + m[0].length });
          break;
        }
      }
    }
    return ranges;
  }

  function mountEditor(){
    var hostAtCallTime = document.getElementById("mdEditorHost");
    if(!hostAtCallTime || !openFile) return;
    var fileAtMountTime = openFile;
    loadCM().then(function(cm){
      // вкладку могли закрыть/переключить заметку, пока грузился CodeMirror
      var host = document.getElementById("mdEditorHost");
      if(!host || openFile !== fileAtMountTime) return;
      if(cmView && host.contains(cmView.dom)) return; // уже собран (параллельный mountEditor)
      try{
        var EditorState = cm.state.EditorState;
        var EditorView = cm.view.EditorView;
        var Compartment = cm.state.Compartment;
        var keymap = cm.view.keymap;
        var history = cm.commands.history, historyKeymap = cm.commands.historyKeymap;
        var defaultKeymap = cm.commands.defaultKeymap, indentWithTab = cm.commands.indentWithTab;

        livePreviewCompartment = new Compartment();
        var extensions = [
          history(),
          keymap.of(defaultKeymap.concat(historyKeymap, [indentWithTab])),
          EditorView.lineWrapping,
          livePreviewCompartment.of(codeMode ? [] : [makeLivePreviewExtension(cm)]),
          EditorView.updateListener.of(function(u){
            if(u.docChanged){
              scheduleAutosave();
              scheduleLinksFieldRefresh();
            }
            if(u.docChanged || u.selectionSet) scheduleDocStateSave();
            if(noteTasksApi && (u.docChanged || u.selectionSet)) scheduleNoteTaskReconcile(700); // задачи в заметке: привязка новых строк, сверка текста/отметки с записью
          }),
          EditorView.domEventHandlers({ mousedown: handleMouseDown })
        ];
        // Декоративная подсветка слов, найденных через вкладку "Поиск" (см.
        // openNoteById/searchHighlightWords выше) — отдельный, независимый
        // от makeLivePreviewExtension слой decorations: считается ОДИН раз
        // от текста документа на момент открытия (обычное чтение результата
        // поиска, а не одновременное редактирование с подсветкой вживую), не
        // влияет ни на сам текст, ни на остальные decorations. Полностью
        // decoration-only (Decoration.mark, без replace/widget), поэтому
        // безопасно накладывается поверх любого из markdown-декораций выше.
        if(searchHighlightForNoteId === openFile.id && searchHighlightWords.length){
          var Decoration = cm.view.Decoration;
          var RangeSetBuilder = cm.state.RangeSetBuilder;
          var hlBuilder = new RangeSetBuilder();
          var hlMark = Decoration.mark({ class: "search-highlight-mark" });
          findSearchHighlightRanges(openFile.text, searchHighlightWords).forEach(function(r){
            hlBuilder.add(r.from, r.to, hlMark);
          });
          extensions.push(EditorView.decorations.of(hlBuilder.finish()));
        }
        // Курсор по умолчанию (cursorPos не задан/равен 0) не должен
        // попадать НИЖЕ конца скрытой строки метаданных — иначе он
        // физически стоит в самом начале документа, то есть внутри этой
        // строки (визуально она скрыта, display:none в components.css,
        // но позиция в документе никуда не делась). Первый же набранный
        // символ вставлялся прямо туда, портил точный формат
        // "%%meta:...%%" и строка становилась видимой — баг найден
        // пользователем 05.09 ("отображается после начала
        // редактирования"), причина была не в CSS, а именно в стартовой
        // позиции курсора.
        var metaMatchForCursor = META_LINE_RE.exec(openFile.text || "");
        var minCursorPos = metaMatchForCursor ? metaMatchForCursor[0].length : 0;
        var initialPos = Math.max(minCursorPos, Math.min(openFile.cursorPos || 0, openFile.text.length));
        var state = EditorState.create({ doc: openFile.text, selection: { anchor: initialPos }, extensions: extensions });
        cmView = new EditorView({ state: state, parent: host });
        bindNoteHoldMarker(cmView); // маркер по удержанию в режиме чтения (14.10)
        if(noteTasksApi) scheduleNoteTaskReconcile(300); // задачи в заметке: при открытии строки сверяются с записями
        mountDayCalendar(host); // ежедневная заметка: календарь на сегодня справа
        // Ширина редактора может измениться не только от ввода текста
        // (что и так пересчитывает decorations) — поворот планшета,
        // изменение ширины окна настроек (layoutSettingsModal в my.js) и
        // т.п. тоже должны пересчитать float/block-режим у уже
        // вставленных картинок (см. cm-md-image-float в components.css).
        if(mdEditorImageResizeObserver){ mdEditorImageResizeObserver.disconnect(); mdEditorImageResizeObserver = null; }
        if(typeof ResizeObserver !== "undefined"){
          mdEditorImageResizeObserver = new ResizeObserver(function(){ relayoutImageFloats(host); });
          mdEditorImageResizeObserver.observe(host);
        }
        // Обычная прокрутка БЕЗ клика/движения курсора (просто чтение) тоже
        // должна запоминаться — иначе "то же место" остаётся только позицией
        // курсора, которая при чтении не меняется вовсе (см. ТЗ пользователя
        // от 01.09, пункт 1: после сворачивания/возврата вкладки заметка
        // оказывалась прокручена в начало, хотя курсор и правда стоял там же,
        // где его в последний раз кто-то поставил).
        // ИСПРАВЛЕНО (01.09, вторая попытка): слушать нужно НЕ
        // cmView.scrollDOM (у .cm-editor нет ограничения по высоте, он
        // растёт на весь текст и физически никогда не скроллится — см.
        // currentScrollPercent выше), а #settingsTabContent — реальный
        // прокручиваемый элемент вкладки. Слушатель снимается в
        // destroyEditor() при уходе с заметки/вкладки, чтобы не копились
        // дубликаты при каждом повторном mountEditor().
        var scrollContainer = document.getElementById("settingsTabContent");
        if(scrollContainer){
          if(mdEditorScrollContainer && mdEditorScrollHandler){
            mdEditorScrollContainer.removeEventListener("scroll", mdEditorScrollHandler);
          }
          mdEditorScrollHandler = function(){ scheduleDocStateSave(); };
          mdEditorScrollContainer = scrollContainer;
          scrollContainer.addEventListener("scroll", mdEditorScrollHandler, { passive: true });
        }
        // Восстановление позиции при открытии/перемонтировании —
        // приоритет у сохранённого процента прокрутки (openFile.
        // scrollPercent), а если его нет (совсем новая заметка) —
        // scrollIntoView по позиции курсора. (Пробовали cmView.
        // scrollSnapshot() — не годится для нашего случая, см. комментарий
        // в flushDocStateNow: он работает только с прокруткой самого
        // редактора, а не объемлющего #settingsTabContent.)
        var restorePercent = openFile.scrollPercent;
        requestAnimationFrame(function(){
          if(!cmView) return;
          var sc = document.getElementById("settingsTabContent");
          var max = sc ? sc.scrollHeight - sc.clientHeight : 0;
          if(sc && typeof restorePercent === "number" && max > 0){
            sc.scrollTop = restorePercent * max;
          } else {
            cmView.dispatch({ effects: EditorView.scrollIntoView(initialPos, { y: "center" }) });
          }
        });
      }catch(e){
        setStatus("Не удалось запустить редактор: " + (e && e.message ? e.message : e), true);
      }
    }).catch(function(e){
      setStatus("Не удалось загрузить редактор: " + (e && e.message ? e.message : e) + ". Повторяю автоматически…", true);
      scheduleEditorAutoRetry(fileAtMountTime);
    });
  }

  // Сброс несохранённых правок и немедленная отправка в облако ПЕРЕД
  // уходом вкладки в фон/закрытием (раздел 4.1 ТЗ: "переключение вкладки
  // настроек, сворачивание приложения" — тот же список случаев, что и у
  // flushPendingSyncNow в my.js).
  document.addEventListener("visibilitychange", function(){
    if(document.visibilityState === "hidden"){
      flushAutosaveNow();
      flushNotesCacheNow();
      binding.pushNow({keepalive:true});
    }
  });
  window.addEventListener("pagehide", function(){
    flushAutosaveNow();
    flushNotesCacheNow();
    binding.pushNow({keepalive:true});
  });

  // ---------------------------------------------------------------------
  // ТЗ пользователя от 20.09: «когда я сворачиваю приложение, а у меня
  // открыта заметка, отображается белый экран; если сменить вкладку и
  // вернуться — заметка снова нормально отображается». Область заметки —
  // сам #settingsTabContent (у .cm-scroller overflow:visible, редактор
  // растёт на весь текст и не прокручивается сам, см. components.css), а
  // CodeMirror рисует только те строки, что попадают во «вьюпорт», который
  // он меряет через rAF/наблюдатели — пока страница свёрнута, они стоят, и
  // на возврате измерение остаётся устаревшим: строки не дорисованы (пустая
  // область). Уход на другую вкладку и возврат лечит это тем, что редактор
  // собирается заново — то же самое (мягко, по необходимости) делаем сами:
  //   1) сразу на возврате — принудительное измерение CodeMirror + пинок
  //      перерисовки области (display none/back с возвратом scrollTop);
  //   2) через 150 и 600 мс проверяем, что видимые строки реально есть; если
  //      область по-прежнему пуста — remountEditorInPlace (как при возврате
  //      с другой вкладки: текст/курсор/прокрутка сохранены и восстановлены).
  // Здоровый редактор не трогаем (в т.ч. пока открыт системный выбор картинки
  // для скрепки — на возврате из него строки на месте и перемонтирования нет).
  // Диагностика — в панель отладки (Debug.log, если включена галочка).
  // ---------------------------------------------------------------------
  // Положение экрана (ТЗ пользователя от 20.09, второй заход: «нужно, чтобы
  // сохранялось предыдущее положение экрана, а не просто перерисовка»): ровно
  // то место, где заметка была прокручена, запоминается В МОМЕНТ сворачивания
  // (scrollBeforeHide, в пикселях — не в процентах, как при возврате с другой
  // вкладки: процент считается от высоты, которую CodeMirror ещё только
  // оценивает, и после сборки редактора «уезжает») и возвращается на возврате
  // и после перемонтирования. Если пользователь успел сам коснуться экрана
  // (touchstart/wheel/keydown) — его прокрутку не трогаем.
  var resumeRepairTimers = [];
  var scrollBeforeHide = null;
  var userTouchedSinceResume = false;
  ["touchstart", "wheel", "keydown"].forEach(function(evName){
    document.addEventListener(evName, function(){ userTouchedSinceResume = true; scrollBeforeHide = null; }, true);
  });
  function editorIsShown(){
    var host = document.getElementById("mdEditorHost");
    return !!(host && cmView && openFile && screen === "editor" && !noteInfoOpen && host.getClientRects().length);
  }
  // ПЕРЕНОСЫ СЛОВ (ТЗ пользователя от 28.09): при включении/выключении переносов строки
  // перетекают, высота текста меняется, и то место, что читал человек, уезжает. my.js перед
  // переключением зовёт captureScrollAnchor(): запоминаем позицию ДОКУМЕНТА (не пиксели)
  // у верхнего края видимой области и её отступ от верха #settingsTabContent; restore()
  // после перекладки находит эту позицию заново (coordsAtPos — по живому DOM строки) и
  // докручивает область на разницу. Редактор не скроллится сам (см. currentScrollPercent),
  // поэтому крутим #settingsTabContent. Нет редактора на экране -> null (my.js возьмёт общий
  // DOM-способ для задач/книг).
  function captureScrollAnchor(){
    if(!editorIsShown()) return null;
    var sc = document.getElementById("settingsTabContent");
    var host = document.getElementById("mdEditorHost");
    if(!sc || !host) return null;
    var view = cmView;
    var scRect = sc.getBoundingClientRect();
    var hostRect = host.getBoundingClientRect();
    var y = Math.max(scRect.top, hostRect.top) + 6;
    var x = hostRect.left + Math.min(hostRect.width * 0.4, 160);
    var pos = null, coords = null;
    try{
      pos = view.posAtCoords({ x: x, y: y });
      if(pos === null || pos === undefined) return null;
      coords = view.coordsAtPos(pos);
    }catch(e){ return null; }
    if(!coords) return null;
    var wantOffset = coords.top - scRect.top;
    return {
      restore: function(){
        if(!cmView || cmView !== view) return;
        var sc2 = document.getElementById("settingsTabContent");
        if(!sc2) return;
        try{
          view.requestMeasure();
          var p = Math.min(pos, view.state.doc.length);
          var c2 = view.coordsAtPos(p);
          if(!c2) return;
          var delta = (c2.top - sc2.getBoundingClientRect().top) - wantOffset;
          if(Math.abs(delta) > 0.5) sc2.scrollTop += delta;
        }catch(e){}
      }
    };
  }
  // true — редактор на экране, но ни одной видимой строки в области нет
  function editorLooksBlank(){
    var host = document.getElementById("mdEditorHost");
    var sc = document.getElementById("settingsTabContent");
    if(!host || !sc) return false;
    var box = sc.getBoundingClientRect();
    var lines = host.querySelectorAll(".cm-line");
    if(!lines.length) return true;
    for(var i = 0; i < lines.length; i++){
      var r = lines[i].getBoundingClientRect();
      if(r.height > 0 && r.bottom > box.top && r.top < box.bottom) return false;
    }
    return true;
  }
  function rememberScrollBeforeHide(){
    var sc = document.getElementById("settingsTabContent");
    // visibilitychange/pagehide приходят уже после скрытия WebView — тогда измерить нельзя, и верное значение,
    // запомненное раньше (onAppPause, пока приложение ещё на экране), не затираем
    if(sc && editorIsShown() && sc.clientHeight > 0) scrollBeforeHide = sc.scrollTop;
  }
  // scrollTop назначается только после принудительного пересчёта раскладки —
  // иначе браузер зажимает его по старым (ещё не пересчитанным) размерам
  // (та же причина, что описана в layoutSettingsModal в my.js)
  function applyScrollTop(top){
    var sc = document.getElementById("settingsTabContent");
    if(!sc || top === null || top === undefined) return;
    void sc.offsetHeight;
    sc.scrollTop = top;
  }
  function nudgeEditorRepaint(){
    var host = document.getElementById("mdEditorHost");
    var sc = document.getElementById("settingsTabContent");
    if(!host || !cmView) return;
    try{ cmView.requestMeasure(); }catch(e){}
    var st = sc ? sc.scrollTop : 0;
    // visibility, а не display:none — раскладка не меняется, прокрутка не сдвигается
    host.style.visibility = "hidden";
    void host.offsetHeight;
    host.style.visibility = "";
    void host.offsetHeight;
    if(sc && sc.scrollTop !== st) sc.scrollTop = st;
  }
  // после remount редактор собирается асинхронно (loadCM().then в mountEditor) и
  // высота документа устаканивается не сразу (картинки, виджеты) — ждём
  // появления cmView и возвращаем прокрутку несколько раз с нарастающей паузой
  function restoreScrollAfterMount(file, top){
    if(top === null || top === undefined) return;
    var tries = 0;
    (function waitForEditor(){
      if(openFile !== file || screen !== "editor" || noteInfoOpen) return;
      if(!cmView){ if(++tries < 60) setTimeout(waitForEditor, 50); return; }
      [0, 100, 300, 800].forEach(function(ms){
        setTimeout(function(){
          if(openFile !== file || screen !== "editor" || noteInfoOpen || userTouchedSinceResume) return;
          applyScrollTop(top);
          var sc = document.getElementById("settingsTabContent");
          if(window.Debug) window.Debug.log("mdeditor: после перемонтирования вернула прокрутку " + top + " → " + (sc ? sc.scrollTop : "?") + " (через " + ms + " мс)");
        }, ms);
      });
    })();
  }
  function remountEditorInPlace(top){
    var container = document.getElementById("settingsTabContent");
    if(!container || !openFile || screen !== "editor" || noteInfoOpen) return;
    var file = openFile;
    flushAutosaveNow(); // текст + курсор в openFile для mountEditor
    destroyEditor();
    render();
    restoreScrollAfterMount(file, top);
  }
  // экран заметки на месте (разметка есть), независимо от того, собран ли в ней CodeMirror
  function editorScreenUp(){
    return !!(document.getElementById("mdEditorHost") && openFile && screen === "editor" && !noteInfoOpen);
  }
  // CodeMirror не собран: view нет или он остался в уже выброшенном куске DOM
  function editorNotMounted(){
    var host = document.getElementById("mdEditorHost");
    return !!(host && (!cmView || !host.contains(cmView.dom)));
  }
  function scheduleEditorRepairAfterResume(){
    resumeRepairTimers.forEach(function(t){ clearTimeout(t); });
    resumeRepairTimers = [];
    if(!editorScreenUp()) return;
    var sc = document.getElementById("settingsTabContent");
    var target = (scrollBeforeHide !== null) ? scrollBeforeHide : (sc ? sc.scrollTop : null);
    // Прокрутку до сворачивания запомнить не успели (на Android 16 visibilitychange может не прийти), а сейчас
    // область уже в начале — вместо начала показываем строку с кареткой (до сворачивания пользователь печатал там).
    if(scrollBeforeHide === null && (target === null || target < 2) && editorIsShown()){
      try{
        var head = cmView.state.selection.main.head;
        var cc = head > 0 ? cmView.coordsAtPos(head) : null;
        if(cc && sc){
          var want = sc.scrollTop + (cc.top - sc.getBoundingClientRect().top) - Math.round(sc.clientHeight / 2);
          if(want > 2) target = want;
        }
      }catch(e){}
    }
    userTouchedSinceResume = false;
    if(window.Debug){
      var host0 = document.getElementById("mdEditorHost");
      window.Debug.log("mdeditor: возврат в приложение — прокрутка до сворачивания=" + scrollBeforeHide + ", сейчас=" + (sc ? sc.scrollTop : "?") +
        ", высота=" + (sc ? sc.scrollHeight + "/" + sc.clientHeight : "?") + ", строк CodeMirror=" + (host0 ? host0.querySelectorAll(".cm-line").length : "?") +
        ", cmView=" + (cmView ? "есть" : "НЕТ") + ", не собран=" + editorNotMounted() + ", видим=" + editorIsShown());
    }
    if(editorIsShown()){
      nudgeEditorRepaint();
      applyScrollTop(target);
    }
    [150, 600, 1500].forEach(function(ms){
      resumeRepairTimers.push(setTimeout(function(){
        // решение принимаем В МОМЕНТ проверки, а не один раз на возврате: сразу после
        // возврата состояние ещё может не устояться
        if(!editorScreenUp()) return;
        var sc2 = document.getElementById("settingsTabContent");
        var notMounted = editorNotMounted();
        var blank = !notMounted && editorIsShown() && editorLooksBlank();
        if(window.Debug) window.Debug.log("mdeditor: проверка через " + ms + " мс — " + (notMounted ? "редактор не собран, перемонтирую" : (blank ? "область пуста, перемонтирую редактор" : "строки на месте")) + ", прокрутка=" + (sc2 ? sc2.scrollTop : "?") + ", ждали=" + target);
        if(notMounted || blank){
          resumeRepairTimers.forEach(function(t){ clearTimeout(t); });
          resumeRepairTimers = [];
          remountEditorInPlace(target);
          return;
        }
        // строки на месте — если браузер при этом сбросил прокрутку, возвращаем её
        if(!userTouchedSinceResume && sc2 && target !== null && Math.abs(sc2.scrollTop - target) > 2){
          applyScrollTop(target);
          if(window.Debug) window.Debug.log("mdeditor: прокрутка сбилась — вернула на " + target + " → " + sc2.scrollTop);
        }
        if(ms === 150 && editorIsShown()) nudgeEditorRepaint();
      }, ms));
    });
  }
  document.addEventListener("visibilitychange", function(){
    if(document.visibilityState === "hidden") rememberScrollBeforeHide();
    else if(document.visibilityState === "visible") scheduleEditorRepairAfterResume();
  });
  window.addEventListener("pagehide", rememberScrollBeforeHide);
  window.addEventListener("pageshow", function(){ scheduleEditorRepairAfterResume(); });

  // Просим постоянное (persistent) хранилище для origin — снижает риск,
  // что браузер под давлением на память сам решит вытеснить данные
  // origin'а (в т.ч. содержимое OPFS — папку images/, см. ниже), что было
  // бы уже настоящей потерей данных, а не временной. Дешёвая подстраховка,
  // без гарантии — вызывается тем же способом, что и раньше.
  if(navigator.storage && navigator.storage.persist){
    navigator.storage.persist().catch(function(){});
  }

  // Папка с изображениями (READER_PLAN.md, шаг 1, 09.09) не завязана на
  // syncId/облако — получаем handle images/ в OPFS сразу при запуске
  // модуля, независимо от того, открыта ли вкладка "Мои заметки" прямо
  // сейчас (см. initImagesStorage выше). В отличие от старой версии
  // (loadStoredImagesDirHandle) — без прав и без системного диалога.
  initImagesStorage();

  // ---------------------------------------------------------------------
  // Облачная синхронизация картинок (ТЗ пользователя от 14.09) — тот же
  // реестр+реле, что уже был у книг в my.js, теперь обобщённый на "kind".
  // Регистрируем адаптер СРАЗУ при старте модуля (до первой реальной
  // синхронизации — deps.syncFileRegistry("images") до регистрации адаптера
  // просто no-op, см. my.js), а не только при заходе на вкладку заметок:
  // картинки, вставленные в задачи (кнопка-скрепка в my.js), тоже должны
  // участвовать в синке, даже если пользователь ни разу не открывал "Мой
  // блокнот" на этом устройстве.
  //
  // Скачанный файл пишется РОВНО под именем из реестра (entry.name), БЕЗ
  // suggestFreeImageName — имя картинки жёстко зашито в текст заметки как
  // "![[имя]]", подмена его на "(2)" при заливке молча сломала бы ссылку.
  // Это создаёт узкий теоретический риск: если два устройства независимо
  // (до первой синхронизации) создали РАЗНОЕ содержимое под ОДНИМ именем —
  // при скачивании create:true перезапишет локальный файл содержимым с
  // другого устройства. На практике имена картинок это UUID-подобные/
  // оригинальные имена файлов с телефона, коллизия по имени при разном
  // содержимом крайне маловероятна — тот же компромисс, что и у книг
  // (suggestFreeBookName там решает похожую, но менее болезненную задачу,
  // т.к. имя книги ни на что не ссылается).
  // ---------------------------------------------------------------------
  if(deps.registerFileRegistryAdapter){
    deps.registerFileRegistryAdapter("images", {
      // ⚠️ ИЗМЕНЕНО (18.09) — раньше здесь стоял loadImagesManifest напрямую
      // (читал .manifest.json как есть, без сверки с реальной папкой) —
      // из-за этого backfill в my.js (syncFileRegistry, версия 23.0) никогда
      // не видел картинки, вставленные до появления хэш-манифеста (14.09):
      // файл физически лежит в images/, но в .manifest.json о нём ни строчки.
      // См. reconcileImagesManifest выше — причина и разбор там.
      // после сверки (она запоминается один раз за сеанс) манифест читается заново: картинки, добавленные позже, иначе не были бы видны (обмен по Wi-Fi)
      getLocalManifest: function(){ return getImagesDirHandle().then(function(dir){ return reconcileImagesManifest(dir).then(function(){ return loadImagesManifest(dir); }); }); },
      saveIncoming: function(hash, name, bytes){
        return getImagesDirHandle().then(function(dir){
          return dir.getFileHandle(name, { create: true });
        }).then(function(fh){
          return fh.createWritable().then(function(w){
            return w.write(bytes).then(function(){ return w.close(); });
          }).then(function(){ return fh; });
        }).then(function(fh){
          imageIndex.set(name.toLowerCase(), { handle: fh, name: name });
          return getImagesDirHandle().then(function(dir){
            return loadImagesManifest(dir).then(function(manifest){
              manifest[hash] = name;
              return saveImagesManifest(dir, manifest);
            });
          });
        }).then(function(){
          refreshMountedImageNodes();
          // картинка в задаче/комментарии: заглушку-скрепку заменяет сама картинка (раньше это делал только облачный путь — по Wi-Fi она оставалась до перерисовки)
          try{ if(window.__retryTaskImageHydration) window.__retryTaskImageHydration(name); }catch(eRetry){}
        });
      },
      readLocalBytes: function(hash, name){
        return getImagesDirHandle().then(function(dir){
          return dir.getFileHandle(name, { create: false });
        }).then(function(fh){ return fh.getFile(); }).then(function(f){ return f.arrayBuffer(); });
      },
      removeLocal: function(hash, name){
        return getImagesDirHandle().then(function(dir){
          return dir.removeEntry(name).catch(function(){}).then(function(){
            return loadImagesManifest(dir).then(function(manifest){
              delete manifest[hash];
              return saveImagesManifest(dir, manifest);
            });
          });
        }).then(function(){
          imageIndex.delete(name.toLowerCase());
          refreshMountedImageNodes();
        });
      }
    });
  }

  // Кэш заметок (см. preloadNotesCache выше) — тоже сразу при запуске
  // модуля, тем же приёмом: тогда к моменту, когда пользователь реально
  // откроет вкладку "Мои заметки" (или "Закладки"/"Забытые заметки"),
  // notesMap уже готов и рендер списка мгновенный — офлайн из локального
  // кэша, онлайн так же мгновенно из него же, а сверка с облаком идёт уже
  // потом, в фоне (см. syncNotesOnTabEnter). Без syncId (синхронизация не
  // настроена) не запускаем — тогда нечем расшифровывать, и initNotesModule
  // сам вызовет preloadNotesCache() позже, когда/если синхронизацию
  // настроят.
  preloadNotesCache(); // и без syncId: заметки открываются локально (см. «Владелец локальных заметок» выше)

  return {
    // APK (MainActivity.onPause/onResume через my.js __ltOnAppPause/__ltOnAppResume): сворачивание/возврат,
    // не дожидаясь visibilitychange, который в WebView на новых Android приходит не всегда.
    onAppPause: function(){
      try{ flushAutosaveNow(); }catch(e){}
      try{ rememberScrollBeforeHide(); }catch(e){}
    },
    onAppResume: function(){ scheduleEditorRepairAfterResume(); },
    renderSettingsTabMdEditor: renderSettingsTabMdEditor,
    renderSettingsTabMdBookmarks: renderSettingsTabMdBookmarks,
    // Кнопка "Сохранить в Мои заметки" вкладки "Извлечение субтитров" (см.
    // my.js, ТЗ пользователя от 07.09): создать заметку с готовым текстом и
    // проверить занятость имени ДО переключения вкладки и создания.
    createAndOpenNoteWithText: createAndOpenNoteWithText,
    isNoteNameTaken: isNoteNameTaken,
    // READER_PLAN.md, Этап D, шаг 13 (книжный ридер, my.js): создать пустую
    // заметку книги без перехода на экран редактора, затем дописывать в неё
    // текст подчёркиваний по мере чтения — см. createNoteSilently/
    // appendTextToNoteId выше.
    createNoteSilently: createNoteSilently,
    appendTextToNoteId: appendTextToNoteId,
    // ТЗ ПЕРЕЕЗД_В_APK, шаг 2а (06.10.2026): экспорт/импорт как постоянная функция (12.5.7, 12.5.11)
    noteExistsById: noteExistsById,
    getNotesIndexForExport: getNotesIndexForExport,
    getDeviceSettingsForExport: getDeviceSettingsForExport,
    applyDeviceSettingsFromImport: applyDeviceSettingsFromImport,
    listDeviceSettingsKeys: listDeviceSettingsKeys,
    persistNotesNow: persistNotesNow,
    // READER_PLAN.md, Этап D, шаг 14 (11.09) — иллюстрации книги в той же
    // заметке: openImageViewer — тот же полноэкранный просмотр с зумом,
    // что и у картинок в "Моём блокноте" (ридер своего не заводит);
    // saveImageBytes/deleteImageFile — запись/удаление файла в images/
    // (OPFS) по сырым байтам, без привязки к курсору редактора;
    // removeTextFromNoteId — обратная операция к appendTextToNoteId.
    openImageViewer: openImageViewer,
    saveImageBytes: saveImageBytes,
    // пережатие картинки перед saveImageBytes (картинки задач, my.js): Promise<{bytes,name,type}>
    prepareImageFile: prepareImageFile,
    deleteImageFile: deleteImageFile,
    removeTextFromNoteId: removeTextFromNoteId,
    // используется задачами/комментариями (my.js, hydrateTaskImages) —
    // тот же кэш blob-URL картинок из images/ (OPFS), что и у превью
    // "Моих заметок", без повторного чтения файла (см. getImageBlobUrl
    // выше).
    getImageBlobUrl: getImageBlobUrl,
    // "Забытые заметки" (set2s_4, ТЗ пользователя от 04.09) — см.
    // renderSettingsTabForgottenNotes выше
    renderSettingsTabForgottenNotes: renderSettingsTabForgottenNotes,
    flushPendingMdEditorEdit: flushPendingMdEditorEdit,
    flushOnAppPause: flushOnAppPause,
    openNoteExternally: openNoteExternally,
    // используются вкладкой "Поиск" (search.js, ТЗ пользователя от 08.09):
    // openNoteByIdExternally — открыть найденную заметку без лишнего шага
    // "назад" на список заметок (подавляет pushMdNav внутри openNoteById,
    // тем же приёмом, что и openNoteExternally выше; 2-й параметр — слова
    // для декоративной подсветки, см. searchHighlightWords выше);
    // getSearchableNotes — плоский список заметок для самого поиска.
    openNoteByIdExternally: openNoteByIdExternally,
    createDatedNote: createDatedNote,
    moveDayNotes: moveDayNotes,
    // комментарий дня «Карты дней года» = заметка `дд.мм.гггг` в папке notes (my.js: getHourNoteForDay/setHourNoteForDay)
    getDayNote: getDayNote,
    getDayNoteId: getDayNoteId,
    setDayNote: setDayNote,
    importDayNote: importDayNote,
    getDayNotesByDay: getDayNotesByDay,
    getDayNoteIdsByDay: getDayNoteIdsByDay,
    openNoteByQr: openNoteByQr,
    cardMetaStatus: cardMetaStatus,
    cardMetaPull: cardMetaPull,
    cardMetaAll: cardMetaAll,
    cardMetaSave: cardMetaSave,
    cardMetaRemove: cardMetaRemove,
    setCardMetaListener: setCardMetaListener,
    addCardMetaListener: addCardMetaListener,
    getSearchableNotes: getSearchableNotes,
    isNotesReady: function(){ return !!notesReady; }, // заметки загружены (виджеты: пока нет — карточки-заметки в них не трогаем)
    getBookmarkedNotes: function(){ return notesReady ? collectNoteBookmarkItems().map(function(x){ return { id: x.id, name: x.name }; }) : []; },
    // READER_PLAN.md, Этап B, шаг 5 (11.09) — для общего ZIP-бэкапа
    // (кнопка "Скачать" в модалке синхронизации, см. bindExportButton в
    // my.js): getNotesFilesForExport — синхронный список файлов заметок
    // (те же данные, что уходят в "Мои заметки.zip", см.
    // buildNotesFileList/downloadAllNotesZip выше); getImageFilesForExport —
    // асинхронный список байтов картинок из OPFS (см. выше).
    getNotesFilesForExport: function(){ return buildNotesFileList(); },
    getImageFilesForExport: getImageFilesForExport,
    // ТЗ пользователя от 14.09 — корзина сирот пропускает полный обход
    // OPFS-папки images/, если с прошлого прохода ни одна заметка не
    // менялась (см. referencedNamesDirty/markReferencedNamesDirty выше).
    // Эта оптимизация не видит правок текста ВНЕ mdeditor.js — картинку,
    // вставленную ТОЛЬКО в задачу/комментарий (кнопка-скрепка,
    // initTaskGlobalToolbar в my.js), нужно явно пометить отсюда, иначе
    // корзина сирот может не заметить её появление/исчезновение до
    // следующего перезапуска приложения.
    markMediaReferencesDirty: markReferencedNamesDirty,
    // 08.10: картинки из текста удалённой задачи/комментария — удаляются вместе с ней, см.
    // deleteImagesOfText (корзина сирот отключена).
    deleteImagesOfText: deleteImagesOfText,
    getImageSize: getImageSize,
    getAllNoteTexts: getAllNoteTexts, // тексты заметок для taskfiles.js (какие файлы ещё нужны), null — заметки не загружены
    // READER_PLAN.md, Этап B, шаг 6 (11.09) — для категорий "Заметки"/
    // "Картинки заметок" выборочного импорта общего ZIP-бэкапа, см.
    // applyImportSelection в my.js.
    replaceAllNotesFromEntries: replaceAllNotesFromEntries,
    replaceAllImagesFromEntries: replaceAllImagesFromEntries,
    // вызывается извне (см. rerenderAllFromState в my.js) после того, как
    // облачная синхронизация приносит state, отличающийся от локального —
    // например, закладку добавили на другом устройстве.
    refreshBookmarksFromState: refreshBookmarksFromState,
    // обмен заметками по Wi-Fi (см. «Обмен заметками по Wi-Fi» выше)
    lanNotesReady: lanNotesReady,
    lanNotesIndex: lanNotesIndex,
    lanNotesGet: lanNotesGet,
    lanNotesPut: lanNotesPut,
    // используются кнопками "Аа"/"Ж" на вкладках задач (см.
    // initTaskGlobalToolbar в my.js и ТЗ пользователя от 31.08) — тот же
    // общий размер шрифта и то же форматирование выделения, что и в
    // "Моих заметках".
    getFontSizeStep: function(){ return getActiveFontSizeStep(); },
    changeFontSizeStep: changeFontSizeStep,
    // 14.10: ползунок «Аа» (см. bindFontSizeBar) — задачи и ридер книг зовут из my.js.
    setFontSizeStep: setFontSizeStep,
    // размер шрифта задач — отдельный от остального приложения (см. taskFontSizeStep выше)
    getTaskFontSizeStep: getTaskFontSizeStep,
    setTaskFontSizeStep: setTaskFontSizeStep,
    applyTaskFontSize: applyTaskFontSize,
    bindFontSizeBar: bindFontSizeBar,
    // ТЗ 20.09: my.js зовёт при входе/выходе из режима чтения (toggleReadingMode) —
    // подставляет размер шрифта того режима, в который перешли.
    applyFontSize: applyFontSize,
    // 28.09 (переносы слов): см. captureScrollAnchor выше — my.js, toggleHyphens.
    captureScrollAnchor: captureScrollAnchor,
    FONT_SIZE_MIN_STEP: FONT_SIZE_MIN_STEP,
    FONT_SIZE_MAX_STEP: FONT_SIZE_MAX_STEP,
    // Восстановление сети (раздел 3 ТЗ TASK_MDNOTES_CLOUD.md): push сам по
    // себе выходит молча, если сеть недоступна (isOnline()===false), и НЕ
    // ставит ретрай в этом случае — ретраи планируются только после реально
    // неудавшегося сетевого запроса (см. binding.pushNow/scheduleRetry в
    // syncengine_notesbinding.js). Значит, накопленные dirty-записи сами по
    // себе не отправятся при возврате сети — нужен внешний толчок.
    // Вызывается из window "online" в my.js, тем же приёмом, что и
    // doCloudSync там же (сброс счётчика ретраев + немедленный вызов) —
    // теперь одним вызовом binding.retryPushOnReconnect().
    retryNotesPushOnReconnect: function(){
      return binding.retryPushOnReconnect();
    },
    // 16.09 — см. isTaskStateReady в cleanupOrphanedImages выше: my.js
    // вызывает это сразу после того, как первый цикл doCloudSync в сессии
    // завершился, чтобы чистка, отложенная из-за гонки, повторилась не
    // дожидаясь следующей правки заметки (referencedNamesDirty к этому
    // моменту всё ещё true — сама чистка ни разу не запускалась).
    retryImageCleanup: maybeRunImageCleanup,
    // TASK_UNIFIED_SYNC.md, шаг 5, находка 3 (верификация 23.09) — вызывается
    // ИЗ my.js, joinWithCode, см. resetLocalNotesForAccountSwitch выше.
    resetLocalNotesForAccountSwitch: resetLocalNotesForAccountSwitch,
    // Создан код синхронизации на этом устройстве (my.js, handleCreateCode): заметки, созданные до этого локально, уходят в облако.
    onSyncEnabled: onSyncEnabled,
    // Круговое меню выделения (ctxmenu.js, регистрирует my.js): ctxInfo(el) — выделение открытого редактора CodeMirror
    // ({from,to,text}) или null, если el не в нём; ctxReplace(from,to,text) — заменить диапазон текстом ("" — вырезать).
    ctxInfo: function(el){
      if(!cmView || !el || !cmView.dom.contains(el)) return null;
      var m = cmView.state.selection.main;
      return { from: m.from, to: m.to, text: cmView.state.sliceDoc(m.from, m.to) };
    },
    // выделить весь текст открытой заметки (кнопка «Выделить весь текст в области» кругового меню); true — получилось
    ctxSelectAll: function(){
      if(!cmView) return false;
      cmView.dispatch({ selection: { anchor: 0, head: cmView.state.doc.length } });
      cmView.focus();
      return true;
    },
    ctxReplace: function(from, to, text){
      if(!cmView) return false;
      var len = cmView.state.doc.length;
      from = Math.max(0, Math.min(len, from));
      to = Math.max(from, Math.min(len, to));
      cmView.dispatch({
        changes: { from: from, to: to, insert: text },
        selection: { anchor: from + text.length },
        scrollIntoView: true
      });
      cmView.focus();
      return true;
    }
  };
};
