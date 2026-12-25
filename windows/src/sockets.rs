// Версия: 1.0 (25.12) — новый файл: запросы вкладки «Розетки» (sockets.js) к облаку Tuya, перенос SocketsHttp.kt из Android-оболочки.
// Откат: удалить файл, `mod sockets;` в main.rs и два метода socketsHttpStart / socketsHttpResult в bridge.rs.
//
// Облачный API Tuya не отдаёт заголовков CORS, поэтому страница не может обратиться к нему сама. Подпись (HMAC-SHA256) считает
// страница — оболочка только отправляет готовый запрос и возвращает ответ как есть; ключи она не хранит.
// Не «открытый прокси»: только https, только адреса Tuya и только методы GET / POST / PUT / DELETE, без переадресаций.
// Формат запроса и ответов тот же, что в APK: start сразу возвращает номер, result отдаёт `pending`, пока запрос идёт.

use serde_json::{json, Value};
use std::collections::HashMap;
use std::io::Read;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{LazyLock, Mutex, MutexGuard};
use std::time::{Duration, Instant};

/// Окончания адресов дата-центров Tuya (Китай, США, Европа, Индия, Сингапур).
const HOST_SUFFIXES: [&str; 5] = [".tuyacn.com", ".tuyaus.com", ".tuyaeu.com", ".tuyain.com", ".iotbing.com"];
const METHODS: [&str; 4] = ["GET", "POST", "PUT", "DELETE"];
const TIMEOUT: Duration = Duration::from_secs(15);
const MAX_BODY: u64 = 1_000_000;
const KEEP: Duration = Duration::from_secs(180);

static COUNTER: AtomicU64 = AtomicU64::new(0);
/// Номер запроса -> (момент запуска, ответ JSON). None — запрос ещё идёт.
static RESULTS: LazyLock<Mutex<HashMap<String, (Instant, Option<String>)>>> = LazyLock::new(Default::default);

fn results() -> MutexGuard<'static, HashMap<String, (Instant, Option<String>)>> {
    RESULTS.lock().unwrap_or_else(|e| e.into_inner())
}

fn fail(text: &str) -> String {
    json!({ "ok": false, "error": text }).to_string()
}

pub fn host_allowed(host: &str) -> bool {
    let h = host.to_ascii_lowercase();
    HOST_SUFFIXES.iter().any(|s| h.ends_with(s))
}

/// Проверяет описание запроса и собирает его (без отправки).
fn prepare(req_json: &str) -> Result<(ureq::Request, String), &'static str> {
    let spec: Value = serde_json::from_str(req_json).map_err(|_| "Непонятный запрос")?;
    let url = spec["url"].as_str().unwrap_or("").trim();
    let method = spec["method"].as_str().unwrap_or("GET").to_ascii_uppercase();
    if !METHODS.contains(&method.as_str()) {
        return Err("Метод не поддерживается");
    }
    let agent = ureq::AgentBuilder::new().timeout_connect(TIMEOUT).timeout(TIMEOUT).redirects(0).build();
    let mut req = agent.request(&method, url);
    // адрес разбирает сам ureq: проверяется ровно тот хост, к которому он подключится
    let parsed = req.request_url().map_err(|_| "Неверный адрес")?;
    if parsed.scheme() != "https" {
        return Err("Нужен https");
    }
    if !host_allowed(parsed.host()) {
        return Err("Адрес не из облака Tuya");
    }
    if let Some(headers) = spec["headers"].as_object() {
        for (k, v) in headers {
            if let (false, Some(v)) = (k.eq_ignore_ascii_case("host"), v.as_str()) {
                req = req.set(k, v);
            }
        }
    }
    let body = if method == "GET" { "" } else { spec["body"].as_str().unwrap_or("") };
    Ok((req, body.to_string()))
}

fn send(req: ureq::Request, body: &str) -> String {
    let sent = if body.is_empty() { req.call() } else { req.send_string(body) };
    let resp = match sent {
        Ok(r) => r,
        Err(ureq::Error::Status(_, r)) => r,
        Err(e) => return fail(&format!("Нет связи: {e}")),
    };
    let status = resp.status();
    let mut buf = Vec::new();
    if let Err(e) = resp.into_reader().take(MAX_BODY).read_to_end(&mut buf) {
        return fail(&format!("Нет связи: {e}"));
    }
    crate::traffic::add("Розетки", (body.len() + buf.len()) as u64);
    json!({ "ok": true, "status": status, "body": String::from_utf8_lossy(&buf) }).to_string()
}

/// `{"ok":true,"req":"<номер>"}` или `{"ok":false,"error":"…"}`. Сам запрос идёт в отдельном потоке.
pub fn start(req_json: &str) -> String {
    let (req, body) = match prepare(req_json) {
        Ok(p) => p,
        Err(e) => return fail(e),
    };
    let id = format!("s{}", COUNTER.fetch_add(1, Ordering::Relaxed) + 1);
    {
        let mut map = results();
        map.retain(|_, v| v.0.elapsed() <= KEEP); // не забранные страницей ответы не копим
        map.insert(id.clone(), (Instant::now(), None));
    }
    let key = id.clone();
    std::thread::spawn(move || {
        let answer = send(req, &body);
        results().insert(key, (Instant::now(), Some(answer)));
    });
    json!({ "ok": true, "req": id }).to_string()
}

/// `{"pending":true}`, пока запрос идёт; затем ответ (отдаётся один раз).
pub fn result(id: &str) -> String {
    let mut map = results();
    if matches!(map.get(id), Some((_, None))) {
        return json!({ "pending": true }).to_string();
    }
    match map.remove(id) {
        Some((_, Some(answer))) => answer,
        _ => fail("Нет такого запроса"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn error_of(method: &str, url: &str) -> String {
        let answer = start(&json!({ "method": method, "url": url }).to_string());
        let v: Value = serde_json::from_str(&answer).unwrap();
        assert_eq!(v["ok"], json!(false), "{url}");
        v["error"].as_str().unwrap().to_string()
    }

    #[test]
    fn only_tuya_over_https() {
        assert!(host_allowed("openapi.tuyaeu.com"));
        assert!(host_allowed("OpenAPI-sg.iotbing.com"));
        assert!(!host_allowed("tuyaeu.com.evil.example"));
        assert!(!host_allowed("eviltuyaeu.com"));
        assert_eq!(error_of("GET", "http://openapi.tuyaeu.com/v1.0/token"), "Нужен https");
        assert_eq!(error_of("GET", "https://evil.example/x.tuyaeu.com"), "Адрес не из облака Tuya");
        assert_eq!(error_of("GET", "https://openapi.tuyaeu.com@evil.example/"), "Адрес не из облака Tuya");
        assert_eq!(error_of("PATCH", "https://openapi.tuyaeu.com/"), "Метод не поддерживается");
    }

    #[test]
    fn unknown_request() {
        assert!(result("нет").contains("Нет такого запроса"));
    }
}
