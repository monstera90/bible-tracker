// Версия: 1.0 (22.12) — счётчик трафика по часам: страницы WebView2 (DevTools Network) и скачанные файлы.
use std::collections::BTreeMap;
use std::sync::Mutex;
use std::time::{Instant, SystemTime, UNIX_EPOCH};

type Data = BTreeMap<(u64, String), u64>;
static STATE: Mutex<Option<(Data, Instant)>> = Mutex::new(None);
const KEEP_MS: u64 = 14 * 86_400_000;

fn file() -> std::path::PathBuf {
    std::path::PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default()).join("LifeTracker").join("traffic.json")
}

fn with<T>(f: impl FnOnce(&mut Data, &mut Instant) -> T) -> T {
    let mut g = STATE.lock().unwrap_or_else(|e| e.into_inner());
    let (d, saved) = g.get_or_insert_with(|| {
        let list: Vec<(u64, String, u64)> = std::fs::read(file()).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
        (list.into_iter().map(|(h, c, n)| ((h, c), n)).collect(), Instant::now())
    });
    f(d, saved)
}

fn list(d: &Data) -> Vec<(u64, String, u64)> {
    d.iter().map(|((h, c), n)| (*h, c.clone(), *n)).collect()
}

fn save(d: &Data) {
    if let Ok(s) = serde_json::to_vec(&list(d)) {
        let _ = std::fs::write(file(), s);
    }
}

pub fn add(cat: &str, bytes: u64) {
    let now = SystemTime::now().duration_since(UNIX_EPOCH).map(|t| t.as_millis() as u64).unwrap_or(0);
    with(|d, saved| {
        *d.entry((now - now % 3_600_000, cat.to_string())).or_insert(0) += bytes;
        if saved.elapsed().as_secs() >= 30 {
            d.retain(|k, _| k.0 + KEEP_MS > now);
            save(d);
            *saved = Instant::now();
        }
    })
}

pub fn snapshot() -> Vec<(u64, String, u64)> {
    with(|d, _| {
        save(d);
        list(d)
    })
}

/// Подписка на сетевые события одной WebView2. Адреса самого приложения (lt.localhost) не считаются.
#[cfg(windows)]
pub fn watch(view: &wry::WebView, cat: &'static str) {
    use std::cell::RefCell;
    use std::collections::HashSet;
    use std::rc::Rc;
    use webview2_com::{take_pwstr, CallDevToolsProtocolMethodCompletedHandler, DevToolsProtocolEventReceivedEventHandler};
    use windows_core::{HSTRING, PWSTR};
    use wry::WebViewExtWindows;

    let local: Rc<RefCell<HashSet<String>>> = Rc::default();
    // SAFETY: вызовы COM в потоке окна, где создана эта WebView2.
    let _ = unsafe {
        (|| -> windows_core::Result<()> {
            let core = view.controller().CoreWebView2()?;
            for event in ["Network.requestWillBeSent", "Network.loadingFinished"] {
                let local = Rc::clone(&local);
                let finished = event == "Network.loadingFinished";
                let mut token = Default::default();
                core.GetDevToolsProtocolEventReceiver(&HSTRING::from(event))?.add_DevToolsProtocolEventReceived(
                    &DevToolsProtocolEventReceivedEventHandler::create(Box::new(move |_, args| {
                        let Some(args) = args else { return Ok(()) };
                        let mut raw = PWSTR::null();
                        args.ParameterObjectAsJson(&mut raw)?;
                        let v: serde_json::Value = serde_json::from_str(&take_pwstr(raw)).unwrap_or_default();
                        let id = v["requestId"].as_str().unwrap_or("").to_string();
                        if !finished {
                            if v["request"]["url"].as_str().is_some_and(|u| u.starts_with("http://lt.localhost/")) {
                                local.borrow_mut().insert(id);
                            }
                        } else if !local.borrow_mut().remove(&id) {
                            add(cat, v["encodedDataLength"].as_f64().unwrap_or(0.0) as u64);
                        }
                        Ok(())
                    })),
                    &mut token,
                )?;
            }
            core.CallDevToolsProtocolMethod(
                &HSTRING::from("Network.enable"),
                &HSTRING::from("{}"),
                &CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(()))),
            )
        })()
    };
}

#[cfg(not(windows))]
pub fn watch(_: &wry::WebView, _: &'static str) {}
