package com.app.lifetracker
// Версия: 1.0 (30.11) — график «Агенты не должны работать» (экран «Агенты» вкладки Claude): по дням недели время начала и конца перерыва (по умолчанию ПН–ПТ с 15:00 до 21:00). В перерыв задачи fix.zip не уходят агентам, а ждут в очереди ([ClaudeQueue]); с концом перерыва уходят по одной. Обычные задачи, «Привет» и переписка в чатах от перерыва не зависят. График хранится в оболочке (SharedPreferences) — очередь работает по нему и при погашенном экране, пока страница спит. Откат: удалить файл и вызовы AgentSchedule из ClaudeQueue.kt / AgentRuns.kt / NativeBridge.kt.

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

object AgentSchedule {
    /** Один день недели: [on] — перерыв в этот день есть; [startMin] / [endMin] — минуты от полуночи (0..1439). Конец раньше начала — перерыв заходит за полночь. */
    class Day(val on: Boolean, val startMin: Int, val endMin: Int)

    /** Дни по порядку ПН, ВТ, СР, ЧТ, ПТ, СБ, ВС. */
    val DEFAULT: List<Day> = List(7) { i -> Day(i < 5, 15 * 60, 21 * 60) }

    private const val PREFS = "agent_schedule"
    private const val KEY_DAYS = "days"

    @Volatile private var days: List<Day> = DEFAULT
    @Volatile private var loaded = false

    // ---------- хранение ----------

    /** Подтянуть сохранённый график (один раз за запуск процесса). */
    fun ensureLoaded(ctx: Context?) {
        if (loaded || ctx == null) return
        synchronized(this) {
            if (loaded) return
            loaded = true
            try {
                val raw = ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_DAYS, "") ?: ""
                if (raw.isNotEmpty()) parse(raw)?.let { days = it }
            } catch (e: Exception) { }
        }
    }

    /** Текущий график (для тестов и проверок). */
    fun current(): List<Day> = days

    /** Для тестов: подставить график без хранилища. */
    fun setForTest(d: List<Day>) { days = d; loaded = true }

    /** Разбор JSON-массива из 7 объектов {on, s, e}; null — не годится. */
    fun parse(json: String?): List<Day>? {
        if (json.isNullOrBlank()) return null
        return try {
            val arr = JSONArray(json)
            if (arr.length() != 7) return null
            val out = ArrayList<Day>(7)
            for (i in 0 until 7) {
                val o = arr.optJSONObject(i) ?: return null
                val s = o.optInt("s", -1)
                val e = o.optInt("e", -1)
                if (s !in 0..1439 || e !in 0..1439) return null
                out.add(Day(o.optBoolean("on", false), s, e))
            }
            out
        } catch (e: Exception) { null }
    }

    fun toJson(d: List<Day>): String {
        val arr = JSONArray()
        for (x in d) arr.put(JSONObject().put("on", x.on).put("s", x.startMin).put("e", x.endMin))
        return arr.toString()
    }

    /** Сохранить график, пришедший от страницы. false — формат не годится, график не менялся. */
    fun save(ctx: Context, json: String?): Boolean {
        val d = parse(json) ?: return false
        ensureLoaded(ctx)
        days = d
        try { ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_DAYS, toJson(d)).apply() } catch (e: Exception) { }
        return true
    }

    /** Состояние для страницы: {"days":[{on,s,e}...], "rest": сейчас перерыв, "end": когда кончится (мс, 0 — нет перерыва)}. */
    fun stateJson(ctx: Context?, now: Long = System.currentTimeMillis()): String {
        ensureLoaded(ctx)
        val end = restEnd(now)
        return JSONObject().put("days", JSONArray(toJson(days))).put("rest", end > 0L).put("end", end).toString()
    }

    // ---------- правила ----------

    /** Перерывы, которые могут задеть момент [now]: от вчерашних (заходят за полночь) до недельных вперёд, в мс [начало, конец). */
    private fun intervals(d: List<Day>, now: Long): List<LongArray> {
        val out = ArrayList<LongArray>()
        for (off in -9..9) {
            val base = Calendar.getInstance()
            base.timeInMillis = now
            base.set(Calendar.HOUR_OF_DAY, 0); base.set(Calendar.MINUTE, 0); base.set(Calendar.SECOND, 0); base.set(Calendar.MILLISECOND, 0)
            base.add(Calendar.DAY_OF_MONTH, off)
            val w = (base.get(Calendar.DAY_OF_WEEK) + 5) % 7 // ПН = 0 … ВС = 6
            val day = d[w]
            if (!day.on || day.startMin == day.endMin) continue
            val s = base.clone() as Calendar
            s.set(Calendar.HOUR_OF_DAY, day.startMin / 60); s.set(Calendar.MINUTE, day.startMin % 60)
            val e = base.clone() as Calendar
            if (day.endMin < day.startMin) e.add(Calendar.DAY_OF_MONTH, 1)
            e.set(Calendar.HOUR_OF_DAY, day.endMin / 60); e.set(Calendar.MINUTE, day.endMin % 60)
            out.add(longArrayOf(s.timeInMillis, e.timeInMillis))
        }
        return out
    }

    /** Когда кончится перерыв, в котором находимся в [now] (с учётом перерывов, идущих встык); 0 — сейчас перерыва нет. */
    fun restEnd(d: List<Day>, now: Long): Long {
        val iv = intervals(d, now)
        var cur = 0L
        for (x in iv) if (x[0] <= now && now < x[1] && x[1] > cur) cur = x[1]
        if (cur == 0L) return 0L
        var guard = 0
        while (guard++ < 20) {
            var next = cur
            for (x in iv) if (x[0] <= cur && cur < x[1] && x[1] > next) next = x[1]
            if (next == cur) break
            cur = next
        }
        return cur
    }

    fun restEnd(now: Long = System.currentTimeMillis()): Long = restEnd(days, now)

    /** Сейчас перерыв: агентам задачи fix.zip отдавать нельзя. */
    fun isRest(now: Long = System.currentTimeMillis()): Boolean = restEnd(days, now) > 0L

    /** Когда кончился последний перерыв (не позже [now]); 0 — перерывов не было (или нет вообще). Нужно, чтобы после конца перерыва очередь успела уйти. */
    fun lastRestEnd(d: List<Day>, now: Long): Long {
        var best = 0L
        for (x in intervals(d, now)) if (x[1] <= now && x[1] > best) best = x[1]
        return best
    }

    fun lastRestEnd(now: Long = System.currentTimeMillis()): Long = lastRestEnd(days, now)
}
