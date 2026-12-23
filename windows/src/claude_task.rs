// Версия: 1.2 (23.12) — repo_archive() и архив в текущий диалог (attach_repo.js, общий с APK). Откат: claude_task.rs 1.1.
// Версия: 1.1 (21.12) — задачи swipeglide (fixit.zip) и файлы / видео задачи ({ref}). Откат: claude_task.rs 1.0.
// Версия: 1.0 (21.12) — этап 6, шаг 4: подготовка задачи (архив репозитория, картинки) и ход отправки в чат тем же send_task.js, что в APK.
// Перенос ClaudeTask.kt и части ClaudeTab.kt. Само окно (WebView2) — в claude.rs.
use std::path::Path;

use serde_json::{json, Value};

/// Адрес репозитория — тот же, что ClaudeTaskZip.URL_MAIN в APK.
const REPO_URL: &str = "https://github.com/monstera90/bible-tracker/archive/refs/heads/main.zip";
const ZIP_NAME: &str = "bible-tracker-main.zip";
const SEND_SCRIPT: &str = include_str!("../../android/app/src/main/assets/claude/send_task.js");
const ATTACH_SCRIPT: &str = include_str!("../../android/app/src/main/assets/claude/attach_repo.js");
pub const ATTACH_PROBE_JS: &str = "(window.__ltAttach?window.__ltAttach.status():null)";
pub const RESUME_TEXT: &str = "Доделай работу и примени диффы к обновленному репозиторию (прилагается). Отдай для скачивания fix.zip";
const MAX_ZIP: u64 = 120 * 1024 * 1024;
const MAX_IMAGES: usize = 15;
const MAX_IMAGE: usize = 12 * 1024 * 1024;
const MAX_IMAGES_TOTAL: usize = 24 * 1024 * 1024;
const CHUNK: usize = 255 * 1024; // кратно 3: куски base64 не имеют «хвостов»
const TIMEOUT_MS: i64 = 600_000;
const STALL_MS: i64 = 45_000;
const MAX_RESTARTS: u32 = 2;
const STAGE_SENT: &str = "Отправлено, жду подтверждения";

/// Задача до скачивания архива.
#[derive(Debug, Clone, Default)]
pub struct Prep {
    pub req: String,
    pub tab: String,
    pub text: String,
    pub plain: bool,
    pub fixit: bool,
    pub resume_path: Option<String>,
    pub images: String,
}

#[derive(Debug, Clone)]
pub struct Attach {
    pub name: String,
    pub mime: String,
    pub bytes: Vec<u8>,
}

/// Задача, готовая к отправке в чат.
#[derive(Debug, Clone)]
pub struct Job {
    pub prep: Prep,
    pub zip: Option<Vec<u8>>,
    pub images: Vec<Attach>,
}

pub fn base64_encode(data: &[u8]) -> String {
    const A: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity((data.len() + 2) / 3 * 4);
    for c in data.chunks(3) {
        let n = (c[0] as u32) << 16 | (*c.get(1).unwrap_or(&0) as u32) << 8 | *c.get(2).unwrap_or(&0) as u32;
        for i in 0..4 {
            if i <= c.len() {
                out.push(A[(n >> (18 - 6 * i) & 63) as usize] as char);
            } else {
                out.push('=');
            }
        }
    }
    out
}

/// Картинки от страницы: JSON-массив [{name, mime, b64}].
pub fn parse_images(raw: &str, dir: &Path) -> Result<Vec<Attach>, String> {
    if raw.trim().is_empty() {
        return Ok(Vec::new());
    }
    let arr: Vec<Value> = serde_json::from_str(raw).map_err(|_| "список картинок повреждён".to_string())?;
    let mut out = Vec::new();
    let mut total = 0;
    let mut file_total = 0;
    for (i, v) in arr.iter().take(MAX_IMAGES).enumerate() {
        let file = v.get("ref").and_then(Value::as_str);
        let bytes = match file {
            Some(r) => crate::claude_files::read(dir, r)?,
            None => crate::taskfiles::base64_decode(v.get("b64").and_then(Value::as_str).unwrap_or("")).ok_or("картинка повреждена")?,
        };
        if bytes.is_empty() {
            continue;
        }
        if file.is_some() {
            file_total += bytes.len();
            if file_total > crate::claude_files::MAX_TOTAL {
                return Err("файлы слишком большие".to_string());
            }
        } else {
            total += bytes.len();
            if bytes.len() > MAX_IMAGE || total > MAX_IMAGES_TOTAL {
                return Err("картинки слишком большие".to_string());
            }
        }
        let mime = v.get("mime").and_then(Value::as_str).filter(|m| file.is_some() || m.starts_with("image/"))
            .unwrap_or(if file.is_some() { "application/octet-stream" } else { "image/png" }).to_string();
        let raw_name = v.get("name").and_then(Value::as_str).unwrap_or("");
        let mut name: String = raw_name.chars().map(|c| if c.is_control() || "\\/:*?\"<>|".contains(c) { '_' } else { c }).take(120).collect();
        if name.trim().is_empty() {
            name = format!("image{}", i + 1);
        }
        if file.is_none() && !name.contains('.') {
            name.push_str(if mime == "image/jpeg" { ".jpg" } else { ".png" });
        }
        out.push(Attach { name, mime, bytes });
    }
    Ok(out)
}

fn download_repo(dir: &Path, req: &str, url: &str) -> Result<Vec<u8>, String> {
    let file = dir.join(format!("{req}.zip"));
    let mut last = String::new();
    for delay in [0u64, 4, 12, 30] {
        std::thread::sleep(std::time::Duration::from_secs(delay));
        match crate::net::download_file(url, &file, MAX_ZIP, None, &mut |_, _| {}) {
            Ok(()) => {
                let bytes = std::fs::read(&file).map_err(|e| e.to_string());
                let _ = std::fs::remove_file(&file);
                let bytes = bytes?;
                return if bytes.starts_with(b"PK") { Ok(bytes) } else { Err("получен не zip".to_string()) };
            }
            Err(e) => last = e,
        }
    }
    Err(last)
}

/// Архив репозитория: bible-tracker (fix.zip) или swipeglide (fixit.zip). Блокирует поток.
pub fn repo_archive(dir: &Path, req: &str, fixit: bool) -> Result<Vec<u8>, String> {
    let url = if fixit {
        crate::autocommit::Settings::load(dir).fixit_url().ok_or("не заданы owner и repo для fixit.zip")?
    } else {
        REPO_URL.to_string()
    };
    download_repo(dir, req, &url).map_err(|e| format!("не удалось скачать репозиторий: {e}"))
}

/// Скрипты, прикрепляющие архив в открытом диалоге (сообщение не отправляется).
pub fn attach_scripts(zip: &[u8], fixit: bool) -> Vec<String> {
    let mut out = vec![ATTACH_SCRIPT.to_string(), format!("window.__ltAttachInit({});", zip.len())];
    out.extend(zip.chunks(CHUNK).map(|c| format!("window.__ltAttachPut('{}');", base64_encode(c))));
    let name = if fixit { "swipeglide-main.zip" } else { ZIP_NAME };
    out.push(format!("window.__ltAttachStart({});", json!({ "name": name })));
    out
}

/// Всплывающая подсказка на странице claude.ai (на Android это toast).
pub fn toast_js(text: &str) -> String {
    format!(
        "(function(t){{var d=document.getElementById('__ltToast');if(!d){{d=document.createElement('div');d.id='__ltToast';\
d.style.cssText='position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:2147483647;max-width:90%;padding:10px 16px;\
border-radius:12px;background:rgba(30,30,30,.92);color:#fff;font:14px/1.35 system-ui,sans-serif;pointer-events:none';\
document.documentElement.appendChild(d);}}d.textContent=t;clearTimeout(window.__ltToastT);\
window.__ltToastT=setTimeout(function(){{d.remove();}},5000);}})({});",
        Value::String(text.to_string())
    )
}

/// Скачать архив и разобрать картинки. Блокирует поток.
pub fn prepare(dir: &Path, prep: Prep) -> Result<Job, String> {
    let images = parse_images(&prep.images, dir).map_err(|e| format!("не удалось принять картинки задачи: {e}"))?;
    let zip = if prep.plain {
        None
    } else {
        Some(repo_archive(dir, &prep.req, prep.fixit)?)
    };
    Ok(Job { prep, zip, images })
}

/// Скрипты, передающие странице файлы и запускающие отправку (выполняются по порядку).
pub fn upload_scripts(job: &Job, attempt: &str) -> Vec<String> {
    let mut out = vec![SEND_SCRIPT.to_string()];
    let files = job.zip.iter().map(|z| (0, z)).chain(job.images.iter().enumerate().map(|(i, a)| (i + 1, &a.bytes)));
    for (idx, bytes) in files {
        out.push(format!("window.__ltTaskInit({}, {idx});", bytes.len()));
        for c in bytes.chunks(CHUNK) {
            out.push(format!("window.__ltTaskPut('{}', {idx});", base64_encode(c)));
        }
    }
    let images: Vec<Value> = job.images.iter().map(|a| json!({ "name": a.name, "type": a.mime })).collect();
    let cfg = json!({
        "reqId": job.prep.req, "text": job.prep.text, "name": if job.zip.is_none() { "" } else if job.prep.fixit { "swipeglide-main.zip" } else { ZIP_NAME },
        "plain": job.prep.plain, "fixit": job.prep.fixit, "resume": job.prep.resume_path.is_some(), "images": images, "attempt": attempt,
    });
    out.push(format!("window.__ltTaskStart({cfg});"));
    out
}

/// Что спросить у страницы: null, пока не загрузилась новая (старая помечена __ltStale).
pub const PROBE_JS: &str = "(function(){if(window.__ltStale||location.hostname!=='claude.ai'||document.readyState==='loading')return null;var t=window.__ltTask;return {path:location.pathname,task:t?t.status():null};})()";

#[derive(Debug, Default)]
pub struct Progress {
    pub started: i64,
    pub last_change: i64,
    pub uploaded: bool,
    pub restarts: u32,
    pub sent_seen: bool,
    pub chat: String,
    last_sig: String,
}

impl Progress {
    pub fn new(now: i64) -> Progress {
        Progress { started: now, last_change: now, ..Progress::default() }
    }
}

#[derive(Debug, PartialEq)]
pub enum Next {
    Wait,
    Upload,
    Reload,
    Finish(bool, String),
}

fn stalled(p: &mut Progress, now: i64) -> Next {
    // сообщение могло уйти: заново страницу не грузим, иначе задача отправится ещё раз
    if p.sent_seen || p.restarts >= MAX_RESTARTS || now - p.last_change <= STALL_MS {
        return Next::Wait;
    }
    p.restarts += 1;
    p.last_change = now;
    p.uploaded = false;
    p.last_sig.clear();
    Next::Reload
}

/// Один шаг отправки по ответу страницы на PROBE_JS.
pub fn step(p: &mut Progress, probe: Option<&Value>, req: &str, resume: Option<&str>, now: i64) -> Next {
    if now - p.started >= TIMEOUT_MS {
        return Next::Finish(false, "время ожидания вышло".to_string());
    }
    let Some(probe) = probe.filter(|v| v.is_object()) else { return stalled(p, now) };
    let path = probe.get("path").and_then(Value::as_str).unwrap_or("");
    if path.starts_with("/login") || path.starts_with("/logout") {
        return Next::Finish(false, "во вкладке нет входа в Claude — войдите и повторите".to_string());
    }
    let fresh = path == "/new" || path == "/";
    if !p.uploaded {
        let ready = match resume {
            Some(r) if fresh && r != path => return Next::Finish(false, "прежний диалог агента не найден (возможно, удалён)".to_string()),
            Some(r) => path.trim_end_matches('/') == r,
            None => fresh,
        };
        if !ready {
            return stalled(p, now);
        }
        p.uploaded = true;
        p.last_change = now;
        return Next::Upload;
    }
    if path.starts_with("/chat/") {
        p.chat = path.to_string();
    }
    let task = probe.get("task").filter(|t| t.get("reqId").and_then(Value::as_str) == Some(req));
    let Some(task) = task else {
        // страница ушла в новый чат — сообщение отправлено
        return if resume.is_none() && path.starts_with("/chat/") { Next::Finish(true, String::new()) } else { stalled(p, now) };
    };
    let state = task.get("state").and_then(Value::as_str).unwrap_or("");
    let msg = task.get("msg").and_then(Value::as_str).unwrap_or("");
    let sig = format!("{state}|{msg}");
    if sig != p.last_sig {
        p.last_sig = sig;
        p.last_change = now;
    }
    p.sent_seen |= msg == STAGE_SENT;
    match state {
        "sent" => Next::Finish(true, msg.to_string()),
        "error" => Next::Finish(false, if msg.is_empty() { "не удалось отправить".to_string() } else { msg.to_string() }),
        _ => stalled(p, now),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base64_roundtrip() {
        assert_eq!(base64_encode(b""), "");
        assert_eq!(base64_encode(b"f"), "Zg==");
        assert_eq!(base64_encode(b"fo"), "Zm8=");
        assert_eq!(base64_encode(b"foobar"), "Zm9vYmFy");
    }

    #[test]
    fn images_are_checked() {
        let d = Path::new("no-such-dir");
        let a = parse_images(r#"[{"name":"a/b","mime":"image/jpeg","b64":"Zm9v"}]"#, d).unwrap();
        assert_eq!((a[0].name.as_str(), a[0].bytes.as_slice()), ("a_b.jpg", &b"foo"[..]));
        assert!(parse_images(r#"[{"ref":"f1"}]"#, d).is_err());
        assert!(parse_images("", d).unwrap().is_empty());
    }

    #[test]
    fn send_steps() {
        let mut p = Progress::new(0);
        assert_eq!(step(&mut p, None, "a", None, 1), Next::Wait);
        assert_eq!(step(&mut p, Some(&json!({"path":"/new","task":null})), "a", None, 2), Next::Upload);
        let working = json!({"path":"/new","task":{"reqId":"a","state":"working","msg":"Жду"}});
        assert_eq!(step(&mut p, Some(&working), "a", None, 3), Next::Wait);
        assert_eq!(step(&mut p, Some(&json!({"path":"/chat/1","task":null})), "a", None, 4), Next::Finish(true, String::new()));
        assert_eq!(p.chat, "/chat/1");
        let mut q = Progress::new(0);
        assert!(matches!(step(&mut q, Some(&json!({"path":"/new"})), "a", Some("/chat/9"), 1), Next::Finish(false, _)));
        assert_eq!(step(&mut Progress::new(0), None, "a", None, STALL_MS + 1), Next::Reload);
    }
}
