// Версия: 2.0 (21.12) — будильники карточек (этап 5): расписание в notify.json, звонок тостом в режиме будильника с «Выкл.», звук по кругу
// ведёт оболочка (его можно заглушить с карточки), пропущенный во сне — тихий тост; мост ntAlarm*. Откат: notify.rs 1.1.
// Версия: 1.1 (21.12) — таймеры карточек и помодоро (этап 5): ntTimerSet / ntTimerCancel, записи «tm:…» переживают замену списка напоминаний,
// тост показывается и при открытом окне (страница сама в конце таймера не сигналит). Откат: notify.rs 1.0.
// Версия: 1.0 (20.12) — уведомления и фон Windows-клиента (PLAN_WINDOWS.md, этап 3). Аналог NotifyStore.kt + ReminderScheduler.kt + NotifyHelper.kt +
// NotifyReceiver.kt + GroupWatcher.kt из Android-оболочки, без Android:
//  - хранилище (notify.json в папке приложения): снимок напоминаний от страницы, «уже сработавшие», очередь действий (кнопки «Готово»/«Завтра» и клики),
//    слежение за общими задачами и уже увиденные задачи — всё, что должно пережить закрытие окна и перезапуск;
//  - планировщик в процессе (поток): в срок показывает тост Windows, как fireDue в Android (повторы repeatDays/repeatKind, «просрочено» с исходным временем);
//  - опрос облака раз в ~10 минут (общие задачи группы: список id → скачать и расшифровать новые → тост «Новая общая задача»);
//  - синхронный мост для страницы (window.LifeTrackerWinNotify, адреса /__bridge/nt*), из него native-shell.js собирает window.LTNotify.
// Страница и оболочка делятся показом так же, как в Android: пока окно на экране и в фокусе, напоминание показывает страница (карточка внутри приложения);
// окно скрыто (трей), свёрнуто или не в фокусе — тост показывает оболочка, а страница при следующем обращении получает «уже показано» (takeFired).
// Чистая логика (разбор, повторы, время, опрос, расшифровка, хранилище) проверяется `cargo test` без окна и сети.
// Не переносится на этом этапе: setAgentInboxWatch / agentInboxDone / agentInboxAck (ящик запросов агенту нужен основному устройству с вкладкой Claude — этап 6;
// в LTNotify на Windows этих методов нет, страница работает как со старой оболочкой), снятие уже показанного тоста по отметке «Готово» на странице (крейт тостов не умеет).

use std::collections::{BTreeMap, HashSet};
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce};
use chrono::{DateTime, Datelike, Days, Local, Months, TimeZone, Timelike};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};

use crate::net;
use crate::taskfiles::base64_decode;

pub const FILE_NAME: &str = "notify.json";
/// Идентификатор приложения для тостов (регистрируется в реестре, см. system::register_aumid).
pub const APP_ID: &str = "LifeTracker.App";
/// Запасной идентификатор (PowerShell): под ним тосты показываются и без записи в реестре, но с чужим именем.
pub const FALLBACK_APP_ID: &str = "{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe";

const FIRED_KEEP_MS: i64 = 60 * 24 * 60 * 60 * 1000;
const NATIVE_SEEN_MAX: usize = 3000;
const POLL_LOG_MAX: usize = 8;
/// «Просрочено»: к тексту дописывается исходное время (как LATE_MS в notifications.js).
const LATE_MS: i64 = 2 * 60 * 1000;
/// Как часто планировщик сам проверяет сроки, даже если его никто не будил (перевод часов, выход из сна).
const MAX_SLEEP_MS: i64 = 30_000;
const POLL_INTERVAL: Duration = Duration::from_secs(10 * 60);
/// Первый опрос после запуска: даём странице время прислать настройки слежения.
const FIRST_POLL_DELAY: Duration = Duration::from_secs(45);
const MAX_FETCH_PER_POLL: usize = 30;
const FIREBASE_LIMIT: usize = 4 * 1024 * 1024;

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

pub fn now_ms() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

// ------------------------------------------------------------------ время: повторы и подписи

fn local_from_ms(ms: i64) -> Option<DateTime<Local>> {
    Local.timestamp_millis_opt(ms).single()
}

/// Грубый шаг вида повтора (мс); None — вид неизвестен. Совпадает с itemcards.js (REPEAT_KINDS) и ReminderScheduler.kindStep.
pub fn kind_step(kind: &str) -> Option<i64> {
    match kind {
        "hour" => Some(3_600_000),
        "8h" => Some(28_800_000),
        "day" => Some(86_400_000),
        "week" => Some(604_800_000),
        "month" => Some(28 * 86_400_000),
        "year" => Some(365 * 86_400_000),
        _ => None,
    }
}

/// base + n календарных суток: время суток сохраняется при переводе часов (24 ч × n его сдвинули бы на час).
pub fn days_add(base: i64, n: i64) -> i64 {
    let plain = base + n * 86_400_000;
    let Some(dt) = local_from_ms(base) else { return plain };
    let moved = if n >= 0 { dt.checked_add_days(Days::new(n as u64)) } else { dt.checked_sub_days(Days::new(n.unsigned_abs())) };
    moved.map(|d| d.timestamp_millis()).unwrap_or(plain)
}

/// base + n календарных месяцев: 31 января + 1 месяц = конец февраля (как Calendar.add(MONTH) и addMonthsTs в itemcards.js).
pub fn months_add(base: i64, n: i64) -> i64 {
    let Some(dt) = local_from_ms(base) else { return base + n * 28 * 86_400_000 };
    let moved = if n >= 0 { dt.checked_add_months(Months::new(n as u32)) } else { dt.checked_sub_months(Months::new(n.unsigned_abs() as u32)) };
    moved.map(|d| d.timestamp_millis()).unwrap_or(base + n * 28 * 86_400_000)
}

/// Срок номер k от базы base для вида повтора kind.
pub fn kind_add(base: i64, kind: &str, k: i64) -> i64 {
    match kind {
        "day" => days_add(base, k),
        "week" => days_add(base, 7 * k),
        "month" => months_add(base, k),
        "year" => months_add(base, 12 * k),
        _ => base + k * kind_step(kind).unwrap_or(0),
    }
}

/// Наибольший k ≥ 0, при котором срок номер k не позже t; 0, если вид неизвестен.
pub fn kind_last_index(base: i64, kind: &str, t: i64) -> i64 {
    let Some(step) = kind_step(kind) else { return 0 };
    let mut k = ((t - base) / step).max(0);
    while kind_add(base, kind, k + 1) <= t {
        k += 1;
    }
    while k > 0 && kind_add(base, kind, k) > t {
        k -= 1;
    }
    k
}

/// Завтра в то же время суток, что было у base_at (как tomorrowSameTime в notifications.js и NotifyStore.kt).
pub fn tomorrow_same_time(base_at: i64, now: i64) -> i64 {
    let fallback = now + 86_400_000;
    let Some(base) = local_from_ms(if base_at > 0 { base_at } else { now }) else { return fallback };
    let Some(today) = local_from_ms(now) else { return fallback };
    let Some(next_day) = today.date_naive().succ_opt() else { return fallback };
    let Some(naive) = next_day.and_hms_opt(base.hour(), base.minute(), 0) else { return fallback };
    Local.from_local_datetime(&naive).earliest().map(|d| d.timestamp_millis()).unwrap_or(fallback)
}

const MONTHS_GEN: [&str; 12] = [
    "января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря",
];

/// «19 сентября, 15:30» (год дописывается, только если он не текущий) — как formatReminder в notifications.js.
pub fn format_when(at: i64) -> String {
    let Some(dt) = local_from_ms(at) else { return String::new() };
    let month = MONTHS_GEN[(dt.month0() as usize).min(11)];
    if dt.year() == Local::now().year() {
        format!("{} {}, {:02}:{:02}", dt.day(), month, dt.hour(), dt.minute())
    } else {
        format!("{} {} {}, {:02}:{:02}", dt.day(), month, dt.year(), dt.hour(), dt.minute())
    }
}

// ------------------------------------------------------------------ напоминания: разбор и «что пора показать»

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Reminder {
    pub id: String,
    pub at: i64,
    #[serde(default)]
    pub text: String,
    #[serde(default, rename = "repeatDays")]
    pub repeat_days: i64,
    #[serde(default, rename = "repeatKind")]
    pub repeat_kind: String,
}

fn num_i64(v: Option<&Value>) -> Option<i64> {
    v.and_then(|x| x.as_f64()).filter(|f| f.is_finite()).map(|f| f as i64)
}

/// Разбор снимка от страницы: [{id, at, text, repeatDays?, repeatKind?}]. None — не JSON-массив (список тогда не меняется).
/// Записи без id или со сроком ≤ 0 пропускаются, repeatDays ограничивается 0…365 — как NotifyStore.getReminders.
pub fn parse_reminders(json: &str) -> Option<Vec<Reminder>> {
    let v: Value = serde_json::from_str(json).ok()?;
    let arr = v.as_array()?;
    let mut out = Vec::with_capacity(arr.len());
    for o in arr {
        let id = o.get("id").and_then(|x| x.as_str()).unwrap_or("");
        let at = num_i64(o.get("at")).unwrap_or(0);
        if id.is_empty() || at <= 0 {
            continue;
        }
        out.push(Reminder {
            id: id.to_string(),
            at,
            text: o.get("text").and_then(|x| x.as_str()).unwrap_or("").to_string(),
            repeat_days: num_i64(o.get("repeatDays")).unwrap_or(0).clamp(0, 365),
            repeat_kind: o.get("repeatKind").and_then(|x| x.as_str()).unwrap_or("").to_string(),
        });
    }
    Some(out)
}

/// Наступившее напоминание: что отметить «сработавшим» и (для повторяющихся) на какой срок его сдвинуть.
#[derive(Clone, Debug, PartialEq)]
pub struct Due {
    pub reminder: Reminder,
    pub mark_at: i64,
    pub next_at: Option<i64>,
}

/// Порт ReminderScheduler.fireDue: какие напоминания наступили к моменту now. Повторяющиеся показываются одним уведомлением за все пропущенные сроки.
pub fn plan_due(reminders: &[Reminder], fired: &BTreeMap<String, i64>, now: i64) -> Vec<Due> {
    let mut list: Vec<&Reminder> = reminders.iter().filter(|r| r.at <= now && fired.get(&r.id).copied() != Some(r.at)).collect();
    list.sort_by_key(|r| r.at);
    list.into_iter()
        .map(|r| {
            if !r.repeat_kind.is_empty() && kind_step(&r.repeat_kind).is_some() {
                let k = kind_last_index(r.at, &r.repeat_kind, now);
                Due { reminder: r.clone(), mark_at: kind_add(r.at, &r.repeat_kind, k), next_at: Some(kind_add(r.at, &r.repeat_kind, k + 1)) }
            } else if r.repeat_days > 0 {
                let days = r.repeat_days;
                let mut k = ((now - r.at) / (days * 86_400_000)).max(0);
                while days_add(r.at, (k + 1) * days) <= now {
                    k += 1;
                }
                while k > 0 && days_add(r.at, k * days) > now {
                    k -= 1;
                }
                Due { reminder: r.clone(), mark_at: days_add(r.at, k * days), next_at: Some(days_add(r.at, (k + 1) * days)) }
            } else {
                Due { reminder: r.clone(), mark_at: r.at, next_at: None }
            }
        })
        .collect()
}

/// Заголовок «Напоминание», текст задачи; просроченное (> 2 минут) — с исходным временем (как NotifyHelper.postReminder).
pub fn reminder_texts(r: &Reminder, now: i64) -> (String, String) {
    let text = if r.text.trim().is_empty() {
        if r.id.starts_with("card:") { "Карточка без названия".to_string() } else { "Задача без названия".to_string() }
    } else {
        r.text.clone()
    };
    let body = if now - r.at > LATE_MS { format!("{}\n({})", text, format_when(r.at)) } else { text };
    let title = if r.id.starts_with("tm:pomo") {
        "Помодоро"
    } else if r.id.starts_with("tm:") {
        "Таймер"
    } else {
        "Напоминание"
    };
    (title.to_string(), body)
}

// ------------------------------------------------------------------ будильники карточек

/// Неотвеченный звонок замолкает сам (как NOTIFY_TIMEOUT_MS в CardAlarms.kt).
const ALARM_GIVE_UP_MS: i64 = 10 * 60 * 1000;

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Alarm {
    title: String,
    hour: i64,
    minute: i64,
    /// минут между повторами, 0 — без повторов
    every: i64,
    /// повторов после первого звонка
    times: i64,
    #[serde(rename = "firstAt")]
    first_at: i64,
    /// номер следующего звонка; больше times — всё отзвонило, запись живёт, пока не заглушат
    k: i64,
    /// с какого момента звонит (0 — молчит); после перезапуска звонок не продолжается
    #[serde(skip)]
    ringing: i64,
}

impl Alarm {
    fn ring_at(&self, n: i64) -> i64 {
        self.first_at + n * self.every * 60_000
    }
}

pub struct AlarmEvent {
    id: String,
    title: String,
    text: String,
    first_at: i64,
    missed: bool,
}

/// Ближайшие `hour:minute` по местному времени строго позже now.
fn next_occurrence(hour: u32, minute: u32, now: i64) -> Option<i64> {
    let day = local_from_ms(now)?.date_naive();
    (0..3u64)
        .filter_map(|d| day.checked_add_days(Days::new(d))?.and_hms_opt(hour, minute, 0)?.and_local_timezone(Local).earliest())
        .map(|t| t.timestamp_millis())
        .find(|&t| t > now)
}

/// Наступившие звонки и истёкшие по времени. Опоздавший больше чем на LATE_MS (сон, программа не работала) не звонит,
/// а считается пропущенным; повторы переносятся на следующий срок. true — список изменился.
fn alarm_tick(alarms: &mut BTreeMap<String, Alarm>, now: i64) -> (Vec<AlarmEvent>, bool) {
    let mut events = Vec::new();
    let mut changed = false;
    for (id, a) in alarms.iter_mut() {
        if a.ringing > 0 && now - a.ringing >= ALARM_GIVE_UP_MS {
            a.ringing = 0;
            changed = true;
        }
        if a.k > a.times || a.ring_at(a.k) > now {
            continue;
        }
        let mut n = a.k;
        while n < a.times && a.ring_at(n + 1) <= now {
            n += 1;
        }
        let missed = now - a.ring_at(n) > LATE_MS;
        let text = if missed {
            let at = local_from_ms(a.ring_at(n)).map(|t| format!("{:02}:{:02}", t.hour(), t.minute())).unwrap_or_default();
            format!("Пропущен будильник в {at}")
        } else {
            a.ringing = now;
            let repeat = if n > 0 { format!(" · повтор {n} из {}", a.times) } else { String::new() };
            format!("Будильник {:02}:{:02}{repeat}", a.hour, a.minute)
        };
        a.k = n + 1;
        changed = true;
        let title = if a.title.trim().is_empty() { "Будильник".to_string() } else { a.title.clone() };
        events.push(AlarmEvent { id: id.clone(), title, text, first_at: a.first_at, missed });
    }
    let before = alarms.len();
    alarms.retain(|_, a| a.k <= a.times || a.ringing > 0);
    changed |= alarms.len() != before;
    (events, changed)
}

/// Звук будильника по кругу. Свой, а не из тоста: показанный тост крейт убрать не умеет, а звонок должен гаситься с карточки.
#[cfg(windows)]
fn ring_sound(on: bool) {
    #[link(name = "winmm")]
    extern "system" {
        fn PlaySoundW(name: *const u16, module: *const u8, flags: u32) -> i32;
    }
    const ASYNC_LOOP: u32 = 0x0001 | 0x0008; // SND_ASYNC | SND_LOOP
    let wide = |s: String| s.encode_utf16().chain(Some(0)).collect::<Vec<u16>>();
    // SAFETY: строки заканчиваются нулём и при SND_ASYNC с именем файла или псевдонимом копируются системой
    unsafe {
        if !on {
            PlaySoundW(std::ptr::null(), std::ptr::null(), 0);
            return;
        }
        let root = std::env::var("SystemRoot").unwrap_or_else(|_| "C:\\Windows".to_string());
        let file = wide(format!("{root}\\Media\\Alarm01.wav"));
        // SND_FILENAME | SND_NODEFAULT; нет файла — системный звук по псевдониму (SND_ALIAS)
        if PlaySoundW(file.as_ptr(), std::ptr::null(), ASYNC_LOOP | 0x0002_0000 | 0x0002) == 0 {
            PlaySoundW(wide("SystemExclamation".to_string()).as_ptr(), std::ptr::null(), ASYNC_LOOP | 0x0001_0000);
        }
    }
}

#[cfg(not(windows))]
fn ring_sound(_on: bool) {}

/// Тост будильника. `ring` — режим будильника с кнопкой «Выкл.», иначе тихий «пропущен».
/// `cb(true)` — нажата «Выкл.», `cb(false)` — клик по тосту или (у звонящего) пользователь его закрыл.
#[cfg(windows)]
fn show_alarm_toast(app_id: &str, title: &str, body: &str, ring: bool, cb: Arc<dyn Fn(bool) + Send + Sync>) -> bool {
    use tauri_winrt_notification::{Duration as ToastDuration, Scenario, Toast, ToastDismissalReason};
    let click = Arc::clone(&cb);
    let mut toast = Toast::new(app_id).title(title).text1(body).duration(ToastDuration::Long).sound(None);
    if ring {
        toast = toast.scenario(Scenario::Alarm).add_button("Выкл.", "off").on_dismissed(move |reason| {
            if reason == Some(ToastDismissalReason::UserCanceled) {
                cb(false);
            }
            Ok(())
        });
    }
    toast
        .on_activated(move |action| {
            click(action.as_deref() == Some("off"));
            Ok(())
        })
        .show()
        .is_ok()
}

#[cfg(not(windows))]
fn show_alarm_toast(_app_id: &str, _title: &str, _body: &str, _ring: bool, _cb: Arc<dyn Fn(bool) + Send + Sync>) -> bool {
    false
}

// ------------------------------------------------------------------ хранилище

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
struct Action {
    #[serde(rename = "taskId")]
    task_id: String,
    action: String,
    kind: String,
    at: i64,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
struct State {
    reminders: Vec<Reminder>,
    alarms: BTreeMap<String, Alarm>,
    fired: BTreeMap<String, i64>,
    #[serde(rename = "firedExport")]
    fired_export: BTreeMap<String, i64>,
    actions: Vec<Action>,
    watch: Option<Value>,
    #[serde(rename = "nativeSeenGroup")]
    native_seen_group: String,
    #[serde(rename = "nativeSeen")]
    native_seen: Vec<String>,
    #[serde(rename = "seenExport")]
    seen_export: Vec<String>,
    #[serde(rename = "pollLog")]
    poll_log: Vec<String>,
}

/// Хранилище нативных уведомлений: один файл, один замок (методы зовутся из моста, планировщика и потока опроса).
pub struct NotifyStore {
    path: PathBuf,
    state: Mutex<State>,
}

impl NotifyStore {
    pub fn load(path: PathBuf) -> Self {
        let state = fs::read_to_string(&path).ok().and_then(|s| serde_json::from_str::<State>(&s).ok()).unwrap_or_default();
        NotifyStore { path, state: Mutex::new(state) }
    }

    fn save(&self, st: &State) {
        let Ok(text) = serde_json::to_string(st) else { return };
        if let Some(dir) = self.path.parent() {
            let _ = fs::create_dir_all(dir);
        }
        let tmp = self.path.with_extension("json.tmp");
        if fs::write(&tmp, text).is_ok() && fs::rename(&tmp, &self.path).is_err() {
            let _ = fs::remove_file(&self.path);
            let _ = fs::rename(&tmp, &self.path);
        }
    }

    fn update<R>(&self, f: impl FnOnce(&mut State) -> R) -> R {
        let mut st = lock(&self.state);
        let r = f(&mut st);
        self.save(&st);
        r
    }

    pub fn snapshot(&self) -> (Vec<Reminder>, BTreeMap<String, i64>) {
        let st = lock(&self.state);
        (st.reminders.clone(), st.fired.clone())
    }

    /// Полная замена списка (страница присылает актуальный снимок). Некорректный JSON список не меняет.
    pub fn set_reminders_json(&self, json: &str) -> bool {
        match parse_reminders(json) {
            Some(list) => {
                self.update(|st| {
                    // таймеры («tm:…») заводятся отдельно, снимок напоминаний их не трогает
                    st.reminders.retain(|r| r.id.starts_with("tm:"));
                    st.reminders.extend(list);
                });
                true
            }
            None => false,
        }
    }

    pub fn add_reminder(&self, r: Reminder) {
        self.update(|st| {
            st.reminders.retain(|x| x.id != r.id);
            st.reminders.push(r);
        });
    }

    pub fn remove_reminder(&self, id: &str) {
        self.update(|st| st.reminders.retain(|x| x.id != id));
    }

    /// Меняет срок напоминания (кнопка «Завтра», сдвиг повтора). false, если такого напоминания в снимке нет.
    pub fn update_reminder_at(&self, id: &str, at: i64) -> bool {
        self.update(|st| {
            let mut found = false;
            for r in st.reminders.iter_mut().filter(|r| r.id == id) {
                r.at = at;
                found = true;
            }
            found
        })
    }

    /// Ближайший срок среди ещё не сработавших напоминаний.
    pub fn next_due(&self) -> Option<i64> {
        let st = lock(&self.state);
        let reminders = st.reminders.iter().filter(|r| st.fired.get(&r.id).copied() != Some(r.at)).map(|r| r.at);
        let rings = st.alarms.values().filter(|a| a.k <= a.times).map(|a| a.ring_at(a.k));
        let stops = st.alarms.values().filter(|a| a.ringing > 0).map(|a| a.ringing + ALARM_GIVE_UP_MS);
        reminders.chain(rings).chain(stops).min()
    }

    /// Заводит будильник на ближайшее такое время; тот же id — заново. Момент первого звонка или 0 (неверные данные).
    pub fn alarm_set(&self, id: &str, title: &str, hour: i64, minute: i64, every: i64, times: i64, now: i64) -> i64 {
        let id_ok = (4..=32).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_alphanumeric());
        if !id_ok || !(0..24).contains(&hour) || !(0..60).contains(&minute) || ![0, 5, 15, 30].contains(&every) {
            return 0;
        }
        let Some(first_at) = next_occurrence(hour as u32, minute as u32, now) else { return 0 };
        let times = if every == 0 { 0 } else { times.clamp(1, 4) };
        let a = Alarm { title: title.chars().take(200).collect(), hour, minute, every, times, first_at, k: 0, ringing: 0 };
        self.update(|st| st.alarms.insert(id.to_string(), a));
        first_at
    }

    /// Гасит идущий звонок; повторы остаются. После последнего звонка будильника больше нет.
    pub fn alarm_silence(&self, id: &str) {
        self.update(|st| {
            let done = st.alarms.get_mut(id).is_some_and(|a| {
                a.ringing = 0;
                a.k > a.times
            });
            if done {
                st.alarms.remove(id);
            }
        });
    }

    /// Выключает совсем. `first_at` — только если это всё ещё тот же заведённый будильник (кнопка на старом тосте).
    pub fn alarm_cancel(&self, id: &str, first_at: Option<i64>) {
        self.update(|st| {
            if st.alarms.get(id).is_some_and(|a| first_at.is_none_or(|f| f == a.first_at)) {
                st.alarms.remove(id);
            }
        });
    }

    /// Список в том же виде, что CardAlarms.listJson в Android.
    pub fn alarms_json(&self, now: i64) -> String {
        let st = lock(&self.state);
        let list: Vec<Value> = st
            .alarms
            .iter()
            .map(|(id, a)| {
                json!({ "id": id, "title": a.title, "hour": a.hour, "minute": a.minute, "every": a.every, "times": a.times,
                    "k": a.k.min(a.times), "firstAt": a.first_at, "nextAt": a.ring_at(a.k.min(a.times)), "now": now })
            })
            .collect();
        Value::Array(list).to_string()
    }

    /// Отмечает срабатывание. export = true: тост реально показан — страница получит запись (take_fired_json) и не покажет карточку второй раз.
    /// export = false: показ оставлен странице — оболочка лишь не повторяет срабатывание.
    pub fn mark_fired(&self, id: &str, at: i64, export: bool) {
        let now = now_ms();
        self.update(|st| {
            st.fired.insert(id.to_string(), at);
            // старые записи чистим, но только что добавленную оставляем: иначе давно просроченное напоминание срабатывало бы по кругу
            st.fired.retain(|k, v| k == id || *v >= now - FIRED_KEEP_MS);
            if export {
                st.fired_export.insert(id.to_string(), at);
            }
        });
    }

    /// Забирает и очищает {id: at} показанных оболочкой напоминаний (JSON-объект).
    pub fn take_fired_json(&self) -> String {
        let mut st = lock(&self.state);
        let out = serde_json::to_string(&st.fired_export).unwrap_or_else(|_| "{}".to_string());
        if !st.fired_export.is_empty() {
            st.fired_export.clear();
            self.save(&st);
        }
        out
    }

    /// Очередь действий для страницы (данные задач меняет только она): "done" / "tomorrow" (кнопки) или "" (клик по уведомлению); at — новый срок для "tomorrow".
    pub fn add_action(&self, task_id: &str, action: &str, kind: &str, at: i64) {
        self.update(|st| st.actions.push(Action { task_id: task_id.to_string(), action: action.to_string(), kind: kind.to_string(), at }));
    }

    pub fn take_actions_json(&self) -> String {
        let mut st = lock(&self.state);
        let out = serde_json::to_string(&st.actions).unwrap_or_else(|_| "[]".to_string());
        if !st.actions.is_empty() {
            st.actions.clear();
            self.save(&st);
        }
        out
    }

    pub fn watch(&self) -> Option<Value> {
        lock(&self.state).watch.clone()
    }

    /// Пустая строка выключает слежение; не-JSON — отказ (false).
    pub fn set_watch_json(&self, json: &str) -> bool {
        if json.trim().is_empty() {
            self.update(|st| st.watch = None);
            return true;
        }
        match serde_json::from_str::<Value>(json) {
            Ok(v @ Value::Object(_)) => {
                self.update(|st| st.watch = Some(v));
                true
            }
            _ => false,
        }
    }

    /// Id общих задач, о которых оболочка уже знает. Привязан к группе: другая группа — другой список.
    pub fn native_seen(&self, group_id: &str) -> Vec<String> {
        let st = lock(&self.state);
        if st.native_seen_group == group_id { st.native_seen.clone() } else { Vec::new() }
    }

    /// Запоминает id как увиденные. notified = true: оболочка показала про них тост, страница получит их (take_seen_json) и сама не повторит.
    pub fn add_native_seen(&self, group_id: &str, ids: &[String], notified: bool) {
        if ids.is_empty() {
            return;
        }
        self.update(|st| {
            if st.native_seen_group != group_id {
                st.native_seen_group = group_id.to_string();
                st.native_seen.clear();
            }
            for id in ids {
                if !st.native_seen.contains(id) {
                    st.native_seen.push(id.clone());
                }
            }
            if st.native_seen.len() > NATIVE_SEEN_MAX {
                let cut = st.native_seen.len() - NATIVE_SEEN_MAX;
                st.native_seen.drain(0..cut);
            }
            if notified {
                for id in ids {
                    st.seen_export.push(id.clone());
                }
            }
        });
    }

    pub fn take_seen_json(&self) -> String {
        let mut st = lock(&self.state);
        let out = serde_json::to_string(&st.seen_export).unwrap_or_else(|_| "[]".to_string());
        if !st.seen_export.is_empty() {
            st.seen_export.clear();
            self.save(&st);
        }
        out
    }

    /// Журнал опроса для страницы диагностики (последние записи сверху).
    pub fn log_poll(&self, text: &str) {
        let stamp = Local::now().format("%d.%m %H:%M:%S").to_string();
        self.update(|st| {
            st.poll_log.insert(0, format!("{stamp} {text}"));
            st.poll_log.truncate(POLL_LOG_MAX);
        });
    }

    /// (число напоминаний, ближайший срок или 0, идёт ли слежение, журнал опроса)
    fn state_info(&self) -> (usize, i64, bool, Vec<String>) {
        let st = lock(&self.state);
        let next = st.reminders.iter().filter(|r| st.fired.get(&r.id).copied() != Some(r.at)).map(|r| r.at).min().unwrap_or(0);
        (st.reminders.len(), next, st.watch.is_some(), st.poll_log.clone())
    }
}

// ------------------------------------------------------------------ опрос общих задач группы (порт GroupWatcher.poll)

pub struct Fresh {
    pub id: String,
    pub who: String,
    pub text: String,
}

#[derive(Default)]
pub struct PollOutcome {
    pub group_id: String,
    pub fresh: Vec<Fresh>,
    /// Задачи, о которых уведомлять не надо (удалены, свои, выполнены, нечитаемы): помечаются увиденными без тоста.
    pub settled: Vec<String>,
    pub failed: usize,
    /// Строка для журнала, если новых задач нет.
    pub note: String,
}

/// Процентное кодирование сегмента пути (как Uri.encode: оставляем только безопасные символы).
pub fn pct_encode(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for b in s.bytes() {
        if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~') {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{:02X}", b));
        }
    }
    out
}

/// Запись общей задачи: base64(IV 12 байт + шифротекст + тег), ключ AES-256-GCM = SHA-256(groupId) — как syncengine_groupcrypto.js.
pub fn decrypt_group_record(group_id: &str, payload: &str) -> Result<Value, String> {
    let raw = base64_decode(payload).ok_or("не base64")?;
    if raw.len() < 12 + 16 {
        return Err("слишком короткая запись".to_string());
    }
    let key = Sha256::digest(group_id.as_bytes());
    let cipher = Aes256Gcm::new_from_slice(&key).map_err(|e| format!("{e}"))?;
    let plain = cipher.decrypt(Nonce::from_slice(&raw[..12]), &raw[12..]).map_err(|_| "не расшифровалось".to_string())?;
    serde_json::from_slice::<Value>(&plain).map_err(|e| format!("{e}"))
}

fn snippet(text: &str, max: usize) -> String {
    let t = text.split_whitespace().collect::<Vec<_>>().join(" ");
    if t.chars().count() > max {
        let cut: String = t.chars().take(max).collect();
        format!("{cut}…")
    } else {
        t
    }
}

/// Тексты тоста о новых общих задачах: одна — «Новая общая задача» и «Автор: текст»; несколько — счётчик и первые три.
pub fn group_texts(fresh: &[Fresh]) -> (String, String) {
    if fresh.len() == 1 {
        ("Новая общая задача".to_string(), format!("{}: {}", fresh[0].who, snippet(&fresh[0].text, 120)))
    } else {
        let mut body = fresh.iter().take(3).map(|f| format!("• {}", snippet(&f.text, 50))).collect::<Vec<_>>().join("\n");
        if fresh.len() > 3 {
            body.push_str("\n…");
        }
        (format!("Новых общих задач: {}", fresh.len()), body)
    }
}

/// Один проход опроса без побочных эффектов: `get` отдаёт тело ответа по адресу (в тестах подменяется). Ошибки сети и разбора — Err (идут в журнал).
pub fn poll_group(native_seen: &[String], watch: &Value, get: &dyn Fn(&str) -> Result<String, String>) -> Result<PollOutcome, String> {
    let s = |k: &str| watch.get(k).and_then(|v| v.as_str()).unwrap_or("").to_string();
    let group_id = s("groupId");
    let db = s("db").trim_end_matches('/').to_string();
    let me = s("deviceId");
    if group_id.is_empty() || db.is_empty() {
        return Err("в настройках нет группы или адреса базы".to_string());
    }
    let mut seen: HashSet<String> = HashSet::new();
    if let Some(arr) = watch.get("seenIds").and_then(|v| v.as_array()) {
        for v in arr {
            if let Some(id) = v.as_str() {
                seen.insert(id.to_string());
            }
        }
    }
    for id in native_seen {
        seen.insert(id.clone());
    }
    let names = watch.get("names").and_then(|v| v.as_object());

    let mut out = PollOutcome { group_id: group_id.clone(), ..Default::default() };
    let base = format!("{}/groups/{}/tasks", db, pct_encode(&group_id));
    let shallow_text = get(&format!("{base}.json?shallow=true")).map_err(|e| format!("ошибка: {e}"))?;
    let shallow_text = shallow_text.trim();
    if shallow_text.is_empty() || shallow_text == "null" {
        out.note = "задач в группе нет".to_string();
        return Ok(out);
    }
    let shallow: Value = serde_json::from_str(shallow_text).map_err(|e| format!("ошибка: {e}"))?;
    let Some(obj) = shallow.as_object() else { return Err("ошибка: неожиданный ответ базы".to_string()) };
    let unseen: Vec<&String> = obj.keys().filter(|k| !seen.contains(*k)).collect();
    if unseen.is_empty() {
        out.note = format!("новых нет (задач в группе: {})", obj.len());
        return Ok(out);
    }
    for id in unseen.into_iter().take(MAX_FETCH_PER_POLL) {
        let rec_text = match get(&format!("{}/{}.json", base, pct_encode(id))) {
            Ok(t) => t,
            Err(_) => {
                out.failed += 1;
                continue;
            }
        };
        let rec_text = rec_text.trim();
        let payload = if rec_text.is_empty() || rec_text == "null" {
            String::new()
        } else {
            match serde_json::from_str::<Value>(rec_text) {
                Ok(v) => v.get("c").and_then(|c| c.as_str()).unwrap_or("").to_string(),
                Err(_) => {
                    out.failed += 1;
                    continue;
                }
            }
        };
        if payload.is_empty() {
            out.settled.push(id.clone()); // удалена (запись без содержимого)
            continue;
        }
        let Ok(data) = decrypt_group_record(&group_id, &payload) else {
            out.settled.push(id.clone()); // нечитаемая запись: страница её тоже пропускает
            continue;
        };
        let created_by = data.get("createdBy").and_then(|v| v.as_str()).unwrap_or("");
        let checked = data.get("checked").and_then(|v| v.as_bool()).unwrap_or(false);
        if created_by.is_empty() || created_by == me || checked {
            out.settled.push(id.clone());
            continue;
        }
        let text = data.get("text").and_then(|v| v.as_str()).unwrap_or("");
        if text.trim().is_empty() {
            continue; // пустая заготовка: ждём текста, увиденной не помечаем
        }
        let who = names.and_then(|n| n.get(created_by)).and_then(|v| v.as_str()).filter(|n| !n.is_empty()).unwrap_or("Участник");
        out.fresh.push(Fresh { id: id.clone(), who: who.to_string(), text: text.to_string() });
    }
    out.note = format!(
        "новых: {}, учтено без уведомления: {}{}",
        out.fresh.len(),
        out.settled.len(),
        if out.failed > 0 { format!(", не скачано: {}", out.failed) } else { String::new() }
    );
    Ok(out)
}

// ------------------------------------------------------------------ тосты Windows

/// Показывает тост. `buttons` — (подпись, строка действия); `on_activated` получает строку нажатой кнопки или None/пустую при клике по самому тосту.
/// Вызывается из потока крейта, поэтому замыкание Send + Sync. true — тост передан системе.
#[cfg(windows)]
fn show_toast(app_id: &str, title: &str, body: &str, buttons: &[(String, String)], on_activated: Arc<dyn Fn(Option<String>) + Send + Sync>) -> bool {
    use tauri_winrt_notification::{Duration as ToastDuration, Sound, Toast};
    let mut lines = body.splitn(2, '\n');
    let first = lines.next().unwrap_or("");
    let rest = lines.next().unwrap_or("");
    let mut toast = Toast::new(app_id).title(title).text1(first);
    if !rest.is_empty() {
        toast = toast.text2(rest);
    }
    toast = toast.duration(ToastDuration::Long).sound(Some(Sound::Reminder));
    for (label, action) in buttons {
        toast = toast.add_button(label, action);
    }
    toast
        .on_activated(move |action| {
            on_activated(action);
            Ok(())
        })
        .show()
        .is_ok()
}

#[cfg(not(windows))]
fn show_toast(_app_id: &str, _title: &str, _body: &str, _buttons: &[(String, String)], _on_activated: Arc<dyn Fn(Option<String>) + Send + Sync>) -> bool {
    false
}

// ------------------------------------------------------------------ служба уведомлений

/// Что оболочка просит сделать окну (исполняет main.rs в главном потоке).
#[derive(Debug, PartialEq, Clone, Copy)]
pub enum Outbound {
    /// Сообщить странице, что есть действия оболочки (window.__ltOnNativeAction).
    WakePage,
    /// Показать окно (клик по тосту, пока окно было в трее).
    ShowWindow,
    /// Оболочка сама изменила будильники: странице обновить надписи на карточках.
    AlarmsChanged,
}

pub struct Notifier {
    store: NotifyStore,
    app_id: String,
    /// Окно на экране и в фокусе: напоминания и опрос оставляем странице.
    foreground: AtomicBool,
    kick: (Mutex<bool>, Condvar),
    poll_force: AtomicBool,
    sound_on: AtomicBool,
    outbound: Box<dyn Fn(Outbound) + Send + Sync>,
}

impl Notifier {
    pub fn new(path: PathBuf, app_id: &str, foreground: bool, outbound: Box<dyn Fn(Outbound) + Send + Sync>) -> Arc<Notifier> {
        Arc::new(Notifier {
            store: NotifyStore::load(path),
            app_id: app_id.to_string(),
            foreground: AtomicBool::new(foreground),
            kick: (Mutex::new(false), Condvar::new()),
            poll_force: AtomicBool::new(false),
            sound_on: AtomicBool::new(false),
            outbound,
        })
    }

    /// Запускает планировщик напоминаний и опрос облака (фоновые потоки на всё время работы процесса).
    pub fn start(self: &Arc<Self>) {
        let a = Arc::clone(self);
        let _ = std::thread::Builder::new().name("notify-scheduler".to_string()).spawn(move || a.scheduler_loop());
        let b = Arc::clone(self);
        let _ = std::thread::Builder::new().name("notify-poll".to_string()).spawn(move || b.poll_loop());
    }

    pub fn set_foreground(&self, on: bool) {
        self.foreground.store(on, Ordering::SeqCst);
    }

    fn wake_scheduler(&self) {
        let (m, cv) = &self.kick;
        *lock(m) = true;
        cv.notify_all();
    }

    fn scheduler_loop(self: Arc<Self>) {
        loop {
            self.fire_alarms();
            self.fire_due();
            let now = now_ms();
            let wait_ms = match self.store.next_due() {
                Some(at) => (at - now).clamp(500, MAX_SLEEP_MS),
                None => MAX_SLEEP_MS,
            };
            let (m, cv) = &self.kick;
            let mut dirty = lock(m);
            if !*dirty {
                let (guard, _) = cv.wait_timeout(dirty, Duration::from_millis(wait_ms as u64)).unwrap_or_else(|e| e.into_inner());
                dirty = guard;
            }
            *dirty = false;
        }
    }

    /// Звонки показываются всегда, и при открытом окне тоже.
    fn fire_alarms(self: &Arc<Self>) {
        let (events, changed) = {
            let mut st = lock(&self.store.state);
            let out = alarm_tick(&mut st.alarms, now_ms());
            if out.1 {
                self.store.save(&st);
            }
            out
        };
        self.sync_sound();
        for e in events {
            let me = Arc::clone(self);
            let (id, first_at, ring) = (e.id, e.first_at, !e.missed);
            let cb: Arc<dyn Fn(bool) + Send + Sync> = Arc::new(move |off| {
                if !ring {
                    (me.outbound)(Outbound::ShowWindow);
                    return;
                }
                if off {
                    me.store.alarm_cancel(&id, Some(first_at));
                } else {
                    me.store.alarm_silence(&id);
                }
                me.sync_sound();
                (me.outbound)(Outbound::AlarmsChanged);
            });
            show_alarm_toast(&self.app_id, &e.title, &e.text, ring, cb);
        }
        if changed {
            (self.outbound)(Outbound::AlarmsChanged);
        }
    }

    /// Звук идёт, пока звонит хоть один будильник. Под замком хранилища, чтобы потоки не перебивали друг друга.
    fn sync_sound(&self) {
        let st = lock(&self.store.state);
        let on = st.alarms.values().any(|a| a.ringing > 0);
        if self.sound_on.swap(on, Ordering::SeqCst) != on {
            ring_sound(on);
        }
    }

    /// Порт ReminderScheduler.fireDue: показывает все наступившие напоминания.
    fn fire_due(self: &Arc<Self>) {
        let now = now_ms();
        let (reminders, fired) = self.store.snapshot();
        let due = plan_due(&reminders, &fired, now);
        if due.is_empty() {
            return;
        }
        let can_show = !self.foreground.load(Ordering::SeqCst);
        for d in due {
            let timer = d.reminder.id.starts_with("tm:");
            let shown = (can_show || timer) && self.post_reminder(&d.reminder, now);
            // таймерам нет записи в «уже показано»: страница их не разбирает
            self.store.mark_fired(&d.reminder.id, d.mark_at, shown && !timer);
            if timer {
                self.store.remove_reminder(&d.reminder.id);
            }
            if let Some(next) = d.next_at {
                self.store.update_reminder_at(&d.reminder.id, next);
            }
        }
    }

    fn post_reminder(self: &Arc<Self>, r: &Reminder, now: i64) -> bool {
        let (title, body) = reminder_texts(r, now);
        // «✓ Готово» и «Завтра» — только у задач; у карточек (id «card:<id>») их нет: клик ведёт к карточке в сетке
        let buttons: Vec<(String, String)> =
            if r.id.starts_with("card:") || r.id.starts_with("tm:") { Vec::new() } else { vec![("✓ Готово".to_string(), "done".to_string()), ("Завтра".to_string(), "tomorrow".to_string())] };
        let me = Arc::clone(self);
        let (id, at) = (r.id.clone(), r.at);
        let cb: Arc<dyn Fn(Option<String>) + Send + Sync> = Arc::new(move |arg| me.on_reminder_activated(&id, at, arg.as_deref().unwrap_or("")));
        show_toast(&self.app_id, &title, &body, &buttons, cb)
    }

    /// Кнопка «Готово»/«Завтра» или клик по тосту (порт NotifyReceiver.handleButton).
    fn on_reminder_activated(&self, id: &str, original_at: i64, arg: &str) {
        if id.starts_with("tm:") {
            (self.outbound)(Outbound::ShowWindow);
            return;
        }
        match arg {
            "done" => {
                self.store.remove_reminder(id);
                self.store.add_action(id, "done", "", 0);
                self.wake_scheduler();
                (self.outbound)(Outbound::WakePage);
            }
            "tomorrow" => {
                let new_at = tomorrow_same_time(original_at, now_ms());
                self.store.update_reminder_at(id, new_at);
                self.store.add_action(id, "tomorrow", "", new_at);
                self.wake_scheduler();
                (self.outbound)(Outbound::WakePage);
            }
            _ => {
                // клик по самому тосту: открыть приложение и показать задачу
                self.store.add_action(id, "", "", 0);
                (self.outbound)(Outbound::ShowWindow);
                (self.outbound)(Outbound::WakePage);
            }
        }
    }

    /// Тост о новой общей задаче (одна — по её id, несколько — общий). Клик открывает приложение на первой из них.
    pub fn post_group_task(self: &Arc<Self>, title: &str, body: &str, task_id: &str) -> bool {
        let me = Arc::clone(self);
        let id = task_id.to_string();
        let cb: Arc<dyn Fn(Option<String>) + Send + Sync> = Arc::new(move |_arg| {
            me.store.add_action(&id, "", "group-task-new", 0);
            (me.outbound)(Outbound::ShowWindow);
            (me.outbound)(Outbound::WakePage);
        });
        show_toast(&self.app_id, title, body, &[], cb)
    }

    fn poll_loop(self: Arc<Self>) {
        let mut next_at = Instant::now() + FIRST_POLL_DELAY;
        loop {
            std::thread::sleep(Duration::from_secs(2));
            let forced = self.poll_force.swap(false, Ordering::SeqCst);
            if forced || Instant::now() >= next_at {
                self.poll(forced);
                next_at = Instant::now() + POLL_INTERVAL;
            }
        }
    }

    /// Один проход опроса. force = true (кнопка в диагностике) — не пропускать, даже если окно открыто.
    pub fn poll(self: &Arc<Self>, force: bool) {
        let Some(watch) = self.store.watch() else {
            self.store.log_poll("нет настроек группы — пропуск");
            return;
        };
        if self.foreground.load(Ordering::SeqCst) && !force {
            self.store.log_poll("приложение открыто — пропуск");
            return;
        }
        let group_id = watch.get("groupId").and_then(|v| v.as_str()).unwrap_or("").to_string();
        let native_seen = self.store.native_seen(&group_id);
        let fetch = |url: &str| net::fetch_text(url, FIREBASE_LIMIT, "application/json");
        match poll_group(&native_seen, &watch, &fetch) {
            Err(e) => self.store.log_poll(&e),
            Ok(out) => {
                if !out.settled.is_empty() {
                    self.store.add_native_seen(&out.group_id, &out.settled, false);
                }
                if !out.fresh.is_empty() {
                    let (title, body) = group_texts(&out.fresh);
                    if self.post_group_task(&title, &body, &out.fresh[0].id) {
                        let ids: Vec<String> = out.fresh.iter().map(|f| f.id.clone()).collect();
                        self.store.add_native_seen(&out.group_id, &ids, true);
                    }
                }
                self.store.log_poll(&out.note);
            }
        }
    }

    // -------------------------------------------------------------- синхронный мост для страницы

    pub fn is_sync_method(m: &str) -> bool {
        matches!(
            m,
            "ntSetReminders"
                | "ntGetState"
                | "ntTakeFired"
                | "ntTakeActions"
                | "ntCancel"
                | "ntTimerSet"
                | "ntTimerCancel"
                | "ntAlarmSet"
                | "ntAlarmSilence"
                | "ntAlarmCancel"
                | "ntAlarmList"
                | "ntPostGroup"
                | "ntSetGroupWatch"
                | "ntTakeGroupSeen"
                | "ntOpenSettings"
                | "ntTest"
                | "ntPollNow"
                | "ntBackground"
        )
    }

    /// Исполняет вызов nt* от страницы. Значения повторяют Android-мост: JSON-ответы возвращаются СТРОКОЙ, которую страница сама разбирает.
    pub fn handle_sync(self: &Arc<Self>, method: &str, args: &[Value]) -> Result<Value, String> {
        fn s(args: &[Value], i: usize) -> &str {
            args.get(i).and_then(|v| v.as_str()).unwrap_or("")
        }
        match method {
            "ntSetReminders" => {
                let ok = self.store.set_reminders_json(s(args, 0));
                if ok {
                    self.wake_scheduler();
                }
                Ok(json!(ok))
            }
            "ntGetState" => {
                let (count, next, watching, log) = self.store.state_info();
                Ok(Value::String(
                    json!({
                        "permission": true,
                        "canRequest": false,
                        "exactAlarm": true,
                        "batteryIgnored": true,
                        "reminders": count,
                        "nextAt": next,
                        "watching": watching,
                        "pollLog": log,
                        "manufacturer": "Windows",
                        "sdk": 0
                    })
                    .to_string(),
                ))
            }
            "ntTimerSet" => {
                let id = s(args, 0);
                let at = args.get(1).and_then(|v| v.as_f64()).unwrap_or(0.0) as i64;
                if !id.starts_with("tm:") || at <= 0 {
                    return Ok(json!(false));
                }
                self.store.add_reminder(Reminder { id: id.to_string(), at, text: s(args, 2).to_string(), repeat_days: 0, repeat_kind: String::new() });
                self.wake_scheduler();
                Ok(json!(true))
            }
            "ntTimerCancel" => {
                let id = s(args, 0);
                // наступивший, но ещё не показанный тост не снимаем: страница переключает фазу в тот же миг
                let now = now_ms();
                if id.starts_with("tm:") && self.store.snapshot().0.iter().any(|r| r.id == id && r.at > now) {
                    self.store.remove_reminder(id);
                }
                Ok(json!(true))
            }
            "ntAlarmSet" => {
                let n = |i: usize| args.get(i).and_then(|v| v.as_i64()).unwrap_or(-1);
                let at = self.store.alarm_set(s(args, 0), s(args, 1), n(2), n(3), n(4), n(5), now_ms());
                self.sync_sound();
                self.wake_scheduler();
                Ok(json!(at))
            }
            "ntAlarmSilence" | "ntAlarmCancel" => {
                if method == "ntAlarmSilence" {
                    self.store.alarm_silence(s(args, 0));
                } else {
                    self.store.alarm_cancel(s(args, 0), None);
                }
                self.sync_sound();
                self.wake_scheduler();
                Ok(json!(true))
            }
            "ntAlarmList" => Ok(Value::String(self.store.alarms_json(now_ms()))),
            "ntTakeFired" => Ok(Value::String(self.store.take_fired_json())),
            "ntTakeActions" => Ok(Value::String(self.store.take_actions_json())),
            "ntTakeGroupSeen" => Ok(Value::String(self.store.take_seen_json())),
            // Показанный тост снять нельзя (крейт тостов не умеет): он остаётся в центре уведомлений, пока его не закроют.
            "ntCancel" => Ok(json!(true)),
            // «один или несколько» (4-й аргумент) различается самим текстом: тосты не заменяют друг друга по тегу, как в Android
            "ntPostGroup" => Ok(json!(self.post_group_task(s(args, 0), s(args, 1), s(args, 2)))),
            "ntSetGroupWatch" => Ok(json!(self.store.set_watch_json(s(args, 0)))),
            "ntOpenSettings" => {
                let _ = std::process::Command::new("explorer").arg("ms-settings:notifications").spawn();
                Ok(Value::Null)
            }
            "ntTest" => {
                let secs = args.first().and_then(|v| v.as_f64()).unwrap_or(10.0).clamp(1.0, 3600.0) as i64;
                let now = now_ms();
                self.store.add_reminder(Reminder {
                    id: format!("test-{now}"),
                    at: now + secs * 1000,
                    text: "Проверка: напоминания Windows работают".to_string(),
                    repeat_days: 0,
                    repeat_kind: String::new(),
                });
                self.wake_scheduler();
                Ok(json!(true))
            }
            // true — окно не на переднем плане (в трее, свёрнуто, другое окно активно): напоминания показывает оболочка, страница откладывает карточки
            "ntBackground" => Ok(json!(!self.foreground.load(Ordering::SeqCst))),
            "ntPollNow" => {
                self.poll_force.store(true, Ordering::SeqCst);
                Ok(json!(true))
            }
            other => Err(format!("метод не поддерживается: {other}")),
        }
    }
}

const NOTIFY_SCRIPT: &str = r#"
(function () {
  try { if (location.origin !== "http://lt.localhost") return; } catch (e) { return; }
  if (window.LifeTrackerWinNotify) return;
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
  function str(m, a, d) { try { return String(call(m, a)); } catch (e) { return d; } }
  function bool(m, a) { try { return call(m, a) === true; } catch (e) { return false; } }
  // Имена и значения — как у методов Android-моста (NativeBridge.kt): native-shell.js собирает из них window.LTNotify.
  window.LifeTrackerWinNotify = {
    platform: "windows",
    setReminders: function (json) { return bool("ntSetReminders", [String(json || "[]")]); },
    getNotifyState: function () { return str("ntGetState", [], "{}"); },
    takeFiredReminders: function () { return str("ntTakeFired", [], "{}"); },
    takeNotifyActions: function () { return str("ntTakeActions", [], "[]"); },
    takeGroupSeen: function () { return str("ntTakeGroupSeen", [], "[]"); },
    cancelReminderNotification: function (id) { try { call("ntCancel", [String(id)]); } catch (e) {} },
    setTimer: function (id, at, text) { return bool("ntTimerSet", [String(id), Number(at), String(text)]); },
    cancelTimer: function (id) { return bool("ntTimerCancel", [String(id)]); },
    postGroupTaskNotification: function (title, body, taskId, many) { return bool("ntPostGroup", [String(title), String(body), String(taskId), !!many]); },
    setGroupWatch: function (json) { return bool("ntSetGroupWatch", [String(json || "")]); },
    requestNotifyPermission: function () {},
    openNotifySettings: function () { try { call("ntOpenSettings", []); } catch (e) {} },
    openBackgroundSettings: function () {},
    scheduleTestReminder: function (seconds) { return bool("ntTest", [seconds | 0]); },
    runGroupPollNow: function () { return bool("ntPollNow", []); },
    setCardAlarm: function (id, title, h, m, every, times) {
      try { return Number(call("ntAlarmSet", [String(id), String(title), h | 0, m | 0, every | 0, times | 0])) || 0; } catch (e) { return 0; }
    },
    silenceCardAlarm: function (id) { bool("ntAlarmSilence", [String(id)]); },
    cancelCardAlarm: function (id) { bool("ntAlarmCancel", [String(id)]); },
    getCardAlarms: function () { return str("ntAlarmList", [], "[]"); },
    // окно не на переднем плане: напоминания в этот момент показывает оболочка (notifications.js откладывает свою карточку)
    isBackground: function () { return bool("ntBackground", []); }
  };
})();
"#;

/// Скрипт, который оболочка вставляет в страницы: window.LifeTrackerWinNotify (синхронный мост уведомлений).
pub fn init_script(token: &str) -> String {
    NOTIFY_SCRIPT.replace("__LT_TOKEN__", token)
}

#[cfg(test)]
mod tests {
    #[test]
    fn alarm_rings_then_skips_missed_repeats() {
        let a = super::Alarm { every: 5, times: 3, first_at: 1_000_000, ..Default::default() };
        let mut map = std::collections::BTreeMap::from([("abcd".to_string(), a)]);
        let (ev, _) = super::alarm_tick(&mut map, 1_000_500);
        assert!(!ev[0].missed && map["abcd"].k == 1);
        // проспали два повтора: тост «пропущен», остаётся последний
        let (ev, _) = super::alarm_tick(&mut map, 1_000_000 + 14 * 60_000);
        assert!(ev[0].missed && map["abcd"].k == 3);
        let (ev, _) = super::alarm_tick(&mut map, 1_000_000 + 60 * 60_000);
        assert!(ev[0].missed && map.is_empty());
    }

    use super::*;

    fn temp_file(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("lt-notify-test-{}-{}", name, now_ms()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir.join(FILE_NAME)
    }

    fn rem(id: &str, at: i64) -> Reminder {
        Reminder { id: id.to_string(), at, text: format!("текст {id}"), repeat_days: 0, repeat_kind: String::new() }
    }

    #[test]
    fn parses_reminders_like_android() {
        let list = parse_reminders(r#"[{"id":"a","at":1700000000000,"text":"Купить хлеб"},{"id":"","at":5},{"id":"b","at":0},{"id":"c","at":1700000001000.0,"repeatDays":999,"repeatKind":"week"}]"#).unwrap();
        assert_eq!(list.len(), 2);
        assert_eq!(list[0], rem_with("a", 1_700_000_000_000, "Купить хлеб", 0, ""));
        assert_eq!(list[1].repeat_days, 365);
        assert_eq!(list[1].repeat_kind, "week");
        assert!(parse_reminders("не json").is_none());
        assert!(parse_reminders("{}").is_none());
        assert!(parse_reminders("").is_none());
        assert_eq!(parse_reminders("[]").unwrap().len(), 0);
    }

    fn rem_with(id: &str, at: i64, text: &str, days: i64, kind: &str) -> Reminder {
        Reminder { id: id.to_string(), at, text: text.to_string(), repeat_days: days, repeat_kind: kind.to_string() }
    }

    #[test]
    fn due_simple_and_already_fired() {
        let now = 1_700_000_000_000;
        let list = vec![rem("past", now - 5000), rem("future", now + 60_000), rem("done", now - 9000)];
        let mut fired = BTreeMap::new();
        fired.insert("done".to_string(), now - 9000);
        let due = plan_due(&list, &fired, now);
        assert_eq!(due.len(), 1);
        assert_eq!(due[0].reminder.id, "past");
        assert_eq!((due[0].mark_at, due[0].next_at), (now - 5000, None));
        // тот же id, но срок сдвинули (кнопка «Завтра») — это уже другой срок, он не «сработавший»
        fired.insert("past".to_string(), now - 99_000);
        assert_eq!(plan_due(&list, &fired, now).len(), 1);
    }

    #[test]
    fn due_sorted_by_time() {
        let now = 1_700_000_000_000;
        let due = plan_due(&[rem("b", now - 1000), rem("a", now - 9000)], &BTreeMap::new(), now);
        assert_eq!(due.iter().map(|d| d.reminder.id.as_str()).collect::<Vec<_>>(), vec!["a", "b"]);
    }

    #[test]
    fn repeat_by_hour_catches_up_with_one_notification() {
        let base = 1_700_000_000_000;
        let now = base + 5 * 3_600_000 + 1234; // пропущено пять периодов
        let r = rem_with("card:x", base, "поливать", 0, "hour");
        let due = plan_due(&[r], &BTreeMap::new(), now);
        assert_eq!(due.len(), 1);
        assert_eq!(due[0].mark_at, base + 5 * 3_600_000);
        assert_eq!(due[0].next_at, Some(base + 6 * 3_600_000));
    }

    #[test]
    fn repeat_days_next_is_in_the_future() {
        let base = 1_700_000_000_000;
        let now = base + 3 * 86_400_000 + 3_600_000 * 5;
        let r = rem_with("card:y", base, "витамины", 1, "");
        let d = &plan_due(&[r], &BTreeMap::new(), now)[0];
        assert!(d.mark_at <= now && d.mark_at > base + 2 * 86_400_000);
        let next = d.next_at.unwrap();
        assert!(next > now && next - d.mark_at >= 23 * 3_600_000 && next - d.mark_at <= 25 * 3_600_000);
        // неизвестный вид повтора ведёт себя как обычное напоминание
        let u = &plan_due(&[rem_with("card:z", base, "t", 0, "decade")], &BTreeMap::new(), now)[0];
        assert_eq!((u.mark_at, u.next_at), (base, None));
    }

    #[test]
    fn calendar_helpers_are_consistent() {
        let base = 1_700_000_000_000;
        assert_eq!(kind_add(base, "hour", 3), base + 3 * 3_600_000);
        assert_eq!(kind_add(base, "8h", 2), base + 2 * 28_800_000);
        let week = kind_add(base, "week", 1) - base;
        assert!((7 * 24 - 1) * 3_600_000 <= week && week <= (7 * 24 + 1) * 3_600_000);
        let month = kind_add(base, "month", 1) - base;
        assert!(27 * 86_400_000 <= month && month <= 32 * 86_400_000);
        assert_eq!(kind_last_index(base, "hour", base + 10 * 3_600_000 + 5), 10);
        assert_eq!(kind_last_index(base, "hour", base - 5), 0);
        assert_eq!(kind_last_index(base, "unknown", base + 999), 0);
    }

    #[test]
    fn tomorrow_keeps_clock_time() {
        let now = 1_700_000_000_000;
        let base = now - 3 * 3_600_000;
        let t = tomorrow_same_time(base, now);
        let (b, n, r) = (local_from_ms(base).unwrap(), local_from_ms(now).unwrap(), local_from_ms(t).unwrap());
        assert_eq!((r.hour(), r.minute(), r.second()), (b.hour(), b.minute(), 0));
        assert_eq!(r.date_naive(), n.date_naive().succ_opt().unwrap());
        // без исходного срока берётся время «сейчас»
        let t2 = tomorrow_same_time(0, now);
        let r2 = local_from_ms(t2).unwrap();
        assert_eq!((r2.hour(), r2.minute()), (n.hour(), n.minute()));
    }

    #[test]
    fn when_is_readable_russian() {
        let s = format_when(1_700_000_000_000); // ноябрь 2023
        assert!(s.contains("ноября") && s.contains("2023") && s.contains(':'), "{s}");
        let now_year = Local::now().year();
        let this_year = Local.with_ymd_and_hms(now_year, 9, 19, 15, 30, 0).earliest().unwrap().timestamp_millis();
        assert_eq!(format_when(this_year), "19 сентября, 15:30");
    }

    #[test]
    fn reminder_texts_mark_late_ones() {
        let now = 1_700_000_000_000;
        let (title, body) = reminder_texts(&rem("t1", now - 1000), now);
        assert_eq!((title.as_str(), body.as_str()), ("Напоминание", "текст t1"));
        let (_, late) = reminder_texts(&rem("t1", now - 10 * 60_000), now);
        assert!(late.starts_with("текст t1\n(") && late.ends_with(')'), "{late}");
        let blank = Reminder { text: "  ".into(), ..rem("card:7", now) };
        assert_eq!(reminder_texts(&blank, now).1, "Карточка без названия");
        let blank_task = Reminder { text: String::new(), ..rem("t9", now) };
        assert_eq!(reminder_texts(&blank_task, now).1, "Задача без названия");
    }

    #[test]
    fn store_roundtrip_and_take_semantics() {
        let path = temp_file("store");
        let st = NotifyStore::load(path.clone());
        let t = now_ms();
        let (a_at, b_at) = (t + 100_000, t + 50_000);
        assert!(st.set_reminders_json(&format!(r#"[{{"id":"a","at":{a_at},"text":"x"}},{{"id":"b","at":{b_at},"text":"y"}}]"#)));
        assert!(!st.set_reminders_json("мусор"), "некорректный снимок список не меняет");
        assert_eq!(st.snapshot().0.len(), 2);
        assert_eq!(st.next_due(), Some(b_at));
        st.mark_fired("b", b_at, true);
        assert_eq!(st.next_due(), Some(a_at));
        assert_eq!(st.take_fired_json(), format!(r#"{{"b":{b_at}}}"#));
        assert_eq!(st.take_fired_json(), "{}", "забранное очищается");

        st.mark_fired("a", a_at, false);
        assert_eq!(st.take_fired_json(), "{}", "показ, оставленный странице, наружу не уходит");

        st.add_action("a", "done", "", 0);
        st.add_action("b", "tomorrow", "", 777);
        let actions: Value = serde_json::from_str(&st.take_actions_json()).unwrap();
        assert_eq!(actions.as_array().unwrap().len(), 2);
        assert_eq!(actions[1]["taskId"], json!("b"));
        assert_eq!(actions[1]["action"], json!("tomorrow"));
        assert_eq!(actions[1]["at"], json!(777));
        assert_eq!(st.take_actions_json(), "[]");

        assert!(st.update_reminder_at("a", t + 5000));
        assert!(!st.update_reminder_at("нет", 1));
        st.remove_reminder("b");
        // «перезапуск»: всё, кроме забранного, на месте
        let again = NotifyStore::load(path);
        let (list, fired) = again.snapshot();
        assert_eq!(list, vec![rem_with("a", t + 5000, "x", 0, "")]);
        assert_eq!(fired.get("a"), Some(&a_at));
    }

    #[test]
    fn very_old_fired_mark_is_kept_for_the_reminder_just_fired() {
        let st = NotifyStore::load(temp_file("old"));
        st.set_reminders_json(r#"[{"id":"old","at":1000,"text":"давно"}]"#);
        st.mark_fired("old", 1000, false);
        assert_eq!(st.next_due(), None, "иначе планировщик сработал бы на нём снова и снова");
    }

    #[test]
    fn watch_and_seen_lists() {
        let st = NotifyStore::load(temp_file("watch"));
        assert!(st.watch().is_none());
        assert!(st.set_watch_json(r#"{"groupId":"g1","db":"https://x.firebaseio.com","deviceId":"d"}"#));
        assert_eq!(st.watch().unwrap()["groupId"], json!("g1"));
        assert!(!st.set_watch_json("[1,2]"));
        assert!(!st.set_watch_json("мусор"));
        assert!(st.set_watch_json(""));
        assert!(st.watch().is_none());

        st.add_native_seen("g1", &["t1".to_string(), "t2".to_string()], true);
        st.add_native_seen("g1", &["t2".to_string(), "t3".to_string()], false);
        assert_eq!(st.native_seen("g1"), vec!["t1", "t2", "t3"]);
        assert!(st.native_seen("g2").is_empty(), "список привязан к группе");
        assert_eq!(st.take_seen_json(), r#"["t1","t2"]"#);
        assert_eq!(st.take_seen_json(), "[]");
        st.add_native_seen("g2", &["z".to_string()], false);
        assert_eq!(st.native_seen("g2"), vec!["z"]);
        assert!(st.native_seen("g1").is_empty());
    }

    #[test]
    fn poll_log_keeps_last_entries() {
        let st = NotifyStore::load(temp_file("log"));
        for i in 0..12 {
            st.log_poll(&format!("запись {i}"));
        }
        let (_, _, _, log) = st.state_info();
        assert_eq!(log.len(), POLL_LOG_MAX);
        assert!(log[0].ends_with("запись 11"));
    }

    #[test]
    fn pct_encoding() {
        assert_eq!(pct_encode("abc-_.~09"), "abc-_.~09");
        assert_eq!(pct_encode("a b/я"), "a%20b%2F%D1%8F");
    }

    fn b64_encode(data: &[u8]) -> String {
        const T: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let mut out = String::new();
        for chunk in data.chunks(3) {
            let n = (chunk[0] as u32) << 16 | (*chunk.get(1).unwrap_or(&0) as u32) << 8 | *chunk.get(2).unwrap_or(&0) as u32;
            out.push(T[(n >> 18 & 63) as usize] as char);
            out.push(T[(n >> 12 & 63) as usize] as char);
            out.push(if chunk.len() > 1 { T[(n >> 6 & 63) as usize] as char } else { '=' });
            out.push(if chunk.len() > 2 { T[(n & 63) as usize] as char } else { '=' });
        }
        out
    }

    /// Запись в том же формате, что делает syncengine_groupcrypto.js: base64(IV + шифротекст + тег).
    fn encrypt_record(group_id: &str, value: &Value) -> String {
        let key = Sha256::digest(group_id.as_bytes());
        let cipher = Aes256Gcm::new_from_slice(&key).unwrap();
        let iv = [7u8; 12];
        let ct = cipher.encrypt(Nonce::from_slice(&iv), value.to_string().as_bytes()).unwrap();
        let mut raw = iv.to_vec();
        raw.extend_from_slice(&ct);
        b64_encode(&raw)
    }

    #[test]
    fn decrypts_group_records() {
        let payload = encrypt_record("группа-1", &json!({"text":"привет","createdBy":"dev-2"}));
        let v = decrypt_group_record("группа-1", &payload).unwrap();
        assert_eq!(v["text"], json!("привет"));
        assert!(decrypt_group_record("другая-группа", &payload).is_err(), "чужой ключ не подходит");
        assert!(decrypt_group_record("группа-1", "AAAA").is_err());
        assert!(decrypt_group_record("группа-1", "###").is_err());
    }

    fn fake_db(group: &str, tasks: &[(&str, Option<Value>)]) -> impl Fn(&str) -> Result<String, String> {
        let group = group.to_string();
        let tasks: Vec<(String, Option<Value>)> = tasks.iter().map(|(k, v)| (k.to_string(), v.clone())).collect();
        move |url: &str| {
            let prefix = "https://db.example/groups/g%2F1/tasks";
            let Some(rest) = url.strip_prefix(prefix) else { return Err(format!("HTTP 404 {url}")) };
            if rest == ".json?shallow=true" {
                if tasks.is_empty() {
                    return Ok("null".to_string());
                }
                let obj: serde_json::Map<String, Value> = tasks.iter().map(|(k, _)| (k.clone(), json!(true))).collect();
                return Ok(Value::Object(obj).to_string());
            }
            let id = rest.trim_start_matches('/').trim_end_matches(".json");
            match tasks.iter().find(|(k, _)| k == id) {
                Some((_, Some(data))) => Ok(json!({ "c": encrypt_record(&group, data) }).to_string()),
                Some((_, None)) => Ok("null".to_string()),
                None => Err("HTTP 404".to_string()),
            }
        }
    }

    fn watch_cfg(seen: &[&str]) -> Value {
        json!({"groupId":"g/1","db":"https://db.example/","deviceId":"me","seenIds":seen,"names":{"dev-2":"Анна"}})
    }

    #[test]
    fn poll_finds_only_new_foreign_open_tasks() {
        let db = fake_db(
            "g/1",
            &[
                ("t-new", Some(json!({"text":"  Купить\nхлеб  ","createdBy":"dev-2"}))),
                ("t-mine", Some(json!({"text":"моя","createdBy":"me"}))),
                ("t-done", Some(json!({"text":"сделано","createdBy":"dev-2","checked":true}))),
                ("t-empty", Some(json!({"text":"  ","createdBy":"dev-2"}))),
                ("t-deleted", None),
                ("t-seen", Some(json!({"text":"старая","createdBy":"dev-2"}))),
            ],
        );
        let out = poll_group(&[], &watch_cfg(&["t-seen"]), &db).unwrap();
        assert_eq!(out.fresh.len(), 1);
        assert_eq!((out.fresh[0].id.as_str(), out.fresh[0].who.as_str()), ("t-new", "Анна"));
        let mut settled = out.settled.clone();
        settled.sort();
        assert_eq!(settled, vec!["t-deleted", "t-done", "t-mine"], "пустая заготовка ждёт текста и увиденной не помечается");
        assert!(out.note.contains("новых: 1") && out.note.contains("без уведомления: 3"), "{}", out.note);
        let (title, body) = group_texts(&out.fresh);
        assert_eq!((title.as_str(), body.as_str()), ("Новая общая задача", "Анна: Купить хлеб"));

        // уже известные оболочке задачи (native_seen) повторно не берутся
        let out2 = poll_group(&["t-new".to_string()], &watch_cfg(&["t-seen"]), &db).unwrap();
        assert!(out2.fresh.is_empty());
    }

    #[test]
    fn poll_edge_cases() {
        let empty = fake_db("g/1", &[]);
        assert_eq!(poll_group(&[], &watch_cfg(&[]), &empty).unwrap().note, "задач в группе нет");

        let db = fake_db("g/1", &[("a", Some(json!({"text":"x","createdBy":"dev-2"})))]);
        assert_eq!(poll_group(&[], &watch_cfg(&["a"]), &db).unwrap().note, "новых нет (задач в группе: 1)");

        assert!(poll_group(&[], &json!({"groupId":"","db":"x"}), &db).is_err());
        let broken = |_: &str| -> Result<String, String> { Err("нет сети".to_string()) };
        assert_eq!(poll_group(&[], &watch_cfg(&[]), &broken).err().unwrap(), "ошибка: нет сети");
        // одну запись скачать не вышло — остальные обрабатываются, счётчик ошибок растёт
        let flaky = |url: &str| -> Result<String, String> {
            if url.ends_with("/a.json") { Err("таймаут".to_string()) } else { empty_or(url) }
        };
        fn empty_or(url: &str) -> Result<String, String> {
            if url.contains("shallow") { Ok(r#"{"a":true}"#.to_string()) } else { Ok("null".to_string()) }
        }
        let out = poll_group(&[], &watch_cfg(&[]), &flaky).unwrap();
        assert_eq!((out.failed, out.fresh.len()), (1, 0));
        assert!(out.note.contains("не скачано: 1"));
    }

    #[test]
    fn group_texts_for_many() {
        let f = |id: &str, t: &str| Fresh { id: id.into(), who: "Кто-то".into(), text: t.into() };
        let (title, body) = group_texts(&[f("1", "раз"), f("2", "два"), f("3", "три"), f("4", "четыре")]);
        assert_eq!(title, "Новых общих задач: 4");
        assert_eq!(body, "• раз\n• два\n• три\n…");
        let long = "я".repeat(200);
        let (_, b1) = group_texts(&[f("1", &long)]);
        assert!(b1.chars().count() <= "Кто-то: ".chars().count() + 121);
    }

    fn notifier(name: &str) -> (Arc<Notifier>, Arc<Mutex<Vec<Outbound>>>) {
        let seen: Arc<Mutex<Vec<Outbound>>> = Arc::new(Mutex::new(Vec::new()));
        let sink = Arc::clone(&seen);
        let n = Notifier::new(temp_file(name), APP_ID, false, Box::new(move |o| lock(&sink).push(o)));
        (n, seen)
    }

    #[test]
    fn bridge_methods_follow_android_shapes() {
        let (n, _) = notifier("bridge");
        assert!(Notifier::is_sync_method("ntTakeActions") && Notifier::is_sync_method("ntBackground"));
        assert!(!Notifier::is_sync_method("tfList"));
        assert!(!Notifier::is_sync_method("ntNope"));

        assert_eq!(n.handle_sync("ntSetReminders", &[json!(r#"[{"id":"a","at":2000000000000,"text":"t"}]"#)]).unwrap(), json!(true));
        assert_eq!(n.handle_sync("ntSetReminders", &[json!("мусор")]).unwrap(), json!(false));
        let state: Value = serde_json::from_str(n.handle_sync("ntGetState", &[]).unwrap().as_str().unwrap()).unwrap();
        assert_eq!(state["permission"], json!(true));
        assert_eq!(state["reminders"], json!(1));
        assert_eq!(state["nextAt"], json!(2_000_000_000_000i64));
        assert_eq!(state["watching"], json!(false));
        assert_eq!(n.handle_sync("ntSetGroupWatch", &[json!(r#"{"groupId":"g","db":"https://d"}"#)]).unwrap(), json!(true));
        let state2: Value = serde_json::from_str(n.handle_sync("ntGetState", &[]).unwrap().as_str().unwrap()).unwrap();
        assert_eq!(state2["watching"], json!(true));
        assert_eq!(n.handle_sync("ntTakeFired", &[]).unwrap(), json!("{}"));
        assert_eq!(n.handle_sync("ntTakeActions", &[]).unwrap(), json!("[]"));
        assert_eq!(n.handle_sync("ntTakeGroupSeen", &[]).unwrap(), json!("[]"));
        assert_eq!(n.handle_sync("ntBackground", &[]).unwrap(), json!(true));
        n.set_foreground(true);
        assert_eq!(n.handle_sync("ntBackground", &[]).unwrap(), json!(false));
        assert!(n.handle_sync("ntUnknown", &[]).is_err());
    }

    #[test]
    fn toast_buttons_queue_actions_for_the_page() {
        let (n, out) = notifier("buttons");
        n.store.set_reminders_json(r#"[{"id":"t1","at":1700000000000,"text":"позвонить"}]"#);
        n.on_reminder_activated("t1", 1_700_000_000_000, "done");
        assert!(n.store.snapshot().0.is_empty(), "«Готово» убирает напоминание из списка оболочки");
        n.store.set_reminders_json(r#"[{"id":"t2","at":1700000000000,"text":"встреча"}]"#);
        n.on_reminder_activated("t2", 1_700_000_000_000, "tomorrow");
        let moved = n.store.snapshot().0[0].at;
        assert!(moved > 1_700_000_000_000, "«Завтра» переносит срок");
        n.on_reminder_activated("t3", 1, ""); // клик по самому тосту
        let actions: Value = serde_json::from_str(&n.store.take_actions_json()).unwrap();
        let a = actions.as_array().unwrap();
        assert_eq!(a.len(), 3);
        assert_eq!((a[0]["taskId"].as_str(), a[0]["action"].as_str()), (Some("t1"), Some("done")));
        assert_eq!((a[1]["action"].as_str(), a[1]["at"].as_i64()), (Some("tomorrow"), Some(moved)));
        assert_eq!((a[2]["taskId"].as_str(), a[2]["action"].as_str()), (Some("t3"), Some("")));
        let sent = lock(&out).clone();
        assert!(sent.contains(&Outbound::WakePage) && sent.contains(&Outbound::ShowWindow));
    }

    #[test]
    fn foreground_leaves_the_reminder_to_the_page() {
        let (n, _) = notifier("fg");
        let past = now_ms() - 10_000;
        n.store.set_reminders_json(&format!(r#"[{{"id":"t1","at":{past},"text":"x"}}]"#));
        n.set_foreground(true);
        n.fire_due();
        // отмечено сработавшим, но «показанным оболочкой» не считается: страница покажет карточку сама
        assert_eq!(n.store.snapshot().1.get("t1"), Some(&past));
        assert_eq!(n.store.take_fired_json(), "{}");
        assert_eq!(n.store.next_due(), None);
    }

    #[test]
    fn init_script_carries_token() {
        let s = init_script("tok123");
        assert!(s.contains("\"tok123\"") && !s.contains("__LT_TOKEN__"));
        assert!(s.contains("LifeTrackerWinNotify") && s.contains("http://lt.localhost"));
    }
}
