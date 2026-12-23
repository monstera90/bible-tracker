// Версия: 1.2 (24.12) — режим `video` для плееров на сайтах: весь монитор вместе с панелью задач. Откат: fullscreen.rs 1.1.
// Версия: 1.1 (23.12) — окно занимает рабочую область целиком: раньше при скрытой панели задач снизу оставался 1 пиксель, и в нём
// была видна полоска обоев. Теперь вместо этого на окно ставится свойство `NonRudeHWND`: Windows не считает его полноэкранным,
// и автоскрытая панель задач по-прежнему выезжает. Откат: fullscreen.rs 1.0.
// Версия: 1.0 (21.12) — полноэкранный режим окна: без рамки и кнопок заголовка, по рабочей области монитора.
// Это не «настоящий» fullscreen: окно сворачивается и разворачивается как обычно, а автоскрытая панель задач выезжает,
// если подвести мышь к краю.

use tao::window::Window;

/// Каким окно было до входа в режим.
struct Saved {
    maximized: bool,
    position: Option<tao::dpi::PhysicalPosition<i32>>,
    size: tao::dpi::PhysicalSize<u32>,
}

#[derive(Default)]
pub struct Fullscreen {
    saved: Option<Saved>,
    video: bool,
}

impl Fullscreen {
    /// Настоящий полный экран для видео: весь монитор, панель задач скрыта. После выхода окно такое же, как было
    /// (в том числе в режиме без рамки, включённом кнопкой приложения).
    pub fn video(&mut self, window: &Window, on: bool) {
        if on == self.video {
            return;
        }
        self.video = on;
        #[cfg(windows)]
        if self.saved.is_some() {
            use tao::platform::windows::WindowExtWindows;
            win::non_rude(window.hwnd() as *mut std::ffi::c_void, !on);
        }
        window.set_fullscreen(on.then(|| tao::window::Fullscreen::Borderless(None)));
    }

    pub fn set(&mut self, window: &Window, on: bool) {
        if on == self.saved.is_some() {
            return;
        }
        if on {
            let maximized = window.is_maximized();
            if maximized {
                window.set_maximized(false);
            }
            self.saved = Some(Saved { maximized, position: window.outer_position().ok(), size: window.inner_size() });
            #[cfg(windows)]
            {
                use tao::platform::windows::WindowExtWindows;
                window.set_undecorated_shadow(false);
                win::non_rude(window.hwnd() as *mut std::ffi::c_void, true); // до изменения размера
            }
            window.set_decorations(false);
            window.set_resizable(false);
            self.fit(window);
        } else if let Some(s) = self.saved.take() {
            #[cfg(windows)]
            {
                use tao::platform::windows::WindowExtWindows;
                win::non_rude(window.hwnd() as *mut std::ffi::c_void, false);
            }
            window.set_decorations(true);
            window.set_resizable(true);
            window.set_inner_size(s.size);
            if let Some(p) = s.position {
                window.set_outer_position(p);
            }
            if s.maximized {
                window.set_maximized(true);
            }
        }
    }

    /// Подгоняет окно под рабочую область. Зовётся и по таймеру: панель задач могли скрыть или вернуть, окно — перенести на другой монитор.
    #[cfg(windows)]
    pub fn fit(&self, window: &Window) {
        use tao::platform::windows::WindowExtWindows;
        if self.saved.is_none() || self.video || !window.is_visible() || window.is_minimized() {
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
        fn SetPropW(hwnd: *mut c_void, name: *const u16, data: *mut c_void) -> i32;
        fn RemovePropW(hwnd: *mut c_void, name: *const u16) -> *mut c_void;
    }

    /// Свойство окна «это не полноэкранное приложение»: панель задач остаётся поверх, даже если окно закрывает весь монитор.
    pub fn non_rude(hwnd: *mut c_void, on: bool) {
        let name: Vec<u16> = "NonRudeHWND\0".encode_utf16().collect();
        // SAFETY: hwnd принадлежит живому окну этого потока, имя — строка с нулём в конце.
        unsafe {
            if on {
                SetPropW(hwnd, name.as_ptr(), 1 as *mut c_void);
            } else {
                RemovePropW(hwnd, name.as_ptr());
            }
        }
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
            let t = area(info.work);
            if area(now) != t {
                SetWindowPos(hwnd, std::ptr::null_mut(), t.0, t.1, t.2 - t.0, t.3 - t.1, FLAGS);
            }
        }
    }
}
