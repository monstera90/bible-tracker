// localbuild.rs — вкладка «Сборка»: запуск localbuild.ps1 и чтение его журнала. Версия: 1.0 (30.12)
use serde_json::{json, Value};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;

const SCRIPT: &str = include_str!("localbuild.ps1");
const ACTIONS: [&str; 13] = ["git", "python", "jdk", "gradle", "sdk", "msvc", "rust", "source", "libs", "apk", "win", "commit", "open"];
/// Поле страницы -> переменная окружения скрипта (пароль не попадает ни в командную строку, ни на диск).
const PARAMS: [(&str, &str); 6] = [
    ("repo", "LTB_REPO"), ("build", "LTB_BUILD"), ("keystore", "KEYSTORE_FILE"),
    ("alias", "KEY_ALIAS"), ("password", "KEYSTORE_PASSWORD"), ("message", "LTB_MESSAGE"),
];
static CHILD: Mutex<Option<Child>> = Mutex::new(None);

fn root() -> PathBuf {
    PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default()).join("LifeTrackerBuild")
}

fn running(slot: &mut Option<Child>) -> bool {
    slot.as_mut().is_some_and(|c| matches!(c.try_wait(), Ok(None)))
}

pub fn run(action: &str, params: &Value) -> Result<Value, String> {
    if !ACTIONS.contains(&action) {
        return Err("неизвестное действие".into());
    }
    let mut slot = CHILD.lock().unwrap_or_else(|e| e.into_inner());
    if running(&mut slot) {
        return Err("Дождитесь окончания текущей операции".into());
    }
    let dir = root();
    let fail = |e: std::io::Error| e.to_string();
    std::fs::create_dir_all(&dir).map_err(fail)?;
    let script = dir.join("localbuild.ps1");
    // BOM нужен Windows PowerShell 5.1, чтобы прочитать кириллицу
    std::fs::write(&script, format!("\u{feff}{SCRIPT}")).map_err(fail)?;
    let log = std::fs::File::create(dir.join("build.log")).map_err(fail)?;
    let mut cmd = Command::new("powershell.exe");
    cmd.args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-File"]).arg(&script).arg(action);
    for (key, var) in PARAMS {
        cmd.env(var, params.get(key).and_then(Value::as_str).unwrap_or("").trim());
    }
    cmd.stdin(Stdio::null()).stderr(log.try_clone().map_err(fail)?).stdout(log);
    #[cfg(windows)]
    std::os::windows::process::CommandExt::creation_flags(&mut cmd, 0x0800_0000); // без окна консоли
    *slot = Some(cmd.spawn().map_err(fail)?);
    Ok(json!(true))
}

pub fn stop() {
    let mut slot = CHILD.lock().unwrap_or_else(|e| e.into_inner());
    if running(&mut slot) {
        if let Some(c) = slot.as_ref() {
            let _ = Command::new("taskkill").args(["/T", "/F", "/PID", &c.id().to_string()]).status();
        }
    }
}

pub fn state() -> Value {
    let dir = root();
    let busy = running(&mut CHILD.lock().unwrap_or_else(|e| e.into_inner()));
    let log = std::fs::read(dir.join("build.log")).unwrap_or_default();
    let tail = String::from_utf8_lossy(&log[log.len().saturating_sub(6000)..]).into_owned();
    let done: Vec<&str> = ACTIONS.iter().copied().filter(|a| dir.join("tools").join(format!("{a}.ok")).exists()).collect();
    json!({ "running": busy, "log": tail, "done": done })
}
