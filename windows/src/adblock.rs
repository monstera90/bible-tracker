// Версия: 1.1 (25.12) — список целиком редактируется на вкладке «DNS» (adblockGet, adblockSave). Откат: adblock.rs 1.0.
// Версия: 1.0 (25.12) — блокировка рекламных доменов во вкладках-сайтах. Откат: удалить файл, mod adblock в main.rs, usertabs.rs 2.3.
//
// Домен и все его поддомены для WebView2 сайтов «не существуют» (--host-resolver-rules), в том числе в плеерах внутри iframe.
// Настройки DNS на компьютере на это не влияют. Список — в %LOCALAPPDATA%\LifeTracker\adblock.txt, по одному домену в строке
// (правится на вкладке «DNS»), читается при запуске приложения. Через системный прокси адреса разрешает прокси, тогда это правило не действует.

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

/// Первая строка файла, сохранённого из приложения: в нём весь список, встроенные домены больше не добавляются.
const FULL_MARK: &str = "# Полный список заблокированных доменов";

/// Вся командная строка Windows ограничена 32767 знаками: длиннее — WebView2 сайтов не запустится.
const MAX_ARGS: usize = 30_000;

/// Текст списка, как он показывается в редакторе. Пока файл не сохраняли из приложения, встроенные домены идут первыми.
fn full_text(user: &str) -> String {
    let user = user.trim_start_matches('\u{feff}');
    let mut lines = user.lines().peekable();
    let full = lines.next_if(|l| l.trim() == FULL_MARK).is_some();
    let head: &[&str] = if full { &[] } else { BUILTIN };
    head.iter().copied().chain(lines).collect::<Vec<_>>().join("\n")
}

fn domains(text: &str) -> Vec<String> {
    let mut list: Vec<String> = text.lines().filter_map(domain).collect();
    list.sort();
    list.dedup();
    list
}

fn rule(d: &str) -> String {
    format!("MAP {d} ~NOTFOUND,MAP *.{d} ~NOTFOUND")
}

fn args_len(list: &[String]) -> usize {
    DEFAULT_ARGS.len() + list.iter().map(|d| rule(d).len() + 1).sum::<usize>()
}

fn args_for(user: &str) -> String {
    let mut list = domains(&full_text(user));
    while args_len(&list) > MAX_ARGS {
        list.pop(); // только если файл раздули вручную: из редактора такой список не сохранить
    }
    if list.is_empty() {
        return DEFAULT_ARGS.to_string();
    }
    let rules: Vec<String> = list.iter().map(|d| rule(d)).collect();
    format!("{DEFAULT_ARGS} --host-resolver-rules=\"{}\"", rules.join(","))
}

/// Проверяет текст из редактора и возвращает содержимое файла.
fn file_text(text: &str) -> Result<String, String> {
    let bad: Vec<&str> = text
        .lines()
        .map(str::trim)
        .filter(|l| !l.is_empty() && !l.starts_with('#') && domain(l).is_none())
        .take(5)
        .collect();
    if !bad.is_empty() {
        return Err(format!("Не похоже на адрес сайта: {}. Русские домены пишите в виде xn--…", bad.join(", ")));
    }
    if args_len(&domains(text)) > MAX_ARGS {
        return Err("Слишком много адресов: Windows не сможет передать такой список".into());
    }
    let body: Vec<&str> = text.lines().filter(|l| l.trim() != FULL_MARK).collect();
    Ok(format!("{FULL_MARK}\n{}\n", body.join("\n").trim_end()))
}

fn read_file(base: &Path) -> String {
    std::fs::read_to_string(base.join(USER_FILE)).unwrap_or_default()
}

/// Список для редактора на вкладке «DNS».
pub fn load(base: &Path) -> String {
    full_text(&read_file(base))
}

/// Сохраняет список из редактора. Действует после перезапуска приложения.
pub fn save(base: &Path, text: &str) -> Result<(), String> {
    let data = file_text(text)?;
    std::fs::create_dir_all(base)
        .and_then(|()| std::fs::write(base.join(USER_FILE), data))
        .map_err(|e| format!("Не удалось записать файл: {e}"))
}

/// Аргументы WebView2 для вкладок-сайтов.
pub fn browser_args(base: &Path) -> String {
    args_for(&read_file(base))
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

    #[test]
    fn saved_list_replaces_builtin() {
        assert!(full_text("x.org").starts_with(BUILTIN[0]));
        let saved = file_text("# свои\nx.org\n").unwrap();
        assert_eq!(full_text(&saved), "# свои\nx.org");
        assert!(!args_for(&saved).contains(BUILTIN[0]));
        assert_eq!(args_for(&file_text("").unwrap()), DEFAULT_ARGS);
        assert!(file_text("0.0.0.0 ads.com").is_err());
    }
}
