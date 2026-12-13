package com.app.lifetracker
// Версия: 1.4 (13.12)
// Версия: 1.3 (07.12) — тест: крестик «токены кончились» закрывается сам через 10 с — очередь fix.zip свободна, агент без токенов остаётся занятым. Откат: ClaudeQueueTest.kt 1.2.
// Версия: 1.2 (30.11) — тесты перерыва «Агенты не должны работать»: fix.zip не уходят и агента не занимают, обычные задачи идут. Откат: ClaudeQueueTest.kt 1.1.
// Версия: 1.1 (29.11) — тесты «не закоммиченный fix.zip держит очередь fix.zip» (ответ не пришёл, сбой коммита, перезапуск приложения). Откат: ClaudeQueueTest.kt 1.0.
// Версия: 1.0 (28.11) — тесты очереди задач: правила отправки (ClaudeQueueLogic.pickReady) и занятость агента / очереди fix.zip (AgentRuns.tabBusy / fixBusy / releaseWaiting).

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class ClaudeQueueTest {

    @Before fun reset() {
        AgentRuns.clear()
        AgentRuns.onMark = null
    }

    private fun e(id: String, tab: String, plain: Boolean) = ClaudeQueueLogic.Entry(id, tab, plain)
    private fun ids(l: List<ClaudeQueueLogic.Entry>) = l.map { it.reqId }

    // ---------- правила очереди ----------

    @Test fun plainTasksOfDifferentAgentsDoNotWait() {
        val q = listOf(e("a", "main", true), e("b", "x1", true))
        assertEquals(listOf("a", "b"), ids(ClaudeQueueLogic.pickReady(q, { false }, { false })))
    }

    @Test fun plainTaskWaitsForItsBusyAgent() {
        val q = listOf(e("a", "main", true), e("b", "x1", true))
        assertEquals(listOf("b"), ids(ClaudeQueueLogic.pickReady(q, { it == "main" }, { false })))
    }

    @Test fun secondPlainTaskOfSameAgentWaitsForFirst() {
        val q = listOf(e("a", "main", true), e("b", "main", true))
        assertEquals(listOf("a"), ids(ClaudeQueueLogic.pickReady(q, { false }, { false })))
    }

    @Test fun onlyOneFixAtATimeAcrossAgents() {
        val q = listOf(e("a", "main", false), e("b", "x1", false))
        assertEquals(listOf("a"), ids(ClaudeQueueLogic.pickReady(q, { false }, { false })))
    }

    @Test fun restBlocksFixButNotPlain() {
        val q = listOf(e("a", "main", false), e("b", "x1", true))
        assertEquals(listOf("b"), ids(ClaudeQueueLogic.pickReady(q, { false }, { false }, { false })))
    }

    @Test fun restFixDoesNotReserveItsAgentForPlain() {
        val q = listOf(e("a", "main", false), e("b", "main", true))
        assertEquals(listOf("b"), ids(ClaudeQueueLogic.pickReady(q, { false }, { false }, { false })))
    }

    @Test fun afterRestFixesGoOneByOne() {
        val q = listOf(e("a", "main", false), e("b", "x1", false), e("c", "x2", false))
        assertEquals(listOf("a"), ids(ClaudeQueueLogic.pickReady(q, { false }, { false }, { true })))
    }

    @Test fun fixWaitsWhileFixBusy() {
        val q = listOf(e("a", "main", false), e("b", "x1", false))
        assertTrue(ClaudeQueueLogic.pickReady(q, { false }, { true }).isEmpty())
    }

    @Test fun fixQueueKeepsOrderWhenHeadWaitsForItsAgent() {
        val q = listOf(e("a", "main", false), e("b", "x1", false))
        // агент первой занят обычной задачей: вторая fix.zip не обгоняет её
        assertTrue(ClaudeQueueLogic.pickReady(q, { it == "main" }, { false }).isEmpty())
    }

    @Test fun plainQueueIsIndependentOfFixQueue() {
        val q = listOf(e("f", "main", false), e("p", "x1", true))
        assertEquals(listOf("p"), ids(ClaudeQueueLogic.pickReady(q, { false }, { true })))
    }

    @Test fun laterTaskOfAgentWaitsForEarlierFixOfSameAgent() {
        val q = listOf(e("f", "main", false), e("p", "main", true))
        // fix.zip ждёт очереди — обычная того же агента не обгоняет её
        assertTrue(ClaudeQueueLogic.pickReady(q, { false }, { true }).isEmpty())
    }

    @Test fun sendingEntryHoldsAgentAndFixQueue() {
        val a = e("a", "main", false).also { it.sending = true }
        val q = listOf(a, e("b", "x1", false), e("c", "main", true), e("d", "x2", true))
        assertEquals(listOf("d"), ids(ClaudeQueueLogic.pickReady(q, { false }, { false })))
    }

    // ---------- занятость по запускам агента ----------

    @Test fun agentBusyUntilItsRunIsDone() {
        val r = AgentRuns.start("main", "r1", 0L)
        assertTrue(AgentRuns.tabBusy("main", 1L))
        assertFalse(AgentRuns.tabBusy("x1", 1L))
        AgentRuns.done(r, "1 файл", 5L)
        assertFalse(AgentRuns.tabBusy("main", 6L))
    }

    @Test fun fixBusyFromSendToCommitAndSettlesAfterIt() {
        val r = AgentRuns.start("main", "r1", 0L)
        assertTrue(AgentRuns.fixBusy(1L)) // репозиторий скачивается
        AgentRuns.taskResult("r1", true, "", 2L)
        assertTrue(AgentRuns.fixBusy(3L)) // агент думает
        AgentRuns.beginFix("main", 4L)
        AgentRuns.setStep(r, AgentRuns.STEP_COMMIT, 0f, 5L)
        assertTrue(AgentRuns.fixBusy(6L)) // коммит
        AgentRuns.done(r, "3 файла", 10L)
        assertTrue(AgentRuns.fixBusy(10L + AgentRuns.FIX_SETTLE_MS - 1)) // архив ветки ещё не обновился
        assertFalse(AgentRuns.fixBusy(10L + AgentRuns.FIX_SETTLE_MS))
    }

    @Test fun plainRunDoesNotHoldFixQueue() {
        AgentRuns.start("main", "p1", 0L, plain = true)
        assertTrue(AgentRuns.tabBusy("main", 1L))
        assertFalse(AgentRuns.fixBusy(1L))
    }

    @Test fun noTokensHoldsFixQueueUntilDismissed() {
        val r = AgentRuns.start("main", "r1", 0L)
        AgentRuns.taskResult("r1", true, "", 1L)
        AgentRuns.pageState("main", "tokens", false, 2L)
        assertEquals(AgentRuns.ST_NO_TOKENS, r.state)
        assertTrue(AgentRuns.fixBusy(3L))
        assertTrue(AgentRuns.tabBusy("main", 3L))
        AgentRuns.dismiss(r.id) // крестик на остановленной плашке
        assertFalse(AgentRuns.fixBusy(4L))
        assertFalse(AgentRuns.tabBusy("main", 4L))
    }

    @Test fun noTokensFreesFixQueueByItselfAfterCrossCloses() {
        val r = AgentRuns.start("main", "r1", 0L)
        AgentRuns.taskResult("r1", true, "", 1L)
        AgentRuns.pageState("main", "tokens", false, 2L)
        assertEquals(AgentRuns.ST_NO_TOKENS, r.state)
        assertTrue(AgentRuns.fixBusy(2L + AgentRuns.TOKEN_STOP_CLOSE_MS - 1L)) // крестик ещё в острове
        assertFalse(AgentRuns.fixBusy(2L + AgentRuns.TOKEN_STOP_CLOSE_MS)) // закрылся сам — следующий агент берёт задачу
        assertTrue(AgentRuns.tabBusy("main", 2L + AgentRuns.TOKEN_STOP_CLOSE_MS)) // этот агент без токенов остаётся занятым
    }

    @Test fun toolsLimitHoldsUntilNextPressed() {
        val r = AgentRuns.start("main", "r1", 0L)
        AgentRuns.taskResult("r1", true, "", 1L)
        AgentRuns.pageState("main", "tools", false, 2L)
        assertEquals(AgentRuns.ST_NEXT, r.state)
        assertTrue(AgentRuns.fixBusy(3L))
        AgentRuns.resumeTab("main", 4L)
        assertEquals(AgentRuns.ST_RUN, r.state)
        assertTrue(AgentRuns.fixBusy(5L))
    }

    @Test fun errorAndNothingReleaseQueue() {
        val a = AgentRuns.start("main", "a", 0L)
        AgentRuns.fail(a, "нет сети", 1L)
        assertFalse(AgentRuns.fixBusy(2L))
        val b = AgentRuns.start("x1", "b", 3L)
        AgentRuns.nothing(b, 4L)
        assertFalse(AgentRuns.fixBusy(5L)) // «нечего коммитить» — ждать архива не нужно
    }

    @Test fun staleRunStopsHolding() {
        AgentRuns.start("main", "r1", 0L)
        assertTrue(AgentRuns.fixBusy(AgentRuns.STALE_MS - 1))
        assertFalse(AgentRuns.fixBusy(AgentRuns.STALE_MS + 1)) // ответ не пришёл: запуск стал ошибкой
    }

    @Test fun releaseWaitingFreesThinkingRunButNotACommit() {
        val a = AgentRuns.start("main", "a", 0L)
        AgentRuns.taskResult("a", true, "", 1L)
        assertEquals(1, AgentRuns.releaseWaiting(2L) { !it.plain })
        assertFalse(AgentRuns.fixBusy(3L))
        assertFalse(AgentRuns.tabBusy("main", 3L))
        // запуск, который коммитит, снять нельзя
        val b = AgentRuns.start("x1", "b", 4L)
        AgentRuns.setStep(b, AgentRuns.STEP_COMMIT, 0f, 5L)
        assertEquals(0, AgentRuns.releaseWaiting(6L) { !it.plain })
        assertTrue(AgentRuns.fixBusy(7L))
        assertEquals(AgentRuns.ST_RUN, a.state)
    }

    @Test fun runHoldingTheQueueIsNotEvictedFromList() {
        val first = AgentRuns.start("main", "first", 0L)
        for (n in 1..30) AgentRuns.done(AgentRuns.start("x1", "r$n", n.toLong()), "", n.toLong())
        assertEquals(AgentRuns.ST_RUN, first.state)
        assertTrue(AgentRuns.tabBusy("main", 100L))
    }

    // ---------- не закоммиченный fix.zip ----------

    private class MemStore : AgentRuns.PendingStore {
        var data = ""
        override fun load() = data
        override fun save(data: String) { this.data = data }
    }

    @Test fun staleRunAfterTaskSentKeepsFixQueueUntilDismissed() {
        val r = AgentRuns.start("main", "r1", 0L)
        AgentRuns.taskResult("r1", true, "", 1L)
        val t = AgentRuns.STALE_MS + 2 // последнее движение запуска было в 1
        assertTrue(AgentRuns.fixBusy(t)) // ответ не пришёл (телефон был выключен): fix.zip мог остаться в чате
        assertEquals(AgentRuns.ST_ERROR, r.state)
        assertFalse(AgentRuns.tabBusy("main", t + 1)) // сам агент не занят
        assertTrue(AgentRuns.fixBusy(t + AgentRuns.ERROR_HOLD_MS + 5))
        assertTrue(AgentRuns.visible(t + AgentRuns.ERROR_HOLD_MS + 5).any { it.id == r.id })
        AgentRuns.dismiss(r.id)
        assertFalse(AgentRuns.fixBusy(t + AgentRuns.ERROR_HOLD_MS + 6))
    }

    @Test fun uncommittedHoldEndsAfterStopHold() {
        val r = AgentRuns.start("main", "r1", 0L)
        AgentRuns.taskResult("r1", true, "", 1L)
        AgentRuns.fail(r, "ответ не пришёл", 10L)
        assertTrue(AgentRuns.fixBusy(10L + AgentRuns.STOP_HOLD_MS - 1))
        assertFalse(AgentRuns.fixBusy(10L + AgentRuns.STOP_HOLD_MS))
    }

    @Test fun commitFailureKeepsFixQueueAndReleaseFreesIt() {
        val r = AgentRuns.start("main", "r1", 0L)
        AgentRuns.taskResult("r1", true, "", 1L)
        AgentRuns.beginFix("main", 2L)
        AgentRuns.setStep(r, AgentRuns.STEP_COMMIT, 0f, 3L)
        AgentRuns.fail(r, "нет сети", 4L)
        assertTrue(AgentRuns.fixBusy(5L))
        assertEquals(1, AgentRuns.releaseWaiting(6L) { !it.plain }) // «Не ждать»
        assertFalse(AgentRuns.fixBusy(7L))
    }

    @Test fun errorBeforeAgentGotTheTaskDoesNotHoldFixQueue() {
        val r = AgentRuns.start("main", "r1", 0L)
        AgentRuns.taskResult("r1", false, "не удалось скачать репозиторий", 1L)
        assertEquals(AgentRuns.STEP_REPO, r.step)
        assertFalse(AgentRuns.fixBusy(2L))
    }

    @Test fun lateFixZipRevivesUncommittedRun() {
        val r = AgentRuns.start("main", "r1", 0L)
        AgentRuns.taskResult("r1", true, "", 1L)
        AgentRuns.fail(r, "ответ не пришёл", 10L)
        val same = AgentRuns.beginFix("main", 20L)
        assertTrue(same === r)
        assertEquals(AgentRuns.ST_RUN, r.state)
        AgentRuns.done(r, "2 файла", 30L)
        assertFalse(AgentRuns.fixBusy(30L + AgentRuns.FIX_SETTLE_MS))
    }

    @Test fun unfinishedFixRunSurvivesAppRestart() {
        val st = MemStore()
        AgentRuns.restore(st, 0L)
        val r = AgentRuns.start("main", "r1", 1L)
        AgentRuns.taskResult("r1", true, "", 2L)
        assertTrue(st.data.isNotEmpty())
        AgentRuns.clear() // процесс умер: память пуста, хранилище осталось
        assertFalse(AgentRuns.fixBusy(10L))
        AgentRuns.restore(st, 10L)
        assertTrue(AgentRuns.fixBusy(11L))
        val back = AgentRuns.visible(11L).single()
        assertEquals(AgentRuns.ST_ERROR, back.state)
        assertEquals("main", back.tabId)
        assertEquals(r.reqId, back.reqId)
        AgentRuns.dismiss(back.id)
        assertFalse(AgentRuns.fixBusy(12L))
        assertEquals("", st.data) // закрытая плашка больше не хранится
    }

    @Test fun committedRunIsNotKeptForRestart() {
        val st = MemStore()
        AgentRuns.restore(st, 0L)
        val r = AgentRuns.start("main", "r1", 1L)
        AgentRuns.taskResult("r1", true, "", 2L)
        AgentRuns.done(r, "1 файл", 3L)
        assertEquals("", st.data)
    }

    @Test fun plainRunIsNotKeptForRestart() {
        val st = MemStore()
        AgentRuns.restore(st, 0L)
        AgentRuns.start("main", "p1", 1L, plain = true)
        assertEquals("", st.data)
    }

    @Test fun fixAndFixitHaveSeparateQueues() {
        AgentRuns.clear()
        val run = AgentRuns.start("main", "r1", 0L)
        val q = listOf(ClaudeQueueLogic.Entry("x", "t2", false, fixit = true))
        val busy = { t: Long -> ClaudeQueueLogic.pickReady(q, { false }, { AgentRuns.fixBusy(t, it) }).isEmpty() }
        assertTrue(busy(1L)) // сосед скачивает репозиторий
        AgentRuns.setStep(run, AgentRuns.STEP_THINK, -1f, 2L)
        assertFalse(busy(3L)) // сосед думает — не ждём
        assertTrue(AgentRuns.fixBusy(3L)) // своя очередь fix.zip занята
        AgentRuns.setStep(run, AgentRuns.STEP_COMMIT, 0f, 4L)
        assertTrue(busy(5L)) // сосед коммитит
        assertFalse(busy(4L + AgentRuns.CROSS_WAIT_MAX_MS)) // зависший шаг чужую очередь не держит
        AgentRuns.done(run, "", 6L)
        assertFalse(busy(7L))
    }

    @Test fun fixAndFixitDoNotStartTogether() {
        val q = listOf(ClaudeQueueLogic.Entry("a", "t1", false), ClaudeQueueLogic.Entry("b", "t2", false, fixit = true))
        assertEquals(listOf("a"), ClaudeQueueLogic.pickReady(q, { false }, { false }).map { it.reqId })
        assertEquals(listOf("b"), ClaudeQueueLogic.pickReady(q, { false }, { fixit -> !fixit }).map { it.reqId })
    }
}
