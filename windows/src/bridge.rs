// Версия: 3.4 (30.12) — методы buildRun, buildState, buildStop (localbuild.rs). Откат: bridge.rs 3.3.
// Версия: 3.3 (29.12) — методы getAudioOutput, setAudioOutput (audio.rs). Откат: bridge.rs 3.2.
// Версия: 3.2 (25.12) — методы socketsHttpStart, socketsHttpResult (sockets.rs, вкладка «Розетки»). Откат: bridge.rs 3.1.
// Версия: 3.1 (25.12) — методы adblockGet, adblockSave (adblock.rs). Откат: bridge.rs 3.0.
// Версия: 3.0 (25.12) — метод dnsTest. Откат: bridge.rs 2.0.
// Версия: 2.0 (25.12) — методы dnsApply, dnsReset, dnsState (dns.rs). Откат: bridge.rs 1.3.
// Версия: 1.3 (24.12) — метод setThemeColor: без белой вспышки в тёмной теме: фон WebView сайта берёт цвет темы. Откат: bridge.rs 1.2.
// Версия: 1.2 (21.12)
// Версия: 1.0 (20.12) — мост «страница -> оболочка» для Windows-клиента.
// Android даёт странице синхронный объект window.LifeTrackerNative (JavascriptInterface). В WebView2 синхронных вызовов нет,
// поэтому здесь свой, асинхронный мост под ДРУГИМ именем — window.LifeTrackerWin. Объект window.LifeTrackerNative на Windows
// намеренно НЕ создаётся: my.js и native-shell.js по его наличию решают, что они в APK, и вызывают методы без проверки.
// Страница и оболочка общаются JSON-сообщениями: { "id": 1, "method": "getAppInfo", "args": [...] }.
// Здесь только разбор и ответы (без окна), чтобы это проверялось `cargo test`.

use serde::Deserialize;
use serde_json::{json, Value};
use std::sync::atomic::{AtomicU32, Ordering};

/// Фон дочерних WebView2 (вкладки «Claude» и «Интернет») до первой отрисовки, 0xRRGGBB.
static PAGE_BG: AtomicU32 = AtomicU32::new(0xFF_FFFF);

pub fn page_background() -> (u8, u8, u8, u8) {
    let [_, r, g, b] = PAGE_BG.load(Ordering::Relaxed).to_be_bytes();
    (r, g, b, 255)
}

/// Фон по цвету темы «#rrggbb»: тёмный берётся как есть, любой светлый (или непонятный) — белый.
/// Порог яркости 0.035 тот же, что в APK (SiteBackdrop): шапки тёмных тем темнее, светлых — светлее.
fn site_background(css: &str) -> u32 {
    let hex = css.trim().strip_prefix('#').filter(|h| h.len() == 6);
    let Some(c) = hex.and_then(|h| u32::from_str_radix(h, 16).ok()) else { return 0xFF_FFFF };
    let lin = |shift: u32| {
        let v = f64::from((c >> shift) & 0xFF) / 255.0;
        if v <= 0.04045 { v / 12.92 } else { ((v + 0.055) / 1.055).powf(2.4) }
    };
    if 0.2126 * lin(16) + 0.7152 * lin(8) + 0.0722 * lin(0) < 0.035 { c } else { 0xFF_FFFF }
}

fn set_theme_color(css: &str) {
    let c = site_background(css);
    PAGE_BG.store(c, Ordering::Relaxed);
    // WebView2 читает переменную при создании контроллера — раньше, чем до него дойдёт свойство фона.
    std::env::set_var("WEBVIEW2_DEFAULT_BACKGROUND_COLOR", format!("FF{c:06X}"));
}

/// Скрипт, который оболочка вставляет в каждую страницу до её собственных скриптов.
pub const INIT_SCRIPT: &str = r#"
(function () {
  if (window.LifeTrackerWin) return;
  var pending = Object.create(null);
  var seq = 0;
  window.__ltWinReply = function (id, ok, payload) {
    var p = pending[id];
    if (!p) return;
    delete pending[id];
    if (ok) p.resolve(payload); else p.reject(new Error(String(payload)));
  };
  window.LifeTrackerWin = {
    platform: "windows",
    pinchZoom: true, // масштаб WebView2 включён (main.rs: with_hotkeys_zoom) — щипок тачпада приходит как wheel с ctrlKey
    call: function (method, args) {
      return new Promise(function (resolve, reject) {
        var id = ++seq;
        pending[id] = { resolve: resolve, reject: reject };
        try {
          window.ipc.postMessage(JSON.stringify({ id: id, method: String(method), args: args || [] }));
        } catch (e) {
          delete pending[id];
          reject(e);
        }
      });
    }
  };
  // Внешние ссылки (target=_blank, window.open) открываются в браузере по умолчанию, а не в новом окне WebView2.
  function external(u) {
    return typeof u === "string" && /^https?:\/\//i.test(u) && u.indexOf("://lt.localhost") < 0;
  }
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[target=_blank]") : null;
    if (a && external(a.href)) {
      e.preventDefault();
      window.LifeTrackerWin.call("openExternal", [a.href]).catch(function () {});
    }
  }, true);
  var origOpen = window.open;
  window.open = function (u) {
    if (external(String(u || ""))) {
      window.LifeTrackerWin.call("openExternal", [String(u)]).catch(function () {});
      return null;
    }
    return origOpen.apply(window, arguments);
  };
})();
"#;

#[derive(Debug, Deserialize)]
pub struct Call {
    pub id: u64,
    pub method: String,
    #[serde(default)]
    pub args: Vec<Value>,
}

pub fn parse_call(raw: &str) -> Result<Call, String> {
    serde_json::from_str::<Call>(raw).map_err(|e| format!("некорректное сообщение моста: {e}"))
}

/// Что оболочка должна сделать помимо ответа странице.
#[derive(Debug, PartialEq)]
pub enum Effect {
    None,
    /// Открыть адрес во внешнем браузере (допускаются только http/https).
    OpenExternal(String),
    /// Убрать или вернуть рамку окна (fullscreen.rs).
    Fullscreen(bool),
}

pub struct Outcome {
    pub result: Result<Value, String>,
    pub effect: Effect,
}

pub fn is_safe_external_url(url: &str) -> bool {
    let u = url.trim();
    (u.starts_with("https://") || u.starts_with("http://")) && !u.contains(['\n', '\r', '"', ' '])
}

/// Исполняет вызов. `shell_info` — уже собранные сведения об оболочке (версия, веб-часть).
/// Новые методы моста добавляются сюда; каждый должен быть описан в PLAN_WINDOWS.md.
pub fn dispatch(call: &Call, shell_info: &Value) -> Outcome {
    match call.method.as_str() {
        "ping" => Outcome { result: Ok(json!("pong")), effect: Effect::None },
        "getAppInfo" => Outcome { result: Ok(shell_info.clone()), effect: Effect::None },
        "setFullscreen" => match call.args.first().and_then(|v| v.as_bool()) {
            Some(on) => Outcome { result: Ok(json!(true)), effect: Effect::Fullscreen(on) },
            None => Outcome { result: Err("setFullscreen: нужно true или false".into()), effect: Effect::None },
        },
        "openExternal" => match call.args.first().and_then(|v| v.as_str()) {
            Some(url) if is_safe_external_url(url) => Outcome {
                result: Ok(json!(true)),
                effect: Effect::OpenExternal(url.trim().to_string()),
            },
            _ => Outcome { result: Err("openExternal: нужен адрес http(s)".into()), effect: Effect::None },
        },
        "setThemeColor" => {
            set_theme_color(call.args.first().and_then(|v| v.as_str()).unwrap_or(""));
            Outcome { result: Ok(json!(true)), effect: Effect::None }
        }
        "socketsHttpStart" => {
            let spec = call.args.first().and_then(Value::as_str).unwrap_or("");
            Outcome { result: Ok(json!(crate::sockets::start(spec))), effect: Effect::None }
        }
        "socketsHttpResult" => {
            let id = call.args.first().and_then(Value::as_str).unwrap_or("");
            Outcome { result: Ok(json!(crate::sockets::result(id))), effect: Effect::None }
        }
        "getBattery" => Outcome { result: Ok(crate::battery::snapshot()), effect: Effect::None },
        "getAudioOutput" => Outcome { result: Ok(crate::audio::snapshot()), effect: Effect::None },
        "setAudioOutput" => match call.args.first().and_then(Value::as_str) {
            Some(out @ ("hp" | "spk")) => {
                crate::audio::choose(out == "hp");
                Outcome { result: Ok(json!(true)), effect: Effect::None }
            }
            _ => Outcome { result: Err("setAudioOutput: нужно \"hp\" или \"spk\"".into()), effect: Effect::None },
        },
        "getTraffic" => Outcome { result: Ok(json!(crate::traffic::snapshot())), effect: Effect::None },
        "buildRun" => {
            let action = call.args.first().and_then(Value::as_str).unwrap_or("");
            let r = crate::localbuild::run(action, call.args.get(1).unwrap_or(&Value::Null));
            Outcome { result: r, effect: Effect::None }
        }
        "buildState" => Outcome { result: Ok(crate::localbuild::state()), effect: Effect::None },
        "buildStop" => {
            crate::localbuild::stop();
            Outcome { result: Ok(json!(true)), effect: Effect::None }
        }
        "dnsApply" => {
            let r = crate::dns::apply_script(call.args.first().unwrap_or(&Value::Null)).map(|s| {
                crate::dns::run(s);
                json!(true)
            });
            Outcome { result: r, effect: Effect::None }
        }
        "dnsReset" => {
            crate::dns::run(crate::dns::reset_script());
            Outcome { result: Ok(json!(true)), effect: Effect::None }
        }
        "dnsTest" => {
            crate::dns::test();
            Outcome { result: Ok(json!(true)), effect: Effect::None }
        }
        "dnsState" => Outcome { result: Ok(json!(crate::dns::state())), effect: Effect::None },
        "adblockGet" => Outcome { result: Ok(json!(crate::adblock::load(&crate::base_dir()))), effect: Effect::None },
        "adblockSave" => {
            let r = match call.args.first().and_then(Value::as_str) {
                Some(text) => crate::adblock::save(&crate::base_dir(), text).map(|()| json!(true)),
                None => Err("adblockSave: нужен текст списка".into()),
            };
            Outcome { result: r, effect: Effect::None }
        }
        other => Outcome { result: Err(format!("метод не поддерживается на Windows: {other}")), effect: Effect::None },
    }
}

/// Строка JS, которая вернёт результат странице.
pub fn reply_script(id: u64, result: &Result<Value, String>) -> String {
    match result {
        Ok(v) => format!("window.__ltWinReply({id},true,{});", v),
        Err(e) => format!("window.__ltWinReply({id},false,{});", Value::String(e.clone())),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn call(method: &str, args: Vec<Value>) -> Call {
        Call { id: 7, method: method.into(), args }
    }

    #[test]
    fn only_dark_theme_colors_tint_sites() {
        assert_eq!(site_background("#1f2b36"), 0x1F_2B36);
        assert_eq!(site_background("#000000"), 0);
        for light in ["#5c3d24", "#7F00FF", "#7d8a99", "red", ""] {
            assert_eq!(site_background(light), 0xFF_FFFF, "{light}");
        }
    }

    #[test]
    fn parses_messages() {
        let c = parse_call(r#"{"id":3,"method":"ping"}"#).unwrap();
        assert_eq!((c.id, c.method.as_str(), c.args.len()), (3, "ping", 0));
        assert!(parse_call("not json").is_err());
        assert!(parse_call(r#"{"method":"ping"}"#).is_err());
    }

    #[test]
    fn ping_and_info() {
        let info = json!({"platform":"windows"});
        assert_eq!(dispatch(&call("ping", vec![]), &info).result.unwrap(), json!("pong"));
        assert_eq!(dispatch(&call("getAppInfo", vec![]), &info).result.unwrap(), info);
    }

    #[test]
    fn unknown_method_is_error() {
        let o = dispatch(&call("beginSave", vec![]), &json!({}));
        assert!(o.result.is_err());
        assert_eq!(o.effect, Effect::None);
    }

    #[test]
    fn open_external_only_http() {
        let ok = dispatch(&call("openExternal", vec![json!("https://wol.jw.org/ru")]), &json!({}));
        assert_eq!(ok.effect, Effect::OpenExternal("https://wol.jw.org/ru".into()));
        for bad in ["file:///C:/Windows", "javascript:alert(1)", "https://a b", "calc.exe", "https://x\"&calc"] {
            let o = dispatch(&call("openExternal", vec![json!(bad)]), &json!({}));
            assert!(o.result.is_err(), "{bad}");
            assert_eq!(o.effect, Effect::None);
        }
    }

    #[test]
    fn reply_scripts_are_valid_js_literals() {
        assert_eq!(reply_script(1, &Ok(json!({"a":1}))), r#"window.__ltWinReply(1,true,{"a":1});"#);
        assert_eq!(reply_script(2, &Err("о\"шибка".into())), "window.__ltWinReply(2,false,\"о\\\"шибка\");");
    }
}
