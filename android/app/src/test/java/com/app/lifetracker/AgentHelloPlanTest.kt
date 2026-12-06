package com.app.lifetracker
// Версия: 1.1 (06.12) — отложенный «Привет» агентам без токенов: хранение, просрочка (сутки), ближайшее время ([AgentHelloPlan.encodeDefer] / [decodeDefer] / [earliestDefer]). Откат: AgentHelloPlanTest.kt 1.0.
// Версия: 1.0 (01.12) — тесты «Привета» по расписанию: ближайшее и пропущенное время ([AgentHelloPlan.nextDue] / [AgentHelloPlan.latestDue]) — сценарий «поставил через 5 минут, перезагрузил телефон, открыл приложение», догон пропущенного (не старше 2 часов), время, поставленное «задним числом», переход через полночь и неделю; хранение и слияние; принудительный «Привет» при идущем окне токенов ([AgentHello.begin] с force) не сдвигает начало окна, [AgentHello.okAt]. (Разбор JSON не проверяется: org.json в JVM-тестах недоступен.) Откат: удалить файл.

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.util.Calendar

class AgentHelloPlanTest {
    private val GRACE = AgentHelloSchedule.GRACE_MS

    /** Момент: год-месяц-день часы:минуты:секунды по часовому поясу машины. 2026-12-01 — вторник. */
    private fun at(y: Int, mo: Int, d: Int, h: Int, mi: Int, s: Int = 0): Long {
        val c = Calendar.getInstance()
        c.clear()
        c.set(y, mo - 1, d, h, mi, s)
        return c.timeInMillis
    }

    private fun days(vararg entries: Pair<Int, AgentHelloPlan.Slot>): List<List<AgentHelloPlan.Slot>> {
        val out = List(7) { ArrayList<AgentHelloPlan.Slot>() }
        for ((day, slot) in entries) out[day].add(slot)
        return out
    }

    private fun slot(h: Int, m: Int, added: Long = 0L) = AgentHelloPlan.Slot(h * 60 + m, added)

    @Before fun reset() {
        AgentHello.clear()
        AgentHelloSchedule.clearForTest()
    }

    @Test fun nextDueIsTheSlotInFiveMinutes() {
        val added = at(2026, 12, 1, 12, 0, 20)
        val d = days(1 to slot(12, 5, added)) // вторник
        assertEquals(at(2026, 12, 1, 12, 5), AgentHelloPlan.nextDue(d, added))
        assertEquals(at(2026, 12, 8, 12, 5), AgentHelloPlan.nextDue(d, at(2026, 12, 1, 12, 5))) // сработало — следующая неделя
    }

    @Test fun emptyScheduleHasNoDue() {
        assertEquals(0L, AgentHelloPlan.nextDue(AgentHelloPlan.empty(), at(2026, 12, 1, 12, 0)))
        assertEquals(0L, AgentHelloPlan.latestDue(AgentHelloPlan.empty(), 0L, at(2026, 12, 1, 12, 0), GRACE))
    }

    @Test fun dueFiresExactlyAtItsMinute() {
        val added = at(2026, 12, 1, 12, 0, 20)
        val d = days(1 to slot(12, 5, added))
        assertEquals(0L, AgentHelloPlan.latestDue(d, added, at(2026, 12, 1, 12, 4, 59), GRACE))
        assertEquals(at(2026, 12, 1, 12, 5), AgentHelloPlan.latestDue(d, added, at(2026, 12, 1, 12, 5), GRACE))
    }

    @Test fun missedSlotIsCaughtUpWithinTwoHours() {
        // телефон перезагружен, приложение открыто в 12:40, а «Привет» был назначен на 12:05
        val d = days(1 to slot(12, 5, 0L))
        val last = at(2026, 12, 1, 12, 1)
        assertEquals(at(2026, 12, 1, 12, 5), AgentHelloPlan.latestDue(d, last, at(2026, 12, 1, 12, 40), GRACE))
        assertEquals(at(2026, 12, 1, 12, 5), AgentHelloPlan.latestDue(d, last, at(2026, 12, 1, 14, 5), GRACE)) // ровно 2 часа
        assertEquals(0L, AgentHelloPlan.latestDue(d, last, at(2026, 12, 1, 14, 30), GRACE)) // слишком поздно
    }

    @Test fun consumedSlotDoesNotFireTwice() {
        val d = days(1 to slot(12, 5, 0L))
        assertEquals(0L, AgentHelloPlan.latestDue(d, at(2026, 12, 1, 12, 5), at(2026, 12, 1, 12, 6), GRACE))
    }

    @Test fun slotAddedAfterItsTimeDoesNotFireToday() {
        val d = days(1 to slot(9, 0, at(2026, 12, 1, 9, 3)))
        assertEquals(0L, AgentHelloPlan.latestDue(d, 0L, at(2026, 12, 1, 9, 10), GRACE))
        assertEquals(at(2026, 12, 8, 9, 0), AgentHelloPlan.nextDue(d, at(2026, 12, 1, 9, 3)))
    }

    @Test fun catchUpCrossesMidnight() {
        val d = days(0 to slot(23, 30)) // понедельник 23:30
        assertEquals(at(2026, 11, 30, 23, 30), AgentHelloPlan.latestDue(d, 0L, at(2026, 12, 1, 0, 30), GRACE))
    }

    @Test fun ofTwoMissedSlotsOnlyTheLatestFires() {
        val d = days(1 to slot(7, 0), 1 to slot(7, 30))
        assertEquals(at(2026, 12, 1, 7, 30), AgentHelloPlan.latestDue(d, 0L, at(2026, 12, 1, 7, 45), GRACE))
        assertEquals(at(2026, 12, 1, 7, 30), AgentHelloPlan.nextDue(d, at(2026, 12, 1, 7, 10)))
    }

    @Test fun nextDueWrapsFromSundayToMonday() {
        val d = days(0 to slot(8, 0))
        assertEquals(at(2026, 12, 7, 8, 0), AgentHelloPlan.nextDue(d, at(2026, 12, 6, 20, 0)))
    }

    @Test fun storageRoundTrip() {
        val d = days(1 to slot(12, 5, 111L), 1 to slot(7, 0, 222L), 6 to slot(23, 59, 333L))
        val back = AgentHelloPlan.decode(AgentHelloPlan.encode(d))
        assertEquals(7, back.size)
        assertEquals(listOf(7 * 60, 12 * 60 + 5), back[1].map { it.minute }) // по возрастанию
        assertEquals(listOf(222L, 111L), back[1].map { it.addedAt })
        assertEquals(listOf(23 * 60 + 59), back[6].map { it.minute })
        assertTrue(back[0].isEmpty())
    }

    @Test fun decodeToleratesGarbage() {
        assertEquals(7, AgentHelloPlan.decode(null).size)
        assertEquals(7, AgentHelloPlan.decode("").size)
        val back = AgentHelloPlan.decode("x:y;5000:1,60:2;;;;;")
        assertEquals(listOf(60), back[1].map { it.minute }) // 5000 вне суток, «x:y» не число
    }

    @Test fun mergeKeepsAddedAtOfKnownTimes() {
        val old = days(1 to slot(7, 0, 111L))
        val merged = AgentHelloPlan.merge(old, listOf(emptyList(), listOf(7 * 60, 8 * 60 + 15), emptyList(), emptyList(), emptyList(), emptyList(), emptyList()), 999L)
        assertEquals(listOf(7 * 60, 8 * 60 + 15), merged[1].map { it.minute })
        assertEquals(listOf(111L, 999L), merged[1].map { it.addedAt }) // старое время сохранило метку, новое — «сейчас»
    }

    @Test fun mergeDropsDuplicatesAndLimitsPerDay() {
        val many = (0 until 20).map { it * 10 } + listOf(0, 10)
        val merged = AgentHelloPlan.merge(AgentHelloPlan.empty(), List(7) { if (it == 2) many else emptyList() }, 1L)
        assertEquals(AgentHelloPlan.MAX_PER_DAY, merged[2].size)
        assertEquals(merged[2].map { it.minute }.distinct().size, merged[2].size)
        assertTrue(merged[0].isEmpty())
    }

    // ---------- «Привет»: принудительная отправка и учёт успешных ----------

    private val H = 1_000_000_000L
    private val HOUR = 3_600_000L

    @Test fun forcedHelloIsSentInsideRunningWindowAndKeepsItsStart() {
        val first = AgentHello.newReqId("main", H)
        assertTrue(AgentHello.begin("main", first, H))
        AgentHello.onResult(first, true, "", H)
        val again = AgentHello.newReqId("main", H + HOUR)
        assertFalse(AgentHello.begin("main", again, H + HOUR)) // обычный повторный «Привет» не нужен
        assertTrue(AgentHello.begin("main", again, H + HOUR, true)) // а по расписанию — уходит
        AgentHello.onResult(again, true, "", H + HOUR + 5_000L)
        assertEquals(H, AgentHello.startOf("main", H + HOUR + 10_000L)) // начало окна токенов прежнее
        assertEquals(H + HOUR + 5_000L, AgentHello.okAt("main")) // но успех отмечен
    }

    @Test fun okAtIsZeroUntilHelloWentOutAndNotSetOnFailure() {
        assertEquals(0L, AgentHello.okAt("main"))
        val rid = AgentHello.newReqId("main", H)
        assertTrue(AgentHello.begin("main", rid, H, true))
        AgentHello.onResult(rid, false, "нет сети", H + 1000L)
        assertEquals(0L, AgentHello.okAt("main"))
        val retry = AgentHello.newReqId("main", H + 3000L)
        assertTrue(AgentHello.begin("main", retry, H + 3000L, true)) // после сбоя повтор разрешён
        AgentHello.onResult(retry, true, "", H + 4000L)
        assertEquals(H + 4000L, AgentHello.okAt("main"))
    }

    @Test fun lastErrorSurvivesRetryAndClearsOnSuccess() {
        assertEquals("", AgentHello.lastError("main"))
        val rid = AgentHello.newReqId("main", H)
        assertTrue(AgentHello.begin("main", rid, H, true))
        AgentHello.onResult(rid, false, "время ожидания вышло", H + 1000L)
        assertEquals("время ожидания вышло", AgentHello.lastError("main"))
        val retry = AgentHello.newReqId("main", H + 3000L)
        assertTrue(AgentHello.begin("main", retry, H + 3000L, true))
        assertEquals("время ожидания вышло", AgentHello.lastError("main")) // новая попытка причину не стирает
        AgentHello.onResult(retry, true, "", H + 4000L)
        assertEquals("", AgentHello.lastError("main"))
    }

    @Test fun keepIsOffWhenScheduleIsEmpty() {
        val k = AgentHelloSchedule.keep(H)
        assertFalse(k.alive)
        assertFalse(k.hot)
        assertEquals(0L, k.wakeAt)
    }

    @Test fun deferredHelloRoundTripsAndPicksEarliest() {
        val now = at(2026, 12, 7, 5, 0)
        val m = LinkedHashMap<String, AgentHelloPlan.Defer>()
        m["a1"] = AgentHelloPlan.Defer(now, now, now + 3 * 3_600_000L)
        m["a10"] = AgentHelloPlan.Defer(now, now, now + 2 * 3_600_000L)
        val back = AgentHelloPlan.decodeDefer(AgentHelloPlan.encodeDefer(m), now + 60_000L)
        assertEquals(setOf("a1", "a10"), back.keys)
        assertEquals(now + 3 * 3_600_000L, back["a1"]!!.notBefore)
        assertEquals(now, back["a10"]!!.slot)
        assertEquals(now + 2 * 3_600_000L, AgentHelloPlan.earliestDefer(back, now + 60_000L)) // раньше — у того, у кого токены вернутся раньше
        assertEquals(0L, AgentHelloPlan.earliestDefer(emptyMap(), now))
    }

    @Test fun deferredHelloExpiresAfterADay() {
        val now = at(2026, 12, 7, 5, 0)
        val m = mapOf("a1" to AgentHelloPlan.Defer(now, now, now + 3_600_000L))
        val raw = AgentHelloPlan.encodeDefer(m)
        assertEquals(1, AgentHelloPlan.decodeDefer(raw, now + AgentHelloPlan.DEFER_MAX_MS - 1L).size)
        assertTrue(AgentHelloPlan.decodeDefer(raw, now + AgentHelloPlan.DEFER_MAX_MS).isEmpty())
        assertEquals(0L, AgentHelloPlan.earliestDefer(m, now + AgentHelloPlan.DEFER_MAX_MS)) // просроченное будильник не держит
    }

    @Test fun brokenDeferredLinesAreSkipped() {
        val now = at(2026, 12, 7, 5, 0)
        val raw = "a1\t" + now + "\t" + now + "\t" + (now + 1000L) + "\n\nбитая строка\nb2\tx\ty\tz\n\t1\t2\t3"
        val back = AgentHelloPlan.decodeDefer(raw, now)
        assertEquals(setOf("a1"), back.keys)
    }
}
