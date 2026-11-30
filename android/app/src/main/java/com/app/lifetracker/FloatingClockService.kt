package com.app.lifetracker
// Версия: 1.0 (30.11) — плавающие часы: непрозрачная пилюля «ЧЧ:ММ:СС» поверх всех приложений и строки состояния (ТЗ: свой аналог плавающих часов).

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
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Point
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.text.format.DateFormat
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.WindowManager
import android.widget.TextView
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import kotlin.math.ceil
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Служба переднего плана «Плавающие часы»: держит процесс и окно с часами. Окно — отдельное, типа TYPE_APPLICATION_OVERLAY
 * (разрешение «Поверх других приложений»), лежит выше строки состояния и её часов; по умолчанию стоит в левом верхнем углу
 * ровно над системными часами. Перетаскивается пальцем, положение запоминается отдельно для портрета и ландшафта.
 *
 * Непрозрачность и «адаптивность»: окно целиком непрозрачное (alpha = 1, и оно принимает касания — с Android 12 окно
 * «поверх всех» без касаний система делает прозрачным не более чем на 80 %; размер окна равен плашке, поэтому чужие касания
 * оно не забирает). Что лежит под окном, приложению не видно, поэтому цвета подстраиваются под тему системы (тёмная — чёрная плашка
 * с белыми цифрами, светлая — белая с тёмными), а тонкая контрастная обводка не даёт плашке слиться с фоном. Высота плашки
 * и размер цифр подстраиваются под высоту строки состояния (она другая в портрете и ландшафте), ширина зафиксирована по самому
 * широкому времени («88:88:88»), чтобы плашка не «дышала» при смене цифр. Формат — 24 или 12 часов, как в системе.
 *
 * Секунды обновляются ровно на границе секунды; при погашенном экране обновление останавливается.
 */
class FloatingClockService : Service() {

    companion object {
        const val CHANNEL = "floating_clock"
        const val NOTIFICATION_ID = 13
        private const val ACTION_OFF = "com.app.lifetracker.floatingclock.OFF"
        private const val PREFS = "floating_clock"
        private const val SAMPLE = "88:88:88" // самое широкое время: по нему считается ширина плашки

        @Volatile
        var running = false
            private set

        fun start(ctx: Context) = send(ctx, null)

        fun stop(ctx: Context) {
            // службу, которой нет, запускать ради остановки не нужно
            try {
                ctx.stopService(Intent(ctx, FloatingClockService::class.java))
            } catch (e: Exception) {
                // не запущена
            }
        }

        private fun send(ctx: Context, action: String?) {
            try {
                val i = Intent(ctx, FloatingClockService::class.java)
                if (action != null) i.action = action
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) ctx.startForegroundService(i) else ctx.startService(i)
            } catch (e: Exception) {
                // запуск из фона не разрешён: часы появятся при следующем входе в приложение (FloatingClock.sync)
            }
        }

        private fun ensureChannel(ctx: Context) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
            val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (nm.getNotificationChannel(CHANNEL) == null) {
                val ch = NotificationChannel(CHANNEL, "Плавающие часы", NotificationManager.IMPORTANCE_LOW)
                ch.description = "Работает, пока включены плавающие часы"
                ch.setShowBadge(false)
                nm.createNotificationChannel(ch)
            }
        }

        private fun build(ctx: Context): Notification {
            ensureChannel(ctx)
            val open = PendingIntent.getActivity(
                ctx, 6021,
                Intent(ctx, MainActivity::class.java).apply { flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP },
                Compat.pendingFlags()
            )
            val offI = Intent(ctx, FloatingClockService::class.java).setAction(ACTION_OFF)
            val off = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                PendingIntent.getForegroundService(ctx, 6022, offI, Compat.pendingFlags())
            } else {
                PendingIntent.getService(ctx, 6022, offI, Compat.pendingFlags())
            }
            return NotificationCompat.Builder(ctx, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setContentTitle("Плавающие часы")
                .setContentText("Часы показываются поверх других приложений")
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(false)
                .setContentIntent(open)
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Выключить", off)
                .build()
        }
    }

    private val handler = Handler(Looper.getMainLooper())
    private var view: TextView? = null
    private var lp: WindowManager.LayoutParams? = null
    private var attached = false
    private var ticking = false

    private var downRawX = 0f
    private var downRawY = 0f
    private var startX = 0
    private var startY = 0
    private var moved = false

    private val tick = object : Runnable {
        override fun run() {
            if (!ticking) return
            updateText()
            scheduleNext()
        }
    }

    private val screenReceiver = object : BroadcastReceiver() {
        override fun onReceive(c: Context?, intent: Intent?) {
            when (intent?.action) {
                Intent.ACTION_SCREEN_OFF -> stopTicking() // экран погашен: секунды никому не нужны
                Intent.ACTION_SCREEN_ON, Intent.ACTION_USER_PRESENT -> startTicking()
            }
        }
    }
    private var receiverOn = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // после startForegroundService система требует перейти на передний план сразу
        try {
            val n = build(applicationContext)
            if (Build.VERSION.SDK_INT >= 34) {
                ServiceCompat.startForeground(this, NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
            } else {
                startForeground(NOTIFICATION_ID, n)
            }
        } catch (e: Exception) {
            // уведомления запрещены: окно с часами всё равно работает, пока жив процесс
        }
        if (intent?.action == ACTION_OFF) {
            FloatingClock.setEnabled(applicationContext, false)
            shutdown()
            return START_NOT_STICKY
        }
        if (!FloatingClock.enabled(applicationContext) || !FloatingClock.canOverlay(applicationContext)) {
            shutdown() // выключили или отозвали разрешение
            return START_NOT_STICKY
        }
        running = true
        if (!ensureWindow()) {
            shutdown()
            return START_NOT_STICKY
        }
        registerScreenReceiver()
        if (isInteractive()) startTicking() else updateText()
        return START_STICKY // система убила процесс — службу поднимет заново
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        // поворот, смена темы, масштаба шрифта или экрана: размеры, цвета и положение пересчитываются
        if (attached) {
            try {
                applyLook()
                applyGeometry(true)
            } catch (e: Exception) {
                // следующая смена конфигурации поправит
            }
        }
    }

    override fun onDestroy() {
        stopTicking()
        unregisterScreenReceiver()
        removeWindow()
        running = false
        super.onDestroy()
    }

    private fun shutdown() {
        stopTicking()
        unregisterScreenReceiver()
        removeWindow()
        running = false
        try {
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        } catch (e: Exception) {
            // уже снято
        }
        stopSelf()
    }

    // ---------- время ----------

    private fun isInteractive(): Boolean = try {
        (getSystemService(Context.POWER_SERVICE) as PowerManager).isInteractive
    } catch (e: Exception) {
        true
    }

    private fun startTicking() {
        if (ticking) {
            updateText()
            return
        }
        ticking = true
        handler.removeCallbacks(tick)
        updateText()
        scheduleNext()
    }

    private fun stopTicking() {
        ticking = false
        handler.removeCallbacks(tick)
    }

    /** Следующее обновление — ровно на границе секунды, чтобы цифры не отставали и не прыгали. */
    private fun scheduleNext() {
        val now = System.currentTimeMillis()
        val wait = 1000L - (now % 1000L) + 3L
        handler.postDelayed(tick, wait.coerceIn(20L, 1003L))
    }

    private fun updateText() {
        val v = view ?: return
        val pattern = if (DateFormat.is24HourFormat(this)) "HH:mm:ss" else "h:mm:ss"
        v.text = DateFormat.format(pattern, System.currentTimeMillis())
    }

    // ---------- окно ----------

    private fun wm() = getSystemService(Context.WINDOW_SERVICE) as WindowManager

    @Suppress("DEPRECATION")
    private fun screenSize(): Point {
        val p = Point()
        try {
            wm().defaultDisplay.getRealSize(p)
        } catch (e: Exception) {
            val dm = resources.displayMetrics
            p.set(dm.widthPixels, dm.heightPixels)
        }
        return p
    }

    private fun statusBarHeightPx(): Int {
        val id = resources.getIdentifier("status_bar_height", "dimen", "android")
        val h = if (id > 0) resources.getDimensionPixelSize(id) else 0
        return if (h > 0) h else (24f * resources.displayMetrics.density).roundToInt()
    }

    private fun isNight(): Boolean =
        (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES

    private fun portraitKey(): String {
        val s = screenSize()
        return if (s.x <= s.y) "p" else "l"
    }

    private fun prefs() = applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun savePos() {
        val l = lp ?: return
        val k = portraitKey()
        prefs().edit().putInt("x_$k", l.x).putInt("y_$k", l.y).apply()
    }

    /** Создаёт и ставит окно, если его ещё нет. false — окно не встало (разрешение отозвано). */
    private fun ensureWindow(): Boolean {
        if (attached) return true
        val tv = TextView(this)
        tv.gravity = Gravity.CENTER
        tv.includeFontPadding = false
        tv.setSingleLine(true)
        tv.typeface = Typeface.DEFAULT_BOLD
        tv.fontFeatureSettings = "tnum" // цифры одной ширины
        tv.setOnTouchListener { _, e -> onDrag(e) }
        view = tv
        applyLook()

        val flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
        val type = windowType()
        val l = WindowManager.LayoutParams(1, 1, type, flags, PixelFormat.TRANSLUCENT)
        l.gravity = Gravity.TOP or Gravity.START
        l.alpha = 1f
        l.title = "FloatingClock"
        if (Build.VERSION.SDK_INT >= 30) {
            l.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
        } else if (Build.VERSION.SDK_INT >= 28) {
            l.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }
        lp = l
        applyGeometry(false)
        return try {
            wm().addView(tv, l)
            attached = true
            true
        } catch (e: Exception) {
            view = null
            lp = null
            false
        }
    }

    @Suppress("DEPRECATION")
    private fun windowType(): Int =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY else WindowManager.LayoutParams.TYPE_PHONE

    private fun removeWindow() {
        val v = view
        if (v != null && attached) {
            try {
                wm().removeViewImmediate(v)
            } catch (e: Exception) {
                // окна уже нет
            }
        }
        attached = false
        view = null
        lp = null
    }

    /** Цвета и размер цифр: тема системы и высота строки состояния. */
    private fun applyLook() {
        val v = view ?: return
        val d = resources.displayMetrics.density
        val h = pillHeight()
        val night = isNight()
        val bg = if (night) Color.BLACK else Color.WHITE
        val fg = if (night) Color.WHITE else Color.rgb(17, 17, 17)
        val stroke = if (night) Color.argb(96, 255, 255, 255) else Color.argb(72, 0, 0, 0)
        val shape = GradientDrawable()
        shape.shape = GradientDrawable.RECTANGLE
        shape.cornerRadius = h / 2f
        shape.setColor(bg) // непрозрачный
        shape.setStroke(max(1, d.roundToInt()), stroke)
        v.background = shape
        v.setTextColor(fg)
        v.setTextSize(TypedValue.COMPLEX_UNIT_PX, h * 0.56f)
        val padH = (h * 0.42f).roundToInt()
        v.setPadding(padH, 0, padH, 0)
    }

    private fun pillHeight(): Int {
        val d = resources.displayMetrics.density
        val bar = statusBarHeightPx().toFloat()
        return min(max(bar - 4f * d, 22f * d), 30f * d).roundToInt()
    }

    /** Размер окна (ширина по самому широкому времени) и положение: сохранённое или по умолчанию над системными часами. */
    private fun applyGeometry(update: Boolean) {
        val v = view ?: return
        val l = lp ?: return
        val d = resources.displayMetrics.density
        val h = pillHeight()
        val textW = ceil(v.paint.measureText(SAMPLE)).toInt()
        val w = textW + v.paddingLeft + v.paddingRight
        l.width = w
        l.height = h
        val k = portraitKey()
        val sp = prefs()
        var x = sp.getInt("x_$k", Int.MIN_VALUE)
        var y = sp.getInt("y_$k", Int.MIN_VALUE)
        if (x == Int.MIN_VALUE || y == Int.MIN_VALUE) {
            x = (10f * d).roundToInt() // слева, где в строке состояния системные часы
            y = max(0, (statusBarHeightPx() - h) / 2)
        }
        val s = screenSize()
        l.x = x.coerceIn(0, max(0, s.x - w))
        l.y = y.coerceIn(0, max(0, s.y - h))
        if (update && attached) {
            try {
                wm().updateViewLayout(v, l)
            } catch (e: Exception) {
                // окно уходит
            }
        }
    }

    private fun onDrag(e: MotionEvent): Boolean {
        val l = lp ?: return false
        val v = view ?: return false
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                downRawX = e.rawX
                downRawY = e.rawY
                startX = l.x
                startY = l.y
                moved = false
            }
            MotionEvent.ACTION_MOVE -> {
                val dx = e.rawX - downRawX
                val dy = e.rawY - downRawY
                if (!moved && hypot(dx, dy) > ViewConfiguration.get(this).scaledTouchSlop) moved = true
                if (moved) {
                    val s = screenSize()
                    l.x = (startX + dx).roundToInt().coerceIn(0, max(0, s.x - l.width))
                    l.y = (startY + dy).roundToInt().coerceIn(0, max(0, s.y - l.height))
                    try {
                        wm().updateViewLayout(v, l)
                    } catch (ex: Exception) {
                        // окно уходит
                    }
                }
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                if (moved) savePos()
            }
        }
        return true
    }

    private fun registerScreenReceiver() {
        if (receiverOn) return
        try {
            val f = IntentFilter().apply {
                addAction(Intent.ACTION_SCREEN_OFF)
                addAction(Intent.ACTION_SCREEN_ON)
                addAction(Intent.ACTION_USER_PRESENT)
            }
            registerReceiver(screenReceiver, f)
            receiverOn = true
        } catch (e: Exception) {
            // без приёмника секунды тикают и при погашенном экране — только расход заряда
        }
    }

    private fun unregisterScreenReceiver() {
        if (!receiverOn) return
        try {
            unregisterReceiver(screenReceiver)
        } catch (e: Exception) {
            // уже снят
        }
        receiverOn = false
    }
}
