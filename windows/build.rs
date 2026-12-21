// Версия: 1.2 (21.12) — явная линковка advapi32.
// Статический загрузчик WebView2 (webview2-com-sys) использует функции реестра и трассировки (RegOpenKeyExW, EventRegister, ...),
// а `advapi32.lib` в команду линковки сам не попадает (ошибка LNK2019 при `cargo build --release`).
// Сюда же позже добавится иконка и манифест exe (PLAN_WINDOWS.md, этап 0).

/// Файл .res из icon.ico (тот же значок, что в Android): без сторонних крейтов и rc.exe.
fn icon_res() -> Vec<u8> {
    fn entry(out: &mut Vec<u8>, kind: u16, id: u16, data: &[u8]) {
        out.extend((data.len() as u32).to_le_bytes());
        out.extend(32u32.to_le_bytes());
        for v in [0xFFFF, kind, 0xFFFF, id, 0, 0, 0x1030, 0x0409, 0, 0, 0, 0] {
            out.extend(u16::to_le_bytes(v));
        }
        out.extend(data);
        out.resize((out.len() + 3) & !3, 0);
    }
    let ico = std::fs::read("icon.ico").expect("нет windows/icon.ico");
    // пустая первая запись — признак формата .res
    let mut out = vec![0, 0, 0, 0, 32, 0, 0, 0, 0xFF, 0xFF, 0, 0, 0xFF, 0xFF, 0, 0];
    out.resize(32, 0);
    let count = u16::from_le_bytes([ico[4], ico[5]]);
    let mut group = ico[..6].to_vec();
    for n in 0..count {
        let e = &ico[6 + 16 * n as usize..][..16];
        let size = u32::from_le_bytes([e[8], e[9], e[10], e[11]]) as usize;
        let at = u32::from_le_bytes([e[12], e[13], e[14], e[15]]) as usize;
        entry(&mut out, 3, n + 1, &ico[at..at + size]); // RT_ICON
        group.extend(&e[..12]);
        group.extend((n + 1).to_le_bytes());
    }
    entry(&mut out, 14, 1, &group); // RT_GROUP_ICON
    out
}

fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    println!("cargo:rerun-if-changed=icon.ico");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        println!("cargo:rustc-link-lib=advapi32");
        if std::env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc") {
            let res = std::path::PathBuf::from(std::env::var("OUT_DIR").unwrap()).join("icon.res");
            std::fs::write(&res, icon_res()).unwrap();
            println!("cargo:rustc-link-arg-bins={}", res.display());
        }
    }
}
