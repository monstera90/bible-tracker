// Версия (29.12): заряд обновляется не чаще раза в 1 с вместо 5 с, чтобы значок наушников появлялся сразу.
// Версия: 1.1 (25.12) — поле `all`: все подключённые устройства (значки в углу окна). Откат: battery.rs 1.0.
// Версия: 1.0 (25.12) — заряд ноутбука и Bluetooth-устройств для карточек «Заряд» вкладки «Карточки предметов».
// Ноутбук — GetSystemPowerStatus. Устройства — диспетчер конфигурации (cfgmgr32): узлы Bluetooth с их свойствами.
// Узлы одного устройства объединяются по ContainerId: имя и класс лежат на узле DEV_…, заряд — часто на узле службы (Hands-Free).
// Опрос идёт в отдельном потоке: [snapshot] сразу отдаёт последнее известное и не задерживает окно.

use serde_json::{json, Value};
use std::sync::Mutex;
use std::time::Instant;

/// Свойства одного узла Bluetooth.
#[derive(Debug, Default, Clone)]
pub struct Node {
    pub group: String,
    /// Узел самого устройства (в идентификаторе есть «\DEV_»), а не одной из его служб.
    pub main: bool,
    pub name: String,
    pub class: Option<u32>,
    pub connected: bool,
    pub level: Option<u8>,
}

struct State {
    value: Option<Value>,
    at: Option<Instant>,
    busy: bool,
}

static STATE: Mutex<State> = Mutex::new(State { value: None, at: None, busy: false });

fn state() -> std::sync::MutexGuard<'static, State> {
    STATE.lock().unwrap_or_else(|e| e.into_inner())
}

/// Последние данные; старше 5 с — запускается новый опрос. Пока первый не закончен — `{"ready":false}`.
pub fn snapshot() -> Value {
    let mut s = state();
    if !s.busy && s.at.map_or(true, |t| t.elapsed().as_secs() >= 1) {
        s.busy = true;
        std::thread::spawn(|| {
            let v = read();
            let mut s = state();
            s.value = Some(v);
            s.at = Some(Instant::now());
            s.busy = false;
        });
    }
    s.value.clone().unwrap_or_else(|| json!({ "ready": false }))
}

/// Значок: сначала по названию, затем по классу Bluetooth (те же правила, что в QrBattery.kt).
pub fn icon_kind(name: &str, class: Option<u32>) -> &'static str {
    const BY_NAME: &[(&str, &str)] = &[
        ("shutter", "shutter"), ("selfie", "shutter"), ("keyboard", "keyboard"), ("клавиатур", "keyboard"),
        ("desktop", "laptop"), ("laptop", "laptop"), ("notebook", "laptop"), ("ноутбук", "laptop"),
        ("xiaomi pad", "tablet"), ("ipad", "tablet"), ("tablet", "tablet"), ("планшет", "tablet"),
        ("pods", "earbuds"), ("buds", "earbuds"), ("earbud", "earbuds"),
        ("watch", "watch"), ("band", "watch"), ("часы", "watch"), ("браслет", "watch"),
        ("speaker", "speaker"), ("колонк", "speaker"), ("soundbar", "speaker"), ("boombox", "speaker"),
        ("life q35", "headphones"), ("headphone", "headphones"), ("headset", "headphones"), ("наушник", "headphones"),
    ];
    let n = name.to_lowercase();
    if let Some((_, kind)) = BY_NAME.iter().find(|(part, _)| n.contains(part)) {
        return *kind;
    }
    let Some(c) = class else { return "generic" };
    match (c >> 8) & 0x1F {
        1 => "laptop",
        4 => match (c >> 2) & 0x3F {
            0x05 | 0x07 | 0x08 | 0x0A => "speaker",
            _ => "headphones",
        },
        7 => "watch",
        _ => "generic",
    }
}

fn is_audio(icon: &str) -> bool {
    matches!(icon, "headphones" | "earbuds" | "speaker")
}

/// Узлы → подключённые устройства: (значок, заряд или -1), сначала звуковые, дальше по названию.
pub fn devices(nodes: &[Node]) -> Vec<(&'static str, i32)> {
    let mut groups: std::collections::BTreeMap<&str, Vec<&Node>> = Default::default();
    for n in nodes {
        groups.entry(&n.group).or_default().push(n);
    }
    let mut out: Vec<(bool, String, &'static str, i32)> = Vec::new();
    for list in groups.values() {
        if !list.iter().any(|n| n.connected) {
            continue;
        }
        // без узла DEV_ это не отдельное устройство (служба самого адаптера)
        let Some(main) = list.iter().find(|n| n.main) else { continue };
        let class = list.iter().find_map(|n| n.class);
        let level = list.iter().filter_map(|n| n.level).filter(|v| *v <= 100).min().map_or(-1, i32::from);
        let icon = icon_kind(&main.name, class);
        out.push((!is_audio(icon), main.name.clone(), icon, level));
    }
    out.sort();
    out.into_iter().map(|d| (d.2, d.3)).collect()
}

/// Заряд наушников для первой карточки: 0..100; -2 — подключены, заряд не отдают; -1 — звуковых устройств нет.
pub fn headphones_level(list: &[(&str, i32)]) -> i32 {
    let mut audio = list.iter().filter(|d| is_audio(d.0)).peekable();
    if audio.peek().is_none() {
        return -1;
    }
    audio.map(|d| d.1).find(|v| *v >= 0).unwrap_or(-2)
}

fn read() -> Value {
    let (level, has_battery) = sys::power();
    let list = devices(&sys::nodes());
    json!({
        "ready": true,
        "kind": if has_battery { "laptop" } else { "desktop" },
        "phone": level,
        "hp": headphones_level(&list),
        "devices": list.iter().take(3).map(|d| json!({ "icon": d.0, "level": d.1 })).collect::<Vec<_>>(),
        "all": list.iter().map(|d| json!({ "icon": d.0, "level": d.1 })).collect::<Vec<_>>(),
    })
}

#[cfg(windows)]
mod sys {
    use super::Node;

    #[repr(C)]
    struct PowerStatus {
        ac: u8,
        flag: u8,
        percent: u8,
        saver: u8,
        life: u32,
        full_life: u32,
    }

    #[repr(C)]
    struct Guid(u32, u16, u16, [u8; 8]);

    #[repr(C)]
    struct PropKey {
        fmtid: Guid,
        pid: u32,
    }

    const BATTERY: PropKey = PropKey { fmtid: Guid(0x104E_A319, 0x6EE2, 0x4701, [0xBD, 0x47, 0x8D, 0xDB, 0xF4, 0x25, 0xBB, 0xE5]), pid: 2 };
    const CONNECTED: PropKey = PropKey { fmtid: Guid(0x83DA_6326, 0x97A6, 0x4088, [0x94, 0x53, 0xA1, 0x92, 0x3F, 0x57, 0x3B, 0x29]), pid: 15 };
    const CLASS: PropKey = PropKey { fmtid: Guid(0x2BD6_7D8B, 0x8BEB, 0x48D5, [0x87, 0xE0, 0x6C, 0xDA, 0x34, 0x28, 0x04, 0x0A]), pid: 10 };
    const FRIENDLY: PropKey = PropKey { fmtid: Guid(0xA45C_254E, 0xDF1C, 0x4EFD, [0x80, 0x20, 0x67, 0xD1, 0x46, 0xA8, 0x50, 0xE0]), pid: 14 };
    const DESCRIPTION: PropKey = PropKey { fmtid: Guid(0xA45C_254E, 0xDF1C, 0x4EFD, [0x80, 0x20, 0x67, 0xD1, 0x46, 0xA8, 0x50, 0xE0]), pid: 2 };
    const CONTAINER: PropKey = PropKey { fmtid: Guid(0x8C7E_D206, 0x3F8A, 0x4827, [0xB3, 0xAB, 0xAE, 0x9E, 0x1F, 0xAE, 0xFC, 0x6C]), pid: 2 };

    const FILTER_ENUMERATOR: u32 = 0x1;
    const FILTER_PRESENT: u32 = 0x100;

    #[link(name = "kernel32")]
    extern "system" {
        fn GetSystemPowerStatus(status: *mut PowerStatus) -> i32;
    }

    #[link(name = "cfgmgr32")]
    extern "system" {
        fn CM_Get_Device_ID_List_SizeW(len: *mut u32, filter: *const u16, flags: u32) -> u32;
        fn CM_Get_Device_ID_ListW(filter: *const u16, buffer: *mut u16, len: u32, flags: u32) -> u32;
        fn CM_Locate_DevNodeW(node: *mut u32, id: *const u16, flags: u32) -> u32;
        fn CM_Get_DevNode_PropertyW(node: u32, key: *const PropKey, kind: *mut u32, buffer: *mut u8, size: *mut u32, flags: u32) -> u32;
    }

    /// (заряд 0..100 или -1, есть ли аккумулятор).
    pub fn power() -> (i32, bool) {
        let mut s = PowerStatus { ac: 0, flag: 255, percent: 255, saver: 0, life: 0, full_life: 0 };
        // SAFETY: структура соответствует SYSTEM_POWER_STATUS и живёт до конца вызова.
        if unsafe { GetSystemPowerStatus(&mut s) } == 0 || (s.flag != 255 && s.flag & 128 != 0) {
            return (-1, false);
        }
        (if s.percent <= 100 { i32::from(s.percent) } else { -1 }, true)
    }

    fn property(node: u32, key: &PropKey) -> Option<Vec<u8>> {
        let mut buf = vec![0u8; 512];
        let mut size = buf.len() as u32;
        let mut kind = 0u32;
        // SAFETY: размер буфера передан вместе с ним, ключ и выходные переменные живут до конца вызова.
        let code = unsafe { CM_Get_DevNode_PropertyW(node, key, &mut kind, buf.as_mut_ptr(), &mut size, 0) };
        if code != 0 {
            return None;
        }
        buf.truncate(size as usize);
        Some(buf)
    }

    fn text(node: u32, key: &PropKey) -> Option<String> {
        let b = property(node, key)?;
        let wide: Vec<u16> = b.chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).take_while(|c| *c != 0).collect();
        Some(String::from_utf16_lossy(&wide))
    }

    fn ids(enumerator: &str) -> Vec<String> {
        let filter: Vec<u16> = enumerator.encode_utf16().chain(Some(0)).collect();
        let flags = FILTER_ENUMERATOR | FILTER_PRESENT;
        let mut len = 0u32;
        // SAFETY: filter заканчивается нулём; буфер имеет ровно ту длину, что сообщена вызову.
        unsafe {
            if CM_Get_Device_ID_List_SizeW(&mut len, filter.as_ptr(), flags) != 0 || len == 0 {
                return Vec::new();
            }
            let mut buf = vec![0u16; len as usize];
            if CM_Get_Device_ID_ListW(filter.as_ptr(), buf.as_mut_ptr(), len, flags) != 0 {
                return Vec::new();
            }
            buf.split(|c| *c == 0).filter(|s| !s.is_empty()).map(String::from_utf16_lossy).collect()
        }
    }

    pub fn nodes() -> Vec<Node> {
        let mut out = Vec::new();
        for enumerator in ["BTHENUM", "BTHLE", "BTHLEDEVICE", "BTHHFENUM"] {
            for id in ids(enumerator) {
                let wide: Vec<u16> = id.encode_utf16().chain(Some(0)).collect();
                let mut node = 0u32;
                // SAFETY: идентификатор заканчивается нулём.
                if unsafe { CM_Locate_DevNodeW(&mut node, wide.as_ptr(), 0) } != 0 {
                    continue;
                }
                let Some(container) = property(node, &CONTAINER) else { continue };
                out.push(Node {
                    group: container.iter().map(|b| format!("{b:02x}")).collect(),
                    main: id.to_ascii_uppercase().contains("\\DEV_"),
                    name: text(node, &FRIENDLY).or_else(|| text(node, &DESCRIPTION)).unwrap_or_default(),
                    class: property(node, &CLASS).and_then(|b| b.get(..4).map(|b| u32::from_le_bytes([b[0], b[1], b[2], b[3]]))),
                    connected: property(node, &CONNECTED).is_some_and(|b| b.first().is_some_and(|v| *v != 0)),
                    level: property(node, &BATTERY).and_then(|b| b.first().copied()),
                });
            }
        }
        out
    }
}

#[cfg(not(windows))]
mod sys {
    pub fn power() -> (i32, bool) {
        (-1, false)
    }

    pub fn nodes() -> Vec<super::Node> {
        Vec::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn node(group: &str, main: bool, name: &str, connected: bool, level: Option<u8>) -> Node {
        Node { group: group.into(), main, name: name.into(), class: None, connected, level }
    }

    #[test]
    fn service_battery_joins_its_device() {
        let list = devices(&[
            node("a", true, "MX Keyboard", true, None),
            node("b", true, "WH Headset", true, None),
            node("b", false, "WH Headset Hands-Free AG", false, Some(70)),
            node("c", true, "Old Buds", false, Some(10)),
            node("d", false, "Служба адаптера", true, None),
        ]);
        assert_eq!(list, vec![("headphones", 70), ("keyboard", -1)]);
        assert_eq!(headphones_level(&list), 70);
    }

    #[test]
    fn headphones_without_level() {
        assert_eq!(headphones_level(&[("earbuds", -1)]), -2);
        assert_eq!(headphones_level(&[("keyboard", 50)]), -1);
    }

    #[test]
    fn icon_from_class() {
        assert_eq!(icon_kind("X", Some(0x24_0404)), "headphones");
        assert_eq!(icon_kind("X", Some(0x24_0414)), "speaker");
        assert_eq!(icon_kind("X", None), "generic");
    }
}
