// Версия: 2.1 (25.12) — test.nextdns.io отдаёт страницу со скриптом: ответ берётся по адресу из неё. Откат: dns.rs 2.0.
// Версия: 2.0 (25.12) — проверка NextDNS внутри программы (test). Откат: dns.rs 1.1.
// Версия: 1.1 (25.12) — DoH включается на самом адаптере (DohFlags в реестре): без этого запросы шли открытым UDP. Откат: dns.rs 1.0.
// Версия: 1.0 (25.12) — настройка DNS по HTTPS из вкладки «DNS» (dns.js). Нужны права администратора: Windows спросит подтверждение (UAC).
use serde_json::Value;
use std::net::IpAddr;
use std::process::Command;
use std::sync::Mutex;

static STATE: Mutex<String> = Mutex::new(String::new());
const BUSY: &str = "Подождите…";

pub fn state() -> String {
    STATE.lock().unwrap_or_else(|e| e.into_inner()).clone()
}

fn set_state(s: &str) {
    *STATE.lock().unwrap_or_else(|e| e.into_inner()) = s.to_string();
}

const HEAD: &str = "$ErrorActionPreference='Stop'\ntry {\n$ad = @(Get-NetAdapter -Physical | Where-Object Status -eq 'Up')\nif (-not $ad) { exit 2 }\n\
foreach ($a in $ad) { Remove-Item -Recurse -Force -ErrorAction SilentlyContinue \"HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Dnscache\\InterfaceSpecificParameters\\$($a.InterfaceGuid)\\DohInterfaceSettings\" }\n";
const TAIL: &str = "Clear-DnsClientCache\nexit 0\n} catch { exit 1 }\n";

/// Сценарий PowerShell. Значения проверяются: в него не попадает ничего, кроме IP-адресов и простого https-адреса.
pub fn apply_script(v: &Value) -> Result<String, String> {
    let get = |k: &str| v.get(k).and_then(Value::as_str).unwrap_or("").trim().to_string();
    let doh = get("doh");
    if !doh.starts_with("https://") || !doh.chars().all(|c| c.is_ascii_alphanumeric() || "./:_-".contains(c)) {
        return Err("Шаблон должен начинаться с https:// и быть без пробелов".into());
    }
    let mut ips = Vec::new();
    for (key, v6) in [("v4a", false), ("v4b", false), ("v6a", true), ("v6b", true)] {
        let s = get(key);
        if s.is_empty() {
            continue;
        }
        match s.parse::<IpAddr>() {
            Ok(ip) if ip.is_ipv6() == v6 => ips.push(ip.to_string()),
            _ => return Err(format!("Неверный адрес: {s}")),
        }
    }
    if ips.is_empty() {
        return Err("Введите хотя бы один адрес DNS".into());
    }
    let mut s = HEAD.to_string();
    for ip in &ips {
        let opts = format!("-ServerAddress '{ip}' -DohTemplate '{doh}' -AllowFallbackToUdp $False -AutoUpgrade $True");
        s += &format!("if (Get-DnsClientDohServerAddress | Where-Object ServerAddress -eq '{ip}') {{ Set-DnsClientDohServerAddress {opts} }} else {{ Add-DnsClientDohServerAddress {opts} }}\n");
    }
    // Одних командлетов мало: Windows 11 шифрует запросы адаптера, только если для каждого адреса есть DohFlags.
    for ip in &ips {
        let branch = if ip.contains(':') { "Doh6" } else { "Doh" };
        s += &format!("foreach ($a in $ad) {{ $k = \"HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Dnscache\\InterfaceSpecificParameters\\$($a.InterfaceGuid)\\DohInterfaceSettings\\{branch}\\{ip}\"; New-Item -Path $k -Force | Out-Null; New-ItemProperty -Path $k -Name DohFlags -Value 1 -PropertyType QWord -Force | Out-Null }}\n");
    }
    let list = ips.iter().map(|i| format!("'{i}'")).collect::<Vec<_>>().join(",");
    s += &format!("foreach ($a in $ad) {{ Set-DnsClientServerAddress -InterfaceIndex $a.ifIndex -ServerAddresses @({list}) }}\n");
    Ok(s + TAIL)
}

pub fn reset_script() -> String {
    format!("{HEAD}foreach ($a in $ad) {{ Set-DnsClientServerAddress -InterfaceIndex $a.ifIndex -ResetServerAddresses }}\n{TAIL}")
}

/// base64 от UTF-16LE — формат параметра -EncodedCommand.
fn encode(s: &str) -> String {
    const T: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let bytes: Vec<u8> = s.encode_utf16().flat_map(u16::to_le_bytes).collect();
    let mut out = String::new();
    for c in bytes.chunks(3) {
        let n = c.iter().enumerate().fold(0u32, |n, (i, b)| n | u32::from(*b) << (16 - 8 * i));
        for i in 0..4 {
            out.push(if i <= c.len() { T[(n >> (18 - 6 * i) & 63) as usize] as char } else { '=' });
        }
    }
    out
}

/// Адрес настоящего ответа из страницы-заготовки: xhr.open('GET', '<метка>.test.nextdns.io', ...).
fn test_url(page: &str) -> Option<String> {
    let rest = page.split_once("open('GET', '")?.1;
    let addr = rest.split_once('\'')?.0;
    let host = addr.trim_start_matches("https:").trim_start_matches("//").trim_end_matches('/');
    let ok = host.ends_with(".test.nextdns.io") && host.chars().all(|c| c.is_ascii_alphanumeric() || ".-".contains(c));
    ok.then(|| format!("https://{host}"))
}

/// Спрашивает test.nextdns.io через системный DNS Windows и кладёт ответ в состояние вкладки.
pub fn test() {
    if state() == BUSY {
        return;
    }
    set_state(BUSY);
    std::thread::spawn(|| {
        let get = |url: &str| {
            ureq::get(url).timeout(std::time::Duration::from_secs(15)).call().ok().and_then(|r| r.into_string().ok())
        };
        let answer = get("https://test.nextdns.io").and_then(|body| match test_url(&body) {
            Some(url) => get(&url),
            None => Some(body),
        });
        set_state(answer.as_deref().unwrap_or("Нет ответа от test.nextdns.io."));
    });
}

/// Запускает сценарий от администратора в отдельном потоке, чтобы окно не зависало.
pub fn run(script: String) {
    if state() == BUSY {
        return;
    }
    set_state(BUSY);
    std::thread::spawn(move || {
        let outer = format!(
            "try {{ $p = Start-Process powershell -Verb RunAs -WindowStyle Hidden -Wait -PassThru -ArgumentList '-NoProfile','-EncodedCommand','{}'; exit $p.ExitCode }} catch {{ exit 3 }}",
            encode(&script)
        );
        let mut cmd = Command::new("powershell");
        cmd.args(["-NoProfile", "-Command", &outer]);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
        }
        set_state(match cmd.status().ok().and_then(|s| s.code()) {
            Some(0) => "Готово. Перезапустите программу и нажмите «Проверить».",
            Some(2) => "Не найдено активное сетевое подключение.",
            Some(3) => "Нет прав администратора: подтвердите запрос Windows.",
            _ => "Не получилось применить настройки.",
        });
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn script_checks_input() {
        let ok = apply_script(&json!({"v4a":"192.0.2.1","v6a":"2001:db8::1","doh":"https://dns.example/abc"})).unwrap();
        assert!(ok.contains(r"DohInterfaceSettings\Doh\192.0.2.1"));
        assert!(ok.contains(r"DohInterfaceSettings\Doh6\2001:db8::1"));
        assert!(ok.find("DohFlags") < ok.find("-ServerAddresses"));
        assert!(ok.contains("-ServerAddresses @('192.0.2.1','2001:db8::1')"));
        assert!(apply_script(&json!({"v4a":"1.1.1.1","doh":"https://x'; calc"})).is_err());
        assert!(apply_script(&json!({"v4a":"calc","doh":"https://dns.example/a"})).is_err());
        assert!(apply_script(&json!({"doh":"https://dns.example/a"})).is_err());
    }

    #[test]
    fn finds_test_address() {
        let want = Some("https://abc.test.nextdns.io".to_string());
        assert_eq!(test_url("xhr.open('GET', 'abc.test.nextdns.io', false);"), want);
        assert_eq!(test_url("xhr.open('GET', '//abc.test.nextdns.io/', false);"), want);
        assert_eq!(test_url("xhr.open('GET', 'evil.example', false);"), None);
    }

    #[test]
    fn encodes_utf16_base64() {
        assert_eq!(encode("dir"), "ZABpAHIA");
        assert_eq!(encode("a"), "YQA=");
    }
}
