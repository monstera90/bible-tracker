/* ===========================================================================
   taskfiles.js
   Файлы, прикреплённые к задачам: видео и любые другие (архивы, документы, звук и т.д.).
   Версия: 1.0 (08.12) — первая версия.

   Как это устроено.
   * В тексте задачи вложение — маркер «⟦id|имя файла⟧» (картинки по-прежнему «![[имя]]»; их этот модуль не трогает).
     Скобки ⟦ ⟧ выбраны намеренно: ни разметка, ни ссылки на заметки их не знают.
   * Сам файл лежит в OPFS: папка taskfiles/, имя «<id>__<имя>». id — случайный (не хэш содержимого: хэш большого видео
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
    getAllTexts: null,    // () → [тексты всех задач и комментариев] — чтобы не стереть файл, на который ещё есть ссылка
    openImage: null,      // (blobUrl, name) — просмотр картинки
    openBook: null        // (File) — читалка приложения для pdf/epub/fb2
  };
  function init(d) {
    if (d) Object.keys(d).forEach(function (k) { deps[k] = d[k]; });
    bindClicks();
  }
  function esc(s) { return deps.escapeHtml(s == null ? "" : String(s)); }
  function log(msg) { try { deps.log("TaskFiles: " + msg); } catch (e) {} }

  // ------------------------------------------------------------------ виды файлов

  var EXT = {
    video: "mp4 m4v mov webm mkv avi 3gp 3g2 mpg mpeg wmv flv ogv",
    audio: "mp3 m4a aac ogg oga opus wav flac amr mid midi wma",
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

  // ------------------------------------------------------------------ хранилище (OPFS)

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

  var indexCache = null, indexAt = 0;
  function invalidate() { indexCache = null; }
  // Список файлов: [{id, name, file}] (file — имя в OPFS)
  function listFiles() {
    if (indexCache && Date.now() - indexAt < INDEX_TTL_MS) return Promise.resolve(indexCache);
    return getDir().then(function (dir) {
      var out = [], it = dir.entries();
      function next() {
        return it.next().then(function (r) {
          if (r.done) return out;
          var key = r.value[0], h = r.value[1], m = /^([a-z0-9]{8,24})__(.+)$/.exec(key);
          if (h && h.kind === "file" && m) out.push({ id: m[1], name: m[2], file: key });
          return next();
        });
      }
      return next();
    }).then(function (list) { indexCache = list; indexAt = Date.now(); return list; });
  }
  function findEntry(id) {
    return listFiles().then(function (list) {
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    });
  }
  function getFileById(id) {
    return findEntry(id).then(function (e) {
      if (!e) return null;
      return getDir().then(function (dir) { return dir.getFileHandle(e.file, { create: false }); }).then(function (fh) { return fh.getFile(); });
    }).catch(function () { return null; });
  }
  function hasFile(id) { return findEntry(id).then(function (e) { return !!e; }, function () { return false; }); }

  function arrived(id) {
    invalidate();
    try { refresh(id); } catch (e) {}
  }

  // Сохраняет выбранный пользователем файл. Содержимое пишется потоком (File → OPFS), в память целиком не грузится.
  // Resolve: {id, name, kind, size, token}
  function addFile(file) {
    var name = safeName(file && file.name);
    var id = newId();
    var key = id + "__" + name;
    return getDir().then(function (dir) { return dir.getFileHandle(key, { create: true }); }).then(function (fh) {
      return fh.createWritable();
    }).then(function (w) {
      return w.write(file).then(function () { return w.close(); }, function (e) {
        try { w.abort(); } catch (e2) {}
        throw e;
      });
    }).then(function () {
      invalidate();
      var kind = kindOf(name);
      try { if (deps.onAdded) deps.onAdded(kind, id, name, file.size); } catch (e) { log("onAdded: " + (e && e.message ? e.message : e)); }
      return { id: id, name: name, kind: kind, size: file.size, token: makeToken(id, name) };
    });
  }

  function removeById(id) {
    return listFiles().then(function (list) {
      var e = null;
      for (var i = 0; i < list.length; i++) if (list[i].id === id) { e = list[i]; break; }
      if (!e) return null;
      return getDir().then(function (dir) { return dir.removeEntry(e.file).catch(function () {}); }).then(function () {
        invalidate();
        removeThumb(id);
        var u = urlCache[id]; if (u) { try { URL.revokeObjectURL(u); } catch (e2) {} delete urlCache[id]; }
        return e;
      });
    });
  }

  // Файлы удалённой задачи/комментария: стираем те, на которые нет ссылок в остальных текстах.
  // Вызывать ПОСЛЕ того, как владелец убран из state (как MdEditor.deleteImagesOfText).
  function deleteForText(text) {
    var ids = idsInText(text);
    if (!ids.length) return Promise.resolve();
    var still = {};
    try { (deps.getAllTexts ? deps.getAllTexts() : []).forEach(function (t) { idsInText(t).forEach(function (x) { still[x] = 1; }); }); } catch (e) {}
    return ids.reduce(function (p, id) {
      return p.then(function () {
        if (still[id]) return null;
        return removeById(id).then(function (e) {
          if (e && deps.onRemoved) { try { deps.onRemoved(kindOf(e.name), id); } catch (e2) {} }
        });
      });
    }, Promise.resolve()).catch(function (e) { log("deleteForText: " + (e && e.message ? e.message : e)); });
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
        return getDir().then(function (dir) { return dir.getFileHandle(id + "__" + safeName(name), { create: true }); }).then(function (fh) {
          return fh.createWritable();
        }).then(function (w) {
          return w.write(bytes).then(function () { return w.close(); }, function (e) { try { w.abort(); } catch (e2) {} throw e; });
        }).then(function () { arrived(id); });
      },
      // приём кусками (Wi-Fi): файл появляется в папке только после finish()
      beginIncoming: function (id, name, total) {
        if (!ID_RE.test(id)) return Promise.reject(new Error("taskfile_bad_id"));
        return getDir().then(function (dir) { return dir.getFileHandle(id + "__" + safeName(name), { create: true }); }).then(function (fh) {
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
  function squareHtml(id, name, side) {
    var cat = categoryOf(name);
    return '<span class="task-img-wrap task-file-wrap' + (side ? ' task-img-side-item' : '') + ' task-file-' + cat + '" data-file-id="' + esc(id) +
      '" data-file-name="' + esc(name) + '" data-file-cat="' + cat + '" title="' + esc(name) + '">' + iconSvg(cat, extOf(name)) + '</span>';
  }

  var urlCache = {};   // id → blob-url кадра видео
  var thumbQueue = Promise.resolve();

  function makeVideoThumb(file) {
    return new Promise(function (resolve) {
      var url = null, v = document.createElement("video"), done = false, timer = null;
      function fin(blob) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { v.removeAttribute("src"); v.load(); } catch (e) {}
        try { if (url) URL.revokeObjectURL(url); } catch (e2) {}
        resolve(blob || null);
      }
      try { url = URL.createObjectURL(file); } catch (e) { fin(null); return; }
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
          var s = Math.min(1, 192 / Math.max(w, h)), c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
          c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
          c.toBlob(function (b) { fin(b); }, "image/jpeg", 0.72);
        } catch (e) { fin(null); }
      };
      v.src = url;
    });
  }
  function readThumb(id) {
    return getThumbDir().then(function (dir) { return dir.getFileHandle(id + ".jpg", { create: false }); }).then(function (fh) { return fh.getFile(); }).catch(function () { return null; });
  }
  function saveThumb(id, blob) {
    return getThumbDir().then(function (dir) { return dir.getFileHandle(id + ".jpg", { create: true }); }).then(function (fh) {
      return fh.createWritable();
    }).then(function (w) { return w.write(blob).then(function () { return w.close(); }); }).catch(function () {});
  }
  function removeThumb(id) {
    return getThumbDir().then(function (dir) { return dir.removeEntry(id + ".jpg").catch(function () {}); }).catch(function () {});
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
            if (blob) saveThumb(id, blob);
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
    hasFile(id).then(function (ok) {
      if (!document.body.contains(wrap)) return;
      wrap.classList.toggle("task-file-missing", !ok);
      wrap.classList.toggle("task-file-loaded", ok);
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
  }
  // Файл появился/пропал (пришёл по Wi-Fi или из облака, удалён): перерисовать его квадратики
  function refresh(id) {
    var wraps = document.querySelectorAll('.task-file-wrap[data-file-id="' + id + '"]');
    for (var i = 0; i < wraps.length; i++) {
      var w = wraps[i], name = w.getAttribute("data-file-name") || "", cat = w.getAttribute("data-file-cat") || "other";
      w.removeAttribute("data-file-ready");
      w.classList.remove("task-file-thumb", "task-file-missing", "task-file-loaded");
      w.innerHTML = iconSvg(cat, extOf(name));
    }
    if (wraps.length) hydrate(document);
  }

  // ------------------------------------------------------------------ открытие

  var viewer = null;
  function closeViewer() {
    var v = viewer;
    if (!v) return;
    viewer = null;
    try { var m = v.overlay.querySelector("video,audio"); if (m) { m.pause(); m.removeAttribute("src"); m.load(); } } catch (e) {}
    try { if (v.url) URL.revokeObjectURL(v.url); } catch (e2) {}
    if (v.overlay.parentNode) v.overlay.parentNode.removeChild(v.overlay);
  }
  function showViewer(file, name, kind) {
    closeViewer();
    var url = URL.createObjectURL(file);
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
      m.addEventListener("error", function () {
        if (failed) return;
        failed = true;
        // формат не поддержан встроенным плеером — отдаём системному выбору программы
        closeViewer();
        deps.toast("Встроенный плеер не открыл этот файл. Выберите программу.");
        openExternal(file, name);
      });
      body.appendChild(m);
    }
    overlay.addEventListener("click", function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest("[data-act]") : null;
      if (!b) return;
      var act = b.getAttribute("data-act");
      if (act === "close") { goBackOrClose(); }
      else if (act === "ext") { openExternal(file, name); }
    });
    document.body.appendChild(overlay);
    var st = { overlay: overlay, url: url, restore: null };
    st.restore = function () { if (viewer === st) closeViewer(); };
    viewer = st;
    try { if (global.AppNav && typeof global.AppNav.push === "function") global.AppNav.push(st.restore); } catch (e) {}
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

  // Открыть вложение: встроенными средствами, если умеем, иначе — выбор программы
  function open(id, name) {
    return getFileById(id).then(function (file) {
      if (!file) { deps.toast("Файл ещё не получен на это устройство."); return; }
      name = name || (file.name || "").replace(/^[a-z0-9]{8,24}__/, "") || "файл";
      var cat = categoryOf(name);
      var named = file;
      try { named = new File([file], name, { type: file.type || "" }); } catch (e) {}
      if (cat === "video") return showViewer(named, name, "video");
      if (cat === "audio") return showViewer(named, name, "audio");
      if (cat === "image" && deps.openImage) {
        var u = URL.createObjectURL(named);
        deps.openImage(u, name);
        return;
      }
      if (cat === "text" && file.size <= TEXT_VIEW_MAX) return showViewer(named, name, "text");
      if ((cat === "pdf" || /\.(epub|fb2)$/i.test(name)) && deps.openBook) {
        try { deps.openBook(named); return; } catch (e3) { log("openBook: " + (e3 && e3.message ? e3.message : e3)); }
      }
      return openExternal(named, name);
    }).catch(function (e) {
      deps.toast("Не удалось открыть файл: " + (e && e.message ? e.message : e));
    });
  }

  var clicksBound = false;
  function bindClicks() {
    if (clicksBound) return;
    clicksBound = true;
    document.addEventListener("click", function (ev) {
      var w = ev.target && ev.target.closest ? ev.target.closest(".task-file-wrap[data-file-id]") : null;
      if (!w) return;
      ev.preventDefault();
      ev.stopPropagation();
      open(w.getAttribute("data-file-id"), w.getAttribute("data-file-name") || "");
    }, true);
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && viewer) goBackOrClose();
    });
  }

  global.TaskFiles = {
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
    hydrate: hydrate,
    refresh: refresh,
    open: open,
    isImageFile: isImageFile,
    categoryOf: categoryOf,
    kindOf: kindOf,
    safeName: safeName,
    // файлы для экспорта: [{name: «<id>__<имя>», blob: File}] — без загрузки в память
    listForExport: function () {
      return listFiles().then(function (list) {
        return getDir().then(function (dir) {
          return Promise.all(list.map(function (e) {
            return dir.getFileHandle(e.file, { create: false }).then(function (fh) { return fh.getFile(); }).then(function (f) {
              return { name: e.file, blob: f };
            }).catch(function () { return null; });
          }));
        });
      }).then(function (arr) { return arr.filter(function (x) { return !!x; }); }).catch(function () { return []; });
    },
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
