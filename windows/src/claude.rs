// Версия: 1.2 (21.12) — этап 6, шаг 4 (часть 1): автоотправка после снятия лимита. auto_next.js (общий с Android) подкладывается в claude.ai,
// настройки по вкладкам лежат в claude/auto.json, статус читается раз в 3 с. claudeSetAuto / claudeArm / claudeDisarm / claudeSendNow.
// Вкладки с включённой автоотправкой создаются после запуска сами (за краем окна). Очередей, claudeSendTask* и расписаний ещё нет.
// Откат: claude.rs 1.1 (и main.rs 1.8, Cargo.toml 0.7.0).
// Версия: 1.1 (21.12) — этап 6, шаг 2: несколько вкладок (claudeSelect / claudeRemove / claudeTabsSupported). У каждой своя WebView2 и свой профиль
// claude/<id>; невыбранные лежат за краем окна (не выгружаются). Закрытая вкладка удаляется вместе со входом; если WebView2 ещё держит файлы,
// рядом остаётся метка claude/<id>.delete, и папка удаляется при следующем запуске. claudeReload / claudeHome / claudeGetState — о выбранной вкладке.
// Откат: claude.rs 1.0 (и main.rs 1.7, Cargo.toml 0.6.0).
// Версия: 1.0 (21.12) — вкладка Claude, этап 6, шаг 1 (PLAN_WINDOWS.md): ОДНА дочерняя WebView2 с https://claude.ai поверх области страницы,
// отдельный профиль (%LOCALAPPDATA%\LifeTracker\claude\main), показ / скрытие / положение по прямоугольнику от страницы.
// Аналог ClaudeTab.kt без автоотправки, очередей и нескольких вкладок (шаги 2–5).
//
// Как это устроено.
// 1) Страница (claudetab.js) считает прямоугольник своей пустой области #claudeTabView и зовёт синхронно claudeShow(left, top, width, height) в CSS-пикселях.
//    На Windows это объект window.LifeTrackerWinClaude (синхронный XHR на /__bridge/claude*, тот же ключ запуска, что у tf* / nt* / lan* / music*).
//    Сам window.LifeTrackerNative по-прежнему НЕ создаётся (см. bridge.rs).
// 2) Мост (ClaudeBridge) работает в потоке протокола: он только проверяет аргументы и кладёт команду (Cmd) в окно. Дочерняя WebView2 создаётся
//    и двигается ТОЛЬКО в потоке окна (Panel::apply из цикла событий).
// 3) Скрытие — сдвиг за левый край окна, а не set_visible(false): скрытую WebView2 Chromium считает невидимой и душит таймеры страницы
//    (то же решение, что в ClaudeTab.kt; для автоотправки на следующих шагах это важно).
// 4) В дочернюю WebView2 мост приложения НЕ добавляется: чужой сайт не получает доступа к приложению. Адреса приложения (http://lt.localhost) ей закрыты.
// Откат: claude.rs не используется, если убрать mod claude из main.rs (и вернуть main.rs 1.6).

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use serde_json::{json, Value};
use wry::{WebContext, WebView, WebViewBuilder};

/// Куда ведёт вкладка и кнопка «домик».
pub const CLAUDE_URL: &str = "https://claude.ai/";
/// Первая вкладка (закрыть её нельзя). Те же имена, что у вкладок Android: «main» — первая, остальные — по id от страницы.
pub const MAIN_ID: &str = "main";
/// Подпапка профилей в папке приложения: claude/<id>. Профиль хранит вход в claude.ai (cookie), поэтому на каждую вкладку свой.
pub const PROFILES_DIR: &str = "claude";
/// Куда уезжает скрытая WebView2 (CSS-пиксели): полностью за левым краем окна даже при ширине до MAX_SIDE.
const OFFSCREEN_X: f64 = -32000.0;
/// Тот же скрипт автоотправки, что в APK.
const AUTO_SCRIPT: &str = include_str!("../../android/app/src/main/assets/claude/auto_next.js");
/// Текст, который уходит в чат, если свой не задан.
const DEFAULT_TEXT: &str = "Дальше";
/// Как часто вкладкам отдаются настройки и читается статус.
const TICK: std::time::Duration = std::time::Duration::from_secs(3);
/// Размер вкладки, созданной в фоне (пока страница не прислала настоящий).
const BACK_RECT: Rect = Rect { x: OFFSCREEN_X, y: 0.0, w: 1000.0, h: 700.0 };
/// Больше этого размера и сдвига не принимаем: страница не может прислать разумный прямоугольник крупнее любого экрана.
const MAX_SIDE: f64 = 16000.0;

/// Прямоугольник в CSS-пикселях относительно левого верхнего угла страницы (она занимает всю клиентскую область окна).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

impl Rect {
    /// То же место, но за левым краем окна.
    pub fn offscreen(self) -> Rect {
        Rect { x: OFFSCREEN_X, ..self }
    }
}

/// Разбор аргументов claudeShow(left, top, width, height). Нечисла, бесконечности, нулевой и чрезмерный размер — отказ.
pub fn parse_rect(args: &[Value]) -> Option<Rect> {
    let num = |i: usize| args.get(i).and_then(|v| v.as_f64()).filter(|x| x.is_finite());
    let (x, y, w, h) = (num(0)?, num(1)?, num(2)?, num(3)?);
    if w < 1.0 || h < 1.0 || w > MAX_SIDE || h > MAX_SIDE || x.abs() > MAX_SIDE || y.abs() > MAX_SIDE {
        return None;
    }
    Some(Rect { x, y, w, h })
}

/// id вкладки годится для имени папки: латиница, цифры, «-» и «_», до 40 знаков (никаких путей).
pub fn safe_id(id: &str) -> Option<String> {
    let ok = !id.is_empty() && id.len() <= 40 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
    if ok {
        Some(id.to_string())
    } else {
        None
    }
}

/// Папка профиля вкладки: <папка приложения>/claude/<id>.
pub fn profile_dir(base: &Path, id: &str) -> Option<PathBuf> {
    Some(base.join(PROFILES_DIR).join(safe_id(id)?))
}

/// id вкладки из аргументов: пусто — первая, негодный для имени папки — отказ.
fn tab_id(args: &[Value]) -> Option<String> {
    match args.first().and_then(|v| v.as_str()) {
        None | Some("") => Some(MAIN_ID.to_string()),
        Some(s) => safe_id(s),
    }
}

/// Метка «профиль надо удалить»: claude/<id>.delete.
fn delete_mark(base: &Path, id: &str) -> PathBuf {
    base.join(PROFILES_DIR).join(format!("{id}.delete"))
}

/// Удалить профиль; метка снимается только когда папки действительно нет.
fn try_purge(base: &Path, id: &str) -> bool {
    let Some(dir) = profile_dir(base, id) else { return false };
    let _ = std::fs::remove_dir_all(&dir);
    let gone = !dir.exists();
    if gone {
        let _ = std::fs::remove_file(delete_mark(base, id));
    }
    gone
}

/// Доудалить профили, оставшиеся с прошлого запуска.
pub fn purge_marked(base: &Path) {
    let Ok(list) = std::fs::read_dir(base.join(PROFILES_DIR)) else { return };
    for e in list.flatten() {
        let name = e.file_name().to_string_lossy().into_owned();
        if let Some(id) = name.strip_suffix(".delete").and_then(safe_id) {
            if id != MAIN_ID {
                try_purge(base, &id);
            }
        }
    }
}

/// Куда можно переходить внутри вкладки. Только https (вход через Google / Apple идёт внутри вкладки, иначе cookie не вернулись бы в профиль),
/// плюс about:blank / blob: / data:. Адреса самого приложения и локальные адреса закрыты: чужая страница не должна дотянуться до оболочки.
pub fn is_allowed_navigation(url: &str) -> bool {
    let u = url.trim();
    if u == "about:blank" || u.starts_with("blob:") || u.starts_with("data:") {
        return true;
    }
    let Some(rest) = u.strip_prefix("https://") else {
        return false;
    };
    let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
    let host_port = authority.rsplit('@').next().unwrap_or("");
    if host_port.starts_with('[') {
        return false; // IPv6-адреса не нужны ни входу, ни самому claude.ai
    }
    let host = host_port.split(':').next().unwrap_or("").to_ascii_lowercase();
    !(host.is_empty() || host == "localhost" || host.ends_with(".localhost") || host.starts_with("127."))
}

/// Настройки автоотправки одной вкладки.
#[derive(Debug, Clone, PartialEq)]
pub struct Auto {
    pub enabled: bool,
    pub text: String,
}

impl Default for Auto {
    fn default() -> Self {
        Auto { enabled: false, text: DEFAULT_TEXT.to_string() }
    }
}

/// Текст автоотправки: одна строка, не длиннее 200 знаков, пустой — «Дальше» (как в ClaudeTab.kt).
pub fn clean_text(raw: &str) -> String {
    let t: String = raw.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(200).collect();
    if t.is_empty() {
        DEFAULT_TEXT.to_string()
    } else {
        t
    }
}

fn auto_path(base: &Path) -> PathBuf {
    base.join(PROFILES_DIR).join("auto.json")
}

fn load_auto(base: &Path) -> HashMap<String, Auto> {
    let raw = std::fs::read_to_string(auto_path(base)).unwrap_or_default();
    let Ok(Value::Object(map)) = serde_json::from_str::<Value>(&raw) else { return HashMap::new() };
    map.into_iter()
        .filter_map(|(id, v)| {
            let enabled = v.get("enabled").and_then(Value::as_bool).unwrap_or(false);
            let text = clean_text(v.get("text").and_then(Value::as_str).unwrap_or(""));
            Some((safe_id(&id)?, Auto { enabled, text }))
        })
        .collect()
}

fn save_auto(base: &Path, auto: &HashMap<String, Auto>) {
    let map: serde_json::Map<String, Value> =
        auto.iter().map(|(id, a)| (id.clone(), json!({ "enabled": a.enabled, "text": a.text }))).collect();
    let _ = std::fs::create_dir_all(base.join(PROFILES_DIR));
    let _ = std::fs::write(auto_path(base), Value::Object(map).to_string());
}

/// Строка JS, отдающая скрипту его настройки.
fn cfg_js(a: &Auto) -> String {
    format!("window.__ltAutoCfg={};", json!({ "enabled": a.enabled, "text": a.text }))
}

/// Скрипт для новой вкладки: работает только на самом claude.ai (на страницах входа Google / Apple его нет).
fn auto_init_script() -> String {
    format!("if (location.hostname === 'claude.ai' || location.hostname.endsWith('.claude.ai')) {{\n{AUTO_SCRIPT}\n}}")
}

/// Команды окну: исполняются только в его потоке.
#[derive(Debug, Clone, PartialEq)]
pub enum Cmd {
    Show(Rect),
    Hide,
    Home,
    Reload,
    Select(String),
    Remove(String),
    /// Настройки вкладки изменились: отдать их странице, при включении — создать вкладку.
    SetAuto(String),
    Arm(String, u32),
    Disarm(String),
    SendNow(String),
    Tick,
}

/// Что видит страница в claudeGetState (о выбранной вкладке).
#[derive(Debug)]
pub struct State {
    /// Выбранная вкладка. Меняется сразу в мосте: страница читает состояние тут же после claudeSelect.
    pub cur: String,
    /// Вкладки, чья WebView2 уже создана (до первого показа её нет: claude.ai не грузится, пока вкладку не открыли).
    pub created: HashSet<String>,
    /// Сейчас лежит поверх страницы (не сдвинута за край).
    pub shown: bool,
    /// Настройки автоотправки по вкладкам.
    pub auto: HashMap<String, Auto>,
    /// Последний статус от auto_next.js по вкладкам.
    pub status: HashMap<String, Value>,
    /// Папка приложения для auto.json (None — не сохранять).
    pub base: Option<PathBuf>,
}

impl Default for State {
    fn default() -> Self {
        State { cur: MAIN_ID.to_string(), created: HashSet::new(), shown: false, auto: HashMap::new(), status: HashMap::new(), base: None }
    }
}

/// Синхронный мост страницы к вкладке Claude (window.LifeTrackerWinClaude).
pub struct ClaudeBridge {
    state: Arc<Mutex<State>>,
    send: Arc<dyn Fn(Cmd) + Send + Sync>,
}

impl ClaudeBridge {
    pub fn new(send: Arc<dyn Fn(Cmd) + Send + Sync>) -> Arc<Self> {
        Arc::new(ClaudeBridge { state: Arc::new(Mutex::new(State::default())), send })
    }

    /// Общее состояние для Panel.
    pub fn state(&self) -> Arc<Mutex<State>> {
        Arc::clone(&self.state)
    }

    /// Поднять сохранённые настройки автоотправки.
    pub fn load(&self, base: &Path) {
        let mut s = self.state.lock().unwrap_or_else(|e| e.into_inner());
        s.auto = load_auto(base);
        s.base = Some(base.to_path_buf());
    }

    /// Поток, который раз в TICK просит окно опросить вкладки.
    pub fn start_ticker(&self) {
        let send = Arc::clone(&self.send);
        std::thread::spawn(move || loop {
            std::thread::sleep(TICK);
            send(Cmd::Tick);
        });
    }

    fn current(&self) -> String {
        self.state.lock().unwrap_or_else(|e| e.into_inner()).cur.clone()
    }

    pub fn is_sync_method(m: &str) -> bool {
        matches!(m, "claudeSelect" | "claudeRemove" | "claudeShow" | "claudeHide" | "claudeHome" | "claudeReload" | "claudeGetState"
            | "claudeSetAuto" | "claudeArm" | "claudeDisarm" | "claudeSendNow")
    }

    /// Как у Android: claudeGetState отдаёт JSON строкой, claudeSelect — true/false, остальные ничего не возвращают.
    pub fn state_json(&self) -> String {
        let s = self.state.lock().unwrap_or_else(|e| e.into_inner());
        let a = s.auto.get(&s.cur).cloned().unwrap_or_default();
        let status = s.status.get(&s.cur).cloned().unwrap_or_else(|| json!({}));
        json!({ "created": s.created.contains(&s.cur), "shown": s.shown, "auto": a.enabled, "text": a.text, "status": status }).to_string()
    }

    pub fn handle_sync(&self, method: &str, args: &[Value]) -> Result<Value, String> {
        match method {
            "claudeSelect" => {
                let Some(id) = tab_id(args) else { return Ok(Value::Bool(false)) };
                {
                    let mut s = self.state.lock().unwrap_or_else(|e| e.into_inner());
                    if s.cur != id {
                        s.cur = id.clone();
                        s.shown = false;
                    }
                }
                (self.send)(Cmd::Select(id));
                Ok(Value::Bool(true))
            }
            "claudeRemove" => {
                if let Some(id) = tab_id(args).filter(|id| id != MAIN_ID) {
                    {
                        let mut s = self.state.lock().unwrap_or_else(|e| e.into_inner());
                        s.created.remove(&id);
                        s.status.remove(&id);
                        if s.auto.remove(&id).is_some() {
                            if let Some(base) = &s.base {
                                save_auto(base, &s.auto);
                            }
                        }
                        if s.cur == id {
                            s.cur = MAIN_ID.to_string();
                            s.shown = false;
                        }
                    }
                    (self.send)(Cmd::Remove(id));
                }
                Ok(Value::Null)
            }
            "claudeShow" => match parse_rect(args) {
                Some(r) => {
                    (self.send)(Cmd::Show(r));
                    Ok(Value::Null)
                }
                None => Err("claudeShow: нужны left, top, width, height (числа, размер больше нуля)".to_string()),
            },
            "claudeHide" => {
                (self.send)(Cmd::Hide);
                Ok(Value::Null)
            }
            "claudeHome" => {
                (self.send)(Cmd::Home);
                Ok(Value::Null)
            }
            "claudeReload" => {
                (self.send)(Cmd::Reload);
                Ok(Value::Null)
            }
            "claudeSetAuto" => {
                let enabled = args.first().and_then(Value::as_bool).unwrap_or(false);
                let text = clean_text(args.get(1).and_then(Value::as_str).unwrap_or(""));
                let id = {
                    let mut s = self.state.lock().unwrap_or_else(|e| e.into_inner());
                    let id = s.cur.clone();
                    s.auto.insert(id.clone(), Auto { enabled, text });
                    if let Some(base) = &s.base {
                        save_auto(base, &s.auto);
                    }
                    id
                };
                (self.send)(Cmd::SetAuto(id));
                Ok(Value::Null)
            }
            "claudeArm" => {
                let minutes = args.first().and_then(Value::as_f64).unwrap_or(300.0).clamp(1.0, 360.0) as u32;
                (self.send)(Cmd::Arm(self.current(), minutes));
                Ok(Value::Null)
            }
            "claudeDisarm" => {
                (self.send)(Cmd::Disarm(self.current()));
                Ok(Value::Null)
            }
            "claudeSendNow" => {
                (self.send)(Cmd::SendNow(self.current()));
                Ok(Value::Null)
            }
            "claudeGetState" => Ok(Value::String(self.state_json())),
            other => Err(format!("метод не поддерживается: {other}")),
        }
    }
}

const CLAUDE_SCRIPT: &str = r#"
(function () {
  try { if (location.origin !== "http://lt.localhost") return; } catch (e) { return; }
  if (window.LifeTrackerWinClaude) return;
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
  // Только то, что умеет оболочка на этом шаге. Методы, которых здесь нет (claudeHoles, claudeQueue*, ...), claudetab.js проверяет
  // через typeof и сам отключает: claude.ai заканчивается над рядом кнопок, очередей нет.
  window.LifeTrackerWinClaude = {
    platform: "windows",
    claudeTabsSupported: function () { return true; },
    claudeSelect: function (id) { return !!call("claudeSelect", [id]); },
    claudeRemove: function (id) { call("claudeRemove", [id]); },
    claudeShow: function (l, t, w, h) { call("claudeShow", [l, t, w, h]); },
    claudeHide: function () { call("claudeHide", []); },
    claudeHome: function () { call("claudeHome", []); },
    claudeReload: function () { call("claudeReload", []); },
    claudeSetAuto: function (on, text) { call("claudeSetAuto", [!!on, String(text || "")]); },
    claudeArm: function (m) { call("claudeArm", [Number(m) || 300]); },
    claudeDisarm: function () { call("claudeDisarm", []); },
    claudeSendNow: function () { call("claudeSendNow", []); },
    claudeGetState: function () { try { var r = call("claudeGetState", []); return r == null ? "{}" : String(r); } catch (e) { return "{}"; } }
  };
})();
"#;

pub fn init_script(token: &str) -> String {
    CLAUDE_SCRIPT.replace("__LT_TOKEN__", token)
}

fn to_wry(r: Rect) -> wry::Rect {
    wry::Rect {
        position: wry::dpi::LogicalPosition::new(r.x, r.y).into(),
        size: wry::dpi::LogicalSize::new(r.w, r.h).into(),
    }
}

/// Одна вкладка. Порядок полей важен: сначала закрывается WebView2, потом её WebContext.
struct Tab {
    view: WebView,
    _context: WebContext,
}

/// Дочерние WebView2 с claude.ai. Живут в потоке окна (WebView не Send), команды получают из цикла событий.
pub struct Panel {
    state: Arc<Mutex<State>>,
    base: PathBuf,
    tabs: HashMap<String, Tab>,
    cur: String,
    last: Option<Rect>,
    hidden: bool,
    /// Вкладки с включённой автоотправкой уже подняты после запуска.
    restored: bool,
}

impl Panel {
    pub fn new(state: Arc<Mutex<State>>, base: PathBuf) -> Panel {
        purge_marked(&base);
        Panel { state, base, tabs: HashMap::new(), cur: MAIN_ID.to_string(), last: None, hidden: true, restored: false }
    }

    pub fn apply(&mut self, window: &tao::window::Window, cmd: Cmd) {
        match cmd {
            Cmd::Show(r) => self.show(window, r),
            Cmd::Hide => self.hide(),
            Cmd::Home => {
                if let Some(t) = self.tabs.get(&self.cur) {
                    let _ = t.view.load_url(CLAUDE_URL);
                }
            }
            Cmd::Reload => {
                if let Some(t) = self.tabs.get(&self.cur) {
                    let _ = t.view.evaluate_script("location.reload();");
                }
            }
            Cmd::Select(id) => {
                if id != self.cur {
                    self.hide();
                    self.cur = id;
                }
            }
            Cmd::Remove(id) => self.remove(&id),
            Cmd::SetAuto(id) => {
                let a = self.auto(&id);
                if a.enabled {
                    self.ensure(window, &id);
                }
                self.eval(&id, &cfg_js(&a));
            }
            Cmd::Arm(id, minutes) => self.eval(&id, &format!("window.__ltAuto&&window.__ltAuto.arm({minutes});")),
            Cmd::Disarm(id) => self.eval(&id, "window.__ltAuto&&window.__ltAuto.disarm();"),
            Cmd::SendNow(id) => {
                let js = format!("{}window.__ltAuto&&window.__ltAuto.sendNow();", cfg_js(&self.auto(&id)));
                self.eval(&id, &js);
            }
            Cmd::Tick => self.tick(window),
        }
    }

    fn auto(&self, id: &str) -> Auto {
        self.state.lock().unwrap_or_else(|e| e.into_inner()).auto.get(id).cloned().unwrap_or_default()
    }

    fn eval(&self, id: &str, js: &str) {
        if let Some(t) = self.tabs.get(id) {
            let _ = t.view.evaluate_script(js);
        }
    }

    /// Создать вкладку за краем окна, если её ещё нет.
    fn ensure(&mut self, window: &tao::window::Window, id: &str) {
        if self.tabs.contains_key(id) {
            return;
        }
        let rect = self.last.map(Rect::offscreen).unwrap_or(BACK_RECT);
        if let Some(t) = self.create(window, id, rect, false) {
            self.add(id.to_string(), t);
        }
    }

    fn add(&mut self, id: String, tab: Tab) {
        self.state.lock().unwrap_or_else(|e| e.into_inner()).created.insert(id.clone());
        self.tabs.insert(id, tab);
    }

    /// Отдать вкладкам настройки (после перезагрузки страницы их там нет), подтолкнуть таймер и прочитать статус.
    fn tick(&mut self, window: &tao::window::Window) {
        if !self.restored {
            self.restored = true;
            let on: Vec<String> = {
                let s = self.state.lock().unwrap_or_else(|e| e.into_inner());
                s.auto.iter().filter(|(_, a)| a.enabled).map(|(id, _)| id.clone()).collect()
            };
            for id in on {
                self.ensure(window, &id);
            }
        }
        for (id, t) in &self.tabs {
            let js = format!(
                "{}(function(){{var a=window.__ltAuto;if(!a)return null;a.kick();return a.status();}})()",
                cfg_js(&self.auto(id))
            );
            let (state, id) = (Arc::clone(&self.state), id.clone());
            let _ = t.view.evaluate_script_with_callback(&js, move |raw| {
                if let Ok(v @ Value::Object(_)) = serde_json::from_str::<Value>(&raw) {
                    state.lock().unwrap_or_else(|e| e.into_inner()).status.insert(id.clone(), v);
                }
            });
        }
    }

    fn set_shown(&self, shown: bool) {
        self.state.lock().unwrap_or_else(|e| e.into_inner()).shown = shown;
    }

    fn show(&mut self, window: &tao::window::Window, r: Rect) {
        if !self.hidden && self.last == Some(r) && self.tabs.contains_key(&self.cur) {
            return; // страница шлёт тот же прямоугольник при каждой перерисовке
        }
        self.last = Some(r);
        self.hidden = false;
        if let Some(t) = self.tabs.get(&self.cur) {
            let _ = t.view.set_bounds(to_wry(r));
        } else {
            let id = self.cur.clone();
            match self.create(window, &id, r, true) {
                Some(t) => self.add(id, t),
                None => {
                    // Нет WebView2 Runtime или профиль занят: вкладка остаётся пустой, страница покажет «Страница загружается…».
                    self.hidden = true;
                    self.set_shown(false);
                    return;
                }
            }
        }
        self.set_shown(true);
    }

    fn hide(&mut self) {
        self.hidden = true;
        if let (Some(t), Some(r)) = (self.tabs.get(&self.cur), self.last) {
            let _ = t.view.set_bounds(to_wry(r.offscreen()));
        }
        self.set_shown(false);
    }

    fn remove(&mut self, id: &str) {
        if id == MAIN_ID {
            return;
        }
        if self.cur == id {
            self.hide();
            self.cur = MAIN_ID.to_string();
        }
        self.tabs.remove(id);
        let Some(dir) = profile_dir(&self.base, id) else { return };
        if !dir.exists() {
            return;
        }
        let _ = std::fs::write(delete_mark(&self.base, id), b"");
        // Процессы WebView2 отпускают профиль не сразу после закрытия: пробуем в стороне от потока окна.
        let (base, id) = (self.base.clone(), id.to_string());
        std::thread::spawn(move || {
            for _ in 0..20 {
                std::thread::sleep(std::time::Duration::from_millis(500));
                if try_purge(&base, &id) {
                    break;
                }
            }
        });
    }

    fn create(&self, window: &tao::window::Window, id: &str, r: Rect, focused: bool) -> Option<Tab> {
        let profile = profile_dir(&self.base, id)?;
        let _ = std::fs::create_dir_all(&profile);
        let mut context = WebContext::new(Some(profile));
        let view = WebViewBuilder::with_web_context(&mut context)
            .with_bounds(to_wry(r))
            // F12 в дочерней панели: нужна для разбора вёрстки claude.ai, если автоотправка перестанет работать.
            .with_devtools(true)
            .with_focused(focused)
            .with_initialization_script(&auto_init_script())
            .with_navigation_handler(|url: String| is_allowed_navigation(&url))
            .with_url(CLAUDE_URL)
            .build_as_child(window)
            .ok()?;
        Some(Tab { view, _context: context })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn bridge_with_log() -> (Arc<ClaudeBridge>, Arc<Mutex<Vec<Cmd>>>) {
        let log: Arc<Mutex<Vec<Cmd>>> = Arc::new(Mutex::new(Vec::new()));
        let l = Arc::clone(&log);
        let b = ClaudeBridge::new(Arc::new(move |c: Cmd| l.lock().unwrap().push(c)));
        (b, log)
    }

    #[test]
    fn parses_rect() {
        let r = parse_rect(&[json!(10.5), json!(20), json!(800), json!(600.25)]).unwrap();
        assert_eq!(r, Rect { x: 10.5, y: 20.0, w: 800.0, h: 600.25 });
        // отрицательное смещение допустимо (страница может быть прокручена), размер — нет
        assert!(parse_rect(&[json!(-5), json!(-5), json!(100), json!(100)]).is_some());
        let bad: Vec<Vec<Value>> = vec![
            vec![],
            vec![json!(1), json!(2), json!(3)],
            vec![json!(0), json!(0), json!(0), json!(100)],
            vec![json!(0), json!(0), json!(100), json!(-1)],
            vec![json!(0), json!(0), json!("100"), json!(100)],
            vec![json!(null), json!(0), json!(100), json!(100)],
            vec![json!(0), json!(0), json!(99999), json!(100)],
            vec![json!(99999), json!(0), json!(100), json!(100)],
        ];
        for a in bad {
            assert!(parse_rect(&a).is_none(), "{a:?}");
        }
    }

    #[test]
    fn offscreen_keeps_size_and_leaves_window() {
        let r = Rect { x: 40.0, y: 60.0, w: 1000.0, h: 500.0 };
        let o = r.offscreen();
        assert_eq!((o.y, o.w, o.h), (60.0, 1000.0, 500.0));
        assert!(o.x + o.w < 0.0);
    }

    #[test]
    fn profile_ids_are_safe_folder_names() {
        assert_eq!(safe_id("main").as_deref(), Some("main"));
        assert_eq!(safe_id("ab-12_Z").as_deref(), Some("ab-12_Z"));
        for bad in ["", "..", "a/b", "a\\b", "a.b", "C:x", "a b", "ы"] {
            assert!(safe_id(bad).is_none(), "{bad}");
        }
        assert!(safe_id(&"a".repeat(41)).is_none());
        let p = profile_dir(Path::new("base"), MAIN_ID).unwrap();
        assert_eq!(p, Path::new("base").join("claude").join("main"));
        assert!(profile_dir(Path::new("base"), "../x").is_none());
    }

    #[test]
    fn navigation_is_https_only_and_never_the_app() {
        for ok in [
            "https://claude.ai/",
            "https://claude.ai/chat/abc?x=1#y",
            "https://accounts.google.com/o/oauth2/auth",
            "https://appleid.apple.com/auth",
            "about:blank",
            "blob:https://claude.ai/123",
            "data:text/plain,hi",
        ] {
            assert!(is_allowed_navigation(ok), "{ok}");
        }
        for bad in [
            "http://claude.ai/",
            "http://lt.localhost/index.html",
            "https://lt.localhost/",
            "https://localhost/",
            "https://127.0.0.1/",
            "https://[::1]/",
            "https://user@127.0.0.1/",
            "file:///C:/Windows/win.ini",
            "javascript:alert(1)",
            "lt://localhost/",
            "calc.exe",
            "",
            "https://",
        ] {
            assert!(!is_allowed_navigation(bad), "{bad}");
        }
    }

    #[test]
    fn bridge_sends_commands() {
        let (b, log) = bridge_with_log();
        assert_eq!(b.handle_sync("claudeShow", &[json!(1), json!(2), json!(300), json!(400)]).unwrap(), Value::Null);
        b.handle_sync("claudeHide", &[]).unwrap();
        b.handle_sync("claudeHome", &[]).unwrap();
        b.handle_sync("claudeReload", &[]).unwrap();
        let got = log.lock().unwrap().clone();
        assert_eq!(got, vec![Cmd::Show(Rect { x: 1.0, y: 2.0, w: 300.0, h: 400.0 }), Cmd::Hide, Cmd::Home, Cmd::Reload]);
    }

    #[test]
    fn bridge_rejects_bad_calls_without_side_effects() {
        let (b, log) = bridge_with_log();
        assert!(b.handle_sync("claudeShow", &[json!("x")]).is_err());
        assert!(b.handle_sync("claudeShow", &[json!(0), json!(0), json!(0), json!(0)]).is_err());
        assert!(b.handle_sync("claudeQueueTask", &[]).is_err());
        assert!(log.lock().unwrap().is_empty());
    }

    #[test]
    fn state_json_follows_flags() {
        let (b, _log) = bridge_with_log();
        let v: Value = serde_json::from_str(&b.state_json()).unwrap();
        assert_eq!((v["created"].clone(), v["shown"].clone(), v["auto"].clone()), (json!(false), json!(false), json!(false)));
        {
            let st = b.state();
            let mut s = st.lock().unwrap();
            s.created.insert(MAIN_ID.to_string());
            s.shown = true;
        }
        let r = b.handle_sync("claudeGetState", &[]).unwrap();
        let v: Value = serde_json::from_str(r.as_str().unwrap()).unwrap();
        assert_eq!((v["created"].clone(), v["shown"].clone()), (json!(true), json!(true)));
    }

    #[test]
    fn auto_settings_are_kept_per_tab() {
        let base = std::env::temp_dir().join(format!("lt-claude-auto-{}", std::process::id()));
        let (b, log) = bridge_with_log();
        b.load(&base);
        b.handle_sync("claudeSetAuto", &[json!(true), json!("  Далее \n дальше ")]).unwrap();
        let v: Value = serde_json::from_str(&b.state_json()).unwrap();
        assert_eq!((v["auto"].clone(), v["text"].clone()), (json!(true), json!("Далее дальше")));
        assert_eq!(load_auto(&base)[MAIN_ID], Auto { enabled: true, text: "Далее дальше".to_string() });
        b.handle_sync("claudeSelect", &[json!("t2")]).unwrap();
        let v: Value = serde_json::from_str(&b.state_json()).unwrap();
        assert_eq!((v["auto"].clone(), v["text"].clone()), (json!(false), json!(DEFAULT_TEXT)));
        b.handle_sync("claudeArm", &[json!(9999)]).unwrap();
        assert_eq!(log.lock().unwrap().last(), Some(&Cmd::Arm("t2".into(), 360)));
        assert_eq!(clean_text("   "), DEFAULT_TEXT);
        assert_eq!(clean_text(&"я".repeat(300)).chars().count(), 200);
        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn sync_method_names() {
        for m in ["claudeShow", "claudeHide", "claudeHome", "claudeReload", "claudeGetState"] {
            assert!(ClaudeBridge::is_sync_method(m), "{m}");
        }
        for m in ["claudeHoles", "claudeQueueTask", "musicList", "ntGet", "tfList"] {
            assert!(!ClaudeBridge::is_sync_method(m), "{m}");
        }
    }

    #[test]
    fn init_script_has_token_and_only_known_methods() {
        let s = init_script("TOK123");
        assert!(s.contains("\"TOK123\"") && !s.contains("__LT_TOKEN__"));
        for m in ["claudeShow", "claudeHide", "claudeHome", "claudeReload", "claudeGetState"] {
            assert!(s.contains(m), "{m}");
        }
        // методов вкладок и очередей в объекте на этом шаге нет (в комментарии скрипта они названы, но не определены)
        for m in ["claudeHoles:", "claudeQueueTask:"] {
            assert!(!s.contains(m), "{m}");
        }
    }

    #[test]
    fn select_and_remove_change_current_tab_at_once() {
        let (b, log) = bridge_with_log();
        b.state().lock().unwrap().created.insert(MAIN_ID.to_string());
        let created = || serde_json::from_str::<Value>(&b.state_json()).unwrap()["created"].clone();
        assert_eq!(b.handle_sync("claudeSelect", &[json!("t1")]).unwrap(), json!(true));
        assert_eq!(created(), json!(false));
        assert_eq!(b.handle_sync("claudeSelect", &[json!("../x")]).unwrap(), json!(false));
        b.handle_sync("claudeRemove", &[json!("t1")]).unwrap();
        assert_eq!(created(), json!(true));
        b.handle_sync("claudeRemove", &[json!(MAIN_ID)]).unwrap();
        b.handle_sync("claudeRemove", &[]).unwrap();
        assert_eq!(*log.lock().unwrap(), vec![Cmd::Select("t1".into()), Cmd::Remove("t1".into())]);
    }

    #[test]
    fn marked_profiles_are_purged_but_never_main() {
        let base = std::env::temp_dir().join(format!("lt-claude-{}", std::process::id()));
        for id in [MAIN_ID, "old", "keep"] {
            std::fs::create_dir_all(profile_dir(&base, id).unwrap()).unwrap();
        }
        std::fs::write(delete_mark(&base, "old"), b"").unwrap();
        std::fs::write(delete_mark(&base, MAIN_ID), b"").unwrap();
        purge_marked(&base);
        assert!(!profile_dir(&base, "old").unwrap().exists() && !delete_mark(&base, "old").exists());
        assert!(profile_dir(&base, MAIN_ID).unwrap().exists() && profile_dir(&base, "keep").unwrap().exists());
        let _ = std::fs::remove_dir_all(&base);
    }
}
