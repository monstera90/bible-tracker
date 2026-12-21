// Версия: 1.0 (21.12) — этап 6, шаг 5: разбор fix.zip / fixit.zip и коммит в ветку через Git Data API (перенос GitHubCommit.kt).
use std::collections::{BTreeMap, BTreeSet};
use std::io::Read;
use std::time::Duration;

use serde_json::{json, Value};

const DELETE_LIST: &str = "_DELETE.txt";
const MAX_DELETIONS: usize = 50;
const MAX_FILE: u64 = 40 * 1024 * 1024;
const MAX_TOTAL: u64 = 120 * 1024 * 1024;
const ATTEMPTS: usize = 3;

pub struct Content {
    pub entries: Vec<(String, Vec<u8>)>,
    pub deletions: Vec<String>,
    pub skipped: usize,
}

/// Путь от корня репозитория или None: без «..», абсолютных, дисков и .git.
pub fn sanitize(raw: &str) -> Option<String> {
    let mut p = raw.replace('\\', "/");
    while let Some(rest) = p.strip_prefix("./") {
        p = rest.to_string();
    }
    if p.is_empty() || p.starts_with('/') || p.contains('\0') || p.as_bytes().get(1) == Some(&b':') {
        return None;
    }
    let bad = p.split('/').any(|s| s.is_empty() || s == "." || s == ".." || s.eq_ignore_ascii_case(".git"));
    (!bad).then_some(p)
}

pub fn read_zip(bytes: &[u8]) -> Result<Content, String> {
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(bytes)).map_err(|e| e.to_string())?;
    let mut files = BTreeMap::new();
    let mut del = BTreeSet::new();
    let (mut skipped, mut total) = (0usize, 0u64);
    for i in 0..zip.len() {
        let f = zip.by_index(i).map_err(|e| e.to_string())?;
        let name = f.name().to_string();
        if f.is_dir() || name.starts_with("__MACOSX/") || name == ".DS_Store" || name.ends_with("/.DS_Store") {
            continue;
        }
        let Some(path) = sanitize(&name) else {
            skipped += 1;
            continue;
        };
        let mut data = Vec::new();
        f.take(MAX_FILE + 1).read_to_end(&mut data).map_err(|e| e.to_string())?;
        total += data.len() as u64;
        if data.len() as u64 > MAX_FILE || total > MAX_TOTAL {
            return Err("архив слишком большой".to_string());
        }
        if path == DELETE_LIST {
            for line in String::from_utf8_lossy(&data).lines() {
                let line = line.trim_start_matches('\u{feff}').trim();
                if line.is_empty() || line.starts_with('#') {
                    continue;
                }
                match sanitize(line).filter(|p| p != DELETE_LIST) {
                    Some(p) => {
                        del.insert(p);
                    }
                    None => skipped += 1,
                }
            }
            continue;
        }
        files.insert(path, data);
    }
    del.retain(|p| !files.contains_key(p));
    if del.len() > MAX_DELETIONS {
        return Err(format!("в {DELETE_LIST} больше {MAX_DELETIONS} путей"));
    }
    Ok(Content { entries: files.into_iter().collect(), deletions: del.into_iter().collect(), skipped })
}

/// Экранирование одного сегмента адреса.
pub fn seg(s: &str) -> String {
    s.bytes()
        .map(|b| if b.is_ascii_alphanumeric() || b"._-".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") })
        .collect()
}

fn path_enc(s: &str) -> String {
    s.split('/').map(seg).collect::<Vec<_>>().join("/")
}

pub struct Target {
    pub token: String,
    pub owner: String,
    pub repo: String,
    pub branch: String,
}

/// (код, тело). Ошибка транспорта — «нет сети».
fn call(agent: &ureq::Agent, token: &str, method: &str, url: &str, body: Option<&Value>) -> Result<(u16, Value), String> {
    let req = agent
        .request(method, url)
        .set("Authorization", &format!("Bearer {token}"))
        .set("Accept", "application/vnd.github+json")
        .set("X-GitHub-Api-Version", "2022-11-28");
    let res = match body {
        Some(b) => req.set("Content-Type", "application/json").send_string(&b.to_string()),
        None => req.call(),
    };
    let (code, resp) = match res {
        Ok(r) => (r.status(), r),
        Err(ureq::Error::Status(c, r)) => (c, r),
        Err(e) => return Err(format!("нет сети: {e}")),
    };
    let text = resp.into_string().map_err(|e| e.to_string())?;
    Ok((code, serde_json::from_str(&text).unwrap_or(Value::Null)))
}

fn ok((code, v): (u16, Value)) -> Result<Value, String> {
    let msg = v["message"].as_str().unwrap_or("");
    match code {
        200..=299 => Ok(v),
        401 => Err("токен GitHub отклонён (401)".to_string()),
        404 => Err("репозиторий или ветка не найдены (404): проверьте owner/repo/branch и права токена".to_string()),
        _ => Err(format!("GitHub {code}: {msg}")),
    }
}

fn sha_of(v: &Value) -> Result<String, String> {
    v.as_str().map(str::to_string).ok_or_else(|| "неожиданный ответ GitHub".to_string())
}

/// Ok(None) — нечего коммитить; Ok(Some((sha, удалено))).
pub fn commit(t: &Target, c: &Content, message: &str) -> Result<Option<(String, usize)>, String> {
    let agent = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(20))
        .timeout_read(Duration::from_secs(90))
        .user_agent("LifeTracker-AutoCommit")
        .build();
    let get = |url: &str| call(&agent, &t.token, "GET", url, None);
    let post = |url: &str, body: Value| -> Result<Value, String> { ok(call(&agent, &t.token, "POST", url, Some(&body))?) };
    let base = format!("https://api.github.com/repos/{}/{}", seg(&t.owner), seg(&t.repo));
    let refs = format!("heads/{}", path_enc(&t.branch));
    let mut blobs: Option<Vec<String>> = None;
    for _ in 0..ATTEMPTS {
        let head = sha_of(&ok(get(&format!("{base}/git/ref/{refs}"))?)?["object"]["sha"])?;
        let base_tree = sha_of(&ok(get(&format!("{base}/git/commits/{head}"))?)?["tree"]["sha"])?;
        if blobs.is_none() {
            let mut list = Vec::new();
            for (_, data) in &c.entries {
                let body = json!({ "content": crate::claude_task::base64_encode(data), "encoding": "base64" });
                list.push(sha_of(&post(&format!("{base}/git/blobs"), body)?["sha"])?);
            }
            blobs = Some(list);
        }
        let mut items: Vec<Value> = c
            .entries
            .iter()
            .zip(blobs.iter().flatten())
            .map(|((p, _), sha)| json!({ "path": p, "mode": "100644", "type": "blob", "sha": sha }))
            .collect();
        let mut removed = 0;
        for d in &c.deletions {
            let (code, v) = get(&format!("{base}/contents/{}?ref={}", path_enc(d), seg(&t.branch)))?;
            if code == 200 && v["type"] == "file" {
                items.push(json!({ "path": d, "mode": "100644", "type": "blob", "sha": Value::Null }));
                removed += 1;
            }
        }
        if items.is_empty() {
            return Ok(None);
        }
        let tree = sha_of(&post(&format!("{base}/git/trees"), json!({ "base_tree": base_tree, "tree": items }))?["sha"])?;
        if tree == base_tree {
            return Ok(None);
        }
        let new = sha_of(&post(&format!("{base}/git/commits"), json!({ "message": message, "tree": tree, "parents": [head] }))?["sha"])?;
        let res = call(&agent, &t.token, "PATCH", &format!("{base}/git/refs/{refs}"), Some(&json!({ "sha": new, "force": false })))?;
        if res.0 == 422 {
            continue; // ветка сдвинулась
        }
        ok(res)?;
        return Ok(Some((new, removed)));
    }
    Err(format!("ветка {} постоянно меняется, исчерпаны попытки", t.branch))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn paths_are_safe() {
        assert_eq!(sanitize("./a/b.js").as_deref(), Some("a/b.js"));
        for bad in ["", "/a", "a/../b", "C:x", "a//b", ".git/config", "a/"] {
            assert!(sanitize(bad).is_none(), "{bad}");
        }
    }

    #[test]
    fn zip_with_delete_list() {
        let mut w = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
        for (name, data) in [("a.txt", "1"), ("../x", "2"), (DELETE_LIST, "# c\nold.js\na.txt\n")] {
            w.start_file(name, zip::write::SimpleFileOptions::default()).unwrap();
            w.write_all(data.as_bytes()).unwrap();
        }
        let c = read_zip(&w.finish().unwrap().into_inner()).unwrap();
        assert_eq!(c.entries.len(), 1);
        assert_eq!((c.deletions, c.skipped), (vec!["old.js".to_string()], 1));
    }
}
