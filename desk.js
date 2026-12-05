/* ===========================================================================
   desk.js
   Версия: 13.1 (05.12) — расстояния между карточками задач на одном столе одинаковы на телефоне и планшете. Причина: положения хранятся в долях ширины листа, а ширину обычной (не растянутой вручную, `fit`) карточки брали из `listCardW` — колонки вкладок задач, у телефона она почти во весь лист, у планшета половина; карточки на телефоне выходили вдвое шире и наезжали друг на друга. Теперь ширина обычной карточки — `FIT_W` долей листа (`fitCardW`, 0,48), одна на всех устройствах, как у картинки; `listCardW` остался только базой вёрстки внутри карточки (число строк текста и кнопки как во вкладках), на экране карточка масштабируется до `fitCardW`. Текст на телефоне при масштабе стола 100 % стал мельче (щипком стол увеличивается). Нужен только desk.js (+ sw.js). Откат: desk.js 13.0.
   Версия: 13.0 (05.12) — три исправления «Стола». (1) Масштаб и положение окна на столе запоминаются на каждом устройстве отдельно (localStorage `deskView_v1`, по странице; в облако НЕ идут): раньше при каждом открытии вкладки стол сбрасывался на 100 % и в начало. Хранится в долях ширины листа, поэтому не зависит от поворота экрана. Сдвиг и масштаб больше не «поправляются» сами при фоновой перерисовке (только жестом или при смене размера окна). (2) Раскладка между устройствами сливается ПО ПРЕДМЕТАМ, а не страницей целиком: у каждого предмета и рисунка своя метка последней правки `u` (общие часы `data.hlc` — сдвиг часов телефонов не мешает), у страницы — «надгробия» удалённых предметов `del`. Новая запись из облака объединяется с локальной: побеждает более свежая правка именно этого предмета, чужое перемещение не стирает свои неотправленные правки и не откатывает остальные предметы; в запись уходят точные координаты каждого предмета. (3) Новая задача не двигает ничего: карточка задачи получила постоянный id `k<taskId>`, поэтому два устройства, положившие карточку одной и той же задачи, дают ОДНУ карточку (раньше — две, лишняя удалялась, и оставшаяся «прыгала»); карточка, выложенная автоматически (`placeProjectTasks`), встаёт в свободное место по самой странице (`autoSlot`, не зависит от окна и устройства), ждёт `AUTO_GRACE_MS`, пока автор пришлёт свою, и уступает любой карточке, положенной руками (`u` = 1). Новая задача со стола по-прежнему встаёт в видимое свободное место. Окно стола не прокручивается браузером при фокусе в карточке. Нужен только desk.js (+ sw.js). Откат: desk.js 12.0.
   Версия: 12.0 (05.12) — новая задача проекта доходит до Стола другого устройства сразу и не пропадает по дороге. Раньше: (1) открытый стол опрашивал облако только про раскладку, а сама задача едет другим каналом (задачи), который сверялся раз в минуту — карточка приходила, а задачи под ней ещё не было; (2) хуже того, `pruneTasks` принимал «задачи ещё нет» за «задачи нет» и выкидывал только что пришедшую карточку, после чего страница без неё уходила в облако и стирала карточку у автора. Теперь: (1) карточку, чья задача на этом устройстве ещё не пришла вовсе (ни записи, ни надгробия — `tasksApi.unknown`), стол не трогает до `PENDING_TASK_MS`, а `askTasksNow` сразу просит у облака задачи (`syncApi.pullTasks`, не чаще раза в `ASK_TASKS_MIN_MS`); (2) опрос открытого стола идёт каждые `PULL_WATCH_MS` = 3 с (было 4 с) и спрашивает и раскладку, и задачи (my.js 169.0). Выполненные и удалённые задачи по-прежнему уходят со стола сразу. Нужны desk.js и my.js 169.0. Откат: desk.js 11.1 и my.js 168.0.
   Версия: 11.1 (05.12) — раскладка стола доходит до другого устройства быстро и надёжно: (1) отправка изменённых страниц — через 0,3 с вместо 1,5 с (`SYNC_DELAY_MS`), облачная сверка сразу после неё; (2) если движок отказал в записи страницы (`savePage` вернул `ok:false`), подпись «уже отправлено» снимается и страница уходит повторно (раньше правка молча считалась отправленной и терялась); (3) пока вкладка «Стол» открыта и приложение на экране, стол раз в `PULL_WATCH_MS` спрашивает облако о чужих правках (`startPullWatch`; запрос — дешёвый «маячок», полный узел скачивается только если что-то изменилось) — раньше второе устройство забирало раскладку только при открытии вкладки или при собственной сверке; (4) запись страницы без `projectId` (старое устройство) больше не стирает проект страницы на этом устройстве; (5) `pageTaskIds(projectId)` — задачи, карточки которых лежат на странице проекта (my.js 167.1: экран «Все задачи проекта» показывает их, даже если у задачи снята привязка `nextForProjectId` или она лежит не в Inbox/Next). Нужны desk.js и my.js 167.1. Откат: desk.js 11.0 и my.js 167.0.
   Версия: 11.0 (05.12) — стол стал бесконечной координатной плоскостью. Положение предмета — его ЛЕВЫЙ ВЕРХНИЙ угол (`x`, `y`), размер — ширина `w` (высота = `w` × `ar`); всё в долях ширины листа (`board.w`, она не зависит от поворота экрана), поэтому у разных устройств одни и те же числа дают одну и ту же раскладку. Раньше при показе предметы «прижимались» к краям листа (высота листа у каждого устройства своя, а у горизонтального экрана ещё и росла вместе с содержимым): записанное на одном устройстве показывалось на другом иначе, а при повороте нижние вещи сдвигались. Теперь на показе НИЧЕГО не подгоняется: предмет, картинка, задача, карточка и рисунок лежат ровно там, где записаны, в том числе за границами листа и за краем экрана (допустимо ±`COORD_LIM` ширин листа) — стол может открыться, а предметы быть вне экрана, это нормально: масштабировать и двигать стол можно до любой вещи (`worldBox` = лист ∪ все предметы и рисунки; `panRange` считает сдвиг по нему). Размер предмета не ограничен листом (до `MAX_ITEM_W` ширин) и вместе с положением уходит в запись страницы (облако, тот же личный канал движка, что и у личных задач). Новые предметы встают в свободное место ВИДИМОЙ части стола (`viewFr`). Нижний ряд кнопок больше не перекрывает стол: окно стола кончается над рядом (`.desk-stage{margin-bottom}`), предметы под кнопки не заезжают. Перед сворачиванием приложения несохранённые правки сразу уходят движку (`flushNow`). Данные не менялись, нужен только desk.js (+ sw.js). Откат: desk.js 10.1.
   Версия: 10.1 (04.12) — карточка задачи на столе двигается и ВЛЕВО-ВПРАВО, а не только вверх-вниз: на телефоне она почти во всю ширину листа (`listCardW` = ширина − 16 px), и по горизонтали ей не было места. Теперь широкой карточке разрешён свес за край листа (`taskOverhang`: не меньше половины карточки остаётся на виду; у карточки ≤ ½ листа свеса нет). Правки: `taskRect`, `moveGesture` (перемещение, щипок, растяжение). Нужен только desk.js. Откат: desk.js 10.0.
   Версия: 10.0 (04.12)
   Версия: 9.4 (04.12) — у КАЖДОЙ страницы стола есть свой проект (вкладка «Projects», имя «Стол N»): создаётся вместе со страницей (`ensureProjects`; у старых страниц — при первом запуске после обновления). Подпись проекта — плашка слева вверху листа (`deskProjLbl`), красная, пока на странице нет ни одной задачи. Удаление страницы (корзина) удаляет и её проект (задачи проекта остаются обычными задачами, без привязки); удаление проекта во вкладке «Projects» удаляет страницу стола (`dropDeadPages`, только по настоящему «надгробию» задачи, не по «ещё не пришла»; последняя страница не исчезает, а очищается и получает новый проект). Задачи, созданные внутри проекта, сами встают на стол этой страницы, в свободное место отдельно от остальных (`placeProjectTasks`; нет места — под всеми; раскладка/`auto`/`hidden` уходят в облако вместе со страницей). Убранная со стола карточка (корзина у карточки) сама обратно не возвращается (`hidden`). Нужен my.js 165.2 (`projectExists`/`projectDeleted`/`createDeskProject`/`removeDeskProject`, `Desk.projectInfo`). Откат: desk.js 9.3 и my.js 165.1.
   Версия: 9.3 (04.12) — задачи на столе больше не «копии»: разметка строки берётся у my.js (`tasksApi.rowHtml` = та же `buildTaskRowHtml`, что в списках вкладок), а оформление — те же `renderTaskRowView` → `taskCardize`/`fitTaskCard` и те же правила modals.css; у стола остались только положение, масштаб и нулевые отступы строки. Окно «добавить скопированную задачу» (`deskTaskPick`) показывает НАСТОЯЩИЕ карточки задач (раньше — упрощённые текстовые плашки `.desk-tp-card` со своими стилями): нажатие на карточку выбирает её (жесты карточки в окне отключены). Смена размера шрифта/значков задач на вкладках доходит до стола: `Desk.relayoutTasks` (зовёт my.js после `refitAllVisibleTaskBodies`). Нужен my.js 165.1. Откат: desk.js 9.2 и my.js 165.0.
   Версия: 9.2 (04.12) — стол можно двигать так, чтобы ЛЮБАЯ граница листа оказалась внутри экрана (на любом масштабе, в том числе на 100 %): раньше на 100 % лист ровно закрывал экран, сдвигать было нечего, а до краёв листа предметы не доезжали (палец упирался в край экрана / системные жесты по краям). Теперь лист можно отодвинуть от края экрана на `PAN_MARGIN` (30 % окна) со всех сторон: двумя пальцами (на 100 % один палец по-прежнему листает страницы, пока стол не сдвинут; после сдвига один палец по пустому месту двигает стол, значок «NN %» возвращает всё на место). Плюс при перетаскивании предмета или рисунка к краю экрана стол сам подъезжает (`edgePan*`), пока предмет не дойдёт до границы листа. Положение предметов и данные не менялись. Откат: desk.js 9.1.
   Версия: 9.1 (04.12) — поворот экрана больше не двигает и не сжимает то, что лежит на столе. Причина была в том, что лист стола
   растягивался на весь экран, а положение хранится долями ширины листа: у вертикального и горизонтального экрана разные
   пропорции, поэтому при показе картинки «прижимались» к новым краям (нижние уезжали вверх, большие сжимались). Теперь у листа
   постоянный размер, не зависящий от ориентации: ширина и пропорции берутся с вертикального экрана (`board`, localStorage
   `deskBoard_v1`; пока вертикальным экран не был — оценка по короткой стороне экрана), в горизонтальном экран становится окном
   на тот же лист: всё остаётся там же и того же размера, нижняя часть листа достаётся пальцем (вертикальный сдвиг — в
   `moveGesture`, ветка «swipe»; листание страниц — по-прежнему горизонтальным свайпом). Лист не ниже самой нижней вещи на нём
   (`contentAr`), поэтому сохранённое никогда не «прижимается» на показе. Откат: desk.js 9.0 (и sw.js той же правки).
   Версия: 9.0 (04.12)
   Версия: 8.3 (03.12) — новые задачи прямо со стола: кнопка «новая задача» (`deskNewTaskBtn`, в нижнем ряду перед «скопированной задачей») открывает окно ввода; страница стола = один проект. Если у страницы проекта ещё нет (или он выполнен/удалён), окно просит ввести название проекта (`deskDlgProj`) и текст задачи: создаются проект (вкладка «Projects») и задача в «Inbox» с привязкой к проекту, карточка задачи встаёт на стол. Дальше новые задачи этой страницы идут в тот же проект (в окне — подпись «Проект: …»). Проект страницы — `page.projectId` (уходит в облако вместе со страницей). Нужен my.js 162.7 (`deskTasksApi.createProject`/`createInboxTask`/`projectAlive`/`projectName`). Откат: desk.js 8.2.
   Версия: 8.2 (02.12) — карточка задачи на столе: масштабируется ЦЕЛИКОМ, как картинка (внутри всегда сверстана на базовой ширине вкладок задач, снаружи — `transform: scale`; число строк текста, кнопки и поля не меняются; щипок и точка в углу — по диагонали); перемещение свободное, а не только по одной оси (на карточке и её содержимом `touch-action:none`, иначе браузер забирал жест на родной скролл). Нужен только desk.js. Откат: desk.js 8.1.
   Версия: 8.1 (02.12)
   Версия: 8.0 (02.12) — на стол можно выкладывать любые карточки, по одной: кнопка «карточка+» (`deskAddCardBtn`) открывает окно выбора (`deskPick`: вкладки «Карточки» / «Книги» / «Заметки», поиск по названию); нажатие на строку кладёт на стол ОДНУ карточку (в отличие от виджета, где выбирается набор). Карточка — элемент страницы `{ id, type:"card", src, ref, t, x, y, w, ar }`: `src` — откуда (`item` — карточка вкладки «QR-коды», `book` — книга, `note` — заметка), `ref` — id карточки / `bookWidgetId` книги / id заметки, `t` — название на момент добавления. Лицо рисуется заново при каждом показе страницы теми же стилями `.item-card`, что в сетках (ширина × 1,02, цветной выступ снизу; размер — `--item-card-w` = ширина карточки на столе), поэтому цвет, название и обложка всегда свежие; состояние таймеров и будильников живое (`deps.syncCards` после каждой вставки лица: идущий таймер тикает, у будильника верная строка «Заведён» / «Не заведён»). Двигается, масштабируется, переставляется по слоям и убирается со стола так же, как картинка (сама карточка/книга/заметка остаётся); одна и та же карточка на странице — один раз. Источник удалён — вместо лица серая заглушка с прежним названием. Синхронизация 7.0: карточка едет в записи страницы как есть (ссылка на источник, а источники карточек, книг и заметок и так общие у устройств одного аккаунта); в реестр картинок она НЕ попадает (манифест, `registerImage`/`unregisterImages` её пропускают). Нужны правки my.js 160.4 (`cardSources`, `cardNode`, `fitCardText`, `syncCards`) и itemcards.js 54.0 (`deskCardList`, `deskCardNode`, `deskSyncLive`, `fitCardText`). Откат: desk.js 7.0.
   Версия: 7.0 (02.12) — синхронизация раскладки стола между устройствами одного аккаунта (одного кода синхронизации): страницы с картинками,
   рисунками и карточками задач появляются на других устройствах. Раскладка — записи личного binding'а движка (my.js: ветка облака
   /syncs/<syncId>/desk/, шифрование личным ключом): по записи на страницу (`pg-<id>` = { items, marks }) и запись порядка страниц (`meta`
   = { order }); у страницы есть метка последней правки `t` и подпись содержимого `s` (последнее отправленное/принятое) — по ним видно,
   что изменилось, и чужая правка не затирает ещё не отправленную свою. Спор двух правок одной страницы решает метка (кто позже). Сами
   картинки едут через реестр файлов (my.js: syncFileRegistry, вид "desk"; идентификатор файла = id картинки), поэтому им нужна включённая
   галочка синхронизации файлов — как у картинок заметок. Масштаб, текущая страница, выбранный цвет остаются своими на каждом устройстве.
   Пустая нетронутая страница («заглушка» нового устройства) на другие устройства не отправляется и уступает место пришедшим страницам.
   Выполненные задачи со стола убираются только после первой сверки задач (иначе на новом устройстве карточки пропали бы раньше задач).
   Откат: desk.js 6.0 (и my.js той же правки).
   Версия: 6.0 (02.12) — задачи на столе: кнопка «добавить скопированную задачу» (в нижнем ряду, видна, пока в расширенном буфере — истории
   копирований ctxmenu.js, LTClip.tasks — лежит скопированная задача, которой ещё нет на столе) открывает окно с карточками таких задач;
   выбранная встаёт на стол обычной карточкой задачи (my.js: deps.tasks.mount → renderTaskRowView с tabKey "desk": все кнопки, правка,
   двойное касание, перенос, «в работу»; стрелки «в начало/в конец» блёклые). Двигается и растягивается за верхнюю полоску карточки
   (остальная карточка живёт своими жестами); выполненная/удалённая задача со стола исчезает. В раскладке: { id, type:"task", taskId, x, y, w, ar }.
   Откат: desk.js 5.0 (и my.js, ctxmenu.js, modals.css той же правки).
   Версия: 5.0 (13.11)
   Вкладка «Стол» (set2s_14, кнопка settingsTabSet2Btn14; в стеке второго набора стоит над «Изменением размера
   изображения»): несколько картинок рядом друг с другом, как на столе, и несколько страниц-«столов», которые
   листаются. Точка входа — window.initDeskModule(deps) → { renderSettingsTabDesk }; my.js зовёт её из switchSettingsTab.

   Что умеет: добавить картинки (кнопка «фото+», можно сразу несколько; новые встают на свободное место рядом с
   прежними); двигать картинку пальцем; менять размер — угловой кружок выбранной картинки или щипок двумя пальцами;
   «на передний/задний план»; удалить картинку/страницу (двойное нажатие); листать страницы кнопками ‹ › или
   свайпом по пустому месту стола; добавить страницу «+».
   Масштаб всего стола: щипок двумя пальцами по пустому месту (оба пальца не на выбранной картинке/рисунке) увеличивает и
   уменьшает стол вместе с картинками и рисунками (`Z`, слой `#deskZoom`, `applyZoom`), двумя пальцами же стол двигается;
   пока масштаб не 100 %, один палец по пустому месту тоже двигает стол (а не листает страницу), значок «NN %» справа
   вверху возвращает 100 %. Масштаб нигде не хранится. Координаты жестов (`localPoint`) пересчитаны в координаты стола
   (`x`/`y`), а сырые экранные — `rx`/`ry` (нужны самому жесту масштаба).

   Рисунки поверх стола (кнопка «фигуры» в нижнем ряду открывает панель инструментов): карандаш, линия, стрелка, квадрат,
   круг, треугольник, текст и палитра цвета. Рисунки лежат в отдельном слое над ВСЕМИ картинками страницы (`.desk-marks`,
   один SVG на страницу) и хранятся в `page.marks` (не в `items`); каждый рисунок — самостоятельный элемент: его можно
   выбрать нажатием на линию, двигать, менять размер (угловые кружки или щипок), перекрашивать и удалять (двойное нажатие).
   Геометрия — точки `p` в долях ширины стола (как x/y/w у картинок); у текста `p[0]` — левый верхний угол, `fs` — кегль в долях ширины.
   Кнопка «во весь экран» — самая правая в нижнем ряду (та же, что на других вкладках: handleFullscreenBtnTap из deps).

   Хранение на устройстве (в экспорт не входит; в облако — раскладка и картинки, см. версию 7.0):
   - раскладка (страницы, положение и размер картинок) — localStorage `deskLayout_v1`;
   - сами картинки — IndexedDB `lt_desk_v1` (хранилище `img`, ключ = id картинки, значение = data:URL; перед записью
     картинка уменьшается до MAX_SIDE по длинной стороне).
   Положение и ширина картинки хранятся долями ширины листа стола (x, y, w), высота считается по соотношению сторон `ar`.
   Лист имеет постоянный размер (см. версию 9.1), поэтому раскладка не зависит от поворота экрана; на показе картинка
   подгоняется внутрь листа только в крайнем случае (в данные это не записывается — только жест пользователя меняет
   сохранённые числа).

   Старый WebView (Android 5.0): только ES5, touch-события (+ мышь для браузера), без pointer events, без flex-gap,
   без canvas.toBlob (картинки идут через toDataURL), без Element.closest.
   Файлы из системного выбора Android (content://) бывают без расширения и с пустым `type`, поэтому тип определяется по
   сигнатуре файла (`sniffMime`), а не по имени/`file.type`; декодирование — через blob-URL, как в imgresize.js.
   =========================================================================== */

window.initDeskModule = function(deps){
  "use strict";

  var LAYOUT_KEY = "deskLayout_v1";
  var BOARD_KEY = "deskBoard_v1";   // размер листа стола на этом устройстве: { w, ar, vw } (по вертикальному экрану)
  var BOARD_DEF_AR = 1.7;           // высота/ширина листа, пока вертикальный экран не виден ни разу
  var DB_NAME = "lt_desk_v1";
  var STORE = "img";
  var ROOT_ID = "deskTabRoot";
  var MAX_SIDE = 1600;          // длинная сторона картинки после уменьшения, px
  var KEEP_ORIGINAL_BYTES = 900 * 1024; // маленький исходник jpg/png в пределах MAX_SIDE оставляем как есть
  var MAX_PAGES = 50;
  var MAX_ITEMS = 60;           // на одну страницу
  var DEL_MAX = 300;            // сколько «надгробий» удалённых предметов хранит страница
  var FIT_W = 0.48;             // ширина обычной (не растянутой вручную) карточки задачи в долях листа: ОДНА на всех устройствах (раньше брали колонку вкладок задач — у телефона она вдвое шире, чем у планшета, и расстояния между карточками на одном столе выходили разными)
  var AUTO_GRACE_MS = 3000;     // задача проекта, у которой нет карточки, встаёт на стол не раньше этого срока: карточку может прислать устройство, где её создали
  var VIEW_KEY = "deskView_v1"; // масштаб и положение окна на столе на ЭТОМ устройстве (в облако не идёт)
  var tasksApi = (deps && deps.tasks) || null; // задачи на столе (my.js): alive(id), copied(), mount(id, onAfter)
  var TASK_AR = 0.474;          // высота/ширина карточки задачи (1 / --tc-ratio) — для первичной раскладки (потом берётся настоящая высота)
  var TASK_MIN_W = 0.6;         // уже карточка не сжимается: в ряду кнопок не хватит места
  var DRAG_START_PX = 10;       // на сколько px палец должен сдвинуться по карточке задачи, чтобы это стало перетаскиванием (так же, как у кнопок строки — меньше считается нажатием)
var COORD_LIM = 12;           // дальше стольких ширин листа от начала координат предмет не уходит (чтобы не потерять его насовсем)
  var MAX_ITEM_W = 3;           // наибольшая ширина предмета, в ширинах листа
var MIN_ZOOM = 0.5;           // масштаб всего стола: наименьший и наибольший
var MAX_ZOOM = 5;
  var PAN_MARGIN = 0.3;         // насколько (доля окна) границу листа можно оттянуть от края экрана внутрь
  var EDGE_PAN_PX = 44;         // палец с предметом ближе этого к краю окна — стол сам подъезжает
  var EDGE_PAN_STEP = 14;       // px за шаг (16 мс) у самого края
  var NEW_W = 0.3;              // ширина новой картинки, доля ширины стола
  var CARD_AR = 1.06;           // высота элемента-карточки / ширина: тело карточки 1,02 + цветной выступ снизу 0,04
  var CARD_SRC = { item: 1, book: 1, note: 1 }; // откуда карточка: карточки вкладки «QR-коды», книги, заметки
  var PICK_TABS = [["item", "Карточки"], ["book", "Книги"], ["note", "Заметки"]];
  var MISSING_RETRY_MS = 1500;  // заметки на холодном старте ещё не загружены — перерисовываем карточку через столько мс
  var MISSING_RETRIES = 8;
  var MIN_W = 0.14;             // наименьшая ширина картинки, доля ширины стола
  var SWIPE_MIN = 60;           // px — свайп по пустому месту листает страницу
  var ARM_MS = 2600;            // сколько секунд «взведено» двойное нажатие удаления
  var DECODE_MS = 12000;        // сколько ждём открытия картинки одним способом, мс
  var FILE_MS = 35000;          // сколько ждём одну картинку целиком, мс (дольше — сообщаем, на каком шаге застряли)
  var IDB_MS = 8000;            // сколько ждём IndexedDB, мс; не ответил — картинка идёт в запасное хранилище
  var PICK_KEY = "deskPickAt_v1"; // метка «выбор файла открыт»; осталась после перезагрузки страницы — приложение перезапустилось во время выбора
  var LS_PREFIX = "deskImg_";   // запасное хранение картинки в localStorage, если IndexedDB не отвечает
  var SYNC_DELAY_MS = 300;      // пауза между правкой и отправкой изменённых страниц в облако
  var PULL_WATCH_MS = 3000;     // как часто открытый стол спрашивает облако о чужих правках раскладки и задач
  var PENDING_TASK_MS = 600000; // сколько ждём задачу, чья карточка уже пришла, а самой задачи на этом устройстве ещё нет
  var ASK_TASKS_MIN_MS = 1500;  // не чаще: просьба к облаку прислать задачи
  var pendingTaskSince = {};    // taskId → когда впервые увидели карточку, чья задача ещё не пришла
  var askTasksAt = 0;           // когда в последний раз просили у облака задачи
  var INCOMING_KEY = "deskImgIncoming_v1"; // картинки, пришедшие с других устройств раньше, чем пришла страница с ними (чтобы не качать повторно)
  var syncApi = (deps && deps.sync) || null; // облако раскладки (my.js): savePage/removePage/saveMeta/cloudSoon/pull/syncImages/registerImage/unregisterImage

  var ICON = {
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"></path></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"></path></svg>',
    addImg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="14" height="12" rx="1.5"></rect><circle cx="7" cy="9" r="1.2" fill="currentColor" stroke="none"></circle><path d="M3.5 14.5l3.4-3.6 2.4 2.2 3-3.4 3.2 4.2"></path><path d="M19 15v6M16 18h6"></path></svg>',
    addPage: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 3h8l4 4v6"></path><path d="M5.5 3v17a1 1 0 0 0 1 1H12"></path><path d="M13.5 3v4h4"></path><path d="M18 15.5v6M15 18.5h6"></path></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"></path><path d="M9.5 7V4.5h5V7"></path><path d="M6.5 7l1 13h9l1-13"></path><path d="M10 11v6M14 11v6"></path></svg>',
    front: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="12" height="12" rx="1.3"></rect><rect x="9" y="9" width="12" height="12" rx="1.3" fill="currentColor" fill-opacity=".35"></rect></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="1.3"></rect><rect x="3" y="3" width="12" height="12" rx="1.3" fill="currentColor" fill-opacity=".35"></rect></svg>'
  };

  ICON.addTask = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6v3H9z"></path><path d="M8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h6"></path><path d="M16 5h2a1 1 0 0 1 1 1v5"></path><path d="M8 11h6M8 15h3"></path><path d="M18 14.5v6M15 17.5h6"></path></svg>';
  ICON.newTask = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="3"></rect><path d="M12 8v8M8 12h8"></path></svg>';
  ICON.addCard = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4" width="13" height="13.5" rx="2.2"></rect><path d="M2.5 15h13" stroke-opacity=".5"></path><path d="M19 15v6M16 18h6"></path></svg>';
  ICON.draw = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="9" r="5"></circle><rect x="11" y="11" width="10" height="10" rx="1.5"></rect></svg>';
  ICON.pen = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4L16.5 4.5a1.8 1.8 0 0 1 2.5 0l.5.5a1.8 1.8 0 0 1 0 2.5L8 19z"></path><path d="M14.5 6.5l3 3"></path></svg>';
  ICON.line = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 19.5L19.5 4.5"></path></svg>';
  ICON.arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 19.5L19 5"></path><path d="M10 5h9v9"></path></svg>';
  ICON.rect = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="1.5"></rect></svg>';
  ICON.circle = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"></circle></svg>';
  ICON.tri = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4.5l8.5 15h-17z"></path></svg>';
  ICON.text = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 7V5h13v2"></path><path d="M12 5v14.5"></path><path d="M9 19.5h6"></path></svg>';

  var TOOLS = [
    ["pen", "Карандаш"], ["line", "Линия"], ["arrow", "Стрелка"], ["rect", "Квадрат"],
    ["circle", "Круг"], ["tri", "Треугольник"], ["text", "Текст"]
  ];
  var PALETTE = ["#000000", "#ffffff", "#e53935", "#fb8c00", "#fdd835", "#43a047", "#00acc1", "#1e88e5", "#5e35b1", "#d81b60", "#8d6e63", "#757575"];
  var MARK_KINDS = { pen: 1, line: 1, arrow: 1, rect: 1, circle: 1, tri: 1, text: 1 };
  var COLOR_KEY = "deskColor_v1";
  var DEF_COLOR = "#e53935";
  var MAX_MARKS = 300;          // рисунков на страницу
  var MAX_PEN_PTS = 1500;       // точек в одном штрихе карандаша
  var TEXT_FS = 0.06;           // кегль нового текста, доля ширины стола
  var HIT_PX = 16;              // допуск нажатия на линию рисунка, px
  var HANDLE_PX = 24;           // допуск нажатия на угловой кружок, px
  var MIN_MARK_PX = 24;         // наименьший размер рисунка при масштабировании, px

  // ---------------------------------------------------------------- данные
  var data = null;            // { v:1, cur:0, pages:[{id, items:[{id,x,y,w,ar}]}] }; порядок items = порядок наложения (последний сверху)
  var imgCache = {};          // id → data:URL (только для картинок текущей страницы)
  var selId = null;           // выбранная картинка
  var gesture = null;
  var Z = { z: 1, tx: 0, ty: 0 }; // масштаб и сдвиг всего стола (только показ, не хранится): экран = z * точка стола + (tx, ty)
  var lastTouchAt = 0;
  var taskTouch = null;       // палец лёг на карточку задачи: сдвинется дальше DRAG_START_PX — карточка поедет за пальцем; не сдвинется — это нажатие, карточка живёт своими жестами
  var noClickUntil = 0;       // до этого момента нажатия на карточки гасим: палец только что таскал карточку, а не нажимал в ней
  var carry = null;           // перенос двойным кликом мышью: { id, r0 } — предмет едет за курсором, клик ставит его, Esc возвращает
  var carrySwallowUntil = 0;  // до этого момента гасим клики после того, как предмет поставлен (иначе клик попадёт в карточку)
  var saveTimer = null;
  var syncTimer = null;       // отложенная отправка изменённых страниц в облако
  var pullTimer = null;       // опрос облака на открытом столе (startPullWatch)
  var pullBusy = false;       // предыдущий запрос ещё идёт
  var pendingRecs = null;     // чужие записи, принятые во время жеста/ввода текста — применим, когда он кончится
  var applyTimer = null;
  var toastTimer = null;
  var armTimer = null;
  var armed = "";             // "item" | "page" — какая кнопка удаления сейчас «взведена»
  var resizeBound = false;
  var board = null;           // размер листа стола: { w: ширина px, ar: высота/ширина, vw: ширина окна при вертикальном экране } — не зависит от ориентации
  var dbRef = null;
  var dbFailed = false;
  var pickWait = false;       // системный выбор файла открыт, ответа ещё нет
  var pickBound = false;
  var adding = false;         // идёт добавление картинок
  var selMark = null;         // выбранный рисунок (selId и selMark не бывают заняты одновременно)
  var tool = "";              // активный инструмент рисования: pen|line|arrow|rect|circle|tri|text или ""
  var drawOpen = false;       // панель инструментов открыта
  var paletteOpen = false;
  var curColor = DEF_COLOR;
  var marksRaf = 0;
  var sizeTimer = null;
  var lastSize = "";
  var dlgState = null;        // окно ввода текста: { mode:"new"|"edit", x, y, id }
  var pickOpen = false;       // окно выбора карточки открыто
  var pickTab = "item";       // вкладка окна выбора: item | book | note
  var pickData = null;        // { items:[{id,title,label,color}], books:[{id,name}], notes:[{noteId,name,color}]|null } — null до ответа
  var pickRows = [];          // строки, которые сейчас на экране окна выбора (после поиска)

  function dlog(t){ try{ if(window.Debug && window.Debug.log) window.Debug.log("Стол: " + t); }catch(e){} }

  function uid(){ return "d" + Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36); }

  function cleanMarks(ms){
    var out = [];
    if(!ms || !ms.length) return out;
    for(var i = 0; i < ms.length && out.length < MAX_MARKS; i++){
      var m = ms[i];
      if(!m || !m.id || !MARK_KINDS[m.k] || !m.p || !m.p.length) continue;
      var ok = true, pp = [];
      for(var j = 0; j < m.p.length && j < MAX_PEN_PTS; j++){
        var pt = m.p[j];
        if(!pt || !isFinite(pt[0]) || !isFinite(pt[1])){ ok = false; break; }
        pp.push([pt[0], pt[1]]);
      }
      if(!ok) continue;
      if(m.k === "text"){
        if(!(m.fs > 0) || typeof m.t !== "string" || !m.t) continue;
      } else if(m.k !== "pen" && pp.length < 2) continue;
      out.push({ id: String(m.id), k: m.k, c: typeof m.c === "string" && /^#[0-9a-f]{6}$/i.test(m.c) ? m.c : DEF_COLOR, p: pp, fs: m.fs, t: m.t, u: m.u > 0 ? m.u : undefined });
    }
    return out;
  }
  // «надгробия» удалённых предметов страницы: id → метка удаления (общие часы data.hlc)
  function cleanDel(d){
    var out = {}, n = 0, k;
    if(!d || typeof d !== "object") return out;
    for(k in d){
      if(!d.hasOwnProperty(k) || !(d[k] > 0) || n >= DEL_MAX) continue;
      out[k] = d[k]; n++;
    }
    return out;
  }

  function cleanItems(its){
    var clean = [];
    if(!its || !its.length) return clean;
    for(var i = 0; i < its.length; i++){
      var it = its[i];
      if(it && it.type === "task" && !it.taskId) continue;
      if(it && it.type === "task" && it.fit === undefined) it.fit = it.w > 0.9; // прежние карточки с шириной «по умолчанию» подтягиваются к ширине карточки во вкладках задач
      if(it && it.type === "task" && it.fit) it.w = FIT_W; // у обычной карточки в записи — общая для всех устройств ширина (прежние записи хранили ширину колонки конкретного устройства)
      if(it && it.type === "card" && !(CARD_SRC[it.src] === 1 && typeof it.ref === "string" && it.ref)) continue; // битая карточка
      if(it && it.id && isFinite(it.x) && isFinite(it.y) && it.w > 0 && it.ar > 0) clean.push(it);
    }
    return clean;
  }

  function loadData(){
    var d = null;
    try{ d = JSON.parse(localStorage.getItem(LAYOUT_KEY) || "null"); }catch(e){ d = null; }
    if(!d || !d.pages || !d.pages.length){
      d = { v: 1, cur: 0, pages: [{ id: uid(), items: [], marks: [] }] };
    }
    if(typeof d.cur !== "number" || d.cur < 0 || d.cur >= d.pages.length) d.cur = 0;
    if(!d.gone || typeof d.gone !== "object") d.gone = {}; // удалённые здесь страницы, о которых облако ещё не знает: id → метка удаления
    for(var p = 0; p < d.pages.length; p++){
      d.pages[p].marks = cleanMarks(d.pages[p].marks);
      d.pages[p].items = cleanItems(d.pages[p].items);
      d.pages[p].del = cleanDel(d.pages[p].del);
      if(!hasKeys(d.pages[p].del)) delete d.pages[p].del;
    }
    var hl = d.hlc;
    data = d; // initSigs/seeU работают с data; loadData вызывают, когда data ещё нет
    for(p = 0; p < d.pages.length; p++) initSigs(d.pages[p]);
    if(hl > (d.hlc || 0)) d.hlc = hl;
    return d;
  }
  // сохранить на устройстве, ничего не отправляя (метки и подписи синхронизации тоже лежат в раскладке)
  function persist(){
    try{ localStorage.setItem(LAYOUT_KEY, JSON.stringify(data)); }catch(e){}
  }
  function saveNow(){
    if(saveTimer){ clearTimeout(saveTimer); saveTimer = null; }
    if(data && data.pages[data.cur]) stampDirty(page()); // правка получает метку сразу (а не при отправке): так она новее всего, что устройство видело до неё
    persist();
    pushSoon();
  }
  function saveSoon(){
    if(saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 250);
  }
  function page(){ return data.pages[data.cur]; }
  function findItem(id){
    var its = page().items;
    for(var i = 0; i < its.length; i++) if(its[i].id === id) return its[i];
    return null;
  }

  // ---------------------------------------------------------------- синхронизация раскладки между устройствами
  // Что уходит в облако: страница целиком (items + marks) и порядок страниц. Что остаётся своим: data.cur, масштаб, выбор, цвет.
  function hashStr(str){
    var h = 2166136261;
    for(var i = 0; i < str.length; i++){
      h ^= str.charCodeAt(i);
      h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
    }
    return str.length + ":" + h.toString(36);
  }
  function pageContent(pg){ return { items: pg.items, marks: pg.marks, projectId: pg.projectId || undefined, auto: pg.auto ? 1 : undefined, hidden: (pg.hidden && pg.hidden.length) ? pg.hidden : undefined, del: hasKeys(pg.del) ? pg.del : undefined }; }
  function hasKeys(o){ if(!o) return false; for(var k in o) if(o.hasOwnProperty(k)) return true; return false; } // projectId — проект страницы; auto — задачи проекта сами встают на стол; hidden — задачи проекта, убранные со стола (обратно сами не встают); пустое в данные не попадает
  function setPageProject(pg, id){ if(typeof id === "string" && id) pg.projectId = id; else delete pg.projectId; }
  function setPageExtra(pg, c){ // auto/hidden из чужой записи страницы
    if(c && c.auto) pg.auto = 1; else delete pg.auto;
    var h = [];
    if(c && c.hidden && c.hidden.length !== undefined) for(var i = 0; i < c.hidden.length && h.length < 400; i++) if(typeof c.hidden[i] === "string" && c.hidden[i]) h.push(c.hidden[i]);
    if(h.length) pg.hidden = h; else delete pg.hidden;
  }
  function isHidden(pg, taskId){ return !!(pg.hidden && pg.hidden.indexOf(taskId) >= 0); }
  function hideTask(pg, taskId){
    if(!pg.hidden) pg.hidden = [];
    if(pg.hidden.indexOf(taskId) < 0) pg.hidden.push(taskId);
    while(pg.hidden.length > 400) pg.hidden.shift();
  }
  function pageSig(pg){ return hashStr(JSON.stringify(pageContent(pg))); }

  // ---- слияние раскладки по предметам (13.0)
  // Метка правки `u` — «часы» data.hlc: не меньше любой метки, которую это устройство видело (своей или чужой), поэтому правка,
  // сделанная после того, как чужая принята, всегда новее неё, даже если часы телефонов расходятся.
  function seeU(v){ if(data && v > 0 && v > (data.hlc || 0)) data.hlc = v; }
  function nextU(){
    var n = Math.max(Date.now(), (data.hlc || 0) + 1);
    data.hlc = n;
    return n;
  }
  var elemSigs = {};            // id предмета/рисунка → его содержимое (без `u`) на момент последней метки: изменилось — ставим новую `u`
  function elemSig(e){
    var c = {}, k;
    for(k in e) if(e.hasOwnProperty(k) && k !== "u") c[k] = e[k];
    return JSON.stringify(c);
  }
  function stampList(list){
    for(var i = 0; i < list.length; i++){
      var e = list[i], sg = elemSig(e);
      if(!elemSigs.hasOwnProperty(e.id)){ elemSigs[e.id] = sg; if(!(e.u > 0)) e.u = nextU(); continue; } // новый предмет (старые записи без `u` запоминаются в initSigs)
      if(elemSigs[e.id] !== sg){ e.u = nextU(); elemSigs[e.id] = sg; }
    }
  }
  function stampDirty(pg){ if(!pg || !data) return; stampList(pg.items); stampList(pg.marks); }
  // записи, пришедшие с диска или из облака: считаются «как есть» (`u` не трогаем, у старых её нет — они старше любой правки)
  function initSigs(pg){
    var lists = [pg.items, pg.marks], i, j;
    for(j = 0; j < 2; j++) for(i = 0; i < lists[j].length; i++) elemSigs[lists[j][i].id] = elemSig(lists[j][i]);
    for(var id in pg.del) if(pg.del.hasOwnProperty(id)) seeU(pg.del[id]);
    for(j = 0; j < 2; j++) for(i = 0; i < lists[j].length; i++) seeU(lists[j][i].u);
  }
  function tomb(pg, id){
    if(!pg.del) pg.del = {};
    pg.del[id] = nextU();
    delete elemSigs[id];
    var keys = [], k;
    for(k in pg.del) if(pg.del.hasOwnProperty(k)) keys.push(k);
    if(keys.length > DEL_MAX){
      keys.sort(function(a, b){ return pg.del[a] - pg.del[b]; });
      for(var i = 0; i < keys.length - DEL_MAX; i++) delete pg.del[keys[i]];
    }
  }
  function pickElem(l, r){
    if(!l) return r;
    if(!r) return l;
    var lu = l.u || 0, ru = r.u || 0;
    if(ru !== lu) return ru > lu ? r : l;
    return JSON.stringify(r) < JSON.stringify(l) ? r : l; // метки равны — одинаковый выбор на всех устройствах
  }
  // порядок (слои) берём у более свежей страницы; предмет, которого нет с одной стороны, остаётся, если его не удалили позже последней правки
  function mergeList(local, remote, del, remoteFirst){
    var lm = {}, rm = {}, used = {}, out = [], i;
    for(i = 0; i < local.length; i++) lm[local[i].id] = local[i];
    for(i = 0; i < remote.length; i++) rm[remote[i].id] = remote[i];
    var first = remoteFirst ? remote : local, second = remoteFirst ? local : remote;
    function take(e){
      if(used[e.id]) return;
      used[e.id] = true;
      var pk = pickElem(lm[e.id], rm[e.id]);
      if(del[pk.id] && del[pk.id] >= (pk.u || 0)) return;
      out.push(pk);
    }
    for(i = 0; i < first.length; i++) take(first[i]);
    for(i = 0; i < second.length; i++) take(second[i]);
    return out;
  }
  // Влить чужую запись страницы в свою. true — у нас что-то изменилось.
  function mergeRemotePage(loc, rec){
    stampDirty(loc); // свои неотправленные правки получают метки раньше, чем сравниваются с чужими
    var rc = rec.c, rt = rec.t || 0, before = pageSig(loc);
    seeU(rt);
    var remoteNewer = rt > (loc.t || 0);
    var rItems = cleanItems(rc.items), rMarks = cleanMarks(rc.marks), rDel = cleanDel(rc.del), k, i;
    var del = {};
    for(k in (loc.del || {})) if(loc.del.hasOwnProperty(k)) del[k] = loc.del[k];
    for(k in rDel) if(rDel.hasOwnProperty(k)){ seeU(rDel[k]); if(!(del[k] >= rDel[k])) del[k] = rDel[k]; }
    for(i = 0; i < rItems.length; i++) seeU(rItems[i].u);
    for(i = 0; i < rMarks.length; i++) seeU(rMarks[i].u);
    var oldPid = loc.projectId;
    loc.items = mergeList(loc.items, rItems, del, remoteNewer);
    loc.marks = mergeList(loc.marks, rMarks, del, remoteNewer);
    if(hasKeys(del)) loc.del = del; else delete loc.del;
    if(rc.projectId && (remoteNewer || !loc.projectId)) setPageProject(loc, rc.projectId); // запись без проекта (старое устройство) проект страницы не стирает
    var keepHidden = loc.hidden ? loc.hidden.slice() : [];
    if(remoteNewer) setPageExtra(loc, rc);
    for(i = 0; i < keepHidden.length; i++) hideTask(loc, keepHidden[i]); // «убрано со стола» только добавляется
    if(oldPid && oldPid !== loc.projectId) dropEmptyProject(oldPid); // на двух устройствах сразу завели проект одной странице — лишний пустой уходит
    initSigs(loc);
    loc.t = Math.max(loc.t || 0, rt);
    loc.rt = rt;
    var after = pageSig(loc);
    if(after === before) return false;
    // получилось ровно то, что в облаке — отправлять нечего; иначе (свои предметы, которых там нет) страница уйдёт сама
    var rem = { items: rItems, marks: rMarks, projectId: rc.projectId, auto: rc.auto, hidden: rc.hidden, del: rDel };
    var tmp = { items: loc.items, marks: loc.marks, projectId: loc.projectId, auto: loc.auto, hidden: loc.hidden, del: loc.del };
    if(pageSig(tmp) === pageSig(rem)) loc.s = after;
    return true;
  }
  // нетронутая страница: ни разу не правили и в ней пусто (стартовая «заглушка» устройства) — в облако не уходит
  function isPristine(pg){ return !pg.t && !pg.items.length && !pg.marks.length; }
  function orderIds(){
    var o = [];
    for(var i = 0; i < data.pages.length; i++) if(!isPristine(data.pages[i])) o.push(data.pages[i].id);
    return o;
  }
  function localPage(id){
    for(var i = 0; i < data.pages.length; i++) if(data.pages[i].id === id) return data.pages[i];
    return null;
  }
  function pushSoon(){
    if(!syncApi) return;
    if(syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(pushNow, SYNC_DELAY_MS);
  }
  // движок мог отказать в записи (нет области синхронизации, ошибка хранилища): тогда страница НЕ отправлена — снимаем подпись «отправлено»,
  // чтобы следующая отправка взяла её снова (метка `t` остаётся прежней)
  function retryPush(){
    if(syncTimer) return;
    syncTimer = setTimeout(pushNow, 5000);
  }
  function watchSave(pg, sig, res){
    if(!res || typeof res.then !== "function") return;
    res.then(function(r){
      if(r && r.ok === false){
        if(pg.s === sig) pg.s = null;
        dlog("движок не принял страницу, повторю");
        retryPush();
      }
    }, function(){ if(pg.s === sig) pg.s = null; retryPush(); });
  }
  // отдать движку всё, что изменилось с прошлой отправки: страницы (по подписи), удалённые страницы, порядок
  function pushNow(){
    syncTimer = null;
    if(!syncApi || !data) return;
    var now = Date.now(), dirty = false, i;
    for(i = 0; i < data.pages.length; i++){
      var pg = data.pages[i];
      if(isPristine(pg)) continue;
      stampDirty(pg);
      var sig = pageSig(pg);
      if(pg.s === sig) continue;
      // s есть и не совпала — страницу правили: новая метка; s нет, а метка есть — повторная отправка (новая область синхронизации): метка прежняя
      if(!pg.t || pg.s){ pg.t = Math.max(nextU(), (pg.t || 0) + 1); seeU(pg.t); }
      pg.s = sig;
      dirty = true;
      try{ watchSave(pg, sig, syncApi.savePage("pg-" + pg.id, pageContent(pg), pg.t)); }catch(e){ pg.s = null; retryPush(); dlog("не отдал страницу движку: " + (e && e.message ? e.message : e)); }
    }
    for(var gid in data.gone){
      if(!data.gone.hasOwnProperty(gid)) continue;
      try{ syncApi.removePage("pg-" + gid, data.gone[gid]); }catch(e2){ dlog("не отдал удаление страницы движку: " + (e2 && e2.message ? e2.message : e2)); }
      delete data.gone[gid];
      dirty = true;
    }
    var ord = orderIds(), osig = ord.join(",");
    if(osig !== (data.ms || "") && (ord.length || data.ms)){
      data.mt = Math.max(now, (data.mt || 0) + 1);
      data.ms = osig;
      try{ syncApi.saveMeta({ order: ord }, data.mt); }catch(e3){ dlog("не отдал порядок страниц движку: " + (e3 && e3.message ? e3.message : e3)); }
      dirty = true;
    }
    if(dirty){
      persist();
      try{ syncApi.cloudSoon(); }catch(e4){}
    }
  }
  // новая область синхронизации (подключились по коду, сменили код): старые подписи «уже отправлено» больше не верны — отправляем всё заново
  // приложение сворачивают / закрывают: не ждать паузы — несохранённое и неотправленное уходит сразу
  function flushNow(){
    if(!data) return;
    if(saveTimer){ clearTimeout(saveTimer); saveTimer = null; stampDirty(page()); persist(); }
    if(syncTimer){ clearTimeout(syncTimer); syncTimer = null; }
    saveViewNow();
    pushNow();
  }
  function resyncAll(){
    if(!data) data = loadData();
    for(var i = 0; i < data.pages.length; i++) data.pages[i].s = null;
    data.ms = "";
    persist();
    pushNow();
  }

  // Чужие записи из облака (my.js отдаёт снимок store: [{ id, c, t, dead }]). Страница заменяется целиком, если чужая метка новее
  // и своих неотправленных правок в ней нет; удалённая там страница удаляется здесь, если её не правили позже.
  function applyRemote(recs){
    if(!recs || !recs.length) return;
    if(!data) data = loadData();
    if(gesture || dlgState){ // человек сейчас двигает/рисует/вводит текст — не перерисовываем из-под пальца
      pendingRecs = recs;
      if(!applyTimer) applyTimer = setTimeout(function(){
        applyTimer = null;
        var r = pendingRecs; pendingRecs = null;
        if(r) applyRemote(r);
      }, 1200);
      return;
    }
    var curId = data.pages[data.cur] ? data.pages[data.cur].id : null;
    var changed = false, metaRec = null, i, k, rec;
    for(i = 0; i < recs.length; i++){
      rec = recs[i];
      if(!rec || typeof rec.id !== "string") continue;
      if(rec.id === "meta"){
        if(!rec.dead && rec.c && rec.c.order && rec.c.order.length !== undefined) metaRec = rec;
        continue;
      }
      if(rec.id.indexOf("pg-") !== 0) continue;
      var pid = rec.id.slice(3), loc = localPage(pid);
      if(rec.dead){
        if(loc && !data.gone[pid] && (loc.t || 0) <= rec.t){
          data.pages.splice(data.pages.indexOf(loc), 1);
          changed = true;
        }
        continue;
      }
      if(!rec.c) continue;
      if(loc){
        if(rec.t <= (loc.rt || 0)) continue;           // эту версию уже вливали
        if(mergeRemotePage(loc, rec)) changed = true;  // 13.0: по предметам — побеждает более свежая правка каждого, свои неотправленные не теряются
      } else {
        if(data.gone[pid]) continue;                  // эту страницу только что удалили здесь
        var np = { id: pid, items: cleanItems(rec.c.items), marks: cleanMarks(rec.c.marks), t: rec.t, rt: rec.t };
        np.del = cleanDel(rec.c.del);
        if(!hasKeys(np.del)) delete np.del;
        setPageProject(np, rec.c.projectId);
        setPageExtra(np, rec.c);
        seeU(rec.t);
        initSigs(np);
        np.s = pageSig(np);
        data.pages.push(np);
        changed = true;
      }
    }
    // пришли настоящие страницы — стартовая пустая «заглушка» этого устройства не нужна
    var real = 0;
    for(i = 0; i < data.pages.length; i++) if(!isPristine(data.pages[i])) real++;
    if(real){
      for(i = data.pages.length - 1; i >= 0; i--){
        if(isPristine(data.pages[i])){
          var stubPid = data.pages[i].projectId;
          data.pages.splice(i, 1); changed = true;
          if(stubPid) dropEmptyProject(stubPid); // у стартовой «заглушки» проект уже мог завестись — он пустой и никому не нужен
        }
      }
    }
    if(!data.pages.length){ data.pages.push({ id: uid(), items: [], marks: [] }); changed = true; }
    // порядок страниц: берём чужой, если он не старше нашего; страницы, которых в нём нет, остаются в конце в своём порядке
    if(metaRec && metaRec.t >= (data.mt || 0)){
      var ord = metaRec.c.order, pos = {};
      for(k = 0; k < ord.length; k++) pos[String(ord[k])] = k;
      var withIdx = [];
      for(k = 0; k < data.pages.length; k++){
        var pgk = data.pages[k];
        withIdx.push({ p: pgk, o: pos.hasOwnProperty(pgk.id) ? pos[pgk.id] : 1000000 + k });
      }
      withIdx.sort(function(a, b){ return a.o - b.o; });
      for(k = 0; k < withIdx.length; k++){
        if(data.pages[k] !== withIdx[k].p){ changed = true; }
        data.pages[k] = withIdx[k].p;
      }
      data.mt = metaRec.t;
      data.ms = ord.join(",");
    }
    var ci = -1;
    for(i = 0; i < data.pages.length; i++) if(data.pages[i].id === curId) ci = i;
    if(ci < 0) ci = Math.min(data.cur, data.pages.length - 1);
    if(ci !== data.cur){ data.cur = ci; changed = true; }
    if(!changed) return;
    dlog("с других устройств принята раскладка, страниц: " + data.pages.length);
    persist();
    pushSoon(); // порядок мог стать «чужие + наши»: отправим объединённый
    if(rootEl()){
      pruneTasks();
      renderPage(0); // выбор сам снимется, если выбранного элемента на странице больше нет
    }
    try{ if(syncApi && syncApi.syncImages) syncApi.syncImages(true); }catch(e5){} // докачать картинки новых элементов (без ожидания обычной паузы между сверками)
  }

  // ---------------------------------------------------------------- IndexedDB (картинки)
  // ---------------------------------------------------------------- задачи на столе
  function onDeskTaskIds(){
    var m = {};
    for(var p = 0; p < data.pages.length; p++){
      var its = data.pages[p].items;
      for(var i = 0; i < its.length; i++) if(its[i].type === "task") m[its[i].taskId] = true;
    }
    return m;
  }
  // скопированные задачи, которых ещё нет на столе (ни на одной странице)
  function availableTasks(){
    if(!tasksApi || !data) return [];
    var on = onDeskTaskIds(), list = [], out = [], seen = {};
    try{ list = tasksApi.copied(); }catch(e){ list = []; }
    for(var i = 0; i < list.length; i++) if(!on[list[i].id]){ out.push(list[i]); seen[list[i].id] = true; }
    // задачи проекта этой страницы (те же, что на экране «Все задачи проекта»), которых ещё нет на столе: новые задачи проекта можно поставить на стол
    try{
      var pg = page();
      if(pg && pg.projectId && tasksApi.projectTasks && tasksApi.projectAlive(pg.projectId)){
        var pl = tasksApi.projectTasks(pg.projectId);
        for(var j = 0; j < pl.length; j++) if(!on[pl[j].id] && !seen[pl[j].id]){ out.push(pl[j]); seen[pl[j].id] = true; }
      }
    }catch(e2){}
    return out;
  }
  // Ширина карточки задачи на вкладках задач (modals.css, .task-grid-list): одна колонка; от 788 px ширины окна — две, от 1182 — три,
  // от 1576 — четыре; зазор колонок 2 px; поля списка по 8 px. Карточка на столе (пока её не растянули вручную, `fit`) берёт ту же ширину,
  // поэтому вид, размер текста и кнопок у неё такие же, как во вкладках.
  function listCardW(W){
    var vw = (board && board.vw) || window.innerWidth || W; // не зависит от ориентации: карточка задачи на столе не меняет вид при повороте
    var cols = vw >= 1576 ? 4 : vw >= 1182 ? 3 : vw >= 788 ? 2 : 1;
    return Math.max(1, (W - 16 - (cols - 1) * 2) / cols);
  }
  // Ширина обычной карточки на столе, в пикселях листа: доля FIT_W от ширины листа, как у картинки. От устройства не зависит (в отличие от listCardW,
  // по которой карточка только вёрстывается внутри): положения и размеры в долях листа дают на телефоне и на планшете одну и ту же раскладку.
  function fitCardW(W){ return FIT_W * W; }
  function taskMinW(W){ return Math.min(TASK_MIN_W * W, 0.7 * listCardW(W)); } // уже не сжимается: в ряду кнопок не хватит места
  // выполненные и удалённые задачи со стола уходят; одна задача — одна карточка
  function pruneTasks(){
    if(!tasksApi) return;
    if(tasksApi.ready && !tasksApi.ready()) return; // задачи ещё не сверены с облаком: «нет задачи» может значить «ещё не пришла»
    var changed = false, seen = {}, removed = [], waiting = false;
    for(var p = 0; p < data.pages.length; p++){
      var its = data.pages[p].items, keep = [];
      for(var i = 0; i < its.length; i++){
        var it = its[i];
        if(it.type === "task"){
          if(seen[it.taskId]){ changed = true; removed.push(it.id); tomb(data.pages[p], it.id); continue; } // вторая карточка той же задачи
          if(tasksApi.alive(it.taskId)){ delete pendingTaskSince[it.taskId]; }
          else if(taskNotArrived(it.taskId)){ waiting = true; } // задача ещё в пути с другого устройства: карточку оставляем
          else { changed = true; removed.push(it.id); tomb(data.pages[p], it.id); continue; }
          seen[it.taskId] = true;
        }
        keep.push(it);
      }
      data.pages[p].items = keep;
    }
    if(changed) saveNow();
    if(waiting) askTasksNow();
    return removed;
  }
  // Карточка пришла с другого устройства раньше самой задачи (раскладка и задачи едут разными каналами). «Задачи нет» тут значит
  // «ещё не пришла», поэтому карточку не убираем (иначе страница без неё ушла бы в облако и стёрла карточку у автора) — но не вечно:
  // задача, которой нет и не появилось за `PENDING_TASK_MS`, считается пропавшей, и карточка уходит как раньше.
  function taskNotArrived(taskId){
    if(!tasksApi || !tasksApi.unknown || !tasksApi.unknown(taskId)) return false;
    var now = Date.now();
    if(!pendingTaskSince[taskId]) pendingTaskSince[taskId] = now;
    return now - pendingTaskSince[taskId] < PENDING_TASK_MS;
  }
  // просим облако сразу прислать задачи (общая склеенная сверка движка; сначала дешёвый «маячок»)
  function askTasksNow(){
    var t = Date.now();
    if(t - askTasksAt < ASK_TASKS_MIN_MS) return;
    askTasksAt = t;
    try{ if(syncApi && syncApi.pullTasks) syncApi.pullTasks(); }catch(e){ dlog("не попросил задачи у облака: " + (e && e.message ? e.message : e)); }
  }
  // ---------------------------------------------------------------- проект страницы (9.4)
  // Каждая страница стола = один проект вкладки «Projects». Страница хранит только его id (`projectId`); имя, задачи и «выполнено» — в самом проекте.
  function projReady(){ return !!(tasksApi && tasksApi.createDeskProject && tasksApi.projectExists && (!tasksApi.ready || tasksApi.ready())); }
  function projectName(pg){ var n = ""; try{ if(pg && pg.projectId && tasksApi && tasksApi.projectName) n = tasksApi.projectName(pg.projectId); }catch(e){} return n; }
  function liveTaskCount(pg){
    var n = 0;
    for(var i = 0; i < pg.items.length; i++) if(pg.items[i].type === "task" && tasksApi && tasksApi.alive(pg.items[i].taskId)) n++;
    return n;
  }
  // my.js: «этот проект — страница стола?» → { n: номер страницы, total, tasks: сколько живых карточек задач на ней } или null
  function projectInfo(projectId){
    if(!projectId) return null;
    if(!data) data = loadData();
    for(var i = 0; i < data.pages.length; i++){
      if(data.pages[i].projectId === projectId) return { n: i + 1, total: data.pages.length, tasks: liveTaskCount(data.pages[i]) };
    }
    return null;
  }
  // my.js: id задач, чьи карточки лежат на странице этого проекта (для экрана «Все задачи проекта»)
  function pageTaskIds(projectId){
    var out = [];
    if(!projectId) return out;
    if(!data) data = loadData();
    for(var i = 0; i < data.pages.length; i++){
      if(data.pages[i].projectId !== projectId) continue;
      var its = data.pages[i].items;
      for(var j = 0; j < its.length; j++) if(its[j].type === "task" && its[j].taskId && out.indexOf(its[j].taskId) < 0) out.push(its[j].taskId);
    }
    return out;
  }
  // у каждой страницы есть проект. Пока задачи не сверены с облаком — ничего не делаем (проект мог уже существовать).
  // Нетронутую стартовую страницу (заглушку нового устройства) пропускаем, пока withStub не true: пришедшие страницы её заменят.
  function ensureProjects(withStub){
    if(!data || !projReady()) return false;
    var changed = false;
    for(var i = 0; i < data.pages.length; i++){
      var pg = data.pages[i];
      if(pg.projectId) continue;
      if(isPristine(pg) && !withStub) continue;
      var id = null;
      try{ id = tasksApi.createDeskProject(); }catch(e){ dlog("не создал проект страницы: " + (e && e.message ? e.message : e)); }
      if(!id) continue;
      setPageProject(pg, id);
      pg.auto = 1; delete pg.hidden; // проект новый и пустой: всё, что в нём появится, — новое
      changed = true;
    }
    if(changed){ saveNow(); if(rootEl()) updateBar(); }
    return changed;
  }
  // лишний пустой проект (страницу заменила чужая / стартовая заглушка ушла): убираем, если он нигде не нужен
  function dropEmptyProject(pid){
    if(!pid || !tasksApi || !tasksApi.removeDeskProject || !tasksApi.projectExists) return;
    try{
      for(var i = 0; i < data.pages.length; i++) if(data.pages[i].projectId === pid) return;
      if(!tasksApi.projectExists(pid)) return;
      if(tasksApi.projectTasks(pid).length) return;
      tasksApi.removeDeskProject(pid);
    }catch(e){ dlog("лишний проект не убрал: " + (e && e.message ? e.message : e)); }
  }
  // убрать страницу i (картинки уходят вместе с ней). Последняя страница не исчезает, а очищается. Возвращает true, если страница осталась.
  function removePageAt(i){
    var pg = data.pages[i], ids = [], j;
    for(j = 0; j < pg.items.length; j++) if(pg.items[j].type !== "task" && pg.items[j].type !== "card") ids.push(pg.items[j].id);
    idbDelete(ids);
    for(j = 0; j < ids.length; j++) delete imgCache[ids[j]];
    unregisterImages(ids);
    if(data.pages.length === 1){
      pg.items = [];
      pg.marks = [];
      return true;
    }
    if(!isPristine(pg)) data.gone[pg.id] = Math.max(Date.now(), (pg.t || 0) + 1); // облако узнает об удалении
    data.pages.splice(i, 1);
    if(i < data.cur) data.cur--;
    if(data.cur >= data.pages.length) data.cur = data.pages.length - 1;
    if(data.cur < 0) data.cur = 0;
    return false;
  }
  // проект удалили (вкладка «Projects», другое устройство) — страница уходит вместе с ним. Только по настоящему «надгробию» задачи:
  // «проекта нет» может значить «ещё не пришёл». Возвращает true, если что-то изменилось.
  function dropDeadPages(){
    if(!data || !tasksApi || !tasksApi.projectDeleted) return false;
    if(tasksApi.ready && !tasksApi.ready()) return false;
    var gone = false;
    for(var i = data.pages.length - 1; i >= 0; i--){
      var pg = data.pages[i];
      if(!pg.projectId || !tasksApi.projectDeleted(pg.projectId)) continue;
      var kept = removePageAt(i);
      if(kept){ setPageProject(pg, null); delete pg.auto; delete pg.hidden; pg.t = Date.now(); } // единственная страница очищена; новый проект заведёт ensureProjects
      gone = true;
    }
    if(gone){ selId = null; selMark = null; saveNow(); }
    return gone;
  }
  // Задачи, созданные внутри проекта страницы (экран «Все задачи проекта»), встают на стол этой страницы. Что уже было в проекте к моменту,
  // когда страница стала «автоматической», и что убрали со стола, обратно не возвращается (`hidden`).
  function placeProjectTasks(){
    if(!data || !projReady() || !tasksApi.projectTasks || !tasksApi.projectAlive) return false;
    var placed = false, dirty = false, wait = false, on = onDeskTaskIds();
    for(var p = 0; p < data.pages.length; p++){
      var pg = data.pages[p];
      if(!pg.projectId || !tasksApi.projectAlive(pg.projectId)) continue;
      var list = tasksApi.projectTasks(pg.projectId), j;
      if(!pg.auto){ // страница из старой версии: то, что уже есть в проекте и не лежит на столе, «новым» не считается
        pg.auto = 1;
        for(j = 0; j < list.length; j++) if(!on[list[j].id]) hideTask(pg, list[j].id);
        dirty = true;
        continue;
      }
      for(j = 0; j < list.length; j++){
        var t = list[j];
        if(!t.has || on[t.id] || isHidden(pg, t.id)) continue; // пустую (ещё не написанную) пропускаем: встанет, когда в ней появится текст
        if(pg.items.length >= MAX_ITEMS) break;
        // карточку этой задачи мог положить автор на другом устройстве — она придёт вместе со страницей; ждём, а не кладём свою рядом
        var nowMs = Date.now();
        if(!autoSince[t.id]) autoSince[t.id] = nowMs;
        if(nowMs - autoSince[t.id] < AUTO_GRACE_MS){ wait = true; continue; }
        if(addTaskItem(t.id, pg, true)){ on[t.id] = true; placed = true; }
      }
    }
    if(dirty && !placed) saveNow();
    if(wait) setTimeout(tasksChanged, AUTO_GRACE_MS + 100);
    return placed;
  }
  var autoSince = {};           // taskId → когда стол впервые увидел задачу проекта без карточки (для AUTO_GRACE_MS)
  // my.js: состав задач изменился (отмечена выполненной где угодно — во вкладках задач, в архиве, с другого устройства).
  // Карточки таких задач сразу уходят со стола, без перезахода во вкладку.
  var tasksChangedTimer = null;
  function tasksChanged(){
    if(tasksChangedTimer) return;
    tasksChangedTimer = setTimeout(function(){
      tasksChangedTimer = null;
      if(!tasksApi) return;
      if(!data) data = loadData(); // стол не открывали, а задачи уже меняются: проекты и задачи страниц живут и без открытой вкладки
      var gone = dropDeadPages();
      var removed = pruneTasks() || [];
      placeProjectTasks();
      ensureProjects(false);
      if(!rootEl()) return;
      if(gone){ renderPage(0); return; } // страница удалена вместе с проектом: перерисовываем целиком
      updateBar();
      if(removed.length){
        for(var i = 0; i < removed.length; i++){
          var el = itemEl(removed[i]);
          if(el && el.parentNode) el.parentNode.removeChild(el);
          if(selId === removed[i]) selId = null;
        }
        restack();
        syncSelectionView();
        updateBar();
      }
      refreshChangedTasks(); // задача изменилась где-то ещё (вкладка задач, экран проекта, другое устройство, агент) — карточка показывает свежее
    }, 120);
  }
  // Вид задачи на момент последней отрисовки карточки (my.js tasksApi.sig): по нему видно, что карточка устарела
  var taskSigs = {};
  function taskSigOf(taskId){
    try{ return tasksApi && tasksApi.sig ? String(tasksApi.sig(taskId)) : ""; }catch(e){ return ""; }
  }
  // в карточке идёт правка текста (поле в фокусе): перерисовывать её нельзя — оборвётся ввод
  function taskCardEditing(el){
    var ae = document.activeElement;
    return !!(el && ae && el.contains(ae) && ae.className && String(ae.className).indexOf("task-editable") !== -1);
  }
  function remountTaskCard(it){
    var el = itemEl(it.id);
    if(!el) return;
    mountTask(it);
    var sz = stageSize();
    applyRect(el, rectOf(it, sz.w, sz.h));
    if(selId === it.id) syncSelectionView();
  }
  function refreshChangedTasks(){
    if(!tasksApi || !tasksApi.sig || !data || !rootEl()) return;
    var its = page().items;
    for(var i = 0; i < its.length; i++){
      var it = its[i];
      if(it.type !== "task") continue;
      var el = itemEl(it.id);
      if(!el || taskSigs[it.id] === taskSigOf(it.taskId) || taskCardEditing(el)) continue;
      remountTaskCard(it);
    }
  }
  // my.js: у задачи изменилось то, что видно на карточке (статус агента, время, приоритет…) — перерисовать её карточку на текущей странице
  // my.js: изменился общий вид карточек задач (шрифт, значки, ширина окна) — пересчитать размеры карточек на столе
  var relayoutTasksTimer = null;
  function relayoutTasks(){
    if(relayoutTasksTimer) return;
    relayoutTasksTimer = setTimeout(function(){
      relayoutTasksTimer = null;
      if(data && rootEl()) relayout();
    }, 60);
  }
  function refreshTask(taskId){
    if(!tasksApi || !data || !rootEl()) return;
    var its = page().items;
    for(var i = 0; i < its.length; i++){
      var it = its[i];
      if(it.type !== "task" || it.taskId !== taskId) continue;
      var el = itemEl(it.id);
      if(!el || taskCardEditing(el)) continue;
      remountTaskCard(it);
    }
  }
  // палец лёг в поле правки задачи: там свайп двигает каретку/выделение, карточку не таскаем
  function inTaskEditor(target, root){
    for(var n = target; n && n !== root; n = n.parentNode){
      if(n.className && String(n.className).indexOf("task-editable") !== -1) return true;
    }
    return false;
  }
  // касание стола мимо задачи: правка закрывается (поле теряет фокус — штатный blur сохраняет текст).
  // Сам стол перехватывает касания (preventDefault), поэтому браузер фокус не снимает — снимаем вручную.
  function blurTaskEditorOutside(){
    var ae = document.activeElement, st = stageEl();
    if(!ae || !st || !ae.className || String(ae.className).indexOf("task-editable") === -1) return;
    if(!st.contains(ae)) return;
    try{ ae.blur(); }catch(e){}
  }
  function isTaskContent(target){
    var el = hitItem(target);
    if(!el || !el.getAttribute("data-task")) return false;
    for(var n = target; n && n !== el; n = n.parentNode){
      if(n.className && String(n.className).indexOf("desk-handle") !== -1) return false;
    }
    return true; // тело карточки: касания — её собственные (правка, двойное касание, кнопки)
  }
  // после действия в карточке (выполнено, удаление, перенос, приоритет…): ушла со стола — убираем, иначе перерисовываем строку
  function afterTask(itemId){
    var it = null, pg = null;
    for(var p = 0; p < data.pages.length && !it; p++){
      for(var i = 0; i < data.pages[p].items.length; i++) if(data.pages[p].items[i].id === itemId){ it = data.pages[p].items[i]; pg = data.pages[p]; break; }
    }
    if(!it || !tasksApi) return;
    var el = itemEl(itemId);
    if(!tasksApi.alive(it.taskId)){
      pg.items.splice(pg.items.indexOf(it), 1);
      tomb(pg, it.id);
      if(el && el.parentNode) el.parentNode.removeChild(el);
      if(selId === itemId) selId = null;
      restack();
      saveNow();
      syncSelectionView();
      updateBar();
      return;
    }
    if(el) mountTask(it);
  }
  function mountTask(it){
    if(!tasksApi) return;
    tasksApi.mount(it.taskId, function(){ afterTask(it.id); });
    taskSigs[it.id] = taskSigOf(it.taskId);
  }
  // размер листа, когда вкладка «Стол» не открыта (стол не на экране): по запомненному размеру листа
  function offSize(){
    var b = board;
    if(!b){ try{ b = JSON.parse(localStorage.getItem(BOARD_KEY)); }catch(e){ b = null; } if(!(b && b.w > 0 && b.ar > 0)) b = null; }
    return b ? { w: b.w, h: b.w * b.ar } : { w: 0, h: 0 };
  }
  // Свободное место для карточки, выложенной автоматически (w, h — в долях ширины листа). Зависит ТОЛЬКО от содержимого страницы
  // (не от окна, масштаба и размера экрана), поэтому два устройства с одной и той же страницей выберут одно и то же место.
  function autoSlot(pg, w, h){
    var its = pg.items, step = 0.02, bot = 0.02, i;
    for(i = 0; i < its.length; i++){ var be = (its[i].y || 0) + (its[i].w || 0) * (its[i].ar || 0); if(be > bot) bot = be; }
    var xmax = Math.max(0.02, 1 - w - 0.02);
    for(var y = 0.02; y <= bot; y += step){
      for(var x = 0.02; x <= xmax + 1e-9; x += step){
        var free = true;
        for(i = 0; i < its.length; i++){
          var o = its[i], ow = o.w, oh = o.w * o.ar;
          if(x < o.x + ow && x + w > o.x && y < o.y + oh && y + h > o.y){ free = false; break; }
        }
        if(free) return { x: r4(x), y: r4(y) };
      }
    }
    return { x: 0.02, y: r4(bot + 0.02) };
  }
  // pgArg — страница, на которую класть (по умолчанию текущая); не текущая/стол закрыт — карточка просто записывается в раскладку.
  // auto — карточку кладёт сам стол (задача проекта пришла/создана вне стола): место по `autoSlot`, метка `u` = 1, то есть любая
  // карточка той же задачи, положенная руками на другом устройстве, главнее. id карточки задачи постоянный (`k<taskId>`): одна задача —
  // одна карточка на всех устройствах.
  function addTaskItem(taskId, pgArg, auto){
    var pg = pgArg || page(), cur = (pg === page()) && !!rootEl();
    if(!tasksApi || !tasksApi.alive(taskId)){ if(cur) toast("Эта задача уже недоступна."); return; }
    if(onDeskTaskIds()[taskId]) return;
    if(pg.items.length >= MAX_ITEMS){ if(cur) toast("На странице уже " + MAX_ITEMS + " элементов."); return; }
    var sz = cur ? stageSize() : offSize();
    var hr = sz.w > 0 ? sz.h / sz.w : 1.3;
    var nw = FIT_W;
    var pos = auto ? autoSlot(pg, nw, nw * TASK_AR) : findSlot(nw, nw * TASK_AR, hr, pg, false);
    var it = { id: "k" + taskId, type: "task", taskId: taskId, x: pos.x, y: pos.y, w: nw, ar: TASK_AR, fit: true };
    var tb = pg.del ? pg.del["k" + taskId] : 0;
    if(tb) delete pg.del["k" + taskId];
    it.u = auto ? (tb ? tb + 1 : 1) : nextU();
    elemSigs[it.id] = elemSig(it);
    pg.items.push(it);
    var sh = cur ? sheetEl() : null;
    if(sh){
      var el = makeItemEl(it);
      applyRect(el, rectOf(it, sz.w, sz.h));
      el.style.zIndex = String(pg.items.length);
      sh.appendChild(el);
      mountTask(it);
      applyRect(el, rectOf(it, sz.w, sz.h));
    }
    saveNow();
    updateBar();
    return it.id;
  }
  function closeTaskPick(){
    var o = q("deskTaskPick");
    if(o) o.className = "desk-tp";
  }
  function openTaskPick(){
    var list = availableTasks();
    var o = q("deskTaskPick"), box = q("deskTaskPickBox");
    if(!o || !box) return;
    if(!list.length){ toast("Нет задач для добавления."); updateBar(); return; }
    if(!tasksApi || !tasksApi.rowHtml || !tasksApi.mountPick){ toast("Окно выбора задач недоступно."); return; }
    // в окне лежат НАСТОЯЩИЕ карточки задач (тот же код оформления, что на вкладках): разметка и отрисовка — из my.js; сверху каждой —
    // обёртка, которая ловит нажатие (жесты самой карточки в окне выбора отключены)
    var h = '<div class="desk-tp-cap">Добавить задачу на стол</div>';
    for(var i = 0; i < list.length; i++){
      h += '<div class="desk-tp-item" data-task="' + esc(list[i].id) + '">' + tasksApi.rowHtml(list[i].id) + '</div>';
    }
    box.innerHTML = h;
    o.className = "desk-tp on"; // сначала показываем окно: подгонка карточки меряет её уже на экране
    var sz = stageSize();
    var w = Math.max(1, Math.min(box.clientWidth - 16, sz.w > 0 ? listCardW(sz.w) : box.clientWidth - 16));
    var items = box.querySelectorAll(".desk-tp-item");
    for(var k = 0; k < items.length; k++){
      items[k].style.width = w + "px";
      try{ tasksApi.mountPick(items[k].getAttribute("data-task")); }catch(e){}
    }
  }

  function openDb(cb){
    if(dbRef){ cb(dbRef); return; }
    if(dbFailed || !window.indexedDB){ dbFailed = true; cb(null); return; }
    var req;
    try{ req = indexedDB.open(DB_NAME, 1); }catch(e){ dbFailed = true; cb(null); return; }
    req.onupgradeneeded = function(){
      try{ req.result.createObjectStore(STORE); }catch(e){}
    };
    req.onsuccess = function(){ dbRef = req.result; cb(dbRef); };
    req.onerror = function(){ dbFailed = true; cb(null); };
    req.onblocked = function(){ dbFailed = true; cb(null); };
  }
  function lsPut(id, url){
    try{ localStorage.setItem(LS_PREFIX + id, url); return true; }catch(e){ return false; }
  }
  function lsGet(id){
    try{ var v = localStorage.getItem(LS_PREFIX + id); return typeof v === "string" && v ? v : null; }catch(e){ return null; }
  }
  function lsDel(id){ try{ localStorage.removeItem(LS_PREFIX + id); }catch(e){} }
  function idbPut(id, url, cb){
    var fin = false;
    var t = setTimeout(function(){ if(!fin){ fin = true; dlog("IndexedDB не ответил на запись"); cb(false); } }, IDB_MS);
    function end(ok){ if(fin) return; fin = true; clearTimeout(t); cb(ok); }
    openDb(function(db){
      if(!db){ end(false); return; }
      try{
        var tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(url, id);
        tx.oncomplete = function(){ end(true); };
        tx.onerror = function(){ end(false); };
        tx.onabort = function(){ end(false); };
      }catch(e){ end(false); }
    });
  }
  function idbGet(id, cb){
    var fin = false;
    var t = setTimeout(function(){ if(!fin){ fin = true; cb(null); } }, IDB_MS);
    function end(v){ if(fin) return; fin = true; clearTimeout(t); cb(v); }
    openDb(function(db){
      if(!db){ end(null); return; }
      try{
        var r = db.transaction(STORE, "readonly").objectStore(STORE).get(id);
        r.onsuccess = function(){ end(typeof r.result === "string" ? r.result : null); };
        r.onerror = function(){ end(null); };
      }catch(e){ end(null); }
    });
  }
  function idbDelete(ids){
    if(!ids || !ids.length) return;
    for(var j = 0; j < ids.length; j++) lsDel(ids[j]);
    openDb(function(db){
      if(!db) return;
      try{
        var tx = db.transaction(STORE, "readwrite");
        var os = tx.objectStore(STORE);
        for(var i = 0; i < ids.length; i++) os["delete"](ids[i]);
      }catch(e){}
    });
  }

  // ---------------------------------------------------------------- картинки стола в реестре файлов (my.js: registerFileRegistryAdapter("desk", …))
  // Идентификатор файла в реестре («hash») и его имя — id картинки: содержимое картинки на столе после добавления не меняется,
  // а одинаковые по содержимому картинки на разных местах остаются отдельными файлами (удаление одной не трогает другую).
  function idbHas(id, cb){
    var fin = false;
    var t = setTimeout(function(){ if(!fin){ fin = true; cb(false); } }, IDB_MS);
    function end(v){ if(fin) return; fin = true; clearTimeout(t); cb(v); }
    openDb(function(db){
      if(!db){ end(false); return; }
      try{
        var r = db.transaction(STORE, "readonly").objectStore(STORE).count(id);
        r.onsuccess = function(){ end(r.result > 0); };
        r.onerror = function(){ end(false); };
      }catch(e){ end(false); }
    });
  }
  function hasImage(id, cb){
    idbHas(id, function(ok){ cb(ok || !!lsGet(id)); });
  }
  function incomingGet(){
    try{ var o = JSON.parse(localStorage.getItem(INCOMING_KEY) || "{}"); return o && typeof o === "object" ? o : {}; }catch(e){ return {}; }
  }
  function incomingPut(o){ try{ localStorage.setItem(INCOMING_KEY, JSON.stringify(o)); }catch(e){} }
  function dataUrlToBuf(url){
    var i = String(url).indexOf(",");
    if(i < 0) return null;
    try{
      var bin = atob(url.slice(i + 1)), u8 = new Uint8Array(bin.length);
      for(var k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
      return u8.buffer;
    }catch(e){ return null; }
  }
  function bytesToDataUrl(u8){
    var bin = "";
    for(var i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, Math.min(i + 0x8000, u8.length)));
    return "data:" + (sniffMime(u8) || "image/jpeg") + ";base64," + btoa(bin);
  }
  var imageAdapter = {
    // что реально лежит на этом устройстве: картинки раскладки и те, что уже скачаны, но страница с ними ещё не пришла
    getLocalManifest: function(){
      return new Promise(function(resolve){
        if(!data) data = loadData();
        var ids = {}, list = [], inc = incomingGet(), p, i, k;
        for(p = 0; p < data.pages.length; p++){
          for(i = 0; i < data.pages[p].items.length; i++){
            var it = data.pages[p].items[i];
            if(it.type !== "task" && it.type !== "card") ids[it.id] = true;
          }
        }
        for(k in inc) if(inc.hasOwnProperty(k)) ids[k] = true;
        for(k in ids) if(ids.hasOwnProperty(k)) list.push(k);
        var m = {}, left = list.length;
        if(!left){ resolve(m); return; }
        for(i = 0; i < list.length; i++){
          (function(id){
            hasImage(id, function(ok){
              if(ok) m[id] = id;
              left--;
              if(left === 0) resolve(m);
            });
          })(list[i]);
        }
      });
    },
    readLocalBytes: function(hash, name){
      name = name || hash; // только что добавленной картинки в манифесте может ещё не быть (её имя = её id)
      return new Promise(function(resolve, reject){
        idbGet(name, function(url){
          if(!url) url = lsGet(name);
          if(!url){ reject(new Error("desk_image_missing")); return; }
          var b = dataUrlToBuf(url);
          if(b) resolve(b); else reject(new Error("desk_image_bad"));
        });
      });
    },
    saveIncoming: function(hash, name, bytes){
      name = name || hash;
      return new Promise(function(resolve, reject){
        var url;
        try{ url = bytesToDataUrl(bytes); }catch(e){ reject(e); return; }
        idbPut(name, url, function(ok){
          if(!ok && !lsPut(name, url)){ reject(new Error("desk_image_save_failed")); return; }
          var inc = incomingGet();
          inc[name] = Date.now();
          incomingPut(inc);
          // страница с этой картинкой может быть на экране — показать сразу
          if(rootEl() && itemEl(name)){ imgCache[name] = url; setImgSrc(name); }
          resolve();
        });
      });
    },
    removeLocal: function(hash, name){
      name = name || hash;
      idbDelete([name]);
      delete imgCache[name];
      var inc = incomingGet();
      if(inc.hasOwnProperty(name)){ delete inc[name]; incomingPut(inc); }
      return Promise.resolve();
    }
  };
  function registerImage(id, url){
    if(!syncApi || !syncApi.registerImage) return;
    try{ syncApi.registerImage(id, Math.floor(String(url).length * 0.75)); }catch(e){}
  }
  function unregisterImages(ids){
    if(!syncApi || !syncApi.unregisterImage) return;
    for(var i = 0; i < ids.length; i++){ try{ syncApi.unregisterImage(ids[i]); }catch(e){} }
  }

  // ---------------------------------------------------------------- чтение и уменьшение картинки
  // Явно не картинка (pdf, видео, текст): тип известен и не image/*. Пустой тип и application/octet-stream
  // пропускаем — так приходят файлы из системного выбора Android, настоящий тип узнаём по сигнатуре (sniffMime).
  function isClearlyNotImage(f){
    var t = String(f.type || "").toLowerCase();
    return !!t && t.indexOf("image/") !== 0 && t !== "application/octet-stream";
  }
  // Тип картинки по первым байтам файла; "" — не узнали.
  function sniffMime(u8){
    function at(i, str){
      for(var k = 0; k < str.length; k++) if(u8[i + k] !== str.charCodeAt(k)) return false;
      return true;
    }
    if(!u8 || u8.length < 12) return "";
    if(u8[0] === 0xFF && u8[1] === 0xD8 && u8[2] === 0xFF) return "image/jpeg";
    if(u8[0] === 0x89 && at(1, "PNG")) return "image/png";
    if(at(0, "GIF8")) return "image/gif";
    if(at(0, "RIFF") && at(8, "WEBP")) return "image/webp";
    if(at(0, "BM")) return "image/bmp";
    if(at(4, "ftyp")){
      var brand = String.fromCharCode(u8[8], u8[9], u8[10], u8[11]);
      if(/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(brand)) return "image/heic";
      if(/^avi[fs]$/.test(brand)) return "image/avif";
    }
    return "";
  }
  // Уменьшает уже открытую картинку до MAX_SIDE и отдаёт data:URL. origBlob — исходник (только известные jpg/png):
  // маленький исходник в пределах MAX_SIDE остаётся как есть.
  function fitImage(img, isPng, origBlob, done){
    var nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height;
    if(!(nw > 0 && nh > 0)){ done(null, "картинка не открылась"); return; }
    var scale = Math.min(1, MAX_SIDE / Math.max(nw, nh));
    if(scale === 1 && origBlob && origBlob.size <= KEEP_ORIGINAL_BYTES){
      var fr2 = new FileReader();
      fr2.onerror = function(){ done(null, "файл не читается"); };
      fr2.onload = function(){ done({ url: String(fr2.result || ""), w: nw, h: nh }); };
      fr2.readAsDataURL(origBlob);
      return;
    }
    var cw = Math.max(1, Math.round(nw * scale)), ch = Math.max(1, Math.round(nh * scale));
    try{
      var cv = document.createElement("canvas");
      cv.width = cw; cv.height = ch;
      var ctx = cv.getContext("2d");
      if(!isPng){ ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, cw, ch); }
      ctx.drawImage(img, 0, 0, cw, ch);
      var out = isPng ? cv.toDataURL("image/png") : cv.toDataURL("image/jpeg", 0.86);
      if(out.indexOf("data:image/") !== 0){ done(null, "не удалось уменьшить"); return; }
      done({ url: out, w: cw, h: ch });
    }catch(e){ done(null, "не хватило памяти на уменьшение"); }
  }

  // Открывает Blob/File как картинку через blob-URL с таймаутом. cb(img|null, why, release): release() отпускает blob-URL
  // (звать, когда картинка больше не нужна).
  function decodeBlob(blob, cb){
    var URLApi = window.URL || window.webkitURL, u = null, img = new Image(), fin = false, t = null;
    function release(){ try{ if(u) URLApi.revokeObjectURL(u); }catch(e){} u = null; }
    function end(ok, why){
      if(fin) return;
      fin = true; clearTimeout(t);
      img.onload = null; img.onerror = null;
      cb(ok ? img : null, why, release);
    }
    try{ u = URLApi.createObjectURL(blob); }catch(e){ end(false, "не удалось подготовить файл"); return; }
    t = setTimeout(function(){ end(false, "картинка не открывается (нет ответа)"); }, DECODE_MS);
    img.onerror = function(){ end(false, "картинка не открылась"); };
    img.onload = function(){ end(true); };
    img.src = u;
  }

  // cb(res, why): res = {url, w, h} (data:URL уже уменьшенной картинки) или null и причина why для сообщения.
  // stage(текст) — на каком шаге сейчас файл (для сообщения на экране). Два способа: сначала файл открывается напрямую
  // (без чтения в память: у файлов из Android-выбора бывает пустой тип), не вышло — читаем FileReader и определяем тип по сигнатуре.
  function readAndFit(file, cb, stage){
    var over = false, curStage = "начало";
    function st(t){ curStage = t; if(stage) stage(t); }
    var total = setTimeout(function(){
      if(over) return;
      over = true;
      dlog("таймаут на шаге «" + curStage + "»");
      cb(null, "нет ответа на шаге «" + curStage + "»");
    }, FILE_MS);
    function fin(res, why){
      if(over) return;
      over = true; clearTimeout(total);
      cb(res, why);
    }
    var ft = String(file.type || "").toLowerCase();
    var guessPng = ft === "image/png" || /\.png$/i.test(String(file.name || ""));

    function viaReader(why1){
      st("читаю файл");
      var fr = new FileReader();
      fr.onerror = function(){ fin(null, "файл не читается"); };
      fr.onload = function(){
        if(over) return;
        var mime = "";
        try{ mime = sniffMime(new Uint8Array(fr.result)); }catch(e){ mime = ""; }
        if(!mime){
          if(/^image\/(jpeg|png|gif|webp|bmp)$/.test(ft)) mime = ft; // сигнатуру не узнали, но система уверена в типе
        }
        if(!mime){ fin(null, "это не картинка"); return; }
        var blob = null;
        try{ blob = new Blob([fr.result], { type: mime }); }catch(e){ fin(null, "не удалось подготовить файл"); return; }
        st("открываю картинку (запасной способ)");
        decodeBlob(blob, function(img, why, release){
          if(!img){
            release();
            fin(null, (mime === "image/heic" || mime === "image/avif") ? "формат " + (mime === "image/heic" ? "HEIC" : "AVIF") + " не открывается" : (why || why1 || "картинка не открылась"));
            return;
          }
          st("уменьшаю");
          var keep = (mime === "image/png" || mime === "image/jpeg") ? blob : null;
          fitImage(img, mime === "image/png", keep, function(res, why3){ release(); fin(res, why3); });
        });
      };
      try{ fr.readAsArrayBuffer(file); }catch(e){ fin(null, "файл не читается"); }
    }

    st("открываю картинку");
    decodeBlob(file, function(img, why, release){
      if(over){ release(); return; }
      if(!img){ release(); dlog("напрямую не открылась (" + why + "), читаю через FileReader"); viaReader(why); return; }
      st("уменьшаю");
      fitImage(img, guessPng, null, function(res, why2){
        release();
        if(!res){ dlog("напрямую не уменьшилась (" + why2 + "), читаю через FileReader"); viaReader(why2); return; }
        fin(res, why2);
      });
    });
  }

  // ---------------------------------------------------------------- DOM
  function ensureStyle(){
    if(document.getElementById("deskTabStyle")) return;
    var st = document.createElement("style");
    st.id = "deskTabStyle";
    st.textContent =
      "#deskTabRoot{position:relative;display:flex;flex-direction:column;flex:1 1 auto;min-height:0;color:var(--wood,#5b4a8a);}" +
      "#deskTabRoot .desk-bar{position:absolute;left:var(--fab-gap,8px);right:var(--fab-gap,8px);bottom:var(--fab-gap,8px);z-index:5;display:flex;align-items:center;gap:var(--fab-gap,8px);pointer-events:none;}" +
      "#deskTabRoot .desk-ib{flex:0 1 auto;min-width:28px;width:var(--fab-size,30px);height:var(--fab-size,30px);padding:8px;box-sizing:border-box;border-radius:8px;pointer-events:auto;" +
        "border:1px solid var(--groove-shadow,rgba(0,0,0,.35));background:#fffef8;color:var(--wood,#5b4a8a);box-shadow:0 2px 6px rgba(0,0,0,.28);display:flex;align-items:center;justify-content:center;" +
        "-webkit-tap-highlight-color:transparent;}" +
      "#deskTabRoot .desk-ib svg{width:100%;height:100%;}" +
      "#deskTabRoot .desk-ib[disabled]{opacity:.35;}" +
      "#deskTabRoot .desk-ib.armed{background:#c62828;border-color:#c62828;color:#fff;}" +
      "#deskTabRoot .desk-ib.on{background:#7F00FF;border-color:#7F00FF;color:#fff;}" +
      "#deskTabRoot .desk-dot{display:block;width:100%;height:100%;border-radius:50%;border:2px solid rgba(0,0,0,.4);box-sizing:border-box;}" +
      "#deskTabRoot .desk-dbar{position:absolute;left:var(--fab-gap,8px);right:var(--fab-gap,8px);bottom:calc(var(--fab-size,30px) + var(--fab-gap,8px) * 2);z-index:6;display:none;justify-content:flex-end;pointer-events:none;}" +
      "#deskTabRoot .desk-dbar.on{display:flex;}" +
      "#deskTabRoot .desk-dbar .desk-ib{margin-left:var(--fab-gap,8px);}" +
      "#deskTabRoot .desk-pal{position:absolute;right:var(--fab-gap,8px);bottom:calc(var(--fab-size,30px) + var(--fab-gap,8px) * 2 + 4px);z-index:7;display:none;width:244px;max-width:calc(100% - 12px);padding:8px;box-sizing:border-box;border-radius:10px;" +
        "border:1px solid var(--groove-shadow,rgba(0,0,0,.35));background:#fffef8;box-shadow:0 2px 8px rgba(0,0,0,.35);}" +
      "#deskTabRoot .desk-pal.on{display:block;}" +
      "#deskTabRoot .desk-pal.up{bottom:calc(var(--fab-size,30px) * 2 + var(--fab-gap,8px) * 3 + 4px);}" +
      "#deskTabRoot .desk-sw{display:inline-block;vertical-align:top;width:30px;height:30px;margin:4px;border-radius:50%;box-sizing:border-box;border:2px solid rgba(0,0,0,.3);}" +
      "#deskTabRoot .desk-sw.cur{border:3px solid #7F00FF;}" +
      "#deskTabRoot .desk-marks{position:absolute;left:0;top:0;right:0;bottom:0;z-index:100000;pointer-events:none;}" +
      "#deskTabRoot .desk-marks svg{display:block;overflow:visible;}" +
      "#deskTabRoot .desk-dlg{position:absolute;left:0;top:0;right:0;bottom:0;z-index:30;display:none;background:rgba(0,0,0,.35);}" +
      "#deskTabRoot .desk-dlg.on{display:block;}" +
      "#deskTabRoot .desk-dlg-box{position:absolute;left:12px;right:12px;top:12%;padding:10px;box-sizing:border-box;border-radius:10px;background:#fffef8;box-shadow:0 3px 12px rgba(0,0,0,.45);}" +
      "#deskTabRoot .desk-dlg textarea{display:block;width:100%;min-height:84px;box-sizing:border-box;padding:8px;font-size:16px;line-height:1.35;border-radius:8px;resize:none;" +
        "border:1px solid var(--groove-shadow,rgba(0,0,0,.35));background:#fff;color:#222;-webkit-user-select:text;user-select:text;}" +
      "#deskTabRoot .desk-dlg-cap{margin:0 0 6px;font-size:14px;line-height:1.3;color:var(--wood,#5b4a8a);word-break:break-word;}" +
      "#deskTabRoot .desk-dlg input{display:block;width:100%;height:40px;box-sizing:border-box;margin:0 0 8px;padding:0 8px;font-size:16px;border-radius:8px;border:1px solid var(--groove-shadow,rgba(0,0,0,.35));background:#fff;color:#222;-webkit-user-select:text;user-select:text;}" +
      "#deskTabRoot .desk-dlg-btns{display:flex;justify-content:flex-end;margin-top:8px;}" +
      "#deskTabRoot .desk-dlg-btns button{height:36px;padding:0 16px;margin-left:8px;border-radius:8px;font-size:15px;border:1px solid var(--groove-shadow,rgba(0,0,0,.35));background:#fffef8;color:var(--wood,#5b4a8a);}" +
      "#deskTabRoot .desk-dlg-btns button.ok{background:#7F00FF;border-color:#7F00FF;color:#fff;}" +
      "#deskTabRoot .desk-pg{flex:0 0 auto;min-width:var(--fab-size,30px);height:var(--fab-size,30px);padding:0 8px;box-sizing:border-box;border-radius:8px;display:flex;align-items:center;justify-content:center;" +
        "border:1px solid var(--groove-shadow,rgba(0,0,0,.35));background:#fffef8;box-shadow:0 2px 6px rgba(0,0,0,.28);font-size:14px;font-weight:600;pointer-events:none;}" +
      "#deskTabRoot .desk-proj{position:absolute;left:8px;top:8px;z-index:4;max-width:58%;box-sizing:border-box;padding:2px 9px;border-radius:10px;border:1px solid var(--groove-shadow,rgba(0,0,0,.35));background:#fffef8;color:var(--wood,#5b4a8a);" +
        "box-shadow:0 1px 4px rgba(0,0,0,.25);font-size:12px;font-weight:600;line-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;display:none;}" +
      "#deskTabRoot .desk-proj.on{display:block;}" +
      "#deskTabRoot .desk-proj.empty{color:#ff4d52;border-color:#ff4d52;}" +
      "#deskTabRoot .desk-sp{flex:1 1 auto;min-width:0;}" +
      "#deskTabRoot .desk-tools{display:flex;flex:0 0 auto;align-items:center;gap:var(--fab-gap,8px);}" +
      "#deskTabRoot .desk-stage{position:relative;flex:1 1 auto;min-height:200px;margin-bottom:calc(var(--fab-size,30px) + var(--fab-gap,8px) * 2);overflow:hidden;background:rgba(127,127,127,.13);" +
        "-ms-touch-action:none;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;}" +
      "#deskTabRoot .desk-zoom{position:absolute;left:0;top:0;right:0;bottom:0;-webkit-transform-origin:0 0;transform-origin:0 0;}" +
      "#deskTabRoot .desk-zoom-badge{position:absolute;top:8px;right:8px;z-index:7;display:none;padding:5px 10px;border-radius:14px;font-size:13px;font-weight:700;background:rgba(0,0,0,.65);color:#fff;-webkit-tap-highlight-color:transparent;}" +
      "#deskTabRoot .desk-sheet{position:absolute;left:0;top:0;right:0;bottom:0;}" +
      "#deskTabRoot .desk-item{position:absolute;box-sizing:border-box;background:#fff;box-shadow:0 2px 7px rgba(0,0,0,.38);}" +
      "#deskTabRoot .desk-item.sel{outline:2px solid #7F00FF;}" +
      "#deskTabRoot .desk-item img{display:block;width:100%;height:100%;pointer-events:none;-webkit-user-drag:none;}" +
      "#deskTabRoot .desk-handle{position:absolute;right:0;bottom:0;width:34px;height:34px;}" +
      "#deskTabRoot .desk-handle:after{content:'';position:absolute;right:3px;bottom:3px;width:20px;height:20px;border-radius:50%;" +
        "background:#7F00FF;border:2px solid #fff;box-sizing:border-box;box-shadow:0 1px 3px rgba(0,0,0,.5);}" +
      "#deskTabRoot .desk-item.desk-task{background:transparent;box-shadow:none;border-radius:14px;-webkit-user-select:text;user-select:text;-webkit-touch-callout:default;}" +
      "#deskTabRoot .desk-item.desk-task.sel{outline:2px solid #7F00FF;outline-offset:1px;}" +
      "#deskTabRoot .desk-task .task-row{display:block;padding:0;border:0;}" +
      "#deskTabRoot .desk-task > .desk-handle{right:-5px;bottom:-5px;width:26px;height:26px;}" +
      "#deskTabRoot .desk-task > .desk-handle:after{right:3px;bottom:3px;}" +
      "#deskTabRoot .desk-task > .desk-handle{-webkit-transform:scale(var(--desk-inv,1));transform:scale(var(--desk-inv,1));-webkit-transform-origin:100% 100%;transform-origin:100% 100%;}" +
      // на столе карточку двигаем сами: родной скролл браузера по касанию задачи «уводил» жест на одну ось (только вверх-вниз или влево-вправо)
      "#deskTabRoot .desk-task,#deskTabRoot .desk-task *{-ms-touch-action:none;touch-action:none;}" +
      "#deskTabRoot .desk-task .task-editable,#deskTabRoot .desk-task .task-editable *{-ms-touch-action:auto;touch-action:auto;}" +
      "#deskTabRoot .desk-tp{position:absolute;left:0;top:0;right:0;bottom:0;z-index:25;display:none;background:rgba(0,0,0,.35);}" +
      "#deskTabRoot .desk-tp.on{display:block;}" +
      "#deskTabRoot .desk-tp-box{position:absolute;left:8px;right:8px;bottom:calc(var(--fab-size,30px) + var(--fab-gap,8px) * 2 + 4px);max-height:72%;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:8px;box-sizing:border-box;border-radius:12px;background:#fffef8;box-shadow:0 3px 12px rgba(0,0,0,.45);}" +
      "#deskTabRoot .desk-tp-cap{padding:0 4px 6px;font-size:13px;font-weight:700;opacity:.7;}" +
      "#deskTabRoot .desk-tp-item{position:relative;display:block;box-sizing:border-box;margin:0 0 6px;cursor:pointer;-webkit-tap-highlight-color:transparent;}" +
      "#deskTabRoot .desk-tp-item:last-child{margin-bottom:0;}" +
      "#deskTabRoot .desk-tp-item:active{opacity:.7;}" +
      "#deskTabRoot .desk-tp-item .task-row{display:block;padding:0;border:0;}" +
      "#deskTabRoot .desk-tp-item,#deskTabRoot .desk-tp-item *{-webkit-user-select:none;user-select:none;}" +
      "#deskTabRoot .desk-tp-item .task-row,#deskTabRoot .desk-tp-item .task-row *{pointer-events:none;}" +
      "#deskTabRoot .desk-empty{position:absolute;left:0;right:0;top:40%;padding:0 20px;text-align:center;font-size:15px;line-height:1.45;opacity:.8;pointer-events:none;}" +
      "#deskTabRoot .desk-toast{position:absolute;left:10px;right:10px;bottom:calc(var(--fab-size,30px) + var(--fab-gap,8px) * 2 + 4px);padding:7px 10px;border-radius:8px;text-align:center;font-size:13px;" +
        "background:rgba(0,0,0,.72);color:#fff;pointer-events:none;opacity:0;-webkit-transition:opacity .2s;transition:opacity .2s;}" +
      "#deskTabRoot .desk-toast.on{opacity:1;}" +
      // карточка на столе: рамки-картинки нет (лицо — сама карточка .item-card из components.css, размер от --item-card-w)
      "#deskTabRoot .desk-item.desk-card{background:transparent;box-shadow:none;}" +
      "#deskTabRoot .desk-item.desk-card .item-card{pointer-events:none;cursor:default;}" +
      "#deskTabRoot .desk-item.desk-card .item-card-remind-btn{display:none;}" +
      "#deskTabRoot .desk-card .desk-missing{background:#9e9e9e;--card-shade:#7b7b7b;}" +
      "#deskTabRoot .desk-card .desk-book{background:#dcd6cc;box-shadow:0 calc(var(--item-card-w,112px) * 0.04) 0 var(--cover-shade,#8d8576);}" +
      "#deskTabRoot .desk-card .desk-book img{display:block;width:100%;height:100%;object-fit:cover;}" +
      "#deskTabRoot .desk-book-cap{position:absolute;left:0;right:0;bottom:0;padding:calc(var(--item-card-w,112px) * 0.14) calc(var(--item-card-w,112px) * 0.06) calc(var(--item-card-w,112px) * 0.05);" +
        "background:-webkit-linear-gradient(bottom,rgba(0,0,0,.7),rgba(0,0,0,0));background:linear-gradient(to top,rgba(0,0,0,.7),rgba(0,0,0,0));color:#fff;text-align:center;" +
        "font-family:'Palatino Linotype',Georgia,serif;font-size:calc(var(--item-card-w,112px) * 0.1);line-height:1.2;font-weight:700;max-height:55%;overflow:hidden;}" +
      // окно выбора карточки
      "#deskTabRoot .desk-pick{position:absolute;left:0;top:0;right:0;bottom:0;z-index:31;display:none;background:rgba(0,0,0,.35);}" +
      "#deskTabRoot .desk-pick.on{display:block;}" +
      "#deskTabRoot .desk-pick-box{position:absolute;left:8px;right:8px;top:8px;bottom:8px;display:flex;flex-direction:column;padding:8px;box-sizing:border-box;border-radius:10px;background:#fffef8;color:#222;box-shadow:0 3px 12px rgba(0,0,0,.45);}" +
      "#deskTabRoot .desk-pick-tabs{display:flex;flex:0 0 auto;}" +
      "#deskTabRoot .desk-pick-tab{flex:1 1 0;min-width:0;height:36px;margin:0 6px 0 0;padding:0 4px;border-radius:8px;font-size:14px;border:1px solid var(--groove-shadow,rgba(0,0,0,.35));background:#fffef8;color:var(--wood,#5b4a8a);}" +
      "#deskTabRoot .desk-pick-tab:last-child{margin-right:0;}" +
      "#deskTabRoot .desk-pick-tab.on{background:#7F00FF;border-color:#7F00FF;color:#fff;}" +
      "#deskTabRoot .desk-pick-search{flex:0 0 auto;display:block;width:100%;height:36px;margin:8px 0;padding:0 10px;box-sizing:border-box;font-size:16px;border-radius:8px;border:1px solid var(--groove-shadow,rgba(0,0,0,.35));background:#fff;color:#222;-webkit-user-select:text;user-select:text;}" +
      "#deskTabRoot .desk-pick-list{flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;}" +
      "#deskTabRoot .desk-pick-row{display:flex;align-items:center;min-height:46px;padding:6px 4px;box-sizing:border-box;border-bottom:1px solid rgba(0,0,0,.08);-webkit-tap-highlight-color:transparent;}" +
      "#deskTabRoot .desk-pick-row.used{opacity:.45;}" +
      "#deskTabRoot .desk-pick-dot{flex:0 0 auto;width:22px;height:22px;margin-right:10px;border-radius:6px;border:1px solid rgba(0,0,0,.25);box-sizing:border-box;}" +
      "#deskTabRoot .desk-pick-name{flex:1 1 auto;min-width:0;font-size:15px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;}" +
      "#deskTabRoot .desk-pick-sub{flex:0 0 auto;margin-left:8px;font-size:12px;opacity:.65;}" +
      "#deskTabRoot .desk-pick-info{padding:18px 10px;text-align:center;font-size:15px;line-height:1.4;opacity:.75;}" +
      "#deskTabRoot .desk-pick-msg{flex:0 0 auto;min-height:20px;padding:4px 2px 0;font-size:13px;text-align:center;color:#c62828;}" +
      "#deskTabRoot .desk-pick-foot{flex:0 0 auto;display:flex;justify-content:flex-end;margin-top:6px;}" +
      "#deskTabRoot .desk-pick-foot button{height:36px;padding:0 16px;border-radius:8px;font-size:15px;border:1px solid var(--groove-shadow,rgba(0,0,0,.35));background:#fffef8;color:var(--wood,#5b4a8a);}";
    document.head.appendChild(st);
  }

  function rootEl(){ return document.getElementById(ROOT_ID); }
  function q(id){ return document.getElementById(id); }
  function stageEl(){ return q("deskStage"); }
  function sheetEl(){ return q("deskSheet"); }
  function esc(s){ return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

  function toast(text, ms){
    var t = q("deskToast");
    if(!t) return;
    t.textContent = text;
    t.className = "desk-toast on";
    if(toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ var x = q("deskToast"); if(x) x.className = "desk-toast"; }, ms || 2400);
  }

  function disarm(){
    armed = "";
    if(armTimer){ clearTimeout(armTimer); armTimer = null; }
    var b1 = q("deskDelItemBtn"), b2 = q("deskDelPageBtn"), b3 = q("deskDelMarkBtn");
    if(b1) b1.className = "desk-ib";
    if(b2) b2.className = "desk-ib";
    if(b3) b3.className = "desk-ib";
  }
  function arm(kind, btnId, hint){
    disarm();
    armed = kind;
    var b = q(btnId);
    if(b) b.className = "desk-ib armed";
    toast(hint);
    armTimer = setTimeout(disarm, ARM_MS);
  }

  function toolButtonsHtml(){
    var h = "";
    for(var i = 0; i < TOOLS.length; i++){
      h += '<button type="button" class="desk-ib" data-tool="' + TOOLS[i][0] + '" id="deskTool_' + TOOLS[i][0] + '" title="' + TOOLS[i][1] + '">' + ICON[TOOLS[i][0]] + '</button>';
    }
    return h;
  }
  function paletteHtml(){
    var h = "";
    for(var i = 0; i < PALETTE.length; i++) h += '<span class="desk-sw" data-c="' + PALETTE[i] + '" style="background:' + PALETTE[i] + ';"></span>';
    return h;
  }

  function renderShell(){
    var c = q("settingsTabContent");
    if(!c) return false;
    ensureStyle();
    c.innerHTML =
      '<div id="' + ROOT_ID + '">' +
        '<div class="desk-stage" id="deskStage"><div class="desk-zoom" id="deskZoom"><div class="desk-sheet" id="deskSheet"></div></div>' +
          '<div class="desk-zoom-badge" id="deskZoomBadge">100%</div>' +
          '<div class="desk-empty" id="deskEmpty">Стол пуст.<br>Кнопка с картинкой и «+» — выложить фото, кнопка с карточкой и «+» — выложить карточку, книгу или заметку.</div>' +
          '<div class="desk-proj" id="deskProjLbl"></div>' +
          '<div class="desk-toast" id="deskToast"></div>' +
        '</div>' +
        '<div class="desk-dbar" id="deskDrawBar">' + toolButtonsHtml() +
          '<button type="button" class="desk-ib" id="deskColorBtn" title="Цвет"></button>' +
        '</div>' +
        '<div class="desk-pal" id="deskPalette">' + paletteHtml() + '</div>' +
        '<div class="desk-tp" id="deskTaskPick"><div class="desk-tp-box" id="deskTaskPickBox"></div></div>' +
        '<div class="desk-dlg" id="deskDlg"><div class="desk-dlg-box">' +
          '<div class="desk-dlg-cap" id="deskDlgCap" style="display:none;"></div>' +
          '<input type="text" id="deskDlgProj" maxlength="120" placeholder="Название проекта" autocomplete="off" style="display:none;">' +
          '<textarea id="deskDlgText" rows="3" maxlength="400" placeholder="Текст"></textarea>' +
          '<div class="desk-dlg-btns"><button type="button" id="deskDlgCancel">Отмена</button><button type="button" class="ok" id="deskDlgOk">Готово</button></div>' +
        '</div></div>' +
        '<div class="desk-pick" id="deskPick"><div class="desk-pick-box">' +
          '<div class="desk-pick-tabs" id="deskPickTabs">' + pickTabsHtml() + '</div>' +
          '<input type="text" class="desk-pick-search" id="deskPickSearch" placeholder="Поиск по названию" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">' +
          '<div class="desk-pick-list" id="deskPickList"></div>' +
          '<div class="desk-pick-msg" id="deskPickMsg"></div>' +
          '<div class="desk-pick-foot"><button type="button" id="deskPickClose">Закрыть</button></div>' +
        '</div></div>' +
        '<div class="desk-bar">' +
          '<button type="button" class="desk-ib" id="deskPrevBtn" title="Предыдущая страница">' + ICON.prev + '</button>' +
          '<div class="desk-pg" id="deskPageNum"></div>' +
          '<button type="button" class="desk-ib" id="deskNextBtn" title="Следующая страница">' + ICON.next + '</button>' +
          '<div class="desk-sp"></div>' +
          '<div class="desk-tools" id="deskPageTools">' +
            '<button type="button" class="desk-ib" id="deskDrawBtn" title="Рисование">' + ICON.draw + '</button>' +
            '<button type="button" class="desk-ib" id="deskNewTaskBtn" title="Новая задача (в проект этого стола)">' + ICON.newTask + '</button>' +
            '<button type="button" class="desk-ib" id="deskAddTaskBtn" title="Добавить задачу на стол" style="display:none;">' + ICON.addTask + '</button>' +
            '<button type="button" class="desk-ib" id="deskAddImgBtn" title="Добавить картинки">' + ICON.addImg + '</button>' +
            '<button type="button" class="desk-ib" id="deskAddCardBtn" title="Добавить карточку, книгу или заметку">' + ICON.addCard + '</button>' +
            '<button type="button" class="desk-ib" id="deskAddPageBtn" title="Новая страница">' + ICON.addPage + '</button>' +
            '<button type="button" class="desk-ib" id="deskDelPageBtn" title="Удалить страницу">' + ICON.trash + '</button>' +
          '</div>' +
          '<div class="desk-tools" id="deskItemTools" style="display:none;">' +
            '<button type="button" class="desk-ib" id="deskFrontBtn" title="На передний план">' + ICON.front + '</button>' +
            '<button type="button" class="desk-ib" id="deskBackBtn" title="На задний план">' + ICON.back + '</button>' +
            '<button type="button" class="desk-ib" id="deskDelItemBtn" title="Удалить картинку">' + ICON.trash + '</button>' +
          '</div>' +
          '<div class="desk-tools" id="deskMarkTools" style="display:none;">' +
            '<button type="button" class="desk-ib" id="deskMarkColorBtn" title="Цвет"></button>' +
            '<button type="button" class="desk-ib" id="deskMarkEditBtn" title="Изменить текст" style="display:none;">' + ICON.text + '</button>' +
            '<button type="button" class="desk-ib" id="deskDelMarkBtn" title="Удалить рисунок">' + ICON.trash + '</button>' +
          '</div>' +
          '<button type="button" class="desk-ib fullscreen-mode-btn" id="deskFullscreenBtn" title="Полноэкранный режим"></button>' +
        '</div>' +
        '<input type="file" id="deskFileInput" accept="image/*" style="display:none;">' +
      '</div>';
    bindShell();
    return true;
  }

  // Видимая область (окно на лист): меняется при повороте экрана, полноэкранном режиме, клавиатуре.
  function viewSize(){
    var s = stageEl();
    return { w: s ? s.clientWidth : 0, h: s ? s.clientHeight : 0 };
  }
  function isPortrait(){ return (window.innerHeight || 0) >= (window.innerWidth || 0); }
  function saveBoard(b){ try{ localStorage.setItem(BOARD_KEY, JSON.stringify(b)); }catch(e){} }
  // Размер листа стола: постоянный, от ориентации экрана не зависит. Меряется на вертикальном экране и запоминается;
  // на горизонтальном берётся запомненный (экран там — окно на тот же лист).
  function boardRec(){
    var v = viewSize();
    if(v.w <= 0 || v.h <= 0) return board;
    var b = board;
    if(!b){
      try{ b = JSON.parse(localStorage.getItem(BOARD_KEY)); }catch(e){ b = null; }
      if(!(b && b.w > 0 && b.ar > 0)) b = null;
    }
    if(isPortrait() && v.h >= v.w){ // окно уже вертикальное, а стол ещё нет (поворот в процессе) — этот размер не запоминаем
      var nb = { w: v.w, ar: v.h / v.w, vw: window.innerWidth || v.w };
      if(!b || Math.abs(b.w - nb.w) > 0.5 || Math.abs(b.ar - nb.ar) > 0.001 || b.vw !== nb.vw){ b = nb; saveBoard(b); }
    } else if(!b){
      var sw = Math.min(window.innerWidth || 0, window.innerHeight || 0) || v.h; // вертикальным ещё не был: ширина вертикального экрана
      b = { w: sw, ar: BOARD_DEF_AR, vw: sw }; // оценка, не запоминается — первый же вертикальный экран её заменит
    }
    board = b;
    return b;
  }
  function stageSize(){
    var b = boardRec();
    if(!b || !(b.w > 0)) return { w: 0, h: 0 };
    return { w: b.w, h: b.w * b.ar }; // «домашний» лист; предметы могут лежать и вне его (см. worldBox)
  }
  // Лист занимает свой постоянный размер (а не весь экран); лишнее обрезает стол.
  function sizeBoard(){
    var z = q("deskZoom"), b = stageSize();
    if(!z || b.w <= 0) return;
    z.style.width = b.w + "px";
    z.style.height = b.h + "px";
  }

  // Масштаб всего стола. Слой #deskZoom (внутри — лист с картинками и рисунками) сдвигается и растягивается как есть;
  // данные и размеры картинок не меняются.
  // Допустимый сдвиг листа. Обычный («естественный») — лист целиком в окне или окно целиком в листе; с запасом (margin) любую
  // границу листа можно оттянуть внутрь окна на PAN_MARGIN окна — чтобы дотянуть предмет до самого края листа.
  // Границы всего, что есть на столе, в пикселях: домашний лист ∪ предметы ∪ рисунки текущей страницы.
  function worldBox(){
    var sz = stageSize(), x0 = 0, y0 = 0, x1 = sz.w, y1 = sz.h;
    var pg = (data && data.pages && data.pages.length) ? page() : null;
    if(pg && sz.w > 0){
      var its = pg.items || [], mk = pg.marks || [], i, e, w, h, x, y;
      for(i = 0; i < its.length; i++){
        e = its[i];
        w = (e.type === "task" && e.fit) ? fitCardW(sz.w) : (e.w || 0) * sz.w;
        h = w * (e.ar || 0);
        x = (e.x || 0) * sz.w; y = (e.y || 0) * sz.w;
        if(x < x0) x0 = x; if(y < y0) y0 = y;
        if(x + w > x1) x1 = x + w; if(y + h > y1) y1 = y + h;
      }
      for(i = 0; i < mk.length; i++){
        if(!mk[i].p || !mk[i].p.length) continue;
        var bb = bboxPx(mk[i], sz.w);
        if(bb.x < x0) x0 = bb.x; if(bb.y < y0) y0 = bb.y;
        if(bb.x + bb.w > x1) x1 = bb.x + bb.w; if(bb.y + bb.h > y1) y1 = bb.y + bb.h;
      }
    }
    return { x0: x0, y0: y0, x1: x1, y1: y1 };
  }
  // Допустимый сдвиг стола. Обычный («естественный») — всё, что есть на столе, целиком в окне или окно целиком внутри этого; с запасом (margin)
  // любую границу можно оттянуть внутрь окна на PAN_MARGIN окна — чтобы дотянуть предмет до самого края.
  function panRange(margin){
    var b = worldBox(), vs = viewSize(), z = Z.z;
    var ax = -z * b.x0, bx = vs.w - z * b.x1, ay = -z * b.y0, by = vs.h - z * b.y1;
    var mx = margin ? PAN_MARGIN * vs.w : 0, my = margin ? PAN_MARGIN * vs.h : 0;
    return { x0: Math.min(ax, bx) - mx, x1: Math.max(ax, bx) + mx, y0: Math.min(ay, by) - my, y1: Math.max(ay, by) + my };
  }
  function clampZoom(){
    Z.z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Z.z));
    var r = panRange(true);
    Z.tx = Math.max(r.x0, Math.min(r.x1, Z.tx));
    Z.ty = Math.max(r.y0, Math.min(r.y1, Z.ty));
  }
  function zoomed(){ return Math.abs(Z.z - 1) > 0.02; }
  // Стол оттянут за «естественные» пределы (граница листа подтянута внутрь экрана). На 100 % в вертикальном экране это любой сдвиг.
  function plateShifted(){
    var r = panRange(false);
    return Z.tx < r.x0 - 0.5 || Z.tx > r.x1 + 0.5 || Z.ty < r.y0 - 0.5 || Z.ty > r.y1 + 0.5;
  }
  // Лист выше окна (горизонтальный экран): его нижнюю часть достают вертикальным сдвигом
  function canPanY(){ var b = worldBox(), vs = viewSize(); return (b.y1 - b.y0) * Z.z > vs.h + 1; }
  // ---- масштаб и положение окна запоминаются на этом устройстве (по странице; доли ширины листа — не зависят от поворота экрана)
  var viewMap = null;           // pageId → [z, x, y]; x, y — сдвиг стола в долях ширины листа
  var viewTimer = null;
  var viewHold = false;         // идёт восстановление/смена страницы — пока не пишем
  function viewLoad(){
    if(viewMap) return viewMap;
    var o = null;
    try{ o = JSON.parse(localStorage.getItem(VIEW_KEY) || "null"); }catch(e){ o = null; }
    viewMap = (o && o.p && typeof o.p === "object") ? o.p : {};
    return viewMap;
  }
  function boardW(){
    var w = stageSize().w;
    if(!(w > 0)) w = offSize().w;
    return w;
  }
  function saveViewNow(){
    if(viewTimer){ clearTimeout(viewTimer); viewTimer = null; }
    if(viewHold || !data || !rootEl() || !data.pages[data.cur]) return;
    var vs = viewSize(), W = boardW();
    if(!(vs.w > 0) || !(W > 0)) return; // стол не на экране — размеры неизвестны, нечего запоминать
    var m = viewLoad();
    m[page().id] = [r4(Z.z), r4(Z.tx / W), r4(Z.ty / W)];
    var ids = {}, k, n = 0;
    for(k = 0; k < data.pages.length; k++) ids[data.pages[k].id] = true;
    for(k in m) if(m.hasOwnProperty(k)){ if(!ids[k]) delete m[k]; else n++; } // страницы, которых больше нет, не копим
    try{ localStorage.setItem(VIEW_KEY, JSON.stringify({ v: 1, p: m })); }catch(e){}
  }
  function saveViewSoon(){
    if(viewHold || viewTimer) return;
    viewTimer = setTimeout(saveViewNow, 400);
  }
  // вернуть сохранённый вид страницы; false — для неё ничего не сохранено (вид остаётся прежним)
  function restoreView(pageId){
    var v = viewLoad()[pageId], W = boardW();
    if(!v || !(W > 0) || !isFinite(v[0]) || !isFinite(v[1]) || !isFinite(v[2])) return false;
    Z.z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, v[0]));
    Z.tx = v[1] * W;
    Z.ty = v[2] * W;
    return true;
  }
  // noClamp — вид только перерисовывается (фоновая перерисовка, смена содержимого): сдвиг не «поправляется», окно остаётся там, где его оставили
  function applyZoom(noClamp){
    var el = q("deskZoom");
    if(!el) return;
    sizeBoard();
    if(noClamp === true) Z.z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Z.z)); else clampZoom();
    var tr = (!zoomed() && Math.abs(Z.tx) < 0.5 && Math.abs(Z.ty) < 0.5) ? "" : "translate(" + Z.tx.toFixed(1) + "px," + Z.ty.toFixed(1) + "px) scale(" + Z.z.toFixed(4) + ")";
    el.style.webkitTransform = tr;
    el.style.transform = tr;
    var b = q("deskZoomBadge");
    if(b){
      b.style.display = (zoomed() || plateShifted()) ? "block" : "none";
      b.innerHTML = Math.round(Z.z * 100) + "%";
    }
    saveViewSoon();
  }
  function resetZoom(){ Z.z = 1; Z.tx = 0; Z.ty = 0; applyZoom(); }

  // Прямоугольник картинки в пикселях стола, всегда целиком внутри него (только для показа, в данные не пишется).
  // Карточка задачи на столе ведёт себя как картинка: внутри она всегда сверстана на «базовой» ширине (как во вкладках задач,
  // listCardW) и целиком масштабируется transform: scale — число строк текста, кнопки и поля при смене размера не меняются.
  // Карточка задачи (как и любой предмет) лежит ровно там, где записана: ни свес, ни рамки листа на показе не подгоняют её.
  function limPos(v, W){ var L = COORD_LIM * W; return Math.max(-L, Math.min(L, v)); }
  function taskRect(it, W, H){
    var B = listCardW(W), te = itemEl(it.id);
    var w = it.fit ? fitCardW(W) : it.w * W; // B — ширина, на которой карточка сверстана внутри; на экране она масштабируется до w
    if(w > MAX_ITEM_W * W) w = MAX_ITEM_W * W;
    if(w < 1) w = 1;
    if(te && te.style.width !== B + "px") te.style.width = B + "px"; // высота снимается при базовой ширине
    var h0 = (te && te.offsetHeight > 0) ? te.offsetHeight : B * it.ar;
    var h = h0 * (w / B);
    return { x: it.x * W, y: it.y * W, w: w, h: h }; // ровно там, где записано: на показе ничего не подгоняется
  }
  function rectOf(it, W, H){
    if(it.type === "task") return taskRect(it, W, H);
    var w = it.w * W;
    if(w > MAX_ITEM_W * W) w = MAX_ITEM_W * W;
    if(w < 1) w = 1;
    return { x: it.x * W, y: it.y * W, w: w, h: w * it.ar };
  }
  function applyRect(el, r){
    el.style.left = r.x + "px";
    el.style.top = r.y + "px";
    if(el.getAttribute("data-task")){ // задача: ширина всегда базовая, размер — масштабом (как у картинки)
      var tsz = stageSize(), B = tsz.w > 0 ? listCardW(tsz.w) : r.w, sc = B > 0 ? r.w / B : 1;
      el.style.width = B + "px";
      el.style.height = "";
      var tf = Math.abs(sc - 1) < 0.0005 ? "" : "scale(" + sc + ")";
      el.style.webkitTransformOrigin = "0 0"; el.style.transformOrigin = "0 0";
      el.style.webkitTransform = tf; el.style.transform = tf;
      try{ el.style.setProperty("--desk-inv", String(sc > 0 ? 1 / sc : 1)); }catch(e){} // точка растяжения не уменьшается вместе с карточкой
      return;
    }
    el.style.width = r.w + "px";
    el.style.height = r.h + "px";
    try{ el.style.setProperty("--item-card-w", r.w + "px"); }catch(e){} // от неё в components.css считаются размеры карточки (шрифт, скругление, выступ)
  }
  function itemEl(id){
    var sh = sheetEl();
    if(!sh) return null;
    var kids = sh.childNodes;
    for(var i = 0; i < kids.length; i++) if(kids[i].getAttribute && kids[i].getAttribute("data-id") === id) return kids[i];
    return null;
  }
  function restack(){
    var its = page().items;
    // порядок наложения задаёт только z-index: DOM-узлы не переставляем (перестановка во время касания сбивает жест)
    for(var i = 0; i < its.length; i++){
      var el = itemEl(its[i].id);
      if(el) el.style.zIndex = String(i + 1);
    }
  }

  function setImgSrc(id){
    var el = itemEl(id);
    if(!el) return;
    var im = el.getElementsByTagName("img")[0];
    if(im && imgCache[id] && im.getAttribute("src") !== imgCache[id]) im.src = imgCache[id];
  }

  function makeItemEl(it){
    var el = document.createElement("div");
    el.className = "desk-item";
    el.setAttribute("data-id", it.id);
    if(it.type === "task"){
      el.className = "desk-item desk-task";
      el.setAttribute("data-task", "1");
      // разметку строки даёт my.js (та же, что в списках вкладок задач): оформление карточки — общий код и общие правила CSS
      if(tasksApi && tasksApi.rowHtml) el.innerHTML = tasksApi.rowHtml(it.taskId);
      return el;
    }
    if(it.type === "card"){
      el.className = "desk-item desk-card";
      el.setAttribute("data-card", "1");
      return el; // лицо карточки подставит fillCard
    }
    var im = document.createElement("img");
    im.alt = "";
    im.draggable = false;
    el.appendChild(im);
    return el;
  }

  function syncSelectionView(){
    var sh = sheetEl();
    if(!sh) return;
    var kids = sh.childNodes;
    for(var i = 0; i < kids.length; i++){
      var el = kids[i];
      if(!el.getAttribute || !el.getAttribute("data-id")) continue; // слой рисунков
      var isSel = el.getAttribute("data-id") === selId;
      el.className = "desk-item" + (el.getAttribute("data-task") ? " desk-task" : "") + (el.getAttribute("data-card") ? " desk-card" : "") + (isSel ? " sel" : "");
      var h = null, ch = el.childNodes;
      for(var k = 0; k < ch.length; k++) if(ch[k].className === "desk-handle") h = ch[k];
      if(isSel && !h){
        h = document.createElement("div");
        h.className = "desk-handle";
        el.appendChild(h);
      } else if(!isSel && h){
        el.removeChild(h);
      }
    }
    var pt = q("deskPageTools"), itl = q("deskItemTools"), mt = q("deskMarkTools");
    if(pt) pt.style.display = (selId || selMark) ? "none" : "flex";
    if(itl) itl.style.display = selId ? "flex" : "none";
    if(mt) mt.style.display = selMark ? "flex" : "none";
    var selIt = selId ? findItem(selId) : null, db = q("deskDelItemBtn");
    if(db) db.title = (selIt && (selIt.type === "task" || selIt.type === "card")) ? "Убрать со стола" : "Удалить картинку";
    var sm = selMark ? findMark(selMark) : null;
    var eb = q("deskMarkEditBtn");
    if(eb) eb.style.display = (sm && sm.k === "text") ? "" : "none";
    syncColorBtns();
    disarm();
    renderMarks();
  }

  function updateBar(){
    var n = q("deskPageNum");
    if(n) n.textContent = (data.cur + 1) + " / " + data.pages.length;
    var p = q("deskPrevBtn"), nx = q("deskNextBtn");
    if(p) p.disabled = data.cur <= 0;
    if(nx) nx.disabled = data.cur >= data.pages.length - 1;
    var em = q("deskEmpty");
    if(em) em.style.display = (page().items.length || page().marks.length) ? "none" : "";
    var tb = q("deskAddTaskBtn");
    if(tb) tb.style.display = availableTasks().length ? "" : "none";
    // проект этой страницы: плашка слева вверху листа; красная, пока на странице нет ни одной задачи
    var pl = q("deskProjLbl");
    if(pl){
      var pn = projectName(page());
      if(pn){
        pl.textContent = "Проект: " + pn;
        pl.className = "desk-proj on" + (liveTaskCount(page()) ? "" : " empty");
      } else {
        pl.textContent = "";
        pl.className = "desk-proj";
      }
    }
  }

  // Полная перерисовка текущей страницы. dir: -1/1 — направление листания для короткой анимации, 0 — без неё.
  function renderPage(dir){
    var sh = sheetEl();
    if(!sh) return;
    sizeBoard();
    var sz = stageSize();
    var its = page().items;
    // кэш картинок держим только для текущей страницы
    var keep = {};
    for(var k = 0; k < its.length; k++) keep[its[k].id] = true;
    for(var key in imgCache) if(imgCache.hasOwnProperty(key) && !keep[key]) delete imgCache[key];

    sh.innerHTML = '<div class="desk-marks" id="deskMarks"></div>';
    for(var i = 0; i < its.length; i++){
      var el = makeItemEl(its[i]);
      applyRect(el, rectOf(its[i], sz.w, sz.h));
      el.style.zIndex = String(i + 1);
      sh.appendChild(el);
      if(its[i].type === "task"){ mountTask(its[i]); applyRect(el, rectOf(its[i], sz.w, sz.h)); continue; }
      if(its[i].type === "card"){ fillCard(its[i].id); continue; }
      if(imgCache[its[i].id]) setImgSrc(its[i].id);
      else loadImage(its[i].id);
    }
    if(selId && !findItem(selId)) selId = null;
    if(selMark && !findMark(selMark)) selMark = null;
    syncSelectionView();
    updateBar();
    if(dir){
      sh.style.webkitTransition = "none"; sh.style.transition = "none";
      sh.style.webkitTransform = "translateX(" + (dir * 28) + "%)"; sh.style.transform = "translateX(" + (dir * 28) + "%)";
      sh.style.opacity = "0";
      void sh.offsetWidth; // принудительный пересчёт, иначе переход не сработает
      sh.style.webkitTransition = "-webkit-transform .18s, opacity .18s"; sh.style.transition = "transform .18s, opacity .18s";
      sh.style.webkitTransform = "translateX(0)"; sh.style.transform = "translateX(0)";
      sh.style.opacity = "1";
    }
  }

  function loadImage(id){
    idbGet(id, function(url){
      if(!url) url = lsGet(id);
      if(url){ imgCache[id] = url; setImgSrc(id); }
    });
  }

  function relayout(clamp){
    var sh = sheetEl();
    if(!sh) return;
    sizeBoard();
    var sz = stageSize();
    var its = page().items;
    for(var i = 0; i < its.length; i++){
      var el = itemEl(its[i].id);
      if(el) applyRect(el, rectOf(its[i], sz.w, sz.h));
    }
    refitCards();
    renderMarks();
    applyZoom(clamp !== true); // подгоняем вид к границам только при смене размера окна; фоновая пересборка (шрифт, задачи) его не двигает
  }

  // ---------------------------------------------------------------- страницы
  function gotoPage(n, dir){
    if(n < 0 || n >= data.pages.length || n === data.cur) return;
    saveViewNow(); // вид страницы, которую покидаем
    data.cur = n;
    selId = null; selMark = null;
    saveSoon();
    renderPage(dir || 1);
    if(restoreView(page().id)) applyZoom(true); // у страницы свой запомненный вид; нет сохранённого — остаётся нынешний
  }
  function addPage(){
    if(data.pages.length >= MAX_PAGES){ toast("Больше " + MAX_PAGES + " страниц не поместится."); return; }
    data.pages.splice(data.cur + 1, 0, { id: uid(), items: [], marks: [], t: Date.now() }); // метка — чтобы пустую новую страницу не приняли за заглушку
    data.cur++;
    selId = null; selMark = null;
    ensureProjects(false); // страница сразу получает свой проект («Стол N» во вкладке «Projects»)
    saveNow();
    renderPage(1);
  }
  function deletePage(){
    var pg = page(), pid = pg.projectId, onlyOne = data.pages.length === 1;
    removePageAt(data.cur);
    if(onlyOne){ // единственная страница очищается и остаётся со своим проектом; его задачи на неё сами не возвращаются
      delete pg.hidden;
      if(pid && tasksApi && tasksApi.projectTasks){ try{ var pl = tasksApi.projectTasks(pid); for(var k = 0; k < pl.length; k++) hideTask(pg, pl[k].id); }catch(e){} }
    } else if(pid && tasksApi && tasksApi.removeDeskProject){
      try{ tasksApi.removeDeskProject(pid); }catch(e2){ dlog("проект страницы не удалил: " + (e2 && e2.message ? e2.message : e2)); } // вместе со страницей уходит и её проект
    }
    selId = null; selMark = null;
    saveNow();
    renderPage(0);
  }

  // ---------------------------------------------------------------- картинки: добавление, порядок, удаление
  // Ищем свободное место для новой картинки (шириной w, высотой h — в долях ширины стола); не нашли — каскадом.
  // Видимая часть стола в долях ширины листа (null — стол не показан).
  function viewFr(){
    var sz = stageSize(), vs = viewSize();
    if(!rootEl() || !(sz.w > 0) || !(vs.w > 0) || !(Z.z > 0)) return null;
    return { x0: -Z.tx / Z.z / sz.w, y0: -Z.ty / Z.z / sz.w, x1: (vs.w - Z.tx) / Z.z / sz.w, y1: (vs.h - Z.ty) / Z.z / sz.w };
  }
  // Ищем свободное место для нового предмета (шириной w, высотой h — в долях ширины стола): в видимой части стола (если стол открыт и страница
  // текущая), иначе на домашнем листе; нашли не сразу — каскадом от левого верхнего угла видимой части.
  function findSlot(w, h, hr, pgArg, below){
    var pg = pgArg || page(), its = pg.items, step = 0.02, vr = (!pgArg || pgArg === page()) ? viewFr() : null;
    var rx0 = vr ? vr.x0 : 0, rx1 = vr ? vr.x1 : 1, ry0 = vr ? vr.y0 : 0, ry1 = vr ? vr.y1 : hr;
    for(var y = ry0 + 0.02; y + h <= ry1 - 0.01; y += step){
      for(var x = rx0 + 0.02; x + w <= rx1 - 0.01; x += step){
        var free = true;
        for(var i = 0; i < its.length; i++){
          var o = its[i], ow = o.w, oh = o.w * o.ar;
          if(x < o.x + ow && x + w > o.x && y < o.y + oh && y + h > o.y){ free = false; break; }
        }
        if(free) return { x: x, y: y };
      }
    }
    if(below){ // свободного места нет — под самой нижней вещью страницы
      var bot = 0;
      for(var q2 = 0; q2 < its.length; q2++){ var be = (its[q2].y || 0) + (its[q2].w || 0) * (its[q2].ar || 0); if(be > bot) bot = be; }
      return { x: Math.min(0.02, Math.max(0, 1 - w)), y: bot + 0.02 };
    }
    var n = its.length % 8;
    if(vr) return { x: rx0 + 0.02 + n * 0.04, y: ry0 + 0.02 + n * 0.04 };
    return { x: Math.min(0.02 + n * 0.04, Math.max(0, 1 - w)), y: Math.min(0.02 + n * 0.04, Math.max(0, hr - h)) };
  }

  // files — массив File; onEnd() — когда все обработаны (или ушли с ошибкой).
  function addFiles(files, onEnd){
    var list = [];
    for(var i = 0; i < files.length; i++) if(!isClearlyNotImage(files[i])) list.push(files[i]);
    if(!list.length){ toast("Нужны файлы-картинки.", 5000); if(onEnd) onEnd(); return; }
    adding = true;
    var pageId = page().id, added = 0, failed = 0, full = false, idx = 0, firstWhy = "", viaLs = 0;
    function finish(){
      adding = false;
      if(onEnd) onEnd();
    }
    function next(){
      if(idx >= list.length){
        var msg = added ? ("Добавлено: " + added) : "Ничего не добавлено";
        if(failed) msg += ". Не удалось добавить: " + failed + (firstWhy ? " (" + firstWhy + ")" : "");
        if(full) msg += ". На странице уже " + MAX_ITEMS + " элементов";
        if(viaLs) msg += ". Сохранено запасным способом: " + viaLs;
        dlog(msg);
        toast(msg + ".", failed ? 9000 : 2400);
        finish();
        return;
      }
      var n = idx + 1;
      toast("Файл " + n + " из " + list.length + "…", 40000);
      var f = list[idx++];
      dlog("файл " + n + ": имя=" + (f.name || "?") + ", тип=" + (f.type || "пусто") + ", размер=" + (f.size || 0));
      var pg = null;
      for(var p = 0; p < data.pages.length; p++) if(data.pages[p].id === pageId) pg = data.pages[p];
      if(!pg){ finish(); return; } // страницу удалили, пока читались файлы
      if(pg.items.length >= MAX_ITEMS){ full = true; idx = list.length; next(); return; }
      readAndFit(f, function(res, why){
        if(!res){ failed++; if(!firstWhy) firstWhy = why || ""; dlog("файл " + n + ": ошибка — " + why); next(); return; }
        var id = uid();
        toast("Файл " + n + " из " + list.length + ": сохраняю…", 40000);
        idbPut(id, res.url, function(ok){
          if(!ok){
            if(lsPut(id, res.url)){ viaLs++; }
            else { failed++; if(!firstWhy) firstWhy = "не удалось сохранить на устройстве"; next(); return; }
          }
          imgCache[id] = res.url;
          registerImage(id, res.url); // в реестр синхронизации файлов — другие устройства подтянут картинку
          var sz = stageSize();
          var hr = sz.w > 0 ? sz.h / sz.w : 1.3;
          var ar = res.h / res.w;
          var w = NEW_W;
          var pos = findSlot(w, w * ar, hr);
          var it = { id: id, x: pos.x, y: pos.y, w: w, ar: ar };
          // страница могла смениться, пока читался файл
          var shNow = sheetEl();
          if(shNow && page().id === pageId){
            pg.items.push(it);
            var el = makeItemEl(it);
            applyRect(el, rectOf(it, sz.w, sz.h));
            el.style.zIndex = String(pg.items.length);
            shNow.appendChild(el);
            setImgSrc(id);
            updateBar();
          } else {
            pg.items.push(it);
          }
          added++;
          saveNow();
          next();
        });
      }, function(t){ toast("Файл " + n + " из " + list.length + ": " + t + "…", 40000); });
    }
    next();
  }

  function bringTo(id, toFront){
    var its = page().items, at = -1;
    for(var i = 0; i < its.length; i++) if(its[i].id === id) at = i;
    if(at < 0) return;
    var it = its.splice(at, 1)[0];
    if(toFront) its.push(it); else its.unshift(it);
    restack();
    saveSoon();
  }
  function deleteItem(id){
    var its = page().items, wasTask = false;
    for(var i = 0; i < its.length; i++){
      if(its[i].id === id){
        wasTask = its[i].type === "task" || its[i].type === "card";
        if(its[i].type === "task") hideTask(page(), its[i].taskId); // убрали со стола сами — сама обратно не встанет
        tomb(page(), its[i].id); // другие устройства уберут предмет, а не вернут его из своей копии
        its.splice(i, 1);
        break;
      }
    }
    idbDelete([id]);
    delete imgCache[id];
    if(!wasTask) unregisterImages([id]); // другие устройства уберут свою копию картинки
    var el = itemEl(id);
    if(el && el.parentNode) el.parentNode.removeChild(el);
    selId = null;
    restack();
    syncSelectionView();
    updateBar();
    saveNow();
  }

  // ---------------------------------------------------------------- карточки на столе
  function cardOf(it){ return !!it && it.type === "card"; }
  function fitCardEl(el){
    if(!el || !deps || !deps.fitCardText) return;
    try{ deps.fitCardText(el); }catch(e){}
  }
  function refitCard(id){
    var it = findItem(id);
    if(cardOf(it)) fitCardEl(itemEl(id));
  }
  var liveTimer = null;
  function syncCardsLiveSoon(){ // таймеры и будильники на лицах подтягивают состояние; вставок может быть много подряд — зовём один раз
    if(liveTimer || !deps || !deps.syncCards) return;
    liveTimer = setTimeout(function(){ liveTimer = null; try{ deps.syncCards(); }catch(e){} }, 0);
  }
  function refitCards(){
    var its = page().items;
    for(var i = 0; i < its.length; i++) if(cardOf(its[i])) fitCardEl(itemEl(its[i].id));
  }
  // Заглушка, когда источника нет (карточку, книгу или заметку удалили) или заметки ещё не загрузились (wait).
  function missingCardNode(it, wait){
    var n = document.createElement("div");
    n.className = "item-card desk-missing";
    n.innerHTML = '<div class="item-card-front"><div class="item-card-title"></div><div class="item-card-date"></div></div>';
    var f = n.firstChild;
    f.firstChild.textContent = it.t || "Карточка";
    f.lastChild.textContent = wait ? "загружается…" : "не найдена";
    return n;
  }
  // Рисует лицо карточки внутри её элемента на столе. deps.cardNode(src, ref, cb): cb(node) или cb(null, wait) — нет такой / ещё грузится.
  function fillCard(id, tries){
    var it = findItem(id), el = itemEl(id), pageId = page().id;
    if(!cardOf(it) || !el) return;
    function put(node){
      var el2 = itemEl(id);
      if(!el2 || page().id !== pageId || !findItem(id)) return;
      var kids = el2.childNodes;
      for(var i = kids.length - 1; i >= 0; i--){
        var cn = kids[i].className;
        if(cn && String(cn).indexOf("item-card") === 0) el2.removeChild(kids[i]); // прежнее лицо (заглушка) заменяется новым
      }
      el2.insertBefore(node, el2.firstChild);
      fitCardEl(el2);
      syncCardsLiveSoon();
    }
    if(!deps || !deps.cardNode){ put(missingCardNode(it, false)); return; }
    var done = false;
    deps.cardNode(it.src, it.ref, function(node, wait){
      if(done) return;
      done = true;
      if(node){ put(node); return; }
      put(missingCardNode(it, !!wait));
      if(wait && (tries || 0) < MISSING_RETRIES){
        setTimeout(function(){ if(rootEl() && page().id === pageId) fillCard(id, (tries || 0) + 1); }, MISSING_RETRY_MS);
      }
    });
  }
  function cardOnPage(src, ref){
    var its = page().items;
    for(var i = 0; i < its.length; i++) if(cardOf(its[i]) && its[i].src === src && its[i].ref === ref) return true;
    return false;
  }
  // Кладёт на текущую страницу ОДНУ карточку. Результат: "ok" | "dup" (уже лежит на этой странице) | "full".
  function addCard(src, ref, title){
    var pg = page();
    if(cardOnPage(src, ref)) return "dup";
    if(pg.items.length >= MAX_ITEMS) return "full";
    var sz = stageSize(), hr = sz.w > 0 ? sz.h / sz.w : 1.3;
    var w = NEW_W;
    var pos = findSlot(w, w * CARD_AR, hr);
    var it = { id: uid(), type: "card", src: src, ref: ref, t: String(title || "").slice(0, 60), x: pos.x, y: pos.y, w: w, ar: CARD_AR };
    pg.items.push(it);
    var sh = sheetEl();
    if(sh){
      var el = makeItemEl(it);
      applyRect(el, rectOf(it, sz.w, sz.h));
      el.style.zIndex = String(pg.items.length);
      sh.appendChild(el);
      fillCard(it.id);
    }
    saveNow();
    updateBar();
    return "ok"; // выбранной новая карточка не становится (как и картинки): панель остаётся с кнопкой «карточка+», можно сразу класть следующую
  }

  // ---------------------------------------------------------------- окно выбора карточки
  function pickTabsHtml(){
    var h = "";
    for(var i = 0; i < PICK_TABS.length; i++) h += '<button type="button" class="desk-pick-tab" data-tab="' + PICK_TABS[i][0] + '">' + PICK_TABS[i][1] + '</button>';
    return h;
  }
  function pickMsg(t){
    var m = q("deskPickMsg");
    if(m) m.textContent = t || "";
  }
  // Строки текущей вкладки: массив, null (список ещё грузится) или "wait" (заметки ещё не загружены приложением).
  function pickSource(){
    var d = pickData, out = [], a, i;
    if(!d) return null;
    if(pickTab === "item"){
      a = d.items || [];
      for(i = 0; i < a.length; i++) out.push({ src: "item", ref: a[i].id, title: a[i].title || a[i].label || "Карточка", sub: a[i].label || "", color: a[i].color || "#b9a1ff" });
    } else if(pickTab === "book"){
      a = d.books || [];
      for(i = 0; i < a.length; i++) out.push({ src: "book", ref: a[i].id, title: a[i].name || "Книга", sub: "", color: "#c9bfae" });
    } else {
      if(!d.notes) return "wait";
      a = d.notes;
      for(i = 0; i < a.length; i++) out.push({ src: "note", ref: a[i].noteId, title: a[i].name || "Заметка", sub: "", color: a[i].color || "#7f00ff" });
    }
    return out;
  }
  function renderPick(){
    var list = q("deskPickList");
    if(!list) return;
    var tabs = q("deskPickTabs");
    if(tabs){
      var tk = tabs.childNodes;
      for(var t = 0; t < tk.length; t++) if(tk[t].getAttribute) tk[t].className = "desk-pick-tab" + (tk[t].getAttribute("data-tab") === pickTab ? " on" : "");
    }
    var src = pickSource();
    pickRows = [];
    if(src === null){ list.innerHTML = '<div class="desk-pick-info">Загрузка…</div>'; return; }
    if(src === "wait"){ list.innerHTML = '<div class="desk-pick-info">Заметки ещё загружаются. Закройте окно и откройте его через несколько секунд.</div>'; return; }
    var se = q("deskPickSearch"), needle = se ? String(se.value || "").toLowerCase().replace(/^\s+|\s+$/g, "") : "";
    var html = "";
    for(var i = 0; i < src.length; i++){
      var r = src[i];
      if(needle && (r.title + " " + r.sub).toLowerCase().indexOf(needle) < 0) continue;
      var used = cardOnPage(r.src, r.ref);
      html += '<div class="desk-pick-row' + (used ? " used" : "") + '" data-i="' + pickRows.length + '">' +
        '<span class="desk-pick-dot" style="background:' + esc(r.color) + ';"></span>' +
        '<span class="desk-pick-name">' + esc(r.title) + '</span>' +
        (used ? '<span class="desk-pick-sub">на столе</span>' : (r.sub ? '<span class="desk-pick-sub">' + esc(r.sub) + '</span>' : "")) +
        '</div>';
      pickRows.push(r);
    }
    if(!html) html = '<div class="desk-pick-info">' + (needle ? "Ничего не найдено." : (pickTab === "item" ? "Карточек пока нет." : (pickTab === "book" ? "Книг пока нет." : "Заметок пока нет."))) + '</div>';
    list.innerHTML = html;
  }
  function openPicker(){
    var box = q("deskPick");
    if(!box) return;
    setPalette(false);
    pickOpen = true;
    pickData = null;
    pickMsg("");
    var se = q("deskPickSearch");
    if(se) se.value = "";
    box.className = "desk-pick on";
    renderPick();
    if(!deps || !deps.cardSources){ pickData = { items: [], books: [], notes: [] }; renderPick(); return; }
    deps.cardSources(function(d){
      if(!pickOpen) return;
      pickData = d || { items: [], books: [], notes: [] };
      renderPick();
    });
  }
  function closePicker(){
    pickOpen = false;
    var box = q("deskPick"), se = q("deskPickSearch");
    if(se){ try{ se.blur(); }catch(e){} }
    if(box) box.className = "desk-pick";
  }
  function onPickTap(r){
    var res = addCard(r.src, r.ref, r.title);
    if(res === "dup"){ pickMsg("Эта карточка уже лежит на этом столе."); return; }
    if(res === "full"){ pickMsg("На странице уже " + MAX_ITEMS + " элементов."); return; }
    closePicker();
    toast("Карточка добавлена", 1800);
  }
  function bindPicker(){
    q("deskAddCardBtn").addEventListener("click", openPicker);
    q("deskPickClose").addEventListener("click", closePicker);
    var tabs = q("deskPickTabs").childNodes;
    for(var i = 0; i < tabs.length; i++){
      (function(btn){
        if(!btn.getAttribute) return;
        btn.addEventListener("click", function(){
          pickTab = btn.getAttribute("data-tab");
          pickMsg("");
          renderPick();
        });
      })(tabs[i]);
    }
    q("deskPickSearch").addEventListener("input", function(){ pickMsg(""); renderPick(); });
    q("deskPickList").addEventListener("click", function(e){
      var n = e.target;
      while(n && n !== this && !(n.className && String(n.className).indexOf("desk-pick-row") === 0)) n = n.parentNode;
      if(!n || n === this || !n.getAttribute) return;
      var r = pickRows[parseInt(n.getAttribute("data-i"), 10)];
      if(r) onPickTap(r);
    });
  }


  function select(id){
    if(selId === id && !selMark) return;
    selId = id;
    selMark = null;
    syncSelectionView();
  }
  function selectMark(id){
    if(selMark === id && !selId) return;
    selMark = id;
    selId = null;
    syncSelectionView();
  }
  function clearSel(){
    if(!selId && !selMark) return;
    selId = null;
    selMark = null;
    syncSelectionView();
  }

  // ---------------------------------------------------------------- рисунки поверх стола
  function findMark(id){
    var ms = page().marks;
    for(var i = 0; i < ms.length; i++) if(ms[i].id === id) return ms[i];
    return null;
  }
  function cloneMark(m){
    var c = { id: m.id, k: m.k, c: m.c, p: [], fs: m.fs, t: m.t };
    for(var i = 0; i < m.p.length; i++) c.p.push([m.p[i][0], m.p[i][1]]);
    return c;
  }
  function r4(v){ return Math.round(v * 10000) / 10000; }
  function n1(v){ return Math.round(v * 10) / 10; }
  function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }
  function strokeW(W){ return clamp(W * 0.011, 3, 7); }

  var measureCtx = null;
  function textSize(m, W){
    var fs = m.fs * W, lines = String(m.t || "").split("\n"), mw = 0, i;
    try{
      if(!measureCtx) measureCtx = document.createElement("canvas").getContext("2d");
      measureCtx.font = "600 " + fs + "px sans-serif";
      for(i = 0; i < lines.length; i++) mw = Math.max(mw, measureCtx.measureText(lines[i]).width);
    }catch(e){
      for(i = 0; i < lines.length; i++) mw = Math.max(mw, lines[i].length * fs * 0.58);
    }
    return { w: Math.max(mw, fs * 0.6), h: lines.length * fs * 1.2 };
  }
  function ptsPx(m, W){
    var out = [];
    for(var i = 0; i < m.p.length; i++) out.push({ x: m.p[i][0] * W, y: m.p[i][1] * W });
    return out;
  }
  function bboxPx(m, W){
    if(m.k === "text"){
      var ts = textSize(m, W);
      return { x: m.p[0][0] * W, y: m.p[0][1] * W, w: ts.w, h: ts.h };
    }
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for(var i = 0; i < m.p.length; i++){
      var x = m.p[i][0] * W, y = m.p[i][1] * W;
      if(x < x0) x0 = x; if(x > x1) x1 = x;
      if(y < y0) y0 = y; if(y > y1) y1 = y;
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  // --- попадание пальцем
  function segDist(p, a, b){
    var dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, t = 0;
    if(l2 > 0) t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1);
    var x = a.x + t * dx - p.x, y = a.y + t * dy - p.y;
    return Math.sqrt(x * x + y * y);
  }
  function polyDist(p, V, closed){
    var best = 1e9, n = V.length;
    for(var i = 0; i < n - 1; i++) best = Math.min(best, segDist(p, V[i], V[i + 1]));
    if(closed && n > 2) best = Math.min(best, segDist(p, V[n - 1], V[0]));
    return best;
  }
  function inRect(p, b, pad){
    return p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;
  }
  function hitOne(m, pt, W){
    var k = m.k, b = bboxPx(m, W), P = ptsPx(m, W), T = HIT_PX;
    if(k === "text") return inRect(pt, b, 6);
    if(k === "line" || k === "arrow") return segDist(pt, P[0], P[1]) <= T;
    if(k === "pen") return P.length === 1 ? segDist(pt, P[0], P[0]) <= T : polyDist(pt, P, false) <= T;
    if(b.w < T * 2 && b.h < T * 2) return inRect(pt, b, T);
    if(k === "rect") return polyDist(pt, [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y }, { x: b.x + b.w, y: b.y + b.h }, { x: b.x, y: b.y + b.h }], true) <= T;
    if(k === "tri") return polyDist(pt, [{ x: b.x + b.w / 2, y: b.y }, { x: b.x + b.w, y: b.y + b.h }, { x: b.x, y: b.y + b.h }], true) <= T;
    if(k === "circle"){
      var rx = Math.max(b.w / 2, 1), ry = Math.max(b.h / 2, 1);
      var nx = (pt.x - (b.x + rx)) / rx, ny = (pt.y - (b.y + ry)) / ry;
      return Math.abs(Math.sqrt(nx * nx + ny * ny) - 1) * Math.min(rx, ry) <= T;
    }
    return false;
  }
  function hitMark(pt, W){
    var ms = page().marks;
    for(var i = ms.length - 1; i >= 0; i--) if(hitOne(ms[i], pt, W)) return ms[i];
    return null;
  }

  // Кружки выбранного рисунка: у фигур по двум точкам — на самих точках (h = 0/1), у карандаша и текста — «s» в углу рамки.
  function markHandles(m, W){
    var P = ptsPx(m, W);
    if(m.k === "pen" || m.k === "text"){
      var b = bboxPx(m, W);
      return [{ h: "s", x: b.x + b.w + 8, y: b.y + b.h + 8 }];
    }
    return [{ h: 0, x: P[0].x, y: P[0].y }, { h: 1, x: P[1].x, y: P[1].y }];
  }
  function handleAt(m, pt, W){
    var hs = markHandles(m, W), best = null, bd = HANDLE_PX;
    for(var i = 0; i < hs.length; i++){
      var dx = hs[i].x - pt.x, dy = hs[i].y - pt.y, d = Math.sqrt(dx * dx + dy * dy);
      if(d <= bd){ bd = d; best = hs[i].h; }
    }
    return best;
  }

  // --- отрисовка (один SVG на страницу; пересобирается целиком, не чаще кадра)
  function shapeSvg(m, P, W, sw, col, halo){
    var s = "", i, k = m.k;
    var st = ' fill="none" stroke="' + col + '" stroke-width="' + n1(sw) + '" stroke-linecap="round" stroke-linejoin="round"';
    if(k === "line" || k === "arrow"){
      s += '<line x1="' + n1(P[0].x) + '" y1="' + n1(P[0].y) + '" x2="' + n1(P[1].x) + '" y2="' + n1(P[1].y) + '"' + st + '/>';
      if(k === "arrow"){
        var dx = P[1].x - P[0].x, dy = P[1].y - P[0].y, len = Math.sqrt(dx * dx + dy * dy);
        if(len > 1){
          var a = Math.atan2(dy, dx), L = Math.min(14 + sw * 2, len * 0.6);
          s += '<path d="M' + n1(P[1].x - L * Math.cos(a - 0.5)) + ' ' + n1(P[1].y - L * Math.sin(a - 0.5)) +
            'L' + n1(P[1].x) + ' ' + n1(P[1].y) +
            'L' + n1(P[1].x - L * Math.cos(a + 0.5)) + ' ' + n1(P[1].y - L * Math.sin(a + 0.5)) + '"' + st + '/>';
        }
      }
    } else if(k === "rect" || k === "circle" || k === "tri"){
      var b = bboxPx(m, W);
      if(k === "rect"){
        s += '<rect x="' + n1(b.x) + '" y="' + n1(b.y) + '" width="' + n1(b.w) + '" height="' + n1(b.h) + '"' + st + '/>';
      } else if(k === "circle"){
        s += '<ellipse cx="' + n1(b.x + b.w / 2) + '" cy="' + n1(b.y + b.h / 2) + '" rx="' + n1(b.w / 2) + '" ry="' + n1(b.h / 2) + '"' + st + '/>';
      } else {
        s += '<polygon points="' + n1(b.x + b.w / 2) + ',' + n1(b.y) + ' ' + n1(b.x + b.w) + ',' + n1(b.y + b.h) + ' ' + n1(b.x) + ',' + n1(b.y + b.h) + '"' + st + '/>';
      }
    } else if(k === "pen"){
      if(P.length === 1){
        s += '<circle cx="' + n1(P[0].x) + '" cy="' + n1(P[0].y) + '" r="' + n1(sw / 2) + '" fill="' + col + '"/>';
      } else {
        var d = "M" + n1(P[0].x) + " " + n1(P[0].y);
        for(i = 1; i < P.length - 1; i++){
          d += "Q" + n1(P[i].x) + " " + n1(P[i].y) + " " + n1((P[i].x + P[i + 1].x) / 2) + " " + n1((P[i].y + P[i + 1].y) / 2);
        }
        d += "L" + n1(P[P.length - 1].x) + " " + n1(P[P.length - 1].y);
        s += '<path d="' + d + '"' + st + '/>';
      }
    } else if(k === "text"){
      var fs = m.fs * W, lines = String(m.t || "").split("\n");
      s += '<text font-size="' + n1(fs) + '" font-weight="600" font-family="sans-serif" fill="' + col + '"' +
        (halo ? ' stroke="#444" stroke-width="3" stroke-linejoin="round"' : '') + '>';
      for(i = 0; i < lines.length; i++){
        s += '<tspan x="' + n1(P[0].x) + '" y="' + n1(P[0].y + fs * (0.9 + 1.2 * i)) + '">' + esc(lines[i]) + '</tspan>';
      }
      s += '</text>';
    }
    return s;
  }
  function markSvg(m, W, sw){
    var P = ptsPx(m, W), col = m.c || DEF_COLOR, out = "";
    if(col.toLowerCase() === "#ffffff") out += shapeSvg(m, P, W, sw + 3, "#444444", true); // тёмная подложка, чтобы белое было видно на светлом
    return out + shapeSvg(m, P, W, sw, col, false);
  }
  function selectionSvg(m, W){
    var b = bboxPx(m, W), s = "", hs = markHandles(m, W), pad = 8;
    s += '<rect x="' + n1(b.x - pad) + '" y="' + n1(b.y - pad) + '" width="' + n1(b.w + pad * 2) + '" height="' + n1(b.h + pad * 2) + '" fill="none" stroke="#7F00FF" stroke-width="1.5" stroke-dasharray="5 4"/>';
    for(var i = 0; i < hs.length; i++){
      s += '<circle cx="' + n1(hs[i].x) + '" cy="' + n1(hs[i].y) + '" r="9" fill="#7F00FF" stroke="#ffffff" stroke-width="2"/>';
    }
    return s;
  }
  function renderMarks(){
    var host = q("deskMarks");
    if(!host) return;
    var sz = stageSize();
    if(sz.w <= 0 || sz.h <= 0) return;
    var ms = page().marks, sw = strokeW(sz.w), html = "";
    for(var i = 0; i < ms.length; i++) html += markSvg(ms[i], sz.w, sw);
    var sm = selMark ? findMark(selMark) : null;
    if(sm) html += selectionSvg(sm, sz.w);
    host.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="' + sz.w + '" height="' + sz.h + '" viewBox="0 0 ' + sz.w + ' ' + sz.h + '">' + html + '</svg>';
  }
  function scheduleMarks(){
    if(marksRaf) return;
    var run = function(){ marksRaf = 0; renderMarks(); };
    marksRaf = (window.requestAnimationFrame ? window.requestAnimationFrame(run) : setTimeout(run, 16)) || 1;
  }

  // --- правка рисунка
  // Целиком внутрь стола (только сдвигом).
  function fitMarkIntoStage(m, sz){ // рисунок лежит где записан (в том числе вне листа); только не дальше COORD_LIM
    var L = COORD_LIM;
    for(var i = 0; i < m.p.length; i++) m.p[i] = [r4(clamp(m.p[i][0], -L, L)), r4(clamp(m.p[i][1], -L, L))];
  }
  function translateMark(m, orig, dx, dy, sz){
    var b = bboxPx(orig, sz.w), nx = b.x + dx, ny = b.y + dy;
    var ddx = (nx - b.x) / sz.w, ddy = (ny - b.y) / sz.w;
    for(var i = 0; i < orig.p.length; i++) m.p[i] = [r4(orig.p[i][0] + ddx), r4(orig.p[i][1] + ddy)];
  }
  // Равномерное масштабирование относительно точки (cx, cy), px.
  function scaleMark(m, orig, s, cx, cy, sz){
    for(var i = 0; i < orig.p.length; i++){
      m.p[i] = [r4((cx + (orig.p[i][0] * sz.w - cx) * s) / sz.w), r4((cy + (orig.p[i][1] * sz.w - cy) * s) / sz.w)];
    }
    if(orig.k === "text") m.fs = r4(orig.fs * s);
  }
  function scaleLimits(orig, sz, maxByStage){
    var b = bboxPx(orig, sz.w), big = Math.max(b.w, b.h, 1);
    var minS = Math.min(1, MIN_MARK_PX / big);
    var maxS = maxByStage ? Math.min(maxByStage.w / Math.max(b.w, 1), maxByStage.h / Math.max(b.h, 1)) : 1e9;
    if(orig.k === "text") maxS = Math.min(maxS, 0.4 / orig.fs);
    return { min: minS, max: Math.max(minS, maxS) };
  }

  function deleteMark(id){
    var ms = page().marks;
    for(var i = 0; i < ms.length; i++){ if(ms[i].id === id){ tomb(page(), id); ms.splice(i, 1); break; } }
    selMark = null;
    syncSelectionView();
    updateBar();
    saveNow();
  }

  // --- жесты рисунков. beginMarkGesture: true — касание забрали рисунки (выбор, перенос, кружок, новый штрих).
  function beginMarkGesture(p, sz){
    var sm = selMark ? findMark(selMark) : null;
    if(sm){
      var h = handleAt(sm, p, sz.w);
      if(h !== null){
        gesture = { type: "mhandle", id: sm.id, h: h, sx: p.x, sy: p.y, orig: cloneMark(sm), moved: false };
        return true;
      }
      // без инструмента нажатие внутри рамки двигает выбранный рисунок; с инструментом — только по самой линии (иначе не нарисовать рядом)
      if(!tool && (hitOne(sm, p, sz.w) || inRect(p, bboxPx(sm, sz.w), 8))){
        gesture = { type: "mmove", id: sm.id, sx: p.x, sy: p.y, orig: cloneMark(sm), moved: false, wasSel: true };
        return true;
      }
    }
    if(tool){
      startDraw(p, sz);
      return true;
    }
    var hm = hitMark(p, sz.w);
    if(hm){
      selectMark(hm.id);
      gesture = { type: "mmove", id: hm.id, sx: p.x, sy: p.y, orig: cloneMark(hm), moved: false, wasSel: false };
      return true;
    }
    return false;
  }

  function startDraw(p, sz){
    if(tool === "text"){
      gesture = { type: "text", sx: p.x, sy: p.y, moved: false };
      return;
    }
    var ms = page().marks;
    if(ms.length >= MAX_MARKS){ toast("На странице уже " + MAX_MARKS + " рисунков."); gesture = { type: "text", sx: p.x, sy: p.y, moved: true }; return; }
    var x = r4(limPos(p.x, sz.w) / sz.w), y = r4(limPos(p.y, sz.w) / sz.w);
    var m = { id: uid(), k: tool, c: curColor, p: [[x, y]] };
    if(tool !== "pen") m.p.push([x, y]);
    ms.push(m);
    if(selMark){ selMark = null; syncSelectionView(); }
    gesture = { type: "draw", id: m.id, lx: p.x, ly: p.y, sx: p.x, sy: p.y, len: 0, moved: false };
    scheduleMarks();
  }

  function moveMarkGesture(g, pts, sz){
    var p = pts[0], m, dx, dy;
    if(g.type === "text"){
      if(Math.abs(p.x - g.sx) > 8 || Math.abs(p.y - g.sy) > 8) g.moved = true;
      return;
    }
    m = findMark(g.id);
    if(!m) return;
    if(g.type === "draw"){
      var cx = limPos(p.x, sz.w), cy = limPos(p.y, sz.w);
      if(m.k === "pen"){
        var ddx = cx - g.lx, ddy = cy - g.ly, dd = Math.sqrt(ddx * ddx + ddy * ddy);
        if(dd >= 2.5 && m.p.length < MAX_PEN_PTS){
          m.p.push([r4(cx / sz.w), r4(cy / sz.w)]);
          g.lx = cx; g.ly = cy; g.len += dd;
        }
      } else {
        m.p[1] = [r4(cx / sz.w), r4(cy / sz.w)];
        var sx0 = m.p[0][0] * sz.w - cx, sy0 = m.p[0][1] * sz.w - cy;
        g.len = Math.sqrt(sx0 * sx0 + sy0 * sy0);
      }
      g.moved = true;
      scheduleMarks();
      return;
    }
    if(g.type === "mpinch"){
      if(pts.length < 2) return;
      var b0 = bboxPx(g.orig, sz.w), lim = scaleLimits(g.orig, sz, null);
      var s = clamp(dist(pts[0], pts[1]) / g.d0, lim.min, lim.max);
      scaleMark(m, g.orig, s, b0.x + b0.w / 2, b0.y + b0.h / 2, sz);
      fitMarkIntoStage(m, sz);
      g.moved = true;
      scheduleMarks();
      return;
    }
    dx = p.x - g.sx; dy = p.y - g.sy;
    if(Math.abs(dx) > 3 || Math.abs(dy) > 3) g.moved = true;
    if(!g.moved) return;
    if(g.type === "mmove"){
      translateMark(m, g.orig, dx, dy, sz);
    } else if(g.h === "s"){ // карандаш и текст: масштаб от левого верхнего угла рамки по проекции смещения на диагональ
      var b = bboxPx(g.orig, sz.w), den = b.w * b.w + b.h * b.h;
      var lim2 = scaleLimits(g.orig, sz, null);
      var s2 = clamp(1 + (den > 0 ? (dx * b.w + dy * b.h) / den : 0), lim2.min, lim2.max);
      scaleMark(m, g.orig, s2, b.x, b.y, sz);
    } else { // фигура: тянем одну из двух точек
      m.p[g.h] = [r4(limPos(p.x, sz.w) / sz.w), r4(limPos(p.y, sz.w) / sz.w)];
    }
    scheduleMarks();
  }

  function removeMarkQuiet(id){
    var ms = page().marks;
    for(var i = 0; i < ms.length; i++){ if(ms[i].id === id){ ms.splice(i, 1); return; } }
  }
  function abortDraw(){
    var g = gesture;
    gesture = null;
    if(g && g.type === "draw") removeMarkQuiet(g.id);
    renderMarks();
  }

  function endMarkGesture(g){
    var sz = stageSize();
    if(g.type === "text"){
      if(!g.moved && tool === "text"){
        openTextDlg({ mode: "new", x: limPos(g.sx, sz.w), y: limPos(g.sy, sz.w) });
      }
      return;
    }
    if(g.type === "draw"){
      var m = findMark(g.id);
      if(!m) return;
      var tiny = (m.k === "pen") ? g.len < 3 : g.len < 10;
      if(tiny){ removeMarkQuiet(g.id); renderMarks(); updateBar(); return; }
      updateBar();
      saveNow();
      if(m.k !== "pen"){ tool = ""; syncDrawUi(); selectMark(m.id); } // фигура: инструмент сам выключается, рисунок выбран — сразу можно поправить
      else renderMarks();
      return;
    }
    if(g.moved){ saveNow(); renderMarks(); return; }
    // нажатие на уже выбранный текст без сдвига — правка текста
    if(g.type === "mmove" && g.wasSel){
      var tm = findMark(g.id);
      if(tm && tm.k === "text") openTextDlg({ mode: "edit", id: tm.id });
    }
  }

  // --- текст
  function openTextDlg(st){
    var dlg = q("deskDlg"), ta = q("deskDlgText");
    if(!dlg || !ta) return;
    dlgState = st;
    var cur = "";
    if(st.mode === "edit"){ var m = findMark(st.id); cur = m ? m.t : ""; }
    ta.value = cur;
    ta.placeholder = st.mode === "task" ? "Текст задачи" : "Текст";
    var cap = q("deskDlgCap"), pr = q("deskDlgProj");
    if(cap){ cap.style.display = "none"; cap.textContent = ""; }
    if(pr){ pr.style.display = "none"; pr.value = ""; }
    if(st.mode === "task"){
      if(st.projectId){
        var pn = "";
        try{ pn = tasksApi.projectName(st.projectId); }catch(e0){}
        if(cap){ cap.textContent = "Проект: " + (pn || "без названия") + ". Задача попадёт в Inbox."; cap.style.display = ""; }
      } else {
        if(cap){ cap.textContent = "Новый проект. Все задачи, добавленные на эту страницу стола, будут задачами одного проекта (сами задачи лежат в Inbox)."; cap.style.display = ""; }
        if(pr) pr.style.display = "";
      }
    }
    dlg.className = "desk-dlg on";
    var focusEl = (st.mode === "task" && !st.projectId && pr) ? pr : ta;
    setTimeout(function(){ try{ focusEl.focus(); }catch(e){} }, 60);
  }
  function closeTextDlg(){
    var dlg = q("deskDlg"), ta = q("deskDlgText");
    if(ta){ try{ ta.blur(); }catch(e){} }
    if(dlg) dlg.className = "desk-dlg";
    dlgState = null;
  }
  // новая задача со стола: пустая карточка сразу в правке, без отдельного окна. Не написали текст — задача удаляется.
  // Если у страницы есть проект (page.projectId) — задача привязывается к нему, иначе просто падает в Inbox.
  function openNewTask(){
    if(!tasksApi || !tasksApi.createFreshInboxTask || !tasksApi.edit){ toast("Новые задачи со стола недоступны."); return; }
    var pg = page();
    if(pg.items.length >= MAX_ITEMS){ toast("На странице уже " + MAX_ITEMS + " элементов."); return; }
    var pid = null;
    try{ if(pg.projectId && tasksApi.projectAlive(pg.projectId)) pid = pg.projectId; }catch(e){}
    var tid = null;
    try{
      tid = tasksApi.createFreshInboxTask(pid);
      var itemId = addTaskItem(tid);
      if(!itemId){ // карточка не встала на стол — пустую задачу не оставляем
        try{ if(tasksApi.discard) tasksApi.discard(tid); }catch(e2){}
        return;
      }
      tasksApi.edit(tid, function(){ afterTask(itemId); }); // вызывается из нажатия: фокус и клавиатура откроются сразу
    }catch(e3){
      dlog("новая задача: " + (e3 && e3.message ? e3.message : e3));
      toast("Не удалось создать задачу.");
    }
  }
  function okNewTask(st){
    var ta = q("deskDlgText"), pr = q("deskDlgProj");
    var txt = ta ? String(ta.value || "").replace(/\s+$/, "") : "";
    var name = pr ? String(pr.value || "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "") : "";
    if(!st.projectId && !name){ try{ pr.focus(); }catch(e){} return; } // окно остаётся открытым: без названия проект не создать
    if(!txt.replace(/\s/g, "")){ try{ ta.focus(); }catch(e2){} return; }
    var pg = page();
    closeTextDlg();
    if(pg.items.length >= MAX_ITEMS){ toast("На странице уже " + MAX_ITEMS + " элементов."); return; }
    var pid = st.projectId;
    try{
      if(!pid){
        pid = tasksApi.createProject(name);
        setPageProject(pg, pid);
        saveNow();
      }
      var tid = tasksApi.createInboxTask(txt, pid);
      addTaskItem(tid);
      toast("Задача добавлена в Inbox, проект «" + (name || tasksApi.projectName(pid) || "без названия") + "»", 3200);
    }catch(e3){
      dlog("новая задача: " + (e3 && e3.message ? e3.message : e3));
      toast("Не удалось создать задачу.");
    }
  }
  function okTextDlg(){
    if(dlgState && dlgState.mode === "task"){ okNewTask(dlgState); return; }
    var ta = q("deskDlgText"), st = dlgState;
    var txt = ta ? String(ta.value || "").replace(/\s+$/, "") : "";
    closeTextDlg();
    if(!st || !txt.replace(/\s/g, "")) return;
    var sz = stageSize();
    if(st.mode === "edit"){
      var m = findMark(st.id);
      if(!m) return;
      m.t = txt;
      fitMarkIntoStage(m, sz);
      saveNow();
      renderMarks();
      return;
    }
    if(page().marks.length >= MAX_MARKS){ toast("На странице уже " + MAX_MARKS + " рисунков."); return; }
    var nm = { id: uid(), k: "text", c: curColor, p: [[r4(st.x / sz.w), r4(st.y / sz.w)]], fs: TEXT_FS, t: txt };
    fitMarkIntoStage(nm, sz);
    page().marks.push(nm);
    tool = "";
    syncDrawUi();
    updateBar();
    saveNow();
    selectMark(nm.id);
  }

  // --- панель инструментов и палитра
  function swatchHtml(c){ return '<span class="desk-dot" style="background:' + c + ';"></span>'; }
  function syncColorBtns(){
    var sm = selMark ? findMark(selMark) : null;
    var c = sm ? sm.c : curColor;
    var a = q("deskColorBtn"), b = q("deskMarkColorBtn");
    if(a) a.innerHTML = swatchHtml(c);
    if(b) b.innerHTML = swatchHtml(c);
    var pal = q("deskPalette");
    if(pal){
      var kids = pal.childNodes;
      for(var i = 0; i < kids.length; i++){
        if(kids[i].getAttribute) kids[i].className = "desk-sw" + (kids[i].getAttribute("data-c") === c ? " cur" : "");
      }
    }
  }
  function syncDrawUi(){
    var bar = q("deskDrawBar"), btn = q("deskDrawBtn"), pal = q("deskPalette");
    if(bar) bar.className = "desk-dbar" + (drawOpen ? " on" : "");
    if(btn) btn.className = "desk-ib" + (drawOpen ? " on" : "");
    for(var i = 0; i < TOOLS.length; i++){
      var tb = q("deskTool_" + TOOLS[i][0]);
      if(tb) tb.className = "desk-ib" + (tool === TOOLS[i][0] ? " on" : "");
    }
    if(pal) pal.className = "desk-pal" + (paletteOpen ? " on" : "") + (drawOpen ? " up" : "");
    syncColorBtns();
  }
  function setPalette(on){
    paletteOpen = !!on;
    syncDrawUi();
  }
  function setTool(k){
    tool = (tool === k) ? "" : k;
    if(tool){ clearSel(); paletteOpen = false; }
    syncDrawUi();
    if(tool === "text") toast("Нажмите на стол там, где нужен текст", 2600);
  }
  function setColor(c){
    curColor = c;
    try{ localStorage.setItem(COLOR_KEY, c); }catch(e){}
    var sm = selMark ? findMark(selMark) : null;
    if(sm){ sm.c = c; saveNow(); renderMarks(); }
    paletteOpen = false;
    syncDrawUi();
  }

  // открытый стол сам спрашивает облако, не появилась ли чужая правка раскладки (облако само ничего не присылает).
  // Запрос дешёвый: сначала точечная проверка «маячка» узла, полный узел качается, только если он изменился (syncengine_transport.js).
  function startPullWatch(){
    if(pullTimer) clearInterval(pullTimer);
    pullBusy = false;
    pullTimer = setInterval(function(){
      if(!rootEl()){ clearInterval(pullTimer); pullTimer = null; return; }
      var poll = syncApi && (syncApi.poll || syncApi.pull);
      if(pullBusy || !poll) return;
      if(typeof document !== "undefined" && document.visibilityState === "hidden") return;
      pullBusy = true;
      var done = function(){ pullBusy = false; };
      try{
        var pr = poll.call(syncApi);
        if(pr && typeof pr.then === "function") pr.then(done, done); else done();
      }catch(e){ done(); }
    }, PULL_WATCH_MS);
  }
  function startSizeWatch(){
    if(sizeTimer) clearInterval(sizeTimer);
    lastSize = "";
    // стол меняет размер без события resize (полноэкранный режим, клавиатура) — следим сами
    sizeTimer = setInterval(function(){
      if(!rootEl()){ clearInterval(sizeTimer); sizeTimer = null; return; }
      var vs = viewSize(), key = vs.w + "x" + vs.h + (isPortrait() ? "p" : "l");
      if(key !== lastSize){ var first = lastSize === ""; lastSize = key; relayout(!first); }
    }, 350);
  }

  function bindMarkUi(){
    q("deskDrawBtn").addEventListener("click", function(){
      drawOpen = !drawOpen;
      if(!drawOpen){ tool = ""; paletteOpen = false; }
      syncDrawUi();
    });
    for(var i = 0; i < TOOLS.length; i++){
      (function(k){ q("deskTool_" + k).addEventListener("click", function(){ setTool(k); }); })(TOOLS[i][0]);
    }
    q("deskColorBtn").addEventListener("click", function(){ setPalette(!paletteOpen); });
    q("deskMarkColorBtn").addEventListener("click", function(){ setPalette(!paletteOpen); });
    q("deskPalette").addEventListener("click", function(e){
      var t = e.target, c = t && t.getAttribute ? t.getAttribute("data-c") : null;
      if(c) setColor(c);
    });
    q("deskMarkEditBtn").addEventListener("click", function(){
      var m = selMark ? findMark(selMark) : null;
      if(m && m.k === "text") openTextDlg({ mode: "edit", id: m.id });
    });
    q("deskDelMarkBtn").addEventListener("click", function(){
      if(!selMark) return;
      if(armed === "mark"){ disarm(); deleteMark(selMark); return; }
      arm("mark", "deskDelMarkBtn", "Нажмите ещё раз — рисунок удалится");
    });
    q("deskDlgOk").addEventListener("click", okTextDlg);
    q("deskDlgCancel").addEventListener("click", closeTextDlg);
    var fsb = q("deskFullscreenBtn");
    if(fsb){
      if(deps && deps.handleFullscreenBtnTap && deps.bindTapOrHold){
        var fsOn = deps.getHideStatusBarEnabled ? deps.getHideStatusBarEnabled() : false;
        fsb.innerHTML = fsOn ? deps.FULLSCREEN_MODE_ON_ICON_SVG : deps.FULLSCREEN_MODE_ICON_SVG;
        fsb.title = fsOn ? "Выйти из полноэкранного режима" : "Полноэкранный режим";
        fsb.addEventListener("mousedown", function(ev){ ev.preventDefault(); });
        deps.bindTapOrHold(fsb, function(){
          deps.handleFullscreenBtnTap();
          var delays = [120, 450, 1000];
          for(var d = 0; d < delays.length; d++) setTimeout(function(){ if(rootEl()) relayout(); }, delays[d]);
        }, function(){});
      } else {
        fsb.style.display = "none";
      }
    }
  }

  // ---------------------------------------------------------------- жесты (touch + мышь)
  function hitItem(target){
    var n = target;
    while(n && n !== document){
      if(n.getAttribute && n.getAttribute("data-id") && n.className && String(n.className).indexOf("desk-item") === 0) return n;
      n = n.parentNode;
    }
    return null;
  }
  function isHandle(target){
    return !!(target && target.className && String(target.className).indexOf("desk-handle") !== -1);
  }
  function localPoint(p){
    var r = stageEl().getBoundingClientRect();
    var rx = p.clientX - r.left, ry = p.clientY - r.top;
    // x, y — в координатах стола (с учётом масштаба), rx, ry — на экране относительно стола
    return { x: (rx - Z.tx) / Z.z, y: (ry - Z.ty) / Z.z, rx: rx, ry: ry };
  }
  function dist(a, b){
    var dx = a.x - b.x, dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // targets — элементы под пальцами (для щипка): по ним видно, на выбранной ли картинке пальцы
  function beginGesture(pts, target, targets){
    var sz = stageSize();
    if(pts.length >= 2){
      var smp = selMark ? findMark(selMark) : null;
      if(smp){
        var bb = bboxPx(smp, sz.w), onMark = false;
        for(var mi = 0; mi < 2; mi++) if(pts[mi].x >= bb.x - 30 && pts[mi].x <= bb.x + bb.w + 30 && pts[mi].y >= bb.y - 30 && pts[mi].y <= bb.y + bb.h + 30) onMark = true;
        if(onMark){
          gesture = { type: "mpinch", id: smp.id, d0: Math.max(10, dist(pts[0], pts[1])), orig: cloneMark(smp), moved: false };
          return;
        }
      }
      // щипок: масштабируем выбранную картинку (или ту, на которой начат жест), если хоть один палец на ней
      var id = selId || (gesture && gesture.id);
      var it = id ? findItem(id) : null;
      var onIt = false;
      if(it && targets){
        for(var ti = 0; ti < targets.length; ti++){
          var hel = hitItem(targets[ti]);
          if(hel && hel.getAttribute("data-id") === id) onIt = true;
        }
      }
      if(it && (onIt || !targets)){
        var r = rectOf(it, sz.w, sz.h);
        gesture = { type: "pinch", id: id, d0: Math.max(10, dist(pts[0], pts[1])), r0: r };
        return;
      }
      // иначе — масштаб и сдвиг всего стола
      gesture = { type: "zoom", d0: Math.max(10, rawDist(pts[0], pts[1])), z0: Z.z, tx0: Z.tx, ty0: Z.ty, mx0: (pts[0].rx + pts[1].rx) / 2, my0: (pts[0].ry + pts[1].ry) / 2 };
      return;
    }
    var p = pts[0];
    if(beginMarkGesture(p, sz)) return;
    var handle = isHandle(target);
    var el = hitItem(target);
    if(el){
      var iid = el.getAttribute("data-id");
      var it2 = findItem(iid);
      if(!it2){ gesture = null; return; }
      if(!handle && selId !== iid){
        var its = page().items;
        if(its[its.length - 1].id !== iid) bringTo(iid, true);
      }
      select(iid);
      var r2 = rectOf(it2, sz.w, sz.h);
      gesture = { type: handle ? "resize" : "move", id: iid, sx: p.x, sy: p.y, r0: r2, moved: false };
      return;
    }
    if(zoomed() || plateShifted()){ gesture = { type: "pan", sx: p.rx, sy: p.ry, tx0: Z.tx, ty0: Z.ty, moved: false }; return; } // стол увеличен/уменьшен/сдвинут — палец двигает стол
    gesture = { type: "swipe", sx: p.x, sy: p.y, srx: p.rx, sry: p.ry, ty0: Z.ty, moved: false, dx: 0, dy: 0 };
  }
  function rawDist(a, b){ var dx = a.rx - b.rx, dy = a.ry - b.ry; return Math.sqrt(dx * dx + dy * dy); }
  function zoomTo(z, tx, ty){ Z.z = z; Z.tx = tx; Z.ty = ty; applyZoom(); }

  function setItemFromRect(it, r, sz){
    it.x = r.x / sz.w;
    it.y = r.y / sz.w;
    it.w = r.w / sz.w;
  }

  // Автопрокрутка: палец с предметом у края окна — стол подъезжает (только в обычных пределах, без запаса), предмет идёт за пальцем.
  var edgePan = { timer: null, rx: 0, ry: 0 };
  function edgePanStop(){ if(edgePan.timer){ clearInterval(edgePan.timer); edgePan.timer = null; } }
  function edgeSpeed(rx, ry){
    var vs = viewSize(), vx = 0, vy = 0, E = EDGE_PAN_PX;
    if(rx < E) vx = (E - Math.max(rx, 0)) / E * EDGE_PAN_STEP;
    else if(rx > vs.w - E) vx = -(Math.min(rx, vs.w) - (vs.w - E)) / E * EDGE_PAN_STEP;
    if(ry < E) vy = (E - Math.max(ry, 0)) / E * EDGE_PAN_STEP;
    else if(ry > vs.h - E) vy = -(Math.min(ry, vs.h) - (vs.h - E)) / E * EDGE_PAN_STEP;
    return { x: vx, y: vy };
  }
  function edgePanTick(){
    var g = gesture;
    if(!g || (g.type !== "move" && g.type !== "mmove")){ edgePanStop(); return; }
    var v = edgeSpeed(edgePan.rx, edgePan.ry);
    if(!v.x && !v.y){ edgePanStop(); return; }
    var r = panRange(false), nx = Z.tx + v.x, ny = Z.ty + v.y;
    if(v.x > 0) nx = Math.min(nx, Math.max(r.x1, Z.tx)); else if(v.x < 0) nx = Math.max(nx, Math.min(r.x0, Z.tx));
    if(v.y > 0) ny = Math.min(ny, Math.max(r.y1, Z.ty)); else if(v.y < 0) ny = Math.max(ny, Math.min(r.y0, Z.ty));
    if(nx === Z.tx && ny === Z.ty) return;
    Z.tx = nx; Z.ty = ny;
    applyZoom();
    moveGesture([{ rx: edgePan.rx, ry: edgePan.ry, x: (edgePan.rx - Z.tx) / Z.z, y: (edgePan.ry - Z.ty) / Z.z }]);
  }
  function edgePanNote(p){
    if(!p) return;
    edgePan.rx = p.rx; edgePan.ry = p.ry;
    if(edgePan.timer) return;
    var v = edgeSpeed(p.rx, p.ry);
    if(v.x || v.y) edgePan.timer = setInterval(edgePanTick, 16);
  }

  function moveGesture(pts){
    if(!gesture) return;
    var sz = stageSize();
    if(sz.w <= 0) return;
    var g = gesture;
    if(g.type === "move" || g.type === "mmove") edgePanNote(pts[0]); else edgePanStop();
    if(g.type === "zoom"){
      if(pts.length < 2) return;
      var nz = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, g.z0 * rawDist(pts[0], pts[1]) / g.d0));
      var mx = (pts[0].rx + pts[1].rx) / 2, my = (pts[0].ry + pts[1].ry) / 2;
      // точка стола под серединой пальцев в начале жеста остаётся под серединой пальцев
      var cx0 = (g.mx0 - g.tx0) / g.z0, cy0 = (g.my0 - g.ty0) / g.z0;
      zoomTo(nz, mx - nz * cx0, my - nz * cy0);
      g.moved = true;
      return;
    }
    if(g.type === "pan"){
      var pp = pts[0];
      if(Math.abs(pp.rx - g.sx) > 4 || Math.abs(pp.ry - g.sy) > 4) g.moved = true;
      if(g.moved) zoomTo(Z.z, g.tx0 + (pp.rx - g.sx), g.ty0 + (pp.ry - g.sy));
      return;
    }
    if(g.type === "pinch"){
      if(pts.length < 2) return;
      var it = findItem(g.id);
      if(!it) return;
      var s = dist(pts[0], pts[1]) / g.d0;
      var ar1 = it.type === "task" ? g.r0.h / g.r0.w : it.ar; // у задачи — её настоящая пропорция (масштабируется целиком, как картинка)
      var maxW = MAX_ITEM_W * sz.w, minW = MIN_W * sz.w;
      var w = Math.max(minW, Math.min(maxW, g.r0.w * s));
      var h = w * ar1;
      var cx = g.r0.x + g.r0.w / 2, cy = g.r0.y + g.r0.h / 2;
      var x = limPos(cx - w / 2, sz.w);
      var y = limPos(cy - h / 2, sz.w);
      var rr = { x: x, y: y, w: w, h: h };
      if(it.type === "task") it.fit = false; // ширину задали руками
      setItemFromRect(it, rr, sz);
      var el = itemEl(g.id); if(el) applyRect(el, rr);
      g.moved = true;
      return;
    }
    if(g.type === "mpinch" || g.type === "mmove" || g.type === "mhandle" || g.type === "draw" || g.type === "text"){
      moveMarkGesture(g, pts, sz);
      return;
    }
    var p = pts[0];
    var dx = p.x - g.sx, dy = p.y - g.sy;
    if(g.type === "swipe"){
      g.dx = dx; g.dy = dy;
      if(Math.abs(dx) > 8 || Math.abs(dy) > 8) g.moved = true;
      // лист выше окна, а палец пошёл больше вниз/вверх, чем вбок — это сдвиг листа, а не листание страницы
      if(g.moved && !g.panY && canPanY() && Math.abs(dy) > Math.abs(dx)) g.panY = true;
      if(g.panY) zoomTo(Z.z, Z.tx, g.ty0 + (p.ry - g.sry));
      return;
    }
    var it3 = findItem(g.id);
    if(!it3) return;
    if(Math.abs(dx) > 3 || Math.abs(dy) > 3) g.moved = true;
    if(g.type === "move"){
      var x2 = limPos(g.r0.x + dx, sz.w);
      var y2 = limPos(g.r0.y + dy, sz.w);
      var r3 = { x: x2, y: y2, w: g.r0.w, h: g.r0.h };
      setItemFromRect(it3, r3, sz);
      var el3 = itemEl(g.id); if(el3) applyRect(el3, r3);
    } else if(it3.type === "task"){ // масштаб карточки задачи целиком, как у картинки (по диагонали), левый верхний угол стоит
      var wt0 = g.r0.w, ht0 = g.r0.h, art = ht0 / wt0;
      var sct = 1 + (dx * wt0 + dy * ht0) / (wt0 * wt0 + ht0 * ht0);
      var maxWt = MAX_ITEM_W * sz.w;
      var nwt = Math.max(MIN_W * sz.w, Math.min(maxWt, wt0 * sct));
      var r5 = { x: g.r0.x, y: g.r0.y, w: nwt, h: nwt * art };
      it3.fit = false; // ширину задали руками
      setItemFromRect(it3, r5, sz);
      var el5 = itemEl(g.id); if(el5) applyRect(el5, r5);
    } else { // resize: масштаб по проекции смещения на диагональ картинки, левый верхний угол стоит
      var w0 = g.r0.w, h0 = g.r0.h;
      var sc = 1 + (dx * w0 + dy * h0) / (w0 * w0 + h0 * h0);
      var maxW2 = MAX_ITEM_W * sz.w, minW2 = MIN_W * sz.w;
      var nw = Math.max(minW2, Math.min(maxW2, w0 * sc));
      var r4 = { x: g.r0.x, y: g.r0.y, w: nw, h: nw * it3.ar };
      setItemFromRect(it3, r4, sz);
      var el4 = itemEl(g.id); if(el4) applyRect(el4, r4);
    }
  }

  function endGesture(){
    var g = gesture;
    gesture = null;
    edgePanStop();
    if(!g) return;
    if(g.type === "draw" || g.type === "text" || g.type === "mmove" || g.type === "mhandle" || g.type === "mpinch"){
      endMarkGesture(g);
      return;
    }
    if(g.type === "zoom") return;
    if(g.type === "pan"){ if(!g.moved) clearSel(); return; }
    if(g.type === "swipe"){
      if(!g.moved){ clearSel(); return; } // тап по пустому месту — снять выбор
      if(g.panY) return; // лист двигали по вертикали — страницу не листаем
      if(Math.abs(g.dx) >= SWIPE_MIN && Math.abs(g.dx) > Math.abs(g.dy) * 1.5){
        if(g.dx < 0) gotoPage(data.cur + 1, 1); else gotoPage(data.cur - 1, -1);
      }
      return;
    }
    if(g.moved){ saveNow(); if(g.id) refitCard(g.id); } // у карточки после смены размера название подгоняется заново
  }

  // ---------------------------------------------------------------- перенос двойным кликом (мышь / клавиатура)
  // Двойной клик по задаче или картинке «берёт» её: предмет едет за курсором, следующий клик ставит его на место,
  // Esc возвращает на прежнее. Работает только от мыши (касания идут своими жестами) и не трогает карточку,
  // которая сейчас правится, кнопки, ссылки и фиолетовую точку растяжения.
  var CARRY_SKIP_SEL = "a, button, input, textarea, .task-actions, .task-img-wrap, .task-flag-dot";
  function carryFromClick(e){
    if(carry || e.detail < 2 || e.button !== 0) return false;
    if(Date.now() - lastTouchAt < 700) return false;
    if(isHandle(e.target)) return false;
    var el = hitItem(e.target);
    if(!el) return false;
    var id = el.getAttribute("data-id"), it = findItem(id);
    if(!it) return false;
    if(it.type === "task"){
      if(e.target.closest && e.target.closest(CARRY_SKIP_SEL)) return false;
      if(inTaskEditor(e.target, el) || el.querySelector(".task-editable")) return false; // идёт правка: двойной клик — работа с текстом
      // первый клик уже поставил в карточке «ждать второго нажатия» (разворот на правку) — снимаем, второй клик не засчитывается как «выполнено»
      for(var n = e.target; n && n !== el; n = n.parentNode){
        if(n.__taskTapTimer){ clearTimeout(n.__taskTapTimer); n.__taskTapTimer = null; }
      }
      var tb = el.querySelectorAll ? el.querySelectorAll(".task-body") : [];
      for(var b = 0; b < tb.length; b++) if(tb[b].__taskTapTimer){ clearTimeout(tb[b].__taskTapTimer); tb[b].__taskTapTimer = null; }
    }
    var sz = stageSize();
    if(sz.w <= 0) return false;
    var its = page().items;
    if(its[its.length - 1].id !== id) bringTo(id, true);
    select(id);
    var p = localPoint(e);
    gesture = { type: "move", id: id, sx: p.x, sy: p.y, r0: rectOf(it, sz.w, sz.h), moved: false };
    carry = { id: id, r0: gesture.r0 };
    var st = stageEl();
    if(st) st.style.cursor = "grabbing";
    document.addEventListener("mousemove", carryMove, true);
    document.addEventListener("mousedown", carryDrop, true);
    document.addEventListener("keydown", carryKey, true);
    document.addEventListener("touchstart", carryAbort, true);
    toast("Перенос: двигайте мышью, клик — поставить, Esc — вернуть", 3500);
    return true;
  }
  function carryMove(e){
    if(!carry || !gesture || gesture.id !== carry.id){ carryStop(); return; }
    moveGesture([localPoint(e)]);
  }
  function carryDrop(e){
    if(!carry) return;
    e.stopPropagation(); e.preventDefault();
    var c = carry;
    carryStop();
    carrySwallowUntil = Date.now() + 450;
    noClickUntil = Date.now() + 450;
    if(gesture && gesture.id === c.id) endGesture();
    else gesture = null;
  }
  function carryKey(e){
    if(!carry || e.key !== "Escape") return;
    e.stopPropagation(); e.preventDefault();
    carryAbort();
  }
  function carryAbort(){
    if(!carry) return;
    var c = carry, it = findItem(c.id), sz = stageSize();
    carryStop();
    edgePanStop();
    gesture = null;
    if(it && sz.w > 0){
      setItemFromRect(it, c.r0, sz);
      var el = itemEl(c.id); if(el) applyRect(el, c.r0);
      saveNow();
    }
  }
  function carryStop(){
    carry = null;
    document.removeEventListener("mousemove", carryMove, true);
    document.removeEventListener("mousedown", carryDrop, true);
    document.removeEventListener("keydown", carryKey, true);
    document.removeEventListener("touchstart", carryAbort, true);
    var st = stageEl();
    if(st) st.style.cursor = "";
  }

  function bindStage(){
    var st = stageEl();
    // окно стола двигается только жестами (transform): браузер, показывая поле ввода в карточке, прокрутить его не должен
    st.addEventListener("scroll", function(){ if(st.scrollTop || st.scrollLeft){ st.scrollTop = 0; st.scrollLeft = 0; } });
    function pointsOf(e){
      var out = [];
      for(var i = 0; i < e.touches.length; i++) out.push(localPoint(e.touches[i]));
      return out;
    }
    st.addEventListener("touchstart", function(e){
      lastTouchAt = Date.now();
      if(e.touches.length > 2) return;
      if(paletteOpen) setPalette(false);
      if(e.touches.length === 1 && isTaskContent(e.target)){ // карточка задачи: касания не перехватываем, иначе не придут клики
        gesture = null;
        taskTouch = null;
        var tel = hitItem(e.target), tid = tel ? tel.getAttribute("data-id") : null;
        if(tid && findItem(tid)){
          var tpt = localPoint(e.touches[0]);
          if(selId !== tid || selMark){
            var tits = page().items;
            if(tits[tits.length - 1].id !== tid) bringTo(tid, true);
            select(tid); // выбранной карточке показывается фиолетовая точка в правом нижнем углу (растянуть/сузить)
          }
          if(!inTaskEditor(e.target, tel)) taskTouch = { id: tid, rx: tpt.rx, ry: tpt.ry, sx: tpt.x, sy: tpt.y };
        }
        return;
      }
      taskTouch = null;
      blurTaskEditorOutside();
      if(e.cancelable) e.preventDefault();
      if(e.target && e.target.id === "deskZoomBadge"){ gesture = null; resetZoom(); return; }
      var pts = pointsOf(e);
      if(e.touches.length === 2){
        if(gesture && (gesture.type === "swipe" || gesture.type === "pan")) gesture = null;
        else if(gesture && gesture.type === "draw") abortDraw();
        else if(gesture && gesture.type === "text") gesture = null;
        beginGesture(pts, e.target, [e.touches[0].target, e.touches[1].target]);
      } else {
        beginGesture(pts, e.target);
      }
    }, { passive: false });
    st.addEventListener("touchmove", function(e){
      lastTouchAt = Date.now();
      if(!gesture && taskTouch){
        if(e.touches.length !== 1){ taskTouch = null; return; }
        var tm = localPoint(e.touches[0]);
        if(Math.abs(tm.rx - taskTouch.rx) <= DRAG_START_PX && Math.abs(tm.ry - taskTouch.ry) <= DRAG_START_PX) return; // ещё нажатие
        var tit = findItem(taskTouch.id), tsz = stageSize();
        if(tit && tsz.w > 0){
          // палец сдвинулся: карточка едет за ним (как картинка); нажатия внутри карточки после этого не засчитываются
          gesture = { type: "move", id: tit.id, sx: taskTouch.sx, sy: taskTouch.sy, r0: rectOf(tit, tsz.w, tsz.h), moved: false };
          noClickUntil = Date.now() + 700;
        }
        taskTouch = null;
      }
      if(!gesture) return;
      if(e.cancelable) e.preventDefault();
      moveGesture(pointsOf(e));
    }, { passive: false });
    function touchDone(e){
      lastTouchAt = Date.now();
      if(!e.touches || e.touches.length === 0){
        if(gesture && gesture.type === "move" && gesture.moved && findItem(gesture.id) && findItem(gesture.id).type === "task") noClickUntil = Date.now() + 400; // «клик» после отпускания пальца — не нажатие в карточке
        taskTouch = null;
      }
      if(e.touches && e.touches.length === 1 && gesture && gesture.type === "mpinch"){
        var mpId = gesture.id, mp0 = findMark(mpId);
        saveNow();
        if(mp0){
          var mpp = localPoint(e.touches[0]);
          gesture = { type: "mmove", id: mpId, sx: mpp.x, sy: mpp.y, orig: cloneMark(mp0), moved: true, wasSel: true };
        } else gesture = null;
        return;
      }
      if(e.touches && e.touches.length === 1 && gesture && gesture.type === "zoom"){
        // один палец остался — дальше он двигает стол
        var zp = localPoint(e.touches[0]);
        gesture = { type: "pan", sx: zp.rx, sy: zp.ry, tx0: Z.tx, ty0: Z.ty, moved: true };
        return;
      }
      if(e.touches && e.touches.length === 1 && gesture && gesture.type === "pinch"){
        // один палец остался — продолжаем как перемещение выбранной картинки
        var keepId = gesture.id;
        saveNow();
        var it = findItem(keepId), sz = stageSize();
        if(it){
          var p = localPoint(e.touches[0]);
          gesture = { type: "move", id: keepId, sx: p.x, sy: p.y, r0: rectOf(it, sz.w, sz.h), moved: true };
        } else gesture = null;
        return;
      }
      if(e.touches && e.touches.length > 0) return;
      endGesture();
    }
    st.addEventListener("touchend", touchDone, { passive: true });
    st.addEventListener("touchcancel", function(){
      lastTouchAt = Date.now();
      taskTouch = null;
      var gc = gesture;
      gesture = null;
      if(!gc) return;
      if(gc.type === "draw" || gc.type === "text" || gc.type === "mmove" || gc.type === "mhandle" || gc.type === "mpinch") endMarkGesture(gc);
      else if(gc.type !== "swipe" && gc.type !== "zoom" && gc.type !== "pan") saveNow();
    }, { passive: true });

    // после перетаскивания карточки задачи нажатие в ней не засчитывается (правка, двойное касание, кнопки)
    st.addEventListener("click", function(e){
      if(Date.now() < noClickUntil){ e.stopPropagation(); e.preventDefault(); return; }
      if(carryFromClick(e)){ e.stopPropagation(); e.preventDefault(); }
    }, true);

    document.addEventListener("click", function(e){
      if(Date.now() < carrySwallowUntil){ e.stopPropagation(); e.preventDefault(); }
    }, true);

    // колесо мыши (браузер на компьютере) — масштаб стола вокруг указателя
    st.addEventListener("wheel", function(e){
      if(e.cancelable) e.preventDefault();
      var rp = localPoint(e), nz = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Z.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
      var cx = rp.x, cy = rp.y;
      zoomTo(nz, rp.rx - nz * cx, rp.ry - nz * cy);
    }, { passive: false });

    // мышь (браузер на компьютере); после касания эмулированные события мыши игнорируем
    st.addEventListener("mousedown", function(e){
      if(Date.now() - lastTouchAt < 700 || e.button !== 0) return;
      if(isTaskContent(e.target)) return;
      blurTaskEditorOutside();
      e.preventDefault();
      if(e.target && e.target.id === "deskZoomBadge"){ resetZoom(); return; }
      beginGesture([localPoint(e)], e.target);
      function mm(ev){ moveGesture([localPoint(ev)]); }
      function mu(){
        document.removeEventListener("mousemove", mm, false);
        document.removeEventListener("mouseup", mu, false);
        endGesture();
      }
      document.addEventListener("mousemove", mm, false);
      document.addEventListener("mouseup", mu, false);
    }, false);
  }

  // ---------------------------------------------------------------- кнопки и запуск
  function bindShell(){
    bindStage();
    var fileInput = q("deskFileInput");
    q("deskPrevBtn").addEventListener("click", function(){ gotoPage(data.cur - 1, -1); });
    q("deskNextBtn").addEventListener("click", function(){ gotoPage(data.cur + 1, 1); });
    q("deskAddPageBtn").addEventListener("click", addPage);
    q("deskAddTaskBtn").addEventListener("click", openTaskPick);
    q("deskNewTaskBtn").addEventListener("click", openNewTask);
    q("deskTaskPick").addEventListener("click", function(e){
      var n = e.target;
      if(n && n.id === "deskTaskPick"){ closeTaskPick(); return; }
      while(n && n.id !== "deskTaskPickBox"){
        if(n.getAttribute && n.getAttribute("data-task")){ var tid = n.getAttribute("data-task"); closeTaskPick(); addTaskItem(tid); return; }
        n = n.parentNode;
      }
    });
    q("deskAddImgBtn").addEventListener("click", function(){
      if(adding){ toast("Идёт добавление, подождите…", 2500); return; }
      toast("Открываю выбор файла…", 3000);
      pickWait = true;
      try{ localStorage.setItem(PICK_KEY, String(Date.now())); }catch(e){}
      try{ fileInput.click(); }catch(e){ pickWait = false; toast("Не удалось открыть выбор файла.", 5000); }
    });
    function onBack(){
      if(!pickWait) return;
      setTimeout(function(){
        if(!pickWait) return;
        pickWait = false;
        try{ localStorage.removeItem(PICK_KEY); }catch(e){}
        dlog("после выбора файла событие не пришло");
        toast("Система не передала файл (или выбор отменён).", 6000);
      }, 2500);
    }
    if(!pickBound){
      pickBound = true;
      window.addEventListener("focus", onBack);
      document.addEventListener("visibilitychange", function(){ if(document.visibilityState === "visible") onBack(); else flushNow(); });
      window.addEventListener("pagehide", flushNow);
    }
    function onPicked(){
      pickWait = false;
      try{ localStorage.removeItem(PICK_KEY); }catch(e){}
      var fl = fileInput.files;
      var arr = [];
      if(fl) for(var i = 0; i < fl.length; i++) arr.push(fl[i]);
      dlog("выбор файлов: " + arr.length);
      if(!arr.length){ return; }
      if(adding){ return; }
      toast("Выбрано файлов: " + arr.length, 40000);
      // значение поля не сбрасываем, пока файлы не обработаны: иначе системная ссылка на файл может отпуститься раньше чтения
      addFiles(arr, function(){ try{ fileInput.value = ""; }catch(e){} });
    }
    fileInput.addEventListener("change", onPicked);
    fileInput.addEventListener("input", onPicked);
    q("deskDelPageBtn").addEventListener("click", function(){
      if(armed === "page"){ disarm(); deletePage(); return; }
      var n = page().items.length;
      arm("page", "deskDelPageBtn", data.pages.length > 1 ? ("Нажмите ещё раз — страница и её проект" + (projectName(page()) ? " «" + projectName(page()) + "»" : "") + " удалятся (задачи останутся в списках)") : (n ? "Нажмите ещё раз — стол очистится" : "Это единственная страница"));
    });
    q("deskFrontBtn").addEventListener("click", function(){ if(selId) bringTo(selId, true); });
    q("deskBackBtn").addEventListener("click", function(){ if(selId) bringTo(selId, false); });
    q("deskDelItemBtn").addEventListener("click", function(){
      if(!selId) return;
      if(armed === "item"){ disarm(); deleteItem(selId); return; }
      var selDel = findItem(selId);
      arm("item", "deskDelItemBtn", (selDel && selDel.type === "card") ? "Нажмите ещё раз — карточка уберётся со стола" : (selDel && selDel.type === "task") ? "Нажмите ещё раз — карточка уйдёт со стола (в списке задач останется)" : "Нажмите ещё раз — картинка удалится");
    });
    bindMarkUi();
    bindPicker();
    if(!resizeBound){
      resizeBound = true;
      window.addEventListener("resize", function(){ if(rootEl()) relayout(); });
    }
  }

  function renderSettingsTabDesk(){
    if(!data) data = loadData();
    pickOpen = false;
    pickData = null;
    selId = null;
    selMark = null;
    gesture = null;
    armed = "";
    tool = "";
    drawOpen = false;
    paletteOpen = false;
    dlgState = null;
    try{ var sc = localStorage.getItem(COLOR_KEY); if(sc && /^#[0-9a-f]{6}$/i.test(sc)) curColor = sc; }catch(e){}
    dropDeadPages();
    pruneTasks();
    placeProjectTasks();
    ensureProjects(false);
    Z.z = 1; Z.tx = 0; Z.ty = 0;
    viewHold = true;
    if(!renderShell()){ viewHold = false; return; }
    renderPage(0);
    if(restoreView(page().id)) applyZoom(true); // масштаб и положение, на которых стол оставили на этом устройстве
    viewHold = false;
    if(syncApi){
      try{ if(syncApi.pull) syncApi.pull(); }catch(e){}            // свежая раскладка с других устройств
      try{ if(syncApi.syncImages) syncApi.syncImages(); }catch(e){} // и картинки (реестр файлов)
    }
    syncDrawUi();
    startSizeWatch();
    startPullWatch();
    try{
      var pk = parseInt(localStorage.getItem(PICK_KEY) || "0", 10);
      if(pk){
        localStorage.removeItem(PICK_KEY);
        if(Date.now() - pk < 600000){
          dlog("страница перезапущена во время выбора файла");
          toast("Приложение перезапустилось, пока был открыт выбор файла.", 9000);
        }
      }
    }catch(e){}
    // размеры стола известны только после раскладки окна — подгоняем картинки ещё раз
    setTimeout(function(){ if(rootEl()) relayout(); }, 60);
    // нетронутой стартовой странице проект заводим не сразу: за это время с другого устройства могут прийти настоящие страницы (они её заменят)
    setTimeout(function(){ if(data && ensureProjects(true) && rootEl()) updateBar(); }, 2500);
  }

  return {
    renderSettingsTabDesk: renderSettingsTabDesk,
    tasksChanged: tasksChanged, // my.js: задачи изменились (выполнены/удалены) — убрать их карточки со стола, перерисовать изменившиеся
    relayoutTasks: relayoutTasks, // my.js: общий вид карточек задач изменился (размер шрифта/значков) — пересчитать размеры карточек на столе
    refreshTask: refreshTask,   // my.js: у задачи изменился статус агента/время/приоритет — перерисовать её карточку
    pageTaskIds: pageTaskIds,   // my.js: задачи, лежащие карточками на странице проекта
    applyRemote: applyRemote,   // my.js: записи раскладки, пришедшие с других устройств
    resyncAll: resyncAll,       // my.js: сменилась область синхронизации — отправить раскладку заново
    projectInfo: projectInfo,   // my.js: «проект — страница стола?» → { n, total, tasks } (подпись, красная подсветка, предупреждение при удалении)
    imageAdapter: imageAdapter  // my.js: registerFileRegistryAdapter("desk", …)
  };
};
