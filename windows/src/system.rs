// Версия: 1.0 (20.12) — мелочи Windows для этапа 3 (PLAN_WINDOWS.md): автозапуск вместе с Windows и регистрация идентификатора приложения для тостов.
// Реестр правится системной утилитой reg.exe (без лишних зависимостей и без окна консоли), только раздел текущего пользователя HKCU: права администратора не нужны.
//  - Автозапуск: значение LifeTracker в ...\CurrentVersion\Run = "<путь к exe>" --tray (запуск сразу в трей, окно не показывается).
//  - Идентификатор тостов (AUMID): без записи в HKCU\Software\Classes\AppUserModelId\<id> Windows не показывает тосты неупакованных программ.
// Строки команд собираются чистыми функциями (проверяются `cargo test`), сами вызовы reg.exe — только на Windows.

use std::path::Path;
use std::process::Command;

pub const RUN_KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
pub const RUN_VALUE: &str = "LifeTracker";
pub const AUMID_KEY_PREFIX: &str = r"HKCU\Software\Classes\AppUserModelId";
/// Аргумент запуска «сразу в трей».
pub const TRAY_ARG: &str = "--tray";

/// Значение автозапуска: путь к exe в кавычках и аргумент запуска в трей.
pub fn run_value(exe: &Path) -> String {
    format!("\"{}\" {}", exe.display(), TRAY_ARG)
}

/// Аргументы `reg add` для автозапуска.
pub fn autostart_add_args(exe: &Path) -> Vec<String> {
    ["add", RUN_KEY, "/v", RUN_VALUE, "/t", "REG_SZ", "/d"].iter().map(|s| s.to_string()).chain([run_value(exe), "/f".to_string()]).collect()
}

pub fn autostart_delete_args() -> Vec<String> {
    ["delete", RUN_KEY, "/v", RUN_VALUE, "/f"].iter().map(|s| s.to_string()).collect()
}

pub fn autostart_query_args() -> Vec<String> {
    ["query", RUN_KEY, "/v", RUN_VALUE].iter().map(|s| s.to_string()).collect()
}

/// Аргументы `reg add` для регистрации идентификатора тостов: имя, под которым приложение видно в уведомлениях.
pub fn aumid_add_args(app_id: &str, display_name: &str) -> Vec<String> {
    vec![
        "add".to_string(),
        format!("{}\\{}", AUMID_KEY_PREFIX, app_id),
        "/v".to_string(),
        "DisplayName".to_string(),
        "/t".to_string(),
        "REG_SZ".to_string(),
        "/d".to_string(),
        display_name.to_string(),
        "/f".to_string(),
    ]
}

/// Запускает reg.exe без окна. true — утилита завершилась успешно.
fn reg(args: &[String]) -> bool {
    let mut cmd = Command::new("reg");
    cmd.args(args);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    cmd.output().map(|o| o.status.success()).unwrap_or(false)
}

pub fn autostart_enabled() -> bool {
    reg(&autostart_query_args())
}

/// Включает или выключает автозапуск. Возвращает итоговое состояние (что реально записано в реестре).
pub fn set_autostart(on: bool, exe: &Path) -> bool {
    if on {
        reg(&autostart_add_args(exe));
    } else {
        reg(&autostart_delete_args());
    }
    autostart_enabled()
}

/// Регистрирует идентификатор приложения для тостов. false — не получилось (тогда тосты идут под идентификатором PowerShell).
pub fn register_aumid(app_id: &str, display_name: &str) -> bool {
    reg(&aumid_add_args(app_id, display_name))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn autostart_value_quotes_the_path() {
        let v = run_value(Path::new(r"C:\Users\Имя Фамилия\LifeTracker\LifeTracker.exe"));
        assert_eq!(v, "\"C:\\Users\\Имя Фамилия\\LifeTracker\\LifeTracker.exe\" --tray");
    }

    #[test]
    fn reg_arguments_are_well_formed() {
        let add = autostart_add_args(Path::new(r"C:\a b\LifeTracker.exe"));
        assert_eq!(&add[..2], ["add", RUN_KEY]);
        assert_eq!(add.last().map(|s| s.as_str()), Some("/f"));
        assert!(add.contains(&"\"C:\\a b\\LifeTracker.exe\" --tray".to_string()));
        assert_eq!(autostart_delete_args(), ["delete", RUN_KEY, "/v", RUN_VALUE, "/f"]);
        assert_eq!(autostart_query_args(), ["query", RUN_KEY, "/v", RUN_VALUE]);
        let a = aumid_add_args("LifeTracker.App", "LifeTracker");
        assert_eq!(a[1], r"HKCU\Software\Classes\AppUserModelId\LifeTracker.App");
        assert!(a.contains(&"DisplayName".to_string()) && a.contains(&"LifeTracker".to_string()));
    }
}
