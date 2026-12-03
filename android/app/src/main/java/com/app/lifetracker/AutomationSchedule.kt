package com.app.lifetracker
// Версия: 2.0 (03.12) — в расписание (будильник, догон пропущенного, «ближайшее действие») входят и собственные карточки с событием «по расписанию» ([AutomationCustom]); в состояние для страницы добавлен массив `custom`; [afterCustomChange]. Откат: AutomationSchedule.kt 1.1.
// Версия: 1.1 (03.12) — в состояние для страницы добавлено поле `tiles` (какие плитки уже показаны службе: AutomationTiles). Откат: AutomationSchedule.kt 1.0.
// Версия: 1.0 (02.12) — вкладка «Автоматизация» настроек: режим полёта и точка доступа по расписанию. Расписание (по правилам «включить в … / выключить в … в такие-то дни», см. [AutomationPlan]) хранится в SharedPreferences и переживает перезапуск процесса и перезагрузку; на ближайшее время стоит один точный будильник ([AutomationAlarmReceiver]); сам «нажим» на плитки шторки делает служба доступности [AutomationAccessibilityService] через [AutomationRunner]. Телефон был выключен или приложение убито в нужное время — при следующем запуске ([restore] из BootRestore) применяется последнее пропущенное действие, если с него прошло не больше 2 часов ([GRACE_MS]). Журнал последних действий (30 записей) показывается на вкладке; сбой «по расписанию» ещё и уведомлением. Откат: удалить файл и вызовы из NativeBridge.kt / BootRestore.kt, приёмник и службу из AndroidManifest.xml.

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject

object AutomationSchedule {
    const val ACTION_DUE = "com.app.lifetracker.automation.DUE"

    /** Пропущенное время (телефон был выключен, процесс убит) догоняется, если с него прошло не больше этого. */
    const val GRACE_MS = 2L * 60L * 60_000L

    const val SOURCE_SCHEDULE = "по расписанию"
    const val SOURCE_MANUAL = "вручную"

    private const val PREFS = "automation_schedule"
    private const val KEY_LAST = "last_check"
    private const val KEY_LOG = "log"
    private const val REQUEST_ALARM = 7431
    private const val NOTIFICATION_ID = 16
    private const val CHANNEL = "automation_fail"
    private const val LOG_MAX = 30

    private val lock = Any()
    @Volatile private var ctx: Context? = null
    private var loaded = false
    private val features = HashMap<String, AutomationPlan.Feature>()
    private var lastCheck = 0L
    private val log = ArrayList<JSONObject>()

    // ---------- хранение ----------

    fun ensureLoaded(c: Context) {
        val app = c.applicationContext
        synchronized(lock) {
            ctx = app
            if (loaded) return
            loaded = true
            try {
                val p = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                for (name in AutomationPlan.FEATURES) features[name] = AutomationPlan.decode(p.getString(name, ""))
                lastCheck = p.getLong(KEY_LAST, 0L)
                val raw = p.getString(KEY_LOG, "") ?: ""
                if (raw.isNotEmpty()) {
                    val arr = JSONArray(raw)
                    for (i in 0 until arr.length()) {
                        val o = arr.optJSONObject(i) ?: continue
                        log.add(o)
                    }
                }
            } catch (e: Exception) { }
        }
    }

    private fun persistFeatures() {
        val c = ctx ?: return
        try {
            val ed = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            for (name in AutomationPlan.FEATURES) ed.putString(name, AutomationPlan.encode(features[name] ?: AutomationPlan.emptyFeature()))
            ed.apply()
        } catch (e: Exception) { }
    }

    private fun persistCheck() {
        val c = ctx ?: return
        try { c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong(KEY_LAST, lastCheck).apply() } catch (e: Exception) { }
    }

    /** Под замком. */
    private fun persistLog() {
        val c = ctx ?: return
        try {
            val arr = JSONArray()
            for (o in log) arr.put(o)
            c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_LOG, arr.toString()).apply()
        } catch (e: Exception) { }
    }

    // ---------- состояние для страницы ----------

    /**
     * JSON для вкладки: по каждой функции `{enabled, rules:[{on, off, days}]}`; `next` — ближайшее действие; `log` — журнал (новые сверху);
     * `service` — включена ли служба доступности и запущена ли; `airplaneNow` — режим полёта сейчас; `sdk`.
     */
    fun stateJson(c: Context): String {
        ensureLoaded(c)
        val o = JSONObject()
        val custom = AutomationCustom.scheduleFeatures(c)
        synchronized(lock) {
            for (name in AutomationPlan.FEATURES) {
                val f = features[name] ?: AutomationPlan.emptyFeature()
                val rules = JSONArray()
                for (r in f.rules) rules.put(JSONObject().put("on", r.onMin).put("off", r.offMin).put("days", r.days))
                o.put(name, JSONObject().put("enabled", f.enabled).put("rules", rules))
            }
            val next = AutomationPlan.nextDue(features + custom, System.currentTimeMillis())
            if (next != null) o.put("next", JSONObject().put("at", next.at).put("feature", next.feature).put("on", next.turnOn))
            val arr = JSONArray()
            for (i in log.indices.reversed()) arr.put(log[i])
            o.put("log", arr)
        }
        o.put("service", JSONObject()
            .put("enabled", AutomationAccessibilityService.isEnabledInSettings(c))
            .put("connected", AutomationAccessibilityService.instance != null))
        val tiles = JSONObject()
        for (name in AutomationPlan.FEATURES) tiles.put(name, AutomationTiles.get(c, name) != null)
        o.put("tiles", tiles)
        o.put("custom", AutomationCustom.stateJson(c)) // собственные карточки («+»)
        o.put("sdk", Build.VERSION.SDK_INT)
        try { o.put("airplaneNow", Settings.Global.getInt(c.contentResolver, Settings.Global.AIRPLANE_MODE_ON, 0) != 0) } catch (e: Exception) { }
        return o.toString()
    }

    /**
     * Сохранить расписание от страницы: JSON `{airplane:{enabled, rules:[{on, off, days}]}, hotspot:{…}}` (функция, которой в JSON нет, не меняется).
     * false — формат не годится, ничего не менялось.
     */
    fun save(c: Context, json: String?): Boolean {
        if (json.isNullOrBlank()) return false
        val parsed = HashMap<String, Pair<Boolean, List<IntArray>>>()
        try {
            val root = JSONObject(json)
            for (name in AutomationPlan.FEATURES) {
                val fo = root.optJSONObject(name) ?: continue
                val enabled = fo.optBoolean("enabled", false)
                val arr = fo.optJSONArray("rules") ?: JSONArray()
                if (arr.length() > AutomationPlan.MAX_RULES) return false
                val list = ArrayList<IntArray>()
                for (i in 0 until arr.length()) {
                    val ro = arr.optJSONObject(i) ?: return false
                    val on = ro.optInt("on", -1)
                    val off = ro.optInt("off", -1)
                    val days = ro.optInt("days", 0) and AutomationPlan.ALL_DAYS
                    if (on < -1 || on > 1439 || off < -1 || off > 1439) return false
                    if (on < 0 && off < 0) return false
                    if (days == 0) return false
                    list.add(intArrayOf(on, off, days))
                }
                parsed[name] = Pair(enabled, list)
            }
        } catch (e: Exception) {
            return false
        }
        ensureLoaded(c)
        val now = System.currentTimeMillis()
        synchronized(lock) {
            for ((name, v) in parsed) {
                val old = features[name] ?: AutomationPlan.emptyFeature()
                features[name] = AutomationPlan.merge(old, v.first, v.second, now)
            }
            if (lastCheck == 0L || lastCheck > now) { lastCheck = now; persistCheck() }
            persistFeatures()
        }
        rearm(c)
        return true
    }

    // ---------- ход работы ----------

    /** Карточки изменились ([AutomationCustom.save]): «задним числом» ничего не догоняется, будильник пересчитывается. */
    fun afterCustomChange(c: Context) {
        ensureLoaded(c)
        val now = System.currentTimeMillis()
        synchronized(lock) {
            if (lastCheck == 0L || lastCheck > now) { lastCheck = now; persistCheck() }
        }
        rearm(c)
    }

    /** Сработал точный будильник. */
    fun onAlarm(c: Context) {
        ensureLoaded(c)
        runDue(c)
        rearm(c)
    }

    /** Перезагрузка, смена времени и часового пояса, обновление приложения ([BootRestore.run]): догнать пропущенное и поставить будильник заново. */
    fun restore(c: Context) {
        ensureLoaded(c)
        runDue(c)
        rearm(c)
    }

    private fun runDue(c: Context) {
        val now = System.currentTimeMillis()
        val due = ArrayList<AutomationPlan.Event>()
        val custom = AutomationCustom.scheduleFeatures(c)
        synchronized(lock) {
            if (lastCheck > now) lastCheck = now // часы перевели назад
            if (lastCheck == 0L) {
                lastCheck = now
            } else {
                for ((name, f) in features + custom) {
                    val e = AutomationPlan.latestDue(name, f, lastCheck, now, GRACE_MS)
                    if (e != null) due.add(e)
                }
                lastCheck = now
            }
            persistCheck()
        }
        for (e in due) AutomationRunner.request(c, e.feature, e.turnOn, SOURCE_SCHEDULE)
    }

    private fun alarmIntent(c: Context): PendingIntent {
        val i = Intent(c, AutomationAlarmReceiver::class.java).setAction(ACTION_DUE)
        return PendingIntent.getBroadcast(c, REQUEST_ALARM, i, Compat.pendingFlags())
    }

    /** Один точный будильник на ближайшее действие; расписание пустое — будильник снимается. */
    fun rearm(c: Context) {
        try {
            val app = c.applicationContext
            val custom = AutomationCustom.scheduleFeatures(app)
            val next = synchronized(lock) { AutomationPlan.nextDue(features + custom, System.currentTimeMillis()) }
            val pending = alarmIntent(app)
            if (next == null) {
                (app.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(pending)
                return
            }
            ReminderScheduler.setAlarm(app, pending, next.at) // точный, Doze не откладывает; без разрешения — неточный
        } catch (e: Exception) {
            // без будильника остаётся догон при следующем запуске
        }
    }

    // ---------- журнал ----------

    /** Итог одного действия (зовёт служба доступности). Сбой «по расписанию» показывается ещё и уведомлением. */
    fun report(c: Context, feature: String, turnOn: Boolean, ok: Boolean, text: String, source: String) {
        ensureLoaded(c)
        synchronized(lock) {
            log.add(JSONObject().put("t", System.currentTimeMillis()).put("f", feature).put("on", turnOn).put("ok", ok).put("text", text).put("src", source))
            while (log.size > LOG_MAX) log.removeAt(0)
            persistLog()
        }
        if (!ok && source == SOURCE_SCHEDULE) notifyFailure(c.applicationContext, feature, turnOn, text)
    }

    fun clearLog(c: Context) {
        ensureLoaded(c)
        synchronized(lock) {
            log.clear()
            persistLog()
        }
    }

    private fun title(c: Context, feature: String): String =
        if (AutomationCustom.isCustom(feature)) AutomationCustom.title(c, feature) else if (feature == AutomationPlan.AIRPLANE) "Режим полёта" else "Точка доступа"

    private fun notifyFailure(c: Context, feature: String, turnOn: Boolean, text: String) {
        try {
            val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm.getNotificationChannel(CHANNEL) == null) {
                val ch = NotificationChannel(CHANNEL, "Автоматизация: сбои", NotificationManager.IMPORTANCE_DEFAULT)
                ch.description = "Режим полёта, точка доступа или своя карточка не сработали по расписанию"
                nm.createNotificationChannel(ch)
            }
            val open = Intent(c, MainActivity::class.java).apply { flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP }
            val pi = PendingIntent.getActivity(c, 6007, open, Compat.pendingFlags())
            val n = NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setContentTitle(title(c, feature) + ": не удалось " + (if (AutomationCustom.isCustom(feature)) "выполнить" else if (turnOn) "включить" else "выключить"))
                .setContentText(text)
                .setStyle(NotificationCompat.BigTextStyle().bigText(text))
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build()
            nm.notify(NOTIFICATION_ID, n)
        } catch (e: Exception) {
            // уведомление — только подсказка, причина всё равно записана в журнал
        }
    }
}

/** Приёмник точного будильника [AutomationSchedule]: подошло время включить или выключить режим полёта / точку доступа. */
class AutomationAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != AutomationSchedule.ACTION_DUE) return
        AutomationSchedule.onAlarm(context.applicationContext)
    }
}
