package com.app.lifetracker
// Версия: 1.1 (03.12) — тест расписания собственных карточек (ключ «c:id»). Откат: AutomationPlanTest.kt 1.0.
// Версия: 1.0 (02.12) — тесты расписания вкладки «Автоматизация» ([AutomationPlan]): ближайшее действие, ночное правило через полночь (23:00 → 07:00), дни недели, догон пропущенного (не старше 2 часов), время «задним числом», выключенное расписание, хранение и слияние правил. (Разбор JSON не проверяется: org.json в JVM-тестах недоступен.) Откат: удалить файл.

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Calendar

class AutomationPlanTest {
    private val GRACE = AutomationSchedule.GRACE_MS

    /** Момент по часовому поясу машины. 2026-12-01 — вторник, 2026-12-07 — понедельник. */
    private fun at(y: Int, mo: Int, d: Int, h: Int, mi: Int, s: Int = 0): Long {
        val c = Calendar.getInstance()
        c.clear()
        c.set(y, mo - 1, d, h, mi, s)
        return c.timeInMillis
    }

    private fun rule(on: Int, off: Int, days: Int = AutomationPlan.ALL_DAYS, added: Long = 0L) = AutomationPlan.Rule(on, off, days, added)
    private fun hm(h: Int, m: Int) = h * 60 + m

    private fun plan(vararg rules: AutomationPlan.Rule, enabled: Boolean = true): Map<String, AutomationPlan.Feature> =
        mapOf(AutomationPlan.AIRPLANE to AutomationPlan.Feature(enabled, rules.toList()))

    @Test fun nightRuleOffComesNextMorning() {
        val p = plan(rule(hm(23, 0), hm(7, 0)))
        val e = AutomationPlan.nextDue(p, at(2026, 12, 1, 2, 0))
        assertNotNull(e)
        assertEquals(at(2026, 12, 1, 7, 0), e!!.at)
        assertFalse(e.turnOn)
        val e2 = AutomationPlan.nextDue(p, at(2026, 12, 1, 7, 0))
        assertEquals(at(2026, 12, 1, 23, 0), e2!!.at)
        assertTrue(e2.turnOn)
    }

    @Test fun customCardKeysAreScheduledToo() {
        // собственная карточка «c:abc»: одно действие «нажать в 08:30» (выключения нет), считается наравне с режимом полёта
        val p = mapOf(
            AutomationPlan.AIRPLANE to AutomationPlan.Feature(true, listOf(rule(hm(23, 0), -1))),
            "c:abc" to AutomationPlan.Feature(true, listOf(rule(hm(8, 30), -1)))
        )
        val e = AutomationPlan.nextDue(p, at(2026, 12, 1, 6, 0))
        assertEquals("c:abc", e!!.feature)
        assertEquals(at(2026, 12, 1, 8, 30), e.at)
        assertTrue(e.turnOn)
        val e2 = AutomationPlan.nextDue(p, at(2026, 12, 1, 8, 30))
        assertEquals(AutomationPlan.AIRPLANE, e2!!.feature)
        // выключенная карточка событий не даёт
        val off = mapOf("c:abc" to AutomationPlan.Feature(false, listOf(rule(hm(8, 30), -1))))
        assertNull(AutomationPlan.nextDue(off, at(2026, 12, 1, 6, 0)))
    }

    @Test fun onlyChosenWeekdaysCount() {
        val monday = 1 // ПН = бит 0
        val p = plan(rule(hm(23, 0), -1, monday))
        val e = AutomationPlan.nextDue(p, at(2026, 12, 1, 12, 0)) // вторник
        assertEquals(at(2026, 12, 7, 23, 0), e!!.at)
    }

    @Test fun offOnlyRuleAndOnOnlyRule() {
        val p = plan(rule(-1, hm(6, 30)))
        val e = AutomationPlan.nextDue(p, at(2026, 12, 1, 12, 0))
        assertEquals(at(2026, 12, 2, 6, 30), e!!.at)
        assertFalse(e.turnOn)
        val p2 = plan(rule(hm(22, 15), -1))
        val e2 = AutomationPlan.nextDue(p2, at(2026, 12, 1, 12, 0))
        assertEquals(at(2026, 12, 1, 22, 15), e2!!.at)
        assertTrue(e2.turnOn)
    }

    @Test fun disabledOrEmptyPlanHasNoEvents() {
        assertNull(AutomationPlan.nextDue(plan(rule(hm(23, 0), hm(7, 0)), enabled = false), at(2026, 12, 1, 12, 0)))
        assertNull(AutomationPlan.nextDue(plan(), at(2026, 12, 1, 12, 0)))
        assertNull(AutomationPlan.nextDue(emptyMap(), at(2026, 12, 1, 12, 0)))
    }

    @Test fun ruleAddedJustNowDoesNotFireBackwards() {
        val added = at(2026, 12, 1, 12, 0, 20)
        val p = plan(rule(hm(12, 5), -1, AutomationPlan.ALL_DAYS, added))
        assertEquals(at(2026, 12, 1, 12, 5), AutomationPlan.nextDue(p, added)!!.at)
        // время «12:00» поставили в 12:00:20 — сегодняшнее срабатывание уже в прошлом, ждём завтра
        val p2 = plan(rule(hm(12, 0), -1, AutomationPlan.ALL_DAYS, added))
        assertEquals(at(2026, 12, 2, 12, 0), AutomationPlan.nextDue(p2, added)!!.at)
        assertNull(AutomationPlan.latestDue(AutomationPlan.AIRPLANE, p2[AutomationPlan.AIRPLANE]!!, added - 60_000L, added + 5_000L, GRACE))
    }

    @Test fun missedActionIsCaughtUpWithinTwoHours() {
        val f = plan(rule(hm(23, 0), hm(7, 0)))[AutomationPlan.AIRPLANE]!!
        // телефон был выключен в 07:00 и загрузился в 07:10
        val e = AutomationPlan.latestDue(AutomationPlan.AIRPLANE, f, at(2026, 12, 1, 6, 0), at(2026, 12, 1, 7, 10), GRACE)
        assertEquals(at(2026, 12, 1, 7, 0), e!!.at)
        assertFalse(e.turnOn)
        // а в 10:00 — слишком поздно, не трогаем
        assertNull(AutomationPlan.latestDue(AutomationPlan.AIRPLANE, f, at(2026, 12, 1, 6, 0), at(2026, 12, 1, 10, 0), GRACE))
        // уже обработанное (lastCheck после события) не повторяется
        assertNull(AutomationPlan.latestDue(AutomationPlan.AIRPLANE, f, at(2026, 12, 1, 7, 0), at(2026, 12, 1, 7, 10), GRACE))
    }

    @Test fun onlyTheLatestMissedActionIsApplied() {
        val f = plan(rule(hm(20, 0), hm(20, 30)))[AutomationPlan.AIRPLANE]!!
        // оба действия пропущены (включить в 20:00 и выключить в 20:30) — применяется последнее, «выключить»
        val e = AutomationPlan.latestDue(AutomationPlan.AIRPLANE, f, at(2026, 12, 1, 19, 0), at(2026, 12, 1, 21, 0), GRACE)
        assertEquals(at(2026, 12, 1, 20, 30), e!!.at)
        assertFalse(e.turnOn)
    }

    @Test fun nearestOfTwoFeatures() {
        val m = mapOf(
            AutomationPlan.AIRPLANE to AutomationPlan.Feature(true, listOf(rule(hm(23, 0), -1))),
            AutomationPlan.HOTSPOT to AutomationPlan.Feature(true, listOf(rule(hm(18, 0), -1)))
        )
        val e = AutomationPlan.nextDue(m, at(2026, 12, 1, 12, 0))
        assertEquals(AutomationPlan.HOTSPOT, e!!.feature)
        assertEquals(at(2026, 12, 1, 18, 0), e.at)
    }

    @Test fun encodeDecodeRoundTrip() {
        val f = AutomationPlan.Feature(true, listOf(rule(hm(23, 0), hm(7, 0), 127, 111L), rule(-1, hm(9, 5), 5, 222L)))
        val g = AutomationPlan.decode(AutomationPlan.encode(f))
        assertTrue(g.enabled)
        assertEquals(2, g.rules.size)
        assertEquals(hm(23, 0), g.rules[0].onMin)
        assertEquals(hm(7, 0), g.rules[0].offMin)
        assertEquals(127, g.rules[0].days)
        assertEquals(222L, g.rules[1].addedAt)
        assertFalse(AutomationPlan.decode("").enabled)
        assertFalse(AutomationPlan.decode("0|").enabled)
        assertEquals(0, AutomationPlan.decode("garbage").rules.size)
    }

    @Test fun badRulesAreDropped() {
        val g = AutomationPlan.decode("1|-1:-1:127:1,60:-1:0:1,2000:-1:127:1,60:120:127:1")
        assertEquals(1, g.rules.size) // годится только последнее
        assertEquals(60, g.rules[0].onMin)
    }

    @Test fun mergeKeepsAddedAtAndResetsOnEnable() {
        val old = AutomationPlan.Feature(true, listOf(rule(hm(23, 0), hm(7, 0), 127, 100L)))
        val m1 = AutomationPlan.merge(old, true, listOf(intArrayOf(hm(23, 0), hm(7, 0), 127), intArrayOf(hm(12, 0), -1, 127)), 500L)
        assertEquals(100L, m1.rules[0].addedAt) // прежнее правило
        assertEquals(500L, m1.rules[1].addedAt) // новое
        val off = AutomationPlan.Feature(false, listOf(rule(hm(23, 0), hm(7, 0), 127, 100L)))
        val m2 = AutomationPlan.merge(off, true, listOf(intArrayOf(hm(23, 0), hm(7, 0), 127)), 900L)
        assertEquals(900L, m2.rules[0].addedAt) // расписание включили только что — «прошлое» не догоняется
    }

    @Test fun ruleLimit() {
        val rules = (0 until 20).map { intArrayOf(it * 10, -1, 127) }
        val m = AutomationPlan.merge(AutomationPlan.emptyFeature(), true, rules, 1L)
        assertEquals(AutomationPlan.MAX_RULES, m.rules.size)
    }
}
