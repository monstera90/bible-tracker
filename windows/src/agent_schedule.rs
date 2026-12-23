// Версия: 1.0 (21.12) — этап 6, шаг 3: расписание перерывов («Агенты не должны работать»), перенос AgentSchedule.kt. Время — мс Unix, дни ПН…ВС.
use chrono::{DateTime, Datelike, Duration, NaiveDateTime, TimeZone};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Day {
    #[serde(default)]
    pub on: bool,
    /// Начало и конец в минутах от полуночи; конец раньше начала — перерыв через полночь.
    pub s: u32,
    pub e: u32,
}

/// По умолчанию: будни с 15:00 до 21:00.
pub fn default_days() -> [Day; 7] {
    std::array::from_fn(|i| Day { on: i < 5, s: 15 * 60, e: 21 * 60 })
}

pub fn parse(json: &str) -> Option<[Day; 7]> {
    let d: [Day; 7] = serde_json::from_str::<Vec<Day>>(json).ok()?.try_into().ok()?;
    d.iter().all(|x| x.s < 1440 && x.e < 1440).then_some(d)
}

pub fn to_json(d: &[Day; 7]) -> String {
    serde_json::to_string(d).unwrap_or_default()
}

/// Местное время в мс; несуществующее (перевод часов) сдвигается на час вперёд.
pub(crate) fn local_ms<Tz: TimeZone>(tz: &Tz, t: NaiveDateTime) -> Option<i64> {
    let found: Option<DateTime<Tz>> = tz.from_local_datetime(&t).earliest().or_else(|| tz.from_local_datetime(&(t + Duration::hours(1))).earliest());
    found.map(|x| x.timestamp_millis())
}

fn intervals<Tz: TimeZone>(tz: &Tz, d: &[Day; 7], now: i64) -> Vec<(i64, i64)> {
    let Some(utc) = DateTime::from_timestamp_millis(now) else { return Vec::new() };
    let today = utc.with_timezone(tz).date_naive();
    (-9i64..=9).filter_map(|off| {
        let date = today + Duration::days(off);
        let day = d[date.weekday().num_days_from_monday() as usize];
        if !day.on || day.s == day.e {
            return None;
        }
        let end_date = if day.e < day.s { date + Duration::days(1) } else { date };
        let start = local_ms(tz, date.and_hms_opt(day.s / 60, day.s % 60, 0)?)?;
        let end = local_ms(tz, end_date.and_hms_opt(day.e / 60, day.e % 60, 0)?)?;
        Some((start, end))
    }).collect()
}

/// Конец идущего перерыва (смежные склеиваются); 0 — перерыва нет.
pub fn rest_end<Tz: TimeZone>(tz: &Tz, d: &[Day; 7], now: i64) -> i64 {
    let iv = intervals(tz, d, now);
    let reach = |at: i64| iv.iter().filter(|x| x.0 <= at && at < x.1).map(|x| x.1).max();
    let Some(mut cur) = reach(now) else { return 0 };
    for _ in 0..20 {
        match reach(cur) {
            Some(next) if next > cur => cur = next,
            _ => break,
        }
    }
    cur
}

/// Конец последнего завершившегося перерыва; 0 — не было.
pub fn last_rest_end<Tz: TimeZone>(tz: &Tz, d: &[Day; 7], now: i64) -> i64 {
    intervals(tz, d, now).into_iter().map(|x| x.1).filter(|&e| e <= now).max().unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::{FixedOffset, Utc};

    fn at(mo: u32, d: u32, h: u32, mi: u32) -> i64 {
        Utc.with_ymd_and_hms(2026, mo, d, h, mi, 0).unwrap().timestamp_millis()
    }

    fn end(d: &[Day; 7], now: i64) -> i64 {
        rest_end(&Utc, d, now)
    }

    #[test]
    fn default_is_workdays_15_to_21() {
        let d = default_days();
        assert!(end(&d, at(11, 30, 15, 0)) > 0);
        assert_eq!(end(&d, at(11, 30, 18, 30)), at(11, 30, 21, 0));
        assert_eq!(end(&d, at(11, 30, 14, 59)), 0);
        assert_eq!(end(&d, at(11, 30, 21, 0)), 0);
        assert_eq!(end(&d, at(12, 5, 17, 0)), 0);
        assert_eq!(end(&d, at(12, 6, 17, 0)), 0);
        assert!(end(&d, at(12, 4, 17, 0)) > 0);
    }

    #[test]
    fn over_midnight_off_day_and_chain() {
        let mut d = default_days();
        d[4] = Day { on: true, s: 22 * 60, e: 6 * 60 };
        assert_eq!(end(&d, at(12, 4, 23, 0)), at(12, 5, 6, 0));
        assert_eq!(end(&d, at(12, 5, 2, 0)), at(12, 5, 6, 0));
        assert_eq!(end(&d, at(12, 5, 7, 0)), 0);
        let mut off = default_days();
        off[0].on = false;
        assert_eq!(end(&off, at(11, 30, 17, 0)), 0);
        assert!(end(&off, at(12, 1, 17, 0)) > 0);
        let mut c = default_days();
        c[0] = Day { on: true, s: 20 * 60, e: 2 * 60 };
        c[1] = Day { on: true, s: 60, e: 8 * 60 };
        assert_eq!(end(&c, at(11, 30, 21, 0)), at(12, 1, 8, 0));
    }

    #[test]
    fn last_end_zone_and_parse() {
        let d = default_days();
        assert_eq!(last_rest_end(&Utc, &d, at(11, 30, 21, 5)), at(11, 30, 21, 0));
        assert_eq!(last_rest_end(&Utc, &d, at(12, 1, 10, 0)), at(11, 30, 21, 0));
        let kyiv = FixedOffset::east_opt(2 * 3600).unwrap();
        assert_eq!(rest_end(&kyiv, &d, at(11, 30, 13, 0)), at(11, 30, 19, 0));
        assert_eq!(parse(&to_json(&d)), Some(d));
        assert_eq!(parse("[]"), None);
        assert_eq!(parse(&to_json(&d).replace("900", "1440")), None);
    }
}
