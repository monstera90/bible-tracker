// Версия: 1.0 (24.12) — «Свои папки и правила сохранения» на Windows: перенос DownloadRules.kt / DownloadFolders.kt. Категории и «свои форматы»
// выбирают папку по имени файла; без правила — «Загрузки». Настройки — folders.json в папке приложения. Категории «Обновление приложения»
// здесь нет: exe обновляет себя сам (selfupdate.rs). Откат: удалить файл и всё с ним связанное из deferred.rs, downloads.rs и main.rs.
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard, OnceLock};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

const MAX_RULES: usize = 50;
const MAX_FORMAT_LEN: usize = 16;
const OTHER: &str = "other";

/// (ключ, название, окончания имени) — тот же список, что в DownloadRules.kt.
const CATEGORIES: &[(&str, &str, &str)] = &[
    ("images", "Картинки", "jpg jpeg png gif webp bmp heic heif avif svg tif tiff ico"),
    ("apk", "APK", "apk xapk apks apkm"),
    ("video", "Видео", "mp4 mkv avi mov webm 3gp m4v flv wmv mpg mpeg"),
    ("pdf", "PDF", "pdf"),
    ("books", "Электронные книги", "epub fb2 fb2.zip mobi azw azw3 djvu djv cbz cbr"),
    ("music", "Музыка", "mp3 flac m4a aac ogg oga opus wav wma ape alac m4b"),
    ("docs", "Документы", "doc docx xls xlsx ppt pptx odt ods odp txt md csv rtf"),
    ("archives", "Архивы", "zip rar 7z tar gz tgz bz2 xz tar.gz"),
    (OTHER, "Всё остальное", ""),
];

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
struct Slot {
    enabled: bool,
    path: String,
}

impl Slot {
    fn active(&self) -> bool {
        self.enabled && !self.path.is_empty()
    }
}

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(default)]
struct Config {
    categories: BTreeMap<String, Slot>,
    rules: BTreeMap<String, Slot>,
}

struct Store {
    file: PathBuf,
    downloads: PathBuf,
    config: Mutex<Config>,
    /// Выполнить JS на странице (ответ после выбора папки).
    script: Arc<dyn Fn(String) + Send + Sync>,
}

static STORE: OnceLock<Store> = OnceLock::new();

pub fn init(file: PathBuf, downloads: PathBuf, script: Arc<dyn Fn(String) + Send + Sync>) {
    let config = fs::read(&file).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
    let _ = STORE.set(Store { file, downloads, config: Mutex::new(config), script });
}

fn lock(s: &Store) -> MutexGuard<'_, Config> {
    s.config.lock().unwrap_or_else(|e| e.into_inner())
}

fn save(s: &Store, c: &Config) {
    let Ok(bytes) = serde_json::to_vec(c) else { return };
    let tmp = s.file.with_extension("json.tmp");
    if fs::write(&tmp, bytes).is_ok() {
        let _ = fs::rename(&tmp, &s.file);
    }
}

fn ends_with_format(name: &str, fmt: &str) -> bool {
    !fmt.is_empty() && name.len() > fmt.len() + 1 && name.ends_with(&format!(".{fmt}"))
}

/// Правило для имени: свой формат главнее категорий, среди подходящих — самое длинное окончание.
fn choose<'a>(name: &str, c: &'a Config) -> Option<&'a Slot> {
    let n = name.to_lowercase();
    let custom = c.rules.iter().filter(|(ext, s)| s.active() && ends_with_format(&n, ext)).max_by_key(|(ext, _)| ext.len());
    if let Some((_, s)) = custom {
        return Some(s);
    }
    let category = CATEGORIES
        .iter()
        .filter_map(|(key, _, formats)| {
            let slot = c.categories.get(*key).filter(|s| s.active())?;
            let len = formats.split_whitespace().filter(|f| ends_with_format(&n, f)).map(str::len).max()?;
            Some((len, slot))
        })
        .max_by_key(|(len, _)| *len);
    category.map(|(_, s)| s).or_else(|| c.categories.get(OTHER).filter(|s| s.active()))
}

fn label(path: &str) -> String {
    path.to_string()
}

/// Свободное имя в папке: занятое получает « (1)».
fn free_name(dir: &Path, name: &str) -> PathBuf {
    let (stem, ext) = match name.rfind('.') {
        Some(i) if i > 0 => (&name[..i], &name[i..]),
        _ => (name, ""),
    };
    let mut candidate = dir.join(name);
    let mut n = 0;
    while candidate.exists() {
        n += 1;
        candidate = dir.join(format!("{stem} ({n}){ext}"));
    }
    candidate
}

/// Куда сохранить файл с таким именем: свободный путь и подпись папки для острова.
/// Выбранная папка недоступна — «Загрузки» с пометкой.
pub fn target(name: &str, fallback: &Path) -> (PathBuf, String) {
    let chosen = STORE.get().and_then(|s| choose(name, &lock(s)).map(|x| x.path.clone()));
    match chosen {
        Some(p) if Path::new(&p).is_dir() => (free_name(Path::new(&p), name), label(&p)),
        other => {
            let dir = STORE.get().map(|s| s.downloads.clone()).unwrap_or_else(|| fallback.to_path_buf());
            let _ = fs::create_dir_all(&dir);
            let note = if other.is_some() { "Загрузки (папка недоступна)" } else { "Загрузки" };
            (free_name(&dir, name), note.to_string())
        }
    }
}

/// Переносит скачанную часть на место по правилам. Другой диск — копированием.
pub fn publish(part: &Path, fallback: &Path, name: &str) -> Result<(PathBuf, String), String> {
    let (dest, label) = target(name, fallback);
    if fs::rename(part, &dest).is_err() {
        if let Err(e) = fs::copy(part, &dest) {
            let _ = fs::remove_file(&dest);
            return Err(format!("не удалось сохранить файл: {e}"));
        }
        let _ = fs::remove_file(part);
    }
    Ok((dest, label))
}

// ---------- для страницы ----------

fn normalize(raw: &str) -> String {
    let s: String = raw.to_lowercase().chars().filter(|c| !c.is_whitespace()).collect();
    s.trim_start_matches('*').trim_start_matches('.').trim_end_matches('.').to_string()
}

fn overrides(ext: &str) -> Option<&'static str> {
    CATEGORIES.iter().find(|(_, _, f)| f.split_whitespace().any(|x| x == ext)).map(|(_, t, _)| *t)
}

fn slot_json(mut base: Value, slot: Option<&Slot>) -> Value {
    let slot = slot.cloned().unwrap_or_default();
    base["enabled"] = json!(slot.enabled);
    base["set"] = json!(!slot.path.is_empty());
    base["ok"] = json!(slot.path.is_empty() || Path::new(&slot.path).is_dir());
    base["label"] = json!(label(&slot.path));
    base
}

fn state_json(c: &Config) -> String {
    let categories: Vec<Value> = CATEGORIES
        .iter()
        .map(|(key, title, formats)| {
            let formats: Vec<&str> = formats.split_whitespace().collect();
            slot_json(json!({ "key": key, "title": title, "formats": formats }), c.categories.get(*key))
        })
        .collect();
    let rules: Vec<Value> =
        c.rules.iter().map(|(ext, s)| slot_json(json!({ "ext": ext, "overrides": overrides(ext) }), Some(s))).collect();
    json!({ "categories": categories, "rules": rules, "maxRules": MAX_RULES, "maxFormatLen": MAX_FORMAT_LEN }).to_string()
}

fn slot_mut<'a>(c: &'a mut Config, key: &str) -> Option<&'a mut Slot> {
    if let Some(ext) = key.strip_prefix("rule:") {
        return c.rules.get_mut(ext);
    }
    if !CATEGORIES.iter().any(|(k, _, _)| *k == key) {
        return None;
    }
    Some(c.categories.entry(key.to_string()).or_default())
}

fn add_rule(c: &mut Config, raw: &str, replace: bool) -> Value {
    let ext = normalize(raw);
    let error = if ext.is_empty() {
        Some("Введите формат, например zip")
    } else if ext.contains(['/', '\\']) {
        Some("В формате не должно быть «/» и «\\»")
    } else if ext.chars().count() > MAX_FORMAT_LEN {
        Some("Формат слишком длинный")
    } else if !c.rules.contains_key(&ext) && c.rules.len() >= MAX_RULES {
        Some("Правил уже слишком много")
    } else {
        None
    };
    if let Some(e) = error {
        return json!({ "ok": false, "error": e });
    }
    if c.rules.contains_key(&ext) && !replace {
        return json!({ "ok": false, "exists": true, "ext": ext });
    }
    c.rules.insert(ext.clone(), Slot::default());
    json!({ "ok": true, "ext": ext, "overrides": overrides(&ext) })
}

/// Системное окно выбора папки — в своём потоке: мост вызывается из потока окна.
fn pick(key: String) {
    std::thread::spawn(move || {
        let Some(s) = STORE.get() else { return };
        let folder = rfd::FileDialog::new().set_title("Папка для этих файлов").pick_folder();
        let mut ok = false;
        if let Some(path) = folder {
            let mut c = lock(s);
            if let Some(slot) = slot_mut(&mut c, &key) {
                slot.path = path.to_string_lossy().into_owned();
                slot.enabled = true;
                ok = true;
                save(s, &c);
            }
        }
        (s.script)(format!("window.__ltOnDownloadFolder && window.__ltOnDownloadFolder({},{ok});", Value::String(key)));
    });
}

pub fn is_sync_method(m: &str) -> bool {
    matches!(
        m,
        "downloadFoldersGet" | "downloadFolderPick" | "downloadFolderSetEnabled" | "downloadFolderReset" | "downloadRuleAdd" | "downloadRuleRemove"
    )
}

pub fn handle_sync(method: &str, args: &[Value]) -> Result<Value, String> {
    let Some(s) = STORE.get() else { return Err("папки не готовы".to_string()) };
    let text = |i: usize| args.get(i).and_then(|v| v.as_str()).unwrap_or("").to_string();
    let flag = args.get(1).and_then(|v| v.as_bool()).unwrap_or(false);
    if method == "downloadFolderPick" {
        pick(text(0));
        return Ok(Value::Null);
    }
    let mut c = lock(s);
    let result = match method {
        "downloadFoldersGet" => return Ok(Value::String(state_json(&c))),
        "downloadFolderSetEnabled" => {
            if let Some(slot) = slot_mut(&mut c, &text(0)) {
                slot.enabled = flag;
            }
            Value::Null
        }
        "downloadFolderReset" => {
            if let Some(slot) = slot_mut(&mut c, &text(0)) {
                *slot = Slot::default();
            }
            Value::Null
        }
        "downloadRuleAdd" => Value::String(add_rule(&mut c, &text(0), flag).to_string()),
        "downloadRuleRemove" => {
            c.rules.remove(&text(0));
            Value::Null
        }
        _ => return Err(format!("неизвестный метод: {method}")),
    };
    save(s, &c);
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn custom_beats_category_and_longest_wins() {
        let on = |p: &str| Slot { enabled: true, path: p.to_string() };
        let mut c = Config::default();
        c.categories.insert("books".into(), on("b"));
        c.categories.insert("archives".into(), on("a"));
        c.categories.insert(OTHER.into(), on("o"));
        let path = |c: &Config, n: &str| choose(n, c).map(|s| s.path.clone());
        assert_eq!(path(&c, "Книга.FB2.ZIP").as_deref(), Some("b"));
        assert_eq!(path(&c, "x.unknown").as_deref(), Some("o"));
        c.rules.insert("zip".into(), on("z"));
        assert_eq!(path(&c, "книга.fb2.zip").as_deref(), Some("z"));
    }
}
