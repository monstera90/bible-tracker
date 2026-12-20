// Версия: 1.0 (20.12) — явная линковка advapi32.
// Статический загрузчик WebView2 (webview2-com-sys) использует функции реестра и трассировки (RegOpenKeyExW, EventRegister, ...),
// а `advapi32.lib` в команду линковки сам не попадает (ошибка LNK2019 при `cargo build --release`).
// Сюда же позже добавится иконка и манифест exe (PLAN_WINDOWS.md, этап 0).

fn main() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        println!("cargo:rustc-link-lib=advapi32");
    }
}
