/* ===========================================================================
   workbookparse.js
   Версия: 2.13 (29.12)
   Версия: 2.13 (29.12) — новый лист «Все» (последним): одна строка на встречу, свежие сверху — председатель,
   доп. класс, «1. Сокровища», «2. Жемчужины», «Пункты», «Пункты (2)», ведущий и чтец ИБ, молитвы. «Что бы вы
   сказали?» пишется в «Пункты (2)» с пометкой (ЧБВС), если эта графа не занята вторым пунктом. Лист собирается
   из остальных листов (buildAll). Откат: workbookparse.js 2.12 и workbooks.js 4.11.
   Версия: 2.11 (29.12) — пункт «Что бы вы сказали?» больше не попадает в «Задания», «Подг. учен.», «Речи» и
   «Напарники» (и в буквы «Все даты»): он идёт только на свой лист. Откат: workbookparse.js 2.10.
   Версия: 2.10 (28.12) — новые названия второй колонки на листах «Дополнительный класс», «1. Сокровища»,
   «2. Жемчужины», «3. ЧБ», «Задания», «Подг. учен.», «Речи», «Что бы вы сказали», «Пункты». Откат: workbookparse.js 2.9.
   Версия: 2.9 (28.12) — «Речи»: «Зал» — третья колонка, после «Учащегося». Откат: workbookparse.js 2.8.
   Версия: 2.8 (28.12) — лист «Молитвы»: столбцы названы «Вступительная» и «Заключительная». Откат: workbookparse.js 2.7.
   Версия: 2.7 (27.12) — на «Заданиях» и «Подг. учен.» «Зал» теперь перед «Все даты»; колонка «Зал» на всех
   листах вдвое уже. Откат: workbookparse.js 2.6.
   Версия: 2.6 (27.12) — лист «Задания» тоже с Ч/З/Н/Р/ПУ и узким «Залом»; старая история дат с метками
   У/Н удалена (больше нигде не используется). Откат: workbookparse.js 2.5.
   Версия: 2.6 (28.12) — шапки: на «3. ЧБ» колонка «Учащиеся», на «Напарниках» — «Напарник». Откат: workbookparse.js 2.5.
   Версия: 2.5 (27.12) — «Все даты» с жирными буквами Ч/З/Н/Р/ПУ теперь и на «Напарниках», и на «Речах»
   (там колонка новая, перед «Залом»); «Зал» на «Речах» узкий. Откат: workbookparse.js 2.4.
   Версия: 2.4 (27.12) — лист «Подг. учен.»: в «Все даты» все участия с жирными буквами Ч/З/Н/Р/ПУ (как
   «Последние» на «3. ЧБ»), колонка «Зал» узкая. Откат: workbookparse.js 2.3.
   Версия: 2.3 (27.12) — колонка «Зал» на листе «3. ЧБ» узкая (COL_WIDTHS). Откат: workbookparse.js 2.2.
   Версия: 2.2 (26.12) — лист «3. ЧБ»: по одной (последней) записи на фамилию, давние сверху, и колонка
   «Последние» — даты участия из «3. ЧБ» (Ч), «Заданий» (З), «Напарников» (Н), «Речей» (Р) и «Подг. учен.»
   (ПУ), свежие слева, буквы жирные. Остальные листы не менялись. Откат: workbookparse.js 2.1,
   minixlsx.js из прежнего коммита.
   Версия: 2.1 (26.12) — листы итоговой таблицы: прежние «Задания» (все записи) и «Помощники» убраны,
   «Зад. посл.» теперь «Задания», «Нап. посл.» — «Напарники», «ЧБ» — «3. ЧБ»; новый порядок листов
   (SHEET_ORDER). Сам разбор документов и история дат не менялись. Откат: workbookparse.js 2.0.
   Версия: 2.0 (11.12) — структурная правка: новый лист итоговой таблицы «Что бы вы сказали» (дата + фамилия, свежие сверху, в конце списка листов): пункт программы «N. Что бы вы сказали?» (номер любой, раздел любой), единственный участник — в главном зале (последняя ячейка строки, как «Зал 1» у заданий). Остальные листы и их разбор не менялись: пункт по-прежнему попадает и в «Задания» / «Пункты», где попадал раньше. Откат: вернуть workbookparse.js из прежнего коммита.
   Перенос логики python-скрипта workbook-script.py (скрипт 1) на JS -
   один в один, включая разделы, историю дат с метками
   У/Н. Работает поверх DocxParse.parseTables (см. docxparse.js).

   Экспортирует WorkbookParse.buildWorkbook(xmlStrings, startYear) -> { sheets, order }
   xmlStrings - массив строк word/document.xml (по одной на каждый
   загруженный документ, в хронологическом порядке), rows включают заголовок
   первой строкой. startYear - год начала отсчёта (тот же, что в «Заполнении
   бланков S-89», ключ s89StartYear): год каждой встречи определяется по
   хронологии таблиц (при переходе, например, с декабря на январь год растёт),
   дата в готовой таблице выглядит как 10.01.2026, а ключ сортировки включает год.
   =========================================================================== */

(function (global) {
  "use strict";

  const MONTHS_RU = {
    "ЯНВАРЯ": 1, "ФЕВРАЛЯ": 2, "МАРТА": 3, "АПРЕЛЯ": 4,
    "МАЯ": 5, "ИЮНЯ": 6, "ИЮЛЯ": 7, "АВГУСТА": 8,
    "СЕНТЯБРЯ": 9, "ОКТЯБРЯ": 10, "НОЯБРЯ": 11, "ДЕКАБРЯ": 12,
  };
  const DATE_HEADER_RE = /^\s*(\d{1,2})\s+([А-ЯЁ]+)/;
  const DEFAULT_START_YEAR = 2026;
  // Пункт «N. Что бы вы сказали?» - номер бывает разный (обычно 6), поэтому ищем по названию
  const WHAT_WOULD_YOU_SAY_RE = /что\s+бы\s+вы\s+сказали/i;

  function clean(s) {
    if (s === null || s === undefined) return "";
    return String(s).replace(/\u2002/g, " ").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  }

  function parseDateFromHeader(headerText) {
    const m = DATE_HEADER_RE.exec(headerText);
    if (!m) return null;
    const day = parseInt(m[1], 10);
    const monthWord = m[2];
    if (day === 0) return null;
    const month = MONTHS_RU[monthWord];
    if (!month) return null;
    return [day, month];
  }

  function formatDate(day, month, year) {
    return String(day).padStart(2, "0") + "." + String(month).padStart(2, "0") + "." + String(year);
  }

  // Год по хронологии (тот же алгоритм, что YearTracker в s89tasks.js): документы идут
  // подряд, и если дата встречи оказалась раньше предыдущей (декабрь -> январь) - год растёт.
  function createYearTracker(startYear) {
    let year = startYear;
    let prev = null;
    return {
      getYear(month, day) {
        const current = month * 100 + day;
        if (prev !== null && current < prev) year++;
        prev = current;
        return year;
      },
    };
  }

  function stripTaskLabel(text) {
    let t = clean(text);
    t = t.replace(/^\d+\.\s*/, "");
    t = t.replace(/\(\s*\d+\s*мин\.?\s*\)\s*$/, "");
    return clean(t);
  }

  // Пусто и то, где нет фамилии: в графиках незаполненные графы помечены «О.», «А. Б.», «.» и т. п.
  function isEmptyName(name) {
    const parts = clean(name).replace(/дж\./gi, "").split(/[^A-Za-zА-Яа-яЁё]+/);
    return !parts.some((p) => p.length > 1);
  }

  // Для «3. ЧБ», «Заданий», «Подг. учен.», «Напарников» и «Речей»: слово «Председатель» - не имя учащегося
  function studentName(name) {
    return clean(clean(name).replace(/председатель\s*:?/gi, ""));
  }

  // Порт extract_student_helper из Python. cellRawText - "сырой" текст
  // ячейки (абзацы соединены через \n, БЕЗ схлопывания пробелов) - т.е.
  // paragraphs.join("\n") из DocxParse.
  function extractStudentHelper(cellRawText) {
    const flat = clean(cellRawText.replace(/\n/g, "  "));
    if (!flat) return ["", ""];

    const hasLabel = /учащ|помощ/i.test(flat);

    if (hasLabel) {
      const parts = flat.split(/помощ\S*:?\s*/i);
      const studentPart = parts[0];
      const helperPart = parts.length > 1 ? parts.slice(1).join("") : "";
      const student = clean(studentPart.replace(/учащ\S*:?\s*/i, ""));
      const helper = clean(helperPart);
      return [student, helper];
    }

    const rawLines = cellRawText.split("\n").filter((l) => clean(l));
    const lines = rawLines.map(clean);
    if (lines.length >= 2) {
      return [lines[0], lines[1]];
    }
    if (lines.length === 1) {
      const parts = rawLines[0].split(/\s{2,}/).map(clean).filter((p) => p);
      if (parts.length >= 2) return [parts[0], parts[1]];
      return [lines[0], ""];
    }
    return ["", ""];
  }

  // Порт split_two_names (для ИБ: Ведущий/Чтец).
  function splitTwoNames(cellRawText) {
    const text = clean(cellRawText.replace(/\n/g, "    "));
    if (!text) return ["", ""];
    const parts = cellRawText
      .replace(/\n/g, "  ")
      .split(/\s{2,}/)
      .map(clean)
      .filter((p) => p);
    if (parts.length >= 2) return [parts[0], parts[1]];
    if (parts.length === 1) return [parts[0], ""];
    return ["", ""];
  }

  function extractItemNumber(text) {
    const m = /^(\d+)\./.exec(clean(text));
    return m ? m[1] : "";
  }

  // ---------------------------------------------------------------------
  // Разбор одной таблицы (одна встреча/неделя)
  // ---------------------------------------------------------------------

  function parseMeetingTable(table, results, yearTracker) {
    if (!table.length) return;

    let dateParts = null;
    for (const row of table) {
      const headerText = clean(row[0] ? row[0].text : "");
      if (!headerText) continue;
      if (headerText.indexOf("Программа встречи") !== -1) continue;
      if (DATE_HEADER_RE.test(headerText)) {
        dateParts = parseDateFromHeader(headerText);
        break;
      }
    }
    if (dateParts === null) return;

    const [day, month] = dateParts;
    const year = yearTracker.getYear(month, day);
    const dateStr = formatDate(day, month, year);
    const sortKey = year * 10000 + month * 100 + day; // (год, месяц, день) как одно сравнимое число

    let section = null;
    let seenPrayerRows = 0;

    for (const row of table) {
      if (row.length < 2) continue;
      const joined = clean(row.map((c) => c.text).join(" "));
      if (!joined) continue;

      const col2 = row.length > 2 ? row[2].text : ""; // уже clean() из DocxParse
      const last = row[row.length - 1].text;
      const secondLast = row.length > 1 ? row[row.length - 2].text : "";
      const rawLast = row[row.length - 1].paragraphs.join("\n");
      const rawSecondLast = row.length > 1 ? row[row.length - 2].paragraphs.join("\n") : "";

      if (joined.indexOf("СОКРОВИЩА ИЗ СЛОВА БОГА") !== -1) {
        section = "treasures";
        continue;
      }
      if (joined.indexOf("ОТТАЧИВАЕМ НАВЫКИ СЛУЖЕНИЯ") !== -1) {
        section = "ministry";
        continue;
      }
      if (joined.indexOf("ХРИСТИАНСКАЯ ЖИЗНЬ") !== -1) {
        section = "christian_life";
        continue;
      }

      // «Что бы вы сказали?» - участник один, в главном (первом) зале = последняя ячейка строки.
      // Имя берём тем же extractStudentHelper, что и для заданий, поэтому фамилия совпадает с той,
      // что в заданиях. В разделе служения эта строка дальше не разбирается (см. ниже).
      if (WHAT_WOULD_YOU_SAY_RE.test(joined) && !WHAT_WOULD_YOU_SAY_RE.test(last)) {
        const wwysName = extractStudentHelper(rawLast)[0];
        if (!isEmptyName(wwysName)) results["Что бы вы сказали"].push([sortKey, dateStr, wwysName]);
      }

      if (joined.indexOf("Председатель:") !== -1) {
        if (!isEmptyName(last)) results["Председатель"].push([sortKey, dateStr, last]);
        continue;
      }
      if (joined.indexOf("Дающий совет в дополнительном классе:") !== -1) {
        if (!isEmptyName(last)) results["Дополнительный класс"].push([sortKey, dateStr, last]);
        continue;
      }
      if (joined.indexOf("Молитва:") !== -1) {
        seenPrayerRows++; // пустая первая графа не должна сдвигать заключительную молитву на место вступительной
        if (!isEmptyName(last)) {
          if (!results._prayersTmp[dateStr]) {
            results._prayersTmp[dateStr] = { open: "", close: "", key: sortKey };
          }
          if (seenPrayerRows === 1) results._prayersTmp[dateStr].open = last;
          else results._prayersTmp[dateStr].close = last;
        }
        continue;
      }

      if (section === "treasures") {
        if (col2.indexOf("1.") === 0) {
          if (!isEmptyName(last)) results["1. Сокровища"].push([sortKey, dateStr, last]);
          continue;
        }
        if (col2.indexOf("2.") === 0) {
          if (!isEmptyName(last)) results["2. Жемчужины"].push([sortKey, dateStr, last]);
          continue;
        }
        if (col2.indexOf("3.") === 0 || col2.indexOf("Чтение Библии") !== -1) {
          const reader1 = studentName(last);
          const reader2 = studentName(secondLast);
          if (!isEmptyName(reader1)) results["3. ЧБ"].push([sortKey, dateStr, reader1, 1]);
          if (!isEmptyName(reader2)) results["3. ЧБ"].push([sortKey, dateStr, reader2, 2]);
          continue;
        }
      }

      if (section === "ministry") {
        if (!/^\d+\./.test(col2)) continue;
        if (WHAT_WOULD_YOU_SAY_RE.test(joined)) continue; // только на свой лист, не в задания
        const taskType = stripTaskLabel(col2);
        const isTalk = /реч/i.test(taskType);
        const isPrepare = /подготавл/i.test(taskType);

        const hallCells = [
          [2, rawSecondLast],
          [1, rawLast],
        ];
        for (const [hallNum, cellText] of hallCells) {
          const [student, helper] = extractStudentHelper(cellText).map(studentName);
          if (!isEmptyName(student)) {
            if (isTalk) {
              results["Речи"].push([sortKey, dateStr, student, hallNum]);
            } else if (isPrepare) {
              results["Подг. учен."].push([sortKey, dateStr, student, hallNum, taskType]);
            } else {
              results._tasks.push([sortKey, dateStr, student, hallNum, taskType]);
            }
          }
          if (!isTalk && !isEmptyName(helper)) {
            results._helpers.push([sortKey, dateStr, helper]);
          }
        }
        continue;
      }

      if (section === "christian_life") {
        if (joined.indexOf("Изучение Библии") !== -1) {
          const [leader, reader] = splitTwoNames(rawLast);
          if (!isEmptyName(leader) || !isEmptyName(reader)) {
            results["ИБ"].push([
              sortKey,
              dateStr,
              isEmptyName(leader) ? "" : leader,
              isEmptyName(reader) ? "" : reader,
            ]);
          }
          section = null;
          continue;
        }
        if (joined.indexOf("Заключительные слова") !== -1 || joined.indexOf("Песня") !== -1) {
          continue;
        }
        if (!isEmptyName(last)) results["Пункты"].push([sortKey, dateStr, last]);
        continue;
      }
    }
  }

  // ---------------------------------------------------------------------
  // История дат участия и последняя запись на человека
  // ---------------------------------------------------------------------

  // Колонки «Последние» («3. ЧБ») и «Все даты» («Задания», «Подг. учен.», «Напарники», «Речи»): сколько участий показывать и с какой буквой идёт каждый лист
  const RECENT_MAX = 8;

  // sources: [[буква, строки [sortKey, "ДД.ММ.ГГГГ", фамилия, ...]], ...]
  // -> { фамилия: { rich: куски для MiniXlsx } } вида 20.01.27Ч|25.11.26З, свежие слева, буквы жирные
  function buildRecent(sources) {
    const byName = {}; // фамилия -> Map<"sortKey|буква", запись>
    for (const [letter, rows] of sources) {
      for (const [sortKey, dateStr, name] of rows) {
        if (!name) continue;
        if (!byName[name]) byName[name] = new Map();
        const shortDate = dateStr.slice(0, 6) + dateStr.slice(-2); // 20.01.2027 -> 20.01.27
        byName[name].set(sortKey + "|" + letter, { sortKey, shortDate, letter });
      }
    }
    const result = {};
    for (const name in byName) {
      const ordered = Array.from(byName[name].values())
        .sort((a, b) => b.sortKey - a.sortKey) // при равной дате - в порядке sources
        .slice(0, RECENT_MAX);
      const rich = [];
      ordered.forEach((e, i) => {
        rich.push({ t: (i ? "|" : "") + e.shortDate });
        rich.push({ t: e.letter, b: true });
      });
      result[name] = { rich };
    }
    return result;
  }

  function latestPerName(rows, nameIndex) {
    const latest = {};
    for (const row of rows) {
      const name = row[nameIndex];
      if (!latest[name] || row[0] > latest[name][0]) {
        latest[name] = row;
      }
    }
    return Object.values(latest);
  }

  // ---------------------------------------------------------------------
  // Сборка результатов по всем документам
  // ---------------------------------------------------------------------

  const SHEET_ORDER = [
    "Председатель",
    "Дополнительный класс",
    "1. Сокровища",
    "2. Жемчужины",
    "3. ЧБ",
    "Задания",
    "Подг. учен.",
    "Напарники",
    "Речи",
    "Что бы вы сказали",
    "Пункты",
    "ИБ",
    "Молитвы",
  ];

  // На этих листах по одной (последней) записи на человека, давние сверху
  const ASCENDING_SHEETS = new Set(["3. ЧБ", "Задания", "Напарники"]);

  const SHEET_HEADERS = {
    "Председатель": ["Дата", "Председатель"],
    "Дополнительный класс": ["Дата", "Дополнительный класс"],
    "1. Сокровища": ["Дата", "1. Сокровища"],
    "2. Жемчужины": ["Дата", "2. Жемчужины"],
    "3. ЧБ": ["Дата", "3. ЧБ", "Зал", "Последние"],
    "Задания": ["Дата", "Задание", "Зал", "Все даты", "Тип задания"],
    "Подг. учен.": ["Дата", "Подг. учен.", "Зал", "Все даты", "Тип задания"],
    "Напарники": ["Дата", "Напарник", "Все даты"],
    "Речи": ["Дата", "Учебная речь", "Зал", "Все даты"],
    "Что бы вы сказали": ["Дата", "Что бы вы сказали?"],
    "Пункты": ["Дата", "Пункты"],
    "ИБ": ["Дата", "Ведущий", "Чтец"],
    "Молитвы": ["Дата", "Вступительная", "Заключительная"],
  };

  // Своя ширина колонок (в символах): лист -> { номер колонки с нуля: ширина }
  const HALL_WIDTH = 2.4; // «Зал»: видна только цифра 1 или 2, шапка обрезается
  const COL_WIDTHS = {
    "3. ЧБ": { 2: HALL_WIDTH },
    "Задания": { 2: HALL_WIDTH },
    "Подг. учен.": { 2: HALL_WIDTH },
    "Речи": { 2: HALL_WIDTH },
  }; // ширину колонок с датами участия MiniXlsx считает по самой длинной строке

  function collectResults(xmlStrings, startYear) {
    const results = {
      "Председатель": [],
      "Дополнительный класс": [],
      "1. Сокровища": [],
      "2. Жемчужины": [],
      "3. ЧБ": [],
      "ИБ": [],
      _tasks: [], // все задания: из них делается лист «Задания» и история дат
      "Подг. учен.": [],
      "Речи": [],
      _helpers: [], // все напарники: из них делается лист «Напарники» и история дат
      "Пункты": [],
      "Что бы вы сказали": [],
      _prayersTmp: {},
    };

    // один трекер на все документы: год продолжает расти от документа к документу
    const yearTracker = createYearTracker(startYear || DEFAULT_START_YEAR);
    for (const xml of xmlStrings) {
      const tables = global.DocxParse.parseTables(xml);
      for (const table of tables) {
        parseMeetingTable(table, results, yearTracker);
      }
    }

    const prayers = results._prayersTmp;
    delete results._prayersTmp;
    results["Молитвы"] = Object.keys(prayers).map((dateStr) => [
      prayers[dateStr].key,
      dateStr,
      prayers[dateStr].open,
      prayers[dateStr].close,
    ]);

    // до переделки строк ниже: всем источникам нужны исходные [sortKey, дата, фамилия]
    const recent = buildRecent([
      ["Ч", results["3. ЧБ"]],
      ["З", results._tasks],
      ["Н", results._helpers],
      ["Р", results["Речи"]],
      ["ПУ", results["Подг. учен."]],
    ]);
    results["3. ЧБ"] = latestPerName(results["3. ЧБ"], 2).map(([sortKey, dateStr, name, hall]) => [
      sortKey,
      dateStr,
      name,
      hall,
      recent[name] || "",
    ]);

    const latestTasks = latestPerName(results._tasks, 2);
    results["Задания"] = latestTasks.map(([sortKey, dateStr, name, hall, taskType]) => [
      sortKey,
      dateStr,
      name,
      hall,
      recent[name] || "",
      taskType,
    ]);

    results["Подг. учен."] = results["Подг. учен."].map(([sortKey, dateStr, name, hall, taskType]) => [
      sortKey,
      dateStr,
      name,
      hall,
      recent[name] || "",
      taskType,
    ]);

    results["Напарники"] = latestPerName(results._helpers, 2).map(([sortKey, dateStr, name]) => [
      sortKey,
      dateStr,
      name,
      recent[name] || "",
    ]);

    results["Речи"] = results["Речи"].map(([sortKey, dateStr, name, hall]) => [
      sortKey,
      dateStr,
      name,
      hall,
      recent[name] || "",
    ]);
    delete results._tasks;
    delete results._helpers;

    return results;
  }

  // "10.01.2026" -> { date: [2026, 1, 10] } (MiniXlsx пишет это как дату с форматом ДД.ММ.ГГГГ)
  function dateCell(dateStr) {
    const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(dateStr);
    return m ? { date: [parseInt(m[3], 10), parseInt(m[2], 10), parseInt(m[1], 10)] } : dateStr;
  }

  // ---------------------------------------------------------------------
  // Лист «Все»: одна строка на встречу
  // ---------------------------------------------------------------------

  const ALL_SHEET = "Все";
  const ALL_HEADERS = ["Дата", "Председатель", "Дополнительный класс", "1. Сокровища", "2. Жемчужины", "Пункты",
    "Пункты (2)", "Ведущий ИБ", "Чтец ИБ", "Вступительная молитва", "Заключительная молитва"];
  const WWYS_MARK = " (ЧБВС)";

  // Собирается из готовых листов (на них полная история, без «последней записи на человека»), поэтому
  // годится и для таблицы, сохранённой на устройстве прежней версией
  function buildAll(sheets) {
    const weeks = {}; // sortKey даты -> всё, что было на встрече

    function each(sheetName, fn) {
      for (const row of (sheets[sheetName] || []).slice(1)) {
        const d = row[0] && row[0].date;
        if (!d) continue;
        const key = d[0] * 10000 + d[1] * 100 + d[2];
        if (!weeks[key]) weeks[key] = { date: row[0], cells: {}, items: [], wwys: [] };
        fn(weeks[key], row);
      }
    }

    // номера колонок листа «Все», куда идут значения листа (по порядку, начиная со второй колонки)
    const COLUMNS = {
      "Председатель": [1],
      "Дополнительный класс": [2],
      "1. Сокровища": [3],
      "2. Жемчужины": [4],
      "ИБ": [7, 8],
      "Молитвы": [9, 10],
    };
    for (const sheetName in COLUMNS) {
      each(sheetName, (week, row) => {
        COLUMNS[sheetName].forEach((col, i) => {
          if (row[i + 1]) week.cells[col] = row[i + 1];
        });
      });
    }
    each("Пункты", (week, row) => week.items.push(row[1]));
    each("Что бы вы сказали", (week, row) => week.wwys.push(row[1]));

    const rows = Object.keys(weeks).sort((a, b) => b - a).map((key) => {
      const week = weeks[key];
      const out = ALL_HEADERS.map((h, i) => week.cells[i] || "");
      out[0] = week.date;
      out[5] = week.items[0] || "";
      // второй пункт важнее: если он есть, «Что бы вы сказали?» в эту таблицу не пишется
      out[6] = week.items.length > 1
        ? week.items.slice(1).join(", ")
        : week.wwys.map((name) => name + WWYS_MARK).join(", ");
      return out;
    });
    return [ALL_HEADERS.slice()].concat(rows);
  }

  // Возвращает { sheetName: rows[][] } готовое для сборки .xlsx
  // (каждый rows включает строку заголовка первой).
  function buildWorkbook(xmlStrings, startYear) {
    const results = collectResults(xmlStrings, startYear);
    const sheets = {};

    for (const sheetName of SHEET_ORDER) {
      const headers = SHEET_HEADERS[sheetName];
      const rows = results[sheetName] || [];
      const newestFirst = !ASCENDING_SHEETS.has(sheetName);
      const rowsSorted = rows.slice().sort((a, b) => (newestFirst ? b[0] - a[0] : a[0] - b[0]));

      const outRows = [headers];
      for (const row of rowsSorted) {
        const out = row.slice(1); // без sortKey
        // первая колонка - дата: кладём настоящей датой (ячейка Excel с форматом ДД.ММ.ГГГГ), а не
        // текстом - иначе ручная сортировка колонки в Excel/Таблицах идёт по строке и путает годы
        out[0] = dateCell(out[0]);
        outRows.push(out);
      }
      if (COL_WIDTHS[sheetName]) outRows.colWidths = COL_WIDTHS[sheetName]; // читает MiniXlsx
      sheets[sheetName] = outRows;
    }

    sheets[ALL_SHEET] = buildAll(sheets);

    return { sheets: sheets, order: SHEET_ORDER.concat(ALL_SHEET) };
  }

  global.WorkbookParse = {
    buildWorkbook: buildWorkbook,
    buildAll: buildAll,
  };
})(typeof window !== "undefined" ? window : globalThis);
