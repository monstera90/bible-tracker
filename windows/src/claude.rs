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

use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use serde_json::{json, Value};
use wry::{WebContext, WebView, WebViewBuilder};

/// Куда ведёт вкладка и кнопка «домик».
pub const CLAUDE_URL: &str = "https://claude.ai/";
/// Первая (пока единственная) вкладка. Те же имена, что у вкладок Android: «main» — первая, остальные — по id от страницы (шаг 2).
pub const MAIN_ID: &str = "main";
/// Подпапка профилей в папке приложения: claude/<id>. Профиль хранит вход в claude.ai (cookie), поэтому на каждую вкладку свой.
pub const PROFILES_DIR: &str = "claude";
/// Куда уезжает скрытая WebView2 (CSS-пиксели): полностью за левым краем окна даже при ширине до MAX_SIDE.
const OFFSCREEN_X: f64 = -32000.0;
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

/// Команды окну: исполняются только в его потоке.
#[derive(Debug, Clone, PartialEq)]
pub enum Cmd {
    Show(Rect),
    Hide,
    Home,
    Reload,
}

/// Что видит страница в claudeGetState. Пишет Panel, читает мост.
#[derive(Debug, Default)]
pub struct State {
    /// Дочерняя WebView2 уже создана (до первого показа её нет: claude.ai не грузится, пока вкладку не открыли).
    pub created: bool,
    /// Сейчас лежит поверх страницы (не сдвинута за край).
    pub shown: bool,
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

    pub fn is_sync_method(m: &str) -> bool {
        matches!(m, "claudeShow" | "claudeHide" | "claudeHome" | "claudeReload" | "claudeGetState")
    }

    /// Как у Android: claudeGetState отдаёт JSON строкой, остальные методы ничего не возвращают.
    /// Поле auto — всегда false: автоотправки на этом шаге нет (страница напишет «Автоотправка выключена»).
    pub fn state_json(&self) -> String {
        let s = self.state.lock().unwrap_or_else(|e| e.into_inner());
        json!({ "created": s.created, "shown": s.shown, "auto": false }).to_string()
    }

    pub fn handle_sync(&self, method: &str, args: &[Value]) -> Result<Value, String> {
        match method {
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
  // Только то, что умеет оболочка на этом шаге. Методы, которых здесь нет (claudeSelect, claudeHoles, claudeQueue*, ...), claudetab.js проверяет
  // через typeof и сам отключает: вкладка одна, claude.ai заканчивается над рядом кнопок, очередей нет.
  window.LifeTrackerWinClaude = {
    platform: "windows",
    claudeShow: function (l, t, w, h) { call("claudeShow", [l, t, w, h]); },
    claudeHide: function () { call("claudeHide", []); },
    claudeHome: function () { call("claudeHome", []); },
    claudeReload: function () { call("claudeReload", []); },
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

/// Дочерняя WebView2 с claude.ai. Живёт в потоке окна (WebView не Send), команды получает из цикла событий.
pub struct Panel {
    state: Arc<Mutex<State>>,
    profile: PathBuf,
    // WebContext держим до конца работы: от него зависит папка данных WebView2.
    context: Option<WebContext>,
    view: Option<WebView>,
    last: Option<Rect>,
    hidden: bool,
}

impl Panel {
    pub fn new(state: Arc<Mutex<State>>, profile: PathBuf) -> Panel {
        Panel { state, profile, context: None, view: None, last: None, hidden: true }
    }

    pub fn apply(&mut self, window: &tao::window::Window, cmd: Cmd) {
        match cmd {
            Cmd::Show(r) => self.show(window, r),
            Cmd::Hide => self.hide(),
            Cmd::Home => {
                if let Some(v) = &self.view {
                    let _ = v.load_url(CLAUDE_URL);
                }
            }
            Cmd::Reload => {
                if let Some(v) = &self.view {
                    let _ = v.evaluate_script("location.reload();");
                }
            }
        }
    }

    fn set_flags(&self, created: Option<bool>, shown: bool) {
        let mut s = self.state.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(c) = created {
            s.created = c;
        }
        s.shown = shown;
    }

    fn show(&mut self, window: &tao::window::Window, r: Rect) {
        if self.view.is_some() && !self.hidden && self.last == Some(r) {
            return; // страница шлёт тот же прямоугольник при каждой перерисовке
        }
        self.last = Some(r);
        self.hidden = false;
        if self.view.is_none() {
            match self.create(window, r) {
                Ok(v) => {
                    self.view = Some(v);
                    self.set_flags(Some(true), true);
                }
                Err(_) => {
                    // Нет WebView2 Runtime или профиль занят: вкладка остаётся пустой, страница покажет «Страница загружается…».
                    self.hidden = true;
                    self.set_flags(None, false);
                }
            }
            return;
        }
        if let Some(v) = &self.view {
            let _ = v.set_bounds(to_wry(r));
        }
        self.set_flags(None, true);
    }

    fn hide(&mut self) {
        self.hidden = true;
        if let (Some(v), Some(r)) = (&self.view, self.last) {
            let _ = v.set_bounds(to_wry(r.offscreen()));
        }
        self.set_flags(None, false);
    }

    fn create(&mut self, window: &tao::window::Window, r: Rect) -> wry::Result<WebView> {
        let _ = std::fs::create_dir_all(&self.profile);
        let profile = self.profile.clone();
        let ctx = self.context.get_or_insert_with(|| WebContext::new(Some(profile)));
        WebViewBuilder::with_web_context(ctx)
            .with_bounds(to_wry(r))
            // F12 в дочерней панели: нужна для разбора вёрстки claude.ai, пока автоотправки нет.
            .with_devtools(true)
            .with_navigation_handler(|url: String| is_allowed_navigation(&url))
            .with_url(CLAUDE_URL)
            .build_as_child(window)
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
            s.created = true;
            s.shown = true;
        }
        let r = b.handle_sync("claudeGetState", &[]).unwrap();
        let v: Value = serde_json::from_str(r.as_str().unwrap()).unwrap();
        assert_eq!((v["created"].clone(), v["shown"].clone()), (json!(true), json!(true)));
    }

    #[test]
    fn sync_method_names() {
        for m in ["claudeShow", "claudeHide", "claudeHome", "claudeReload", "claudeGetState"] {
            assert!(ClaudeBridge::is_sync_method(m), "{m}");
        }
        for m in ["claudeSelect", "claudeHoles", "claudeQueueTask", "musicList", "ntGet", "tfList"] {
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
        for m in ["claudeSelect:", "claudeRemove:", "claudeHoles:", "claudeTabsSupported:", "claudeQueueTask:"] {
            assert!(!s.contains(m), "{m}");
        }
    }
}
