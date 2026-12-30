// Версия: 1.0 (24.12) — круговое меню на вкладках-сайтах: сообщения от sitemenu.js, связь с страницей приложения (история копирований
// window.LTClip, задачи window.LTSiteTask, цвета темы) и список убранных элементов каждой вкладки (аналог erased в UserTabs.kt).
// Откат: удалить файл и всё с ним связанное из usertabs.rs (1.5) и main.rs.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::claude_health::write_atomic;

const SCRIPT: &str = include_str!("sitemenu.js");
const ERASED_FILE: &str = "sites_erased.json";
/// Как ERASE_MAX в UserTabs.kt.
const ERASE_MAX: usize = 300;
/// Длиннее этого сообщение страницы не разбирается.
pub const MAX_MESSAGE: usize = 1_000_000;

const THEME_JS: &str = r#"(function(){try{var s=getComputedStyle(document.body||document.documentElement),v=function(n){return s.getPropertyValue(n).trim()};
return JSON.stringify({theme:{card:v('--parchment'),ink:v('--ink'),soft:v('--ink-soft'),accent:v('--wood'),dark:v('--wood-dark'),gold:v('--gold')}})}catch(e){return null}})()"#;

const LIST_JS: &str = "JSON.stringify(window.LTClip?window.LTClip.list():[])";

/// Значки вкладок задач разбираются здесь, на своей странице: сайт с Trusted Types не даст собрать их из строки.
const TABS_JS: &str = r#"(function(){try{var d=JSON.parse(window.LTSiteTask.tabs()),p=new DOMParser();
function t(n){var a={},i;for(i=0;i<n.attributes.length;i++)a[n.attributes[i].name]=n.attributes[i].value;return [n.localName,a,Array.from(n.children).map(t)]}
d.tabs.forEach(function(x){var s=String(x.svg||'');if(s.indexOf('xmlns=')<0)s=s.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"');
x.icon=t(p.parseFromString(s,'image/svg+xml').documentElement);delete x.svg});return JSON.stringify(d)}catch(e){return null}})()"#;

/// Что сделать в ответ на сообщение меню.
#[derive(Debug, PartialEq)]
pub enum Act {
    /// Выполнить скрипт на сайте.
    Site(String),
    /// Выполнить скрипт на странице приложения; kind — под каким именем отдать результат сайту (пусто — не отдавать).
    Page { js: String, kind: &'static str },
}

#[derive(Default, Clone, Serialize, Deserialize)]
struct Rule {
    h: String,
    s: String,
}

#[derive(Default, Clone, Serialize, Deserialize)]
struct Erased {
    at: u64,
    r: Vec<Rule>,
}

pub struct Store {
    file: PathBuf,
    token: String,
    erased: Mutex<HashMap<String, Erased>>,
}

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(1)
}

fn site_of(host: &str) -> String {
    let h = host.to_lowercase();
    h.strip_prefix("www.").map(str::to_string).unwrap_or(h)
}

/// В селекторе нет того, что вырвалось бы из «селектор{display:none}» (правила приходят и из облака).
fn rule_ok(host: &str, selector: &str) -> bool {
    !host.is_empty()
        && host.len() <= 253
        && !selector.is_empty()
        && selector.len() <= 600
        && !selector.contains("/*")
        && !selector.chars().any(|c| matches!(c, '{' | '}' | '@' | '\n' | '\r' | '\0'))
}

impl Store {
    pub fn new(base: &Path, token: String) -> Self {
        let file = base.join(ERASED_FILE);
        let erased = std::fs::read_to_string(&file).ok().and_then(|raw| serde_json::from_str(&raw).ok()).unwrap_or_default();
        Store { file, token, erased: Mutex::new(erased) }
    }

    fn lock(&self) -> MutexGuard<'_, HashMap<String, Erased>> {
        self.erased.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn save(&self, map: &HashMap<String, Erased>) {
        if let Ok(data) = serde_json::to_string(map) {
            let _ = write_atomic(&self.file, &data);
        }
    }

    pub fn init_script(&self) -> String {
        SCRIPT.replace("__LT_MENU_TOKEN__", &self.token)
    }

    /// Начало сообщения меню; без него сообщение страницы отбрасывается.
    pub fn prefix(&self) -> String {
        format!("ltm:{}", self.token)
    }

    /// Скрипт ответа сайту; `value` — готовое JS-выражение (JSON).
    pub fn reply(&self, kind: &str, value: &str) -> String {
        let value = if value.is_empty() { "null" } else { value };
        format!("window.__ltSiteMenu&&window.__ltSiteMenu({},{},{})", json!(self.token), json!(kind), value)
    }

    pub fn rules_script(&self, id: &str) -> String {
        let rules = self.lock().get(id).map(|e| e.r.clone()).unwrap_or_default();
        self.reply("rules", &serde_json::to_string(&rules).unwrap_or_default())
    }

    pub fn count(&self, id: &str) -> usize {
        self.lock().get(id).map(|e| e.r.len()).unwrap_or(0)
    }

    pub fn at(&self, id: &str) -> u64 {
        self.lock().get(id).map(|e| e.at).unwrap_or(0)
    }

    /// Список для синхронизации: {"at":метка,"r":[{"h","s"}]}.
    pub fn json(&self, id: &str) -> String {
        let e = self.lock().get(id).cloned().unwrap_or_default();
        serde_json::to_string(&e).unwrap_or_else(|_| "{}".to_string())
    }

    fn put(&self, id: &str, at: u64, mut rules: Vec<Rule>) {
        if rules.len() > ERASE_MAX {
            rules.drain(..rules.len() - ERASE_MAX);
        }
        let mut map = self.lock();
        map.insert(id.to_string(), Erased { at, r: rules });
        self.save(&map);
    }

    fn add(&self, id: &str, host: &str, selector: &str) {
        if !rule_ok(host, selector) {
            return;
        }
        let mut e = self.lock().get(id).cloned().unwrap_or_default();
        let host = site_of(host);
        if !e.r.iter().any(|r| r.h == host && r.s == selector) {
            e.r.push(Rule { h: host, s: selector.to_string() });
        }
        let at = now_ms().max(e.at + 1);
        self.put(id, at, e.r);
    }

    /// Вернуть всё убранное на вкладке.
    pub fn clear(&self, id: &str) {
        let at = now_ms().max(self.at(id) + 1);
        self.put(id, at, Vec::new());
    }

    /// Список с другого устройства: берётся, только если новее своего.
    pub fn set(&self, id: &str, at: u64, rules_json: &str) -> bool {
        if at == 0 || at <= self.at(id) {
            return false;
        }
        let Ok(src) = serde_json::from_str::<Vec<Rule>>(rules_json) else { return false };
        let rules = src.into_iter().filter(|r| rule_ok(&r.h, &r.s)).map(|r| Rule { h: site_of(&r.h), s: r.s }).collect();
        self.put(id, at, rules);
        true
    }

    pub fn remove(&self, id: &str) {
        let mut map = self.lock();
        if map.remove(id).is_some() {
            self.save(&map);
        }
    }

    /// Сообщение меню со страницы вкладки `id` (JSON после префикса с ключом).
    pub fn handle(&self, id: &str, body: &str) -> Vec<Act> {
        let Ok(m) = serde_json::from_str::<Value>(body) else { return Vec::new() };
        let text = |k: &str| m.get(k).and_then(Value::as_str).unwrap_or("");
        let page = |js: String, kind: &'static str| Act::Page { js, kind };
        match text("c") {
            "hello" => vec![Act::Site(self.rules_script(id)), page(THEME_JS.to_string(), "theme")],
            "theme" => vec![page(THEME_JS.to_string(), "theme")],
            "list" => vec![page(LIST_JS.to_string(), "list")],
            "tabs" => vec![page(TABS_JS.to_string(), "tabs")],
            "copied" if !text("t").is_empty() => vec![page(format!("window.LTClip&&window.LTClip.push({})", json!(text("t"))), "")],
            "fwd" if !text("t").is_empty() => vec![page(
                format!("window.LTSiteTask?window.LTSiteTask.create({},{}):null", json!(text("k")), json!(text("t"))),
                "toast",
            )],
            "toast" if !text("t").is_empty() => vec![page(format!("window.LtToast&&window.LtToast.show({})", json!(text("t"))), "")],
            "erase" => {
                self.add(id, text("h"), text("s"));
                vec![Act::Site(self.rules_script(id))]
            }
            _ => Vec::new(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn store(name: &str) -> (Store, PathBuf) {
        let dir = std::env::temp_dir().join(format!("lt-menu-{}-{name}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        (Store::new(&dir, "tok".to_string()), dir)
    }

    #[test]
    fn erase_is_saved_and_cleared() {
        let (s, dir) = store("erase");
        s.handle("u1", r#"{"c":"erase","h":"www.Example.com","s":"div.ad"}"#);
        s.handle("u1", r#"{"c":"erase","h":"example.com","s":"a{}"}"#);
        assert_eq!(Store::new(&dir, "tok".to_string()).count("u1"), 1);
        assert!(s.rules_script("u1").contains(r#""h":"example.com""#));
        assert!(!s.set("u1", 1, "[]"));
        s.clear("u1");
        assert_eq!(s.count("u1"), 0);
    }

    #[test]
    fn page_scripts_are_quoted() {
        let (s, _) = store("quote");
        let acts = s.handle("u1", r#"{"c":"copied","t":"a\");alert(1)//"}"#);
        assert_eq!(acts, vec![Act::Page { js: r#"window.LTClip&&window.LTClip.push("a\");alert(1)//")"#.to_string(), kind: "" }]);
        assert!(s.handle("u1", "не json").is_empty());
    }
}
