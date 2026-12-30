// Версия: 1.0 (30.12) — клавиши громкости для звука приложения (audio.rs). Откат: этот файл и `mod volkeys` в main.rs.
// Пока окно приложения активно:
//  - Ctrl+F6 / F7 / F8 — выключить звук / тише / громче на том устройстве, куда играет приложение (всегда);
//  - системные клавиши громкости (Fn+F6…F8) — то же, но только когда приложение играет в динамик мимо устройства по
//    умолчанию. В остальное время они не перехватываются и работают как обычно, со значком Windows.
// Клавиши берутся через RegisterHotKey, а не низкоуровневым хуком: хук в своём процессе может не получать нажатия,
// пока фокус у WebView2. В чужих окнах регистрация снимается.

use crate::audio::Volume;

/// (номер, модификаторы, код клавиши, действие, системная ли клавиша). 2 — MOD_CONTROL.
const KEYS: [(i32, u32, u32, Volume, bool); 6] = [
    (1, 2, 0x75, Volume::Mute, false),
    (2, 2, 0x76, Volume::Down, false),
    (3, 2, 0x77, Volume::Up, false),
    (4, 0, 0xAD, Volume::Mute, true),
    (5, 0, 0xAE, Volume::Down, true),
    (6, 0, 0xAF, Volume::Up, true),
];

/// Короткая подсказка на странице: при перехвате Windows свой значок громкости не показывает.
fn hint_script(percent: u32, muted: bool) -> String {
    let text = if muted { "\u{1F507} звук выключен".to_string() } else { format!("\u{1F50A} {percent}%") };
    format!(
        "(function(){{var e=document.getElementById('lt-volume-hint');if(!e){{e=document.createElement('div');e.id='lt-volume-hint';\
e.style.cssText='position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:2147483647;padding:8px 18px;border-radius:20px;\
background:rgba(30,30,30,.9);color:#fff;font:16px sans-serif;pointer-events:none';document.body.appendChild(e);}}\
e.textContent='{text}';clearTimeout(e._t);e._t=setTimeout(function(){{e.remove();}},1200);}})()"
    )
}

#[cfg(windows)]
pub fn start(run_script: impl Fn(String) + Send + 'static) {
    use std::ffi::c_void;
    use std::ptr::null_mut;

    #[repr(C)]
    struct Msg {
        hwnd: *mut c_void,
        message: u32,
        wparam: usize,
        lparam: isize,
        time: u32,
        x: i32,
        y: i32,
    }

    #[link(name = "user32")]
    extern "system" {
        fn RegisterHotKey(hwnd: *mut c_void, id: i32, modifiers: u32, vk: u32) -> i32;
        fn UnregisterHotKey(hwnd: *mut c_void, id: i32) -> i32;
        fn GetMessageW(msg: *mut Msg, hwnd: *mut c_void, min: u32, max: u32) -> i32;
        fn SetTimer(hwnd: *mut c_void, id: usize, ms: u32, func: *const c_void) -> usize;
        fn GetForegroundWindow() -> *mut c_void;
        fn GetWindowThreadProcessId(hwnd: *mut c_void, pid: *mut u32) -> u32;
    }

    const WM_TIMER: u32 = 0x0113;
    const WM_HOTKEY: u32 = 0x0312;

    std::thread::spawn(move || {
        crate::audio::init_thread();
        let mut registered = [false; KEYS.len()];
        // SAFETY: регистрация и очередь сообщений принадлежат этому потоку; окно не используется (нулевой указатель).
        unsafe {
            SetTimer(null_mut(), 0, 100, std::ptr::null());
            let mut msg: Msg = std::mem::zeroed();
            while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
                if msg.message == WM_TIMER {
                    let mut pid = 0u32;
                    GetWindowThreadProcessId(GetForegroundWindow(), &mut pid);
                    let active = pid == std::process::id();
                    let detour = crate::audio::detour();
                    for (i, (id, modifiers, vk, _, system)) in KEYS.iter().enumerate() {
                        let need = active && (!system || detour);
                        if need && !registered[i] {
                            // занято другой программой — попробуем на следующем такте
                            registered[i] = RegisterHotKey(null_mut(), *id, *modifiers, *vk) != 0;
                        } else if !need && registered[i] {
                            UnregisterHotKey(null_mut(), *id);
                            registered[i] = false;
                        }
                    }
                } else if msg.message == WM_HOTKEY {
                    if let Some(key) = KEYS.iter().find(|k| k.0 as usize == msg.wparam) {
                        if let Some((percent, muted)) = crate::audio::volume(key.3) {
                            run_script(hint_script(percent, muted));
                        }
                    }
                }
            }
        }
    });
}

#[cfg(not(windows))]
pub fn start(_run_script: impl Fn(String) + Send + 'static) {}
