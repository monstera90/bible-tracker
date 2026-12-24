// Версия: 1.3 (24.12) — запуски для острова (island), выключатель автопродления (no_renew). Откат: agent_runs.rs 1.2.
// Версия: 1.2 (21.12) — после перезапуска не остаются запуски, чья задача не успела уйти: они держали очередь из-за самих себя. Откат: agent_runs.rs 1.1.
// Версия: 1.1 (21.12) — запуски знают о коммите fix.zip (begin_fix / end_fix), автопродление после лимита (renew_due). Откат: agent_runs.rs 1.0.
// Версия: 1.0 (21.12) — этап 6: запуски агента из этапа 5 (часть AgentRuns.kt): кто занят, держится ли очередь fix.zip, закончил ли агент.
// Коммита fix.zip на Windows ещё нет: запуск fix.zip после отправки держит агента и очередь, пока человек не нажмёт «не ждать» (release_waiting).
use serde::{Deserialize, Serialize};

pub const STEP_REPO: u8 = 1;
pub const STEP_THINK: u8 = 2;
pub const STEP_COMMIT: u8 = 3;
const RENEW_GRACE_MS: i64 = 2 * 60_000;
const RENEW_SETTLE_MS: i64 = 20_000;
const RENEW_RELOAD_RETRY_MS: i64 = 5 * 60_000;
const RENEW_SEND_RETRY_MS: i64 = 60_000;
const RENEW_MAX: u32 = 6;

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Renew {
    No,
    Reload,
    Send,
}
/// Начало ошибки send_task.js: задача не ушла из-за окна лимита.
const TOKENS_SEND_PREFIX: &str = "токены кончились: ";
const STALE_MS: i64 = 45 * 60_000;
const STOP_HOLD_MS: i64 = 6 * 3_600_000;
const TOKEN_STOP_CLOSE_MS: i64 = 10_000;
const RESUME_GRACE_MS: i64 = 12_000;
const PLAIN_IDLE_MS: i64 = 8_000;
const AUTO_NEXT_DELAY_MS: i64 = 20_000;
const AUTO_NEXT_RETRY_MS: i64 = 30_000;
const AUTO_NEXT_MAX: u32 = 20;
const RENEW_AFTER_MS: i64 = 60_000;
const RENEW_FALLBACK_MS: i64 = 5 * 3_600_000;
const RENEW_MAX_AHEAD_MS: i64 = 30 * 3_600_000;
const CROSS_WAIT_MAX_MS: i64 = 10 * 60_000;
const MAX_KEPT: usize = 40;

#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
pub enum St {
    #[default]
    Run,
    Done,
    Error,
    NoTokens,
    Next,
    Ask,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Run {
    pub tab: String,
    pub req: String,
    pub plain: bool,
    pub fixit: bool,
    pub step: u8,
    pub state: St,
    pub released: bool,
    pub changed_at: i64,
    pub finished_at: i64,
    resumed_at: i64,
    sent: bool,
    saw_gen: bool,
    idle_since: i64,
    auto_nexts: u32,
    auto_next_at: i64,
    gen_since_resume: bool,
    fruitless: bool,
    resume_at: i64,
    renew_tries: u32,
    renew_at: i64,
    renew_sent: bool,
    /// Автопродление выключено кнопкой на карточке острова.
    pub no_renew: bool,
}

impl Run {
    fn end(&mut self, state: St, now: i64) {
        self.state = state;
        self.finished_at = now;
        self.changed_at = now;
    }

    fn holds(&self, now: i64) -> bool {
        !self.released
            && match self.state {
                St::Run => true,
                // ещё две минуты после снятия лимита агент занят: за это время уходит автопродление
                St::NoTokens => now < self.resume_at + RENEW_GRACE_MS,
                St::Next | St::Ask => now - self.finished_at < STOP_HOLD_MS,
                _ => false,
            }
    }

    /// fix.zip мог остаться в чате незакоммиченным.
    fn uncommitted(&self, now: i64) -> bool {
        !self.plain && !self.released && self.state == St::Error && self.step >= STEP_THINK && now - self.finished_at < STOP_HOLD_MS
    }

    fn resume(&mut self, now: i64) {
        self.state = St::Run;
        self.step = STEP_THINK;
        self.finished_at = 0;
        self.changed_at = now;
        self.resumed_at = now;
        self.gen_since_resume = false;
        self.resume_at = 0;
        self.renew_tries = 0;
        self.renew_at = 0;
        self.renew_sent = false;
    }
}

fn resume_time(reset_at: i64, now: i64) -> i64 {
    if reset_at > now && reset_at - now <= RENEW_MAX_AHEAD_MS { reset_at + RENEW_AFTER_MS } else { now + RENEW_FALLBACK_MS + RENEW_AFTER_MS }
}

#[derive(Debug, Default)]
pub struct Runs {
    pub list: Vec<Run>,
}

impl Runs {
    pub fn start(&mut self, tab: &str, req: &str, plain: bool, now: i64) {
        let step = if plain { STEP_THINK } else { STEP_REPO };
        self.list.push(Run { tab: tab.into(), req: req.into(), plain, step, changed_at: now, gen_since_resume: true, ..Run::default() });
        while self.list.len() > MAX_KEPT {
            let gone = self.list.iter().position(|r| !r.holds(now) && !r.uncommitted(now)).unwrap_or(0);
            self.list.remove(gone);
        }
    }

    /// Итог отправки задачи в чат.
    pub fn task_result(&mut self, req: &str, ok: bool, msg: &str, now: i64) {
        let Some(r) = self.list.iter_mut().rev().find(|r| r.req == req && r.state == St::Run) else { return };
        if ok {
            r.sent = true;
            r.saw_gen = false;
            r.idle_since = 0;
            r.step = STEP_THINK;
            r.changed_at = now;
        } else if msg.starts_with(TOKENS_SEND_PREFIX) {
            r.resume_at = resume_time(0, now);
            r.end(St::NoTokens, now);
        } else {
            r.end(St::Error, now);
        }
    }

    /// Состояние чата от agent_state.js. Возвращает id задачи fix.zip, остановленной «токены кончились» (для +N+ на странице).
    pub fn page_state(&mut self, tab: &str, kind: &str, gen: bool, reset_at: i64, now: i64) -> Option<String> {
        self.fail_stale(now);
        if gen {
            if let Some(r) = self.list.iter_mut().find(|r| r.tab == tab && matches!(r.state, St::NoTokens | St::Next | St::Ask)) {
                r.resume(now);
            }
            for r in self.list.iter_mut().filter(|r| r.tab == tab) {
                r.gen_since_resume = true;
                r.fruitless = false;
                if r.plain && r.state == St::Run && r.sent {
                    r.saw_gen = true;
                    r.idle_since = 0;
                }
            }
            return None;
        }
        if kind == "ask" {
            let found = self.list.iter_mut().find(|r| r.tab == tab && r.state == St::Run && r.step == STEP_THINK && (!r.plain || (r.sent && r.saw_gen)));
            if let Some(r) = found {
                if r.resumed_at == 0 || now - r.resumed_at >= RESUME_GRACE_MS {
                    r.idle_since = 0;
                    r.end(St::Ask, now);
                }
            }
            return None;
        }
        if kind != "tokens" && kind != "tools" {
            for r in self.list.iter_mut().filter(|r| r.plain && r.tab == tab && r.state == St::Run && r.sent && r.saw_gen) {
                if r.idle_since == 0 {
                    r.idle_since = now;
                } else if now - r.idle_since >= PLAIN_IDLE_MS {
                    r.end(St::Done, now);
                }
            }
            return None;
        }
        let tokens = kind == "tokens";
        let fits = |r: &Run| r.tab == tab && !r.released && ((r.state == St::Run && r.step == STEP_THINK) || (tokens && matches!(r.state, St::Next | St::Ask)));
        let preferred = if tokens { self.list.iter().rposition(|r| fits(r) && !r.plain) } else { None };
        let i = preferred.or_else(|| self.list.iter().position(|r| fits(r)))?;
        let r = &mut self.list[i];
        if r.state == St::Run && r.resumed_at != 0 && now - r.resumed_at < RESUME_GRACE_MS {
            return None;
        }
        if !tokens && r.resumed_at != 0 && !r.gen_since_resume {
            r.fruitless = true; // «Далее» не дало ответа
        }
        r.resume_at = if tokens { resume_time(reset_at, now) } else { 0 };
        r.end(if tokens { St::NoTokens } else { St::Next }, now);
        r.renew_tries = 0;
        r.renew_at = 0;
        (tokens && !r.plain).then(|| r.req.clone())
    }

    /// Пора самим нажать «Далее» (кончились инструменты, а fix.zip ещё не отдан).
    pub fn auto_next_due(&mut self, tab: &str, now: i64) -> bool {
        let Some(r) = self.list.iter_mut().find(|r| r.tab == tab && r.state == St::Next && !r.plain && !r.released) else { return false };
        if now - r.finished_at < AUTO_NEXT_DELAY_MS || r.auto_nexts >= AUTO_NEXT_MAX || r.fruitless || (r.auto_next_at != 0 && now - r.auto_next_at < AUTO_NEXT_RETRY_MS) {
            return false;
        }
        r.auto_nexts += 1;
        r.auto_next_at = now;
        true
    }

    pub fn resume_tab(&mut self, tab: &str, now: i64) {
        if let Some(r) = self.list.iter_mut().find(|r| r.tab == tab && r.state == St::Next) {
            r.resume(now);
        }
    }

    /// Лимит должен был сняться: сначала перезагрузить чат, если плашка ещё на странице, иначе отправить «Дальше».
    pub fn renew_due(&mut self, tab: &str, kind: &str, in_chat: bool, now: i64) -> Renew {
        let Some(r) = self.list.iter_mut().find(|r| r.tab == tab && r.state == St::NoTokens && !r.released && !r.no_renew && r.resume_at > 0) else { return Renew::No };
        if now < r.resume_at || r.renew_tries >= RENEW_MAX {
            return Renew::No;
        }
        let gap = if r.renew_sent { RENEW_SEND_RETRY_MS } else { RENEW_SETTLE_MS };
        if r.renew_at != 0 && now - r.renew_at < gap {
            return Renew::No;
        }
        let out = if kind == "tokens" {
            if r.renew_at != 0 && now - r.renew_at < RENEW_RELOAD_RETRY_MS {
                return Renew::No;
            }
            Renew::Reload
        } else if in_chat {
            Renew::Send
        } else {
            return Renew::No; // не в чате: «Дальше» ушло бы в новый диалог
        };
        r.renew_at = now;
        r.renew_sent = out == Renew::Send;
        r.renew_tries += 1;
        out
    }

    /// Пришёл fix.zip / fixit.zip: запуск переходит на коммит. Возвращает id задачи.
    pub fn begin_fix(&mut self, tab: &str, hint: Option<&str>, fixit: bool, now: i64) -> Option<String> {
        let open = |r: &Run| !r.plain && !r.released && r.fixit == fixit && r.state != St::Done;
        let i = hint
            .and_then(|h| self.list.iter().rposition(|r| open(r) && r.req == h))
            .or_else(|| self.list.iter().rposition(|r| open(r) && r.tab == tab))?;
        let r = &mut self.list[i];
        r.state = St::Run;
        r.step = STEP_COMMIT;
        r.finished_at = 0;
        r.changed_at = now;
        Some(r.req.clone())
    }

    pub fn end_fix(&mut self, req: &str, ok: bool, now: i64) {
        let Some(i) = self.list.iter().rposition(|r| r.req == req && !r.plain && r.step == STEP_COMMIT) else { return };
        self.list[i].end(if ok { St::Done } else { St::Error }, now);
        if ok {
            // архив в репозитории: прежние незакоммиченные запуски этой вкладки очередь больше не держат
            let (tab, fixit) = (self.list[i].tab.clone(), self.list[i].fixit);
            for r in self.list.iter_mut().filter(|r| r.tab == tab && r.fixit == fixit && r.state == St::Error) {
                r.released = true;
            }
        }
    }

    /// Ждёт ли вкладка архив: Some(fixit).
    pub fn awaiting_fix(&self, tab: &str) -> Option<bool> {
        self.list.iter().rev().find(|r| r.tab == tab && !r.plain && !r.released && r.state != St::Done).map(|r| r.fixit)
    }

    /// Отправка не состоялась (нет сети): запуска как будто не было.
    pub fn drop_req(&mut self, req: &str) {
        if let Some(i) = self.list.iter().rposition(|r| r.req == req && r.state == St::Run) {
            self.list.remove(i);
        }
    }

    pub fn working(&self) -> bool {
        self.list.iter().any(|r| r.state == St::Run && !r.released)
    }

    /// Задачу отправляют заново: прежняя остановка больше не держит агента и очередь.
    pub fn supersede(&mut self, req: &str) {
        for r in self.list.iter_mut().filter(|r| r.req == req && !r.plain && r.state != St::Run) {
            r.released = true;
        }
    }

    pub fn fail_stale(&mut self, now: i64) {
        for r in self.list.iter_mut().filter(|r| r.state == St::Run && now - r.changed_at > STALE_MS) {
            r.end(St::Error, now);
        }
    }

    pub fn tab_busy(&self, tab: &str, now: i64) -> bool {
        self.list.iter().any(|r| r.tab == tab && r.holds(now))
    }

    pub fn fix_busy(&self, fixit: bool, now: i64) -> bool {
        self.list.iter().any(|r| {
            if r.plain {
                return false;
            }
            if r.fixit != fixit {
                return r.state == St::Run && r.step != STEP_THINK && now - r.changed_at < CROSS_WAIT_MAX_MS;
            }
            let token_closed = r.state == St::NoTokens && now - r.finished_at >= TOKEN_STOP_CLOSE_MS;
            (r.holds(now) && !token_closed) || r.uncommitted(now)
        })
    }

    pub fn release_waiting(&mut self, now: i64, wanted: impl Fn(&Run) -> bool) -> usize {
        let mut n = 0;
        for r in self.list.iter_mut() {
            if !r.released && wanted(r) && (r.holds(now) || r.uncommitted(now)) {
                r.released = true;
                n += 1;
            }
        }
        n
    }

    /// Запуски, которые сейчас показывает остров (сроки — как в AgentRuns.visible на Android).
    pub fn island(&mut self, now: i64) -> Vec<serde_json::Value> {
        self.fail_stale(now);
        self.list
            .iter()
            .filter(|r| {
                !r.released
                    && match r.state {
                        St::Run => true,
                        St::Error => r.uncommitted(now) || now - r.finished_at < 10 * 60_000,
                        St::NoTokens => now - r.finished_at < TOKEN_STOP_CLOSE_MS,
                        St::Next | St::Ask => now - r.finished_at < STOP_HOLD_MS,
                        St::Done => now - r.finished_at < 8_000,
                    }
            })
            .map(|r| serde_json::json!({ "req": r.req, "tab": r.tab, "state": r.state, "step": r.step, "plain": r.plain, "auto": !r.no_renew, "resume_at": r.resume_at }))
            .collect()
    }

    /// Что должно пережить перезапуск: запуски fix.zip, не снятые человеком.
    pub fn to_json(&self) -> String {
        let keep: Vec<&Run> = self.list.iter().filter(|r| !r.plain && !r.released && r.state != St::Done && (r.state != St::Error || r.step >= STEP_THINK)).collect();
        serde_json::to_string(&keep).unwrap_or_else(|_| "[]".to_string())
    }

    /// После перезапуска ответа агента мы не видели: запуск держит очередь fix.zip, но не самого агента.
    pub fn from_json(raw: &str, now: i64) -> Runs {
        let mut list: Vec<Run> = serde_json::from_str(raw).unwrap_or_default();
        // STEP_REPO без sent — задача не ушла: она осталась в очереди и отправится заново
        list.retain(|r| now - r.changed_at < STOP_HOLD_MS && !(r.state == St::Run && !r.sent && r.step == STEP_REPO));
        for r in &mut list {
            r.step = STEP_THINK;
            r.state = St::Error;
            r.finished_at = r.changed_at;
        }
        Runs { list }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fix_run_holds_until_released() {
        let mut r = Runs::default();
        r.start("main", "a", false, 0);
        assert!(r.tab_busy("main", 1) && r.fix_busy(false, 1) && !r.tab_busy("x", 1));
        r.task_result("a", true, "", 2);
        r.page_state("main", "", true, 0, 3);
        r.page_state("main", "", false, 0, 100_000);
        assert!(r.fix_busy(false, 100_001));
        assert_eq!(r.release_waiting(100_002, |x| !x.plain), 1);
        assert!(!r.fix_busy(false, 100_003) && !r.tab_busy("main", 100_003));
    }

    #[test]
    fn renew_after_limit_then_commit() {
        let mut r = Runs::default();
        r.start("main", "a", false, 0);
        r.task_result("a", true, "", 1);
        r.page_state("main", "tokens", false, 1_000_000, 2);
        let at = 1_000_000 + RENEW_AFTER_MS;
        assert_eq!(r.renew_due("main", "tokens", true, at - 1), Renew::No);
        assert_eq!(r.renew_due("main", "tokens", true, at), Renew::Reload);
        assert_eq!(r.renew_due("main", "", true, at + RENEW_SETTLE_MS), Renew::Send);
        assert_eq!(r.begin_fix("main", None, false, at + 30_000).as_deref(), Some("a"));
        r.end_fix("a", true, at + 40_000);
        assert!(!r.tab_busy("main", at + 40_001) && !r.fix_busy(false, at + 40_001));
    }

    #[test]
    fn plain_run_ends_after_answer() {
        let mut r = Runs::default();
        r.start("main", "p", true, 0);
        r.task_result("p", true, "", 1);
        r.page_state("main", "", true, 0, 2);
        r.page_state("main", "", false, 0, 1_000);
        assert!(r.tab_busy("main", 1_001) && !r.fix_busy(false, 1_001));
        r.page_state("main", "", false, 0, 1_000 + PLAIN_IDLE_MS);
        assert!(!r.tab_busy("main", 20_000));
    }

    #[test]
    fn tokens_stop_is_reported_once_and_frees_fix_queue() {
        let mut r = Runs::default();
        r.start("main", "a", false, 0);
        r.task_result("a", true, "", 1);
        assert_eq!(r.page_state("main", "tokens", false, 0, 2).as_deref(), Some("a"));
        assert_eq!(r.page_state("main", "tokens", false, 0, 3), None);
        assert!(r.fix_busy(false, 4));
        assert!(!r.fix_busy(false, 2 + TOKEN_STOP_CLOSE_MS) && r.tab_busy("main", 2 + TOKEN_STOP_CLOSE_MS));
        r.supersede("a");
        assert!(!r.tab_busy("main", 20_000));
    }

    #[test]
    fn tools_stop_presses_next_and_restart_keeps_queue() {
        let mut r = Runs::default();
        r.start("main", "a", false, 0);
        r.task_result("a", true, "", 1);
        r.page_state("main", "tools", false, 0, 2);
        assert!(!r.auto_next_due("main", 3));
        assert!(r.auto_next_due("main", 2 + AUTO_NEXT_DELAY_MS));
        r.resume_tab("main", 30_000);
        assert!(r.tab_busy("main", 30_001));
        let back = Runs::from_json(&r.to_json(), 40_000);
        assert!(back.fix_busy(false, 40_001) && !back.tab_busy("main", 40_001));
    }
}
