// Версия: 2.0 (24.12) — полноэкранный режим приложения стал настоящим (системным): окно занимает весь монитор, панель задач
// не выезжает от мыши и появляется только по клавише Win (вместе с «Пуском»), размер окна при этом не меняется.
// Убраны метка `NonRudeHWND` и подгонка под рабочую область. Откат: fullscreen.rs 1.2.
// Версия: 1.2 (24.12) — режим `video` для плееров на сайтах: весь монитор вместе с панелью задач. Откат: fullscreen.rs 1.1.
// Версия: 1.1 (23.12) — окно занимает рабочую область целиком: раньше при скрытой панели задач снизу оставался 1 пиксель, и в нём
// была видна полоска обоев. Теперь вместо этого на окно ставится свойство `NonRudeHWND`: Windows не считает его полноэкранным,
// и автоскрытая панель задач по-прежнему выезжает. Откат: fullscreen.rs 1.0.
// Версия: 1.0 (21.12) — полноэкранный режим окна: без рамки и кнопок заголовка, по рабочей области монитора.
// Это не «настоящий» fullscreen: окно сворачивается и разворачивается как обычно, а автоскрытая панель задач выезжает,
// если подвести мышь к краю.

use tao::window::Window;

#[derive(Default)]
pub struct Fullscreen {
    /// Режим включён кнопкой приложения.
    app: bool,
    /// Плеер на вкладке-сайте развёрнут во весь экран.
    video: bool,
    /// Окно сейчас в полном экране.
    applied: bool,
    /// Перед входом окно было развёрнуто — вернуть это после выхода.
    maximized: bool,
}

impl Fullscreen {
    /// Видео на сайте во весь экран. Если режим приложения включён, после видео окно остаётся на весь экран.
    pub fn video(&mut self, window: &Window, on: bool) {
        if on != self.video {
            self.video = on;
            self.apply(window);
        }
    }

    pub fn set(&mut self, window: &Window, on: bool) {
        if on != self.app {
            self.app = on;
            self.apply(window);
        }
    }

    /// Системный полный экран: Windows сама убирает панель задач под окно, пока оно активно, и показывает её по Win.
    fn apply(&mut self, window: &Window) {
        let want = self.app || self.video;
        if want == self.applied {
            return;
        }
        self.applied = want;
        if want {
            self.maximized = window.is_maximized();
            if self.maximized {
                window.set_maximized(false);
            }
            window.set_fullscreen(Some(tao::window::Fullscreen::Borderless(None)));
        } else {
            window.set_fullscreen(None);
            if self.maximized {
                window.set_maximized(true);
            }
        }
    }

    /// Держит окно по размеру монитора. Зовётся по таймеру: могли сменить разрешение или масштаб, отключить монитор.
    #[cfg(windows)]
    pub fn fit(&self, window: &Window) {
        use tao::platform::windows::WindowExtWindows;
        if !self.applied || !window.is_visible() || window.is_minimized() {
            return;
        }
        win::fit(window.hwnd() as *mut std::ffi::c_void);
    }

    #[cfg(not(windows))]
    pub fn fit(&self, _window: &Window) {}
}

#[cfg(windows)]
mod win {
    use std::ffi::c_void;

    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    struct Rect {
        left: i32,
        top: i32,
        right: i32,
        bottom: i32,
    }

    #[repr(C)]
    struct MonitorInfo {
        size: u32,
        monitor: Rect,
        work: Rect,
        flags: u32,
    }

    #[link(name = "user32")]
    extern "system" {
        fn MonitorFromWindow(hwnd: *mut c_void, flags: u32) -> *mut c_void;
        fn GetMonitorInfoW(monitor: *mut c_void, info: *mut MonitorInfo) -> i32;
        fn GetWindowRect(hwnd: *mut c_void, rect: *mut Rect) -> i32;
        fn SetWindowPos(hwnd: *mut c_void, after: *mut c_void, x: i32, y: i32, cx: i32, cy: i32, flags: u32) -> i32;
    }

    const NEAREST: u32 = 2; // MONITOR_DEFAULTTONEAREST
    const FLAGS: u32 = 0x0004 | 0x0010 | 0x0020; // SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED

    pub fn fit(hwnd: *mut c_void) {
        let mut info = MonitorInfo {
            size: std::mem::size_of::<MonitorInfo>() as u32,
            monitor: Rect::default(),
            work: Rect::default(),
            flags: 0,
        };
        let mut now = Rect::default();
        // SAFETY: hwnd принадлежит живому окну этого потока, структуры размечены как в WinAPI.
        unsafe {
            if GetMonitorInfoW(MonitorFromWindow(hwnd, NEAREST), &mut info) == 0 || GetWindowRect(hwnd, &mut now) == 0 {
                return;
            }
            let area = |r: Rect| (r.left, r.top, r.right, r.bottom);
            let t = area(info.monitor);
            if area(now) != t {
                SetWindowPos(hwnd, std::ptr::null_mut(), t.0, t.1, t.2 - t.0, t.3 - t.1, FLAGS);
            }
        }
    }
}
