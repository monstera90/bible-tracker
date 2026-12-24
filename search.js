/* ===========================================================================
   search.js
   Версия: 5.3 (25.12) — на большом экране (сетка в 3–4 колонки: Windows, планшет) в каждом блоке в свёрнутом виде видно два ряда результатов, а не один. На телефоне — как прежде. Откат: search.js 5.2.
   Версия: 5.2 (06.12) — в единую выдачу добавлен блок «Книги» (между «Заметками» и «PDF», на том же экране): ищет по названию и по тексту книг fb2/epub из «Мои книги» (PDF-книги — только по названию). Правила совпадения, ранжирование и вид карточек — как у заметок и PDF. Текст книг индексируется в фоне при первом поиске (my.js, deps.booksIndex; прогресс — строка в блоке). Нажатие на результат открывает книгу на найденном месте (deps.openBook). Откат: search.js 5.1 + my.js 171.5.
   Версия: 5.1 (02.12) — при входе на вкладку «Поиск» поле ввода получает фокус сам: клавиатура открывается, курсор стоит в поле. При возврате на вкладку с готовой выдачей (назад из заметки или PDF) фокуса по-прежнему нет. Откат: search.js 5.0.
   Версия: 5.0 (30.11) — ЕДИНЫЙ ПОИСК. Один запрос ищет сразу по задачам, заметкам и PDF; выдача — три
   отдельных блока («Задачи», «Заметки», «PDF»), у каждого шапка со счётчиком. Кнопок выбора режима внизу
   больше нет (осталась только «обновить PDF»; смена папки — ссылка «папка» в шапке блока PDF). Чтобы
   выдача помещалась на одном экране или чуть больше: в каждом блоке по умолчанию видны только самые
   релевантные результаты (по 3, свободные места пустых блоков отдаются соседним), у заметок и PDF — один
   самый показательный фрагмент (где слова запроса ближе всего друг к другу), «Показать ещё N» разворачивает
   блок (до 40). Порядок внутри блока — по важности (scoreMatch): слово в названии, число и точность
   вхождений, близость слов, плотность. Поиск живой: через 300 мс после последнего символа, Enter — сразу.
   Отдельный блок «совпадение по названию» убран — совпадение в названии теперь поднимает результат
   наверх и подсвечивается в заголовке карточки (заметка/PDF, где слово есть только в названии, тоже
   показываются). Правила совпадения слова (начало слова, несколько слов через И) и просмотр PDF не менялись.
   Откат: search.js 4.2 + components.css без блока «Поиск, единая выдача».
   (Ниже — история версий; описание «двух независимых режимов» и кнопок выбора режима устарело с 5.0.)
   Версия: 4.2 (21.11) — в строке результата по задачам нет кнопок «крестик/карандаш/галочка»: правка, «выполнено» и удаление — жестами на строке (тап, два тапа, долгое нажатие; их вешает bindTaskRowActions из my.js). Строка получает признак `data-editable`. Откат: search.js 4.1.
   Версия: 4.1 (13.11)
   Версия: 2.5 (19.09) — в строке результата по задачам добавлена пиктограмма-часы
   «напоминание» (крайняя справа, правее кружка приоритета; ТЗ пользователя от
   19.09). Разметку даёт деп getReminderBtnHtml (taskReminderBtnHtml из my.js),
   логику — bindTaskRowActions. Чемодана и «копировать» в этой строке, как и
   раньше, нет.
   Версия: 2.4 (19.09) — в строке результата по задачам добавлен крестик «удалить задачу»
   (слева от карандаша; логику и подтверждение даёт bindTaskRowActions из my.js, деп getCrossIcon).
   Версия: 2.3 (19.09) — кнопка режима чтения на вкладке "Поиск" (ТЗ пользователя
   от 19.09): крайняя слева в нижнем ряду, левее "Поиск по задачам"/"Поиск по
   заметкам" (их позиции не сдвинулись). Тот же переключатель и та же иконка
   (.reading-mode-btn), что в редакторе заметок/ридере книг — приходят деп-ами
   toggleReadingMode/applyReadingModeVisual из my.js.
   Версия: 2.2 (15.09)
   Вкладка "Поиск" (третья боковая вкладка второго набора,
   settingsTabSet2Btn3 / "set2s_3") — ТЗ пользователя от 08.09. Раньше была
   заглушкой (renderSettingsTabSet2Stub в my.js) — ЭТО БОЛЬШЕ НЕ ЗАГЛУШКА.
   Вынесена в отдельный файл по тому же образцу, что и Workbooks/JwlMerge/
   EpubSplit/ImgResize/MdEditor (см. my.js).

   Два независимых режима поиска, переключаются кнопками внизу экрана
   (см. renderSettingsTabSearch ниже): "Поиск по задачам" и "Поиск по
   заметкам". Каждый режим ищет только в своей области и выдаёт свой формат
   результатов — они никогда не смешиваются в одном списке.

   Третий режим — «PDF» (кнопка с листком и надписью pdf): поиск по тексту PDF-файлов из папки, которую человек указал
   при первом нажатии. Тексты разбирает и хранит pdfindex.js (window.PdfIndex, deps.pdfIndex); правила совпадения слов,
   вид карточек и фрагментов — те же, что у заметок. Кнопка рядом («обновить PDF») сверяет папку с индексом: разбирает
   новые и изменённые файлы, убирает пропавшие. Нажатие на результат открывает экран просмотра: текст PDF с подсветкой найденных слов (`openPdfViewer`; deps.openPdf, если передан, главнее).

   Правило совпадения слова (общее для обоих режимов): слово документа
   подходит под искомое слово запроса, если оно НАЧИНАЕТСЯ с него (без
   учёта регистра) — например, "заметк" находит и "заметка", и "заметки",
   а "заметка" находит только "заметка" (не находит "заметки", т.к. это не
   префикс). Несколько слов через пробел — соединяются через И (должны
   встретиться оба, в любом месте документа, не обязательно рядом).

   Для заметок, где найдено 2+ вхождений (два и более разных слова запроса,
   или одно слово, но в разных местах текста) — показываются ДВА примера-
   фрагмента вместо одного: первый — самое раннее вхождение по тексту,
   второй — вхождение, максимально удалённое от первого (по расстоянию в
   символах). Это самый простой способ гарантированно взять примеры из
   разных, а не соседних мест документа — при двух разных словах запроса
   это к тому же почти всегда естественно разводит примеры по разным
   словам, без специального кода под этот случай.
   =========================================================================== */

window.initSearchModule = function(deps){
  "use strict";
  var escapeHtml = deps.escapeHtml;
  var switchSettingsTab = deps.switchSettingsTab;
  // "Поиск по заметкам" — из mdeditor.js (openNoteByIdExternally/
  // getSearchableNotes, см. деп-контракт ниже); заметки могут быть ещё не
  // готовы (нет синхронизации) — тогда getSearchableNotes() просто вернёт
  // [].
  var openNoteByIdExternally = deps.openNoteByIdExternally;
  var getSearchableNotes = deps.getSearchableNotes;
  var pdfIndex = deps.pdfIndex || window.PdfIndex || null;
  var booksIndex = deps.booksIndex || null;      // список книг и индекс их текста (my.js)
  var openBook = deps.openBook || function(){};  // (hash, {ch, blk}|null) — открыть книгу из результата поиска
  var openPdf = deps.openPdf || function(id, words){ openPdfViewer(id, words); }; // (id, queryWords) — открыть PDF из результата поиска
  // "Поиск по задачам" — из my.js. getSearchableTasks уже исключает архив
  // (выполненные задачи) — так попросили, архив в поиске не участвует.
  var getSearchableTasks = deps.getSearchableTasks;
  var renderTaskRowEdit = deps.renderTaskRowEdit;
  var bindTaskRowActions = deps.bindTaskRowActions;
  // общая задача при роли «только чтение» (my.js, isTaskReadOnly): в её строке нет кнопок
  // удаления/правки/архива/переноса — как на вкладке «Общие задачи»
  var isTaskReadOnly = deps.isTaskReadOnly;
  var fitTaskActions = deps.fitTaskActions;
  // иконки-пиктограммы приходят геттерами (не голыми строками) — PENCIL_
  // ICON_SVG в my.js объявлен ПОСЛЕ создания модулей типа MdEditor/Search
  // (var, а не function — не поднимается), геттер читает её уже готовой
  // на момент реального рендера строки, а не в момент создания модуля.
  var getPencilIcon = deps.getPencilIcon || function(){ return ""; };
  var getCheckIcon = deps.getCheckIcon || function(){ return ""; };
  var getMoveIcon = deps.getMoveIcon || function(){ return ""; };
  var getNextIcon = deps.getNextIcon || function(){ return ""; };
  var getCrossIcon = deps.getCrossIcon || function(){ return ""; };
  var getReminderBtnHtml = deps.getReminderBtnHtml || function(){ return ""; };
  // Кнопка режима чтения (ТЗ пользователя от 19.09) — та же единая точка
  // переключения, что у заметок/книг/задач в my.js. Иконку и title кнопке
  // ставит applyReadingModeVisual (кнопка рендерится пустой, узнаётся по
  // классу .reading-mode-btn).
  var toggleReadingMode = deps.toggleReadingMode || function(){};
  var applyReadingModeVisual = deps.applyReadingModeVisual || function(){};

  // ---------------------------------------------------------------------
  // Алгоритм совпадения — см. пояснение в шапке файла. WORD_TOKEN_RE —
  // тот же список "буквенно-цифровых" символов (латиница/кириллица/цифры),
  // что и в поиске "==выделения=="/ссылок в mdeditor.js, но здесь свой
  // независимый экземпляр — простоты ради, дублировать общий модуль между
  // двумя файлами ради десяти строк регэкспа не стали (тот же принцип, что
  // у epubsplit.js/jwlmerge.js со своими копиями ZIP-ридера, см. карту
  // проекта).
  // ---------------------------------------------------------------------
  var WORD_TOKEN_RE = /[a-zA-Zа-яёА-ЯЁ0-9]+/g;

  function tokenize(text){
    var out = [];
    if(!text) return out;
    WORD_TOKEN_RE.lastIndex = 0;
    var m;
    while((m = WORD_TOKEN_RE.exec(text))){
      out.push({ text: m[0], from: m.index, to: m.index + m[0].length });
    }
    return out;
  }

  function splitQueryWords(raw){
    return (raw || "").toLowerCase().split(/\s+/).map(function(w){ return w.trim(); }).filter(Boolean);
  }

  // occurrences: одна запись на каждое слово документа, подошедшее под
  // ЛЮБОЕ из слов запроса (qIndex — под какое именно, для покрытия ниже)
  function findOccurrences(tokens, queryWords){
    var occ = [];
    tokens.forEach(function(tok){
      var lower = tok.text.toLowerCase();
      for(var i = 0; i < queryWords.length; i++){
        if(lower.indexOf(queryWords[i]) === 0){
          occ.push({ from: tok.from, to: tok.to, text: tok.text, qIndex: i });
          break;
        }
      }
    });
    return occ;
  }

  // документ подходит, только если КАЖДОЕ слово запроса встретилось хотя
  // бы один раз (И, а не ИЛИ) — см. ТЗ ("чтобы оба были в документе")
  function coversAllQueryWords(occurrences, queryWordCount){
    var seen = {};
    occurrences.forEach(function(o){ seen[o.qIndex] = true; });
    for(var i = 0; i < queryWordCount; i++){
      if(!seen[i]) return false;
    }
    return true;
  }

  // см. пояснение алгоритма в шапке файла

  // ---------------------------------------------------------------------
  // 5.0: общие помощники для единой выдачи (ранжирование и компактные фрагменты)
  // ---------------------------------------------------------------------
  // Самое короткое окно в тексте, где встретились ВСЕ слова запроса (occ — по возрастанию from).
  function minSpan(occ, n){
    var counts = [], have = 0, l = 0, best = null, i;
    for(i = 0; i < n; i++) counts[i] = 0;
    for(var r = 0; r < occ.length; r++){
      if(counts[occ[r].qIndex]++ === 0) have++;
      while(have === n){
        var span = occ[r].to - occ[l].from;
        if(!best || span < best.span) best = { span: span, l: l, r: r };
        if(--counts[occ[l].qIndex] === 0) have--;
        l++;
      }
    }
    return best;
  }

  // Оценка важности совпадения (чем больше, тем выше в блоке). Складывается из: совпадение слова в названии,
  // число вхождений, точные слова (а не только начала), близость слов друг к другу, ранние вхождения и
  // «плотность» (короткий текст с совпадением важнее одной строки в огромном файле).
  function scoreMatch(occ, queryWords, title, textLen){
    var n = queryWords.length, s = 0, exact = 0, i;
    var lim = Math.min(occ.length, 300);
    for(i = 0; i < lim; i++){
      if(occ[i].text.toLowerCase() === queryWords[occ[i].qIndex]) exact++;
    }
    s += Math.min(occ.length, 10) * 2 + Math.min(exact, 10) * 3;
    if(n > 1 && occ.length){
      var b = minSpan(occ, n);
      if(b) s += b.span <= 60 ? 24 : (b.span <= 200 ? 12 : (b.span <= 800 ? 5 : 0));
    }
    if(occ.length && occ[0].from < 300) s += 4;
    if(title && titleMatchesQuery(title, queryWords)) s += 60;
    if(occ.length) s += Math.min(10, occ.length * 1000 / Math.max(textLen || 1, 1));
    return s;
  }

  function tokenIndexAt(tokens, from){
    var lo = 0, hi = tokens.length - 1;
    while(lo <= hi){
      var mid = (lo + hi) >> 1;
      if(tokens[mid].from < from) lo = mid + 1;
      else if(tokens[mid].from > from) hi = mid - 1;
      else return mid;
    }
    return Math.min(Math.max(lo, 0), tokens.length - 1);
  }

  function lowerBoundOcc(occ, from){
    var lo = 0, hi = occ.length;
    while(lo < hi){
      var mid = (lo + hi) >> 1;
      if(occ[mid].from < from) lo = mid + 1; else hi = mid;
    }
    return lo;
  }

  // Окно из токенов a..b (включительно); подсвечиваются ВСЕ найденные слова, попавшие в окно.
  function windowHtml(text, tokens, occ, a, b){
    var from = tokens[a].from, to = tokens[b].to;
    var clean = function(s){ return s.replace(/\s+/g, " "); };
    var html = "", last = from;
    for(var k = lowerBoundOcc(occ, from); k < occ.length && occ[k].from < to; k++){
      html += escapeHtml(clean(text.slice(last, occ[k].from))) +
        '<mark class="search-highlight-mark">' + escapeHtml(text.slice(occ[k].from, occ[k].to)) + '</mark>';
      last = occ[k].to;
    }
    html += escapeHtml(clean(text.slice(last, to)));
    return (from > 0 ? "…" : "") + html + (to < text.length ? "…" : "");
  }

  // ОДИН самый показательный фрагмент: где слова запроса стоят ближе всего друг к другу (для одного слова — первое
  // точное совпадение, иначе первое вхождение). Если слова далеко — два коротких куска, склеенных многоточием.
  function bestFragmentHtml(text, tokens, occ, queryWords){
    if(!occ.length || !tokens.length) return "";
    var n = queryWords.length, last = tokens.length - 1, idx;
    if(n > 1){
      var best = minSpan(occ, n);
      if(best){
        var a = tokenIndexAt(tokens, occ[best.l].from);
        var b = tokenIndexAt(tokens, occ[best.r].from);
        if(b - a <= 14) return windowHtml(text, tokens, occ, Math.max(0, a - 3), Math.min(last, b + 3));
        return windowHtml(text, tokens, occ, Math.max(0, a - 3), Math.min(last, a + 3)) + " " +
               windowHtml(text, tokens, occ, Math.max(0, b - 3), Math.min(last, b + 3));
      }
    }
    var pick = occ[0];
    for(var i = 0; i < occ.length && i < 200; i++){
      if(occ[i].text.toLowerCase() === queryWords[occ[i].qIndex]){ pick = occ[i]; break; }
    }
    idx = tokenIndexAt(tokens, pick.from);
    return windowHtml(text, tokens, occ, Math.max(0, idx - 4), Math.min(last, idx + 4));
  }

  function sortByScore(list){
    list.sort(function(x, y){
      if(y.score !== x.score) return y.score - x.score;
      var a = String(x.name || "").toLowerCase(), b = String(y.name || "").toLowerCase();
      return a < b ? -1 : (a > b ? 1 : 0);
    });
    return list;
  }

  // ---------------------------------------------------------------------
  // Состояние единой выдачи
  // ---------------------------------------------------------------------
  var BASE_LIMIT = 3;      // сколько результатов видно в каждом блоке в свёрнутом виде (узкий экран)
  var WIDE_ROWS = 2;       // сколько рядов видно в каждом блоке в свёрнутом виде на широком экране (сетка)
  var EXPANDED_CAP = 40;   // потолок в развёрнутом блоке
  var KINDS = ["tasks", "notes", "books", "pdf"];
  var KIND_TITLE = { tasks: "Задачи", notes: "Заметки", books: "Книги", pdf: "PDF" };
  var state = {
    tasks: { items: [], total: 0, msg: "", busy: false },
    notes: { items: [], total: 0, msg: "", busy: false },
    books: { items: [], total: 0, msg: "", busy: false, note: "" },
    pdf:   { items: [], total: 0, msg: "", busy: false, folderSet: null }
  };
  var expanded = { tasks: false, notes: false, books: false, pdf: false };
  var curWords = [];       // слова текущего запроса
  var lastWordsKey = "";   // чтобы сворачивать блоки только при НОВОМ запросе
  var lastQuery = "";      // последний запрос — переживает пересоздание вкладки (возврат из заметки/PDF)
  var pdfSearchSeq = 0;
  var bookSearchSeq = 0;
  var bookFailed = [];     // книги, текст которых не удалось разобрать (только название ищется)
  var pdfProgress = null;
  var pdfNote = "";
  var lastReport = null;   // итог последней сверки PDF (список не попавших в поиск) — показывается, пока запроса нет

  function kindIcon(kind){
    return kind === "tasks" ? SEARCH_TASKS_ICON_SVG : (kind === "notes" ? SEARCH_NOTES_ICON_SVG : (kind === "books" ? SEARCH_BOOKS_ICON_SVG : SEARCH_PDF_ICON_SVG));
  }

  // Свёрнутый размер блока: на телефоне BASE_LIMIT результатов, на широком экране — WIDE_ROWS полных рядов сетки
  function baseLimit(){
    var cols = gridColumns();
    return cols > 1 ? cols * WIDE_ROWS : BASE_LIMIT;
  }

  // Сколько результатов показать в каждом блоке. На широком экране — по два ряда в каждой категории. На телефоне
  // у каждого BASE_LIMIT, а места пустых/коротких блоков отдаются тем, где результатов больше, — экран заполняется
  // самым релевантным, а не пустотой.
  function blockLimits(){
    var lim = {}, spare = 0, want = [], base = baseLimit();
    var share = gridColumns() === 1; // в сетке у каждой категории свои два ряда, места соседям не отдаются
    KINDS.forEach(function(k){
      var st = state[k], cnt = st.items.length;
      if(expanded[k]){ lim[k] = Math.min(cnt, EXPANDED_CAP); return; }
      if(st.busy && !cnt){ lim[k] = 0; return; } // ещё ищется — места не отдаём, чтобы экран не прыгал
      if(cnt <= base){ lim[k] = cnt; spare += base - cnt; }
      else { lim[k] = base; want.push(k); }
    });
    var moved = share;
    while(spare > 0 && want.length && moved){
      moved = false;
      want.forEach(function(k){
        if(spare > 0 && lim[k] < Math.min(state[k].items.length, EXPANDED_CAP)){ lim[k]++; spare--; moved = true; }
      });
    }
    return lim;
  }

  // Число колонок выдачи — те же пороги, что у .search-tasks-grid / .search-cards-grid в components.css
  function gridColumns(){
    var w = window.innerWidth;
    if(w >= 1100 || (w >= 1000 && document.documentElement.classList.contains("lt-win"))) return 4;
    return w >= 700 ? 3 : 1;
  }

  function paintBlock(kind, limits){
    var el = document.getElementById("searchBlock_" + kind);
    if(!el) return;
    var st = state[kind];
    limits = limits || blockLimits();
    var lim = limits[kind];
    var shown = st.items.slice(0, lim);
    var count = (st.busy && !st.items.length) ? "…" : String(st.total);
    var folderLink = "";
    if(kind === "pdf" && pdfIndex && !pdfIndex.reason()){
      folderLink = '<button type="button" class="search-pdf-link search-block-link" data-act="pdf-folder">' +
        (st.folderSet === false ? "выбрать папку" : "папка") + '</button>';
    }
    var html = '<div class="search-block-head">' +
      '<span class="search-block-icon">' + kindIcon(kind) + '</span>' +
      '<span class="search-block-title">' + KIND_TITLE[kind] + '</span>' +
      '<span class="search-block-count">' + count + '</span>' + folderLink + '</div>';
    var empty = false;
    if(st.msg){
      html += '<div class="search-block-msg">' + escapeHtml(st.msg) + '</div>';
      empty = true;
    } else if(st.busy && !st.items.length){
      html += '<div class="search-block-msg">Ищу…</div>';
      empty = true;
    } else if(!st.items.length){
      html += '<div class="search-block-msg">' + escapeHtml(kind === "books" && st.note ? "Ничего не найдено. " + st.note : "Ничего не найдено.") + '</div>';
      empty = true;
    } else if(kind === "tasks"){
      html += '<div class="task-grid-list search-tasks-grid">' + shown.map(function(m){
        return '<div class="task-row" data-id="' + escapeHtml(String(m.id)) + '"><div class="task-body" data-id="' + escapeHtml(String(m.id)) + '"></div></div>';
      }).join("") + '</div>';
    } else {
      html += '<div class="search-cards-grid">' + shown.map(function(r){
        return '<div class="search-result-card" data-kind="' + kind + '" data-id="' + escapeHtml(String(r.id)) + '">' +
          '<div class="search-result-title">' + highlightTitleMatches(r.name || "", curWords) + '</div>' +
          (r.frag ? '<div class="search-result-fragment">' + r.frag + '</div>' : '') +
          '</div>';
      }).join("") + '</div>';
    }
    if(!empty && kind === "books" && st.note){
      html += '<div class="search-block-msg">' + escapeHtml(st.note) + '</div>';
    }
    if(!empty){
      if(!expanded[kind] && st.items.length > lim){
        html += '<button type="button" class="search-block-more" data-act="more" data-kind="' + kind + '">Показать ещё ' +
          (Math.min(st.items.length, EXPANDED_CAP) - lim) + '</button>';
      } else if(expanded[kind] && st.items.length > baseLimit()){
        html += '<button type="button" class="search-block-more" data-act="less" data-kind="' + kind + '">Свернуть</button>';
      }
      if(expanded[kind] && st.total > EXPANDED_CAP){
        html += '<div class="search-block-msg">Показаны первые ' + EXPANDED_CAP + ' из ' + st.total + ' — уточните запрос.</div>';
      }
    }
    el.className = "search-block" + (empty ? " is-empty" : "");
    el.innerHTML = html;
    if(kind === "tasks" && !empty){
      shown.forEach(function(m){ renderSearchTaskRow(m.id, m.occ); });
    }
  }

  function paintAll(){
    var limits = blockLimits();
    KINDS.forEach(function(k){ paintBlock(k, limits); });
  }

  // Подсказка/итог сверки — вместо блоков, пока запрос пуст
  function pdfProgressText(){
    var p = pdfProgress;
    if(!p) return "";
    if(p.phase === "parse"){
      return "Читаю PDF: " + p.index + " из " + p.total + " — " + p.name +
        (p.pages ? " (стр. " + p.page + " из " + p.pages + ")" : "");
    }
    return "Проверяю папку…";
  }

  function paintHint(){
    var hint = document.getElementById("searchHint");
    var blocks = document.getElementById("searchBlocks");
    if(!hint || !blocks) return;
    var noQuery = !curWords.length;
    hint.hidden = !noQuery;
    blocks.hidden = noQuery;
    if(!noQuery) return;
    var txt = pdfProgress ? pdfProgressText()
      : ((pdfNote ? pdfNote + " " : "") + "Введите слово — поиск идёт сразу по задачам, заметкам, книгам и PDF.");
    hint.innerHTML = '<div class="search-empty">' + escapeHtml(txt) + '</div>' + (pdfProgress ? "" : pdfFailedHtml(lastReport));
  }

  // ---------------------------------------------------------------------
  // Три поиска
  // ---------------------------------------------------------------------
  function runTasks(){
    var st = state.tasks;
    var tasks = getSearchableTasks ? getSearchableTasks() : [];
    var found = [];
    tasks.forEach(function(t){
      var text = t.c.text || "";
      var occ = findOccurrences(tokenize(text), curWords);
      if(!coversAllQueryWords(occ, curWords.length)) return;
      var score = scoreMatch(occ, curWords, "", text.length) + (text.length <= 80 ? 4 : 0);
      found.push({ id: t.id, occ: occ, score: score, name: text });
    });
    sortByScore(found);
    st.total = found.length;
    st.items = found.slice(0, EXPANDED_CAP);
    st.msg = "";
    st.busy = false;
  }

  function runNotes(){
    var st = state.notes;
    var notes = getSearchableNotes ? getSearchableNotes() : [];
    var found = [];
    notes.forEach(function(rec){
      var text = rec.text || "", name = rec.name || "";
      var titleOk = titleMatchesQuery(name, curWords);
      if(!titleOk){
        var lower = text.toLowerCase();
        for(var i = 0; i < curWords.length; i++){ if(lower.indexOf(curWords[i]) === -1) return; }
      }
      var tokens = tokenize(text);
      var occ = findOccurrences(tokens, curWords);
      var bodyOk = coversAllQueryWords(occ, curWords.length);
      if(!bodyOk && !titleOk) return;
      found.push({
        id: rec.id, name: name,
        frag: bodyOk ? bestFragmentHtml(text, tokens, occ, curWords) : "",
        score: scoreMatch(bodyOk ? occ : [], curWords, name, text.length)
      });
    });
    sortByScore(found);
    st.total = found.length;
    st.items = found.slice(0, EXPANDED_CAP);
    st.msg = "";
    st.busy = false;
  }

  // Книги: название и текст книг fb2/epub из «Мои книги». Индекс текста строит my.js (booksIndex.sync); пока он не готов, книги
  // без индекса находятся только по названию, а в блоке идёт строка прогресса. PDF-книги ищутся только по названию.
  function bookNote(missing){
    var parts = [];
    if(booksIndex && booksIndex.isSyncing()) parts.push(bookSyncText || "Индексирую книги…");
    else if(missing > 0) parts.push("Текст " + missing + " книг ещё не проиндексирован.");
    if(bookFailed.length && !(booksIndex && booksIndex.isSyncing())){
      parts.push("Текст не прочитан: " + bookFailed.slice(0, 3).map(function(f){ return f.name; }).join(", ") + (bookFailed.length > 3 ? " и ещё " + (bookFailed.length - 3) : "") + ".");
    }
    return parts.join(" ");
  }
  var bookSyncText = "";
  function startBookSync(){
    if(!booksIndex || booksIndex.isSyncing()) return;
    bookSyncText = "Индексирую книги…";
    state.books.note = bookSyncText;
    booksIndex.sync({ onProgress: function(p){
      bookSyncText = "Индексирую книги: " + p.index + " из " + p.total + " — " + p.name;
      state.books.note = bookSyncText;
      if(curWords.length) paintBlock("books");
    } }).then(function(r){
      bookSyncText = "";
      bookFailed = (r && r.failed) || [];
      state.books.note = bookNote(0);
      if(curWords.length) runBooks(); else paintHint();
    }, function(){
      bookSyncText = "";
      state.books.note = "Не удалось проиндексировать книги.";
      if(curWords.length) paintBlock("books");
    });
  }

  function bestOccFrom(occ, words){
    var n = words.length;
    if(n > 1){ var b = minSpan(occ, n); if(b) return occ[b.l].from; }
    var pick = occ[0];
    for(var i = 0; i < occ.length && i < 200; i++){
      if(occ[i].text.toLowerCase() === words[occ[i].qIndex]){ pick = occ[i]; break; }
    }
    return pick.from;
  }
  // позиция {ch, blk} абзаца, в котором лежит символ с номером from (po — тройки [глава, блок, смещение])
  function bookPosAt(po, from){
    if(!po || po.length < 3) return null;
    var lo = 0, hi = po.length / 3 - 1, ans = 0;
    while(lo <= hi){
      var mid = (lo + hi) >> 1;
      if(po[mid * 3 + 2] <= from){ ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return { ch: po[ans * 3], blk: po[ans * 3 + 1] };
  }

  function runBooks(){
    var seq = ++bookSearchSeq, words = curWords, st = state.books;
    var done = function(items, total, msg, missing){
      if(seq !== bookSearchSeq) return;
      st.items = items || []; st.total = total || 0; st.msg = msg || ""; st.busy = false;
      st.note = bookNote(missing || 0);
      paintAll();
    };
    if(!booksIndex){ done(null, 0, "Поиск по книгам недоступен."); return; }
    st.busy = true; st.msg = "";
    paintAll();
    booksIndex.list().then(function(list){
      if(seq !== bookSearchSeq) return null;
      if(!list.length){ done(null, 0, "В «Мои книги» пока нет книг."); return null; }
      var found = [];
      return booksIndex.eachText(list, function(entry, rec){
        if(seq !== bookSearchSeq) return false;
        var name = entry.title, titleOk = titleMatchesQuery(name, words);
        var text = rec ? rec.text : "", lower = text.toLowerCase();
        var all = !!text;
        for(var i = 0; all && i < words.length; i++){ if(lower.indexOf(words[i]) === -1) all = false; }
        var tokens = null, occ = [], bodyOk = false;
        if(all){
          tokens = tokenize(text);
          occ = findOccurrences(tokens, words);
          bodyOk = coversAllQueryWords(occ, words.length);
        }
        if(!bodyOk && !titleOk) return true;
        found.push({
          id: entry.id, name: name,
          frag: bodyOk ? bestFragmentHtml(text, tokens, occ, words) : "",
          pos: bodyOk ? bookPosAt(rec.po, bestOccFrom(occ, words)) : null,
          score: scoreMatch(bodyOk ? occ : [], words, name, text.length)
        });
        return true;
      }).then(function(missing){
        if(seq !== bookSearchSeq) return;
        sortByScore(found);
        done(found.slice(0, EXPANDED_CAP), found.length, "", missing);
        if(missing > 0 && !booksIndex.isSyncing()) startBookSync();
      });
    }).then(null, function(e){
      done(null, 0, "Не удалось выполнить поиск по книгам: " + ((e && e.message) ? e.message : e));
    });
  }

  function runPdf(){
    var seq = ++pdfSearchSeq, words = curWords, st = state.pdf;
    var done = function(items, total, msg){
      if(seq !== pdfSearchSeq) return;
      st.items = items || []; st.total = total || 0; st.msg = msg || ""; st.busy = false;
      paintAll();
    };
    if(!pdfIndex){ done(null, 0, "Поиск по PDF недоступен: не загружен модуль индекса."); return; }
    var why = pdfIndex.reason();
    if(why){ done(null, 0, why); return; }
    if(pdfIndex.isSyncing()){ done(null, 0, pdfProgressText() || "Идёт обновление PDF…"); return; }
    st.busy = true; st.msg = "";
    paintAll();
    pdfIndex.getFolder().then(function(f){
      if(seq !== pdfSearchSeq) return null;
      st.folderSet = !!f.set;
      if(!f.set){ done(null, 0, "Папка с PDF не выбрана."); return null; }
      return pdfIndex.loadMeta().then(function(meta){
        if(seq !== pdfSearchSeq) return null;
        var withText = meta.filter(function(m){ return !m.err; });
        if(!withText.length){
          done(null, 0, meta.length ? "В найденных PDF нет текста, который можно искать." : "Индекс PDF пуст. Нажмите кнопку «обновить PDF» (листок со стрелкой).");
          return null;
        }
        var byId = {}, seen = {}, found = [];
        meta.forEach(function(m){ byId[m.id] = m; });
        return pdfIndex.eachText(function(rec){
          if(seq !== pdfSearchSeq) return false;
          var m = byId[rec.id], name = m ? pdfTitleOf(m) : rec.id;
          var text = rec.text || "", lower = text.toLowerCase();
          var titleOk = titleMatchesQuery(name, words);
          var all = true;
          for(var i = 0; i < words.length; i++){ if(lower.indexOf(words[i]) === -1){ all = false; break; } }
          var tokens = null, occ = [], bodyOk = false;
          if(all){
            tokens = tokenize(text);
            occ = findOccurrences(tokens, words);
            bodyOk = coversAllQueryWords(occ, words.length);
          }
          if(!bodyOk && !titleOk) return true;
          seen[rec.id] = 1;
          found.push({
            id: rec.id, name: name,
            frag: bodyOk ? bestFragmentHtml(text, tokens, occ, words) : "",
            score: scoreMatch(bodyOk ? occ : [], words, name, text.length)
          });
          return true;
        }).then(function(){
          if(seq !== pdfSearchSeq) return;
          // файл без извлечённого текста, но с подходящим названием — тоже показываем (как прежний блок «по названию»)
          meta.forEach(function(m){
            if(!seen[m.id] && titleMatchesQuery(pdfTitleOf(m), words)){
              found.push({ id: m.id, name: pdfTitleOf(m), frag: "", score: 60 });
            }
          });
          sortByScore(found);
          done(found.slice(0, EXPANDED_CAP), found.length, "");
        });
      });
    }).then(null, function(e){
      done(null, 0, "Не удалось выполнить поиск по PDF: " + ((e && e.message) ? e.message : e));
    });
  }

  // Общая точка: один запрос — три поиска сразу
  function runAll(raw, keepExpanded){
    lastQuery = raw;
    curWords = splitQueryWords(raw);
    var key = curWords.join(" ");
    if(!keepExpanded && key !== lastWordsKey){ expanded = { tasks: false, notes: false, books: false, pdf: false }; }
    lastWordsKey = key;
    if(!curWords.length){
      pdfSearchSeq++; // отбрасываем ответ незаконченного PDF-поиска
      bookSearchSeq++; // и книжного
      KINDS.forEach(function(k){ state[k].items = []; state[k].total = 0; state[k].msg = ""; state[k].busy = false; });
      paintHint();
      return;
    }
    runTasks();
    runNotes();
    paintHint();
    runBooks();
    runPdf();       // сам перерисует все блоки (сразу — «Ищу…», потом итог)
  }

  // ---------------------------------------------------------------------
  // Экран вкладки
  // ---------------------------------------------------------------------
  function renderSettingsTabSearch(){
    var container = document.getElementById("settingsTabContent");
    if(!container) return;
    container.innerHTML =
      '<div class="mdeditor-tab">' +
        '<h3 class="common-tab-title search-tab-title">Поиск</h3>' +
        '<div class="search-input-row">' +
          '<input type="text" class="search-input" id="searchQueryInput" placeholder="Слово или несколько слов…" enterkeyhint="search">' +
        '</div>' +
      '</div>' +
      '<div class="mdeditor-tab settings-content-bottom">' +
        '<div class="search-results search-results-blocks" id="searchResultsWrap">' +
          '<div id="searchHint"></div>' +
          '<div id="searchBlocks" hidden>' +
            '<div class="search-block" id="searchBlock_tasks"></div>' +
            '<div class="search-block" id="searchBlock_notes"></div>' +
            '<div class="search-block" id="searchBlock_books"></div>' +
            '<div class="search-block" id="searchBlock_pdf"></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="mdeditor-fab-row">' +
        '<button type="button" class="mdeditor-fab-btn" id="searchPdfSyncBtn" title="Обновить PDF: найти новые файлы и разобрать их текст">' + SEARCH_PDF_SYNC_ICON_SVG + '</button>' +
      '</div>';

    var input = document.getElementById("searchQueryInput");
    var blocks = document.getElementById("searchBlocks");
    var syncBtn = document.getElementById("searchPdfSyncBtn");
    applyReadingModeVisual();

    // ----- PDF: папка и сверка -----
    function startPdfSync(){
      if(!pdfIndex) return;
      pdfNote = "";
      lastReport = null;
      pdfProgress = { phase: "scan" };
      renderPdfProgress();
      // даём экрану прорисовать «Проверяю папку…» до обхода папки (мост считает синхронно)
      setTimeout(function(){
        pdfIndex.sync({ onProgress: function(p){ pdfProgress = p; renderPdfProgress(); } }).then(function(r){
          pdfProgress = null;
          pdfNote = pdfSummaryText(r);
          lastReport = r;
          if(curWords.length) runPdf();
          paintHint();
        }, function(e){
          pdfProgress = null;
          pdfNote = (e && e.message) ? e.message : "Не удалось обновить PDF.";
          if(curWords.length){ state.pdf.items = []; state.pdf.total = 0; state.pdf.msg = pdfNote; state.pdf.busy = false; paintBlock("pdf"); }
          paintHint();
        });
      }, 60);
    }
    function renderPdfProgress(){
      if(curWords.length){
        pdfSearchSeq++;
        state.pdf.items = []; state.pdf.total = 0; state.pdf.busy = false;
        state.pdf.msg = pdfProgressText();
        paintBlock("pdf");
      }
      paintHint();
    }
    function chooseFolder(){
      if(!pdfIndex) return;
      pdfIndex.pickFolder().then(function(ok){
        if(!ok) return;
        state.pdf.folderSet = true;
        startPdfSync();
      });
    }
    function onPdfSyncPress(){
      if(!pdfIndex || pdfIndex.reason()){
        if(curWords.length) runPdf(); else { pdfNote = pdfIndex ? pdfIndex.reason() : "Поиск по PDF недоступен."; paintHint(); }
        return;
      }
      pdfIndex.getFolder().then(function(f){
        if(!f.set){ chooseFolder(); return; }
        if(!pdfIndex.isSyncing()) startPdfSync();
      });
    }
    if(syncBtn) syncBtn.addEventListener("click", onPdfSyncPress);

    // ----- клики по выдаче (одним обработчиком на весь блок) -----
    if(blocks) blocks.addEventListener("click", function(ev){
      var t = ev.target;
      var act = t && t.closest ? t.closest("[data-act]") : null;
      if(act){
        var a = act.getAttribute("data-act"), k = act.getAttribute("data-kind");
        if(a === "more" && k){ expanded[k] = true; paintAll(); }
        else if(a === "less" && k){ expanded[k] = false; paintAll(); }
        else if(a === "pdf-folder"){ chooseFolder(); }
        return;
      }
      var card = t && t.closest ? t.closest(".search-result-card") : null;
      if(!card) return;
      var id = card.getAttribute("data-id");
      if(card.getAttribute("data-kind") === "notes"){
        if(switchSettingsTab) switchSettingsTab("set2s_1");
        if(openNoteByIdExternally) openNoteByIdExternally(id, curWords);
      } else if(card.getAttribute("data-kind") === "books"){
        var bookItem = null;
        state.books.items.forEach(function(b){ if(!bookItem && String(b.id) === id) bookItem = b; });
        openBook(id, bookItem ? bookItem.pos : null);
      } else if(openPdf){
        openPdf(id, curWords);
      }
    });

    // ----- ввод: живой поиск с небольшой задержкой, Enter — сразу -----
    var timer = null;
    if(input){
      input.addEventListener("keydown", function(e){
        if(e.key === "Enter"){
          e.preventDefault();
          clearTimeout(timer);
          input.blur(); // прячем клавиатуру, как обычно ожидается по Enter
          runAll(input.value);
        }
      });
      input.addEventListener("input", function(){
        clearTimeout(timer);
        if(!input.value.trim()){ runAll(input.value); return; }
        timer = setTimeout(function(){ runAll(input.value); }, 300);
      });
    }

    // имя папки/«выбрать папку» в шапке блока PDF — узнаём один раз при входе на вкладку
    if(pdfIndex && !pdfIndex.reason()){
      pdfIndex.getFolder().then(function(f){
        state.pdf.folderSet = !!f.set;
        if(curWords.length) paintBlock("pdf");
      }, function(){});
    }

    // Возврат на вкладку (например, «назад» из открытой заметки или PDF) — выдача на месте, без фокуса и клавиатуры.
    if(lastQuery && input){
      input.value = lastQuery;
      runAll(lastQuery, true);
    } else {
      curWords = [];
      paintHint();
      // Чистый вход на вкладку: клавиатура открывается сама, курсор уже в поле. Небольшая задержка — чтобы окно настроек
      // успело разложиться (layoutSettingsModal) и поле не уехало под клавиатуру.
      if(input){
        setTimeout(function(){
          if(!input.isConnected) return; // за это время ушли с вкладки
          try{ input.focus(); }catch(eF){}
        }, 120);
      }
    }
  }

  var SEARCH_TASKS_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M3 9.3l4.2 4.4L15.5 3.8" stroke-width="2.3"></path>' +
    '<circle cx="17.6" cy="18.6" r="3.1" stroke-width="1.7"></circle>' +
    '<line x1="19.9" y1="20.9" x2="22.3" y2="23.3" stroke-width="1.7"></line>' +
    '</svg>';
  var SEARCH_NOTES_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M7 2.5h7l3 3V14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1z"></path>' +
    '<path d="M14 2.5v3h3"></path>' +
    '<rect x="1.5" y="12.4" width="9" height="6.4" rx="1.4"></rect>' +
    '<text x="6" y="17.2" font-family="Georgia, serif" font-size="5.3" font-weight="bold" text-anchor="middle" stroke="none" fill="currentColor">md</text>' +
    '<circle cx="17.6" cy="18.6" r="3.1"></circle>' +
    '<line x1="19.9" y1="20.9" x2="22.3" y2="23.3"></line>' +
    '</svg>';


  // «Книги» — раскрытая книга и лупа.
  var SEARCH_BOOKS_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M3 4.5A1.5 1.5 0 0 1 4.5 3H14v12H4.5A1.5 1.5 0 0 0 3 16.5z"></path>' +
    '<path d="M3 16.5A1.5 1.5 0 0 0 4.5 18H12"></path>' +
    '<path d="M6.5 7h4.5"></path>' +
    '<circle cx="17.6" cy="18.6" r="3.1"></circle>' +
    '<line x1="19.9" y1="20.9" x2="22.3" y2="23.3"></line>' +
    '</svg>';

  // "PDF" — тот же листок-бирка и лупа, что у "по заметкам", но на бирке мелкими буквами "pdf".
  var SEARCH_PDF_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M7 2.5h7l3 3V14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1z"></path>' +
    '<path d="M14 2.5v3h3"></path>' +
    '<rect x="0.8" y="11.2" width="13.6" height="8.4" rx="1.4"></rect>' +
    '<text x="7.6" y="17.3" font-family="Arial, Helvetica, sans-serif" font-size="7.4" font-weight="bold" text-anchor="middle" stroke="none" fill="currentColor">pdf</text>' +
    '<circle cx="18.6" cy="18.6" r="3.1"></circle>' +
    '<line x1="20.9" y1="20.9" x2="23.2" y2="23.3"></line>' +
    '</svg>';
  // "Обновить PDF" — тот же листок с биркой "pdf", вместо лупы — круговая стрелка.
  var SEARCH_PDF_SYNC_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M7 2.5h7l3 3V14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1z"></path>' +
    '<path d="M14 2.5v3h3"></path>' +
    '<rect x="0.8" y="11.2" width="13.6" height="8.4" rx="1.4"></rect>' +
    '<text x="7.6" y="17.3" font-family="Arial, Helvetica, sans-serif" font-size="7.4" font-weight="bold" text-anchor="middle" stroke="none" fill="currentColor">pdf</text>' +
    '<path d="M22 17.4a3.5 3.5 0 1 0 .5 2.6"></path>' +
    '<path d="M22.2 14.6v3h-3"></path>' +
    '</svg>';
  var PDF_VIEW_UP_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"></path></svg>';
  var PDF_VIEW_DOWN_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg>';
  var PDF_VIEW_HOME_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M4 11.5L12 4l8 7.5"></path><path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9"></path><path d="M10 20v-5h4v5"></path></svg>';

  // ===================== ЖИВОЙ ПОИСК ПО ЗАГОЛОВКАМ =====================
  // Отдельный блок сразу под строкой поиска (searchTitleMatchesWrap) —
  // не путать с основной выдачей по тексту заметок внизу (runNotesSearch).
  // Здесь совпадение ТОЧНОЕ (слово запроса должно целиком совпасть со
  // словом заголовка, без учёта регистра, а не просто быть его началом,
  // как в основном поиске), и ищется по всем словам заголовка, а не
  // только по первому — если из нескольких слов запроса совпадает не
  // первое слово заголовка, а, например, второе, заметка всё равно
  // находится. Все слова запроса (если их несколько) обязаны найтись
  // в заголовке (И, как и в основном поиске) — каждое отдельным словом.
  function titleMatchesQuery(name, queryWords){
    var lowerTokens = tokenize(name).map(function(t){ return t.text.toLowerCase(); });
    for(var i = 0; i < queryWords.length; i++){
      if(lowerTokens.indexOf(queryWords[i]) === -1) return false;
    }
    return true;
  }

  function highlightTitleMatches(name, queryWords){
    var tokens = tokenize(name);
    var html = "";
    var last = 0;
    tokens.forEach(function(tok){
      var isMatch = queryWords.indexOf(tok.text.toLowerCase()) !== -1;
      if(isMatch){
        html += escapeHtml(name.slice(last, tok.from));
        html += '<mark class="search-highlight-mark">' + escapeHtml(name.slice(tok.from, tok.to)) + '</mark>';
        last = tok.to;
      }
    });
    html += escapeHtml(name.slice(last));
    return html;
  }

  // ===================== ПОИСК ПО PDF: вспомогательное =====================
  function pdfTitleOf(meta){
    return String(meta.path || meta.name || "").replace(/\.pdf$/i, "");
  }

  function pdfSummaryText(r){
    if(!r) return "";
    var parts = [];
    if(r.added) parts.push("обработано файлов: " + r.added);
    if(r.removed) parts.push("убрано пропавших: " + r.removed);
    if(!parts.length) parts.push("новых файлов нет");
    return "Готово — " + parts.join(", ") + ".";
  }

  function pdfFailedHtml(r){
    if(!r || !r.failed || !r.failed.length) return "";
    var shown = r.failed.slice(0, 8).map(function(f){
      return '<div class="search-pdf-failed-row">' + escapeHtml(f.name) + " — " + escapeHtml(f.msg) + '</div>';
    }).join("");
    var more = r.failed.length > 8 ? '<div class="search-pdf-failed-row">… и ещё ' + (r.failed.length - 8) + '</div>' : "";
    return '<div class="search-pdf-failed"><div class="search-pdf-failed-title">Не попали в поиск:</div>' + shown + more + '</div>';
  }

  // ===================== ПРОСМОТР PDF ТЕКСТОМ =====================
  // Экран вместо вкладки «Поиск» (подменяет #settingsTabContent, как экраны-инструкции): название файла, текст из
  // индекса pdfindex.js абзацами, перед первым абзацем страницы — метка «стр. N»; слова, подходящие под запрос
  // (то же правило «начинается с», что и в поиске), подсвечены. Стрелки внизу — к предыдущему/следующему слову,
  // «домик» и системное «назад» — обратно к поиску (шаг в AppNav). Текст дорисовывается порциями, чтобы большой файл
  // не подвешивал страницу; к первому найденному слову экран прокручивается, как только оно нарисовано.
  var pdfViewSeq = 0;
  var PDF_VIEW_CHUNK = 120; // абзацев за один проход
  function pdfMetaOf(id){
    var list = pdfIndex ? pdfIndex.metaCache() : [];
    for(var i = 0; i < list.length; i++){ if(list[i].id === id) return list[i]; }
    return null;
  }
  function scrollPdfViewTo(el){
    var sc = document.getElementById("settingsTabContent");
    if(!sc || !el) return;
    var r = el.getBoundingClientRect(), c = sc.getBoundingClientRect();
    sc.scrollTop += (r.top - c.top) - c.height / 3;
  }
  function openPdfViewer(id, queryWords){
    var container = document.getElementById("settingsTabContent");
    if(!container || !pdfIndex) return;
    queryWords = queryWords || [];
    var seq = ++pdfViewSeq;
    var meta = pdfMetaOf(id);
    var title = meta ? pdfTitleOf(meta) : "PDF";
    if(window.AppNav){
      window.AppNav.push(function(){ pdfViewSeq++; renderSettingsTabSearch(); });
    }
    container.scrollTop = 0;
    container.innerHTML =
      '<div class="mdeditor-tab">' +
        '<h3 class="common-tab-title search-pdf-view-title">' + escapeHtml(title) + '</h3>' +
        '<div class="search-pdf-view-info" id="searchPdfViewInfo">Загружаю текст…</div>' +
        '<div class="search-pdf-view-text" id="searchPdfViewText"></div>' +
      '</div>' +
      '<div class="mdeditor-fab-row">' +
        '<button type="button" class="mdeditor-fab-btn" id="searchPdfViewPrev" title="Предыдущее слово">' + PDF_VIEW_UP_ICON_SVG + '</button>' +
        '<button type="button" class="mdeditor-fab-btn" id="searchPdfViewNext" title="Следующее слово">' + PDF_VIEW_DOWN_ICON_SVG + '</button>' +
        '<button type="button" class="mdeditor-fab-btn" id="searchPdfViewHome" title="Назад к поиску">' + PDF_VIEW_HOME_ICON_SVG + '</button>' +
      '</div>';

    var homeBtn = document.getElementById("searchPdfViewHome");
    if(homeBtn) homeBtn.addEventListener("click", function(){
      if(window.AppNav) history.back(); else renderSettingsTabSearch();
    });

    var alive = function(){ return seq === pdfViewSeq && !!document.getElementById("searchPdfViewText"); };
    var infoEl = document.getElementById("searchPdfViewInfo");
    var setInfo = function(t){ if(infoEl) infoEl.textContent = t; };

    pdfIndex.getText(id).then(function(rec){
      if(!alive()) return;
      if(!rec || !rec.text){
        setInfo("Текст этого файла не найден в индексе. Нажмите «обновить PDF» на вкладке поиска.");
        return;
      }
      var text = rec.text;
      var tokens = tokenize(text);
      var occ = queryWords.length ? findOccurrences(tokens, queryWords) : [];
      var total = occ.length;
      var paras = text.split("\n");
      var pageAt = {};
      var po = rec.po || [];
      for(var k = 0; k + 1 < po.length; k += 2) pageAt[po[k + 1]] = po[k];
      var textEl = document.getElementById("searchPdfViewText");
      var cur = -1, marks = [], doneRender = false;
      var updateInfo = function(){
        if(!total){ setInfo(queryWords.length ? "Слов из запроса в тексте нет." : "Текст файла."); return; }
        setInfo((cur >= 0 ? "Слово " + (cur + 1) + " из " + total : "Найдено слов: " + total));
      };
      var go = function(n){
        marks = textEl.querySelectorAll("mark.search-highlight-mark");
        if(!marks.length) return;
        if(n < 0) n = 0;
        if(n >= marks.length){
          if(!doneRender) return;
          n = marks.length - 1;
        }
        if(cur >= 0 && marks[cur]) marks[cur].className = "search-highlight-mark";
        cur = n;
        marks[cur].className = "search-highlight-mark search-pdf-view-cur";
        scrollPdfViewTo(marks[cur]);
        updateInfo();
      };
      var prevBtn = document.getElementById("searchPdfViewPrev");
      var nextBtn = document.getElementById("searchPdfViewNext");
      if(prevBtn) prevBtn.addEventListener("click", function(){ go(cur < 0 ? 0 : (cur === 0 ? (doneRender ? marks.length - 1 : 0) : cur - 1)); });
      if(nextBtn) nextBtn.addEventListener("click", function(){
        var m = textEl.querySelectorAll("mark.search-highlight-mark").length;
        go(cur + 1 >= m && doneRender ? 0 : cur + 1);
      });
      updateInfo();

      var pi = 0, pos = 0, oi = 0, firstDone = false;
      function step(){
        if(!alive()) return;
        var html = "", hadMark = false, n = 0;
        while(pi < paras.length && n < PDF_VIEW_CHUNK){
          var p = paras[pi], end = pos + p.length;
          if(pageAt[pos] !== undefined) html += '<div class="search-pdf-view-page">стр. ' + pageAt[pos] + '</div>';
          if(p.length){
            var h = "", last = pos;
            while(oi < occ.length && occ[oi].from < end){
              var o = occ[oi];
              h += escapeHtml(text.slice(last, o.from)) + '<mark class="search-highlight-mark">' + escapeHtml(text.slice(o.from, o.to)) + '</mark>';
              last = o.to;
              hadMark = true;
              oi++;
            }
            h += escapeHtml(text.slice(last, end));
            html += '<p class="search-pdf-view-p">' + h + '</p>';
          }
          pos = end + 1;
          pi++; n++;
        }
        textEl.insertAdjacentHTML("beforeend", html);
        if(hadMark && !firstDone){ firstDone = true; go(0); }
        if(pi < paras.length) setTimeout(step, 0);
        else { doneRender = true; }
      }
      step();
    }, function(e){
      if(alive()) setInfo("Не удалось открыть текст: " + ((e && e.message) ? e.message : e));
    });
  }


  // Строка задачи в результатах поиска — те же кнопки/логика, что и у обычной строки задачи (renderTaskRowView
  // в my.js), но с декоративной подсветкой найденных слов прямо в тексте вместо linkifyHtml. После архивации/
  // переноса/удаления задача убирается из выдачи (onAfterAction), после редактирования строка возвращается к
  // обычному виду my.js (уже без подсветки — сознательное упрощение).
  function removeSearchTaskRow(id){
    var st = state.tasks;
    var before = st.items.length;
    st.items = st.items.filter(function(m){ return m.id !== id; });
    if(st.items.length !== before) st.total = Math.max(0, st.total - 1);
    paintAll();
  }

  function renderSearchTaskRow(id, occurrences){
    var body = document.querySelector('.task-body[data-id="' + id + '"]');
    if(!body) return;
    var all = getSearchableTasks ? getSearchableTasks() : [];
    var found = null;
    for(var i = 0; i < all.length; i++){ if(all[i].id === id){ found = all[i]; break; } }
    if(!found) return;
    var text = found.c.text || "";
    var sorted = occurrences.slice().sort(function(a, b){ return a.from - b.from; });
    var html = "";
    var last = 0;
    sorted.forEach(function(o){
      html += escapeHtml(text.slice(last, o.from));
      html += '<mark class="search-highlight-mark">' + escapeHtml(text.slice(o.from, o.to)) + '</mark>';
      last = o.to;
    });
    html += escapeHtml(text.slice(last));
    var isProjectsTab = found.c.tab === "projects";
    var flagClass = /^(red|yellow|gold|green|cyan|blue|purple)$/.test(found.c.flag) ? " flag-" + found.c.flag : ""; // 7 цветов приоритета, как taskFlagClass в my.js
    var ro = !!(isTaskReadOnly && isTaskReadOnly(id));
    body.innerHTML =
      '<span class="task-text-view">' + (text ? html : '<span class="task-text-placeholder">Новая задача</span>') + '</span>' +
      '<span class="task-actions">' +
        (ro ? '' : '<button type="button" class="task-icon-btn task-move-btn" title="Перенести">' + getMoveIcon() + '</button>') +
        (isProjectsTab ? '<button type="button" class="task-icon-btn task-next-btn" title="Все задачи проекта">' + getNextIcon() + '</button>' : '') +
        '<button type="button" class="task-flag-dot' + flagClass + '" data-id="' + id + '" title="Приоритет"><span class="task-flag-dot-inner"></span></button>' +
        getReminderBtnHtml(found) +
      '</span>';
    var onAfterAction = function(){ removeSearchTaskRow(id); };
    // правка/«выполнено»/удаление — жестами на самой строке (тап, двойной тап, долгое нажатие), их вешает
    // bindTaskRowActions (my.js, bindTaskRowGestures); признак «строку можно править» — для маркера удержанием
    // в режиме чтения (taskHoldTarget)
    if(ro) body.removeAttribute("data-editable"); else body.setAttribute("data-editable", "1");
    bindTaskRowActions(body, id, found.c.tab, onAfterAction);
    fitTaskActions(body);
  }

  return {
    renderSettingsTabSearch: renderSettingsTabSearch
  };
};
