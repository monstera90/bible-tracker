// Версия: 1.0 (21.12) — этап 6, шаг 6: когда перезапускать зависшую или упавшую вкладку Claude и запись файлов, переживающая падение.
use std::path::Path;

/// Столько вкладка может не отвечать, прежде чем её пересоздать.
pub const SILENT_MS: i64 = 90_000;
/// Перерыв между проверками больше этого — компьютер спал: тишина не считается.
const SLEEP_GAP_MS: i64 = 10_000;
const REVIVE_WINDOW_MS: i64 = 10 * 60_000;
const MAX_REVIVES: usize = 3;

#[derive(Debug, PartialEq)]
pub enum Verdict {
    Fine,
    Revive,
    /// Падает раз за разом: дальше только по кнопке «⟳».
    GiveUp,
}

/// История одной вкладки. Переживает её пересоздание.
#[derive(Debug, Default)]
pub struct Health {
    answered_at: i64,
    checked_at: i64,
    revives: Vec<i64>,
}

impl Health {
    pub fn check(&mut self, answered: bool, now: i64) -> Verdict {
        if answered || self.checked_at == 0 || now - self.checked_at > SLEEP_GAP_MS {
            self.answered_at = now;
        }
        self.checked_at = now;
        if now - self.answered_at < SILENT_MS {
            return Verdict::Fine;
        }
        self.answered_at = now;
        self.revives.retain(|t| now - t < REVIVE_WINDOW_MS);
        if self.revives.len() >= MAX_REVIVES {
            return Verdict::GiveUp;
        }
        self.revives.push(now);
        Verdict::Revive
    }
}

/// Запись через временный файл: падение посреди записи не портит прежний.
pub fn write_atomic(path: &Path, data: &str) -> std::io::Result<()> {
    let tmp = path.with_extension("tmp");
    std::fs::write(&tmp, data)?;
    std::fs::rename(&tmp, path)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn silence(h: &mut Health, from: i64, ms: i64) -> Vec<Verdict> {
        (1..=ms / 1000).map(|i| h.check(false, from + i * 1000)).filter(|v| *v != Verdict::Fine).collect()
    }

    #[test]
    fn silent_tab_is_revived_three_times() {
        let mut h = Health::default();
        h.check(true, 1_000);
        assert_eq!(silence(&mut h, 1_000, SILENT_MS * 4), vec![Verdict::Revive, Verdict::Revive, Verdict::Revive, Verdict::GiveUp]);
    }

    #[test]
    fn answers_and_sleep_do_not_count() {
        let mut h = Health::default();
        h.check(true, 1_000);
        assert!((2..200).all(|i| h.check(true, i * 1000) == Verdict::Fine));
        assert_eq!(h.check(false, 3_600_000), Verdict::Fine);
    }

    #[test]
    fn atomic_write_replaces() {
        let f = std::env::temp_dir().join(format!("lt-atomic-{}.json", std::process::id()));
        write_atomic(&f, "1").unwrap();
        write_atomic(&f, "2").unwrap();
        assert_eq!(std::fs::read_to_string(&f).unwrap(), "2");
        let _ = std::fs::remove_file(&f);
    }
}
