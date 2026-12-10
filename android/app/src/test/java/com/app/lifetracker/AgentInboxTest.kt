package com.app.lifetracker
// Версия: 2.0 (10.12) — тесты выбора агента для запроса, который оболочка выполняет сама без страницы ([AgentInboxLogic.pickTab]): номер → id вкладки по порядку, «любой свободный» (0), несуществующий и отключённый агент оболочка не берёт (запрос остаётся странице); запись с текстом и номером агента сохраняет их, а ключ записи по-прежнему зависит от метки t. Откат: AgentInboxTest.kt 1.0.
// Версия: 1.0 (05.12) — тесты «ящика запросов агенту» ([AgentInboxLogic]): свежая запись будит страницу, просроченная (старше суток) или без метки только удаляется, запись, которую страница не смогла обработать за [AgentInboxLogic.MAX_WAKES] бужений, больше не будит; новая отправка той же задачи (другая метка t) начинает счёт заново; счётчики бужений забывают записи, ушедшие из ящика. (Разбор JSON и сеть не проверяются: org.json в JVM-тестах недоступен.) Откат: удалить файл.

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AgentInboxTest {
    private val NOW = 1_800_000_000_000L
    private val HOUR = 3_600_000L

    private fun e(id: String, t: Long) = AgentInboxLogic.Entry(id, t)

    @Test fun freshEntryWakesThePage() {
        val v = AgentInboxLogic.decide(listOf(e("t1", NOW - 5 * 60_000L)), NOW, emptyMap())
        assertEquals(listOf("t1"), v.wake.map { it.id })
        assertTrue(v.expired.isEmpty())
        assertEquals(0, v.spent)
    }

    @Test fun emptyInboxDoesNothing() {
        val v = AgentInboxLogic.decide(emptyList(), NOW, emptyMap())
        assertTrue(v.wake.isEmpty() && v.expired.isEmpty())
    }

    @Test fun entryOlderThanADayIsOnlyRemoved() {
        val v = AgentInboxLogic.decide(listOf(e("old", NOW - 25 * HOUR), e("new", NOW - HOUR)), NOW, emptyMap())
        assertEquals(listOf("new"), v.wake.map { it.id })
        assertEquals(listOf("old"), v.expired.map { it.id })
    }

    @Test fun exactlyADayStillCounts() {
        val v = AgentInboxLogic.decide(listOf(e("edge", NOW - AgentInboxLogic.MAX_AGE_MS)), NOW, emptyMap())
        assertEquals(1, v.wake.size)
    }

    @Test fun entryWithoutStampIsRemoved() {
        val v = AgentInboxLogic.decide(listOf(e("broken", 0L)), NOW, emptyMap())
        assertTrue(v.wake.isEmpty())
        assertEquals(1, v.expired.size)
    }

    @Test fun entryFromTheFutureStillWakes() { // часы второго устройства спешат
        val v = AgentInboxLogic.decide(listOf(e("fast", NOW + 3 * 60_000L)), NOW, emptyMap())
        assertEquals(1, v.wake.size)
    }

    @Test fun pageGetsOnlyLimitedNumberOfWakes() {
        val entry = e("stuck", NOW - HOUR)
        var wakes: Map<String, Int> = emptyMap()
        var woken = 0
        repeat(AgentInboxLogic.MAX_WAKES + 3) {
            val v = AgentInboxLogic.decide(listOf(entry), NOW, wakes)
            woken += v.wake.size
            wakes = AgentInboxLogic.nextWakes(listOf(entry), v.expired, v.wake, wakes)
        }
        assertEquals(AgentInboxLogic.MAX_WAKES, woken)
        val last = AgentInboxLogic.decide(listOf(entry), NOW, wakes)
        assertTrue(last.wake.isEmpty())
        assertEquals(1, last.spent)
    }

    @Test fun newRequestForTheSameTaskStartsCountingAgain() {
        val first = e("task", NOW - 2 * HOUR)
        val wakes = mapOf(first.key to AgentInboxLogic.MAX_WAKES)
        assertTrue(AgentInboxLogic.decide(listOf(first), NOW, wakes).wake.isEmpty())
        val again = e("task", NOW - 60_000L) // задачу отдали агенту заново
        assertEquals(1, AgentInboxLogic.decide(listOf(again), NOW, wakes).wake.size)
    }

    @Test fun wakeCountersForgetEntriesThatLeftTheInbox() {
        val a = e("a", NOW - HOUR)
        val b = e("b", NOW - 2 * HOUR)
        val old = mapOf(a.key to 2, b.key to 1, "gone@1" to 3)
        val next = AgentInboxLogic.nextWakes(listOf(a, b), emptyList(), listOf(a), old)
        assertEquals(mapOf(a.key to 3, b.key to 1), next)
    }

    @Test fun expiredEntriesAreNotKeptInCounters() {
        val old = e("old", NOW - 30 * HOUR)
        val v = AgentInboxLogic.decide(listOf(old), NOW, mapOf(old.key to 1))
        assertTrue(AgentInboxLogic.nextWakes(listOf(old), v.expired, v.wake, mapOf(old.key to 1)).isEmpty())
    }
    private val tabs = listOf("main", "a1b2", "c3d4")

    @Test fun agentNumberPicksTabByOrder() {
        assertEquals("main", AgentInboxLogic.pickTab(1, tabs, emptySet()))
        assertEquals("c3d4", AgentInboxLogic.pickTab(3, tabs, emptySet()))
    }

    @Test fun anyFreeAgentStaysWithThePage() {
        assertEquals(null, AgentInboxLogic.pickTab(0, tabs, emptySet()))
    }

    @Test fun missingAgentStaysWithThePage() {
        assertEquals(null, AgentInboxLogic.pickTab(4, tabs, emptySet()))
        assertEquals(null, AgentInboxLogic.pickTab(-1, tabs, emptySet()))
        assertEquals(null, AgentInboxLogic.pickTab(1, emptyList(), emptySet()))
    }

    @Test fun disabledAgentIsNotGivenTasks() {
        assertEquals(null, AgentInboxLogic.pickTab(2, tabs, setOf("a1b2")))
        assertEquals("main", AgentInboxLogic.pickTab(1, tabs, setOf("a1b2")))
    }

    @Test fun entryKeepsPayloadFields() {
        val en = AgentInboxLogic.Entry("t1", NOW, 2, "cipher", true)
        assertEquals(2, en.n)
        assertEquals("cipher", en.x)
        assertTrue(en.plain)
        assertEquals("t1@$NOW", en.key)
        val v = AgentInboxLogic.decide(listOf(en), NOW, emptyMap())
        assertEquals(listOf("t1"), v.wake.map { it.id })
        assertEquals("cipher", v.wake[0].x)
    }
}
