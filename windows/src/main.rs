// Версия: 4.6 (30.12) — подсказка громкости на вкладках-сайтах и Claude ставится по месту кнопки динамика. Откат: main.rs 4.5.
// Версия: 4.5 (30.12) — подсказка громкости показывается и поверх вкладок-сайтов и Claude. Откат: main.rs 4.4.
// Версия: 4.4 (30.12) — модуль volkeys (клавиши громкости устройства приложения). Откат: main.rs 4.3 (без mod volkeys).
// Версия: 4.3 (30.12) — модуль localbuild (вкладка «Сборка»). Откат: main.rs 4.2.
// Версия: 4.2 (29.12) — модуль audio (звук приложения в наушники или динамик); при выходе назначение снимается. Откат: main.rs 4.1 (без mod audio).
// Версия: 4.1 (25.12) — модуль adblock (рекламные домены на вкладках-сайтах). Откат: main.rs 4.0.
// Версия: 4.1 (25.12) — модуль sockets (вкладка «Розетки»). Откат: main.rs 4.0.
// Версия: 4.0 (25.12) — модуль dns (вкладка «DNS»). Откат: main.rs 3.1.
// Версия: 3.1 (24.12) — пересоздание вкладки-сайта при смене отдельного входа закрывает остров и фон этой вкладки (usertabs.rs 2.1). Откат: main.rs 3.0.
// Версия: 3.0 (24.12) — круговое меню на вкладках Claude, ALAC в музыке (music.rs 2.0). Откат: main.rs 2.1.
// Версия: 2.1 (24.12) — во время анимации острова цикл окна занят только её кадрами (island.rs 3.1). Откат: main.rs 2.0.
// Версия: 2.0 (24.12) — плавающие часы (clock.rs): окно, мост window.LifeTrackerWinClock, пункт в меню трея. Откат: main.rs 1.23 (без mod clock).
// Пересборка 23.12: код не менялся — нужен свежий установщик с веб-частью v0.39.739 (исправлена ошибка запуска без сети).
// Версия: 1.24 (24.12) — помодоро на острове (island.rs 2.2).
// Версия: 1.23 (24.12) — ошибка запуска острова пишется в island.log (island.rs 1.1). Откат: main.rs 1.22.
// Версия: 1.22 (24.12) — круговое меню на вкладках-сайтах (sitemenu.rs). Откат: main.rs 1.21, то есть без mod sitemenu и ветки Cmd::Menu (и usertabs.rs 1.5).
// Версия: 1.21 (24.12) — плавающий остров для видео на вкладках-сайтах (island.rs, video_js.rs): капсула поверх всех окон, фон и плавающее окно. Откат: main.rs 1.20 (вместе с usertabs.rs 1.4).
// Версия: 1.20 (24.12) — полный экран для плееров на вкладках-сайтах (usertabs.rs 1.4, fullscreen.rs 1.2). Откат: main.rs 1.19.
// Версия: 1.23 (24.12) — обычные скачивания (downloads.rs) и папки по правилам (folders.rs). Откат: main.rs 1.22.
// Версия: 1.19 (23.12) — вкладка «Отложенные загрузки» (deferred.rs), синхронный мост window.LifeTrackerWinDeferred. Откат: main.rs 1.18.
// Версия: 1.18 (21.12)
// Версия: 1.16 (21.12) — вкладки-сайты ряда «Интернет» (usertabs.rs, window.LifeTrackerWinUtab); буфер обмена для кругового меню. Откат: main.rs 1.15 (и Cargo.toml 0.10.0).
// Версия: 1.16 (21.12) — holes.rs: «окна» под кнопки нижнего ряда на вкладках Claude и «Интернет». Откат: main.rs 1.15.
// Версия: 1.15 (21.12) — этап 6, шаг 6: claude_health.rs; без WebView2 — окно с объяснением вместо тихого выхода. Откат: main.rs 1.14.
// Версия: 1.14 (21.12) — этап 6, шаг 5: autocommit.rs, github.rs, claude_files.rs. Откат: main.rs 1.11 (вместе с claude.rs 1.3).
// Версия: 1.11 (21.12) — этап 6: запуски агента (agent_runs.rs), отправка задач и очередь (claude_hub.rs, claude_task.rs). Откат: main.rs 1.10 (вместе с claude.rs 1.2).
// Версия: 1.10 (21.12) — этап 6, шаг 3: подключены модули claude_queue.rs, agent_schedule.rs, scheduled_send.rs (компилируются, их тесты идут в cargo test); вызовы из моста — шаг 4. Откат: main.rs 1.9.
// Версия: 1.9 (21.12) — этап 6, шаг 4 (часть 1): настройки автоотправки Claude поднимаются при запуске, поток опроса вкладок (claude.rs 1.2). Откат: main.rs 1.8 (вместе с claude.rs 1.1 и Cargo.toml 0.7.0).
// Версия: 1.8 (21.12) — вкладка Claude, этап 6, шаг 2: несколько вкладок (claude.rs 1.1). Откат: main.rs 1.7 (вместе с claude.rs 1.0 и Cargo.toml 0.6.0).
// Версия: 1.7 (21.12) — вкладка Claude (этап 6, шаг 1): claude.rs, дочерняя WebView2 с claude.ai поверх страницы (отдельный профиль), синхронный мост claude* (window.LifeTrackerWinClaude), UserEvent::Claude. Откат: main.rs 1.6 (и Cargo.toml 0.5.0).
// Версия: 1.6 (21.12) — будильники: Outbound::AlarmsChanged → событие lt-alarms-changed на странице. Откат: main.rs 1.5.
// Версия: 1.5 (20.12) — музыка (этап 5): music.rs, мост music* (window.LifeTrackerWinMusic с плеером на <audio>), раздача `/__music/<путь>` с перемоткой (общий разбор Range с файлами задач). Откат: main.rs 1.4.
// Версия: 1.4 (20.12) — обмен по Wi-Fi / точке доступа (PLAN_WINDOWS.md, этап 5): lanwire.rs + lansync.rs, синхронный мост lan* (window.LifeTrackerWinLan), адреса `/__lan/in|out/<id>` для тел запросов,
// событие ScriptAck (скрипт на странице с разбором его результата: так оболочка узнаёт, что страница приняла входящий запрос другого устройства). Откат: main.rs 1.3 (и Cargo.toml 0.4.0).
// Версия: 1.3 (20.12) — уведомления и фон (PLAN_WINDOWS.md, этап 3): напоминания и опрос общих задач работают при закрытом окне (notify.rs, тосты Windows),
// закрытие окна прячет его в трей (tray.rs; значок, «Запускать вместе с Windows», «Выход»), одно окно на пользователя (instance.rs), запуск `--tray` (автозапуск) без окна.
// Синхронный мост страницы получил методы nt* (window.LifeTrackerWinNotify → LTNotify в native-shell.js). Откат: main.rs 1.2 (и Cargo.toml 0.3.0).
// Версия: 1.2 (20.12) — файлы задач и заметок на диске (PLAN_WINDOWS.md, этап 2а): taskfiles.rs, адрес ./__tf/<id>/<имя> с перемоткой (Range → 206),
// синхронный мост tf* для taskfiles.js (window.LifeTrackerWinSync → служебный адрес /__bridge/<метод>, ключ запуска в заголовке X-LT-Token). Откат: main.rs 1.1.
// Версия: 1.1 (20.12) — автообновление (PLAN_WINDOWS.md, этап 4): живое обновление веб-части (webupdate.rs), обновление самого exe (selfupdate.rs),
// методы моста обновлений (updates.rs). Веб-часть раздаётся из «текущей папки» (активный скачанный бандл или встроенный www/), которая меняется
// при перезапуске после обновления без перезапуска процесса: serve_root + перезагрузка страницы. Откат: main.rs 1.0.
// Версия: 1.0 (20.12) — каркас Windows-клиента LifeTracker (Rust + WebView2).
// Идея та же, что у Android-оболочки: нативное окно + WebView, в котором работает ТА ЖЕ веб-часть (index.html, my.js, ...),
// без её копии и переписывания. Веб-часть лежит рядом с exe в папке www/ (её кладёт туда workflow windows.yml
// тем же скриптом tools/android_prepare.py, что и для APK), раздаётся под адресом http://lt.localhost/ без сети.
// Нативные возможности подключаются по одной через мост (bridge.rs) — см. PLAN_WINDOWS.md.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod adblock;
mod agent_runs;
mod icon;
mod agent_schedule;
mod assets;
mod audio;
mod autocommit;
mod battery;
mod bridge;
mod claude;
mod claude_files;
mod claude_health;
mod claude_hello;
mod claude_hub;
mod claude_queue;
mod claude_task;
mod clock;
mod deferred;
mod dns;
mod downloads;
mod folders;
mod fullscreen;
mod github;
mod holes;
mod instance;
mod island;
mod island_queue;
mod lansync;
mod lanwire;
mod localbuild;
mod music;
mod net;
mod notify;
mod scheduled_send;
mod selfupdate;
mod sitemenu;
mod sockets;
mod system;
mod taskfiles;
mod tray;
mod updates;
mod traffic;
mod usertabs;
mod video_js;
mod volkeys;
mod webupdate;

use std::borrow::Cow;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tao::dpi::LogicalSize;
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy};
use tao::window::WindowBuilder;
use wry::http::{Request, Response, StatusCode};
use wry::{WebContext, WebViewBuilder};

const APP_TITLE: &str = "LifeTracker";
/// Сколько секунд при открытом окне ждём appReady от скачанной версии веб-части, прежде чем откатить её (как TRIAL_TIMEOUT_MS в Android).
const TRIAL_TIMEOUT_SECS: u64 = 40;

enum UserEvent {
    /// Выполнить JS на странице (ответ моста).
    Script(String),
    /// Подсказка громкости: на странице приложения и на той вкладке-сайте или Claude, что сейчас поверх неё.
    VolumeHint(volkeys::Hint),
    /// Главная страница показала подсказку и ответила, где кнопка: повторить в окнах поверх неё.
    VolumeHintAt(volkeys::Hint, Option<volkeys::Anchor>),
    /// Выполнить JS и передать его результат (строкой) дальше: обмен по Wi-Fi спрашивает страницу «принимаешь запрос?» (lansync.rs).
    ScriptAck(String, Box<dyn FnOnce(String) + Send>),
    /// Применить ожидающую версию веб-части и перезагрузить страницу.
    Reload,
    /// Убрать или вернуть рамку окна.
    Fullscreen(bool),
    /// Новая сборка exe установлена: запустить её и закрыть это окно.
    ExitForUpdate,
    /// Показать окно из трея (клик по значку, по тосту, второй запуск программы).
    Show,
    /// Действие из меню значка в трее.
    Tray(tray::TrayAction),
    /// Команда вкладке Claude (показать / спрятать / домой / обновить): дочерняя WebView2 двигается только в потоке окна.
    Claude(claude::Cmd),
    /// Команда вкладкам-сайтам ряда «Интернет» (тоже только в потоке окна).
    Sites(usertabs::Cmd),
    /// Остров видео: ответы страницы вкладки и нажатия на остров.
    Island(island::Msg),
    /// Плавающие часы: смена настройки и сообщения окна часов.
    Clock(clock::Msg),
    /// Обычные скачивания: старт, окно выбора способа и ответ из него.
    Download(downloads::Msg),
}

/// Страница узнаёт, что оболочка положила действия (кнопки тоста, клик) в очередь: window.__ltOnNativeAction (native-shell.js).
const WAKE_PAGE_SCRIPT: &str = "try{window.__ltOnNativeAction&&window.__ltOnNativeAction();}catch(e){}";

/// Папка с встроенной веб-частью: рядом с exe (www/), для разработки можно переопределить переменной LT_WWW.
fn builtin_www() -> PathBuf {
    if let Some(p) = std::env::var_os("LT_WWW") {
        return PathBuf::from(p);
    }
    let exe = std::env::current_exe().unwrap_or_else(|_| PathBuf::from("."));
    exe.parent().unwrap_or_else(|| Path::new(".")).join("www")
}

/// %LOCALAPPDATA%\LifeTracker: данные приложения (webview, web, app-update).
fn base_dir() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_else(std::env::temp_dir);
    base.join("LifeTracker")
}

/// Папка данных WebView (localStorage, IndexedDB, OPFS): %LOCALAPPDATA%\LifeTracker\webview.
fn data_dir() -> PathBuf {
    base_dir().join("webview")
}

fn web_version(root: &Path) -> Option<String> {
    let raw = std::fs::read_to_string(root.join("version.json")).ok()?;
    let v: Value = serde_json::from_str(&raw).ok()?;
    v.get("version").and_then(|x| x.as_str()).map(|s| s.to_string())
}

fn shell_info(root: &Path) -> Value {
    json!({
        "platform": "windows",
        "shellVersion": env!("CARGO_PKG_VERSION"),
        "shellBuild": webupdate::shell_build(),
        "webVersion": web_version(root),
    })
}

fn respond(status: StatusCode, mime: &str, body: Vec<u8>) -> Response<Cow<'static, [u8]>> {
    Response::builder()
        .status(status)
        .header("Content-Type", mime)
        .header("Access-Control-Allow-Origin", "*")
        // Папка веб-части меняется при обновлении: страницы не должны оседать в кэше WebView2.
        .header("Cache-Control", "no-store")
        .body(Cow::Owned(body))
        .expect("ответ собирается из корректных частей")
}

/// Ответ служебных адресов (файлы задач, синхронный мост): без CORS-заголовков, чтобы чужие сайты во вкладках «Интернет» не могли его прочитать.
fn respond_private(status: StatusCode, mime: &str, extra: &[(&str, String)], body: Vec<u8>) -> Response<Cow<'static, [u8]>> {
    let mut b = Response::builder().status(status).header("Content-Type", mime).header("Cache-Control", "no-store");
    for (k, v) in extra {
        b = b.header(*k, v.as_str());
    }
    b.body(Cow::Owned(body)).expect("ответ собирается из корректных частей")
}

fn not_found_private() -> Response<Cow<'static, [u8]>> {
    respond_private(StatusCode::NOT_FOUND, "text/plain; charset=utf-8", &[], b"not found".to_vec())
}

/// `./__tf/<id>/<имя>`: файл задачи или заметки из папки приложения. Понимает Range: плеер перематывает, страница читает куски без загрузки файла целиком.
/// Имя в адресе — для вида, файл берётся по id; чужой и неверный id дают 404.
fn serve_task_file(tf: &taskfiles::TaskFileStore, rest: &str, request: &Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    let id = rest.split('/').next().unwrap_or("");
    let Some((name, path)) = tf.entry_of(id) else {
        return not_found_private();
    };
    serve_path_range(&name, &path, request)
}

/// Отдаёт файл с диска с поддержкой Range (206 / 416): общий разбор для файлов задач и музыки.
fn serve_path_range(name: &str, path: &Path, request: &Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    let path = path.to_path_buf();
    let name = name.to_string();
    let Ok(meta) = std::fs::metadata(&path) else {
        return not_found_private();
    };
    let size = meta.len();
    let mime = taskfiles::file_mime(&name);
    let range = request.headers().get("range").and_then(|v| v.to_str().ok());
    match taskfiles::plan_response(range, size) {
        taskfiles::Plan::Unsatisfiable => respond_private(
            StatusCode::RANGE_NOT_SATISFIABLE,
            mime,
            &[("Content-Range", format!("bytes */{}", size)), ("Accept-Ranges", "bytes".to_string())],
            Vec::new(),
        ),
        taskfiles::Plan::Part(start, end) => match taskfiles::read_range(&path, start, end - start + 1) {
            Ok(body) => respond_private(
                StatusCode::PARTIAL_CONTENT,
                mime,
                &[
                    ("Content-Range", format!("bytes {}-{}/{}", start, end, size)),
                    ("Content-Length", body.len().to_string()),
                    ("Accept-Ranges", "bytes".to_string()),
                ],
                body,
            ),
            Err(_) => not_found_private(),
        },
        taskfiles::Plan::Whole => match std::fs::read(&path) {
            Ok(body) => respond_private(
                StatusCode::OK,
                mime,
                &[("Content-Length", body.len().to_string()), ("Accept-Ranges", "bytes".to_string())],
                body,
            ),
            Err(_) => not_found_private(),
        },
    }
}

/// `/__bridge/<метод>`: синхронные вызовы tf* (window.LifeTrackerWinSync), nt* (window.LifeTrackerWinNotify), lan* (window.LifeTrackerWinLan), music* и claude* (window.LifeTrackerWinClaude) и deferred* (window.LifeTrackerWinDeferred) от страницы. Только POST и только с ключом запуска.
fn serve_sync_bridge(
    tf: &taskfiles::TaskFileStore,
    nt: &Arc<notify::Notifier>,
    lan: &Arc<lansync::LanSync>,
    music: &Arc<music::MusicStore>,
    on_music_picked: &Arc<dyn Fn(bool) + Send + Sync>,
    claude: &Arc<claude::ClaudeBridge>,
    sites: &Arc<usertabs::UtabBridge>,
    deferred: &Arc<deferred::DeferredStore>,
    clock: &clock::ClockBridge,
    token: &str,
    method: &str,
    request: &Request<Vec<u8>>,
) -> Response<Cow<'static, [u8]>> {
    let token_ok = request.headers().get("x-lt-token").and_then(|v| v.to_str().ok()) == Some(token);
    if *request.method() != wry::http::Method::POST || !token_ok {
        return respond_private(StatusCode::FORBIDDEN, "text/plain; charset=utf-8", &[], b"forbidden".to_vec());
    }
    let is_notify = notify::Notifier::is_sync_method(method);
    let is_lan = lansync::LanSync::is_sync_method(method);
    let is_music = music::MusicStore::is_sync_method(method);
    let is_claude = claude::ClaudeBridge::is_sync_method(method);
    let is_sites = usertabs::UtabBridge::is_sync_method(method);
    let is_deferred = deferred::DeferredStore::is_sync_method(method);
    let is_clock = clock::ClockBridge::is_sync_method(method);
    if !is_clock && !is_deferred && !is_notify && !is_lan && !is_music && !is_claude && !is_sites && !taskfiles::is_sync_method(method) {
        return not_found_private();
    }
    let args: Vec<Value> = match serde_json::from_slice::<Value>(request.body()) {
        Ok(Value::Array(a)) => a,
        _ => Vec::new(),
    };
    let handled = if is_clock {
        clock.handle_sync(method, &args)
    } else if is_deferred {
        deferred.handle_sync(method, &args)
    } else if is_notify {
        nt.handle_sync(method, &args)
    } else if is_lan {
        lan.handle_sync(method, &args)
    } else if is_music {
        music.handle_sync(method, &args, Arc::clone(on_music_picked))
    } else if is_claude {
        claude.handle_sync(method, &args)
    } else if is_sites {
        sites.handle_sync(method, &args)
    } else {
        tf.handle_sync(method, &args, &taskfiles::open_with_default)
    };
    match handled {
        Ok(v) => respond_private(StatusCode::OK, "application/json; charset=utf-8", &[], json!({ "r": v }).to_string().into_bytes()),
        Err(e) => respond_private(StatusCode::BAD_REQUEST, "text/plain; charset=utf-8", &[], e.into_bytes()),
    }
}

/// `/__lan/in/<id>` и `/__lan/out/<id>`: тело входящего запроса другого устройства и ответа на наш (обмен по Wi-Fi). Только чтение; без CORS-заголовков, как у файлов задач.
fn serve_lan_body(lan: &lansync::LanSync, rest: &str, request: &Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    if *request.method() != wry::http::Method::GET {
        return not_found_private();
    }
    match lansync::body_for(lan, rest) {
        Some(Some(body)) => respond_private(StatusCode::OK, "text/plain; charset=utf-8", &[], body),
        _ => not_found_private(),
    }
}

fn serve(
    root_lock: &RwLock<PathBuf>,
    tf: &taskfiles::TaskFileStore,
    nt: &Arc<notify::Notifier>,
    lan: &Arc<lansync::LanSync>,
    music: &Arc<music::MusicStore>,
    on_music_picked: &Arc<dyn Fn(bool) + Send + Sync>,
    claude: &Arc<claude::ClaudeBridge>,
    sites: &Arc<usertabs::UtabBridge>,
    deferred: &Arc<deferred::DeferredStore>,
    clock: &clock::ClockBridge,
    token: &str,
    request: &Request<Vec<u8>>,
) -> Response<Cow<'static, [u8]>> {
    let path = request.uri().path();
    if let Some(rest) = path.strip_prefix("/__tf/") {
        return serve_task_file(tf, rest, request);
    }
    if let Some(rest) = path.strip_prefix("/__music/") {
        // путь в адресе — от корня выбранной папки с музыкой; только звуковые файлы, без выхода за корень
        let Some(rel) = assets::sanitize(rest) else {
            return not_found_private();
        };
        return match music.track_file(&rel) {
            Some((name, file)) => {
                let (name, file) = music::playable(name, file);
                serve_path_range(&name, &file, request)
            }
            None => not_found_private(),
        };
    }
    if let Some(rest) = path.strip_prefix("/__lan/") {
        return serve_lan_body(lan, rest, request);
    }
    if let Some(method) = path.strip_prefix("/__bridge/") {
        return serve_sync_bridge(tf, nt, lan, music, on_music_picked, claude, sites, deferred, clock, token, method, request);
    }
    let root = root_lock.read().unwrap_or_else(|e| e.into_inner()).clone();
    let Some(file) = assets::resolve(&root, path) else {
        return respond(StatusCode::BAD_REQUEST, "text/plain; charset=utf-8", b"bad path".to_vec());
    };
    match std::fs::read(&file) {
        Ok(bytes) => respond(StatusCode::OK, assets::mime_for(&file), bytes),
        Err(_) => respond(StatusCode::NOT_FOUND, "text/plain; charset=utf-8", b"not found".to_vec()),
    }
}

fn open_external(url: &str) {
    // explorer открывает адрес в браузере по умолчанию; адрес уже проверен bridge::is_safe_external_url.
    let _ = std::process::Command::new("explorer").arg(url).spawn();
}

/// Запускает только что установленный exe. `exe` — путь, узнанный до подмены файлов (после переименования current_exe() даёт имя .old).
fn spawn_new_instance(exe: &Path) {
    let mut cmd = std::process::Command::new(exe);
    cmd.arg("--after-update");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0000_0008 | 0x0000_0200); // DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP
    }
    let _ = cmd.spawn();
}

/// Сторож пробной версии веб-части: если за TRIAL_TIMEOUT_SECS страница не подтвердила запуск (appReady), версия откатывается и страница перезагружается.
fn arm_watchdog(web: Arc<webupdate::Updater>, proxy: EventLoopProxy<UserEvent>) {
    let _ = std::thread::Builder::new().name("web-trial-watchdog".to_string()).spawn(move || {
        std::thread::sleep(Duration::from_secs(TRIAL_TIMEOUT_SECS));
        if web.has_trial() && web.fail_trial(&format!("страница не подтвердила запуск за {TRIAL_TIMEOUT_SECS} с при открытом окне")) {
            let _ = proxy.send_event(UserEvent::Reload);
        }
    });
}

/// Нажатие на карточку острова или «развернуть» в плавающем окне: окно приложения вперёд и на вкладку с видео.
/// id вкладки уже проверен usertabs::UtabBridge (safe_id).
fn island_action(window: &tao::window::Window, webview: &wry::WebView, action: island::Action) {
    let (show, code) = match action {
        island::Action::None => return,
        island::Action::OpenTab(id) => (true, format!("window.__ltOpenTab&&window.__ltOpenTab('utab_{id}')")),
        island::Action::Show(code) => (true, code),
        island::Action::Eval(code) => (false, code),
        // остальное выполняет сам цикл окна
        _ => return,
    };
    if !show {
        let _ = webview.evaluate_script(&code);
        return;
    }
    window.set_visible(true);
    window.set_minimized(false);
    window.set_focus();
    let _ = webview.evaluate_script(&code);
}

/// Системное окно с сообщением: когда WebView2 нет, показать что-то другое нечем.
#[cfg(windows)]
fn error_box(text: &str) {
    #[link(name = "user32")]
    extern "system" {
        fn MessageBoxW(owner: *mut std::ffi::c_void, text: *const u16, caption: *const u16, flags: u32) -> i32;
    }
    const ICON_ERROR: u32 = 0x10;
    let wide = |s: &str| s.encode_utf16().chain(Some(0)).collect::<Vec<u16>>();
    let (text, caption) = (wide(text), wide(APP_TITLE));
    // SAFETY: обе строки завершены нулём и живут до конца вызова.
    unsafe {
        MessageBoxW(std::ptr::null_mut(), text.as_ptr(), caption.as_ptr(), ICON_ERROR);
    }
}

#[cfg(not(windows))]
fn error_box(text: &str) {
    eprintln!("{text}");
}

fn main() -> wry::Result<()> {
    let args: Vec<String> = std::env::args().collect();
    let after_update = args.iter().any(|a| a == "--after-update");
    // Запуск «в трей» (автозапуск вместе с Windows): окно не показывается, работают напоминания и опрос группы.
    let start_hidden = args.iter().any(|a| a == system::TRAY_ARG);
    // Новый exe запускается, пока старый ещё закрывается: даём ему освободить папку данных WebView2.
    if after_update {
        std::thread::sleep(Duration::from_millis(1500));
    }
    // Одно окно на пользователя: второй запуск просит уже работающий экземпляр показать окно и завершается.
    let retry = if after_update { Duration::from_secs(15) } else { Duration::ZERO };
    let lock_listener = match instance::acquire(instance::local_addr(instance::PORT), !start_hidden, retry) {
        instance::Role::Secondary => return Ok(()),
        instance::Role::Primary(l) => Some(l),
        instance::Role::NoLock => None,
    };
    let exe_path = std::env::current_exe().unwrap_or_else(|_| PathBuf::from(selfupdate::EXE_NAME));
    selfupdate::cleanup_old_in_background(&exe_path);

    let base = base_dir();
    let web = webupdate::Updater::new(base.join("web"), builtin_www());
    let app = selfupdate::SelfUpdater::new(base.join("app-update"), exe_path.clone());
    // Какая папка раздаётся в этом запуске: активная скачанная версия веб-части или встроенный www/.
    let serve_root: Arc<RwLock<PathBuf>> = Arc::new(RwLock::new(web.start_launch()));

    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let proxy = event_loop.create_proxy();
    // Из фоновых потоков (тосты, значок в трее, второй запуск) события в окно уходят через Mutex: так замыкание точно Send + Sync.
    let shared_proxy = Mutex::new(proxy.clone());
    let send: Arc<dyn Fn(UserEvent) + Send + Sync> = Arc::new(move |e| {
        if let Ok(p) = shared_proxy.lock() {
            let _ = p.send_event(e);
        }
    });
    if let Some(listener) = lock_listener {
        let s = Arc::clone(&send);
        instance::serve(listener, move || s(UserEvent::Show));
    }

    // Плавающие часы: настройки и мост страницы; само окно создаётся в цикле.
    let clock_send = Arc::clone(&send);
    let clock_bridge = clock::ClockBridge::new(&base, Arc::new(move |m| clock_send(UserEvent::Clock(m))));
    let mut floating_clock = clock::Clock::new(Arc::clone(&clock_bridge), &base);

    // Значок в трее. Не получился — окно закрывается по-настоящему и при запуске `--tray` всё равно показывается, иначе приложение стало бы недоступным.
    let tray_send = Arc::clone(&send);
    let tray = tray::Tray::build(system::autostart_enabled(), clock_bridge.enabled(), Arc::new(move |a| tray_send(UserEvent::Tray(a))));
    let tray_ok = tray.is_some();
    let show_window = !start_hidden || !tray_ok;

    // Уведомления и фон (этап 3): планировщик напоминаний и опрос общих задач живут в процессе, пока он запущен (в том числе при скрытом окне).
    let app_id = if system::register_aumid(notify::APP_ID, APP_TITLE) { notify::APP_ID } else { notify::FALLBACK_APP_ID };
    let out_send = Arc::clone(&send);
    let notifier = notify::Notifier::new(
        base.join(notify::FILE_NAME),
        app_id,
        show_window,
        Box::new(move |o| match o {
            notify::Outbound::WakePage => out_send(UserEvent::Script(WAKE_PAGE_SCRIPT.to_string())),
            notify::Outbound::ShowWindow => out_send(UserEvent::Show),
            notify::Outbound::AlarmsChanged => out_send(UserEvent::Script("window.dispatchEvent(new Event('lt-alarms-changed'))".to_string())),
        }),
    );
    notifier.start();

    // Обмен по Wi-Fi (этап 5): скрипты на страницу уходят через то же окно, что и ответы моста; ScriptAck — с разбором результата.
    let lan_send = Arc::clone(&send);
    let lan = lansync::LanSync::new(
        base.join(lansync::KNOWN_FILE),
        Arc::new(move |js: String, done: Option<Box<dyn FnOnce(String) + Send>>| match done {
            Some(cb) => lan_send(UserEvent::ScriptAck(js, cb)),
            None => lan_send(UserEvent::Script(js)),
        }),
    );

    // Музыка (этап 5): папка, список, файлы; после выбора папки страница узнаёт об этом через window.__ltOnMusicFolder (music.js).
    let music = music::MusicStore::new(base.join(music::CONFIG_FILE));
    let music_send = Arc::clone(&send);
    let on_music_picked: Arc<dyn Fn(bool) + Send + Sync> = Arc::new(move |ok: bool| {
        music_send(UserEvent::Script(format!("try{{window.__ltOnMusicFolder&&window.__ltOnMusicFolder({});}}catch(e){{}}", ok)));
    });

    // Вкладка Claude (этап 6, шаг 1): мост принимает команды от страницы, Panel (в потоке окна) двигает дочернюю WebView2 с отдельным профилем.
    let claude_send = Arc::clone(&send);
    let claude_bridge = claude::ClaudeBridge::new(Arc::new(move |c: claude::Cmd| claude_send(UserEvent::Claude(c))));
    let mut claude_panel = claude::Panel::new(claude_bridge.state(), claude_bridge.hub(), base.clone());
    claude_bridge.load(&base);
    claude_bridge.start_ticker();

    // Вкладки-сайты ряда «Интернет»: мост принимает команды, Panel в потоке окна держит дочерние WebView2.
    let sites_send = Arc::clone(&send);
    let sites_bridge = usertabs::UtabBridge::new(&base, Arc::new(move |c: usertabs::Cmd| sites_send(UserEvent::Sites(c))));
    {
        let (prefix, script) = sites_bridge.menu_setup();
        let send = Arc::clone(&send);
        claude_panel.set_menu((prefix, script, Arc::new(move |tab: String, msg: String| send(UserEvent::Sites(usertabs::Cmd::Menu(format!("claude:{tab}"), msg))))));
    }
    let mut sites_panel = sites_bridge.panel(&base);

    // Отложенные загрузки: очереди, расписание и сеть Wi-Fi живут в процессе, в том числе при скрытом окне.
    let deferred = deferred::DeferredStore::new(base.join(deferred::FILE_NAME), deferred::downloads_dir());
    deferred.start();

    let script_send = Arc::clone(&send);
    folders::init(base.join("folders.json"), deferred::downloads_dir(), Arc::new(move |js| script_send(UserEvent::Script(js))));
    let download_send = Arc::clone(&send);
    downloads::init(deferred::downloads_dir(), Arc::new(move |m| download_send(UserEvent::Download(m))));
    let download_base = base.clone();
    let mut download_dialog: Option<downloads::Dialog> = None;
    let mut download_asks: Vec<String> = Vec::new();

    let builder = WindowBuilder::new();
    // значок из ресурса exe (icon.ico, его кладёт build.rs)
    #[cfg(windows)]
    let builder = {
        use tao::dpi::PhysicalSize;
        use tao::platform::windows::{IconExtWindows, WindowBuilderExtWindows};
        use tao::window::Icon;
        builder
            .with_window_icon(Icon::from_resource(1, Some(PhysicalSize::new(32, 32))).ok())
            .with_taskbar_icon(Icon::from_resource(1, Some(PhysicalSize::new(256, 256))).ok())
    };
    let window = builder
        .with_title(APP_TITLE)
        .with_inner_size(LogicalSize::new(1200.0, 800.0))
        .with_min_inner_size(LogicalSize::new(480.0, 600.0))
        .with_visible(show_window)
        .build(&event_loop)
        .expect("не удалось создать окно");

    let mut context = WebContext::new(Some(data_dir()));

    // Файлы задач и заметок (этап 2а): папка на диске, ключ запуска для синхронного моста и скрипт, который кладёт мост в страницы origin lt.localhost.
    let tf = Arc::new(taskfiles::TaskFileStore::new(base.join(taskfiles::DIR_NAME)));
    lan.set_files(Arc::clone(&tf));
    let bridge_token = taskfiles::new_token();
    let sync_script = taskfiles::sync_init_script(&bridge_token);
    let notify_script = notify::init_script(&bridge_token);
    let lan_script = lansync::init_script(&bridge_token);
    let music_script = music::init_script(&bridge_token);
    let claude_script = claude::init_script(&bridge_token);
    let sites_script = usertabs::init_script(&bridge_token);
    let deferred_script = deferred::init_script(&bridge_token);
    let protocol_deferred = Arc::clone(&deferred);
    let clock_script = clock::init_script(&bridge_token);
    let protocol_clock = Arc::clone(&clock_bridge);
    let protocol_sites = Arc::clone(&sites_bridge);
    let protocol_music = Arc::clone(&music);
    let protocol_picked = Arc::clone(&on_music_picked);
    let protocol_claude = Arc::clone(&claude_bridge);
    let protocol_tf = Arc::clone(&tf);
    let protocol_nt = Arc::clone(&notifier);
    let protocol_lan = Arc::clone(&lan);
    let protocol_token = bridge_token.clone();
    let protocol_root = Arc::clone(&serve_root);
    let ipc_root = Arc::clone(&serve_root);
    let ipc_proxy = proxy.clone();
    let ipc_web = Arc::clone(&web);
    let ipc_app = Arc::clone(&app);
    // Из фонового потока (установка exe) событие в окно отправляется через Mutex: так замыкание точно Send + Sync.
    let applied_proxy = Mutex::new(proxy.clone());
    let ipc_applied: Arc<dyn Fn() + Send + Sync> = Arc::new(move || {
        if let Ok(p) = applied_proxy.lock() {
            let _ = p.send_event(UserEvent::ExitForUpdate);
        }
    });

    let webview = WebViewBuilder::with_web_context(&mut context)
        // Щипок тачпада и Ctrl+колесо доходят до страницы (wheel с ctrlKey) только при включённом масштабе WebView2; сам масштаб страницы гасит hotkeys.js
        .with_hotkeys_zoom(true)
        // F12 / Ctrl+Shift+I / правая кнопка -> «Проверить»: консоль нужна для отладки моста, пока приложение в разработке.
        .with_devtools(true)
        .with_initialization_script(bridge::INIT_SCRIPT)
        .with_initialization_script(&sync_script)
        .with_initialization_script(&notify_script)
        .with_initialization_script(&lan_script)
        .with_initialization_script(&music_script)
        .with_initialization_script(&claude_script)
        .with_initialization_script(&sites_script)
        .with_initialization_script(&deferred_script)
        .with_initialization_script(&clock_script)
        // круговое меню «Вставить» читает буфер обмена без запроса разрешения
        .with_clipboard(true)
        .with_custom_protocol(assets::SCHEME.to_string(), move |_id, request| serve(&protocol_root, &protocol_tf, &protocol_nt, &protocol_lan, &protocol_music, &protocol_picked, &protocol_claude, &protocol_sites, &protocol_deferred, &protocol_clock, &protocol_token, &request))
        .with_ipc_handler(move |req: Request<String>| {
            let call = match bridge::parse_call(req.body()) {
                Ok(c) => c,
                Err(_) => return, // не наше сообщение: игнорируем
            };
            let mut reload = false;
            let result = if updates::is_update_method(&call.method) {
                let (res, effect) = updates::handle(&call, &ipc_web, &ipc_app, &ipc_applied);
                reload = effect == updates::UpdEffect::Reload;
                res
            } else {
                let root = ipc_root.read().unwrap_or_else(|e| e.into_inner()).clone();
                let info = shell_info(&root);
                let outcome = bridge::dispatch(&call, &info);
                match &outcome.effect {
                    bridge::Effect::OpenExternal(url) => open_external(url),
                    bridge::Effect::Fullscreen(on) => {
                        let _ = ipc_proxy.send_event(UserEvent::Fullscreen(*on));
                    }
                    bridge::Effect::None => {}
                }
                outcome.result
            };
            let _ = ipc_proxy.send_event(UserEvent::Script(bridge::reply_script(call.id, &result)));
            if reload {
                let _ = ipc_proxy.send_event(UserEvent::Reload);
            }
        })
        // Свои адреса остаются в окне, внешние уходят в браузер по умолчанию.
        .with_navigation_handler(|url| {
            if url.starts_with("http://lt.localhost/") || url == "about:blank" || url.starts_with("blob:") || url.starts_with("data:") {
                true
            } else {
                if bridge::is_safe_external_url(&url) {
                    open_external(&url);
                }
                false
            }
        })
        .with_url(assets::START_URL)
        .build(&window)
        .map_err(|e| {
            error_box(&format!("Не удалось открыть окно: {e}\n\nНужен Microsoft Edge WebView2 Runtime:\nhttps://developer.microsoft.com/microsoft-edge/webview2/"));
            e
        })?;
    traffic::watch(&webview, "Приложение и облако");

    if web.has_trial() {
        arm_watchdog(Arc::clone(&web), proxy.clone());
    }
    web.spawn_background();

    let mut fullscreen = fullscreen::Fullscreen::default();
    // Остров видео: не создался — приложение работает без него.
    let island_send = Arc::clone(&send);
    let feed_send = Arc::clone(&send);
    let island_start = island::Island::new(&event_loop, &base, Arc::new(move |m| island_send(UserEvent::Island(m))));
    let mut island = island_start.map_err(|e| island::log(&base.join(island::LOG_FILE), &e)).ok();

    let island_hub = claude_bridge.hub();
    let island_downloads = Arc::clone(&deferred);

    // часы включены с прошлого запуска — окно появится и при запуске в трей
    if clock_bridge.enabled() {
        let _ = proxy.send_event(UserEvent::Clock(clock::Msg::Sync));
    }

    let toast_proxy = Mutex::new(proxy.clone());
    claude::set_page(Box::new(move |js| {
        if let Ok(p) = toast_proxy.lock() {
            let _ = p.send_event(UserEvent::Script(js));
        }
    }));
    let keys_proxy = proxy.clone();
    volkeys::start(move |hint| {
        let _ = keys_proxy.send_event(UserEvent::VolumeHint(hint));
    });

    event_loop.run(move |event, target, control_flow| {
        // Раз в полсекунды сверяем, на переднем ли плане окно (tao не присылает надёжных событий фокуса, когда фокус у WebView2).
        *control_flow = ControlFlow::WaitUntil(Instant::now() + Duration::from_millis(500));
        match event {
            // идёт анимация острова — проход только двигает его форму, остальная сверка подождёт доли секунды
            Event::MainEventsCleared if island.as_mut().is_some_and(|i| i.frame()) => {
                *control_flow = ControlFlow::WaitUntil(Instant::now() + Duration::from_millis(16));
            }
            Event::MainEventsCleared => {
                fullscreen.video(&window, sites_panel.is_full()); // плеер на сайте
                sites_panel.fit(&window);
                fullscreen.fit(&window);
                notifier.set_foreground(window.is_visible() && !window.is_minimized() && window.is_focused());
                if let Some(i) = island.as_mut() {
                    i.tick(&window, &mut sites_panel);
                    if i.take_feed_due() {
                        let agents = claude_hub::lock(&island_hub).island_runs(claude_hub::now_ms());
                        let mut list = island_downloads.island();
                        list.extend(downloads::island());
                        i.set_native(agents, list);
                        let back = Arc::clone(&feed_send);
                        let _ = webview.evaluate_script_with_callback(island::FEED_JS, move |raw| back(UserEvent::Island(island::Msg::Feed(raw))));
                    }
                    if i.animating() {
                        *control_flow = ControlFlow::WaitUntil(Instant::now() + Duration::from_millis(16));
                    }
                }
                floating_clock.tick();
                let pill = island.as_ref().and_then(|i| i.pill());
                let side = floating_clock.merge(pill);
                if let Some(i) = island.as_mut() {
                    i.set_merge(side);
                }
            }
            Event::UserEvent(UserEvent::Island(msg)) => {
                if let Some(i) = island.as_mut() {
                    match i.on_msg(&window, &mut sites_panel, msg) {
                        island::Action::Agent { next: true, tab, .. } => claude_panel.agent_next(&tab),
                        island::Action::Agent { req, .. } => claude_hub::lock(&island_hub).toggle_renew(&req),
                        island::Action::Download { cmd, id } if id.starts_with("n-") => downloads::island_command(&id, cmd),
                        island::Action::Download { cmd, id } => island_downloads.island_command(&id, cmd),
                        island::Action::OpenFile(name) => island_downloads.open_file(&name),
                        action => island_action(&window, &webview, action),
                    }
                }
            }
            Event::UserEvent(UserEvent::Download(msg)) => {
                match msg {
                    downloads::Msg::Start { source, url, name } => {
                        let cookies = match source.split_once(':') {
                            Some(("claude", id)) => claude_panel.cookies(id, &url),
                            Some(("site", id)) => sites_panel.cookies(id, &url),
                            _ => String::new(),
                        };
                        downloads::begin(url, name, cookies);
                    }
                    downloads::Msg::Ask(id) => download_asks.push(id),
                    downloads::Msg::Choice(id, cmd) => {
                        downloads::choose(&id, &cmd);
                        if download_dialog.as_ref().is_some_and(|d| d.id() == id) {
                            download_dialog = None;
                        }
                    }
                }
                // окна выбора — по одному
                while download_dialog.is_none() && !download_asks.is_empty() {
                    let id = download_asks.remove(0);
                    download_dialog = downloads::Dialog::open(target, &download_base, id.clone());
                    if download_dialog.is_none() {
                        downloads::choose(&id, "single");
                    }
                }
            }
            Event::WindowEvent { window_id, event, .. } if download_dialog.as_ref().is_some_and(|d| d.owns(window_id)) => {
                if matches!(event, WindowEvent::CloseRequested) {
                    if let Some(d) = &download_dialog {
                        let _ = proxy.send_event(UserEvent::Download(downloads::Msg::Choice(d.id().to_string(), "cancel".to_string())));
                    }
                }
            }
            Event::UserEvent(UserEvent::Clock(clock::Msg::Sync)) => {
                floating_clock.sync(target);
                if let Some(t) = &tray {
                    t.set_clock_checked(clock_bridge.enabled());
                }
            }
            Event::UserEvent(UserEvent::Clock(clock::Msg::Ui(text))) => {
                if let clock::Action::OpenApp = floating_clock.on_msg(&text) {
                    window.set_visible(true);
                    window.set_minimized(false);
                    window.set_focus();
                }
            }
            Event::UserEvent(UserEvent::Tray(tray::TrayAction::ToggleClock)) => clock_bridge.toggle(),
            Event::UserEvent(UserEvent::Fullscreen(on)) => fullscreen.set(&window, on),
            Event::UserEvent(UserEvent::VolumeHint(hint)) => {
                let back = proxy.clone();
                let _ = webview.evaluate_script_with_callback(&volkeys::page_script(hint), move |raw| {
                    let _ = back.send_event(UserEvent::VolumeHintAt(hint, volkeys::parse_anchor(&raw)));
                });
            }
            Event::UserEvent(UserEvent::VolumeHintAt(hint, anchor)) => {
                if let Some((id, origin)) = sites_panel.hint_target(&window) {
                    let anchor = anchor.filter(|_| origin.is_some());
                    sites_panel.eval(&id, &volkeys::child_script(hint, anchor, origin.unwrap_or_default()));
                }
                if let Some(origin) = claude_panel.shown_origin() {
                    claude_panel.eval_shown(&volkeys::child_script(hint, anchor, origin));
                }
            }
            Event::UserEvent(UserEvent::Script(js)) => {
                let _ = webview.evaluate_script(&js);
            }
            Event::UserEvent(UserEvent::ScriptAck(js, done)) => {
                // evaluate_script_with_callback требует Fn: одноразовый обработчик кладём в Mutex<Option<..>> и забираем при первом вызове
                let slot = Mutex::new(Some(done));
                let _ = webview.evaluate_script_with_callback(&js, move |result: String| {
                    let taken = slot.lock().ok().and_then(|mut g| g.take());
                    if let Some(f) = taken {
                        f(result);
                    }
                });
            }
            Event::UserEvent(UserEvent::Reload) => {
                // Аналог recreate() Activity в Android: ожидающая версия становится активной, страница грузится заново из новой папки.
                let root = web.start_launch();
                *serve_root.write().unwrap_or_else(|e| e.into_inner()) = root;
                if web.has_trial() {
                    arm_watchdog(Arc::clone(&web), proxy.clone());
                }
                sites_panel.hide(); // новая страница сама покажет нужную вкладку
                let _ = webview.evaluate_script("location.reload();");
            }
            Event::UserEvent(UserEvent::Claude(cmd)) => {
                claude_panel.apply(&window, cmd);
            }
            Event::UserEvent(UserEvent::Sites(usertabs::Cmd::Eval(id, js))) if id.starts_with("claude:") => {
                claude_panel.eval(&id["claude:".len()..], &js);
            }
            Event::UserEvent(UserEvent::Sites(usertabs::Cmd::Menu(id, body))) => {
                    for act in sites_bridge.menu(&id, &body) {
                        match act {
                            sitemenu::Act::Site(js) => match id.strip_prefix("claude:") {
                                Some(tab) => claude_panel.eval(tab, &js),
                                None => sites_panel.eval(&id, &js),
                            },
                            sitemenu::Act::Page { js, kind } => {
                                let (bridge, send, id) = (Arc::clone(&sites_bridge), Arc::clone(&send), id.clone());
                                let _ = webview.evaluate_script_with_callback(&js, move |result: String| {
                                    if !kind.is_empty() {
                                        let script = bridge.menu_reply(kind, &result);
                                        send(UserEvent::Sites(usertabs::Cmd::Eval(id.clone(), script)));
                                    }
                                });
                            }
                        }
                    }
            }
            Event::UserEvent(UserEvent::Sites(cmd)) => {
                if let Some(i) = island.as_mut() {
                    match &cmd {
                        usertabs::Cmd::Show(id, ..) => i.before_show(&window, &mut sites_panel, id),
                        usertabs::Cmd::Remove(id) | usertabs::Cmd::Recreate(id) => i.before_remove(&window, &mut sites_panel, id),
                        usertabs::Cmd::Overlay(id, c) => {
                            let action = i.on_overlay(&window, &mut sites_panel, id, c);
                            island_action(&window, &webview, action);
                        }
                        _ => {}
                    }
                }
                sites_panel.apply(&window, cmd);
            }
            Event::UserEvent(UserEvent::ExitForUpdate) => {
                if let Some(i) = island.as_mut() {
                    i.shutdown(&window, &mut sites_panel);
                }
                spawn_new_instance(&exe_path);
                *control_flow = ControlFlow::Exit;
            }
            Event::UserEvent(UserEvent::Show) | Event::UserEvent(UserEvent::Tray(tray::TrayAction::Show)) => {
                window.set_visible(true);
                window.set_minimized(false);
                window.set_focus();
            }
            Event::UserEvent(UserEvent::Tray(tray::TrayAction::ToggleAutostart)) => {
                let on = system::set_autostart(!system::autostart_enabled(), &exe_path);
                if let Some(t) = &tray {
                    t.set_autostart_checked(on);
                }
            }
            Event::UserEvent(UserEvent::Tray(tray::TrayAction::Quit)) => {
                lan.stop();
                if let Some(i) = island.as_mut() {
                    i.shutdown(&window, &mut sites_panel);
                }
                *control_flow = ControlFlow::Exit;
            }
            Event::WindowEvent { window_id, event, .. } if island.as_ref().is_some_and(|i| i.owns(window_id)) => {
                if let Some(i) = island.as_mut() {
                    i.on_window_event(&window, &mut sites_panel, window_id, &event);
                }
            }
            Event::WindowEvent { window_id, .. } if floating_clock.owns(window_id) => {}
            Event::WindowEvent { window_id, event: WindowEvent::CloseRequested, .. } if window_id == window.id() => {
                sites_panel.leave_full(); // видео во весь экран не остаётся играть в спрятанном окне на весь экран
                if tray_ok {
                    // Закрытие прячет окно в трей: приложение остаётся для напоминаний. Выход — в меню значка.
                    window.set_visible(false);
                    notifier.set_foreground(false);
                } else {
                    *control_flow = ControlFlow::Exit;
                }
            }
            Event::LoopDestroyed => audio::release(),
            _ => {}
        }
    });
}
