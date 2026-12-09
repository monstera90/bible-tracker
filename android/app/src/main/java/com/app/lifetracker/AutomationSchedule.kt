package com.app.lifetracker
// Версия: 3.2 (09.12) — «службе нужно переключить разрешение»: если служба доступности включена, но работает неправильно (система её не запустила, она не видит окон или не принимает жесты — [markStuck] зовёт служба / [AutomationRunner]), приложение помнит это ([isStuck], поле `service.stuck` для страницы), при возврате в приложение показывает окно «Выключите и снова включите службу» ([promptIfRevoked]; не чаще раза в [STUCK_COOLDOWN_MS]), для событий и расписания — ещё уведомление; уведомление о сбое «по расписанию» при зависшей службе ведёт в настройки доступности. Признак снимается, когда служба заново соединяется ([AutomationAccessibilityService.onServiceConnected]) или успешно выполнила задание. Если служба включена, а через [BIND_CHECK_MS] после входа в приложение так и не соединилась — тоже считается зависшей. Откат: AutomationSchedule.kt 3.1.
// Версия: 3.1 (05.12) — будильник расписания ставится через [ReminderScheduler.setClockAlarm] (`setAlarmClock`): раньше `setExactAndAllowWhileIdle` в Doze опаздывал на 2–5 минут («будильник сработал на 148 с позже» в журнале), потому что лимит Doze на точные будильники общий для всего приложения. Откат: AutomationSchedule.kt 3.0.
// Версия: 3.0 (03.12) — повторный запрос службы доступности, если её отключили (отозвали разрешение): [markGranted] помнит, что служба хоть раз работала; [accessRevoked] — «работала, а теперь выключена»; [promptIfRevoked] при возврате в приложение (не чаще раза в [PROMPT_COOLDOWN_MS]) показывает окно «Открыть настройки доступности» (на Android 13+ ещё «Данные о приложении» для «Разрешить ограниченные настройки»), если есть включённые карточки; [onServiceUnbound] — то же уведомлением, когда службу выключили, а приложение закрыто; уведомление о сбое «по расписанию» при выключенной службе открывает настройки доступности; в состояние для страницы добавлено `service.revoked`. Откат: AutomationSchedule.kt 2.4.
// Версия: 2.4 (03.12) — общие цвета значков «включён» / «выключен» ([stateColor] / [setStateColor]): запоминаются один раз для всей вкладки (раньше — отдельно у каждого значка), в состояние для страницы добавлено поле `colors` {hasOn, hasOff}. Откат: AutomationSchedule.kt 2.3.
// Версия: 2.3 (03.12) — в состояние для страницы добавлено поле `pocket` (включён ли «режим в кармане»: [PocketMode]). Откат: AutomationSchedule.kt 2.2.
// Версия: 2.2 (03.12) — настройка вкладки «Блокировать действия пользователя на время выполнения действий» ([blockTouch] / [setBlockTouch], одна на всю вкладку, по умолчанию выключена); в состояние для страницы добавлено поле `blockTouch`. Откат: AutomationSchedule.kt 2.1.
// Версия: 2.1 (03.12) — встроенные «Режим полёта» и «Точка доступа» убраны: расписание только у собственных карточек ([AutomationCustom]); старые правила и плитки при первом запуске стираются; удалены `save`, `tiles`, `airplaneNow`. Откат: AutomationSchedule.kt 2.0.
// Версия: 2.0 (03.12) — в расписание (будильник, догон пропущенного, «ближайшее действие») входят и собственные карточки с событием «по расписанию» ([AutomationCustom]); в состояние для страницы добавлен массив `custom`; [afterCustomChange]. Откат: AutomationSchedule.kt 1.1.
// Версия: 1.1 (03.12) — в состояние для страницы добавлено поле `tiles` (какие плитки уже показаны службе: AutomationTiles). Откат: AutomationSchedule.kt 1.0.
// Версия: 1.0 (02.12) — вкладка «Автоматизация» настроек: режим полёта и точка доступа по расписанию. Расписание (по правилам «включить в … / выключить в … в такие-то дни», см. [AutomationPlan]) хранится в SharedPreferences и переживает перезапуск процесса и перезагрузку; на ближайшее время стоит один точный будильник ([AutomationAlarmReceiver]); сам «нажим» на плитки шторки делает служба доступности [AutomationAccessibilityService] через [AutomationRunner]. Телефон был выключен или приложение убито в нужное время — при следующем запуске ([restore] из BootRestore) применяется последнее пропущенное действие, если с него прошло не больше 2 часов ([GRACE_MS]). Журнал последних действий (30 записей) показывается на вкладке; сбой «по расписанию» ещё и уведомлением. Откат: удалить файл и вызовы из NativeBridge.kt / BootRestore.kt, приёмник и службу из AndroidManifest.xml.

import android.app.Activity
import android.app.AlarmManager
import android.app.AlertDialog
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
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
    private const val KEY_BLOCK_TOUCH = "block_touch"
    private const val KEY_COLOR_ON = "color_on"
    private const val KEY_COLOR_OFF = "color_off"
    private const val KEY_GRANTED = "svc_granted"
    private const val KEY_PROMPT_AT = "svc_prompt_at"
    private const val KEY_STUCK = "svc_stuck"
    private const val KEY_STUCK_PROMPT_AT = "svc_stuck_prompt_at"
    private const val NOTIFICATION_STUCK_ID = 18
    private const val REQUEST_STUCK = 6011
    private const val REQUEST_ALARM = 7431
    private const val NOTIFICATION_ID = 16
    private const val NOTIFICATION_LOST_ID = 17
    private const val REQUEST_LOST = 6010
    private const val CHANNEL = "automation_fail"
    private const val LOG_MAX = 30

    /** Окно «служба отключена» при возврате в приложение — не чаще этого. */
    const val PROMPT_COOLDOWN_MS = 6L * 60L * 60_000L
    /** После выключения службы дать системе записать настройку, прежде чем проверять и напоминать. */
    private const val UNBOUND_CHECK_MS = 1_500L
    /** Окно «переключите разрешение» при возврате в приложение — не чаще этого (пока служба не заработала). */
    const val STUCK_COOLDOWN_MS = 30L * 60_000L
    /** Служба включена в настройках, а система её так и не соединила: ждать после входа в приложение, прежде чем считать её зависшей. */
    private const val BIND_CHECK_MS = 6_000L

    private val lock = Any()
    @Volatile private var ctx: Context? = null
    private var loaded = false
    private val features = HashMap<String, AutomationPlan.Feature>()
    private var lastCheck = 0L
    private val log = ArrayList<JSONObject>()
    private val mainHandler by lazy { Handler(Looper.getMainLooper()) }
    @Volatile private var promptDialog: AlertDialog? = null

    // ---------- хранение ----------

    fun ensureLoaded(c: Context) {
        val app = c.applicationContext
        synchronized(lock) {
            ctx = app
            if (loaded) return
            loaded = true
            try {
                val p = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                // встроенные «Режим полёта» и «Точка доступа» убраны (с 2.1): их старые правила и запомненные плитки стираются, чтобы ничего не срабатывало втихую
                if (p.contains(AutomationPlan.AIRPLANE) || p.contains(AutomationPlan.HOTSPOT)) {
                    p.edit().remove(AutomationPlan.AIRPLANE).remove(AutomationPlan.HOTSPOT).apply()
                }
                for (name in AutomationPlan.FEATURES) AutomationTiles.clear(app, name)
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
            val next = AutomationPlan.nextDue(features + custom, System.currentTimeMillis())
            if (next != null) o.put("next", JSONObject().put("at", next.at).put("feature", next.feature).put("on", next.turnOn))
            val arr = JSONArray()
            for (i in log.indices.reversed()) arr.put(log[i])
            o.put("log", arr)
        }
        o.put("service", JSONObject()
            .put("enabled", AutomationAccessibilityService.isEnabledInSettings(c))
            .put("connected", AutomationAccessibilityService.instance != null)
            .put("revoked", accessRevoked(c))
            .put("stuck", isStuck(c)))
        o.put("custom", AutomationCustom.stateJson(c)) // собственные карточки («+»)
        o.put("blockTouch", blockTouch(c))
        o.put("colors", JSONObject().put("hasOn", stateColor(c, true) != AutomationTiles.NO_COLOR).put("hasOff", stateColor(c, false) != AutomationTiles.NO_COLOR))
        o.put("pocket", PocketMode.stateJson(c))
        o.put("sdk", Build.VERSION.SDK_INT)
        return o.toString()
    }

    // ---------- общие цвета значков шторки ----------

    /** Запомненный цвет значка шторки: [on] — во включённом состоянии, иначе в выключенном. [AutomationTiles.NO_COLOR] — не запомнен. Один на всю вкладку: значки в шторке одного цвета. */
    fun stateColor(c: Context, on: Boolean): Int =
        try { c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(if (on) KEY_COLOR_ON else KEY_COLOR_OFF, AutomationTiles.NO_COLOR) } catch (e: Exception) { AutomationTiles.NO_COLOR }

    fun setStateColor(c: Context, on: Boolean, color: Int) {
        try { c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt(if (on) KEY_COLOR_ON else KEY_COLOR_OFF, color).apply() } catch (e: Exception) { }
    }

    // ---------- блокировка касаний на время выполнения ----------

    /** Блокировать ли касания пользователя, пока служба выполняет действия (одна галочка на всю вкладку). */
    fun blockTouch(c: Context): Boolean =
        try { c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_BLOCK_TOUCH, false) } catch (e: Exception) { false }

    fun setBlockTouch(c: Context, on: Boolean) {
        try { c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_BLOCK_TOUCH, on).apply() } catch (e: Exception) { }
    }

    // ---------- служба доступности: отозвали — просим включить снова ----------

    private fun prefs(c: Context) = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** Служба хоть раз была включена (или соединена): с этого момента её выключение — «отзыв», а не «ещё не включали». Зовёт служба при соединении. */
    fun markGranted(c: Context) {
        try { prefs(c).edit().putBoolean(KEY_GRANTED, true).apply() } catch (e: Exception) { }
    }

    /** true — служба раньше работала, а в настройках доступности её теперь нет (выключили сами, система, обновление приложения или «ограниченные настройки»). */
    fun accessRevoked(c: Context): Boolean {
        return try {
            if (AutomationAccessibilityService.isEnabledInSettings(c)) {
                markGranted(c)
                false
            } else {
                prefs(c).getBoolean(KEY_GRANTED, false)
            }
        } catch (e: Exception) { false }
    }

    // ---------- служба включена, но работает неправильно: просим переключить разрешение ----------

    /** true — служба включена в настройках, но недавно работала неправильно: помогает только «выключить и снова включить». */
    fun isStuck(c: Context): Boolean =
        try { prefs(c).getBoolean(KEY_STUCK, false) && AutomationAccessibilityService.isEnabledInSettings(c) } catch (e: Exception) { false }

    /** Служба заработала заново (соединилась или выполнила задание): запрос переключить разрешение больше не нужен. */
    fun clearStuck(c: Context) {
        try {
            val app = c.applicationContext
            if (prefs(app).getBoolean(KEY_STUCK, false)) prefs(app).edit().putBoolean(KEY_STUCK, false).apply()
            (app.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(NOTIFICATION_STUCK_ID)
        } catch (e: Exception) { }
    }

    /**
     * Служба включена, но работает неправильно ([why] — причина для журнала): запомнить и, если [notify], напомнить уведомлением.
     * Включённых карточек нет — тревожить незачем. Не бросает исключений.
     */
    fun markStuck(c: Context, why: String, notify: Boolean) {
        try {
            val app = c.applicationContext
            ensureLoaded(app)
            if (!AutomationCustom.hasEnabled(app)) return
            prefs(app).edit().putBoolean(KEY_STUCK, true).apply()
            if (notify) notifyStuck(app, why)
        } catch (e: Exception) { }
    }

    private fun notifyStuck(c: Context, why: String) {
        try {
            val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            ensureChannel(nm)
            val pi = PendingIntent.getActivity(c, REQUEST_STUCK, accessSettingsIntent(), Compat.pendingFlags())
            val text = "Служба «LifeTracker: автоматизация» включена, но работает неправильно (" + why + "). Нажмите, откройте настройки доступности, выключите её и включите снова."
            val n = NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setContentTitle("Переключите разрешение службы доступности")
                .setContentText(text)
                .setStyle(NotificationCompat.BigTextStyle().bigText(text))
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build()
            nm.notify(NOTIFICATION_STUCK_ID, n)
        } catch (e: Exception) {
            // уведомление — только подсказка
        }
    }

    /** Вошли в приложение: служба включена, но так и не соединилась с системой — считаем её зависшей и просим переключить разрешение. */
    private fun checkBindLater(a: Activity) {
        val app = a.applicationContext
        mainHandler.postDelayed({
            try {
                if (AutomationAccessibilityService.instance != null) return@postDelayed
                if (!AutomationAccessibilityService.isEnabledInSettings(app) || !AutomationCustom.hasEnabled(app)) return@postDelayed
                markStuck(app, "система не запустила службу", false)
                if (!a.isFinishing && !a.isDestroyed) promptIfStuck(a)
            } catch (e: Exception) { }
        }, BIND_CHECK_MS)
    }

    /** Окно «выключите и снова включите службу», если она включена, но зависла. Не чаще раза в [STUCK_COOLDOWN_MS]. */
    fun promptIfStuck(a: Activity) {
        try {
            if (a.isFinishing || a.isDestroyed) return
            val app = a.applicationContext
            if (!isStuck(app) || !AutomationCustom.hasEnabled(app)) return
            if (promptDialog?.isShowing == true) return
            val p = prefs(app)
            val now = System.currentTimeMillis()
            val last = p.getLong(KEY_STUCK_PROMPT_AT, 0L)
            if (last > 0L && last <= now && now - last < STUCK_COOLDOWN_MS) return
            p.edit().putLong(KEY_STUCK_PROMPT_AT, now).apply()
            // вместо окна с пояснением сразу открываем системную страницу самой службы: там переключатель, который надо выключить и включить
            openServiceDetails(a)
        } catch (e: Exception) {
            // окно — только подсказка: то же самое видно на вкладке «Автоматизация»
        }
    }

    /** Системная страница именно службы «LifeTracker: автоматизация» (переключатель и «О приложении»); если такой страницы нет — общий список доступности. */
    private fun openServiceDetails(a: Activity) {
        try {
            val cn = android.content.ComponentName(a, AutomationAccessibilityService::class.java)
            a.startActivity(
                Intent("android.settings.ACCESSIBILITY_DETAILS_SETTINGS")
                    .putExtra(Intent.EXTRA_COMPONENT_NAME, cn.flattenToString())
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            )
        } catch (e: Exception) {
            try { a.startActivity(accessSettingsIntent()) } catch (e2: Exception) { }
        }
    }

    private fun accessSettingsIntent(): Intent =
        Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    private fun appInfoIntent(c: Context): Intent =
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + c.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    /**
     * Вернулись в приложение: если служба была включена, а теперь выключена и есть включённые карточки — спросить, открыть ли настройки доступности.
     * Включить службу из приложения нельзя (это может сделать только человек в системных настройках), поэтому окно ведёт прямо туда.
     * Не чаще раза в [PROMPT_COOLDOWN_MS]; «Позже» ничего не меняет. Не бросает исключений.
     */
    fun promptIfRevoked(a: Activity) {
        try {
            if (a.isFinishing || a.isDestroyed) return
            val app = a.applicationContext
            ensureLoaded(app)
            if (AutomationAccessibilityService.isEnabledInSettings(app)) {
                // включена: если уже известно, что работает неправильно, — окно сразу; если ещё не соединилась — проверить чуть позже
                if (isStuck(app)) promptIfStuck(a) else if (AutomationAccessibilityService.instance == null) checkBindLater(a)
                return
            }
            if (!accessRevoked(app) || !AutomationCustom.hasEnabled(app)) return
            if (promptDialog?.isShowing == true) return
            val p = prefs(app)
            val now = System.currentTimeMillis()
            val last = p.getLong(KEY_PROMPT_AT, 0L)
            if (last > 0L && last <= now && now - last < PROMPT_COOLDOWN_MS) return
            p.edit().putLong(KEY_PROMPT_AT, now).apply()
            val b = AlertDialog.Builder(a)
                .setTitle("Служба доступности отключена")
                .setMessage("«LifeTracker: автоматизация» была включена, а теперь выключена, поэтому ваши карточки автоматизации ничего не нажмут. Включите её снова в настройках доступности.")
                .setPositiveButton("Открыть настройки") { _, _ -> try { a.startActivity(accessSettingsIntent()) } catch (e: Exception) { } }
                .setNegativeButton("Позже", null)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                b.setNeutralButton("Данные о приложении") { _, _ -> try { a.startActivity(appInfoIntent(app)) } catch (e: Exception) { } }
            }
            promptDialog = b.show()
        } catch (e: Exception) {
            // окно — только подсказка: то же самое видно на вкладке «Автоматизация»
        }
    }

    /** Система отсоединила службу (её выключили, пока приложение закрыто или свёрнуто): если была нужна — напомнить уведомлением. */
    fun onServiceUnbound(c: Context) {
        val app = c.applicationContext
        mainHandler.postDelayed({
            try {
                ensureLoaded(app)
                if (accessRevoked(app) && AutomationCustom.hasEnabled(app)) notifyAccessLost(app)
            } catch (e: Exception) { }
        }, UNBOUND_CHECK_MS)
    }

    private fun notifyAccessLost(c: Context) {
        try {
            val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            ensureChannel(nm)
            val pi = PendingIntent.getActivity(c, REQUEST_LOST, accessSettingsIntent(), Compat.pendingFlags())
            val text = "Автоматизация не сработает, пока служба выключена. Нажмите, чтобы открыть настройки доступности и включить «LifeTracker: автоматизация»."
            val n = NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setContentTitle("Служба доступности отключена")
                .setContentText(text)
                .setStyle(NotificationCompat.BigTextStyle().bigText(text))
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build()
            nm.notify(NOTIFICATION_LOST_ID, n)
        } catch (e: Exception) {
            // уведомление — только подсказка
        }
    }

    /** Служба снова включена: убрать устаревшее уведомление. */
    fun clearAccessLost(c: Context) {
        try { (c.applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(NOTIFICATION_LOST_ID) } catch (e: Exception) { }
    }

    private fun ensureChannel(nm: NotificationManager) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm.getNotificationChannel(CHANNEL) == null) {
            val ch = NotificationChannel(CHANNEL, "Автоматизация: сбои", NotificationManager.IMPORTANCE_DEFAULT)
            ch.description = "Режим полёта, точка доступа или своя карточка не сработали по расписанию; служба доступности отключена"
            nm.createNotificationChannel(ch)
        }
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
        for (e in due) AutomationRunner.request(c, e.feature, e.turnOn, SOURCE_SCHEDULE, e.at)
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
            ReminderScheduler.setClockAlarm(app, pending, next.at) // как у часов: Doze и его лимит не задерживают
        } catch (e: Exception) {
            // без будильника остаётся догон при следующем запуске
        }
    }

    // ---------- журнал ----------

    /** Итог одного действия (зовёт служба доступности). Сбой «по расписанию» показывается ещё и уведомлением. */
    fun report(c: Context, feature: String, turnOn: Boolean, ok: Boolean, text: String, source: String, at: Long = 0L) {
        ensureLoaded(c)
        synchronized(lock) {
            log.add(JSONObject().put("t", if (at > 0L && source == SOURCE_SCHEDULE) at else System.currentTimeMillis()).put("f", feature).put("on", turnOn).put("ok", ok).put("text", text).put("src", source))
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
        if (AutomationCustom.isCustom(feature)) AutomationCustom.title(c, feature) else feature

    private fun notifyFailure(c: Context, feature: String, turnOn: Boolean, text: String) {
        try {
            val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            ensureChannel(nm)
            // служба выключена (отозвана) — нажатие на уведомление ведёт сразу в настройки доступности, чтобы включить её снова
            val svcOff = !AutomationAccessibilityService.isEnabledInSettings(c) || isStuck(c)
            val open = if (svcOff) accessSettingsIntent() else Intent(c, MainActivity::class.java).apply { flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP }
            val pi = if (svcOff) PendingIntent.getActivity(c, REQUEST_LOST, open, Compat.pendingFlags()) else PendingIntent.getActivity(c, 6007, open, Compat.pendingFlags())
            val full = if (svcOff) text + (if (isStuck(c)) ". Нажмите, откройте настройки доступности, выключите службу и включите снова." else ". Нажмите, чтобы открыть настройки доступности.") else text
            val n = NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setContentTitle(title(c, feature) + ": не удалось " + (if (AutomationCustom.isCustom(feature)) "выполнить" else if (turnOn) "включить" else "выключить"))
                .setContentText(full)
                .setStyle(NotificationCompat.BigTextStyle().bigText(full))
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
