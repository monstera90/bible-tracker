package com.app.lifetracker
// Версия: 1.1 (03.12) — у значка появились действие («переключить» / «включить» / «выключить») и два запомненных цвета (значок включён / выключен): по ним служба по снимку экрана понимает, нажат ли значок сейчас ([AutomationAccessibilityService.readTileState]). Откат: AutomationTiles.kt 1.0.
// Версия: 1.0 (03.12) — «запомненные» плитки шторки быстрых настроек для вкладки «Автоматизация». У плиток режима полёта и точки доступа в «Центре управления» нет надписей (только значки), а расположение у каждого своё, поэтому пользователь один раз показывает, где плитка (кнопка «Показать плитку» → касание иконки в открытой шторке). Запоминается место на экране (доли ширины и высоты) и, если система его подсказала, признаки узла: id, описание, надпись, класс. Хранится на этом телефоне в SharedPreferences. Откат: удалить файл и вызовы из AutomationAccessibilityService.kt / AutomationSchedule.kt / NativeBridge.kt.

import android.content.Context
import org.json.JSONObject

object AutomationTiles {
    private const val PREFS = "automation_tiles"

    /** [nx], [ny] — центр плитки в долях ширины и высоты экрана; остальное — признаки узла из доступности (могут быть пустыми). */
    const val ACTION_TOGGLE = "toggle"
    const val ACTION_ON = "on"
    const val ACTION_OFF = "off"
    /** Цвет не запомнен (запомненные цвета всегда с alpha = 0xFF, поэтому 0 — «нет»). */
    const val NO_COLOR = 0

    /**
     * [nx], [ny] — центр плитки в долях ширины и высоты экрана; остальное — признаки узла из доступности (могут быть пустыми).
     * [action] — что делать со значком; [onColor] / [offColor] — запомненный цвет значка во включённом / выключенном состоянии.
     */
    class Tile(
        val nx: Float, val ny: Float, val id: String, val desc: String, val text: String, val cls: String,
        val action: String = ACTION_TOGGLE, val onColor: Int = NO_COLOR, val offColor: Int = NO_COLOR
    ) {
        fun with(action: String = this.action, onColor: Int = this.onColor, offColor: Int = this.offColor) =
            Tile(nx, ny, id, desc, text, cls, action, onColor, offColor)

        val hasBothColors: Boolean get() = onColor != NO_COLOR && offColor != NO_COLOR
    }

    fun get(c: Context, feature: String): Tile? {
        return try {
            val raw = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(feature, null) ?: return null
            val o = JSONObject(raw)
            Tile(o.optDouble("nx", -1.0).toFloat(), o.optDouble("ny", -1.0).toFloat(), o.optString("id", ""), o.optString("desc", ""), o.optString("text", ""), o.optString("cls", ""))
                .takeIf { it.nx in 0f..1f && it.ny in 0f..1f }
        } catch (e: Exception) {
            null
        }
    }

    fun set(c: Context, feature: String, t: Tile) {
        try {
            val o = JSONObject().put("nx", t.nx.toDouble()).put("ny", t.ny.toDouble()).put("id", t.id).put("desc", t.desc).put("text", t.text).put("cls", t.cls)
            c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(feature, o.toString()).apply()
        } catch (e: Exception) { }
    }

    fun clear(c: Context, feature: String) {
        try { c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(feature).apply() } catch (e: Exception) { }
    }
}
