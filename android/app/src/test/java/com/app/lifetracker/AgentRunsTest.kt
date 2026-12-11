package com.app.lifetracker
// Версия: 3.0 (11.12)
// Версия: 2.2 (07.12) — тест [AgentRuns.resolveUncommitted]: после успешного коммита красная плашка «!» той же вкладки закрывается и не держит очередь, чужая вкладка и идущие запуски не трогаются. Откат: AgentRunsTest.kt 2.1.
// Версия: 2.2 (07.12) — тесты автозакрытия красного крестика «токены кончились» через 10 с: плашка уходит из острова, очередь fix.zip свободна, агент занят до снятия лимита, плашка возвращается, когда Claude снова пишет. Откат: AgentRunsTest.kt 2.1.
// Версия: 2.1 (05.12)
// Версия: 2.0 (02.12) — тесты «доделать в том же диалоге»: остановка по токенам сообщает onTokenStop (только у задачи fix.zip), supersede снимает остановленный запуск задачи (агент и очередь свободны, автопродление выключено), идущие запуски и «Обычная задача» не трогаются. Откат: AgentRunsTest.kt 1.9.
// Версия: 1.9 (01.12) — тесты пустого «Далее» (fruitless): если после «Далее» ответ не пошёл, а страница снова просит «Далее», само больше не нажимаем; если ответ шёл — снова можно. Откат: AgentRunsTest.kt 1.8.
// Версия: 1.8 (01.12) — тест awaitingFix: подсказка странице «агент ждёт fix.zip» только на шаге «Claude думает» и не для «Обычной задачи». Откат: AgentRunsTest.kt 1.7.
// Версия: 1.7 (29.11) — тесты «Claude задал вопрос» (ST_ASK): запуск встаёт на вопрос, держит агента и очередь, ответ человека и fix.zip возвращают его в работу, токены важнее вопроса, «Обычная задача» с вопросом не получает галочку. Откат: AgentRunsTest.kt 1.6.
// Версия: 1.6 (29.11)
// Версия: 1.5 (28.11) — тесты автопродления: время и дата снятия лимита, перезагрузка и «Дальше» в назначенное время, выключенное автопродление, «токены» важнее «Далее». Откат: AgentRunsTest.kt 1.4.
// Версия: 1.4 (28.11) — тесты автонажатия «Далее» (autoNextDue): нажимается, пока fix.zip не пришёл; после fix.zip, у «Обычной задачи» и при токенах — нет. Откат: AgentRunsTest.kt 1.3.
// Версия: 1.3 (28.11) — тесты истории агентов: фразы для журнала событий (закончил, кончились токены, продолжил, ошибка) и вызов onMark. Откат: AgentRunsTest.kt 1.2.
// Версия: 1.2 (28.11) — тесты «Обычной задачи»: один шаг «Claude думает», галочка после конца ответа, fix.zip её не трогает. Откат: AgentRunsTest.kt 1.1.
// Версия: 1.1 (28.11)
// Версия: 1.0 (25.11) — проверка шагов плашки агента Claude в острове (AgentRuns): порядок шагов, доли, итоги, исчезновение.

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class AgentRunsTest {

    @Before fun reset() {
        AgentRuns.clear()
        AgentRuns.onMark = null
    }

    @Test fun fullChain() {
        val r = AgentRuns.start("main", "req1", 0L)
        assertEquals(AgentRuns.STEP_REPO, r.step)
        AgentRuns.taskResult("req1", true, "", 10L)
        assertEquals(AgentRuns.STEP_THINK, r.step)
        assertEquals(-1f, r.frac, 0f)
        val same = AgentRuns.beginFix("main", 20L)
        assertTrue(same === r)
        assertEquals(AgentRuns.STEP_DOWNLOAD, r.step)
        AgentRuns.progress(r, 0.5f, 30L)
        assertEquals(50, AgentRuns.percent(r))
        AgentRuns.setStep(r, AgentRuns.STEP_COMMIT, 0f, 40L)
        AgentRuns.progress(r, 0.8f, 50L)
        AgentRuns.done(r, "3 файлов, abcdef0", 60L)
        assertEquals(AgentRuns.ST_DONE, r.state)
        assertEquals(AgentRuns.STEP_COMMIT, r.step)
        assertEquals("Закоммичено", AgentRuns.title(r))
    }

    @Test fun paywallAtSendIsTokensNotError() {
        val r = AgentRuns.start("main", "pw", 0L)
        AgentRuns.taskResult("pw", false, AgentRuns.TOKENS_SEND_PREFIX + "Бесплатные сообщения снова станут доступны в 15:30", 10L)
        assertEquals(AgentRuns.ST_NO_TOKENS, r.state)
        assertFalse(r.autoRenew)
        assertTrue(AgentRuns.tokensOutUntil("main", 11L) > 11L)
        val e = AgentRuns.start("main", "err", 20L)
        AgentRuns.taskResult("err", false, "нет входа", 30L)
        assertEquals(AgentRuns.ST_ERROR, e.state)
    }

    @Test fun progressNeverGoesBack() {
        val r = AgentRuns.start("main", "req2", 0L)
        AgentRuns.setStep(r, AgentRuns.STEP_DOWNLOAD, 0f, 1L)
        AgentRuns.progress(r, 0.6f, 2L)
        AgentRuns.progress(r, 0.3f, 3L)
        assertEquals(60, AgentRuns.percent(r))
        AgentRuns.progress(r, 7f, 4L)
        assertEquals(100, AgentRuns.percent(r))
    }

    @Test fun fixWithoutTaskCreatesRun() {
        val r = AgentRuns.beginFix("abc", 5L)
        assertEquals("abc", r.tabId)
        assertEquals("", r.reqId)
        assertEquals(AgentRuns.STEP_DOWNLOAD, r.step)
    }

    @Test fun fixGoesToOldestWaitingRunOfSameTab() {
        val a = AgentRuns.start("main", "a", 0L)
        val b = AgentRuns.start("main", "b", 1L)
        val other = AgentRuns.start("x1", "c", 2L)
        AgentRuns.taskResult("a", true, "", 3L)
        AgentRuns.taskResult("b", true, "", 4L)
        AgentRuns.taskResult("c", true, "", 5L)
        assertTrue(AgentRuns.beginFix("main", 6L) === a)
        assertTrue(AgentRuns.beginFix("main", 7L) === b)
        assertTrue(AgentRuns.beginFix("x1", 8L) === other)
    }

    @Test fun sendFailureIsError() {
        val r = AgentRuns.start("main", "req3", 0L)
        AgentRuns.taskResult("req3", false, "нет входа", 5L)
        assertEquals(AgentRuns.ST_ERROR, r.state)
        assertEquals(AgentRuns.STEP_REPO, r.step)
        assertEquals("Ошибка · Репозиторий", AgentRuns.title(r))
        assertEquals("Агент 2 · нет входа", AgentRuns.detail(r, 2))
    }

    @Test fun finishedRunsDisappear() {
        val ok = AgentRuns.start("main", "ok", 0L)
        AgentRuns.done(ok, "1 файлов, abc", 100L)
        val bad = AgentRuns.start("main", "bad", 0L)
        AgentRuns.fail(bad, "нет сети", 100L)
        assertEquals(2, AgentRuns.visible(100L + AgentRuns.DONE_HOLD_MS - 1).size)
        val later = AgentRuns.visible(100L + AgentRuns.DONE_HOLD_MS + 1)
        assertEquals(1, later.size)
        assertEquals(AgentRuns.ST_ERROR, later[0].state)
        AgentRuns.dismiss(bad.id)
        assertTrue(AgentRuns.visible(100L + AgentRuns.DONE_HOLD_MS + 2).isEmpty())
    }

    @Test fun staleRunBecomesError() {
        val r = AgentRuns.start("main", "slow", 0L)
        AgentRuns.taskResult("slow", true, "", 1L)
        val list = AgentRuns.visible(AgentRuns.STALE_MS + 10L)
        assertEquals(1, list.size)
        assertEquals(AgentRuns.ST_ERROR, r.state)
        assertFalse(AgentRuns.visible(AgentRuns.STALE_MS + 10L).isEmpty())
    }

    @Test fun detailLine() {
        val r = AgentRuns.start("main", "d", 0L)
        AgentRuns.setStep(r, AgentRuns.STEP_DOWNLOAD, 0.62f, 1L)
        assertEquals("Агент 3 · шаг 3 из 4 · 62 %", AgentRuns.detail(r, 3))
        AgentRuns.setStep(r, AgentRuns.STEP_THINK, -1f, 2L)
        assertEquals("Агент 3 · шаг 2 из 4", AgentRuns.detail(r, 3))
    }

    private fun thinking(tab: String, req: String): AgentRuns.Run {
        val r = AgentRuns.start(tab, req, 0L)
        AgentRuns.taskResult(req, true, "", 1L)
        return r
    }

    @Test fun tokensRanOutIsCross() {
        val r = thinking("main", "t1")
        AgentRuns.pageState("main", "tokens", false, 100L)
        assertEquals(AgentRuns.ST_NO_TOKENS, r.state)
        assertEquals("Задача не выполнена", AgentRuns.title(r))
        assertTrue(AgentRuns.detail(r, 1, 100L).startsWith("Агент 1 · токены закончились · продолжу "))
    }

    @Test fun toolsRanOutWaitsForNext() {
        val r = thinking("main", "t2")
        AgentRuns.pageState("main", "tools", false, 100L)
        assertEquals(AgentRuns.ST_NEXT, r.state)
        assertEquals("Нужно нажать «Далее»", AgentRuns.title(r))
    }

    @Test fun otherTabAndOtherStepAreIgnored() {
        val r = thinking("main", "t3")
        AgentRuns.pageState("x1", "tokens", false, 100L)
        assertEquals(AgentRuns.ST_RUN, r.state)
        AgentRuns.setStep(r, AgentRuns.STEP_DOWNLOAD, 0.2f, 101L)
        AgentRuns.pageState("main", "tools", false, 102L)
        assertEquals(AgentRuns.ST_RUN, r.state)
        AgentRuns.pageState("main", "", false, 103L)
        assertEquals(AgentRuns.ST_RUN, r.state)
    }

    @Test fun nextButtonResumesAndGraceIgnoresStalePage() {
        val r = thinking("main", "t4")
        AgentRuns.pageState("main", "tools", false, 100L)
        AgentRuns.resumeTab("main", 200L)
        assertEquals(AgentRuns.ST_RUN, r.state)
        assertEquals(AgentRuns.STEP_THINK, r.step)
        AgentRuns.pageState("main", "tools", false, 200L + AgentRuns.RESUME_GRACE_MS - 1) // страница ещё показывает прежнее
        assertEquals(AgentRuns.ST_RUN, r.state)
        AgentRuns.pageState("main", "tools", false, 200L + AgentRuns.RESUME_GRACE_MS + 1) // действительно не пошло
        assertEquals(AgentRuns.ST_NEXT, r.state)
    }

    @Test fun resumeTabDoesNotTouchNoTokens() {
        val r = thinking("main", "t5")
        AgentRuns.pageState("main", "tokens", false, 100L)
        AgentRuns.resumeTab("main", 200L)
        assertEquals(AgentRuns.ST_NO_TOKENS, r.state)
    }

    @Test fun generationStartedByHandResumesStoppedRun() {
        val a = thinking("main", "t6")
        AgentRuns.pageState("main", "tokens", false, 100L)
        AgentRuns.pageState("main", "", true, 200L)
        assertEquals(AgentRuns.ST_RUN, a.state)
        val b = thinking("x1", "t7")
        AgentRuns.pageState("x1", "tools", false, 100L)
        AgentRuns.pageState("x1", "", true, 200L)
        assertEquals(AgentRuns.ST_RUN, b.state)
    }

    @Test fun fixAfterStopRevivesSameRun() {
        val r = thinking("main", "t8")
        AgentRuns.pageState("main", "tools", false, 100L)
        val same = AgentRuns.beginFix("main", 300L)
        assertTrue(same === r)
        assertEquals(AgentRuns.ST_RUN, r.state)
        assertEquals(AgentRuns.STEP_DOWNLOAD, r.step)
        assertEquals(1, AgentRuns.visible(301L).size)
    }

    @Test fun stoppedRunsWaitLongAndCanBeDismissed() {
        val a = thinking("main", "t9")
        val b = thinking("x1", "t10")
        AgentRuns.pageState("main", "tokens", false, 1000L)
        AgentRuns.pageState("x1", "tools", false, 1000L)
        assertEquals(2, AgentRuns.visible(1000L + AgentRuns.TOKEN_STOP_CLOSE_MS - 1L).size)
        // «токены» (a) закрывается сам через TOKEN_STOP_CLOSE_MS, «Далее» (b) висит до STOP_HOLD_MS
        assertEquals(listOf(b.id), AgentRuns.visible(1000L + AgentRuns.ERROR_HOLD_MS + 5L).map { it.id })
        assertTrue(AgentRuns.visible(1000L + AgentRuns.STOP_HOLD_MS + 1L).isEmpty())
        AgentRuns.dismiss(a.id)
        assertEquals(1, AgentRuns.visible(2000L).size)
        assertEquals(AgentRuns.ST_NEXT, b.state)
    }

    @Test fun plainTaskHasOneStepAndGetsCheckmark() {
        val r = AgentRuns.start("main", "p1", 0L, plain = true)
        assertEquals(AgentRuns.STEP_THINK, r.step)
        assertEquals("Claude думает", AgentRuns.title(r))
        assertEquals("Агент 1 · обычная задача", AgentRuns.detail(r, 1))
        AgentRuns.pageState("main", "", false, 100L) // ещё не отправлено — ничего не меняется
        assertEquals(AgentRuns.ST_RUN, r.state)
        AgentRuns.taskResult("p1", true, "", 200L)
        AgentRuns.pageState("main", "", false, 300L) // ответ ещё не шёл
        AgentRuns.pageState("main", "", false, 20_000L)
        assertEquals(AgentRuns.ST_RUN, r.state)
        AgentRuns.pageState("main", "", true, 21_000L) // Claude пишет
        AgentRuns.pageState("main", "", false, 22_000L)
        assertEquals(AgentRuns.ST_RUN, r.state) // пауза между вызовами инструментов ещё не конец
        AgentRuns.pageState("main", "", true, 24_000L)
        AgentRuns.pageState("main", "", false, 25_000L)
        AgentRuns.pageState("main", "", false, 25_000L + AgentRuns.PLAIN_IDLE_MS)
        assertEquals(AgentRuns.ST_DONE, r.state)
        assertEquals("Готово", AgentRuns.title(r))
    }

    @Test fun fixZipDoesNotTouchPlainRun() {
        val p = AgentRuns.start("main", "p2", 0L, plain = true)
        AgentRuns.taskResult("p2", true, "", 1L)
        val f = AgentRuns.beginFix("main", 2L)
        assertTrue(f !== p)
        assertEquals(AgentRuns.STEP_THINK, p.step)
    }

    @Test fun plainSendFailureIsError() {
        val r = AgentRuns.start("main", "p3", 0L, plain = true)
        AgentRuns.taskResult("p3", false, "нет сети", 5L)
        assertEquals(AgentRuns.ST_ERROR, r.state)
        assertEquals("Ошибка", AgentRuns.title(r))
    }

    private val clock: (Long) -> String = { "t$it" }

    @Test fun historyDone() {
        val r = AgentRuns.start("main", "h1", 1000L)
        assertEquals("Агент 2 начал работать над задачей в ⟦t1000⟧", AgentRuns.historyText(r, 2, clock))
        AgentRuns.taskResult("h1", true, "", 1500L)
        AgentRuns.beginFix("main", 2000L)
        AgentRuns.done(r, "3 файлов, abcdef0", 6000L)
        assertEquals("Агент 2 начал работать над задачей в ⟦t1000⟧ и закончил в ⟦t6000⟧", AgentRuns.historyText(r, 2, clock))
    }

    @Test fun historyNoTokens() {
        val r = AgentRuns.start("main", "h2", 1000L)
        AgentRuns.taskResult("h2", true, "", 1500L)
        AgentRuns.pageState("main", "tokens", false, 2000L)
        assertEquals(AgentRuns.ST_NO_TOKENS, r.state)
        assertEquals("Агент 3 начал работать над задачей в ⟦t1000⟧ и в ⟦t2000⟧ у него закончились токены", AgentRuns.historyText(r, 3, clock))
    }

    @Test fun historyResumeAfterStop() {
        val r = AgentRuns.start("main", "h3", 1000L)
        AgentRuns.taskResult("h3", true, "", 1500L)
        AgentRuns.pageState("main", "tokens", false, 2000L)
        AgentRuns.pageState("main", "", true, 3000L) // ответ снова пошёл
        assertEquals(AgentRuns.ST_RUN, r.state)
        AgentRuns.beginFix("main", 4000L)
        AgentRuns.done(r, "1 файлов, abcdef0", 5000L)
        assertEquals(
            "Агент 1 начал работать над задачей в ⟦t1000⟧, в ⟦t2000⟧ у него закончились токены, в ⟦t3000⟧ продолжил работу и закончил в ⟦t5000⟧",
            AgentRuns.historyText(r, 1, clock)
        )
    }

    @Test fun historyError() {
        val r = AgentRuns.start("main", "h4", 1000L)
        AgentRuns.taskResult("h4", false, "нет сети", 1005L)
        assertEquals("Агент 1 начал работать над задачей в ⟦t1000⟧ и в ⟦t1005⟧ произошла ошибка: нет сети", AgentRuns.historyText(r, 1, clock))
    }

    @Test fun onMarkIsCalledForEveryMark() {
        var calls = 0
        AgentRuns.onMark = { calls++ }
        val r = AgentRuns.start("main", "h5", 0L)
        AgentRuns.taskResult("h5", true, "", 1L)
        AgentRuns.pageState("main", "tools", false, 2L)
        assertEquals(AgentRuns.ST_NEXT, r.state)
        assertEquals(2, calls) // начал + кончились инструменты
        AgentRuns.resumeTab("main", 3L)
        assertEquals(3, calls)
    }

    @Test fun autoNextWhenToolsRanOutAndNoFix() {
        val r = AgentRuns.start("main", "a1", 0L)
        AgentRuns.taskResult("a1", true, "", 1L)
        assertFalse(AgentRuns.autoNextDue("main", 5L)) // инструменты ещё не кончились
        AgentRuns.pageState("main", "tools", false, 100L)
        assertEquals(AgentRuns.ST_NEXT, r.state)
        assertFalse(AgentRuns.autoNextDue("main", 100L + AgentRuns.AUTO_NEXT_DELAY_MS - 1)) // ждём: вдруг fix.zip ещё придёт
        assertTrue(AgentRuns.autoNextDue("main", 100L + AgentRuns.AUTO_NEXT_DELAY_MS))
        assertFalse(AgentRuns.autoNextDue("main", 100L + AgentRuns.AUTO_NEXT_DELAY_MS + 1)) // попытка уже была
        assertTrue(AgentRuns.autoNextDue("main", 100L + AgentRuns.AUTO_NEXT_DELAY_MS + AgentRuns.AUTO_NEXT_RETRY_MS)) // не вышло — повтор
    }

    @Test fun autoNextStopsAfterEmptyNext() {
        val r = AgentRuns.start("main", "e1", 0L)
        AgentRuns.taskResult("e1", true, "", 1L)
        AgentRuns.pageState("main", "tools", false, 100L)
        assertTrue(AgentRuns.autoNextDue("main", 100L + AgentRuns.AUTO_NEXT_DELAY_MS))
        AgentRuns.resumeTab("main", 30_000L) // «Далее» нажато
        val later = 30_000L + AgentRuns.RESUME_GRACE_MS + 1
        AgentRuns.pageState("main", "tools", false, later) // ответ не пошёл, страница опять просит «Далее»
        assertEquals(AgentRuns.ST_NEXT, r.state)
        assertTrue(r.fruitless)
        assertFalse(AgentRuns.autoNextDue("main", later + AgentRuns.AUTO_NEXT_DELAY_MS * 10))
    }

    @Test fun autoNextAllowedAgainAfterRealAnswer() {
        val r = AgentRuns.start("main", "e2", 0L)
        AgentRuns.taskResult("e2", true, "", 1L)
        AgentRuns.pageState("main", "tools", false, 100L)
        AgentRuns.resumeTab("main", 30_000L)
        AgentRuns.pageState("main", "", true, 31_000L) // Claude пишет ответ
        val later = 31_000L + AgentRuns.RESUME_GRACE_MS + 1
        AgentRuns.pageState("main", "tools", false, later)
        assertFalse(r.fruitless)
        assertTrue(AgentRuns.autoNextDue("main", later + AgentRuns.AUTO_NEXT_DELAY_MS))
    }

    @Test fun autoNextNotAfterFixDelivered() {
        val r = AgentRuns.start("main", "a2", 0L)
        AgentRuns.taskResult("a2", true, "", 1L)
        AgentRuns.beginFix("main", 10L) // fix.zip пришёл
        AgentRuns.pageState("main", "tools", false, 100L) // Claude всё равно просит «Далее»
        assertEquals(AgentRuns.ST_RUN, r.state)
        assertFalse(AgentRuns.autoNextDue("main", 100L + AgentRuns.AUTO_NEXT_DELAY_MS * 10))
        AgentRuns.done(r, "1 файлов, abcdef0", 200L) // закоммичено — задача выполнена
        AgentRuns.pageState("main", "tools", false, 300L)
        assertFalse(AgentRuns.autoNextDue("main", 300L + AgentRuns.AUTO_NEXT_DELAY_MS * 10))
    }

    @Test fun autoNextCancelledWhenFixArrivesDuringWait() {
        val r = AgentRuns.start("main", "a3", 0L)
        AgentRuns.taskResult("a3", true, "", 1L)
        AgentRuns.pageState("main", "tools", false, 100L)
        AgentRuns.beginFix("main", 100L + AgentRuns.AUTO_NEXT_DELAY_MS - 1) // fix.zip успел прийти
        assertEquals(AgentRuns.STEP_DOWNLOAD, r.step)
        assertFalse(AgentRuns.autoNextDue("main", 100L + AgentRuns.AUTO_NEXT_DELAY_MS * 3))
    }

    @Test fun autoNextNotForPlainTaskNorTokens() {
        val plain = AgentRuns.start("p", "a4", 0L, plain = true)
        AgentRuns.taskResult("a4", true, "", 1L)
        AgentRuns.pageState("p", "tools", false, 100L)
        assertEquals(AgentRuns.ST_NEXT, plain.state)
        assertFalse(AgentRuns.autoNextDue("p", 100L + AgentRuns.AUTO_NEXT_DELAY_MS * 3))
        val t = AgentRuns.start("t", "a5", 0L)
        AgentRuns.taskResult("a5", true, "", 1L)
        AgentRuns.pageState("t", "tokens", false, 100L)
        assertEquals(AgentRuns.ST_NO_TOKENS, t.state)
        assertFalse(AgentRuns.autoNextDue("t", 100L + AgentRuns.AUTO_NEXT_DELAY_MS * 3))
    }

    @Test fun autoNextHasLimit() {
        val r = AgentRuns.start("main", "a6", 0L)
        AgentRuns.taskResult("a6", true, "", 1L)
        AgentRuns.pageState("main", "tools", false, 100L)
        var now = 100L + AgentRuns.AUTO_NEXT_DELAY_MS
        var presses = 0
        repeat(AgentRuns.AUTO_NEXT_MAX + 5) {
            if (AgentRuns.autoNextDue("main", now)) presses++
            now += AgentRuns.AUTO_NEXT_RETRY_MS
        }
        assertEquals(AgentRuns.AUTO_NEXT_MAX, presses)
        assertEquals(AgentRuns.ST_NEXT, r.state) // дальше — руками, плашка остаётся
    }

    // ---------- автопродление ----------

    private fun tokensRun(tab: String, req: String, resetAt: Long, now: Long): AgentRuns.Run {
        val r = AgentRuns.start(tab, req, 0L)
        AgentRuns.taskResult(req, true, "", 1L)
        AgentRuns.pageState(tab, "tokens", false, now, resetAt)
        assertEquals(AgentRuns.ST_NO_TOKENS, r.state)
        return r
    }

    @Test fun autoRenewIsOnByDefaultAndResumeTimeIsResetPlusMinute() {
        val r = tokensRun("main", "r1", 10_000_000L, 1_000L)
        assertTrue(r.autoRenew)
        assertEquals(10_000_000L + AgentRuns.RENEW_AFTER_MS, r.resumeAt)
    }

    @Test fun unknownResetTimeFallsBackToFiveHours() {
        val r = tokensRun("main", "r2", 0L, 1_000L)
        assertEquals(1_000L + AgentRuns.RENEW_FALLBACK_MS + AgentRuns.RENEW_AFTER_MS, r.resumeAt)
    }

    @Test fun nothingBeforeResumeTime() {
        val r = tokensRun("main", "r3", 10_000_000L, 1_000L)
        assertEquals(AgentRuns.RENEW_NONE, AgentRuns.autoRenewStep("main", "tokens", true, r.resumeAt - 1))
    }

    @Test fun reloadsWhileLimitStillShownThenSendsWhenGone() {
        val r = tokensRun("main", "r4", 10_000_000L, 1_000L)
        val t0 = r.resumeAt
        assertEquals(AgentRuns.RENEW_RELOAD, AgentRuns.autoRenewStep("main", "tokens", true, t0))
        assertEquals(AgentRuns.RENEW_NONE, AgentRuns.autoRenewStep("main", "", true, t0 + 1_000L)) // страница ещё грузится
        assertEquals(AgentRuns.RENEW_SEND, AgentRuns.autoRenewStep("main", "", true, t0 + AgentRuns.RENEW_SETTLE_MS))
        AgentRuns.resumeTab("main", t0 + AgentRuns.RENEW_SETTLE_MS + 500L, fromTokens = true)
        assertEquals(AgentRuns.ST_RUN, r.state)
        assertEquals(0L, r.resumeAt)
    }

    @Test fun sendsImmediatelyIfPageAlreadyClean() {
        val r = tokensRun("main", "r5", 10_000_000L, 1_000L)
        assertEquals(AgentRuns.RENEW_SEND, AgentRuns.autoRenewStep("main", "", true, r.resumeAt))
        assertEquals(AgentRuns.RENEW_NONE, AgentRuns.autoRenewStep("main", "", true, r.resumeAt + 1L))
        assertEquals(AgentRuns.RENEW_SEND, AgentRuns.autoRenewStep("main", "", true, r.resumeAt + AgentRuns.RENEW_SEND_RETRY_MS)) // не ушло — повтор
    }

    @Test fun doesNotSendOutsideChat() {
        val r = tokensRun("main", "r6", 10_000_000L, 1_000L)
        assertEquals(AgentRuns.RENEW_NONE, AgentRuns.autoRenewStep("main", "", false, r.resumeAt))
    }

    @Test fun switchedOffRenewNeverActsAndShowsInDetail() {
        val r = tokensRun("main", "r7", 10_000_000L, 1_000L)
        AgentRuns.setAutoRenew(r.id, false)
        assertEquals(AgentRuns.RENEW_NONE, AgentRuns.autoRenewStep("main", "", true, r.resumeAt + 1_000_000L))
        assertTrue(AgentRuns.detail(r, 1, 2_000L).contains("автопродление выключено"))
        AgentRuns.setAutoRenew(r.id, true)
        assertTrue(AgentRuns.detail(r, 1, 2_000L).contains("продолжу"))
    }

    @Test fun renewHasLimit() {
        val r = tokensRun("main", "r8", 10_000_000L, 1_000L)
        var now = r.resumeAt
        var acts = 0
        repeat(AgentRuns.RENEW_MAX + 5) {
            if (AgentRuns.autoRenewStep("main", "tokens", true, now) != AgentRuns.RENEW_NONE) acts++
            now += AgentRuns.RENEW_RELOAD_RETRY_MS
        }
        assertEquals(AgentRuns.RENEW_MAX, acts)
        assertEquals(AgentRuns.ST_NO_TOKENS, r.state)
        assertTrue(AgentRuns.detail(r, 1, now).contains("не сработало"))
    }

    @Test fun switchedOffRenewStopsAutoNext() {
        val r = AgentRuns.start("main", "r9", 0L)
        AgentRuns.taskResult("r9", true, "", 1L)
        AgentRuns.pageState("main", "tools", false, 100L)
        AgentRuns.setAutoRenew(r.id, false)
        assertFalse(AgentRuns.autoNextDue("main", 100L + AgentRuns.AUTO_NEXT_DELAY_MS * 3))
        assertTrue(AgentRuns.detail(r, 1, 200L).contains("нажмите на круг"))
    }

    @Test fun tokensBeatNextWhenPageShowsLimit() {
        val r = AgentRuns.start("main", "r10", 0L)
        AgentRuns.taskResult("r10", true, "", 1L)
        AgentRuns.pageState("main", "tools", false, 100L)
        assertEquals(AgentRuns.ST_NEXT, r.state)
        AgentRuns.pageState("main", "tokens", false, 200L, 5_000_000L)
        assertEquals(AgentRuns.ST_NO_TOKENS, r.state)
        assertEquals(5_000_000L + AgentRuns.RENEW_AFTER_MS, r.resumeAt)
        assertFalse(AgentRuns.autoNextDue("main", 200L + AgentRuns.AUTO_NEXT_DELAY_MS * 3))
    }

    @Test fun tokenStopClosesItselfAfterTenSeconds() {
        val r = tokensRun("main", "r11", 0L, 1_000L)
        assertTrue(AgentRuns.visible(1_000L).any { it.id == r.id })
        assertTrue(AgentRuns.visible(1_000L + AgentRuns.TOKEN_STOP_CLOSE_MS - 1L).any { it.id == r.id })
        assertFalse(AgentRuns.visible(1_000L + AgentRuns.TOKEN_STOP_CLOSE_MS).any { it.id == r.id })
        assertEquals(AgentRuns.ST_NO_TOKENS, r.state) // остановка не снимается: автопродление и +N+ работают
        assertTrue(r.autoRenew)
    }

    @Test fun autoClosedTokenStopReturnsWhenClaudeWritesAgain() {
        val r = tokensRun("main", "r11b", 0L, 1_000L)
        assertFalse(AgentRuns.visible(1_000L + AgentRuns.TOKEN_STOP_CLOSE_MS + 1L).any { it.id == r.id })
        AgentRuns.pageState("main", "", true, 50_000L)
        assertEquals(AgentRuns.ST_RUN, r.state)
        assertTrue(AgentRuns.visible(50_001L).any { it.id == r.id })
    }

    @Test fun longLimitWaitKeepsAgentBusyUntilResumeTimeButNotTheFixQueue() {
        // лимит снимется через 20 ч: агент занят и спустя 6 ч после остановки; очередь fix.zip после автозакрытия крестика идёт к другим агентам
        val h = 3_600_000L
        val r = tokensRun("main", "r12", 20 * h, 1_000L) // лимит снимется через 20 ч (resetAt), остановка — в 1 с
        assertTrue(AgentRuns.fixBusy(1_000L + AgentRuns.TOKEN_STOP_CLOSE_MS - 1L)) // крестик ещё показан
        assertFalse(AgentRuns.fixBusy(1_000L + AgentRuns.TOKEN_STOP_CLOSE_MS))
        assertFalse(AgentRuns.fixBusy(8 * h))
        assertTrue(AgentRuns.tabBusy("main", 8 * h))
        assertTrue(AgentRuns.tabBusy("main", r.resumeAt))
        assertFalse(AgentRuns.tabBusy("main", r.resumeAt + AgentRuns.STOP_HOLD_MS + 1))
    }

    @Test fun askStopsRunAndHoldsAgentAndQueue() {
        val r = AgentRuns.start("main", "q1", 0L)
        AgentRuns.taskResult("q1", true, "", 1L)
        AgentRuns.pageState("main", "ask", false, 100L)
        assertEquals(AgentRuns.ST_ASK, r.state)
        assertEquals("Claude задал вопрос", AgentRuns.title(r))
        assertTrue(AgentRuns.detail(r, 2, 100L).contains("нажмите на круг"))
        assertTrue(AgentRuns.visible(100L).any { it.id == r.id })
        assertTrue(AgentRuns.tabBusy("main", 200L))
        assertTrue(AgentRuns.fixBusy(200L))
        // человек закрыл плашку — агент и очередь свободны
        AgentRuns.dismiss(r.id)
        assertFalse(AgentRuns.tabBusy("main", 300L))
        assertFalse(AgentRuns.fixBusy(300L))
    }

    @Test fun askRunResumesWhenClaudeWritesAgain() {
        val r = AgentRuns.start("main", "q2", 0L)
        AgentRuns.taskResult("q2", true, "", 1L)
        AgentRuns.pageState("main", "ask", false, 100L)
        assertEquals(AgentRuns.ST_ASK, r.state)
        AgentRuns.pageState("main", "", true, 5_000L) // человек ответил, Claude пишет
        assertEquals(AgentRuns.ST_RUN, r.state)
        assertEquals(AgentRuns.STEP_THINK, r.step)
    }

    @Test fun askRunContinuesWhenFixArrives() {
        val r = AgentRuns.start("main", "q3", 0L)
        AgentRuns.taskResult("q3", true, "", 1L)
        AgentRuns.pageState("main", "ask", false, 100L)
        val same = AgentRuns.beginFix("main", 200L)
        assertTrue(same === r)
        assertEquals(AgentRuns.ST_RUN, r.state)
        assertEquals(AgentRuns.STEP_DOWNLOAD, r.step)
    }

    @Test fun askIgnoredAfterFixDelivered() {
        val r = AgentRuns.start("main", "q4", 0L)
        AgentRuns.taskResult("q4", true, "", 1L)
        AgentRuns.beginFix("main", 10L)
        AgentRuns.pageState("main", "ask", false, 100L) // fix.zip уже идёт — вопрос в конце ответа задачу не останавливает
        assertEquals(AgentRuns.ST_RUN, r.state)
        assertEquals(AgentRuns.STEP_DOWNLOAD, r.step)
    }

    @Test fun staleAskRightAfterResumeIsIgnored() {
        val r = AgentRuns.start("main", "q5", 0L)
        AgentRuns.taskResult("q5", true, "", 1L)
        AgentRuns.pageState("main", "ask", false, 100L)
        AgentRuns.pageState("main", "", true, 1_000L)
        AgentRuns.pageState("main", "ask", false, 1_000L + AgentRuns.RESUME_GRACE_MS / 2) // страница ещё показывает прежний вопрос
        assertEquals(AgentRuns.ST_RUN, r.state)
    }

    @Test fun tokensBeatAsk() {
        val r = AgentRuns.start("main", "q6", 0L)
        AgentRuns.taskResult("q6", true, "", 1L)
        AgentRuns.pageState("main", "ask", false, 100L)
        AgentRuns.pageState("main", "tokens", false, 200L)
        assertEquals(AgentRuns.ST_NO_TOKENS, r.state)
    }

    @Test fun plainTaskWithQuestionWaitsInsteadOfDone() {
        val r = AgentRuns.start("main", "q7", 0L, plain = true)
        AgentRuns.taskResult("q7", true, "", 1L)
        AgentRuns.pageState("main", "ask", false, 50L) // Claude ещё не писал ответ — вопросу не верим
        assertEquals(AgentRuns.ST_RUN, r.state)
        AgentRuns.pageState("main", "", true, 100L)
        AgentRuns.pageState("main", "ask", false, 200L)
        assertEquals(AgentRuns.ST_ASK, r.state)
        AgentRuns.pageState("main", "", false, 200L + AgentRuns.PLAIN_IDLE_MS * 2)
        assertEquals(AgentRuns.ST_ASK, r.state) // галочки нет: ждём ответа человека
    }

    @Test fun askOnOtherTabDoesNotTouchThisRun() {
        val r = AgentRuns.start("main", "q8", 0L)
        AgentRuns.taskResult("q8", true, "", 1L)
        AgentRuns.pageState("other", "ask", false, 100L)
        assertEquals(AgentRuns.ST_RUN, r.state)
    }

    @Test fun askIsWrittenToHistory() {
        val r = AgentRuns.start("main", "q9", 0L)
        AgentRuns.taskResult("q9", true, "", 1L)
        AgentRuns.pageState("main", "ask", false, 100L)
        val text = AgentRuns.historyText(r, 2) { "10:00" }
        assertTrue(text, text.contains("задал вопрос"))
    }

    @Test fun askDoesNotKeepServiceAlive() {
        AgentRuns.start("main", "q10", 0L)
        AgentRuns.taskResult("q10", true, "", 1L)
        AgentRuns.pageState("main", "ask", false, 100L)
        assertFalse(AgentRuns.keepState(200L).alive) // ждём человека, не процессор
    }

    @Test fun awaitingFixOnlyWhileThinking() {
        assertFalse(AgentRuns.awaitingFix("main"))
        val r = AgentRuns.start("main", "w1", 0L)
        assertFalse(AgentRuns.awaitingFix("main")) // шаг 1: репозиторий ещё качается
        AgentRuns.taskResult("w1", true, "", 10L)
        assertTrue(AgentRuns.awaitingFix("main"))
        assertFalse(AgentRuns.awaitingFix("other"))
        AgentRuns.beginFix("main", 20L)
        assertFalse(AgentRuns.awaitingFix("main")) // fix.zip уже пришёл
        assertEquals(AgentRuns.STEP_DOWNLOAD, r.step)
    }

    @Test fun tokenStopReportsFixTaskOnly() {
        val got = ArrayList<String>()
        AgentRuns.onTokenStop = { got.add(it.reqId) }
        try {
            val a = AgentRuns.start("main", "taskA", 0L)
            AgentRuns.taskResult("taskA", true, "", 10L)
            AgentRuns.pageState("main", "tokens", false, 20L)
            assertEquals(AgentRuns.ST_NO_TOKENS, a.state)
            assertEquals(listOf("taskA"), got)
            // «Обычная задача» красного крестика с отметкой +N+ не получает
            val p = AgentRuns.start("t2", "taskP", 30L, plain = true)
            AgentRuns.taskResult("taskP", true, "", 40L)
            AgentRuns.pageState("t2", "tokens", false, 50L)
            assertEquals(listOf("taskA"), got)
            assertTrue(p.plain)
        } finally {
            AgentRuns.onTokenStop = null
        }
    }

    @Test fun supersedeFreesAgentAndQueue() {
        val a = AgentRuns.start("main", "taskA", 0L)
        AgentRuns.taskResult("taskA", true, "", 10L)
        AgentRuns.pageState("main", "tokens", false, 20L)
        assertEquals(AgentRuns.ST_NO_TOKENS, a.state)
        assertTrue(AgentRuns.tabBusy("main", 30L))
        assertTrue(AgentRuns.fixBusy(30L))
        AgentRuns.supersede("taskA")
        assertFalse(AgentRuns.tabBusy("main", 40L))
        assertFalse(AgentRuns.fixBusy(40L))
        assertFalse(a.autoRenew)
        assertFalse(AgentRuns.visible(40L).contains(a))
    }

    @Test fun supersedeLeavesRunningAndOtherTasks() {
        val run = AgentRuns.start("main", "taskA", 0L)
        AgentRuns.taskResult("taskA", true, "", 10L)
        val other = AgentRuns.start("t2", "taskB", 5L)
        AgentRuns.taskResult("taskB", true, "", 15L)
        AgentRuns.pageState("t2", "tokens", false, 20L)
        AgentRuns.supersede("taskA") // идёт, а не остановлен — остаётся
        assertEquals(AgentRuns.ST_RUN, run.state)
        assertTrue(AgentRuns.tabBusy("main", 30L))
        assertEquals(AgentRuns.ST_NO_TOKENS, other.state) // чужая задача
        assertTrue(AgentRuns.tabBusy("t2", 30L))
    }

    @Test fun tokenStopGoesToLatestTaskOfTab() {
        val got = ArrayList<String>()
        AgentRuns.onTokenStop = { got.add(it.reqId) }
        try {
            val stale = AgentRuns.start("main", "", 0L) // давний запуск без задачи, застрявший на «Claude думает»
            stale.step = AgentRuns.STEP_THINK
            val a = AgentRuns.start("main", "taskA", 5L)
            AgentRuns.taskResult("taskA", true, "", 10L)
            AgentRuns.pageState("main", "tokens", false, 20L)
            assertEquals(AgentRuns.ST_NO_TOKENS, a.state)
            assertEquals(AgentRuns.ST_RUN, stale.state)
            assertEquals(listOf("taskA"), got)
        } finally {
            AgentRuns.onTokenStop = null
        }
    }

    // ---------- кому достаётся пришедший fix.zip (beginFix) ----------

    @Test fun fixSkipsRunReleasedByHuman() {
        val a = thinking("main", "ra")
        AgentRuns.pageState("main", "ask", false, 100L) // агент ответил вопросом
        assertEquals(AgentRuns.ST_ASK, a.state)
        assertEquals(1, AgentRuns.releaseWaiting(150L) { it.reqId == "ra" }) // «Не ждать»
        val b = thinking("main", "rb") // следующая задача ушла тому же агенту
        assertTrue(AgentRuns.beginFix("main", 200L) === b)
        assertEquals(AgentRuns.ST_ASK, a.state) // чужой запуск не тронут
        assertEquals(AgentRuns.STEP_DOWNLOAD, b.step)
    }

    @Test fun fixSkipsDismissedStoppedRun() {
        val a = thinking("main", "rc")
        AgentRuns.pageState("main", "tokens", false, 100L)
        assertEquals(AgentRuns.ST_NO_TOKENS, a.state)
        AgentRuns.dismiss(a.id) // крестик на плашке
        val b = thinking("main", "rd")
        assertTrue(AgentRuns.beginFix("main", 200L) === b)
        assertEquals(AgentRuns.ST_NO_TOKENS, a.state)
    }

    @Test fun fixPrefersLiveRunOverUncommittedError() {
        val a = thinking("main", "re")
        AgentRuns.fail(a, "ответ не пришёл", 50L) // давний запуск мог остаться не закоммиченным
        val b = thinking("main", "rf")
        assertTrue(AgentRuns.beginFix("main", 100L) === b)
        assertEquals(AgentRuns.ST_ERROR, a.state)
        assertEquals(AgentRuns.STEP_THINK, a.step)
    }

    @Test fun fixFallsBackToUncommittedErrorWhenNothingLive() {
        val a = thinking("main", "rg")
        AgentRuns.fail(a, "ответ не пришёл", 50L)
        assertTrue(AgentRuns.beginFix("main", 100L) === a) // агент дописал fix.zip позже — запуск оживает
        assertEquals(AgentRuns.ST_RUN, a.state)
        assertEquals(AgentRuns.STEP_DOWNLOAD, a.step)
    }

    @Test fun fixWithHintGoesToThatTask() {
        val a = thinking("main", "rh")
        val b = thinking("main", "ri")
        assertTrue(AgentRuns.beginFix("main", 10L, "ri") === b) // на странице чат задачи ri
        assertEquals(AgentRuns.STEP_DOWNLOAD, b.step)
        assertEquals(AgentRuns.STEP_THINK, a.step)
        assertTrue(AgentRuns.beginFix("main", 11L, "rh") === a)
    }

    @Test fun fixWithHintOfFinishedTaskStartsNewRun() {
        val a = thinking("main", "rj")
        val b = thinking("x1", "rk")
        val first = AgentRuns.beginFix("main", 10L, "rj")
        assertTrue(first === a)
        AgentRuns.done(a, "1 файлов, abcdef0", 20L)
        val again = AgentRuns.beginFix("main", 30L, "rj") // ещё один fix.zip в том же чате
        assertTrue(again !== a)
        assertEquals("", again.reqId)
        assertEquals(AgentRuns.STEP_THINK, b.step) // чужие запуски не трогаются
    }

    @Test fun fixWithHintDoesNotTakeOtherTabsRun() {
        val a = thinking("x1", "rl")
        val f = AgentRuns.beginFix("main", 10L, "rl")
        assertTrue(f !== a)
        assertEquals(AgentRuns.STEP_THINK, a.step)
    }

    @Test fun fixBeforeSendResultTakesSendingRun() {
        val r = AgentRuns.start("main", "rm", 0L) // итог отправки ещё не дошёл, а fix.zip уже пришёл
        assertTrue(AgentRuns.beginFix("main", 10L) === r)
        assertEquals(AgentRuns.STEP_DOWNLOAD, r.step)
        AgentRuns.taskResult("rm", true, "", 20L) // итог пришёл с опозданием
        assertEquals(AgentRuns.STEP_DOWNLOAD, r.step) // назад на «Claude думает» не возвращаемся
        AgentRuns.setStep(r, AgentRuns.STEP_COMMIT, 0f, 30L)
        AgentRuns.taskResult("rm", true, "", 40L)
        assertEquals(AgentRuns.STEP_COMMIT, r.step)
    }

    @Test
    fun resolveUncommittedClosesErrorPlatesOfTab() {
        AgentRuns.clear()
        val bad = AgentRuns.start("main", "r1", 0L)
        AgentRuns.setStep(bad, AgentRuns.STEP_THINK, -1f, 1L)
        AgentRuns.fail(bad, "ответ не пришёл", 2L)
        val other = AgentRuns.start("t2", "r2", 3L)
        AgentRuns.setStep(other, AgentRuns.STEP_THINK, -1f, 4L)
        AgentRuns.fail(other, "ответ не пришёл", 5L)
        val live = AgentRuns.start("main", "r3", 6L)
        assertTrue(AgentRuns.fixBusy(10L))
        assertEquals(1, AgentRuns.resolveUncommitted("main", live.id))
        assertTrue(AgentRuns.visible(10L).none { it === bad })
        assertTrue(AgentRuns.visible(10L).any { it === other }) // чужая вкладка осталась
        assertTrue(AgentRuns.visible(10L).any { it === live }) // идущий запуск не тронут
        assertEquals(1, AgentRuns.resolveUncommitted(null)) // ручной коммит закрывает все
        assertTrue(AgentRuns.visible(10L).none { it === other })
    }
}
