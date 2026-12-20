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
mod net;
mod selfupdate;
mod updates;
mod webupdate;

use std::borrow::Cow;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, RwLock};
use std::time::Duration;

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
}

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

fn serve(root_lock: &RwLock<PathBuf>, request: &Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    let root = root_lock.read().unwrap_or_else(|e| e.into_inner()).clone();
    let path = request.uri().path();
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
    // Новый exe запускается, пока старый ещё закрывается: даём ему освободить папку данных WebView2.
    if std::env::args().any(|a| a == "--after-update") {
        std::thread::sleep(Duration::from_millis(1500));
    }
    let exe_path = std::env::current_exe().unwrap_or_else(|_| PathBuf::from(selfupdate::EXE_NAME));
    selfupdate::cleanup_old_in_background(&exe_path);

    let base = base_dir();
    let web = webupdate::Updater::new(base.join("web"), builtin_www());
    let app = selfupdate::SelfUpdater::new(base.join("app-update"), exe_path.clone());
    // Какая папка раздаётся в этом запуске: активная скачанная версия веб-части или встроенный www/.
    let serve_root: Arc<RwLock<PathBuf>> = Arc::new(RwLock::new(web.start_launch()));

    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let proxy = event_loop.create_proxy();

    let window = WindowBuilder::new()
        .with_title(APP_TITLE)
        .with_inner_size(LogicalSize::new(1200.0, 800.0))
        .with_min_inner_size(LogicalSize::new(480.0, 600.0))
        .build(&event_loop)
        .expect("не удалось создать окно");

    let mut context = WebContext::new(Some(data_dir()));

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
        .with_custom_protocol(assets::SCHEME.to_string(), move |_id, request| serve(&protocol_root, &request))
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
        *control_flow = ControlFlow::Wait;
        match event {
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
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => {
                *control_flow = ControlFlow::Exit;
            }
            _ => {}
        }
    });
}
