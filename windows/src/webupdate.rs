// Версия: 1.1 (23.12) — `set_cloud_off`: при отключённой синхронизации через интернет фоновая проверка не идёт, кнопка работает.
// Версия: 1.0 (20.12) — живое обновление веб-части Windows-клиента (порт WebUpdater.kt из Android-оболочки, PLAN_WINDOWS.md, этап 4).
//
// Как это работает (так же, как в Android):
//  1. Проверка: скачивается version.json из последнего GitHub Release ({version, url, sha256, minApk, minWin}).
//  2. Если версия новее известных (встроенной в www/, активной, ожидающей), zip скачивается, проверяется sha256, распаковывается
//     в %LOCALAPPDATA%\LifeTracker\web\<версия>.tmp (защита от zip-slip) и переименовывается в <версия>. Версия записывается как
//     «ожидающая» (pending). Работающая страница не меняется.
//  3. При СЛЕДУЮЩЕМ запуске (start_launch) ожидающая версия становится активной и идёт «пробным» запуском (trial). Страница после
//     старта вызывает LifeTrackerWin.call("appReady", [версия]) — пробный запуск подтверждён.
//  4. Нет подтверждения (MAX_TRIAL_STARTS запусков подряд или сторож main.rs за 40 с при открытом окне) — версия помечается
//     неудачной (bad) с причиной, указатель откатывается на последнюю рабочую (lastGood), а без неё — на встроенный www/.
//  5. Хранятся только активная, последняя рабочая и ожидающая версии, остальные папки удаляются.
// Состояние: web\state.json (запись атомарная). Данные приложения (localStorage, IndexedDB, OPFS) не затрагиваются: адрес
// http://lt.localhost/ не меняется.
// Отличие от Android: «перезапуск» после скачивания — это start_launch() + перезагрузка страницы в том же процессе (main.rs, UserEvent::Reload).
// Ограничение minWin: если новой веб-части нужна оболочка новее (номер сборки windows.yml, tools/min-win.txt), версия не скачивается,
// а страница получает needApk (поле названо как в Android, чтобы вкладка «Проверка обновлений» работала без изменений).

use std::cmp::Ordering;
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering as AtomicOrdering};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};

use crate::net;

/// Репозиторий зашит намеренно: адрес архива из version.json принимается только отсюда.
pub const REPO: &str = "monstera90/bible-tracker";
pub const VERSION_URL: &str = "https://github.com/monstera90/bible-tracker/releases/latest/download/version.json";
pub const ZIP_URL_PREFIX: &str = "https://github.com/monstera90/bible-tracker/releases/download/";

const MIN_CHECK_GAP: Duration = Duration::from_secs(15 * 60);
const MAX_ZIP_BYTES: u64 = 40 * 1024 * 1024;
const MAX_UNPACKED_BYTES: u64 = 120 * 1024 * 1024;
const MAX_ENTRIES: usize = 1000;
const MAX_BAD: usize = 20;
/// Столько запусков подряд пробная версия может не дойти до appReady, прежде чем её признают неудачной.
pub const MAX_TRIAL_STARTS: u32 = 3;

/// Номер сборки оболочки (exe): windows.yml передаёт github.run_number в LT_BUILD. 0 — локальная сборка, ограничение minWin тогда не действует.
pub fn shell_build() -> u64 {
    option_env!("LT_BUILD").and_then(|s| s.trim().parse::<u64>().ok()).unwrap_or(0)
}

pub fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

/// "0.38.41" и "V0.38.41" приводятся к "v0.38.41"; всё, что не похоже на версию, даёт None.
pub fn normalize_version(raw: &str) -> Option<String> {
    let t = raw.trim().to_lowercase();
    if t.is_empty() {
        return None;
    }
    let v = if t.starts_with('v') { t } else { format!("v{t}") };
    let body = &v[1..];
    let parts: Vec<&str> = body.split('.').collect();
    if parts.len() < 2 || parts.len() > 4 {
        return None;
    }
    if parts.iter().all(|p| !p.is_empty() && p.bytes().all(|b| b.is_ascii_digit())) {
        Some(v)
    } else {
        None
    }
}

fn version_parts(v: &str) -> Vec<u64> {
    v.trim_start_matches('v').split('.').map(|p| p.parse::<u64>().unwrap_or(0)).collect()
}

/// Сравнение по числам: v0.38.9 < v0.38.10.
pub fn compare_versions(a: &str, b: &str) -> Ordering {
    let pa = version_parts(a);
    let pb = version_parts(b);
    let n = pa.len().max(pb.len());
    for i in 0..n {
        let x = pa.get(i).copied().unwrap_or(0);
        let y = pb.get(i).copied().unwrap_or(0);
        if x != y {
            return x.cmp(&y);
        }
    }
    Ordering::Equal
}

// ---------------------------------------------------------------- состояние

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct State {
    pub active: Option<String>,
    pub last_good: Option<String>,
    pub pending: Option<String>,
    pub trial: Option<String>,
    pub bad: Vec<String>,
    /// Сколько запусков подряд пробная версия не подтвердила запуск.
    pub tries: u32,
    /// Версия из bad → причина.
    pub why: BTreeMap<String, String>,
}

fn norm_opt(o: &Option<String>) -> Option<String> {
    o.as_deref().and_then(normalize_version)
}

impl State {
    fn normalized(mut self) -> State {
        self.active = norm_opt(&self.active);
        self.last_good = norm_opt(&self.last_good);
        self.pending = norm_opt(&self.pending);
        self.trial = norm_opt(&self.trial);
        let mut bad: Vec<String> = Vec::new();
        for b in &self.bad {
            if let Some(v) = normalize_version(b) {
                if !bad.contains(&v) {
                    bad.push(v);
                }
            }
        }
        self.bad = bad;
        self
    }

    /// Битый или отсутствующий файл состояния — пустое состояние (работает встроенный бандл).
    fn load_from(root: &Path) -> State {
        fs::read_to_string(root.join("state.json"))
            .ok()
            .and_then(|raw| serde_json::from_str::<State>(&raw).ok())
            .map(State::normalized)
            .unwrap_or_default()
    }

    fn save_to(&self, root: &Path) -> Result<(), String> {
        fs::create_dir_all(root).map_err(|e| format!("не удалось создать папку состояния: {e}"))?;
        let mut copy = self.clone();
        while copy.bad.len() > MAX_BAD {
            let dropped = copy.bad.remove(0);
            copy.why.remove(&dropped);
        }
        let keep_bad = copy.bad.clone();
        copy.why.retain(|k, _| keep_bad.contains(k));
        let text = serde_json::to_string(&copy).map_err(|e| format!("состояние не сериализуется: {e}"))?;
        let tmp = root.join("state.json.tmp");
        let dst = root.join("state.json");
        fs::write(&tmp, text).map_err(|e| format!("не удалось записать state.json: {e}"))?;
        fs::rename(&tmp, &dst).map_err(|e| format!("не удалось записать state.json: {e}"))
    }
}

fn add_bad(s: &mut State, version: &str, reason: &str) {
    if !s.bad.iter().any(|b| b == version) {
        s.bad.push(version.to_string());
    }
    s.why.insert(version.to_string(), reason.to_string());
}

fn is_valid_bundle(d: &Path) -> bool {
    d.is_dir() && d.join("index.html").is_file() && d.join("my.js").is_file() && d.join("version.json").is_file()
}

fn read_version_file(f: &Path) -> Option<String> {
    let raw = fs::read_to_string(f).ok()?;
    let v: Value = serde_json::from_str(&raw).ok()?;
    v.get("version").and_then(|x| x.as_str()).and_then(normalize_version)
}

/// Что происходит при запуске приложения (аналог начала startLaunch в WebUpdater.kt): устаревшее отбрасывается, неподтверждённая
/// пробная версия получает ещё попытку или признаётся неудачной, ожидающая версия становится активной и идёт пробным запуском.
/// `valid(версия)` — лежит ли на диске целый бандл этой версии.
pub fn plan_launch(s: &mut State, builtin: Option<&str>, valid: &dyn Fn(&str) -> bool) {
    // Встроенный бандл не старше скачанных: после обновления exe скачанное не должно откатывать веб.
    let obsolete = |v: &Option<String>| -> bool {
        match (v.as_deref(), builtin) {
            (Some(v), Some(b)) => compare_versions(v, b) != Ordering::Greater,
            _ => false,
        }
    };
    if obsolete(&s.active) {
        s.active = None;
    }
    if obsolete(&s.last_good) {
        s.last_good = None;
    }
    if obsolete(&s.pending) {
        s.pending = None;
    }
    if s.trial.is_some() && s.trial != s.active {
        s.trial = None;
        s.tries = 0;
    }

    // Пробная версия не подтвердила запуск с прошлого раза. Это ещё не приговор: окно могли закрыть, процесс убить.
    // Версия идёт пробным запуском снова и признаётся неудачной, когда MAX_TRIAL_STARTS запусков подряд не дошли до appReady.
    if let Some(failed) = s.trial.clone() {
        s.tries += 1;
        if s.tries >= MAX_TRIAL_STARTS {
            add_bad(s, &failed, &format!("не подтвердила запуск за {MAX_TRIAL_STARTS} запуска подряд"));
            if s.active.as_deref() == Some(failed.as_str()) {
                s.active = s.last_good.clone();
            }
            s.trial = None;
            s.tries = 0;
        }
    }

    if let Some(a) = s.active.clone() {
        if !valid(&a) {
            s.active = None;
        }
    }
    if let Some(g) = s.last_good.clone() {
        if !valid(&g) {
            s.last_good = None;
        }
    }

    // Ожидающая версия становится активной и идёт пробным запуском.
    if let Some(p) = s.pending.take() {
        let newer = match s.active.as_deref() {
            None => true,
            Some(cur) => compare_versions(&p, cur) == Ordering::Greater,
        };
        if !s.bad.contains(&p) && newer && valid(&p) {
            if s.trial.is_none() {
                s.last_good = s.active.clone(); // активная ещё не подтверждена — рабочей её не считаем
            }
            s.active = Some(p.clone());
            s.trial = Some(p);
            s.tries = 0;
        }
    }
}

// ---------------------------------------------------------------- обновлятор

#[derive(Default)]
struct Inner {
    /// Версия бандла, который раздаётся в этом запуске (None — встроенный).
    served: Option<String>,
    last_result: String,
    check_seq: u64,
    latest: String,
    need_win: u64,
    last_check_wall: u64,
    last_check_at: Option<Instant>,
}

pub struct Updater {
    web_root: PathBuf,
    builtin_dir: PathBuf,
    builtin_version: Option<String>,
    io: Mutex<()>,
    inner: Mutex<Inner>,
    busy: AtomicBool,
}

impl Updater {
    pub fn new(web_root: PathBuf, builtin_dir: PathBuf) -> Arc<Updater> {
        let builtin_version = read_version_file(&builtin_dir.join("version.json"));
        Arc::new(Updater {
            web_root,
            builtin_dir,
            builtin_version,
            io: Mutex::new(()),
            inner: Mutex::new(Inner { last_result: "проверок ещё не было".to_string(), ..Default::default() }),
            busy: AtomicBool::new(false),
        })
    }

    fn io_lock(&self) -> MutexGuard<'_, ()> {
        self.io.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn inner(&self) -> MutexGuard<'_, Inner> {
        self.inner.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn load(&self) -> State {
        State::load_from(&self.web_root)
    }

    fn save(&self, s: &State) -> Result<(), String> {
        s.save_to(&self.web_root)
    }

    /// Оставляет только активную, последнюю рабочую и ожидающую версии; остальное (в т.ч. хвосты загрузок) удаляет.
    fn cleanup(&self, s: &State) {
        if self.busy.load(AtomicOrdering::SeqCst) {
            return;
        }
        let keep: Vec<&String> = [&s.active, &s.last_good, &s.pending].into_iter().flatten().collect();
        let Ok(rd) = fs::read_dir(&self.web_root) else { return };
        for item in rd.flatten() {
            let name = item.file_name().to_string_lossy().to_string();
            if name == "state.json" {
                continue;
            }
            let path = item.path();
            if path.is_dir() {
                if keep.iter().any(|k| **k == name) {
                    continue;
                }
                let _ = fs::remove_dir_all(&path);
            } else {
                let _ = fs::remove_file(&path);
            }
        }
    }

    /// Вызывается при старте приложения и при «перезапуске» после обновления, ДО загрузки страницы. Применяет ожидающую версию,
    /// откатывает неподтверждённую пробную и возвращает папку, из которой надо раздавать веб-часть (активный бандл или встроенный www/).
    pub fn start_launch(&self) -> PathBuf {
        let _g = self.io_lock();
        let mut s = self.load();
        let root = self.web_root.clone();
        plan_launch(&mut s, self.builtin_version.as_deref(), &|v| is_valid_bundle(&root.join(v)));
        self.cleanup(&s);
        let _ = self.save(&s);
        self.inner().served = s.active.clone();
        match &s.active {
            Some(a) => self.web_root.join(a),
            None => self.builtin_dir.clone(),
        }
    }

    /// Страница сообщает, что запустилась. Подтверждает пробный запуск, если версия совпадает с раздаваемой.
    pub fn confirm(&self, version: &str) -> bool {
        let Some(v) = normalize_version(version) else { return false };
        let _g = self.io_lock();
        let mut s = self.load();
        let served = self.inner().served.clone();
        if s.trial.as_deref() != Some(v.as_str()) || served.as_deref() != Some(v.as_str()) {
            return false;
        }
        s.trial = None;
        s.tries = 0;
        self.save(&s).is_ok()
    }

    /// true, если в этом запуске идёт пробный запуск скачанной версии (ждём appReady).
    pub fn has_trial(&self) -> bool {
        let _g = self.io_lock();
        let s = self.load();
        let served = self.inner().served.clone();
        s.trial.is_some() && s.trial == served
    }

    /// Сторож: подтверждения нет слишком долго при открытом окне. Версия помечается неудачной (с причиной), указатель откатывается.
    pub fn fail_trial(&self, reason: &str) -> bool {
        let _g = self.io_lock();
        let mut s = self.load();
        let Some(t) = s.trial.clone() else { return false };
        let served = self.inner().served.clone();
        if served.as_deref() != Some(t.as_str()) {
            return false;
        }
        add_bad(&mut s, &t, reason);
        if s.active.as_deref() == Some(t.as_str()) {
            s.active = s.last_good.clone();
        }
        s.trial = None;
        s.tries = 0;
        self.save(&s).is_ok()
    }

    // ------------------------------------------------------------ проверка и загрузка

    /// Проверка в отдельном потоке (не чаще раза в 15 минут, если не force).
    pub fn check_in_background(self: &Arc<Self>, force: bool) {
        if self.busy.load(AtomicOrdering::SeqCst) {
            return;
        }
        if !force {
            if let Some(t) = self.inner().last_check_at {
                if t.elapsed() < MIN_CHECK_GAP {
                    return;
                }
            }
        }
        let me = Arc::clone(self);
        let _ = std::thread::Builder::new().name("web-updater".to_string()).spawn(move || {
            let _ = me.check_and_download(force);
        });
    }

    /// Фоновая проверка: через 15 с после старта и затем раз в час (внутри — защита «не чаще раза в 15 минут»).
    /// Файл-пометка «синхронизация через интернет отключена»: лежит рядом с папкой web (её cleanup() чистит).
    fn cloud_off_flag(&self) -> PathBuf {
        self.web_root.with_file_name("cloud-off")
    }

    pub fn set_cloud_off(&self, on: bool) {
        let flag = self.cloud_off_flag();
        if on {
            if let Some(dir) = flag.parent() {
                let _ = fs::create_dir_all(dir);
            }
            let _ = fs::write(flag, b"1");
        } else {
            let _ = fs::remove_file(flag);
        }
    }

    pub fn spawn_background(self: &Arc<Self>) {
        let me = Arc::clone(self);
        let _ = std::thread::Builder::new().name("web-updater-loop".to_string()).spawn(move || {
            std::thread::sleep(Duration::from_secs(15));
            loop {
                let _ = me.check_and_download(false);
                std::thread::sleep(Duration::from_secs(60 * 60));
            }
        });
    }

    /// Синхронная проверка и загрузка (не из потока интерфейса). Возвращает текст результата.
    pub fn check_and_download(&self, force: bool) -> String {
        if self.busy.compare_exchange(false, true, AtomicOrdering::SeqCst, AtomicOrdering::SeqCst).is_err() {
            return "проверка уже идёт".to_string();
        }
        let out = self.check_locked(force);
        self.busy.store(false, AtomicOrdering::SeqCst);
        out
    }

    fn check_locked(&self, force: bool) -> String {
        if !force && self.cloud_off_flag().exists() {
            return "пропущено: синхронизация через интернет отключена".to_string();
        }
        if !force {
            if let Some(t) = self.inner().last_check_at {
                if t.elapsed() < MIN_CHECK_GAP {
                    return "пропущено: проверяли недавно".to_string();
                }
            }
        }
        self.inner().last_check_at = Some(Instant::now());
        let result = match self.do_check(force) {
            Ok(t) => t,
            Err(e) => format!("ошибка: {e}"),
        };
        let mut g = self.inner();
        g.last_result = result.clone();
        g.last_check_wall = now_ms();
        g.check_seq += 1;
        result
    }

    fn do_check(&self, force: bool) -> Result<String, String> {
        fs::create_dir_all(&self.web_root).map_err(|e| format!("не удалось создать папку веб-части: {e}"))?;
        self.inner().need_win = 0;
        let text = net::fetch_text(VERSION_URL, 64 * 1024, "application/json")?;
        let info: Value = serde_json::from_str(&text).map_err(|e| format!("version.json не разобран: {e}"))?;
        let ver = info
            .get("version")
            .and_then(|v| v.as_str())
            .and_then(normalize_version)
            .ok_or_else(|| "в version.json нет корректной версии".to_string())?;
        let url = info.get("url").and_then(|v| v.as_str()).unwrap_or("").to_string();
        if !net::url_allowed(&url, ZIP_URL_PREFIX, ".zip") {
            return Err(format!("адрес архива не из {ZIP_URL_PREFIX}"));
        }
        let sha = info.get("sha256").and_then(|v| v.as_str()).unwrap_or("").trim().to_lowercase();
        if !net::is_sha256(&sha) {
            return Err("в version.json нет корректного sha256".to_string());
        }
        self.inner().latest = ver.clone();
        let min_win = info.get("minWin").and_then(|v| v.as_u64()).unwrap_or(0);

        let s = {
            let _g = self.io_lock();
            self.load()
        };
        let mut known: Option<String> = None;
        for v in [self.builtin_version.clone(), s.active.clone(), s.pending.clone()].into_iter().flatten() {
            known = match known {
                Some(k) if compare_versions(&v, &k) != Ordering::Greater => Some(k),
                _ => Some(v),
            };
        }
        if let Some(k) = &known {
            if compare_versions(&ver, k) != Ordering::Greater {
                return Ok(format!("актуально: у приложения {k}, на GitHub {ver}"));
            }
        }
        if s.bad.contains(&ver) {
            if !force {
                let why = s.why.get(&ver).cloned().unwrap_or_else(|| "причина не записана".to_string());
                return Ok(format!("версия {ver} не запустилась на этом компьютере ({why}), пропускаем; ручная проверка попробует ещё раз"));
            }
            // Человек сам нажал «Проверить обновления»: пометку снимаем и пробуем версию заново.
            let _g = self.io_lock();
            let mut st = self.load();
            st.bad.retain(|b| b != &ver);
            st.why.remove(&ver);
            self.save(&st)?;
        }
        let installed = shell_build();
        if min_win > 0 && installed > 0 && installed < min_win {
            self.inner().need_win = min_win;
            return Ok(format!("для версии {ver} нужно обновить приложение (нужна сборка {min_win}, у вас {installed})"));
        }

        let zip = self.web_root.join(format!("{ver}.zip"));
        let downloaded = net::download_file(&url, &zip, MAX_ZIP_BYTES, Some(&sha), &mut |_, _| {});
        let installed_ok = match downloaded {
            Ok(()) => self.install_from_zip(&zip, &ver),
            Err(e) => Err(e),
        };
        let _ = fs::remove_file(&zip);
        installed_ok?;
        {
            let _g = self.io_lock();
            let mut st = self.load();
            st.pending = Some(ver.clone());
            self.save(&st)?;
        }
        Ok(format!("скачано {ver}, применится при следующем запуске"))
    }

    /// Распаковывает zip в web\<версия>.tmp, проверяет содержимое и переименовывает в web\<версия>. При ошибке следов не остаётся.
    fn install_from_zip(&self, zip: &Path, version: &str) -> Result<(), String> {
        let tmp = self.web_root.join(format!("{version}.tmp"));
        let fin = self.web_root.join(version);
        let _ = fs::remove_dir_all(&tmp);
        let run = || -> Result<(), String> {
            net::extract_zip(zip, &tmp, MAX_ENTRIES, MAX_UNPACKED_BYTES)?;
            if !is_valid_bundle(&tmp) {
                return Err("в архиве нет index.html, my.js или version.json в корне".to_string());
            }
            let inside = read_version_file(&tmp.join("version.json"));
            if inside.as_deref() != Some(version) {
                return Err(format!(
                    "версия внутри архива ({}) не совпадает с заявленной ({version})",
                    inside.unwrap_or_default()
                ));
            }
            let _ = fs::remove_dir_all(&fin);
            fs::rename(&tmp, &fin).map_err(|e| format!("не удалось переименовать папку бандла: {e}"))
        };
        let r = run();
        if r.is_err() {
            let _ = fs::remove_dir_all(&tmp);
        }
        r
    }

    // ------------------------------------------------------------ диагностика

    /// JSON для вкладки «Проверка обновлений» (те же поля, что у WebUpdater.describe() в Android; needApk = нужная сборка exe).
    pub fn describe(&self) -> Value {
        let s = {
            let _g = self.io_lock();
            self.load()
        };
        let g = self.inner();
        let text = |o: &Option<String>| o.clone().unwrap_or_default();
        let mut why = Map::new();
        for v in &s.bad {
            if let Some(w) = s.why.get(v) {
                why.insert(v.clone(), Value::String(w.clone()));
            }
        }
        json!({
            "builtin": self.builtin_version.clone().unwrap_or_default(),
            "served": g.served.clone().unwrap_or_else(|| "встроенный".to_string()),
            "active": text(&s.active),
            "lastGood": text(&s.last_good),
            "pending": text(&s.pending),
            "trial": text(&s.trial),
            "bad": s.bad,
            "tries": s.tries,
            "why": why,
            "busy": self.busy.load(AtomicOrdering::SeqCst),
            "lastResult": g.last_result,
            "checkSeq": g.check_seq,
            "latest": g.latest,
            "needApk": g.need_win,
            "lastCheckAt": g.last_check_wall,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::net::{test_temp_dir, write_test_zip};

    fn always(_: &str) -> bool {
        true
    }

    #[test]
    fn versions_normalize_and_compare() {
        assert_eq!(normalize_version("0.38.41").as_deref(), Some("v0.38.41"));
        assert_eq!(normalize_version("V0.38.41").as_deref(), Some("v0.38.41"));
        assert_eq!(normalize_version(" v0.39.695 ").as_deref(), Some("v0.39.695"));
        assert!(normalize_version("../x").is_none());
        assert!(normalize_version("v1").is_none());
        assert!(normalize_version("").is_none());
        assert!(normalize_version("v1.2.3.4.5").is_none());
        assert!(normalize_version("v1..2").is_none());
        assert_eq!(compare_versions("v0.38.9", "v0.38.10"), Ordering::Less);
        assert_eq!(compare_versions("v0.39.0", "v0.38.99"), Ordering::Greater);
        assert_eq!(compare_versions("v0.38.40", "v0.38.40"), Ordering::Equal);
        assert_eq!(compare_versions("v0.38", "v0.38.0"), Ordering::Equal);
    }

    #[test]
    fn pending_becomes_trial_then_confirmed_state() {
        let mut s = State { pending: Some("v0.38.41".into()), ..Default::default() };
        plan_launch(&mut s, Some("v0.38.40"), &always);
        assert_eq!(s.active.as_deref(), Some("v0.38.41"));
        assert_eq!(s.trial.as_deref(), Some("v0.38.41"));
        assert!(s.pending.is_none());
        assert_eq!(s.tries, 0);
    }

    #[test]
    fn one_unconfirmed_start_is_not_fatal_third_is() {
        let mut s = State { active: Some("v0.38.41".into()), last_good: Some("v0.38.40".into()), trial: Some("v0.38.41".into()), ..Default::default() };
        plan_launch(&mut s, Some("v0.38.30"), &always);
        assert_eq!((s.tries, s.trial.as_deref(), s.active.as_deref()), (1, Some("v0.38.41"), Some("v0.38.41")));
        assert!(s.bad.is_empty());
        plan_launch(&mut s, Some("v0.38.30"), &always);
        assert_eq!(s.tries, 2);
        plan_launch(&mut s, Some("v0.38.30"), &always);
        assert!(s.bad.contains(&"v0.38.41".to_string()));
        assert!(s.why.get("v0.38.41").map(|w| !w.is_empty()).unwrap_or(false));
        assert_eq!(s.active.as_deref(), Some("v0.38.40"));
        assert!(s.trial.is_none());
        assert_eq!(s.tries, 0);
    }

    #[test]
    fn rollback_without_last_good_goes_to_builtin() {
        let mut s = State { active: Some("v0.38.41".into()), trial: Some("v0.38.41".into()), tries: MAX_TRIAL_STARTS - 1, ..Default::default() };
        plan_launch(&mut s, Some("v0.38.30"), &always);
        assert!(s.active.is_none());
        assert!(s.bad.contains(&"v0.38.41".to_string()));
    }

    #[test]
    fn downloaded_not_newer_than_builtin_is_dropped() {
        let mut s = State { active: Some("v0.38.41".into()), last_good: Some("v0.38.40".into()), pending: Some("v0.38.44".into()), ..Default::default() };
        plan_launch(&mut s, Some("v0.38.45"), &always);
        assert!(s.active.is_none() && s.last_good.is_none() && s.pending.is_none() && s.trial.is_none());
    }

    #[test]
    fn newer_pending_replaces_unconfirmed_without_making_it_good() {
        let mut s = State { active: Some("v0.38.41".into()), trial: Some("v0.38.41".into()), tries: 1, pending: Some("v0.38.42".into()), ..Default::default() };
        plan_launch(&mut s, Some("v0.38.40"), &always);
        // версия 0.38.41 ещё была пробной: после её неподтверждённого старта (tries стал 2) приходит 0.38.42
        assert_eq!(s.active.as_deref(), Some("v0.38.42"));
        assert_eq!(s.trial.as_deref(), Some("v0.38.42"));
        assert_eq!(s.tries, 0);
        assert!(s.bad.is_empty());
    }

    #[test]
    fn bad_or_missing_pending_is_ignored() {
        let mut s = State { pending: Some("v0.38.41".into()), bad: vec!["v0.38.41".into()], ..Default::default() };
        plan_launch(&mut s, Some("v0.38.40"), &always);
        assert!(s.active.is_none() && s.trial.is_none() && s.pending.is_none());
        let mut s2 = State { pending: Some("v0.38.41".into()), ..Default::default() };
        plan_launch(&mut s2, Some("v0.38.40"), &|_| false);
        assert!(s2.active.is_none() && s2.trial.is_none());
    }

    #[test]
    fn state_file_roundtrip_and_broken_file() {
        let dir = test_temp_dir("web-state");
        let mut s = State::default();
        s.active = Some("v0.38.41".into());
        s.bad.push("v0.38.40".into());
        s.why.insert("v0.38.40".into(), "причина".into());
        s.save_to(&dir).unwrap();
        let back = State::load_from(&dir);
        assert_eq!(back, s);
        fs::write(dir.join("state.json"), "{ не json").unwrap();
        assert_eq!(State::load_from(&dir), State::default());
        fs::write(dir.join("state.json"), r#"{"active":"../evil","bad":["v0.38.1","v0.38.1","x"]}"#).unwrap();
        let n = State::load_from(&dir);
        assert!(n.active.is_none());
        assert_eq!(n.bad, vec!["v0.38.1".to_string()]);
        let _ = fs::remove_dir_all(&dir);
    }

    fn bundle_entries(version: &str) -> Vec<(String, String)> {
        vec![
            ("index.html".to_string(), "<html></html>".to_string()),
            ("my.js".to_string(), "// test".to_string()),
            ("version.json".to_string(), format!("{{\"version\":\"{version}\"}}")),
        ]
    }

    fn zip_of(path: &Path, entries: &[(String, String)]) {
        let refs: Vec<(&str, &str)> = entries.iter().map(|(n, d)| (n.as_str(), d.as_str())).collect();
        write_test_zip(path, &refs);
    }

    #[test]
    fn install_from_zip_ok_and_failures_leave_no_traces() {
        let dir = test_temp_dir("web-install");
        let www = dir.join("www");
        fs::create_dir_all(&www).unwrap();
        fs::write(www.join("version.json"), r#"{"version":"v0.38.40"}"#).unwrap();
        let up = Updater::new(dir.join("web"), www);
        fs::create_dir_all(dir.join("web")).unwrap();

        let good = dir.join("good.zip");
        zip_of(&good, &bundle_entries("v0.38.50"));
        up.install_from_zip(&good, "v0.38.50").expect("корректный zip ставится");
        assert!(is_valid_bundle(&dir.join("web").join("v0.38.50")));
        assert!(!dir.join("web").join("v0.38.50.tmp").exists());

        // версия внутри не совпала
        let wrong = dir.join("wrong.zip");
        zip_of(&wrong, &bundle_entries("v0.38.51"));
        assert!(up.install_from_zip(&wrong, "v0.38.60").is_err());
        assert!(!dir.join("web").join("v0.38.60").exists());
        assert!(!dir.join("web").join("v0.38.60.tmp").exists());

        // index.html не в корне
        let noindex = dir.join("noindex.zip");
        write_test_zip(&noindex, &[("www/index.html", "x"), ("my.js", "x"), ("version.json", r#"{"version":"v0.38.70"}"#)]);
        assert!(up.install_from_zip(&noindex, "v0.38.70").is_err());
        assert!(!dir.join("web").join("v0.38.70").exists());

        // не zip
        let garbage = dir.join("garbage.zip");
        fs::write(&garbage, "это вообще не zip").unwrap();
        assert!(up.install_from_zip(&garbage, "v0.38.80").is_err());
        assert!(!dir.join("web").join("v0.38.80").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn full_cycle_on_disk() {
        let dir = test_temp_dir("web-cycle");
        let www = dir.join("www");
        fs::create_dir_all(&www).unwrap();
        fs::write(www.join("version.json"), r#"{"version":"v0.38.40"}"#).unwrap();
        let web = dir.join("web");
        let up = Updater::new(web.clone(), www.clone());

        assert_eq!(up.start_launch(), www, "без скачанных версий раздаётся встроенный бандл");
        assert!(!up.has_trial());

        let z = dir.join("z.zip");
        zip_of(&z, &bundle_entries("v0.38.41"));
        up.install_from_zip(&z, "v0.38.41").unwrap();
        let mut st = up.load();
        st.pending = Some("v0.38.41".into());
        up.save(&st).unwrap();

        assert_eq!(up.start_launch(), web.join("v0.38.41"));
        assert!(up.has_trial());
        assert!(!up.confirm("v0.38.42"), "appReady с чужой версией игнорируется");
        assert!(up.confirm("v0.38.41"));
        assert!(!up.has_trial());
        assert_eq!(up.start_launch(), web.join("v0.38.41"), "подтверждённая версия остаётся активной");

        // сторож откатывает неподтверждённую следующую версию на предыдущую рабочую
        let z2 = dir.join("z2.zip");
        zip_of(&z2, &bundle_entries("v0.38.42"));
        up.install_from_zip(&z2, "v0.38.42").unwrap();
        let mut st = up.load();
        st.pending = Some("v0.38.42".into());
        up.save(&st).unwrap();
        assert_eq!(up.start_launch(), web.join("v0.38.42"));
        assert!(up.has_trial());
        assert!(up.fail_trial("тест"));
        assert_eq!(up.start_launch(), web.join("v0.38.41"));
        assert!(up.load().bad.contains(&"v0.38.42".to_string()));
        assert!(!web.join("v0.38.42").exists(), "неудачная версия удалена очисткой");
        let d = up.describe();
        assert_eq!(d["served"], "v0.38.41");
        assert_eq!(d["why"]["v0.38.42"], "тест");
        let _ = fs::remove_dir_all(&dir);
    }
}
