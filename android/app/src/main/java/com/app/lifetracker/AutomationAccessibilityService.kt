package com.app.lifetracker
// Версия: 3.0 (03.12) — собственные карточки вкладки «Автоматизация» ([AutomationCustom]): задание `c:<id>` — открыть шторку и по очереди (пауза [CUSTOM_GAP_MS]) нажать на все значки карточки; «Добавить значок» запоминает значок в карточке; для событий тренировки перед началом пауза [AutomationTask.startDelayMs]. Откат: AutomationAccessibilityService.kt 2.0.
// Версия: 2.0 (03.12) — плитки без надписей и свайп справа от камеры. (1) У плиток «Режим полёта» и «Точка доступа» в «Центре управления» нет названий, а расположение у каждого своё: плитку один раз показывают («Показать плитку» → касание иконки в открытой шторке, [AutomationRunner.requestTeach]); запоминается место (доли экрана) и признаки узла ([AutomationTiles]). При переключении плитка ищется так: по признакам узла → по названию (если у прошивки оно есть) → по запомненному месту (касание пальцем через dispatchGesture). (2) Шторка открывается СВАЙПОМ вниз из правой части строки состояния — правее выреза камеры, в области значков связи и батареи (x ≈ 84% ширины), чтобы не попасть на плавающий остров, часы и плашки приложения; не вышло — запасной путь GLOBAL_ACTION_QUICK_SETTINGS. Открыта ли шторка, определяется по появлению большого окна не-приложения (экран блокировки, уже стоявший на экране, не считается). (3) Результат проверяется по системе (режим полёта — Settings.Global; точка доступа — WifiManager, интерфейс ap0/swlan0), по узлу плитки и по подписи, которую «Центр управления» показывает сверху после нажатия («Точка доступа откл.»); если состояние до нажатия неизвестно, нажатие делается и по результату при необходимости исправляется повторным. Откат: AutomationAccessibilityService.kt 1.0 (вместе с AutomationTiles.kt и методами automationTeach / automationTileClear).
// Версия: 1.0 (02.12) — служба доступности вкладки «Автоматизация»: по заданию будит экран, открывает шторку, находит плитку по надписи и нажимает, проверяет результат и закрывает шторку.

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.Rect
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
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

/**
 * Одно задание: [feature] — режим полёта / точка доступа / [AutomationRunner.DIAG], [turnOn] — какое состояние нужно, [source] — «по расписанию» или «вручную»,
 * [teach] — не переключать, а запомнить место плитки.
 */
class AutomationTask(val feature: String, val turnOn: Boolean, val source: String, val teach: Boolean = false) {
    var attempt = 0
    /** Пауза перед началом (для событий тренировки). */
    var startDelayMs = 0L
    /** Значки собственной карточки, которые нажимаются по очереди ([AutomationCustom]). */
    var steps: List<AutomationTiles.Tile> = emptyList()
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
        if (feature != AutomationPlan.AIRPLANE && feature != AutomationPlan.HOTSPOT && feature != DIAG && AutomationCustom.get(c, feature) == null) return false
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

    /** «Показать плитку»: шторка откроется, пользователь коснётся нужной иконки, служба запомнит её место. */
    fun requestTeach(c: Context, feature: String): Boolean {
        if (feature != AutomationPlan.AIRPLANE && feature != AutomationPlan.HOTSPOT && AutomationCustom.get(c, feature) == null) return false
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

        private const val WAKE_MS = 1200L
        private const val OPEN_MS = 1000L
        private const val POLL_MS = 500L
        private const val POLL_MAX = 10
        private const val VERIFY_FIRST_MS = 1500L
        private const val VERIFY_MS = 1000L
        private const val VERIFY_MAX = 7
        private const val MAX_ATTEMPTS = 3
        private const val TEACH_TIMEOUT_MS = 60_000L

        /** Пауза между нажатиями на значки собственной карточки: экран успевает принять нажатие. */
        private const val CUSTOM_GAP_MS = 350L

        /** Свайп вниз открывает шторку из правой части строки состояния: правее выреза камеры, на значках связи и батареи. */
        private const val SWIPE_X = 0.84f
        private const val SWIPE_END_Y = 0.62f

        val AIRPLANE_LABELS = listOf("режим полёта", "режим полета", "авиарежим", "в самолёте", "в самолете", "airplane", "aeroplane", "flight mode")
        val HOTSPOT_LABELS = listOf("точка доступа", "режим модема", "мобильная точка", "hotspot", "tethering")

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
    private var screenWasOff = false
    private var wake: PowerManager.WakeLock? = null
    private var pollCount = 0
    private var verifyCount = 0
    private val baseHeights = HashMap<Int, Int>()
    private var overlay: View? = null
    private var teachTimeout: Runnable? = null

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
        handler.removeCallbacksAndMessages(null)
        releaseWake()
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        removeOverlay()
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
        try { AutomationSchedule.report(applicationContext, t.feature, t.turnOn, ok, text, t.source) } catch (e: Exception) { }
        handler.postDelayed({ startNext() }, 700L)
    }

    private fun title(feature: String): String =
        if (AutomationCustom.isCustom(feature)) AutomationCustom.title(applicationContext, feature) else if (feature == AutomationPlan.AIRPLANE) "Режим полёта" else "Точка доступа"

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
        if (shadeOpen) {
            performGlobalAction(GLOBAL_ACTION_BACK)
            shadeOpen = false
        }
        handler.postDelayed({
            if (busy) return@postDelayed // пришло новое задание — сессия продолжается
            if (shadeLooksOpen()) performGlobalAction(GLOBAL_ACTION_HOME)
            handler.postDelayed({
                if (busy) return@postDelayed
                if (wasOff && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) performGlobalAction(GLOBAL_ACTION_LOCK_SCREEN)
                handler.postDelayed({
                    if (busy) return@postDelayed
                    releaseWake()
                    sessionOn = false
                }, 800L)
            }, 500L)
        }, 600L)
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
        val g = GestureDescription.Builder().addStroke(GestureDescription.StrokeDescription(p, 0L, 320L)).build()
        return try { dispatchGesture(g, null, null) } catch (e: Exception) { false }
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

    /** Открыть шторку и, когда она появилась, выполнить [action]. Сначала свайп, потом (если не вышло) системное действие. */
    private fun openThen(t: AutomationTask, action: () -> Unit) {
        if (shadeOpen && shadeLooksOpen()) {
            action()
            return
        }
        shadeOpen = false
        triedGlobal = false
        snapshotWindows()
        if (!swipeDown()) {
            triedGlobal = true
            performGlobalAction(GLOBAL_ACTION_QUICK_SETTINGS)
        }
        handler.postDelayed({ checkShade(t, action) }, OPEN_MS + 300L)
    }

    private fun checkShade(t: AutomationTask, action: () -> Unit) {
        if (current !== t) return
        if (shadeLooksOpen()) {
            shadeOpen = true
            action()
            return
        }
        if (!triedGlobal) {
            // свайп не открыл шторку (например, поверх строки состояния окно, которое не пропускает касание) — просим систему
            triedGlobal = true
            performGlobalAction(GLOBAL_ACTION_QUICK_SETTINGS)
            handler.postDelayed({ checkShade(t, action) }, 1100L)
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
        verifyCount = 0
        if (t.teach) {
            openThen(t) { showTeachOverlay(t) }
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
        val now = readActual(t.feature)
        if (now != null && now == t.turnOn) {
            finish(t, true, if (t.turnOn) "уже включён — нажимать не пришлось" else "уже выключен — нажимать не пришлось")
            return
        }
        openThen(t) { findAndClick(t) }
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
            finish(t, true, "нажато значков: " + tiles.size)
            return
        }
        val loc = locateTileBy(tiles[idx], emptyList())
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
        if (!tap(loc, false)) {
            finish(t, false, "не удалось нажать на значок №" + (idx + 1) + " (нажато " + idx + " из " + tiles.size + ")")
            return
        }
        pollCount = 0
        handler.postDelayed({ customStep(t, idx + 1) }, CUSTOM_GAP_MS)
    }

    private fun findAndClick(t: AutomationTask) {
        if (current !== t) return
        val loc = locateTile(t.feature)
        if (loc == null) {
            pollCount++
            if (pollCount < POLL_MAX) {
                handler.postDelayed({ findAndClick(t) }, POLL_MS)
            } else {
                finish(t, false, "плитка «" + title(t.feature) + "» не найдена: покажите её приложению кнопкой «Показать плитку» на вкладке «Автоматизация»")
            }
            return
        }
        if (loc.node == null && !shadeLooksOpen()) {
            // место известно, но убедиться, что шторка открыта, нельзя — на экране может быть что-то другое, вслепую не касаемся
            pollCount++
            if (pollCount < POLL_MAX) {
                handler.postDelayed({ findAndClick(t) }, POLL_MS)
            } else {
                finish(t, false, "шторка быстрых настроек не открылась (возможно, поверх строки состояния окно, не пропускающее свайп) — плитку не нажимал")
            }
            return
        }
        val actual = readActual(t.feature)
        val known = actual ?: loc.node?.let { tileState(it) }
        if (known != null && known == t.turnOn) {
            finish(t, true, if (t.turnOn) "уже включён" else "уже выключен")
            return
        }
        // known == null: состояние до нажатия неизвестно — нажимаем, а результат проверит [verify] (при ошибке нажмёт ещё раз)
        if (!tap(loc, t.attempt >= 1)) {
            finish(t, false, "не удалось нажать на плитку «" + title(t.feature) + "»")
            return
        }
        verifyCount = 0
        handler.postDelayed({ verify(t) }, VERIFY_FIRST_MS)
    }

    private fun verify(t: AutomationTask) {
        if (current !== t) return
        var state = readActual(t.feature)
        if (state == null) {
            val l = locateTile(t.feature)
            val n = l?.node
            state = if (n != null) tileState(n) else null
        }
        if (state == null) state = bannerState(t.feature) // подпись сверху шторки после нажатия, например «Точка доступа откл.»
        if (state == null) {
            finish(t, true, "нажато, но результат проверить не удалось (состояние не читается)")
            return
        }
        if (state == t.turnOn) {
            finish(t, true, if (t.turnOn) "включён" else "выключен")
            return
        }
        verifyCount++
        if (verifyCount < VERIFY_MAX) {
            handler.postDelayed({ verify(t) }, VERIFY_MS)
            return
        }
        t.attempt++
        if (t.attempt < MAX_ATTEMPTS) {
            pollCount = 0
            handler.postDelayed({ findAndClick(t) }, POLL_MS)
            return
        }
        finish(t, false, "нажал на плитку «" + title(t.feature) + "» " + t.attempt + " раз(а), но состояние не изменилось")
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
        if (AutomationCustom.isCustom(t.feature)) {
            val n = AutomationCustom.addTile(applicationContext, t.feature, tile)
            if (n > 0) {
                finish(t, true, "запомнил значок №" + n + " карточки «" + title(t.feature) + "» (" + how + ", " + (x / w * 100).toInt() + "% × " + (y / h * 100).toInt() + "%)")
            } else {
                finish(t, false, "значок не сохранён: карточка удалена или в ней уже " + AutomationCustom.MAX_TILES + " значков")
            }
            return
        }
        AutomationTiles.set(applicationContext, t.feature, tile)
        finish(t, true, "запомнил плитку «" + title(t.feature) + "» (" + how + ", " + (x / w * 100).toInt() + "% × " + (y / h * 100).toInt() + "%)")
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

    /** Фактическое состояние; null — прочитать нечем. */
    private fun readActual(feature: String): Boolean? {
        if (feature == AutomationPlan.AIRPLANE) {
            return try { Settings.Global.getInt(contentResolver, Settings.Global.AIRPLANE_MODE_ON, 0) != 0 } catch (e: Exception) { null }
        }
        return hotspotState()
    }

    /** Точка доступа: ответ WifiManager, если система его отдаёт; иначе «включена», если виден поднятый интерфейс ap0/swlan0; иначе null (не определено, а не «выключена»). */
    private fun hotspotState(): Boolean? {
        try {
            val wm = applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
            val r = wm.javaClass.getMethod("isWifiApEnabled").invoke(wm)
            if (r is Boolean) return r
        } catch (e: Throwable) { }
        try {
            val re = Regex("^(ap|swlan|softap)[0-9]*$")
            val en = NetworkInterface.getNetworkInterfaces()
            while (en != null && en.hasMoreElements()) {
                val ni = en.nextElement()
                val name = ni.name ?: continue
                if (!re.matches(name) || !ni.isUp) continue
                val addrs = ni.inetAddresses
                while (addrs.hasMoreElements()) {
                    val a = addrs.nextElement()
                    if (a is Inet4Address && !a.isLoopbackAddress) return true
                }
            }
        } catch (e: Throwable) { }
        return null
    }

    private fun parseOnOff(s: String?): Boolean? {
        if (s.isNullOrBlank()) return null
        val t = s.lowercase()
        if (t.contains("выкл") || t.contains("откл") || t.contains("disabled") || Regex("\\boff\\b").containsMatchIn(t)) return false
        if (t.contains("вкл") || t.contains("enabled") || t.contains("active") || Regex("\\bon\\b").containsMatchIn(t)) return true
        return null
    }

    /** Состояние плитки: галочка, описание состояния, описание или надпись («Вкл» / «Выкл»); null — плитка его не показывает. */
    private fun tileState(node: AccessibilityNodeInfo): Boolean? {
        val holder = clickableOf(node) ?: node
        val list = ArrayList<AccessibilityNodeInfo>()
        var n: AccessibilityNodeInfo? = node
        var k = 0
        while (n != null && k < 4) {
            list.add(n)
            n = n.parent
            k++
        }
        collect(holder, list, 40)
        for (x in list) if (x.isCheckable) return x.isChecked
        for (x in list) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val r = parseOnOff(x.stateDescription?.toString())
                if (r != null) return r
            }
            val r2 = parseOnOff(x.contentDescription?.toString())
            if (r2 != null) return r2
        }
        for (x in list) {
            val r3 = parseOnOff(x.text?.toString())
            if (r3 != null) return r3
        }
        return null
    }

    /** Подпись сверху шторки после нажатия («Точка доступа откл.», «Режим полёта вкл.»): читается среди текстов чужих окон. */
    private fun bannerState(feature: String): Boolean? {
        val labels = labelsFor(feature)
        for (pass in 0..1) {
            for (root in roots(pass == 0)) {
                val q = ArrayDeque<AccessibilityNodeInfo>()
                q.add(root)
                var n = 0
                while (!q.isEmpty() && n < 900) {
                    val x = q.poll() ?: break
                    n++
                    val t = nodeText(x)
                    if (t.isNotEmpty() && t.length < 60 && labels.any { t.contains(it) }) {
                        val r = parseOnOff(t)
                        if (r != null) return r
                    }
                    for (i in 0 until x.childCount) {
                        val ch = x.getChild(i) ?: continue
                        q.add(ch)
                    }
                }
            }
        }
        return null
    }

    // ---------- поиск и нажатие ----------

    private fun labelsFor(feature: String): List<String> = if (feature == AutomationPlan.AIRPLANE) AIRPLANE_LABELS else HOTSPOT_LABELS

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

    /** Складывает в [out] до [limit] узлов поддерева [root] (в ширину). */
    private fun collect(root: AccessibilityNodeInfo, out: MutableList<AccessibilityNodeInfo>, limit: Int) {
        val q = ArrayDeque<AccessibilityNodeInfo>()
        q.add(root)
        var added = 0
        while (!q.isEmpty() && added < limit) {
            val x = q.poll() ?: break
            if (x !== root) { out.add(x); added++ }
            for (i in 0 until x.childCount) {
                val ch = x.getChild(i) ?: continue
                q.add(ch)
            }
        }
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
    private fun locateTile(feature: String): Located? =
        locateTileBy(AutomationTiles.get(applicationContext, feature), labelsFor(feature))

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
            return try { dispatchGesture(g, null, null) } catch (e: Exception) { false }
        }
        return false
    }

    /** Для «Что видит служба»: надписи и нажимаемые узлы чужих окон (id, класс, описание, место в % экрана). */
    private fun diagText(): String {
        val sb = StringBuilder()
        sb.append("шторка ").append(if (shadeLooksOpen()) "открыта" else "не определена").append(". ")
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
