// Версия: 1.0 (21.12) — этап 6: файлы и видео задачи (claudeTaskFile*): страница передаёт их кусками base64, в задаче остаётся ссылка {ref}.
// Пределы — как в APK: 30 МБ на файл. Файлы лежат в claude/refs и удаляются через 3 дня.
use std::io::Write;
use std::path::{Path, PathBuf};

pub const MAX_ONE: u64 = 30 * 1024 * 1024;
pub const MAX_TOTAL: usize = 60 * 1024 * 1024;
const KEEP_SECS: u64 = 3 * 24 * 3600;

fn path(dir: &Path, r: &str) -> Option<PathBuf> {
    crate::claude_queue::valid_req_id(r).then(|| dir.join("refs").join(r))
}

/// Новая пустая запись; пустая строка — не вышло.
pub fn begin(dir: &Path) -> String {
    let r = format!("f{}", &crate::taskfiles::new_token().chars().filter(|c| c.is_ascii_alphanumeric()).take(24).collect::<String>());
    let _ = std::fs::create_dir_all(dir.join("refs"));
    match path(dir, &r) {
        Some(p) if std::fs::write(&p, b"").is_ok() => r,
        _ => String::new(),
    }
}

pub fn append(dir: &Path, r: &str, b64: &str) -> bool {
    let (Some(p), Some(data)) = (path(dir, r), crate::taskfiles::base64_decode(b64)) else { return false };
    let Ok(mut f) = std::fs::OpenOptions::new().append(true).open(p) else { return false };
    let size = f.metadata().map(|m| m.len()).unwrap_or(u64::MAX);
    size.saturating_add(data.len() as u64) <= MAX_ONE && f.write_all(&data).is_ok()
}

pub fn finish(dir: &Path, r: &str) -> String {
    if path(dir, r).is_some_and(|p| p.exists()) {
        r#"{"ok":true}"#.to_string()
    } else {
        r#"{"ok":false,"error":"файл не найден"}"#.to_string()
    }
}

pub fn cancel(dir: &Path, r: &str) {
    if let Some(p) = path(dir, r) {
        let _ = std::fs::remove_file(p);
    }
}

pub fn read(dir: &Path, r: &str) -> Result<Vec<u8>, String> {
    path(dir, r).and_then(|p| std::fs::read(p).ok()).ok_or_else(|| "файл задачи не найден: приложите его заново".to_string())
}

pub fn purge_old(dir: &Path) {
    let Ok(list) = std::fs::read_dir(dir.join("refs")) else { return };
    for e in list.flatten() {
        let age = e.metadata().and_then(|m| m.modified()).ok().and_then(|t| t.elapsed().ok());
        if age.is_some_and(|a| a.as_secs() > KEEP_SECS) {
            let _ = std::fs::remove_file(e.path());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn upload_roundtrip() {
        let dir = std::env::temp_dir().join(format!("lt-refs-{}", std::process::id()));
        let r = begin(&dir);
        assert!(append(&dir, &r, "Zm9v") && append(&dir, &r, "YmFy"));
        assert!(finish(&dir, &r).contains("true"));
        assert_eq!(read(&dir, &r).unwrap(), b"foobar");
        cancel(&dir, &r);
        assert!(read(&dir, &r).is_err() && !append(&dir, "../x", "Zm9v"));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
