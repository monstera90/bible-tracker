package com.app.lifetracker
// Версия: 1.1 (03.12) — `nextDue` считает и функции с другими ключами (собственные карточки «c:id», [AutomationCustom]). Откат: AutomationPlan.kt 1.0.
// Версия: 1.0 (02.12) — правила расписания вкладки «Автоматизация» (режим полёта и точка доступа) без Android — проверяются JVM-тестами ([AutomationPlanTest]). Откат: удалить файл вместе с AutomationSchedule.kt, AutomationAccessibilityService.kt и вызовами из NativeBridge.kt / BootRestore.kt.

import java.util.Calendar

/**
 * Расписание для каждой из функций ([AIRPLANE], [HOTSPOT]) — список правил. Правило: «включить в [Rule.onMin]» и/или «выключить в [Rule.offMin]»
 * (минуты от полуночи по часам телефона, -1 — это действие не нужно) в выбранные дни недели [Rule.days] (маска: ПН = бит 0 … ВС = бит 6;
 * это день ВКЛЮЧЕНИЯ). Если выключение стоит не позже включения (23:00 → 07:00), оно приходится на следующие сутки.
 */
object AutomationPlan {
    const val AIRPLANE = "airplane"
    const val HOTSPOT = "hotspot"
    val FEATURES: List<String> = listOf(AIRPLANE, HOTSPOT)
    const val MAX_RULES = 8
    const val ALL_DAYS = 127

    /** [addedAt] — когда правило добавлено (или расписание включено): срабатывания раньше этого момента не считаются. */
    class Rule(val onMin: Int, val offMin: Int, val days: Int, val addedAt: Long)

    class Feature(val enabled: Boolean, val rules: List<Rule>)

    class Event(val at: Long, val feature: String, val turnOn: Boolean, val addedAt: Long)

    fun emptyFeature(): Feature = Feature(false, emptyList())

    private fun dayStart(ms: Long, offsetDays: Int): Calendar {
        val c = Calendar.getInstance()
        c.timeInMillis = ms
        c.set(Calendar.HOUR_OF_DAY, 0)
        c.set(Calendar.MINUTE, 0)
        c.set(Calendar.SECOND, 0)
        c.set(Calendar.MILLISECOND, 0)
        c.add(Calendar.DAY_OF_MONTH, offsetDays)
        return c
    }

    private fun weekday(c: Calendar): Int = (c.get(Calendar.DAY_OF_WEEK) + 5) % 7

    private fun at(day: Calendar, minute: Int, plusDays: Int): Long {
        val c = day.clone() as Calendar
        c.add(Calendar.DAY_OF_MONTH, plusDays)
        c.set(Calendar.HOUR_OF_DAY, minute / 60)
        c.set(Calendar.MINUTE, minute % 60)
        c.set(Calendar.SECOND, 0)
        c.set(Calendar.MILLISECOND, 0)
        return c.timeInMillis
    }

    /** События функции [name] для «базовых» дней со смещением [fromDay]..[toDay] от дня, в который попадает [center]. Выключено — событий нет. */
    fun events(name: String, f: Feature, center: Long, fromDay: Int, toDay: Int): List<Event> {
        val out = ArrayList<Event>()
        if (!f.enabled) return out
        for (off in fromDay..toDay) {
            val d = dayStart(center, off)
            val bit = 1 shl weekday(d)
            for (r in f.rules) {
                if ((r.days and bit) == 0) continue
                if (r.onMin >= 0) out.add(Event(at(d, r.onMin, 0), name, true, r.addedAt))
                if (r.offMin >= 0) {
                    val next = if (r.onMin >= 0 && r.offMin <= r.onMin) 1 else 0
                    out.add(Event(at(d, r.offMin, next), name, false, r.addedAt))
                }
            }
        }
        return out
    }

    /** Ближайшее срабатывание любой функции строго после [after] (сначала [FEATURES], потом остальные ключи, например карточки «c:id»); null — расписание пустое или выключено. */
    fun nextDue(features: Map<String, Feature>, after: Long): Event? {
        var best: Event? = null
        for (name in FEATURES + features.keys.filter { it !in FEATURES }) {
            val f = features[name] ?: continue
            for (e in events(name, f, after, -1, 8)) {
                if (e.at > after && e.at > e.addedAt && (best == null || e.at < best.at)) best = e
            }
        }
        return best
    }

    /**
     * Самое позднее срабатывание функции в (lastCheck, now], не старше [graceMs]; null — пропущенных нет.
     * Более ранние пропущенные отбрасываются: применяется только последнее состояние.
     */
    fun latestDue(name: String, f: Feature, lastCheck: Long, now: Long, graceMs: Long): Event? {
        var best: Event? = null
        for (e in events(name, f, now, -3, 0)) {
            if (e.at <= now && e.at > lastCheck && e.at > e.addedAt && now - e.at <= graceMs && (best == null || e.at >= best.at)) best = e
        }
        return best
    }

    private fun normalize(list: List<Rule>): List<Rule> =
        list.filter { (it.onMin in 0..1439 || it.offMin in 0..1439) && it.onMin in -1..1439 && it.offMin in -1..1439 && (it.days and ALL_DAYS) != 0 }
            .distinctBy { Triple(it.onMin, it.offMin, it.days and ALL_DAYS) }
            .take(MAX_RULES)

    /** Строка для хранения: «1|вкл:выкл:дни:добавлено,…» (первое поле — расписание включено). */
    fun encode(f: Feature): String =
        (if (f.enabled) "1" else "0") + "|" + f.rules.joinToString(",") { "${it.onMin}:${it.offMin}:${it.days}:${it.addedAt}" }

    fun decode(raw: String?): Feature {
        if (raw.isNullOrEmpty()) return emptyFeature()
        val parts = raw.split("|", limit = 2)
        val enabled = parts[0] == "1"
        val list = ArrayList<Rule>()
        val body = if (parts.size > 1) parts[1] else ""
        for (x in body.split(",")) {
            val kv = x.split(":")
            if (kv.size < 4) continue
            val on = kv[0].trim().toIntOrNull() ?: continue
            val off = kv[1].trim().toIntOrNull() ?: continue
            val days = kv[2].trim().toIntOrNull() ?: continue
            val added = kv[3].trim().toLongOrNull() ?: continue
            list.add(Rule(on, off, days and ALL_DAYS, added))
        }
        return Feature(enabled, normalize(list))
    }

    /**
     * Новое состояние функции от страницы ([rules]: тройки вкл / выкл / дни). У правила, которое уже было, [Rule.addedAt] остаётся прежним, у нового — [now];
     * если расписание только что включили, у всех правил — [now] (события, которые «были бы» до включения, не срабатывают).
     */
    fun merge(old: Feature, enabled: Boolean, rules: List<IntArray>, now: Long): Feature {
        val out = ArrayList<Rule>()
        for (r in rules) {
            if (r.size < 3) continue
            val prev = old.rules.firstOrNull { it.onMin == r[0] && it.offMin == r[1] && it.days == (r[2] and ALL_DAYS) }
            val added = if (!old.enabled && enabled) now else (prev?.addedAt ?: now)
            out.add(Rule(r[0], r[1], r[2] and ALL_DAYS, added))
        }
        return Feature(enabled, normalize(out))
    }
}
