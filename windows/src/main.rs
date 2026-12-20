// Версия: 1.0 (20.12) — каркас Windows-клиента LifeTracker (Rust + WebView2).
// Идея та же, что у Android-оболочки: нативное окно + WebView, в котором работает ТА ЖЕ веб-часть (index.html, my.js, ...),
// без её копии и переписывания. Веб-часть лежит рядом с exe в папке www/ (её кладёт туда workflow windows.yml
// тем же скриптом tools/android_prepare.py, что и для APK), раздаётся под адресом http://lt.localhost/ без сети.
// Нативные возможности подключаются по одной через мост (bridge.rs) — см. PLAN_WINDOWS.md.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod assets;
mod bridge;

use std::borrow::Cow;
use std::path::PathBuf;

use serde_json::{json, Value};
use tao::dpi::LogicalSize;
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tao::window::WindowBuilder;
use wry::http::{Request, Response, StatusCode};
use wry::{WebContext, WebViewBuilder};

const APP_TITLE: &str = "LifeTracker";

enum UserEvent {
    /// Выполнить JS на странице (ответ моста).
    Script(String),
}

/// Папка с веб-частью: рядом с exe (www/), для разработки можно переопределить переменной LT_WWW.
fn www_root() -> PathBuf {
    if let Some(p) = std::env::var_os("LT_WWW") {
        return PathBuf::from(p);
    }
    let exe = std::env::current_exe().unwrap_or_else(|_| PathBuf::from("."));
    exe.parent().unwrap_or_else(|| std::path::Path::new(".")).join("www")
}

/// Папка данных WebView (localStorage, IndexedDB, OPFS): %LOCALAPPDATA%\LifeTracker\webview.
fn data_dir() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);
    base.join("LifeTracker").join("webview")
}

fn web_version(root: &std::path::Path) -> Option<String> {
    let raw = std::fs::read_to_string(root.join("version.json")).ok()?;
    let v: Value = serde_json::from_str(&raw).ok()?;
    v.get("version").and_then(|x| x.as_str()).map(|s| s.to_string())
}

fn shell_info(root: &std::path::Path) -> Value {
    json!({
        "platform": "windows",
        "shellVersion": env!("CARGO_PKG_VERSION"),
        "webVersion": web_version(root),
    })
}

fn respond(status: StatusCode, mime: &str, body: Vec<u8>) -> Response<Cow<'static, [u8]>> {
    Response::builder()
        .status(status)
        .header("Content-Type", mime)
        .header("Access-Control-Allow-Origin", "*")
        .body(Cow::Owned(body))
        .expect("ответ собирается из корректных частей")
}

fn serve(root: &std::path::Path, request: &Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    let path = request.uri().path();
    let Some(file) = assets::resolve(root, path) else {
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

fn main() -> wry::Result<()> {
    let root = www_root();
    let info = shell_info(&root);

    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let proxy = event_loop.create_proxy();

    let window = WindowBuilder::new()
        .with_title(APP_TITLE)
        .with_inner_size(LogicalSize::new(1200.0, 800.0))
        .with_min_inner_size(LogicalSize::new(480.0, 600.0))
        .build(&event_loop)
        .expect("не удалось создать окно");

    let mut context = WebContext::new(Some(data_dir()));

    let serve_root = root.clone();
    let ipc_info = info.clone();
    let ipc_proxy = proxy.clone();

    let webview = WebViewBuilder::new_with_web_context(&mut context)
        .with_initialization_script(bridge::INIT_SCRIPT)
        .with_custom_protocol(assets::SCHEME.to_string(), move |_id, request| serve(&serve_root, &request))
        .with_ipc_handler(move |req: Request<String>| {
            let call = match bridge::parse_call(req.body()) {
                Ok(c) => c,
                Err(_) => return, // не наше сообщение: игнорируем
            };
            let outcome = bridge::dispatch(&call, &ipc_info);
            if let bridge::Effect::OpenExternal(url) = &outcome.effect {
                open_external(url);
            }
            let _ = ipc_proxy.send_event(UserEvent::Script(bridge::reply_script(call.id, &outcome.result)));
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
        .with_new_window_req_handler(|url| {
            if bridge::is_safe_external_url(&url) {
                open_external(&url);
            }
            false
        })
        .with_url(assets::START_URL)
        .build(&window)?;

    event_loop.run(move |event, _target, control_flow| {
        *control_flow = ControlFlow::Wait;
        match event {
            Event::UserEvent(UserEvent::Script(js)) => {
                let _ = webview.evaluate_script(&js);
            }
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => {
                *control_flow = ControlFlow::Exit;
            }
            _ => {}
        }
    });
}
