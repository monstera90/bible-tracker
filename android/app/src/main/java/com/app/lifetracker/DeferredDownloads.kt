package com.app.lifetracker
// Версия: 1.0 (23.12) — вкладка «Отложенные загрузки»: списки прямых ссылок, которые скачиваются, когда выполнено условие (те же, что на вкладке «Автоматизация»: по расписанию, начало / окончание тренировки, подключение к сети Wi-Fi / отключение от неё). Качает обычная служба [DownloadService]; по одному файлу или до [PARALLEL_FILES] сразу (галочка вкладки). Откат: удалить файл и вызовы из AutomationCustom.kt / AutomationWifi.kt / BootRestore.kt / DownloadService.kt / FileDownloads.kt / MainActivity.kt / NativeBridge.kt, приёмник из AndroidManifest.xml.

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONArray
import org.json.JSONObject

/**
 * Очередь ([Queue]) — это условие плюс список ссылок. Условие выполнилось — очередь становится [Queue.active] и [pump] отдаёт её ссылки
 * в [FileDownloads]; скачанное ложится туда же, куда и остальные загрузки. «Подключение к сети Wi-Fi» действует, пока телефон в этой сети:
 * ушли из сети — загрузки встают на паузу (чтобы не тратить мобильный интернет) и продолжаются при возвращении.
 * «Скачать сейчас» ([Queue.forced]) условие не проверяет. Хранится только на этом телефоне.
 */
object DeferredDownloads {
    const val ACTION_DUE = "com.app.lifetracker.deferred.DUE"
    const val ACTION_POLL = "com.app.lifetracker.deferred.POLL"
    const val ACTION_KICK = "com.app.lifetracker.deferred.KICK"

    const val PARALLEL_FILES = 3
    private const val MAX_QUEUES = 20
    private const val MAX_ITEMS = 200

    private const val PENDING = "pending"
    private const val RUNNING = "running"
    private const val DONE = "done"
    private const val FAILED = "failed"
    private const val CANCELED = "canceled"

    private const val PREFS = "deferred_downloads"
    private const val KEY = "data"
    private const val KEY_LAST = "last_check"
    private const val POLL_MS = 15L * 60_000L
    private const val KICK_MS = 1_500L

    private class Item(val id: String, val url: String) {
        var state = PENDING
        var taskId = 0L
        var name = ""
        var error = ""
        /** Поставлена на паузу нами (ушли из нужной сети): продолжим сами. Паузу, нажатую человеком, не трогаем. */
        var held = false
    }

    private class Queue(val id: String) {
        var title = ""
        var trigger = AutomationCustom.TRIGGER_WIFI_CONNECT
        var ssid = ""
        var feature = AutomationPlan.emptyFeature()
        var active = false
        var forced = false
        val items = ArrayList<Item>()
        val enabled: Boolean get() = feature.enabled
    }

    private val lock = Any()
    private var loaded = false
    private val queues = ArrayList<Queue>()
    private var parallel = false
    private var lastCheck = 0L
    private var idSeq = 0

    // ---------- хранение ----------

    private fun prefs(c: Context) = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun newId(): String = java.lang.Long.toString(System.currentTimeMillis(), 36) + (idSeq++)

    /** Под замком. */
    private fun load(c: Context) {
        if (loaded) return
        loaded = true
        try {
            lastCheck = prefs(c).getLong(KEY_LAST, 0L)
            val o = JSONObject(prefs(c).getString(KEY, "{}") ?: "{}")
            parallel = o.optBoolean("parallel", false)
            val qa = o.optJSONArray("queues") ?: JSONArray()
            for (i in 0 until qa.length()) {
                val j = qa.optJSONObject(i) ?: continue
                val q = Queue(j.optString("id"))
                q.title = j.optString("title")
                q.trigger = j.optString("trigger", AutomationCustom.TRIGGER_WIFI_CONNECT)
                q.ssid = j.optString("ssid")
                q.feature = AutomationPlan.decode(j.optString("sched"))
                q.active = j.optBoolean("active")
                q.forced = j.optBoolean("forced")
                val ia = j.optJSONArray("items") ?: JSONArray()
                for (k in 0 until ia.length()) {
                    val x = ia.optJSONObject(k) ?: continue
                    val it = Item(x.optString("id"), x.optString("url"))
                    it.state = x.optString("state", PENDING)
                    it.taskId = x.optLong("task")
                    it.name = x.optString("name")
                    it.error = x.optString("error")
                    it.held = x.optBoolean("held")
                    q.items.add(it)
                }
                queues.add(q)
            }
        } catch (e: Exception) {
            // повреждённая запись — начинаем с пустого списка
        }
    }

    private fun itemJson(it: Item): JSONObject =
        JSONObject().put("id", it.id).put("url", it.url).put("state", it.state).put("task", it.taskId).put("name", it.name).put("error", it.error).put("held", it.held)

    /** Под замком. */
    private fun save(c: Context) {
        try {
            val qa = JSONArray()
            for (q in queues) {
                val ia = JSONArray()
                for (it in q.items) ia.put(itemJson(it))
                qa.put(JSONObject().put("id", q.id).put("title", q.title).put("trigger", q.trigger).put("ssid", q.ssid)
                    .put("sched", AutomationPlan.encode(q.feature)).put("active", q.active).put("forced", q.forced).put("items", ia))
            }
            prefs(c).edit().putString(KEY, JSONObject().put("parallel", parallel).put("queues", qa).toString()).putLong(KEY_LAST, lastCheck).apply()
        } catch (e: Exception) { }
    }

    // ---------- состояние для страницы ----------

    /** `{parallel, queues:[{id,title,trigger,ssid,enabled,active,waiting,rules:[{on,days}],items:[{id,url,name,state,error,progress}]}]}`. */
    fun stateJson(c: Context): String {
        pump(c)
        synchronized(lock) {
            load(c)
            val qa = JSONArray()
            for (q in queues) {
                val rules = JSONArray()
                for (r in q.feature.rules) rules.put(JSONObject().put("on", r.onMin).put("days", r.days))
                val ia = JSONArray()
                for (it in q.items) {
                    val t = if (it.state == RUNNING) FileDownloads.find(it.taskId) else null
                    var progress = ""
                    if (t != null) {
                        progress = when (t.state) {
                            DlState.PAUSED -> "пауза · " + DownloadLogic.formatProgress(t.doneBytes, t.totalBytes)
                            DlState.WAITING_NET -> "ждёт сеть"
                            DlState.QUEUED -> "в очереди"
                            else -> DownloadLogic.formatProgress(t.doneBytes, t.totalBytes) + if (t.speed > 0) " · " + DownloadLogic.formatSpeed(t.speed) else ""
                        }
                        if (t.fileName.isNotBlank() && t.fileName != "file") it.name = t.fileName
                    }
                    ia.put(JSONObject().put("id", it.id).put("url", it.url).put("name", it.name).put("state", it.state).put("error", it.error).put("progress", progress))
                }
                qa.put(JSONObject().put("id", q.id).put("title", q.title).put("trigger", q.trigger).put("ssid", q.ssid)
                    .put("enabled", q.enabled).put("active", q.active).put("waiting", q.active && !allowed(c, q)).put("rules", rules).put("items", ia))
            }
            return JSONObject().put("parallel", parallel).put("queues", qa).toString()
        }
    }

    // ---------- правка со страницы ----------

    /**
     * Весь список очередей без ссылок: `[{id,title,trigger,ssid,enabled,rules:[{on,days}]}]` (чего нет — удалено вместе со ссылками).
     * false — формат не годится, ничего не менялось.
     */
    fun saveQueues(c: Context, json: String?): Boolean {
        if (json == null) return false
        val ok = synchronized(lock) {
            load(c)
            try {
                val arr = JSONArray(json)
                if (arr.length() > MAX_QUEUES) return false
                val old = queues.associateBy { it.id }
                val next = ArrayList<Queue>()
                val now = System.currentTimeMillis()
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    val id = o.optString("id").ifEmpty { newId() }
                    if (next.any { it.id == id }) return false
                    val prev = old[id]
                    val q = prev ?: Queue(id)
                    val trigger = o.optString("trigger").let { if (it in AutomationCustom.TRIGGERS) it else AutomationCustom.TRIGGER_WIFI_CONNECT }
                    val ssid = if (AutomationCustom.isWifi(trigger)) o.optString("ssid").trim().take(AutomationCustom.MAX_SSID) else ""
                    val rules = ArrayList<IntArray>()
                    val ra = o.optJSONArray("rules") ?: JSONArray()
                    for (k in 0 until ra.length()) {
                        val r = ra.getJSONObject(k)
                        val on = r.optInt("on", -1)
                        val days = r.optInt("days") and AutomationPlan.ALL_DAYS
                        if (on in 0..1439 && days != 0) rules.add(intArrayOf(on, -1, days))
                    }
                    val enabled = o.optBoolean("enabled")
                    val changed = q.trigger != trigger || q.ssid != ssid
                    val turnedOff = q.enabled && !enabled
                    q.title = o.optString("title").trim().take(AutomationCustom.MAX_TITLE)
                    q.feature = AutomationPlan.merge(q.feature, enabled, rules, now)
                    q.trigger = trigger
                    q.ssid = ssid
                    if (turnedOff || (changed && prev != null)) stopLocked(c, q)
                    next.add(q)
                }
                for (q in queues) if (next.none { it.id == q.id }) stopLocked(c, q)
                queues.clear()
                queues.addAll(next)
                if (lastCheck == 0L || lastCheck > now) lastCheck = now
                save(c)
                true
            } catch (e: Exception) {
                false
            }
        }
        if (ok) {
            pump(c)
            rearm(c)
        }
        return ok
    }

    fun setParallel(c: Context, on: Boolean) {
        synchronized(lock) {
            load(c)
            parallel = on
            save(c)
        }
        pump(c)
    }

    /** Добавить ссылки (по одной в строке; берутся только http/https). Возвращает, сколько добавлено. */
    fun addLinks(c: Context, queueId: String, text: String): Int {
        var n = 0
        synchronized(lock) {
            load(c)
            val q = queues.firstOrNull { it.id == queueId } ?: return 0
            for (raw in text.split(Regex("\\s+"))) {
                val url = raw.trim()
                if (!url.startsWith("http://", true) && !url.startsWith("https://", true)) continue
                if (q.items.size >= MAX_ITEMS) break
                if (q.items.any { it.url == url && it.state != DONE }) continue
                q.items.add(Item(newId(), url))
                n++
            }
            save(c)
        }
        if (n > 0) {
            pump(c)
            rearm(c)
        }
        return n
    }

    /** Команды очереди: `run` — скачать сейчас, `stop` — остановить (и выключить), `clear` — убрать скачанные, `retry` — повторить неудачные. */
    fun command(c: Context, queueId: String, cmd: String, itemId: String) {
        synchronized(lock) {
            load(c)
            val q = queues.firstOrNull { it.id == queueId } ?: return
            when (cmd) {
                "run" -> {
                    resetFailed(q, true)
                    q.forced = true
                    q.active = true
                }
                "stop" -> {
                    stopLocked(c, q)
                    q.feature = AutomationPlan.Feature(false, q.feature.rules)
                }
                "clear" -> q.items.removeAll { it.state == DONE }
                "retry" -> resetFailed(q, true)
                "del" -> {
                    val it = q.items.firstOrNull { x -> x.id == itemId } ?: return
                    drop(c, it)
                    q.items.remove(it)
                }
            }
            save(c)
        }
        pump(c)
        rearm(c)
    }

    private fun resetFailed(q: Queue, withCanceled: Boolean) {
        for (it in q.items) if (it.state == FAILED || (withCanceled && it.state == CANCELED)) {
            it.state = PENDING
            it.error = ""
        }
    }

    /** Отвязать ссылку от задачи скачивания и отменить задачу (сначала отвязка: тогда [onCanceled] ссылку не тронет). */
    private fun drop(c: Context, it: Item) {
        if (it.state != RUNNING) return
        val id = it.taskId
        it.taskId = 0L
        it.held = false
        it.state = PENDING
        FileDownloads.cancel(c, id)
    }

    private fun stopLocked(c: Context, q: Queue) {
        q.active = false
        q.forced = false
        for (it in q.items) drop(c, it)
    }

    // ---------- условия ----------

    /** Событие «Автоматизации» (зовёт [AutomationCustom.onTrigger]): очереди с этим событием запускаются. */
    fun onTrigger(c: Context, trigger: String, ssid: String?) {
        var fired = false
        synchronized(lock) {
            load(c)
            val wifi = AutomationCustom.isWifi(trigger)
            for (q in queues) {
                if (!q.enabled || q.trigger != trigger || (wifi && q.ssid != ssid)) continue
                resetFailed(q, false)
                q.active = true
                fired = true
            }
            if (fired) save(c)
        }
        pump(c)
        if (fired) rearm(c)
    }

    /** Можно ли очереди качать прямо сейчас: для «Подключения к сети Wi-Fi» — только пока телефон в этой сети. */
    private fun allowed(c: Context, q: Queue): Boolean {
        if (q.forced || q.trigger != AutomationCustom.TRIGGER_WIFI_CONNECT) return true
        val (connected, name) = AutomationWifi.now(c)
        if (!connected) return false
        // имя сети система сейчас не отдаёт (геолокация выключена): уже начатое продолжаем, если сеть по последним сведениям та же
        return if (name.isEmpty()) AutomationWifi.lastName(c) == q.ssid else name == q.ssid
    }

    /** Служба скачивания спрашивает перед стартом задачи: не из очереди ли она, условие которой уже не выполняется. */
    fun mayRun(c: Context, taskId: Long): Boolean = synchronized(lock) {
        load(c)
        val q = queues.firstOrNull { q -> q.items.any { it.state == RUNNING && it.taskId == taskId } }
        q == null || allowed(c, q)
    }

    // ---------- ход работы ----------

    /** Свести очереди с настоящим состоянием загрузок и запустить следующее. Можно звать сколько угодно раз. Не бросает исключений. */
    fun pump(c: Context) {
        try {
            val app = c.applicationContext
            var needService = false
            synchronized(lock) {
                load(app)
                if (queues.isEmpty()) return
                FileDownloads.restore(app)
                var changed = false
                var busy = 0
                for (q in queues) {
                    // сеть уже та, что нужна (в том числе если событие прошло, пока приложение не работало) — очередь в деле
                    if (!q.active && q.enabled && q.trigger == AutomationCustom.TRIGGER_WIFI_CONNECT && q.ssid.isNotEmpty() &&
                        q.items.any { it.state == PENDING } && AutomationWifi.now(app).second == q.ssid) {
                        q.active = true
                        changed = true
                    }
                    val ok = allowed(app, q)
                    for (it in q.items) {
                        if (it.state != RUNNING) continue
                        val t = FileDownloads.find(it.taskId)
                        if (t == null) { // задача пропала вместе с процессом: качаем заново
                            it.state = PENDING
                            it.taskId = 0L
                            it.held = false
                            changed = true
                            continue
                        }
                        if (!ok && !it.held) {
                            if (t.canPause && t.state != DlState.PAUSED) {
                                it.held = true
                                FileDownloads.pause(app, t.id)
                                changed = true
                            } else if (t.state != DlState.PAUSED) {
                                drop(app, it)
                                changed = true
                                continue
                            }
                        } else if (ok && it.held && t.state == DlState.PAUSED) {
                            it.held = false
                            FileDownloads.resume(app, t.id)
                            changed = true
                        }
                        if (!it.held) busy++
                        if (t.state == DlState.QUEUED) needService = true
                    }
                }
                val limit = if (parallel) PARALLEL_FILES else 1
                for (q in queues) {
                    if (!q.active) continue
                    if (allowed(app, q)) {
                        for (it in q.items) {
                            if (busy >= limit) break
                            if (it.state != PENDING) continue
                            // при одном файле — в несколько потоков, при нескольких файлах — по одному соединению на файл
                            val t = FileDownloads.enqueue(app, it.url, emptyMap(), "file", if (parallel) DlMode.SINGLE else DlMode.MULTI, FileDownloads.threads(app), "")
                            it.taskId = t.id
                            it.state = RUNNING
                            it.error = ""
                            busy++
                            needService = true
                            changed = true
                        }
                    }
                    if (q.items.none { it.state == PENDING || it.state == RUNNING }) {
                        q.active = false
                        q.forced = false
                        changed = true
                    }
                }
                if (changed) save(app)
            }
            // из фона Android 12+ службу запустить не даёт: точный будильник даёт на это право
            if (needService && !DownloadService.active && !DownloadService.ensure(app)) {
                ReminderScheduler.setClockAlarm(app, alarm(app, ACTION_KICK), System.currentTimeMillis() + KICK_MS)
            }
        } catch (e: Exception) {
            // очереди не должны мешать остальному приложению
        }
    }

    /** Задача скачивания закончилась так или иначе (зовёт [DownloadService] после работы движка). */
    fun onTaskEnd(c: Context, t: DownloadTask) {
        if (t.state != DlState.DONE && t.state != DlState.FAILED) return
        var ours = false
        synchronized(lock) {
            load(c)
            for (q in queues) for (it in q.items) {
                if (it.state != RUNNING || it.taskId != t.id) continue
                ours = true
                it.name = t.fileName
                it.taskId = 0L
                it.held = false
                it.state = if (t.state == DlState.DONE) DONE else FAILED
                it.error = if (t.state == DlState.DONE) "" else t.error
            }
            if (ours) save(c)
        }
        if (!ours) return
        if (t.state == DlState.FAILED) FileDownloads.dismiss(c, t.id) // ошибка показана на вкладке, в острове не копим
        pump(c)
        rearm(c)
    }

    /** Загрузку отменили (кнопка острова): ссылку сами не повторяем. */
    fun onCanceled(c: Context, taskId: Long) {
        var ours = false
        synchronized(lock) {
            load(c)
            for (q in queues) for (it in q.items) {
                if (it.state != RUNNING || it.taskId != taskId) continue
                ours = true
                it.taskId = 0L
                it.held = false
                it.state = CANCELED
            }
            if (ours) save(c)
        }
        if (ours) pump(c)
    }

    // ---------- расписание и будильники ----------

    private fun alarm(c: Context, action: String): PendingIntent {
        val i = Intent(c, DeferredDownloadsReceiver::class.java).setAction(action)
        val code = when (action) { ACTION_DUE -> 7441; ACTION_POLL -> 7442; else -> 7443 }
        return PendingIntent.getBroadcast(c, code, i, Compat.pendingFlags())
    }

    private fun scheduled(): Map<String, AutomationPlan.Feature> =
        queues.filter { it.trigger == AutomationCustom.TRIGGER_SCHEDULE }.associate { it.id to it.feature }

    private fun runDue(c: Context) {
        synchronized(lock) {
            load(c)
            val now = System.currentTimeMillis()
            if (lastCheck == 0L || lastCheck > now) lastCheck = now
            var changed = false
            for (q in queues) {
                if (q.trigger != AutomationCustom.TRIGGER_SCHEDULE) continue
                if (AutomationPlan.latestDue(q.id, q.feature, lastCheck, now, AutomationSchedule.GRACE_MS) == null) continue
                resetFailed(q, false)
                q.active = true
                changed = true
            }
            lastCheck = now
            if (changed) save(c) else prefs(c).edit().putLong(KEY_LAST, now).apply()
        }
        pump(c)
    }

    /** Будильник расписания и, пока есть очереди, ждущие Wi-Fi, проверка сети раз в 15 минут (на случай, если система выгрузила приложение). */
    fun rearm(c: Context) {
        try {
            val app = c.applicationContext
            var next: AutomationPlan.Event? = null
            var poll = false
            synchronized(lock) {
                load(app)
                next = AutomationPlan.nextDue(scheduled(), System.currentTimeMillis())
                poll = queues.any { q -> AutomationCustom.isWifi(q.trigger) && q.enabled && q.items.any { it.state == PENDING || it.state == RUNNING } }
            }
            val am = app.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val due = next
            if (due != null) ReminderScheduler.setClockAlarm(app, alarm(app, ACTION_DUE), due.at) else am.cancel(alarm(app, ACTION_DUE))
            if (poll) ReminderScheduler.setAlarm(app, alarm(app, ACTION_POLL), System.currentTimeMillis() + POLL_MS) else am.cancel(alarm(app, ACTION_POLL))
        } catch (e: Exception) { }
    }

    /** Запуск приложения и перезагрузка телефона. */
    fun restore(c: Context) {
        runDue(c)
        rearm(c)
    }

    fun onAlarm(c: Context, action: String?) {
        try { AutomationWifi.start(c) } catch (e: Exception) { }
        if (action == ACTION_KICK) DownloadService.ensure(c)
        runDue(c)
        rearm(c)
    }
}

class DeferredDownloadsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        DeferredDownloads.onAlarm(context.applicationContext, intent.action)
    }
}
