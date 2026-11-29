package com.app.lifetracker
// Версия: 1.0 (29.11) — тесты работы агентов в фоне (AgentRuns.keepState / onChange): когда нужны служба, процессор и будильник, а когда нет.

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.After
import org.junit.Before
import org.junit.Test

class AgentKeepAliveTest {

    private val hour = 3_600_000L

    @Before fun reset() {
        AgentRuns.clear()
        AgentRuns.onMark = null
        AgentRuns.onChange = null
    }

    @After fun cleanup() {
        AgentRuns.onChange = null // статический объект: чужие тесты не должны получать наш обработчик
        AgentRuns.clear()
    }

    @Test fun noRunsNoService() {
        val k = AgentRuns.keepState(1000L)
        assertFalse(k.alive)
        assertFalse(k.hot)
        assertEquals(0L, k.nextAt)
    }

    @Test fun runningRunKeepsServiceAndCpu() {
        AgentRuns.start("main", "k1", 0L)
        val k = AgentRuns.keepState(1000L)
        assertTrue(k.alive)
        assertTrue(k.hot)
        assertEquals(1, k.running)
        assertEquals(0L, k.nextAt)
    }

    @Test fun finishedRunHoldsOnlyForTheSettleWindow() {
        val r = AgentRuns.start("main", "k2", 0L)
        AgentRuns.taskResult("k2", true, "", 100L)
        AgentRuns.beginFix("main", 200L)
        AgentRuns.done(r, "1 файлов, abcdef0", 10_000L)
        assertTrue(AgentRuns.keepState(11_000L).alive) // очередь fix.zip ещё отправляет следующую задачу
        assertFalse(AgentRuns.keepState(10_000L + AgentRuns.FIX_SETTLE_MS + AgentRuns.KEEP_LEAD_MS).alive)
    }

    @Test fun failedRunDoesNotKeepService() {
        AgentRuns.start("main", "k3", 0L)
        AgentRuns.taskResult("k3", false, "нет сети", 100L)
        assertFalse(AgentRuns.keepState(200L).alive)
    }

    @Test fun staleRunIsFailedAndReleasesService() {
        AgentRuns.start("main", "k4", 0L)
        assertTrue(AgentRuns.keepState(1000L).alive)
        assertFalse(AgentRuns.keepState(AgentRuns.STALE_MS + 1000L).alive) // ответа нет слишком долго — запуск переходит в ошибку
    }

    @Test fun toolsRunKeepsServiceUntilAutoRenewIsOff() {
        val r = AgentRuns.start("main", "k5", 0L)
        AgentRuns.taskResult("k5", true, "", 100L)
        AgentRuns.pageState("main", "tools", false, 2000L)
        assertEquals(AgentRuns.ST_NEXT, r.state)
        val k = AgentRuns.keepState(3000L)
        assertTrue(k.alive)
        assertTrue(k.hot) // «Далее» нажмётся само через несколько секунд
        AgentRuns.setAutoRenew(r.id, false)
        assertFalse(AgentRuns.keepState(3000L).alive) // автопродление выключено — запуск ждёт человека, служба не нужна
    }

    @Test fun plainRunWaitingForNextDoesNotKeepService() {
        val r = AgentRuns.start("main", "k6", 0L, plain = true)
        AgentRuns.taskResult("k6", true, "", 100L)
        AgentRuns.pageState("main", "tools", false, 2000L)
        assertEquals(AgentRuns.ST_NEXT, r.state)
        assertFalse(AgentRuns.keepState(3000L).alive) // «Обычную задачу» двигает человек
    }

    @Test fun tokensWaitUsesAlarmNotCpu() {
        val r = AgentRuns.start("main", "k7", 0L)
        AgentRuns.taskResult("k7", true, "", 100L)
        val reset = 3L * hour
        AgentRuns.pageState("main", "tokens", false, 2000L, resetAt = reset)
        assertEquals(AgentRuns.ST_NO_TOKENS, r.state)
        val resume = reset + AgentRuns.RENEW_AFTER_MS
        assertEquals(resume, r.resumeAt)
        val k = AgentRuns.keepState(hour)
        assertTrue(k.alive)
        assertFalse(k.hot) // до снятия лимита процессор не держим
        assertEquals(resume - AgentRuns.KEEP_LEAD_MS, k.nextAt) // будильник — чуть раньше времени снятия
        assertEquals(resume, k.waitAt)
    }

    @Test fun tokensWaitBecomesHotNearResumeTime() {
        val r = AgentRuns.start("main", "k8", 0L)
        AgentRuns.taskResult("k8", true, "", 100L)
        AgentRuns.pageState("main", "tokens", false, 2000L, resetAt = 2L * hour)
        val near = r.resumeAt - AgentRuns.KEEP_LEAD_MS + 1L
        val k = AgentRuns.keepState(near)
        assertTrue(k.alive)
        assertTrue(k.hot)
        assertEquals(0L, k.nextAt)
        val late = AgentRuns.keepState(r.resumeAt + AgentRuns.KEEP_GIVEUP_MS + 1L)
        assertFalse(late.alive) // слишком долго после назначенного времени — только руками
    }

    @Test fun tokensWithAutoRenewOffDoNotKeepService() {
        val r = AgentRuns.start("main", "k9", 0L)
        AgentRuns.taskResult("k9", true, "", 100L)
        AgentRuns.pageState("main", "tokens", false, 2000L, resetAt = 2L * hour)
        AgentRuns.setAutoRenew(r.id, false)
        assertFalse(AgentRuns.keepState(3000L).alive)
    }

    @Test fun releasedWaitingRunDoesNotKeepService() {
        AgentRuns.start("main", "k10", 0L)
        AgentRuns.taskResult("k10", true, "", 100L)
        assertEquals(1, AgentRuns.releaseWaiting(1000L) { true })
        assertFalse(AgentRuns.keepState(2000L).alive)
    }

    @Test fun onChangeFiresOnStartStepAndStop() {
        var n = 0
        AgentRuns.onChange = { n++ }
        val r = AgentRuns.start("main", "k11", 0L)
        assertTrue(n >= 1) // новый запуск
        val afterStart = n
        AgentRuns.setStep(r, AgentRuns.STEP_THINK, -1f, 10L)
        assertTrue(n > afterStart) // смена шага
        val afterStep = n
        AgentRuns.fail(r, "ошибка", 20L)
        assertTrue(n > afterStep) // остановка
    }

    @Test fun brokenOnChangeDoesNotBreakRuns() {
        AgentRuns.onChange = { throw IllegalStateException("служба недоступна") }
        val r = AgentRuns.start("main", "k12", 0L)
        AgentRuns.setStep(r, AgentRuns.STEP_THINK, -1f, 10L)
        assertEquals(AgentRuns.ST_RUN, r.state)
        assertEquals(AgentRuns.STEP_THINK, r.step)
    }
}
