// Версия: 1.3 (30.12) — клавиши работают и в окнах процессов WebView2 приложения; подсказка видна поверх сайта и плеера.
// Откат: volkeys.rs 1.2.
// Версия: 1.2 (30.12) — подсказка громкости перенесена сверху экрана к значку динамика. Откат: volkeys.rs 1.1.
// Версия: 1.1 (30.12) — Ctrl вместе с клавишей громкости (ряд F на ноутбуке шлёт громкость и без Fn) тоже перехватывается;
// журнал volkeys.log. Откат: volkeys.rs 1.0.
// Версия: 1.0 (30.12) — клавиши громкости для звука приложения (audio.rs). Откат: этот файл и `mod volkeys` в main.rs.
// Пока окно приложения активно:
//  - Ctrl+F6 / F7 / F8 — выключить звук / тише / громче на том устройстве, куда играет приложение (всегда);
//  - Ctrl + клавиша громкости (если ряд F шлёт громкость сам по себе) — тоже всегда;
//  - системные клавиши громкости (Fn+F6…F8) — то же, но только когда приложение играет в динамик мимо устройства по
//    умолчанию. В остальное время они не перехватываются и работают как обычно, со значком Windows.
// Клавиши берутся через RegisterHotKey, а не низкоуровневым хуком: хук в своём процессе может не получать нажатия,
// пока фокус у WebView2. В чужих окнах регистрация снимается.

use crate::audio::Volume;

/// (номер, модификаторы, код клавиши, действие, системная ли клавиша). 2 — MOD_CONTROL.
const KEYS: [(i32, u32, u32, Volume, bool); 9] = [
    (1, 2, 0x75, Volume::Mute, false),
    (2, 2, 0x76, Volume::Down, false),
    (3, 2, 0x77, Volume::Up, false),
    (7, 2, 0xAD, Volume::Mute, false),
    (8, 2, 0xAE, Volume::Down, false),
    (9, 2, 0xAF, Volume::Up, false),
    (4, 0, 0xAD, Volume::Mute, true),
    (5, 0, 0xAE, Volume::Down, true),
    (6, 0, 0xAF, Volume::Up, true),
];

/// Журнал рядом с другими данными программы: что зарегистрировано и какие нажатия дошли. Начинается заново при запуске.
const LOG_FILE: &str = "volkeys.log";

#[cfg(windows)]
fn log(line: &str) {
    use std::io::Write;
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(crate::base_dir().join(LOG_FILE)) {
        let _ = writeln!(f, "{line}");
    }
}

/// Короткая подсказка на странице: при перехвате Windows свой значок громкости не показывает.
/// Стоит над значком динамика / наушников в левом нижнем углу (`#ltBatteryDock`, itemcards.js); значка не видно — в том же углу.
fn hint_script(percent: u32, muted: bool) -> String {
    let text = if muted { "\u{1F507} звук выключен".to_string() } else { format!("\u{1F50A} {percent}%") };
    format!(
        "(function(){{var e=document.getElementById('lt-volume-hint');if(!e){{e=document.createElement('div');e.id='lt-volume-hint';\
e.popover='manual';\
e.style.cssText='position:fixed;inset:auto;margin:0;border:0;overflow:visible;z-index:2147483647;padding:6px 12px;border-radius:16px;\
white-space:nowrap;background:rgba(30,30,30,.9);color:#fff;font:14px sans-serif;pointer-events:none';document.documentElement.appendChild(e);}}\
e.textContent='{text}';\
try{{if(e.matches(':popover-open'))e.hidePopover();e.showPopover();}}catch(x){{}}\
var i=document.querySelector('#ltBatteryDock [data-audio]'),r=i&&i.getBoundingClientRect(),x=3,y=44;\
if(r&&r.width>0){{x=Math.max(3,r.left+r.width/2-e.offsetWidth/2);y=window.innerHeight-r.top+6;}}\
e.style.left=x+'px';e.style.bottom=y+'px';\
clearTimeout(e._t);e._t=setTimeout(function(){{e.remove();}},1200);}})()"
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
        // о каждой клавише и исходе её регистрации пишется один раз
        let mut reported = [[false; 2]; KEYS.len()];
        let mut was_detour = false;
        let mut front = (0u32, false);
        let _ = std::fs::remove_file(crate::base_dir().join(LOG_FILE));
        log("запуск");
        // SAFETY: регистрация и очередь сообщений принадлежат этому потоку; окно не используется (нулевой указатель).
        unsafe {
            SetTimer(null_mut(), 0, 100, std::ptr::null());
            let mut msg: Msg = std::mem::zeroed();
            while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
                if msg.message == WM_TIMER {
                    let mut pid = 0u32;
                    GetWindowThreadProcessId(GetForegroundWindow(), &mut pid);
                    // окна плеера («картинка в картинке», всплывающие) принадлежат msedgewebview2.exe, а не самой программе
                    if pid != front.0 {
                        let own = pid == std::process::id() || crate::audio::own(pid);
                        front = (pid, own);
                        log(&format!("на переднем плане процесс {pid}, свой: {own}"));
                    }
                    let active = front.1;
                    let detour = crate::audio::detour();
                    if detour != was_detour {
                        was_detour = detour;
                        log(&format!("динамик в обход устройства по умолчанию: {detour}"));
                    }
                    for (i, (id, modifiers, vk, _, system)) in KEYS.iter().enumerate() {
                        let need = active && (!system || detour);
                        if need && !registered[i] {
                            // занято другой программой — попробуем на следующем такте
                            registered[i] = RegisterHotKey(null_mut(), *id, *modifiers, *vk) != 0;
                            let outcome = usize::from(registered[i]);
                            if !reported[i][outcome] {
                                reported[i][outcome] = true;
                                let text = if registered[i] { "принята" } else { "отклонена Windows" };
                                log(&format!("регистрация {modifiers}+0x{vk:02X}: {text}"));
                            }
                        } else if !need && registered[i] {
                            UnregisterHotKey(null_mut(), *id);
                            registered[i] = false;
                        }
                    }
                } else if msg.message == WM_HOTKEY {
                    if let Some(key) = KEYS.iter().find(|k| k.0 as usize == msg.wparam) {
                        let result = crate::audio::volume(key.3);
                        log(&format!("нажатие {}+0x{:02X}: {result:?}", key.1, key.2));
                        if let Some((percent, muted)) = result {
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
