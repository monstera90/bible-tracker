// Версия: 1.0 (23.12) — «Привет» всем агентам и по расписанию на Windows: перенос AgentHello.kt и AgentHelloSchedule.kt (без будильников Android:
// расписание проверяется, пока приложение запущено; пропущенное не старше 2 часов догоняется). Откат: удалить файл и вызовы из claude_hub.rs.
use std::collections::{BTreeMap, HashMap, HashSet};

use chrono::{DateTime, Datelike, Duration, TimeZone};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::agent_schedule::local_ms;

pub const TEXT: &str = "Привет";
/// По этому началу id отправка «Привета» отличается от задач страницы.
pub const REQ_PREFIX: &str = "agenthello";
/// Окно токенов: 5 часов и минута запаса.
pub const WINDOW_MS: i64 = (5 * 60 + 1) * 60_000;
const PENDING_MAX_MS: i64 = 6 * 60_000;
const GRACE_MS: i64 = 2 * 3_600_000;
const RETRY_MS: i64 = 2 * 3_600_000;
const RETRY_TAB_MS: i64 = 45_000;
const DEFER_MAX_MS: i64 = 24 * 3_600_000;
const DEFER_RETRY_MS: i64 = 5 * 60_000;
const LOOP_MS: i64 = 15_000;
const PARALLEL: usize = 2;
const MAX_PER_DAY: usize = 12;
const WHY_NO_TOKENS: &str = "нет токенов";

/// Время расписания: минуты от полуночи и когда добавлено (раньше этого не срабатывает).
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
struct Slot {
    m: u32,
    added: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct Job {
    slot: i64,
    start: i64,
    deadline: i64,
    done: Vec<String>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
struct Defer {
    slot: i64,
    since: i64,
    not_before: i64,
}

/// Что известно об агентах в момент вызова.
pub struct Env<'a> {
    /// Все агенты по порядку вкладок.
    pub ids: &'a [String],
    pub online: bool,
    pub busy: &'a dyn Fn(&str) -> bool,
    /// До какого времени у агента нет токенов (0 — есть).
    pub tokens: &'a dyn Fn(&str) -> i64,
}

/// «Отправить этот «Привет»»: (вкладка, id отправки).
pub type Outgoing = (String, String);

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Hello {
    sent_at: BTreeMap<String, i64>,
    days: Vec<Vec<Slot>>,
    last_check: i64,
    job: Option<Job>,
    report: Option<Value>,
    defer: BTreeMap<String, Defer>,
    #[serde(skip)]
    pending: HashMap<String, (String, i64)>,
    #[serde(skip)]
    errors: HashMap<String, String>,
    #[serde(skip)]
    ok_at: HashMap<String, i64>,
    #[serde(skip)]
    last_err: HashMap<String, String>,
    #[serde(skip)]
    wait: Vec<(String, String)>,
    #[serde(skip)]
    ids: Vec<String>,
    #[serde(skip)]
    tried: HashMap<String, i64>,
    #[serde(skip)]
    next_tick: i64,
}

fn slot_time<Tz: TimeZone>(tz: &Tz, now: i64, off: i64) -> Option<(usize, chrono::NaiveDate)> {
    let date = DateTime::from_timestamp_millis(now)?.with_timezone(tz).date_naive() + Duration::days(off);
    Some((date.weekday().num_days_from_monday() as usize, date))
}

impl Hello {
    pub fn from_json(raw: &str) -> Hello {
        serde_json::from_str(raw).unwrap_or_default()
    }

    pub fn to_json(&self) -> String {
        serde_json::to_string(self).unwrap_or_default()
    }

    // ---------- окна токенов ----------

    pub fn window_end(&self, tab: &str, now: i64) -> i64 {
        match self.sent_at.get(tab) {
            Some(&at) if at <= now && now - at < WINDOW_MS => at + WINDOW_MS,
            _ => 0,
        }
    }

    fn is_pending(&self, tab: &str, now: i64) -> bool {
        self.pending.get(tab).is_some_and(|p| now - p.1 < PENDING_MAX_MS)
    }

    /// Идёт ли сейчас отправка хотя бы одного «Привета».
    pub fn sending(&self, now: i64) -> bool {
        self.pending.values().any(|p| now - p.1 < PENDING_MAX_MS)
    }

    fn begin(&mut self, tab: &str, now: i64, force: bool) -> Option<Outgoing> {
        if (!force && self.window_end(tab, now) > 0) || self.is_pending(tab, now) {
            return None;
        }
        let clean: String = tab.chars().filter(|c| c.is_ascii_alphanumeric()).collect();
        let req = format!("{REQ_PREFIX}{clean}{now}");
        self.pending.insert(tab.to_string(), (req.clone(), now));
        self.errors.remove(tab);
        Some((tab.to_string(), req))
    }

    /// Итог отправки: ушёл — с этого момента идёт окно токенов.
    pub fn on_result(&mut self, req: &str, ok: bool, msg: &str, now: i64) {
        let Some(tab) = self.pending.iter().find(|p| p.1 .0 == req).map(|p| p.0.clone()) else { return };
        self.pending.remove(&tab);
        self.next_tick = 0;
        if ok {
            if self.window_end(&tab, now) == 0 {
                self.sent_at.insert(tab.clone(), now);
            }
            self.ok_at.insert(tab.clone(), now);
            self.errors.remove(&tab);
            self.last_err.remove(&tab);
        } else {
            let why = if msg.is_empty() { "не удалось отправить" } else { msg };
            self.errors.insert(tab.clone(), why.to_string());
            self.last_err.insert(tab, why.to_string());
        }
    }

    pub fn forget(&mut self, tab: &str) {
        self.sent_at.remove(tab);
        self.pending.remove(tab);
        self.errors.remove(tab);
        self.ok_at.remove(tab);
        self.last_err.remove(tab);
        self.defer.remove(tab);
    }

    /// Ответ на claudeHelloState.
    pub fn state_json(&self, env: &Env, now: i64) -> String {
        let mut tabs = serde_json::Map::new();
        for id in env.ids {
            let end = self.window_end(id, now);
            let err = if end > 0 { "" } else { self.errors.get(id).map_or("", String::as_str) };
            tabs.insert(id.clone(), json!({
                "at": if end > 0 { end - WINDOW_MS } else { 0 }, "end": end, "pending": self.is_pending(id, now),
                "busy": (env.busy)(id), "tok": (env.tokens)(id), "err": err,
            }));
        }
        json!({ "tabs": tabs }).to_string()
    }

    /// Кнопка «Отправить всем «Привет»»: ответ странице и то, что отправить.
    pub fn send_all(&mut self, skip_json: &str, env: &Env, now: i64) -> (String, Vec<Outgoing>) {
        let skip: HashSet<String> = serde_json::from_str::<Vec<String>>(skip_json).unwrap_or_default().into_iter().collect();
        let [mut sent, mut busy, mut active, mut skipped]: [Vec<String>; 4] = Default::default();
        if !env.online {
            return (json!({ "sent": sent, "busy": busy, "active": active, "skipped": skipped, "offline": true }).to_string(), Vec::new());
        }
        let mut out = Vec::new();
        for id in env.ids {
            if skip.contains(id) || (env.tokens)(id) > now {
                skipped.push(id.clone());
            } else if self.window_end(id, now) > 0 {
                active.push(id.clone());
            } else if (env.busy)(id) {
                busy.push(id.clone());
            } else if let Some(s) = self.begin(id, now, false) {
                sent.push(id.clone());
                out.push(s);
            } else {
                active.push(id.clone());
            }
        }
        (json!({ "sent": sent, "busy": busy, "active": active, "skipped": skipped }).to_string(), out)
    }

    // ---------- расписание ----------

    /// Сохранить расписание от страницы: 7 массивов минут (ПН…ВС).
    pub fn set_schedule(&mut self, raw: &str, now: i64) -> bool {
        let Ok(want) = serde_json::from_str::<Vec<Vec<u32>>>(raw) else { return false };
        if want.len() != 7 || want.iter().flatten().any(|&m| m > 1439) {
            return false;
        }
        let days: Vec<Vec<Slot>> = want
            .into_iter()
            .enumerate()
            .map(|(i, mut list)| {
                list.sort_unstable();
                list.dedup();
                list.truncate(MAX_PER_DAY);
                list.into_iter()
                    .map(|m| Slot { m, added: self.days.get(i).and_then(|d| d.iter().find(|s| s.m == m)).map_or(now, |s| s.added) })
                    .collect()
            })
            .collect();
        self.days = days;
        self.next_tick = 0;
        true
    }

    /// Есть ли что проверять по часам.
    pub fn scheduled(&self) -> bool {
        self.job.is_some() || !self.defer.is_empty() || self.days.iter().any(|d| !d.is_empty())
    }

    /// Ближайшее срабатывание после `after`; 0 — расписание пустое.
    fn next_due<Tz: TimeZone>(&self, tz: &Tz, after: i64) -> i64 {
        for off in 0..=8 {
            let Some((wd, date)) = slot_time(tz, after, off) else { return 0 };
            let best = self.days.get(wd).into_iter().flatten()
                .filter_map(|s| {
                    let t = local_ms(tz, date.and_hms_opt(s.m / 60, s.m % 60, 0)?)?;
                    (t > after && t > s.added).then_some(t)
                })
                .min();
            if let Some(t) = best {
                return t;
            }
        }
        0
    }

    /// Самое позднее пропущенное срабатывание, не старше GRACE_MS; 0 — нет.
    fn latest_due<Tz: TimeZone>(&self, tz: &Tz, now: i64) -> i64 {
        let mut best = 0;
        for off in -2..=0 {
            let Some((wd, date)) = slot_time(tz, now, off) else { return 0 };
            for s in self.days.get(wd).into_iter().flatten() {
                let Some(t) = date.and_hms_opt(s.m / 60, s.m % 60, 0).and_then(|d| local_ms(tz, d)) else { continue };
                if t <= now && t > self.last_check && t > s.added && now - t <= GRACE_MS && t > best {
                    best = t;
                }
            }
        }
        best
    }

    /// Ответ на claudeHelloSchedGet.
    pub fn schedule_json<Tz: TimeZone>(&self, tz: &Tz, now: i64) -> String {
        let day = |i: usize| self.days.get(i).map(Vec::as_slice).unwrap_or(&[]);
        let mut o = json!({
            "days": (0..7).map(|i| day(i).iter().map(|s| s.m).collect::<Vec<_>>()).collect::<Vec<_>>(),
            "added": (0..7).map(|i| day(i).iter().map(|s| s.added).collect::<Vec<_>>()).collect::<Vec<_>>(),
            "next": self.next_due(tz, now),
            "defer": self.defer.iter().map(|(id, d)| json!({ "id": id, "slot": d.slot, "at": d.not_before })).collect::<Vec<_>>(),
        });
        if let Some(r) = &self.job {
            let wait: Vec<Value> = self.wait.iter().filter(|w| !r.done.contains(&w.0)).map(|w| json!({ "id": w.0, "why": w.1 })).collect();
            o["run"] = json!({ "slot": r.slot, "done": r.done, "wait": wait, "closed": false, "noOverlay": false });
        }
        if let Some(rep) = &self.report {
            o["last"] = rep.clone();
        }
        o.to_string()
    }

    /// Ход расписания: что отправить сейчас.
    pub fn tick<Tz: TimeZone>(&mut self, tz: &Tz, env: &Env, now: i64) -> Vec<Outgoing> {
        if now < self.next_tick && self.next_tick - now <= LOOP_MS {
            return Vec::new();
        }
        self.next_tick = now + LOOP_MS;
        if !self.scheduled() {
            return Vec::new();
        }
        self.last_check = self.last_check.min(now); // часы перевели назад
        if self.job.as_ref().is_some_and(|r| now > r.deadline) {
            self.finish(env, now);
        }
        if self.job.is_none() {
            let due = self.latest_due(tz, now);
            if due > 0 {
                self.job = Some(Job { slot: due, start: now, deadline: now + RETRY_MS, done: Vec::new() });
                self.wait.clear();
                self.ids.clear();
                self.tried.clear();
                self.defer.clear(); // новый «Привет» подхватывает всех сам
            }
            self.last_check = now;
        }
        if self.job.is_some() {
            self.advance(env, now)
        } else {
            self.deferred(env, now)
        }
    }

    /// Один проход: кому можно — отправить, остальные ждут с причиной.
    fn pass(&mut self, skip: &HashSet<String>, env: &Env, now: i64) -> (Vec<Outgoing>, Vec<(String, String)>) {
        let mut in_flight = env.ids.iter().filter(|id| self.is_pending(id, now)).count();
        let (mut out, mut wait) = (Vec::new(), Vec::new());
        for id in env.ids.iter().filter(|id| !skip.contains(*id)) {
            let why = if self.is_pending(id, now) {
                "отправляется"
            } else if !env.online {
                "нет интернета"
            } else if (env.tokens)(id) > now {
                WHY_NO_TOKENS
            } else if (env.busy)(id) {
                "работает над задачей"
            } else if in_flight >= PARALLEL {
                "в очереди"
            } else if let Some(s) = self.begin(id, now, true) {
                out.push(s);
                in_flight += 1;
                continue;
            } else {
                "отправляется"
            };
            wait.push((id.clone(), why.to_string()));
        }
        (out, wait)
    }

    fn advance(&mut self, env: &Env, now: i64) -> Vec<Outgoing> {
        let Some(mut job) = self.job.clone() else { return Vec::new() };
        for id in env.ids {
            if !job.done.contains(id) && self.ok_at.get(id).is_some_and(|&at| at >= job.start) {
                job.done.push(id.clone());
            }
        }
        self.ids = env.ids.to_vec();
        self.job = Some(job.clone());
        if !env.ids.is_empty() && env.ids.iter().all(|id| job.done.contains(id)) {
            self.finish(env, now);
            return Vec::new();
        }
        let mut skip: HashSet<String> = job.done.iter().cloned().collect();
        skip.extend(self.tried.iter().filter(|t| now - *t.1 < RETRY_TAB_MS).map(|t| t.0.clone()));
        let (out, wait) = self.pass(&skip, env, now);
        for s in &out {
            self.tried.insert(s.0.clone(), now);
        }
        self.wait = wait;
        // всем, кому можно, ушло, остальным мешают только токены: не ждём конца срока — откладываем
        let mut rest = env.ids.iter().filter(|id| !job.done.contains(id)).peekable();
        if out.is_empty() && rest.peek().is_some() && rest.all(|id| self.wait.iter().any(|w| &w.0 == id && w.1 == WHY_NO_TOKENS)) {
            self.finish(env, now);
        }
        out
    }

    /// Запуск окончен: итог остаётся для страницы, агентам без токенов «Привет» откладывается.
    fn finish(&mut self, env: &Env, now: i64) {
        let Some(job) = self.job.take() else { return };
        let mut bad = Vec::new();
        for id in self.ids.iter().filter(|id| !job.done.contains(id)) {
            let waited = self.wait.iter().find(|w| &w.0 == id).map(|w| w.1.clone());
            let why = waited.clone().or_else(|| self.last_err.get(id).cloned()).unwrap_or_else(|| "не отправлен".to_string());
            bad.push(json!({ "id": id, "why": why }));
            let until = (env.tokens)(id);
            if waited.as_deref() == Some(WHY_NO_TOKENS) || until > now {
                let not_before = if until > now { until } else { now + DEFER_RETRY_MS };
                self.defer.insert(id.clone(), Defer { slot: job.slot, since: now, not_before });
            }
        }
        self.report = Some(json!({ "slot": job.slot, "end": now, "ok": job.done, "bad": bad, "closed": false }));
        self.tried.clear();
        self.wait.clear();
    }

    /// Отложенный «Привет» агентам без токенов.
    fn deferred(&mut self, env: &Env, now: i64) -> Vec<Outgoing> {
        let mut due: HashSet<String> = HashSet::new();
        let mut late: Vec<(String, i64)> = Vec::new();
        let ok_at = &self.ok_at;
        self.defer.retain(|id, d| {
            if now - d.since >= DEFER_MAX_MS || !env.ids.contains(id) {
                return false;
            }
            if ok_at.get(id).is_some_and(|&at| at >= d.since) {
                late.push((id.clone(), d.slot));
                return false;
            }
            let tok = (env.tokens)(id);
            if tok > now {
                d.not_before = tok;
            } else if now >= d.not_before {
                due.insert(id.clone());
                d.not_before = now + DEFER_RETRY_MS;
            }
            true
        });
        for (id, slot) in late {
            self.mark_late(&id, slot);
        }
        if due.is_empty() {
            return Vec::new();
        }
        let skip: HashSet<String> = env.ids.iter().filter(|id| !due.contains(*id)).cloned().collect();
        self.pass(&skip, env, now).0
    }

    /// Отложенный «Привет» ушёл: агент переезжает из «не отправлен» в «отправлен».
    fn mark_late(&mut self, id: &str, slot: i64) {
        let Some(rep) = self.report.as_mut().filter(|r| r["slot"].as_i64() == Some(slot)) else { return };
        if let Some(bad) = rep["bad"].as_array_mut() {
            bad.retain(|b| b["id"].as_str() != Some(id));
        }
        if let Some(ok) = rep["ok"].as_array_mut() {
            if !ok.iter().any(|v| v.as_str() == Some(id)) {
                ok.push(json!(id));
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::Utc;

    fn at(h: u32, mi: u32) -> i64 {
        Utc.with_ymd_and_hms(2026, 12, 21, h, mi, 0).unwrap().timestamp_millis() // понедельник
    }

    fn free(_: &str) -> bool {
        false
    }

    fn has_tokens(_: &str) -> i64 {
        0
    }

    fn ids() -> Vec<String> {
        vec!["main".to_string(), "b".to_string(), "c".to_string()]
    }

    #[test]
    fn send_all_opens_window_only_on_success() {
        let ids = ids();
        let env = Env { ids: &ids, online: true, busy: &free, tokens: &has_tokens };
        let mut h = Hello::default();
        let (res, out) = h.send_all("[\"c\"]", &env, 1_000);
        assert_eq!(out.len(), 2);
        assert!(res.contains("\"skipped\":[\"c\"]"));
        assert_eq!(h.window_end("main", 2_000), 0);
        h.on_result(&out[0].1, true, "", 2_000);
        h.on_result(&out[1].1, false, "сбой", 2_000);
        assert_eq!(h.window_end("main", 3_000), 2_000 + WINDOW_MS);
        assert_eq!(h.window_end("b", 3_000), 0);
        assert!(h.state_json(&env, 3_000).contains("сбой"));
    }

    #[test]
    fn schedule_sends_two_at_a_time_and_reports() {
        let ids = ids();
        let env = Env { ids: &ids, online: true, busy: &free, tokens: &has_tokens };
        let mut h = Hello::default();
        assert!(h.set_schedule("[[600],[],[],[],[],[],[]]", at(9, 0)));
        assert_eq!(h.next_due(&Utc, at(9, 0)), at(10, 0));
        assert!(h.tick(&Utc, &env, at(9, 59)).is_empty());
        let first = h.tick(&Utc, &env, at(10, 0));
        assert_eq!(first.len(), 2);
        for s in &first {
            h.on_result(&s.1, true, "", at(10, 1));
        }
        let second = h.tick(&Utc, &env, at(10, 2));
        assert_eq!(second.len(), 1);
        h.on_result(&second[0].1, true, "", at(10, 3));
        assert!(h.tick(&Utc, &env, at(10, 4)).is_empty());
        assert!(h.job.is_none());
        assert!(h.schedule_json(&Utc, at(10, 4)).contains("\"last\""));
    }

    #[test]
    fn no_tokens_is_deferred_and_bad_schedule_rejected() {
        let ids = vec!["main".to_string()];
        let until = at(12, 0);
        let none = move |_: &str| until;
        let env = Env { ids: &ids, online: true, busy: &free, tokens: &none };
        let mut h = Hello::default();
        assert!(!h.set_schedule("[[1440],[],[],[],[],[],[]]", 0));
        assert!(!h.set_schedule("[]", 0));
        assert!(h.set_schedule("[[600],[],[],[],[],[],[]]", at(9, 0)));
        assert!(h.tick(&Utc, &env, at(10, 0)).is_empty());
        assert!(h.job.is_none());
        assert_eq!(h.defer["main"].not_before, until);
        let ok = Env { ids: &ids, online: true, busy: &free, tokens: &has_tokens };
        assert_eq!(h.tick(&Utc, &ok, at(12, 1)).len(), 1);
    }
}
