// Версия: 1.0 (24.12) — очередь занятий острова Windows: перенос IslandQueue.kt (приоритеты, короткие «выходы» на событиях, ручной выбор).

use std::collections::{HashMap, HashSet};

pub const RANK_OPEN: u8 = 0;
pub const RANK_RINGING: u8 = 1;
const RANK_SIGNAL_MAX: u8 = 9;
pub const RANK_ATTN: u8 = 10;
const RANK_NOTICE: u8 = 15;
pub const RANK_POMO: u8 = 20;
pub const RANK_TIMER: u8 = 30;
pub const RANK_MEDIA: u8 = 60;
pub const RANK_PAUSED: u8 = 65;
pub const RANK_AGENT: u8 = 70;
pub const RANK_DOWNLOAD: u8 = 75;
pub const RANK_MEDIA_PAUSED: u8 = 80;

const MAX_STEP_MS: i64 = 2000;
const PENDING_TTL_MS: i64 = 10_000;
const MAX_PENDING: usize = 3;

#[derive(Clone, Default)]
pub struct Entry {
    pub key: String,
    pub rank: u8,
    /// Ключевое событие: новое непустое значение выводит занятие вперёд на `event_ms`.
    pub event: String,
    pub event_ms: i64,
    /// Подпись «ждёт человека»: её смена снимает ручной выбор.
    pub attn: String,
    /// При равном ранге выше то, что появилось позже (музыка и видео).
    pub newer_first: bool,
}

struct Pulse {
    key: String,
    ms: i64,
    born: i64,
    until: i64,
}

#[derive(Default)]
pub struct Queue {
    first_seen: HashMap<String, i64>,
    last_rank: HashMap<String, u8>,
    last_event: HashMap<String, String>,
    last_attn: HashMap<String, String>,
    pending: Vec<Pulse>,
    pulse: Option<Pulse>,
    pin: Option<String>,
    /// Порядок по приоритету без ручного выбора и выходов (по нему идёт переключение по кругу).
    base: Vec<String>,
    last_at: i64,
}

impl Queue {
    /// Человек выбрал занятие: оно остаётся в капсуле, выходы отменяются.
    pub fn pick(&mut self, key: &str) {
        self.pin = (self.base.first().map(String::as_str) != Some(key)).then(|| key.to_string());
        self.pulse = None;
        self.pending.clear();
    }

    /// Соседнее занятие по кругу от `key`.
    pub fn neighbour(&self, key: &str, forward: bool) -> Option<String> {
        let n = self.base.len();
        let i = self.base.iter().position(|k| k == key)?;
        (n > 1).then(|| self.base[(i + if forward { 1 } else { n - 1 }) % n].clone())
    }

    /// Ключи в порядке показа: первый — в капсуле. `frozen` — карточка раскрыта.
    pub fn arrange(&mut self, entries: &[Entry], now: i64, frozen: bool) -> Vec<String> {
        if entries.is_empty() {
            *self = Queue::default();
            return Vec::new();
        }
        let dt = if self.last_at == 0 { 0 } else { (now - self.last_at).clamp(0, MAX_STEP_MS) };
        self.last_at = now;
        let keys: HashSet<&str> = entries.iter().map(|e| e.key.as_str()).collect();
        self.first_seen.retain(|k, _| keys.contains(k.as_str()));
        self.last_rank.retain(|k, _| keys.contains(k.as_str()));
        self.last_event.retain(|k, _| keys.contains(k.as_str()));
        self.last_attn.retain(|k, _| keys.contains(k.as_str()));
        if self.pin.as_deref().is_some_and(|p| !keys.contains(p)) {
            self.pin = None;
        }
        let pinned = self.pin.as_ref().and_then(|p| entries.iter().find(|e| &e.key == p));
        let base_front = self.base.first().cloned();
        let mut unpin = false;
        for e in entries {
            let is_new = !self.first_seen.contains_key(&e.key);
            if is_new {
                self.first_seen.insert(e.key.clone(), now);
            }
            if let Some(p) = pinned.filter(|p| p.key != e.key) {
                let rose = is_new || self.last_rank.get(&e.key).map_or(true, |r| e.rank < *r);
                if rose && e.rank < p.rank {
                    unpin = true;
                }
                if !e.attn.is_empty() && self.last_attn.get(&e.key) != Some(&e.attn) {
                    unpin = true;
                }
            }
            self.last_rank.insert(e.key.clone(), e.rank);
            self.last_attn.insert(e.key.clone(), e.attn.clone());
            let was = self.last_event.insert(e.key.clone(), e.event.clone()).unwrap_or_default();
            if !e.event.is_empty() && e.event != was && e.rank > RANK_NOTICE && base_front.as_deref() != Some(e.key.as_str()) {
                if self.pending.len() >= MAX_PENDING {
                    self.pending.remove(0);
                }
                self.pending.push(Pulse { key: e.key.clone(), ms: e.event_ms, born: now, until: 0 });
            }
        }
        if unpin {
            self.pin = None;
        }
        if frozen {
            self.pending.clear();
        }

        let mut sorted: Vec<&Entry> = entries.iter().collect();
        sorted.sort_by_key(|e| (e.rank, if e.newer_first { -self.first_seen.get(&e.key).copied().unwrap_or(0) } else { 0 }));
        self.base = sorted.iter().map(|e| e.key.clone()).collect();
        let mut order = self.base.clone();
        if let Some(p) = &self.pin {
            to_front(&mut order, p);
        }
        let front_rank = entries.iter().find(|e| e.key == order[0]).map_or(u8::MAX, |e| e.rank);
        let signal = entries.iter().any(|e| e.rank <= RANK_SIGNAL_MAX);
        let calm = front_rank > RANK_NOTICE;

        if let Some(p) = &mut self.pulse {
            if !keys.contains(p.key.as_str()) || (!signal && now >= p.until) {
                self.pulse = None;
            } else if signal {
                p.until += dt;
            }
        }
        self.pending.retain(|p| now - p.born <= PENDING_TTL_MS && keys.contains(p.key.as_str()));
        if self.pulse.is_none() && !signal && !frozen && calm && !self.pending.is_empty() {
            let mut p = self.pending.remove(0);
            p.until = now + p.ms;
            self.pulse = Some(p);
        }
        if let Some(p) = self.pulse.as_ref().filter(|_| !frozen && calm) {
            to_front(&mut order, &p.key);
        }
        order
    }
}

fn to_front(order: &mut [String], key: &str) {
    if let Some(i) = order.iter().position(|k| k == key) {
        order[..=i].rotate_right(1);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn e(key: &str, rank: u8) -> Entry {
        Entry { key: key.into(), rank, ..Entry::default() }
    }

    #[test]
    fn priority_pick_and_cycle() {
        let mut q = Queue::default();
        let list = [e("dl", RANK_DOWNLOAD), e("pomo", RANK_POMO), e("music", RANK_MEDIA)];
        assert_eq!(q.arrange(&list, 1000, false), ["pomo", "music", "dl"]);
        assert_eq!(q.neighbour("pomo", true).as_deref(), Some("music"));
        assert_eq!(q.neighbour("music", true).as_deref(), Some("dl"));
        q.pick("dl");
        assert_eq!(q.arrange(&list, 2000, false)[0], "dl");
        // ждущий человека агент снимает ручной выбор
        let mut more = list.to_vec();
        more.push(Entry { attn: "1:ask".into(), ..e("ag", RANK_ATTN) });
        assert_eq!(q.arrange(&more, 3000, false)[0], "ag");
    }

    #[test]
    fn event_pulse_returns_back() {
        let mut q = Queue::default();
        q.arrange(&[e("pomo", RANK_POMO)], 1000, false);
        let agent = Entry { event: "start".into(), event_ms: 4000, ..e("ag", RANK_AGENT) };
        let list = [e("pomo", RANK_POMO), agent];
        assert_eq!(q.arrange(&list, 2000, false)[0], "ag");
        assert_eq!(q.arrange(&list, 5900, false)[0], "ag");
        assert_eq!(q.arrange(&list, 6100, false)[0], "pomo");
    }
}
