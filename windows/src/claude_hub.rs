// Версия: 1.4 (23.12) — «Привет» всем агентам и по расписанию (claude_hello.rs), «нет токенов» по агентам. Откат: claude_hub.rs 1.3.
// Версия: 1.3 (21.12) — этап 6, шаг 6: unfinished() для восстановления после перезапуска, reachable(), запись файлов через временный. Откат: claude_hub.rs 1.2.
// Версия: 1.2 (21.12) — коммит fix.zip / fixit.zip, задачи swipeglide, ожидание сети (задача из очереди не теряется), автопродление. Откат: claude_hub.rs 1.0.
// Версия: 1.0 (21.12) — этап 6, шаг 4: состояние отправки задач — очередь, запуски агента, отправка по часам, перерывы, итоги для страницы.
// Всё, что не требует окна: им пользуются и мост (поток протокола), и Panel (поток окна). Файлы — в папке claude/.
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicI64, Ordering};
use std::sync::{Arc, Mutex};

use chrono::Local;
use serde_json::{json, Value};

use crate::agent_runs::Runs;
use crate::agent_schedule;
use crate::autocommit::{self, Settings};
use crate::claude_hello::{self, Env, Hello, Outgoing};
use crate::claude_queue::{self, Queue};
use crate::claude_task::{self, Job, Prep};
use crate::scheduled_send::Store;

const MAX_TEXT: usize = 100_000;
const MAX_CHATS: usize = 200;
const MAX_STOPS: usize = 50;
const NET_RETRY_MS: i64 = 30_000;

/// Есть ли связь с GitHub. Блокирует поток до нескольких секунд: не звать из потока окна.
pub fn online() -> bool {
    reachable("github.com")
}

pub fn reachable(host: &str) -> bool {
    use std::net::ToSocketAddrs;
    let Ok(addrs) = (host, 443).to_socket_addrs() else { return false };
    addrs.take(3).any(|a| std::net::TcpStream::connect_timeout(&a, std::time::Duration::from_secs(4)).is_ok())
}

static NET_ON: AtomicBool = AtomicBool::new(true);
static NET_AT: AtomicI64 = AtomicI64::new(0);

/// Есть ли связь с claude.ai без ожидания: прошлый ответ, а проверка идёт в стороне. Давно не проверяли — считается, что сеть есть.
pub fn net_online_cached() -> bool {
    let now = now_ms();
    let age = now - NET_AT.load(Ordering::SeqCst);
    if age > 10_000 {
        NET_AT.store(now, Ordering::SeqCst);
        std::thread::spawn(|| NET_ON.store(reachable("claude.ai"), Ordering::SeqCst));
    }
    age > 60_000 || NET_ON.load(Ordering::SeqCst)
}

pub fn now_ms() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

/// Задача от страницы.
pub struct Task<'a> {
    pub tab: &'a str,
    pub req: &'a str,
    pub text: &'a str,
    pub images: &'a str,
    pub plain: bool,
    pub resume: bool,
    pub fixit: bool,
}

pub struct Hub {
    dir: Option<PathBuf>,
    pub queue: Queue,
    pub runs: Runs,
    sched: Store,
    days: [agent_schedule::Day; 7],
    /// Вкладки в порядке появления (без «main»): номер агента.
    tabs: Vec<String>,
    /// (задача, вкладка, адрес чата) — для «доделать в том же диалоге».
    chats: Vec<(String, String, String)>,
    images: HashMap<String, String>,
    results: Vec<Value>,
    stops: Vec<Value>,
    in_flight: HashSet<String>,
    /// Подготовленные задачи, ждущие окна.
    pub outbox: Vec<Job>,
    saved: HashMap<&'static str, String>,
    pub ac: Settings,
    pub has_token: bool,
    commits: Vec<Value>,
    /// Чаты обычных задач: fix.zip из них не коммитится.
    plain_chats: Vec<String>,
    /// Открытый адрес и состояние чата по вкладкам.
    pub paths: HashMap<String, String>,
    pub kinds: HashMap<String, String>,
    pub fix_seq: HashMap<String, i64>,
    net_until: i64,
    pub hello: Hello,
    /// Токены кончились у агента (по странице его чата): вкладка -> до какого времени.
    tokens_out: HashMap<String, i64>,
}

impl Default for Hub {
    fn default() -> Self {
        Hub {
            dir: None, queue: Queue::default(), runs: Runs::default(), sched: Store::default(), days: agent_schedule::default_days(),
            tabs: Vec::new(), chats: Vec::new(), images: HashMap::new(), results: Vec::new(), stops: Vec::new(),
            in_flight: HashSet::new(), outbox: Vec::new(), saved: HashMap::new(),
            ac: Settings::default(), has_token: false, commits: Vec::new(), plain_chats: Vec::new(), paths: HashMap::new(),
            kinds: HashMap::new(), fix_seq: HashMap::new(), net_until: 0,
            hello: Hello::default(), tokens_out: HashMap::new(),
        }
    }
}

fn read(dir: &Path, name: &str) -> String {
    std::fs::read_to_string(dir.join(name)).unwrap_or_default()
}

fn image_file(dir: &Path, req: &str) -> PathBuf {
    dir.join(format!("img-{req}.json"))
}

impl Hub {
    pub fn load(&mut self, dir: &Path, now: i64) {
        let _ = std::fs::create_dir_all(dir);
        self.queue = Queue::from_json(&read(dir, "queue.json"));
        for i in self.queue.items.iter().filter(|i| i.img) {
            let raw = std::fs::read_to_string(image_file(dir, &i.id)).unwrap_or_default();
            self.images.insert(i.id.clone(), raw);
        }
        self.runs = Runs::from_json(&read(dir, "runs.json"), now);
        self.sched = serde_json::from_str(&read(dir, "scheduled.json")).unwrap_or_default();
        self.days = agent_schedule::parse(&read(dir, "rest.json")).unwrap_or_else(agent_schedule::default_days);
        self.tabs = serde_json::from_str(&read(dir, "tabs.json")).unwrap_or_default();
        self.chats = serde_json::from_str(&read(dir, "chats.json")).unwrap_or_default();
        self.stops = serde_json::from_str(&read(dir, "stops.json")).unwrap_or_default();
        self.ac = Settings::load(dir);
        self.has_token = !autocommit::token(dir).is_empty();
        self.commits = serde_json::from_str(&read(dir, "commits.json")).unwrap_or_default();
        self.plain_chats = serde_json::from_str(&read(dir, "plain.json")).unwrap_or_default();
        self.hello = Hello::from_json(&read(dir, "hello.json"));
        crate::claude_files::purge_old(dir);
        self.dir = Some(dir.to_path_buf());
    }

    /// Записать изменившееся.
    pub fn save(&mut self) {
        let Some(dir) = self.dir.clone() else { return };
        let files = [
            ("queue.json", self.queue.to_json()),
            ("runs.json", self.runs.to_json()),
            ("scheduled.json", serde_json::to_string(&self.sched).unwrap_or_default()),
            ("rest.json", agent_schedule::to_json(&self.days)),
            ("tabs.json", json!(self.tabs).to_string()),
            ("chats.json", json!(self.chats).to_string()),
            ("stops.json", json!(self.stops).to_string()),
            ("commits.json", json!(self.commits).to_string()),
            ("plain.json", json!(self.plain_chats).to_string()),
            ("hello.json", self.hello.to_json()),
        ];
        for (name, data) in files {
            if self.saved.get(name) != Some(&data) && crate::claude_health::write_atomic(&dir.join(name), &data).is_ok() {
                self.saved.insert(name, data);
            }
        }
    }

    pub fn work_dir(&self) -> PathBuf {
        self.dir.clone().unwrap_or_else(std::env::temp_dir)
    }

    // ---------- вкладки и чаты ----------

    pub fn add_tab(&mut self, id: &str) {
        if id != crate::claude::MAIN_ID && !self.tabs.iter().any(|t| t == id) {
            self.tabs.push(id.to_string());
        }
    }

    /// Вкладки с незаконченной задачей fix.zip / fixit.zip и чат каждой (для восстановления после перезапуска).
    pub fn unfinished(&self) -> Vec<(String, Option<String>)> {
        let mut out: Vec<(String, Option<String>)> = Vec::new();
        for r in self.runs.list.iter().rev().filter(|r| !r.plain && !r.released && r.state != crate::agent_runs::St::Done) {
            let known = r.tab == crate::claude::MAIN_ID || self.tabs.contains(&r.tab);
            if known && !out.iter().any(|o| o.0 == r.tab) {
                let path = self.chats.iter().rev().find(|c| c.0 == r.req && c.1 == r.tab).map(|c| c.2.clone());
                out.push((r.tab.clone(), path));
            }
        }
        out
    }

    pub fn forget_tab(&mut self, id: &str) {
        self.tabs.retain(|t| t != id);
        self.hello.forget(id);
        self.tokens_out.remove(id);
        self.runs.release_waiting(now_ms(), |r| r.tab == id);
    }

    fn number_of(&self, tab: &str) -> usize {
        self.tabs.iter().position(|t| t == tab).map_or(1, |i| i + 2)
    }

    /// Занятия «агент» для острова: запуски с номером агента.
    pub fn island_runs(&mut self, now: i64) -> Vec<Value> {
        let mut list = self.runs.island(now);
        for r in &mut list {
            let num = r["tab"].as_str().map_or(1, |t| self.number_of(t));
            r["num"] = json!(num);
        }
        list
    }

    pub fn toggle_renew(&mut self, req: &str) {
        if let Some(r) = self.runs.list.iter_mut().rev().find(|r| r.req == req) {
            r.no_renew = !r.no_renew;
        }
        self.save();
    }

    pub fn remember_chat(&mut self, req: &str, tab: &str, path: &str) {
        if !path.starts_with("/chat/") {
            return;
        }
        self.chats.retain(|c| c.0 != req);
        self.chats.push((req.into(), tab.into(), path.into()));
        let extra = self.chats.len().saturating_sub(MAX_CHATS);
        self.chats.drain(..extra);
    }

    pub fn remember_plain(&mut self, path: &str) {
        if path.starts_with("/chat/") && !self.plain_chats.iter().any(|p| p == path) {
            self.plain_chats.push(path.into());
            let extra = self.plain_chats.len().saturating_sub(MAX_CHATS);
            self.plain_chats.drain(..extra);
        }
    }

    // ---------- автокоммит ----------

    fn in_plain_chat(&self, tab: &str) -> bool {
        self.paths.get(tab).is_some_and(|p| self.plain_chats.contains(p))
    }

    /// Забирать ли скачивание этой вкладки в коммит.
    pub fn commit_wanted(&mut self, tab: &str, fixit: bool) -> bool {
        self.has_token && self.ac.project(fixit).enabled && !self.in_plain_chat(tab)
    }

    /// Настройка для auto_fix.js вкладки.
    pub fn fix_cfg_js(&mut self, tab: &str) -> String {
        let awaiting = self.runs.awaiting_fix(tab);
        let fixit = awaiting.unwrap_or(false);
        let enabled = self.commit_wanted(tab, fixit);
        format!("window.__ltFixCfg={};", json!({ "enabled": enabled, "waiting": awaiting.is_some(), "fixit": fixit }))
    }

    pub fn save_project(&mut self, fixit: bool, owner: &str, repo: &str, branch: &str, enabled: bool) -> bool {
        let p = self.ac.project(fixit);
        p.owner = owner.trim().into();
        p.repo = repo.trim().into();
        p.branch = Some(branch.trim()).filter(|b| !b.is_empty()).unwrap_or("main").into();
        p.enabled = enabled;
        self.ac.store(&self.work_dir())
    }

    pub fn set_token(&mut self, value: &str) -> bool {
        let dir = self.work_dir();
        let done = autocommit::set_token(&dir, value);
        self.has_token = !autocommit::token(&dir).is_empty();
        done
    }

    pub fn record(&mut self, fixit: bool, status: &str, text: &str) {
        self.ac.project(fixit).last = autocommit::Last { time: now_ms(), status: status.into(), text: text.into() };
        self.ac.store(&self.work_dir());
    }

    pub fn take_commits(&mut self) -> String {
        Value::Array(std::mem::take(&mut self.commits)).to_string()
    }

    // ---------- отправка ----------

    fn accepts(t: &Task) -> bool {
        claude_queue::valid_req_id(t.req) && !t.text.trim().is_empty() && crate::claude::safe_id(t.tab).is_some()
    }

    /// Начать отправку: запуск агента заводится сразу, архив скачивается отдельным потоком (dispatch).
    fn begin(&mut self, mut prep: Prep, resume: bool, now: i64) -> Option<Prep> {
        if !self.in_flight.insert(prep.req.clone()) {
            return None;
        }
        if resume && !prep.plain {
            if let Some(c) = self.chats.iter().find(|c| c.0 == prep.req && c.1 == prep.tab) {
                prep.resume_path = Some(c.2.clone());
                prep.text = if prep.fixit { claude_task::RESUME_TEXT.replace("fix.zip", "fixit.zip") } else { claude_task::RESUME_TEXT.to_string() };
                prep.images.clear(); // картинки задачи в том чате уже есть
            }
        }
        self.runs.supersede(&prep.req);
        self.runs.start(&prep.tab, &prep.req, prep.plain, now);
        if let Some(r) = self.runs.list.last_mut() {
            r.fixit = prep.fixit;
        }
        Some(prep)
    }

    fn drop_images(&mut self, req: &str) {
        self.images.remove(req);
        if let Some(dir) = &self.dir {
            let _ = std::fs::remove_file(image_file(dir, req));
        }
    }

    /// Всё, что в очереди может уйти сейчас.
    pub fn pump(&mut self, now: i64) -> Vec<Prep> {
        self.runs.fail_stale(now);
        if now < self.net_until {
            return Vec::new();
        }
        let allowed = agent_schedule::rest_end(&Local, &self.days, now) == 0;
        let runs = &self.runs;
        let ready = self.queue.take_ready(|t| runs.tab_busy(t, now), |f| runs.fix_busy(f, now), allowed);
        let mut out = Vec::new();
        for i in ready {
            let images = self.images.get(&i.id).cloned().unwrap_or_default();
            // задача остаётся в очереди (sending), пока не известен итог
            let prep = Prep { fixit: i.fixit, req: i.id, tab: i.tab, text: i.text, plain: i.plain, resume_path: None, images };
            out.extend(self.begin(prep, i.resume, now));
        }
        out
    }

    /// В очередь: "sent" | "queued" | "" (не принята).
    pub fn submit(&mut self, t: Task, now: i64) -> (&'static str, Vec<Prep>) {
        if !Self::accepts(&t) || (t.fixit && !t.plain && self.ac.fixit_url().is_none()) {
            return ("", Vec::new());
        }
        if self.in_flight.contains(t.req) {
            return (claude_queue::ST_SENT, Vec::new());
        }
        let img = !t.images.trim().is_empty() && t.images.trim() != "[]";
        let item = claude_queue::Item {
            id: t.req.into(), tab: t.tab.into(), plain: t.plain, text: t.text.chars().take(MAX_TEXT).collect(),
            img, at: now, resume: t.resume, fixit: t.fixit, sending: false,
        };
        if !self.queue.submit(item) {
            return ("", Vec::new());
        }
        self.drop_images(t.req);
        if img {
            if let Some(dir) = &self.dir {
                let _ = std::fs::write(image_file(dir, t.req), t.images);
            }
            self.images.insert(t.req.into(), t.images.into());
        }
        self.add_tab(t.tab);
        if t.resume && !t.plain {
            self.runs.supersede(t.req);
        }
        let preps = self.pump(now);
        (self.queue.status(t.req), preps)
    }

    /// Мимо очереди, расписания и занятости агента (кнопки «отправить сейчас»).
    pub fn send_now(&mut self, t: Task, now: i64) -> (bool, Vec<Prep>) {
        if !Self::accepts(&t) || (t.fixit && !t.plain && self.ac.fixit_url().is_none()) {
            return (false, Vec::new());
        }
        self.queue.cancel(t.req);
        self.drop_images(t.req);
        self.add_tab(t.tab);
        let prep = Prep {
            req: t.req.into(), tab: t.tab.into(), text: t.text.trim().chars().take(MAX_TEXT).collect(),
            plain: t.plain, fixit: t.fixit && !t.plain, resume_path: None, images: t.images.into(),
        };
        (true, self.begin(prep, t.resume, now).into_iter().collect())
    }

    /// Итог отправки: странице и запуску агента.
    pub fn finish_send(&mut self, req: &str, ok: bool, msg: &str, now: i64) {
        self.in_flight.remove(req);
        if req.starts_with(claude_hello::REQ_PREFIX) {
            self.hello.on_result(req, ok, msg, now); // «Привет» агента не занимает и странице итогом не уходит
            return;
        }
        self.queue.finish(req);
        self.drop_images(req);
        self.results.push(json!({ "id": req, "ok": ok, "msg": msg }));
        let extra = self.results.len().saturating_sub(MAX_STOPS);
        self.results.drain(..extra);
        self.runs.task_result(req, ok, msg, now);
    }

    /// Отправка не удалась. Без сети задача из очереди остаётся в ней и уходит позже.
    pub fn fail_send(&mut self, req: &str, msg: &str, offline: bool, now: i64) {
        if offline && self.queue.items.iter().any(|i| i.id == req && i.sending) {
            self.in_flight.remove(req);
            self.runs.drop_req(req);
            self.queue.requeue(req);
            self.net_until = now + NET_RETRY_MS;
        } else {
            self.finish_send(req, false, msg, now);
        }
    }

    pub fn take_results(&mut self) -> String {
        Value::Array(std::mem::take(&mut self.results)).to_string()
    }

    pub fn page_state(&mut self, tab: &str, kind: &str, gen: bool, mut reset_at: i64, now: i64) {
        let readable = reset_at > now && reset_at - now <= 30 * 3_600_000;
        // время снятия не прочитано, а идёт окно от «Привета» — токены вернутся к его концу
        let hello_end = self.hello.window_end(tab, now);
        if gen || kind == "tools" || kind == "ask" {
            self.tokens_out.remove(tab);
        } else if kind == "tokens" {
            if !readable && hello_end - 60_000 > now {
                reset_at = hello_end - 60_000;
            }
            if readable {
                self.tokens_out.insert(tab.to_string(), reset_at + 60_000);
            } else if self.tokens_until(tab, now) == 0 {
                let until = if hello_end > now { hello_end } else { now + claude_hello::WINDOW_MS };
                self.tokens_out.insert(tab.to_string(), until);
            }
        }
        if let Some(req) = self.runs.page_state(tab, kind, gen, reset_at, now) {
            let n = self.number_of(tab);
            self.stops.push(json!({ "id": req, "tab": tab, "n": n, "t": now }));
            let extra = self.stops.len().saturating_sub(MAX_STOPS);
            self.stops.drain(..extra);
        }
    }

    pub fn take_stops(&mut self) -> String {
        Value::Array(std::mem::take(&mut self.stops)).to_string()
    }

    // ---------- «Привет» ----------

    fn tokens_until(&self, tab: &str, now: i64) -> i64 {
        self.tokens_out.get(tab).copied().filter(|&u| u > now).unwrap_or(0)
    }

    fn agent_ids(&self) -> Vec<String> {
        std::iter::once(crate::claude::MAIN_ID.to_string()).chain(self.tabs.iter().cloned()).collect()
    }

    fn with_env<R>(&mut self, online: bool, now: i64, f: impl FnOnce(&mut Hello, &Env) -> R) -> R {
        let ids = self.agent_ids();
        let (runs, out) = (&self.runs, &self.tokens_out);
        let busy = |t: &str| runs.tab_busy(t, now);
        let tokens = |t: &str| out.get(t).copied().filter(|&u| u > now).unwrap_or(0);
        f(&mut self.hello, &Env { ids: &ids, online, busy: &busy, tokens: &tokens })
    }

    /// «Привет» идёт обычной задачей в новый чат, но запуска агента не заводит.
    fn hello_preps(&mut self, list: Vec<Outgoing>) -> Vec<Prep> {
        list.into_iter()
            .map(|(tab, req)| {
                self.in_flight.insert(req.clone());
                Prep { req, tab, text: claude_hello::TEXT.to_string(), plain: true, ..Prep::default() }
            })
            .collect()
    }

    pub fn hello_all(&mut self, skip: &str, online: bool, now: i64) -> (String, Vec<Prep>) {
        let (answer, list) = self.with_env(online, now, |h, env| h.send_all(skip, env, now));
        (answer, self.hello_preps(list))
    }

    pub fn hello_state(&mut self, now: i64) -> String {
        self.with_env(true, now, |h, env| h.state_json(env, now))
    }

    fn hello_tick(&mut self, now: i64) -> Vec<Prep> {
        if !self.hello.scheduled() {
            return Vec::new();
        }
        let list = self.with_env(net_online_cached(), now, |h, env| h.tick(&Local, env, now));
        self.hello_preps(list)
    }

    // ---------- очередь ----------

    pub fn cancel(&mut self, req: &str) -> bool {
        let done = self.queue.cancel(req);
        if done {
            self.drop_images(req);
        }
        done
    }

    /// «Не ждать»: сколько запусков снято.
    pub fn release(&mut self, mode: &str, now: i64) -> usize {
        if mode == "plain" {
            let waiting: HashSet<String> = self.queue.items.iter().filter(|i| i.plain).map(|i| i.tab.clone()).collect();
            self.runs.release_waiting(now, |r| waiting.contains(&r.tab))
        } else {
            let fixit = mode == "fixit";
            self.runs.release_waiting(now, |r| !r.plain && r.fixit == fixit)
        }
    }

    // ---------- перерывы ----------

    pub fn rest_json(&self, now: i64) -> String {
        let end = agent_schedule::rest_end(&Local, &self.days, now);
        json!({ "days": self.days, "rest": end > 0, "end": end }).to_string()
    }

    pub fn set_rest(&mut self, raw: &str) -> bool {
        let Some(days) = agent_schedule::parse(raw) else { return false };
        self.days = days;
        true
    }

    // ---------- по часам ----------

    pub fn sched_set(&mut self, list: &str, now: i64) -> bool {
        self.sched.set(list, now)
    }
    pub fn sched_cancel(&mut self, id: &str) -> bool {
        self.sched.cancel(id)
    }
    pub fn sched_armed(&self) -> String {
        self.sched.armed_json()
    }
    pub fn sched_take(&mut self) -> String {
        self.sched.take_done()
    }

    /// Наступившие отправки — в очередь, затем то, что может уйти.
    pub fn tick(&mut self, now: i64) -> Vec<Prep> {
        let mut preps = Vec::new();
        let mut results = Vec::new();
        for d in self.sched.due(now) {
            let task = Task { tab: &d.tab, req: &d.id, text: &d.text, images: "", plain: d.plain, resume: false, fixit: d.fixit && !d.plain };
            let (st, p) = self.submit(task, now);
            preps.extend(p);
            results.push((d, st));
        }
        self.sched.complete(&results, now);
        preps.extend(self.pump(now));
        preps.extend(self.hello_tick(now));
        preps
    }
}

pub fn lock(hub: &Mutex<Hub>) -> std::sync::MutexGuard<'_, Hub> {
    hub.lock().unwrap_or_else(|e| e.into_inner())
}

/// Подготовить задачи в фоне: готовые ложатся в outbox, сбой — сразу итогом.
pub fn dispatch(hub: &Arc<Mutex<Hub>>, preps: Vec<Prep>) {
    for prep in preps {
        let hub = Arc::clone(hub);
        std::thread::spawn(move || {
            let (dir, req) = (lock(&hub).work_dir(), prep.req.clone());
            let ready = claude_task::prepare(&dir, prep);
            let offline = ready.is_err() && !online();
            let mut h = lock(&hub);
            match ready {
                Ok(job) => h.outbox.push(job),
                Err(e) => h.fail_send(&req, &e, offline, now_ms()),
            }
            h.save();
        });
    }
}

/// Вкладка скачала fix.zip / fixit.zip: коммит в отдельном потоке.
pub fn commit_download(hub: &Arc<Mutex<Hub>>, tab: &str, file: PathBuf, fixit: bool, success: bool) -> std::thread::JoinHandle<()> {
    let (hub, tab) = (Arc::clone(hub), tab.to_string());
    std::thread::spawn(move || {
        let label = if fixit { "fixit.zip" } else { "fix.zip" };
        let (req, project, dir) = {
            let mut h = lock(&hub);
            let path = h.paths.get(&tab).cloned().unwrap_or_default();
            let hint = h.chats.iter().rev().find(|c| c.1 == tab && c.2 == path).map(|c| c.0.clone());
            let req = h.runs.begin_fix(&tab, hint.as_deref(), fixit, now_ms());
            (req, h.ac.project(fixit).clone(), h.work_dir())
        };
        let result = match std::fs::read(&file) {
            Ok(bytes) if success => autocommit::process(&bytes, &project, &autocommit::token(&dir), label),
            _ => Err(format!("не удалось скачать {label}")),
        };
        let mut h = lock(&hub);
        let now = now_ms();
        if let Some(req) = &req {
            h.runs.end_fix(req, result.is_ok(), now);
        }
        match result {
            Ok((status, text)) => {
                h.record(fixit, status, &text);
                let _ = std::fs::remove_file(&file);
                if let (Some(req), "ok") = (req, status) {
                    h.commits.push(json!({ "id": req, "tab": tab, "t": now }));
                    let extra = h.commits.len().saturating_sub(MAX_STOPS);
                    h.commits.drain(..extra);
                }
            }
            Err(e) => h.record(fixit, "error", &e), // архив остаётся в claude/dl
        }
        h.save();
    })
}

static MANUAL: [AtomicBool; 2] = [AtomicBool::new(false), AtomicBool::new(false)];

/// «Закоммитить fix.zip / fixit.zip»: самый свежий архив из «Загрузок». false — прошлый коммит ещё идёт.
pub fn commit_from_downloads(hub: &Arc<Mutex<Hub>>, fixit: bool) -> bool {
    if MANUAL[fixit as usize].swap(true, Ordering::SeqCst) {
        return false;
    }
    let hub = Arc::clone(hub);
    std::thread::spawn(move || {
        let label = if fixit { "fixit.zip" } else { "fix.zip" };
        let newest = std::env::var_os("USERPROFILE")
            .and_then(|p| std::fs::read_dir(PathBuf::from(p).join("Downloads")).ok())
            .and_then(|d| {
                d.flatten()
                    .filter(|e| autocommit::zip_kind(&e.file_name().to_string_lossy()) == Some(fixit))
                    .max_by_key(|e| e.metadata().and_then(|m| m.modified()).ok())
            });
        // коммитится копия: файл в «Загрузках» остаётся на месте
        let dir = lock(&hub).work_dir().join("dl");
        let _ = std::fs::create_dir_all(&dir);
        let copy = newest.and_then(|e| {
            let to = dir.join(format!("{}-{label}", now_ms()));
            std::fs::copy(e.path(), &to).ok().map(|_| to)
        });
        match copy {
            Some(file) => {
                let _ = commit_download(&hub, "", file, fixit, true).join();
            }
            None => {
                let mut h = lock(&hub);
                h.record(fixit, "error", &format!("в «Загрузках» нет {label}"));
                h.save();
            }
        }
        MANUAL[fixit as usize].store(false, Ordering::SeqCst);
    });
    true
}

pub fn commit_state(hub: &Arc<Mutex<Hub>>, fixit: bool) -> String {
    let busy = MANUAL[fixit as usize].load(Ordering::SeqCst);
    let last = json!(lock(hub).ac.project(fixit).last);
    json!({ "busy": busy, "last": last }).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn task<'a>(req: &'a str, tab: &'a str, plain: bool) -> Task<'a> {
        Task { tab, req, text: "t", images: "[]", plain, resume: false, fixit: false }
    }

    #[test]
    fn second_task_waits_for_agent() {
        let mut h = Hub::default();
        let (st, p) = h.submit(task("a", "main", true), 1_000);
        assert_eq!((st, p.len()), ("sent", 1));
        assert_eq!(h.submit(task("b", "main", true), 1_001).0, "queued");
        h.finish_send("a", false, "сбой", 1_002);
        assert_eq!(h.pump(1_003).len(), 1);
        assert!(h.take_results().contains("\"ok\":false"));
        assert_eq!(h.take_results(), "[]");
        assert_eq!(h.submit(task("bad id", "main", true), 1_004).0, "");
    }

    #[test]
    fn hello_does_not_occupy_agent() {
        let mut h = Hub::default();
        let (answer, preps) = h.hello_all("[]", true, 1_000);
        assert_eq!(preps.len(), 1);
        assert!(answer.contains("\"sent\":[\"main\"]"));
        assert!(!h.runs.tab_busy("main", 1_001));
        h.finish_send(&preps[0].req, true, "", 2_000);
        assert_eq!(h.take_results(), "[]");
        assert!(h.hello.window_end("main", 3_000) > 0);
    }

    #[test]
    fn offline_task_stays_in_queue() {
        let mut h = Hub::default();
        h.submit(task("a", "main", true), 1_000);
        h.fail_send("a", "нет сети", true, 2_000);
        assert_eq!(h.queue.status("a"), claude_queue::ST_QUEUED);
        assert!(h.pump(3_000).is_empty());
        assert_eq!(h.pump(2_000 + NET_RETRY_MS).len(), 1);
        assert_eq!(h.take_results(), "[]");
    }

    #[test]
    fn restart_resends_unsent_task_and_restores_sent_chat() {
        let dir = std::env::temp_dir().join(format!("lt-hub-restart-{}", std::process::id()));
        let now = now_ms();
        let mut h = Hub::default();
        h.load(&dir, now);
        h.days.iter_mut().for_each(|d| d.on = false);
        h.submit(task("a", "main", false), now);
        h.save();
        let mut back = Hub::default();
        back.load(&dir, now);
        assert_eq!(back.pump(now).len(), 1); // своя прежняя отправка задачу не держит
        back.finish_send("a", true, "", now);
        back.remember_chat("a", "main", "/chat/z");
        back.save();
        let mut third = Hub::default();
        third.load(&dir, now);
        assert_eq!(third.unfinished(), vec![("main".to_string(), Some("/chat/z".to_string()))]);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn resume_goes_to_the_same_chat_and_stop_has_agent_number() {
        let mut h = Hub::default();
        h.days.iter_mut().for_each(|d| d.on = false);
        h.submit(task("a", "t2", false), 1_000);
        h.finish_send("a", true, "", 1_001);
        h.remember_chat("a", "t2", "/chat/x");
        h.page_state("t2", "tokens", false, 0, 1_002);
        assert!(h.take_stops().contains("\"n\":2"));
        let mut t = task("a", "t2", false);
        t.resume = true;
        let (st, p) = h.submit(t, 1_003);
        assert_eq!(st, "sent");
        assert_eq!(p[0].resume_path.as_deref(), Some("/chat/x"));
    }
}
