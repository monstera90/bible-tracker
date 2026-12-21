// Версия: 1.0 (21.12) — этап 6, шаг 3: очередь задач агентам, перенос ClaudeQueue.kt (правила ClaudeQueueLogic + состояние очереди).
// Только логика: занятость агентов передаётся замыканиями, отправка, картинки и запись на диск — шаг 4.
use std::collections::HashSet;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

pub const ST_SENT: &str = "sent";
pub const ST_QUEUED: &str = "queued";
const MAX_ITEMS: usize = 40;

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Item {
    pub id: String,
    pub tab: String,
    pub plain: bool,
    pub text: String,
    pub img: bool,
    pub at: i64,
    pub resume: bool,
    pub fixit: bool,
    #[serde(skip)]
    pub sending: bool,
}

/// Кому из очереди уходить сейчас (индексы). fix_busy получает false для fix.zip и true для fixit.zip; fix_allowed = false — перерыв.
pub fn pick_ready(entries: &[Item], tab_busy: impl Fn(&str) -> bool, fix_busy: impl Fn(bool) -> bool, fix_allowed: bool) -> Vec<usize> {
    let mut taken: HashSet<&str> = HashSet::new(); // агенты с более ранней задачей
    let mut heads: HashSet<bool> = HashSet::new(); // очереди fix / fixit, чья первая задача уже встретилась
    let mut starting = false; // fix.zip / fixit.zip уже уходит
    for e in entries.iter().filter(|e| e.sending) {
        taken.insert(&e.tab);
        if !e.plain {
            heads.insert(e.fixit);
            starting = true;
        }
    }
    let mut out = Vec::new();
    for (i, e) in entries.iter().enumerate() {
        if e.sending || (!e.plain && !fix_allowed) {
            continue;
        }
        let free = taken.insert(&e.tab);
        if e.plain {
            if free && !tab_busy(&e.tab) {
                out.push(i);
            }
        } else if heads.insert(e.fixit) && !starting && free && !tab_busy(&e.tab) && !fix_busy(e.fixit) {
            out.push(i);
            starting = true;
        }
    }
    out
}

/// id задачи: латиница и цифры, до 64 знаков.
pub fn valid_req_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.chars().all(|c| c.is_ascii_alphanumeric())
}

#[derive(Debug, Default)]
pub struct Queue {
    pub items: Vec<Item>,
}

impl Queue {
    /// Поставить задачу (вкладку проверяет вызывающий). Повтор с тем же id заменяет ждущую. false — не принята.
    pub fn submit(&mut self, mut item: Item) -> bool {
        item.text = item.text.trim().to_string();
        if !valid_req_id(&item.id) || item.text.is_empty() {
            return false;
        }
        if item.tab.is_empty() {
            item.tab = crate::claude::MAIN_ID.to_string();
        }
        item.resume &= !item.plain;
        item.fixit &= !item.plain;
        item.sending = false;
        if let Some(i) = self.items.iter().position(|x| x.id == item.id) {
            if self.items[i].sending {
                return true; // эта задача уже уходит
            }
            self.items.remove(i);
        }
        if self.items.len() >= MAX_ITEMS {
            return false;
        }
        self.items.push(item);
        true
    }

    /// Что ответить странице после submit и тика.
    pub fn status(&self, id: &str) -> &'static str {
        if self.items.iter().any(|x| x.id == id && !x.sending) { ST_QUEUED } else { ST_SENT }
    }

    pub fn cancel(&mut self, id: &str) -> bool {
        let before = self.items.len();
        self.items.retain(|x| x.id != id || x.sending);
        self.items.len() != before
    }

    /// Забрать готовые к отправке: они помечаются sending и остаются в очереди до finish.
    pub fn take_ready(&mut self, tab_busy: impl Fn(&str) -> bool, fix_busy: impl Fn(bool) -> bool, fix_allowed: bool) -> Vec<Item> {
        let picked = pick_ready(&self.items, tab_busy, fix_busy, fix_allowed);
        picked.into_iter().map(|i| {
            self.items[i].sending = true;
            self.items[i].clone()
        }).collect()
    }

    pub fn finish(&mut self, id: &str) {
        self.items.retain(|x| x.id != id);
    }

    /// Пропала сеть: задача ждёт дальше.
    pub fn requeue(&mut self, id: &str) {
        self.items.iter_mut().filter(|x| x.id == id).for_each(|x| x.sending = false);
    }

    pub fn state_json(&self) -> String {
        let list: Vec<Value> = self.items.iter().map(|i| {
            let mode = if i.plain { "plain" } else if i.fixit { "fixit" } else { "fix" };
            json!({ "id": i.id, "tab": i.tab, "mode": mode, "sending": i.sending })
        }).collect();
        Value::Array(list).to_string()
    }

    pub fn to_json(&self) -> String {
        serde_json::to_string(&self.items).unwrap_or_else(|_| "[]".to_string())
    }

    pub fn from_json(raw: &str) -> Queue {
        let mut q = Queue::default();
        for item in serde_json::from_str::<Vec<Item>>(raw).unwrap_or_default() {
            q.submit(item);
        }
        q
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn e(id: &str, tab: &str, plain: bool) -> Item {
        Item { id: id.into(), tab: tab.into(), plain, text: "t".into(), ..Item::default() }
    }

    fn pick(q: &[Item], busy_tab: &str, fix_busy: bool, allowed: bool) -> Vec<String> {
        pick_ready(q, |t| t == busy_tab, |_| fix_busy, allowed).into_iter().map(|i| q[i].id.clone()).collect()
    }

    #[test]
    fn plain_rules() {
        let two = [e("a", "main", true), e("b", "x1", true)];
        assert_eq!(pick(&two, "", false, true), ["a", "b"]);
        assert_eq!(pick(&two, "main", false, true), ["b"]);
        assert_eq!(pick(&[e("a", "main", true), e("b", "main", true)], "", false, true), ["a"]);
    }

    #[test]
    fn fix_rules() {
        let two = [e("a", "main", false), e("b", "x1", false)];
        assert_eq!(pick(&two, "", false, true), ["a"]);
        assert!(pick(&two, "", true, true).is_empty());
        assert!(pick(&two, "main", false, true).is_empty());
        assert_eq!(pick(&[e("f", "main", false), e("p", "x1", true)], "", true, true), ["p"]);
        assert!(pick(&[e("f", "main", false), e("p", "main", true)], "", true, true).is_empty());
    }

    #[test]
    fn rest_blocks_fix_only() {
        assert_eq!(pick(&[e("a", "main", false), e("b", "x1", true)], "", false, false), ["b"]);
        assert_eq!(pick(&[e("a", "main", false), e("b", "main", true)], "", false, false), ["b"]);
    }

    #[test]
    fn sending_entry_holds_agent_and_fix_queue() {
        let mut a = e("a", "main", false);
        a.sending = true;
        assert_eq!(pick(&[a, e("b", "x1", false), e("c", "main", true), e("d", "x2", true)], "", false, true), ["d"]);
    }

    #[test]
    fn fix_and_fixit_do_not_start_together() {
        let mut b = e("b", "t2", false);
        b.fixit = true;
        let q = [e("a", "t1", false), b];
        assert_eq!(pick(&q, "", false, true), ["a"]);
        let only_fixit: Vec<usize> = pick_ready(&q, |_| false, |fixit| !fixit, true);
        assert_eq!(only_fixit, [1]);
    }

    #[test]
    fn queue_lifecycle_and_restore() {
        let mut q = Queue::default();
        assert!(q.submit(e("a", "main", true)) && q.submit(e("b", "main", true)));
        assert!(!q.submit(e("bad id", "main", true)));
        assert_eq!(q.take_ready(|_| false, |_| false, true).len(), 1);
        assert_eq!((q.status("a"), q.status("b")), (ST_SENT, ST_QUEUED));
        assert!(!q.cancel("a"));
        let back = Queue::from_json(&q.to_json());
        assert_eq!(back.items.len(), 2);
        assert!(!back.items[0].sending);
        assert!(q.cancel("b"));
        q.finish("a");
        assert_eq!(q.state_json(), "[]");
    }
}
