package com.app.lifetracker
// Версия: 1.0 (05.12) — «ящик запросов агенту»: задачу, отданную агенту со второго устройства, основное устройство забирало только когда приложение открывали (страница в свёрнутом приложении спит и в облако не ходит). Теперь второе устройство, отдавая задачу, кладёт в облако крошечную запись /syncs/<код>/claudeInbox/<id задачи> = {t, n}, а основное устройство раз в ~10 минут — в том же будильнике, что и опрос общих задач ([GroupWatcher], [NotifyReceiver.ACTION_POLL]) — спрашивает у облака только эту ветку (обычно «null», несколько байт). Есть запись — оболочка будит страницу ([TaskSendWake.wake] с [WAKE_JS]): страница синхронизируется, забирает запрос и отправляет задачу агенту обычным путём (claudeRemoteProcess в my.js), затем удаляет запись из ящика. Если окна нет, приложение открывается само (нужно «Поверх других приложений»), иначе — уведомление «откройте приложение». Откат: удалить файл и его вызовы из NotifyReceiver / GroupWatcher / NativeBridge, TaskSendWake.kt и MainActivity.kt прежних версий.

import android.content.Context
import android.net.Uri
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * Решение «кого будить» без Android — чтобы JVM-тесты ([AgentInboxTest]) проверяли его без телефона.
 * Запись ящика — id задачи и метка t (когда второе устройство отдало задачу).
 */
object AgentInboxLogic {
    /** Запрос старше суток основное устройство не выполняет (как CLAUDE_REQ_MAX_AGE_MS в my.js) — такую запись только удаляем. */
    const val MAX_AGE_MS = 24L * 3600 * 1000
    /** Сколько раз будить страницу ради одной записи: страница не справилась (нет сети, нет свободного агента) — дальше ждём, пока приложение откроют. */
    const val MAX_WAKES = 4

    class Entry(val id: String, val t: Long) {
        /** Новая отправка той же задачи (другая метка t) считается новой записью — счёт бужений начинается заново. */
        val key: String get() = "$id@$t"
    }

    class Verdict(val wake: List<Entry>, val expired: List<Entry>, val spent: Int)

    fun decide(entries: List<Entry>, now: Long, wakes: Map<String, Int>): Verdict {
        val wake = ArrayList<Entry>()
        val expired = ArrayList<Entry>()
        var spent = 0
        for (e in entries) {
            if (e.t <= 0L || now - e.t > MAX_AGE_MS) {
                expired.add(e)
                continue
            }
            if ((wakes[e.key] ?: 0) >= MAX_WAKES) {
                spent++
                continue
            }
            wake.add(e)
        }
        return Verdict(wake, expired, spent)
    }

    /** Новые счётчики бужений: только по записям, что ещё лежат в ящике (минус просроченные); у разбуженных — на 1 больше. */
    fun nextWakes(entries: List<Entry>, expired: List<Entry>, woken: List<Entry>, wakes: Map<String, Int>): Map<String, Int> {
        val gone = HashSet<String>()
        for (e in expired) gone.add(e.key)
        val out = LinkedHashMap<String, Int>()
        for (e in entries) {
            if (gone.contains(e.key)) continue
            out[e.key] = wakes[e.key] ?: 0
        }
        for (e in woken) out[e.key] = (out[e.key] ?: 0) + 1
        return out
    }
}

object AgentInbox {
    /** Что выполнить на странице при пробуждении (определено в my.js). */
    const val WAKE_JS = "window.__ltAgentInboxWake && window.__ltAgentInboxWake()"

    private const val PREFS = "agent_inbox"
    private const val K_WATCH = "watch"
    private const val K_WAKES = "wakes"
    /** Короткий предел: опрос идёт внутри приёма широковещательного сообщения (goAsync, около 10 с) вместе с опросом общих задач. */
    private const val TIMEOUT_MS = 5000
    private val lock = Any()

    private fun prefs(ctx: Context) = ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /**
     * Настройки слежения от страницы (мост setAgentInboxWatch): JSON {db, syncId, deviceId} — только когда это устройство основное
     * и включена синхронизация; пустая строка / null — слежение выключается (и забывается счёт бужений).
     */
    fun setWatch(ctx: Context, json: String?): Boolean = synchronized(lock) {
        if (json.isNullOrEmpty()) {
            prefs(ctx).edit().remove(K_WATCH).remove(K_WAKES).apply()
            return true
        }
        val o = try {
            JSONObject(json)
        } catch (e: Exception) {
            return false
        }
        if (o.optString("db").isEmpty() || o.optString("syncId").isEmpty()) return false
        prefs(ctx).edit().putString(K_WATCH, json).apply()
        true
    }

    private fun getWatch(ctx: Context): JSONObject? = synchronized(lock) {
        val raw = prefs(ctx).getString(K_WATCH, null) ?: return null
        try {
            JSONObject(raw)
        } catch (e: Exception) {
            null
        }
    }

    /** Слежение включено: [GroupWatcher.scheduleNextPoll] тогда держит будильник, даже если общей группы нет. */
    fun active(ctx: Context): Boolean = getWatch(ctx) != null

    private fun readWakes(ctx: Context): Map<String, Int> = synchronized(lock) {
        val out = HashMap<String, Int>()
        try {
            val o = JSONObject(prefs(ctx).getString(K_WAKES, "{}") ?: "{}")
            val keys = o.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                out[k] = o.optInt(k, 0)
            }
        } catch (e: Exception) {
            out.clear()
        }
        out
    }

    private fun saveWakes(ctx: Context, wakes: Map<String, Int>) = synchronized(lock) {
        val o = JSONObject()
        for ((k, v) in wakes) o.put(k, v)
        prefs(ctx).edit().putString(K_WAKES, o.toString()).apply()
    }

    private fun request(url: String, method: String): String {
        val conn = URL(url).openConnection() as HttpURLConnection
        try {
            conn.connectTimeout = TIMEOUT_MS
            conn.readTimeout = TIMEOUT_MS
            conn.requestMethod = method
            val code = conn.responseCode
            if (code != 200 && code != 204) throw RuntimeException("HTTP $code")
            if (code == 204) return ""
            return conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }

    /**
     * Один проход: заглянуть в ящик и, если там есть свежий запрос, разбудить страницу. Состояние данных оболочка не меняет
     * (удаляет из ящика только просроченное). Приложение открыто или нет — всё равно: страница сама ящик не опрашивает.
     * В журнал опроса ([NotifyStore.logPoll]) пишется только то, что произошло (запрос найден, просрочка, ошибка) — пустой ящик не засоряет его
     * каждые 10 минут.
     */
    fun poll(ctx: Context) {
        val w = getWatch(ctx) ?: return
        val db = w.optString("db").trimEnd('/')
        val base = db + "/syncs/" + Uri.encode(w.optString("syncId")) + "/claudeInbox"
        try {
            val text = request("$base.json", "GET").trim()
            if (text.isEmpty() || text == "null") {
                if (readWakes(ctx).isNotEmpty()) saveWakes(ctx, emptyMap())
                return
            }
            val obj = JSONObject(text)
            val entries = ArrayList<AgentInboxLogic.Entry>()
            val keys = obj.keys()
            while (keys.hasNext()) {
                val id = keys.next()
                val t = obj.optJSONObject(id)?.optLong("t", 0L) ?: 0L
                entries.add(AgentInboxLogic.Entry(id, t))
            }
            val wakes = readWakes(ctx)
            val verdict = AgentInboxLogic.decide(entries, System.currentTimeMillis(), wakes)

            var removed = 0
            for (e in verdict.expired) {
                try {
                    request(base + "/" + Uri.encode(e.id) + ".json", "DELETE")
                    removed++
                } catch (ex: Exception) {
                    // удалим при следующем проходе
                }
            }
            saveWakes(ctx, AgentInboxLogic.nextWakes(entries, verdict.expired, verdict.wake, wakes))

            if (verdict.wake.isNotEmpty()) {
                TaskSendWake.wake(ctx, WAKE_JS, true)
                NotifyStore.logPoll(ctx, "агенту: запросов с другого устройства ${verdict.wake.size} — страница разбужена")
            }
            if (verdict.spent > 0) {
                NotifyStore.logPoll(ctx, "агенту: ${verdict.spent} запрос(ов) не обработаны за ${AgentInboxLogic.MAX_WAKES} попытки — ждут, пока откроете приложение")
            }
            if (removed > 0) NotifyStore.logPoll(ctx, "агенту: убрано просроченных запросов: $removed")
        } catch (e: Exception) {
            NotifyStore.logPoll(ctx, "агенту: ошибка: " + (e.message ?: e.javaClass.simpleName))
        }
    }
}
