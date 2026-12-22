// Версия: 1.0 (20.12) — сеть и файлы для автообновления Windows-клиента: загрузка по HTTPS, SHA-256, безопасная распаковка zip.
// Общий код для webupdate.rs (живое обновление веб-части) и selfupdate.rs (обновление самого exe). Аналог FileDownloads + UpdateChecks
// из Android-оболочки, но без сервиса и очередей: загрузка идёт в потоке вызывающего. Чистые функции (url_allowed, safe_entry_name,
// is_sha256, sha256_hex) и распаковка проверяются `cargo test` без сети.

use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::time::Duration;

use sha2::{Digest, Sha256};

/// Сколько байт скачано файлами с запуска (вкладка «Трафик»).
pub static DOWNLOADED: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);

fn agent() -> ureq::Agent {
    ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(15))
        .timeout_read(Duration::from_secs(30))
        .redirects(5)
        .user_agent("LifeTracker-Windows-Updater")
        .build()
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect::<String>()
}

pub fn sha256_hex(data: &[u8]) -> String {
    let mut h = Sha256::new();
    h.update(data);
    hex(&h.finalize())
}

/// Строка — ровно 64 hex-символа нижнего регистра.
pub fn is_sha256(s: &str) -> bool {
    s.len() == 64 && s.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

/// Адрес разрешён: начинается с `prefix`, без пробелов и (если задан) оканчивается на `suffix`.
pub fn url_allowed(url: &str, prefix: &str, suffix: &str) -> bool {
    url.starts_with(prefix) && !url.chars().any(|c| c.is_whitespace()) && (suffix.is_empty() || url.ends_with(suffix))
}

/// Скачивает небольшой текст (JSON). Ответ длиннее `limit` байт — ошибка.
pub fn fetch_text(url: &str, limit: usize, accept: &str) -> Result<String, String> {
    let resp = agent().get(url).set("Accept", accept).call().map_err(|e| format!("{e}"))?;
    let mut buf: Vec<u8> = Vec::new();
    resp.into_reader()
        .take(limit as u64 + 1)
        .read_to_end(&mut buf)
        .map_err(|e| format!("чтение ответа: {e}"))?;
    if buf.len() > limit {
        return Err("ответ сервера слишком большой".to_string());
    }
    String::from_utf8(buf).map_err(|_| "ответ не в UTF-8".to_string())
}

fn part_path(dest: &Path) -> PathBuf {
    let mut s = dest.as_os_str().to_owned();
    s.push(".part");
    PathBuf::from(s)
}

/// Скачивает файл в `dest` (через `dest.part`): предел размера, сверка SHA-256, прогресс (скачано, всего; всего 0 — неизвестно).
/// При любой ошибке рабочий файл удаляется, прежний `dest` не трогается до успешной проверки.
pub fn download_file(
    url: &str,
    dest: &Path,
    max_bytes: u64,
    expected_sha: Option<&str>,
    progress: &mut dyn FnMut(u64, u64),
) -> Result<(), String> {
    let resp = agent().get(url).set("Accept", "*/*").call().map_err(|e| format!("{e}"))?;
    let total: u64 = resp.header("Content-Length").and_then(|v| v.trim().parse::<u64>().ok()).unwrap_or(0);
    if max_bytes > 0 && total > max_bytes {
        return Err("файл слишком большой".to_string());
    }
    if let Some(dir) = dest.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("не удалось создать папку: {e}"))?;
    }
    let part = part_path(dest);
    let result = (|| -> Result<(), String> {
        let mut reader = resp.into_reader();
        let mut file = fs::File::create(&part).map_err(|e| format!("не удалось создать файл: {e}"))?;
        let mut hasher = Sha256::new();
        let mut buf = vec![0u8; 64 * 1024];
        let mut done: u64 = 0;
        loop {
            let n = reader.read(&mut buf).map_err(|e| format!("обрыв загрузки: {e}"))?;
            if n == 0 {
                break;
            }
            done += n as u64;
            DOWNLOADED.fetch_add(n as u64, std::sync::atomic::Ordering::Relaxed);
            if max_bytes > 0 && done > max_bytes {
                return Err("файл слишком большой".to_string());
            }
            hasher.update(&buf[..n]);
            file.write_all(&buf[..n]).map_err(|e| format!("запись файла: {e}"))?;
            progress(done, total);
        }
        file.flush().map_err(|e| format!("запись файла: {e}"))?;
        drop(file);
        if total > 0 && done != total {
            return Err(format!("скачано {done} байт из {total}"));
        }
        if let Some(exp) = expected_sha {
            let got = hex(&hasher.finalize());
            if got != exp.trim().to_lowercase() {
                return Err(format!("sha256 не совпал (скачано {got}, ожидалось {exp})"));
            }
        }
        Ok(())
    })();
    match result {
        Ok(()) => {
            let _ = fs::remove_file(dest);
            fs::rename(&part, dest).map_err(|e| {
                let _ = fs::remove_file(&part);
                format!("не удалось сохранить файл: {e}")
            })
        }
        Err(e) => {
            let _ = fs::remove_file(&part);
            Err(e)
        }
    }
}

/// Имя записи в zip допустимо: относительный путь без `..`, `.`, обратных косых, двоеточий (диск Windows) и нулевых байтов.
pub fn safe_entry_name(name: &str) -> bool {
    if name.is_empty() || name.starts_with('/') || name.contains('\\') || name.contains('\0') || name.contains(':') {
        return false;
    }
    !name.split('/').any(|seg| seg == ".." || seg == ".")
}

/// Распаковывает zip в `dest` (папка создаётся заново). Защита от zip-slip, пределы числа файлов и распакованного размера.
pub fn extract_zip(zip_path: &Path, dest: &Path, max_entries: usize, max_unpacked: u64) -> Result<(), String> {
    let f = fs::File::open(zip_path).map_err(|e| format!("не удалось открыть архив: {e}"))?;
    let mut archive = zip::ZipArchive::new(std::io::BufReader::new(f)).map_err(|e| format!("не zip-архив: {e}"))?;
    if archive.len() == 0 {
        return Err("пустой архив".to_string());
    }
    if archive.len() > max_entries {
        return Err("в архиве слишком много файлов".to_string());
    }
    let _ = fs::remove_dir_all(dest);
    fs::create_dir_all(dest).map_err(|e| format!("не удалось создать папку {}: {e}", dest.display()))?;
    let mut total: u64 = 0;
    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| format!("повреждённый архив: {e}"))?;
        let raw = entry.name().to_string();
        if !safe_entry_name(&raw) {
            return Err(format!("недопустимый путь в архиве: {raw}"));
        }
        let mut out = dest.to_path_buf();
        for seg in raw.trim_end_matches('/').split('/') {
            if !seg.is_empty() {
                out.push(seg);
            }
        }
        if entry.is_dir() {
            fs::create_dir_all(&out).map_err(|e| format!("не удалось создать папку: {e}"))?;
            continue;
        }
        if let Some(parent) = out.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("не удалось создать папку: {e}"))?;
        }
        let mut fo = fs::File::create(&out).map_err(|e| format!("не удалось создать файл {raw}: {e}"))?;
        let remaining = max_unpacked.saturating_sub(total);
        let mut limited = (&mut entry).take(remaining + 1);
        let n = std::io::copy(&mut limited, &mut fo).map_err(|e| format!("распаковка {raw}: {e}"))?;
        total += n;
        if total > max_unpacked {
            return Err("распакованное содержимое слишком большое".to_string());
        }
    }
    Ok(())
}

/// Рекурсивное копирование папки (для установки новой версии exe и www/).
pub fn copy_dir_all(src: &Path, dst: &Path) -> Result<(), String> {
    fs::create_dir_all(dst).map_err(|e| format!("не удалось создать {}: {e}", dst.display()))?;
    let rd = fs::read_dir(src).map_err(|e| format!("не удалось прочитать {}: {e}", src.display()))?;
    for item in rd {
        let item = item.map_err(|e| format!("чтение папки: {e}"))?;
        let from = item.path();
        let to = dst.join(item.file_name());
        let ft = item.file_type().map_err(|e| format!("чтение папки: {e}"))?;
        if ft.is_dir() {
            copy_dir_all(&from, &to)?;
        } else {
            fs::copy(&from, &to).map_err(|e| format!("копирование {}: {e}", from.display()))?;
        }
    }
    Ok(())
}

// ---------------------------------------------------------------- помощники для тестов других модулей

#[cfg(test)]
pub fn test_temp_dir(name: &str) -> PathBuf {
    let p = std::env::temp_dir().join(format!("lt-test-{}-{}", name, std::process::id()));
    let _ = fs::remove_dir_all(&p);
    fs::create_dir_all(&p).expect("временная папка создаётся");
    p
}

#[cfg(test)]
pub fn write_test_zip(path: &Path, entries: &[(&str, &str)]) {
    let mut w = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    let opt = zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored);
    for (name, data) in entries {
        w.start_file(*name, opt).expect("запись в zip начинается");
        w.write_all(data.as_bytes()).expect("данные пишутся");
    }
    let bytes = w.finish().expect("zip завершается").into_inner();
    fs::write(path, bytes).expect("zip записывается");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sha256_known_value() {
        assert_eq!(sha256_hex(b"abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        assert!(is_sha256(&sha256_hex(b"abc")));
        assert!(!is_sha256("BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD"));
        assert!(!is_sha256("abc"));
    }

    #[test]
    fn url_rules() {
        let p = "https://github.com/monstera90/bible-tracker/releases/download/";
        assert!(url_allowed(&format!("{p}web-v1/web-v1.zip"), p, ".zip"));
        assert!(!url_allowed("https://evil.example/web-v1.zip", p, ".zip"));
        assert!(!url_allowed(&format!("{p}web-v1/a b.zip"), p, ".zip"));
        assert!(!url_allowed(&format!("{p}web-v1/web-v1.exe"), p, ".zip"));
        assert!(url_allowed(&format!("{p}x/win-version.json"), p, ""));
    }

    #[test]
    fn entry_names() {
        assert!(safe_entry_name("index.html"));
        assert!(safe_entry_name("vendor/a/b.js"));
        assert!(safe_entry_name("LifeTracker/www/"));
        assert!(!safe_entry_name(""));
        assert!(!safe_entry_name("/etc/passwd"));
        assert!(!safe_entry_name("../evil.txt"));
        assert!(!safe_entry_name("a/../../b"));
        assert!(!safe_entry_name("a\\b"));
        assert!(!safe_entry_name("C:/x"));
        assert!(!safe_entry_name("a\0b"));
    }

    #[test]
    fn extract_good_zip_and_reject_garbage() {
        let dir = test_temp_dir("net-extract");
        let z = dir.join("good.zip");
        write_test_zip(&z, &[("index.html", "<html></html>"), ("vendor/a.js", "// a")]);
        let out = dir.join("out");
        extract_zip(&z, &out, 100, 1_000_000).expect("нормальный zip распаковывается");
        assert_eq!(fs::read_to_string(out.join("index.html")).unwrap(), "<html></html>");
        assert_eq!(fs::read_to_string(out.join("vendor").join("a.js")).unwrap(), "// a");

        // лимит числа файлов и размера
        assert!(extract_zip(&z, &dir.join("o2"), 1, 1_000_000).is_err());
        assert!(extract_zip(&z, &dir.join("o3"), 100, 5).is_err());

        let g = dir.join("garbage.zip");
        fs::write(&g, "это вообще не zip").unwrap();
        assert!(extract_zip(&g, &dir.join("o4"), 100, 1_000_000).is_err());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn copy_dir_recursive() {
        let dir = test_temp_dir("net-copy");
        fs::create_dir_all(dir.join("src").join("sub")).unwrap();
        fs::write(dir.join("src").join("a.txt"), "a").unwrap();
        fs::write(dir.join("src").join("sub").join("b.txt"), "b").unwrap();
        copy_dir_all(&dir.join("src"), &dir.join("dst")).unwrap();
        assert_eq!(fs::read_to_string(dir.join("dst").join("sub").join("b.txt")).unwrap(), "b");
        let _ = fs::remove_dir_all(&dir);
    }
}
