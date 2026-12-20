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

mod assets;
mod bridge;
mod instance;
mod net;
mod notify;
mod selfupdate;
mod system;
mod taskfiles;
mod tray;
mod updates;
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
    /// Применить ожидающую версию веб-части и перезагрузить страницу.
    Reload,
    /// Новая сборка exe установлена: запустить её и закрыть это окно.
    ExitForUpdate,
    /// Показать окно из трея (клик по значку, по тосту, второй запуск программы).
    Show,
    /// Действие из меню значка в трее.
    Tray(tray::TrayAction),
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

/// `/__bridge/<метод>`: синхронные вызовы tf* (window.LifeTrackerWinSync) и nt* (window.LifeTrackerWinNotify) от страницы. Только POST и только с ключом запуска.
fn serve_sync_bridge(
    tf: &taskfiles::TaskFileStore,
    nt: &Arc<notify::Notifier>,
    token: &str,
    method: &str,
    request: &Request<Vec<u8>>,
) -> Response<Cow<'static, [u8]>> {
    let token_ok = request.headers().get("x-lt-token").and_then(|v| v.to_str().ok()) == Some(token);
    if *request.method() != wry::http::Method::POST || !token_ok {
        return respond_private(StatusCode::FORBIDDEN, "text/plain; charset=utf-8", &[], b"forbidden".to_vec());
    }
    let is_notify = notify::Notifier::is_sync_method(method);
    if !is_notify && !taskfiles::is_sync_method(method) {
        return not_found_private();
    }
    let args: Vec<Value> = match serde_json::from_slice::<Value>(request.body()) {
        Ok(Value::Array(a)) => a,
        _ => Vec::new(),
    };
    let handled = if is_notify { nt.handle_sync(method, &args) } else { tf.handle_sync(method, &args, &taskfiles::open_with_default) };
    match handled {
        Ok(v) => respond_private(StatusCode::OK, "application/json; charset=utf-8", &[], json!({ "r": v }).to_string().into_bytes()),
        Err(e) => respond_private(StatusCode::BAD_REQUEST, "text/plain; charset=utf-8", &[], e.into_bytes()),
    }
}

fn serve(root_lock: &RwLock<PathBuf>, tf: &taskfiles::TaskFileStore, nt: &Arc<notify::Notifier>, token: &str, request: &Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    let path = request.uri().path();
    if let Some(rest) = path.strip_prefix("/__tf/") {
        return serve_task_file(tf, rest, request);
    }
    if let Some(method) = path.strip_prefix("/__bridge/") {
        return serve_sync_bridge(tf, nt, token, method, request);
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

    // Значок в трее. Не получился — окно закрывается по-настоящему и при запуске `--tray` всё равно показывается, иначе приложение стало бы недоступным.
    let tray_send = Arc::clone(&send);
    let tray = tray::Tray::build(system::autostart_enabled(), Arc::new(move |a| tray_send(UserEvent::Tray(a))));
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
        }),
    );
    notifier.start();

    let window = WindowBuilder::new()
        .with_title(APP_TITLE)
        .with_inner_size(LogicalSize::new(1200.0, 800.0))
        .with_min_inner_size(LogicalSize::new(480.0, 600.0))
        .with_visible(show_window)
        .build(&event_loop)
        .expect("не удалось создать окно");

    let mut context = WebContext::new(Some(data_dir()));

    // Файлы задач и заметок (этап 2а): папка на диске, ключ запуска для синхронного моста и скрипт, который кладёт мост в страницы origin lt.localhost.
    let tf = Arc::new(taskfiles::TaskFileStore::new(base.join(taskfiles::DIR_NAME)));
    let bridge_token = taskfiles::new_token();
    let sync_script = taskfiles::sync_init_script(&bridge_token);
    let notify_script = notify::init_script(&bridge_token);
    let protocol_tf = Arc::clone(&tf);
    let protocol_nt = Arc::clone(&notifier);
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
        // F12 / Ctrl+Shift+I / правая кнопка -> «Проверить»: консоль нужна для отладки моста, пока приложение в разработке.
        .with_devtools(true)
        .with_initialization_script(bridge::INIT_SCRIPT)
        .with_initialization_script(&sync_script)
        .with_initialization_script(&notify_script)
        .with_custom_protocol(assets::SCHEME.to_string(), move |_id, request| serve(&protocol_root, &protocol_tf, &protocol_nt, &protocol_token, &request))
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
                if let bridge::Effect::OpenExternal(url) = &outcome.effect {
                    open_external(url);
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
        .build(&window)?;

    if web.has_trial() {
        arm_watchdog(Arc::clone(&web), proxy.clone());
    }
    web.spawn_background();

    event_loop.run(move |event, _target, control_flow| {
        // Раз в полсекунды сверяем, на переднем ли плане окно (tao не присылает надёжных событий фокуса, когда фокус у WebView2).
        *control_flow = ControlFlow::WaitUntil(Instant::now() + Duration::from_millis(500));
        match event {
            Event::MainEventsCleared => {
                notifier.set_foreground(window.is_visible() && !window.is_minimized() && window.is_focused());
            }
            Event::UserEvent(UserEvent::Script(js)) => {
                let _ = webview.evaluate_script(&js);
            }
            Event::UserEvent(UserEvent::Reload) => {
                // Аналог recreate() Activity в Android: ожидающая версия становится активной, страница грузится заново из новой папки.
                let root = web.start_launch();
                *serve_root.write().unwrap_or_else(|e| e.into_inner()) = root;
                if web.has_trial() {
                    arm_watchdog(Arc::clone(&web), proxy.clone());
                }
                let _ = webview.evaluate_script("location.reload();");
            }
            Event::UserEvent(UserEvent::ExitForUpdate) => {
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
                *control_flow = ControlFlow::Exit;
            }
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => {
                if tray_ok {
                    // Закрытие прячет окно в трей: приложение остаётся для напоминаний. Выход — в меню значка.
                    window.set_visible(false);
                    notifier.set_foreground(false);
                } else {
                    *control_flow = ControlFlow::Exit;
                }
            }
            _ => {}
        }
    });
}
