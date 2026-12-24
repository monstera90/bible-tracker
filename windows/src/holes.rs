// Версия: 1.4 (24.12) — curtain_script: в тёмной теме сайт прикрыт тёмной «шторкой», пока не нарисует свои стили. Откат: holes.rs 1.3 (и usertabs.rs 2.2).
// Версия: 1.3 (24.12) — FILL_BACKGROUND_SCRIPT: белый фон загруженной странице без своего фона. Откат: holes.rs 1.2.
// Версия: 1.2 (24.12) — apply_cropped: срезает боковые края вкладки (бегунок «Обрезка полей»). Откат: holes.rs 1.1 (и usertabs.rs 2.0).
// Версия: 1.1 (21.12) — «окно» на 1 CSS-px шире кнопки: рамка и сглаженные углы кнопки не обрезаются; NO_SCROLLBAR_SCRIPT прячет полосы прокрутки на сайтах. Откат: holes.rs 1.0 (и usertabs.rs 1.1, claude.rs 1.7).
// Версия: 1.0 (21.12) — «окна» под кнопки нижнего ряда в дочерних WebView2 (вкладки Claude и «Интернет»), как setHoles в UserTabs.kt:
// сайт растянут под ряд кнопок, а в местах кнопок его окно вырезано (SetWindowRgn) — видно и нажимается то, что под ним, то есть страница приложения.
// Откат: убрать mod holes из main.rs и вернуть claude.rs / usertabs.rs прежних версий.

use crate::claude::Rect;

/// Окно в физических пикселях относительно страницы приложения; r — скругление углов.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Hole {
    pub rect: Rect,
    pub r: f64,
}

/// Больше окон не бывает (кнопки ряда и пункты выбора архива).
const MAX_HOLES: usize = 8;
/// Скругление по умолчанию в CSS-пикселях (как в APK).
const RADIUS: f64 = 8.0;

/// Запас вокруг кнопки в CSS-пикселях: край окна (SetWindowRgn) не сглаживается и без запаса режет рамку кнопки.
const GROW: f64 = 1.0;

/// Подложка WebView2 в тёмной теме тёмная (bridge::page_background): загруженной странице без своего фона возвращает белый.
pub const FILL_BACKGROUND_SCRIPT: &str = r##"
(function () {
  if (window !== window.top) return;
  window.addEventListener("load", function () {
    var d = document.documentElement, b = document.body;
    if (!d || !b) return;
    function none(e) { var s = getComputedStyle(e); return s.backgroundColor === "rgba(0, 0, 0, 0)" && s.backgroundImage === "none"; }
    if (String(getComputedStyle(d).colorScheme).indexOf("dark") < 0 && none(d) && none(b)) d.style.backgroundColor = "#fff";
  });
})();
"##;

/// Тёмная тема: сам сайт может сначала нарисоваться белым и лишь потом стать тёмным. До этого момента он прикрыт
/// «шторкой» цвета темы (нажатия проходят сквозь неё). Шторка снимается, когда у страницы появился тёмный фон,
/// после полной загрузки, а в крайнем случае через 3 с после разбора страницы (8 с от начала). Светлая тема — None.
pub fn curtain_script((r, g, b, _): (u8, u8, u8, u8)) -> Option<String> {
    ((r, g, b) != (255, 255, 255)).then(|| CURTAIN_JS.replace("__BG__", &format!("#{r:02x}{g:02x}{b:02x}")))
}

const CURTAIN_JS: &str = r##"
(function () {
  if (window !== window.top || !/^https?:$/.test(location.protocol)) return;
  try {
    var s = new CSSStyleSheet();
    s.replaceSync("html::after{content:'' !important;display:block !important;position:fixed !important;inset:0 !important;" +
      "background:__BG__ !important;opacity:1 !important;z-index:2147483647 !important;pointer-events:none !important}" +
      "html{background-color:__BG__}");
    document.adoptedStyleSheets = Array.from(document.adoptedStyleSheets).concat(s);
    var timer = 0;
    var open = function () {
      clearInterval(timer);
      document.adoptedStyleSheets = Array.from(document.adoptedStyleSheets).filter(function (x) { return x !== s; });
    };
    var dark = function (e) {
      var c = e && getComputedStyle(e).backgroundColor.match(/[\d.]+/g);
      return !!c && (c.length < 4 || +c[3] > 0.9) && 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] < 70;
    };
    document.addEventListener("DOMContentLoaded", function () {
      var n = 0;
      timer = setInterval(function () { if (dark(document.body) || ++n >= 60) open(); }, 50);
    });
    window.addEventListener("load", function () { setTimeout(open, 300); });
    setTimeout(open, 8000);
  } catch (e) {}
})();
"##;

/// Прячет полосы прокрутки на чужом сайте (колесо, тачпад и клавиши прокручивают как раньше).
/// adoptedStyleSheets не блокируется CSP сайта; сайт может заменить список — поэтому проверяем повторно.
pub const NO_SCROLLBAR_SCRIPT: &str = r#"
(function () {
  try {
    var s = new CSSStyleSheet();
    s.replaceSync("*{scrollbar-width:none !important}*::-webkit-scrollbar{display:none !important}");
    var add = function () {
      if (document.adoptedStyleSheets.indexOf(s) < 0) document.adoptedStyleSheets = Array.from(document.adoptedStyleSheets).concat(s);
    };
    add();
    setInterval(add, 2000);
  } catch (e) {}
})();
"#;

/// «x,y,w,h[,r];…» в CSS-пикселях; k — devicePixelRatio страницы. Негодные части пропускаются.
pub fn parse(spec: &str, k: f64) -> Vec<Hole> {
    let k = if k.is_finite() && k > 0.0 && k <= 16.0 { k } else { 1.0 };
    spec.split(';')
        .filter_map(|part| {
            let n: Vec<f64> = part.split(',').filter_map(|v| v.trim().parse::<f64>().ok()).filter(|v| v.is_finite()).collect();
            if n.len() < 4 || n[2] <= 0.0 || n[3] <= 0.0 {
                return None;
            }
            let r = n.get(4).copied().unwrap_or(RADIUS).max(0.0);
            let rect = Rect { x: (n[0] - GROW) * k, y: (n[1] - GROW) * k, w: (n[2] + GROW * 2.0) * k, h: (n[3] + GROW * 2.0) * k };
            Some(Hole { rect, r: if r > 0.0 { (r + GROW) * k } else { 0.0 } })
        })
        .take(MAX_HOLES)
        .collect()
}

/// Вырезать окна в дочерней WebView2, стоящей на месте `view`; пустой список возвращает ей целый прямоугольник.
#[cfg(windows)]
pub fn apply(window: &tao::window::Window, view: Rect, holes: &[Hole]) {
    apply_cropped(window, view, 0.0, holes);
}

#[cfg(not(windows))]
pub fn apply(_window: &tao::window::Window, _view: Rect, _holes: &[Hole]) {}

/// То же, но с обеих боковых сторон WebView2 ещё срезается по `crop` физических пикселей.
#[cfg(windows)]
pub fn apply_cropped(window: &tao::window::Window, view: Rect, crop: f64, holes: &[Hole]) {
    use tao::platform::windows::WindowExtWindows;
    win::apply(window.hwnd() as *mut std::ffi::c_void, view, crop, holes);
}

#[cfg(not(windows))]
pub fn apply_cropped(_window: &tao::window::Window, _view: Rect, _crop: f64, _holes: &[Hole]) {}

#[cfg(windows)]
mod win {
    use std::ffi::c_void;
    use std::ptr::null_mut;

    use super::Hole;
    use crate::claude::Rect;

    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct WinRect {
        left: i32,
        top: i32,
        right: i32,
        bottom: i32,
    }

    #[repr(C)]
    #[derive(Default)]
    struct Point {
        x: i32,
        y: i32,
    }

    #[link(name = "user32")]
    extern "system" {
        fn FindWindowExW(parent: *mut c_void, after: *mut c_void, class: *const u16, title: *const u16) -> *mut c_void;
        fn GetWindowRect(hwnd: *mut c_void, rect: *mut WinRect) -> i32;
        fn ClientToScreen(hwnd: *mut c_void, point: *mut Point) -> i32;
        fn SetWindowRgn(hwnd: *mut c_void, rgn: *mut c_void, redraw: i32) -> i32;
    }

    #[link(name = "gdi32")]
    extern "system" {
        fn CreateRectRgn(l: i32, t: i32, r: i32, b: i32) -> *mut c_void;
        fn CreateRoundRectRgn(l: i32, t: i32, r: i32, b: i32, w: i32, h: i32) -> *mut c_void;
        fn CombineRgn(to: *mut c_void, a: *mut c_void, b: *mut c_void, mode: i32) -> i32;
        fn DeleteObject(obj: *mut c_void) -> i32;
    }

    const RGN_DIFF: i32 = 4;

    fn px(v: f64) -> i32 {
        v.round() as i32
    }

    /// Прямое дочернее окно (контейнер WebView2 от wry), стоящее ровно на этом месте. Спрятанные стоят за краем и не совпадают.
    unsafe fn child_at(parent: *mut c_void, view: Rect) -> Option<*mut c_void> {
        let mut origin = Point::default();
        if ClientToScreen(parent, &mut origin) == 0 {
            return None;
        }
        let near = |a: i32, b: f64| (a - px(b)).abs() <= 2;
        let mut child = null_mut();
        loop {
            child = FindWindowExW(parent, child, std::ptr::null(), std::ptr::null());
            if child.is_null() {
                return None;
            }
            let mut r = WinRect::default();
            if GetWindowRect(child, &mut r) != 0
                && near(r.left - origin.x, view.x)
                && near(r.top - origin.y, view.y)
                && near(r.right - r.left, view.w)
                && near(r.bottom - r.top, view.h)
            {
                return Some(child);
            }
        }
    }

    pub fn apply(parent: *mut c_void, view: Rect, crop: f64, holes: &[Hole]) {
        // SAFETY: parent — живое окно этого потока; области GDI либо удаляются здесь, либо переходят окну (SetWindowRgn).
        unsafe {
            let Some(child) = child_at(parent, view) else { return };
            if holes.is_empty() && crop <= 0.0 {
                SetWindowRgn(child, null_mut(), 1);
                return;
            }
            let right = if crop > 0.0 { px(view.w - crop) } else { px(view.w) + 1 };
            let all = CreateRectRgn(px(crop), 0, right, px(view.h) + 1);
            for hole in holes {
                let (l, t) = (hole.rect.x - view.x, hole.rect.y - view.y);
                let d = px(hole.r * 2.0);
                let cut = CreateRoundRectRgn(px(l), px(t), px(l + hole.rect.w) + 1, px(t + hole.rect.h) + 1, d, d);
                CombineRgn(all, all, cut, RGN_DIFF);
                DeleteObject(cut);
            }
            if SetWindowRgn(child, all, 1) == 0 {
                DeleteObject(all);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_and_scales() {
        let h = parse("10,20,30,40;1,2,3,4,0;мусор;5,5,0,5", 1.5);
        assert_eq!(h.len(), 2);
        assert_eq!(h[0], Hole { rect: Rect { x: 13.5, y: 28.5, w: 48.0, h: 63.0 }, r: 13.5 });
        assert_eq!(h[1].r, 0.0);
        assert!(parse("", 1.0).is_empty());
    }
}
