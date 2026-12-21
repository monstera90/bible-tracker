// Версия: 1.0 (20.12) — файлы задач и заметок в папке приложения Windows-клиента (PLAN_WINDOWS.md, этап 2а). Порт TaskFileStore.kt и методов tf* из NativeBridge.kt.
// Файлы лежат в %LOCALAPPDATA%\LifeTracker\taskfiles\<id>\<имя>: у файла настоящий путь, страница читает его адресом ./__tf/<id>/<имя>
// с перемоткой (Range → 206), видео играет без blob-ссылок и без загрузки в память; «Открыть» отдаёт файл программе по умолчанию.
// Запись — сессиями: куски (base64) пишутся во временную папку .tmp/, на место файл встаёт только после проверки размера.
// CRC32 считается при записи и хранится в .crc.json (формат тот же, что в Android: {"<id>": [размер, crc]}).
//
// Почему мост здесь СИНХРОННЫЙ. taskfiles.js написан под синхронные методы LifeTrackerNative (tfBegin/tfAppend/… возвращают значения сразу),
// а мост LifeTrackerWin асинхронный. Чтобы не переписывать адаптер на Promise, оболочка даёт странице объект window.LifeTrackerWinSync
// с теми же методами tf*: каждый вызов — синхронный XMLHttpRequest на служебный адрес /__bridge/<метод> схемы lt (handle_sync).
// LifeTrackerNative на Windows по-прежнему НЕ создаётся (my.js и native-shell.js по нему считают, что они в APK).
// Защита адреса: нужен заголовок X-LT-Token со случайным ключом запуска; ключ вшивается только в страницы origin http://lt.localhost
// (чужие сайты во вкладках «Интернет» его не получают), ответы без CORS-заголовков.
//
// Здесь только логика без окна — она проверяется `cargo test`. Адреса и ответы собирает main.rs.

use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{BufWriter, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Mutex, MutexGuard};
use std::time::{SystemTime, UNIX_EPOCH};

use serde_json::{json, Value};

pub const DIR_NAME: &str = "taskfiles";
const TMP_DIR: &str = ".tmp";
const CRC_FILE: &str = ".crc.json";
/// Больше этого за один ответ не отдаём (ответ собирается в памяти). Страница читает кусками до 4 МБ, плеер просит «bytes=N-» и берёт, сколько дали.
pub const MAX_CHUNK: u64 = 32 * 1024 * 1024;
/// Запрос без Range для файла больше этого получает первый кусок (206), а не весь файл разом.
pub const FULL_LIMIT: u64 = 256 * 1024 * 1024;

// ------------------------------------------------------------------ CRC32 и base64 (без внешних крейтов)

const fn make_crc_table() -> [u32; 256] {
    let mut t = [0u32; 256];
    let mut n = 0usize;
    while n < 256 {
        let mut c = n as u32;
        let mut k = 0;
        while k < 8 {
            c = if c & 1 != 0 { 0xEDB8_8320 ^ (c >> 1) } else { c >> 1 };
            k += 1;
        }
        t[n] = c;
        n += 1;
    }
    t
}

static CRC_TABLE: [u32; 256] = make_crc_table();

#[derive(Clone, Copy)]
pub struct Crc32(u32);

impl Crc32 {
    pub fn new() -> Self {
        Crc32(0xFFFF_FFFF)
    }
    pub fn update(&mut self, data: &[u8]) {
        let mut c = self.0;
        for &b in data {
            c = CRC_TABLE[((c ^ b as u32) & 0xFF) as usize] ^ (c >> 8);
        }
        self.0 = c;
    }
    pub fn value(&self) -> u32 {
        self.0 ^ 0xFFFF_FFFF
    }
}

/// base64 (обычный и url-алфавит, пробелы и переводы строк пропускаются). None — недопустимый символ или данные после «=».
pub fn base64_decode(s: &str) -> Option<Vec<u8>> {
    let mut out: Vec<u8> = Vec::with_capacity(s.len() / 4 * 3 + 3);
    let mut acc: u32 = 0;
    let mut bits: u32 = 0;
    let mut pad = 0;
    for ch in s.bytes() {
        let v: u8 = match ch {
            b'A'..=b'Z' => ch - b'A',
            b'a'..=b'z' => ch - b'a' + 26,
            b'0'..=b'9' => ch - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            b'=' => {
                pad += 1;
                continue;
            }
            b' ' | b'\n' | b'\r' | b'\t' => continue,
            _ => return None,
        };
        if pad > 0 {
            return None;
        }
        acc = (acc << 6) | v as u32;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((acc >> bits) & 0xFF) as u8);
            acc &= (1u32 << bits) - 1;
        }
    }
    Some(out)
}

// ------------------------------------------------------------------ чистая логика: id, имя, Range, тип, безопасность открытия

/// id файла задачи: 8–24 знака [a-z0-9] (как ID_RE в TaskFileStore.kt). Поэтому из папки хранилища выйти по id нельзя.
pub fn valid_id(id: &str) -> bool {
    (8..=24).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
}

const RESERVED: &[&str] = &[
    "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6",
    "LPT7", "LPT8", "LPT9",
];

fn ext_tail(n: &str) -> String {
    // как EXT_TAIL в Kotlin: (\.[A-Za-z0-9]{1,8})$
    if let Some(i) = n.rfind('.') {
        let e = &n[i + 1..];
        if (1..=8).contains(&e.len()) && e.bytes().all(|b| b.is_ascii_alphanumeric()) {
            return n[i..].to_string();
        }
    }
    String::new()
}

/// Правило имени файла (то же, что safeName в taskfiles.js и TaskFileStore.safeName): без разделителей путей и служебных символов,
/// не длиннее 120 знаков с сохранением расширения. Для Windows добавлено: имя не кончается точкой или пробелом и не совпадает с именем устройства (CON, NUL, COM1…).
pub fn safe_name(raw: &str) -> String {
    let mut replaced = String::with_capacity(raw.len());
    for ch in raw.chars() {
        let bad = matches!(ch, '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|' | '\u{27e6}' | '\u{27e7}') || (ch as u32) < 0x20;
        replaced.push(if bad { '_' } else { ch });
    }
    let joined = replaced.split_whitespace().collect::<Vec<&str>>().join(" ");
    let mut n: String = joined.trim_start_matches('.').to_string();
    if n.chars().count() > 120 {
        let ext = ext_tail(&n);
        let keep = 120 - ext.chars().count();
        let head: String = n.chars().take(keep).collect();
        n = format!("{}{}", head, ext);
    }
    while n.ends_with('.') || n.ends_with(' ') {
        n.pop();
    }
    if n.is_empty() {
        n = "файл".to_string();
    }
    let stem = n.split('.').next().unwrap_or("").trim_end().to_ascii_uppercase();
    if RESERVED.contains(&stem.as_str()) {
        n = format!("_{}", n);
    }
    n
}

#[derive(Debug, PartialEq)]
pub enum RangeSpec {
    /// Заголовка нет, он непонятный или это несколько диапазонов: файл целиком.
    Full,
    /// [начало, конец] включительно.
    Part(u64, u64),
    /// Диапазон вне файла (416).
    Unsatisfiable,
}

/// Разбор заголовка Range для файла размером `size` (то же поведение, что TaskFileStore.parseRange).
pub fn parse_range(header: Option<&str>, size: u64) -> RangeSpec {
    let h = match header {
        Some(h) if size > 0 => h.trim(),
        _ => return RangeSpec::Full,
    };
    match h.get(..6) {
        Some(p) if p.eq_ignore_ascii_case("bytes=") => {}
        _ => return RangeSpec::Full,
    }
    let spec = h[6..].trim();
    if spec.contains(',') {
        return RangeSpec::Full;
    }
    let dash = match spec.find('-') {
        Some(d) => d,
        None => return RangeSpec::Full,
    };
    let a = spec[..dash].trim();
    let b = spec[dash + 1..].trim();
    if a.is_empty() {
        // «последние n байт»
        let n: u64 = match b.parse() {
            Ok(n) => n,
            Err(_) => return RangeSpec::Full,
        };
        if n == 0 {
            return RangeSpec::Unsatisfiable;
        }
        RangeSpec::Part(size.saturating_sub(n), size - 1)
    } else {
        let s: u64 = match a.parse() {
            Ok(s) => s,
            Err(_) => return RangeSpec::Full,
        };
        if s >= size {
            return RangeSpec::Unsatisfiable;
        }
        let e: u64 = if b.is_empty() {
            size - 1
        } else {
            match b.parse() {
                Ok(e) => e,
                Err(_) => return RangeSpec::Full,
            }
        };
        if e < s {
            return RangeSpec::Full;
        }
        RangeSpec::Part(s, e.min(size - 1))
    }
}

#[derive(Debug, PartialEq)]
pub enum Plan {
    /// 200, файл целиком.
    Whole,
    /// 206, [начало, конец] включительно (уже не длиннее MAX_CHUNK).
    Part(u64, u64),
    /// 416.
    Unsatisfiable,
}

/// Что отвечать на запрос файла: ответ собирается в памяти, поэтому длинные диапазоны и огромные файлы отдаются кусками (клиент просто просит следующий).
pub fn plan_response(header: Option<&str>, size: u64) -> Plan {
    match parse_range(header, size) {
        RangeSpec::Unsatisfiable => Plan::Unsatisfiable,
        RangeSpec::Part(s, e) => Plan::Part(s, e.min(s + MAX_CHUNK - 1)),
        RangeSpec::Full => {
            if size <= FULL_LIMIT {
                Plan::Whole
            } else {
                Plan::Part(0, MAX_CHUNK - 1)
            }
        }
    }
}

/// Тип содержимого файла задачи (как taskFileMime в WebAssetServer.kt; остальное — по таблице веб-части).
pub fn file_mime(name: &str) -> &'static str {
    let ext = name.rsplit_once('.').map(|(_, e)| e.to_ascii_lowercase()).unwrap_or_default();
    match ext.as_str() {
        "mp4" | "m4v" => "video/mp4",
        "mov" => "video/quicktime",
        "webm" => "video/webm",
        "mkv" => "video/x-matroska",
        "3gp" => "video/3gpp",
        "3g2" => "video/3gpp2",
        "ogv" => "video/ogg",
        "mp3" => "audio/mpeg",
        "m4a" => "audio/mp4",
        "aac" => "audio/aac",
        "ogg" | "oga" | "opus" => "audio/ogg",
        "weba" => "audio/webm",
        "wav" => "audio/wav",
        "flac" => "audio/flac",
        _ => crate::assets::mime_for(Path::new(name)),
    }
}

/// Файлы, которые Windows при «открытии» ЗАПУСТИТ (программы, скрипты, ярлыки, пакеты, документы с макросами). Файл задачи может прийти с другого
/// устройства или из облака, поэтому такие не открываются программой по умолчанию — страница в этом случае просто скачивает файл. Без расширения — тоже.
pub fn is_blocked_for_open(name: &str) -> bool {
    const BLOCKED: &[&str] = &[
        "exe", "com", "scr", "pif", "bat", "cmd", "msi", "msp", "mst", "lnk", "url", "scf", "vbs", "vbe", "js", "jse", "wsf", "wsh", "ps1", "psm1", "psd1",
        "ps1xml", "hta", "cpl", "reg", "inf", "jar", "dll", "sys", "application", "gadget", "appx", "msix", "appxbundle", "msixbundle", "appinstaller",
        "appref-ms", "msc", "chm", "settingcontent-ms", "library-ms", "docm", "dotm", "xlsm", "xltm", "xlam", "pptm", "potm", "ppam", "sldm", "py", "pyw", "rb",
        "pl", "sh", "wsc", "diagcab", "xll", "iso", "img", "vhd", "vhdx",
    ];
    match name.rsplit_once('.') {
        Some((_, e)) => BLOCKED.contains(&e.to_ascii_lowercase().as_str()),
        None => true,
    }
}

/// Открывает файл программой по умолчанию (как двойной щелчок в проводнике). Вызывать только после is_blocked_for_open.
pub fn open_with_default(path: &Path) -> bool {
    std::process::Command::new("explorer").arg(path).spawn().is_ok()
}

/// Случайный ключ запуска для служебного адреса моста. Не криптография: защита от кода чужих сайтов в iframe, а не от процессов на этом компьютере.
pub fn new_token() -> String {
    use std::collections::hash_map::RandomState;
    use std::hash::{BuildHasher, Hasher};
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    let mut out = String::new();
    for i in 0..4u64 {
        let mut h = RandomState::new().build_hasher();
        h.write_u64(i);
        h.write_u128(nanos);
        h.write_u32(std::process::id());
        out.push_str(&format!("{:016x}", h.finish()));
    }
    out
}

/// Читает `len` байт файла начиная с `start`.
pub fn read_range(path: &Path, start: u64, len: u64) -> std::io::Result<Vec<u8>> {
    let mut f = File::open(path)?;
    f.seek(SeekFrom::Start(start))?;
    let mut buf: Vec<u8> = Vec::with_capacity(len.min(MAX_CHUNK) as usize);
    f.take(len).read_to_end(&mut buf)?;
    Ok(buf)
}

// ------------------------------------------------------------------ синхронный мост для страницы

pub fn is_sync_method(m: &str) -> bool {
    matches!(m, "tfVersion" | "tfList" | "tfBegin" | "tfAppend" | "tfFinish" | "tfAbort" | "tfRemove" | "tfCrc" | "tfOpenExternal")
}

const SYNC_SCRIPT: &str = r#"
(function () {
  try { if (location.origin !== "http://lt.localhost") return; } catch (e) { return; }
  if (window.LifeTrackerWinSync) return;
  var TOKEN = "__LT_TOKEN__";
  function call(method, args) {
    var x = new XMLHttpRequest();
    x.open("POST", "/__bridge/" + method, false);
    x.setRequestHeader("X-LT-Token", TOKEN);
    x.setRequestHeader("Content-Type", "text/plain");
    x.send(JSON.stringify(args || []));
    if (x.status !== 200) throw new Error("мост " + method + ": код " + x.status);
    return JSON.parse(x.responseText).r;
  }
  function failJson(e) { return JSON.stringify({ ok: false, error: String(e && e.message ? e.message : e) }); }
  // Значения и сбои — как у Android-моста: страница (taskfiles.js) принимает «не получилось» за обычный ответ и уходит в OPFS.
  window.LifeTrackerWinSync = {
    platform: "windows",
    tfVersion: function () { try { return call("tfVersion", []) | 0; } catch (e) { return 0; } },
    tfList: function () { try { return String(call("tfList", [])); } catch (e) { return ""; } },
    tfBegin: function (id, name, total) { try { return String(call("tfBegin", [id, name, total])); } catch (e) { return failJson(e); } },
    tfAppend: function (token, b64) { try { return call("tfAppend", [token, b64]) === true; } catch (e) { return false; } },
    tfFinish: function (token, expected) { try { return String(call("tfFinish", [token, expected])); } catch (e) { return failJson(e); } },
    tfAbort: function (token) { try { call("tfAbort", [token]); } catch (e) {} },
    tfRemove: function (id) { try { return call("tfRemove", [id]) === true; } catch (e) { return false; } },
    tfCrc: function (id) { try { return String(call("tfCrc", [id])); } catch (e) { return ""; } },
    tfOpenExternal: function (id, title) { try { return call("tfOpenExternal", [id, title]) === true; } catch (e) { return false; } }
  };
})();
"#;

/// Скрипт, который оболочка вставляет в страницы вместе с моста LifeTrackerWin.
pub fn sync_init_script(token: &str) -> String {
    SYNC_SCRIPT.replace("__LT_TOKEN__", token)
}

// ------------------------------------------------------------------ хранилище

struct Session {
    id: String,
    name: String,
    total: u64,
    tmp: PathBuf,
    out: BufWriter<File>,
    crc: Crc32,
    written: u64,
}

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

fn fail(message: &str) -> String {
    json!({ "ok": false, "error": message }).to_string()
}

fn now_millis() -> u128 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0)
}

fn drop_session(s: Session) {
    let Session { out, tmp, .. } = s;
    drop(out); // файл должен быть закрыт до удаления (Windows)
    let _ = fs::remove_file(tmp);
}

fn load_crcs(root: &Path) -> HashMap<String, (u64, u32)> {
    let mut map = HashMap::new();
    let parsed = fs::read_to_string(root.join(CRC_FILE)).ok().and_then(|s| serde_json::from_str::<Value>(&s).ok());
    if let Some(Value::Object(obj)) = parsed {
        for (k, v) in obj.iter() {
            if let Some(arr) = v.as_array() {
                if arr.len() == 2 {
                    if let (Some(s), Some(c)) = (arr[0].as_u64(), arr[1].as_u64()) {
                        map.insert(k.clone(), (s, c as u32));
                    }
                }
            }
        }
    }
    map
}

fn save_crcs(root: &Path, map: &HashMap<String, (u64, u32)>) {
    // CRC — только удобство: потерянный пересчитывается по требованию, поэтому ошибки записи молча пропускаются
    let mut obj = serde_json::Map::new();
    for (k, v) in map.iter() {
        let crc = v.1 as u64;
        obj.insert(k.clone(), json!([v.0, crc]));
    }
    let _ = fs::create_dir_all(root);
    let tmp = root.join(format!("{}.tmp", CRC_FILE));
    if fs::write(&tmp, Value::Object(obj).to_string()).is_ok() {
        let _ = fs::rename(&tmp, root.join(CRC_FILE));
    }
}

pub struct TaskFileStore {
    root: PathBuf,
    sessions: Mutex<HashMap<String, Session>>,
    counter: AtomicU64,
    cleaned: AtomicBool,
    crcs: Mutex<Option<HashMap<String, (u64, u32)>>>,
}

impl TaskFileStore {
    pub fn new(root: PathBuf) -> Self {
        TaskFileStore {
            root,
            sessions: Mutex::new(HashMap::new()),
            counter: AtomicU64::new(0),
            cleaned: AtomicBool::new(false),
            crcs: Mutex::new(None),
        }
    }

    /// 2: Range для ./__tf/ отдаётся правильно (как tfVersion в Android-мосте после WebAssetServer 1.4).
    pub fn version(&self) -> i64 {
        2
    }

    fn clean_tmp_once(&self) {
        if self.cleaned.swap(true, Ordering::SeqCst) {
            return;
        }
        if let Ok(rd) = fs::read_dir(self.root.join(TMP_DIR)) {
            for e in rd.flatten() {
                let _ = fs::remove_file(e.path());
            }
        }
    }

    /// (имя, путь) файла по id или None. Id проверяется, поэтому выйти за папку нельзя.
    pub fn entry_of(&self, id: &str) -> Option<(String, PathBuf)> {
        if !valid_id(id) {
            return None;
        }
        let rd = fs::read_dir(self.root.join(id)).ok()?;
        for e in rd.flatten() {
            let p = e.path();
            if p.is_file() {
                let name = e.file_name().to_string_lossy().into_owned();
                return Some((name, p));
            }
        }
        None
    }

    fn entries(&self) -> Vec<(String, String, PathBuf)> {
        self.clean_tmp_once();
        let mut out = Vec::new();
        if let Ok(rd) = fs::read_dir(&self.root) {
            for e in rd.flatten() {
                let id = e.file_name().to_string_lossy().into_owned();
                if let Some((name, path)) = self.entry_of(&id) {
                    out.push((id, name, path));
                }
            }
        }
        out
    }

    /// JSON-массив [{id, name, size, mtime, crc}]; crc = -1, если ещё не посчитан.
    pub fn list_json(&self) -> String {
        let mut arr: Vec<Value> = Vec::new();
        for (id, name, path) in self.entries() {
            let meta = match fs::metadata(&path) {
                Ok(m) => m,
                Err(_) => continue,
            };
            let size = meta.len();
            let mtime = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|d| d.as_millis() as u64)
                .unwrap_or(0);
            let crc = self.known_crc(&id, size);
            arr.push(json!({ "id": id, "name": name, "size": size, "mtime": mtime, "crc": crc }));
        }
        Value::Array(arr).to_string()
    }

    // ---- запись сессиями

    /// Начало записи файла `id`. JSON {"ok":true,"token":"..."} или {"ok":false,"error":"..."}.
    pub fn begin(&self, id: &str, raw_name: &str, total: u64) -> String {
        if !valid_id(id) {
            return fail("неверный id файла");
        }
        self.clean_tmp_once();
        let tmp_dir = self.root.join(TMP_DIR);
        if let Err(e) = fs::create_dir_all(&tmp_dir) {
            return fail(&format!("не удалось создать папку файлов: {}", e));
        }
        let token = format!("w{}", self.counter.fetch_add(1, Ordering::SeqCst) + 1);
        let tmp = tmp_dir.join(format!("{}_{}.part", now_millis(), token));
        let file = match File::create(&tmp) {
            Ok(f) => f,
            Err(e) => return fail(&e.to_string()),
        };
        let session = Session {
            id: id.to_string(),
            name: safe_name(raw_name),
            total,
            tmp,
            out: BufWriter::with_capacity(1 << 16, file),
            crc: Crc32::new(),
            written: 0,
        };
        lock(&self.sessions).insert(token.clone(), session);
        json!({ "ok": true, "token": token }).to_string()
    }

    /// Дописывает кусок (base64). false: сессии нет, запись не удалась или файл стал больше заявленного — сессия отменяется.
    pub fn append(&self, token: &str, b64: &str) -> bool {
        match base64_decode(b64) {
            Some(bytes) => self.append_bytes(token, &bytes),
            None => {
                self.abort(token);
                false
            }
        }
    }

    /// То же для уже готовых байтов (прямой приём по Wi-Fi, lanfetch).
    pub fn append_bytes(&self, token: &str, bytes: &[u8]) -> bool {
        let mut g = lock(&self.sessions);
        let ok = match g.get_mut(token) {
            None => return false,
            Some(s) => {
                if s.total > 0 && s.written + bytes.len() as u64 > s.total {
                    false
                } else if s.out.write_all(bytes).is_err() {
                    false
                } else {
                    s.crc.update(bytes);
                    s.written += bytes.len() as u64;
                    true
                }
            }
        };
        if !ok {
            if let Some(s) = g.remove(token) {
                drop_session(s);
            }
        }
        ok
    }

    /// Отмена записи: недописанное удаляется.
    pub fn abort(&self, token: &str) {
        let taken = lock(&self.sessions).remove(token);
        if let Some(s) = taken {
            drop_session(s);
        }
    }

    fn finish_inner(&self, id: &str, name: &str, tmp: &Path, mut out: BufWriter<File>, written: u64, expected: i64) -> Result<(), String> {
        out.flush().map_err(|e| e.to_string())?;
        out.get_ref().sync_all().map_err(|e| e.to_string())?;
        drop(out);
        if expected >= 0 && written != expected as u64 {
            return Err(format!("размер не совпал: записано {}, ожидалось {}", written, expected));
        }
        let len = fs::metadata(tmp).map_err(|e| e.to_string())?.len();
        if len != written {
            return Err("файл записан не полностью".to_string());
        }
        let target_dir = self.root.join(id);
        if target_dir.is_dir() {
            fs::remove_dir_all(&target_dir).map_err(|e| format!("не удалось заменить прежний файл: {}", e))?;
        }
        fs::create_dir_all(&target_dir).map_err(|e| format!("не удалось создать папку файла: {}", e))?;
        let target = target_dir.join(name);
        if fs::rename(tmp, &target).is_err() {
            fs::copy(tmp, &target).map_err(|e| e.to_string())?;
            let _ = fs::remove_file(tmp);
        }
        let placed = fs::metadata(&target).map_err(|e| e.to_string())?.len();
        if placed != written {
            return Err("файл на месте не совпал по размеру".to_string());
        }
        Ok(())
    }

    /// Завершает запись: сверяет размер (`expected` < 0 — не сверять), ставит файл на место (прежний файл с этим id заменяется).
    /// JSON {"ok":true,"size":N,"crc":C} или {"ok":false,"error":"..."}; при ошибке недописанное удаляется.
    pub fn finish(&self, token: &str, expected: i64) -> String {
        let taken = lock(&self.sessions).remove(token);
        let s = match taken {
            Some(s) => s,
            None => return fail("нет сессии"),
        };
        let Session { id, name, tmp, out, crc, written, .. } = s;
        match self.finish_inner(&id, &name, &tmp, out, written, expected) {
            Ok(()) => {
                let c = crc.value();
                self.put_crc(&id, written, c);
                json!({ "ok": true, "size": written, "crc": c }).to_string()
            }
            Err(e) => {
                let _ = fs::remove_file(&tmp);
                fail(&e)
            }
        }
    }

    /// Удаляет файл (папку с id). true — файла больше нет.
    pub fn remove(&self, id: &str) -> bool {
        if !valid_id(id) {
            return false;
        }
        let d = self.root.join(id);
        let ok = !d.exists() || fs::remove_dir_all(&d).is_ok();
        self.drop_crc(id);
        ok
    }

    // ---- CRC32

    fn put_crc(&self, id: &str, size: u64, crc: u32) {
        let mut g = lock(&self.crcs);
        let map = g.get_or_insert_with(|| load_crcs(&self.root));
        map.insert(id.to_string(), (size, crc));
        save_crcs(&self.root, map);
    }

    fn drop_crc(&self, id: &str) {
        let mut g = lock(&self.crcs);
        let map = g.get_or_insert_with(|| load_crcs(&self.root));
        if map.remove(id).is_some() {
            save_crcs(&self.root, map);
        }
    }

    /// Сохранённый CRC32, если он посчитан для файла именно такого размера; иначе -1.
    fn known_crc(&self, id: &str, size: u64) -> i64 {
        let mut g = lock(&self.crcs);
        let map = g.get_or_insert_with(|| load_crcs(&self.root));
        match map.get(id) {
            Some(&(s, c)) if s == size => c as i64,
            _ => -1,
        }
    }

    /// CRC32 файла: из записи, а если её нет (или размер другой) — читает файл целиком и запоминает. -1 — файла нет или он не читается.
    pub fn crc(&self, id: &str) -> i64 {
        let (_, path) = match self.entry_of(id) {
            Some(e) => e,
            None => return -1,
        };
        let size = match fs::metadata(&path) {
            Ok(m) => m.len(),
            Err(_) => return -1,
        };
        let known = self.known_crc(id, size);
        if known >= 0 {
            return known;
        }
        let mut f = match File::open(&path) {
            Ok(f) => f,
            Err(_) => return -1,
        };
        let mut c = Crc32::new();
        let mut buf = vec![0u8; 1 << 16];
        loop {
            match f.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => c.update(&buf[..n]),
                Err(_) => return -1,
            }
        }
        let v = c.value();
        self.put_crc(id, size, v);
        v as i64
    }

    // ---- вызовы страницы

    /// Исполняет вызов tf* от страницы. `open` — открыть файл программой по умолчанию (в тестах подменяется).
    /// Значения и их типы повторяют Android-мост: JSON-ответы возвращаются СТРОКОЙ, которую страница сама разбирает.
    pub fn handle_sync(&self, method: &str, args: &[Value], open: &dyn Fn(&Path) -> bool) -> Result<Value, String> {
        fn s(args: &[Value], i: usize) -> &str {
            args.get(i).and_then(|v| v.as_str()).unwrap_or("")
        }
        fn n(args: &[Value], i: usize) -> f64 {
            args.get(i).and_then(|v| v.as_f64()).unwrap_or(0.0)
        }
        match method {
            "tfVersion" => Ok(json!(self.version())),
            "tfList" => Ok(Value::String(self.list_json())),
            "tfBegin" => {
                let t = n(args, 2);
                let total = if t > 0.0 { t as u64 } else { 0 };
                Ok(Value::String(self.begin(s(args, 0), s(args, 1), total)))
            }
            "tfAppend" => Ok(json!(self.append(s(args, 0), s(args, 1)))),
            "tfFinish" => {
                let e = n(args, 1);
                let expected = if e >= 0.0 { e as i64 } else { -1 };
                Ok(Value::String(self.finish(s(args, 0), expected)))
            }
            "tfAbort" => {
                self.abort(s(args, 0));
                Ok(Value::Null)
            }
            "tfRemove" => Ok(json!(self.remove(s(args, 0)))),
            "tfCrc" => {
                let c = self.crc(s(args, 0));
                Ok(Value::String(if c >= 0 { c.to_string() } else { String::new() }))
            }
            "tfOpenExternal" => {
                let opened = match self.entry_of(s(args, 0)) {
                    Some((name, path)) if !is_blocked_for_open(&name) => open(&path),
                    _ => false,
                };
                Ok(json!(opened))
            }
            other => Err(format!("метод не поддерживается: {}", other)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_root(tag: &str) -> PathBuf {
        let p = std::env::temp_dir().join(format!("lt_tf_test_{}_{}_{}", tag, std::process::id(), now_millis()));
        let _ = fs::remove_dir_all(&p);
        p
    }

    fn b64(data: &[u8]) -> String {
        const T: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let mut out = String::new();
        for ch in data.chunks(3) {
            let b = [ch[0], *ch.get(1).unwrap_or(&0), *ch.get(2).unwrap_or(&0)];
            let n = ((b[0] as u32) << 16) | ((b[1] as u32) << 8) | b[2] as u32;
            out.push(T[((n >> 18) & 63) as usize] as char);
            out.push(T[((n >> 12) & 63) as usize] as char);
            out.push(if ch.len() > 1 { T[((n >> 6) & 63) as usize] as char } else { '=' });
            out.push(if ch.len() > 2 { T[(n & 63) as usize] as char } else { '=' });
        }
        out
    }

    fn token_of(json_str: &str) -> String {
        let v: Value = serde_json::from_str(json_str).unwrap();
        assert_eq!(v["ok"], json!(true), "{}", json_str);
        v["token"].as_str().unwrap().to_string()
    }

    #[test]
    fn crc32_known_value() {
        let mut c = Crc32::new();
        c.update(b"123456789");
        assert_eq!(c.value(), 0xCBF4_3926);
        let mut c2 = Crc32::new();
        c2.update(b"1234");
        c2.update(b"56789");
        assert_eq!(c2.value(), 0xCBF4_3926);
    }

    #[test]
    fn base64_roundtrip_and_errors() {
        assert_eq!(base64_decode("").unwrap(), Vec::<u8>::new());
        assert_eq!(base64_decode("TWFu").unwrap(), b"Man");
        assert_eq!(base64_decode("TWE=").unwrap(), b"Ma");
        assert_eq!(base64_decode("TQ==").unwrap(), b"M");
        assert_eq!(base64_decode("TW\nFu").unwrap(), b"Man");
        for len in 0..40usize {
            let data: Vec<u8> = (0..len).map(|i| (i * 37 + 11) as u8).collect();
            assert_eq!(base64_decode(&b64(&data)).unwrap(), data, "len {}", len);
        }
        assert!(base64_decode("TW!u").is_none());
        assert!(base64_decode("TQ==TQ==").is_none());
    }

    #[test]
    fn ids() {
        assert!(valid_id("abcdefgh"));
        assert!(valid_id("a1b2c3d4e5f6g7h8i9j0k1l2"));
        assert!(!valid_id("abcdefg")); // 7 знаков
        assert!(!valid_id("a1b2c3d4e5f6g7h8i9j0k1l2m")); // 25 знаков
        assert!(!valid_id("ABCDEFGH"));
        assert!(!valid_id("../abcdefgh"));
        assert!(!valid_id("abcd/efgh"));
        assert!(!valid_id(".tmp"));
        assert!(!valid_id(""));
    }

    #[test]
    fn names() {
        assert_eq!(safe_name("отчёт 2026.pdf"), "отчёт 2026.pdf");
        assert_eq!(safe_name("a/b\\c:d*e?f\"g<h>i|j.txt"), "a_b_c_d_e_f_g_h_i_j.txt");
        assert_eq!(safe_name("  много    пробелов  .mp4 "), "много пробелов .mp4");
        assert_eq!(safe_name("...скрытый"), "скрытый");
        assert_eq!(safe_name(""), "файл");
        assert_eq!(safe_name("   "), "файл");
        assert_eq!(safe_name("name."), "name");
        assert_eq!(safe_name("CON"), "_CON");
        assert_eq!(safe_name("nul.txt"), "_nul.txt");
        assert_eq!(safe_name("com1"), "_com1");
        assert_eq!(safe_name("console.txt"), "console.txt");
        let long = format!("{}.mp4", "я".repeat(300));
        let n = safe_name(&long);
        assert_eq!(n.chars().count(), 120);
        assert!(n.ends_with(".mp4"));
    }

    #[test]
    fn ranges() {
        assert_eq!(parse_range(None, 100), RangeSpec::Full);
        assert_eq!(parse_range(Some("bytes=0-9"), 0), RangeSpec::Full);
        assert_eq!(parse_range(Some("bytes=0-9"), 100), RangeSpec::Part(0, 9));
        assert_eq!(parse_range(Some("BYTES=10-"), 100), RangeSpec::Part(10, 99));
        assert_eq!(parse_range(Some("bytes=90-500"), 100), RangeSpec::Part(90, 99));
        assert_eq!(parse_range(Some("bytes=-10"), 100), RangeSpec::Part(90, 99));
        assert_eq!(parse_range(Some("bytes=-500"), 100), RangeSpec::Part(0, 99));
        assert_eq!(parse_range(Some("bytes=-0"), 100), RangeSpec::Unsatisfiable);
        assert_eq!(parse_range(Some("bytes=100-"), 100), RangeSpec::Unsatisfiable);
        assert_eq!(parse_range(Some("bytes=0-1,5-6"), 100), RangeSpec::Full);
        assert_eq!(parse_range(Some("bytes=9-3"), 100), RangeSpec::Full);
        assert_eq!(parse_range(Some("bytes=abc"), 100), RangeSpec::Full);
        assert_eq!(parse_range(Some("items=0-1"), 100), RangeSpec::Full);
        assert_eq!(parse_range(Some("байты=0-1"), 100), RangeSpec::Full);
    }

    #[test]
    fn response_plans() {
        assert_eq!(plan_response(None, 10), Plan::Whole);
        assert_eq!(plan_response(Some("bytes=2-4"), 10), Plan::Part(2, 4));
        assert_eq!(plan_response(Some("bytes=20-"), 10), Plan::Unsatisfiable);
        // «bytes=0-» у огромного файла урезается до куска
        let big = 10 * 1024 * 1024 * 1024u64;
        assert_eq!(plan_response(Some("bytes=0-"), big), Plan::Part(0, MAX_CHUNK - 1));
        assert_eq!(plan_response(Some("bytes=100-"), big), Plan::Part(100, 100 + MAX_CHUNK - 1));
        assert_eq!(plan_response(None, big), Plan::Part(0, MAX_CHUNK - 1));
        // кусок, который помещается, не трогается
        assert_eq!(plan_response(Some("bytes=0-4194303"), big), Plan::Part(0, 4 * 1024 * 1024 - 1));
    }

    #[test]
    fn mime_types() {
        assert_eq!(file_mime("a.MP4"), "video/mp4");
        assert_eq!(file_mime("a.mov"), "video/quicktime");
        assert_eq!(file_mime("a.m4a"), "audio/mp4");
        assert_eq!(file_mime("a.pdf"), "application/pdf");
        assert_eq!(file_mime("noext"), "application/octet-stream");
    }

    #[test]
    fn dangerous_files_are_not_opened() {
        for n in ["setup.exe", "run.BAT", "a.cmd", "x.ps1", "x.vbs", "x.js", "x.lnk", "x.msi", "x.docm", "x.hta", "x.jar", "x.scr", "noext"] {
            assert!(is_blocked_for_open(n), "{}", n);
        }
        for n in ["video.mp4", "doc.pdf", "a.docx", "a.xlsx", "photo.jpg", "notes.txt", "book.epub"] {
            assert!(!is_blocked_for_open(n), "{}", n);
        }
    }

    #[test]
    fn token_is_random_hex() {
        let a = new_token();
        let b = new_token();
        assert_eq!(a.len(), 64);
        assert!(a.bytes().all(|c| c.is_ascii_hexdigit()));
        assert_ne!(a, b);
    }

    #[test]
    fn sync_script_carries_token_only() {
        let s = sync_init_script("abc123");
        assert!(s.contains("\"abc123\""));
        assert!(!s.contains("__LT_TOKEN__"));
        assert!(s.contains("http://lt.localhost"));
    }

    #[test]
    fn write_list_read_crc_remove() {
        let root = temp_root("full");
        let st = TaskFileStore::new(root.clone());
        let data: Vec<u8> = (0..5000u32).map(|i| (i % 251) as u8).collect();

        let token = token_of(&st.begin("abcdefgh1", "Видео: тест?.mp4", data.len() as u64));
        assert!(st.append(&token, &b64(&data[..3000])));
        assert!(st.append(&token, &b64(&data[3000..])));
        let fin: Value = serde_json::from_str(&st.finish(&token, data.len() as i64)).unwrap();
        assert_eq!(fin["ok"], json!(true));
        let mut c = Crc32::new();
        c.update(&data);
        assert_eq!(fin["crc"].as_u64().unwrap(), c.value() as u64);
        assert_eq!(fin["size"].as_u64().unwrap(), data.len() as u64);

        let (name, path) = st.entry_of("abcdefgh1").unwrap();
        assert_eq!(name, "Видео_ тест_.mp4");
        assert_eq!(fs::read(&path).unwrap(), data);
        assert_eq!(read_range(&path, 100, 50).unwrap(), data[100..150].to_vec());
        assert_eq!(read_range(&path, 4990, 500).unwrap(), data[4990..].to_vec());

        let list: Value = serde_json::from_str(&st.list_json()).unwrap();
        let arr = list.as_array().unwrap();
        assert_eq!(arr.len(), 1);
        assert_eq!(arr[0]["id"], json!("abcdefgh1"));
        assert_eq!(arr[0]["size"].as_u64().unwrap(), 5000);
        assert_eq!(arr[0]["crc"].as_i64().unwrap(), c.value() as i64);

        // CRC переживает «перезапуск» (новое хранилище на той же папке)
        let st2 = TaskFileStore::new(root.clone());
        assert_eq!(st2.crc("abcdefgh1"), c.value() as i64);

        // замена файла с тем же id другим именем: прежний уходит
        let t2 = token_of(&st2.begin("abcdefgh1", "новый.txt", 3));
        assert!(st2.append(&t2, &b64(b"abc")));
        let f2: Value = serde_json::from_str(&st2.finish(&t2, 3)).unwrap();
        assert_eq!(f2["ok"], json!(true));
        let (name2, _) = st2.entry_of("abcdefgh1").unwrap();
        assert_eq!(name2, "новый.txt");
        assert_eq!(fs::read_dir(root.join("abcdefgh1")).unwrap().count(), 1);

        assert!(st2.remove("abcdefgh1"));
        assert!(st2.entry_of("abcdefgh1").is_none());
        assert_eq!(st2.crc("abcdefgh1"), -1);
        assert_eq!(st2.list_json(), "[]");
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn size_checks_and_abort() {
        let root = temp_root("sizes");
        let st = TaskFileStore::new(root.clone());

        // больше заявленного — запись отменяется
        let t = token_of(&st.begin("idsize001", "a.bin", 4));
        assert!(!st.append(&t, &b64(b"12345")));
        assert!(!st.append(&t, &b64(b"1"))); // сессии уже нет
        assert!(st.entry_of("idsize001").is_none());

        // меньше ожидаемого — завершение отвергается, файла нет
        let t = token_of(&st.begin("idsize002", "a.bin", 0));
        assert!(st.append(&t, &b64(b"123")));
        let r: Value = serde_json::from_str(&st.finish(&t, 10)).unwrap();
        assert_eq!(r["ok"], json!(false));
        assert!(st.entry_of("idsize002").is_none());

        // без сверки (expected < 0)
        let t = token_of(&st.begin("idsize003", "a.bin", 0));
        assert!(st.append(&t, &b64(b"123")));
        let r: Value = serde_json::from_str(&st.finish(&t, -1)).unwrap();
        assert_eq!(r["ok"], json!(true));

        // abort убирает недописанное
        let t = token_of(&st.begin("idsize004", "a.bin", 0));
        assert!(st.append(&t, &b64(b"123")));
        st.abort(&t);
        assert!(st.entry_of("idsize004").is_none());
        let r: Value = serde_json::from_str(&st.finish(&t, -1)).unwrap();
        assert_eq!(r["ok"], json!(false));

        // плохой base64 отменяет сессию
        let t = token_of(&st.begin("idsize005", "a.bin", 0));
        assert!(!st.append(&t, "%%%"));
        assert!(!st.append(&t, &b64(b"1")));

        // неверный id
        let r: Value = serde_json::from_str(&st.begin("../x", "a.bin", 0)).unwrap();
        assert_eq!(r["ok"], json!(false));
        assert!(!st.remove("../x"));
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn tmp_leftovers_are_cleaned_on_first_use() {
        let root = temp_root("tmp");
        fs::create_dir_all(root.join(TMP_DIR)).unwrap();
        fs::write(root.join(TMP_DIR).join("old.part"), b"x").unwrap();
        let st = TaskFileStore::new(root.clone());
        assert_eq!(st.list_json(), "[]");
        assert!(!root.join(TMP_DIR).join("old.part").exists());
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn sync_calls_match_android_contract() {
        let root = temp_root("sync");
        let st = TaskFileStore::new(root.clone());
        let never_open = |_: &Path| -> bool { panic!("файл не должен открываться") };
        let opened = std::cell::Cell::new(false);
        let fake_open = |_: &Path| -> bool {
            opened.set(true);
            true
        };

        assert_eq!(st.handle_sync("tfVersion", &[], &never_open).unwrap(), json!(2));
        assert_eq!(st.handle_sync("tfList", &[], &never_open).unwrap(), json!("[]"));

        let b = st.handle_sync("tfBegin", &[json!("idsync001"), json!("v.mp4"), json!(4.0)], &never_open).unwrap();
        let token = token_of(b.as_str().unwrap());
        assert_eq!(st.handle_sync("tfAppend", &[json!(token), json!(b64(b"abcd"))], &never_open).unwrap(), json!(true));
        let f = st.handle_sync("tfFinish", &[json!(token), json!(4.0)], &never_open).unwrap();
        let fv: Value = serde_json::from_str(f.as_str().unwrap()).unwrap();
        assert_eq!(fv["ok"], json!(true));

        let crc = st.handle_sync("tfCrc", &[json!("idsync001")], &never_open).unwrap();
        assert!(!crc.as_str().unwrap().is_empty());
        assert_eq!(st.handle_sync("tfCrc", &[json!("nope00000")], &never_open).unwrap(), json!(""));

        assert_eq!(st.handle_sync("tfOpenExternal", &[json!("idsync001"), json!("v.mp4")], &fake_open).unwrap(), json!(true));
        assert!(opened.get());
        assert_eq!(st.handle_sync("tfOpenExternal", &[json!("nope00000"), json!("x")], &never_open).unwrap(), json!(false));

        // исполняемый файл не открывается программой по умолчанию
        let b = st.handle_sync("tfBegin", &[json!("idsync002"), json!("setup.exe"), json!(0)], &never_open).unwrap();
        let token = token_of(b.as_str().unwrap());
        assert_eq!(st.handle_sync("tfAppend", &[json!(token), json!(b64(b"MZ"))], &never_open).unwrap(), json!(true));
        st.handle_sync("tfFinish", &[json!(token), json!(-1)], &never_open).unwrap();
        assert_eq!(st.handle_sync("tfOpenExternal", &[json!("idsync002"), json!("setup.exe")], &never_open).unwrap(), json!(false));

        assert_eq!(st.handle_sync("tfRemove", &[json!("idsync001")], &never_open).unwrap(), json!(true));
        assert!(st.handle_sync("tfNoSuch", &[], &never_open).is_err());
        assert!(is_sync_method("tfBegin") && !is_sync_method("openExternal"));
        let _ = fs::remove_dir_all(&root);
    }
}
