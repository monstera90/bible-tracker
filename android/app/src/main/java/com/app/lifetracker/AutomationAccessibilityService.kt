package com.app.lifetracker
// Версия: 1.0 (02.12) — служба доступности вкладки «Автоматизация»: по заданию ([AutomationRunner.request]) будит погашенный экран, открывает шторку быстрых настроек (GLOBAL_ACTION_QUICK_SETTINGS; у Xiaomi — «Центр управления»), находит плитку «Режим полёта» или «Точка доступа» по надписи, читает её состояние, нажимает (ACTION_CLICK, а при повторе — «касание пальцем» через dispatchGesture), проверяет результат и закрывает шторку; если экран был погашен — гасит его обратно. Состояние режима полёта читается из системы (Settings.Global), точки доступа — через WifiManager, сетевой интерфейс ap0/swlan0 или по плитке; когда состояние точки доступа прочитать нечем, вслепую НЕ нажимает (иначе можно выключить уже включённую). Служба ничего не сохраняет и никуда не отправляет: она ищет в шторке только надписи этих двух плиток. Откат: удалить файл, res/xml/automation_accessibility.xml, строки automation_* из values.xml и службу из AndroidManifest.xml.

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Path
import android.graphics.Rect
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import java.net.Inet4Address
import java.net.NetworkInterface
import java.util.ArrayDeque

/** Одно задание: [feature] — режим полёта / точка доступа / [AutomationRunner.DIAG], [turnOn] — какое состояние нужно, [source] — «по расписанию» или «вручную». */
class AutomationTask(val feature: String, val turnOn: Boolean, val source: String) {
    var attempt = 0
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
        val app = c.applicationContext
        if (feature != AutomationPlan.AIRPLANE && feature != AutomationPlan.HOTSPOT && feature != DIAG) return false
        val task = AutomationTask(feature, turnOn, source)
        val svc = AutomationAccessibilityService.instance
        if (svc != null) {
            svc.enqueue(task)
            return true
        }
        if (!AutomationAccessibilityService.isEnabledInSettings(app)) {
            AutomationSchedule.report(app, feature, turnOn, false, "служба доступности «LifeTracker: автоматизация» не включена в настройках телефона", source)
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
        private const val OPEN_MS = 900L
        private const val POLL_MS = 500L
        private const val POLL_MAX = 10
        private const val VERIFY_MS = 1000L
        private const val VERIFY_MAX = 7
        private const val MAX_ATTEMPTS = 3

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

    private val handler = Handler(Looper.getMainLooper())
    private val queue = ArrayDeque<AutomationTask>()
    private var current: AutomationTask? = null
    private var busy = false
    private var sessionOn = false
    private var shadeOpen = false
    private var screenWasOff = false
    private var wake: PowerManager.WakeLock? = null
    private var pollCount = 0
    private var verifyCount = 0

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
        handler.removeCallbacksAndMessages(null)
        releaseWake()
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        if (instance === this) instance = null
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
        handler.postDelayed({ begin(t) }, if (woke) WAKE_MS else 0L)
    }

    private fun finish(t: AutomationTask, ok: Boolean, text: String) {
        if (current !== t) return
        current = null
        try { AutomationSchedule.report(applicationContext, t.feature, t.turnOn, ok, text, t.source) } catch (e: Exception) { }
        handler.postDelayed({ startNext() }, 700L)
    }

    private fun title(feature: String): String = if (feature == AutomationPlan.AIRPLANE) "Режим полёта" else "Точка доступа"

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
            if (shadeStillVisible()) performGlobalAction(GLOBAL_ACTION_HOME)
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

    private fun openShade(): Boolean {
        if (shadeOpen) return true
        shadeOpen = performGlobalAction(GLOBAL_ACTION_QUICK_SETTINGS)
        return shadeOpen
    }

    // ---------- само переключение ----------

    private fun begin(t: AutomationTask) {
        if (current !== t) return
        pollCount = 0
        verifyCount = 0
        if (t.feature == AutomationRunner.DIAG) {
            if (!openShade()) { finish(t, false, "система не открыла шторку быстрых настроек"); return }
            handler.postDelayed({ finish(t, true, "в шторке видно: " + visibleLabels(60)) }, 1300L)
            return
        }
        val now = readActual(t.feature)
        if (now != null && now == t.turnOn) {
            finish(t, true, if (t.turnOn) "уже включён — нажимать не пришлось" else "уже выключен — нажимать не пришлось")
            return
        }
        if (!openShade()) { finish(t, false, "система не открыла шторку быстрых настроек"); return }
        handler.postDelayed({ findAndClick(t) }, OPEN_MS)
    }

    private fun findAndClick(t: AutomationTask) {
        if (current !== t) return
        val node = locateTile(t.feature)
        if (node == null) {
            pollCount++
            if (pollCount < POLL_MAX) {
                handler.postDelayed({ findAndClick(t) }, POLL_MS)
            } else {
                finish(t, false, "плитка «" + title(t.feature) + "» в шторке не найдена. Видно: " + visibleLabels(15))
            }
            return
        }
        val actual = readActual(t.feature)
        val known = actual ?: tileState(node)
        if (known == null) {
            // нажать вслепую нельзя: если функция уже в нужном состоянии, нажатие выключило бы её
            finish(t, false, "не могу определить, включена ли «" + title(t.feature) + "» (плитка не показывает состояние) — вслепую не нажимал. Нажмите «Что видит служба» и пришлите журнал")
            return
        }
        if (known == t.turnOn) {
            finish(t, true, if (t.turnOn) "уже включён" else "уже выключен")
            return
        }
        if (!clickNode(node, t.attempt >= 1)) {
            finish(t, false, "не удалось нажать на плитку «" + title(t.feature) + "»")
            return
        }
        verifyCount = 0
        handler.postDelayed({ verify(t) }, VERIFY_MS + 500L)
    }

    private fun verify(t: AutomationTask) {
        if (current !== t) return
        var state = readActual(t.feature)
        if (state == null) {
            val n = locateTile(t.feature)
            state = if (n != null) tileState(n) else null
        }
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
        if (t.contains("выкл") || t.contains("отключ") || t.contains("disabled") || Regex("\\boff\\b").containsMatchIn(t)) return false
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

    // ---------- поиск и нажатие ----------

    private fun labelsFor(feature: String): List<String> = if (feature == AutomationPlan.AIRPLANE) AIRPLANE_LABELS else HOTSPOT_LABELS

    /** Корни окон для поиска: сначала окна не-приложений (шторка, центр управления), потом остальные; собственное окно приложения не берём никогда. */
    private fun roots(systemOnly: Boolean): List<AccessibilityNodeInfo> {
        val out = ArrayList<AccessibilityNodeInfo>()
        try {
            val ws = windows
            if (ws != null) {
                for (w in ws) {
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

    private fun search(root: AccessibilityNodeInfo, labels: List<String>): AccessibilityNodeInfo? {
        val q = ArrayDeque<AccessibilityNodeInfo>()
        q.add(root)
        var seen = 0
        while (!q.isEmpty() && seen < 900) {
            val x = q.poll() ?: break
            seen++
            val t = nodeText(x)
            if (t.isNotEmpty() && t.length < 80 && labels.any { t.contains(it) } && clickableOf(x) != null) return x
            for (i in 0 until x.childCount) {
                val ch = x.getChild(i) ?: continue
                q.add(ch)
            }
        }
        return null
    }

    private fun locateTile(feature: String): AccessibilityNodeInfo? {
        val labels = labelsFor(feature)
        for (pass in 0..1) {
            for (r in roots(pass == 0)) {
                val hit = search(r, labels)
                if (hit != null) return hit
            }
        }
        return null
    }

    private fun shadeStillVisible(): Boolean =
        locateTile(AutomationPlan.AIRPLANE) != null || locateTile(AutomationPlan.HOTSPOT) != null

    /** Надписи узлов окон, кроме нашего (для сообщения об ошибке и для кнопки «Что видит служба»). */
    private fun visibleLabels(limit: Int): String {
        val seen = LinkedHashSet<String>()
        for (pass in 0..1) {
            for (r in roots(pass == 0)) {
                val q = ArrayDeque<AccessibilityNodeInfo>()
                q.add(r)
                var n = 0
                while (!q.isEmpty() && n < 900 && seen.size < limit) {
                    val x = q.poll() ?: break
                    n++
                    val a = x.text?.toString()?.trim() ?: ""
                    val b = x.contentDescription?.toString()?.trim() ?: ""
                    if (a.isNotEmpty() && a.length < 40) seen.add(a)
                    if (b.isNotEmpty() && b.length < 60 && b != a) seen.add(b)
                    for (i in 0 until x.childCount) {
                        val ch = x.getChild(i) ?: continue
                        q.add(ch)
                    }
                }
            }
            if (seen.isNotEmpty()) break
        }
        return if (seen.isEmpty()) "ничего (окна шторки службе недоступны)" else seen.joinToString(" | ")
    }

    /** Нажатие: ACTION_CLICK; при повторе или отказе — касание пальцем по центру плитки (dispatchGesture, Android 7+). */
    private fun clickNode(node: AccessibilityNodeInfo, viaGesture: Boolean): Boolean {
        val target = clickableOf(node) ?: node
        if (!viaGesture && target.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return true
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            val r = Rect()
            target.getBoundsInScreen(r)
            if (r.width() > 0 && r.height() > 0) {
                val p = Path()
                p.moveTo(r.exactCenterX(), r.exactCenterY())
                val g = GestureDescription.Builder().addStroke(GestureDescription.StrokeDescription(p, 0L, 60L)).build()
                return dispatchGesture(g, null, null)
            }
        }
        return false
    }
}
