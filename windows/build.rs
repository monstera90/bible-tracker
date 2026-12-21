// Версия: 1.1 (21.12) — явная линковка advapi32.
// Статический загрузчик WebView2 (webview2-com-sys) использует функции реестра и трассировки (RegOpenKeyExW, EventRegister, ...),
// а `advapi32.lib` в команду линковки сам не попадает (ошибка LNK2019 при `cargo build --release`).
// Сюда же позже добавится иконка и манифест exe (PLAN_WINDOWS.md, этап 0).

#[path = "src/icon.rs"]
mod icon;

/// Файл .res со значком exe (ярлыки и закреплённый значок): без сторонних крейтов и rc.exe.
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
    // пустая первая запись — признак формата .res
    let mut out = vec![0, 0, 0, 0, 32, 0, 0, 0, 0xFF, 0xFF, 0, 0, 0xFF, 0xFF, 0, 0];
    out.resize(32, 0);
    let sizes = [16u32, 32, 48, 256];
    let mut group = vec![0, 0, 1, 0, sizes.len() as u8, 0];
    for (n, &s) in sizes.iter().enumerate() {
        let mut d = Vec::new();
        for v in [40, s, s * 2, 0x0020_0001, 0, 0, 0, 0, 0, 0] {
            d.extend(u32::to_le_bytes(v));
        }
        for row in icon::icon_rgba(s).chunks(s as usize * 4).rev() {
            for p in row.chunks(4) {
                d.extend([p[2], p[1], p[0], p[3]]);
            }
        }
        d.resize(d.len() + ((s + 31) / 32 * 4 * s) as usize, 0); // маска AND
        let id = n as u16 + 1;
        entry(&mut out, 3, id, &d); // RT_ICON
        group.extend([s as u8, s as u8, 0, 0, 1, 0, 32, 0]); // 256 записывается как 0
        group.extend((d.len() as u32).to_le_bytes());
        group.extend(id.to_le_bytes());
    }
    entry(&mut out, 14, 1, &group); // RT_GROUP_ICON
    out
}

fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    println!("cargo:rerun-if-changed=src/icon.rs");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        println!("cargo:rustc-link-lib=advapi32");
        if std::env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc") {
            let res = std::path::PathBuf::from(std::env::var("OUT_DIR").unwrap()).join("icon.res");
            std::fs::write(&res, icon_res()).unwrap();
            println!("cargo:rustc-link-arg-bins={}", res.display());
        }
    }
}
