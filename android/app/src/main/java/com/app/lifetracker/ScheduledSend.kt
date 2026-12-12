package com.app.lifetracker
// Версия: 1.1 (12.12) — запись может быть задачей fixit.zip (swipeglide): поле `fixit` хранится и уходит в очередь ([ClaudeQueue.submit]); старые записи без поля читаются как раньше. Откат: ScheduledSend.kt 1.0.

// Версия: 1.0 (09.12) — отправка «простых» задач агенту по часам делает оболочка, без страницы.
// Почему: срок отправки раньше был виден только странице (TaskSendWake лишь будил её), а страница в фоне недоступна: WebView на паузе,
// окно убито системой, на MIUI фоновый запуск окна молча блокируется. «Привет» агентам при этом уходил — ему страница не нужна.
// Как: страница, пока жива, заранее сообщает оболочке готовые отправки ([set]: id задачи, срок, агент, режим, текст). В срок точный будильник
// ([onDue]) отдаёт каждую в очередь оболочки ([ClaudeQueue.submit]) — ту же, что и «сундучок» — и кладёт итог в «ящик» ([take]);
// страница при следующем запуске/тике забирает ящик и делает у задачи ровно то, что делала бы при своей отправке (отметка «в работе», номер агента, «последний раз»).
// Страница остаётся хозяином сложных случаев (картинки, «+N+», перерыв, другое устройство, нет свободного агента): их она в оболочку не отдаёт
// и по-прежнему получает пробуждение ([TaskSendWake]). Оболочка не смогла отправить — передаёт задачу странице и будит её.
// Нет дублей: пока отправка числится за оболочкой ([armedJson]), страница свою не делает; не отправила оболочка за [TAKEOVER_MS] — страница её снимает ([cancel]) и отправляет сама.
// Откат: ScheduledSend.kt удалить, в TaskSendWake.kt вернуть версию 3.0 или 2.0.

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.PowerManager
import org.json.JSONArray
import org.json.JSONObject

object ScheduledSend {
    const val ACTION_DUE = "com.app.lifetracker.scheduledsend.DUE"

    /** Сколько отправка может числиться за оболочкой после срока, прежде чем страница заберёт её себе (см. claudeScheduledArmedAt в my.js). */
    const val TAKEOVER_MS = 180_000L

    private const val REQUEST_ALARM = 7444
    private const val PREFS = "scheduled_send"
    private const val KEY_ARMED = "armed"
    private const val KEY_DONE = "done"
    private const val MAX_ITEMS = 40
    private const val MAX_TEXT = 20_000
    private const val SLACK_MS = 1_000L
    private const val MIN_LEAD_MS = 1_000L
    private const val CPU_MS = 90_000L
    private val ID_RE = Regex("^[A-Za-z0-9]{1,64}$")
    private val lock = Any()

    private class Item(val id: String, val at: Long, val tab: String, val plain: Boolean, val text: String, val fixit: Boolean = false)

    private fun prefs(c: Context) = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    // ---------- хранение ----------

    private fun readArmed(c: Context): MutableList<Item> {
        val out = ArrayList<Item>()
        try {
            val arr = JSONArray(prefs(c).getString(KEY_ARMED, "[]") ?: "[]")
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val id = o.optString("id")
                if (!ID_RE.matches(id)) continue
                out.add(Item(id, o.optLong("at", 0L), o.optString("tab").ifEmpty { ClaudeTab.MAIN_ID }, o.optBoolean("plain", false), o.optString("text"), o.optBoolean("fixit", false)))
            }
        } catch (e: Exception) { }
        return out
    }

    private fun armedToJson(list: List<Item>): String {
        val arr = JSONArray()
        for (i in list) arr.put(JSONObject().put("id", i.id).put("at", i.at).put("tab", i.tab).put("plain", i.plain).put("text", i.text).put("fixit", i.fixit))
        return arr.toString()
    }

    private fun readDone(c: Context): JSONArray = try { JSONArray(prefs(c).getString(KEY_DONE, "[]") ?: "[]") } catch (e: Exception) { JSONArray() }

    // ---------- вызовы страницы (мост) ----------

    /**
     * Страница сообщает ВСЕ готовые к отправке по часам задачи: JSON-массив [{id, at, tab, plain, text}] (at — мс). Заменяет прежний список;
     * записи, чей срок уже наступил, а будильник ещё не отработал, не трогаются (их сейчас отправляют). false — список не разобран, прежний остаётся.
     */
    fun set(c: Context, json: String?): Boolean {
        val app = c.applicationContext
        val now = System.currentTimeMillis()
        val incoming = ArrayList<Item>()
        try {
            val arr = JSONArray(json ?: "[]")
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val id = o.optString("id")
                val at = o.optLong("at", 0L)
                val text = o.optString("text")
                if (!ID_RE.matches(id) || at <= now || text.isBlank() || text.length > MAX_TEXT) continue
                incoming.add(Item(id, at, o.optString("tab").ifEmpty { ClaudeTab.MAIN_ID }, o.optBoolean("plain", false), text, o.optBoolean("fixit", false)))
                if (incoming.size >= MAX_ITEMS) break
            }
        } catch (e: Exception) {
            return false
        }
        synchronized(lock) {
            val keep = readArmed(app).filter { k -> k.at <= now && incoming.none { n -> n.id == k.id } }
            val merged = ArrayList<Item>(keep)
            merged.addAll(incoming)
            merged.sortBy { it.at }
            prefs(app).edit().putString(KEY_ARMED, armedToJson(merged)).apply()
        }
        arm(app)
        return true
    }

    /** Снять отправку [id] (страница берёт её себе или задачу изменили). */
    fun cancel(c: Context, id: String?): Boolean {
        val app = c.applicationContext
        val rid = id ?: return false
        var removed = false
        synchronized(lock) {
            val list = readArmed(app)
            val kept = list.filter { it.id != rid }
            removed = kept.size != list.size
            if (removed) prefs(app).edit().putString(KEY_ARMED, armedToJson(kept)).apply()
        }
        if (removed) arm(app)
        return removed
    }

    /** Что числится за оболочкой: JSON-массив [{id, at}] (текст не отдаётся). Страница по нему не делает ту же отправку второй раз. */
    fun armedJson(c: Context): String {
        val arr = JSONArray()
        synchronized(lock) { for (i in readArmed(c)) arr.put(JSONObject().put("id", i.id).put("at", i.at)) }
        return arr.toString()
    }

    /** Итоги отправок, сделанных оболочкой, которых страница ещё не видела: JSON-массив [{id, at, tab, plain, st, sentAt}], ящик очищается. st: "sent" | "queued" | "" (не принята). */
    fun take(c: Context): String {
        val app = c.applicationContext
        synchronized(lock) {
            val done = readDone(app)
            if (done.length() > 0) prefs(app).edit().putString(KEY_DONE, "[]").apply()
            return done.toString()
        }
    }

    // ---------- будильник ----------

    private fun alarmIntent(c: Context): PendingIntent {
        val i = Intent(c, TaskSendWakeReceiver::class.java).setAction(ACTION_DUE)
        return PendingIntent.getBroadcast(c, REQUEST_ALARM, i, Compat.pendingFlags())
    }

    /** Один точный будильник на ближайшую отправку (Doze его не откладывает); отправок нет — будильник снят. */
    private fun arm(app: Context) {
        try {
            val next = synchronized(lock) { readArmed(app).minOfOrNull { it.at } ?: 0L }
            val pending = alarmIntent(app)
            if (next <= 0L) {
                (app.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(pending)
                return
            }
            ReminderScheduler.setAlarm(app, pending, maxOf(next, System.currentTimeMillis() + MIN_LEAD_MS))
        } catch (e: Exception) {
            // без будильника отправка уйдёт, когда страница проснётся сама и заберёт её себе (TAKEOVER_MS)
        }
    }

    /** Перезагрузка, смена времени, обновление приложения ([BootRestore.run]): будильник заново; срок, пропущенный до перезагрузки, срабатывает почти сразу. */
    fun restore(c: Context) {
        arm(c.applicationContext)
    }

    private var cpuLock: PowerManager.WakeLock? = null

    @Synchronized private fun holdCpu(c: Context, ms: Long) {
        try {
            val l = cpuLock ?: (c.getSystemService(Context.POWER_SERVICE) as PowerManager)
                .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "lifetracker:scheduledsend").also { it.setReferenceCounted(false); cpuLock = it }
            l.acquire(ms)
        } catch (e: Throwable) { }
    }

    private fun note(c: Context, item: Item, what: String) {
        try {
            AgentHistory.note(c, "sched:" + item.id + ":" + item.at, "Отправка задачи по часам (срок " + AgentRuns.clockOf(item.at) + "): " + what + " — " + AgentRuns.clockOf(System.currentTimeMillis()), item.at)
        } catch (e: Throwable) { }
    }

    /**
     * Сработал будильник: наступившие отправки уходят в очередь оболочки ([ClaudeQueue.submit], как у «сундучка»). Страница не нужна:
     * вкладки Claude создаются без окна (так же уходит «Привет»). Итог каждой — в ящик; не принятые очередью — странице (она отправит их сама и будится).
     */
    fun onDue(c: Context) {
        val app = c.applicationContext
        holdCpu(app, CPU_MS) // до конца передачи очереди телефон не засыпает
        val now = System.currentTimeMillis()
        val due = ArrayList<Item>()
        synchronized(lock) { for (i in readArmed(app)) if (i.at <= now + SLACK_MS) due.add(i) }
        if (due.isEmpty()) {
            arm(app)
            return
        }
        due.sortBy { it.at }
        val tabs = try { ClaudeRuntime.get(app) } catch (e: Throwable) { null }
        val states = ArrayList<String>()
        var failed = false
        for (i in due) {
            val st = try {
                if (tabs == null) "" else ClaudeQueue.submit(tabs, i.tab, i.id, i.text, null, i.plain, false, i.fixit)
            } catch (e: Throwable) { "" }
            states.add(st)
            if (st.isEmpty()) failed = true
        }
        // ящик и список — одной записью: страница видит либо «ещё за оболочкой», либо уже «в ящике», середины нет
        synchronized(lock) {
            val left = readArmed(app).filter { a -> due.none { d -> d.id == a.id && d.at == a.at } }
            val done = readDone(app)
            for (k in due.indices) {
                done.put(JSONObject().put("id", due[k].id).put("at", due[k].at).put("tab", due[k].tab).put("plain", due[k].plain).put("fixit", due[k].fixit).put("st", states[k]).put("sentAt", now))
            }
            val trimmed = JSONArray()
            val from = maxOf(0, done.length() - MAX_ITEMS)
            for (k in from until done.length()) trimmed.put(done.get(k))
            prefs(app).edit().putString(KEY_ARMED, armedToJson(left)).putString(KEY_DONE, trimmed.toString()).apply()
        }
        for (k in due.indices) note(app, due[k], if (states[k].isEmpty()) "оболочка не смогла отправить, передаю странице" else if (states[k] == ClaudeQueue.ST_QUEUED) "принята очередью, уйдёт, как только агент освободится" else "отправлена агенту")
        try { AgentKeepAlive.ensure(app, fromAlarm = true) } catch (e: Exception) { }
        if (failed) {
            try { TaskSendWake.wake(app, null, false) } catch (e: Exception) { }
        }
        arm(app)
    }
}
