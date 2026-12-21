// Версия: 1.0 (21.12) — этап 6, шаг 4: состояние отправки задач — очередь, запуски агента, отправка по часам, перерывы, итоги для страницы.
// Всё, что не требует окна: им пользуются и мост (поток протокола), и Panel (поток окна). Файлы — в папке claude/.
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use chrono::Local;
use serde_json::{json, Value};

use crate::agent_runs::Runs;
use crate::agent_schedule;
use crate::claude_queue::{self, Queue};
use crate::claude_task::{self, Job, Prep};
use crate::scheduled_send::Store;

const MAX_TEXT: usize = 100_000;
const MAX_CHATS: usize = 200;
const MAX_STOPS: usize = 50;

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
}

impl Default for Hub {
    fn default() -> Self {
        Hub {
            dir: None, queue: Queue::default(), runs: Runs::default(), sched: Store::default(), days: agent_schedule::default_days(),
            tabs: Vec::new(), chats: Vec::new(), images: HashMap::new(), results: Vec::new(), stops: Vec::new(),
            in_flight: HashSet::new(), outbox: Vec::new(), saved: HashMap::new(),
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
        ];
        for (name, data) in files {
            if self.saved.get(name) != Some(&data) && std::fs::write(dir.join(name), &data).is_ok() {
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

    pub fn forget_tab(&mut self, id: &str) {
        self.tabs.retain(|t| t != id);
        self.runs.release_waiting(now_ms(), |r| r.tab == id);
    }

    fn number_of(&self, tab: &str) -> usize {
        self.tabs.iter().position(|t| t == tab).map_or(1, |i| i + 2)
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
                prep.text = claude_task::RESUME_TEXT.to_string();
                prep.images.clear(); // картинки задачи в том чате уже есть
            }
        }
        self.runs.supersede(&prep.req);
        self.runs.start(&prep.tab, &prep.req, prep.plain, now);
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
        let allowed = agent_schedule::rest_end(&Local, &self.days, now) == 0;
        let runs = &self.runs;
        let ready = self.queue.take_ready(|t| runs.tab_busy(t, now), |f| runs.fix_busy(f, now), allowed);
        let mut out = Vec::new();
        for i in ready {
            self.queue.finish(&i.id);
            let images = self.images.get(&i.id).cloned().unwrap_or_default();
            self.drop_images(&i.id);
            let prep = Prep { req: i.id, tab: i.tab, text: i.text, plain: i.plain, resume_path: None, images };
            out.extend(self.begin(prep, i.resume, now));
        }
        out
    }

    /// В очередь: "sent" | "queued" | "" (не принята).
    pub fn submit(&mut self, t: Task, now: i64) -> (&'static str, Vec<Prep>) {
        if !Self::accepts(&t) {
            return ("", Vec::new());
        }
        if self.in_flight.contains(t.req) {
            return (claude_queue::ST_SENT, Vec::new());
        }
        let img = !t.images.trim().is_empty() && t.images.trim() != "[]";
        let item = claude_queue::Item {
            id: t.req.into(), tab: t.tab.into(), plain: t.plain, text: t.text.chars().take(MAX_TEXT).collect(),
            img, at: now, resume: t.resume, fixit: false, sending: false,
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
        if !Self::accepts(&t) {
            return (false, Vec::new());
        }
        self.queue.cancel(t.req);
        self.drop_images(t.req);
        self.add_tab(t.tab);
        let prep = Prep {
            req: t.req.into(), tab: t.tab.into(), text: t.text.trim().chars().take(MAX_TEXT).collect(),
            plain: t.plain, resume_path: None, images: t.images.into(),
        };
        (true, self.begin(prep, t.resume, now).into_iter().collect())
    }

    /// Итог отправки: странице и запуску агента.
    pub fn finish_send(&mut self, req: &str, ok: bool, msg: &str, now: i64) {
        self.in_flight.remove(req);
        self.results.push(json!({ "id": req, "ok": ok, "msg": msg }));
        let extra = self.results.len().saturating_sub(MAX_STOPS);
        self.results.drain(..extra);
        self.runs.task_result(req, ok, msg, now);
    }

    pub fn take_results(&mut self) -> String {
        Value::Array(std::mem::take(&mut self.results)).to_string()
    }

    pub fn page_state(&mut self, tab: &str, kind: &str, gen: bool, reset_at: i64, now: i64) {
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
            let task = Task { tab: &d.tab, req: &d.id, text: &d.text, images: "", plain: d.plain, resume: false };
            // fixit.zip на Windows ещё не поддерживается: пустой итог — задача остаётся за страницей
            let (st, p) = if d.fixit { ("", Vec::new()) } else { self.submit(task, now) };
            preps.extend(p);
            results.push((d, st));
        }
        self.sched.complete(&results, now);
        preps.extend(self.pump(now));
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
            let mut h = lock(&hub);
            match ready {
                Ok(job) => h.outbox.push(job),
                Err(e) => h.finish_send(&req, false, &e, now_ms()),
            }
            h.save();
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn task<'a>(req: &'a str, tab: &'a str, plain: bool) -> Task<'a> {
        Task { tab, req, text: "t", images: "[]", plain, resume: false }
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
