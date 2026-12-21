// Версия: 1.0 (21.12) — этап 6, шаг 5: настройки автокоммита fix.zip / fixit.zip, токен GitHub (DPAPI), «последний результат» и сам коммит.
// Файлы — в папке claude/: autocommit.json (без токена), token.bin (зашифрован DPAPI для текущего пользователя).
use std::path::Path;

use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::github;

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Last {
    pub time: i64,
    pub status: String,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct Project {
    pub enabled: bool,
    pub owner: String,
    pub repo: String,
    pub branch: String,
    pub last: Last,
}

impl Default for Project {
    fn default() -> Self {
        Project { enabled: false, owner: String::new(), repo: String::new(), branch: "main".into(), last: Last::default() }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    pub fix: Project,
    pub fixit: Project,
}

impl Default for Settings {
    fn default() -> Self {
        Settings { fix: Project { enabled: true, ..Project::default() }, fixit: Project::default() }
    }
}

impl Settings {
    pub fn load(dir: &Path) -> Settings {
        serde_json::from_str(&std::fs::read_to_string(dir.join("autocommit.json")).unwrap_or_default()).unwrap_or_default()
    }

    pub fn store(&self, dir: &Path) -> bool {
        std::fs::write(dir.join("autocommit.json"), serde_json::to_string(self).unwrap_or_default()).is_ok()
    }

    pub fn project(&mut self, fixit: bool) -> &mut Project {
        if fixit { &mut self.fixit } else { &mut self.fix }
    }

    /// То же, что autoCommitGet / autoCommitFixitGet в APK.
    pub fn state_json(&mut self, fixit: bool, token_set: bool) -> String {
        let p = self.project(fixit);
        json!({ "enabled": p.enabled, "owner": p.owner, "repo": p.repo, "branch": p.branch, "tokenSet": token_set, "secureOk": cfg!(windows), "last": p.last })
            .to_string()
    }

    /// Адрес архива репозитория fixit (swipeglide); None — owner / repo не заданы.
    pub fn fixit_url(&self) -> Option<String> {
        let p = &self.fixit;
        if p.owner.is_empty() || p.repo.is_empty() {
            return None;
        }
        let branch = p.branch.split('/').map(github::seg).collect::<Vec<_>>().join("/");
        Some(format!("https://github.com/{}/{}/archive/refs/heads/{branch}.zip", github::seg(&p.owner), github::seg(&p.repo)))
    }
}

/// fix.zip / fixit.zip, включая «fix (1).zip» и «fix-1.zip»: Some(это fixit).
pub fn zip_kind(name: &str) -> Option<bool> {
    let n = name.trim().to_ascii_lowercase();
    let stem = n.strip_suffix(".zip")?;
    let (fixit, rest) = match stem.strip_prefix("fixit") {
        Some(r) => (true, r),
        None => (false, stem.strip_prefix("fix")?),
    };
    let digits = |s: &str| !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit());
    let copy = rest.is_empty()
        || rest.strip_prefix('-').is_some_and(digits)
        || rest.trim_start().strip_prefix('(').and_then(|r| r.strip_suffix(')')).is_some_and(digits);
    copy.then_some(fixit)
}

/// Распаковать и закоммитить. Блокирует поток. Ok((статус, текст)) для «последнего результата».
pub fn process(bytes: &[u8], project: &Project, token: &str, label: &str) -> Result<(&'static str, String), String> {
    if token.is_empty() {
        return Err("не задан токен GitHub".to_string());
    }
    if project.owner.is_empty() || project.repo.is_empty() {
        return Err(format!("для {label} не заданы owner и repo"));
    }
    let content = github::read_zip(bytes).map_err(|e| format!("повреждённый архив ({e})"))?;
    if content.entries.is_empty() && content.deletions.is_empty() {
        return Err("архив пуст или в нём нет допустимых файлов".to_string());
    }
    let target = github::Target {
        token: token.to_string(), owner: project.owner.clone(), repo: project.repo.clone(), branch: project.branch.clone(),
    };
    let message = format!("{label} {}", chrono::Local::now().format("%Y-%m-%d %H:%M"));
    Ok(match github::commit(&target, &content, &message)? {
        None => ("nothing", "Нечего коммитить".to_string()),
        Some((sha, removed)) => {
            let mut text = format!("{} файлов", content.entries.len());
            if removed > 0 {
                text.push_str(&format!(", удалено {removed}"));
            }
            text.push_str(&format!(", {}", sha.chars().take(7).collect::<String>()));
            if content.skipped > 0 {
                text.push_str(&format!("; пропущено небезопасных путей: {}", content.skipped));
            }
            ("ok", text)
        }
    })
}

/// Токен GitHub. Пустое значение — стереть. В лог и в страницу не попадает.
pub fn set_token(dir: &Path, value: &str) -> bool {
    let file = dir.join("token.bin");
    let value = value.trim();
    if value.is_empty() {
        return !file.exists() || std::fs::remove_file(file).is_ok();
    }
    dpapi::protect(value.as_bytes()).is_some_and(|b| std::fs::write(file, b).is_ok())
}

pub fn token(dir: &Path) -> String {
    std::fs::read(dir.join("token.bin"))
        .ok()
        .and_then(|b| dpapi::unprotect(&b))
        .and_then(|b| String::from_utf8(b).ok())
        .unwrap_or_default()
}

#[cfg(windows)]
mod dpapi {
    use std::ffi::c_void;

    #[repr(C)]
    struct Blob {
        len: u32,
        data: *mut u8,
    }

    #[link(name = "crypt32")]
    extern "system" {
        fn CryptProtectData(i: *const Blob, d: *const u16, e: *const Blob, r: *mut c_void, p: *mut c_void, f: u32, o: *mut Blob) -> i32;
        fn CryptUnprotectData(i: *const Blob, d: *mut *mut u16, e: *const Blob, r: *mut c_void, p: *mut c_void, f: u32, o: *mut Blob) -> i32;
    }
    #[link(name = "kernel32")]
    extern "system" {
        fn LocalFree(p: *mut c_void) -> *mut c_void;
    }

    const NO_UI: u32 = 1;

    fn run(input: &[u8], protect: bool) -> Option<Vec<u8>> {
        let i = Blob { len: input.len() as u32, data: input.as_ptr() as *mut u8 };
        let mut o = Blob { len: 0, data: std::ptr::null_mut() };
        let (null, none) = (std::ptr::null_mut::<c_void>(), std::ptr::null::<Blob>());
        // SAFETY: входной буфер живёт весь вызов; выходной выделяет система, копируем и освобождаем через LocalFree.
        unsafe {
            let ok = if protect {
                CryptProtectData(&i, std::ptr::null(), none, null, null, NO_UI, &mut o)
            } else {
                CryptUnprotectData(&i, std::ptr::null_mut(), none, null, null, NO_UI, &mut o)
            };
            if ok == 0 || o.data.is_null() {
                return None;
            }
            let out = std::slice::from_raw_parts(o.data, o.len as usize).to_vec();
            LocalFree(o.data as *mut c_void);
            Some(out)
        }
    }

    pub fn protect(b: &[u8]) -> Option<Vec<u8>> {
        run(b, true)
    }
    pub fn unprotect(b: &[u8]) -> Option<Vec<u8>> {
        run(b, false)
    }
}

/// Не Windows (тесты на другой системе): токен не сохраняется.
#[cfg(not(windows))]
mod dpapi {
    pub fn protect(_: &[u8]) -> Option<Vec<u8>> {
        None
    }
    pub fn unprotect(_: &[u8]) -> Option<Vec<u8>> {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn zip_names() {
        for (n, want) in [("fix.zip", Some(false)), ("Fix (1).zip", Some(false)), ("fix-2.zip", Some(false)), ("fixit.zip", Some(true)),
            ("fixit (3).zip", Some(true)), ("fix-files.zip", None), ("prefix.zip", None), ("fix.txt", None)] {
            assert_eq!(zip_kind(n), want, "{n}");
        }
    }

    #[test]
    fn fixit_url_needs_repo() {
        let mut s = Settings::default();
        assert!(s.fixit_url().is_none());
        s.fixit.owner = "o".into();
        s.fixit.repo = "swipeglide".into();
        assert_eq!(s.fixit_url().as_deref(), Some("https://github.com/o/swipeglide/archive/refs/heads/main.zip"));
    }
}
