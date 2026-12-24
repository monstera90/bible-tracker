// Версия: 1.0 (24.12) — обычное скачивание на Windows (перенос DownloadLauncher.kt / DownloadEngine.kt): файлы со вкладок-сайтов и Claude
// качает программа — в несколько потоков или обычным способом, с ходом на острове; `blob:` и `data:` сохраняет WebView2, но в папку по
// правилам (folders.rs). Окно выбора — как на Android: только если сервер не отдаёт файл частями или не сообщает размер.
// Список живёт, пока запущена программа. Откат: удалить файл и всё с ним связанное из main.rs, claude.rs, usertabs.rs, island.rs.
use std::collections::HashMap;
use std::fs;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, AtomicU8, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, OnceLock};
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tao::dpi::LogicalSize;
use tao::event_loop::EventLoopWindowTarget;
use tao::window::{Window, WindowBuilder, WindowId};
use wry::http::Request;
use wry::{WebContext, WebView, WebViewBuilder};

use crate::deferred::{awake, file_name, safe_name, Task, DISCARD, GO, PAUSE};

const THREADS: u64 = 4;
const MIN_PART: u64 = 1 << 20;
const ATTEMPTS: u32 = 5;
const AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) LifeTracker";

/// Сообщения потоку окна.
pub enum Msg {
    /// WebView2 начала скачивание http(s): его отменили, качаем сами (cookie берёт поток окна).
    Start { source: String, url: String, name: String },
    /// Сервер не отдаёт файл частями — спросить, как качать.
    Ask(String),
    /// Ответ из окна выбора: `single`, `multi`, `cancel`.
    Choice(String, String),
}

#[derive(Clone, Copy, PartialEq)]
enum State {
    Probing,
    Asking,
    Running,
    Paused,
    Done,
    Failed,
}

struct Entry {
    url: String,
    name: String,
    headers: Vec<(String, String)>,
    state: State,
    error: String,
    multi: bool,
    ranges: bool,
    /// Поток скачивания ещё жив.
    busy: bool,
    flag: Arc<AtomicU8>,
    done: Arc<AtomicU64>,
    total: Arc<AtomicU64>,
    /// Сколько скачано в каждой части (для «продолжить»).
    parts: Arc<Vec<AtomicU64>>,
    validator: String,
    path: String,
    folder: String,
    started: Instant,
    base: u64,
    /// Остров уже видел это скачивание идущим.
    seen: bool,
    /// `blob:` / `data:`: качает WebView2.
    page: bool,
}

struct Hub {
    downloads: PathBuf,
    send: Arc<dyn Fn(Msg) + Send + Sync>,
    list: Mutex<(u64, HashMap<String, Entry>)>,
}

static HUB: OnceLock<Hub> = OnceLock::new();

pub fn init(downloads: PathBuf, send: Arc<dyn Fn(Msg) + Send + Sync>) {
    let _ = HUB.set(Hub { downloads, send, list: Mutex::default() });
}

fn lock(h: &Hub) -> MutexGuard<'_, (u64, HashMap<String, Entry>)> {
    h.list.lock().unwrap_or_else(|e| e.into_inner())
}

fn part_path(h: &Hub, id: &str) -> PathBuf {
    h.downloads.join(format!(".lt-{}-{id}.part", std::process::id()))
}

fn entry(url: &str, name: &str, state: State) -> Entry {
    Entry {
        url: url.to_string(),
        name: name.to_string(),
        headers: Vec::new(),
        state,
        error: String::new(),
        multi: false,
        ranges: false,
        busy: false,
        flag: Arc::default(),
        done: Arc::default(),
        total: Arc::default(),
        parts: Arc::default(),
        validator: String::new(),
        path: String::new(),
        folder: String::new(),
        started: Instant::now(),
        base: 0,
        seen: false,
        page: false,
    }
}

fn add(h: &Hub, e: Entry) -> String {
    let mut g = lock(h);
    g.0 += 1;
    let id = format!("n-{}", g.0);
    g.1.insert(id.clone(), e);
    id
}

// ---------- обработчики WebView2 ----------

/// `download_started_handler`. false — WebView2 не качает (http и https забирает программа).
pub fn on_started(source: &str, url: String, path: &mut PathBuf) -> bool {
    let Some(h) = HUB.get() else { return true };
    let name = safe_name(&path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default());
    if url.starts_with("http://") || url.starts_with("https://") {
        (h.send)(Msg::Start { source: source.to_string(), url, name });
        return false;
    }
    let (dest, folder) = crate::folders::target(&name, &h.downloads);
    *path = dest.clone();
    let mut e = entry(&url, &name, State::Running);
    e.page = true;
    e.path = dest.to_string_lossy().into_owned();
    e.folder = folder;
    add(h, e);
    true
}

/// `download_completed_handler` (только для того, что качала сама WebView2).
pub fn on_completed(url: &str, success: bool) {
    let Some(h) = HUB.get() else { return };
    let mut g = lock(h);
    if let Some(e) = g.1.values_mut().find(|e| e.page && e.state == State::Running && e.url == url) {
        e.state = if success { State::Done } else { State::Failed };
        if !success {
            e.error = "Ошибка скачивания".to_string();
        }
    }
}

// ---------- разведка и запуск ----------

fn agent() -> ureq::Agent {
    // переадресации проходим сами: cookie не должны уйти на чужой сайт
    ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(15))
        .timeout_read(Duration::from_secs(30))
        .redirects(0)
        .user_agent(AGENT)
        .build()
}

fn request(url: &str, headers: &[(String, String)]) -> ureq::Request {
    let mut r = agent().get(url).set("Accept", "*/*").set("Accept-Encoding", "identity");
    for (k, v) in headers {
        r = r.set(k, v);
    }
    r
}

fn host(url: &str) -> &str {
    url.split("://").nth(1).unwrap_or("").split(['/', '?', '#']).next().unwrap_or("")
}

fn join_url(base: &str, to: &str) -> String {
    if to.starts_with("http://") || to.starts_with("https://") {
        return to.to_string();
    }
    let scheme = base.split("://").next().unwrap_or("https");
    if let Some(rest) = to.strip_prefix("//") {
        return format!("{scheme}://{rest}");
    }
    let origin = format!("{scheme}://{}", host(base));
    if to.starts_with('/') {
        return format!("{origin}{to}");
    }
    let path = base.split(['?', '#']).next().unwrap_or(base);
    match path.rfind('/') {
        Some(i) if i > origin.len() => format!("{}{to}", &path[..=i]),
        _ => format!("{origin}/{to}"),
    }
}

struct Probe {
    url: String,
    headers: Vec<(String, String)>,
    total: u64,
    ranges: bool,
    name: Option<String>,
    validator: String,
}

fn probe(url: &str, headers: &[(String, String)]) -> Result<Probe, String> {
    let mut url = url.to_string();
    let mut headers = headers.to_vec();
    for _ in 0..8 {
        let resp = match request(&url, &headers).set("Range", "bytes=0-0").call() {
            Ok(r) => r,
            Err(ureq::Error::Status(code, _)) => return Err(format!("ошибка сервера {code}")),
            Err(e) => return Err(format!("нет связи: {}", e.kind())),
        };
        if (300..400).contains(&resp.status()) {
            let Some(to) = resp.header("Location") else { return Err("переадресация без адреса".to_string()) };
            let next = join_url(&url, to);
            if host(&next) != host(&url) || (url.starts_with("https:") && next.starts_with("http:")) {
                headers.retain(|(k, _)| k != "Cookie");
            }
            url = next;
            continue;
        }
        let ranges = resp.status() == 206;
        let total = if ranges {
            resp.header("Content-Range").and_then(|v| v.rsplit('/').next()).and_then(|v| v.trim().parse().ok())
        } else {
            resp.header("Content-Length").and_then(|v| v.trim().parse().ok())
        }
        .unwrap_or(0);
        let disposition = resp.header("Content-Disposition");
        let name = disposition.filter(|d| d.contains("filename")).map(|d| file_name(Some(d), resp.get_url()));
        let validator = resp.header("ETag").filter(|v| !v.starts_with("W/")).or_else(|| resp.header("Last-Modified")).unwrap_or("").to_string();
        return Ok(Probe { url, headers, total, ranges, name, validator });
    }
    Err("слишком много переадресаций".to_string())
}

/// Новое скачивание (зовётся из потока окна; сеть — в своём потоке).
pub fn begin(url: String, name: String, cookies: String) {
    let Some(h) = HUB.get() else { return };
    let mut e = entry(&url, &name, State::Probing);
    if !cookies.is_empty() {
        e.headers.push(("Cookie".to_string(), cookies));
    }
    let headers = e.headers.clone();
    let id = add(h, e);
    std::thread::spawn(move || {
        let found = probe(&url, &headers);
        let mut g = lock(h);
        let Some(e) = g.1.get_mut(&id) else { return }; // отменили, пока проверяли
        match found {
            Ok(p) => {
                e.url = p.url;
                e.headers = p.headers;
                if let Some(n) = p.name {
                    e.name = n;
                }
                e.total.store(p.total, Ordering::Relaxed);
                e.validator = p.validator;
                e.ranges = p.ranges;
                if p.ranges && p.total > 0 {
                    e.multi = p.total >= 2 * MIN_PART;
                    launch(h, &id, e);
                } else {
                    e.state = State::Asking;
                    drop(g);
                    (h.send)(Msg::Ask(id));
                }
            }
            Err(err) => {
                e.state = State::Failed;
                e.error = err;
                e.seen = false;
            }
        }
    });
}

fn launch(h: &'static Hub, id: &str, e: &mut Entry) {
    e.state = State::Running;
    e.error.clear();
    e.busy = true;
    e.flag = Arc::new(AtomicU8::new(GO));
    e.started = Instant::now();
    let total = e.total.load(Ordering::Relaxed);
    if e.multi && e.parts.is_empty() {
        let n = THREADS.min(total / MIN_PART).max(1);
        e.parts = Arc::new((0..n).map(|_| AtomicU64::new(0)).collect());
    }
    e.base = e.done.load(Ordering::Relaxed);
    let job = Job {
        url: e.url.clone(),
        headers: e.headers.clone(),
        validator: e.validator.clone(),
        part: part_path(h, id),
        flag: Arc::clone(&e.flag),
        done: Arc::clone(&e.done),
        total: Arc::clone(&e.total),
        parts: Arc::clone(&e.parts),
        multi: e.multi,
    };
    let id = id.to_string();
    std::thread::spawn(move || {
        let _awake = awake::Guard::new();
        let result = job.run();
        finish(h, &id, job, result);
    });
}

fn finish(h: &'static Hub, id: &str, job: Job, result: Result<(), String>) {
    let name = lock(h).1.get(id).map(|e| e.name.clone());
    let discarded = job.flag.load(Ordering::SeqCst) == DISCARD;
    // перенос (на другой диск — долгий) делается без замка
    let saved = match (&result, name, discarded) {
        (Ok(()), Some(name), false) => Some(crate::folders::publish(&job.part, &h.downloads, &name)),
        _ => None,
    };
    let mut g = lock(h);
    let Some(e) = g.1.get_mut(id) else {
        let _ = fs::remove_file(&job.part); // отменили
        return;
    };
    e.busy = false;
    match saved {
        Some(Ok((path, folder))) => {
            e.state = State::Done;
            e.path = path.to_string_lossy().into_owned();
            e.folder = folder;
        }
        Some(Err(err)) => {
            e.state = State::Failed;
            e.error = err;
        }
        // нажали «продолжить», пока поток ещё выходил
        None if job.flag.load(Ordering::SeqCst) == PAUSE && e.state == State::Running => launch(h, id, e),
        None => {
            if let Err(err) = result {
                if job.flag.load(Ordering::SeqCst) == GO {
                    e.state = State::Failed;
                    e.error = err;
                }
            }
        }
    }
}

// ---------- скачивание ----------

struct Job {
    url: String,
    headers: Vec<(String, String)>,
    validator: String,
    part: PathBuf,
    flag: Arc<AtomicU8>,
    done: Arc<AtomicU64>,
    total: Arc<AtomicU64>,
    parts: Arc<Vec<AtomicU64>>,
    multi: bool,
}

impl Job {
    fn stopped(&self) -> bool {
        self.flag.load(Ordering::SeqCst) != GO
    }

    fn run(&self) -> Result<(), String> {
        if let Some(dir) = self.part.parent() {
            fs::create_dir_all(dir).map_err(|e| format!("не удалось создать папку: {e}"))?;
        }
        if !self.multi {
            // один поток: тот же загрузчик с повторами и докачкой, что у отложенных загрузок
            let task = Task {
                url: self.url.clone(),
                headers: self.headers.clone(),
                part: self.part.clone(),
                validator: self.validator.clone(),
                flag: Arc::clone(&self.flag),
                done: Arc::clone(&self.done),
                total: Arc::clone(&self.total),
            };
            return task.run(&|_: &str| {}).map(|_| ());
        }
        let total = self.total.load(Ordering::Relaxed);
        let n = self.parts.len() as u64;
        let fresh = self.parts.iter().all(|p| p.load(Ordering::Relaxed) == 0);
        fs::OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(fresh)
            .open(&self.part)
            .and_then(|f| f.set_len(total))
            .map_err(|e| format!("не удалось создать файл: {e}"))?;
        let size = total / n;
        std::thread::scope(|scope| {
            let threads: Vec<_> = (0..n)
                .map(|i| {
                    let start = i * size;
                    let end = if i + 1 == n { total } else { start + size };
                    scope.spawn(move || self.range(i as usize, start, end))
                })
                .collect();
            let mut result = Ok(());
            for t in threads {
                let r = t.join().unwrap_or_else(|_| Err("сбой потока".to_string()));
                if result.is_ok() {
                    result = r;
                }
            }
            result
        })
    }

    /// Часть [start, end) с повторами; продолжает с уже скачанного.
    fn range(&self, i: usize, start: u64, end: u64) -> Result<(), String> {
        let mut attempt = 0;
        loop {
            let before = self.parts[i].load(Ordering::Relaxed);
            if start + before >= end {
                return Ok(());
            }
            let result = self.chunk(i, start + before, end);
            if self.stopped() {
                return Err(String::new());
            }
            if let Err(e) = result {
                attempt = if self.parts[i].load(Ordering::Relaxed) > before { 1 } else { attempt + 1 };
                if attempt >= ATTEMPTS {
                    return Err(e);
                }
                std::thread::sleep(Duration::from_secs(u64::from(attempt) * 2));
            }
        }
    }

    fn chunk(&self, i: usize, from: u64, end: u64) -> Result<(), String> {
        let mut req = request(&self.url, &self.headers).set("Range", &format!("bytes={from}-{}", end - 1));
        if !self.validator.is_empty() {
            req = req.set("If-Range", &self.validator);
        }
        let resp = req.call().map_err(|_| "нет связи".to_string())?;
        let expected = format!("bytes {from}-");
        if resp.status() != 206 || !resp.header("Content-Range").is_some_and(|r| r.starts_with(&expected)) {
            return Err("сервер не отдал нужную часть файла".to_string());
        }
        let mut file = fs::OpenOptions::new().write(true).open(&self.part).map_err(|e| format!("запись файла: {e}"))?;
        file.seek(SeekFrom::Start(from)).map_err(|e| format!("запись файла: {e}"))?;
        let mut reader = resp.into_reader().take(end - from);
        let mut buf = vec![0u8; 64 * 1024];
        let mut got = from;
        while got < end {
            if self.stopped() {
                return Err(String::new());
            }
            let n = reader.read(&mut buf).map_err(|_| "обрыв загрузки".to_string())?;
            if n == 0 {
                return Err("обрыв загрузки".to_string());
            }
            file.write_all(&buf[..n]).map_err(|e| format!("запись файла: {e}"))?;
            got += n as u64;
            self.parts[i].fetch_add(n as u64, Ordering::Relaxed);
            self.done.fetch_add(n as u64, Ordering::Relaxed);
            crate::traffic::add("Архивы и обновления", n as u64);
        }
        Ok(())
    }
}

// ---------- остров ----------

pub fn island() -> Vec<Value> {
    let Some(h) = HUB.get() else { return Vec::new() };
    let mut g = lock(h);
    let list: Vec<Value> = g
        .1
        .iter_mut()
        .filter_map(|(id, e)| {
            let mut state = match e.state {
                State::Asking => return None,
                State::Probing | State::Running => "running",
                State::Paused => "paused",
                State::Done => "done",
                State::Failed => "failed",
            };
            // остров показывает итог только тому, что видел идущим: быстрый файл сначала отдаём «идущим»
            if !e.seen {
                e.seen = true;
                state = "running";
            }
            let done = e.done.load(Ordering::Relaxed);
            let total = e.total.load(Ordering::Relaxed);
            let secs = e.started.elapsed().as_secs_f64();
            let speed = if e.state == State::Running && secs >= 1.0 && done > e.base { ((done - e.base) as f64 / secs) as u64 } else { 0 };
            Some(json!({ "id": id, "state": state, "name": e.name, "error": e.error, "done": done, "total": total,
                         "speed": speed, "path": e.path, "folder": e.folder }))
        })
        .collect();
    list
}

/// Кнопки карточки острова: `pause`, `resume`, `retry`, `cancel`.
pub fn island_command(id: &str, cmd: &str) {
    let Some(h) = HUB.get() else { return };
    let mut g = lock(h);
    if cmd == "cancel" {
        if let Some(e) = g.1.remove(id) {
            e.flag.store(DISCARD, Ordering::SeqCst);
            if !e.busy && !e.page {
                let _ = fs::remove_file(part_path(h, id));
            }
        }
        return;
    }
    let Some(e) = g.1.get_mut(id) else { return };
    if e.page {
        return; // `blob:` остановить и повторить нельзя
    }
    match cmd {
        "pause" if e.state == State::Running => {
            e.flag.store(PAUSE, Ordering::SeqCst);
            e.state = State::Paused;
        }
        "resume" if e.state == State::Paused => {
            if e.busy {
                e.state = State::Running;
            } else {
                launch(h, id, e);
            }
        }
        "retry" if e.state == State::Failed && !e.busy => {
            e.parts = Arc::default();
            e.done = Arc::default();
            if e.total.load(Ordering::Relaxed) == 0 {
                e.multi = false;
            }
            let _ = fs::remove_file(part_path(h, id));
            launch(h, id, e);
        }
        _ => {}
    }
}

// ---------- окно выбора способа ----------

pub struct Dialog {
    // поле view объявлено раньше window: WebView2 закрывается до своего окна
    _view: WebView,
    window: Window,
    _context: WebContext,
    id: String,
}

fn html_text(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;")
}

impl Dialog {
    pub fn open<T: 'static>(target: &EventLoopWindowTarget<T>, base: &Path, id: String) -> Option<Dialog> {
        let h = HUB.get()?;
        let (name, total, ranges) = {
            let g = lock(h);
            let e = g.1.get(&id)?;
            (e.name.clone(), e.total.load(Ordering::Relaxed), e.ranges)
        };
        let size = if total > 0 { format!("{:.1} МБ", total as f64 / 1_048_576.0) } else { "размер неизвестен".to_string() };
        let note = if ranges { "" } else { "Сервер не поддерживает потоки: файл скачается обычным способом" };
        let page = format!(
            r#"<!doctype html><meta charset="utf-8"><style>
body{{font:15px system-ui;margin:16px;background:#f4f0f8;color:#3b3350;word-break:break-word}}
button{{font:600 14px system-ui;padding:9px 14px;margin:0 6px 0 0;border-radius:10px;border:1px solid #8f7fb8;background:#fff;color:#6a5a91;cursor:pointer}}
@media(prefers-color-scheme:dark){{body{{background:#26222e;color:#e8e3f2}}button{{background:#332d3f;color:#e8e3f2}}}}
</style><b>{}</b><p>{size}<br>{note}</p>
<button onclick="ipc.postMessage('single')">Обычное</button><button onclick="ipc.postMessage('multi')">В {THREADS} потока</button><button onclick="ipc.postMessage('cancel')">Отмена</button>"#,
            html_text(&name)
        );
        let window = WindowBuilder::new()
            .with_title("Скачать файл")
            .with_inner_size(LogicalSize::new(430.0, 210.0))
            .with_resizable(false)
            .with_always_on_top(true)
            .build(target)
            .ok()?;
        let mut context = WebContext::new(Some(base.join("island")));
        let send = Arc::clone(&h.send);
        let key = id.clone();
        let view = WebViewBuilder::with_web_context(&mut context)
            .with_ipc_handler(move |req: Request<String>| send(Msg::Choice(key.clone(), req.body().clone())))
            .with_html(page)
            .build(&window)
            .ok()?;
        Some(Dialog { _view: view, window, _context: context, id })
    }

    pub fn owns(&self, id: WindowId) -> bool {
        self.window.id() == id
    }

    pub fn id(&self) -> &str {
        &self.id
    }
}

/// Ответ окна выбора (или его закрытие — `cancel`).
pub fn choose(id: &str, cmd: &str) {
    let Some(h) = HUB.get() else { return };
    let mut g = lock(h);
    if cmd == "cancel" {
        g.1.remove(id);
        return;
    }
    let Some(e) = g.1.get_mut(id).filter(|e| e.state == State::Asking) else { return };
    // без диапазонов или размера потоки невозможны — качаем обычным способом
    e.multi = cmd == "multi" && e.ranges && e.total.load(Ordering::Relaxed) >= 2 * MIN_PART;
    e.seen = false;
    launch(h, id, e);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn joins_redirects() {
        assert_eq!(join_url("https://a.ru/x/y?z=1", "f.zip"), "https://a.ru/x/f.zip");
        assert_eq!(join_url("https://a.ru/x/y", "/f"), "https://a.ru/f");
        assert_eq!(join_url("https://a.ru", "f"), "https://a.ru/f");
        assert_eq!(join_url("https://a.ru/x", "//b.ru/f"), "https://b.ru/f");
    }
}
