// Версия (30.12): eval_shown — подсказка громкости поверх вкладки Claude. Откат: claude.rs без этого метода.
// Версия: 2.2 (29.12)
// Версия: 2.1 (24.12) — без белой вспышки в тёмной теме: фон WebView сайта берёт цвет темы. Откат: claude.rs 2.0.
// Версия: 2.0 (24.12) — круговое меню при выделении текста на вкладках Claude (sitemenu.rs). Откат: claude.rs 1.11, usertabs.rs 1.6, main.rs 2.1.
// Версия: 1.11 (24.12) — исправлены два теста, отставшие от 1.9 (claudeAttachRepo теперь есть в мосте): из-за них падала сборка. Откат: claude.rs 1.10.
// Версия: 1.10 (24.12) — claude.ai масштабируется щипком тачпада и Ctrl+колесом. Откат: claude.rs 1.9.
// Версия: 1.9 (23.12) — те же кнопки, что в APK: архив репозитория в текущий диалог (claudeAttachRepo*), «Привет» всем агентам и по расписанию
// (claudeHello*, claude_hello.rs), claudeNetOnline. Откат: claude.rs 1.8.
// Версия: 1.8 (21.12) — на claude.ai не видно полос прокрутки (holes::NO_SCROLLBAR_SCRIPT). Откат: claude.rs 1.7.
// Версия: 1.7 (21.12) — страница claude.ai занимает всю область (физические пиксели, как у вкладок-сайтов) и заходит под кнопки нижнего ряда
// (claudeHoles, holes.rs). Откат: claude.rs 1.6, usertabs.rs 1.0, main.rs без mod holes.
// Версия: 1.6 (21.12) — этап 6, шаг 6: перезапуск зависшей / упавшей вкладки (claude_health.rs), восстановление чатов после перезапуска приложения,
// предупреждения «нет сети» и «вкладка не открылась» (поле warn в claudeGetState). Откат: claude.rs 1.5 (и main.rs 1.14, claude_hub.rs 1.2).
// Версия: 1.5 (21.12) — этап 6, шаг 5: автоскачивание и коммит fix.zip / fixit.zip, файлы задачи, автопродление после лимита, ожидание сети,
// компьютер не засыпает, пока агент работает. Откат: claude.rs 1.3 (и main.rs 1.11).
// Версия: 1.3 (21.12) — этап 6, остаток шага 4: claudeSendTask*, claudeQueue*, claudeRest*, scheduledSend* (claude_hub.rs), отправка задач в чат (claude_task.rs),
// состояние агента из agent_state.js (agent_runs.rs). Коммита fix.zip ещё нет. Откат: claude.rs 1.2 (и main.rs 1.10).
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

use std::collections::{HashMap, HashSet, VecDeque};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use serde_json::{json, Value};
use wry::{WebContext, WebView, WebViewBuilder};

use crate::agent_runs::Renew;
use crate::claude_health::{write_atomic, Health, Verdict};
use crate::holes::{self, Hole};
use crate::claude_hub::{self, now_ms, Hub, Task};
use crate::claude_task::{self, Job, Next, Progress};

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
/// Состояние чата: токены / инструменты кончились, идёт ответ (общий с APK).
const AGENT_SCRIPT: &str = include_str!("../../android/app/src/main/assets/claude/agent_state.js");
/// Автоскачивание карточки fix.zip (общий с APK).
const FIX_SCRIPT: &str = include_str!("../../android/app/src/main/assets/claude/auto_fix.js");
/// Текст, который уходит в чат, если свой не задан.
const DEFAULT_TEXT: &str = "Дальше";
/// Как часто проверять связь, пока страница на экране не загрузилась.
const NET_CHECK_MS: i64 = 5_000;
const WARN_OFFLINE: &str = "Нет связи с claude.ai. Страница загрузится сама, когда сеть появится.";
const WARN_CRASH: &str = "Страница Claude перестаёт отвечать раз за разом. Нажмите «⟳», чтобы открыть её заново.";
/// Как часто вкладкам отдаются настройки и читается статус.
const TICK: std::time::Duration = std::time::Duration::from_secs(1);
/// Размер вкладки, созданной в фоне (пока страница не прислала настоящий).
const BACK_RECT: Rect = Rect { x: OFFSCREEN_X, y: 0.0, w: 1000.0, h: 700.0 };
/// Больше этого размера и сдвига не принимаем: страница не может прислать разумный прямоугольник крупнее любого экрана.
const MAX_SIDE: f64 = 16000.0;

/// Выполнить скрипт на странице приложения (не на claude.ai): задаётся в main.rs.
static PAGE: std::sync::OnceLock<Box<dyn Fn(String) + Send + Sync>> = std::sync::OnceLock::new();

pub fn set_page(run: Box<dyn Fn(String) + Send + Sync>) {
    let _ = PAGE.set(run);
}

/// Прямоугольник в физических пикселях (страница шлёт CSS-пиксели, мост умножает на devicePixelRatio, как у вкладок-сайтов) относительно левого верхнего угла страницы (она занимает всю клиентскую область окна).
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
    let _ = write_atomic(&auto_path(base), &Value::Object(map).to_string());
}

/// Строка JS, отдающая скрипту его настройки.
fn cfg_js(a: &Auto) -> String {
    format!("window.__ltAutoCfg={};", json!({ "enabled": a.enabled, "text": a.text }))
}

/// Скрипт для новой вкладки: работает только на самом claude.ai (на страницах входа Google / Apple его нет).
fn auto_init_script() -> String {
    format!("if (location.hostname === 'claude.ai' || location.hostname.endsWith('.claude.ai')) {{\n{AUTO_SCRIPT}\n{AGENT_SCRIPT}\n{FIX_SCRIPT}\n}}")
}

/// Команды окну: исполняются только в его потоке.
#[derive(Debug, Clone, PartialEq)]
pub enum Cmd {
    Show(Rect),
    /// «Окна» под кнопки нижнего ряда.
    Holes(Vec<Hole>),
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
    /// Архив репозитория в текущий диалог выбранной вкладки (true — fixit.zip).
    Attach(bool),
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
    /// Предупреждение по вкладкам: страница показывает его на месте чата.
    pub warn: HashMap<String, String>,
    /// Папка приложения для auto.json (None — не сохранять).
    pub base: Option<PathBuf>,
}

impl Default for State {
    fn default() -> Self {
        State { cur: MAIN_ID.to_string(), created: HashSet::new(), shown: false, auto: HashMap::new(), status: HashMap::new(), warn: HashMap::new(), base: None }
    }
}

/// Синхронный мост страницы к вкладке Claude (window.LifeTrackerWinClaude).
pub struct ClaudeBridge {
    state: Arc<Mutex<State>>,
    send: Arc<dyn Fn(Cmd) + Send + Sync>,
    hub: Arc<Mutex<Hub>>,
}

impl ClaudeBridge {
    pub fn new(send: Arc<dyn Fn(Cmd) + Send + Sync>) -> Arc<Self> {
        Arc::new(ClaudeBridge { state: Arc::new(Mutex::new(State::default())), send, hub: Arc::new(Mutex::new(Hub::default())) })
    }

    /// Общее состояние для Panel.
    pub fn state(&self) -> Arc<Mutex<State>> {
        Arc::clone(&self.state)
    }

    pub fn hub(&self) -> Arc<Mutex<Hub>> {
        Arc::clone(&self.hub)
    }

    /// Поднять сохранённые настройки автоотправки, очередь и расписания.
    pub fn load(&self, base: &Path) {
        claude_hub::lock(&self.hub).load(&base.join(PROFILES_DIR), now_ms());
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
        matches!(m, "claudeSelect" | "claudeRemove" | "claudeShow" | "claudeHoles" | "claudeHide" | "claudeHome" | "claudeReload" | "claudeGetState"
            | "claudeSetAuto" | "claudeArm" | "claudeDisarm" | "claudeSendNow" | "claudeAttachRepo" | "claudeAttachRepoMode")
            || Self::is_task_method(m)
    }

    fn is_task_method(m: &str) -> bool {
        matches!(m, "claudeSendTask" | "claudeSendTaskImages" | "claudeSendTaskPlain" | "claudeSendTaskNow" | "claudeTaskResults" | "claudeTaskStops" | "claudeQueueTask" | "claudeQueueTaskResume" | "claudeQueueState" | "claudeQueueCancel" | "claudeQueueRelease" | "claudeRestGet" | "claudeRestSet" | "scheduledSendSet" | "scheduledSendCancel" | "scheduledSendArmed" | "scheduledSendTake"
            | "claudeQueueTaskMode" | "claudeTaskFileBegin" | "claudeTaskFileAppend" | "claudeTaskFileFinish" | "claudeTaskFileCancel" | "claudeTaskCommits"
            | "autoCommitGet" | "autoCommitSave" | "autoCommitFixitGet" | "autoCommitFixitSave" | "autoCommitSetToken"
            | "commitFixZip" | "commitFixZipState" | "commitFixitZip" | "commitFixitZipState" | "claudeRuns"
            | "claudeNetOnline" | "claudeHelloAll" | "claudeHelloState" | "claudeHelloSchedGet" | "claudeHelloSchedSet")
    }

    /// Отправка задач, очередь, расписания.
    fn handle_task(&self, method: &str, args: &[Value]) -> Result<Value, String> {
        let s = |i: usize| args.get(i).and_then(Value::as_str).unwrap_or("");
        let b = |i: usize| args.get(i).and_then(Value::as_bool).unwrap_or(false);
        let now = now_ms();
        let tab = if s(0).is_empty() { MAIN_ID } else { s(0) };
        let task = |plain, resume| Task { tab, req: s(1), text: s(2), images: s(3), plain, resume, fixit: false };
        // коммит из «Загрузок» берёт замок сам, поэтому раньше общего
        match method {
            "claudeNetOnline" => return Ok(json!(claude_hub::net_online_cached())),
            "commitFixZip" | "commitFixitZip" => return Ok(json!(claude_hub::commit_from_downloads(&self.hub, method == "commitFixitZip"))),
            "commitFixZipState" | "commitFixitZipState" => return Ok(json!(claude_hub::commit_state(&self.hub, method == "commitFixitZipState"))),
            _ => {}
        }
        let mut preps = Vec::new();
        let mut h = claude_hub::lock(&self.hub);
        let out = match method {
            "claudeSendTask" | "claudeSendTaskImages" | "claudeSendTaskPlain" => {
                let (ok, p) = h.send_now(task(method == "claudeSendTaskPlain", false), now);
                preps = p;
                json!(ok)
            }
            "claudeSendTaskNow" => {
                let mut t = task(s(4) == "plain", b(5));
                t.fixit = s(4) == "fixit";
                let (ok, p) = h.send_now(t, now);
                preps = p;
                json!(ok)
            }
            "claudeQueueTaskMode" => {
                let mut t = task(s(4) == "plain", b(5));
                t.fixit = s(4) == "fixit";
                let (st, p) = h.submit(t, now);
                preps = p;
                json!(st)
            }
            "claudeTaskFileBegin" => json!(crate::claude_files::begin(&h.work_dir())),
            "claudeTaskFileAppend" => json!(crate::claude_files::append(&h.work_dir(), s(0), s(1))),
            "claudeTaskFileFinish" => json!(crate::claude_files::finish(&h.work_dir(), s(0))),
            "claudeTaskFileCancel" => {
                crate::claude_files::cancel(&h.work_dir(), s(0));
                Value::Null
            }
            "claudeTaskCommits" => json!(h.take_commits()),
            "claudeRuns" => json!(h.runs.to_json()),
            "claudeHelloAll" => {
                let (answer, p) = h.hello_all(s(0), claude_hub::net_online_cached(), now);
                preps = p;
                json!(answer)
            }
            "claudeHelloState" => json!(h.hello_state(now)),
            "claudeHelloSchedGet" => json!(h.hello.schedule_json(&chrono::Local, now)),
            "claudeHelloSchedSet" => json!(h.hello.set_schedule(s(0), now)),
            "autoCommitGet" | "autoCommitFixitGet" => {
                let token = h.has_token;
                json!(h.ac.state_json(method == "autoCommitFixitGet", token))
            }
            "autoCommitSave" | "autoCommitFixitSave" => json!(h.save_project(method == "autoCommitFixitSave", s(0), s(1), s(2), b(3))),
            "autoCommitSetToken" => json!(h.set_token(s(0))),
            "claudeQueueTask" | "claudeQueueTaskResume" => {
                let resume = method == "claudeQueueTaskResume";
                let (st, p) = h.submit(task(!resume && b(4), resume), now);
                preps = p;
                json!(st)
            }
            "claudeTaskResults" => json!(h.take_results()),
            "claudeTaskStops" => json!(h.take_stops()),
            "claudeQueueState" => json!(h.queue.state_json()),
            "claudeQueueCancel" => json!(h.cancel(s(0))),
            "claudeQueueRelease" => {
                let n = h.release(s(0), now);
                preps = h.pump(now);
                json!(n)
            }
            "claudeRestGet" => json!(h.rest_json(now)),
            "claudeRestSet" => {
                let ok = h.set_rest(s(0));
                preps = h.pump(now);
                json!(ok)
            }
            "scheduledSendSet" => json!(h.sched_set(s(0), now)),
            "scheduledSendCancel" => json!(h.sched_cancel(s(0))),
            "scheduledSendArmed" => json!(h.sched_armed()),
            "scheduledSendTake" => json!(h.sched_take()),
            other => return Err(format!("метод не поддерживается: {other}")),
        };
        h.save();
        drop(h);
        claude_hub::dispatch(&self.hub, preps);
        Ok(out)
    }



    /// Как у Android: claudeGetState отдаёт JSON строкой, claudeSelect — true/false, остальные ничего не возвращают.
    pub fn state_json(&self) -> String {
        let s = self.state.lock().unwrap_or_else(|e| e.into_inner());
        let a = s.auto.get(&s.cur).cloned().unwrap_or_default();
        let status = s.status.get(&s.cur).cloned().unwrap_or_else(|| json!({}));
        json!({ "created": s.created.contains(&s.cur), "shown": s.shown, "auto": a.enabled, "text": a.text, "status": status, "warn": s.warn.get(&s.cur) }).to_string()
    }

    pub fn handle_sync(&self, method: &str, args: &[Value]) -> Result<Value, String> {
        if Self::is_task_method(method) {
            return self.handle_task(method, args);
        }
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
                {
                    let mut h = claude_hub::lock(&self.hub);
                    h.add_tab(&id);
                    h.save();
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
                        s.warn.remove(&id);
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
                    {
                        let mut h = claude_hub::lock(&self.hub);
                        h.forget_tab(&id);
                        h.save();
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
            "claudeHoles" => {
                let spec = args.first().and_then(Value::as_str).unwrap_or("");
                let k = args.get(1).and_then(Value::as_f64).unwrap_or(1.0);
                (self.send)(Cmd::Holes(holes::parse(spec, k)));
                Ok(Value::Bool(true))
            }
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
            "claudeAttachRepo" | "claudeAttachRepoMode" => {
                let fixit = args.first().and_then(Value::as_str) == Some("fixit");
                (self.send)(Cmd::Attach(fixit));
                Ok(Value::Bool(true))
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
  // Только то, что умеет оболочка на этом шаге. Методы, которых здесь нет (claudeTaskFile*, fixit.zip, ...), claudetab.js проверяет
  // через typeof и сам отключает.
  window.LifeTrackerWinClaude = {
    platform: "windows",
    claudeTabsSupported: function () { return true; },
    claudeSelect: function (id) { return !!call("claudeSelect", [id]); },
    claudeRemove: function (id) { call("claudeRemove", [id]); },
    claudeShow: function (l, t, w, h) { var k = window.devicePixelRatio || 1; call("claudeShow", [l * k, t * k, w * k, h * k]); },
    claudeHoles: function (spec) { return !!call("claudeHoles", [String(spec || ""), window.devicePixelRatio || 1]); },
    claudeHide: function () { call("claudeHide", []); },
    claudeHome: function () { call("claudeHome", []); },
    claudeReload: function () { call("claudeReload", []); },
    claudeSetAuto: function (on, text) { call("claudeSetAuto", [!!on, String(text || "")]); },
    claudeArm: function (m) { call("claudeArm", [Number(m) || 300]); },
    claudeDisarm: function () { call("claudeDisarm", []); },
    claudeSendNow: function () { call("claudeSendNow", []); },
    claudeAttachRepo: function () { return !!call("claudeAttachRepo", []); },
    claudeAttachRepoMode: function (mode) { return !!call("claudeAttachRepoMode", [String(mode || "fix")]); },
    claudeNetOnline: function () { return !!call("claudeNetOnline", []); },
    claudeHelloAll: function (skip) { return String(call("claudeHelloAll", [String(skip || "[]")])); },
    claudeHelloState: function () { return String(call("claudeHelloState", [])); },
    claudeHelloSchedGet: function () { return String(call("claudeHelloSchedGet", [])); },
    claudeHelloSchedSet: function (j) { return !!call("claudeHelloSchedSet", [String(j || "")]); },
    claudeSendTask: function (t, r, x) { return !!call("claudeSendTask", [t, r, x]); },
    claudeSendTaskImages: function (t, r, x, im) { return !!call("claudeSendTaskImages", [t, r, x, im]); },
    claudeSendTaskPlain: function (t, r, x, im) { return !!call("claudeSendTaskPlain", [t, r, x, im]); },
    claudeSendTaskNow: function (t, r, x, im, mode, resume) { return !!call("claudeSendTaskNow", [t, r, x, im, mode, !!resume]); },
    claudeTaskResults: function () { return String(call("claudeTaskResults", [])); },
    claudeTaskStops: function () { return String(call("claudeTaskStops", [])); },
    claudeQueueTask: function (t, r, x, im, plain) { return String(call("claudeQueueTask", [t, r, x, im, !!plain])); },
    claudeQueueTaskResume: function (t, r, x, im) { return String(call("claudeQueueTaskResume", [t, r, x, im])); },
    claudeQueueState: function () { return String(call("claudeQueueState", [])); },
    claudeQueueCancel: function (r) { return !!call("claudeQueueCancel", [r]); },
    claudeQueueRelease: function (mode) { return Number(call("claudeQueueRelease", [mode])) || 0; },
    claudeRestGet: function () { return String(call("claudeRestGet", [])); },
    claudeRestSet: function (j) { return !!call("claudeRestSet", [j]); },
    scheduledSendSet: function (j) { return !!call("scheduledSendSet", [j]); },
    scheduledSendCancel: function (id) { return !!call("scheduledSendCancel", [id]); },
    scheduledSendArmed: function () { return String(call("scheduledSendArmed", [])); },
    scheduledSendTake: function () { return String(call("scheduledSendTake", [])); },
    claudeQueueTaskMode: function (t, r, x, im, mode, resume) { return String(call("claudeQueueTaskMode", [t, r, x, im, mode, !!resume])); },
    claudeTaskFileBegin: function () { return String(call("claudeTaskFileBegin", [])); },
    claudeTaskFileAppend: function (r, d) { return !!call("claudeTaskFileAppend", [r, d]); },
    claudeTaskFileFinish: function (r) { return String(call("claudeTaskFileFinish", [r])); },
    claudeTaskFileCancel: function (r) { call("claudeTaskFileCancel", [r]); },
    claudeTaskCommits: function () { return String(call("claudeTaskCommits", [])); },
    commitFixZip: function () { return !!call("commitFixZip", []); },
    commitFixZipState: function () { return String(call("commitFixZipState", [])); },
    commitFixitZip: function () { return !!call("commitFixitZip", []); },
    commitFixitZipState: function () { return String(call("commitFixitZipState", [])); },
    claudeRuns: function () { return String(call("claudeRuns", [])); },
    autoCommitGet: function () { return String(call("autoCommitGet", [])); },
    autoCommitSave: function (o, r, b, on) { return !!call("autoCommitSave", [o, r, b, !!on]); },
    autoCommitFixitGet: function () { return String(call("autoCommitFixitGet", [])); },
    autoCommitFixitSave: function (o, r, b, on) { return !!call("autoCommitFixitSave", [o, r, b, !!on]); },
    autoCommitSetToken: function (t) { return !!call("autoCommitSetToken", [String(t || "")]); },
    claudeGetState: function () { try { var r = call("claudeGetState", []); return r == null ? "{}" : String(r); } catch (e) { return "{}"; } }
  };
})();
"#;

pub fn init_script(token: &str) -> String {
    CLAUDE_SCRIPT.replace("__LT_TOKEN__", token)
}

fn to_wry(r: Rect) -> wry::Rect {
    wry::Rect {
        position: wry::dpi::PhysicalPosition::new(r.x, r.y).into(),
        size: wry::dpi::PhysicalSize::new(r.w, r.h).into(),
    }
}

/// Одна вкладка. Порядок полей важен: сначала закрывается WebView2, потом её WebContext.
struct Tab {
    view: WebView,
    /// Идущая отправка задачи и следующие за ней.
    job: Option<(Job, Progress)>,
    waiting: VecDeque<Job>,
    /// Последний ответ страницы на PROBE_JS.
    probe: Arc<Mutex<Option<Value>>>,
    /// Ответила ли страница с прошлой проверки и на каком она сайте.
    alive: Arc<AtomicBool>,
    host: Arc<Mutex<String>>,
    _context: WebContext,
}

/// Идущее прикрепление архива к открытому диалогу.
struct Attaching {
    tab: String,
    fixit: bool,
    /// Скачанный архив (кладёт поток загрузки).
    zip: Arc<Mutex<Option<Result<Vec<u8>, String>>>>,
    /// Последний ответ страницы на ATTACH_PROBE_JS.
    probe: Arc<Mutex<Option<Value>>>,
    /// Архив передан странице; ждать итог до этого времени.
    deadline: Option<i64>,
}

/// Дочерние WebView2 с claude.ai. Живут в потоке окна (WebView не Send), команды получают из цикла событий.
pub struct Panel {
    state: Arc<Mutex<State>>,
    hub: Arc<Mutex<Hub>>,
    base: PathBuf,
    tabs: HashMap<String, Tab>,
    cur: String,
    last: Option<Rect>,
    holes: Vec<Hole>,
    hidden: bool,
    /// Вкладки с автоотправкой и с незаконченной работой уже подняты после запуска.
    restored: bool,
    health: HashMap<String, Health>,
    /// Вкладки, которые перестали пересоздавать.
    dead: HashSet<String>,
    offline: Arc<AtomicBool>,
    net_checked: i64,
    /// Выбранная вкладка убрана за край, чтобы было видно предупреждение о сети.
    blocked: bool,
    attach: Option<Attaching>,
    menu: Option<SiteMenu>,
}

/// Круговое меню: начало сообщения, скрипт страницы и передача сообщения (вкладка, тело) в цикл окна.
pub type SiteMenu = (String, String, Arc<dyn Fn(String, String) + Send + Sync>);

/// Открылась ли настоящая страница (а не пустая и не страница ошибки браузера).
fn page_loaded(host: &str) -> bool {
    !host.is_empty() && host != "chromewebdata"
}

fn chat_url(path: Option<&str>) -> String {
    match path.filter(|p| p.starts_with("/chat/")) {
        Some(p) => format!("https://claude.ai{p}"),
        None => CLAUDE_URL.to_string(),
    }
}

impl Panel {
    /// Cookie вкладки для адреса (своё скачивание в downloads.rs). Только из потока окна.
    pub fn cookies(&self, id: &str, url: &str) -> String {
        let Some(t) = self.tabs.get(id) else { return String::new() };
        t.view.cookies_for_url(url).map(|l| l.iter().map(|c| format!("{}={}", c.name(), c.value())).collect::<Vec<_>>().join("; ")).unwrap_or_default()
    }

    pub fn new(state: Arc<Mutex<State>>, hub: Arc<Mutex<Hub>>, base: PathBuf) -> Panel {
        purge_marked(&base);
        Panel { state, hub, base, tabs: HashMap::new(), cur: MAIN_ID.to_string(), last: None, holes: Vec::new(), hidden: true, restored: false,
            health: HashMap::new(), dead: HashSet::new(), offline: Arc::default(), net_checked: 0, blocked: false, attach: None, menu: None }
    }

    pub fn set_menu(&mut self, menu: SiteMenu) {
        self.menu = Some(menu);
    }

    /// Левый верхний угол вкладки Claude в окне приложения (физические пиксели), если она сейчас на экране.
    pub fn shown_origin(&self) -> Option<(f64, f64)> {
        self.last.filter(|_| !self.hidden).map(|r| (r.x, r.y))
    }

    /// Выполнить скрипт во вкладке Claude, если она сейчас на экране.
    pub fn eval_shown(&self, code: &str) {
        if !self.hidden {
            self.eval(&self.cur, code);
        }
    }

    /// «Далее» в чат агента: кнопка-круг на капсуле острова.
    pub fn agent_next(&self, tab: &str) {
        let Some(t) = self.tabs.get(tab) else { return };
        let (hub, tab) = (Arc::clone(&self.hub), tab.to_string());
        let _ = t.view.evaluate_script_with_callback("(window.__ltAgent?window.__ltAgent.next():false)", move |raw| {
            if raw.trim() == "true" {
                claude_hub::lock(&hub).runs.resume_tab(&tab, now_ms());
            }
        });
    }

    pub fn apply(&mut self, window: &tao::window::Window, cmd: Cmd) {
        match cmd {
            Cmd::Show(r) => self.show(window, r),
            Cmd::Holes(h) => {
                self.holes = h;
                self.cut(window);
            }
            Cmd::Hide => self.hide(),
            Cmd::Home => {
                if let Some(t) = self.tabs.get(&self.cur) {
                    let _ = t.view.load_url(CLAUDE_URL);
                }
            }
            Cmd::Reload => {
                self.dead.remove(&self.cur);
                self.health.remove(&self.cur);
                if let Some(t) = self.tabs.get(&self.cur) {
                    let _ = t.view.load_url(&chat_url(claude_hub::lock(&self.hub).paths.get(&self.cur).map(String::as_str)));
                } else if let (false, Some(r)) = (self.hidden, self.last) {
                    self.show(window, r);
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
            Cmd::Attach(fixit) => self.attach_start(fixit),
            Cmd::Tick => self.tick(window),
        }
    }

    fn toast(&self, _id: &str, text: &str) {
        if let Some(page) = PAGE.get() {
            page(claude_task::toast_js(text));
        }
    }

    /// Скачать репозиторий и прикрепить архив в открытый диалог выбранной вкладки; сообщение не отправляется.
    fn attach_start(&mut self, fixit: bool) {
        let id = self.cur.clone();
        let Some(t) = self.tabs.get(&id) else { return };
        if self.attach.is_some() {
            self.toast(&id, "Архив уже прикрепляется");
            return;
        }
        if t.job.is_some() || !t.waiting.is_empty() {
            self.toast(&id, "Сейчас идёт отправка задачи — подождите");
            return;
        }
        let dir = claude_hub::lock(&self.hub).work_dir();
        if fixit && crate::autocommit::Settings::load(&dir).fixit_url().is_none() {
            self.toast(&id, "В блоке «Автокоммит fixit.zip (swipeglide)» не заданы owner и repo");
            return;
        }
        self.toast(&id, "Скачиваю репозиторий с GitHub…");
        let zip: Arc<Mutex<Option<Result<Vec<u8>, String>>>> = Arc::default();
        let slot = Arc::clone(&zip);
        let req = format!("attach{}", now_ms());
        std::thread::spawn(move || {
            let result = claude_task::repo_archive(&dir, &req, fixit);
            *slot.lock().unwrap_or_else(|e| e.into_inner()) = Some(result);
        });
        self.attach = Some(Attaching { tab: id, fixit, zip, probe: Arc::default(), deadline: None });
    }

    fn attach_tick(&mut self, now: i64) {
        let Some(mut a) = self.attach.take() else { return };
        let Some(t) = self.tabs.get(&a.tab) else { return }; // вкладку закрыли
        let ready = a.zip.lock().unwrap_or_else(|e| e.into_inner()).take();
        match ready {
            Some(Ok(bytes)) => {
                self.toast(&a.tab, "Прикрепляю архив к диалогу…");
                for js in claude_task::attach_scripts(&bytes, a.fixit) {
                    let _ = t.view.evaluate_script(&js);
                }
                a.deadline = Some(now + 180_000);
            }
            Some(Err(e)) => {
                self.toast(&a.tab, &format!("Не прикрепил архив: {e}"));
                return;
            }
            None => {}
        }
        if let Some(deadline) = a.deadline {
            let answer = a.probe.lock().unwrap_or_else(|e| e.into_inner()).take();
            if let Some(v) = answer {
                match v["state"].as_str() {
                    Some("done") => {
                        self.toast(&a.tab, "Репозиторий прикреплён к диалогу");
                        return;
                    }
                    Some("error") => {
                        self.toast(&a.tab, &format!("Не прикрепил архив: {}", v["msg"].as_str().unwrap_or("ошибка")));
                        return;
                    }
                    _ if v.is_null() => {
                        self.toast(&a.tab, "Не прикрепил архив: страница сменилась до конца прикрепления");
                        return;
                    }
                    _ => {}
                }
            }
            if now > deadline {
                self.toast(&a.tab, "Не прикрепил архив: время ожидания вышло");
                return;
            }
            let slot = Arc::clone(&a.probe);
            let _ = t.view.evaluate_script_with_callback(claude_task::ATTACH_PROBE_JS, move |raw| {
                *slot.lock().unwrap_or_else(|e| e.into_inner()) = serde_json::from_str(&raw).ok();
            });
        }
        self.attach = Some(a);
    }

    fn auto(&self, id: &str) -> Auto {
        self.state.lock().unwrap_or_else(|e| e.into_inner()).auto.get(id).cloned().unwrap_or_default()
    }

    pub(crate) fn eval(&self, id: &str, js: &str) {
        if let Some(t) = self.tabs.get(id) {
            let _ = t.view.evaluate_script(js);
        }
    }

    /// Создать вкладку за краем окна, если её ещё нет.
    fn ensure(&mut self, window: &tao::window::Window, id: &str) {
        self.open_at(window, id, CLAUDE_URL);
    }

    fn open_at(&mut self, window: &tao::window::Window, id: &str, url: &str) {
        if self.tabs.contains_key(id) || self.dead.contains(id) {
            return;
        }
        let rect = self.last.map(Rect::offscreen).unwrap_or(BACK_RECT);
        match self.create(window, id, rect, false, url) {
            Ok(t) => self.add(id.to_string(), t),
            Err(e) => self.set_warn(id, Some(&e)),
        }
    }

    fn set_warn(&self, id: &str, text: Option<&str>) {
        let mut s = self.state.lock().unwrap_or_else(|e| e.into_inner());
        match text {
            Some(t) => s.warn.insert(id.to_string(), t.to_string()),
            None => s.warn.remove(id),
        };
    }

    /// Спросить каждую вкладку, жива ли она; молчащую пересоздать.
    fn watch(&mut self, window: &tao::window::Window, now: i64) {
        let mut sick = Vec::new();
        for (id, t) in &self.tabs {
            match self.health.entry(id.clone()).or_default().check(t.alive.swap(false, Ordering::SeqCst), now) {
                Verdict::Fine => {}
                v => sick.push((id.clone(), v)),
            }
            let (alive, host) = (Arc::clone(&t.alive), Arc::clone(&t.host));
            // упавшая страница не отвечает вовсе или отвечает null
            let _ = t.view.evaluate_script_with_callback("location.hostname", move |raw| {
                if let Ok(h) = serde_json::from_str::<String>(&raw) {
                    *host.lock().unwrap_or_else(|e| e.into_inner()) = h;
                    alive.store(true, Ordering::SeqCst);
                }
            });
        }
        for (id, v) in sick {
            self.revive(window, &id, v == Verdict::GiveUp, now);
        }
    }

    /// Пересоздать вкладку на прежнем чате. Неотправленные задачи уходят заново, отправленная повторно не шлётся.
    fn revive(&mut self, window: &tao::window::Window, id: &str, give_up: bool, now: i64) {
        let Some(mut old) = self.tabs.remove(id) else { return };
        let job = old.job.take();
        let waiting = std::mem::take(&mut old.waiting);
        drop(old);
        self.state.lock().unwrap_or_else(|e| e.into_inner()).created.remove(id);
        let mut again = VecDeque::new();
        let path = {
            let mut h = claude_hub::lock(&self.hub);
            let mut path = h.paths.get(id).cloned();
            if let Some((job, progress)) = job {
                if progress.sent_seen || !progress.chat.is_empty() {
                    if !progress.chat.is_empty() {
                        if !job.prep.plain {
                            h.remember_chat(&job.prep.req, id, &progress.chat);
                        }
                        path = Some(progress.chat);
                    }
                    h.finish_send(&job.prep.req, true, "", now);
                } else {
                    again.push_back(job);
                }
            }
            again.extend(waiting);
            if give_up {
                for job in again.drain(..) {
                    h.finish_send(&job.prep.req, false, "страница Claude не отвечает", now);
                }
            }
            h.save();
            path
        };
        if give_up {
            self.dead.insert(id.to_string());
            self.set_warn(id, Some(WARN_CRASH));
            return;
        }
        self.open_at(window, id, &chat_url(path.as_deref()));
        match self.tabs.get_mut(id) {
            Some(t) => t.waiting = again,
            None => {
                let mut h = claude_hub::lock(&self.hub);
                for job in again {
                    h.finish_send(&job.prep.req, false, "не удалось открыть вкладку Claude", now);
                }
                h.save();
                return;
            }
        }
        // show() тут не годится: при прежнем прямоугольнике она ничего не двигает, а новая вкладка создана за краем
        if id == self.cur && !self.hidden && !self.blocked {
            if let (Some(t), Some(r)) = (self.tabs.get(id), self.last) {
                let _ = t.view.set_bounds(to_wry(r));
                self.set_shown(true);
                self.cut(window);
            }
        }
    }

    /// Нет сети, а страница на экране так и не загрузилась: вместо страницы ошибки браузера показать предупреждение.
    fn watch_network(&mut self, window: &tao::window::Window, now: i64) {
        let Some(t) = self.tabs.get(&self.cur) else { return };
        let loaded = page_loaded(&t.host.lock().unwrap_or_else(|e| e.into_inner()));
        if !loaded && !self.hidden && now - self.net_checked >= NET_CHECK_MS {
            self.net_checked = now;
            let offline = Arc::clone(&self.offline);
            std::thread::spawn(move || offline.store(!claude_hub::reachable("claude.ai"), Ordering::SeqCst));
        }
        let block = !loaded && !self.hidden && self.offline.load(Ordering::SeqCst);
        if block == self.blocked {
            return;
        }
        self.blocked = block;
        if let Some(r) = self.last.filter(|_| !self.hidden) {
            let _ = t.view.set_bounds(to_wry(if block { r.offscreen() } else { r }));
            self.set_shown(!block);
        }
        if !block && !loaded && !self.hidden {
            let _ = t.view.load_url(&chat_url(claude_hub::lock(&self.hub).paths.get(&self.cur).map(String::as_str)));
        }
        let cur = self.cur.clone();
        self.set_warn(&cur, block.then_some(WARN_OFFLINE));
        self.cut(window);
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
            // незаконченная работа — на том же чате, чтобы готовый fix.zip скачался и закоммитился
            let unfinished = claude_hub::lock(&self.hub).unfinished();
            for (id, path) in unfinished {
                self.open_at(window, &id, &chat_url(path.as_deref()));
            }
            for id in on {
                self.ensure(window, &id);
            }
        }
        let now = now_ms();
        self.watch(window, now);
        self.watch_network(window, now);
        {
            let h = claude_hub::lock(&self.hub);
            keep_awake(h.runs.working() || h.hello.sending(now));
        }
        self.attach_tick(now);
        let (preps, ready) = {
            let mut h = claude_hub::lock(&self.hub);
            let preps = h.tick(now);
            h.save();
            (preps, std::mem::take(&mut h.outbox))
        };
        claude_hub::dispatch(&self.hub, preps);
        for job in ready {
            let id = job.prep.tab.clone();
            self.ensure(window, &id);
            match self.tabs.get_mut(&id) {
                Some(t) => t.waiting.push_back(job),
                None => claude_hub::lock(&self.hub).finish_send(&job.prep.req, false, "не удалось открыть вкладку Claude", now),
            }
        }
        let ids: Vec<String> = self.tabs.keys().cloned().collect();
        for id in ids {
            self.drive(&id, now);
        }
    }

    /// Один шаг вкладки: идущая отправка, иначе — статус автоотправки и состояние агента.
    fn drive(&mut self, id: &str, now: i64) {
        let cfg = cfg_js(&self.auto(id));
        // пока в диалог кладётся архив, страницу не уводим на новую задачу
        let attaching = self.attach.as_ref().is_some_and(|a| a.tab == id);
        let Some(t) = self.tabs.get_mut(id) else { return };
        if t.job.is_none() && !attaching {
            if let Some(job) = t.waiting.pop_front() {
                load_for(&t.view, &job);
                *t.probe.lock().unwrap_or_else(|e| e.into_inner()) = None;
                t.job = Some((job, Progress::new(now)));
            }
        }
        if let Some((job, progress)) = &mut t.job {
            let answer = t.probe.lock().unwrap_or_else(|e| e.into_inner()).take();
            let resume = job.prep.resume_path.as_deref();
            match claude_task::step(progress, answer.as_ref(), &job.prep.req, resume, now) {
                Next::Wait => {}
                Next::Reload => load_for(&t.view, job),
                Next::Upload => {
                    for js in claude_task::upload_scripts(job, &format!("{}-{now}", job.prep.req)) {
                        let _ = t.view.evaluate_script(&js);
                    }
                }
                Next::Finish(ok, msg) => {
                    if !ok && !progress.sent_seen {
                        // сообщение не ушло: проверка сети в стороне от потока окна, без сети задача остаётся в очереди
                        let (hub, req) = (Arc::clone(&self.hub), job.prep.req.clone());
                        std::thread::spawn(move || {
                            let offline = !claude_hub::online();
                            let mut h = claude_hub::lock(&hub);
                            h.fail_send(&req, &msg, offline, now_ms());
                            h.save();
                        });
                        t.job = None;
                        return;
                    }
                    let mut h = claude_hub::lock(&self.hub);
                    if ok && job.prep.plain {
                        h.remember_plain(&progress.chat);
                    }
                    if ok && !job.prep.plain {
                        let chat = job.prep.resume_path.clone().unwrap_or_else(|| progress.chat.clone());
                        h.remember_chat(&job.prep.req, id, &chat);
                    }
                    h.finish_send(&job.prep.req, ok, &msg, now);
                    h.save();
                    drop(h);
                    t.job = None;
                    return;
                }
            }
            let slot = Arc::clone(&t.probe);
            let _ = t.view.evaluate_script_with_callback(claude_task::PROBE_JS, move |raw| {
                *slot.lock().unwrap_or_else(|e| e.into_inner()) = serde_json::from_str(&raw).ok();
            });
            return;
        }
        let (fix_cfg, renew) = {
            let mut h = claude_hub::lock(&self.hub);
            let in_chat = h.paths.get(id).is_some_and(|p| p.starts_with("/chat/"));
            let kind = h.kinds.get(id).cloned().unwrap_or_default();
            let renew = h.runs.renew_due(id, &kind, in_chat, now);
            (h.fix_cfg_js(id), renew)
        };
        let cfg = format!("{cfg}{fix_cfg}");
        match renew {
            Renew::Reload => {
                let _ = t.view.evaluate_script("location.reload();");
            }
            // итог виден по началу ответа: запуск оживёт в page_state
            Renew::Send => {
                let _ = t.view.evaluate_script(&format!("{cfg}window.__ltAuto&&window.__ltAuto.sendNow();"));
            }
            Renew::No => {}
        }
        if claude_hub::lock(&self.hub).runs.auto_next_due(id, now) {
            let js = format!("{cfg}(window.__ltAgent?window.__ltAgent.next():false)");
            let (hub, tab) = (Arc::clone(&self.hub), id.to_string());
            let _ = t.view.evaluate_script_with_callback(&js, move |raw| {
                if raw.trim() == "true" {
                    claude_hub::lock(&hub).runs.resume_tab(&tab, now_ms());
                }
            });
        }
        let js = format!(
            "{cfg}(function(){{var a=window.__ltAuto,g=window.__ltAgent,f=window.__ltFix;if(a)a.kick();if(g&&g.kick)g.kick();if(f&&f.kick)f.kick();return {{a:a?a.status():null,g:g?g.status():null,f:f?f.status():null,p:location.pathname}};}})()"
        );
        let (state, hub, tab) = (Arc::clone(&self.state), Arc::clone(&self.hub), id.to_string());
        let _ = t.view.evaluate_script_with_callback(&js, move |raw| {
            let Ok(v) = serde_json::from_str::<Value>(&raw) else { return };
            if v["a"].is_object() {
                state.lock().unwrap_or_else(|e| e.into_inner()).status.insert(tab.clone(), v["a"].clone());
            }
            {
                let mut h = claude_hub::lock(&hub);
                if let Some(p) = v["p"].as_str() {
                    h.paths.insert(tab.clone(), p.to_string());
                }
                let (seq, err) = (v["f"]["seq"].as_i64().unwrap_or(0), v["f"]["error"].as_str().unwrap_or(""));
                if !err.is_empty() && h.fix_seq.insert(tab.clone(), seq) != Some(seq) {
                    let fixit = h.runs.awaiting_fix(&tab).unwrap_or(false);
                    h.record(fixit, "error", err);
                }
            }
            let g = &v["g"];
            if g.is_object() {
                let mut h = claude_hub::lock(&hub);
                let reset = g["resetAt"].as_f64().unwrap_or(0.0) as i64;
                h.kinds.insert(tab.clone(), g["kind"].as_str().unwrap_or("").to_string());
                h.page_state(&tab, g["kind"].as_str().unwrap_or(""), g["gen"].as_bool().unwrap_or(false), reset, now_ms());
            }
        });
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
            let _ = t.view.set_background_color(crate::bridge::page_background()); // тему могли сменить
            let _ = t.view.set_bounds(to_wry(if self.blocked { r.offscreen() } else { r }));
        } else {
            let id = self.cur.clone();
            if self.dead.contains(&id) {
                return;
            }
            let url = chat_url(claude_hub::lock(&self.hub).paths.get(&id).map(String::as_str));
            match self.create(window, &id, r, true, &url) {
                Ok(t) => {
                    self.set_warn(&id, None);
                    self.add(id, t);
                }
                Err(e) => {
                    // нет WebView2 Runtime или профиль занят: «⟳» пробует ещё раз
                    self.set_warn(&id, Some(&e));
                    self.set_shown(false);
                    return;
                }
            }
        }
        self.set_shown(!self.blocked);
        self.cut(window);
    }

    /// Вырезать окна в той вкладке, что сейчас на экране.
    fn cut(&self, window: &tao::window::Window) {
        if let Some(r) = self.last.filter(|_| !self.hidden && !self.blocked && self.tabs.contains_key(&self.cur)) {
            holes::apply(window, r, &self.holes);
        }
    }

    fn hide(&mut self) {
        self.hidden = true;
        if self.blocked {
            self.blocked = false;
            self.set_warn(&self.cur, None);
        }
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
        if let Some(mut t) = self.tabs.remove(id) {
            let mut h = claude_hub::lock(&self.hub);
            for job in t.job.take().map(|j| j.0).into_iter().chain(std::mem::take(&mut t.waiting)) {
                h.finish_send(&job.prep.req, false, "вкладка закрыта", now_ms());
            }
        }
        self.health.remove(id);
        self.dead.remove(id);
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

    fn create(&self, window: &tao::window::Window, id: &str, r: Rect, focused: bool, url: &str) -> Result<Tab, String> {
        let profile = profile_dir(&self.base, id).ok_or("Негодный id вкладки.")?;
        let _ = std::fs::create_dir_all(&profile);
        let mut context = WebContext::new(Some(profile));
        // Скачивания fix.zip / fixit.zip уходят в claude/dl и коммитятся; остальные файлы — в downloads.rs.
        let pending: Arc<Mutex<HashMap<String, (PathBuf, bool)>>> = Arc::default();
        let (started, completed) = (Arc::clone(&pending), pending);
        let (hub1, hub2) = (Arc::clone(&self.hub), Arc::clone(&self.hub));
        let (tab1, tab2) = (id.to_string(), id.to_string());
        let source = format!("claude:{id}");
        let mut builder = WebViewBuilder::with_web_context(&mut context);
        if let Some((prefix, script, send)) = self.menu.clone() {
            let tab = id.to_string();
            builder = builder
                .with_clipboard(true)
                .with_initialization_script(&script)
                .with_ipc_handler(move |req: wry::http::Request<String>| {
                    if let Some(msg) = req.body().strip_prefix(prefix.as_str()).filter(|m| m.len() <= crate::sitemenu::MAX_MESSAGE) {
                        send(tab.clone(), msg.to_string());
                    }
                });
        }
        let view = builder
            .with_bounds(to_wry(r))
            // F12 в дочерней панели: нужна для разбора вёрстки claude.ai, если автоотправка перестанет работать.
            .with_devtools(true)
            .with_focused(focused)
            // Щипок тачпада и Ctrl+колесо масштабируют страницу (как на «Столе»): без этого wry выключает масштаб WebView2.
            .with_hotkeys_zoom(true)
            .with_initialization_script(&auto_init_script())
            .with_initialization_script(crate::usertabs::PULL_SCRIPT)
            .with_initialization_script(holes::NO_SCROLLBAR_SCRIPT)
            .with_initialization_script(holes::FILL_BACKGROUND_SCRIPT)
            .with_background_color(crate::bridge::page_background())
            .with_navigation_handler(|url: String| is_allowed_navigation(&url))
            .with_download_started_handler(move |url: String, path: &mut PathBuf| {
                let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
                if let Some(fixit) = crate::autocommit::zip_kind(&name) {
                    let mut h = claude_hub::lock(&hub1);
                    if h.commit_wanted(&tab1, fixit) {
                        let dir = h.work_dir().join("dl");
                        let _ = std::fs::create_dir_all(&dir);
                        *path = dir.join(format!("{}-{name}", now_ms()));
                        started.lock().unwrap_or_else(|e| e.into_inner()).insert(url, (path.clone(), fixit));
                        return true;
                    }
                }
                crate::downloads::on_started(&source, url, path)
            })
            .with_download_completed_handler(move |url: String, _path: Option<PathBuf>, success: bool| {
                let found = completed.lock().unwrap_or_else(|e| e.into_inner()).remove(&url);
                if let Some((file, fixit)) = found {
                    claude_hub::commit_download(&hub2, &tab2, file, fixit, success);
                } else {
                    crate::downloads::on_completed(&url, success);
                }
            })
            .with_url(url)
            .build_as_child(window)
            .map_err(|e| format!("Не удалось открыть вкладку Claude: {e}. Проверьте, что установлен Microsoft Edge WebView2 Runtime, и нажмите «⟳»."))?;
        crate::traffic::watch(&view, "Claude");
        Ok(Tab { view, job: None, waiting: VecDeque::new(), probe: Arc::new(Mutex::new(None)), alive: Arc::default(), host: Arc::default(), _context: context })
    }
}

/// Не давать компьютеру засыпать, пока агент работает (зовётся только из потока окна).
#[cfg(windows)]
fn keep_awake(on: bool) {
    #[link(name = "kernel32")]
    extern "system" {
        fn SetThreadExecutionState(flags: u32) -> u32;
    }
    const CONTINUOUS: u32 = 0x8000_0000;
    const SYSTEM_REQUIRED: u32 = 0x0000_0001;
    // SAFETY: вызов без указателей, меняет только состояние текущего потока.
    unsafe {
        SetThreadExecutionState(if on { CONTINUOUS | SYSTEM_REQUIRED } else { CONTINUOUS });
    }
}

#[cfg(not(windows))]
fn keep_awake(_: bool) {}

/// Открыть страницу отправки: новый чат или прежний. Старая страница помечается, чтобы не принять её за новую.
fn load_for(view: &WebView, job: &Job) {
    let url = match &job.prep.resume_path {
        Some(path) => format!("https://claude.ai{path}"),
        None => format!("{CLAUDE_URL}new"),
    };
    let _ = view.evaluate_script("window.__ltStale=1;");
    let _ = view.load_url(&url);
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
        b.handle_sync("claudeAttachRepoMode", &[json!("fixit")]).unwrap();
        let got = log.lock().unwrap().clone();
        assert_eq!(got, vec![Cmd::Show(Rect { x: 1.0, y: 2.0, w: 300.0, h: 400.0 }), Cmd::Hide, Cmd::Home, Cmd::Reload, Cmd::Attach(true)]);
    }

    #[test]
    fn bridge_rejects_bad_calls_without_side_effects() {
        let (b, log) = bridge_with_log();
        assert!(b.handle_sync("claudeShow", &[json!("x")]).is_err());
        assert!(b.handle_sync("claudeShow", &[json!(0), json!(0), json!(0), json!(0)]).is_err());
        assert!(b.handle_sync("claudeNoSuchMethod", &[]).is_err());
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
        for m in ["claudeShow", "claudeHoles", "claudeHide", "claudeHome", "claudeReload", "claudeGetState", "claudeAttachRepo", "claudeAttachRepoMode"] {
            assert!(ClaudeBridge::is_sync_method(m), "{m}");
        }
        for m in ["claudeNoSuchMethod", "musicList", "ntGet", "tfList"] {
            assert!(!ClaudeBridge::is_sync_method(m), "{m}");
        }
    }

    #[test]
    fn init_script_has_token_and_only_known_methods() {
        let s = init_script("TOK123");
        assert!(s.contains("\"TOK123\"") && !s.contains("__LT_TOKEN__"));
        for m in ["claudeShow", "claudeHoles", "claudeHide", "claudeHome", "claudeReload", "claudeGetState"] {
            assert!(s.contains(m), "{m}");
        }
        // с версии 1.9 скрипт отдаёт и прикрепление архива к диалогу
        for m in ["claudeAttachRepo:", "claudeAttachRepoMode:"] {
            assert!(s.contains(m), "{m}");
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
