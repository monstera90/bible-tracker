package com.app.lifetracker
// Версия: 1.0 (03.12) — слияние плавающих часов (стиль «Остров») и свёрнутой капсулы острова: когда их края соприкасаются, обращённые друг к другу углы становятся прямыми и плашки выглядят одной капсулой. Откат: удалить файл и вызовы IslandMerge из FloatingClockService.kt, FloatingClockView.kt, InAppIsland.kt.

import android.graphics.Rect

/**
 * Координатор слияния двух отдельных окон поверх всех: часов ([FloatingClockService], стиль «Остров») и капсулы острова ([InAppIsland]).
 * Окна не знают друг о друге — каждое сообщает сюда свой прямоугольник в координатах экрана (или null, если его нет / оно не капсула),
 * а координатор решает, какой стороной они соприкасаются, и говорит каждому окну, какой край сделать прямым.
 * Всё в главном потоке. Сторона: 0 — не сливается, -1 — прямой левый край, +1 — прямой правый край.
 */
object IslandMerge {

    private var clock: Rect? = null
    private var island: Rect? = null
    private var clockSide = 0
    private var islandSide = 0

    /** Подписчики: часы и остров получают новую сторону только когда она изменилась. */
    var onClock: ((Int) -> Unit)? = null
    var onIsland: ((Int) -> Unit)? = null

    fun setClock(r: Rect?) {
        clock = r?.let { Rect(it) }
        recompute()
    }

    fun setIsland(r: Rect?) {
        island = r?.let { Rect(it) }
        recompute()
    }

    fun clockSide(): Int = clockSide
    fun islandSide(): Int = islandSide

    private fun recompute() {
        val c = clock
        val i = island
        var cs = 0
        var isd = 0
        if (c != null && i != null && c.width() > 0 && i.width() > 0) {
            val overV = minOf(c.bottom, i.bottom) - maxOf(c.top, i.top)
            val minH = minOf(c.height(), i.height())
            // касаются: по высоте занимают одно место (хотя бы 60 %), по горизонтали края сошлись или заходят друг на друга
            if (minH > 0 && overV * 10 >= minH * 6 && c.right >= i.left && c.left <= i.right) {
                if (c.centerX() <= i.centerX()) { // часы слева от острова
                    cs = 1
                    isd = -1
                } else { // часы справа от острова
                    cs = -1
                    isd = 1
                }
            }
        }
        if (cs != clockSide) {
            clockSide = cs
            onClock?.invoke(cs)
        }
        if (isd != islandSide) {
            islandSide = isd
            onIsland?.invoke(isd)
        }
    }
}
