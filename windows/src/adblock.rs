// Версия: 1.0 (25.12) — блокировка рекламных доменов во вкладках-сайтах. Откат: удалить файл, mod adblock в main.rs, usertabs.rs 2.3.
//
// Домен и все его поддомены для WebView2 сайтов «не существуют» (--host-resolver-rules), в том числе в плеерах внутри iframe.
// Настройки DNS на компьютере на это не влияют. Свои домены — в %LOCALAPPDATA%\LifeTracker\adblock.txt, по одному в строке,
// читаются при запуске приложения. Через системный прокси адреса разрешает прокси, тогда это правило не действует.

use std::path::Path;

const USER_FILE: &str = "adblock.txt";

/// Рекламные сети плеера.
const BUILTIN: &[&str] = &["franecki.net", "buzzoola.com", "21wiz.com"];

/// То, что wry передаёт сам: со своими аргументами его значения пропадают, поэтому повторяются здесь.
const DEFAULT_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required";

/// Строка файла -> домен. Принимает и «https://site.com/путь»; пустые строки, «#…» и мусор пропускаются.
fn domain(line: &str) -> Option<String> {
    let s = line.trim().to_ascii_lowercase();
    let s = s.split_once("://").map_or(s.as_str(), |p| p.1);
    let s = s.split(['/', '?', ':']).next().unwrap_or("");
    let s = s.strip_prefix("*.").unwrap_or(s);
    let ok = s.contains('.') && !s.starts_with('.') && !s.ends_with('.') && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-');
    ok.then(|| s.to_string())
}

fn args_for(user: &str) -> String {
    let mut list: Vec<String> = BUILTIN.iter().map(|d| d.to_string()).chain(user.lines().filter_map(domain)).collect();
    list.sort();
    list.dedup();
    let rules: Vec<String> = list.iter().map(|d| format!("MAP {d} ~NOTFOUND,MAP *.{d} ~NOTFOUND")).collect();
    format!("{DEFAULT_ARGS} --host-resolver-rules=\"{}\"", rules.join(","))
}

/// Аргументы WebView2 для вкладок-сайтов.
pub fn browser_args(base: &Path) -> String {
    args_for(&std::fs::read_to_string(base.join(USER_FILE)).unwrap_or_default())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn user_lines_are_cleaned() {
        assert_eq!(domain(" https://Ads.Example.com/a?b "), Some("ads.example.com".to_string()));
        assert_eq!(domain("# комментарий"), None);
        assert_eq!(domain("a.com\",MAP b"), None);
        assert!(args_for("x.org\n").contains("MAP *.x.org ~NOTFOUND"));
    }
}
