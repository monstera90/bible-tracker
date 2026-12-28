package com.app.lifetracker
// Версия: 2.3 (28.12) — пока плашки касаются или тащат её (и у зафиксированных часов тоже), окно почти прозрачное (20 %); палец убран — снова непрозрачное ([setDim]). Откат: FloatingClockService.kt 2.2.
// Версия: 2.2 (14.12) — размер часов меняется щипком прямо на плашке (двумя пальцами: свести — меньше, развести — крупнее), не заходя в приложение; только пока часы не зафиксированы (зафиксированные жесты гасят, как и перетаскивание). Размер от 100 % до предела стиля ([FloatingClockView.maxPercent]), плашка растёт и уменьшается вокруг своего центра, итог запоминается ([FloatingClock.saveSizeQuiet]) вместе с положением. Свои два указателя вместо ScaleGestureDetector — у него минимальный разброс пальцев ~27 dp, а плашка по умолчанию ниже. Бегунок размера в настройках убран. Откат: FloatingClockService.kt 2.1.
// Версия: 2.1 (07.12) — плашка встаёт ровно над системными часами планшета: их место берётся у системы через службу доступности ([AutomationAccessibilityService.findSystemClockRect]) и запоминается ([systemClockRect], ключ `sc_*`); плашка центруется по ним по обеим осям (без службы доступности — по последнему запомненному месту, а если его ещё не было — как раньше). Откат: FloatingClockService.kt 2.0.
// Версия: 2.0 (07.12)
// Версия: 1.3 (03.12) — слияние с островом: стиль «Остров» сообщает свой прямоугольник в [IslandMerge] (при показе, смене стиля, перетаскивании), и когда капсула острова касается плашки, обращённые края становятся прямыми. Откат: FloatingClockService.kt 1.2.
// Версия: 1.2 (02.12) — стиль «Остров» (11-й): высота плашки и отступ от верха экрана — как у плавающего острова (FloatingClockView.islandMetrics), по вертикали не двигается, по горизонтали перетаскивается (своё сохранённое положение `xi_*`, чтобы координаты других стилей его не сдвигали); «Зафиксировать плавающий таймер» (FloatingClock.locked): окно не двигается и не реагирует на нажатия, стоит в левом верхнем углу над системными часами (положение по умолчанию, сохранённое при этом не трогается и возвращается при снятии фиксации). Окно по-прежнему без FLAG_NOT_TOUCHABLE — иначе с Android 12 система сделала бы его полупрозрачным (до 80 %): нажатия в зафиксированном состоянии просто гасятся. Откат: FloatingClockService.kt 1.1.
// Версия: 1.1 (01.12) — 10 стилей плавающих часов (FloatingClockView): окно рисует выбранный стиль, смена стиля на лету через ACTION_REFRESH. Откат: FloatingClockService.kt 1.0.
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
import android.graphics.PixelFormat
import android.graphics.Point
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.text.format.DateFormat
import android.view.Gravity
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.WindowManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Служба переднего плана «Плавающие часы»: держит процесс и окно с часами. Окно — отдельное, типа TYPE_APPLICATION_OVERLAY
 * (разрешение «Поверх других приложений»), лежит выше строки состояния и её часов; по умолчанию стоит в левом верхнем углу
 * ровно над системными часами. Перетаскивается пальцем, положение запоминается отдельно для портрета и ландшафта.
 *
 * Непрозрачность и «адаптивность»: окно целиком непрозрачное (alpha = 1; пока его касаются — 0,2; и оно принимает касания — с Android 12 окно
 * «поверх всех» без касаний система делает прозрачным не более чем на 80 %; размер окна равен плашке, поэтому чужие касания
 * оно не забирает). Что лежит под окном, приложению не видно, поэтому цвета подстраиваются под тему системы (тёмная — чёрная плашка
 * с белыми цифрами, светлая — белая с тёмными), а тонкая контрастная обводка не даёт плашке слиться с фоном. Высота плашки
 * и размер цифр считаются от высоты острова и выбранного размера, ширина зафиксирована по самому
 * широкому времени («88:88:88»), чтобы плашка не «дышала» при смене цифр. Формат — 24 или 12 часов, как в системе.
 * Размер ([FloatingClock.size]) меняется щипком двумя пальцами прямо на плашке (пока часы не зафиксированы): наименьший
 * (по умолчанию) даёт окно высотой с плавающий остров этого экрана ([FloatingClockView.islandMetrics]), дальше плашка растёт,
 * пока помещается по ширине экрана.
 *
 * Вид плашки — один из одиннадцати стилей ([FloatingClockView], выбор — [FloatingClock.style]); размер окна зависит от стиля.
 *
 * Секунды обновляются ровно на границе секунды; при погашенном экране обновление останавливается.
 */
class FloatingClockService : Service() {

    companion object {
        const val CHANNEL = "floating_clock"
        const val NOTIFICATION_ID = 13
        private const val ACTION_OFF = "com.app.lifetracker.floatingclock.OFF"
        private const val ACTION_REFRESH = "com.app.lifetracker.floatingclock.REFRESH"
        private const val PREFS = "floating_clock"
        private const val TOUCH_ALPHA = 0.2f // видимость плашки под пальцем

        @Volatile
        var running = false
            private set

        fun start(ctx: Context) = send(ctx, null)

        /** Окно уже на экране: пересчитать вид и размер (сменили стиль). */
        fun refresh(ctx: Context) = send(ctx, ACTION_REFRESH)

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
    private var view: FloatingClockView? = null
    private var lp: WindowManager.LayoutParams? = null
    private var attached = false
    private var ticking = false
    private var probing = false

    private var downRawX = 0f
    private var downRawY = 0f
    private var startX = 0
    private var startY = 0
    private var moved = false

    // щипок: размер часов двумя пальцами (только у незафиксированных часов)
    private var pinching = false
    private var pinchDone = false // жест уже был щипком: до следующего касания оставшийся палец окно не тащит
    private var pinchStartDist = 1f
    private var pinchStartPct = 100f
    private var pinchMaxPct = 100
    private var pinchApplied = 0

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
                Intent.ACTION_SCREEN_ON, Intent.ACTION_USER_PRESENT -> { startTicking(); probeSystemClock(500L) }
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
        if (intent?.action == ACTION_REFRESH && attached) {
            // сменили стиль: новый вид и размер окна
            try {
                applyLook()
                applyGeometry(true)
            } catch (e: Exception) {
                // следующая смена конфигурации поправит
            }
        }
        registerScreenReceiver()
        if (isInteractive()) startTicking() else updateText()
        probeSystemClock(700L)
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
            probeSystemClock(900L) // строка состояния перестраивается не сразу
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
        v.setTime(System.currentTimeMillis(), DateFormat.is24HourFormat(this))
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
        // «Остров» стоит на высоте острова всегда: сохраняется только X, и отдельно от координат других стилей
        if (FloatingClock.style(applicationContext) == FloatingClockView.STYLE_ISLAND) {
            prefs().edit().putInt("xi_$k", l.x).apply()
        } else {
            prefs().edit().putInt("x_$k", l.x).putInt("y_$k", l.y).apply()
        }
    }

    /** Сообщает координатору слияния, где стоит плашка (только стиль «Остров»; остальные стили с островом не сливаются). */
    private fun publishMerge() {
        val l = lp
        val v = view
        if (l == null || v == null || !attached || FloatingClock.style(applicationContext) != FloatingClockView.STYLE_ISLAND) {
            IslandMerge.setClock(null)
            return
        }
        IslandMerge.setClock(android.graphics.Rect(l.x, l.y, l.x + l.width, l.y + l.height))
    }

    /** Создаёт и ставит окно, если его ещё нет. false — окно не встало (разрешение отозвано). */
    private fun ensureWindow(): Boolean {
        if (attached) return true
        val tv = FloatingClockView(this)
        tv.setOnTouchListener { _, e -> onDrag(e) }
        view = tv
        applyLook()
        updateText()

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
            IslandMerge.onClock = { side -> view?.setMerge(side) }
            publishMerge()
            tv.setMerge(IslandMerge.clockSide())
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
        IslandMerge.onClock = null
        IslandMerge.setClock(null)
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

    /** Вид плашки: выбранный стиль и тема системы (часть стилей подстраивается под тёмную/светлую). */
    private fun applyLook() {
        val v = view ?: return
        v.setStyle(FloatingClock.style(applicationContext), isNight())
    }

    /** Базовая высота плашки: 100 % размера — окно высотой с плавающий остров этого экрана, бегунок увеличивает; по ширине экрана урезается. */
    private fun pillHeight(): Int =
        FloatingClockView.baseHeightFor(this, FloatingClock.style(applicationContext), FloatingClock.size(applicationContext))

    /** Размер окна (ширина по самому широкому времени) и положение: сохранённое или по умолчанию над системными часами. */
    private fun applyGeometry(update: Boolean) {
        val v = view ?: return
        val l = lp ?: return
        val d = resources.displayMetrics.density
        val size = v.desiredSize(pillHeight())
        val w = size.x
        val h = size.y
        l.width = w
        l.height = h
        val k = portraitKey()
        val sp = prefs()
        val island = FloatingClock.style(applicationContext) == FloatingClockView.STYLE_ISLAND
        // положение по умолчанию: слева, где в строке состояния системные часы; по высоте — по центру капсулы острова,
        // а у «Острова» — на отступе сверху, как у капсулы острова (тот же верх экрана, что у окна острова)
        var defX = (10f * d).roundToInt()
        val im = FloatingClockView.islandMetrics(this)
        var defY = if (island) im.y else max(0, im.y + (im.x - h) / 2) // середина по вертикали — середина острова
        // место системных часов, измеренное системой (служба доступности), точнее расчёта по острову: плашка центруется по ним
        val sc = if (island) null else systemClockRect()
        if (sc != null) {
            defX = sc.centerX() - w / 2
            defY = sc.centerY() - h / 2
        }
        var x = defX
        var y = defY
        if (!FloatingClock.locked(applicationContext)) { // зафиксирован — всегда в углу над часами, сохранённое положение ждёт снятия фиксации
            if (island) {
                val sx = sp.getInt("xi_$k", Int.MIN_VALUE)
                if (sx != Int.MIN_VALUE) x = sx
            } else {
                val sx = sp.getInt("x_$k", Int.MIN_VALUE)
                val sy = sp.getInt("y_$k", Int.MIN_VALUE)
                if (sx != Int.MIN_VALUE && sy != Int.MIN_VALUE) { x = sx; y = sy }
            }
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
        if (attached) publishMerge()
    }

    // ---------- место системных часов ----------

    private fun clockKey(): String = "sc_" + portraitKey()

    /** Запомненный прямоугольник системных часов для текущей ориентации (null — не измеряли или экран другого размера). */
    private fun systemClockRect(): android.graphics.Rect? {
        val raw = prefs().getString(clockKey(), null) ?: return null
        return try {
            val a = raw.split(',').map { it.toInt() }
            val s = screenSize()
            if (a.size != 6 || a[4] != s.x || a[5] != s.y) null else android.graphics.Rect(a[0], a[1], a[2], a[3])
        } catch (e: Exception) {
            null
        }
    }

    /**
     * Просит у службы доступности место системных часов (в фоне) и, если оно изменилось, сохраняет и переставляет плашку.
     * Службы нет или часы не найдены — остаётся запомненное место.
     */
    private fun probeSystemClock(delayMs: Long) {
        handler.postDelayed({
            val svc = AutomationAccessibilityService.instance ?: return@postDelayed
            if (probing || !attached) return@postDelayed
            probing = true
            val key = clockKey()
            val s = screenSize()
            Thread {
                val r = try { svc.findSystemClockRect() } catch (e: Exception) { null }
                handler.post {
                    probing = false
                    if (r != null && attached) {
                        val now = "${r.left},${r.top},${r.right},${r.bottom},${s.x},${s.y}"
                        if (prefs().getString(key, null) != now) {
                            prefs().edit().putString(key, now).apply()
                            try {
                                applyGeometry(true)
                            } catch (e: Exception) {
                                // следующая смена конфигурации поправит
                            }
                        }
                    }
                }
            }.start()
        }, delayMs)
    }

    /** Начало щипка: второй палец лёг на окно (или рядом — пока первый палец на плашке, система отдаёт окну и его). */
    private fun beginPinch(e: MotionEvent) {
        val ctx = applicationContext
        val d = resources.displayMetrics.density
        // слишком близко лежащие пальцы дали бы огромный множитель от малейшего движения
        pinchStartDist = max(16f * d, hypot(e.getX(0) - e.getX(1), e.getY(0) - e.getY(1)))
        pinchStartPct = FloatingClock.size(ctx).toFloat()
        pinchMaxPct = max(FloatingClockView.SIZE_MIN, FloatingClockView.maxPercent(ctx, FloatingClock.style(ctx)))
        pinchApplied = pinchStartPct.roundToInt()
        pinching = true
        pinchDone = true
        moved = false
    }

    /** Движение пальцев: размер = размер в начале щипка × (расстояние между пальцами / расстояние в начале). */
    private fun updatePinch(e: MotionEvent) {
        val dist = hypot(e.getX(0) - e.getX(1), e.getY(0) - e.getY(1))
        val pct = (pinchStartPct * dist / pinchStartDist).roundToInt().coerceIn(FloatingClockView.SIZE_MIN, pinchMaxPct)
        if (pct == pinchApplied) return
        pinchApplied = pct
        FloatingClock.saveSizeQuiet(applicationContext, pct)
        resizeInPlace()
    }

    /** Конец щипка: размер уже сохранён, запоминаем и новое положение (плашка росла вокруг центра). */
    private fun endPinch() {
        if (!pinching) return
        pinching = false
        savePos()
    }

    /** Пересчитывает размер окна под текущий размер и оставляет плашку на месте: центр прежний, «Остров» — на высоте острова. */
    private fun resizeInPlace() {
        val v = view ?: return
        val l = lp ?: return
        val cx = l.x + l.width / 2f
        val cy = l.y + l.height / 2f
        val size = v.desiredSize(pillHeight())
        val s = screenSize()
        l.width = size.x
        l.height = size.y
        l.x = (cx - size.x / 2f).roundToInt().coerceIn(0, max(0, s.x - size.x))
        l.y = if (FloatingClock.style(applicationContext) == FloatingClockView.STYLE_ISLAND) {
            FloatingClockView.islandMetrics(this).y.coerceIn(0, max(0, s.y - size.y))
        } else {
            (cy - size.y / 2f).roundToInt().coerceIn(0, max(0, s.y - size.y))
        }
        try {
            wm().updateViewLayout(v, l)
        } catch (ex: Exception) {
            // окно уходит
        }
        publishMerge()
    }

    /** Под пальцем плашка едва видна, чтобы не закрывать то, что под ней. */
    private fun setDim(dim: Boolean) {
        val l = lp ?: return
        val v = view ?: return
        val a = if (dim) TOUCH_ALPHA else 1f
        if (!attached || l.alpha == a) return
        l.alpha = a
        try {
            wm().updateViewLayout(v, l)
        } catch (ex: Exception) {
            // окно уходит
        }
    }

    private fun onDrag(e: MotionEvent): Boolean {
        // до проверки фиксации: зафиксированные часы тоже прозрачнеют от касания
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> setDim(true)
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> setDim(false)
        }
        if (FloatingClock.locked(applicationContext)) return true // зафиксирован: нажатия гасятся, окно не двигается и не масштабируется
        val l = lp ?: return false
        val v = view ?: return false
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                downRawX = e.rawX
                downRawY = e.rawY
                startX = l.x
                startY = l.y
                moved = false
                pinching = false
                pinchDone = false
            }
            MotionEvent.ACTION_POINTER_DOWN -> {
                if (e.pointerCount == 2 && !pinching) {
                    if (moved) savePos() // перетаскивание, уже начатое первым пальцем, не теряем
                    beginPinch(e)
                }
            }
            MotionEvent.ACTION_MOVE -> {
                if (pinching) {
                    if (e.pointerCount >= 2) updatePinch(e)
                    return true
                }
                if (pinchDone) return true // после щипка оставшийся палец окно не тащит
                val dx = e.rawX - downRawX
                val dy = e.rawY - downRawY
                if (!moved && hypot(dx, dy) > ViewConfiguration.get(this).scaledTouchSlop) moved = true
                if (moved) {
                    val s = screenSize()
                    l.x = (startX + dx).roundToInt().coerceIn(0, max(0, s.x - l.width))
                    // «Остров» по вертикали не двигается: его высота должна совпадать с высотой плавающего острова
                    if (FloatingClock.style(applicationContext) != FloatingClockView.STYLE_ISLAND) {
                        l.y = (startY + dy).roundToInt().coerceIn(0, max(0, s.y - l.height))
                    }
                    try {
                        wm().updateViewLayout(v, l)
                    } catch (ex: Exception) {
                        // окно уходит
                    }
                    publishMerge() // касание острова меняется прямо во время перетаскивания
                }
            }
            MotionEvent.ACTION_POINTER_UP -> endPinch()
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                if (pinching) endPinch() else if (moved && !pinchDone) savePos()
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
