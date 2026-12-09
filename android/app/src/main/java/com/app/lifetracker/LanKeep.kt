package com.app.lifetracker
// Версия: 1.1 (09.12) — приложение вылетало («произошёл сбой») при перезапуске после установки обновления веб-части (кнопка «Перезагрузить приложение для установки обновлений» → recreate()) и при быстром «свернул — вернулся». Причина: onStop старого окна запускал службу дежурства ([ensure] → startForegroundService), а onStart нового окна тут же вызывал [stopAll] → stopService: служба успевала создаться, но не успевала перейти на передний план, и система убивала процесс (ForegroundServiceDidNotStartInTimeException / «did not then call Service.startForeground()»). Теперь: (1) служба сразу в onCreate переходит на передний план; (2) [stopAll] не зовёт stopService, пока запуск «свежий» ([START_SAFE_MS]) — служба сама закрывается в step(), увидев, что приложение на экране; (3) вызовы служб обёрнуты так, что сбой запуска не роняет процесс. Откат: LanKeep.kt 1.0.
// Версия: 1.0 (08.12) — синхронизация по Wi-Fi / точке доступа при заблокированном экране и свёрнутом приложении («дежурный режим»).
//
// Зачем. Раньше обмен по Wi-Fi ([LanSync]) работал только пока приложение на экране: при сворачивании страница останавливала приём, а WebView
// засыпал и ответить на запрос другого устройства не мог. Телефон в кармане или планшет на столе с погашенным экраном для соседних устройств
// «не существовали» — данные сходились, только когда на обоих открыто приложение.
//
// Как устроено (и почему это почти не тратит батарею). Страница решает, ЧТО обменивать; оболочка решает, КОГДА устройство бодрствует.
//  1) «Разбудить по запросу». Серверный сокет [LanSync] стоит открытым и в фоне (спящий сокет ничего не стоит). Как только другое устройство
//     аккаунта достучалось до нас (рукопожатие прошло — чужой и неверный код отсеиваются раньше), [touch] будит страницу на [HOLD_MS]
//     ([MainActivity.wakePageForLan]) и берёт короткую блокировку процессора — обмен проходит и страница снова засыпает.
//  2) «Окна сверки» — когда устройство спит и к нему никто не стучится. Раз в период (по часам, поэтому у всех устройств одни и те же моменты:
//     2 минуты, если недавно что-то обменивалось; 10 минут обычно; 30 минут при экономии заряда или заряде ниже 20 %) устройство просыпается
//     на ~45 секунд: блокировка процессора и Wi-Fi, страница бодрствует, маячки и пробные подключения к известным адресам ([LanSync.nudge]).
//     Окно закрывается раньше, как только со всеми найденными устройствами сверились (страница зовёт `lanWindowDone`).
//     Будильник — [ReminderScheduler.setAlarm] (точный, Doze не откладывает; в Doze система пропускает такие не чаще раза в ~9 минут).
//  3) «На зарядке — постоянно». Пока телефон на зарядке, окно открыто всё время: планшет на столе у зарядки сходится почти мгновенно.
//  4) Экономия. Ниже [LanKeepLogic.MIN_BATTERY_PCT] % заряда (не на зарядке) дежурство приостанавливается; блокировка multicast
//     ([LanSync.setRadioActive]) держится только в окнах — иначе экран выключен, а телефон просыпается от чужих широковещательных пакетов.
// Служба переднего плана нужна, чтобы система не убивала процесс между окнами (иначе пропадают и сокет, и страница); её уведомление —
// самого низкого приоритета (без звука и значка в строке состояния). Служба работает только пока приложение свёрнуто и страница просит
// дежурства ([wanted]): включённый на аккаунте обмен по Wi-Fi И галочка «Продолжать при заблокированном экране» на этом устройстве.
// Приложение на экране — службы нет вовсе.
//
// Ограничения (честно). Закрытое приложение (смахнули из «недавних», перезагрузка телефона) само не поднимется — его надо открыть один раз;
// окно приложения, убитое системой при нехватке памяти, служба при погашенном экране поднимает сама, если выдано «Поверх других приложений»
// (как у отправки задач по часам). На некоторых телефонах (Xiaomi и др.) нужно ещё разрешить «Не ограничивать работу в фоне».
//
// Откат: удалить файл, вызовы LanKeep из MainActivity.kt / LanSync.kt / NativeBridge.kt, службу и приёмник из AndroidManifest.xml.

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.BatteryManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import org.json.JSONObject

/** Правила без Android — проверяются JVM-тестами ([LanSyncTest]). */
object LanKeepLogic {
    const val PERIOD_HOT_MS = 2L * 60_000L
    const val PERIOD_NORMAL_MS = 10L * 60_000L
    const val PERIOD_SAVER_MS = 30L * 60_000L
    /** Окно открывается за столько до границы периода (запас на расхождение часов устройств)… */
    const val BEFORE_MS = 10_000L
    /** …и держится столько после неё. */
    const val AFTER_MS = 35_000L
    /** Столько после последнего обмена период короткий. */
    const val HOT_FOR_MS = 20L * 60_000L
    const val MIN_BATTERY_PCT = 10

    /** Период окон: экономия заряда или заряд ниже 20 % — редко; недавно был обмен — часто; иначе обычный. Периоды вложены друг в друга (2 | 10 | 30 минут). */
    fun periodFor(batteryPct: Int, saver: Boolean, hot: Boolean): Long = when {
        saver || (batteryPct in 0..19) -> PERIOD_SAVER_MS
        hot -> PERIOD_HOT_MS
        else -> PERIOD_NORMAL_MS
    }

    /** Дежурство разрешено: на зарядке — всегда; от батареи — пока заряд не ниже [MIN_BATTERY_PCT] % (заряд неизвестен — разрешено). */
    fun standbyAllowed(charging: Boolean, batteryPct: Int): Boolean = charging || batteryPct < 0 || batteryPct >= MIN_BATTERY_PCT

    /** Граница периода (кратна периоду по часам — одна на все устройства), к которой относится окно, содержащее [now]; null — сейчас вне окна. */
    fun windowBoundary(now: Long, periodMs: Long): Long? {
        if (periodMs <= 0L || now < 0L) return null
        val rest = now % periodMs
        if (rest < AFTER_MS) return now - rest
        if (rest >= periodMs - BEFORE_MS) return now - rest + periodMs
        return null
    }

    fun windowEnd(boundary: Long): Long = boundary + AFTER_MS

    /** Начало ближайшего окна строго после [now]. */
    fun nextWindowStart(now: Long, periodMs: Long): Long {
        val p = if (periodMs > 0L) periodMs else PERIOD_NORMAL_MS
        var start = (now / p + 1) * p - BEFORE_MS
        if (start <= now) start += p
        return start
    }
}

object LanKeep {
    const val ACTION_START = "com.app.lifetracker.lankeep.START"
    const val ACTION_WINDOW = "com.app.lifetracker.lankeep.WINDOW"
    /** Сколько страница бодрствует после одного касания ([touch]) — хватает на обмен каналами и докачку файла. */
    const val HOLD_MS = 60_000L

    private const val REQUEST_ALARM = 7461
    private const val RELAUNCH_EVERY_MS = 5L * 60_000L
    /** Столько после запуска службы её нельзя останавливать извне: она ещё может не успеть вызвать startForeground (иначе система убьёт процесс). */
    private const val START_SAFE_MS = 15_000L

    /** Страница просит дежурства (галочки включены). */
    @Volatile var wanted = false
        private set
    /** Приложение на экране (между onStart и onStop). */
    @Volatile var foreground = true
        private set
    @Volatile var serviceUp = false
    /** Страница удерживается бодрствующей в фоне ([MainActivity.wakePageForLan]): onStop WebView не паузит. */
    @Volatile var holding = false
        private set
    @Volatile var holdUntil = 0L
    @Volatile var lastActivityAt = 0L
    /** Граница окна, открытого сейчас ([LanKeepService]); 0 — окна нет или идёт зарядка. */
    @Volatile var currentBoundary = 0L
    /** Граница, окно которой закрыто досрочно (со всеми уже сверились). */
    @Volatile var closedBoundary = 0L
    @Volatile private var lastRelaunchAt = 0L
    @Volatile private var lastStartAt = 0L
    private var pulse: PowerManager.WakeLock? = null

    class Power(val charging: Boolean, val pct: Int, val saver: Boolean)

    fun power(ctx: Context): Power {
        var charging = false
        var pct = -1
        var saver = false
        try {
            val i = ctx.applicationContext.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            if (i != null) {
                charging = i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0
                val level = i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
                val scale = i.getIntExtra(BatteryManager.EXTRA_SCALE, -1)
                if (level >= 0 && scale > 0) pct = level * 100 / scale
            }
        } catch (e: Exception) {
            // заряд неизвестен — считается нормальным
        }
        try {
            saver = (ctx.applicationContext.getSystemService(Context.POWER_SERVICE) as PowerManager).isPowerSaveMode
        } catch (e: Exception) {
            // нет сведений об экономии заряда
        }
        return Power(charging, pct, saver)
    }

    // ---------- что говорит страница и оболочка ----------

    /** Страница: нужно ли держать приём по Wi-Fi при погашенном экране. */
    fun setWanted(ctx: Context, on: Boolean) {
        val app = ctx.applicationContext
        if (wanted == on) {
            if (on && !foreground && !serviceUp) ensure(app)
            return
        }
        wanted = on
        if (on) ensure(app) else stopAll(app)
    }

    /** [MainActivity.onStop]: окно скрыто — если страница просит, включается дежурство. */
    fun onAppHidden(ctx: Context) {
        foreground = false
        ensure(ctx.applicationContext)
    }

    /** [MainActivity.onStart]: приложение на экране — служба не нужна, всё делает сама страница. */
    fun onAppVisible(ctx: Context) {
        foreground = true
        stopAll(ctx.applicationContext)
    }

    /** [MainActivity.onDestroy]: страницы больше нет — будить нечего (страница при следующем запуске скажет сама). */
    fun onActivityDestroyed(ctx: Context) {
        if (!wanted) return
        // процесс держит служба, окно поднимет [holdPage] при следующем окне (если выдано «Поверх других приложений»)
        holding = false
    }

    private fun stopAll(app: Context) {
        // Службу, запущенную только что (свернули и сразу вернулись; recreate() после обновления), останавливать нельзя: она ещё не перешла на
        // передний план, и система роняет приложение. Она сама закроется в step(): приложение на экране ([foreground]) или дежурство не нужно ([wanted]).
        val fresh = System.currentTimeMillis() - lastStartAt < START_SAFE_MS
        if (!fresh) {
            try { app.stopService(Intent(app, LanKeepService::class.java)) } catch (e: Exception) { }
        } else if (serviceUp) {
            try { app.startService(Intent(app, LanKeepService::class.java).setAction(ACTION_START)) } catch (e: Exception) { } // толчок: step() увидит, что пора закрываться
        }
        schedule(app, 0L)
        currentBoundary = 0L
        closedBoundary = 0L
        try { LanSync.setRadioActive(true) } catch (e: Exception) { } // на экране приём слушает как обычно
    }

    // ---------- запуск службы ----------

    fun ensure(app: Context, fromAlarm: Boolean = false) {
        if (!wanted || foreground) return
        if (!startService(app)) schedule(app, System.currentTimeMillis() + if (fromAlarm) 60_000L else 1_500L)
    }

    private fun startService(app: Context): Boolean = try {
        val i = Intent(app, LanKeepService::class.java).setAction(ACTION_START)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !serviceUp) app.startForegroundService(i) else app.startService(i)
        lastStartAt = System.currentTimeMillis()
        true
    } catch (e: Exception) {
        false
    }

    private fun alarmIntent(ctx: Context): PendingIntent {
        val i = Intent(ctx, LanKeepReceiver::class.java).setAction(ACTION_WINDOW)
        return PendingIntent.getBroadcast(ctx, REQUEST_ALARM, i, Compat.pendingFlags())
    }

    /** Один будильник на приложение: [at] (мс) — начало ближайшего окна; 0 — снять. */
    fun schedule(ctx: Context, at: Long) {
        val app = ctx.applicationContext
        try {
            val pending = alarmIntent(app)
            if (at <= 0L) {
                (app.getSystemService(Context.ALARM_SERVICE) as android.app.AlarmManager).cancel(pending)
                return
            }
            ReminderScheduler.setAlarm(app, pending, at)
        } catch (e: Exception) {
            // без будильника окно откроется при следующем касании или возврате в приложение
        }
    }

    // ---------- страница и процессор ----------

    /** Удержать страницу бодрствующей ещё на [ms]. false — окна приложения нет (и поднять его не получилось). */
    fun holdPage(app: Context, ms: Long): Boolean {
        val a = MainActivity.instance
        if (a != null) {
            a.wakePageForLan(ms)
            return true
        }
        // окна нет (система убила его, процесс жив): при погашенном экране и выданном «Поверх других приложений» поднимаем сами, как отправка задач по часам
        val now = System.currentTimeMillis()
        try {
            val interactive = (app.getSystemService(Context.POWER_SERVICE) as PowerManager).isInteractive
            if (!interactive && ClaudeRuntime.canPerch(app) && now - lastRelaunchAt > RELAUNCH_EVERY_MS) {
                lastRelaunchAt = now
                app.startActivity(
                    Intent(app, MainActivity::class.java)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
                        .putExtra(TaskSendWake.EXTRA_WAKE, true)
                )
                LanSync.note("окно приложения было закрыто системой — поднято заново")
                return true
            }
        } catch (e: Exception) {
            // не вышло — дождёмся, пока человек откроет приложение
        }
        return false
    }

    fun beginHold(until: Long) {
        holding = true
        holdUntil = until
    }

    fun endHold() {
        holding = false
    }

    /** Рукопожатие с чужим устройством аккаунта прошло: процессору ещё немного не засыпать, пока придёт сам запрос. Страницу не будит (это может быть пробное подключение). */
    fun knock(app: Context) {
        if (!wanted || foreground) return
        pulseWake(app, 15_000L)
    }

    /** Другое устройство достучалось до нас (или мы к нему): будим страницу и берём процессор на время обмена. В приложении на экране ничего не делает. */
    fun touch(app: Context) {
        lastActivityAt = System.currentTimeMillis()
        if (!wanted || foreground) return
        pulseWake(app, HOLD_MS + 10_000L)
        holdPage(app, HOLD_MS)
    }

    private fun pulseWake(app: Context, ms: Long) {
        try {
            synchronized(this) {
                var w = pulse
                if (w == null) {
                    val pm = app.getSystemService(Context.POWER_SERVICE) as PowerManager
                    w = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "lifetracker:lanpulse")
                    w.setReferenceCounted(false)
                    pulse = w
                }
                w.acquire(ms)
            }
        } catch (e: Exception) {
            // без блокировки обмен идёт, пока процессор не уснул
        }
    }

    /** Страница: со всеми найденными устройствами сверились — окно (если оно не зарядочное) можно закрыть. */
    fun windowDone(app: Context) {
        if (!wanted || foreground) return
        val b = currentBoundary
        if (b <= 0L) return
        closedBoundary = b
        try {
            MainActivity.instance?.shortenLanHold(6_000L)
        } catch (e: Exception) { }
        startService(app) // служба на этом вызове пересчитает состояние и поставит будильник на следующее окно
    }

    // ---------- для панели настроек ----------

    fun statusJson(ctx: Context): String {
        val app = ctx.applicationContext
        val o = JSONObject()
        o.put("wanted", wanted)
        o.put("foreground", foreground)
        o.put("serviceUp", serviceUp)
        try {
            val p = power(app)
            o.put("charging", p.charging)
            o.put("battery", p.pct)
            o.put("saver", p.saver)
            val hot = System.currentTimeMillis() - lastActivityAt < LanKeepLogic.HOT_FOR_MS
            o.put("periodMin", LanKeepLogic.periodFor(p.pct, p.saver, hot) / 60_000L)
        } catch (e: Exception) { }
        o.put("exempt", AgentKeepAlive.batteryExempt(app))
        return o.toString()
    }
}

/** Приёмник будильника [LanKeep]: наступило начало окна сверки — разбудить службу. */
class LanKeepReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != LanKeep.ACTION_WINDOW) return
        LanKeep.ensure(context.applicationContext, fromAlarm = true)
    }
}

/**
 * Служба переднего плана «приём по Wi-Fi в фоне». Сама ничего не обменивает: открывает и закрывает окна (блокировки процессора и Wi-Fi,
 * бодрствующая страница, маячки), на зарядке держит окно открытым, между окнами ставит будильник и ничего не держит.
 */
class LanKeepService : Service() {

    companion object {
        const val CHANNEL = "lan_keep"
        const val NOTIFICATION_ID = 18
        private const val TICK_MS = 20_000L
        private const val WAKE_MS = 70_000L
        private const val RECHECK_LOW_BATTERY_MS = 30L * 60_000L
        private const val ACCENT = 0xFF5E8F7F.toInt()
    }

    private val handler = Handler(Looper.getMainLooper())
    private var wake: PowerManager.WakeLock? = null
    private var wifi: WifiManager.WifiLock? = null
    private var foregroundOn = false
    private var opened = false
    private var lastText = ""
    private val tick = Runnable { step() }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        LanKeep.serviceUp = true
        enterForeground("Жду устройства рядом") // сразу: если службу тут же остановят, система не должна остаться без startForeground
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        enterForeground("Жду устройства рядом")
        step()
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        LanKeep.serviceUp = false
        handler.removeCallbacks(tick)
        releaseLocks()
        super.onDestroy()
    }

    /** Одна проверка: открыто ли окно сейчас, что держать, когда проснуться в следующий раз. */
    private fun step() {
        handler.removeCallbacks(tick)
        val app = applicationContext
        if (!LanKeep.wanted || LanKeep.foreground) {
            shutdown()
            return
        }
        val now = System.currentTimeMillis()
        val pw = LanKeep.power(app)
        if (!LanKeepLogic.standbyAllowed(pw.charging, pw.pct)) {
            closeWindow()
            LanKeep.schedule(app, now + RECHECK_LOW_BATTERY_MS)
            setText("Заряд низкий — приём в фоне приостановлен")
            return
        }
        val hot = now - LanKeep.lastActivityAt < LanKeepLogic.HOT_FOR_MS
        val period = LanKeepLogic.periodFor(pw.pct, pw.saver, hot)
        val boundary = LanKeepLogic.windowBoundary(now, period)
        val windowOpen = boundary != null && boundary != LanKeep.closedBoundary
        if (pw.charging || windowOpen) {
            openWindow(app, if (pw.charging) 0L else (boundary ?: 0L))
            val until = if (!pw.charging && boundary != null) minOf(LanKeepLogic.windowEnd(boundary), now + TICK_MS) else now + TICK_MS
            handler.postDelayed(tick, maxOf(1_000L, until - now))
            setText(if (pw.charging) "Заряжается — приём по Wi-Fi работает постоянно" else "Сверяюсь с устройствами рядом")
        } else {
            closeWindow()
            val next = LanKeepLogic.nextWindowStart(now, period)
            LanKeep.schedule(app, next)
            setText("Жду устройства рядом — следующая сверка около " + clockOf(next))
        }
    }

    private fun openWindow(app: Context, boundary: Long) {
        LanKeep.currentBoundary = boundary
        acquireLocks(app)
        try { LanSync.setRadioActive(true) } catch (e: Exception) { }
        val left = LanKeep.holdUntil - System.currentTimeMillis()
        if (!opened || !LanKeep.holding || left < TICK_MS + 5_000L) {
            LanKeep.holdPage(app, TICK_MS + 40_000L)
        }
        if (!opened) {
            opened = true
            try { LanSync.nudge() } catch (e: Exception) { }
        }
    }

    private fun closeWindow() {
        opened = false
        LanKeep.currentBoundary = 0L
        releaseLocks()
        try { LanSync.setRadioActive(false) } catch (e: Exception) { }
        // страницу (WebView) не усыпляем отсюда: её удержание само истекает в MainActivity (там же учитывается идущий обмен)
    }

    private fun shutdown() {
        closeWindow()
        LanKeep.schedule(applicationContext, 0L)
        try {
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        } catch (e: Exception) {
            // уже снято
        }
        foregroundOn = false
        stopSelf()
    }

    // ---------- блокировки ----------

    @Suppress("DEPRECATION")
    private fun acquireLocks(app: Context) {
        try {
            if (wake == null) {
                val pm = app.getSystemService(Context.POWER_SERVICE) as PowerManager
                wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "lifetracker:lanwindow").also { it.setReferenceCounted(false) }
            }
            wake?.acquire(WAKE_MS) // с тайм-аутом и продлевается каждым шагом: зависшая служба процессор не удержит
        } catch (e: Exception) {
            // без блокировки окно может оказаться короче
        }
        try {
            if (wifi == null) {
                val wm = app.getSystemService(Context.WIFI_SERVICE) as? WifiManager
                wifi = wm?.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "lifetracker:lan")?.also { it.setReferenceCounted(false) }
            }
            if (wifi?.isHeld != true) wifi?.acquire()
        } catch (e: Exception) {
            // Wi-Fi останется в обычном режиме энергосбережения
        }
    }

    private fun releaseLocks() {
        try { if (wake?.isHeld == true) wake?.release() } catch (e: Exception) { }
        try { if (wifi?.isHeld == true) wifi?.release() } catch (e: Exception) { }
    }

    // ---------- уведомление ----------

    private fun clockOf(ms: Long): String {
        val c = java.util.Calendar.getInstance()
        c.timeInMillis = ms
        return String.format(java.util.Locale.getDefault(), "%02d:%02d", c.get(java.util.Calendar.HOUR_OF_DAY), c.get(java.util.Calendar.MINUTE))
    }

    private fun enterForeground(text: String) {
        try {
            val n = buildNotification(text)
            if (Build.VERSION.SDK_INT >= 34) {
                ServiceCompat.startForeground(this, NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
            } else {
                startForeground(NOTIFICATION_ID, n)
            }
            foregroundOn = true
        } catch (e: Exception) {
            // запуск на переднем плане не разрешён или уведомления запрещены: служба сделает что сможет, пока жив процесс
        }
    }

    private fun setText(text: String) {
        if (foregroundOn && text == lastText) return
        if (!foregroundOn) {
            enterForeground(text)
            return
        }
        try {
            (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).notify(NOTIFICATION_ID, buildNotification(text))
        } catch (e: Exception) {
            // уведомление — только подпись
        }
    }

    private fun ensureChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (nm.getNotificationChannel(CHANNEL) != null) return
        val ch = NotificationChannel(CHANNEL, "Синхронизация по Wi-Fi в фоне", NotificationManager.IMPORTANCE_MIN)
        ch.description = "Приём данных от ваших устройств по Wi-Fi или точке доступа при погашенном экране"
        ch.setShowBadge(false)
        ch.enableVibration(false)
        ch.setSound(null, null)
        nm.createNotificationChannel(ch)
    }

    private fun buildNotification(text: String): Notification {
        ensureChannel()
        lastText = text
        val open = Intent(this, MainActivity::class.java).apply { flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP }
        val openPending = PendingIntent.getActivity(this, 6008, open, Compat.pendingFlags())
        return NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setColor(ACCENT)
            .setContentTitle("Синхронизация по Wi-Fi")
            .setContentText(text)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setVisibility(NotificationCompat.VISIBILITY_SECRET)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setContentIntent(openPending)
            .build()
    }
}
