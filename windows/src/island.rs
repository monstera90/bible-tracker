// Версия: 3.7 (30.12) — сглаженные края острова: окно прозрачное, форму рисует island.html, область окна шире неё на пару пикселей
// и нужна только для пропуска нажатий. Откат: island.rs 3.6 и прежний island.html.
// Версия: 3.6 (30.12) — зум ролика в плавающем окне запоминается для каждого сайта (island_zoom.json). Откат: island.rs 3.5, float_ui.js 1.0.
// Версия: 3.5 (25.12) — размер плавающего окна видео сохраняется между перезапусками: при восстановлении ширина больше не урезается до 60 %
// высоты основного монитора. Откат: island.rs 3.4.
// Версия: 3.4 (25.12) — вид острова как на Android: свои значки занятий, кольцо на кнопке паузы, значок слева в карточке, название на
// капсуле, ряд значков вместо «1/2», помодоро с «+5». Откат: island.rs 3.3 и прежний island.html.
// Версия: 3.3 (25.12) — идущий таймер и помодоро снова видны на острове: WebView2 отдаёт большие числа из страницы дробными
// («1798200180089.0»), и as_i64 не читал время окончания — занятие пропадало до самого звонка. Откат: island.rs 3.2.
// Версия: 3.2 (24.12) — на острове и обычные скачивания (downloads.rs); подпись папки по правилам. Откат: island.rs 3.1.
// Версия: 3.1 (24.12) — плавная анимация капсулы: кадры по вертикальной развёртке (DwmFlush), а не по таймеру ~15–30 мс, и на кадре
// меняется только форма окна. Откат: island.rs 3.0, main.rs 2.0.
// Версия: 3.0 (24.12) — все занятия Android-острова, что есть на Windows: музыка, видео из заметок и задач, агенты Claude, отложенные
// загрузки, звенящий таймер; порядок — очередь island_queue.rs. Откат: island.rs 2.4, island.html, main.rs, убрать island_queue.rs.
// Версия: 2.4 (24.12) — свайп двумя пальцами по тачпаду переключает ровно на одно занятие (island.html).
// Версия: 2.3 (24.12) — таймеры карточек и очередь занятий (помодоро → таймеры → видео → на паузе), переключение колесом или смахиванием капсулы.
// Версия: 2.2 (24.12) — помодоро на острове, когда нет видео: время на капсуле, пауза, +5 / пропустить, стоп, переход к сессии.
// Версия: 2.1 (24.12) — плеер в iframe: в плавающем окне растягивается именно кадр с играющим роликом, в том числе вложенный.
// Откат: island.rs 2.0, video_js.rs 1.0.
// Версия: 2.0 (24.12) — капсула слипается с плавающими часами стиля «Остров» (pill / set_merge, clock.rs). Откат: island.rs 1.1.
// Версия: 1.1 (24.12) — остров показывается поверх всех окон заново каждую секунду и на том мониторе, где окно приложения (вырез камеры не нужен);
// журнал %LOCALAPPDATA%\LifeTracker\island.log: запустился ли остров, что ответила вкладка на поиск видео, где он показан. Откат: island.rs 1.0, main.rs 1.22.
// Версия: 1.0 (24.12) — плавающий остров Windows: видео вкладки-сайта. Повторяет Android (InAppIsland.kt + UserTabs.kt + FloatingVideo.kt):
// капсула вверху экрана поверх всех окон, карточка (режим, пауза, стоп, переход на вкладку), долгое нажатие на капсулу — стоп,
// фон и «фон с плавающим окном». Откат: убрать mod island и всё с ним связанное (вернуть main.rs 1.20, usertabs.rs 1.4).
//
// Остров и плавающее окно — отдельные окна tao. Окно острова всегда одного размера, а его видимая форма (капсула / карточка)
// задаётся областью окна (SetWindowRgn): мимо неё нажатия проходят в программы под ним. В плавающее окно переезжает
// контейнер WebView2 самой вкладки (SetParent): страница не перезагружается, звук и место в ролике те же.

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tao::dpi::{LogicalSize, PhysicalPosition, PhysicalSize};
use tao::event::WindowEvent;
use tao::event_loop::EventLoopWindowTarget;
use tao::window::{Window, WindowBuilder, WindowId};
use wry::http::Request;
use wry::{WebContext, WebView, WebViewBuilder};

use crate::claude_health::write_atomic;
use crate::island_queue::{self as queue, Entry, Queue};
use crate::usertabs::Panel;
use crate::video_js as js;

const CONFIG_FILE: &str = "island.json";
pub const LOG_FILE: &str = "island.log";
const LOG_MAX: u64 = 64 * 1024;
const WIN_W: f64 = 440.0;
const WIN_H: f64 = 150.0;
/// Видимая часть окна острова: x, y, ширина, высота, скругление (логические пиксели).
const PILL: [f64; 5] = [175.0, 3.0, 90.0, 39.0, 19.5];
/// Самая широкая капсула (0,4117 ширины, как на Android).
const PILL_MAX_W: f64 = 181.0;
const CARD: [f64; 5] = [15.5, 48.0, 409.0, 94.0, 36.0];
/// Запас области окна вокруг нарисованной формы, физические пиксели: сглаженный край не должен обрезаться.
const EDGE: i32 = 2;
const EXPAND_MS: f64 = 420.0;
const COLLAPSE_MS: f64 = 280.0;
const POLL: Duration = Duration::from_millis(1000);
/// Пауза в течение этого времени после ухода с вкладки или сворачивания считается делом самой страницы: ролик запускается заново.
const RESUME_WINDOW: Duration = Duration::from_millis(4000);
const RESUME_MAX_TRIES: u8 = 3;
const PAUSED_MAX: Duration = Duration::from_secs(600);
const MIN_FLOAT_W: f64 = 160.0;
const DEFAULT_FLOAT_W: f64 = 360.0;
const FLOAT_UI_JS: &str = include_str!("float_ui.js");
const ISLAND_HTML: &str = include_str!("island.html");

/// Скрипт во ВСЕ кадры страниц сайтов (AddScriptToExecuteOnDocumentCreated): в iframe — мост к самой странице и FRAME_JS,
/// в самой странице — приём сообщений кадров. Так видео из чужого iframe тоже видно.
pub fn frames_script() -> String {
    let top = "if(window===window.top){if(!window.__ltFrmTop){window.__ltFrmTop=1;window.addEventListener('message',function(e){var d=e.data;if(!d||typeof d.__ltf!=='string'||d.__ltf.charAt(0)!=='m')return;var f=window.__ltFrame,n=Date.now(),p=d.__ltf.charAt(2)!=='1';if(f&&f.w!==e.source&&n-f.t<6000&&f.s.charAt(2)!=='1'&&!p)return;window.__ltFrame={s:d.__ltf,t:n,w:e.source};});}return;}";
    let shim = "var b={postMessage:function(s){try{window.top.postMessage({__ltf:String(s)},'*');}catch(e){}},onmessage:null};window.addEventListener('message',function(e){if(e.source===window.top&&e.data&&typeof e.data.__ltc==='string'&&b.onmessage)b.onmessage({data:e.data.__ltc});});window.ltFrameBridge=b;";
    format!("{};\n(function(){{{top}{shim}}})();\n{};", js::PIN_CHAIN_JS, js::FRAME_JS)
}

/// Выражение: что сообщил кадр не позже 8 с назад (пустая строка — ничего).
const FRAME_FRESH: &str = "(window.__ltFrame&&Date.now()-window.__ltFrame.t<8000?window.__ltFrame.s:'')";

fn with_frame(expr: &str) -> String {
    format!("(function(){{return {{m:{expr},f:{FRAME_FRESH}}};}})()")
}

fn frame_send(cmd: &str) -> String {
    format!("(function(){{var f=window.__ltFrame;if(f&&f.w)f.w.postMessage({{__ltc:'{cmd}'}},'*');}})()")
}

/// Состояние ролика по ответу страницы.
#[derive(Debug, PartialEq)]
pub struct Seen {
    pub paused: bool,
    pub ended: bool,
    pub title: String,
    pub frame: bool,
}

/// Разбор ответа `{m: MEDIA_STATE_JS, f: сообщение кадра}`; None — ролика нет.
pub fn parse_state(raw: &str) -> Option<Seen> {
    let v: Value = serde_json::from_str(raw).ok()?;
    let m = &v["m"];
    if m[0].as_i64() == Some(1) {
        return Some(Seen {
            paused: m[1].as_i64() == Some(1),
            ended: m[2].as_i64() == Some(1),
            title: m[3].as_str().unwrap_or("").to_string(),
            frame: false,
        });
    }
    let mut p = v["f"].as_str()?.split('|');
    if p.next() != Some("m") {
        return None;
    }
    let paused = p.next() == Some("1");
    let ended = p.next() == Some("1");
    Some(Seen { paused, ended, title: String::new(), frame: true })
}

/// Ответ пробы `{m: MEDIA_JS, f: ...}`: Some(true) — ролик играет только в кадре, Some(false) — в самой странице.
pub fn parse_probe(raw: &str) -> Option<bool> {
    let v: Value = serde_json::from_str(raw).ok()?;
    if v["m"][0].as_i64() == Some(1) {
        return Some(false);
    }
    let f = v["f"].as_str()?;
    (f.starts_with("m|0|0|")).then_some(true)
}

/// Строка в журнал острова: у программы нет консоли, иначе причину «остров не появился» узнать нечем.
pub fn log(file: &Path, text: &str) {
    use std::io::Write;
    let big = std::fs::metadata(file).map(|m| m.len() > LOG_MAX).unwrap_or(false);
    let mut opts = std::fs::OpenOptions::new();
    opts.create(true);
    if big {
        opts.write(true).truncate(true);
    } else {
        opts.append(true);
    }
    if let Ok(mut f) = opts.open(file) {
        let _ = writeln!(f, "{} {text}", chrono::Local::now().format("%d.%m %H:%M:%S"));
    }
}

pub enum Msg {
    /// Очередной кадр анимации: только будит цикл окна.
    Frame,
    Probe(String, String),
    State(String, String),
    /// Ответ PIN_JS; true — пробовали закрепить кадр.
    Pinned(String, String, bool),
    /// Сообщение страницы острова.
    Ui(String),
    /// Помодоро, таймеры, музыка и видео заметок из главной страницы (FEED_JS).
    Feed(String),
}

/// Что должно сделать главное окно.
pub enum Action {
    None,
    OpenTab(String),
    /// Показать окно приложения и выполнить код на главной странице.
    Show(String),
    Eval(String),
    /// Кнопка карточки агента: вкладка Claude и запуск.
    Agent { next: bool, tab: String, req: String },
    /// Кнопка карточки отложенной загрузки (`pause` / `resume` / `retry` / `cancel`).
    Download { cmd: &'static str, id: String },
    /// Открыть скачанный файл из «Загрузок».
    OpenFile(String),
}

pub const FEED_JS: &str = "(function(){var r=[],b=window.__ltPomoWin;if(b){var s=JSON.parse(b.pomodoroState());if(s.active)r.push(s);}try{var o=JSON.parse(localStorage.getItem('itemCardTimers_v1'))||{};for(var k in o){var t=o[k];if(!t.hidden&&(!t.running||t.endAt>Date.now())){t.timer=true;r.push(t);}}}catch(e){}try{var m=window.LifeTrackerWinMusic;if(m){var x=JSON.parse(m.musicState());if(x.active){x.music=true;r.push(x);}}}catch(e){}try{var v=window.__ltWinAppVideo;if(v&&v.s)r.push(v.s);}catch(e){}return r;})()";

fn open_tab_js(key: &str) -> String {
    format!("window.__ltOpenTab&&window.__ltOpenTab({})", Value::from(key))
}

/// Пауза / продолжение / стоп таймера карточки: тот же localStorage и тот же тост, что у itemcards.js.
fn timer_js(id: &str, stop: bool) -> String {
    let id = Value::from(id).to_string();
    format!("(function(id,stop){{var K='itemCardTimers_v1',o=JSON.parse(localStorage.getItem(K))||{{}},t=o[id],W=window.LifeTrackerWinNotify;if(!t)return;if(stop)delete o[id];else if(t.running){{t.remainingMs=Math.max(t.endAt-Date.now(),0);t.running=false;}}else{{t.endAt=Date.now()+t.remainingMs;t.running=true;}}localStorage.setItem(K,JSON.stringify(o));if(W){{if(!stop&&t.running)W.setTimer('tm:card:'+id,t.endAt,t.title||'Время вышло');else W.cancelTimer('tm:card:'+id);}}}})({id},{stop})")
}

/// Целое из ответа страницы. WebView2 пишет числа за пределами i32 (время в мс) дробными — `as_i64` на них даёт `None`.
fn int(v: &Value) -> Option<i64> {
    v.as_i64().or_else(|| v.as_f64().map(|f| f as i64))
}

fn clock_text(sec: i64) -> String {
    if sec >= 3600 {
        format!("{}:{:02}:{:02}", sec / 3600, sec / 60 % 60, sec % 60)
    } else {
        format!("{}:{:02}", sec / 60, sec % 60)
    }
}

/// Занятие: место в очереди и то, что рисует страница острова (`icon`, `time`, `title`, `sub`, кнопки `mode` / `play` / `stop`).
struct Act {
    entry: Entry,
    view: Value,
}

fn act(key: String, rank: u8, view: Value) -> Act {
    Act { entry: Entry { key, rank, ..Entry::default() }, view }
}

/// Доля кольца: сколько осталось (с шагом 1/200, чтобы картинка не менялась зря).
fn ring_part(left: i64, total: i64) -> f64 {
    ((left.max(0) as f64 / total.max(1) as f64).min(1.0) * 200.0).round() / 200.0
}

/// Образец ширины времени: цифры заменяются самой широкой.
fn digits(text: &str) -> String {
    text.chars().map(|c| if c.is_ascii_digit() { '8' } else { c }).collect()
}

/// Цвет фазы помодоро, как PomodoroTimer.colorFor: пауза — приглушённый, «Готово» и последняя минута — мерцание к белому.
fn pomo_color(phase: &str, running: bool, flash: bool, left: i64, now: i64) -> String {
    let base: u32 = match phase {
        "work" => 0xE24A33,
        "short" => 0x5FBF98,
        "long" => 0x7C9FD8,
        _ => 0xD6A24A,
    };
    let wait = phase == "wait";
    let wave = |period: f64| 0.5 + 0.5 * (now as f64 / period * std::f64::consts::PI).sin();
    let (to, k) = if !running && !wait {
        (0x8A8A8A, 0.6)
    } else if flash {
        (0xFFFFFF, 0.35 * wave(220.0))
    } else if !wait && (1..=60_000).contains(&left) {
        (0xFFFFFF, 0.28 * wave(1000.0))
    } else {
        (base, 0.0)
    };
    let mix = |shift: u32| {
        let (a, b) = (((base >> shift) & 255) as f64, ((to >> shift) & 255_u32) as f64);
        (a + (b - a) * k) as u32
    };
    format!("#{:02x}{:02x}{:02x}", mix(16), mix(8), mix(0))
}

fn pause_glyph(playing: bool) -> &'static str {
    if playing {
        "pause"
    } else {
        "play"
    }
}

fn timer_name(t: &Value) -> &str {
    t["title"].as_str().filter(|s| !s.is_empty()).unwrap_or("Таймер")
}

fn timer_view(t: &Value, now: i64) -> Option<Act> {
    let id = t["id"].as_str()?;
    let running = t["running"].as_bool()?;
    let ms = if running { int(&t["endAt"])? - now } else { int(&t["remainingMs"])? };
    if running && ms <= 0 {
        return None;
    }
    let time = clock_text((ms.max(0) + 999) / 1000);
    let total = int(&t["durationMs"]).unwrap_or(0).max(ms).max(1);
    // красный — в последние две минуты (XiaomiIsland.stageFor)
    let red = ms <= 121_000;
    let sample = if total >= 3_600_000 { "8:88:88" } else if total >= 600_000 { "88:88" } else { "8:88" };
    let sub = if running { timer_name(t).to_string() } else { format!("{} · пауза", timer_name(t)) };
    let view = json!({ "icon": "timer", "red": red, "name": timer_name(t), "samples": [sample], "time": time, "title": time, "sub": sub,
        "play": pause_glyph(running), "stop": "cross", "pf": ring_part(ms, total), "pc": if red { "#e53935" } else { "#7f00ff" } });
    Some(act(format!("t:{id}"), if running { queue::RANK_TIMER } else { queue::RANK_PAUSED }, view))
}

/// Сработавший таймер: красная капсула, пока не нажмут.
fn ringing_view(id: &str, name: &str) -> Act {
    let view = json!({ "icon": "timer", "red": true, "name": name, "samples": ["8:88"], "time": "0:00", "title": "Время вышло", "sub": name,
        "stop": "cross", "solo": true });
    act(format!("t:{id}"), queue::RANK_RINGING, view)
}

fn pomo_view(p: &Value, now: i64) -> Option<Act> {
    if p["active"].as_bool() != Some(true) {
        return None;
    }
    let phase = p["phase"].as_str()?;
    let wait = phase == "wait";
    let running = p["running"].as_bool().unwrap_or(false);
    let ms = if wait {
        now - int(&p["phaseStart"]).unwrap_or(now)
    } else if running {
        int(&p["endAt"])? - now
    } else {
        int(&p["leftMs"])?
    };
    let sec = if wait { ms.max(0) / 1000 } else { (ms.max(0) + 999) / 1000 };
    let flash = int(&p["flashUntil"]).unwrap_or(0) > now;
    let time = if flash { "Готово".to_string() } else { format!("{}{}", if wait { "+" } else { "" }, clock_text(sec)) };
    let total = int(&p["totalMs"]).unwrap_or(0).max(1);
    let frac = if wait { 1.0 } else { ring_part(ms, total) };
    let name = match phase {
        "work" => "Работа",
        "wait" => "Перерыв закончился",
        "long" => "Длинный перерыв",
        _ => "Перерыв",
    };
    let label = if flash { "Готово" } else if !running && !wait { "Пауза" } else { name };
    let cycle = format!("цикл {} из {}", int(&p["cycle"]).unwrap_or(1), int(&p["cycles"]).unwrap_or(1));
    let sub = if phase == "work" && running && !flash { cycle } else { format!("{label} · {cycle}") };
    let color = pomo_color(phase, running, flash, ms, now);
    let glyph = if flash { 1 } else if !running && !wait { 2 } else { 0 };
    let paused = !running || wait;
    let sample = if total >= 3_600_000 { "8:88:88" } else if total >= 600_000 { "88:88" } else { "8:88" };
    let mut view = json!({ "icon": "pomo", "color": color, "frac": (frac * 60.0).floor() / 60.0, "glyph": glyph,
        "name": p["task"].as_str().unwrap_or(""), "samples": [digits(&time), sample], "time": time, "title": time, "sub": sub,
        "play": pause_glyph(!paused), "stop": "cross", "pf": frac, "pc": color, "wait": wait });
    if !wait {
        view["extra"] = json!("plus5");
    }
    let mut a = act("pomo".to_string(), queue::RANK_POMO, view);
    a.entry.event = format!("phase:{phase}");
    a.entry.event_ms = 3000;
    Some(a)
}

fn music_view(m: &Value) -> Act {
    let playing = m["playing"].as_bool().unwrap_or(false);
    let count = int(&m["count"]).unwrap_or(0);
    let at = int(&m["index"]).unwrap_or(0) + 1;
    let title = m["title"].as_str().filter(|s| !s.is_empty()).unwrap_or("Музыка");
    let mut parts = Vec::new();
    if let Some(f) = m["folder"].as_str().filter(|s| !s.is_empty()) {
        parts.push(f.to_string());
    }
    parts.push(format!("трек {at} из {count}"));
    parts.push(if playing { "играет" } else { "пауза" }.to_string());
    // как на Android: слева «следующий», на месте крестика — пауза/играть, закрытие долгим нажатием на капсулу
    let counter = format!("{at}/{count}");
    let view = json!({ "icon": "music", "off": !playing, "samples": [digits(&counter)], "time": counter, "title": title, "sub": parts.join(" · "),
        "play": "next", "stop": pause_glyph(playing) });
    let mut a = act("music".to_string(), if playing { queue::RANK_MEDIA } else { queue::RANK_MEDIA_PAUSED }, view);
    a.entry.newer_first = true;
    a
}

fn app_video_view(v: &Value) -> Act {
    let playing = v["playing"].as_bool().unwrap_or(false);
    let pos = int(&v["pos"]).unwrap_or(0) / 1000;
    let dur = int(&v["dur"]).unwrap_or(0) / 1000;
    let place = if dur > 0 { format!("{} / {}", clock_text(pos), clock_text(dur)) } else { clock_text(pos) };
    let mut parts = Vec::new();
    if let Some(s) = v["source"].as_str().filter(|s| !s.is_empty()) {
        parts.push(s.to_string());
    }
    parts.push(if playing { "играет" } else { "пауза" }.to_string());
    parts.push(place);
    let title = v["title"].as_str().filter(|s| !s.is_empty()).unwrap_or("Видео");
    // экран компьютера большой: на капсуле «место/длина», ширина — по длине ролика
    let (time, samples) = if dur > 0 {
        let full = clock_text(dur);
        (format!("{}/{}", clock_text(pos), full), vec![digits(&format!("{full}/{full}"))])
    } else {
        (clock_text(pos), vec![digits(&clock_text(pos)), "88:88".to_string()])
    };
    let view = json!({ "icon": "video", "samples": samples, "time": time, "title": title, "sub": parts.join(" · "),
        "play": pause_glyph(playing), "stop": "cross", "tab": v["tab"] });
    let mut a = act("appvideo".to_string(), if playing { queue::RANK_MEDIA } else { queue::RANK_MEDIA_PAUSED }, view);
    a.entry.newer_first = true;
    a
}

/// Запуск агента Claude (данные — `Runs::island`).
fn agent_view(r: &Value, now: i64) -> Option<Act> {
    let req = r["req"].as_str()?;
    let tab = r["tab"].as_str()?;
    let num = r["num"].as_u64().unwrap_or(1);
    let state = r["state"].as_str()?;
    let plain = r["plain"].as_bool().unwrap_or(false);
    let auto = r["auto"].as_bool().unwrap_or(true);
    // на Windows коммит — шаг 3, на острове Android он четвёртый
    let step = match r["step"].as_u64().unwrap_or(1) {
        3 => 4,
        s => s,
    };
    let step_name = match step {
        1 => "Репозиторий",
        2 => "Claude думает",
        _ => "Коммит",
    };
    let title = match state {
        "Done" if plain => "Готово".to_string(),
        "Done" => "Закоммичено".to_string(),
        "Error" if plain => "Ошибка".to_string(),
        "Error" => format!("Ошибка · {step_name}"),
        "NoTokens" => "Задача не выполнена".to_string(),
        "Next" => "Нужно нажать «Далее»".to_string(),
        "Ask" => "Claude задал вопрос".to_string(),
        _ => step_name.to_string(),
    };
    let head = format!("Агент {num}");
    let tail = match state {
        "Run" if plain => " · обычная задача".to_string(),
        "Run" => format!(" · шаг {step} из 4"),
        "Error" => " · сбой".to_string(),
        "NoTokens" => {
            let at = r["resume_at"].as_i64().unwrap_or(0);
            let when = chrono::TimeZone::timestamp_millis_opt(&chrono::Local, at).single().filter(|_| at > now);
            match when {
                _ if !auto => " · токены закончились · автопродление выключено".to_string(),
                Some(d) => format!(" · токены закончились · продолжу в {}", d.format("%H:%M")),
                None => " · токены закончились".to_string(),
            }
        }
        "Ask" => " · нажмите на круг, чтобы ответить".to_string(),
        "Next" if plain || !auto => " · инструменты закончились, нажмите на круг".to_string(),
        "Next" => " · инструменты закончились, нажму «Далее» сам".to_string(),
        _ if plain => " · задача выполнена".to_string(),
        _ => String::new(),
    };
    let renew = state == "NoTokens" || (state == "Next" && !plain);
    let mut view = json!({ "icon": "agent", "num": num, "ring": state, "step": step, "plain": plain,
        "title": title, "sub": format!("{head}{tail}"), "stop": "cross", "tab": tab, "req": req });
    if renew {
        view["play"] = json!(if auto { "renew" } else { "renewOff" });
    }
    let waits = matches!(state, "Ask" | "Next" | "NoTokens" | "Error");
    let mut a = act(format!("ag:{req}"), if waits { queue::RANK_ATTN } else { queue::RANK_AGENT }, view);
    if waits {
        a.entry.attn = format!("{req}:{state}");
    } else {
        a.entry.event = if state == "Done" { "done" } else { "start" }.to_string();
        a.entry.event_ms = if state == "Done" { 3000 } else { 4000 };
    }
    Some(a)
}

/// Отложенная загрузка (данные — `DeferredStore::island`); `open` — на кнопку «Открыть» ещё есть время.
fn download_view(d: &Value) -> Option<Act> {
    let id = d["id"].as_str()?;
    let state = d["state"].as_str()?;
    let name = d["name"].as_str().unwrap_or("Файл");
    let done = d["done"].as_u64().unwrap_or(0);
    let total = d["total"].as_u64().unwrap_or(0);
    let pct = (total > 0).then(|| done.min(total) * 100 / total);
    let (time, sub, play) = match state {
        "done" => ("Открыть".to_string(), format!("→ {}", d["folder"].as_str().filter(|s| !s.is_empty()).unwrap_or("Загрузки")), None),
        "failed" => ("Ошибка".to_string(), d["error"].as_str().filter(|s| !s.is_empty()).unwrap_or("Ошибка скачивания").to_string(), Some("retry")),
        _ => {
            let time = pct.map_or_else(|| size_text(done), |p| format!("{p} %"));
            let paused = state == "paused";
            let mut sub = if total > 0 { format!("{} из {}", size_text(done), size_text(total)) } else { size_text(done) };
            match d["speed"].as_u64() {
                _ if paused => sub.push_str(" · пауза"),
                Some(s) if s > 0 => sub.push_str(&format!(" · {}/с", size_text(s))),
                _ => {}
            }
            (time, sub, Some(if paused { "play" } else { "pause" }))
        }
    };
    let samples: &[&str] = if total > 0 { &["88 %", "100 %", "Открыть"] } else { &["888 МБ", "Открыть"] };
    let frac = pct.unwrap_or(0) as f64 / 100.0;
    let failed = state == "failed";
    let mut view = json!({ "icon": "download", "frac": frac, "red": failed, "done": state == "done", "solo": state == "done",
        "samples": samples, "time": time, "title": time, "sub": sub, "stop": "cross", "name": name, "path": d["path"],
        "pf": if failed { 1.0 } else { frac }, "pc": if failed { "#e53935" } else { "#00b8d4" } });
    if let Some(p) = play {
        view["play"] = json!(p);
    }
    let mut a = act(format!("dl:{id}"), if state == "done" { queue::RANK_OPEN } else { queue::RANK_DOWNLOAD }, view);
    if state == "failed" {
        a.entry.event = "fail".to_string();
        a.entry.event_ms = 4000;
    }
    Some(a)
}

fn size_text(n: u64) -> String {
    if n >= 1 << 30 {
        format!("{:.2} ГБ", n as f64 / (1u64 << 30) as f64)
    } else if n >= 1 << 20 {
        format!("{:.1} МБ", n as f64 / (1u64 << 20) as f64)
    } else {
        format!("{} КБ", n / 1024)
    }
}

/// Сколько «Открыть» ждёт нажатия.
const OPEN_HOLD: Duration = Duration::from_secs(10);

/// Что остров помнит о загрузках между опросами: «готово» и «ошибка» показываются только у тех, что качались при нём.
#[derive(Default)]
struct Downloads {
    watched: HashSet<String>,
    done_at: HashMap<String, Instant>,
    list: Vec<Value>,
}

impl Downloads {
    fn set(&mut self, items: Vec<Value>) {
        let mut list = Vec::new();
        for d in &items {
            let Some(id) = d["id"].as_str() else { continue };
            match d["state"].as_str().unwrap_or("") {
                "running" | "paused" => {
                    self.watched.insert(id.to_string());
                    self.done_at.remove(id);
                }
                "failed" if self.watched.contains(id) => {}
                "done" if self.watched.contains(id) => {
                    if self.done_at.entry(id.to_string()).or_insert_with(Instant::now).elapsed() >= OPEN_HOLD {
                        self.watched.remove(id);
                        continue;
                    }
                }
                _ => continue,
            }
            list.push(d.clone());
        }
        self.list = list;
    }

    fn dismiss(&mut self, id: &str) {
        self.watched.remove(id);
        self.done_at.remove(id);
        self.list.retain(|d| d["id"] != id);
    }
}

struct Media {
    id: String,
    title: String,
    site: String,
    playing: bool,
    frame: bool,
    paused_since: Option<Instant>,
    user_paused: bool,
    resume_tries: u8,
}

#[derive(Clone, Copy)]
struct Config {
    float_mode: bool,
    x: Option<i32>,
    y: Option<i32>,
    w: f64,
}

impl Config {
    fn load(file: &Path) -> Config {
        let v: Value = std::fs::read_to_string(file).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(Value::Null);
        Config {
            float_mode: v["float"].as_bool().unwrap_or(false),
            x: v["x"].as_i64().map(|n| n as i32),
            y: v["y"].as_i64().map(|n| n as i32),
            w: v["w"].as_f64().unwrap_or(DEFAULT_FLOAT_W),
        }
    }

    fn save(&self, file: &Path) {
        let v = json!({ "float": self.float_mode, "x": self.x, "y": self.y, "w": self.w });
        let _ = write_atomic(file, &v.to_string());
    }
}

/// Зум плавающего окна по сайтам: {"сайт": [масштаб, сдвиг x, сдвиг y]}; нет записи — null.
fn load_zooms(file: &Path) -> Value {
    let v: Option<Value> = std::fs::read_to_string(file.with_file_name("island_zoom.json")).ok().and_then(|s| serde_json::from_str(&s).ok());
    v.filter(Value::is_object).unwrap_or_else(|| json!({}))
}

fn save_zoom(file: &Path, host: &str, spec: &str) {
    let z: Vec<f64> = spec.split(',').filter_map(|s| s.parse().ok()).filter(|n: &f64| n.is_finite()).collect();
    if host.is_empty() || z.len() != 3 {
        return;
    }
    let mut all = load_zooms(file);
    all[host] = json!(z);
    let _ = write_atomic(&file.with_file_name("island_zoom.json"), &all.to_string());
}

struct Floating {
    id: String,
    /// Высота / ширина ролика.
    aspect: f64,
}

pub struct Island {
    send: Arc<dyn Fn(Msg) + Send + Sync>,
    file: PathBuf,
    log_file: PathBuf,
    /// Последний «видео нет» от вкладки: в журнал пишется только смена ответа.
    last_miss: String,
    cfg: Config,
    // порядок важен: WebView2 закрывается раньше своего окна и контекста
    view: Option<WebView>,
    window: Window,
    float_win: Window,
    _context: WebContext,

    media: Option<Media>,
    feed: Vec<Value>,
    queue: Queue,
    /// Ключи занятий в порядке показа (на последнем кадре).
    order: Vec<String>,
    /// Занятие раскрытой карточки.
    card: Option<String>,
    /// Идущие таймеры: id -> (конец, название); исчез после конца — звенит.
    running: HashMap<String, (i64, String)>,
    ringing: HashMap<String, String>,
    agents: Vec<Value>,
    hidden_runs: HashSet<String>,
    downloads: Downloads,
    feed_due: bool,
    floating: Option<Floating>,
    pinning: bool,
    float_failed: bool,
    /// Вкладка, которую показывали последней: на ней ищется играющий ролик.
    watch: Option<String>,
    /// Остров этой вкладки убрали, пока она на экране: не возвращать, пока ролик не остановится.
    dismissed: Option<String>,
    off_since: Option<Instant>,
    last_poll: Instant,

    shown: bool,
    expanded: bool,
    expanded_at: Instant,
    was_foreground: bool,
    progress: f64,
    anim_from: f64,
    anim_start: Option<Instant>,
    /// Первый проход после нажатия — полный (tick), дальше только кадры.
    anim_fresh: bool,
    /// Номер анимации: поток кадров прежней анимации по нему завершается.
    anim_gen: Arc<AtomicU64>,
    pushed: String,
    /// Ширина капсулы: её считает страница острова по названиям и времени.
    pill_w: f64,
    resize_from: f64,
    /// Прямой край капсулы у плавающих часов: -1 левый, 1 правый, 0 нет.
    merge: i32,
}

impl Island {
    pub fn new<T: 'static>(target: &EventLoopWindowTarget<T>, base: &Path, send: Arc<dyn Fn(Msg) + Send + Sync>) -> Result<Island, String> {
        let window = overlay_window(target, "Остров LifeTracker", LogicalSize::new(WIN_W, WIN_H), true)?;
        let float_win = overlay_window(target, "Видео LifeTracker", LogicalSize::new(DEFAULT_FLOAT_W, DEFAULT_FLOAT_W * 9.0 / 16.0), false)?;
        let mut context = WebContext::new(Some(base.join("island")));
        let ipc = Arc::clone(&send);
        let view = WebViewBuilder::with_web_context(&mut context)
            .with_transparent(true)
            .with_ipc_handler(move |req: Request<String>| ipc(Msg::Ui(req.body().clone())))
            .with_html(ISLAND_HTML)
            .build(&window)
            .map_err(|e| format!("остров не открылся: {e}"))?;
        let file = base.join(CONFIG_FILE);
        let now = Instant::now();
        let log_file = base.join(LOG_FILE);
        log(&log_file, "остров запущен");
        Ok(Island {
            log_file,
            last_miss: String::new(),
            send,
            cfg: Config::load(&file),
            file,
            view: Some(view),
            window,
            float_win,
            _context: context,
            media: None,
            feed: Vec::new(),
            queue: Queue::default(),
            order: Vec::new(),
            card: None,
            running: HashMap::new(),
            ringing: HashMap::new(),
            agents: Vec::new(),
            hidden_runs: HashSet::new(),
            downloads: Downloads::default(),
            feed_due: false,
            floating: None,
            pinning: false,
            float_failed: false,
            watch: None,
            dismissed: None,
            off_since: None,
            last_poll: now,
            shown: false,
            expanded: false,
            expanded_at: now,
            was_foreground: false,
            progress: 0.0,
            anim_from: 0.0,
            anim_start: None,
            anim_fresh: false,
            anim_gen: Arc::default(),
            pushed: String::new(),
            pill_w: PILL[2],
            resize_from: DEFAULT_FLOAT_W,
            merge: 0,
        })
    }

    /// Свёрнутая капсула на экране (физические пиксели): для слияния с часами.
    pub fn pill(&self) -> Option<crate::clock::Rect> {
        if !self.shown || self.expanded || self.anim_start.is_some() {
            return None;
        }
        let p = self.window.outer_position().ok()?;
        let k = self.window.scale_factor();
        let [x, y, w, h, _] = pill_rect(self.pill_w).map(|v| (v * k).round() as i32);
        Some((p.x + x, p.y + y, p.x + x + w, p.y + y + h))
    }

    pub fn set_merge(&mut self, side: i32) {
        // пока капсулы нет (карточка, анимация), сторона не трогается: draw сам применит форму
        if self.merge != side {
            self.merge = side;
            self.script(&format!("window.LT&&LT.merge({side})"));
            if self.shown {
                self.apply_shape(self.window.scale_factor());
            }
        }
    }

    fn apply_shape(&self, k: f64) {
        let px = |r: [f64; 5]| r.map(|v| (v * k).round() as i32);
        if self.anim_start.is_some() {
            // форму на ходу рисует страница: область — общий прямоугольник капсулы и карточки с отскоком
            let [ax, ay, aw, ah, _] = px(shape(0.0, self.pill_w));
            let [bx, by, bw, bh, _] = px(shape(1.06, self.pill_w));
            let (x, y) = (ax.min(bx) - EDGE, ay.min(by) - EDGE);
            let (r, b) = ((ax + aw).max(bx + bw) + EDGE, (ay + ah).max(by + bh) + EDGE);
            return set_region(native(&self.window), x, y, r - x, b - y, 0);
        }
        let [x, y, w, h, rad] = px(shape(self.progress, self.pill_w));
        let side = if self.progress == 0.0 { self.merge } else { 0 };
        set_region_merged(native(&self.window), [x - EDGE, y - EDGE, w + 2 * EDGE, h + 2 * EDGE, rad + EDGE], side);
    }

    pub fn animating(&self) -> bool {
        self.anim_start.is_some()
    }

    fn script(&self, js: &str) {
        if let Some(v) = &self.view {
            let _ = v.evaluate_script(js);
        }
    }

    fn eval(&self, panel: &Panel, id: &str, code: &str, msg: impl Fn(String, String) -> Msg + Send + 'static) {
        let send = Arc::clone(&self.send);
        let key = id.to_string();
        panel.eval_result(id, code, move |raw| send(msg(key.clone(), raw)));
    }

    /// Вкладку вот-вот покажут: ролик возвращается из плавающего окна на своё место.
    pub fn before_show(&mut self, main: &Window, panel: &mut Panel, id: &str) {
        if self.floating.as_ref().is_some_and(|f| f.id == id) {
            self.unfloat(main, panel, false);
        }
    }

    /// Вкладку удаляют.
    pub fn before_remove(&mut self, main: &Window, panel: &mut Panel, id: &str) {
        if self.media.as_ref().is_some_and(|m| m.id == id) {
            self.end(main, panel, true);
        }
        if self.watch.as_deref() == Some(id) {
            self.watch = None;
        }
    }

    /// Зовётся из цикла окна: сверяет, что должно быть на экране, и раз в секунду опрашивает ролик.
    pub fn tick(&mut self, main: &Window, panel: &mut Panel) {
        if let Some(id) = panel.current() {
            self.watch = Some(id.to_string());
        }
        let hidden = !main.is_visible() || main.is_minimized();
        let on_screen = !hidden && self.media.as_ref().is_some_and(|m| panel.current() == Some(m.id.as_str()));
        match (self.media.is_some(), on_screen) {
            (true, false) => {
                self.off_since.get_or_insert_with(Instant::now);
            }
            _ => {
                self.off_since = None;
                self.float_failed = false;
                if let Some(m) = self.media.as_mut() {
                    m.resume_tries = 0;
                }
            }
        }

        let want_float = self.cfg.float_mode && self.media.is_some() && !on_screen;
        if want_float && self.floating.is_none() && !self.pinning && !self.float_failed {
            if let Some(id) = self.media.as_ref().map(|m| m.id.clone()) {
                panel.leave_full();
                self.pinning = true;
                // ролик в кадре: <video> самой страницы тогда не он (заставка, реклама) — сразу растягивается кадр с плеером
                let code = if self.media.as_ref().is_some_and(|m| m.frame) {
                    js::PIN_PLAYER_JS.to_string()
                } else {
                    format!("{}{}()", js::PIN_VIDEO_PICK, js::PIN_APPLY)
                };
                self.eval(panel, &id, &code, |id, raw| Msg::Pinned(id, raw, false));
            }
        } else if !want_float && self.floating.is_some() {
            self.unfloat(main, panel, false);
        }
        if self.floating.is_some() {
            self.fit_float(panel);
        }

        if self.last_poll.elapsed() >= POLL {
            self.last_poll = Instant::now();
            self.poll(panel);
            self.feed_due = true;
            // другое окно «поверх всех» могло накрыть остров: поднимается заново
            if self.shown {
                show_no_activate(&self.window, true);
            }
        }
        self.draw(main, panel.is_full());
    }

    /// Пора ли спросить главную страницу о помодоро (раз в секунду).
    pub fn take_feed_due(&mut self) -> bool {
        std::mem::take(&mut self.feed_due)
    }

    fn poll(&mut self, panel: &Panel) {
        let bg = self.media.as_ref().map(|m| m.id.clone());
        if let Some(id) = &bg {
            self.eval(panel, id, &with_frame(js::MEDIA_STATE_JS), Msg::State);
        }
        // новый ролик: на последней показанной вкладке, если это не та, что уже играет
        if let Some(id) = self.watch.clone() {
            if bg.as_deref() != Some(id.as_str()) {
                self.eval(panel, &id, &with_frame(js::MEDIA_JS), Msg::Probe);
            }
        }
    }

    pub fn on_msg(&mut self, main: &Window, panel: &mut Panel, msg: Msg) -> Action {
        match msg {
            Msg::Frame => {}
            Msg::Probe(id, raw) => self.on_probe(main, panel, id, &raw),
            Msg::State(id, raw) => self.on_state(main, panel, &id, &raw),
            Msg::Pinned(id, raw, frame) => self.on_pinned(main, panel, &id, &raw, frame),
            Msg::Feed(raw) => self.set_feed(serde_json::from_str(&raw).unwrap_or_default()),
            Msg::Ui(cmd) => return self.on_ui(main, panel, &cmd),
        }
        Action::None
    }

    fn on_probe(&mut self, main: &Window, panel: &mut Panel, id: String, raw: &str) {
        let Some(frame) = parse_probe(raw) else {
            if self.media.is_none() && self.last_miss != raw {
                self.last_miss = raw.to_string();
                log(&self.log_file, &format!("на вкладке {} играющего видео не найдено: {}", panel.host(&id), raw.chars().take(120).collect::<String>()));
            }
            if self.dismissed.as_deref() == Some(id.as_str()) {
                self.dismissed = None;
            }
            return;
        };
        if self.dismissed.as_deref() == Some(id.as_str()) || self.media.as_ref().is_some_and(|m| m.id == id) {
            return;
        }
        // играет одна вкладка: прежняя замолкает
        self.end(main, panel, true);
        self.last_miss.clear();
        log(&self.log_file, &format!("найдено видео: {} (в кадре: {frame})", panel.host(&id)));
        self.media = Some(Media {
            site: panel.host(&id),
            title: "Видео".to_string(),
            id,
            playing: true,
            frame,
            paused_since: None,
            user_paused: false,
            resume_tries: 0,
        });
        self.last_poll = Instant::now() - POLL;
    }

    fn on_state(&mut self, main: &Window, panel: &mut Panel, id: &str, raw: &str) {
        let off = self.off_since;
        let Some(m) = self.media.as_mut().filter(|m| m.id == id) else { return };
        let seen = match parse_state(raw) {
            Some(s) if !s.ended => s,
            // ролик кончился или пропал (сайт мог подставить следующий): следующая проба найдёт играющий
            _ => return self.end(main, panel, false),
        };
        m.frame = seen.frame;
        m.title = if seen.title.is_empty() { panel.title(id) } else { seen.title };
        m.site = panel.host(id);
        let was_playing = m.playing;
        m.playing = !seen.paused;
        if m.playing {
            m.paused_since = None;
            m.user_paused = false;
            if !was_playing {
                self.float_failed = false;
            }
        } else {
            let since = *m.paused_since.get_or_insert_with(Instant::now);
            let by_page = off.is_some_and(|o| since >= o && since - o < RESUME_WINDOW);
            if by_page && !m.user_paused && m.resume_tries < RESUME_MAX_TRIES {
                m.resume_tries += 1;
                let code = if m.frame { frame_send("play") } else { js::MEDIA_PLAY_JS.to_string() };
                panel.eval(id, &code);
            } else if since.elapsed() > PAUSED_MAX {
                return self.end(main, panel, false);
            }
        }
        if let Some(f) = &self.floating {
            panel.eval(&f.id, &format!("window.__ltFloatPaused&&window.__ltFloatPaused({})", seen.paused));
        }
    }

    fn toggle(&mut self, panel: &Panel) {
        let Some(m) = self.media.as_mut() else { return };
        let play = !m.playing;
        m.playing = play;
        m.user_paused = !play;
        m.paused_since = (!play).then(Instant::now);
        let code = if m.frame { frame_send(if play { "play" } else { "pause" }) } else { js::MEDIA_TOGGLE_JS.to_string() };
        panel.eval(&m.id, &code);
        if self.floating.is_some() {
            panel.eval(&m.id, &format!("window.__ltFloatPaused&&window.__ltFloatPaused({})", !play));
        }
    }

    /// Снять остров и плавающее окно; `pause` — ролик ещё и останавливается.
    fn end(&mut self, main: &Window, panel: &mut Panel, pause: bool) {
        if self.floating.is_some() {
            self.unfloat(main, panel, false);
        }
        let Some(m) = self.media.take() else { return };
        self.pinning = false;
        self.float_failed = false;
        self.off_since = None;
        if m.frame && pause {
            panel.eval(&m.id, &frame_send("pause"));
        }
        panel.eval(&m.id, if pause { js::MEDIA_PAUSE_JS } else { js::MEDIA_RESTORE_JS });
    }

    fn close(&mut self, main: &Window, panel: &mut Panel) {
        let hidden = !main.is_visible() || main.is_minimized();
        if let Some(m) = &self.media {
            if !hidden && panel.current() == Some(m.id.as_str()) {
                self.dismissed = Some(m.id.clone());
            }
        }
        self.end(main, panel, true);
    }

    fn on_pinned(&mut self, main: &Window, panel: &mut Panel, id: &str, raw: &str, frame: bool) {
        let ours = self.media.as_ref().is_some_and(|m| m.id == id);
        let hidden = !main.is_visible() || main.is_minimized();
        let v: Value = serde_json::from_str(raw).unwrap_or(Value::Null);
        let ok = v[0].as_i64() == Some(1);
        if !ours || !self.cfg.float_mode || (!hidden && panel.current() == Some(id)) {
            self.pinning = false;
            if ok {
                panel.eval(id, js::UNPIN_JS);
            }
            return;
        }
        let (bw, bh) = (v[3].as_f64().unwrap_or(0.0), v[4].as_f64().unwrap_or(0.0));
        if !ok || bw <= 0.0 || bh <= 0.0 {
            if !frame {
                // <video> в самой странице нет: закрепляется кадр с плеером
                let cross = self.media.as_ref().is_some_and(|m| m.frame);
                let code = format!("{}{}({cross})", js::PIN_FRAME_PICK, js::PIN_APPLY);
                self.eval(panel, id, &code, |id, raw| Msg::Pinned(id, raw, true));
            } else {
                self.pinning = false;
                self.float_failed = true; // звук без картинки: остаётся только фон
            }
            return;
        }
        self.pinning = false;
        let aspect = (bh / bw).clamp(0.3, 2.5);
        self.place_float(aspect);
        if !panel.attach_to(main, id, native(&self.float_win)) {
            self.float_failed = true;
            panel.eval(id, js::UNPIN_JS);
            return;
        }
        self.floating = Some(Floating { id: id.to_string(), aspect });
        let zoom = load_zooms(&self.file)[panel.host(id)].clone();
        panel.eval(id, &format!("window.__ltZoom={zoom};{FLOAT_UI_JS}"));
        if self.media.as_ref().is_some_and(|m| !m.playing) {
            panel.eval(id, "window.__ltFloatPaused&&window.__ltFloatPaused(true)");
        }
        show_no_activate(&self.float_win, true);
        self.fit_float(panel);
    }

    fn unfloat(&mut self, main: &Window, panel: &mut Panel, pause: bool) {
        let Some(f) = self.floating.take() else { return };
        show_no_activate(&self.float_win, false);
        panel.eval(&f.id, js::UNPIN_JS);
        panel.detach(main, &f.id);
        if pause {
            panel.eval(&f.id, js::MEDIA_PAUSE_JS);
        }
    }

    /// Размер и место плавающего окна: сохранённые, по умолчанию — справа сверху.
    fn place_float(&mut self, aspect: f64) {
        // монитор, на котором окно оставили; его нет (отключили) — основной
        let found = self.cfg.x.zip(self.cfg.y).and_then(|(x, y)| {
            let m = self.float_win.available_monitors().find(|m| {
                let (p, s) = (m.position(), m.size());
                x >= p.x - 50 && y >= p.y - 50 && x < p.x + s.width as i32 - 50 && y < p.y + s.height as i32 - 50
            })?;
            Some((m, PhysicalPosition::new(x, y)))
        });
        let (monitor, saved) = match found {
            Some((m, p)) => (Some(m), Some(p)),
            None => (self.float_win.primary_monitor(), None),
        };
        let k = monitor.as_ref().map_or_else(|| self.float_win.scale_factor(), |m| m.scale_factor());
        let mut w = self.cfg.w.max(MIN_FLOAT_W);
        if let Some(m) = &monitor {
            w = w.min(max_float_w(m.size().width as f64 / k, m.size().height as f64 / k, aspect));
        }
        let pos = saved.or_else(|| {
            let m = monitor.as_ref()?;
            Some(PhysicalPosition::new(m.position().x + m.size().width as i32 - ((w + 12.0) * k) as i32, m.position().y + (96.0 * k) as i32))
        });
        // сначала место, потом размер: при переезде на монитор с другим масштабом Windows пересчитала бы размер
        if let Some(p) = pos {
            self.float_win.set_outer_position(p);
        }
        self.float_win.set_inner_size(PhysicalSize::new((w * k).round() as u32, (w * aspect * k).round() as u32));
    }

    fn fit_float(&self, panel: &Panel) {
        let Some(f) = &self.floating else { return };
        let size = self.float_win.inner_size();
        if size.width == 0 || size.height == 0 {
            return;
        }
        if panel.fill(&f.id, size.width, size.height) {
            let r = (12.0 * self.float_win.scale_factor()).round() as i32;
            set_region(native(&self.float_win), 0, 0, size.width as i32, size.height as i32, r);
        }
    }

    /// Кнопки плавающего окна (сообщения из страницы вкладки: только этот набор слов).
    pub fn on_overlay(&mut self, main: &Window, panel: &mut Panel, id: &str, cmd: &str) -> Action {
        let Some(aspect) = self.floating.as_ref().filter(|f| f.id == id).map(|f| f.aspect) else {
            return Action::None;
        };
        match cmd {
            "close" => self.close(main, panel),
            "expand" => return Action::OpenTab(id.to_string()),
            "toggle" => self.toggle(panel),
            "drag" => {
                let _ = self.float_win.drag_window();
            }
            "rzstart" => self.resize_from = self.float_win.inner_size().width as f64 / self.float_win.scale_factor(),
            "rzend" => self.cfg.save(&self.file),
            _ if cmd.starts_with("z:") => save_zoom(&self.file, &panel.host(id), &cmd[2..]),
            _ => {
                if let Some(k) = cmd.strip_prefix("size:").and_then(|s| s.parse::<f64>().ok()).filter(|k| k.is_finite()) {
                    let scale = self.float_win.scale_factor();
                    let max = self.float_win.current_monitor().map_or(1600.0, |m| {
                        let s = m.size();
                        max_float_w(s.width as f64 / scale, s.height as f64 / scale, aspect)
                    });
                    let w = (self.resize_from * k).clamp(MIN_FLOAT_W, max);
                    // запоминается выбранная ширина, а не измеренная у окна; на диск — по отпусканию уголка
                    self.cfg.w = w;
                    self.float_win.set_inner_size(PhysicalSize::new((w * scale).round() as u32, (w * aspect * scale).round() as u32));
                    self.fit_float(panel);
                }
            }
        }
        Action::None
    }

    fn set_feed(&mut self, feed: Vec<Value>) {
        let now = chrono::Local::now().timestamp_millis();
        let mut running = HashMap::new();
        for t in feed.iter().filter(|v| v["timer"] == true) {
            let Some(id) = t["id"].as_str() else { continue };
            self.ringing.remove(id);
            if t["running"] == true {
                running.insert(id.to_string(), (int(&t["endAt"]).unwrap_or(0), timer_name(t).to_string()));
            }
        }
        for (id, (end, name)) in std::mem::replace(&mut self.running, running) {
            // пропал после срока — сработал; пропал раньше — отменили
            if !feed.iter().any(|v| v["id"] == id.as_str()) && end <= now + 500 {
                self.ringing.insert(id, name);
            }
        }
        self.feed = feed;
    }

    /// Агенты и отложенные загрузки: их отдаёт сама оболочка (раз в секунду).
    pub fn set_native(&mut self, agents: Vec<Value>, downloads: Vec<Value>) {
        self.agents = agents;
        self.downloads.set(downloads);
    }

    /// Все занятия (без учёта порядка).
    fn activities(&self) -> Vec<Act> {
        let now = chrono::Local::now().timestamp_millis();
        let mut list: Vec<Act> = self.ringing.iter().map(|(id, name)| ringing_view(id, name)).collect();
        for v in &self.feed {
            let a = if v["timer"] == true {
                timer_view(v, now)
            } else if v["music"] == true {
                Some(music_view(v))
            } else if v["appvideo"] == true {
                Some(app_video_view(v))
            } else {
                pomo_view(v, now)
            };
            list.extend(a);
        }
        if let Some(m) = &self.media {
            let view = json!({ "icon": "video", "title": m.title,
                "sub": format!("{}{}{}", m.site, if m.site.is_empty() { "" } else { " · " }, if m.playing { "играет" } else { "пауза" }),
                "mode": if self.cfg.float_mode { "float" } else { "back" }, "play": pause_glyph(m.playing), "stop": "cross" });
            let mut a = act("video".to_string(), if m.playing { queue::RANK_MEDIA } else { queue::RANK_MEDIA_PAUSED }, view);
            a.entry.newer_first = true;
            list.push(a);
        }
        list.extend(self.agents.iter().filter(|r| !r["req"].as_str().is_some_and(|q| self.hidden_runs.contains(q))).filter_map(|r| agent_view(r, now)));
        list.extend(self.downloads.list.iter().filter_map(download_view));
        list
    }

    /// Занятие, которое сейчас в капсуле или на карточке.
    fn front_key(&self) -> Option<String> {
        self.card.as_ref().filter(|k| self.expanded && self.order.contains(k)).or_else(|| self.order.first()).cloned()
    }

    fn on_ui(&mut self, main: &Window, panel: &mut Panel, cmd: &str) -> Action {
        if cmd == "ready" {
            self.pushed.clear();
            self.script(&format!("window.LT&&LT.merge({})", self.merge));
            return Action::None;
        }
        if let Some(w) = cmd.strip_prefix("w:").and_then(|s| s.parse::<f64>().ok()).filter(|w| w.is_finite()) {
            self.pill_w = w.clamp(PILL[2], PILL_MAX_W);
            if self.shown {
                self.apply_shape(self.window.scale_factor());
            }
            return Action::None;
        }
        // значок в ряду внизу карточки: показывается это занятие, порядок не меняется
        if let Some(k) = cmd.strip_prefix("pick:") {
            if self.expanded && self.order.iter().any(|x| x == k) {
                self.card = Some(k.to_string());
                self.expanded_at = Instant::now();
            }
            return Action::None;
        }
        let Some(key) = self.front_key() else { return Action::None };
        if cmd == "next" || cmd == "prev" {
            if self.expanded {
                // раскрытая карточка листается по тем же занятиям, что и значки внизу (InAppIsland.stepCard)
                let solo: HashSet<String> = self.activities().into_iter().filter(|a| a.view["solo"] == true).map(|a| a.entry.key).collect();
                let list: Vec<&String> = self.order.iter().filter(|k| !solo.contains(*k)).collect();
                let n = list.len();
                if n > 1 {
                    let i = list.iter().position(|k| **k == key).unwrap_or(0);
                    self.card = Some(list[(i + if cmd == "next" { 1 } else { n - 1 }) % n].clone());
                }
                return Action::None;
            }
            if let Some(k) = self.queue.neighbour(&key, cmd == "next") {
                self.queue.pick(&k);
                // порядок виден сразу, не дожидаясь следующего кадра
                self.order.retain(|x| x != &k);
                self.order.insert(0, k);
            }
            return Action::None;
        }
        let Some(view) = self.activities().into_iter().find(|a| a.entry.key == key).map(|a| a.view) else { return Action::None };
        let text = |name: &str| view[name].as_str().unwrap_or("").to_string();
        // одно нажатие на капсулу: звенящий таймер гаснет, скачанный файл открывается
        if cmd == "pill" {
            if let Some(id) = key.strip_prefix("t:") {
                if self.ringing.remove(id).is_some() {
                    return Action::None;
                }
            }
            if let Some(id) = key.strip_prefix("dl:").filter(|_| view["done"] == true) {
                self.downloads.dismiss(id);
                let path = text("path");
                return Action::OpenFile(if path.is_empty() { text("name") } else { path });
            }
            self.queue.pick(&key);
            self.card = Some(key);
            self.set_expanded(true);
            return Action::None;
        }
        if cmd == "open" {
            let code = match key.as_str() {
                "video" => {
                    let Some(id) = self.media.as_ref().map(|m| m.id.clone()) else { return Action::None };
                    self.set_expanded(false);
                    return Action::OpenTab(id);
                }
                "pomo" => "window.PomodoroTab&&window.PomodoroTab.openSession()".to_string(),
                "music" => open_tab_js("set2s_11"),
                "appvideo" if !text("tab").is_empty() => open_tab_js(&text("tab")),
                k if k.starts_with("t:") => open_tab_js("set2s_9"),
                k if k.starts_with("dl:") => open_tab_js("set2s_23"),
                k if k.starts_with("ag:") => {
                    let tab = text("tab");
                    open_tab_js(&if tab == crate::claude::MAIN_ID { "set2s_10".to_string() } else { format!("set2s_10_{tab}") })
                }
                _ => return Action::None,
            };
            self.set_expanded(false);
            return Action::Show(code);
        }
        if key == "video" {
            match cmd {
                "hold" | "close" => self.close(main, panel),
                "toggle" => self.toggle(panel),
                "mode" => {
                    self.cfg.float_mode = !self.cfg.float_mode;
                    self.cfg.save(&self.file);
                    self.float_failed = false;
                }
                _ => {}
            }
        } else if key == "pomo" {
            let call = |m: &str| Action::Eval(format!("window.__ltPomoWin&&window.__ltPomoWin.{m}()"));
            match cmd {
                "toggle" if view["wait"] == true => return call("pomodoroSkip"),
                "toggle" => return call("pomodoroPause"),
                "extra" => return call("pomodoroPlus5"),
                "close" => return call("pomodoroStop"),
                // долгое нажатие не обрывает отсчёт случайно: раскрывает карточку
                "hold" => return self.on_ui(main, panel, "pill"),
                _ => {}
            }
        } else if let Some(id) = key.strip_prefix("t:") {
            if self.ringing.contains_key(id) {
                if cmd == "close" || cmd == "hold" {
                    self.ringing.remove(id);
                }
                return Action::None;
            }
            match cmd {
                "toggle" => return Action::Eval(timer_js(id, false)),
                "close" => return Action::Eval(timer_js(id, true)),
                "hold" => return self.on_ui(main, panel, "pill"),
                _ => {}
            }
        } else if key == "music" {
            let call = |m: &str| Action::Eval(format!("window.LifeTrackerWinMusic&&window.LifeTrackerWinMusic.{m}()"));
            match cmd {
                "toggle" => return call("musicNext"),
                "close" => return call("musicToggle"), // правая кнопка — пауза/играть
                "hold" => return call("musicClose"),
                _ => {}
            }
        } else if key == "appvideo" {
            let call = |c: &str| Action::Eval(format!("window.__ltAppVideoCmd&&window.__ltAppVideoCmd('{c}')"));
            match cmd {
                "toggle" => return call("toggle"),
                "close" | "hold" => return call("close"),
                _ => {}
            }
        } else if key.starts_with("ag:") {
            let (tab, req) = (text("tab"), text("req"));
            match cmd {
                "close" | "hold" => {
                    self.hidden_runs.insert(req);
                }
                "toggle" => return Action::Agent { next: false, tab, req },
                "ring" if view["ring"] == "Next" => return Action::Agent { next: true, tab, req },
                "ring" if view["ring"] == "Ask" => return self.on_ui(main, panel, "open"),
                "ring" => return self.on_ui(main, panel, "pill"),
                _ => {}
            }
        } else if let Some(id) = key.strip_prefix("dl:") {
            let id = id.to_string();
            match cmd {
                "close" => {
                    let active = view["done"] != true && view["red"] != true;
                    self.downloads.dismiss(&id);
                    if active {
                        return Action::Download { cmd: "cancel", id };
                    }
                }
                "toggle" => {
                    let cmd = if view["red"] == true { "retry" } else if view["play"] == "play" { "resume" } else { "pause" };
                    return Action::Download { cmd, id };
                }
                "hold" => return self.on_ui(main, panel, "pill"),
                _ => {}
            }
        }
        Action::None
    }

    fn set_expanded(&mut self, on: bool) {
        if self.expanded == on {
            return;
        }
        self.expanded = on;
        self.expanded_at = Instant::now();
        if !on {
            if let Some(k) = self.card.take().filter(|k| self.order.contains(k)) {
                self.queue.pick(&k);
                self.order.retain(|x| x != &k);
                self.order.insert(0, k);
            }
        }
        self.was_foreground = false;
        self.anim_from = self.progress;
        self.anim_start = Some(Instant::now());
        self.anim_fresh = true;
        // область расширяется раньше, чем страница начнёт менять форму, иначе первые кадры обрезаны
        if self.shown {
            self.apply_shape(self.window.scale_factor());
        }
        self.script(&format!("LT.open({on})"));
        self.pace(if on { EXPAND_MS } else { COLLAPSE_MS });
    }

    /// Поток кадров: ждёт очередную отрисовку рабочего стола и будит цикл окна, пока идёт анимация.
    fn pace(&self, total_ms: f64) {
        let send = Arc::clone(&self.send);
        let counter = Arc::clone(&self.anim_gen);
        let mine = counter.fetch_add(1, Ordering::SeqCst) + 1;
        let total = Duration::from_millis(total_ms as u64 + 30);
        std::thread::spawn(move || {
            let start = Instant::now();
            while start.elapsed() < total && counter.load(Ordering::SeqCst) == mine {
                wait_frame();
                send(Msg::Frame);
            }
        });
    }

    /// Проход цикла во время анимации: в конце подогнать область окна под форму. false — нужен обычный tick.
    pub fn frame(&mut self) -> bool {
        if !self.shown || self.anim_start.is_none() || std::mem::take(&mut self.anim_fresh) {
            return false;
        }
        self.step();
        if self.anim_start.is_none() {
            self.apply_shape(self.window.scale_factor());
        }
        true
    }

    /// Положение анимации на сейчас.
    fn step(&mut self) {
        let Some(start) = self.anim_start else { return };
        let total = if self.expanded { EXPAND_MS } else { COLLAPSE_MS };
        let t = (start.elapsed().as_secs_f64() * 1000.0 / total).min(1.0);
        let target = if self.expanded { 1.0 } else { 0.0 };
        let eased = if self.expanded { overshoot(t) } else { 0.5 - (t * std::f64::consts::PI).cos() / 2.0 };
        self.progress = self.anim_from + (target - self.anim_from) * eased;
        if t >= 1.0 {
            self.progress = target;
            self.anim_start = None;
        }
    }

    fn draw(&mut self, main: &Window, video_full: bool) {
        let list = self.activities();
        let entries: Vec<Entry> = list.iter().map(|a| a.entry.clone()).collect();
        let now = chrono::Local::now().timestamp_millis();
        self.order = self.queue.arrange(&entries, now, self.expanded || self.anim_start.is_some());
        let front = self.front_key();
        // все занятия по порядку показа: для ряда значков и ширины капсулы
        let items: Vec<Value> = self.order.iter().filter_map(|k| list.iter().find(|a| &a.entry.key == k)).map(strip_item).collect();
        let found = front.and_then(|k| list.into_iter().find(|a| a.entry.key == k));
        let Some(Act { entry, mut view }) = found else {
            if self.shown {
                self.shown = false;
                show_no_activate(&self.window, false);
                self.set_expanded(false);
                self.anim_start = None;
                self.progress = 0.0;
            }
            return;
        };
        view["key"] = json!(entry.key);
        view["items"] = json!(items);
        // ждущий человека агент не прячется и поверх полноэкранного видео (как на Android)
        let video_full = video_full && entry.attn.is_empty();
        let state = view.to_string();
        if state != self.pushed {
            self.script(&format!("window.LT&&LT.set({state})"));
            self.pushed = state;
        }
        // нажали мимо карточки (окно острова перестало быть активным) — свернуть; не стало активным вовсе — по таймеру
        if self.expanded {
            if is_foreground(&self.window) {
                self.was_foreground = true;
            } else if self.was_foreground || self.expanded_at.elapsed() > Duration::from_secs(6) {
                self.set_expanded(false);
            }
        }
        if video_full {
            if self.shown {
                self.shown = false;
                show_no_activate(&self.window, false);
            }
            return;
        }
        let moved = self.anim_start.is_some();
        self.step();
        if moved || !self.shown {
            let mut k = self.window.scale_factor();
            if !self.shown {
                // монитор, на котором окно приложения; окно спрятано или свёрнуто — основной
                let here = (main.is_visible() && !main.is_minimized()).then(|| main.current_monitor()).flatten();
                if let Some(mon) = here.or_else(|| self.window.primary_monitor()) {
                    k = mon.scale_factor();
                    let x = mon.position().x + (mon.size().width as i32 - (WIN_W * k).round() as i32) / 2;
                    self.window.set_outer_position(PhysicalPosition::new(x, mon.position().y));
                    log(&self.log_file, &format!("остров показан: x={x}, y={}, масштаб {k}", mon.position().y));
                } else {
                    log(&self.log_file, "монитор не определён, остров показан на прежнем месте");
                }
                self.window.set_inner_size(PhysicalSize::new((WIN_W * k).round() as u32, (WIN_H * k).round() as u32));
                if let Some(v) = &self.view {
                    let _ = v.set_visible(true);
                }
            }
            self.apply_shape(k);
            if !self.shown {
                self.shown = true;
                show_no_activate(&self.window, true);
            }
        }
    }

    pub fn owns(&self, id: WindowId) -> bool {
        id == self.window.id() || id == self.float_win.id()
    }

    pub fn on_window_event(&mut self, main: &Window, panel: &mut Panel, id: WindowId, event: &WindowEvent) {
        if id != self.float_win.id() {
            return; // Alt+F4 на острове ничего не закрывает
        }
        match event {
            WindowEvent::CloseRequested => self.close(main, panel),
            WindowEvent::Moved(p) if self.floating.is_some() => {
                if (self.cfg.x, self.cfg.y) != (Some(p.x), Some(p.y)) {
                    self.cfg.x = Some(p.x);
                    self.cfg.y = Some(p.y);
                    self.cfg.save(&self.file);
                }
            }
            WindowEvent::Resized(_) => self.fit_float(panel),
            _ => {}
        }
    }

    /// Выход из приложения: вкладка возвращается в главное окно до закрытия окон.
    pub fn shutdown(&mut self, main: &Window, panel: &mut Panel) {
        self.unfloat(main, panel, false);
    }
}

/// Самая большая ширина плавающего окна на экране `sw`×`sh` (логические пиксели): окно целиком помещается на экран.
fn max_float_w(sw: f64, sh: f64, aspect: f64) -> f64 {
    (sw * 0.96).min(sh * 0.92 / aspect).max(MIN_FLOAT_W)
}

/// Дождаться следующей отрисовки рабочего стола (частота монитора).
fn wait_frame() {
    let from = Instant::now();
    #[cfg(windows)]
    // SAFETY: вызов без аргументов, блокирует только свой поток.
    unsafe {
        win::DwmFlush();
    }
    // монитор спит или DWM не ответил — не крутиться вхолостую
    if from.elapsed() < Duration::from_millis(2) {
        std::thread::sleep(Duration::from_millis(8));
    }
}

/// Отскок при раскрытии (OvershootInterpolator(1.1) из Android).
fn overshoot(t: f64) -> f64 {
    let t = t - 1.0;
    t * t * (2.1 * t + 1.1) + 1.0
}

/// Всё, что нужно значку занятия в ряду внизу карточки и расчёту ширины капсулы.
fn strip_item(a: &Act) -> Value {
    let mut out = json!({ "key": a.entry.key });
    for f in ["icon", "red", "off", "num", "color", "frac", "glyph", "done", "name", "samples", "ring", "solo"] {
        if !a.view[f].is_null() {
            out[f] = a.view[f].clone();
        }
    }
    out
}

/// Капсула нужной ширины по центру окна.
fn pill_rect(w: f64) -> [f64; 5] {
    [(WIN_W - w) / 2.0, PILL[1], w, PILL[3], PILL[4]]
}

/// Видимая форма окна острова: 0 — капсула, 1 — карточка (чуть больше 1 при отскоке).
fn shape(p: f64, pill_w: f64) -> [f64; 5] {
    let pill = pill_rect(pill_w);
    let mut r = [0.0; 5];
    for i in 0..5 {
        r[i] = pill[i] + (CARD[i] - pill[i]) * p.clamp(0.0, 1.06);
    }
    r
}

fn overlay_window<T: 'static>(target: &EventLoopWindowTarget<T>, title: &str, size: LogicalSize<f64>, transparent: bool) -> Result<Window, String> {
    let builder = WindowBuilder::new()
        .with_title(title)
        .with_inner_size(size)
        .with_decorations(false)
        .with_resizable(false)
        .with_transparent(transparent)
        .with_always_on_top(true)
        .with_visible(false);
    #[cfg(windows)]
    let builder = {
        use tao::platform::windows::WindowBuilderExtWindows;
        builder.with_skip_taskbar(true)
    };
    let window = builder.build(target).map_err(|e| format!("окно острова не создано: {e}"))?;
    #[cfg(windows)]
    {
        use tao::platform::windows::WindowExtWindows;
        window.set_undecorated_shadow(false);
    }
    Ok(window)
}

#[cfg(windows)]
fn native(window: &Window) -> *mut std::ffi::c_void {
    use tao::platform::windows::WindowExtWindows;
    window.hwnd() as *mut std::ffi::c_void
}

#[cfg(not(windows))]
fn native(_: &Window) -> *mut std::ffi::c_void {
    std::ptr::null_mut()
}

#[cfg(windows)]
mod win {
    use std::ffi::c_void;

    #[link(name = "user32")]
    extern "system" {
        pub fn ShowWindow(hwnd: *mut c_void, cmd: i32) -> i32;
        pub fn GetForegroundWindow() -> *mut c_void;
        pub fn SetWindowRgn(hwnd: *mut c_void, rgn: *mut c_void, redraw: i32) -> i32;
        pub fn SetWindowPos(hwnd: *mut c_void, after: *mut c_void, x: i32, y: i32, cx: i32, cy: i32, flags: u32) -> i32;
    }

    #[link(name = "dwmapi")]
    extern "system" {
        pub fn DwmFlush() -> i32;
    }

    #[link(name = "gdi32")]
    extern "system" {
        pub fn CreateRoundRectRgn(l: i32, t: i32, r: i32, b: i32, w: i32, h: i32) -> *mut c_void;
        pub fn DeleteObject(obj: *mut c_void) -> i32;
        pub fn CreateRectRgn(l: i32, t: i32, r: i32, b: i32) -> *mut c_void;
        pub fn CombineRgn(dst: *mut c_void, a: *mut c_void, b: *mut c_void, mode: i32) -> i32;
    }
}

/// Показать (не отбирая фокус у программы, в которой человек работает) или спрятать.
fn show_no_activate(window: &Window, on: bool) {
    #[cfg(windows)]
    // SAFETY: окно принадлежит этому потоку. -1 — HWND_TOPMOST; 0x53 — SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE | SWP_SHOWWINDOW; 0 — SW_HIDE.
    unsafe {
        if on {
            win::SetWindowPos(native(window), -1isize as *mut std::ffi::c_void, 0, 0, 0, 0, 0x0053);
        } else {
            win::ShowWindow(native(window), 0);
        }
    }
    #[cfg(not(windows))]
    window.set_visible(on);
}

fn is_foreground(window: &Window) -> bool {
    #[cfg(windows)]
    // SAFETY: вызов без аргументов.
    unsafe {
        win::GetForegroundWindow() == native(window)
    }
    #[cfg(not(windows))]
    window.is_focused()
}

fn set_region(hwnd: *mut std::ffi::c_void, x: i32, y: i32, w: i32, h: i32, r: i32) {
    #[cfg(windows)]
    // SAFETY: hwnd — живое окно этого потока; область переходит окну, а при отказе удаляется.
    unsafe {
        let rgn = win::CreateRoundRectRgn(x, y, x + w + 1, y + h + 1, r * 2, r * 2);
        if win::SetWindowRgn(hwnd, rgn, 1) == 0 {
            win::DeleteObject(rgn);
        }
    }
    #[cfg(not(windows))]
    let _ = (hwnd, x, y, w, h, r);
}

/// Область капсулы; `side` — у какого края вместо скругления прямые углы.
fn set_region_merged(hwnd: *mut std::ffi::c_void, r: [i32; 5], side: i32) {
    let [x, y, w, h, rad] = r;
    if side == 0 {
        return set_region(hwnd, x, y, w, h, rad);
    }
    #[cfg(windows)]
    // SAFETY: области создаются здесь; после SetWindowRgn первая принадлежит окну, вторая удаляется. 2 — RGN_OR.
    unsafe {
        let rgn = win::CreateRoundRectRgn(x, y, x + w + 1, y + h + 1, rad * 2, rad * 2);
        let left = if side > 0 { x + w / 2 } else { x };
        let half = win::CreateRectRgn(left, y, left + w - w / 2, y + h);
        win::CombineRgn(rgn, rgn, half, 2);
        win::DeleteObject(half);
        if win::SetWindowRgn(hwnd, rgn, 1) == 0 {
            win::DeleteObject(rgn);
        }
    }
    #[cfg(not(windows))]
    let _ = hwnd;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn state_from_page_and_frame() {
        let s = parse_state(r#"{"m":[1,1,0,"Ролик",5,4,""],"f":""}"#).unwrap();
        assert_eq!(s, Seen { paused: true, ended: false, title: "Ролик".into(), frame: false });
        let f = parse_state(r#"{"m":[0],"f":"m|0|1|7|4"}"#).unwrap();
        assert!(!f.paused && f.ended && f.frame);
        assert!(parse_state(r#"{"m":[0],"f":""}"#).is_none());
        assert!(parse_state("null").is_none());
    }

    #[test]
    fn big_numbers_from_page_are_floats() {
        let now = 1_798_200_000_000_i64;
        let t: Value = serde_json::from_str(r#"{"id":"a","title":"Чай","running":true,"endAt":1798200300000.0,"remainingMs":0,"timer":true}"#).unwrap();
        assert_eq!(timer_view(&t, now).unwrap().view["time"], "5:00");
        let p: Value = serde_json::from_str(r#"{"active":true,"phase":"work","running":true,"endAt":1798200060000.0}"#).unwrap();
        assert_eq!(pomo_view(&p, now).unwrap().view["extra"], "plus5");
    }

    #[test]
    fn probe() {
        assert_eq!(parse_probe(r#"{"m":[1],"f":""}"#), Some(false));
        assert_eq!(parse_probe(r#"{"m":[0],"f":"m|0|0|1|4"}"#), Some(true));
        assert_eq!(parse_probe(r#"{"m":[0],"f":"m|1|0|1|4"}"#), None);
    }

    #[test]
    fn downloads_show_done_only_if_watched() {
        let mut d = Downloads::default();
        let item = |s: &str| json!({ "id": "a", "state": s, "name": "f.zip" });
        d.set(vec![item("done")]);
        assert!(d.list.is_empty());
        d.set(vec![item("running")]);
        d.set(vec![item("done")]);
        assert_eq!(download_view(&d.list[0]).unwrap().entry.rank, queue::RANK_OPEN);
        d.dismiss("a");
        d.set(vec![item("done")]);
        assert!(d.list.is_empty());
    }

    #[test]
    fn agent_and_music_views() {
        let a = agent_view(&json!({ "req": "r", "tab": "main", "num": 1, "state": "Next", "step": 2 }), 0).unwrap();
        assert_eq!((a.entry.rank, a.view["play"].as_str()), (queue::RANK_ATTN, Some("renew")));
        let m = music_view(&json!({ "playing": true, "index": 2, "count": 12, "title": "Трек" }));
        assert_eq!(m.view["time"], "3/12");
    }

    #[test]
    fn island_shape() {
        assert_eq!(shape(0.0, PILL[2]), PILL);
        assert_eq!(shape(1.0, PILL_MAX_W), CARD);
    }
}
