package com.app.lifetracker
// Версия: 3.0 (09.12) — отправка задачи по часам при погашенном экране не доходила до агента, пока человек не разблокирует телефон (страница будилась ОДИН раз и без гарантии, что процессор не уснёт). Причины в цепочке «будильник → страница»: (1) холодный путь (окна нет) не держал ни процессор, ни службу — до появления окна и самой страницы телефон снова засыпал (и 20-секундная проверка «окно не открылось» тоже не срабатывала); (2) попытка была единственной — не отозвалась страница (заморожена, окно не пустили на экран, загрузка не успела), и срок не повторялся никогда; (3) о сбое не оставалось следа. Теперь: процессор и служба держатся с первой секунды в обоих путях ([holdCpu], [beginHold] в [wake]); страница обязана «отозваться» (назвать оболочке другой ближайший срок — [set]), иначе каждые [RETRY_MS] повтор (до [MAX_TRIES]), со 2-й попытки при погашенном/заблокированном экране экран включается приглушённо ([screenAssist]) и окно выходит поверх экрана блокировки ([MainActivity.wakePageForSend], escalate); исчерпали попытки — уведомление «откройте приложение»; каждый шаг пишется в журнал событий ([AgentHistory.note]). Удержание ([holding]) само истекает — оболочка не зависнет «горячей», если окно так и не открылось. Откат: TaskSendWake.kt 2.0, MainActivity.kt 20.8, AgentHistory.kt 1.0.
// Версия: 2.0 (05.12) — структурная правка: пробуждение страницы вынесено в [wake] (js, повод): его зовёт не только будильник срока отправки ([onAlarm]), но и [AgentInbox] — основное устройство нашло в облаке запрос агенту со второго устройства. Текст уведомления «откройте приложение» зависит от повода. Откат: TaskSendWake.kt 1.0, AgentInbox.kt удалить.
// Версия: 1.0 (04.12) — отправка задачи агенту «по часам» при свёрнутом приложении. Раньше срок у задачи (кнопка-часы, notifications.js runSends) ждала страницу, а страница в свёрнутом приложении стоит на паузе (MainActivity.onStop → webView.onPause): задача уходила, только когда пользователь заходил в приложение. Теперь страница сообщает оболочке ближайший срок ([set], мост `taskSendWakeSet`), оболочка ставит на него точный будильник и в этот момент будит страницу ([MainActivity.wakePageForSend]) — задача уходит той же страницей и тем же путём, что и всегда, а дальше её ведёт очередь оболочки. Окна нет (приложение закрыто) — оболочка открывает его сама (нужно «Поверх других приложений»), после отправки оно уходит назад; не вышло — уведомление «откройте приложение». Откат: удалить файл и его вызовы из MainActivity / NativeBridge / BootRestore / AgentRuns, приёмник из AndroidManifest.xml.

import android.app.AlarmManager
import android.app.KeyguardManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.NotificationCompat

object TaskSendWake {
    const val ACTION_DUE = "com.app.lifetracker.tasksend.DUE"
    /** Повтор: страница не отозвалась на прошлую попытку разбудить её. */
    const val ACTION_RETRY = "com.app.lifetracker.tasksend.RETRY"
    /** Окно открыто будильником ради отправки задачи (не пользователем): после отправки оно уходит назад. */
    const val EXTRA_WAKE = "task_send_wake"
    /** Сколько страница бодрствует в свёрнутом приложении после будильника: хватает, чтобы собрать картинки и отдать задачу очереди оболочки. */
    const val HOLD_MS = 90_000L
    /** Через сколько повторять попытку, если страница не отозвалась. */
    const val RETRY_MS = 45_000L
    /** Сколько попыток всего (с первой): ~6 минут, потом — уведомление «откройте приложение». */
    const val MAX_TRIES = 8
    /** Со какой попытки при погашенном / заблокированном экране экран включается приглушённо и окно выходит поверх блокировки. */
    const val ESCALATE_FROM = 2

    private const val REQUEST_ALARM = 7441
    private const val REQUEST_RETRY = 7443
    private const val NOTIFICATION_ID = 7442
    private const val CHANNEL = "task_send_wake"
    private const val PREFS = "task_send_wake"
    private const val KEY_AT = "at"
    private const val KEY_FIRED = "fired"
    private const val KEY_TRY_DUE = "try_due"
    private const val KEY_TRIES = "tries"
    private const val MIN_LEAD_MS = 1_000L
    private const val LAUNCH_CHECK_MS = 20_000L
    /** Удержание само истекает через HOLD_MS + столько: окно так и не открылось — оболочка не остаётся «горячей». */
    private const val HOLD_GRACE_MS = 120_000L
    private const val SCREEN_ASSIST_MS = 100_000L

    @Volatile private var holdFlag = false
    @Volatile private var holdSince = 0L

    /** Страница удерживается бодрствующей в фоне ([MainActivity.wakePageForSend]): служба и процессор нужны ([AgentRuns.keepState]), onStop WebView не паузит. Само истекает ([HOLD_GRACE_MS]). */
    val holding: Boolean get() = holdFlag && System.currentTimeMillis() - holdSince < HOLD_MS + HOLD_GRACE_MS

    fun beginHold() {
        holdSince = System.currentTimeMillis()
        holdFlag = true
    }

    fun endHold() {
        holdFlag = false
    }

    // ---------- процессор и экран на время попыток ----------

    private var cpuLock: PowerManager.WakeLock? = null
    private var screenLock: PowerManager.WakeLock? = null

    /** Процессор не засыпает [ms] (повторный вызов продлевает): без него в Doze страница не успевала подняться и отдать задачу. */
    @Synchronized private fun holdCpu(c: Context, ms: Long) {
        try {
            val l = cpuLock ?: (c.getSystemService(Context.POWER_SERVICE) as PowerManager)
                .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "lifetracker:tasksend").also { it.setReferenceCounted(false); cpuLock = it }
            l.acquire(ms)
        } catch (e: Throwable) {
            // без блокировки попытки идут по повторному будильнику
        }
    }

    /** Экран погашен или заблокирован: страница в свёрнутом окне за экраном блокировки может не получить ни кадров, ни сети. */
    fun screenOffOrLocked(c: Context): Boolean {
        return try {
            val pm = c.getSystemService(Context.POWER_SERVICE) as PowerManager
            val km = c.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
            val off = !pm.isInteractive
            val locked = km.isKeyguardLocked
            off || locked
        } catch (e: Throwable) {
            false
        }
    }

    /** Включить экран приглушённо (выводит телефон из Doze целиком) не дольше [SCREEN_ASSIST_MS]; уже горит — ничего не делает. */
    @Suppress("DEPRECATION")
    @Synchronized private fun screenAssist(c: Context) {
        try {
            val pm = c.getSystemService(Context.POWER_SERVICE) as PowerManager
            if (pm.isInteractive) return
            val l = screenLock ?: pm.newWakeLock(PowerManager.SCREEN_DIM_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP, "lifetracker:tasksendscreen")
                .also { it.setReferenceCounted(false); screenLock = it }
            l.acquire(SCREEN_ASSIST_MS)
        } catch (e: Throwable) {
            // без экрана остаётся прежний путь
        }
    }

    // ---------- след в журнале событий ----------

    private fun note(c: Context, due: Long, what: String) {
        try {
            val now = System.currentTimeMillis()
            AgentHistory.note(c, "tasksend:" + due, "Отправка задачи по часам (срок " + AgentRuns.clockOf(due) + "): " + what + " — " + AgentRuns.clockOf(now), due)
        } catch (e: Throwable) { }
    }

    private fun prefs(c: Context) = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun savedAt(c: Context): Long = try { prefs(c).getLong(KEY_AT, 0L) } catch (e: Exception) { 0L }

    private fun alarmIntent(c: Context): PendingIntent {
        val i = Intent(c, TaskSendWakeReceiver::class.java).setAction(ACTION_DUE)
        return PendingIntent.getBroadcast(c, REQUEST_ALARM, i, Compat.pendingFlags())
    }

    /**
     * Страница сообщает ближайший срок отправки задачи агенту ([at], мс; 0 — сроков нет). Один будильник на приложение, новый заменяет прежний.
     * Срок, на который будильник уже сработал и страница его не закрыла, второй раз не ставится — иначе будильник крутился бы впустую.
     */
    fun set(c: Context, at: Long): Boolean {
        val app = c.applicationContext
        val now = System.currentTimeMillis()
        val v = if (at > 0L) at else 0L
        try {
            val p = prefs(app)
            // страница отозвалась на будильник: назвала срок, не равный тому, по которому её будили (тот она либо отправила, либо ждёт другого агента) — повторы больше не нужны
            val tryDue = p.getLong(KEY_TRY_DUE, 0L)
            if (tryDue > 0L && v != tryDue) endChain(app, true)
            if (v > 0L && v <= now && v == p.getLong(KEY_FIRED, 0L)) return true
            if (v == p.getLong(KEY_AT, 0L) && v > now) return true // будильник уже стоит на это время
            p.edit().putLong(KEY_AT, v).apply()
        } catch (e: Exception) { }
        arm(app, v)
        return true
    }

    private fun arm(app: Context, at: Long) {
        try {
            val pending = alarmIntent(app)
            if (at <= 0L) {
                (app.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(pending)
                return
            }
            ReminderScheduler.setAlarm(app, pending, maxOf(at, System.currentTimeMillis() + MIN_LEAD_MS)) // точный, Doze не откладывает
        } catch (e: Exception) {
            // без будильника задача уйдёт, когда страница проснётся сама (открытие приложения)
        }
    }

    /** Перезагрузка, смена времени, обновление приложения ([BootRestore.run]): будильник заново; срок, пропущенный до перезагрузки, срабатывает почти сразу. */
    fun restore(c: Context) {
        val app = c.applicationContext
        val at = savedAt(app)
        if (at > 0L) arm(app, at)
    }

    /** Сработал точный будильник: разбудить страницу (она отправит наступившие задачи) или, если окна нет, открыть приложение. Дальше — повторы, пока страница не отзовётся. */
    fun onAlarm(c: Context) {
        val app = c.applicationContext
        val due = savedAt(app)
        try { prefs(app).edit().putLong(KEY_FIRED, due).apply() } catch (e: Exception) { }
        if (due <= 0L) {
            wake(app, null, false)
            return
        }
        attempt(app, due)
    }

    /** Сработал повторный будильник: страница на прошлую попытку не отозвалась. */
    fun onRetry(c: Context) {
        val app = c.applicationContext
        val due = try { prefs(app).getLong(KEY_TRY_DUE, 0L) } catch (e: Exception) { 0L }
        if (due <= 0L) { cancelRetry(app); return }
        if (savedAt(app) != due) { endChain(app, true); return } // срок сменился или снят — страница уже отозвалась
        attempt(app, due)
    }

    /** Одна попытка разбудить страницу по сроку [due] и повторный будильник на случай, если она не отзовётся. */
    private fun attempt(app: Context, due: Long) {
        val p = prefs(app)
        val now = System.currentTimeMillis()
        val prev = try { if (p.getLong(KEY_TRY_DUE, 0L) == due) p.getInt(KEY_TRIES, 0) else 0 } catch (e: Exception) { 0 }
        val tries = prev + 1
        if (tries > MAX_TRIES) {
            giveUp(app, due)
            return
        }
        try { p.edit().putLong(KEY_TRY_DUE, due).putInt(KEY_TRIES, tries).apply() } catch (e: Exception) { }
        holdCpu(app, HOLD_MS + RETRY_MS) // процессор — с первой секунды, до появления окна и страницы
        val escalate = tries >= ESCALATE_FROM && screenOffOrLocked(app)
        if (escalate) screenAssist(app)
        note(app, due, if (tries == 1) "будильник сработал, бужу страницу" else "страница не отозвалась, попытка " + tries + (if (escalate) " (экран включён)" else ""))
        wake(app, null, false, escalate)
        armRetry(app, now + RETRY_MS)
    }

    private fun giveUp(app: Context, due: Long) {
        note(app, due, "страница так и не отозвалась, задача ждёт — откройте приложение")
        endChain(app, false)
        showOpenAppNotification(app, false)
    }

    /** Повторы больше не нужны: страница отозвалась ([answered]) или попытки исчерпаны. */
    private fun endChain(app: Context, answered: Boolean) {
        var due = 0L
        var tries = 0
        try {
            val p = prefs(app)
            due = p.getLong(KEY_TRY_DUE, 0L)
            tries = p.getInt(KEY_TRIES, 0)
            p.edit().remove(KEY_TRY_DUE).remove(KEY_TRIES).apply()
        } catch (e: Exception) { }
        cancelRetry(app)
        if (answered && due > 0L) note(app, due, "страница отозвалась" + (if (tries > 1) " с попытки " + tries else ""))
    }

    private fun retryIntent(c: Context): PendingIntent {
        val i = Intent(c, TaskSendWakeReceiver::class.java).setAction(ACTION_RETRY)
        return PendingIntent.getBroadcast(c, REQUEST_RETRY, i, Compat.pendingFlags())
    }

    /** Повтор — будильник «как у часов»: на него не действует лимит Doze (раз в ~9 минут), а повторы идут каждые 45 секунд. */
    private fun armRetry(app: Context, at: Long) {
        try { ReminderScheduler.setClockAlarm(app, retryIntent(app), at) } catch (e: Exception) { }
    }

    private fun cancelRetry(app: Context) {
        try { (app.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(retryIntent(app)) } catch (e: Exception) { }
    }

    /**
     * Разбудить страницу: окно есть — выполнить на ней [js] (null — обычный `__ltSendWake`, проверка сроков отправки); окна нет (приложение закрыто) —
     * открыть его самим (страница при запуске сама синхронизируется и забирает всё, что ждёт), не вышло — уведомление «откройте приложение».
     * [forInbox] — повод: запрос агенту с другого устройства ([AgentInbox]), а не срок отправки; от него зависит только текст уведомления.
     * [escalate] — прошлая попытка не удалась, экран погашен или заблокирован: окно выходит поверх экрана блокировки.
     */
    fun wake(c: Context, js: String?, forInbox: Boolean, escalate: Boolean = false) {
        val app = c.applicationContext
        val a = MainActivity.instance
        if (a != null) {
            a.wakePageForSend(js, escalate)
            return
        }
        // окна нет: страницы, которая отправит задачу, тоже нет. Пока окно и страница поднимаются, телефон не должен уснуть
        beginHold()
        holdCpu(app, HOLD_MS + LAUNCH_CHECK_MS)
        try { AgentKeepAlive.ensure(app, fromAlarm = true) } catch (e: Exception) { }
        var launched = false
        if (ClaudeRuntime.canPerch(app)) { // «Поверх других приложений» даёт право открыть окно из фона
            try {
                app.startActivity(Intent(app, MainActivity::class.java)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
                    .putExtra(EXTRA_WAKE, true))
                launched = true
            } catch (e: Exception) { }
        }
        if (!launched) {
            showOpenAppNotification(app, forInbox)
        } else {
            // система могла молча не пустить окно — через 20 с, если окна всё нет, напоминаем уведомлением (процессор в это время держит [holdCpu])
            Handler(Looper.getMainLooper()).postDelayed({
                if (MainActivity.instance == null) showOpenAppNotification(app, forInbox)
            }, LAUNCH_CHECK_MS)
        }
    }

    private fun showOpenAppNotification(c: Context, forInbox: Boolean) {
        try {
            val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm.getNotificationChannel(CHANNEL) == null) {
                val ch = NotificationChannel(CHANNEL, "Отправка задачи агенту по часам", NotificationManager.IMPORTANCE_DEFAULT)
                ch.description = "Подошло время отправки задачи агенту, а приложение закрыто"
                nm.createNotificationChannel(ch)
            }
            val open = Intent(c, MainActivity::class.java).apply { flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP }
            val pi = PendingIntent.getActivity(c, 6007, open, Compat.pendingFlags())
            val n = NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setContentTitle(if (forInbox) "Для агента есть задача с другого устройства" else "Задача ждёт отправки агенту")
                .setContentText(
                    (if (forInbox) "Её нужно отправить с этого устройства, но приложение закрыто. " else "Подошло время, но приложение закрыто. ") +
                        "Откройте его — задача уйдёт сама. Чтобы уходила без вас, разрешите «Поверх других приложений»."
                )
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build()
            nm.notify(NOTIFICATION_ID, n)
        } catch (e: Exception) {
            // уведомление — только подсказка
        }
    }
}

/** Приёмник будильников [TaskSendWake]: подошёл срок отправки задачи агенту (DUE) или страница не отозвалась на прошлую попытку (RETRY). */
class TaskSendWakeReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            TaskSendWake.ACTION_DUE -> TaskSendWake.onAlarm(context.applicationContext)
            TaskSendWake.ACTION_RETRY -> TaskSendWake.onRetry(context.applicationContext)
        }
    }
}
