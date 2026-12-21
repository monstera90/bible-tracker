// Версия: 1.0 (21.12) — этап 6, шаг 3: отправка задач по часам, перенос логики ScheduledSend.kt. Будильник, отправка и диск — шаг 4.
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

const MAX_ITEMS: usize = 40;
const MAX_TEXT: usize = 20_000;
const SLACK_MS: i64 = 1_000;

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Item {
    pub id: String,
    pub at: i64,
    pub tab: String,
    pub plain: bool,
    pub text: String,
    pub fixit: bool,
}

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Store {
    pub armed: Vec<Item>,
    pub done: Vec<Value>,
}

impl Store {
    /// Список от страницы заменяет будущие задачи; наступившие, но не отданные, остаются.
    pub fn set(&mut self, list: &str, now: i64) -> bool {
        let Ok(arr) = serde_json::from_str::<Vec<Value>>(list) else { return false };
        let incoming: Vec<Item> = arr.into_iter()
            .filter_map(|v| serde_json::from_value::<Item>(v).ok())
            .filter(|i| crate::claude_queue::valid_req_id(&i.id) && i.at > now && !i.text.trim().is_empty() && i.text.encode_utf16().count() <= MAX_TEXT)
            .take(MAX_ITEMS)
            .map(|mut i| {
                if i.tab.is_empty() {
                    i.tab = crate::claude::MAIN_ID.to_string();
                }
                i
            })
            .collect();
        self.armed.retain(|k| k.at <= now && incoming.iter().all(|n| n.id != k.id));
        self.armed.extend(incoming);
        self.armed.sort_by_key(|i| i.at);
        true
    }

    pub fn cancel(&mut self, id: &str) -> bool {
        let before = self.armed.len();
        self.armed.retain(|i| i.id != id);
        self.armed.len() != before
    }

    pub fn armed_json(&self) -> String {
        Value::Array(self.armed.iter().map(|i| json!({ "id": i.id, "at": i.at })).collect()).to_string()
    }

    /// Отданное оболочкой: читается один раз.
    pub fn take_done(&mut self) -> String {
        Value::Array(std::mem::take(&mut self.done)).to_string()
    }

    /// Ближайший срок для таймера.
    pub fn next_at(&self) -> Option<i64> {
        self.armed.iter().map(|i| i.at).min()
    }

    pub fn due(&self, now: i64) -> Vec<Item> {
        self.armed.iter().filter(|i| i.at <= now + SLACK_MS).cloned().collect()
    }

    /// results: задача и ответ очереди («sent», «queued» или пусто — не вышло).
    pub fn complete(&mut self, results: &[(Item, &str)], now: i64) {
        for (d, st) in results {
            self.armed.retain(|a| a.id != d.id || a.at != d.at);
            self.done.push(json!({ "id": d.id, "at": d.at, "tab": d.tab, "plain": d.plain, "fixit": d.fixit, "st": st, "sentAt": now }));
        }
        let extra = self.done.len().saturating_sub(MAX_ITEMS);
        self.done.drain(..extra);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn set_keeps_overdue_and_drops_bad() {
        let mut s = Store::default();
        assert!(s.set(r#"[{"id":"b","at":900,"text":"x"},{"id":"a","at":500,"text":"x"}]"#, 100));
        assert!(s.set(r#"[{"id":"c","at":2000,"text":"x"},{"id":"old","at":10,"text":"x"},{"id":"e","at":3000,"text":" "}]"#, 600));
        assert_eq!(s.armed.iter().map(|i| i.id.as_str()).collect::<Vec<_>>(), ["a", "c"]);
        assert_eq!(s.armed[1].tab, "main");
        assert!(!s.set("not json", 0));
        assert!(s.cancel("c") && !s.cancel("c"));
    }

    #[test]
    fn due_complete_and_take() {
        let mut s = Store::default();
        s.set(r#"[{"id":"a","at":5000,"text":"x"},{"id":"b","at":90000,"text":"x"}]"#, 0);
        let due = s.due(4000);
        assert_eq!(due.len(), 1);
        s.complete(&[(due[0].clone(), "queued")], 4000);
        assert_eq!(s.next_at(), Some(90000));
        assert!(s.take_done().contains("\"st\":\"queued\""));
        assert_eq!(s.take_done(), "[]");
    }
}
