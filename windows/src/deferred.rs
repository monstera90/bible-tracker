// Версия: 1.1 (24.12) — скачанное раскладывается по правилам папок (folders.rs); мост download*; части загрузчика открыты для downloads.rs. Откат: deferred.rs 1.0.
// Версия: 1.0 (23.12) — вкладка «Отложенные загрузки» на Windows: перенос DeferredDownloads.kt. События: по расписанию, подключение к сети Wi-Fi /
// отключение от неё (событий тренировки нет: на компьютере тренировки не записываются). Файлы качаются в «Загрузки», пока программа запущена
// (окно открыто или в трее). Настройки — deferred.json в папке приложения. Откат: удалить файл и всё с ним связанное из main.rs (вернуть main.rs 1.18).
use std::collections::HashMap;
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, AtomicU8, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, Weak};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use chrono::{Datelike, Local, TimeZone};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

pub const FILE_NAME: &str = "deferred.json";

const PARALLEL_FILES: usize = 3;
const MAX_QUEUES: usize = 20;
const MAX_ITEMS: usize = 200;
const MAX_RULES: usize = 8;
const MAX_TITLE: usize = 60;
const MAX_SSID: usize = 64;
const ALL_DAYS: u8 = 127;
/// Пропущенный запуск (компьютер спал или был выключен) выполняется, если опоздал не больше чем на столько.
const GRACE_MS: i64 = 2 * 60 * 60_000;
const TICK: Duration = Duration::from_secs(5);
const ATTEMPTS: u32 = 5;

const SCHEDULE: &str = "schedule";
const WIFI_CONNECT: &str = "wifi_connect";
const WIFI_DISCONNECT: &str = "wifi_disconnect";

const PENDING: &str = "pending";
const RUNNING: &str = "running";
const DONE: &str = "done";
const FAILED: &str = "failed";
const CANCELED: &str = "canceled";

// флаг задачи: что с ней сделать
pub(crate) const GO: u8 = 0;
pub(crate) const PAUSE: u8 = 1; // остановить, скачанную часть сохранить
pub(crate) const DISCARD: u8 = 2; // остановить и выбросить

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
struct Rule {
    on: u32,
    days: u8,
    /// Когда правило добавлено (или список включён): срабатывания раньше этого момента не считаются.
    added: i64,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
struct Item {
    id: String,
    url: String,
    state: String,
    name: String,
    error: String,
    /// Полный путь скачанного файла (папка зависит от правил).
    path: String,
    folder: String,
    /// ETag / Last-Modified скачанной части: без него докачка начинается с начала.
    validator: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
struct Queue {
    id: String,
    title: String,
    trigger: String,
    ssid: String,
    enabled: bool,
    rules: Vec<Rule>,
    active: bool,
    forced: bool,
    items: Vec<Item>,
}

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(default)]
struct Data {
    parallel: bool,
    last_check: i64,
    /// Последняя известная сеть: чтобы «отключение» сработало и после перезапуска.
    last_ssid: String,
    queues: Vec<Queue>,
}

struct Job {
    flag: Arc<AtomicU8>,
    done: Arc<AtomicU64>,
    total: Arc<AtomicU64>,
    started: Instant,
    base: u64,
}

struct Inner {
    data: Data,
    /// По id ссылки. Запись живёт, пока жив поток скачивания: второй поток на тот же файл не запускается.
    jobs: HashMap<String, Job>,
    seq: u64,
    /// Ссылки на паузе с острова (до «продолжить» или перезапуска): очередь их пропускает.
    held: std::collections::HashSet<String>,
}

pub struct DeferredStore {
    file: PathBuf,
    downloads: PathBuf,
    inner: Mutex<Inner>,
    /// Сведения о Wi-Fi обновляет поток тиков (и страница при запросе списка).
    wifi: Mutex<wifi::Info>,
    me: Weak<DeferredStore>,
}

fn now_ms() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

fn is_wifi(t: &str) -> bool {
    t == WIFI_CONNECT || t == WIFI_DISCONNECT
}

/// Самое позднее срабатывание расписания в (last_check, now], не старше GRACE_MS.
fn due<Tz: TimeZone>(tz: &Tz, rules: &[Rule], last_check: i64, now: i64) -> bool {
    let Some(today) = tz.timestamp_millis_opt(now).single().map(|d| d.date_naive()) else {
        return false;
    };
    (0..=1).any(|back| {
        let Some(day) = today.checked_sub_days(chrono::Days::new(back)) else {
            return false;
        };
        let bit = 1u8 << day.weekday().num_days_from_monday();
        rules.iter().filter(|r| r.days & bit != 0).any(|r| {
            let Some(local) = day.and_hms_opt(r.on / 60, r.on % 60, 0) else {
                return false;
            };
            // при переводе часов такого времени может не быть — берём час спустя
            let at = tz
                .from_local_datetime(&local)
                .earliest()
                .or_else(|| tz.from_local_datetime(&(local + chrono::Duration::hours(1))).earliest());
            let Some(at) = at.map(|d| d.timestamp_millis()) else {
                return false;
            };
            at <= now && at > last_check && at > r.added && now - at <= GRACE_MS
        })
    })
}

fn reset_failed(q: &mut Queue, with_canceled: bool) {
    for it in &mut q.items {
        if it.state == FAILED || (with_canceled && it.state == CANCELED) {
            it.state = PENDING.into();
            it.error.clear();
        }
    }
}

fn part_path(dir: &Path, item_id: &str) -> PathBuf {
    dir.join(format!(".lt-{item_id}.part"))
}

/// Остановить скачивание ссылки и выбросить скачанную часть.
fn drop_item(jobs: &HashMap<String, Job>, dir: &Path, it: &mut Item) {
    match jobs.get(&it.id) {
        Some(j) => j.flag.store(DISCARD, Ordering::SeqCst), // часть удалит сам поток
        None => {
            let _ = fs::remove_file(part_path(dir, &it.id));
        }
    }
    it.validator.clear();
    if it.state == RUNNING {
        it.state = PENDING.into();
    }
}

fn stop_queue(jobs: &HashMap<String, Job>, dir: &Path, q: &mut Queue) {
    q.active = false;
    q.forced = false;
    for it in &mut q.items {
        if it.state != DONE {
            drop_item(jobs, dir, it);
        }
    }
}

/// Можно ли очереди качать сейчас: «Подключение к сети Wi-Fi» — только пока компьютер в этой сети.
fn allowed(q: &Queue, ssid: &str) -> bool {
    q.forced || q.trigger != WIFI_CONNECT || (!ssid.is_empty() && q.ssid == ssid)
}

/// Событие: очереди с ним запускаются.
fn fire(data: &mut Data, trigger: &str, ssid: &str) {
    for q in data.queues.iter_mut() {
        if !q.enabled || q.trigger != trigger || q.ssid != ssid {
            continue;
        }
        reset_failed(q, false);
        q.active = true;
    }
}

fn format_bytes(n: u64) -> String {
    let f = n as f64;
    if n >= 1 << 30 {
        format!("{:.2} ГБ", f / (1u64 << 30) as f64)
    } else if n >= 1 << 20 {
        format!("{:.1} МБ", f / (1u64 << 20) as f64)
    } else {
        format!("{} КБ", n / 1024)
    }
}

fn progress_text(j: &Job) -> String {
    let done = j.done.load(Ordering::Relaxed);
    let total = j.total.load(Ordering::Relaxed);
    let mut s = format_bytes(done);
    if total > 0 {
        s = format!("{}% · {} из {}", done.min(total) * 100 / total, s, format_bytes(total));
    }
    let secs = j.started.elapsed().as_secs_f64();
    if secs >= 1.0 && done > j.base {
        s.push_str(&format!(" · {}/с", format_bytes(((done - j.base) as f64 / secs) as u64)));
    }
    s
}

impl DeferredStore {
    pub fn new(file: PathBuf, downloads: PathBuf) -> Arc<Self> {
        let mut data: Data = fs::read(&file).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
        // потоки прошлого запуска не пережили выход: такие ссылки снова ждут (скачанная часть докачается)
        for it in data.queues.iter_mut().flat_map(|q| q.items.iter_mut()) {
            if it.state == RUNNING {
                it.state = PENDING.into();
            }
        }
        Arc::new_cyclic(|me| DeferredStore {
            file,
            downloads,
            inner: Mutex::new(Inner { data, jobs: HashMap::new(), seq: 0, held: Default::default() }),
            wifi: Mutex::new(wifi::Info::default()),
            me: me.clone(),
        })
    }

    /// Поток, который следит за расписанием и сетью.
    pub fn start(self: &Arc<Self>) {
        let me = Arc::clone(self);
        let _ = std::thread::Builder::new().name("deferred-tick".to_string()).spawn(move || loop {
            me.tick();
            std::thread::sleep(TICK);
        });
    }

    fn lock(&self) -> MutexGuard<'_, Inner> {
        self.inner.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn current_ssid(&self) -> String {
        self.wifi.lock().unwrap_or_else(|e| e.into_inner()).current.clone()
    }

    fn refresh_wifi(&self) -> wifi::Info {
        let info = wifi::read();
        *self.wifi.lock().unwrap_or_else(|e| e.into_inner()) = info.clone();
        info
    }

    fn save(&self, inner: &Inner) {
        let Ok(bytes) = serde_json::to_vec(&inner.data) else { return };
        if let Some(dir) = self.file.parent() {
            let _ = fs::create_dir_all(dir);
        }
        let tmp = self.file.with_extension("json.tmp");
        if fs::write(&tmp, bytes).is_ok() {
            let _ = fs::rename(&tmp, &self.file);
        }
    }

    fn tick(&self) {
        let info = self.refresh_wifi();
        {
            let mut g = self.lock();
            let now = now_ms();
            let data = &mut g.data;
            let mut changed = false;
            // сеть есть, а имя система не отдаёт (геолокация выключена) — прежнее имя не трогаем
            if !info.denied && info.current != data.last_ssid {
                let last = std::mem::replace(&mut data.last_ssid, info.current.clone());
                if !last.is_empty() {
                    fire(data, WIFI_DISCONNECT, &last);
                }
                if !info.current.is_empty() {
                    fire(data, WIFI_CONNECT, &info.current);
                }
                changed = true;
            }
            if data.last_check == 0 || data.last_check > now {
                data.last_check = now;
            }
            let last_check = data.last_check;
            for q in data.queues.iter_mut() {
                if q.enabled && q.trigger == SCHEDULE && due(&Local, &q.rules, last_check, now) {
                    reset_failed(q, false);
                    q.active = true;
                    changed = true;
                }
            }
            data.last_check = now;
            // раз в минуту отметка проверки пишется на диск
            if changed || now / 60_000 != last_check / 60_000 {
                self.save(&g);
            }
        }
        self.pump();
    }

    /// Свести очереди с условиями и запустить следующее.
    fn pump(&self) {
        let ssid = self.current_ssid();
        let mut guard = self.lock();
        let Inner { data, jobs, held, .. } = &mut *guard;
        let mut changed = false;
        let mut busy = 0;
        for q in data.queues.iter_mut() {
            // сеть уже нужная (в том числе если подключились, пока программа не работала) — очередь в деле
            if !q.active && q.enabled && q.trigger == WIFI_CONNECT && !ssid.is_empty() && q.ssid == ssid && q.items.iter().any(|i| i.state == PENDING) {
                q.active = true;
                changed = true;
            }
            let ok = allowed(q, &ssid);
            for it in q.items.iter_mut().filter(|i| i.state == RUNNING) {
                if ok {
                    busy += 1;
                    continue;
                }
                if let Some(j) = jobs.get(&it.id) {
                    j.flag.store(PAUSE, Ordering::SeqCst);
                }
                it.state = PENDING.into();
                changed = true;
            }
        }
        let limit = if data.parallel { PARALLEL_FILES } else { 1 };
        for q in data.queues.iter_mut() {
            if !q.active {
                continue;
            }
            if allowed(q, &ssid) {
                for it in q.items.iter_mut() {
                    if busy >= limit {
                        break;
                    }
                    // поток прежней попытки ещё не вышел — подождём его
                    if it.state != PENDING || jobs.contains_key(&it.id) || held.contains(&it.id) {
                        continue;
                    }
                    if let Some(job) = self.spawn(it) {
                        jobs.insert(it.id.clone(), job);
                        it.state = RUNNING.into();
                        it.error.clear();
                        busy += 1;
                        changed = true;
                    }
                }
            }
            if !q.items.iter().any(|i| i.state == PENDING || i.state == RUNNING) {
                q.active = false;
                q.forced = false;
                changed = true;
            }
        }
        if changed {
            self.save(&guard);
        }
    }

    fn spawn(&self, it: &Item) -> Option<Job> {
        let me = self.me.upgrade()?;
        let flag = Arc::new(AtomicU8::new(GO));
        let done = Arc::new(AtomicU64::new(0));
        let total = Arc::new(AtomicU64::new(0));
        let part = part_path(&self.downloads, &it.id);
        let base = fs::metadata(&part).map(|m| m.len()).unwrap_or(0);
        let task = Task {
            url: it.url.clone(),
            headers: Vec::new(),
            part,
            validator: it.validator.clone(),
            flag: Arc::clone(&flag),
            done: Arc::clone(&done),
            total: Arc::clone(&total),
        };
        let id = it.id.clone();
        std::thread::Builder::new()
            .name("deferred-get".to_string())
            .spawn(move || {
                let _awake = awake::Guard::new(); // компьютер не должен заснуть посреди файла
                let on_validator = |v: &str| me.set_validator(&id, v);
                let result = task.run(&on_validator);
                me.finish(&id, &task, result);
            })
            .ok()?;
        Some(Job { flag, done, total, started: Instant::now(), base })
    }

    fn set_validator(&self, id: &str, v: &str) {
        let mut g = self.lock();
        for it in g.data.queues.iter_mut().flat_map(|q| q.items.iter_mut()) {
            if it.id == id {
                it.validator = v.to_string();
            }
        }
        self.save(&g);
    }

    /// Поток скачивания закончил так или иначе.
    fn finish(&self, id: &str, task: &Task, result: Result<String, String>) {
        {
            let mut g = self.lock();
            g.jobs.remove(id);
            let flag = task.flag.load(Ordering::SeqCst);
            let saved = match (&result, flag) {
                (Ok(name), GO | PAUSE) => crate::folders::publish(&task.part, &self.downloads, name),
                (Err(e), _) => Err(e.clone()),
                _ => Err(String::new()),
            };
            if flag == DISCARD || (flag == GO && saved.is_err()) {
                let _ = fs::remove_file(&task.part);
            }
            if let Some(it) = g.data.queues.iter_mut().flat_map(|q| q.items.iter_mut()).find(|i| i.id == id) {
                // остановленную (пауза, «Остановить») не трогаем, но успевший докачаться файл засчитываем
                match saved {
                    Ok((path, folder)) => {
                        it.state = DONE.into();
                        it.name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
                        it.path = path.to_string_lossy().into_owned();
                        it.folder = folder;
                        it.error.clear();
                        it.validator.clear();
                    }
                    Err(e) if flag == GO => {
                        it.state = FAILED.into();
                        it.error = e;
                        it.validator.clear();
                    }
                    Err(_) => {}
                }
            }
            self.save(&g);
        }
        self.pump();
    }

    // ---------- для страницы ----------

    pub fn state_json(&self) -> String {
        let ssid = self.current_ssid();
        let g = self.lock();
        let queues: Vec<Value> = g
            .data
            .queues
            .iter()
            .map(|q| {
                let rules: Vec<Value> = q.rules.iter().map(|r| json!({ "on": r.on, "days": r.days })).collect();
                let items: Vec<Value> = q
                    .items
                    .iter()
                    .map(|it| {
                        let progress = match g.jobs.get(&it.id) {
                            Some(j) if it.state == RUNNING => progress_text(j),
                            _ => String::new(),
                        };
                        json!({ "id": it.id, "url": it.url, "name": it.name, "state": it.state, "error": it.error, "progress": progress })
                    })
                    .collect();
                json!({ "id": q.id, "title": q.title, "trigger": q.trigger, "ssid": q.ssid, "enabled": q.enabled, "active": q.active,
                        "waiting": q.active && !allowed(q, &ssid), "rules": rules, "items": items })
            })
            .collect();
        json!({ "parallel": g.data.parallel, "queues": queues }).to_string()
    }

    /// Весь список очередей без ссылок (чего нет — удалено вместе со ссылками). false — формат не годится, ничего не менялось.
    pub fn save_queues(&self, raw: &str) -> bool {
        let Ok(Value::Array(arr)) = serde_json::from_str::<Value>(raw) else { return false };
        if arr.len() > MAX_QUEUES {
            return false;
        }
        let ids: Vec<&str> = arr.iter().filter_map(|o| o["id"].as_str()).filter(|s| !s.is_empty()).collect();
        let mut unique = ids.clone();
        unique.sort_unstable();
        unique.dedup();
        if ids.len() != arr.len() || unique.len() != arr.len() {
            return false;
        }
        {
            let mut guard = self.lock();
            let Inner { data, jobs, .. } = &mut *guard;
            let now = now_ms();
            let mut old = std::mem::take(&mut data.queues);
            for o in &arr {
                let text = |k: &str, max: usize| o[k].as_str().unwrap_or("").trim().chars().take(max).collect::<String>();
                let id = o["id"].as_str().unwrap_or("").to_string();
                let existed = old.iter().position(|q| q.id == id).map(|i| old.remove(i));
                let was = existed.is_some();
                let mut q = existed.unwrap_or_else(|| Queue { id, ..Queue::default() });
                let trigger = match o["trigger"].as_str() {
                    Some(SCHEDULE) => SCHEDULE,
                    Some(WIFI_DISCONNECT) => WIFI_DISCONNECT,
                    _ => WIFI_CONNECT,
                };
                let ssid = if is_wifi(trigger) { text("ssid", MAX_SSID) } else { String::new() };
                let enabled = o["enabled"].as_bool().unwrap_or(false);
                let mut rules: Vec<Rule> = Vec::new();
                for r in o["rules"].as_array().into_iter().flatten() {
                    let on = r["on"].as_u64().unwrap_or(u64::MAX);
                    let days = (r["days"].as_u64().unwrap_or(0) & ALL_DAYS as u64) as u8;
                    if on > 1439 || days == 0 || rules.len() >= MAX_RULES || rules.iter().any(|x| x.on == on as u32 && x.days == days) {
                        continue;
                    }
                    let prev = q.rules.iter().find(|x| x.on == on as u32 && x.days == days).map(|x| x.added);
                    let added = if !q.enabled && enabled { now } else { prev.unwrap_or(now) };
                    rules.push(Rule { on: on as u32, days, added });
                }
                let changed = q.trigger != trigger || q.ssid != ssid;
                let turned_off = q.enabled && !enabled;
                q.title = text("title", MAX_TITLE);
                q.trigger = trigger.to_string();
                q.ssid = ssid;
                q.enabled = enabled;
                q.rules = rules;
                if turned_off || (changed && was) {
                    stop_queue(jobs, &self.downloads, &mut q);
                }
                data.queues.push(q);
            }
            for mut q in old {
                stop_queue(jobs, &self.downloads, &mut q);
            }
            self.save(&guard);
        }
        self.pump();
        true
    }

    pub fn set_parallel(&self, on: bool) {
        {
            let mut g = self.lock();
            g.data.parallel = on;
            self.save(&g);
        }
        self.pump();
    }

    /// Добавить ссылки (только http/https). Возвращает, сколько добавлено.
    pub fn add_links(&self, queue_id: &str, text: &str) -> usize {
        let mut n = 0;
        {
            let mut guard = self.lock();
            let Inner { data, seq, .. } = &mut *guard;
            let Some(q) = data.queues.iter_mut().find(|q| q.id == queue_id) else { return 0 };
            for url in text.split_whitespace() {
                let low = url.to_ascii_lowercase();
                if !low.starts_with("http://") && !low.starts_with("https://") {
                    continue;
                }
                if q.items.len() >= MAX_ITEMS {
                    break;
                }
                if q.items.iter().any(|i| i.url == url && i.state != DONE) {
                    continue;
                }
                *seq += 1;
                q.items.push(Item { id: format!("{:x}-{}", now_ms(), seq), url: url.to_string(), state: PENDING.into(), ..Item::default() });
                n += 1;
            }
            self.save(&guard);
        }
        if n > 0 {
            self.pump();
        }
        n
    }

    /// `run` — скачать сейчас, `stop` — остановить и выключить, `clear` — убрать скачанные, `retry` — повторить неудачные, `del` — убрать ссылку.
    pub fn command(&self, queue_id: &str, cmd: &str, item_id: &str) {
        {
            let mut guard = self.lock();
            let Inner { data, jobs, held, .. } = &mut *guard;
            let Some(q) = data.queues.iter_mut().find(|q| q.id == queue_id) else { return };
            if matches!(cmd, "run" | "retry" | "stop") {
                for it in &q.items {
                    held.remove(&it.id);
                }
            }
            match cmd {
                "run" => {
                    reset_failed(q, true);
                    q.forced = true;
                    q.active = true;
                }
                "stop" => {
                    stop_queue(jobs, &self.downloads, q);
                    q.enabled = false;
                }
                "clear" => q.items.retain(|i| i.state != DONE),
                "retry" => reset_failed(q, true),
                "del" => {
                    let Some(i) = q.items.iter().position(|i| i.id == item_id) else { return };
                    let mut it = q.items.remove(i);
                    drop_item(jobs, &self.downloads, &mut it);
                }
                _ => return,
            }
            self.save(&guard);
        }
        self.pump();
    }

    /// Ссылки для острова: идущие, на паузе с острова, скачанные и с ошибкой.
    pub fn island(&self) -> Vec<Value> {
        let g = self.lock();
        let mut out = Vec::new();
        for it in g.data.queues.iter().flat_map(|q| q.items.iter()) {
            let held = it.state == PENDING && g.held.contains(&it.id);
            let state = if it.state == RUNNING {
                "running"
            } else if held {
                "paused"
            } else if it.state == DONE {
                "done"
            } else if it.state == FAILED {
                "failed"
            } else {
                continue;
            };
            let name = if it.name.is_empty() { file_name(None, &it.url) } else { it.name.clone() };
            let (mut done, mut total, mut speed) = (0, 0, 0);
            if let Some(j) = g.jobs.get(&it.id) {
                done = j.done.load(Ordering::Relaxed);
                total = j.total.load(Ordering::Relaxed);
                let secs = j.started.elapsed().as_secs_f64();
                if secs >= 1.0 && done > j.base {
                    speed = ((done - j.base) as f64 / secs) as u64;
                }
            } else if held {
                done = fs::metadata(part_path(&self.downloads, &it.id)).map(|m| m.len()).unwrap_or(0);
            }
            out.push(json!({ "id": it.id, "state": state, "name": name, "error": it.error, "done": done, "total": total, "speed": speed, "path": it.path, "folder": it.folder }));
        }
        out
    }

    /// Кнопки карточки острова.
    pub fn island_command(&self, id: &str, cmd: &str) {
        {
            let mut guard = self.lock();
            let Inner { data, jobs, held, .. } = &mut *guard;
            let Some(q) = data.queues.iter_mut().find(|q| q.items.iter().any(|i| i.id == id)) else { return };
            let Some(it) = q.items.iter_mut().find(|i| i.id == id) else { return };
            match cmd {
                "pause" if it.state == RUNNING => {
                    held.insert(it.id.clone());
                    if let Some(j) = jobs.get(id) {
                        j.flag.store(PAUSE, Ordering::SeqCst);
                    }
                    it.state = PENDING.into();
                }
                "resume" | "retry" => {
                    held.remove(id);
                    it.state = PENDING.into();
                    it.error.clear();
                    q.active = true;
                    q.forced = true;
                }
                "cancel" => {
                    held.remove(id);
                    drop_item(jobs, &self.downloads, it);
                    it.state = CANCELED.into();
                }
                _ => return,
            }
            self.save(&guard);
        }
        self.pump();
    }

    /// Открыть скачанный файл. Программы и сценарии не запускаются — показывается их место в «Загрузках».
    pub fn open_file(&self, name: &str) {
        // полный путь приходит из наших же записей; одно имя — старые записи в «Загрузках»
        let given = Path::new(name);
        let path = if given.is_absolute() { given.to_path_buf() } else { self.downloads.join(name) };
        if !path.is_file() {
            return;
        }
        let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase();
        let risky = ["exe", "msi", "bat", "cmd", "com", "scr", "ps1", "vbs", "js", "jse", "wsf", "hta", "lnk", "reg", "jar", "msix", "appx", "pif", "cpl"];
        let mut cmd = std::process::Command::new("explorer");
        if risky.contains(&ext.as_str()) {
            cmd.arg("/select,");
        }
        let _ = cmd.arg(&path).spawn();
    }

    /// Ответ как у `automationWifiList` в Android.
    fn wifi_json(&self) -> String {
        let info = self.refresh_wifi();
        json!({ "ssids": info.saved, "current": info.current, "perm": if info.denied { "none" } else { "always" }, "locOn": !info.denied }).to_string()
    }

    pub fn is_sync_method(m: &str) -> bool {
        crate::folders::is_sync_method(m) || matches!(
            m,
            "deferredGet" | "deferredSave" | "deferredSetParallel" | "deferredAddLinks" | "deferredCommand" | "deferredWifiList" | "deferredOpenLocation"
        )
    }

    pub fn handle_sync(&self, method: &str, args: &[Value]) -> Result<Value, String> {
        let s = |i: usize| args.get(i).and_then(|v| v.as_str()).unwrap_or("");
        Ok(match method {
            "deferredGet" => Value::String(self.state_json()),
            "deferredSave" => Value::Bool(self.save_queues(s(0))),
            "deferredSetParallel" => {
                self.set_parallel(args.first().and_then(|v| v.as_bool()).unwrap_or(false));
                Value::Null
            }
            "deferredAddLinks" => json!(self.add_links(s(0), s(1))),
            "deferredCommand" => {
                self.command(s(0), s(1), s(2));
                Value::Null
            }
            "deferredWifiList" => Value::String(self.wifi_json()),
            "deferredOpenLocation" => {
                let _ = std::process::Command::new("explorer").arg("ms-settings:privacy-location").spawn();
                Value::Bool(true)
            }
            m if crate::folders::is_sync_method(m) => return crate::folders::handle_sync(m, args),
            _ => return Err(format!("неизвестный метод: {method}")),
        })
    }
}

// ---------- скачивание ----------

pub(crate) struct Task {
    pub(crate) url: String,
    pub(crate) headers: Vec<(String, String)>,
    pub(crate) part: PathBuf,
    pub(crate) validator: String,
    pub(crate) flag: Arc<AtomicU8>,
    pub(crate) done: Arc<AtomicU64>,
    pub(crate) total: Arc<AtomicU64>,
}

enum Fail {
    /// Обрыв связи или сбой сервера: пробуем ещё, докачивая.
    Retry(String),
    Fatal(String),
}

impl Task {
    fn stopped(&self) -> bool {
        self.flag.load(Ordering::SeqCst) != GO
    }

    /// Качает в `part`; возвращает имя, под которым сохранить файл.
    pub(crate) fn run(&self, on_validator: &dyn Fn(&str)) -> Result<String, String> {
        if let Some(dir) = self.part.parent() {
            fs::create_dir_all(dir).map_err(|e| format!("не удалось создать папку: {e}"))?;
        }
        let mut validator = self.validator.clone();
        let mut attempt = 0;
        let mut last_len = 0;
        loop {
            match self.attempt(&mut validator, on_validator) {
                Ok(name) => return Ok(name),
                Err(Fail::Fatal(e)) => return Err(e),
                Err(Fail::Retry(e)) => {
                    // пока файл растёт, попытки не кончаются
                    let len = fs::metadata(&self.part).map(|m| m.len()).unwrap_or(0);
                    attempt = if len > last_len { 1 } else { attempt + 1 };
                    last_len = len;
                    if attempt >= ATTEMPTS {
                        return Err(e);
                    }
                    for _ in 0..attempt * 10 {
                        if self.stopped() {
                            return Err(e);
                        }
                        std::thread::sleep(Duration::from_millis(500));
                    }
                }
            }
        }
    }

    fn attempt(&self, validator: &mut String, on_validator: &dyn Fn(&str)) -> Result<String, Fail> {
        if self.stopped() {
            return Err(Fail::Fatal(String::new()));
        }
        let have = if validator.is_empty() { 0 } else { fs::metadata(&self.part).map(|m| m.len()).unwrap_or(0) };
        let agent = ureq::AgentBuilder::new()
            .timeout_connect(Duration::from_secs(15))
            .timeout_read(Duration::from_secs(30))
            .redirects(8)
            .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) LifeTracker")
            .build();
        // identity: иначе сжатый ответ приходит без длины и не докачивается
        let mut req = agent.get(&self.url).set("Accept", "*/*").set("Accept-Encoding", "identity");
        for (k, v) in &self.headers {
            req = req.set(k, v);
        }
        if have > 0 {
            req = req.set("Range", &format!("bytes={have}-")).set("If-Range", validator);
        }
        let resp = match req.call() {
            Ok(r) => r,
            Err(ureq::Error::Status(416, _)) => {
                validator.clear();
                let _ = fs::remove_file(&self.part);
                return Err(Fail::Retry("сервер не принял докачку".into()));
            }
            Err(ureq::Error::Status(code, _)) if code == 408 || code == 429 || code >= 500 => return Err(Fail::Retry(format!("ошибка сервера {code}"))),
            Err(ureq::Error::Status(code, _)) => return Err(Fail::Fatal(format!("ошибка сервера {code}"))),
            Err(e) => return Err(Fail::Retry(format!("нет связи: {}", e.kind()))),
        };
        let resume = have > 0 && resp.status() == 206 && resp.header("Content-Range").is_some_and(|r| r.starts_with(&format!("bytes {have}-")));
        if resp.status() == 206 && !resume {
            validator.clear();
            return Err(Fail::Retry("сервер прислал не ту часть файла".into()));
        }
        let start = if resume { have } else { 0 };
        let length: Option<u64> = resp.header("Content-Length").and_then(|v| v.trim().parse().ok());
        let name = file_name(resp.header("Content-Disposition"), resp.get_url());
        // слабый ETag (W/…) для If-Range не годится
        let fresh = resp
            .header("ETag")
            .filter(|v| !v.starts_with("W/"))
            .or_else(|| resp.header("Last-Modified"))
            .unwrap_or("")
            .to_string();
        if fresh != *validator {
            *validator = fresh;
            on_validator(validator);
        }
        let total = length.map(|l| l + start).unwrap_or(0);
        self.total.store(total, Ordering::Relaxed);
        self.done.store(start, Ordering::Relaxed);

        let mut file = fs::OpenOptions::new()
            .create(true)
            .write(true)
            .append(resume)
            .truncate(!resume)
            .open(&self.part)
            .map_err(|e| Fail::Fatal(format!("не удалось создать файл: {e}")))?;
        let mut reader = resp.into_reader();
        let mut buf = vec![0u8; 64 * 1024];
        let mut done = start;
        loop {
            if self.stopped() {
                return Err(Fail::Fatal(String::new()));
            }
            let n = reader.read(&mut buf).map_err(|_| Fail::Retry("обрыв загрузки".into()))?;
            if n == 0 {
                break;
            }
            file.write_all(&buf[..n]).map_err(|e| Fail::Fatal(format!("запись файла: {e}")))?;
            done += n as u64;
            self.done.store(done, Ordering::Relaxed);
            crate::traffic::add("Архивы и обновления", n as u64);
        }
        if total > 0 && done != total {
            return Err(Fail::Retry("файл скачан не целиком".into()));
        }
        Ok(name)
    }
}

fn percent_decode(s: &str) -> String {
    let b = s.as_bytes();
    let hex = |c: u8| (c as char).to_digit(16);
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            if let (Some(h), Some(l)) = (hex(b[i + 1]), hex(b[i + 2])) {
                out.push((h * 16 + l) as u8);
                i += 3;
                continue;
            }
        }
        out.push(b[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// Имя, допустимое в Windows.
pub(crate) fn safe_name(raw: &str) -> String {
    let mut s: String = raw.chars().map(|c| if c.is_control() || "<>:\"/\\|?*".contains(c) { '_' } else { c }).collect();
    s = s.trim().trim_end_matches(['.', ' ']).to_string();
    if s.chars().count() > 150 {
        let ext: String = match s.rfind('.') {
            Some(i) if s[i..].chars().count() <= 12 => s[i..].to_string(),
            _ => String::new(),
        };
        s = s.chars().take(150 - ext.chars().count()).collect::<String>() + &ext;
    }
    let stem = s.split('.').next().unwrap_or("").to_ascii_uppercase();
    let reserved = matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || (stem.len() == 4 && (stem.starts_with("COM") || stem.starts_with("LPT")) && stem.ends_with(|c: char| c.is_ascii_digit()));
    if s.is_empty() {
        "file".to_string()
    } else if reserved {
        format!("_{s}")
    } else {
        s
    }
}

/// Имя файла: из Content-Disposition, иначе из адреса.
pub(crate) fn file_name(disposition: Option<&str>, url: &str) -> String {
    if let Some(d) = disposition {
        let param = |key: &str| {
            d.split(';').map(str::trim).find_map(|p| {
                let (k, v) = p.split_once('=')?;
                k.trim().eq_ignore_ascii_case(key).then(|| v.trim().trim_matches('"').to_string())
            })
        };
        // filename*=UTF-8''%D0%...
        if let Some(v) = param("filename*") {
            if let Some((_, enc)) = v.split_once("''") {
                return safe_name(&percent_decode(enc));
            }
        }
        if let Some(v) = param("filename").filter(|v| !v.is_empty()) {
            return safe_name(&percent_decode(&v));
        }
    }
    let path = url.split(['?', '#']).next().unwrap_or("");
    let path = path.split_once("://").map(|(_, r)| r).unwrap_or(path);
    let last = path.split_once('/').map(|(_, p)| p.rsplit('/').next().unwrap_or("")).unwrap_or("");
    safe_name(&percent_decode(last))
}

// ---------- папка «Загрузки», Wi-Fi, запрет сна ----------

/// Папка «Загрузки» пользователя (её могли перенести на другой диск).
#[cfg(windows)]
pub fn downloads_dir() -> PathBuf {
    use std::os::windows::ffi::OsStringExt;
    #[repr(C)]
    struct Guid(u32, u16, u16, [u8; 8]);
    const DOWNLOADS: Guid = Guid(0x374D_E290, 0x123F, 0x4565, [0x91, 0x64, 0x39, 0xC4, 0x92, 0x5E, 0x46, 0x7B]);
    #[link(name = "shell32")]
    extern "system" {
        fn SHGetKnownFolderPath(id: *const Guid, flags: u32, token: *mut std::ffi::c_void, path: *mut *mut u16) -> i32;
    }
    #[link(name = "ole32")]
    extern "system" {
        fn CoTaskMemFree(p: *mut std::ffi::c_void);
    }
    let mut raw: *mut u16 = std::ptr::null_mut();
    // SAFETY: при успехе система отдаёт строку с нулём в конце; память освобождается CoTaskMemFree в любом случае.
    unsafe {
        let hr = SHGetKnownFolderPath(&DOWNLOADS, 0, std::ptr::null_mut(), &mut raw);
        let found = (hr == 0 && !raw.is_null()).then(|| {
            let len = (0..).take_while(|&i| *raw.add(i) != 0).count();
            PathBuf::from(std::ffi::OsString::from_wide(std::slice::from_raw_parts(raw, len)))
        });
        CoTaskMemFree(raw.cast());
        found.unwrap_or_else(home_downloads)
    }
}

#[cfg(not(windows))]
pub fn downloads_dir() -> PathBuf {
    home_downloads()
}

fn home_downloads() -> PathBuf {
    std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME")).map(PathBuf::from).unwrap_or_else(std::env::temp_dir).join("Downloads")
}

mod wifi {
    #[derive(Debug, Clone, Default)]
    pub struct Info {
        /// Имя сети, в которой компьютер сейчас; пусто — не в Wi-Fi.
        pub current: String,
        /// Сохранённые сети.
        pub saved: Vec<String>,
        /// Windows не отдаёт имя сети (выключен доступ к расположению).
        pub denied: bool,
    }

    #[cfg(not(windows))]
    pub fn read() -> Info {
        Info::default()
    }

    /// Системная служба Wi-Fi (wlanapi): в отличие от разбора вывода netsh не зависит от языка и кодировки системы.
    #[cfg(windows)]
    pub fn read() -> Info {
        use std::ffi::c_void;
        use std::ptr::{null, null_mut};

        #[link(name = "wlanapi")]
        extern "system" {
            fn WlanOpenHandle(version: u32, reserved: *const c_void, negotiated: *mut u32, handle: *mut *mut c_void) -> u32;
            fn WlanCloseHandle(handle: *mut c_void, reserved: *const c_void) -> u32;
            fn WlanEnumInterfaces(handle: *mut c_void, reserved: *const c_void, list: *mut *mut u8) -> u32;
            fn WlanGetProfileList(handle: *mut c_void, guid: *const u8, reserved: *const c_void, list: *mut *mut u8) -> u32;
            fn WlanQueryInterface(
                handle: *mut c_void,
                guid: *const u8,
                opcode: u32,
                reserved: *const c_void,
                size: *mut u32,
                data: *mut *mut u8,
                value_type: *mut u32,
            ) -> u32;
            fn WlanFreeMemory(p: *mut c_void);
        }
        // Раскладка структур wlanapi.h (байты): заголовок списка — число и индекс (8); интерфейс — GUID, описание[256], состояние (532);
        // профиль — имя[256], флаги (516); «текущее подключение» — состояние, режим, имя профиля[256], затем длина SSID (смещение 520) и сам SSID.
        const LIST_HEAD: usize = 8;
        const IFACE: usize = 532;
        const PROFILE: usize = 516;
        const SSID_LEN_AT: usize = 520;
        const CURRENT_CONNECTION: u32 = 7;
        const ACCESS_DENIED: u32 = 5;
        const CONNECTED: u32 = 1;

        let mut info = Info::default();
        // SAFETY: все указатели получены от wlanapi и читаются в пределах описанных выше структур; память возвращается WlanFreeMemory.
        unsafe {
            let mut handle = null_mut();
            let mut version = 0;
            if WlanOpenHandle(2, null(), &mut version, &mut handle) != 0 {
                return info; // службы Wi-Fi нет (настольный компьютер без адаптера)
            }
            let mut ifaces: *mut u8 = null_mut();
            if WlanEnumInterfaces(handle, null(), &mut ifaces) == 0 && !ifaces.is_null() {
                let count = (ifaces as *const u32).read_unaligned() as usize;
                for i in 0..count {
                    let guid = ifaces.add(LIST_HEAD + i * IFACE);
                    let mut profiles: *mut u8 = null_mut();
                    if WlanGetProfileList(handle, guid, null(), &mut profiles) == 0 && !profiles.is_null() {
                        for k in 0..(profiles as *const u32).read_unaligned() as usize {
                            let p = profiles.add(LIST_HEAD + k * PROFILE) as *const u16;
                            let wide: Vec<u16> = (0..256).map(|j| p.add(j).read_unaligned()).take_while(|&c| c != 0).collect();
                            let name = String::from_utf16_lossy(&wide);
                            if !name.is_empty() && !info.saved.contains(&name) {
                                info.saved.push(name);
                            }
                        }
                        WlanFreeMemory(profiles.cast());
                    }
                    let (mut size, mut data, mut kind) = (0u32, null_mut::<u8>(), 0u32);
                    let rc = WlanQueryInterface(handle, guid, CURRENT_CONNECTION, null(), &mut size, &mut data, &mut kind);
                    if rc == ACCESS_DENIED {
                        info.denied = true;
                    }
                    if rc == 0 && !data.is_null() {
                        if size as usize >= SSID_LEN_AT + 36 && (data as *const u32).read_unaligned() == CONNECTED && info.current.is_empty() {
                            let len = ((data.add(SSID_LEN_AT) as *const u32).read_unaligned() as usize).min(32);
                            info.current = String::from_utf8_lossy(std::slice::from_raw_parts(data.add(SSID_LEN_AT + 4), len)).into_owned();
                        }
                        WlanFreeMemory(data.cast());
                    }
                }
                WlanFreeMemory(ifaces.cast());
            }
            WlanCloseHandle(handle, null());
        }
        info
    }
}

pub(crate) mod awake {
    pub struct Guard;

    #[cfg(windows)]
    #[link(name = "kernel32")]
    extern "system" {
        fn SetThreadExecutionState(flags: u32) -> u32;
    }

    impl Guard {
        pub fn new() -> Self {
            // ES_CONTINUOUS | ES_SYSTEM_REQUIRED — действует, пока жив поток
            #[cfg(windows)]
            // SAFETY: вызов без указателей.
            unsafe {
                SetThreadExecutionState(0x8000_0001);
            }
            Guard
        }
    }

    impl Drop for Guard {
        fn drop(&mut self) {
            #[cfg(windows)]
            // SAFETY: вызов без указателей.
            unsafe {
                SetThreadExecutionState(0x8000_0000);
            }
        }
    }
}

// ---------- мост страницы ----------

const SCRIPT: &str = r#"
(function () {
  try { if (location.origin !== "http://lt.localhost") return; } catch (e) { return; }
  if (window.LifeTrackerWinDeferred) return;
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
  window.LifeTrackerWinDeferred = {
    platform: "windows",
    downloadFoldersGet: function () { return String(call("downloadFoldersGet", [])); },
    downloadFolderPick: function (key) { call("downloadFolderPick", [String(key)]); },
    downloadFolderSetEnabled: function (key, on) { call("downloadFolderSetEnabled", [String(key), !!on]); },
    downloadFolderReset: function (key) { call("downloadFolderReset", [String(key)]); },
    downloadRuleAdd: function (raw, replace) { return String(call("downloadRuleAdd", [String(raw), !!replace])); },
    downloadRuleRemove: function (ext) { call("downloadRuleRemove", [String(ext)]); },
    deferredGet: function () { return String(call("deferredGet", [])); },
    deferredSave: function (json) { return call("deferredSave", [String(json)]) === true; },
    deferredSetParallel: function (on) { call("deferredSetParallel", [!!on]); },
    deferredAddLinks: function (id, text) { return Number(call("deferredAddLinks", [String(id), String(text)])) || 0; },
    deferredCommand: function (id, cmd, item) { call("deferredCommand", [String(id), String(cmd), String(item || "")]); },
    automationWifiList: function () { return String(call("deferredWifiList", [])); },
    automationWifiRequestPermission: function () { return call("deferredOpenLocation", []) === true; }
  };
})();
"#;

pub fn init_script(token: &str) -> String {
    SCRIPT.replace("__LT_TOKEN__", token)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("lt-deferred-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    fn state(s: &DeferredStore) -> Value {
        serde_json::from_str(&s.state_json()).unwrap()
    }

    #[test]
    fn schedule_due() {
        let tz = chrono::Utc;
        let at = |d: u32, h: u32, m: u32| tz.with_ymd_and_hms(2026, 12, d, h, m, 0).unwrap().timestamp_millis();
        let rule = |on, days| vec![Rule { on, days, added: 0 }];
        // 23.12.2026 — среда (бит 2)
        assert!(due(&tz, &rule(120, ALL_DAYS), at(23, 1, 0), at(23, 2, 1)));
        assert!(due(&tz, &rule(120, 1 << 2), at(23, 1, 0), at(23, 2, 1)));
        assert!(!due(&tz, &rule(120, 1 << 3), at(23, 1, 0), at(23, 2, 1)), "не тот день");
        assert!(!due(&tz, &rule(120, ALL_DAYS), at(23, 2, 0), at(23, 2, 1)), "уже проверяли");
        assert!(!due(&tz, &rule(120, ALL_DAYS), at(23, 1, 0), at(23, 4, 30)), "слишком поздно");
        assert!(due(&tz, &rule(23 * 60 + 30, 1 << 2), at(23, 23, 0), at(24, 0, 10)), "вчерашнее после полуночи");
        let fresh = vec![Rule { on: 120, days: ALL_DAYS, added: at(23, 2, 30) }];
        assert!(!due(&tz, &fresh, at(23, 1, 0), at(23, 2, 31)), "добавлено после срока");
    }

    #[test]
    fn names() {
        assert_eq!(file_name(None, "https://a.b/dir/%D0%A4.pdf?x=1"), "Ф.pdf");
        assert_eq!(file_name(None, "https://a.b"), "file");
        assert_eq!(file_name(Some("attachment; filename=\"a:b.zip\""), "https://a.b/x"), "a_b.zip");
        assert_eq!(file_name(Some("attachment; filename=x; filename*=UTF-8''%D0%AF.mp4"), "https://a.b/x"), "Я.mp4");
        assert_eq!(safe_name("..\\..\\evil.exe"), ".._.._evil.exe");
        assert_eq!(safe_name("CON.txt"), "_CON.txt");
    }

    #[test]
    fn queues_links_and_persistence() {
        let d = tmp("queues");
        let s = DeferredStore::new(d.join("d.json"), d.join("dl"));
        assert!(!s.save_queues("{}"));
        assert!(!s.save_queues(r#"[{"id":"a"},{"id":"a"}]"#));
        assert!(s.save_queues(r#"[{"id":"a","title":"Т","trigger":"schedule","enabled":true,"rules":[{"on":120,"days":127},{"on":120,"days":127},{"on":2000,"days":1}]}]"#));
        assert_eq!(s.add_links("a", "https://x.invalid/1\nftp://no https://x.invalid/1"), 1);
        assert_eq!(s.add_links("нет", "https://x.invalid/2"), 0);
        let again = DeferredStore::new(d.join("d.json"), d.join("dl"));
        let st = state(&again);
        assert_eq!(st["queues"][0]["rules"].as_array().unwrap().len(), 1);
        assert_eq!(st["queues"][0]["items"][0]["state"], json!("pending"));
        let item = st["queues"][0]["items"][0]["id"].as_str().unwrap().to_string();
        again.command("a", "del", &item);
        assert!(state(&again)["queues"][0]["items"].as_array().unwrap().is_empty());
        assert!(again.save_queues("[]"));
        let _ = fs::remove_dir_all(&d);
    }

    /// Настоящее скачивание с локального сервера: обрыв на середине, докачка, сохранение под свободным именем.
    #[test]
    fn downloads_and_resumes() {
        use std::net::TcpListener;
        let server = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = server.local_addr().unwrap().port();
        std::thread::spawn(move || {
            for (i, conn) in server.incoming().take(2).enumerate() {
                let mut c = conn.unwrap();
                let mut buf = [0u8; 2048];
                let n = c.read(&mut buf).unwrap();
                let req = String::from_utf8_lossy(&buf[..n]).to_lowercase();
                if i == 0 {
                    c.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 10\r\nETag: \"v1\"\r\nConnection: close\r\n\r\nhello").unwrap();
                } else {
                    assert!(req.contains("range: bytes=5-"), "{req}");
                    c.write_all(b"HTTP/1.1 206 Partial Content\r\nContent-Length: 5\r\nContent-Range: bytes 5-9/10\r\nETag: \"v1\"\r\nConnection: close\r\n\r\nworld").unwrap();
                }
            }
        });
        let d = tmp("get");
        let dl = d.join("dl");
        fs::create_dir_all(&dl).unwrap();
        fs::write(dl.join("f.txt"), "старый").unwrap();
        let s = DeferredStore::new(d.join("d.json"), dl.clone());
        assert!(s.save_queues(r#"[{"id":"a","trigger":"schedule"}]"#));
        s.add_links("a", &format!("http://127.0.0.1:{port}/f.txt"));
        s.command("a", "run", "");
        for _ in 0..200 {
            if state(&s)["queues"][0]["active"] == json!(false) {
                break;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
        let st = state(&s);
        assert_eq!(st["queues"][0]["items"][0]["state"], json!("done"), "{st}");
        assert_eq!(fs::read_to_string(dl.join("f (1).txt")).unwrap(), "helloworld");
        assert_eq!(fs::read_dir(&dl).unwrap().count(), 2);
        let _ = fs::remove_dir_all(&d);
    }
}
