package com.app.lifetracker
// Версия: 1.1 (30.11) — тесты токенов у агента без запуска ([AgentRuns.tokensOutUntil]): лимит на странице запоминается, Claude снова пишет — снимается, у агента без лимита 0. Откат: убрать два теста внизу файла.
// Версия: 1.0 (29.11) — тесты «Привета» всем агентам (AgentHello): окно токенов 5 ч 1 мин от момента, когда «Привет» ушёл; агента «Привет» не занимает; повторный «Привет» окно не сдвигает; сбой отправки окна не заводит; окно переживает перезапуск; токены, кончившиеся у агента, которому дали задачу внутри окна, ждут конца окна от «Привета», а не от задачи. Откат: удалить файл.

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class AgentHelloTest {
    private val H = 1_000_000_000L
    private val MIN = 60_000L
    private val HOUR = 3_600_000L

    class MemStore(var data: String = "") : AgentHello.Store {
        override fun load(): String = data
        override fun save(data: String) { this.data = data }
    }

    @Before fun reset() {
        AgentHello.clear()
        AgentRuns.clear()
        AgentRuns.onMark = null
    }

    private fun hello(tab: String, at: Long): String {
        val rid = AgentHello.newReqId(tab, at)
        assertTrue(AgentHello.begin(tab, rid, at))
        AgentHello.onResult(rid, true, "", at)
        return rid
    }

    @Test fun windowIsFiveHoursAndOneMinute() {
        assertEquals((5 * 60 + 1) * MIN, AgentHello.WINDOW_MS)
        hello("main", H)
        assertEquals(H + AgentHello.WINDOW_MS, AgentHello.windowEnd("main", H + HOUR))
        assertEquals(H, AgentHello.startOf("main", H + HOUR))
        assertEquals(0L, AgentHello.windowEnd("main", H + AgentHello.WINDOW_MS)) // окно кончилось
        assertEquals(0L, AgentHello.windowEnd("abc", H)) // другому агенту «Привет» не отправляли
    }

    @Test fun reqIdIsSafeAndRecognised() {
        val id = AgentHello.newReqId("a1b2c3", H)
        assertTrue(id.startsWith(AgentHello.REQ_PREFIX))
        assertTrue(Regex("^[A-Za-z0-9]{1,64}$").matches(id))
    }

    @Test fun helloDoesNotMakeAgentBusy() {
        hello("main", H)
        assertFalse(AgentRuns.tabBusy("main", H + MIN))
        assertFalse(AgentRuns.fixBusy(H + MIN))
        assertTrue(AgentRuns.visible(H + MIN).isEmpty())
    }

    @Test fun secondHelloDoesNotShiftWindow() {
        hello("main", H)
        assertFalse(AgentHello.begin("main", AgentHello.newReqId("main", H + HOUR), H + HOUR))
        assertEquals(H + AgentHello.WINDOW_MS, AgentHello.windowEnd("main", H + HOUR))
    }

    @Test fun pendingBlocksSecondSendUntilResult() {
        val rid = AgentHello.newReqId("main", H)
        assertTrue(AgentHello.begin("main", rid, H))
        assertTrue(AgentHello.isPending("main", H + MIN))
        assertFalse(AgentHello.begin("main", AgentHello.newReqId("main", H + 1), H + 1))
        AgentHello.onResult(rid, true, "", H + 5_000L)
        assertFalse(AgentHello.isPending("main", H + 6_000L))
        assertEquals(H + 5_000L + AgentHello.WINDOW_MS, AgentHello.windowEnd("main", H + 6_000L))
    }

    @Test fun staleSendIsForgotten() {
        assertTrue(AgentHello.begin("main", AgentHello.newReqId("main", H), H))
        assertFalse(AgentHello.isPending("main", H + 7 * MIN))
        assertTrue(AgentHello.begin("main", AgentHello.newReqId("main", H + 7 * MIN), H + 7 * MIN))
    }

    @Test fun failedSendStartsNoWindowAndAllowsRetry() {
        val rid = AgentHello.newReqId("main", H)
        assertTrue(AgentHello.begin("main", rid, H))
        AgentHello.onResult(rid, false, "во вкладке нет входа в Claude", H + 1000L)
        assertEquals(0L, AgentHello.windowEnd("main", H + 2000L))
        assertTrue(AgentHello.stateJson(listOf("main"), { false }, H + 2000L).contains("нет входа"))
        assertTrue(AgentHello.begin("main", AgentHello.newReqId("main", H + 3000L), H + 3000L))
    }

    @Test fun unknownResultIsIgnored() {
        AgentHello.onResult("agenthellozzz", true, "", H)
        assertEquals(0L, AgentHello.windowEnd("main", H))
    }

    @Test fun windowSurvivesRestartAndExpiredOnesAreDropped() {
        val s = MemStore()
        AgentHello.attach(s, H)
        hello("main", H)
        hello("abc", H - 6 * HOUR + 0L) // это окно к моменту перезапуска уже кончилось
        AgentHello.clear()
        val s2 = MemStore(s.data)
        AgentHello.attach(s2, H + 2 * HOUR)
        assertEquals(H + AgentHello.WINDOW_MS, AgentHello.windowEnd("main", H + 2 * HOUR))
        assertEquals(0L, AgentHello.windowEnd("abc", H + 2 * HOUR))
    }

    @Test fun forgetRemovesWindow() {
        val s = MemStore()
        AgentHello.attach(s, H)
        hello("abc", H)
        AgentHello.forget("abc")
        assertEquals(0L, AgentHello.windowEnd("abc", H + MIN))
        assertFalse(s.data.contains("abc"))
    }

    @Test fun stateJsonShape() {
        hello("main", H)
        val j = AgentHello.stateJson(listOf("main", "abc"), { it == "abc" }, H + HOUR)
        assertTrue(j.contains("\"main\":{\"at\":$H,\"end\":${H + AgentHello.WINDOW_MS},\"pending\":false,\"busy\":false"))
        assertTrue(j.contains("\"abc\":{\"at\":0,\"end\":0,\"pending\":false,\"busy\":true"))
    }

    // ---------- токены у агента, которому дали задачу внутри окна «Привета» ----------

    @Test fun tokensWaitForHelloWindowNotForTask() {
        hello("main", H)
        val taskAt = H + 2 * HOUR
        AgentRuns.start("main", "r1", taskAt)
        AgentRuns.taskResult("r1", true, "", taskAt + 1000L)
        val stopAt = taskAt + HOUR
        AgentRuns.pageState("main", "tokens", false, stopAt) // время снятия со страницы не прочитано
        val r = AgentRuns.visible(stopAt).first()
        assertEquals(AgentRuns.ST_NO_TOKENS, r.state)
        assertEquals(H + AgentHello.WINDOW_MS, r.resumeAt) // от «Привета», а не stopAt + 5 ч 1 мин
        assertTrue(r.resumeAt < stopAt + AgentHello.WINDOW_MS)
    }

    @Test fun tokensWithoutHelloWaitFromStop() {
        AgentRuns.start("main", "r1", H)
        AgentRuns.taskResult("r1", true, "", H + 1000L)
        AgentRuns.pageState("main", "tokens", false, H + HOUR)
        val r = AgentRuns.visible(H + HOUR).first()
        assertEquals(H + HOUR + AgentHello.WINDOW_MS, r.resumeAt)
    }

    @Test fun expiredHelloDoesNotAffectTokens() {
        hello("main", H)
        val taskAt = H + AgentHello.WINDOW_MS + MIN // «Привет» давно отработал
        AgentRuns.start("main", "r1", taskAt)
        AgentRuns.taskResult("r1", true, "", taskAt + 1000L)
        AgentRuns.pageState("main", "tokens", false, taskAt + HOUR)
        val r = AgentRuns.visible(taskAt + HOUR).first()
        assertEquals(taskAt + HOUR + AgentHello.WINDOW_MS, r.resumeAt)
    }

    @Test fun timeReadFromPageBeatsHelloWindow() {
        hello("main", H)
        val taskAt = H + HOUR
        AgentRuns.start("main", "r1", taskAt)
        AgentRuns.taskResult("r1", true, "", taskAt + 1000L)
        val reset = taskAt + 2 * HOUR
        AgentRuns.pageState("main", "tokens", false, taskAt + HOUR, resetAt = reset)
        assertEquals(reset + AgentRuns.RENEW_AFTER_MS, AgentRuns.visible(taskAt + HOUR).first().resumeAt)
    }

    @Test fun helloOfOtherAgentDoesNotAffectThisOne() {
        hello("abc", H)
        AgentRuns.start("main", "r1", H + HOUR)
        AgentRuns.taskResult("r1", true, "", H + HOUR + 1000L)
        AgentRuns.pageState("main", "tokens", false, H + 2 * HOUR)
        assertEquals(H + 2 * HOUR + AgentHello.WINDOW_MS, AgentRuns.visible(H + 2 * HOUR).first().resumeAt)
    }

    // ---------- токены кончились у агента без запуска ----------

    @Test fun tokensOutTrackedWithoutRun() {
        assertEquals(0L, AgentRuns.tokensOutUntil("main", H))
        AgentRuns.pageState("main", "tokens", false, H, resetAt = H + HOUR)
        assertEquals(H + HOUR + AgentRuns.RENEW_AFTER_MS, AgentRuns.tokensOutUntil("main", H + MIN))
        assertEquals(0L, AgentRuns.tokensOutUntil("abc", H + MIN)) // другой агент не затронут
        assertEquals(0L, AgentRuns.tokensOutUntil("main", H + 2 * HOUR)) // время снятия прошло
    }

    @Test fun tokensOutClearedWhenClaudeWritesAgain() {
        AgentRuns.pageState("main", "tokens", false, H, resetAt = H + HOUR)
        AgentRuns.pageState("main", "", false, H + MIN) // страница без лимита в кадре — отметка не снимается
        assertTrue(AgentRuns.tokensOutUntil("main", H + 2 * MIN) > 0L)
        AgentRuns.pageState("main", "", true, H + 3 * MIN) // Claude пишет ответ — токены есть
        assertEquals(0L, AgentRuns.tokensOutUntil("main", H + 4 * MIN))
    }
}
