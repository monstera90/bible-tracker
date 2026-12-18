package com.app.lifetracker
// Версия: 1.5 (18.12) — служба переднего плана живёт и тогда, когда агентам делать нечего, но на основном устройстве включено слежение за «ящиком запросов агенту» ([AgentInbox.active]): она держит живое соединение с базой ([AgentInboxStream]) и по своему страховочному будильнику (раз в минуту; в Doze — как позволит система) сама запускает опрос ящика ([AgentInbox.pollSoon]). Причина: «агент не начинает работать, пока не открою приложение» — без службы процесс засыпал/умирал, а будильник опроса раз в 2 минуты Doze и MIUI растягивали до 9+ минут или обрывали совсем. Процессор в таком режиме НЕ держится (блокировка берётся только на обработку события). В шторке — тихое уведомление «Слежу за задачами с другого устройства»; галочка «Это основное устройство» снята — служба сама останавливается. Откат: AgentKeepAlive.kt 1.4.
// Версия: 1.4 (09.12) — [ensure] перед решением «жить или нет» поднимает сохранённую очередь задач ([ClaudeQueue.preload]): в свежем процессе (приложение убито, сработал будильник) ждущие задачи были невидимы, служба не запускалась и задачи стояли, пока человек не откроет приложение. Откат: AgentKeepAlive.kt 1.3.
// Версия: 1.3 (01.12) — служба, пока она работает, создаёт вкладки Claude процесса ([ClaudeRuntime.get], WebView при этом не создаются): так «Привет» по расписанию и очередь ClaudeQueue работают без открытого приложения (ТЗ TASK_HEADLESS_AGENTS.md). Откат: AgentKeepAlive.kt 1.2.
// Версия: 1.2 (01.12) — «Привет» по расписанию ([AgentHelloSchedule]): [ensure] и служба подгружают расписание и дёргают [AgentHelloSchedule.tick] (раз в 5 с, пока горячо), подпись уведомления показывает ближайшее время «Привета». Откат: AgentKeepAlive.kt 1.1.
// Версия: 1.1 (30.11) — подпись уведомления, пока fix.zip ждут конца перерыва («Агенты не должны работать», AgentSchedule). Откат: AgentKeepAlive.kt 1.0.
// Версия: 1.0 (29.11) — работа агентов при свёрнутом приложении и заблокированном телефоне (ТЗ пользователя от 29.11). Служба переднего плана держит процесс (а с ним вкладки Claude, опросы страницы, очередь задач, автоскачивание fix.zip и автокоммит), пока у агентов есть дело; процессор не засыпает, пока ждём ответа Claude или действовать пора в ближайшие минуты; на моменты «через несколько часов» (снятие лимита токенов) ставится точный будильник. Откат: удалить файл, вызовы AgentKeepAlive из ClaudeTabs.kt, записи службы и приёмника из AndroidManifest.xml.

import android.app.Activity
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/**
 * Зачем это нужно. Агенты — это страницы claude.ai в WebView внутри процесса приложения, а всем управляют опросы на Handler
 * ([ClaudeTab], [ClaudeQueue]). Пока приложение свёрнуто и экран погашен, у процесса нет службы переднего плана: Android усыпляет
 * процессор (Handler не срабатывает), замораживает или убивает процесс — запуски в [AgentRuns] (они только в памяти) теряются,
 * «Далее», автопродление после токенов, автоскачивание fix.zip и автокоммит не происходят.
 *
 * Одних будильников для этого мало: будильник будит телефон, но не возвращает убитый процесс с его состоянием и не даёт
 * странице и сети работать дальше нескольких секунд. Поэтому три части:
 * 1) служба переднего плана [AgentKeepAliveService] — пока [AgentRuns.keepState] говорит «живи», процесс не умирает;
 * 2) частичная блокировка процессора — только пока «горячо» (идёт запуск или действовать пора в ближайшие минуты);
 * 3) точный будильник [AgentKeepAliveReceiver] — на момент, к которому надо проснуться (снятие лимита токенов; процессор до этого можно не держать),
 *    и страховочный, пока горячо.
 * Когда делать нечего, служба сама останавливается, блокировка отпускается, будильник снимается.
 */
object AgentKeepAlive {

    const val ACTION_TICK = "com.app.lifetracker.agentkeep.TICK"
    const val ACTION_STOP = "com.app.lifetracker.agentkeep.STOP"

    private const val REQUEST_ALARM = 7421
    private const val PREFS = "agent_keepalive"
    private const val KEY_ASKED_BATTERY = "asked_battery"

    /** Служба сейчас запущена (ставит сама служба). */
    @Volatile var serviceUp = false

    @Volatile private var attached = false

    /** Подключиться к изменениям запусков агентов. Звать один раз при создании [ClaudeTabs]. */
    fun attach(appContext: Context) {
        val app = appContext.applicationContext
        AgentRuns.onChange = { ensure(app) }
        if (!attached) {
            attached = true
            ensure(app)
        }
    }

    /**
     * Проверить, нужна ли служба, и запустить (или разбудить, чтобы остановилась). Дешёвый вызов: можно звать из любого потока и часто.
     * Из фона запуск службы может быть запрещён системой — тогда ставится будильник «через секунду»: приёмник точного будильника
     * запускать службу вправе.
     */
    fun ensure(ctx: Context, fromAlarm: Boolean = false) {
        val app = ctx.applicationContext
        try { ClaudeQueue.preload(app) } catch (e: Exception) { } // свежий процесс: ждущие в очереди задачи видны до создания вкладок
        try { AgentHelloSchedule.ensureLoaded(app) } catch (e: Exception) { } // свежий процесс (будильник, перезагрузка): расписание нужно знать до решения «жить или нет»
        val keep = try { AgentRuns.keepState() } catch (e: Exception) { return }
        val listening = try { AgentInbox.active(app) } catch (e: Exception) { false } // основное устройство ждёт запросы агентам со второго
        if (!keep.alive && !serviceUp && !listening) return
        if (!start(app)) {
            // из будильника запуск тоже не вышел — повтор не чаще раза в минуту, чтобы не крутить будильник впустую
            if (keep.alive || listening) schedule(app, System.currentTimeMillis() + if (fromAlarm) 60_000L else 1_500L)
        }
    }

    private fun start(app: Context): Boolean = try {
        val i = Intent(app, AgentKeepAliveService::class.java).setAction(ACTION_TICK)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !serviceUp) app.startForegroundService(i) else app.startService(i)
        true
    } catch (e: Exception) {
        false
    }

    // ---------- будильник ----------

    private fun alarmIntent(ctx: Context): PendingIntent {
        val i = Intent(ctx, AgentKeepAliveReceiver::class.java).setAction(ACTION_TICK)
        return PendingIntent.getBroadcast(ctx, REQUEST_ALARM, i, Compat.pendingFlags())
    }

    /** Поставить будильник на [at] (мс); 0 или раньше текущего момента — снять. Один будильник на приложение: новый заменяет прежний. */
    fun schedule(ctx: Context, at: Long) {
        val app = ctx.applicationContext
        try {
            val pending = alarmIntent(app)
            if (at <= 0L) {
                (app.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(pending)
                return
            }
            ReminderScheduler.setAlarm(app, pending, at) // точный, режим Doze не откладывает; без разрешения — неточный
        } catch (e: Exception) {
            // будильник — дополнение к службе: без него службу держит сама работа
        }
    }

    // ---------- экономия батареи ----------

    /** Приложение исключено из оптимизации батареи (иначе в режиме Doze процессор и сеть замирают, как бы ни держали их блокировки). */
    fun batteryExempt(ctx: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true
        return try {
            (ctx.getSystemService(Context.POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(ctx.packageName)
        } catch (e: Exception) {
            true
        }
    }

    /**
     * Один раз за установку (при первой отправке задачи агенту) показать системное окно «Не ограничивать работу в фоне».
     * Без него Android в режиме Doze (телефон лежит, экран погашен десятки минут) всё равно замораживает сеть и процессор.
     * Звать с главного потока, пока приложение на экране.
     */
    fun askBatteryExemptionOnce(activity: Activity) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return
        if (!NotifyStore.appForeground) return // из фона окно не откроется — попытку не тратим
        try {
            val p = activity.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            if (p.getBoolean(KEY_ASKED_BATTERY, false)) return
            if (batteryExempt(activity)) return
            p.edit().putBoolean(KEY_ASKED_BATTERY, true).apply()
            val i = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + activity.packageName))
            activity.startActivity(i)
        } catch (e: Exception) {
            // окна нет на этом устройстве: то же делается вручную (настройки приложения → батарея → «Нет ограничений»)
        }
    }
}

/** Приёмник будильника [AgentKeepAlive]: наступил момент, к которому нужно было проснуться, — разбудить службу. */
class AgentKeepAliveReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != AgentKeepAlive.ACTION_TICK) return
        try { AgentHelloSchedule.ensureLoaded(context.applicationContext); AgentHelloSchedule.tick() } catch (e: Exception) { }
        AgentKeepAlive.ensure(context.applicationContext, fromAlarm = true)
    }
}

/**
 * Служба переднего плана «агенты работают». Сама ничего с агентами не делает — только держит процесс, процессор и будильник
 * по [AgentRuns.keepState] и показывает, чего ждёт. Раз в [TICK_MS], пока горячо, перепроверяет состояние (и останавливается, когда дело сделано).
 */
class AgentKeepAliveService : Service() {

    companion object {
        const val CHANNEL = "agent_keepalive"
        const val NOTIFICATION_ID = 12
        private const val TICK_MS = 5_000L
        private const val WAKE_MS = 10L * 60_000L // блокировка берётся на столько и продлевается, пока горячо: зависшая служба процессор не удержит
        private const val HOT_ALARM_MS = 90_000L // страховочный будильник, пока горячо (если Handler не сработает)
        private const val LISTEN_ALARM_MS = 60_000L // слежение за ящиком запросов агенту: страховочный будильник (поток событий мог оборваться, процесс — перезапуститься)
        private const val ACCENT = 0xFF8F7FB8.toInt()
    }

    private val handler = Handler(Looper.getMainLooper())
    private var wake: PowerManager.WakeLock? = null
    private var wakeAt = 0L
    private var alarmAt = 0L
    private var lastText = ""
    private var foreground = false
    /** Включено слежение за ящиком запросов агенту ([AgentInbox.active]): служба нужна, даже когда агентам делать нечего. */
    private var listening = false

    private val tick = Runnable { step() }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        AgentKeepAlive.serviceUp = true
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        try { AgentHelloSchedule.ensureLoaded(applicationContext) } catch (e: Exception) { }
        listening = try { AgentInbox.active(applicationContext) } catch (e: Exception) { false }
        // после startForegroundService система требует перейти на передний план сразу
        enterForeground(AgentRuns.keepState())
        step()
        // слежение за ящиком включено — просим систему вернуть службу, если она её убьёт (иначе ей возвращаться незачем)
        return if (listening) START_STICKY else START_NOT_STICKY
    }

    override fun onDestroy() {
        AgentKeepAlive.serviceUp = false
        handler.removeCallbacks(tick)
        releaseWake()
        super.onDestroy()
    }

    /** Одна проверка: нужна ли ещё служба, процессор, будильник. */
    private fun step() {
        handler.removeCallbacks(tick)
        try { if (ClaudeRuntime.peek() == null) ClaudeRuntime.get(applicationContext) } catch (e: Exception) { } // без окна вкладки создаёт служба: к ним подключаются расписание «Привета» и очередь
        AgentHelloSchedule.tick() // подошло ли время «Привета» по расписанию (дёшево; сам ловит свои сбои)
        val now = System.currentTimeMillis()
        val keep = AgentRuns.keepState(now)
        listening = try { AgentInbox.active(applicationContext) } catch (e: Exception) { false }
        if (!keep.alive && !listening) {
            shutdown()
            return
        }
        if (listening) {
            // живое соединение с ящиком (звонок при новой записи) и страховочный опрос: служба запускается и по будильнику, и системой после убийства процесса
            try { AgentInboxStream.ensure(applicationContext) } catch (e: Throwable) { }
            try { AgentInbox.pollSoon(applicationContext) } catch (e: Throwable) { }
        } else {
            try { AgentInboxStream.stop() } catch (e: Throwable) { }
        }
        updateNotification(keep)
        if (keep.hot) {
            acquireWake(now)
            handler.postDelayed(tick, TICK_MS)
            // страховка: пока горячо, будильник «через полторы минуты» (обновляется, когда подходит срок)
            if (alarmAt == 0L || alarmAt - now < 30_000L) {
                alarmAt = now + HOT_ALARM_MS
                AgentKeepAlive.schedule(applicationContext, alarmAt)
            }
        } else {
            releaseWake()
            // холодно: ждём момента, к которому нужно проснуться (снятие лимита токенов); до него ни процессор, ни Handler не нужны.
            // При слежении за ящиком запросов будим службу ещё и раз в минуту — опросить ящик, если поток событий оборвался
            var wakeAt = keep.nextAt
            if (listening) {
                val check = now + LISTEN_ALARM_MS
                if (wakeAt == 0L || check < wakeAt) wakeAt = check
            }
            if (wakeAt != alarmAt) {
                alarmAt = wakeAt
                AgentKeepAlive.schedule(applicationContext, alarmAt)
            }
        }
    }

    private fun shutdown() {
        try { AgentInboxStream.stop() } catch (e: Throwable) { }
        releaseWake()
        if (alarmAt != 0L) {
            alarmAt = 0L
            AgentKeepAlive.schedule(applicationContext, 0L)
        }
        try {
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        } catch (e: Exception) {
            // уже снято
        }
        foreground = false
        stopSelf()
    }

    // ---------- процессор ----------

    private fun acquireWake(now: Long) {
        try {
            if (wake == null) {
                val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
                wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "lifetracker:agents").also { it.setReferenceCounted(false) }
            }
            if (wake?.isHeld != true || now - wakeAt > WAKE_MS / 3) { // продлеваем, не накапливая
                wake?.acquire(WAKE_MS)
                wakeAt = now
            }
        } catch (e: Exception) {
            // без блокировки процессор может заснуть: опросы пойдут по будильнику
        }
    }

    private fun releaseWake() {
        try {
            if (wake?.isHeld == true) wake?.release()
        } catch (e: Exception) {
            // уже отпущена
        }
        wakeAt = 0L
    }

    // ---------- уведомление ----------

    private fun enterForeground(keep: AgentRuns.Keep) {
        try {
            val n = buildNotification(keep)
            if (Build.VERSION.SDK_INT >= 34) {
                ServiceCompat.startForeground(this, NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
            } else {
                startForeground(NOTIFICATION_ID, n)
            }
            foreground = true
        } catch (e: Exception) {
            // запуск на переднем плане не разрешён или уведомления запрещены: служба остановится при первой же проверке, если делать нечего
        }
    }

    private fun updateNotification(keep: AgentRuns.Keep) {
        val text = textOf(keep)
        if (foreground && text == lastText) return
        if (!foreground) {
            enterForeground(keep)
            return
        }
        try {
            (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).notify(NOTIFICATION_ID, buildNotification(keep))
        } catch (e: Exception) {
            // уведомление — только подпись
        }
    }

    private fun textOf(keep: AgentRuns.Keep): String = when {
        keep.running > 0 -> "Агентов в работе: " + keep.running
        keep.restEnd > 0L && keep.waitAt == 0L -> "Агенты отдыхают — задачи в очереди уйдут в " + AgentRuns.clockOf(keep.restEnd)
        keep.waitAt > 0L && !keep.hot -> "Жду снятия лимита токенов — продолжу в " + AgentRuns.clockOf(keep.waitAt + AgentRuns.RENEW_AFTER_MS)
        keep.waitAt > 0L -> "Лимит токенов снят — продолжаю"
        keep.helloRun -> "Отправляю «Привет» агентам"
        keep.helloAt > 0L -> "«Привет» агентам — в " + AgentRuns.clockOf(keep.helloAt)
        listening -> "Слежу за задачами с другого устройства"
        else -> "Продолжаю задачу"
    }

    private fun ensureChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (nm.getNotificationChannel(CHANNEL) != null) return
        val ch = NotificationChannel(CHANNEL, "Агенты в фоне", NotificationManager.IMPORTANCE_LOW)
        ch.description = "Работа агентов Claude при свёрнутом приложении и заблокированном телефоне"
        ch.setShowBadge(false)
        ch.enableVibration(false)
        ch.setSound(null, null)
        nm.createNotificationChannel(ch)
    }

    private fun buildNotification(keep: AgentRuns.Keep): Notification {
        ensureChannel()
        val text = textOf(keep)
        lastText = text
        val open = Intent(this, MainActivity::class.java).apply { flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP }
        val openPending = PendingIntent.getActivity(this, 6005, open, Compat.pendingFlags())
        return NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setColor(ACCENT)
            .setContentTitle("Агенты Claude")
            .setContentText(text)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setContentIntent(openPending)
            .build()
    }
}
