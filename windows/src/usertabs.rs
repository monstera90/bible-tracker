// Версия: 2.8 (30.12) — сообщения плавающего окна видео до 32 знаков (зум, island.rs 3.6). Откат: usertabs.rs 2.7.
// Версия: 2.7 (29.12)
// Версия: 2.6 (29.12) — потянуть страницу вниз двумя пальцами (тачпад) или пальцем (сенсорный экран), чтобы обновить
// (PULL_SCRIPT, аналог PullRefresh.kt). Откат: usertabs.rs 2.5.
// Версия: 2.5 (25.12) — уход с вкладки и возврат не сбивают место на странице: спрятанная вкладка не меняет ширину (при «Обрезке полей»),
// прокрутка запоминается при уходе и возвращается при показе. Откат: usertabs.rs 2.4.
// Версия: 2.4 (25.12) — блокировка рекламных доменов плеера на уровне WebView2 (adblock.rs). Откат: usertabs.rs 2.3.
// Версия: 2.3 (24.12) — тёмная «шторка» на время загрузки сайта (holes::curtain_script). Откат: usertabs.rs 2.2.
// Версия: 2.2 (24.12) — без белой вспышки в тёмной теме: фон WebView сайта берёт цвет темы. Откат: usertabs.rs 2.1.
// Версия: 2.1 (24.12) — как в APK: «Вход только на этой вкладке» (своя папка профиля WebView2 в sites-own), «Скрывать пустые рекламные блоки»
// (тот же скрипт, что в AdHider.kt) и бегунок «Обрезка полей» (настройки в sites-opts.json, только на этом компьютере). Откат: usertabs.rs 2.0, holes.rs 1.1, main.rs 3.0.
// Версия: 1.7 (24.12) — сайт открывается после установки скрипта кадров (плавающий остров для плееров в iframe). Откат: usertabs.rs 1.6.
// Версия: 2.0 (24.12) — menu_setup: то же круговое меню для вкладок Claude. Откат: usertabs.rs 1.6.
// Версия: 1.6 (24.12) — круговое меню на сайтах (sitemenu.rs, sitemenu.js) и список убранных элементов (мост utabErased*). Откат: usertabs.rs 1.5, main.rs.
// Версия: 1.5 (24.12) — для острова видео (island.rs): скрипт кадров, выполнение скриптов во вкладке, переезд вкладки в плавающее окно
// и обратно, кнопки этого окна (Cmd::Overlay). Откат: usertabs.rs 1.4.
// Версия: 1.4 (24.12) — кнопка «во весь экран» в плеере сайта: видео на весь монитор, без заголовка окна, вкладок и кнопок приложения. Откат: usertabs.rs 1.3, fullscreen.rs 1.1, main.rs 1.19.
// Версия: 1.3 (24.12) — сайты масштабируются щипком тачпада и Ctrl+колесом. Откат: usertabs.rs 1.2.
// Версия: 1.2 (21.12) — на сайтах не видно полос прокрутки (holes::NO_SCROLLBAR_SCRIPT). Откат: usertabs.rs 1.1.
// Версия: 1.1 (21.12) — сайт растянут под кнопки нижнего ряда, в местах кнопок «окна» (utabHoles, holes.rs). Откат: usertabs.rs 1.0.
// Версия: 1.0 (21.12) — вкладки-сайты ряда «Интернет» и кнопка «+» на Windows. Аналог UserTabs.kt (базовая часть): показ, скрытие,
// переход по адресу, обновление, удаление, запоминание страницы. Страница (usertabs.js) зовёт синхронный мост window.LifeTrackerWinUtab.
// Откат: убрать mod usertabs и всё с ним связанное из main.rs (вернуть main.rs 1.15).
//
// У каждой вкладки своя дочерняя WebView2 поверх области #userTabView, профиль общий на все вкладки (%LOCALAPPDATA%\LifeTracker\sites),
// поэтому вход на сайт действует во всех вкладках (кроме тех, где включён «Вход только на этой вкладке»). Скрытая вкладка уезжает за левый край окна (как вкладка Claude).
// Мост приложения в эти WebView2 не добавляется, адреса приложения для них закрыты.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use wry::{PageLoadEvent, WebContext, WebView, WebViewBuilder};

use crate::claude::{is_allowed_navigation, parse_rect, safe_id, Rect};
use crate::claude_health::write_atomic;
use crate::holes::{self, Hole};
use crate::sitemenu::{self, Act};

const PROFILE_DIR: &str = "sites";
const SAVED_FILE: &str = "sites.json";
const OFFSCREEN_X: f64 = -32000.0;
/// Настройки вкладок и папка отдельных профилей («Вход только на этой вкладке»).
const OPTS_FILE: &str = "sites-opts.json";
const OWN_DIR: &str = "sites-own";
/// Верхняя граница бегунка «Обрезка полей», dp с каждой стороны (CROP_MAX_DP в UserTabs.kt).
const TRIM_MAX: f64 = 40.0;

/// Скрипт скрытия пустых рекламных блоков берётся прямо из Android-части, чтобы правила не расходились. Windows-сборка
/// запускается по изменениям в windows/**: после правки одного только AdHider.kt её надо запустить вручную.
const AD_SOURCE: &str = include_str!("../../android/app/src/main/java/com/app/lifetracker/AdHider.kt");
const AD_OFF: &str = "(function(){try{if(window.__ltAdHideOff)window.__ltAdHideOff();}catch(e){}})()";

fn ad_script() -> &'static str {
    AD_SOURCE.split("\"\"\"").nth(1).unwrap_or("")
}

#[derive(Debug, Default, Clone, Serialize, Deserialize)]
#[serde(default)]
struct Opts {
    /// Скрытие рекламы выключено (по умолчанию включено, как в APK).
    ads_shown: bool,
    /// Обрезка полей, dp с каждой стороны.
    trim: f64,
    /// Имя папки отдельного профиля; пусто — общий вход.
    own: String,
}

/// Ссылки «в новой вкладке» открываются в этой же: отдельного окна под них у вкладки нет.
const PAGE_SCRIPT: &str = r#"
document.addEventListener("click", function (e) {
  var a = e.target && e.target.closest ? e.target.closest("a[target=_blank]") : null;
  if (a && !e.defaultPrevented && /^https:\/\//i.test(a.href)) { e.preventDefault(); location.href = a.href; }
}, false);
"#;

/// «Потянуть вниз — обновить». Тачпад шлёт те же события, что колесо: щелчки колеса (кратны 120) не считаются, чтобы прокрутка
/// мышью вверх не перезагружала страницу. Жест начинается, только если в его начале всё под курсором уже было в самом верху
/// (докрутка по инерции не в счёт); обновление — после паузы, так что потянув обратно, можно передумать.
pub(crate) const PULL_SCRIPT: &str = r##"
(function () {
  if (window !== window.top) return;
  var NEED = 220, TOUCH_NEED = 120, IDLE = 180;
  var pull = 0, mode = 0, timer = 0, last = 0, busy = false, start = null, ring = null;

  function atTop(e) {
    if (document.fullscreenElement || document.getElementById("__ltfloat")) return false;
    var d = document.scrollingElement || document.documentElement;
    if (d && d.scrollTop > 0) return false;
    var path = e.composedPath ? e.composedPath() : [e.target];
    for (var i = 0; i < path.length; i++) {
      var n = path[i];
      if (!n || n.nodeType !== 1) continue;
      if (n.tagName === "IFRAME" || n.tagName === "CANVAS") return false;
      if (n.scrollHeight <= n.clientHeight + 1) continue;
      var s = getComputedStyle(n);
      if (s.flexDirection === "column-reverse") { if (n.scrollHeight - n.clientHeight + n.scrollTop > 1) return false; }
      else if (n.scrollTop > 0) return false;
    }
    return true;
  }

  function show(part) {
    if (part <= 0) { if (ring) ring.style.display = "none"; return; }
    if (!ring) {
      ring = document.createElement("div");
      ring.textContent = "\u21bb";
      var c = ring.style;
      c.position = "fixed"; c.left = "50%"; c.marginLeft = "-20px"; c.width = "40px"; c.height = "40px";
      c.lineHeight = "38px"; c.textAlign = "center"; c.fontSize = "24px"; c.fontFamily = "sans-serif";
      c.borderRadius = "50%"; c.background = "#fff"; c.color = "#1a73e8"; c.boxShadow = "0 2px 6px rgba(0,0,0,.3)";
      c.zIndex = "2147483647"; c.pointerEvents = "none";
    }
    if (!ring.isConnected) document.documentElement.appendChild(ring);
    var p = Math.min(1, part);
    ring.style.display = "block";
    ring.style.top = (p * 56 - 40) + "px";
    ring.style.opacity = p >= 1 ? "1" : "0.55";
    ring.style.transform = "rotate(" + Math.round(p * 270) + "deg)";
  }

  function reset() { pull = 0; mode = 0; show(0); }

  function reload() {
    busy = true;
    show(1);
    if (ring && ring.animate) ring.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 800, iterations: Infinity });
    location.reload();
    setTimeout(function () { busy = false; reset(); }, 10000);
  }

  function finish(need) { if (mode === 1 && pull >= need) reload(); else reset(); }

  addEventListener("wheel", function (e) {
    if (busy) return;
    var w = e.wheelDeltaY;
    if (e.ctrlKey || e.shiftKey || e.deltaMode !== 0 || (w && w % 120 === 0)) return;
    var now = Date.now(), fresh = now - last > IDLE;
    last = now;
    if (fresh) {
      pull = 0;
      mode = e.deltaY < 0 && Math.abs(e.deltaY) > Math.abs(e.deltaX) && atTop(e) ? 1 : -1;
    }
    if (mode !== 1) return;
    if (e.defaultPrevented || !atTop(e)) { mode = -1; pull = 0; show(0); return; }
    pull = Math.max(0, pull - e.deltaY);
    show(pull / NEED);
    clearTimeout(timer);
    timer = setTimeout(function () { finish(NEED); }, IDLE);
  }, { passive: true });

  addEventListener("touchstart", function (e) {
    if (busy) return;
    reset();
    start = e.touches.length === 1 && atTop(e) ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true, capture: true });
  addEventListener("touchmove", function (e) {
    if (!start || busy) return;
    var dx = e.touches[0].clientX - start.x, dy = e.touches[0].clientY - start.y;
    if (e.touches.length !== 1 || e.defaultPrevented || (mode === 0 && (dy < -8 || Math.abs(dx) > Math.abs(dy)))) { start = null; reset(); return; }
    if (mode === 0 && dy < 16) return;
    mode = 1;
    pull = Math.max(0, dy);
    show(pull / TOUCH_NEED);
  }, { passive: true });
  addEventListener("touchend", function () { if (start && !busy) finish(TOUCH_NEED); start = null; }, { passive: true });
  addEventListener("touchcancel", function () { if (!busy) reset(); start = null; }, { passive: true });
})();
"##;

/// Уход с вкладки: запомнить прокрутку страницы и прокручиваемых блоков (страница не выгружается, ссылки на блоки живы).
const SAVE_PLACE: &str = r#"
(function () {
  try {
    var d = document.scrollingElement || document.documentElement, all = document.querySelectorAll("*"), list = [];
    for (var i = 0; i < all.length && list.length < 50; i++) {
      var e = all[i];
      if (e !== d && (e.scrollTop || e.scrollLeft)) list.push([e, e.scrollLeft, e.scrollTop]);
    }
    window.__ltPlace = { url: location.href, w: innerWidth, x: scrollX, y: scrollY, list: list };
  } catch (e) {}
})();
"#;

/// Возврат на вкладку: вернуть прокрутку. Несколько попыток — новый размер доходит до страницы не сразу. Прекращается, как только
/// человек сам что-то сделал; если сменились адрес или ширина (окно приложения изменили), прокрутка не трогается.
const RESTORE_PLACE: &str = r#"
(function () {
  try {
    var p = window.__ltPlace;
    if (!p) return;
    window.__ltPlace = null;
    var stop = false, events = ["wheel", "pointerdown", "keydown", "touchstart"];
    var off = function () { stop = true; };
    events.forEach(function (n) { addEventListener(n, off, true); });
    var put = function (t, x, y) { t.scrollTo({ left: x, top: y, behavior: "instant" }); };
    var go = function () {
      if (stop || location.href !== p.url || Math.abs(innerWidth - p.w) > 1) return;
      put(window, p.x, p.y);
      p.list.forEach(function (i) { if (i[0].isConnected) put(i[0], i[1], i[2]); });
    };
    [0, 100, 300, 600].forEach(function (ms) { setTimeout(go, ms); });
    setTimeout(function () { events.forEach(function (n) { removeEventListener(n, off, true); }); }, 700);
  } catch (e) {}
})();
"#;

/// Мост для страницы приложения. Методы, которых здесь нет, usertabs.js проверяет через typeof и соответствующие настройки не показывает.
const BRIDGE_SCRIPT: &str = r#"
(function () {
  try { if (location.origin !== "http://lt.localhost") return; } catch (e) { return; }
  if (window.LifeTrackerWinUtab) return;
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
  window.LifeTrackerWinUtab = {
    platform: "windows",
    utabShow: function (id, home, l, t, w, h) { var k = window.devicePixelRatio || 1; call("utabShow", [id, home, l * k, t * k, w * k, h * k]); },
    utabHide: function () { call("utabHide", []); },
    utabHoles: function (spec) { return !!call("utabHoles", [String(spec || ""), window.devicePixelRatio || 1]); },
    utabGo: function (id, url) { call("utabGo", [id, url]); },
    utabReload: function (id) { call("utabReload", [id]); },
    utabAdHide: function (id, on) { call("utabAdHide", [id, !!on]); },
    utabAdHideGet: function (id) { return !!call("utabAdHideGet", [id]); },
    utabOwnLogin: function (id, on) { call("utabOwnLogin", [id, !!on]); },
    utabOwnLoginGet: function (id) { return !!call("utabOwnLoginGet", [id]); },
    utabOwnLoginOk: function () { return true; },
    utabTrimDp: function (id, dp) { call("utabTrimDp", [id, dp]); },
    utabTrimDpGet: function (id) { return Number(call("utabTrimDpGet", [id])) || 0; },
    utabRemove: function (id) { call("utabRemove", [id]); },
    utabGetState: function (id) { return String(call("utabGetState", [id])); },
    utabGetIcon: function () { return ""; },
    utabErasedCount: function (id) { return Number(call("utabErasedCount", [id])) || 0; },
    utabErasedClear: function (id) { call("utabErasedClear", [id]); },
    utabErasedGet: function (id) { return String(call("utabErasedGet", [id])); },
    utabErasedSet: function (id, at, rules) { call("utabErasedSet", [id, at, rules]); }
  };
})();
"#;

pub fn init_script(token: &str) -> String {
    BRIDGE_SCRIPT.replace("__LT_TOKEN__", token)
}

#[derive(Debug, PartialEq)]
pub enum Cmd {
    Show(String, String, Rect),
    Hide,
    Holes(Vec<Hole>),
    Go(String, String),
    Reload(String),
    Remove(String),
    /// Сменился бегунок «Обрезка полей».
    Trim(String),
    /// Сменился «Вход только на этой вкладке»: WebView2 вкладки надо создать заново.
    Recreate(String),
    /// Перечитать адрес открытой страницы (сайты меняют его и без загрузки новой страницы).
    Poll(String),
    /// Сайт вошёл в полный экран (плеер) или вышел из него.
    Full(String, bool),
    /// Кнопка плавающего окна видео, нарисованная в самой странице (island.rs).
    Overlay(String, String),
    /// Сообщение кругового меню сайта (разбирает main.rs: часть действий выполняется на странице приложения).
    Menu(String, String),
    /// Выполнить скрипт на сайте вкладки.
    Eval(String, String),
}

#[derive(Default)]
struct Page {
    title: String,
    ready: bool,
    error: String,
}

#[derive(Default)]
struct State {
    /// id вкладки -> где человек остановился (переживает закрытие приложения).
    saved: HashMap<String, String>,
    pages: HashMap<String, Page>,
    shown: Option<String>,
}

struct Shared {
    file: PathBuf,
    state: Mutex<State>,
    menu: sitemenu::Store,
    base: PathBuf,
    /// Аргументы WebView2 сайтов (adblock.rs). Одни на всё время работы: у WebView2 с общим профилем они должны совпадать.
    browser_args: String,
    opts: Mutex<HashMap<String, Opts>>,
}

impl Shared {
    fn lock(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn opts(&self, id: &str) -> Opts {
        self.opts.lock().unwrap_or_else(|e| e.into_inner()).get(id).cloned().unwrap_or_default()
    }

    /// Изменить настройки вкладки; возвращает прежние.
    fn set_opts(&self, id: &str, change: impl FnOnce(&mut Opts)) -> Opts {
        let mut all = self.opts.lock().unwrap_or_else(|e| e.into_inner());
        let o = all.entry(id.to_string()).or_default();
        let old = o.clone();
        change(o);
        if let Ok(data) = serde_json::to_string(&*all) {
            let _ = write_atomic(&self.base.join(OPTS_FILE), &data);
        }
        old
    }

    /// Удалить папку отдельного профиля. Пока WebView2 не завершилась, файлы заняты — поэтому в фоне и с повторами;
    /// что не удалилось, уберётся при следующем запуске (drop_orphans).
    fn drop_profile(&self, name: &str) {
        if !name.is_empty() {
            remove_later(vec![self.base.join(OWN_DIR).join(name)]);
        }
    }

    fn drop_orphans(&self) {
        let used: Vec<String> = self.opts.lock().unwrap_or_else(|e| e.into_inner()).values().map(|o| o.own.clone()).collect();
        let Ok(dirs) = std::fs::read_dir(self.base.join(OWN_DIR)) else { return };
        let orphans: Vec<PathBuf> = dirs.flatten().filter(|d| !used.iter().any(|u| d.file_name().to_str() == Some(u.as_str()))).map(|d| d.path()).collect();
        if !orphans.is_empty() {
            remove_later(orphans);
        }
    }

    fn remember(&self, id: &str, url: &str) {
        if !url.starts_with("https://") {
            return; // about:blank и страницы ошибок место на сайте не заменяют
        }
        let mut s = self.lock();
        if s.saved.get(id).map(String::as_str) != Some(url) {
            s.saved.insert(id.to_string(), url.to_string());
            self.save(&s);
        }
    }

    fn save(&self, s: &State) {
        if let Ok(data) = serde_json::to_string(&s.saved) {
            let _ = write_atomic(&self.file, &data);
        }
    }
}

fn remove_later(dirs: Vec<PathBuf>) {
    std::thread::spawn(move || {
        for dir in dirs {
            for _ in 0..20 {
                std::thread::sleep(std::time::Duration::from_secs(1));
                if std::fs::remove_dir_all(&dir).is_ok() || !dir.exists() {
                    break;
                }
            }
        }
    });
}

/// Имя новой папки профиля; метка времени не даёт отложенному удалению прежней задеть новую.
fn profile_name(id: &str) -> String {
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0);
    format!("{id}_{now}")
}

pub struct UtabBridge {
    shared: Arc<Shared>,
    send: Arc<dyn Fn(Cmd) + Send + Sync>,
}

fn site_url(v: Option<&Value>) -> Option<String> {
    v.and_then(Value::as_str).filter(|u| u.starts_with("https://") && is_allowed_navigation(u)).map(str::to_string)
}

impl UtabBridge {
    pub fn new(base: &Path, send: Arc<dyn Fn(Cmd) + Send + Sync>) -> Arc<Self> {
        let file = base.join(SAVED_FILE);
        let saved = std::fs::read_to_string(&file).ok().and_then(|raw| serde_json::from_str(&raw).ok()).unwrap_or_default();
        let state = Mutex::new(State { saved, ..State::default() });
        let menu = sitemenu::Store::new(base, crate::taskfiles::new_token());
        let mut opts: HashMap<String, Opts> =
            std::fs::read_to_string(base.join(OPTS_FILE)).ok().and_then(|raw| serde_json::from_str(&raw).ok()).unwrap_or_default();
        for o in opts.values_mut() {
            if !o.own.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-') {
                o.own.clear(); // имя идёт в путь на диске
            }
        }
        let shared = Arc::new(Shared { file, state, menu, base: base.to_path_buf(), browser_args: crate::adblock::browser_args(base), opts: Mutex::new(opts) });
        shared.drop_orphans();
        Arc::new(UtabBridge { shared, send })
    }

    pub fn is_sync_method(m: &str) -> bool {
        matches!(m, "utabShow" | "utabHide" | "utabHoles" | "utabGo" | "utabReload" | "utabRemove" | "utabGetState"
            | "utabErasedCount" | "utabErasedClear" | "utabErasedGet" | "utabErasedSet"
            | "utabAdHide" | "utabAdHideGet" | "utabOwnLogin" | "utabOwnLoginGet" | "utabTrimDp" | "utabTrimDpGet")
    }

    pub fn handle_sync(&self, method: &str, args: &[Value]) -> Result<Value, String> {
        if method == "utabHide" {
            self.shared.lock().shown = None;
            (self.send)(Cmd::Hide);
            return Ok(Value::Null);
        }
        if method == "utabHoles" {
            let spec = args.first().and_then(Value::as_str).unwrap_or("");
            let k = args.get(1).and_then(Value::as_f64).unwrap_or(1.0);
            (self.send)(Cmd::Holes(holes::parse(spec, k)));
            return Ok(Value::Bool(true));
        }
        let id = args.first().and_then(Value::as_str).and_then(safe_id).ok_or("негодный id вкладки")?;
        match method {
            "utabShow" => {
                let home = site_url(args.get(1)).ok_or("нужен адрес https")?;
                let rect = parse_rect(args.get(2..).unwrap_or(&[])).ok_or("негодный прямоугольник")?;
                self.shared.lock().shown = Some(id.clone());
                (self.send)(Cmd::Show(id, home, rect));
            }
            "utabGo" => {
                let url = site_url(args.get(1)).ok_or("нужен адрес https")?;
                self.shared.remember(&id, &url);
                (self.send)(Cmd::Go(id, url));
            }
            "utabReload" => (self.send)(Cmd::Reload(id)),
            "utabRemove" => {
                {
                    let mut s = self.shared.lock();
                    s.saved.remove(&id);
                    s.pages.remove(&id);
                    if s.shown.as_deref() == Some(id.as_str()) {
                        s.shown = None;
                    }
                    self.shared.save(&s);
                }
                self.shared.menu.remove(&id);
                let old = self.shared.set_opts(&id, |o| *o = Opts::default());
                (self.send)(Cmd::Remove(id));
                self.shared.drop_profile(&old.own);
            }
            "utabAdHideGet" => return Ok(Value::Bool(!self.shared.opts(&id).ads_shown)),
            "utabAdHide" => {
                let on = args.get(1).and_then(Value::as_bool).ok_or("нужно true или false")?;
                self.shared.set_opts(&id, |o| o.ads_shown = !on);
                let js = if on { ad_script() } else { AD_OFF };
                (self.send)(Cmd::Eval(id, js.to_string()));
            }
            "utabOwnLoginGet" => return Ok(Value::Bool(!self.shared.opts(&id).own.is_empty())),
            "utabOwnLogin" => {
                let on = args.get(1).and_then(Value::as_bool).ok_or("нужно true или false")?;
                if on == self.shared.opts(&id).own.is_empty() {
                    let name = if on { profile_name(&id) } else { String::new() };
                    let old = self.shared.set_opts(&id, |o| o.own = name);
                    (self.send)(Cmd::Recreate(id));
                    self.shared.drop_profile(&old.own);
                }
            }
            "utabTrimDpGet" => return Ok(json!(self.shared.opts(&id).trim)),
            "utabTrimDp" => {
                let dp = args.get(1).and_then(Value::as_f64).unwrap_or(0.0).clamp(0.0, TRIM_MAX).round();
                self.shared.set_opts(&id, |o| o.trim = dp);
                (self.send)(Cmd::Trim(id));
            }
            "utabErasedCount" => return Ok(json!(self.shared.menu.count(&id))),
            "utabErasedGet" => return Ok(Value::String(self.shared.menu.json(&id))),
            "utabErasedClear" => {
                self.shared.menu.clear(&id);
                let js = self.shared.menu.rules_script(&id);
                (self.send)(Cmd::Eval(id, js));
            }
            "utabErasedSet" => {
                let at = args.get(1).and_then(Value::as_f64).unwrap_or(0.0).max(0.0) as u64;
                if self.shared.menu.set(&id, at, args.get(2).and_then(Value::as_str).unwrap_or("")) {
                    let js = self.shared.menu.rules_script(&id);
                    (self.send)(Cmd::Eval(id, js));
                }
            }
            "utabGetState" => {
                let json = {
                    let s = self.shared.lock();
                    let page = s.pages.get(&id);
                    let out = json!({
                        "url": s.saved.get(&id).cloned().unwrap_or_default(),
                        "title": page.map(|p| p.title.clone()).unwrap_or_default(),
                        "ready": page.map(|p| p.ready).unwrap_or(false),
                        "error": page.map(|p| p.error.clone()).unwrap_or_default(),
                        "shown": s.shown.as_deref() == Some(id.as_str()),
                        "rev": 0,
                        "ea": self.shared.menu.at(&id)
                    });
                    out
                };
                (self.send)(Cmd::Poll(id));
                return Ok(Value::String(json.to_string()));
            }
            _ => return Err(format!("метод не поддерживается: {method}")),
        }
        Ok(Value::Null)
    }

    /// Сообщение кругового меню вкладки `id`.
    /// Начало сообщения и скрипт меню — для вкладок Claude.
    pub fn menu_setup(&self) -> (String, String) {
        (self.shared.menu.prefix(), self.shared.menu.init_script())
    }

    pub fn menu(&self, id: &str, body: &str) -> Vec<Act> {
        self.shared.menu.handle(id, body)
    }

    /// Скрипт с ответом меню; `value` — результат скрипта страницы приложения (JSON).
    pub fn menu_reply(&self, kind: &str, value: &str) -> String {
        self.shared.menu.reply(kind, value)
    }

    pub fn panel(&self, base: &Path) -> Panel {
        Panel {
            views: HashMap::new(),
            context: WebContext::new(Some(base.join(PROFILE_DIR))),
            own: HashMap::new(),
            shared: Arc::clone(&self.shared),
            current: None,
            rect: None,
            scale: 1.0,
            holes: Vec::new(),
            send: Arc::clone(&self.send),
            full: false,
            full_size: None,
            containers: HashMap::new(),
            floating: None,
        }
    }
}

fn to_wry(r: Rect) -> wry::Rect {
    wry::Rect {
        position: wry::dpi::PhysicalPosition::new(r.x, r.y).into(),
        size: wry::dpi::PhysicalSize::new(r.w, r.h).into(),
    }
}

fn offscreen(r: Rect) -> Rect {
    Rect { x: OFFSCREEN_X, ..r }
}

/// Дочерние WebView2 с сайтами; живут в потоке окна. Порядок полей важен: сначала закрываются WebView2, потом их WebContext.
pub struct Panel {
    views: HashMap<String, WebView>,
    context: WebContext,
    /// Отдельные профили: имя папки -> контекст.
    own: HashMap<String, WebContext>,
    shared: Arc<Shared>,
    current: Option<String>,
    rect: Option<Rect>,
    /// Масштаб экрана при последнем показе: нужен, чтобы спрятать вкладку, не меняя её ширину.
    scale: f64,
    holes: Vec<Hole>,
    send: Arc<dyn Fn(Cmd) + Send + Sync>,
    /// Текущая вкладка просит полный экран.
    full: bool,
    /// Размер окна, под который вкладка растянута сейчас (None — стоит на своём месте в странице).
    full_size: Option<(u32, u32)>,
    /// id вкладки -> окно-контейнер её WebView2 (переезжает в плавающее окно и обратно).
    containers: HashMap<String, usize>,
    /// Вкладка, чей контейнер сейчас в плавающем окне, и размер, под который он растянут.
    floating: Option<(String, std::cell::Cell<(u32, u32)>)>,
}

impl Panel {
    /// Cookie вкладки для адреса (своё скачивание в downloads.rs). Только из потока окна.
    pub fn cookies(&self, id: &str, url: &str) -> String {
        let Some(view) = self.views.get(id) else { return String::new() };
        view.cookies_for_url(url).map(|l| l.iter().map(|c| format!("{}={}", c.name(), c.value())).collect::<Vec<_>>().join("; ")).unwrap_or_default()
    }

    pub fn current(&self) -> Option<&str> {
        self.current.as_deref()
    }

    fn is_floating(&self, id: &str) -> bool {
        self.floating.as_ref().is_some_and(|f| f.0 == id)
    }

    /// Вкладка на экране и левый верхний угол её WebView2 в окне приложения (физические пиксели);
    /// угла нет, когда вкладка в плавающем окне.
    pub fn hint_target(&self, window: &tao::window::Window) -> Option<(String, Option<(f64, f64)>)> {
        let id = self.current.clone()?;
        let origin = if self.is_floating(&id) {
            None
        } else if self.full_size.is_some() {
            Some((0.0, 0.0))
        } else {
            self.rect.map(|r| self.place(window, &id, r)).map(|r| (r.x, r.y))
        };
        Some((id, origin))
    }

    pub fn eval(&self, id: &str, code: &str) {
        if let Some(v) = self.views.get(id) {
            let _ = v.evaluate_script(code);
        }
    }

    pub fn eval_result(&self, id: &str, code: &str, done: impl Fn(String) + Send + 'static) {
        if let Some(v) = self.views.get(id) {
            let _ = v.evaluate_script_with_callback(code, done);
        }
    }

    /// Имя сайта открытой страницы без «www.».
    pub fn host(&self, id: &str) -> String {
        let url = self.views.get(id).and_then(|v| v.url().ok()).unwrap_or_default();
        let host = url.split("//").nth(1).and_then(|s| s.split('/').next()).unwrap_or("");
        host.strip_prefix("www.").unwrap_or(host).to_string()
    }

    pub fn title(&self, id: &str) -> String {
        let t = self.shared.lock().pages.get(id).map(|p| p.title.clone()).unwrap_or_default();
        if t.is_empty() {
            "Видео".to_string()
        } else {
            t
        }
    }

    /// Переселить вкладку в окно `parent` (плавающее видео).
    pub fn attach_to(&mut self, _window: &tao::window::Window, id: &str, parent: *mut std::ffi::c_void) -> bool {
        let Some(&child) = self.containers.get(id) else { return false };
        if !self.views.contains_key(id) || !set_parent(child, parent as usize) {
            return false;
        }
        self.floating = Some((id.to_string(), std::cell::Cell::new((0, 0))));
        true
    }

    /// Растянуть переселённую вкладку на всё плавающее окно; true — размер изменился.
    pub fn fill(&self, id: &str, w: u32, h: u32) -> bool {
        let Some((fid, size)) = &self.floating else { return false };
        if fid != id || size.get() == (w, h) {
            return false;
        }
        let Some(v) = self.views.get(id) else { return false };
        size.set((w, h));
        let _ = v.set_bounds(to_wry(Rect { x: 0.0, y: 0.0, w: w as f64, h: h as f64 }));
        true
    }

    /// Вернуть вкладку из плавающего окна: на своё место, если она открыта, иначе за край.
    pub fn detach(&mut self, window: &tao::window::Window, id: &str) {
        if !self.is_floating(id) {
            return;
        }
        self.floating = None;
        if let Some(&child) = self.containers.get(id) {
            set_parent(child, main_handle(window));
        }
        if let (Some(v), Some(r)) = (self.views.get(id), self.rect) {
            let r = self.place(window, id, r);
            if self.current.as_deref() == Some(id) {
                let _ = v.set_bounds(to_wry(r));
                self.cut(window);
            } else {
                let _ = v.set_bounds(to_wry(offscreen(r)));
            }
        }
    }

    pub fn apply(&mut self, window: &tao::window::Window, cmd: Cmd) {
        match cmd {
            Cmd::Show(id, home, r) => self.show(window, id, &home, r),
            Cmd::Hide => self.hide(),
            Cmd::Holes(h) => {
                self.holes = h;
                self.cut(window);
            }
            Cmd::Go(id, url) => {
                if let Some(v) = self.views.get(&id) {
                    let _ = v.load_url(&url);
                }
            }
            Cmd::Reload(id) => {
                if let Some(v) = self.views.get(&id) {
                    let _ = v.evaluate_script("location.reload();");
                }
            }
            Cmd::Remove(id) => {
                if self.current.as_deref() == Some(id.as_str()) {
                    self.current = None;
                    self.full = false;
                    self.full_size = None;
                }
                self.views.remove(&id);
                self.containers.remove(&id);
            }
            Cmd::Trim(id) => {
                if self.current.as_deref() == Some(id.as_str()) && self.full_size.is_none() && !self.is_floating(&id) {
                    if let (Some(v), Some(r)) = (self.views.get(&id), self.rect) {
                        let _ = v.set_bounds(to_wry(self.place(window, &id, r)));
                        self.cut(window);
                    }
                }
            }
            Cmd::Recreate(id) => {
                self.poll(&id); // место на сайте переживает пересоздание
                if self.current.as_deref() == Some(id.as_str()) {
                    self.current = None;
                    self.full = false;
                    self.full_size = None;
                }
                self.views.remove(&id);
                self.containers.remove(&id);
                // контексты закрытых профилей больше не нужны (своя WebView2 этой вкладки уже закрыта)
                let used = self.shared.opts(&id).own;
                let prefix = format!("{id}_");
                self.own.retain(|name, _| !name.starts_with(&prefix) || *name == used);
            }
            Cmd::Poll(id) => self.poll(&id),
            Cmd::Overlay(..) => {} // разбирает island.rs (main.rs)
            Cmd::Menu(..) => {}    // разбирает main.rs
            Cmd::Eval(id, js) => self.eval(&id, &js),
            Cmd::Full(id, on) => {
                if self.current.as_deref() == Some(id.as_str()) {
                    self.full = on;
                }
            }
        }
    }

    fn poll(&self, id: &str) {
        if let Some(url) = self.views.get(id).and_then(|v| v.url().ok()) {
            self.shared.remember(id, &url);
        }
    }

    pub fn is_full(&self) -> bool {
        self.full
    }

    /// Попросить сайт выйти из полного экрана (окно закрывают, вкладку прячут).
    pub fn leave_full(&mut self) {
        if !self.full {
            return;
        }
        self.full = false;
        if let Some(v) = self.current.as_ref().and_then(|id| self.views.get(id)) {
            let _ = v.evaluate_script("if (document.fullscreenElement) document.exitFullscreen();");
        }
    }

    /// Растянуть вкладку на всё окно или вернуть на место. Зовётся из цикла окна: размер окна меняется не мгновенно.
    pub fn fit(&mut self, window: &tao::window::Window) {
        let size = window.inner_size();
        if self.full && (size.width == 0 || size.height == 0 || self.full_size == Some((size.width, size.height))) {
            return;
        }
        if !self.full && self.full_size.is_none() {
            return;
        }
        if self.current.as_deref().is_some_and(|id| self.is_floating(id)) {
            self.full_size = None;
            return;
        }
        let Some(r) = self.rect else { return };
        let Some(v) = self.current.as_ref().and_then(|id| self.views.get(id)) else { return };
        let placed = self.current.as_deref().map_or(r, |id| self.place(window, id, r));
        if self.full {
            if self.full_size.is_none() {
                holes::apply(window, placed, &[]); // «окна» под кнопки убираются, пока вкладка ещё на своём месте
            }
            let _ = v.set_bounds(to_wry(Rect { x: 0.0, y: 0.0, w: size.width as f64, h: size.height as f64 }));
            let _ = v.focus(); // чтобы Esc и пробел доходили до плеера
            self.full_size = Some((size.width, size.height));
        } else {
            let _ = v.set_bounds(to_wry(placed));
            self.full_size = None;
            self.cut(window);
        }
    }

    pub fn hide(&mut self) {
        self.leave_full();
        self.full_size = None;
        let Some(id) = self.current.take() else { return };
        self.poll(&id);
        self.eval(&id, SAVE_PLACE);
        if self.is_floating(&id) {
            return;
        }
        if let (Some(v), Some(r)) = (self.views.get(&id), self.rect) {
            // та же ширина, что на экране (с «Обрезкой полей»): иначе страница перестраивается и место на ней сбивается
            let c = (self.shared.opts(&id).trim * self.scale).round();
            let _ = v.set_bounds(to_wry(offscreen(Rect { x: r.x - c, w: r.w + c * 2.0, ..r })));
        }
    }

    fn show(&mut self, window: &tao::window::Window, id: String, home: &str, r: Rect) {
        let returning = self.current.as_deref() != Some(id.as_str());
        if returning {
            self.hide();
        }
        self.scale = window.scale_factor();
        self.current = Some(id.clone());
        self.rect = Some(r);
        if let Some(v) = self.views.get(&id) {
            let _ = v.set_background_color(crate::bridge::page_background()); // тему могли сменить
            // во весь экран: новое место только запоминается (self.rect), на него вкладка вернётся после выхода
            if self.full_size.is_none() {
                let _ = v.set_bounds(to_wry(self.place(window, &id, r)));
                self.cut(window);
            }
            if returning {
                let _ = v.evaluate_script(RESTORE_PLACE);
            }
            return;
        }
        // замок отпускается до создания WebView2: оно крутит цикл сообщений и зовёт обработчики
        let url = self.shared.lock().saved.get(&id).cloned().unwrap_or_else(|| home.to_string());
        self.shared.lock().pages.insert(id.clone(), Page::default());
        match self.create(window, &id, &url, r) {
            Ok(v) => {
                if let Some(h) = container_of(&v) {
                    self.containers.insert(id.clone(), h);
                }
                self.views.insert(id, v);
                self.cut(window);
            }
            Err(e) => {
                if let Some(p) = self.shared.lock().pages.get_mut(&id) {
                    p.error = e;
                }
            }
        }
    }

    /// На сколько физических пикселей страница вкладки шире видимой области с каждой стороны.
    fn crop(&self, window: &tao::window::Window, id: &str) -> f64 {
        (self.shared.opts(id).trim * window.scale_factor()).round()
    }

    /// Где стоит WebView2 вкладки, если видимая область — `r`.
    fn place(&self, window: &tao::window::Window, id: &str, r: Rect) -> Rect {
        let c = self.crop(window, id);
        Rect { x: r.x - c, w: r.w + c * 2.0, ..r }
    }

    /// Вырезать окна в той вкладке, что сейчас на экране.
    fn cut(&self, window: &tao::window::Window) {
        if self.full_size.is_some() || self.current.as_deref().is_some_and(|id| self.is_floating(id)) {
            return;
        }
        let Some(id) = self.current.as_deref().filter(|id| self.views.contains_key(*id)) else { return };
        if let Some(r) = self.rect {
            holes::apply_cropped(window, self.place(window, id, r), self.crop(window, id), &self.holes);
        }
    }

    fn create(&mut self, window: &tao::window::Window, id: &str, url: &str, r: Rect) -> Result<WebView, String> {
        let (loaded, titled) = (Arc::clone(&self.shared), Arc::clone(&self.shared));
        let (id_loaded, id_titled) = (id.to_string(), id.to_string());
        let overlay = Arc::clone(&self.send);
        let id_overlay = id.to_string();
        let menu_prefix = self.shared.menu.prefix();
        let menu_script = self.shared.menu.init_script();
        let bounds = self.place(window, id, r);
        let own = self.shared.opts(id).own;
        let context = if own.is_empty() {
            &mut self.context
        } else {
            let dir = self.shared.base.join(OWN_DIR).join(&own);
            self.own.entry(own).or_insert_with(|| WebContext::new(Some(dir)))
        };
        let ads = Arc::clone(&self.send);
        let source = format!("site:{id}");
        let curtain = holes::curtain_script(crate::bridge::page_background()).unwrap_or_default();
        block_ads(WebViewBuilder::with_web_context(context), &self.shared.browser_args)
            // только кнопки плавающего окна видео и круговое меню (с ключом запуска): остальные сообщения страницы отбрасываются
            .with_ipc_handler(move |req: wry::http::Request<String>| {
                if let Some(cmd) = req.body().strip_prefix("ltv:").filter(|c| c.len() <= 32) {
                    overlay(Cmd::Overlay(id_overlay.clone(), cmd.to_string()));
                } else if let Some(msg) = req.body().strip_prefix(menu_prefix.as_str()).filter(|m| m.len() <= sitemenu::MAX_MESSAGE) {
                    overlay(Cmd::Menu(id_overlay.clone(), msg.to_string()));
                }
            })
            .with_bounds(to_wry(bounds))
            .with_devtools(true)
            .with_clipboard(true)
            // Щипок тачпада и Ctrl+колесо масштабируют сайт (как на «Столе»): без этого wry выключает масштаб WebView2.
            .with_hotkeys_zoom(true)
            .with_initialization_script(PAGE_SCRIPT)
            .with_initialization_script(PULL_SCRIPT)
            .with_initialization_script(holes::NO_SCROLLBAR_SCRIPT)
            .with_initialization_script(holes::FILL_BACKGROUND_SCRIPT)
            .with_background_color(crate::bridge::page_background())
            .with_initialization_script(&curtain)
            .with_initialization_script(&menu_script)
            .with_navigation_handler(|url: String| is_allowed_navigation(&url))
            .with_download_started_handler(move |url: String, path: &mut std::path::PathBuf| crate::downloads::on_started(&source, url, path))
            .with_download_completed_handler(|url: String, _path: Option<std::path::PathBuf>, success: bool| crate::downloads::on_completed(&url, success))
            .with_on_page_load_handler(move |event: PageLoadEvent, url: String| {
                // скрипт сам не запускается второй раз на той же странице
                if !loaded.opts(&id_loaded).ads_shown {
                    ads(Cmd::Eval(id_loaded.clone(), ad_script().to_string()));
                }
                if matches!(event, PageLoadEvent::Finished) {
                    if let Some(p) = loaded.lock().pages.get_mut(&id_loaded) {
                        p.ready = true;
                    }
                    loaded.remember(&id_loaded, &url);
                }
            })
            .with_document_title_changed_handler(move |title: String| {
                if let Some(p) = titled.lock().pages.get_mut(&id_titled) {
                    p.title = title;
                }
            })
            // без with_url: сначала ставится скрипт кадров, потом открывается сайт — иначе первая страница могла загрузиться без него
            .build_as_child(window)
            .and_then(|v| {
                crate::traffic::watch(&v, "Сайты");
                watch_fullscreen(&v, id, Arc::clone(&self.send));
                add_frames_script(&v);
                v.load_url(url)?;
                Ok(v)
            })
            .map_err(|e| format!("Не удалось открыть сайт: {e}"))
    }
}

#[cfg(windows)]
fn block_ads<'a>(builder: WebViewBuilder<'a>, args: &str) -> WebViewBuilder<'a> {
    use wry::WebViewBuilderExtWindows;
    builder.with_additional_browser_args(args)
}

#[cfg(not(windows))]
fn block_ads<'a>(builder: WebViewBuilder<'a>, _: &str) -> WebViewBuilder<'a> {
    builder
}

/// Окно-контейнер, в котором wry держит дочернюю WebView2.
#[cfg(windows)]
fn container_of(view: &WebView) -> Option<usize> {
    use wry::WebViewExtWindows;
    // SAFETY: вызов COM в потоке окна, где создана эта WebView2.
    unsafe {
        let mut h = Default::default();
        view.controller().ParentWindow(&mut h).ok()?;
        Some(h.0 as usize)
    }
}

#[cfg(not(windows))]
fn container_of(_: &WebView) -> Option<usize> {
    None
}

#[cfg(windows)]
fn set_parent(child: usize, parent: usize) -> bool {
    #[link(name = "user32")]
    extern "system" {
        fn SetParent(child: *mut std::ffi::c_void, parent: *mut std::ffi::c_void) -> *mut std::ffi::c_void;
        fn SetWindowRgn(hwnd: *mut std::ffi::c_void, rgn: *mut std::ffi::c_void, redraw: i32) -> i32;
    }
    // SAFETY: оба окна принадлежат потоку окна и живы, пока жива Panel.
    unsafe {
        let child = child as *mut std::ffi::c_void;
        SetWindowRgn(child, std::ptr::null_mut(), 1); // вырезы под кнопки приложения в другом окне не нужны
        !SetParent(child, parent as *mut std::ffi::c_void).is_null()
    }
}

#[cfg(not(windows))]
fn set_parent(_: usize, _: usize) -> bool {
    false
}

#[cfg(windows)]
fn main_handle(window: &tao::window::Window) -> usize {
    use tao::platform::windows::WindowExtWindows;
    window.hwnd() as usize
}

#[cfg(not(windows))]
fn main_handle(_: &tao::window::Window) -> usize {
    0
}

/// Скрипт во все кадры, в том числе чужих сайтов: обычный initialization script wry работает только в самой странице.
#[cfg(windows)]
fn add_frames_script(view: &WebView) {
    use webview2_com::AddScriptToExecuteOnDocumentCreatedCompletedHandler;
    use wry::WebViewExtWindows;

    let script = windows_core::HSTRING::from(crate::island::frames_script());
    // SAFETY: вызовы COM в потоке окна, где создана эта WebView2.
    let _ = unsafe {
        (|| -> windows_core::Result<()> {
            view.controller().CoreWebView2()?.AddScriptToExecuteOnDocumentCreated(
                &script,
                &AddScriptToExecuteOnDocumentCreatedCompletedHandler::create(Box::new(|_, _| Ok(()))),
            )
        })()
    };
}

#[cfg(not(windows))]
fn add_frames_script(_: &WebView) {}

/// Плеер сайта просит полный экран: сама дочерняя WebView2 растягивает видео только внутри себя, остальное делает приложение.
#[cfg(windows)]
fn watch_fullscreen(view: &WebView, id: &str, send: Arc<dyn Fn(Cmd) + Send + Sync>) {
    use webview2_com::ContainsFullScreenElementChangedEventHandler;
    use wry::WebViewExtWindows;

    let id = id.to_string();
    // SAFETY: вызовы COM в потоке окна, где создана эта WebView2.
    let _ = unsafe {
        (|| -> windows_core::Result<()> {
            let mut token = Default::default();
            view.controller().CoreWebView2()?.add_ContainsFullScreenElementChanged(
                &ContainsFullScreenElementChangedEventHandler::create(Box::new(move |core, _| {
                    let Some(core) = core else { return Ok(()) };
                    let mut on = Default::default();
                    core.ContainsFullScreenElement(&mut on)?;
                    send(Cmd::Full(id.clone(), on.as_bool()));
                    Ok(())
                })),
                &mut token,
            )
        })()
    };
}

#[cfg(not(windows))]
fn watch_fullscreen(_: &WebView, _: &str, _: Arc<dyn Fn(Cmd) + Send + Sync>) {}

#[cfg(test)]
mod tests {
    use super::*;

    fn bridge() -> (Arc<UtabBridge>, Arc<Mutex<Vec<Cmd>>>, PathBuf) {
        let dir = std::env::temp_dir().join(format!("lt-utab-{}-{:?}", std::process::id(), std::thread::current().id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let log: Arc<Mutex<Vec<Cmd>>> = Arc::default();
        let sink = Arc::clone(&log);
        (UtabBridge::new(&dir, Arc::new(move |c| sink.lock().unwrap().push(c))), log, dir)
    }

    #[test]
    fn show_and_bad_calls() {
        let (b, log, _) = bridge();
        let args = [json!("u1"), json!("https://example.com"), json!(1), json!(2), json!(300), json!(400)];
        b.handle_sync("utabShow", &args).unwrap();
        assert_eq!(log.lock().unwrap().len(), 1);
        assert!(b.handle_sync("utabGo", &[json!("u1"), json!("http://lt.localhost/")]).is_err());
        assert!(b.handle_sync("utabReload", &[json!("../x")]).is_err());
        assert_eq!(log.lock().unwrap().len(), 1);
    }

    #[test]
    fn options_are_kept_and_reset() {
        let (b, log, dir) = bridge();
        let get = |b: &UtabBridge, m: &str| b.handle_sync(m, &[json!("u1")]).unwrap();
        assert_eq!(get(&b, "utabAdHideGet"), json!(true));
        assert_eq!(get(&b, "utabOwnLoginGet"), json!(false));
        b.handle_sync("utabAdHide", &[json!("u1"), json!(false)]).unwrap();
        b.handle_sync("utabOwnLogin", &[json!("u1"), json!(true)]).unwrap();
        b.handle_sync("utabTrimDp", &[json!("u1"), json!(99)]).unwrap();
        assert_eq!(log.lock().unwrap()[1], Cmd::Recreate("u1".to_string()));
        let again = UtabBridge::new(&dir, Arc::new(|_: Cmd| {}));
        assert_eq!(get(&again, "utabAdHideGet"), json!(false));
        assert_eq!(get(&again, "utabOwnLoginGet"), json!(true));
        assert_eq!(get(&again, "utabTrimDpGet").as_f64(), Some(TRIM_MAX));
        again.handle_sync("utabRemove", &[json!("u1")]).unwrap();
        assert_eq!(get(&again, "utabOwnLoginGet"), json!(false));
    }

    #[test]
    fn ad_script_is_taken_from_kotlin() {
        assert!(ad_script().starts_with("(function(){"));
        assert!(ad_script().trim_end().ends_with("})();"));
    }

    #[test]
    fn place_is_remembered_and_removed() {
        let (b, _, dir) = bridge();
        b.handle_sync("utabGo", &[json!("u1"), json!("https://example.com/a")]).unwrap();
        let again = UtabBridge::new(&dir, Arc::new(|_: Cmd| {}));
        let state = again.handle_sync("utabGetState", &[json!("u1")]).unwrap();
        assert!(state.as_str().unwrap().contains("https://example.com/a"));
        again.handle_sync("utabRemove", &[json!("u1")]).unwrap();
        assert!(!std::fs::read_to_string(dir.join(SAVED_FILE)).unwrap().contains("example.com"));
    }
}
