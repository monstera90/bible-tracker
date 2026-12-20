// Версия: 1.0 (20.12) — обновление самого exe Windows-клиента (аналог ApkUpdater.kt; PLAN_WINDOWS.md, этап 4).
//
// Откуда берётся новая сборка: релизы win-v* (их создаёт windows.yml, --latest=false; остаётся только последний). У каждого релиза есть
// файл win-version.json: {build, version, name, url, sha256, size}; build — github.run_number того запуска windows.yml, он же вшит в
// exe при сборке (переменная LT_BUILD, см. webupdate::shell_build). Список релизов читается через api.github.com, затем скачивается
// win-version.json. Обновление «найдено», если build в релизе больше, чем в запущенном exe (у локальной сборки LT_BUILD нет — 0 —
// и она новой не считается).
//
// Как ставится: zip скачивается в %LOCALAPPDATA%\LifeTracker\app-update, проверяется sha256, распаковывается; затем в папке программы
// запущенный exe ПЕРЕИМЕНОВЫВАЕТСЯ в LifeTracker.exe.old (Windows это позволяет), на его место копируется новый, папка www/ заменяется
// так же (www.old). Любая ошибка откатывает всё как было. Потом main.rs запускает новый exe (аргумент --after-update) и закрывает
// старый; новый при старте удаляет *.old. Данные (WebView) лежат отдельно и не затрагиваются.
// Вкладка «Проверка обновлений» показывает это теми же строками, что и обновление APK в Android (методы apkGetState/apkCheckNow/apkInstall).

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::Duration;

use serde_json::{json, Value};

use crate::net;
use crate::webupdate::{now_ms, shell_build, REPO};

pub const EXE_NAME: &str = "LifeTracker.exe";
const DL_PREFIX: &str = "https://github.com/monstera90/bible-tracker/releases/download/";
const MANIFEST_NAME: &str = "win-version.json";
const MAX_ZIP_BYTES: u64 = 120 * 1024 * 1024;
const MAX_UNPACKED_BYTES: u64 = 400 * 1024 * 1024;
const MAX_ENTRIES: usize = 3000;

#[derive(Debug, Clone, PartialEq)]
pub struct Manifest {
    pub build: u64,
    pub version: String,
    pub url: String,
    pub sha256: String,
    pub size: u64,
}

/// Разбор win-version.json. Адрес архива принимается только из релизов этого репозитория.
pub fn parse_manifest(text: &str) -> Result<Manifest, String> {
    let v: Value = serde_json::from_str(text).map_err(|e| format!("win-version.json не разобран: {e}"))?;
    let build = v
        .get("build")
        .and_then(|b| b.as_u64())
        .filter(|b| *b > 0)
        .ok_or_else(|| "в win-version.json нет номера сборки".to_string())?;
    let version = v.get("version").and_then(|x| x.as_str()).unwrap_or("").trim().to_string();
    let url = v.get("url").and_then(|x| x.as_str()).unwrap_or("").to_string();
    if !net::url_allowed(&url, DL_PREFIX, ".zip") {
        return Err(format!("адрес архива не из {DL_PREFIX}"));
    }
    let sha256 = v.get("sha256").and_then(|x| x.as_str()).unwrap_or("").trim().to_lowercase();
    if !net::is_sha256(&sha256) {
        return Err("в win-version.json нет корректного sha256".to_string());
    }
    let size = v.get("size").and_then(|x| x.as_u64()).unwrap_or(0);
    Ok(Manifest { build, version, url, sha256, size })
}

/// Из списка релизов GitHub (JSON) выбирает самый новый win-релиз с файлом win-version.json: (тег, адрес файла).
pub fn pick_win_release(list_json: &str) -> Result<Option<(String, String)>, String> {
    let v: Value = serde_json::from_str(list_json).map_err(|e| format!("список релизов не разобран: {e}"))?;
    let arr = v.as_array().ok_or_else(|| "ответ GitHub не похож на список релизов".to_string())?;
    for r in arr {
        if r.get("draft").and_then(|x| x.as_bool()).unwrap_or(false) || r.get("prerelease").and_then(|x| x.as_bool()).unwrap_or(false) {
            continue;
        }
        let tag = r.get("tag_name").and_then(|x| x.as_str()).unwrap_or("");
        if !tag.starts_with("win-v") {
            continue;
        }
        let Some(assets) = r.get("assets").and_then(|x| x.as_array()) else { continue };
        for a in assets {
            if a.get("name").and_then(|x| x.as_str()) != Some(MANIFEST_NAME) {
                continue;
            }
            if let Some(u) = a.get("browser_download_url").and_then(|x| x.as_str()) {
                if net::url_allowed(u, DL_PREFIX, "") {
                    return Ok(Some((tag.to_string(), u.to_string())));
                }
            }
        }
    }
    Ok(None)
}

fn with_suffix(p: &Path, suffix: &str) -> PathBuf {
    let mut s = p.as_os_str().to_owned();
    s.push(suffix);
    PathBuf::from(s)
}

/// Подменяет запущенный exe и папку www/ содержимым `staged` (там LifeTracker.exe и www/). `exe_path` — путь запущенного exe,
/// узнанный ДО подмены: после переименования GetModuleFileName возвращает уже имя .old. Любая ошибка откатывает всё как было.
pub fn apply_staged(exe_path: &Path, staged: &Path) -> Result<(), String> {
    let dir = exe_path.parent().ok_or_else(|| "не найдена папка программы".to_string())?;
    let src_exe = staged.join(EXE_NAME);
    let src_www = staged.join("www");
    if !src_exe.is_file() || !src_www.join("index.html").is_file() {
        return Err("в новой сборке нет LifeTracker.exe или www/index.html".to_string());
    }
    let old_exe = with_suffix(exe_path, ".old");
    let www = dir.join("www");
    let www_old = dir.join("www.old");

    // Хвосты прошлого обновления (если не успели удалиться).
    let _ = fs::remove_file(&old_exe);
    let _ = fs::remove_dir_all(&www_old);
    if www_old.exists() {
        return Err("не удалось убрать папку www.old от прошлого обновления".to_string());
    }

    fs::rename(exe_path, &old_exe).map_err(|e| {
        format!("не удалось переименовать LifeTracker.exe (нет прав записи в папку программы?): {e}")
    })?;
    let rollback_exe = || {
        let _ = fs::remove_file(exe_path);
        let _ = fs::rename(&old_exe, exe_path);
    };
    if let Err(e) = fs::copy(&src_exe, exe_path) {
        rollback_exe();
        return Err(format!("не удалось записать новый LifeTracker.exe: {e}"));
    }
    if www.exists() {
        if let Err(e) = fs::rename(&www, &www_old) {
            rollback_exe();
            return Err(format!("не удалось переименовать папку www: {e}"));
        }
    }
    if let Err(e) = net::copy_dir_all(&src_www, &www) {
        let _ = fs::remove_dir_all(&www);
        if www_old.exists() {
            let _ = fs::rename(&www_old, &www);
        }
        rollback_exe();
        return Err(e);
    }
    Ok(())
}

/// Удаляет LifeTracker.exe.old и www.old после обновления. Старый процесс может ещё закрываться, поэтому — несколько попыток в фоне.
pub fn cleanup_old_in_background(exe_path: &Path) {
    let Some(dir) = exe_path.parent().map(|d| d.to_path_buf()) else { return };
    let old_exe = with_suffix(exe_path, ".old");
    let www_old = dir.join("www.old");
    if !old_exe.exists() && !www_old.exists() {
        return;
    }
    let _ = std::thread::Builder::new().name("update-cleanup".to_string()).spawn(move || {
        for _ in 0..10 {
            let _ = fs::remove_file(&old_exe);
            let _ = fs::remove_dir_all(&www_old);
            if !old_exe.exists() && !www_old.exists() {
                return;
            }
            std::thread::sleep(Duration::from_secs(2));
        }
    });
}

#[derive(Default)]
struct SInner {
    last_result: String,
    note: String,
    check_seq: u64,
    last_check_wall: u64,
    latest_build: u64,
    latest_name: String,
    latest_tag: String,
    newer: bool,
    downloading: bool,
    downloaded: u64,
    size: u64,
}

pub struct SelfUpdater {
    dir: PathBuf,
    exe_path: PathBuf,
    busy: AtomicBool,
    inner: Mutex<SInner>,
}

impl SelfUpdater {
    pub fn new(dir: PathBuf, exe_path: PathBuf) -> Arc<SelfUpdater> {
        Arc::new(SelfUpdater {
            dir,
            exe_path,
            busy: AtomicBool::new(false),
            inner: Mutex::new(SInner { last_result: "проверок ещё не было".to_string(), ..Default::default() }),
        })
    }

    fn inner(&self) -> MutexGuard<'_, SInner> {
        self.inner.lock().unwrap_or_else(|e| e.into_inner())
    }

    pub fn exe_path(&self) -> &Path {
        &self.exe_path
    }

    fn fetch_latest(&self) -> Result<Option<(String, Manifest)>, String> {
        let url = format!("https://api.github.com/repos/{REPO}/releases?per_page=30");
        let list = net::fetch_text(&url, 1024 * 1024, "application/vnd.github+json")?;
        let Some((tag, manifest_url)) = pick_win_release(&list)? else { return Ok(None) };
        let text = net::fetch_text(&manifest_url, 64 * 1024, "application/json")?;
        Ok(Some((tag, parse_manifest(&text)?)))
    }

    fn record_check(&self, res: Result<Option<(String, Manifest)>, String>) -> String {
        let installed = shell_build();
        let mut g = self.inner();
        let text = match res {
            Err(e) => format!("ошибка: {e}"),
            Ok(None) => "в релизах пока нет сборок с поддержкой обновления".to_string(),
            Ok(Some((tag, m))) => {
                g.latest_build = m.build;
                g.latest_name = m.version.clone();
                g.latest_tag = tag;
                g.newer = installed > 0 && m.build > installed;
                if g.newer {
                    format!("найдена новая сборка {} (версия {})", m.build, m.version)
                } else {
                    format!("актуально: у вас сборка {installed}, в релизах {}", m.build)
                }
            }
        };
        g.last_result = text.clone();
        g.last_check_wall = now_ms();
        g.check_seq += 1;
        text
    }

    /// Синхронная проверка (не из потока интерфейса).
    pub fn check(&self) -> String {
        if self.busy.compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst).is_err() {
            return "проверка или загрузка уже идёт".to_string();
        }
        let res = self.fetch_latest();
        let text = self.record_check(res);
        self.busy.store(false, Ordering::SeqCst);
        text
    }

    pub fn check_in_background(self: &Arc<Self>) {
        if self.busy.load(Ordering::SeqCst) {
            return;
        }
        let me = Arc::clone(self);
        let _ = std::thread::Builder::new().name("app-updater".to_string()).spawn(move || {
            let _ = me.check();
        });
    }

    /// Запускает загрузку и установку новой сборки в фоне. Ход виден в describe(); когда всё готово, вызывается `on_applied`
    /// (main.rs запускает новый exe и закрывает окно). Err — установка не начата.
    pub fn start_install(self: &Arc<Self>, on_applied: Arc<dyn Fn() + Send + Sync>) -> Result<(), String> {
        if self.busy.compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst).is_err() {
            return Err("проверка или загрузка уже идёт".to_string());
        }
        {
            let mut g = self.inner();
            g.note.clear();
            g.downloading = true;
            g.downloaded = 0;
            g.size = 0;
        }
        let me = Arc::clone(self);
        let spawned = std::thread::Builder::new().name("app-install".to_string()).spawn(move || {
            let r = me.install_job();
            me.busy.store(false, Ordering::SeqCst);
            let mut g = me.inner();
            g.downloading = false;
            match r {
                Ok(()) => {
                    g.note = "обновлено, перезапускаю приложение…".to_string();
                    drop(g);
                    on_applied();
                }
                Err(e) => g.note = format!("ошибка: {e}"),
            }
        });
        if spawned.is_err() {
            self.busy.store(false, Ordering::SeqCst);
            self.inner().downloading = false;
            return Err("не удалось запустить загрузку".to_string());
        }
        Ok(())
    }

    fn install_job(&self) -> Result<(), String> {
        let (_, m) = self.fetch_latest()?.ok_or_else(|| "в релизах нет сборки для обновления".to_string())?;
        let installed = shell_build();
        if installed > 0 && m.build <= installed {
            self.inner().newer = false; // кнопка «Скачать и установить приложение» пропадёт
            return Err("у вас уже последняя сборка".to_string());
        }
        fs::create_dir_all(&self.dir).map_err(|e| format!("не удалось создать папку загрузок: {e}"))?;
        let zip = self.dir.join(format!("{}.zip", m.build));
        let tmp = self.dir.join(format!("{}.tmp", m.build));
        let size_hint = m.size;
        let result = (|| -> Result<(), String> {
            net::download_file(&m.url, &zip, MAX_ZIP_BYTES, Some(&m.sha256), &mut |done, total| {
                let mut g = self.inner();
                g.downloaded = done;
                g.size = if total > 0 { total } else { size_hint };
            })?;
            net::extract_zip(&zip, &tmp, MAX_ENTRIES, MAX_UNPACKED_BYTES)?;
            let staged = tmp.join("LifeTracker");
            apply_staged(&self.exe_path, &staged)
        })();
        let _ = fs::remove_file(&zip);
        let _ = fs::remove_dir_all(&tmp);
        result
    }

    /// JSON для вкладки «Проверка обновлений» (те же поля, что у ApkUpdater.describe() в Android).
    pub fn describe(&self) -> Value {
        let g = self.inner();
        json!({
            "installedName": env!("CARGO_PKG_VERSION"),
            "installedCode": shell_build(),
            "latestName": g.latest_name,
            "latestBuild": g.latest_build,
            "latestTag": g.latest_tag,
            "newer": g.newer,
            "lastResult": g.last_result,
            "note": g.note,
            "checkSeq": g.check_seq,
            "lastCheckAt": g.last_check_wall,
            "downloading": g.downloading,
            "downloaded": g.downloaded,
            "size": g.size,
            "canInstall": true,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::net::test_temp_dir;

    const SHA: &str = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

    fn manifest_json(url: &str, sha: &str, build: u64) -> String {
        format!(r#"{{"build":{build},"version":"0.39.700","name":"x.zip","url":"{url}","sha256":"{sha}","size":123}}"#)
    }

    #[test]
    fn manifest_parsing_and_validation() {
        let ok_url = format!("{DL_PREFIX}win-v0.39.700-b12/LifeTracker-win-x64-0.39.700-b12.zip");
        let m = parse_manifest(&manifest_json(&ok_url, SHA, 12)).unwrap();
        assert_eq!((m.build, m.version.as_str(), m.size), (12, "0.39.700", 123));
        assert!(parse_manifest(&manifest_json("https://evil.example/x.zip", SHA, 12)).is_err());
        assert!(parse_manifest(&manifest_json(&ok_url, "не-хэш", 12)).is_err());
        assert!(parse_manifest(&manifest_json(&ok_url, SHA, 0)).is_err());
        assert!(parse_manifest(&manifest_json(&format!("{DL_PREFIX}t/a.exe"), SHA, 5)).is_err());
        assert!(parse_manifest("не json").is_err());
    }

    #[test]
    fn picks_newest_win_release_with_manifest() {
        let list = format!(
            r#"[
              {{"tag_name":"web-v0.39.700","assets":[{{"name":"version.json","browser_download_url":"{p}web-v0.39.700/version.json"}}]}},
              {{"tag_name":"win-v0.39.1-b3","draft":true,"assets":[{{"name":"win-version.json","browser_download_url":"{p}win-v0.39.1-b3/win-version.json"}}]}},
              {{"tag_name":"win-v0.39.0-b2","assets":[{{"name":"LifeTracker.zip","browser_download_url":"{p}win-v0.39.0-b2/LifeTracker.zip"}}]}},
              {{"tag_name":"win-v0.38.9-b1","assets":[{{"name":"win-version.json","browser_download_url":"{p}win-v0.38.9-b1/win-version.json"}}]}}
            ]"#,
            p = DL_PREFIX
        );
        let got = pick_win_release(&list).unwrap().unwrap();
        assert_eq!(got.0, "win-v0.38.9-b1");
        assert!(got.1.ends_with("/win-version.json"));
        assert_eq!(pick_win_release("[]").unwrap(), None);
        assert!(pick_win_release("{}").is_err());
        let evil = r#"[{"tag_name":"win-v1-b1","assets":[{"name":"win-version.json","browser_download_url":"https://evil.example/win-version.json"}]}]"#;
        assert_eq!(pick_win_release(evil).unwrap(), None);
    }

    fn make_install(dir: &Path) -> PathBuf {
        let inst = dir.join("install");
        fs::create_dir_all(inst.join("www")).unwrap();
        fs::write(inst.join(EXE_NAME), "старый exe").unwrap();
        fs::write(inst.join("www").join("index.html"), "старая страница").unwrap();
        fs::write(inst.join("www").join("old-only.js"), "x").unwrap();
        inst.join(EXE_NAME)
    }

    fn make_staged(dir: &Path) -> PathBuf {
        let st = dir.join("staged").join("LifeTracker");
        fs::create_dir_all(st.join("www").join("vendor")).unwrap();
        fs::write(st.join(EXE_NAME), "новый exe").unwrap();
        fs::write(st.join("www").join("index.html"), "новая страница").unwrap();
        fs::write(st.join("www").join("vendor").join("v.js"), "v").unwrap();
        st
    }

    #[test]
    fn apply_staged_swaps_exe_and_www() {
        let dir = test_temp_dir("self-apply");
        let exe = make_install(&dir);
        let staged = make_staged(&dir);
        apply_staged(&exe, &staged).expect("подмена проходит");
        let inst = exe.parent().unwrap();
        assert_eq!(fs::read_to_string(&exe).unwrap(), "новый exe");
        assert_eq!(fs::read_to_string(with_suffix(&exe, ".old")).unwrap(), "старый exe");
        assert_eq!(fs::read_to_string(inst.join("www").join("index.html")).unwrap(), "новая страница");
        assert!(!inst.join("www").join("old-only.js").exists());
        assert_eq!(fs::read_to_string(inst.join("www").join("vendor").join("v.js")).unwrap(), "v");
        assert!(inst.join("www.old").join("old-only.js").exists());

        // повторное обновление затирает хвосты прошлого
        fs::write(staged.join(EXE_NAME), "ещё новее").unwrap();
        apply_staged(&exe, &staged).expect("повторная подмена проходит");
        assert_eq!(fs::read_to_string(&exe).unwrap(), "ещё новее");
        assert_eq!(fs::read_to_string(with_suffix(&exe, ".old")).unwrap(), "новый exe");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn apply_staged_rejects_incomplete_build_and_changes_nothing() {
        let dir = test_temp_dir("self-incomplete");
        let exe = make_install(&dir);
        let staged = make_staged(&dir);
        fs::remove_file(staged.join("www").join("index.html")).unwrap();
        assert!(apply_staged(&exe, &staged).is_err());
        let inst = exe.parent().unwrap();
        assert_eq!(fs::read_to_string(&exe).unwrap(), "старый exe");
        assert!(inst.join("www").join("old-only.js").exists());
        assert!(!with_suffix(&exe, ".old").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn describe_has_fields_used_by_updates_tab() {
        let up = SelfUpdater::new(PathBuf::from("x"), PathBuf::from("y").join(EXE_NAME));
        let d = up.describe();
        for k in ["installedName", "installedCode", "latestBuild", "newer", "lastResult", "note", "checkSeq", "lastCheckAt", "downloading", "downloaded", "size", "canInstall"] {
            assert!(d.get(k).is_some(), "нет поля {k}");
        }
        assert_eq!(d["newer"], false);
        assert_eq!(d["checkSeq"], 0);
    }
}
