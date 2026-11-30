package com.app.lifetracker
// Версия: 1.0 (30.11) — тесты графика «Агенты не должны работать» (AgentSchedule): перерыв ПН–ПТ 15:00–21:00 по умолчанию, конец перерыва, перерыв через полночь, выключенный день. (Разбор JSON не проверяется: org.json в JVM-тестах недоступен.)

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Calendar

class AgentScheduleTest {

    /** Момент: год-месяц-день часы:минуты по часовому поясу машины. 2026-11-30 — понедельник. */
    private fun at(y: Int, mo: Int, d: Int, h: Int, mi: Int): Long {
        val c = Calendar.getInstance()
        c.clear()
        c.set(y, mo - 1, d, h, mi, 0)
        return c.timeInMillis
    }

    @Test fun defaultRestIsWorkdaysFromThreeToNine() {
        val d = AgentSchedule.DEFAULT
        assertTrue(AgentSchedule.restEnd(d, at(2026, 11, 30, 15, 0)) > 0L)
        assertEquals(at(2026, 11, 30, 21, 0), AgentSchedule.restEnd(d, at(2026, 11, 30, 18, 30)))
        assertEquals(0L, AgentSchedule.restEnd(d, at(2026, 11, 30, 14, 59)))
        assertEquals(0L, AgentSchedule.restEnd(d, at(2026, 11, 30, 21, 0)))
    }

    @Test fun weekendHasNoRestByDefault() {
        // 2026-12-05 — суббота, 2026-12-06 — воскресенье
        assertEquals(0L, AgentSchedule.restEnd(AgentSchedule.DEFAULT, at(2026, 12, 5, 17, 0)))
        assertEquals(0L, AgentSchedule.restEnd(AgentSchedule.DEFAULT, at(2026, 12, 6, 17, 0)))
        assertTrue(AgentSchedule.restEnd(AgentSchedule.DEFAULT, at(2026, 12, 4, 17, 0)) > 0L) // пятница
    }

    @Test fun restOverMidnightBelongsToItsStartDay() {
        // пятница 22:00 → суббота 06:00
        val d = AgentSchedule.DEFAULT.mapIndexed { i, x -> if (i == 4) AgentSchedule.Day(true, 22 * 60, 6 * 60) else x }
        assertEquals(at(2026, 12, 5, 6, 0), AgentSchedule.restEnd(d, at(2026, 12, 4, 23, 0)))
        assertEquals(at(2026, 12, 5, 6, 0), AgentSchedule.restEnd(d, at(2026, 12, 5, 2, 0)))
        assertEquals(0L, AgentSchedule.restEnd(d, at(2026, 12, 5, 7, 0)))
    }

    @Test fun switchedOffDayHasNoRest() {
        val d = AgentSchedule.DEFAULT.mapIndexed { i, x -> if (i == 0) AgentSchedule.Day(false, x.startMin, x.endMin) else x }
        assertEquals(0L, AgentSchedule.restEnd(d, at(2026, 11, 30, 17, 0))) // понедельник выключен
        assertTrue(AgentSchedule.restEnd(d, at(2026, 12, 1, 17, 0)) > 0L)   // вторник — нет
    }

    @Test fun lastRestEndIsTheMostRecentFinishedRest() {
        val d = AgentSchedule.DEFAULT
        assertEquals(at(2026, 11, 30, 21, 0), AgentSchedule.lastRestEnd(d, at(2026, 11, 30, 21, 5)))
        assertEquals(at(2026, 11, 30, 21, 0), AgentSchedule.lastRestEnd(d, at(2026, 12, 1, 10, 0)))
    }

    @Test fun adjacentRestsAreChained() {
        // понедельник 20:00 → вторник 02:00 и вторник 01:00 → 08:00: конец — 08:00
        val d = AgentSchedule.DEFAULT.mapIndexed { i, x ->
            when (i) {
                0 -> AgentSchedule.Day(true, 20 * 60, 2 * 60)
                1 -> AgentSchedule.Day(true, 60, 8 * 60)
                else -> x
            }
        }
        assertEquals(at(2026, 12, 1, 8, 0), AgentSchedule.restEnd(d, at(2026, 11, 30, 21, 0)))
    }
}
