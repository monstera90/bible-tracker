// Версия: 1.2 (24.12)
// Плавающие часы Windows. Повторяет Android (FloatingClock.kt, FloatingClockService.kt, IslandMerge.kt):
// маленькое окно поверх всех (и панели задач), 11 стилей (clock.js), перетаскивание, размер щипком/колесом, фиксация,
// стиль «Остров» слипается с капсулой острова видео. Настройки — только этого компьютера (clock.json), не синхронизируются.
// Отличия от Android: системные часы Windows внизу справа, поэтому место по умолчанию и место фиксации — там.
// Откат: убрать mod clock и всё с ним связанное в main.rs, island.rs, tray.rs, блок clockBridge в my.js.

use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tao::dpi::{PhysicalPosition, PhysicalSize};
use tao::event_loop::EventLoopWindowTarget;
use tao::window::{Window, WindowBuilder, WindowId};
use wry::http::Request;
use wry::{WebContext, WebView, WebViewBuilder};

use crate::claude_health::write_atomic;

const CONFIG_FILE: &str = "clock.json";
const HTML: &str = include_str!("clock.html");
const DRAW_JS: &str = include_str!("clock.js");
const STYLE_ISLAND: i64 = 10;
const SIZE_MIN: i64 = 100;
const SIZE_CAP: i64 = 500;
const NAMES: [&str; 11] = ["Классика", "Неон", "Жидкие кристаллы", "Терминал", "Стикер", "Флип-табло", "Кольцо секунд", "Пиксели 8-bit", "Тонкая линия", "Циферблат", "Остров"];

/// Прямоугольник на экране в физических пикселях: левый, верх, правый, низ.
pub type Rect = (i32, i32, i32, i32);

/// Слияние капсул: сторона прямого края у часов (-1 левый, 1 правый, 0 нет); у острова — противоположная.
pub fn merge_side(clock: Option<Rect>, island: Option<Rect>) -> i32 {
    let (Some(c), Some(i)) = (clock, island) else { return 0 };
    let over = c.3.min(i.3) - c.1.max(i.1);
    let min_h = (c.3 - c.1).min(i.3 - i.1);
    if min_h <= 0 || over * 10 < min_h * 6 || c.2 < i.0 || c.0 > i.2 {
        return 0;
    }
    if c.0 + c.2 <= i.0 + i.2 {
        1
    } else {
        -1
    }
}

#[derive(Clone, Copy, PartialEq, Debug)]
struct Config {
    on: bool,
    style: i64,
    locked: bool,
    size: i64,
    max: i64,
    pos: Option<(i32, i32)>,
    /// «Остров» стоит на своей высоте всегда: сохраняется только X.
    island_x: Option<i32>,
}

impl Config {
    fn parse(raw: &str) -> Config {
        let v: Value = serde_json::from_str(raw).unwrap_or(Value::Null);
        let int = |k: &str| v[k].as_i64().map(|n| n as i32);
        Config {
            on: v["on"].as_bool().unwrap_or(false),
            style: v["style"].as_i64().filter(|s| (0..11).contains(s)).unwrap_or(0),
            locked: v["locked"].as_bool().unwrap_or(false),
            size: v["size"].as_i64().unwrap_or(SIZE_MIN).clamp(SIZE_MIN, SIZE_CAP),
            max: SIZE_CAP,
            pos: int("x").zip(int("y")),
            island_x: int("xi"),
        }
    }

    fn to_json(self) -> String {
        json!({ "on": self.on, "style": self.style, "locked": self.locked, "size": self.size,
            "x": self.pos.map(|p| p.0), "y": self.pos.map(|p| p.1), "xi": self.island_x })
        .to_string()
    }

    fn state(&self, is24: bool) -> Value {
        json!({ "on": self.on, "overlay": true, "running": self.on, "style": self.style, "locked": self.locked,
            "size": self.size.min(self.max), "sizeMin": SIZE_MIN, "sizeMax": self.max, "names": NAMES, "is24": is24 })
    }
}

pub enum Msg {
    /// Настройка изменилась (мост страницы или меню трея).
    Sync,
    /// Сообщение страницы часов.
    Ui(String),
}

pub enum Action {
    None,
    OpenApp,
}

/// Общая часть: настройки и мост страницы приложения (зовётся из обработчика протокола).
pub struct ClockBridge {
    file: PathBuf,
    cfg: Mutex<Config>,
    send: Arc<dyn Fn(Msg) + Send + Sync>,
}

impl ClockBridge {
    pub fn new(base: &Path, send: Arc<dyn Fn(Msg) + Send + Sync>) -> Arc<ClockBridge> {
        let file = base.join(CONFIG_FILE);
        let cfg = Config::parse(&std::fs::read_to_string(&file).unwrap_or_default());
        Arc::new(ClockBridge { file, cfg: Mutex::new(cfg), send })
    }

    fn get(&self) -> Config {
        *self.cfg.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn change(&self, f: impl FnOnce(&mut Config)) {
        let mut g = self.cfg.lock().unwrap_or_else(|e| e.into_inner());
        let before = *g;
        f(&mut g);
        // предел размера приходит со страницы и на диск не пишется
        if (Config { max: before.max, ..*g }) != before {
            let _ = write_atomic(&self.file, &g.to_json());
        }
    }

    pub fn enabled(&self) -> bool {
        self.get().on
    }

    pub fn toggle(&self) {
        self.change(|c| c.on = !c.on);
        (self.send)(Msg::Sync);
    }

    pub fn is_sync_method(method: &str) -> bool {
        matches!(method, "floatingClockGet" | "floatingClockSet" | "floatingClockSetStyle" | "floatingClockSetSize" | "floatingClockSetLocked")
    }

    pub fn handle_sync(&self, method: &str, args: &[Value]) -> Result<Value, String> {
        let flag = args.first().and_then(|v| v.as_bool()).unwrap_or(false);
        let num = args.first().and_then(|v| v.as_i64());
        match method {
            "floatingClockGet" => {}
            "floatingClockSet" => self.change(|c| c.on = flag),
            "floatingClockSetLocked" => self.change(|c| c.locked = flag),
            "floatingClockSetStyle" => self.change(|c| c.style = num.filter(|s| (0..11).contains(s)).unwrap_or(0)),
            "floatingClockSetSize" => self.change(|c| c.size = num.unwrap_or(SIZE_MIN).clamp(SIZE_MIN, SIZE_CAP)),
            _ => return Err(format!("нет метода {method}")),
        }
        if method != "floatingClockGet" {
            (self.send)(Msg::Sync);
        }
        Ok(Value::String(self.get().state(system_24h()).to_string()))
    }
}

const INIT: &str = r#"
(function () {
  try { if (location.origin !== "http://lt.localhost") return; } catch (e) { return; }
  if (window.LifeTrackerWinClock) return;
  __LT_CLOCK_JS__
  function call(method, args) {
    var x = new XMLHttpRequest();
    x.open("POST", "/__bridge/" + method, false);
    x.setRequestHeader("X-LT-Token", "__LT_TOKEN__");
    x.setRequestHeader("Content-Type", "text/plain");
    x.send(JSON.stringify(args || []));
    if (x.status !== 200) throw new Error("мост " + method + ": код " + x.status);
    return JSON.parse(x.responseText).r;
  }
  var api = {};
  ["floatingClockGet", "floatingClockSet", "floatingClockSetStyle", "floatingClockSetSize", "floatingClockSetLocked"].forEach(function (m) {
    api[m] = function (a) { return call(m, a === undefined ? [] : [a]); };
  });
  api.floatingClockPreviews = function () {
    return JSON.stringify(LTClock.previews(JSON.parse(call("floatingClockGet")).is24));
  };
  window.LifeTrackerWinClock = api;
})();
"#;

pub fn init_script(token: &str) -> String {
    INIT.replace("__LT_TOKEN__", token).replace("__LT_CLOCK_JS__", DRAW_JS)
}

struct View {
    // порядок важен: WebView2 закрывается раньше своего окна и контекста
    web: WebView,
    window: Window,
    _context: WebContext,
}

/// Окно часов: живёт в потоке цикла окна, создаётся только пока часы включены.
pub struct Clock {
    bridge: Arc<ClockBridge>,
    dir: PathBuf,
    view: Option<View>,
    /// Размер плашки в CSS-пикселях, присланный страницей.
    size: Option<(f64, f64)>,
    /// Стиль стоящей сейчас плашки.
    style: i64,
    pos: (i32, i32),
    /// Центр плашки: при смене размера не уползает из-за округлений.
    mid: (f64, f64),
    /// Дробный размер во время щипка тачпада, %.
    zoom: f64,
    drag_from: Option<(i32, i32)>,
    pinch_from: i64,
    merged: i32,
    raised: Instant,
}

impl Clock {
    pub fn new(bridge: Arc<ClockBridge>, base: &Path) -> Clock {
        Clock { bridge, dir: base.join("clock"), view: None, size: None, style: 0, pos: (0, 0), mid: (0.0, 0.0), zoom: 0.0, drag_from: None, pinch_from: SIZE_MIN, merged: 0, raised: Instant::now() }
    }

    pub fn owns(&self, id: WindowId) -> bool {
        self.view.as_ref().is_some_and(|v| v.window.id() == id)
    }

    /// Приводит окно в соответствие с настройкой.
    pub fn sync<T: 'static>(&mut self, target: &EventLoopWindowTarget<T>) {
        if !self.bridge.enabled() {
            self.view = None;
            self.size = None;
            self.merged = 0;
            return;
        }
        if self.view.is_some() {
            self.push();
            return;
        }
        match self.create(target) {
            Ok(v) => self.view = Some(v),
            Err(e) => eprintln!("часы не открылись: {e}"),
        }
    }

    fn create<T: 'static>(&self, target: &EventLoopWindowTarget<T>) -> Result<View, String> {
        let builder = WindowBuilder::new()
            .with_title("Часы LifeTracker")
            .with_inner_size(PhysicalSize::new(160u32, 40u32))
            .with_min_inner_size(PhysicalSize::new(1u32, 1u32))
            .with_decorations(false)
            .with_resizable(false)
            .with_transparent(true)
            .with_always_on_top(true)
            .with_focused(false)
            .with_visible(false);
        #[cfg(windows)]
        let builder = {
            use tao::platform::windows::WindowBuilderExtWindows;
            builder.with_skip_taskbar(true)
        };
        let window = builder.build(target).map_err(|e| e.to_string())?;
        #[cfg(windows)]
        {
            use tao::platform::windows::WindowExtWindows;
            window.set_undecorated_shadow(false);
            win::no_activate(window.hwnd() as *mut std::ffi::c_void);
        }
        let mut context = WebContext::new(Some(self.dir.clone()));
        let send = Arc::clone(&self.bridge.send);
        let web = WebViewBuilder::with_web_context(&mut context)
            .with_transparent(true)
            .with_focused(false)
            .with_hotkeys_zoom(true)
            .with_ipc_handler(move |req: Request<String>| send(Msg::Ui(req.body().clone())))
            .with_html(HTML.replace("/*__LT_CLOCK_JS__*/", DRAW_JS))
            .build(&window)
            .map_err(|e| e.to_string())?;
        Ok(View { web, window, _context: context })
    }

    fn script(&self, js: &str) {
        if let Some(v) = &self.view {
            let _ = v.web.evaluate_script(js);
        }
    }

    fn push(&self) {
        let c = self.bridge.get();
        let v = json!({ "style": c.style, "size": c.size, "is24": system_24h() });
        self.script(&format!("window.CLOCK&&CLOCK.set({v})"));
    }

    pub fn on_msg(&mut self, msg: &str) -> Action {
        let c = self.bridge.get();
        let mut part = msg.split(':');
        let head = part.next().unwrap_or("");
        let nums: Vec<f64> = part.filter_map(|s| s.parse().ok()).filter(|n: &f64| n.is_finite()).collect();
        match (head, nums.as_slice()) {
            ("ready", _) => {
                self.push();
                if self.merged != 0 {
                    self.script(&format!("CLOCK.merge({})", self.merged));
                }
            }
            ("size", &[w, h, max]) => {
                self.bridge.change(|c| c.max = (max as i64).clamp(SIZE_MIN, SIZE_CAP));
                self.place(w, h);
            }
            ("open", _) => return Action::OpenApp,
            // зафиксированные часы на остальное не реагируют
            _ if c.locked => {}
            ("down", _) => self.drag_from = Some(self.pos),
            ("move", &[dx, dy]) => self.drag(dx, dy),
            ("up", _) => {
                if self.drag_from.take().is_some_and(|from| from != self.pos) {
                    self.save_pos();
                }
            }
            ("pinchstart", _) => {
                self.drag_from = None;
                self.pinch_from = c.size.min(c.max);
            }
            ("pinch", &[k]) => self.resize((self.pinch_from as f64 * k).round() as i64),
            ("scale", &[f]) => {
                let cur = c.size.min(c.max);
                if self.zoom.round() as i64 != cur {
                    self.zoom = cur as f64;
                }
                self.zoom = (self.zoom * f.clamp(0.5, 2.0)).clamp(SIZE_MIN as f64, c.max.max(SIZE_MIN) as f64);
                self.resize(self.zoom.round() as i64);
            }
            ("zoom", &[step]) => self.resize(c.size.min(c.max) + 10 * step.signum() as i64),
            _ => {}
        }
        Action::None
    }

    fn resize(&mut self, percent: i64) {
        let c = self.bridge.get();
        let p = percent.clamp(SIZE_MIN, c.max.max(SIZE_MIN));
        if p != c.size {
            self.bridge.change(|c| c.size = p);
            self.push();
        }
    }

    fn save_pos(&self) {
        let (x, y) = self.pos;
        self.bridge.change(|c| {
            if c.style == STYLE_ISLAND {
                c.island_x = Some(x);
            } else {
                c.pos = Some((x, y));
            }
        });
    }

    /// Монитор с этой точкой (x, y, ширина, высота, масштаб), иначе основной.
    fn monitor(window: &Window, x: i32, y: i32) -> Option<(i32, i32, i32, i32, f64)> {
        let m = window
            .available_monitors()
            .find(|m| {
                let (p, s) = (m.position(), m.size());
                x >= p.x && y >= p.y && x < p.x + s.width as i32 && y < p.y + s.height as i32
            })
            .or_else(|| window.primary_monitor())?;
        Some((m.position().x, m.position().y, m.size().width as i32, m.size().height as i32, m.scale_factor()))
    }

    /// Страница посчитала размер плашки: поставить окно (сохранённое место или по умолчанию).
    fn place(&mut self, w: f64, h: f64) {
        let c = self.bridge.get();
        let Some(v) = &self.view else { return };
        let island = c.style == STYLE_ISLAND;
        let saved = if island { c.island_x.map(|x| (x, 0)) } else { c.pos };
        let saved = saved.filter(|_| !c.locked);
        // щипок и колесо: размер меняется вокруг центра плашки (resizeInPlace на Android); смена стиля ставит на сохранённое место
        let resized = self.size.is_some_and(|s| s != (w, h)) && self.style == c.style && !c.locked;
        let probe = if resized { self.pos } else { saved.unwrap_or((0, 0)) };
        let Some((mx, my, mw, mh, k)) = Self::monitor(&v.window, probe.0 + 1, probe.1 + 1) else { return };
        let (pw, ph) = ((w * k).ceil() as i32, (h * k).ceil() as i32);
        let gap = (10.0 * k) as i32;
        let (x, y) = match (resized, saved) {
            (true, _) => ((self.mid.0 - f64::from(pw) / 2.0).round() as i32, (self.mid.1 - f64::from(ph) / 2.0).round() as i32),
            (false, Some(p)) => p,
            (false, None) if island => (mx + gap, 0),
            (false, None) => {
                // над системными часами: по середине высоты панели задач справа
                let bottom = work_bottom().filter(|&b| b > my && b < my + mh);
                let y = match bottom {
                    Some(b) => b + (my + mh - b - ph) / 2,
                    None => my + mh - ph - gap,
                };
                (mx + mw - pw - gap, y)
            }
        };
        let y = if island { my + (3.0 * k).round() as i32 } else { y };
        self.pos = (x.clamp(mx, (mx + mw - pw).max(mx)), y.clamp(my, (my + mh - ph).max(my)));
        self.size = Some((w, h));
        self.style = c.style;
        // новое место или упор в край экрана — центр берётся заново
        if !resized || self.pos != (x, y) {
            self.mid = (f64::from(self.pos.0) + f64::from(pw) / 2.0, f64::from(self.pos.1) + f64::from(ph) / 2.0);
        }
        v.window.set_inner_size(PhysicalSize::new(pw as u32, ph as u32));
        v.window.set_outer_position(PhysicalPosition::new(self.pos.0, self.pos.1));
        if resized {
            self.save_pos();
        }
        self.raise();
    }

    fn drag(&mut self, dx: f64, dy: f64) {
        let (Some(from), Some((w, h)), Some(v)) = (self.drag_from, self.size, &self.view) else { return };
        let k = v.window.scale_factor();
        let (x, y) = (from.0 + (dx * k) as i32, from.1 + (dy * k) as i32);
        let Some((mx, my, mw, mh, mk)) = Self::monitor(&v.window, x + (w * k / 2.0) as i32, y + (h * k / 2.0) as i32) else { return };
        let x = x.clamp(mx, (mx + mw - (w * mk) as i32).max(mx));
        // «Остров» по вертикали не двигается: его высота совпадает с капсулой острова
        let y = if self.bridge.get().style == STYLE_ISLAND { my + (3.0 * mk).round() as i32 } else { y.clamp(my, (my + mh - (h * mk) as i32).max(my)) };
        self.pos = (x, y);
        self.mid = (f64::from(x) + (w * mk).ceil() / 2.0, f64::from(y) + (h * mk).ceil() / 2.0);
        v.window.set_outer_position(PhysicalPosition::new(x, y));
    }

    /// Поднять поверх всех (панель задач тоже «поверх всех»), не отбирая фокус.
    fn raise(&mut self) {
        self.raised = Instant::now();
        let (Some(v), Some(_)) = (&self.view, self.size) else { return };
        #[cfg(windows)]
        {
            use tao::platform::windows::WindowExtWindows;
            win::raise(v.window.hwnd() as *mut std::ffi::c_void);
        }
        #[cfg(not(windows))]
        v.window.set_visible(true);
    }

    pub fn tick(&mut self) {
        if self.raised.elapsed() >= Duration::from_millis(500) {
            self.raise();
        }
    }

    /// Сверка с капсулой острова; возвращает сторону прямого края острова.
    pub fn merge(&mut self, island: Option<Rect>) -> i32 {
        let rect = match (self.size, &self.view) {
            (Some((w, h)), Some(v)) if self.bridge.get().style == STYLE_ISLAND => {
                let k = v.window.scale_factor();
                Some((self.pos.0, self.pos.1, self.pos.0 + (w * k).ceil() as i32, self.pos.1 + (h * k).ceil() as i32))
            }
            _ => None,
        };
        let side = merge_side(rect, island);
        if side != self.merged {
            self.merged = side;
            self.script(&format!("window.CLOCK&&CLOCK.merge({side})"));
        }
        -side
    }
}

/// Формат времени из настроек Windows: true — 24 часа.
#[cfg(windows)]
fn system_24h() -> bool {
    win::is_24h()
}

#[cfg(not(windows))]
fn system_24h() -> bool {
    true
}

/// Нижняя граница рабочей области основного монитора (выше панели задач).
#[cfg(windows)]
fn work_bottom() -> Option<i32> {
    win::work_bottom()
}

#[cfg(not(windows))]
fn work_bottom() -> Option<i32> {
    None
}

#[cfg(windows)]
mod win {
    use std::ffi::c_void;

    #[link(name = "user32")]
    extern "system" {
        fn SetWindowPos(hwnd: *mut c_void, after: *mut c_void, x: i32, y: i32, cx: i32, cy: i32, flags: u32) -> i32;
        fn GetWindowLongW(hwnd: *mut c_void, index: i32) -> i32;
        fn SetWindowLongW(hwnd: *mut c_void, index: i32, value: i32) -> i32;
        fn SystemParametersInfoW(action: u32, param: u32, data: *mut c_void, ini: u32) -> i32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn GetLocaleInfoEx(locale: *const u16, kind: u32, data: *mut u16, len: i32) -> i32;
    }

    /// Нажатие на часы не забирает фокус у программы, в которой человек работает.
    pub fn no_activate(hwnd: *mut c_void) {
        // SAFETY: живое окно этого потока. -20 — GWL_EXSTYLE, 0x08000000 — WS_EX_NOACTIVATE.
        unsafe {
            SetWindowLongW(hwnd, -20, GetWindowLongW(hwnd, -20) | 0x0800_0000);
        }
    }

    pub fn raise(hwnd: *mut c_void) {
        // SAFETY: живое окно этого потока. -1 — HWND_TOPMOST; 0x53 — NOSIZE | NOMOVE | NOACTIVATE | SHOWWINDOW.
        unsafe {
            SetWindowPos(hwnd, -1isize as *mut c_void, 0, 0, 0, 0, 0x0053);
        }
    }

    pub fn work_bottom() -> Option<i32> {
        let mut r = [0i32; 4];
        // SAFETY: 0x30 — SPI_GETWORKAREA, пишет RECT (четыре i32).
        let ok = unsafe { SystemParametersInfoW(0x30, 0, r.as_mut_ptr().cast(), 0) };
        (ok != 0).then_some(r[3])
    }

    pub fn is_24h() -> bool {
        let mut buf = [0u16; 8];
        // SAFETY: null — локаль пользователя; 0x23 — LOCALE_ITIME («1» — 24 часа); длина буфера передана.
        let n = unsafe { GetLocaleInfoEx(std::ptr::null(), 0x23, buf.as_mut_ptr(), buf.len() as i32) };
        n <= 0 || buf[0] != u16::from(b'0')
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn config_defaults_and_limits() {
        let c = Config::parse("");
        assert!(!c.on && c.style == 0 && c.size == 100 && c.pos.is_none());
        let c = Config::parse(r#"{"on":true,"style":99,"size":9000,"x":5,"y":6}"#);
        assert!(c.on && c.style == 0 && c.size == 500 && c.pos == Some((5, 6)));
        assert_eq!(Config::parse(&c.to_json()), c);
    }

    #[test]
    fn merge_sides() {
        let island = Some((100, 3, 190, 42));
        assert_eq!(merge_side(Some((0, 3, 100, 42)), island), 1);
        assert_eq!(merge_side(Some((189, 3, 300, 42)), island), -1);
        assert_eq!(merge_side(Some((0, 3, 99, 42)), island), 0);
        assert_eq!(merge_side(Some((0, 100, 100, 139)), island), 0);
        assert_eq!(merge_side(None, island), 0);
    }

    #[test]
    fn init_script_is_complete() {
        let s = init_script("tokC");
        assert!(s.contains("\"tokC\"") && !s.contains("__LT_") && s.contains("var LTClock"));
    }
}
