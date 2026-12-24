// Версия: 2.0 (24.12) — ALAC (.m4a): WebView2 его не играет, поэтому отдаётся копия WAV (16 бит) из временной папки. Откат: music.rs 1.0.
// Версия: 1.0 (20.12) — вкладка «Музыка» на Windows (PLAN_WINDOWS.md, этап 5).
// Звук играет сама страница обычным <audio> (WebView2 умеет mp3, m4a/aac, ogg/opus, flac, wav), медиаклавиши Windows работают через
// navigator.mediaSession; оболочка даёт только то, чего страница не может сама: выбор папки с музыкой (системный диалог), список папки,
// раздачу файлов по адресу `/__music/<путь>` с перемоткой (Range, см. main.rs) и удаление трека.
// Мост — синхронный window.LifeTrackerWinMusic (адреса /__bridge/music*, тот же ключ запуска) с теми же именами и ответами, что у Android
// (musicGetFolder / musicPickFolder / musicList / musicPlay / musicToggle / musicNext / musicPrev / musicClose / musicState / musicDelete):
// music.js берёт его, когда LifeTrackerNative нет (music.js 2.1). Идентификатор папки или трека — путь от корня выбранной папки через «/» ("" — корень).
// Чистая логика (безопасные пути, список, удаление) проверяется `cargo test`.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use serde_json::{json, Value};

pub const CONFIG_FILE: &str = "music-folder.json";
const AUDIO_EXT: &[&str] = &["mp3", "flac", "m4a", "aac", "ogg", "oga", "opus", "wav"];

pub fn is_audio(name: &str) -> bool {
    match name.rsplit_once('.') {
        Some((_, e)) => AUDIO_EXT.contains(&e.to_ascii_lowercase().as_str()),
        None => false,
    }
}

/// Идентификатор → относительный путь из безопасных частей. "" — корень. None — путь недопустим.
pub fn safe_parts(id: &str) -> Option<Vec<String>> {
    if id.is_empty() {
        return Some(Vec::new());
    }
    let mut out = Vec::new();
    for seg in id.split('/') {
        if seg.is_empty() || seg == "." || seg == ".." || seg.contains(['\\', ':', '\0']) {
            return None;
        }
        out.push(seg.to_string());
    }
    Some(out)
}

/// ALAC → WAV во временной папке (хранится один последний трек каждого файла); остальное отдаётся как есть.
pub fn playable(name: String, file: PathBuf) -> (String, PathBuf) {
    if !name.to_ascii_lowercase().ends_with(".m4a") {
        return (name, file);
    }
    match alac_wav(&file) {
        Some(wav) => (format!("{name}.wav"), wav),
        None => (name, file),
    }
}

fn alac_wav(file: &Path) -> Option<PathBuf> {
    use std::hash::{Hash, Hasher};
    use symphonia::core::{audio::SampleBuffer, codecs::CODEC_TYPE_ALAC, io::MediaSourceStream};

    let meta = fs::metadata(file).ok()?;
    let mut h = std::collections::hash_map::DefaultHasher::new();
    (file, meta.len(), meta.modified().ok()).hash(&mut h);
    let dir = std::env::temp_dir().join("lifetracker-alac");
    let out = dir.join(format!("{:x}.wav", h.finish()));
    if out.is_file() {
        return Some(out);
    }
    let mss = MediaSourceStream::new(Box::new(fs::File::open(file).ok()?), Default::default());
    let mut format = symphonia::default::get_probe()
        .format(&Default::default(), mss, &Default::default(), &Default::default())
        .ok()?
        .format;
    let track = format.tracks().iter().find(|t| t.codec_params.codec == CODEC_TYPE_ALAC)?;
    let (id, params) = (track.id, track.codec_params.clone());
    let mut decoder = symphonia::default::get_codecs().make(&params, &Default::default()).ok()?;
    let (mut pcm, mut rate, mut channels) = (Vec::<u8>::new(), 0u32, 0u16);
    while let Ok(packet) = format.next_packet() {
        if packet.track_id() != id {
            continue;
        }
        let audio = decoder.decode(&packet).ok()?;
        let spec = *audio.spec();
        (rate, channels) = (spec.rate, spec.channels.count() as u16);
        let mut samples = SampleBuffer::<i16>::new(audio.capacity() as u64, spec);
        samples.copy_interleaved_ref(audio);
        pcm.extend(samples.samples().iter().flat_map(|s| s.to_le_bytes()));
    }
    let size = u32::try_from(pcm.len()).ok().filter(|n| *n > 0 && *n < u32::MAX - 36)?;
    let mut wav = Vec::with_capacity(pcm.len() + 44);
    wav.extend_from_slice(b"RIFF");
    wav.extend((size + 36).to_le_bytes());
    wav.extend_from_slice(b"WAVEfmt ");
    wav.extend(16u32.to_le_bytes());
    wav.extend(1u16.to_le_bytes());
    wav.extend(channels.to_le_bytes());
    wav.extend(rate.to_le_bytes());
    wav.extend((rate * u32::from(channels) * 2).to_le_bytes());
    wav.extend((channels * 2).to_le_bytes());
    wav.extend(16u16.to_le_bytes());
    wav.extend_from_slice(b"data");
    wav.extend(size.to_le_bytes());
    wav.extend(pcm);
    fs::create_dir_all(&dir).ok()?;
    let part = out.with_extension("part");
    fs::write(&part, wav).ok()?;
    fs::rename(&part, &out).ok()?;
    Some(out)
}

pub struct MusicStore {
    cfg_path: PathBuf,
    root: Mutex<Option<PathBuf>>,
    picking: AtomicBool,
}

impl MusicStore {
    pub fn new(cfg_path: PathBuf) -> Arc<MusicStore> {
        let root = fs::read_to_string(&cfg_path)
            .ok()
            .and_then(|raw| serde_json::from_str::<Value>(&raw).ok())
            .and_then(|v| v.get("path").and_then(|p| p.as_str()).map(PathBuf::from))
            .filter(|p| p.is_dir());
        Arc::new(MusicStore { cfg_path, root: Mutex::new(root), picking: AtomicBool::new(false) })
    }

    fn root(&self) -> Option<PathBuf> {
        self.root.lock().unwrap_or_else(|e| e.into_inner()).clone()
    }

    pub fn set_root(&self, path: &Path) {
        *self.root.lock().unwrap_or_else(|e| e.into_inner()) = Some(path.to_path_buf());
        let _ = fs::write(&self.cfg_path, json!({ "path": path.to_string_lossy() }).to_string());
    }

    pub fn folder_json(&self) -> String {
        match self.root() {
            Some(r) => {
                let name = r.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_else(|| r.to_string_lossy().to_string());
                json!({ "set": true, "name": name }).to_string()
            }
            None => json!({ "set": false }).to_string(),
        }
    }

    /// Путь внутри выбранной папки: без выхода за корень (в том числе через ссылки и junction).
    pub fn resolve(&self, id: &str) -> Option<PathBuf> {
        let root = self.root()?;
        let parts = safe_parts(id)?;
        let mut p = root.clone();
        for s in &parts {
            p.push(s);
        }
        let real = p.canonicalize().ok()?;
        let real_root = root.canonicalize().ok()?;
        if real.starts_with(&real_root) {
            Some(real)
        } else {
            None
        }
    }

    /// Файл для адреса `/__music/<путь>` (путь уже без процентного кодирования): имя и путь на диске, только звуковой файл.
    pub fn track_file(&self, id: &str) -> Option<(String, PathBuf)> {
        if id.is_empty() {
            return None;
        }
        let p = self.resolve(id)?;
        if !p.is_file() {
            return None;
        }
        let name = p.file_name()?.to_string_lossy().to_string();
        if !is_audio(&name) {
            return None;
        }
        Some((name, p))
    }

    /// Содержимое папки: сначала подпапки, потом звуковые файлы, по имени без учёта регистра; скрытое (с точкой) не показывается.
    pub fn list_json(&self, folder_id: &str) -> String {
        let Some(dir) = self.resolve(folder_id) else {
            return json!({ "ok": false }).to_string();
        };
        let Ok(rd) = fs::read_dir(&dir) else {
            return json!({ "ok": false }).to_string();
        };
        let mut dirs: Vec<String> = Vec::new();
        let mut files: Vec<String> = Vec::new();
        for e in rd.flatten() {
            let name = e.file_name().to_string_lossy().to_string();
            if name.starts_with('.') {
                continue;
            }
            let Ok(meta) = e.metadata() else { continue };
            if meta.is_dir() {
                dirs.push(name);
            } else if meta.is_file() && is_audio(&name) {
                files.push(name);
            }
        }
        dirs.sort_by_key(|n| n.to_lowercase());
        files.sort_by_key(|n| n.to_lowercase());
        let join = |n: &str| if folder_id.is_empty() { n.to_string() } else { format!("{folder_id}/{n}") };
        let mut items: Vec<Value> = Vec::new();
        for n in &dirs {
            items.push(json!({ "id": join(n), "name": n, "dir": true }));
        }
        for n in &files {
            items.push(json!({ "id": join(n), "name": n, "dir": false }));
        }
        json!({ "ok": true, "items": items }).to_string()
    }

    /// "ok" | "fail": файл удаляется сразу, как на Android (без корзины).
    pub fn delete(&self, folder_id: &str, id: &str) -> &'static str {
        if !id.starts_with(&format!("{folder_id}/")) && !folder_id.is_empty() {
            return "fail";
        }
        match self.track_file(id) {
            Some((_, p)) => {
                if fs::remove_file(p).is_ok() {
                    "ok"
                } else {
                    "fail"
                }
            }
            None => "fail",
        }
    }

    pub fn is_sync_method(m: &str) -> bool {
        matches!(m, "musicGetFolder" | "musicPickFolder" | "musicList" | "musicDelete")
    }

    /// Ответы — как у Android-моста: JSON строкой. `on_picked(true/false)` зовётся из потока диалога, когда выбор папки закончился.
    pub fn handle_sync(self: &Arc<Self>, method: &str, args: &[Value], on_picked: Arc<dyn Fn(bool) + Send + Sync>) -> Result<Value, String> {
        let s = |i: usize| args.get(i).and_then(|v| v.as_str()).unwrap_or("");
        match method {
            "musicGetFolder" => Ok(Value::String(self.folder_json())),
            "musicList" => Ok(Value::String(self.list_json(s(0)))),
            "musicDelete" => Ok(Value::String(self.delete(s(0), s(1)).to_string())),
            "musicPickFolder" => {
                // диалог — в своём потоке: мост вызывается синхронно из окна, а диалог ждёт пользователя
                if self.picking.swap(true, Ordering::SeqCst) {
                    return Ok(Value::Bool(false));
                }
                let me = Arc::clone(self);
                let _ = std::thread::Builder::new().name("music-pick".to_string()).spawn(move || {
                    let picked = pick_folder_dialog();
                    let ok = match picked {
                        Some(p) if p.is_dir() => {
                            me.set_root(&p);
                            true
                        }
                        _ => false,
                    };
                    me.picking.store(false, Ordering::SeqCst);
                    on_picked(ok);
                });
                Ok(Value::Bool(true))
            }
            other => Err(format!("неизвестный метод {other}")),
        }
    }
}

#[cfg(windows)]
fn pick_folder_dialog() -> Option<PathBuf> {
    rfd::FileDialog::new().set_title("Папка с музыкой").pick_folder()
}

#[cfg(not(windows))]
fn pick_folder_dialog() -> Option<PathBuf> {
    None
}

/// Скрипт, который оболочка вставляет в страницы: window.LifeTrackerWinMusic — мост папки и плеер на <audio> (внутри страницы, поэтому музыка
/// не прерывается при смене вкладки и играет при свёрнутом окне; медиаклавиши — через navigator.mediaSession).
const MUSIC_SCRIPT: &str = r#"
(function () {
  try { if (location.origin !== "http://lt.localhost") return; } catch (e) { return; }
  if (window.LifeTrackerWinMusic) return;
  var TOKEN = "__LT_TOKEN__";
  function call(method, args) {
    var x = new XMLHttpRequest();
    x.open("POST", "/__bridge/" + method, false);
    x.setRequestHeader("X-LT-Token", TOKEN);
    x.setRequestHeader("Content-Type", "text/plain");
    x.send(JSON.stringify(args || []));
    if (x.status !== 200) throw new Error("мост " + method + ": код " + x.status);
    return JSON.parse(x.responseText).r;
  }
  function str(m, a, d) { try { var r = call(m, a); return r == null ? d : String(r); } catch (e) { return d; } }
  function urlOf(id) { return "/__music/" + String(id).split("/").map(encodeURIComponent).join("/"); }
  function titleOf(name) { var i = name.lastIndexOf("."); return i > 0 ? name.slice(0, i) : name; }

  var audio = null, queue = [], index = -1;
  var st = { active: false, playing: false, title: "", folder: "", index: 0, count: 0, id: "", error: "" };

  function sync() {
    if (!audio) return;
    st.playing = !audio.paused && !audio.ended;
    try { if (navigator.mediaSession) navigator.mediaSession.playbackState = st.active ? (st.playing ? "playing" : "paused") : "none"; } catch (e) {}
  }
  function ensure() {
    if (audio) return;
    audio = new Audio();
    audio.preload = "auto";
    audio.addEventListener("play", sync);
    audio.addEventListener("pause", sync);
    audio.addEventListener("ended", function () { sync(); step(1, true); });
    audio.addEventListener("error", function () {
      st.error = "не удалось воспроизвести файл";
      sync();
      // битый файл не должен останавливать всю папку: через секунду идём дальше
      setTimeout(function () { if (st.active && st.error) step(1, true); }, 1000);
    });
    try {
      if (navigator.mediaSession) {
        navigator.mediaSession.setActionHandler("play", function () { api.musicToggle(); });
        navigator.mediaSession.setActionHandler("pause", function () { api.musicToggle(); });
        navigator.mediaSession.setActionHandler("nexttrack", function () { api.musicNext(); });
        navigator.mediaSession.setActionHandler("previoustrack", function () { api.musicPrev(); });
      }
    } catch (e) {}
  }
  function load(i) {
    if (i < 0 || i >= queue.length) { api.musicClose(); return; }
    ensure();
    index = i;
    var t = queue[i];
    st.active = true; st.id = t.id; st.title = titleOf(t.name); st.index = i; st.count = queue.length; st.error = "";
    audio.src = urlOf(t.id);
    var p = audio.play();
    if (p && p.catch) p.catch(function (e) { st.error = "не удалось воспроизвести файл"; sync(); });
    try { if (navigator.mediaSession && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: st.title, artist: st.folder, album: "LifeTracker" }); } catch (e) {}
    sync();
  }
  // как на Android: после последнего трека папки круг начинается заново
  function step(d, auto) {
    if (!st.active || !queue.length) return;
    var n = queue.length;
    load(((index + d) % n + n) % n);
  }

  var api = {
    platform: "windows",
    musicGetFolder: function () { return str("musicGetFolder", [], '{"set":false}'); },
    musicPickFolder: function () { try { return call("musicPickFolder", []) === true; } catch (e) { return false; } },
    musicList: function (folderId) { return str("musicList", [String(folderId || "")], '{"ok":false}'); },
    musicDelete: function (folderId, id) {
      var r = str("musicDelete", [String(folderId || ""), String(id || "")], "fail");
      if (r === "ok" && st.active && st.id === id) api.musicClose();
      return r;
    },
    musicPlay: function (folderId, trackId, folderName) {
      var res;
      try { res = JSON.parse(api.musicList(folderId)); } catch (e) { return false; }
      if (!res || !res.ok) return false;
      var list = (res.items || []).filter(function (it) { return !it.dir; });
      var i = -1;
      for (var k = 0; k < list.length; k++) if (list[k].id === trackId) { i = k; break; }
      if (i < 0) return false;
      queue = list;
      st.folder = String(folderName || "");
      load(i);
      return true;
    },
    musicToggle: function () {
      if (!st.active || !audio) return;
      if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); } else { audio.pause(); }
      sync();
    },
    musicNext: function () { step(1, false); },
    musicPrev: function () {
      if (audio && audio.currentTime > 3) { audio.currentTime = 0; return; }
      step(-1, false);
    },
    musicClose: function () {
      if (audio) { try { audio.pause(); } catch (e) {} audio.removeAttribute("src"); try { audio.load(); } catch (e) {} }
      queue = []; index = -1;
      st = { active: false, playing: false, title: "", folder: "", index: 0, count: 0, id: "", error: "" };
      try { if (navigator.mediaSession) { navigator.mediaSession.playbackState = "none"; navigator.mediaSession.metadata = null; } } catch (e) {}
    },
    musicState: function () { sync(); return JSON.stringify(st); }
  };
  window.LifeTrackerWinMusic = api;
})();
"#;

pub fn init_script(token: &str) -> String {
    MUSIC_SCRIPT.replace("__LT_TOKEN__", token)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("lt-music-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    fn store_with_music(name: &str) -> (Arc<MusicStore>, PathBuf) {
        let root = tmp(name);
        fs::create_dir_all(root.join("Альбом Б")).unwrap();
        fs::create_dir_all(root.join("album a")).unwrap();
        fs::create_dir_all(root.join(".hidden")).unwrap();
        fs::write(root.join("b.MP3"), b"b").unwrap();
        fs::write(root.join("A.flac"), b"a").unwrap();
        fs::write(root.join("notes.txt"), b"x").unwrap();
        fs::write(root.join("album a").join("one.ogg"), b"1").unwrap();
        let s = MusicStore::new(root.join("cfg.json"));
        s.set_root(&root);
        (s, root)
    }

    #[test]
    fn audio_extensions() {
        assert!(is_audio("a.MP3") && is_audio("x.opus") && is_audio("y.m4a"));
        assert!(!is_audio("a.txt") && !is_audio("mp3") && !is_audio("a.exe"));
    }

    #[test]
    fn safe_ids() {
        assert_eq!(safe_parts("").unwrap().len(), 0);
        assert_eq!(safe_parts("a/b.mp3").unwrap(), vec!["a".to_string(), "b.mp3".to_string()]);
        for bad in ["..", "a/../b", "/a", "a//b", "a\\b", "C:/x", "a/./b", "a/"] {
            assert!(safe_parts(bad).is_none(), "{bad}");
        }
    }

    #[test]
    fn lists_dirs_first_sorted_and_only_audio() {
        let (s, _root) = store_with_music("list");
        let v: Value = serde_json::from_str(&s.list_json("")).unwrap();
        let names: Vec<String> = v["items"].as_array().unwrap().iter().map(|i| i["name"].as_str().unwrap().to_string()).collect();
        assert_eq!(names, vec!["album a", "Альбом Б", "A.flac", "b.MP3"]);
        assert_eq!(v["items"][0]["dir"], json!(true));
        assert_eq!(v["items"][2]["id"], json!("A.flac"));
        let sub: Value = serde_json::from_str(&s.list_json("album a")).unwrap();
        assert_eq!(sub["items"][0]["id"], json!("album a/one.ogg"));
        let bad: Value = serde_json::from_str(&s.list_json("nope")).unwrap();
        assert_eq!(bad["ok"], json!(false));
        let esc: Value = serde_json::from_str(&s.list_json("../")).unwrap();
        assert_eq!(esc["ok"], json!(false));
    }

    #[test]
    fn track_files_and_delete() {
        let (s, root) = store_with_music("del");
        assert!(s.track_file("A.flac").is_some());
        assert!(s.track_file("notes.txt").is_none(), "не звуковой файл не раздаётся");
        assert!(s.track_file("album a").is_none());
        assert!(s.track_file("../x.mp3").is_none());
        // чужая папка в «folderId»: удаление отказывает
        assert_eq!(s.delete("album a", "A.flac"), "fail");
        assert_eq!(s.delete("album a", "album a/one.ogg"), "ok");
        assert!(!root.join("album a").join("one.ogg").exists());
        assert_eq!(s.delete("", "A.flac"), "ok");
        assert_eq!(s.delete("", "A.flac"), "fail");
        assert_eq!(s.delete("", "notes.txt"), "fail");
    }

    #[test]
    fn folder_state_is_remembered() {
        let (s, root) = store_with_music("cfg");
        let v: Value = serde_json::from_str(&s.folder_json()).unwrap();
        assert_eq!(v["set"], json!(true));
        let again = MusicStore::new(root.join("cfg.json"));
        assert_eq!(serde_json::from_str::<Value>(&again.folder_json()).unwrap()["set"], json!(true));
        let none = MusicStore::new(root.join("missing.json"));
        assert_eq!(serde_json::from_str::<Value>(&none.folder_json()).unwrap()["set"], json!(false));
        assert!(none.track_file("A.flac").is_none());
    }

    #[test]
    fn bridge_methods() {
        let (s, _root) = store_with_music("bridge");
        let cb: Arc<dyn Fn(bool) + Send + Sync> = Arc::new(|_| {});
        assert!(MusicStore::is_sync_method("musicList") && !MusicStore::is_sync_method("tfList") && !MusicStore::is_sync_method("musicPlay"));
        let r = s.handle_sync("musicList", &[json!("")], Arc::clone(&cb)).unwrap();
        assert_eq!(serde_json::from_str::<Value>(r.as_str().unwrap()).unwrap()["ok"], json!(true));
        assert_eq!(s.handle_sync("musicDelete", &[json!(""), json!("nothing.mp3")], Arc::clone(&cb)).unwrap(), json!("fail"));
        assert!(s.handle_sync("musicNope", &[], cb).is_err());
    }

    #[test]
    fn init_script_carries_token() {
        let s = init_script("tokM");
        assert!(s.contains("\"tokM\"") && !s.contains("__LT_TOKEN__"));
        assert!(s.contains("LifeTrackerWinMusic") && s.contains("mediaSession"));
    }
}
