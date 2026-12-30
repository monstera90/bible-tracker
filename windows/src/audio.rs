// Версия: 1.2 (30.12) — клавиши крутят то устройство, где звук приложения идёт на самом деле (`target`). Откат: audio.rs 1.1.
// Версия: 1.1 (30.12) — громкость того устройства, куда играет приложение (`volume`, клавиши — volkeys.rs). Откат: audio.rs 1.0.
// Версия (29.12): список устройств проверяется раз в 0,5 с вместо 1,5 с, чтобы значки появлялись сразу.
// Версия: 1.0 (29.12) — куда играет звук приложения: в наушники или в динамик (кнопка рядом со значками заряда, itemcards.js 63.0).
// Выбор действует только на это приложение: его процессам (сам exe и дочерние msedgewebview2.exe) назначается устройство вывода тем же
// способом, что «Громкость приложений и устройства» в параметрах Windows (Windows.Media.Internal.AudioPolicyConfig — интерфейс без
// документации, им пользуется EarTrumpet). Общее устройство по умолчанию не меняется.
// Windows запоминает такое назначение, поэтому при выходе и после отключения наушников оно снимается; если приложение завершили
// принудительно, его снимет следующий запуск (по файлу-метке MARKER).

use serde_json::{json, Value};
use std::collections::HashSet;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, RecvTimeoutError, Sender};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

const MARKER: &str = "audio-route.flag";

/// Одно включённое устройство вывода.
#[derive(Debug, Clone, Default)]
pub struct Endpoint {
    pub id: String,
    /// EndpointFormFactor: 1 — динамики, 2 — линейный выход, 3 — наушники, 5 — гарнитура, 8 — SPDIF, 9 — HDMI/DisplayPort.
    pub form: u32,
    /// Программное устройство (виртуальные кабели, трансляция игр).
    pub virtual_device: bool,
    pub default: bool,
}

fn best<'a>(list: &'a [Endpoint], forms: &[u32]) -> Option<&'a Endpoint> {
    list.iter()
        .filter_map(|e| forms.iter().position(|f| *f == e.form).map(|rank| ((e.virtual_device, rank, !e.default), e)))
        .min_by_key(|(key, _)| *key)
        .map(|(_, e)| e)
}

/// (наушники, динамик). Наушники (стерео) идут раньше гарнитуры (телефонное качество того же Bluetooth-устройства).
pub fn pick(list: &[Endpoint]) -> (Option<&Endpoint>, Option<&Endpoint>) {
    (best(list, &[3, 5]), best(list, &[1, 9, 8, 2]))
}

/// Свой процесс и все его потомки msedgewebview2.exe. `procs` — (pid, pid родителя, имя exe).
pub fn own_processes(procs: &[(u32, u32, String)], root: u32) -> Vec<u32> {
    let mut tree: HashSet<u32> = HashSet::from([root]);
    let mut out = vec![root];
    loop {
        let before = tree.len();
        for (pid, parent, name) in procs {
            // только цепочка WebView2: программы, открытые из приложения, не трогаются
            if tree.contains(parent) && name.eq_ignore_ascii_case("msedgewebview2.exe") && tree.insert(*pid) {
                out.push(*pid);
            }
        }
        if tree.len() == before {
            return out;
        }
    }
}

enum Msg {
    Choose(bool),
    Stop(Sender<()>),
}

#[derive(Clone, Copy)]
struct State {
    ready: bool,
    /// Есть и наушники, и динамик — переключать есть между чем.
    available: bool,
    headphones: bool,
    /// Выбор пользователя; `None` — не выбирал.
    wanted: Option<bool>,
    /// Приложение играет в динамик, а устройство по умолчанию другое: системные клавиши громкости крутят не то.
    detour: bool,
}

static STATE: Mutex<State> = Mutex::new(State { ready: false, available: false, headphones: false, wanted: None, detour: false });
static WORKER: OnceLock<Sender<Msg>> = OnceLock::new();
static STARTED: AtomicBool = AtomicBool::new(false);

fn state() -> std::sync::MutexGuard<'static, State> {
    STATE.lock().unwrap_or_else(|e| e.into_inner())
}

fn worker() -> &'static Sender<Msg> {
    WORKER.get_or_init(|| {
        let (tx, rx) = channel::<Msg>();
        STARTED.store(true, Ordering::SeqCst);
        std::thread::spawn(move || {
            sys::init();
            let marker = crate::base_dir().join(MARKER);
            // None — пользователь не выбирал: играет туда, куда решила Windows
            let mut wanted: Option<bool> = None;
            let mut applied_device = String::new();
            let mut applied: HashSet<u32> = HashSet::new();
            loop {
                let mut stop = None;
                match rx.recv_timeout(Duration::from_millis(500)) {
                    Ok(Msg::Choose(headphones)) => wanted = Some(headphones),
                    Ok(Msg::Stop(done)) => stop = Some(done),
                    Err(RecvTimeoutError::Timeout) => {}
                    Err(RecvTimeoutError::Disconnected) => return,
                }
                let list = sys::endpoints();
                let (hp, speaker) = pick(&list);
                let available = hp.is_some() && speaker.is_some();
                if !available || stop.is_some() {
                    wanted = None;
                }
                let target = match wanted {
                    Some(true) => hp,
                    Some(false) => speaker,
                    None => None,
                };
                if let Some(t) = target {
                    if applied_device != t.id {
                        applied_device = t.id.clone();
                        applied.clear();
                    }
                    let _ = std::fs::write(&marker, b"1");
                    // только новые процессы: повторное назначение могло бы прерывать звук
                    for pid in own_processes(&sys::processes(), std::process::id()) {
                        if !applied.contains(&pid) && sys::route(pid, Some(&t.id)) {
                            applied.insert(pid);
                        }
                    }
                } else {
                    applied_device.clear();
                    applied.clear();
                    if marker.exists() {
                        let mut cleared = false;
                        for pid in own_processes(&sys::processes(), std::process::id()) {
                            cleared |= sys::route(pid, None);
                        }
                        if cleared {
                            let _ = std::fs::remove_file(&marker);
                        }
                    }
                }
                {
                    let mut s = state();
                    s.ready = true;
                    s.available = available;
                    s.wanted = wanted;
                    s.detour = wanted == Some(false) && speaker.is_some_and(|e| !e.default);
                    s.headphones = wanted.unwrap_or_else(|| list.iter().any(|e| e.default && matches!(e.form, 3 | 5)));
                }
                if let Some(done) = stop {
                    let _ = done.send(());
                    return;
                }
            }
        });
        tx
    })
}

/// `{"ready":…,"hp":есть ли между чем переключать,"out":"hp"|"spk"}`.
pub fn snapshot() -> Value {
    worker();
    let s = *state();
    json!({ "ready": s.ready, "hp": s.available, "out": if s.headphones { "hp" } else { "spk" } })
}

pub fn choose(headphones: bool) {
    state().headphones = headphones;
    let _ = worker().send(Msg::Choose(headphones));
}

/// Приложение играет в динамик мимо устройства по умолчанию.
pub fn detour() -> bool {
    state().detour
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Volume {
    Mute,
    Down,
    Up,
}

/// Устройство, громкость которого крутить: выбранное (или по умолчанию), но если звук приложения сейчас идёт не на него
/// (плеер сайта, назначение в микшере Windows, не переехавший поток), то то, где он звучит. `playing` — такие устройства.
pub fn target<'a>(list: &'a [Endpoint], wanted: Option<bool>, playing: &[String]) -> Option<&'a Endpoint> {
    let (hp, speaker) = pick(list);
    let preferred = match wanted {
        Some(true) => hp,
        Some(false) => speaker,
        None => list.iter().find(|e| e.default),
    };
    if preferred.is_some_and(|e| playing.contains(&e.id)) {
        return preferred;
    }
    list.iter().find(|e| playing.contains(&e.id)).or(preferred)
}

/// Громкость устройства, куда играет приложение. Возвращает (проценты, выключен ли звук).
/// Вызывать из потока с инициализированным COM ([`init_thread`]).
pub fn volume(action: Volume) -> Option<(u32, bool)> {
    let wanted = state().wanted;
    let list = sys::endpoints();
    let pids = own_processes(&sys::processes(), std::process::id());
    let playing: Vec<String> = list.iter().filter(|e| sys::playing(&e.id, &pids)).map(|e| e.id.clone()).collect();
    sys::volume(&target(&list, wanted, &playing)?.id, action)
}

/// Принадлежит ли процесс приложению (сам exe или его msedgewebview2.exe).
pub fn own(pid: u32) -> bool {
    own_processes(&sys::processes(), std::process::id()).contains(&pid)
}

pub fn init_thread() {
    sys::init();
}

/// Перед выходом из приложения: вернуть звук устройству по умолчанию.
pub fn release() {
    if !STARTED.load(Ordering::SeqCst) {
        return;
    }
    let (tx, rx) = channel();
    if worker().send(Msg::Stop(tx)).is_ok() {
        let _ = rx.recv_timeout(Duration::from_secs(2));
    }
}

#[cfg(windows)]
mod sys {
    use super::Endpoint;
    use std::ffi::c_void;
    use std::ptr::{null, null_mut};

    type Raw = *mut c_void;

    #[repr(C)]
    struct Guid(u32, u16, u16, [u8; 8]);

    #[repr(C)]
    struct PropKey {
        fmtid: Guid,
        pid: u32,
    }

    #[repr(C)]
    struct PropVariant {
        vt: u16,
        reserved: [u16; 3],
        value: u64,
        value2: u64,
    }

    #[repr(C)]
    struct ProcessEntry {
        size: u32,
        usage: u32,
        pid: u32,
        heap: usize,
        module: u32,
        threads: u32,
        parent: u32,
        priority: i32,
        flags: u32,
        exe: [u16; 260],
    }

    const CLSID_ENUMERATOR: Guid = Guid(0xBCDE_0395, 0xE52F, 0x467C, [0x8E, 0x3D, 0xC4, 0x57, 0x92, 0x91, 0x69, 0x2E]);
    const IID_ENUMERATOR: Guid = Guid(0xA956_64D2, 0x9614, 0x4F35, [0xA7, 0x46, 0xDE, 0x8D, 0xB6, 0x36, 0x17, 0xE6]);
    // фабрика назначения устройств приложениям: Windows 11 и Windows 10 21H2+, затем более ранние Windows 10
    const IID_POLICY: [Guid; 2] = [
        Guid(0xAB3D_4648, 0xE242, 0x459F, [0xB0, 0x2F, 0x54, 0x1C, 0x70, 0x30, 0x63, 0x24]),
        Guid(0x2A59_116D, 0x6C4F, 0x45E0, [0xA7, 0x4F, 0x70, 0x7E, 0x3F, 0xEF, 0x92, 0x58]),
    ];
    const FORM_FACTOR: PropKey = PropKey { fmtid: Guid(0x1DA5_D803, 0xD492, 0x4EDD, [0x8C, 0x23, 0xE0, 0xC0, 0xFF, 0xEE, 0x7F, 0x0E]), pid: 0 };
    const ENUMERATOR_NAME: PropKey = PropKey { fmtid: Guid(0xA45C_254E, 0xDF1C, 0x4EFD, [0x80, 0x20, 0x67, 0xD1, 0x46, 0xA8, 0x50, 0xE0]), pid: 24 };

    #[link(name = "ole32")]
    extern "system" {
        fn CoInitializeEx(reserved: *const c_void, flags: u32) -> i32;
        fn CoCreateInstance(clsid: *const Guid, outer: Raw, context: u32, iid: *const Guid, out: *mut Raw) -> i32;
        fn CoTaskMemFree(p: *const c_void);
        fn PropVariantClear(value: *mut PropVariant) -> i32;
    }

    #[link(name = "runtimeobject")]
    extern "system" {
        fn RoGetActivationFactory(class: Raw, iid: *const Guid, out: *mut Raw) -> i32;
        fn WindowsCreateString(source: *const u16, len: u32, out: *mut Raw) -> i32;
        fn WindowsDeleteString(s: Raw) -> i32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn CreateToolhelp32Snapshot(flags: u32, pid: u32) -> isize;
        fn Process32FirstW(snapshot: isize, entry: *mut ProcessEntry) -> i32;
        fn Process32NextW(snapshot: isize, entry: *mut ProcessEntry) -> i32;
        fn CloseHandle(handle: isize) -> i32;
    }

    /// Метод COM-объекта по номеру в таблице.
    ///
    /// # Safety
    /// `object` — живой COM-объект, `F` — точная сигнатура метода с этим номером.
    unsafe fn method<F: Copy>(object: Raw, index: usize) -> F {
        let table = *(object as *const *const usize);
        std::mem::transmute_copy::<usize, F>(&*table.add(index))
    }

    /// COM-указатель, освобождаемый сам.
    struct Com(Raw);

    impl Drop for Com {
        fn drop(&mut self) {
            // SAFETY: указатель получен от COM и не нулевой; Release — метод 2 у любого объекта.
            unsafe {
                method::<unsafe extern "system" fn(Raw) -> u32>(self.0, 2)(self.0);
            }
        }
    }

    fn com(code: i32, p: Raw) -> Option<Com> {
        (code >= 0 && !p.is_null()).then(|| Com(p))
    }

    pub fn init() {
        // SAFETY: вызывается один раз в начале своего потока.
        unsafe {
            CoInitializeEx(null(), 0);
        }
    }

    unsafe fn device_id(device: &Com) -> Option<String> {
        let mut p: *mut u16 = null_mut();
        let code = method::<unsafe extern "system" fn(Raw, *mut *mut u16) -> i32>(device.0, 5)(device.0, &mut p);
        if code < 0 || p.is_null() {
            return None;
        }
        let mut len = 0;
        while *p.add(len) != 0 {
            len += 1;
        }
        let id = String::from_utf16_lossy(std::slice::from_raw_parts(p, len));
        CoTaskMemFree(p as *const c_void);
        Some(id)
    }

    unsafe fn property(store: &Com, key: &PropKey) -> PropVariant {
        let mut v = PropVariant { vt: 0, reserved: [0; 3], value: 0, value2: 0 };
        method::<unsafe extern "system" fn(Raw, *const PropKey, *mut PropVariant) -> i32>(store.0, 5)(store.0, key, &mut v);
        v
    }

    unsafe fn endpoint(collection: &Com, index: u32, default_id: &str) -> Option<Endpoint> {
        let mut p: Raw = null_mut();
        let code = method::<unsafe extern "system" fn(Raw, u32, *mut Raw) -> i32>(collection.0, 4)(collection.0, index, &mut p);
        let device = com(code, p)?;
        let id = device_id(&device)?;
        let mut p: Raw = null_mut();
        let code = method::<unsafe extern "system" fn(Raw, u32, *mut Raw) -> i32>(device.0, 4)(device.0, 0, &mut p);
        let store = com(code, p)?;
        let mut form = property(&store, &FORM_FACTOR);
        let mut name = property(&store, &ENUMERATOR_NAME);
        let mut bus = String::new();
        // 31 — VT_LPWSTR
        if name.vt == 31 && name.value != 0 {
            let s = name.value as usize as *const u16;
            let mut len = 0;
            while *s.add(len) != 0 {
                len += 1;
            }
            bus = String::from_utf16_lossy(std::slice::from_raw_parts(s, len));
        }
        let out = Endpoint {
            default: id == default_id,
            // 19 — VT_UI4
            form: if form.vt == 19 { form.value as u32 } else { 10 },
            virtual_device: bus.eq_ignore_ascii_case("ROOT") || bus.eq_ignore_ascii_case("SW"),
            id,
        };
        PropVariantClear(&mut form);
        PropVariantClear(&mut name);
        Some(out)
    }

    /// IAudioEndpointVolume
    const IID_VOLUME: Guid = Guid(0x5CDF_2C82, 0x841E, 0x4546, [0x97, 0x22, 0x0C, 0xF7, 0x40, 0x78, 0x22, 0x9A]);

    /// Выключить/включить звук или шаг громкости (тот же, что у системных клавиш) на устройстве `id`.
    pub fn volume(id: &str, action: super::Volume) -> Option<(u32, bool)> {
        use super::Volume;
        let wide: Vec<u16> = id.encode_utf16().chain([0]).collect();
        // SAFETY: номера и сигнатуры методов соответствуют IMMDeviceEnumerator / IMMDevice / IAudioEndpointVolume.
        unsafe {
            let mut p: Raw = null_mut();
            let code = CoCreateInstance(&CLSID_ENUMERATOR, null_mut(), 23, &IID_ENUMERATOR, &mut p);
            let enumerator = com(code, p)?;
            let mut p: Raw = null_mut();
            // 5 — GetDevice
            let code = method::<unsafe extern "system" fn(Raw, *const u16, *mut Raw) -> i32>(enumerator.0, 5)(enumerator.0, wide.as_ptr(), &mut p);
            let device = com(code, p)?;
            let mut p: Raw = null_mut();
            // 3 — Activate
            let code = method::<unsafe extern "system" fn(Raw, *const Guid, u32, Raw, *mut Raw) -> i32>(device.0, 3)(device.0, &IID_VOLUME, 23, null_mut(), &mut p);
            let control = com(code, p)?;
            type Flag = unsafe extern "system" fn(Raw, *mut i32) -> i32;
            type SetMute = unsafe extern "system" fn(Raw, i32, *const Guid) -> i32;
            type Step = unsafe extern "system" fn(Raw, *const Guid) -> i32;
            let get_mute = method::<Flag>(control.0, 15);
            let set_mute = method::<SetMute>(control.0, 14);
            let mut muted = 0i32;
            get_mute(control.0, &mut muted);
            let code = match action {
                Volume::Mute => set_mute(control.0, i32::from(muted == 0), null()),
                Volume::Down => method::<Step>(control.0, 18)(control.0, null()),
                Volume::Up => {
                    set_mute(control.0, 0, null());
                    method::<Step>(control.0, 17)(control.0, null())
                }
            };
            if code < 0 {
                return None;
            }
            get_mute(control.0, &mut muted);
            let mut level = 0f32;
            // 9 — GetMasterVolumeLevelScalar
            method::<unsafe extern "system" fn(Raw, *mut f32) -> i32>(control.0, 9)(control.0, &mut level);
            Some(((level * 100.0).round() as u32, muted != 0))
        }
    }

    const IID_SESSIONS: Guid = Guid(0x77AA_99A0, 0x1BD6, 0x484F, [0x8B, 0xC7, 0x2C, 0x65, 0x4C, 0x9A, 0x9B, 0x6F]);
    const IID_SESSION2: Guid = Guid(0xBFB7_FF88, 0x7239, 0x4FC9, [0x8F, 0xA2, 0x07, 0xC9, 0x50, 0xBE, 0x9C, 0x6D]);

    /// Звучит ли сейчас на устройстве `id` хотя бы один из процессов `pids`.
    pub fn playing(id: &str, pids: &[u32]) -> bool {
        let wide: Vec<u16> = id.encode_utf16().chain([0]).collect();
        // SAFETY: номера и сигнатуры методов соответствуют IMMDevice / IAudioSessionManager2 / IAudioSessionEnumerator /
        // IAudioSessionControl2.
        unsafe {
            let find = || -> Option<bool> {
                let mut p: Raw = null_mut();
                let code = CoCreateInstance(&CLSID_ENUMERATOR, null_mut(), 23, &IID_ENUMERATOR, &mut p);
                let enumerator = com(code, p)?;
                let mut p: Raw = null_mut();
                let code = method::<unsafe extern "system" fn(Raw, *const u16, *mut Raw) -> i32>(enumerator.0, 5)(enumerator.0, wide.as_ptr(), &mut p);
                let device = com(code, p)?;
                let mut p: Raw = null_mut();
                let code = method::<unsafe extern "system" fn(Raw, *const Guid, u32, Raw, *mut Raw) -> i32>(device.0, 3)(device.0, &IID_SESSIONS, 23, null_mut(), &mut p);
                let manager = com(code, p)?;
                let mut p: Raw = null_mut();
                // 5 — GetSessionEnumerator
                let code = method::<unsafe extern "system" fn(Raw, *mut Raw) -> i32>(manager.0, 5)(manager.0, &mut p);
                let sessions = com(code, p)?;
                let mut count = 0i32;
                method::<unsafe extern "system" fn(Raw, *mut i32) -> i32>(sessions.0, 3)(sessions.0, &mut count);
                Some((0..count).any(|i| {
                    let mut p: Raw = null_mut();
                    let code = method::<unsafe extern "system" fn(Raw, i32, *mut Raw) -> i32>(sessions.0, 4)(sessions.0, i, &mut p);
                    let Some(session) = com(code, p) else { return false };
                    let mut state = 0i32;
                    // 3 — GetState; 1 — звук идёт
                    method::<unsafe extern "system" fn(Raw, *mut i32) -> i32>(session.0, 3)(session.0, &mut state);
                    if state != 1 {
                        return false;
                    }
                    let mut p: Raw = null_mut();
                    let code = method::<unsafe extern "system" fn(Raw, *const Guid, *mut Raw) -> i32>(session.0, 0)(session.0, &IID_SESSION2, &mut p);
                    let Some(extended) = com(code, p) else { return false };
                    let mut pid = 0u32;
                    // 14 — GetProcessId
                    let code = method::<unsafe extern "system" fn(Raw, *mut u32) -> i32>(extended.0, 14)(extended.0, &mut pid);
                    code >= 0 && pids.contains(&pid)
                }))
            };
            find().unwrap_or(false)
        }
    }

    /// Включённые устройства вывода.
    pub fn endpoints() -> Vec<Endpoint> {
        // SAFETY: номера и сигнатуры методов соответствуют IMMDeviceEnumerator / IMMDeviceCollection / IMMDevice / IPropertyStore.
        unsafe {
            let mut p: Raw = null_mut();
            // 23 — CLSCTX_ALL
            let code = CoCreateInstance(&CLSID_ENUMERATOR, null_mut(), 23, &IID_ENUMERATOR, &mut p);
            let Some(enumerator) = com(code, p) else { return Vec::new() };
            let mut p: Raw = null_mut();
            // GetDefaultAudioEndpoint(eRender, eMultimedia)
            let code = method::<unsafe extern "system" fn(Raw, i32, i32, *mut Raw) -> i32>(enumerator.0, 4)(enumerator.0, 0, 1, &mut p);
            let default_id = com(code, p).and_then(|d| device_id(&d)).unwrap_or_default();
            let mut p: Raw = null_mut();
            // EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE)
            let code = method::<unsafe extern "system" fn(Raw, i32, u32, *mut Raw) -> i32>(enumerator.0, 3)(enumerator.0, 0, 1, &mut p);
            let Some(collection) = com(code, p) else { return Vec::new() };
            let mut count = 0u32;
            method::<unsafe extern "system" fn(Raw, *mut u32) -> i32>(collection.0, 3)(collection.0, &mut count);
            (0..count).filter_map(|i| endpoint(&collection, i, &default_id)).collect()
        }
    }

    struct HString(Raw);

    impl HString {
        fn new(text: &str) -> Self {
            let wide: Vec<u16> = text.encode_utf16().collect();
            let mut s: Raw = null_mut();
            // SAFETY: длина передана вместе с буфером.
            unsafe {
                WindowsCreateString(wide.as_ptr(), wide.len() as u32, &mut s);
            }
            HString(s)
        }
    }

    impl Drop for HString {
        fn drop(&mut self) {
            // SAFETY: строка создана WindowsCreateString (пустая — нулевой указатель, это допустимо).
            unsafe {
                WindowsDeleteString(self.0);
            }
        }
    }

    fn policy() -> Option<Com> {
        let class = HString::new("Windows.Media.Internal.AudioPolicyConfig");
        IID_POLICY.iter().find_map(|iid| {
            let mut p: Raw = null_mut();
            // SAFETY: имя класса и IID живут до конца вызова.
            let code = unsafe { RoGetActivationFactory(class.0, iid, &mut p) };
            com(code, p)
        })
    }

    /// Назначить процессу устройство вывода; `None` — снять назначение. `true` — Windows приняла.
    pub fn route(pid: u32, device: Option<&str>) -> bool {
        let Some(factory) = policy() else { return false };
        // нулевая строка снимает назначение
        let path = HString::new(&device.map_or_else(String::new, |id| {
            format!("\\\\?\\SWD#MMDEVAPI#{id}#{{e6327cad-dcec-4949-ae8a-991e976a79d2}}")
        }));
        // SetPersistedDefaultAudioEndpoint — метод 25: 6 методов IInspectable и ещё 19 перед ним
        type Set = unsafe extern "system" fn(Raw, u32, i32, i32, Raw) -> i32;
        // роли eConsole и eMultimedia, направление eRender
        [0, 1].iter().fold(true, |ok, role| {
            // SAFETY: фабрика живая, сигнатура соответствует методу.
            let code = unsafe { method::<Set>(factory.0, 25)(factory.0, pid, 0, *role, path.0) };
            ok && code >= 0
        })
    }

    pub fn processes() -> Vec<(u32, u32, String)> {
        let mut out = Vec::new();
        // SAFETY: размер структуры задан до первого вызова, снимок закрывается.
        unsafe {
            // 2 — TH32CS_SNAPPROCESS
            let snapshot = CreateToolhelp32Snapshot(2, 0);
            if snapshot == -1 {
                return out;
            }
            let mut e: ProcessEntry = std::mem::zeroed();
            e.size = std::mem::size_of::<ProcessEntry>() as u32;
            let mut more = Process32FirstW(snapshot, &mut e);
            while more != 0 {
                let len = e.exe.iter().position(|c| *c == 0).unwrap_or(e.exe.len());
                out.push((e.pid, e.parent, String::from_utf16_lossy(&e.exe[..len])));
                more = Process32NextW(snapshot, &mut e);
            }
            CloseHandle(snapshot);
        }
        out
    }
}

#[cfg(not(windows))]
mod sys {
    use super::Endpoint;

    pub fn init() {}

    pub fn volume(_id: &str, _action: super::Volume) -> Option<(u32, bool)> {
        None
    }

    pub fn playing(_id: &str, _pids: &[u32]) -> bool {
        false
    }

    pub fn endpoints() -> Vec<Endpoint> {
        Vec::new()
    }

    pub fn route(_pid: u32, _device: Option<&str>) -> bool {
        false
    }

    pub fn processes() -> Vec<(u32, u32, String)> {
        Vec::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn end(id: &str, form: u32, virtual_device: bool, default: bool) -> Endpoint {
        Endpoint { id: id.into(), form, virtual_device, default }
    }

    #[test]
    fn picks_stereo_headphones_and_real_speaker() {
        let list = [end("virt", 1, true, false), end("hdmi", 9, false, false), end("spk", 1, false, false), end("hfp", 5, false, false), end("a2dp", 3, false, true)];
        let (hp, speaker) = pick(&list);
        assert_eq!(hp.map(|e| e.id.as_str()), Some("a2dp"));
        assert_eq!(speaker.map(|e| e.id.as_str()), Some("spk"));
        assert!(pick(&list[..3]).0.is_none());
    }

    #[test]
    fn volume_follows_the_sound() {
        let list = [end("spk", 1, false, true), end("hp", 3, false, false)];
        let id = |wanted, playing: &[&str]| {
            let playing: Vec<String> = playing.iter().map(|p| p.to_string()).collect();
            target(&list, wanted, &playing).map(|e| e.id.clone())
        };
        assert_eq!(id(None, &[]).as_deref(), Some("spk"));
        assert_eq!(id(None, &["hp"]).as_deref(), Some("hp"));
        assert_eq!(id(Some(true), &["spk", "hp"]).as_deref(), Some("hp"));
        assert_eq!(id(Some(true), &["spk"]).as_deref(), Some("spk"));
    }

    #[test]
    fn only_own_webview_processes() {
        let p = |pid, parent, name: &str| (pid, parent, name.to_string());
        let procs = [p(30, 20, "msedgewebview2.exe"), p(20, 10, "msedgewebview2.exe"), p(40, 10, "explorer.exe"), p(50, 99, "msedgewebview2.exe")];
        let mut got = own_processes(&procs, 10);
        got.sort();
        assert_eq!(got, vec![10, 20, 30]);
    }
}
