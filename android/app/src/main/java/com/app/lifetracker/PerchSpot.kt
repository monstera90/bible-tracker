package com.app.lifetracker
// Версия: 1.0 (01.12) — выбор места для окна-насеста (ClaudeTab.perchOn): точка 1×1 px каждый раз в РАЗНОМ месте экрана, чтобы на AMOLED не «мучился» один и тот же пиксель. Чистая логика без Android, проверяется JVM-тестами ([PerchSpotTest]). Откат: удалить файл и вызовы PerchSpot из ClaudeTab.kt (вернуть gravity = BOTTOM | END).

import kotlin.math.hypot
import kotlin.random.Random

/**
 * Где поставить окно-насест 1×1 px. Координаты — левый верхний угол окна в пикселях экрана (gravity TOP|START, абсолютные x и y).
 *
 * Правила (ТЗ «Привет без открытого приложения», 3.3):
 *  - точка всегда внутри экрана с отступом ≥ [EDGE_PX] от краёв (Chromium не рисует окно, не пересекающее экран);
 *  - новая точка не ближе [MIN_JUMP_FRACTION] меньшей стороны экрана к предыдущей;
 *  - новая точка не совпадает с недавними ([RECENT_KEEP] последних): от каждой не ближе половины прыжка;
 *  - распределение равномерное (выбор случайных точек с отбраковкой);
 *  - число попыток ограничено ([MAX_TRIES]): на крошечном или вырожденном экране функция не зависает и возвращает лучшую из найденных допустимых точек.
 */
object PerchSpot {
    /** Отступ от краёв экрана, px. */
    const val EDGE_PX = 1
    /** Минимальный прыжок от прежней точки — доля меньшей стороны экрана. */
    const val MIN_JUMP_FRACTION = 0.25
    /** Сколько последних точек помнить, чтобы не повторяться. */
    const val RECENT_KEEP = 6
    /** Сколько случайных точек пробуем, прежде чем взять лучшую из найденных. */
    const val MAX_TRIES = 64
    /** Точка двигается раз в столько мс (середина), плюс-минус [MOVE_SPREAD_MS]: 2–3 минуты. */
    const val MOVE_BASE_MS = 150_000L
    const val MOVE_SPREAD_MS = 30_000L

    /** Минимальное расстояние до прежней точки (px) на экране [width]×[height]. */
    fun minJump(width: Int, height: Int): Int = (minOf(width, height) * MIN_JUMP_FRACTION).toInt()

    private fun lo(size: Int): Int = if (size >= 2 * EDGE_PX + 1) EDGE_PX else 0
    private fun hi(size: Int): Int = if (size >= 2 * EDGE_PX + 1) size - 1 - EDGE_PX else maxOf(0, size - 1)

    private fun pick(rnd: Random, lo: Int, hi: Int): Int = if (hi <= lo) lo else rnd.nextInt(lo, hi + 1)

    private fun dist(ax: Int, ay: Int, bx: Int, by: Int): Double = hypot((ax - bx).toDouble(), (ay - by).toDouble())

    /**
     * Следующая точка. [prevX], [prevY] — прежняя точка (отрицательное значение — прежней нет, например первое создание окна),
     * [recent] — недавние точки (в том числе прежняя), [rnd] приходит снаружи (в тестах — с фиксированным зерном).
     */
    fun next(prevX: Int, prevY: Int, width: Int, height: Int, recent: List<Pair<Int, Int>>, rnd: Random): Pair<Int, Int> {
        val loX = lo(width)
        val hiX = hi(width)
        val loY = lo(height)
        val hiY = hi(height)
        val hasPrev = prevX >= 0 && prevY >= 0
        val jump = minJump(width, height)
        val keep = jump / 2
        var bestX = pick(rnd, loX, hiX)
        var bestY = pick(rnd, loY, hiY)
        var bestScore = -1.0
        for (i in 0 until MAX_TRIES) {
            val x = if (i == 0) bestX else pick(rnd, loX, hiX)
            val y = if (i == 0) bestY else pick(rnd, loY, hiY)
            val dPrev = if (hasPrev) dist(x, y, prevX, prevY) else Double.MAX_VALUE
            var dRecent = Double.MAX_VALUE
            for (r in recent) {
                val d = dist(x, y, r.first, r.second)
                if (d < dRecent) dRecent = d
            }
            if (dPrev >= jump && dRecent >= keep) return Pair(x, y)
            val score = minOf(dPrev, dRecent)
            if (score > bestScore) {
                bestScore = score
                bestX = x
                bestY = y
            }
        }
        return Pair(bestX, bestY)
    }

    /** Запомнить точку [p] в списке недавних: хранятся только последние [RECENT_KEEP]. */
    fun remember(recent: MutableList<Pair<Int, Int>>, p: Pair<Int, Int>) {
        recent.add(p)
        while (recent.size > RECENT_KEEP) recent.removeAt(0)
    }

    /** Через сколько мс двигать точку в следующий раз: [baseMs] плюс-минус [spreadMs], равномерно. */
    fun delayMs(rnd: Random, baseMs: Long = MOVE_BASE_MS, spreadMs: Long = MOVE_SPREAD_MS): Long {
        val spread = maxOf(0L, spreadMs)
        return rnd.nextLong(baseMs - spread, baseMs + spread + 1L)
    }
}
