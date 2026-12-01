package com.app.lifetracker
// Версия: 1.0 (01.12) — тесты выбора места окна-насеста ([PerchSpot]): точка всегда в границах экрана с отступом, прыжок от прежней не меньше четверти меньшей стороны, недавние точки не повторяются, на крошечном и вырожденном экране функция не зависает, распределение по экрану равномерное, пауза между прыжками 2–3 минуты. Зерно генератора фиксировано. Откат: удалить файл.

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.hypot
import kotlin.random.Random

class PerchSpotTest {

    private fun dist(a: Pair<Int, Int>, b: Pair<Int, Int>): Double =
        hypot((a.first - b.first).toDouble(), (a.second - b.second).toDouble())

    /** Прогон серии прыжков: возвращает все точки подряд, начиная с первой (прежней точки нет). */
    private fun walk(width: Int, height: Int, steps: Int, seed: Int): List<Pair<Int, Int>> {
        val rnd = Random(seed)
        val recent = ArrayList<Pair<Int, Int>>()
        val out = ArrayList<Pair<Int, Int>>()
        var prev = PerchSpot.next(-1, -1, width, height, recent, rnd)
        PerchSpot.remember(recent, prev)
        out.add(prev)
        for (i in 1 until steps) {
            val p = PerchSpot.next(prev.first, prev.second, width, height, recent, rnd)
            PerchSpot.remember(recent, p)
            out.add(p)
            prev = p
        }
        return out
    }

    @Test fun alwaysInsideScreenWithMargin() {
        for ((w, h) in listOf(1080 to 2400, 2400 to 1080, 720 to 1280, 1440 to 3200)) {
            for (p in walk(w, h, 3000, 7)) {
                assertTrue("x=${p.first} вне [1, ${w - 2}]", p.first >= PerchSpot.EDGE_PX && p.first <= w - 1 - PerchSpot.EDGE_PX)
                assertTrue("y=${p.second} вне [1, ${h - 2}]", p.second >= PerchSpot.EDGE_PX && p.second <= h - 1 - PerchSpot.EDGE_PX)
            }
        }
    }

    @Test fun jumpFromPreviousIsAtLeastQuarterOfShortSide() {
        for ((w, h) in listOf(1080 to 2400, 2400 to 1080, 720 to 1280)) {
            val need = PerchSpot.minJump(w, h)
            assertEquals(minOf(w, h) / 4, need)
            val pts = walk(w, h, 3000, 11)
            for (i in 1 until pts.size) {
                assertTrue("прыжок ${dist(pts[i - 1], pts[i])} меньше $need", dist(pts[i - 1], pts[i]) >= need)
            }
        }
    }

    @Test fun doesNotRepeatRecentSpots() {
        val w = 1080
        val h = 2400
        val keep = PerchSpot.minJump(w, h) / 2
        val pts = walk(w, h, 2000, 21)
        for (i in pts.indices) {
            val from = maxOf(0, i - PerchSpot.RECENT_KEEP)
            for (j in from until i) {
                assertTrue("точка $i повторяет точку $j", pts[i] != pts[j])
                assertTrue("точка $i слишком близка к точке $j", dist(pts[i], pts[j]) >= keep)
            }
        }
    }

    @Test fun sameSeedGivesSameSequence() {
        assertEquals(walk(1080, 2400, 50, 5), walk(1080, 2400, 50, 5))
    }

    @Test fun differentSeedsGiveDifferentFirstSpots() {
        val first = (1..20).map { walk(1080, 2400, 1, it)[0] }.toSet()
        assertTrue(first.size > 15)
    }

    @Test fun firstSpotWithoutPreviousIsInside() {
        val p = PerchSpot.next(-1, -1, 1080, 2400, emptyList(), Random(1))
        assertTrue(p.first in 1..1078)
        assertTrue(p.second in 1..2398)
    }

    @Test fun tinyAndDegenerateScreensDoNotHangAndStayInside() {
        val sizes = listOf(0 to 0, 1 to 1, 2 to 2, 3 to 3, 3 to 500, 500 to 3, 5 to 5, 10 to 10)
        for ((w, h) in sizes) {
            val pts = walk(w, h, 200, 3)
            for (p in pts) {
                val maxX = if (w >= 3) w - 2 else maxOf(0, w - 1)
                val maxY = if (h >= 3) h - 2 else maxOf(0, h - 1)
                val minX = if (w >= 3) 1 else 0
                val minY = if (h >= 3) 1 else 0
                assertTrue("x=${p.first} при ширине $w", p.first in minX..maxX)
                assertTrue("y=${p.second} при высоте $h", p.second in minY..maxY)
            }
        }
    }

    @Test fun staleRecentListWithEveryPointTakenStillReturnsInsideScreen() {
        // экран 3×3: допустима одна точка (1,1); все «недавние» — она же: требование выполнить нельзя, но точка возвращается в границах
        val recent = listOf(1 to 1, 1 to 1, 1 to 1)
        val p = PerchSpot.next(1, 1, 3, 3, recent, Random(9))
        assertEquals(1 to 1, p)
    }

    @Test fun rememberKeepsOnlyLastSpots() {
        val recent = ArrayList<Pair<Int, Int>>()
        for (i in 0 until 20) PerchSpot.remember(recent, i to i)
        assertEquals(PerchSpot.RECENT_KEEP, recent.size)
        assertEquals(19 to 19, recent.last())
        assertEquals((20 - PerchSpot.RECENT_KEEP) to (20 - PerchSpot.RECENT_KEEP), recent.first())
    }

    @Test fun spotsCoverWholeScreenRoughlyEvenly() {
        val w = 1000
        val h = 2000
        val pts = walk(w, h, 6000, 33)
        val cols = 4
        val rows = 8
        val cells = IntArray(cols * rows)
        for (p in pts) {
            val cx = minOf(cols - 1, p.first * cols / w)
            val cy = minOf(rows - 1, p.second * rows / h)
            cells[cy * cols + cx]++
        }
        val avg = pts.size.toDouble() / cells.size
        for (c in cells) {
            assertTrue("клетка почти пуста или переполнена: $c при среднем $avg", c > avg * 0.5 && c < avg * 1.5)
        }
    }

    @Test fun moveDelayIsTwoToThreeMinutes() {
        val rnd = Random(4)
        var min = Long.MAX_VALUE
        var max = 0L
        for (i in 0 until 2000) {
            val d = PerchSpot.delayMs(rnd)
            assertTrue(d >= 120_000L && d <= 180_000L)
            if (d < min) min = d
            if (d > max) max = d
        }
        assertTrue("разброс не виден: $min..$max", max - min > 30_000L)
    }
}
