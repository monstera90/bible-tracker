package com.app.lifetracker
// Версия: 4.5 (03.12) — действие значка «Включить» / «Выключить» (раньше только «нажать»): состояние значка определяется по цвету на снимке экрана ([readTileState], Android 11+, `canTakeScreenshot`). Цвета «включён» и «выключен» пользователь один раз запоминает ([AutomationRunner.requestLearn] → [learnStep]); при выполнении значок в нужном состоянии пропускается, а если состояние определить не удалось — не нажимается вовсе (чтобы не сделать наоборот). Снимок нигде не сохраняется: из него берётся только средний цвет по кольцу вокруг значка. Откат: AutomationAccessibilityService.kt 4.4 (и убрать canTakeScreenshot из automation_accessibility.xml).
// Версия: 4.4 (03.12) — «домой» после закрытия шторки тоже убрано: ни «назад», ни «домой» служба не нажимает, всё решается свайпами. Откат: AutomationAccessibilityService.kt 4.3.
// Версия: 4.3 (03.12) — «назад» после свайпа вверх больше не нажимается никогда (мешало работе в приложении, которое открыто у пользователя): шторку закрывают только свайпы ([closeShade]: два захода). Откат: AutomationAccessibilityService.kt 4.2.
// Версия: 4.2 (03.12) — (1) ускорение: шторка ждётся опросом каждые [SHADE_POLL_MS] (раньше — одна проверка через 1,3 с), пауза между значками [CUSTOM_GAP_MS] 350 → 120 мс, опрос значка [POLL_MS] 500 → 150 мс, паузы между заданиями и в конце сессии сокращены, жесты быстрее. (2) Закрытие шторки свайпом вверх надёжнее: старт у нижней части экрана ([SWIPE_UP_FROM_Y]), после жеста проверяется, что шторка закрылась ([closeShade]); не закрылась — второй свайп по центру, и только потом «назад». (3) Если действие не удалось, а на телефоне включён режим в кармане ([PocketMode]), в журнале это указано. Откат: AutomationAccessibilityService.kt 4.1.
// Версия: 4.1 (03.12) — (1) шторка после действий закрывается СВАЙПОМ ВВЕРХ по правой части экрана ([swipeUp], x ≈ 84% ширины), а не системным «назад»; «назад» остаётся только запасным путём, если жест не удалось выполнить. (2) Галочка вкладки «Блокировать действия пользователя на время выполнения действий» ([AutomationSchedule.blockTouch]): на время сессии поверх экрана стоит невидимое окно службы ([showBlocker]), которое съедает касания пользователя; на время собственных жестов службы (свайпы, касания пальцем) оно на миг становится «прозрачным для касаний» ([dispatchPassing]), иначе жест упёрся бы в него же. Страховка: окно само снимается через [BLOCK_WATCHDOG_MS] после последнего задания; при обучении («Добавить значок») блокировки нет. Откат: AutomationAccessibilityService.kt 4.0.
// Версия: 4.0 (03.12) — встроенные «Режим полёта» и «Точка доступа» убраны: остались только собственные карточки ([AutomationCustom]) и «Что видит служба». Удалены проверка состояния плитки, повторные нажатия и поиск по названию. Откат: AutomationAccessibilityService.kt 3.0.
// Версия: 3.0 (03.12) — собственные карточки вкладки «Автоматизация» ([AutomationCustom]): задание `c:<id>` — открыть шторку и по очереди (пауза [CUSTOM_GAP_MS]) нажать на все значки карточки; «Добавить значок» запоминает значок в карточке; для событий тренировки перед началом пауза [AutomationTask.startDelayMs]. Откат: AutomationAccessibilityService.kt 2.0.
// Версия: 2.0 (03.12) — плитки без надписей и свайп справа от камеры. (1) У плиток «Режим полёта» и «Точка доступа» в «Центре управления» нет названий, а расположение у каждого своё: плитку один раз показывают («Показать плитку» → касание иконки в открытой шторке, [AutomationRunner.requestTeach]); запоминается место (доли экрана) и признаки узла ([AutomationTiles]). При переключении плитка ищется так: по признакам узла → по названию (если у прошивки оно есть) → по запомненному месту (касание пальцем через dispatchGesture). (2) Шторка открывается СВАЙПОМ вниз из правой части строки состояния — правее выреза камеры, в области значков связи и батареи (x ≈ 84% ширины), чтобы не попасть на плавающий остров, часы и плашки приложения; не вышло — запасной путь GLOBAL_ACTION_QUICK_SETTINGS. Открыта ли шторка, определяется по появлению большого окна не-приложения (экран блокировки, уже стоявший на экране, не считается). (3) Результат проверяется по системе (режим полёта — Settings.Global; точка доступа — WifiManager, интерфейс ap0/swlan0), по узлу плитки и по подписи, которую «Центр управления» показывает сверху после нажатия («Точка доступа откл.»); если состояние до нажатия неизвестно, нажатие делается и по результату при необходимости исправляется повторным. Откат: AutomationAccessibilityService.kt 1.0 (вместе с AutomationTiles.kt и методами automationTeach / automationTileClear).
// Версия: 1.0 (02.12) — служба доступности вкладки «Автоматизация»: по заданию будит экран, открывает шторку, находит плитку по надписи и нажимает, проверяет результат и закрывает шторку.

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.Rect
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.Display
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import java.net.Inet4Address
import java.net.NetworkInterface
import java.util.ArrayDeque
import androidx.annotation.RequiresApi

/**
 * Одно задание: [feature] — режим полёта / точка доступа / [AutomationRunner.DIAG], [turnOn] — какое состояние нужно, [source] — «по расписанию» или «вручную»,
 * [teach] — не переключать, а запомнить место плитки.
 */
class AutomationTask(val feature: String, val turnOn: Boolean, val source: String, val teach: Boolean = false) {
    /** Пауза перед началом (для событий тренировки). */
    var startDelayMs = 0L
    /** Значки собственной карточки, которые нажимаются по очереди ([AutomationCustom]). */
    var steps: List<AutomationTiles.Tile> = emptyList()
    /** «Запомнить цвет»: номер значка (с нуля) карточки [feature]; [turnOn] — в каком состоянии он сейчас (true — включён). -1 — обычное задание. */
    var learnIndex = -1
    /** Итоги нажатий собственной карточки: нажато и пропущено (значок уже был в нужном состоянии). */
    var pressed = 0
    var skipped = 0
    val createdAt: Long = System.currentTimeMillis()
}

/** Точка входа для расписания и страницы: ставит задание службе доступности (если её ещё не поднял процесс — ждёт до [SERVICE_WAIT_MS]). */
object AutomationRunner {
    const val DIAG = "diag"
    private const val SERVICE_WAIT_MS = 25_000L

    private val pending = ArrayList<AutomationTask>()
    private val handler by lazy { Handler(Looper.getMainLooper()) }

    /** true — задание принято (служба работает или вот-вот запустится); false — отказ, причина записана в журнал. */
    fun request(c: Context, feature: String, turnOn: Boolean, source: String): Boolean {
        if (feature != DIAG && AutomationCustom.get(c, feature) == null) return false
        return submit(c, AutomationTask(feature, turnOn, source))
    }

    /** Собственная карточка ([AutomationCustom]): нажать по очереди на все её значки. [source] — «по расписанию», «по событию» или «вручную» («Проверить»). */
    fun requestCustom(c: Context, id: String, source: String): Boolean {
        val key = AutomationCustom.keyOf(id)
        if (AutomationCustom.get(c, key) == null) return false
        val task = AutomationTask(key, true, source)
        if (source == AutomationCustom.SOURCE_EVENT) task.startDelayMs = AutomationCustom.EVENT_DELAY_MS
        return submit(c, task)
    }

    /** «Запомнить цвет»: шторка откроется, служба по снимку экрана запомнит цвет значка номер [index] карточки [id] в состоянии [on] (true — значок сейчас включён). */
    fun requestLearn(c: Context, id: String, index: Int, on: Boolean): Boolean {
        val key = AutomationCustom.keyOf(id)
        if (AutomationCustom.get(c, key) == null) return false
        val task = AutomationTask(key, on, AutomationSchedule.SOURCE_MANUAL)
        task.learnIndex = index
        return submit(c, task)
    }

    /** «Показать плитку»: шторка откроется, пользователь коснётся нужной иконки, служба запомнит её место. */
    fun requestTeach(c: Context, feature: String): Boolean {
        if (AutomationCustom.get(c, feature) == null) return false
        return submit(c, AutomationTask(feature, true, AutomationSchedule.SOURCE_MANUAL, true))
    }

    private fun submit(c: Context, task: AutomationTask): Boolean {
        val app = c.applicationContext
        val svc = AutomationAccessibilityService.instance
        if (svc != null) {
            svc.enqueue(task)
            return true
        }
        if (!AutomationAccessibilityService.isEnabledInSettings(app)) {
            AutomationSchedule.report(app, task.feature, task.turnOn, false, "служба доступности «LifeTracker: автоматизация» не включена в настройках телефона", task.source)
            return false
        }
        // включена, но процесс только что поднят (будильник, перезагрузка) — система вот-вот соединит службу; задание отдаст [drain]
        synchronized(pending) { pending.add(task) }
        handler.postDelayed({ expire(app) }, SERVICE_WAIT_MS)
        return true
    }

    fun drain(svc: AutomationAccessibilityService) {
        val list = synchronized(pending) {
            val l = ArrayList(pending)
            pending.clear()
            l
        }
        for (t in list) svc.enqueue(t)
    }

    private fun expire(app: Context) {
        val now = System.currentTimeMillis()
        val dead = ArrayList<AutomationTask>()
        synchronized(pending) {
            val it = pending.iterator()
            while (it.hasNext()) {
                val t = it.next()
                if (now - t.createdAt >= SERVICE_WAIT_MS - 500L) {
                    dead.add(t)
                    it.remove()
                }
            }
        }
        for (t in dead) {
            AutomationSchedule.report(app, t.feature, t.turnOn, false, "служба доступности включена, но система её не запустила — выключите и снова включите её в настройках доступности", t.source)
        }
    }
}

class AutomationAccessibilityService : AccessibilityService() {

    companion object {
        @Volatile var instance: AutomationAccessibilityService? = null

        private const val WAKE_MS = 900L
        /** Первая проверка шторки после свайпа (сам свайп идёт [SWIPE_DOWN_MS]) и дальше опрос с этим шагом. */
        private const val SHADE_FIRST_MS = 220L
        private const val SHADE_POLL_MS = 100L
        /** Сколько ждать шторку после свайпа, прежде чем просить систему ([GLOBAL_ACTION_QUICK_SETTINGS]), и после этой просьбы. */
        private const val SHADE_SWIPE_WAIT_MS = 1300L
        private const val SHADE_GLOBAL_WAIT_MS = 1200L
        /** Шторка найдена: дать ей закончить выезд, прежде чем искать значки. */
        private const val SHADE_SETTLE_MS = 80L
        private const val POLL_MS = 150L
        private const val POLL_MAX = 33
        private const val SWIPE_DOWN_MS = 200L
        private const val SWIPE_UP_MS = 220L

        /** Снимки экрана система разрешает не чаще чем раз в ~333 мс: свой зазор с запасом. */
        private const val SHOT_GAP_MS = 380L
        private const val SHOT_RETRIES = 4
        /** Цвета «включён» и «выключен» должны отличаться хотя бы на столько (расстояние в RGB, 0…441). */
        private const val MIN_COLOR_SEP = 30f
        private const val TEACH_TIMEOUT_MS = 60_000L

        /** Страховка: невидимое окно, съедающее касания, снимается само, даже если сессия зависла. */
        private const val BLOCK_WATCHDOG_MS = 120_000L

        /** Пауза между нажатиями на значки собственной карточки: экран успевает принять нажатие. */
        private const val CUSTOM_GAP_MS = 120L

        /** Свайп вниз открывает шторку из правой части строки состояния: правее выреза камеры, на значках связи и батареи. */
        private const val SWIPE_X = 0.84f
        private const val SWIPE_END_Y = 0.62f

        /** Свайп вверх закрывает шторку: правая часть экрана (как и при открытии), от середины почти до верха. */
        private const val SWIPE_UP_X = 0.84f
        private const val SWIPE_UP_FROM_Y = 0.86f
        private const val SWIPE_UP_TO_Y = 0.06f
        /** Второй заход, если шторка осталась: центр экрана, чуть выше. */
        private const val SWIPE_UP2_X = 0.5f
        private const val SWIPE_UP2_FROM_Y = 0.70f
        private const val SWIPE_UP2_TO_Y = 0.04f


        /** Включена ли служба в настройках доступности телефона (не обязательно уже соединена: см. [instance]). */
        fun isEnabledInSettings(c: Context): Boolean {
            return try {
                val raw = Settings.Secure.getString(c.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
                val cn = ComponentName(c, AutomationAccessibilityService::class.java)
                val full = cn.flattenToString()
                val short = cn.flattenToShortString()
                raw.split(':').any { it.equals(full, true) || it.equals(short, true) }
            } catch (e: Exception) {
                false
            }
        }
    }

    /** Найденная плитка: узел (может не быть) и точка экрана для касания. */
    private class Located(val node: AccessibilityNodeInfo?, val x: Float, val y: Float)

    private val handler = Handler(Looper.getMainLooper())
    private val queue = ArrayDeque<AutomationTask>()
    private var current: AutomationTask? = null
    private var busy = false
    private var sessionOn = false
    private var shadeOpen = false
    private var triedGlobal = false
    private var shadeSince = 0L
    private var lastShotAt = 0L
    private var screenWasOff = false
    private var wake: PowerManager.WakeLock? = null
    private var pollCount = 0
    private val baseHeights = HashMap<Int, Int>()
    private var overlay: View? = null
    private var teachTimeout: Runnable? = null
    private var blocker: View? = null
    private var blockerParams: WindowManager.LayoutParams? = null
    private var blockerWatchdog: Runnable? = null

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
        AutomationRunner.drain(this)
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // события не нужны: служба действует только по заданию
    }

    override fun onInterrupt() { }

    override fun onUnbind(intent: Intent?): Boolean {
        if (instance === this) instance = null
        removeOverlay()
        removeBlocker()
        handler.removeCallbacksAndMessages(null)
        releaseWake()
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        removeOverlay()
        removeBlocker()
        handler.removeCallbacksAndMessages(null)
        releaseWake()
        super.onDestroy()
    }

    // ---------- очередь заданий ----------

    fun enqueue(t: AutomationTask) {
        handler.post {
            queue.add(t)
            if (!busy) startNext()
        }
    }

    private fun startNext() {
        val t = queue.poll()
        if (t == null) {
            busy = false
            current = null
            endSession()
            return
        }
        busy = true
        current = t
        if (!t.teach && AutomationSchedule.blockTouch(applicationContext)) showBlocker() else removeBlocker()
        val woke = ensureAwake()
        if (!sessionOn) {
            sessionOn = true
            screenWasOff = woke
        } else if (woke) {
            screenWasOff = true // экран успел погаснуть между заданиями — после работы погасим его снова
        }
        handler.postDelayed({ begin(t) }, (if (woke) WAKE_MS else 0L) + t.startDelayMs)
    }

    private fun finish(t: AutomationTask, ok: Boolean, text: String) {
        if (current !== t) return
        current = null
        val note = if (!ok && !t.teach && PocketMode.isOn(applicationContext)) " · включён режим в кармане — он мешает нажатиям, выключите его" else ""
        try { AutomationSchedule.report(applicationContext, t.feature, t.turnOn, ok, text + note, t.source) } catch (e: Exception) { }
        handler.postDelayed({ startNext() }, 150L)
    }

    private fun title(feature: String): String =
        if (AutomationCustom.isCustom(feature)) AutomationCustom.title(applicationContext, feature) else "Что видит служба"

    // ---------- экран ----------

    /** Будит погашенный экран на время работы (держит экран до 90 с). true — экран был погашен и его разбудили. */
    private fun ensureAwake(): Boolean {
        return try {
            val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
            if (pm.isInteractive) {
                false
            } else {
                releaseWake()
                @Suppress("DEPRECATION")
                val wl = pm.newWakeLock(PowerManager.SCREEN_BRIGHT_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP or PowerManager.ON_AFTER_RELEASE, "lifetracker:automation")
                wl.acquire(90_000L)
                wake = wl
                true
            }
        } catch (e: Exception) {
            false
        }
    }

    private fun releaseWake() {
        try { wake?.let { if (it.isHeld) it.release() } } catch (e: Exception) { }
        wake = null
    }

    /** Все задания выполнены: закрыть шторку и, если экран будили, погасить его обратно. */
    private fun endSession() {
        if (!sessionOn) return
        val wasOff = screenWasOff
        if (shadeOpen || shadeLooksOpen()) closeShade(0) { afterClose(wasOff) } else afterClose(wasOff)
    }

    /**
     * Закрыть шторку свайпом вверх (обратный жест тому, которым она открывалась) и проверить, что она закрылась.
     * Попытка 0 — по правой части экрана снизу вверх, 1 — по центру; «назад» не нажимается никогда.
     */
    private fun closeShade(attempt: Int, done: () -> Unit) {
        if (busy) return // пришло новое задание — сессия и шторка продолжаются
        if (attempt >= 2) {
            // оба свайпа не помогли: «назад» не нажимаем, чтобы не мешать приложению пользователя
            shadeOpen = false
            done()
            return
        }
        val ok = if (attempt == 0) swipeUp(SWIPE_UP_X, SWIPE_UP_FROM_Y, SWIPE_UP_TO_Y)
        else swipeUp(SWIPE_UP2_X, SWIPE_UP2_FROM_Y, SWIPE_UP2_TO_Y)
        handler.postDelayed({
            if (busy) return@postDelayed
            if (!shadeLooksOpen()) {
                shadeOpen = false
                done()
            } else {
                closeShade(attempt + 1, done)
            }
        }, if (ok) SWIPE_UP_MS + 200L else 80L)
    }

    /** Шторка закрыта: погасить экран, если его будили. */
    private fun afterClose(wasOff: Boolean) {
        handler.postDelayed({
            if (busy) return@postDelayed // пришло новое задание — сессия продолжается
            handler.postDelayed({
                if (busy) return@postDelayed
                if (wasOff && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) performGlobalAction(GLOBAL_ACTION_LOCK_SCREEN)
                handler.postDelayed({
                    if (busy) return@postDelayed
                    releaseWake()
                    removeBlocker()
                    sessionOn = false
                }, 500L)
            }, 250L)
        }, 150L)
    }

    // ---------- шторка: свайп справа от камеры ----------

    private fun screenW(): Int = resources.displayMetrics.widthPixels
    private fun screenH(): Int = resources.displayMetrics.heightPixels

    private fun statusBarHeight(): Int {
        val id = resources.getIdentifier("status_bar_height", "dimen", "android")
        val h = if (id > 0) resources.getDimensionPixelSize(id) else 0
        return if (h > 0) h else (screenH() * 0.03f).toInt()
    }

    /** Свайп вниз из правой части строки состояния (не касаясь середины с камерой и левой части, где часто плавающие плашки). */
    private fun swipeDown(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false
        val x = screenW() * SWIPE_X
        val y0 = statusBarHeight() * 0.5f
        val y1 = screenH() * SWIPE_END_Y
        val p = Path()
        p.moveTo(x, y0)
        p.lineTo(x, y1)
        val g = GestureDescription.Builder().addStroke(GestureDescription.StrokeDescription(p, 0L, SWIPE_DOWN_MS)).build()
        return dispatchPassing(g)
    }

    /** Свайп вверх из точки ([xf], [fromYf]) в точку ([xf], [toYf]) — доли экрана; закрывает шторку. */
    private fun swipeUp(xf: Float, fromYf: Float, toYf: Float): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false
        val x = screenW() * xf
        val p = Path()
        p.moveTo(x, screenH() * fromYf)
        p.lineTo(x, screenH() * toYf)
        val g = GestureDescription.Builder().addStroke(GestureDescription.StrokeDescription(p, 0L, SWIPE_UP_MS)).build()
        return dispatchPassing(g)
    }

    /**
     * Выполнить собственный жест службы. Окно-блокировщик касаний ([showBlocker]) на время жеста делается «прозрачным для касаний»,
     * иначе жест упёрся бы в него самого; когда жест закончен или отменён — блокировка возвращается.
     */
    private fun dispatchPassing(g: GestureDescription): Boolean {
        setBlockerTouchable(false)
        val cb = object : AccessibilityService.GestureResultCallback() {
            override fun onCompleted(gestureDescription: GestureDescription?) { setBlockerTouchable(true) }
            override fun onCancelled(gestureDescription: GestureDescription?) { setBlockerTouchable(true) }
        }
        val ok = try { dispatchGesture(g, cb, handler) } catch (e: Exception) { false }
        if (!ok) setBlockerTouchable(true)
        return ok
    }

    // ---------- блокировка касаний пользователя на время работы ----------

    /** Невидимое окно на весь экран поверх всего (в том числе поверх шторки): съедает касания пользователя, пока идёт сессия. */
    private fun showBlocker() {
        armBlockerWatchdog()
        if (blocker != null) { setBlockerTouchable(true); return }
        try {
            val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
            val v = FrameLayout(this)
            v.isClickable = true
            v.setOnTouchListener { _, _ -> true }
            val lp = WindowManager.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT
            )
            wm.addView(v, lp)
            blocker = v
            blockerParams = lp
        } catch (e: Exception) {
            blocker = null
            blockerParams = null
        }
    }

    /** true — окно ловит касания (блокировка включена); false — касания проходят насквозь (идёт жест самой службы). */
    private fun setBlockerTouchable(touchable: Boolean) {
        val v = blocker ?: return
        val lp = blockerParams ?: return
        val f = if (touchable) lp.flags and WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE.inv() else lp.flags or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
        if (f == lp.flags) return
        lp.flags = f
        try { (getSystemService(Context.WINDOW_SERVICE) as WindowManager).updateViewLayout(v, lp) } catch (e: Exception) { }
    }

    private fun armBlockerWatchdog() {
        blockerWatchdog?.let { handler.removeCallbacks(it) }
        val r = Runnable { removeBlocker() }
        blockerWatchdog = r
        handler.postDelayed(r, BLOCK_WATCHDOG_MS)
    }

    private fun removeBlocker() {
        blockerWatchdog?.let { handler.removeCallbacks(it) }
        blockerWatchdog = null
        val v = blocker ?: return
        blocker = null
        blockerParams = null
        try { (getSystemService(Context.WINDOW_SERVICE) as WindowManager).removeView(v) } catch (e: Exception) { }
    }

    /** Запоминает размеры окон до свайпа: экран блокировки и прочее, что уже было большим, шторкой не считается. */
    private fun snapshotWindows() {
        baseHeights.clear()
        try {
            val ws = windows ?: return
            val r = Rect()
            for (w in ws) {
                w.getBoundsInScreen(r)
                baseHeights[w.id] = r.height()
            }
        } catch (e: Exception) { }
    }

    /** Шторка (центр управления) открыта: появилось или выросло большое окно не-приложения, не наше. */
    private fun shadeLooksOpen(): Boolean {
        try {
            val ws = windows ?: return false
            val h = screenH()
            val wd = screenW()
            val r = Rect()
            for (w in ws) {
                if (w.type == AccessibilityWindowInfo.TYPE_APPLICATION || w.type == AccessibilityWindowInfo.TYPE_INPUT_METHOD || w.type == AccessibilityWindowInfo.TYPE_ACCESSIBILITY_OVERLAY) continue
                val rootPkg = w.root?.packageName?.toString()
                if (rootPkg != null && rootPkg == packageName) continue
                w.getBoundsInScreen(r)
                if (r.height() < h * 0.4f || r.width() < wd * 0.6f) continue
                val before = baseHeights[w.id]
                if (before == null || before < h * 0.3f) return true
            }
        } catch (e: Exception) { }
        return false
    }

    /** Открыть шторку и, когда она появилась, выполнить [action]. Сначала свайп, потом (если не вышло) системное действие. Появление шторки проверяется опросом, а не одной проверкой по таймеру. */
    private fun openThen(t: AutomationTask, action: () -> Unit) {
        if (shadeOpen && shadeLooksOpen()) {
            action()
            return
        }
        shadeOpen = false
        triedGlobal = false
        snapshotWindows()
        shadeSince = SystemClock.uptimeMillis()
        if (!swipeDown()) {
            triedGlobal = true
            performGlobalAction(GLOBAL_ACTION_QUICK_SETTINGS)
        }
        handler.postDelayed({ checkShade(t, action) }, SHADE_FIRST_MS)
    }

    private fun checkShade(t: AutomationTask, action: () -> Unit) {
        if (current !== t) return
        if (shadeLooksOpen()) {
            shadeOpen = true
            handler.postDelayed({ if (current === t) action() }, SHADE_SETTLE_MS)
            return
        }
        val waited = SystemClock.uptimeMillis() - shadeSince
        if (!triedGlobal) {
            if (waited < SHADE_SWIPE_WAIT_MS) {
                handler.postDelayed({ checkShade(t, action) }, SHADE_POLL_MS)
                return
            }
            // свайп не открыл шторку (например, поверх строки состояния окно, которое не пропускает касание) — просим систему
            triedGlobal = true
            shadeSince = SystemClock.uptimeMillis()
            performGlobalAction(GLOBAL_ACTION_QUICK_SETTINGS)
            handler.postDelayed({ checkShade(t, action) }, SHADE_POLL_MS)
            return
        }
        if (waited < SHADE_GLOBAL_WAIT_MS) {
            handler.postDelayed({ checkShade(t, action) }, SHADE_POLL_MS)
            return
        }
        // определить окно шторки не удалось — продолжаем: найденный узел плитки сам скажет, что шторка есть
        shadeOpen = true
        action()
    }

    // ---------- задания ----------

    private fun begin(t: AutomationTask) {
        if (current !== t) return
        pollCount = 0
        if (t.teach) {
            openThen(t) { showTeachOverlay(t) }
            return
        }
        if (t.learnIndex >= 0) {
            openThen(t) {
                pollCount = 0
                learnStep(t)
            }
            return
        }
        if (t.feature == AutomationRunner.DIAG) {
            openThen(t) { handler.postDelayed({ finish(t, true, diagText()) }, 400L) }
            return
        }
        if (AutomationCustom.isCustom(t.feature)) {
            runCustom(t)
            return
        }
        finish(t, false, "неизвестное задание")
    }

    /** Собственная карточка: открыть шторку и по очереди нажать на все её значки (между нажатиями [CUSTOM_GAP_MS]). */
    private fun runCustom(t: AutomationTask) {
        val card = AutomationCustom.get(applicationContext, t.feature)
        if (card == null) {
            finish(t, false, "карточка удалена")
            return
        }
        if (card.tiles.isEmpty()) {
            finish(t, false, "в карточке нет значков — добавьте их кнопкой «Добавить значок»")
            return
        }
        t.steps = card.tiles
        openThen(t) {
            pollCount = 0
            customStep(t, 0)
        }
    }

    private fun customStep(t: AutomationTask, idx: Int) {
        if (current !== t) return
        val tiles = t.steps
        if (idx >= tiles.size) {
            val skip = if (t.skipped > 0) ", уже в нужном состоянии: " + t.skipped else ""
            finish(t, true, "нажато значков: " + t.pressed + skip)
            return
        }
        val tile = tiles[idx]
        val loc = locateTileBy(tile, emptyList())
        if (loc == null || (loc.node == null && !shadeLooksOpen())) {
            // шторка ещё не открылась или закрылась: вслепую по запомненному месту не касаемся
            pollCount++
            if (pollCount < POLL_MAX) {
                handler.postDelayed({ customStep(t, idx) }, POLL_MS)
            } else {
                finish(t, false, "значок №" + (idx + 1) + " не нажат: шторка не открыта или значок не найден (нажато " + idx + " из " + tiles.size + ")")
            }
            return
        }
        pollCount = 0
        if (tile.action == AutomationTiles.ACTION_TOGGLE) {
            pressTile(t, idx, loc)
            return
        }
        // «Включить» / «Выключить»: сначала узнать, в каком состоянии значок сейчас
        val want = tile.action == AutomationTiles.ACTION_ON
        if (!tile.hasBothColors) {
            finish(t, false, "значок №" + (idx + 1) + ": не запомнены цвета «включён» и «выключен» — запомните оба состояния (нажато " + idx + " из " + tiles.size + ")")
            return
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            finish(t, false, "значок №" + (idx + 1) + ": определение состояния по цвету работает на Android 11 и новее — поставьте действие «Переключить»")
            return
        }
        readTileState(tile, loc) { state ->
            if (current === t) {
                when {
                    state < 0 -> finish(t, false, "значок №" + (idx + 1) + ": не удалось определить, включён ли он (тема или цвет изменились?) — не нажат, чтобы не сделать наоборот (нажато " + idx + " из " + tiles.size + ")")
                    (state == 1) == want -> {
                        t.skipped++
                        handler.postDelayed({ customStep(t, idx + 1) }, 40L) // уже в нужном состоянии — ничего не нажимаем
                    }
                    else -> {
                        // состояние было другим — нажимаем; найденное место снимка могло сдвинуться, поэтому ищем значок заново
                        val again = locateTileBy(tile, emptyList()) ?: loc
                        pressTile(t, idx, again)
                    }
                }
            }
        }
    }

    private fun pressTile(t: AutomationTask, idx: Int, loc: Located) {
        if (!tap(loc, false)) {
            finish(t, false, "не удалось нажать на значок №" + (idx + 1) + " (нажато " + t.pressed + " из " + t.steps.size + ")")
            return
        }
        t.pressed++
        handler.postDelayed({ customStep(t, idx + 1) }, CUSTOM_GAP_MS)
    }

    // ---------- состояние значка по цвету ----------

    /** Снимок экрана (Android 11+). null — не удалось. Система пускает снимки не чаще чем раз в ~333 мс, поэтому между ними держится зазор [SHOT_GAP_MS]. */
    private fun screenshot(retry: Int = 0, cb: (Bitmap?) -> Unit) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) { cb(null); return }
        val wait = (lastShotAt + SHOT_GAP_MS - SystemClock.uptimeMillis()).coerceAtLeast(0L)
        handler.postDelayed({ shotNow(retry, cb) }, wait)
    }

    @RequiresApi(Build.VERSION_CODES.R)
    private fun shotNow(retry: Int, cb: (Bitmap?) -> Unit) {
        lastShotAt = SystemClock.uptimeMillis()
        try {
            takeScreenshot(Display.DEFAULT_DISPLAY, { r -> handler.post(r) }, object : AccessibilityService.TakeScreenshotCallback {
                override fun onSuccess(result: AccessibilityService.ScreenshotResult) {
                    var bmp: Bitmap? = null
                    try {
                        val hb = result.hardwareBuffer
                        val hw = Bitmap.wrapHardwareBuffer(hb, result.colorSpace)
                        bmp = hw?.copy(Bitmap.Config.ARGB_8888, false)
                        hw?.recycle()
                        hb.close()
                    } catch (e: Exception) { bmp = null }
                    cb(bmp)
                }

                override fun onFailure(errorCode: Int) {
                    if (errorCode == AccessibilityService.ERROR_TAKE_SCREENSHOT_INTERVAL_TIME_SHORT && retry < SHOT_RETRIES) {
                        screenshot(retry + 1, cb)
                    } else {
                        cb(null)
                    }
                }
            })
        } catch (e: Exception) {
            cb(null)
        }
    }

    /**
     * Средний цвет значка: берутся точки на двух кольцах вокруг центра (внутри круглой плитки, но снаружи рисунка-иконки), цвет усредняется.
     * Рамка — узел значка (если он есть) или квадрат вокруг запомненного места. 0 — взять цвет не удалось.
     */
    private fun sampleTileColor(bmp: Bitmap, loc: Located): Int {
        val sx = bmp.width.toFloat() / screenW().toFloat()
        val sy = bmp.height.toFloat() / screenH().toFloat()
        var cx = loc.x
        var cy = loc.y
        var m = screenW() * 0.12f
        val node = loc.node
        if (node != null) {
            val r = Rect()
            (clickableOf(node) ?: node).getBoundsInScreen(r)
            if (r.width() > 8 && r.height() > 8) {
                cx = r.exactCenterX()
                cy = r.exactCenterY()
                m = Math.min(r.width(), r.height()).toFloat()
            }
        }
        var sr = 0L
        var sg = 0L
        var sb = 0L
        var n = 0
        for (ring in 0..1) {
            val rad = m * (if (ring == 0) 0.34f else 0.41f)
            for (k in 0 until 16) {
                val a = k * Math.PI * 2.0 / 16.0
                val px = ((cx + Math.cos(a) * rad) * sx).toInt()
                val py = ((cy + Math.sin(a) * rad) * sy).toInt()
                if (px < 0 || py < 0 || px >= bmp.width || py >= bmp.height) continue
                val c = bmp.getPixel(px, py)
                sr += Color.red(c); sg += Color.green(c); sb += Color.blue(c)
                n++
            }
        }
        if (n < 8) return 0
        return Color.rgb((sr / n).toInt(), (sg / n).toInt(), (sb / n).toInt())
    }

    private fun colorDist(a: Int, b: Int): Float {
        val dr = (Color.red(a) - Color.red(b)).toFloat()
        val dg = (Color.green(a) - Color.green(b)).toFloat()
        val db = (Color.blue(a) - Color.blue(b)).toFloat()
        return Math.sqrt((dr * dr + dg * dg + db * db).toDouble()).toFloat()
    }

    /** Ближайшее из двух запомненных состояний: 1 — включён, 0 — выключен, -1 — цвет не похож ни на одно (другая тема, значок закрыт чем-то). */
    private fun classify(color: Int, tile: AutomationTiles.Tile): Int {
        val dOn = colorDist(color, tile.onColor)
        val dOff = colorDist(color, tile.offColor)
        val sep = colorDist(tile.onColor, tile.offColor)
        val best = Math.min(dOn, dOff)
        if (sep < MIN_COLOR_SEP || best > Math.max(sep * 0.45f, 20f)) return -1
        return if (dOn < dOff) 1 else 0
    }

    /** Состояние значка сейчас: 1 — включён, 0 — выключен, -1 — определить не удалось. */
    private fun readTileState(tile: AutomationTiles.Tile, loc: Located, cb: (Int) -> Unit) {
        screenshot { bmp ->
            if (bmp == null) {
                cb(-1)
            } else {
                val color = try { sampleTileColor(bmp, loc) } catch (e: Exception) { 0 }
                try { bmp.recycle() } catch (e: Exception) { }
                cb(if (color == 0) -1 else classify(color, tile))
            }
        }
    }

    /** «Запомнить цвет»: шторка открыта, значок сейчас в состоянии [AutomationTask.turnOn] — снять его цвет и сохранить. */
    private fun learnStep(t: AutomationTask) {
        if (current !== t) return
        val card = AutomationCustom.get(applicationContext, t.feature)
        val tile = card?.tiles?.getOrNull(t.learnIndex)
        if (card == null || tile == null) {
            finish(t, false, "карточка или значок удалены")
            return
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            finish(t, false, "снимок экрана для определения цвета доступен на Android 11 и новее")
            return
        }
        val loc = locateTileBy(tile, emptyList())
        if (loc == null || (loc.node == null && !shadeLooksOpen())) {
            pollCount++
            if (pollCount < POLL_MAX) {
                handler.postDelayed({ learnStep(t) }, POLL_MS)
            } else {
                finish(t, false, "значок №" + (t.learnIndex + 1) + ": шторка не открыта или значок не найден")
            }
            return
        }
        val on = t.turnOn
        val label = if (on) "включён" else "выключен"
        handler.postDelayed({
            if (current !== t) return@postDelayed
            readColor(loc) { color ->
                if (current !== t) return@readColor
                if (color == 0) {
                    finish(t, false, "не удалось снять снимок экрана или цвет значка №" + (t.learnIndex + 1) + " (в настройках службы доступности должно быть разрешено делать снимки экрана)")
                    return@readColor
                }
                val other = if (on) tile.offColor else tile.onColor
                if (other != AutomationTiles.NO_COLOR && colorDist(color, other) < MIN_COLOR_SEP) {
                    finish(t, false, "значок №" + (t.learnIndex + 1) + ": цвет почти такой же, как у запомненного состояния «" + (if (on) "выключен" else "включён") + "» — убедитесь, что значок сейчас действительно " + label + " (или запомните то состояние заново)")
                    return@readColor
                }
                val ok = AutomationCustom.setTileColor(applicationContext, t.feature, t.learnIndex, on, Color.rgb(Color.red(color), Color.green(color), Color.blue(color)))
                if (ok) {
                    finish(t, true, "запомнил цвет значка №" + (t.learnIndex + 1) + " в состоянии «" + label + "» (RGB " + Color.red(color) + "," + Color.green(color) + "," + Color.blue(color) + ")")
                } else {
                    finish(t, false, "цвет не сохранён: карточка или значок удалены")
                }
            }
        }, SHADE_SETTLE_MS + 120L) // дать значку принять окончательный цвет после выезда шторки
    }

    private fun readColor(loc: Located, cb: (Int) -> Unit) {
        screenshot { bmp ->
            if (bmp == null) {
                cb(0)
            } else {
                val color = try { sampleTileColor(bmp, loc) } catch (e: Exception) { 0 }
                try { bmp.recycle() } catch (e: Exception) { }
                cb(color)
            }
        }
    }

    // ---------- обучение: «покажите, где плитка» ----------

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun showTeachOverlay(t: AutomationTask) {
        if (current !== t) return
        try {
            val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
            val root = FrameLayout(this)
            root.setBackgroundColor(0x44000000)
            val panel = LinearLayout(this)
            panel.orientation = LinearLayout.VERTICAL
            panel.setBackgroundColor(0xEE222222.toInt())
            panel.setPadding(dp(16), dp(14), dp(16), dp(14))
            panel.isClickable = true
            val tv = TextView(this)
            tv.text = if (AutomationCustom.isCustom(t.feature)) "Коснитесь значка, на который должно нажимать приложение («" + title(t.feature) + "») — оно запомнит, где он. Сам значок при этом не сработает."
                else "Коснитесь значка «" + title(t.feature) + "» в шторке — приложение запомнит, где он. Сама плитка при этом не сработает."
            tv.setTextColor(Color.WHITE)
            tv.textSize = 17f
            val cancel = Button(this)
            cancel.text = "Отмена"
            cancel.setOnClickListener { endTeach(t, null, null) }
            panel.addView(tv, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
            panel.addView(cancel, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
            val flp = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM)
            flp.bottomMargin = (screenH() * 0.10f).toInt()
            root.addView(panel, flp)
            root.setOnTouchListener { _, ev ->
                if (ev.action == MotionEvent.ACTION_UP) endTeach(t, ev.rawX, ev.rawY)
                true
            }
            val lp = WindowManager.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT
            )
            wm.addView(root, lp)
            overlay = root
            val to = Runnable { endTeach(t, null, null) }
            teachTimeout = to
            handler.postDelayed(to, TEACH_TIMEOUT_MS)
        } catch (e: Exception) {
            finish(t, false, "не удалось показать подсказку поверх шторки")
        }
    }

    private fun removeOverlay() {
        val v = overlay ?: return
        overlay = null
        try { (getSystemService(Context.WINDOW_SERVICE) as WindowManager).removeView(v) } catch (e: Exception) { }
        teachTimeout?.let { handler.removeCallbacks(it) }
        teachTimeout = null
    }

    /** Пользователь коснулся экрана ([x], [y]) или отменил (null). Запоминаем место плитки и признаки узла под пальцем. */
    private fun endTeach(t: AutomationTask, x: Float?, y: Float?) {
        if (overlay == null) return
        removeOverlay()
        if (x == null || y == null) {
            finish(t, false, "обучение отменено или время вышло")
            return
        }
        val w = screenW().toFloat()
        val h = screenH().toFloat()
        val hit = hitNode(x.toInt(), y.toInt())
        val target = if (hit != null) (clickableOf(hit) ?: hit) else null
        val id = target?.viewIdResourceName ?: ""
        val desc = (target?.contentDescription ?: hit?.contentDescription)?.toString() ?: ""
        val text = (target?.text ?: hit?.text)?.toString() ?: ""
        val cls = target?.className?.toString() ?: ""
        val tile = AutomationTiles.Tile(x / w, y / h, id, desc, text, cls)
        val how = if (id.isNotEmpty() || desc.isNotEmpty() || text.isNotEmpty()) "место и признаки значка" else "место на экране"
        val n = AutomationCustom.addTile(applicationContext, t.feature, tile)
        if (n > 0) {
            finish(t, true, "запомнил значок №" + n + " карточки «" + title(t.feature) + "» (" + how + ", " + (x / w * 100).toInt() + "% × " + (y / h * 100).toInt() + "%)")
        } else {
            finish(t, false, "значок не сохранён: карточка удалена или в ней уже " + AutomationCustom.MAX_TILES + " значков")
        }
    }

    /** Самый маленький видимый узел чужих окон под точкой ([x], [y]), у которого есть признаки или который нажимается. */
    private fun hitNode(x: Int, y: Int): AccessibilityNodeInfo? {
        var best: AccessibilityNodeInfo? = null
        var bestArea = Long.MAX_VALUE
        var fallback: AccessibilityNodeInfo? = null
        var fallbackArea = Long.MAX_VALUE
        val r = Rect()
        for (pass in 0..1) {
            for (root in roots(pass == 0)) {
                val q = ArrayDeque<AccessibilityNodeInfo>()
                q.add(root)
                var n = 0
                while (!q.isEmpty() && n < 1500) {
                    val nd = q.poll() ?: break
                    n++
                    nd.getBoundsInScreen(r)
                    if (r.contains(x, y)) {
                        val area = r.width().toLong() * r.height().toLong()
                        val informative = nd.isClickable || nd.viewIdResourceName != null || !nd.contentDescription.isNullOrEmpty() || !nd.text.isNullOrEmpty()
                        if (informative && area < bestArea) { best = nd; bestArea = area }
                        if (area < fallbackArea) { fallback = nd; fallbackArea = area }
                    }
                    for (i in 0 until nd.childCount) {
                        val ch = nd.getChild(i) ?: continue
                        q.add(ch)
                    }
                }
            }
            if (best != null) break
        }
        return best ?: fallback
    }

    // ---------- состояние ----------

    // ---------- поиск и нажатие ----------


    /** Корни окон для поиска: сначала окна не-приложений (шторка, центр управления), потом остальные; собственные окна приложения не берём никогда. */
    private fun roots(systemOnly: Boolean): List<AccessibilityNodeInfo> {
        val out = ArrayList<AccessibilityNodeInfo>()
        try {
            val ws = windows
            if (ws != null) {
                for (w in ws) {
                    if (w.type == AccessibilityWindowInfo.TYPE_ACCESSIBILITY_OVERLAY) continue
                    if (systemOnly && w.type == AccessibilityWindowInfo.TYPE_APPLICATION) continue
                    val r = w.root ?: continue
                    if (r.packageName?.toString() == packageName) continue
                    out.add(r)
                }
            }
        } catch (e: Exception) { }
        if (out.isEmpty() && !systemOnly) {
            val r = rootInActiveWindow
            if (r != null && r.packageName?.toString() != packageName) out.add(r)
        }
        return out
    }

    private fun nodeText(x: AccessibilityNodeInfo): String {
        val a = x.text?.toString() ?: ""
        val b = x.contentDescription?.toString() ?: ""
        return (a + " " + b).trim().lowercase()
    }

    private fun clickableOf(node: AccessibilityNodeInfo): AccessibilityNodeInfo? {
        var n: AccessibilityNodeInfo? = node
        var k = 0
        while (n != null && k < 6) {
            if (n.isClickable) return n
            n = n.parent
            k++
        }
        return null
    }

    /** Все видимые узлы чужих окон (до [limit]) — для поиска по признакам. */
    private fun allNodes(limit: Int): List<AccessibilityNodeInfo> {
        val out = ArrayList<AccessibilityNodeInfo>()
        for (pass in 0..1) {
            for (root in roots(pass == 0)) {
                val q = ArrayDeque<AccessibilityNodeInfo>()
                q.add(root)
                while (!q.isEmpty() && out.size < limit) {
                    val x = q.poll() ?: break
                    out.add(x)
                    for (i in 0 until x.childCount) {
                        val ch = x.getChild(i) ?: continue
                        q.add(ch)
                    }
                }
            }
            if (out.isNotEmpty()) break
        }
        return out
    }

    private fun center(nd: AccessibilityNodeInfo): Located {
        val r = Rect()
        (clickableOf(nd) ?: nd).getBoundsInScreen(r)
        return Located(nd, r.exactCenterX(), r.exactCenterY())
    }

    /** По признакам, запомненным при обучении: описание/надпись (самое близкое к запомненному месту) или id (если он один на экране или рядом с запомненным местом). */
    private fun findBySignature(tile: AutomationTiles.Tile): AccessibilityNodeInfo? {
        val nodes = allNodes(1500)
        val tx = tile.nx * screenW()
        val ty = tile.ny * screenH()
        val r = Rect()
        fun dist(nd: AccessibilityNodeInfo): Float {
            (clickableOf(nd) ?: nd).getBoundsInScreen(r)
            val dx = r.exactCenterX() - tx
            val dy = r.exactCenterY() - ty
            return Math.sqrt((dx * dx + dy * dy).toDouble()).toFloat()
        }
        val bySense = ArrayList<AccessibilityNodeInfo>()
        for (nd in nodes) {
            if (!nd.isVisibleToUser) continue
            val d = nd.contentDescription?.toString() ?: ""
            val t = nd.text?.toString() ?: ""
            val hit = (tile.desc.isNotEmpty() && (d.equals(tile.desc, true) || t.equals(tile.desc, true))) ||
                (tile.text.isNotEmpty() && (t.equals(tile.text, true) || d.equals(tile.text, true)))
            if (hit && clickableOf(nd) != null) bySense.add(nd)
        }
        if (bySense.isNotEmpty()) return bySense.minByOrNull { dist(it) }
        if (tile.id.isNotEmpty()) {
            val byId = nodes.filter { it.isVisibleToUser && it.viewIdResourceName == tile.id && clickableOf(it) != null }
            if (byId.size == 1) return byId[0]
            if (byId.size > 1) {
                val near = byId.minByOrNull { dist(it) }
                if (near != null && dist(near) < screenW() * 0.15f) return near
            }
        }
        return null
    }

    /** Поиск по названию (если у прошивки у плитки оно есть). */
    private fun findByLabels(labels: List<String>): AccessibilityNodeInfo? {
        for (nd in allNodes(900)) {
            val t = nodeText(nd)
            if (t.isNotEmpty() && t.length < 80 && labels.any { t.contains(it) } && clickableOf(nd) != null) return nd
        }
        return null
    }

    /** Плитка: по запомненным признакам → по названию → по запомненному месту. null — плитка не показана службе и по названию не находится. */

    /** То же для заданной плитки [tile] (может быть null) и названий [labels] (у собственных значков их нет). */
    private fun locateTileBy(tile: AutomationTiles.Tile?, labels: List<String>): Located? {
        if (tile != null) {
            val n = findBySignature(tile)
            if (n != null) return center(n)
        }
        if (labels.isNotEmpty()) {
            val byName = findByLabels(labels)
            if (byName != null) return center(byName)
        }
        if (tile != null) return Located(null, tile.nx * screenW(), tile.ny * screenH())
        return null
    }

    /** Нажатие: ACTION_CLICK по узлу; при повторе, отказе и для запомненного места — касание пальцем (dispatchGesture, Android 7+). */
    private fun tap(loc: Located, viaGesture: Boolean): Boolean {
        val node = loc.node
        if (node != null && !viaGesture) {
            val target = clickableOf(node) ?: node
            if (target.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return true
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            val p = Path()
            p.moveTo(loc.x, loc.y)
            val g = GestureDescription.Builder().addStroke(GestureDescription.StrokeDescription(p, 0L, 60L)).build()
            return dispatchPassing(g)
        }
        return false
    }

    /** Для «Что видит служба»: надписи и нажимаемые узлы чужих окон (id, класс, описание, место в % экрана). */
    private fun diagText(): String {
        val sb = StringBuilder()
        sb.append("шторка ").append(if (shadeLooksOpen()) "открыта" else "не определена").append(". ")
        sb.append("Режим в кармане: ").append(PocketMode.describe(applicationContext)).append(". ")
        val labels = LinkedHashSet<String>()
        val clicks = ArrayList<String>()
        val r = Rect()
        val w = screenW().toFloat()
        val h = screenH().toFloat()
        for (nd in allNodes(1500)) {
            val a = nd.text?.toString()?.trim() ?: ""
            val b = nd.contentDescription?.toString()?.trim() ?: ""
            if (a.isNotEmpty() && a.length < 40) labels.add(a)
            if (b.isNotEmpty() && b.length < 60) labels.add(b)
            if (nd.isClickable && clicks.size < 30) {
                nd.getBoundsInScreen(r)
                val id = (nd.viewIdResourceName ?: "").substringAfterLast('/')
                clicks.add((if (id.isEmpty()) "?" else id) + "|" + (nd.className?.toString() ?: "").substringAfterLast('.') + "|" + (if (b.isNotEmpty()) b else a) +
                    "@" + (r.exactCenterX() / w * 100).toInt() + "," + (r.exactCenterY() / h * 100).toInt())
            }
            if (labels.size >= 40 && clicks.size >= 30) break
        }
        sb.append("Надписи: ").append(if (labels.isEmpty()) "нет" else labels.take(40).joinToString(" | "))
        sb.append(". Нажимаемые (id|класс|описание@x%,y%): ").append(if (clicks.isEmpty()) "нет" else clicks.joinToString("; "))
        return sb.toString()
    }
}
