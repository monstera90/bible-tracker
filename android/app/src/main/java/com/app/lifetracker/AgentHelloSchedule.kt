package com.app.lifetracker
// Версия: 1.5 (06.12) — агенту без токенов «Привет» по расписанию больше не пропадает: пока у остальных всё ушло, а у него «нет токенов», запуск заканчивается сразу, а «Привет» этому агенту откладывается ([deferred], хранится в SharedPreferences) и уходит один раз сам, как только токены появятся (время снятия лимита со страницы + минута; не раньше [AgentHelloPlan.Defer.notBefore]). Отложенное живёт не дольше суток ([AgentHelloPlan.DEFER_MAX_MS]); следующий «Привет» по расписанию подхватывает всех сам и отложенное сбрасывает. Служба и будильник учитывают отложенное ([keep], [rearm]). [stateJson]: поле `defer` — [{id, slot, at}]. Откат: AgentHelloSchedule.kt 1.4.
// Версия: 1.4 (05.12) — [stateJson]: поле `added` — когда добавлено каждое время расписания (параллельно `days`), для блока «Автоматизации» на экране «Сегодня» (today.js 3.0). Откат: AgentHelloSchedule.kt 1.3.
// Версия: 1.3 (05.12) — будильник на время расписания «Привета» ставится через [ReminderScheduler.setClockAlarm] (`setAlarmClock`): точный `setExactAndAllowWhileIdle` в Doze мог опоздать на минуты из-за общего лимита будильников приложения; короткий повтор на время запуска остаётся обычным. Откат: AgentHelloSchedule.kt 1.2.
// Версия: 1.2 (03.12)
// Версия: 1.0 (01.12) — «Привет» всем агентам по расписанию (экран «Агенты» вкладки Claude, кнопка «+» под каждым днём недели): время (минуты от полуночи) задаётся по дням недели, в это время оболочка САМА отправляет «Привет» каждому агенту в новый чат — при свёрнутом приложении и погашенном экране. Надёжность держится на четырёх опорах: (1) точный будильник [AgentHelloAlarmReceiver] на ближайшее время; (2) служба переднего плана AgentKeepAlive держит процесс, пока в расписании есть время, и за 2 минуты до него берёт процессор и сама дёргает [tick] каждые 5 с; (3) опрос на Handler раз в 15 с, пока приложение живо; (4) «догон»: время, пропущенное, пока приложение/телефон были выключены, но не старше 2 часов ([GRACE_MS]), отправляется при следующем запуске ([attach] / [restore]). Агент, который сейчас работает над задачей, или у которого кончились токены, не трогается — «Привет» ему повторяется, пока не получится или пока не пройдёт 2 часа ([RETRY_MS]). Расписание, запуск и итоговый отчёт хранятся в SharedPreferences и переживают перезапуск процесса и перезагрузку телефона. Откат: удалить файл и вызовы AgentHelloSchedule из ClaudeTabs.kt / AgentRuns.kt / AgentKeepAlive.kt / BootRestore.kt / NativeBridge.kt, приёмник из AndroidManifest.xml, поле okAt и параметр force из AgentHello.kt.

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

/**
 * Правила расписания без Android — проверяются JVM-тестами ([AgentHelloPlanTest]).
 * День недели: ПН = 0 … ВС = 6. Время — минуты от полуночи (0..1439) по часам телефона.
 */
object AgentHelloPlan {
    const val MAX_PER_DAY = 12

    /** [addedAt] — когда время добавлено: срабатывание раньше этого момента не считается (время, поставленное «задним числом», сразу не уходит). */
    class Slot(val minute: Int, val addedAt: Long)

    fun empty(): List<List<Slot>> = List(7) { emptyList<Slot>() }

    /** Отложенный «Привет» агенту без токенов живёт не дольше этого с момента откладывания. */
    const val DEFER_MAX_MS = 24L * 60L * 60_000L

    /** [slot] — время расписания, которому «Привет» не достался; [since] — когда отложен; [notBefore] — не раньше этого момента пробовать снова. */
    class Defer(val slot: Long, val since: Long, val notBefore: Long)

    /** Хранение отложенного: строки `агент \t слот \t отложен \t не-раньше`. */
    fun encodeDefer(m: Map<String, Defer>): String =
        m.entries.joinToString("\n") { it.key + "\t" + it.value.slot + "\t" + it.value.since + "\t" + it.value.notBefore }

    /** Разбор; просроченное ([DEFER_MAX_MS]) и битые строки отбрасываются. */
    fun decodeDefer(raw: String?, now: Long): LinkedHashMap<String, Defer> {
        val out = LinkedHashMap<String, Defer>()
        for (line in (raw ?: "").split("\n")) {
            val p = line.split("\t")
            if (p.size < 4) continue
            val id = p[0].trim()
            if (id.isEmpty()) continue
            val slot = p[1].toLongOrNull() ?: continue
            val since = p[2].toLongOrNull() ?: continue
            val nb = p[3].toLongOrNull() ?: continue
            if (now - since >= DEFER_MAX_MS) continue
            out[id] = Defer(slot, since, nb)
        }
        return out
    }

    /** Ближайшее время, когда отложенному «Привету» пора пробовать; 0 — отложенного нет. */
    fun earliestDefer(m: Map<String, Defer>, now: Long): Long {
        var best = 0L
        for (d in m.values) {
            if (now - d.since >= DEFER_MAX_MS) continue
            if (best == 0L || d.notBefore < best) best = d.notBefore
        }
        return best
    }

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

    private fun at(day: Calendar, minute: Int): Long {
        val c = day.clone() as Calendar
        c.set(Calendar.HOUR_OF_DAY, minute / 60)
        c.set(Calendar.MINUTE, minute % 60)
        return c.timeInMillis
    }

    /** Ближайшее срабатывание строго после [after]; 0 — расписание пустое. */
    fun nextDue(days: List<List<Slot>>, after: Long): Long {
        if (days.size != 7) return 0L
        var best = 0L
        for (off in 0..8) {
            val d = dayStart(after, off)
            for (s in days[weekday(d)]) {
                val t = at(d, s.minute)
                if (t > after && t > s.addedAt && (best == 0L || t < best)) best = t
            }
            if (best != 0L) break
        }
        return best
    }

    /**
     * Самое позднее срабатывание в (lastCheck, now], не старше [graceMs]; 0 — пропущенных нет.
     * Более ранние пропущенные срабатывания отбрасываются: «Привет» уходит один раз.
     */
    fun latestDue(days: List<List<Slot>>, lastCheck: Long, now: Long, graceMs: Long): Long {
        if (days.size != 7) return 0L
        var best = 0L
        for (off in -2..0) {
            val d = dayStart(now, off)
            for (s in days[weekday(d)]) {
                val t = at(d, s.minute)
                if (t <= now && t > lastCheck && t > s.addedAt && now - t <= graceMs && t > best) best = t
            }
        }
        return best
    }

    private fun normalize(list: List<Slot>): List<Slot> =
        list.filter { it.minute in 0..1439 }.sortedBy { it.minute }.distinctBy { it.minute }.take(MAX_PER_DAY)

    /** Строка для хранения: дни через `;`, внутри дня `минута:добавлено` через `,`. */
    fun encode(days: List<List<Slot>>): String =
        days.joinToString(";") { d -> d.joinToString(",") { it.minute.toString() + ":" + it.addedAt } }

    fun decode(raw: String?): List<List<Slot>> {
        val parts = (raw ?: "").split(";")
        val out = ArrayList<List<Slot>>(7)
        for (i in 0 until 7) {
            val list = ArrayList<Slot>()
            val p = if (i < parts.size) parts[i] else ""
            for (x in p.split(",")) {
                val kv = x.split(":")
                if (kv.size < 2) continue
                val m = kv[0].trim().toIntOrNull() ?: continue
                val a = kv[1].trim().toLongOrNull() ?: continue
                if (m !in 0..1439) continue
                list.add(Slot(m, a))
            }
            out.add(normalize(list))
        }
        return out
    }

    /** Новый список от страницы ([minutes] — по дням минуты): у времени, которое уже было, [Slot.addedAt] остаётся прежним, у нового — [now]. */
    fun merge(old: List<List<Slot>>, minutes: List<List<Int>>, now: Long): List<List<Slot>> {
        val out = ArrayList<List<Slot>>(7)
        for (i in 0 until 7) {
            val list = ArrayList<Slot>()
            val want = if (i < minutes.size) minutes[i] else emptyList<Int>()
            for (m in want) {
                if (m !in 0..1439) continue
                val prev = if (i < old.size) old[i].firstOrNull { it.minute == m } else null
                list.add(Slot(m, prev?.addedAt ?: now))
            }
            out.add(normalize(list))
        }
        return out
    }
}

/** Итог одного прохода: кому «Привет» ушёл в этот раз ([started]) и кто ждёт ([wait]: id → причина). */
class HelloPass(val started: List<String>, val wait: Map<String, String>)

object AgentHelloSchedule {
    const val ACTION_DUE = "com.app.lifetracker.hellosched.DUE"

    /** Причина ожидания «нет токенов»: её же пишет [ClaudeTabs.sendScheduledHello]. */
    const val WHY_NO_TOKENS = "нет токенов"
    /** Повторная попытка отложенного «Привета» не чаще, чем раз в столько. */
    const val DEFER_RETRY_MS = 5L * 60_000L

    /** Пропущенное время (телефон был выключен, приложение закрыто) догоняется, если с него прошло не больше этого. */
    const val GRACE_MS = 2L * 60L * 60_000L
    /** Агент занят или без токенов — «Привет» повторяется не дольше этого после начала запуска. */
    const val RETRY_MS = 2L * 60L * 60_000L
    /** Процессор просыпается за столько до срабатывания. */
    const val HOT_LEAD_MS = 2L * 60_000L
    /** После начала запуска процессор держится ещё столько (дальше повторы идут по будильнику). Раньше было 10 минут: агенты, которым «Привет» не ушёл с первого прохода, дальше повторялись при уснувшем процессоре и не успевали. */
    const val HOT_AFTER_START_MS = 30L * 60_000L

    private const val LOOP_MS = 15_000L
    private const val RETRY_TAB_MS = 45_000L
    private const val ALARM_RETRY_MS = 30_000L
    private const val PREFS = "agent_hello_schedule"
    private const val KEY_DAYS = "days"
    private const val KEY_CHECK = "last_check"
    private const val KEY_RUN = "run"
    private const val KEY_REPORT = "report"
    private const val KEY_DEFER = "defer"
    private const val REQUEST_ALARM = 7422
    private const val NOTIFICATION_ID = 14
    private const val CHANNEL = "agent_hello_missed"
    /** После сигнала будильника процессу разрешено создавать страницы без окна: службу запустят сразу следом. */
    private const val HEADLESS_WINDOW_MS = 10L * 60_000L
    /** Процесс не может создать страницы (нет ни службы, ни будильника), а запуск стоит дольше этого — показываем запасное уведомление. */
    private const val MISSED_AFTER_MS = 3L * 60_000L

    /** Один запуск «Привета» по расписанию: [slot] — время срабатывания, [done] — агенты, которым «Привет» уже ушёл. */
    private class Run(val slot: Long, val startedAt: Long, val deadline: Long, val done: Set<String>)

    /** Что нужно службе переднего плана ([AgentRuns.keepState]). */
    class Keep(val alive: Boolean, val hot: Boolean, val wakeAt: Long, val dueAt: Long, val running: Boolean)

    private val lock = Any()
    @Volatile private var ctx: Context? = null
    @Volatile private var tabs: ClaudeTabs? = null
    private var loaded = false
    private var days: List<List<AgentHelloPlan.Slot>> = AgentHelloPlan.empty()
    private var lastCheck = 0L
    private var job: Run? = null
    private var report: JSONObject? = null
    /** Агенты без токенов, которым «Привет» уйдёт сам, когда токены появятся: id вкладки -> [AgentHelloPlan.Defer]. Под замком. */
    private var deferred: LinkedHashMap<String, AgentHelloPlan.Defer> = LinkedHashMap()
    private var lastWait: Map<String, String> = emptyMap()
    private var lastIds: List<String> = emptyList()
    private val tried = HashMap<String, Long>()
    private var notified = false
    @Volatile private var armedAt = 0L
    @Volatile private var alarmKickAt = 0L
    @Volatile private var noOverlay = false
    private val handler by lazy { Handler(Looper.getMainLooper()) }
    @Volatile private var looping = false

    // ---------- хранение ----------

    /** Подтянуть сохранённое (один раз за запуск процесса). Запоминает контекст приложения. */
    fun ensureLoaded(c: Context) {
        val app = c.applicationContext
        synchronized(lock) {
            ctx = app
            if (loaded) return
            loaded = true
            try {
                val p = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                days = AgentHelloPlan.decode(p.getString(KEY_DAYS, ""))
                lastCheck = p.getLong(KEY_CHECK, 0L)
                val rawRun = p.getString(KEY_RUN, "") ?: ""
                if (rawRun.isNotEmpty()) {
                    val o = JSONObject(rawRun)
                    val done = HashSet<String>()
                    val arr = o.optJSONArray("done")
                    if (arr != null) for (i in 0 until arr.length()) done.add(arr.optString(i, ""))
                    job = Run(o.optLong("slot", 0L), o.optLong("start", 0L), o.optLong("dl", 0L), done)
                }
                val rawRep = p.getString(KEY_REPORT, "") ?: ""
                if (rawRep.isNotEmpty()) report = JSONObject(rawRep)
                deferred = AgentHelloPlan.decodeDefer(p.getString(KEY_DEFER, ""), System.currentTimeMillis())
            } catch (e: Exception) { }
        }
    }

    private fun persistDays() {
        val c = ctx ?: return
        try { c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_DAYS, AgentHelloPlan.encode(days)).apply() } catch (e: Exception) { }
    }

    private fun persistCheck() {
        val c = ctx ?: return
        try { c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong(KEY_CHECK, lastCheck).apply() } catch (e: Exception) { }
    }

    /** Под замком. */
    private fun persistRun() {
        val c = ctx ?: return
        try {
            val r = job
            val ed = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            if (r == null) ed.remove(KEY_RUN) else ed.putString(KEY_RUN, JSONObject().put("slot", r.slot).put("start", r.startedAt).put("dl", r.deadline).put("done", JSONArray(r.done.toList())).toString())
            ed.apply()
        } catch (e: Exception) { }
    }

    /** Под замком. */
    private fun persistDefer() {
        val c = ctx ?: return
        try {
            val ed = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            if (deferred.isEmpty()) ed.remove(KEY_DEFER) else ed.putString(KEY_DEFER, AgentHelloPlan.encodeDefer(deferred))
            ed.apply()
        } catch (e: Exception) { }
    }

    private fun persistReport() {
        val c = ctx ?: return
        try {
            val rep = report
            val ed = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            if (rep == null) ed.remove(KEY_REPORT) else ed.putString(KEY_REPORT, rep.toString())
            ed.apply()
        } catch (e: Exception) { }
    }

    // ---------- подключение ----------

    /** [ClaudeTabs] создан (вход в приложение): подхватить расписание, поставить будильник, догнать пропущенное. */
    fun attach(t: ClaudeTabs, appContext: Context) {
        val c = appContext.applicationContext
        ensureLoaded(c)
        tabs = t
        cancelMissedNotification(c)
        rearm(c)
        try { AgentKeepAlive.ensure(c) } catch (e: Exception) { }
        looping = true
        handler.removeCallbacks(loop)
        handler.postDelayed(loop, 1_500L) // первая проверка — когда интерфейс уже поднялся
    }

    fun detach(t: ClaudeTabs) {
        if (tabs !== t) return
        tabs = null
        looping = false
        handler.removeCallbacks(loop)
    }

    private val loop = object : Runnable {
        override fun run() {
            tick()
            if (looping) handler.postDelayed(this, LOOP_MS)
        }
    }

    /** Перезагрузка, смена времени и часового пояса, обновление приложения ([BootRestore.run]): будильник заново и догон пропущенного. */
    fun restore(c: Context) {
        ensureLoaded(c)
        checkNow(System.currentTimeMillis())
        try { AgentKeepAlive.ensure(c.applicationContext) } catch (e: Exception) { }
    }

    /** Сработал точный будильник. Процесс мог быть поднят только ради него — тогда вкладок Claude нет, и покажется напоминание открыть приложение. */
    fun onAlarm(c: Context) {
        ensureLoaded(c)
        alarmKickAt = System.currentTimeMillis() // из приёмника точного будильника запуск службы и безоконных страниц разрешён
        checkNow(System.currentTimeMillis())
        try { AgentKeepAlive.ensure(c.applicationContext, fromAlarm = true) } catch (e: Exception) { }
    }

    /**
     * Тик и обновление виджета «Стопка QR-карточек» (опора после перезагрузки): будильник перепоставится, если система или менеджер батареи его потеряли,
     * и наступившее время поймается. Дёшево, сам ловит сбои; службу из виджета напрямую не запускает (см. [advance]).
     */
    fun widgetBeat(c: Context) {
        try {
            ensureLoaded(c)
            tick()
            rearm(c.applicationContext, force = false)
        } catch (e: Exception) { }
    }

    /** Дешёвая проверка из любого потока и откуда угодно (опрос, служба, будильник). */
    fun tick() {
        try { checkNow(System.currentTimeMillis()) } catch (e: Exception) { }
    }

    // ---------- расписание ----------

    /** Состояние для страницы: расписание, ближайшее время, идущий запуск и итог последнего. */
    fun stateJson(c: Context?, now: Long = System.currentTimeMillis()): String {
        if (c != null) ensureLoaded(c)
        val o = JSONObject()
        synchronized(lock) {
            val arr = JSONArray()
            for (d in days) {
                val a = JSONArray()
                for (s in d) a.put(s.minute)
                arr.put(a)
            }
            o.put("days", arr)
            // когда добавлено каждое время (параллельно days): экран «Сегодня» не показывает «был отправлен» для времени, поставленного уже после него
            val added = JSONArray()
            for (d in days) {
                val a = JSONArray()
                for (sl in d) a.put(sl.addedAt)
                added.put(a)
            }
            o.put("added", added)
            o.put("next", AgentHelloPlan.nextDue(days, now))
            val r = job
            if (r != null) {
                o.put("run", JSONObject()
                    .put("slot", r.slot)
                    .put("done", JSONArray(r.done.toList()))
                    .put("wait", waitJson(lastWait, r.done))
                    .put("closed", ClaudeRuntime.peek() == null)
                    .put("noOverlay", noOverlay))
            }
            val rep = report
            if (rep != null) o.put("last", rep)
            val later = JSONArray()
            for ((id, d) in deferred) later.put(JSONObject().put("id", id).put("slot", d.slot).put("at", d.notBefore))
            o.put("defer", later)
        }
        val cc = c ?: ctx
        if (cc != null) {
            try { o.put("overlay", ClaudeRuntime.canPerch(cc)) } catch (e: Exception) { }
            try { o.put("widget", ClaudeRuntime.hasWidget(cc)) } catch (e: Exception) { }
        }
        return o.toString()
    }

    private fun waitJson(wait: Map<String, String>, done: Set<String>): JSONArray {
        val a = JSONArray()
        for ((id, why) in wait) if (id !in done) a.put(JSONObject().put("id", id).put("why", why))
        return a
    }

    /** Сохранить расписание от страницы: JSON-массив из 7 массивов минут (ПН…ВС). false — формат не годится, расписание не менялось. */
    fun save(c: Context, json: String?): Boolean {
        if (json.isNullOrBlank()) return false
        val minutes = ArrayList<List<Int>>(7)
        try {
            val arr = JSONArray(json)
            if (arr.length() != 7) return false
            for (i in 0 until 7) {
                val a = arr.optJSONArray(i) ?: return false
                val list = ArrayList<Int>()
                for (k in 0 until a.length()) {
                    val m = a.optInt(k, -1)
                    if (m !in 0..1439) return false
                    list.add(m)
                }
                minutes.add(list)
            }
        } catch (e: Exception) {
            return false
        }
        ensureLoaded(c)
        synchronized(lock) {
            days = AgentHelloPlan.merge(days, minutes, System.currentTimeMillis())
            persistDays()
        }
        rearm(c)
        try { AgentKeepAlive.ensure(c.applicationContext) } catch (e: Exception) { }
        return true
    }

    /** Что нужно службе переднего плана: жить, пока в расписании есть время; быть «горячей» около срабатывания и первые минуты запуска. */
    fun keep(now: Long = System.currentTimeMillis()): Keep = synchronized(lock) {
        val next = AgentHelloPlan.nextDue(days, now)
        val later = AgentHelloPlan.earliestDefer(deferred, now) // отложенный «Привет» агентам без токенов тоже держит службу и будит телефон
        val r = job
        if (r == null && next == 0L && later == 0L) {
            Keep(false, false, 0L, 0L, false)
        } else if (r != null) {
            val hot = now - r.startedAt < HOT_AFTER_START_MS
            Keep(true, hot, if (hot) 0L else now + 60_000L, next, true)
        } else {
            val target = if (next == 0L) later else if (later == 0L) next else minOf(next, later)
            val lead = target - HOT_LEAD_MS
            if (now >= lead) Keep(true, true, 0L, next, false) else Keep(true, false, lead, next, false)
        }
    }

    // ---------- ход запуска ----------

    private fun checkNow(now: Long) {
        val c = ctx ?: return
        // токены агентов смотрим вне замка (у AgentRuns свой замок)
        val ids0 = synchronized(lock) { lastIds }
        val tok = HashMap<String, Long>()
        for (id in ids0) tok[id] = AgentRuns.tokensOutUntil(id, now)
        var active = false
        synchronized(lock) {
            if (lastCheck > now) { lastCheck = now; persistCheck() } // часы перевели назад
            val r0 = job
            if (r0 != null && now > r0.deadline) finishRun(r0, now, true, tok)
            if (job == null) {
                val due = AgentHelloPlan.latestDue(days, lastCheck, now, GRACE_MS)
                if (due > 0L) {
                    job = Run(due, now, now + RETRY_MS, emptySet())
                    notified = false
                    lastWait = emptyMap()
                    lastIds = emptyList()
                    persistRun()
                    if (deferred.isNotEmpty()) { deferred.clear(); persistDefer() } // новый «Привет» подхватывает всех сам
                }
                if (lastCheck < now) { lastCheck = now; persistCheck() }
            }
            active = job != null
        }
        if (active) advance(c, now) else processDeferred(c, now)
        rearm(c, force = false)
    }

    /**
     * Вкладки, через которые можно отправлять «Привет» сейчас, или null (причина уже обработана: служба, запасное уведомление).
     * [sinceMs] — с какого момента «Привет» ждёт отправки (для запасного уведомления).
     */
    private fun sendTabs(c: Context, now: Long, sinceMs: Long): ClaudeTabs? {
        var found: ClaudeTabs? = tabs ?: ClaudeRuntime.peek()
        if (found == null) {
            // Окна и вкладок нет. Создавать страницы безоконно можно, только когда процесс поднят службой или будильником (из виджета — нельзя).
            val allowed = AgentKeepAlive.serviceUp || now - alarmKickAt < HEADLESS_WINDOW_MS
            if (!allowed) {
                try { AgentKeepAlive.ensure(c) } catch (e: Exception) { } // служба (а при отказе системы — будильник «через секунду») поднимет процесс по-настоящему
                if (now - sinceMs > MISSED_AFTER_MS) showMissedNotification(c, false)
                return null
            }
            if (!ClaudeRuntime.canPerch(c)) {
                noOverlay = true
                showMissedNotification(c, true)
                return null
            }
            found = ClaudeRuntime.get(c)
        }
        noOverlay = false
        return found
    }

    private fun advance(c: Context, now: Long) {
        val r = synchronized(lock) { job } ?: return
        val t = sendTabs(c, now, r.startedAt) ?: return
        val ids = t.helloAgentIds()
        val done = HashSet<String>(r.done)
        for (id in ids) if (AgentHello.okAt(id) >= r.startedAt) done.add(id)
        if (ids.isNotEmpty() && ids.all { it in done }) {
            synchronized(lock) {
                lastIds = ids
                val cur = job
                if (cur != null) finishRun(Run(cur.slot, cur.startedAt, cur.deadline, done), now, false)
            }
            return
        }
        val skip = HashSet<String>(done)
        synchronized(lock) { for ((id, at) in tried) if (now - at < RETRY_TAB_MS) skip.add(id) }
        val pass = t.sendScheduledHello(skip)
        val tok = HashMap<String, Long>()
        for (id in pass.wait.keys) tok[id] = AgentRuns.tokensOutUntil(id, now)
        synchronized(lock) {
            for (id in pass.started) tried[id] = now
            lastIds = ids
            lastWait = pass.wait
            val cur = job
            if (cur != null) {
                // всем, кому можно, «Привет» ушёл, остальным мешают только токены: не ждём до конца срока — откладываем, уйдёт сам, когда токены появятся
                val rest = ids.filter { it !in done }
                if (pass.started.isEmpty() && rest.isNotEmpty() && rest.all { pass.wait[it] == WHY_NO_TOKENS }) {
                    finishRun(Run(cur.slot, cur.startedAt, cur.deadline, done), now, false, tok)
                } else {
                    job = Run(cur.slot, cur.startedAt, cur.deadline, done)
                    persistRun()
                }
            }
        }
    }

    /**
     * Отложенный «Привет» агентам, у которых не было токенов ([deferred]): пока идёт запуск по расписанию, им занимается он.
     * Иначе: ушёл сам (в том числе вручную) — запись снимается, а итог последнего запуска исправляется; токены ещё нет — ждём время снятия лимита;
     * подошло время — «Привет» уходит один раз (повторить не раньше чем через [DEFER_RETRY_MS]).
     */
    private fun processDeferred(c: Context, now: Long) {
        val snap = synchronized(lock) { LinkedHashMap(deferred) }
        if (snap.isEmpty()) return
        val tok = HashMap<String, Long>()
        for (id in snap.keys) tok[id] = AgentRuns.tokensOutUntil(id, now)
        val due = ArrayList<String>()
        var since = now
        synchronized(lock) {
            var changed = false
            val iter = deferred.entries.iterator()
            while (iter.hasNext()) {
                val e = iter.next()
                val id = e.key
                val d = e.value
                if (now - d.since >= AgentHelloPlan.DEFER_MAX_MS) { iter.remove(); changed = true; continue }
                if (AgentHello.okAt(id) >= d.since) { iter.remove(); markLate(id, d.slot); changed = true; continue } // «Привет» уже ушёл
                val tk = tok[id] ?: 0L
                if (tk > now) { // токенов всё ещё нет — ждём время снятия лимита
                    if (tk != d.notBefore) { e.setValue(AgentHelloPlan.Defer(d.slot, d.since, tk)); changed = true }
                    continue
                }
                if (now >= d.notBefore) {
                    due.add(id)
                    if (d.since < since) since = d.since
                    e.setValue(AgentHelloPlan.Defer(d.slot, d.since, now + DEFER_RETRY_MS)) // следующая попытка — не раньше
                    changed = true
                }
            }
            if (changed) persistDefer()
        }
        if (due.isEmpty()) return
        val t = sendTabs(c, now, since) ?: return
        val skip = HashSet<String>(t.helloAgentIds())
        skip.removeAll(due.toSet())
        t.sendScheduledHello(skip)
    }

    /** Под замком. Отложенный «Привет» ушёл: агент переезжает из «не отправлен» в «отправлен» в итоге запуска [slot]. */
    private fun markLate(id: String, slot: Long) {
        val rep = report ?: return
        if (rep.optLong("slot", 0L) != slot) return
        try {
            val bad = rep.optJSONArray("bad") ?: JSONArray()
            val nb = JSONArray()
            for (i in 0 until bad.length()) {
                val o = bad.optJSONObject(i)
                if (o != null && o.optString("id", "") != id) nb.put(o)
            }
            val ok = rep.optJSONArray("ok") ?: JSONArray()
            var has = false
            for (i in 0 until ok.length()) if (ok.optString(i, "") == id) has = true
            if (!has) ok.put(id)
            rep.put("bad", nb).put("ok", ok)
            persistReport()
        } catch (e: Exception) { }
    }

    /** Под замком. Запуск окончен: все получили «Привет» ([gaveUp] ложно) или время вышло ([gaveUp] истинно) — итог остаётся для страницы. */
    private fun finishRun(r: Run, now: Long, gaveUp: Boolean, tok: Map<String, Long> = emptyMap()) {
        val bad = JSONArray()
        for (id in lastIds) if (id !in r.done) {
            bad.put(JSONObject().put("id", id).put("why", lastWait[id] ?: AgentHello.lastError(id).ifEmpty { "не отправлен" }))
            // нет токенов: «Привет» не теряется, а откладывается — уйдёт сам, когда токены появятся
            val until = tok[id] ?: 0L
            if (lastWait[id] == WHY_NO_TOKENS || until > now) deferred[id] = AgentHelloPlan.Defer(r.slot, now, if (until > now) until else now + DEFER_RETRY_MS)
        }
        report = JSONObject()
            .put("slot", r.slot)
            .put("end", now)
            .put("ok", JSONArray(r.done.toList()))
            .put("bad", bad)
            .put("closed", gaveUp && lastIds.isEmpty())
        job = null
        tried.clear()
        lastWait = emptyMap()
        persistRun()
        persistReport()
        persistDefer()
    }

    // ---------- будильник ----------

    private fun alarmIntent(c: Context): PendingIntent {
        val i = Intent(c, AgentHelloAlarmReceiver::class.java).setAction(ACTION_DUE)
        return PendingIntent.getBroadcast(c, REQUEST_ALARM, i, Compat.pendingFlags())
    }

    /** Точный будильник: на ближайшее время расписания, а пока запуск идёт — на повтор через [ALARM_RETRY_MS]. Один на приложение, новый заменяет прежний. */
    fun rearm(c: Context, force: Boolean = true) {
        val now = System.currentTimeMillis()
        var clock = false // будильник на время расписания — «как у часов»; повтор и отложенный «Привет» — обычный
        val at: Long = synchronized(lock) {
            if (job != null) now + ALARM_RETRY_MS else {
                val n = AgentHelloPlan.nextDue(days, now)
                val d = AgentHelloPlan.earliestDefer(deferred, now)
                val t = if (n == 0L) d else if (d == 0L) n else minOf(n, d)
                clock = t != 0L && t == n
                t
            }
        }
        if (!force && at == armedAt) return // будильник уже стоит на это время
        armedAt = at
        try {
            val app = c.applicationContext
            val pending = alarmIntent(app)
            if (at <= 0L) {
                (app.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(pending)
                return
            }
            // время расписания — «как у часов» (Doze и его лимит не задерживают); короткий повтор во время запуска остаётся обычным, чтобы не мигал значок будильника
            if (clock) ReminderScheduler.setClockAlarm(app, pending, at) else ReminderScheduler.setAlarm(app, pending, at)
        } catch (e: Exception) {
            // будильник — одна из опор: остальные (служба, опрос, догон) работают и без него
        }
    }

    // ---------- напоминание «приложение закрыто» ----------

    private fun showMissedNotification(c: Context, needPermission: Boolean) {
        synchronized(lock) {
            if (notified) return
            notified = true
        }
        try {
            val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm.getNotificationChannel(CHANNEL) == null) {
                val ch = NotificationChannel(CHANNEL, "«Привет» агентам по расписанию", NotificationManager.IMPORTANCE_DEFAULT)
                ch.description = "Приложение было закрыто, когда подошло время «Привета» агентам"
                nm.createNotificationChannel(ch)
            }
            val open = Intent(c, MainActivity::class.java).apply { flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP }
            val pi = PendingIntent.getActivity(c, 6006, open, Compat.pendingFlags())
            val n = NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setContentTitle(if (needPermission) "«Привет» не отправлен: нужно разрешение" else "«Привет» агентам не отправлен")
                .setContentText(if (needPermission) "Нужно разрешение «Поверх других приложений»: без него «Привет» не уходит при закрытом приложении. Откройте приложение — «Привет» уйдёт сам." else "Подошло время, но приложение не смогло отправить «Привет» само. Откройте его — «Привет» уйдёт сам.")
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build()
            nm.notify(NOTIFICATION_ID, n)
        } catch (e: Exception) {
            // уведомление — только подсказка
        }
    }

    private fun cancelMissedNotification(c: Context) {
        try { (c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(NOTIFICATION_ID) } catch (e: Exception) { }
    }

    /** Для тестов проверок без Android-хранилища: сбросить состояние. */
    fun clearForTest() {
        synchronized(lock) {
            ctx = null
            tabs = null
            alarmKickAt = 0L
            noOverlay = false
            loaded = false
            days = AgentHelloPlan.empty()
            lastCheck = 0L
            job = null
            armedAt = 0L
            report = null
            deferred = LinkedHashMap()
            lastWait = emptyMap()
            lastIds = emptyList()
            tried.clear()
            notified = false
        }
    }
}

/** Приёмник точного будильника [AgentHelloSchedule]: подошло время «Привета» (или пора повторить). */
class AgentHelloAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != AgentHelloSchedule.ACTION_DUE) return
        AgentHelloSchedule.onAlarm(context.applicationContext)
    }
}
