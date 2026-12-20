// Версия: 1.0 (20.12) — раздача веб-части из папки www/ рядом с exe под адресом схемы lt:// (на Windows это http://lt.localhost/).
// Аналог WebAssetServer.kt из Android-оболочки. Здесь только чистая логика (путь -> файл, тип содержимого): её можно проверять `cargo test` без окна.

use std::path::{Path, PathBuf};

/// Имя схемы. На Windows WebView2 открывает её как http://lt.localhost/.
/// ⚠️ НЕ МЕНЯТЬ ПОСЛЕ ПЕРВОГО РЕЛИЗА: от схемы и хоста зависит origin, а значит весь localStorage / IndexedDB / OPFS приложения
/// (то же правило, что для https://localhost в Android).
pub const SCHEME: &str = "lt";
pub const START_URL: &str = "http://lt.localhost/index.html";

/// Разбирает %XX в пути запроса. Некорректные последовательности и не-UTF-8 дают None.
fn percent_decode(s: &str) -> Option<String> {
    let b = s.as_bytes();
    let mut out: Vec<u8> = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' {
            if i + 2 >= b.len() {
                return None; // после % нужно два символа
            }
            let hi = (b[i + 1] as char).to_digit(16)?;
            let lo = (b[i + 2] as char).to_digit(16)?;
            out.push((hi * 16 + lo) as u8);
            i += 3;
        } else {
            out.push(b[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}

/// Превращает путь из адреса запроса в безопасный относительный путь внутри корня веб-части.
/// None — путь недопустим (выход за корень, служебные символы Windows).
pub fn sanitize(uri_path: &str) -> Option<String> {
    let no_query = uri_path.split(['?', '#']).next().unwrap_or("");
    let decoded = percent_decode(no_query)?;
    let trimmed = decoded.trim_start_matches('/');
    if trimmed.is_empty() {
        return Some("index.html".to_string());
    }
    if trimmed.contains('\0') || trimmed.contains('\\') || trimmed.contains(':') {
        return None;
    }
    for seg in trimmed.split('/') {
        if seg == ".." || seg == "." {
            return None;
        }
    }
    Some(trimmed.to_string())
}

/// Полный путь к файлу веб-части или None, если путь недопустим.
pub fn resolve(root: &Path, uri_path: &str) -> Option<PathBuf> {
    let rel = sanitize(uri_path)?;
    let mut p = root.to_path_buf();
    for seg in rel.split('/') {
        if !seg.is_empty() {
            p.push(seg);
        }
    }
    Some(p)
}

pub fn mime_for(path: &Path) -> &'static str {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .unwrap_or_default();
    match ext.as_str() {
        "html" | "htm" => "text/html; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" | "webmanifest" => "application/json; charset=utf-8",
        "txt" | "md" => "text/plain; charset=utf-8",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "ico" => "image/x-icon",
        "ttf" => "font/ttf",
        "otf" => "font/otf",
        "woff" => "font/woff",
        "woff2" => "font/woff2",
        "wasm" => "application/wasm",
        "pdf" => "application/pdf",
        "mp3" => "audio/mpeg",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        _ => "application/octet-stream",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn empty_path_is_index() {
        assert_eq!(sanitize("/").as_deref(), Some("index.html"));
        assert_eq!(sanitize("").as_deref(), Some("index.html"));
    }

    #[test]
    fn plain_and_nested_paths() {
        assert_eq!(sanitize("/my.js").as_deref(), Some("my.js"));
        assert_eq!(sanitize("/vendor/a/b.js?x=1#h").as_deref(), Some("vendor/a/b.js"));
    }

    #[test]
    fn rejects_traversal_and_windows_tricks() {
        assert!(sanitize("/../secret").is_none());
        assert!(sanitize("/a/../../b").is_none());
        assert!(sanitize("/%2e%2e/secret").is_none());
        assert!(sanitize("/a\\b").is_none());
        assert!(sanitize("/%5c..%5cx").is_none());
        assert!(sanitize("/C:/Windows/win.ini").is_none());
        assert!(sanitize("/a%00b").is_none());
    }

    #[test]
    fn percent_decoding() {
        assert_eq!(sanitize("/%D0%BA.js").as_deref(), Some("к.js"));
        assert!(sanitize("/%zz").is_none());
        assert!(sanitize("/abc%2").is_none());
        assert!(sanitize("/abc%").is_none());
    }

    #[test]
    fn mime_types() {
        assert_eq!(mime_for(Path::new("a/index.html")), "text/html; charset=utf-8");
        assert_eq!(mime_for(Path::new("my.JS")), "text/javascript; charset=utf-8");
        assert_eq!(mime_for(Path::new("x.unknown")), "application/octet-stream");
    }

    #[test]
    fn resolve_joins_under_root() {
        let root = Path::new("www");
        assert_eq!(resolve(root, "/a/b.css").unwrap(), Path::new("www").join("a").join("b.css"));
        assert!(resolve(root, "/../x").is_none());
    }
}
