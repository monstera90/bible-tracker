package com.app.lifetracker
// Версия: 5.4 (09.12) — служба «зависла»: включена в настройках, но не работает ([AutomationSchedule.markStuck]). Признаки: (1) система не соединила службу за [SERVICE_WAIT_MS] ([AutomationRunner.expire]); (2) задание не удалось, а служба не видит ни одного окна ([windows] пусто) или система отклонила жест ([gestureRejected]). Тогда приложение просит выключить и снова включить разрешение (окно при входе, уведомление для расписания и событий, подсказка на вкладке); в журнале к записи дописывается пояснение. Признак снимается при новом соединении службы и после любого успешного задания. Откат: AutomationAccessibilityService.kt 5.3.
// Версия: 5.3 (07.12) — [findSystemClockRect]: служба находит системные часы в строке состояния (узел SystemUI `clock` или время «ЧЧ:ММ» в самой верхней полосе экрана) и отдаёт их прямоугольник плавающим часам ([FloatingClockService]), чтобы плашка встала точно над ними. Откат: AutomationAccessibilityService.kt 5.2.
// Версия: 5.2 (04.12) — состояние значка «Включить» / «Выключить» берётся у системы, а не по цвету ([AutomationSystemState]): значок опознаётся по подписи (Wi-Fi, точка доступа, Bluetooth, мобильные данные, геолокация, режим полёта, энергосбережение, «не беспокоить», без звука, NFC, автояркость, режим чтения, тёмный режим), его состояние читается через API системы — не зависит от обоев, темы и прошивки. После нажатия состояние перепроверяется ([verifyState]): не сменилось — для быстрых значков одно повторное нажатие, для медленных (точка доступа, мобильные данные, без звука) честный отказ в журнале; журнал пишет «по системе». Не опознанный значок или состояние, которое система не сообщает, — как раньше (значок → цвет). «Что видит служба» теперь показывает состояния по системе, подписи внутри безымянных значков и их stateDescription / отметку. Откат: AutomationAccessibilityService.kt 5.1 (и удалить AutomationSystemState.kt).
// Версия: 5.1 (04.12) — (1) «уже в нужном состоянии», хотя точка доступа была выключена: в тёмной шторке значок читался по одной насыщенности цвета, а полупрозрачный выключенный значок берёт оттенок обоев (журнал: цвет 69,90,49 — зелёный фон — принят за «включён»). Теперь [classifyDark] смотрит ещё и на оттенок: «включён» — только оттенок, близкий к запомненному акцентному ([DARK_HUE_TOL]) и насыщенность ≥ 0,40; чужой оттенок (обои) — «выключен»; без запомненного акцента нужна насыщенность ≥ 0,50, иначе «не уверены» (значок не нажимается). (2) В журнале по расписанию время — запланированное (07:00), а не момент окончания работы (раньше писалось, когда служба закончила: шторка, снимки, повторы); если будильник опоздал или работа шла долго, это дописывается в конце записи. Откат: AutomationAccessibilityService.kt 5.0 и AutomationSchedule.kt до этой правки.
// Версия: 5.0 (03.12) — убраны ожидания: (1) шторка считается открытой, как только в ней виден нужный значок ([tileVisible]), а не только когда система покажет её окно (на экране блокировки окно определялось не сразу, и служба ждала до 2,5 с); (2) если свайп не открыл шторку, он повторяется через 0,45 с (раньше 1,3 с ждали и только потом просили систему); (3) опрос шторки и значка каждые 40 мс (было 100 и 150), пробуждение экрана 400→150 мс, первая проверка шторки 130→60 мс. Откат: AutomationAccessibilityService.kt 4.9.
// Версия: 4.9 (03.12) — (1) «уже в нужном состоянии», хотя значок был в другом: тёмная шторка читалась по цвету одного снимка (во время анимации шторки цвет «плывёт»). Теперь сначала берётся состояние из самого значка ([nodeState]: stateDescription / checked), цвет — только если значок его не отдаёт; результат «по тёмной шторке» подтверждается вторым снимком; в журнал пишется, чем определено состояние и какой был цвет; (2) быстрее: шторка закрывается системным действием «убрать шторку» (Android 12+) вместо свайпа, пробуждение экрана 900→400 мс, открытие шторки и её выезд — короче. Откат: AutomationAccessibilityService.kt 4.8.
// Версия: 4.8 (03.12) — «Включить»/«Выключить» не срабатывали по расписанию (вручную работали): цвет значка зависит от фона и темы шторки (на экране блокировки она тёмная: журнал 36,62,117 и 45,44,44 против запомненных светлых 212,201,224 и 132,129,136), плюс шторка анимируется после пробуждения. Теперь: (1) запасное определение по насыщенности и оттенку ([classifyChroma]) и для тёмной шторки ([classifyDark]: тёмный значок с насыщенностью ≥0,30 — включён, ≤0,12 — выключен); (2) при неудаче чтение повторяется до [STATE_RETRIES] раз без добавленных пауз; (3) в журнал пишется причина (код ошибки снимка или найденный и запомненные цвета); (4) шторка закрывается быстрее: если экран будили, он гасится сразу (шторка уберётся сама), иначе свайп 220→120 мс, частые проверки закрытия, без пауз после закрытия и после последнего значка. Откат: AutomationAccessibilityService.kt 4.7.
// Версия: 4.7 (03.12) — при соединении служба отмечает «разрешение было выдано» ([AutomationSchedule.markGranted]) и убирает уведомление «служба отключена»; при отсоединении ([onUnbind]) — [AutomationSchedule.onServiceUnbound]: если службу выключили, а карточки включены, приложение напомнит включить её снова. Откат: AutomationAccessibilityService.kt 4.6.
// Версия: 4.6 (03.12) — (1) цвета «включён» / «выключен» общие на всю вкладку ([AutomationSchedule.stateColor]): «Запомнить цвет» ([AutomationRunner.requestColorLearn]) открывает шторку, пользователь касается значка в нужном состоянии, служба снимает его цвет и закрывает шторку (раньше цвет привязывался к значку карточки). (2) Шторка после «Добавить значок» и «Запомнить цвет» закрывается надёжнее ([closeShade]): после каждого свайпа несколько проверок подряд (шторка успевает доехать вверх), три разных свайпа, и только если все не помогли — «назад» (лишь пока шторка действительно открыта). Откат: AutomationAccessibilityService.kt 4.5.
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
import android.app.KeyguardManager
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
    /** «Запомнить цвет»: пользователь касается значка шторки, который сейчас в состоянии [turnOn] (true — включён); служба запоминает общий цвет этого состояния. */
    var learnColor = false
    /** Итоги нажатий собственной карточки: нажато и пропущено (значок уже был в нужном состоянии). */
    var pressed = 0
    var skipped = 0
    /** Чем определено состояние каждого значка (для журнала). */
    var detail = ""
    val createdAt: Long = System.currentTimeMillis()
    /** Запланированное время действия («по расписанию»): в журнале показывается оно, а не момент окончания работы. 0 — не задано. */
    var dueAt = 0L
}

/** Точка входа для расписания и страницы: ставит задание службе доступности (если её ещё не поднял процесс — ждёт до [SERVICE_WAIT_MS]). */
object AutomationRunner {
    const val DIAG = "diag"
    /** Ключ задания «запомнить цвет» в журнале. */
    const val COLORS = "colors"
    private const val SERVICE_WAIT_MS = 25_000L

    private val pending = ArrayList<AutomationTask>()
    private val handler by lazy { Handler(Looper.getMainLooper()) }

    /** true — задание принято (служба работает или вот-вот запустится); false — отказ, причина записана в журнал. */
    fun request(c: Context, feature: String, turnOn: Boolean, source: String, dueAt: Long = 0L): Boolean {
        if (feature != DIAG && AutomationCustom.get(c, feature) == null) return false
        val task = AutomationTask(feature, turnOn, source)
        task.dueAt = dueAt
        return submit(c, task)
    }

    /** Собственная карточка ([AutomationCustom]): нажать по очереди на все её значки. [source] — «по расписанию», «по событию» или «вручную» («Проверить»). */
    fun requestCustom(c: Context, id: String, source: String): Boolean {
        val key = AutomationCustom.keyOf(id)
        if (AutomationCustom.get(c, key) == null) return false
        val task = AutomationTask(key, true, source)
        if (source == AutomationCustom.SOURCE_EVENT) task.startDelayMs = AutomationCustom.EVENT_DELAY_MS
        return submit(c, task)
    }

    /** «Запомнить цвет»: шторка откроется, пользователь коснётся значка, который сейчас в состоянии [on] (true — включён), служба по снимку экрана запомнит цвет (общий для всех значков). */
    fun requestColorLearn(c: Context, on: Boolean): Boolean {
        val task = AutomationTask(COLORS, on, AutomationSchedule.SOURCE_MANUAL)
        task.learnColor = true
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
            AutomationSchedule.markStuck(app, "система не запустила службу", false)
            AutomationSchedule.report(app, t.feature, t.turnOn, false, "служба доступности включена, но система её не запустила — выключите и снова включите её в настройках доступности", t.source)
            if (t.source == AutomationCustom.SOURCE_EVENT) AutomationSchedule.markStuck(app, "система не запустила службу", true)
        }
    }
}

class AutomationAccessibilityService : AccessibilityService() {

    companion object {
        @Volatile var instance: AutomationAccessibilityService? = null

        private const val WAKE_MS = 150L
        /** Первая проверка шторки после свайпа (сам свайп идёт [SWIPE_DOWN_MS]) и дальше опрос с этим шагом. */
        private const val SHADE_FIRST_MS = 60L
        private const val SHADE_POLL_MS = 40L
        /** Сколько ждать шторку после свайпа, прежде чем просить систему ([GLOBAL_ACTION_QUICK_SETTINGS]), и после этой просьбы. */
        private const val SHADE_SWIPE_WAIT_MS = 450L
        private const val SHADE_GLOBAL_WAIT_MS = 600L
        /** Шторка найдена: дать ей закончить выезд, прежде чем искать значки. */
        private const val SHADE_SETTLE_MS = 30L
        private const val POLL_MS = 40L
        private const val POLL_MAX = 120
        private const val SWIPE_DOWN_MS = 130L
        private const val SWIPE_UP_MS = 120L

        /** Снимки экрана система разрешает не чаще чем раз в ~333 мс: свой зазор с запасом. */
        private const val SHOT_GAP_MS = 380L
        private const val SHOT_RETRIES = 4
        /** Чтение состояния значка: сколько раз перечитать, если не удалось определить (шторка ещё анимируется, фон за ней меняется), и пауза между чтениями. */
        private const val STATE_RETRIES = 3
        private const val STATE_RETRY_MS = 0L
        /** Запасное определение по насыщенности: включённый и выключенный цвета должны отличаться по насыщенности хотя бы на столько (0…1). */
        private const val MIN_SAT_SEP = 0.15f
        /** Цвета «включён» и «выключен» должны отличаться хотя бы на столько (расстояние в RGB, 0…441). */
        private const val MIN_COLOR_SEP = 30f
        /** Тёмная шторка: насколько оттенок значка может отличаться от запомненного оттенка «включён» (градусы), чтобы считаться акцентным, а не цветом обоев. */
        private const val DARK_HUE_TOL = 75f
        private const val TEACH_TIMEOUT_MS = 60_000L
        /** Проверка состояния по системе после нажатия: шаг опроса. */
        private const val VERIFY_POLL_MS = 150L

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
        /** Третий заход: правая часть экрана, короче и выше (если шторка занимает не весь экран и низ уже за её пределами). */
        private const val SWIPE_UP3_X = 0.84f
        private const val SWIPE_UP3_FROM_Y = 0.55f
        private const val SWIPE_UP3_TO_Y = 0.03f
        /** Попыток закрыть шторку (последняя — «назад»), проверок после каждой и шаг между ними. */
        private const val CLOSE_ATTEMPTS = 4
        private const val CLOSE_CHECKS = 4
        private const val CLOSE_CHECK_MS = 80L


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
    /** Код ошибки последнего снимка (-1 — ошибки не было) и причина последней неудачи определения состояния значка — для журнала. */
    private var lastShotError = -1
    private var lastStateNote = ""
    private var lastStateHow = ""
    private var reswiped = false
    private var screenWasOff = false
    private var wake: PowerManager.WakeLock? = null
    private var pollCount = 0
    /** Система отклонила жест (dispatchGesture вернул false или бросил исключение) во время текущего задания — признак зависшей службы. */
    private var gestureRejected = false
    private val baseHeights = HashMap<Int, Int>()
    private var overlay: View? = null
    private var teachTimeout: Runnable? = null
    private var blocker: View? = null
    private var blockerParams: WindowManager.LayoutParams? = null
    private var blockerWatchdog: Runnable? = null

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
        AutomationSchedule.markGranted(applicationContext)
        AutomationSchedule.clearAccessLost(applicationContext)
        AutomationSchedule.clearStuck(applicationContext) // соединилась заново (в том числе после «выключить и включить») — подсказка больше не нужна
        gestureRejected = false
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
        try { AutomationSchedule.onServiceUnbound(applicationContext) } catch (e: Exception) { }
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
        gestureRejected = false
        if (!t.teach && !t.learnColor && AutomationSchedule.blockTouch(applicationContext)) showBlocker() else removeBlocker()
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
        var note = if (!ok && !t.teach && !t.learnColor && PocketMode.isOn(applicationContext)) " · включён режим в кармане — он мешает нажатиям, выключите его" else ""
        if (!t.teach && !t.learnColor) {
            if (ok) {
                AutomationSchedule.clearStuck(applicationContext) // задание прошло — служба в порядке
            } else {
                val why = brokenReason()
                if (why != null) {
                    // для расписания уведомление пошлёт сам журнал ([AutomationSchedule.report]); для события — отдельное; вручную человек видит вкладку
                    AutomationSchedule.markStuck(applicationContext, why, t.source == AutomationCustom.SOURCE_EVENT)
                    note += " · служба работает неправильно (" + why + ") — выключите её в настройках доступности и включите снова"
                }
            }
        }
        var timing = ""
        if (t.dueAt > 0L) {
            val now = System.currentTimeMillis()
            val late = (t.createdAt - t.dueAt) / 1000L
            val took = (now - t.createdAt) / 1000L
            if (late >= 30L) timing += " · будильник сработал на " + late + " с позже"
            if (took >= 30L) timing += " · выполнялось " + took + " с"
        }
        try { AutomationSchedule.report(applicationContext, t.feature, t.turnOn, ok, text + note + timing, t.source, t.dueAt) } catch (e: Exception) { }
        handler.postDelayed({ startNext() }, 20L)
    }

    private fun title(feature: String): String =
        if (AutomationCustom.isCustom(feature)) AutomationCustom.title(applicationContext, feature) else if (feature == AutomationRunner.COLORS) "Цвета значков" else "Что видит служба"

    // ---------- экран ----------

    /**
     * Служба зависла? Причина или null. Зависшая служба соединена, но система не отдаёт ей окна (список окон пуст — а с включённым экраном
     * в нём всегда есть хотя бы строка состояния или экран блокировки) либо отклоняет её жесты.
     */
    private fun brokenReason(): String? {
        if (gestureRejected) return "система отклоняет жесты"
        return try {
            val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
            if (!pm.isInteractive) return null // экран погашен — пустой список окон нормален
            val ws = windows
            if (ws == null || ws.isEmpty()) "служба не видит окон экрана" else null
        } catch (e: Exception) {
            "служба не видит окон экрана"
        }
    }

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
        if (wasOff && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            // экран будили — гасим сразу: при выключении экрана система сама убирает шторку, закрывать её свайпом незачем
            shadeOpen = false
            performGlobalAction(GLOBAL_ACTION_LOCK_SCREEN)
            handler.postDelayed({
                if (busy) return@postDelayed
                releaseWake()
                removeBlocker()
                sessionOn = false
            }, 300L)
            return
        }
        if (shadeOpen || shadeLooksOpen()) closeShade(if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) -1 else 0) { afterClose(wasOff) } else afterClose(wasOff)
    }

    /**
     * Закрыть шторку и проверить, что она закрылась. Попытки: 0 — свайп вверх по правой части экрана (обратный жест тому, которым она открывалась),
     * 1 — по центру, 2 — по правой части, но короче и выше, 3 — «назад» (только если шторка всё ещё открыта: тогда «назад» закрывает именно её).
     * После каждой попытки шторке дают время доехать вверх: несколько проверок подряд ([verifyClosed]), а не одна — иначе анимация закрытия принималась за «не закрылась».
     */
    private fun closeShade(attempt: Int, done: () -> Unit) {
        if (busy) return // пришло новое задание — сессия и шторка продолжаются
        if (attempt >= CLOSE_ATTEMPTS) {
            shadeOpen = false
            done()
            return
        }
        val ok = when (attempt) {
            -1 -> performGlobalAction(GLOBAL_ACTION_DISMISS_NOTIFICATION_SHADE) // Android 12+: система сама убирает шторку, без жеста
            0 -> swipeUp(SWIPE_UP_X, SWIPE_UP_FROM_Y, SWIPE_UP_TO_Y)
            1 -> swipeUp(SWIPE_UP2_X, SWIPE_UP2_FROM_Y, SWIPE_UP2_TO_Y)
            2 -> swipeUp(SWIPE_UP3_X, SWIPE_UP3_FROM_Y, SWIPE_UP3_TO_Y)
            else -> performGlobalAction(GLOBAL_ACTION_BACK)
        }
        if (!ok && attempt < 0) { closeShade(attempt + 1, done); return } // не вышло — сразу свайп
        handler.postDelayed({ verifyClosed(attempt, 0, done) }, if (attempt < 0) 60L else if (ok) SWIPE_UP_MS + 60L else 40L)
    }

    private fun verifyClosed(attempt: Int, check: Int, done: () -> Unit) {
        if (busy) return
        if (!shadeLooksOpen()) {
            shadeOpen = false
            done()
            return
        }
        if (check < CLOSE_CHECKS) {
            handler.postDelayed({ verifyClosed(attempt, check + 1, done) }, CLOSE_CHECK_MS)
        } else {
            closeShade(attempt + 1, done)
        }
    }

    /** Шторка закрыта: погасить экран, если его будили. */
    private fun afterClose(wasOff: Boolean) {
        handler.postDelayed({
            if (busy) return@postDelayed // пришло новое задание — сессия продолжается
            if (wasOff && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) performGlobalAction(GLOBAL_ACTION_LOCK_SCREEN)
            releaseWake()
            removeBlocker()
            sessionOn = false
        }, 40L)
    }

    // ---------- шторка: свайп справа от камеры ----------

    private fun screenW(): Int = resources.displayMetrics.widthPixels
    private fun screenH(): Int = resources.displayMetrics.heightPixels

    private fun statusBarHeight(): Int {
        val id = resources.getIdentifier("status_bar_height", "dimen", "android")
        val h = if (id > 0) resources.getDimensionPixelSize(id) else 0
        return if (h > 0) h else (screenH() * 0.03f).toInt()
    }

    /**
     * Прямоугольник системных часов в строке состояния (px экрана) или null, если не нашли. Ищется в окнах не-приложений: узел с id
     * `…:id/clock` (SystemUI, MIUI / HyperOS) либо надпись вида «12:34» / «12:34 PM» в верхней полосе экрана. Зовётся не с главного потока.
     */
    fun findSystemClockRect(): Rect? {
        val sb = statusBarHeight()
        val limitY = maxOf(sb * 2, dp(56))
        val timeRe = Regex("^\\s*\\d{1,2}[:.]\\d{2}(\\s?[AaPp]\\.?[Mm]\\.?)?\\s*$")
        var byId: Rect? = null
        var byText: Rect? = null
        try {
            for (root in roots(true)) {
                val q = ArrayDeque<AccessibilityNodeInfo>()
                q.add(root)
                var seen = 0
                while (!q.isEmpty() && seen < 600) {
                    val x = q.poll() ?: break
                    seen++
                    val r = Rect()
                    x.getBoundsInScreen(r)
                    if (r.width() > 0 && r.height() > 0 && r.top < limitY && r.bottom <= limitY * 2) {
                        val id = x.viewIdResourceName ?: ""
                        val txt = (x.text?.toString() ?: "")
                        if (id.endsWith(":id/clock") && r.width() < screenW() / 2) {
                            if (byId == null || r.left < byId.left) byId = Rect(r)
                        } else if (txt.isNotEmpty() && txt.length <= 10 && timeRe.matches(txt) && r.width() < screenW() / 3) {
                            if (byText == null || r.left < byText.left) byText = Rect(r)
                        }
                    }
                    // вглубь идём только по узлам, которые начинаются в верхней полосе (шторка и окна приложений нас не интересуют)
                    if (r.top < limitY) {
                        for (i in 0 until x.childCount) {
                            val ch = x.getChild(i) ?: continue
                            q.add(ch)
                        }
                    }
                }
                if (byId != null) break
            }
        } catch (e: Exception) { }
        return byId ?: byText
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
        if (!ok) { setBlockerTouchable(true); gestureRejected = true }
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
        reswiped = false
        snapshotWindows()
        shadeSince = SystemClock.uptimeMillis()
        if (!swipeDown()) {
            triedGlobal = true
            performGlobalAction(GLOBAL_ACTION_QUICK_SETTINGS)
        }
        handler.postDelayed({ checkShade(t, action) }, SHADE_FIRST_MS)
    }

    /** В шторке уже виден первый значок задания: шторка открыта, даже если система ещё не показала её окно. */
    private fun tileVisible(t: AutomationTask): Boolean =
        try { t.steps.isNotEmpty() && locateTileBy(t.steps[0], emptyList())?.node != null } catch (e: Exception) { false }

    private fun checkShade(t: AutomationTask, action: () -> Unit) {
        if (current !== t) return
        if (shadeLooksOpen() || tileVisible(t)) {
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
            if (!reswiped) {
                // свайп мог не дойти (экран ещё просыпался) — повторяем его, а не ждём
                reswiped = true
                shadeSince = SystemClock.uptimeMillis()
                swipeDown()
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
        if (t.teach || t.learnColor) {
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

    private fun keyguardLocked(): Boolean =
        try { (getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager).isKeyguardLocked } catch (e: Exception) { false }

    private fun customStep(t: AutomationTask, idx: Int) {
        if (current !== t) return
        val tiles = t.steps
        if (idx >= tiles.size) {
            val skip = if (t.skipped > 0) ", уже в нужном состоянии: " + t.skipped else ""
            finish(t, true, "нажато значков: " + t.pressed + skip + t.detail)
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
        // известный значок (Bluetooth, режим полёта…) — состояние у самой системы: не зависит от цвета, обоев и темы
        val kind = AutomationSystemState.kindOf(tileLabels(tile, loc))
        if (kind != null) {
            val sys = AutomationSystemState.read(applicationContext, kind)
            if (sys >= 0) {
                t.detail += " · №" + (idx + 1) + ": " + AutomationSystemState.title(kind) + " " + (if (sys == 1) "включён" else "выключен") + " (по системе)"
                if ((sys == 1) == want) {
                    t.skipped++
                    handler.postDelayed({ customStep(t, idx + 1) }, 40L)
                } else {
                    pressVerified(t, idx, loc, kind, want, 0)
                }
                return
            }
        }
        if (!colorsReady()) {
            finish(t, false, "значок №" + (idx + 1) + ": не запомнены цвета «включён» и «выключен» — запомните оба состояния вверху вкладки (нажато " + idx + " из " + tiles.size + ")")
            return
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            finish(t, false, "значок №" + (idx + 1) + ": определение состояния по цвету работает на Android 11 и новее — поставьте действие «Переключить»")
            return
        }
        val handle: (Int) -> Unit = { state ->
            if (current === t) {
                if (state >= 0) t.detail += " · №" + (idx + 1) + ": " + lastStateHow
                when {
                    state < 0 -> finish(t, false, "значок №" + (idx + 1) + ": не удалось определить, включён ли он (" + lastStateNote + ") — не нажат, чтобы не сделать наоборот (нажато " + idx + " из " + tiles.size + ")")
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
        val ns = nodeState(loc.node)
        if (ns >= 0) handle(ns) else readTileState(tile, loc, handle)
    }

    /** Подписи значка: запомненные при обучении и найденные внутри него на экране (у безымянных квадратов название висит на соседнем узле внутри). */
    private fun tileLabels(tile: AutomationTiles.Tile, loc: Located): List<String> {
        val out = ArrayList<String>()
        out.add(tile.desc)
        out.add(tile.text)
        try {
            val n = loc.node
            if (n != null) out.addAll(subtreeLabels(clickableOf(n) ?: n, 8))
        } catch (e: Exception) { }
        return out
    }

    /** Подписи (текст и описание) узла и его потомков до глубины 3, не больше [limit] штук. */
    private fun subtreeLabels(root: AccessibilityNodeInfo, limit: Int): List<String> {
        val out = ArrayList<String>()
        val q = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
        q.add(Pair(root, 0))
        var seen = 0
        while (!q.isEmpty() && out.size < limit && seen < 60) {
            val (nd, depth) = q.poll() ?: break
            seen++
            val a = nd.text?.toString()?.trim() ?: ""
            val b = nd.contentDescription?.toString()?.trim() ?: ""
            if (a.isNotEmpty() && a.length < 60) out.add(a)
            if (b.isNotEmpty() && b.length < 80) out.add(b)
            if (depth < 3) {
                for (i in 0 until nd.childCount) {
                    val ch = nd.getChild(i) ?: continue
                    q.add(Pair(ch, depth + 1))
                }
            }
        }
        return out
    }

    /** Нажать значок известного вида и убедиться по системе, что состояние стало нужным ([verifyState]). */
    private fun pressVerified(t: AutomationTask, idx: Int, loc: Located, kind: String, want: Boolean, attempt: Int) {
        if (current !== t) return
        if (!tap(loc, attempt > 0)) {
            finish(t, false, "не удалось нажать на значок №" + (idx + 1) + " (нажато " + t.pressed + " из " + t.steps.size + ")")
            return
        }
        if (attempt == 0) t.pressed++
        handler.postDelayed({ verifyState(t, idx, kind, want, attempt, SystemClock.uptimeMillis()) }, VERIFY_POLL_MS)
    }

    /**
     * После нажатия ждём, пока система покажет нужное состояние. Система не сообщает состояние (-1) — верим нажатию. Не сменилось за [AutomationSystemState.waitMs]:
     * быстрый значок нажимаем ещё раз (первое нажатие могло не дойти), медленный (точка доступа, данные, звук) — не нажимаем повторно, чтобы не вернуть обратно то, что просто долго включается.
     */
    private fun verifyState(t: AutomationTask, idx: Int, kind: String, want: Boolean, attempt: Int, since: Long) {
        if (current !== t) return
        val s = AutomationSystemState.read(applicationContext, kind)
        if (s < 0 || (s == 1) == want) {
            if (s >= 0) t.detail += " · №" + (idx + 1) + ": стало " + (if (want) "включён" else "выключен") + " (по системе)"
            handler.postDelayed({ customStep(t, idx + 1) }, if (idx + 1 >= t.steps.size) 30L else CUSTOM_GAP_MS)
            return
        }
        if (SystemClock.uptimeMillis() - since < AutomationSystemState.waitMs(kind)) {
            handler.postDelayed({ verifyState(t, idx, kind, want, attempt, since) }, VERIFY_POLL_MS)
            return
        }
        if (attempt == 0 && !AutomationSystemState.slow(kind)) {
            val again = locateTileBy(t.steps[idx], emptyList())
            if (again != null) {
                pressVerified(t, idx, again, kind, want, 1)
                return
            }
        }
        finish(t, false, "значок №" + (idx + 1) + " («" + AutomationSystemState.title(kind) + "») нажат, но не стал " + (if (want) "включённым" else "выключенным") + " — по системе он " + (if (s == 1) "включён" else "выключен") + " (нажато " + t.pressed + " из " + t.steps.size + ")")
    }

    /** Состояние значка, которое он сам сообщает системе доступности (stateDescription «Включено/Выключено», checked): точнее цвета. -1 — значок этого не сообщает. */
    private fun nodeState(node: AccessibilityNodeInfo?): Int {
        if (node == null) return -1
        try {
            val list = ArrayList<AccessibilityNodeInfo>()
            clickableOf(node)?.let { list.add(it) }
            list.add(node)
            for (n in list) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    val sd = n.stateDescription?.toString()?.trim()?.lowercase() ?: ""
                    if (sd.isNotEmpty()) {
                        val r = when {
                            sd.contains("выкл") || sd.contains("откл") || Regex("\\boff\\b").containsMatchIn(sd) || sd.contains("inactive") || sd.contains("не активн") -> 0
                            sd.contains("вкл") || sd.contains("включ") || Regex("\\bon\\b").containsMatchIn(sd) || sd.contains("active") || sd.contains("активн") -> 1
                            else -> -1
                        }
                        if (r >= 0) { lastStateHow = "по описанию значка «" + sd.take(30) + "»"; return r }
                    }
                }
                if (n.isCheckable) { lastStateHow = "по отметке значка"; return if (n.isChecked) 1 else 0 }
            }
        } catch (e: Exception) { }
        return -1
    }

    private fun pressTile(t: AutomationTask, idx: Int, loc: Located) {
        if (!tap(loc, false)) {
            finish(t, false, "не удалось нажать на значок №" + (idx + 1) + " (нажато " + t.pressed + " из " + t.steps.size + ")")
            return
        }
        t.pressed++
        // после последнего значка пауза не нужна — сразу закрываем шторку
        handler.postDelayed({ customStep(t, idx + 1) }, if (idx + 1 >= t.steps.size) 30L else CUSTOM_GAP_MS)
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
        lastShotError = -1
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
                    lastShotError = errorCode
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

    /** Оба общих цвета («включён» и «выключен») запомнены. */
    private fun colorsReady(): Boolean =
        AutomationSchedule.stateColor(applicationContext, true) != AutomationTiles.NO_COLOR && AutomationSchedule.stateColor(applicationContext, false) != AutomationTiles.NO_COLOR

    /** Ближайшее из двух запомненных состояний: 1 — включён, 0 — выключен, -1 — цвет не похож ни на одно (другая тема, значок закрыт чем-то). */
    private fun classify(color: Int, onColor: Int, offColor: Int): Int {
        val dOn = colorDist(color, onColor)
        val dOff = colorDist(color, offColor)
        val sep = colorDist(onColor, offColor)
        val best = Math.min(dOn, dOff)
        if (sep < MIN_COLOR_SEP || best > Math.max(sep * 0.45f, 20f)) return -1
        return if (dOn < dOff) 1 else 0
    }

    /** Насыщенность цвета (HSV, 0…1): серый — около 0, акцентный (включённый значок) — заметно выше. */
    private fun saturation(c: Int): Float {
        val mx = Math.max(Color.red(c), Math.max(Color.green(c), Color.blue(c)))
        val mn = Math.min(Color.red(c), Math.min(Color.green(c), Color.blue(c)))
        return if (mx == 0) 0f else (mx - mn).toFloat() / mx.toFloat()
    }

    private fun hue(c: Int): Float {
        val hsv = FloatArray(3)
        Color.colorToHSV(c, hsv)
        return hsv[0]
    }

    private fun hueDiff(a: Float, b: Float): Float {
        val d = Math.abs(a - b) % 360f
        return if (d > 180f) 360f - d else d
    }

    /**
     * Запасное определение, когда цвет не совпал с запомненными по яркости (значок полупрозрачный, фон за шторкой другой — экран блокировки, рабочий стол).
     * Смотрит не на яркость, а на насыщенность и оттенок: цветной значок и серый различаются при любом фоне. 1 — включён, 0 — выключен, -1 — не уверены
     * (насыщенности запомненных состояний слишком близки, цвет посередине или оттенок не тот).
     */
    private fun classifyChroma(color: Int, onColor: Int, offColor: Int): Int {
        val sC = saturation(color)
        val sOn = saturation(onColor)
        val sOff = saturation(offColor)
        val gap = Math.abs(sOn - sOff)
        if (gap < MIN_SAT_SEP) return -1
        val dOn = Math.abs(sC - sOn)
        val dOff = Math.abs(sC - sOff)
        if (Math.min(dOn, dOff) > gap * 0.4f) return -1
        val isOn = dOn < dOff
        // цветная сторона должна совпасть и по оттенку (иначе это просто чей-то другой цветной фон)
        val coloredIsOn = sOn > sOff
        if (isOn == coloredIsOn) {
            val ref = if (coloredIsOn) onColor else offColor
            if (saturation(ref) >= 0.2f && hueDiff(hue(color), hue(ref)) > 35f) return -1
        }
        return if (isOn) 1 else 0
    }

    /**
     * Тёмная шторка (экран блокировки, тёмная тема): запомненные светлые цвета не подходят. Полупрозрачный выключенный значок берёт оттенок обоев
     * (зелёный, синий…), поэтому одной насыщенности мало: «включён» — только акцентный оттенок, близкий к запомненному цвету включённого значка
     * ([DARK_HUE_TOL]) при насыщенности ≥ 0,40; цветной, но чужого оттенка — это фон, значок выключен. Серый (насыщенность ≤ 0,12) — выключен.
     * Если запомненный «включён» почти серый (оттенка нет), «включён» только при насыщенности ≥ 0,50, всё остальное — не уверены. Светлый цвет сюда не попадает. -1 — не уверены.
     */
    private fun classifyDark(color: Int, onColor: Int): Int {
        val lum = 0.299f * Color.red(color) + 0.587f * Color.green(color) + 0.114f * Color.blue(color)
        if (lum >= 100f) return -1
        val s = saturation(color)
        if (s <= 0.12f) return 0
        val accentKnown = onColor != AutomationTiles.NO_COLOR && saturation(onColor) >= 0.08f
        if (accentKnown) {
            return if (hueDiff(hue(color), hue(onColor)) <= DARK_HUE_TOL) (if (s >= 0.40f) 1 else -1) else 0
        }
        return if (s >= 0.50f) 1 else -1
    }

    private fun rgbText(c: Int): String = Color.red(c).toString() + "," + Color.green(c) + "," + Color.blue(c)

    /** Состояние значка сейчас: 1 — включён, 0 — выключен, -1 — определить не удалось (причина — в [lastStateNote]). Неудачное чтение повторяется [STATE_RETRIES] раз. */
    private fun readTileState(tile: AutomationTiles.Tile, loc: Located, cb: (Int) -> Unit) {
        readStateTry(tile, loc, 0, -2, cb)
    }

    /** [prevDark] — что показал предыдущий снимок по «тёмной шторке» (-2 — такого не было): этот способ доверия не заслуживает без второго совпавшего снимка. */
    private fun readStateTry(tile: AutomationTiles.Tile, loc: Located, attempt: Int, prevDark: Int, cb: (Int) -> Unit) {
        val onColor = AutomationSchedule.stateColor(applicationContext, true)
        val offColor = AutomationSchedule.stateColor(applicationContext, false)
        screenshot { bmp ->
            var state = -1
            var dark = false
            if (bmp == null) {
                lastStateNote = "снимок экрана не получен" + (if (lastShotError >= 0) ", код " + lastShotError else "") + (if (keyguardLocked()) ", экран заблокирован" else "")
            } else {
                val color = try { sampleTileColor(bmp, loc) } catch (e: Exception) { 0 }
                try { bmp.recycle() } catch (e: Exception) { }
                if (color == 0) {
                    lastStateNote = "не удалось взять цвет значка"
                } else {
                    var how = "запомненные цвета"
                    state = classify(color, onColor, offColor)
                    if (state < 0) { state = classifyChroma(color, onColor, offColor); how = "насыщенность" }
                    if (state < 0) { state = classifyDark(color, onColor); how = "тёмная шторка"; dark = state >= 0 }
                    if (state < 0) lastStateNote = "цвет значка " + rgbText(color) + ", запомнено: включён " + rgbText(onColor) + ", выключен " + rgbText(offColor) + (if (keyguardLocked()) ", экран заблокирован" else "")
                    else lastStateHow = "цвет " + rgbText(color) + " → " + (if (state == 1) "включён" else "выключен") + " (" + how + ")"
                }
            }
            if (dark && state != prevDark) {
                // тёмную шторку читаем по цвету, который во время анимации «плывёт»: доверяем, только если второй снимок показал то же
                if (attempt < STATE_RETRIES) {
                    val st = state
                    handler.postDelayed({ readStateTry(tile, relocate(tile, loc), attempt + 1, st, cb) }, STATE_RETRY_MS)
                } else {
                    lastStateNote = "цвет тёмной шторки не устоялся (" + lastStateHow + ")"
                    cb(-1)
                }
            } else if (state < 0 && attempt < STATE_RETRIES) {
                handler.postDelayed({ readStateTry(tile, relocate(tile, loc), attempt + 1, -2, cb) }, STATE_RETRY_MS)
            } else {
                cb(state)
            }
        }
    }

    /** Шторка могла доехать и сдвинуть значок — ищем его заново. */
    private fun relocate(tile: AutomationTiles.Tile, loc: Located): Located =
        try { locateTileBy(tile, emptyList()) } catch (e: Exception) { null } ?: loc

    /**
     * «Запомнить цвет»: пользователь коснулся значка ([loc]), который сейчас в состоянии [AutomationTask.turnOn]; подсказка уже снята с экрана
     * (иначе её затемнение попало бы в снимок). Снять цвет значка и сохранить как общий цвет этого состояния.
     */
    private fun learnColorAt(t: AutomationTask, loc: Located) {
        if (current !== t) return
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            finish(t, false, "снимок экрана для определения цвета доступен на Android 11 и новее")
            return
        }
        val on = t.turnOn
        val label = if (on) "включён" else "выключен"
        readColor(loc) { color ->
            if (current !== t) return@readColor
            if (color == 0) {
                finish(t, false, "не удалось снять снимок экрана или цвет значка (в настройках службы доступности должно быть разрешено делать снимки экрана)")
                return@readColor
            }
            val rgb = Color.rgb(Color.red(color), Color.green(color), Color.blue(color))
            val other = AutomationSchedule.stateColor(applicationContext, !on)
            if (other != AutomationTiles.NO_COLOR && colorDist(rgb, other) < MIN_COLOR_SEP) {
                finish(t, false, "цвет почти такой же, как у запомненного состояния «" + (if (on) "выключен" else "включён") + "» — убедитесь, что значок сейчас действительно " + label + " и вы коснулись именно его (или запомните то состояние заново)")
                return@readColor
            }
            AutomationSchedule.setStateColor(applicationContext, on, rgb)
            finish(t, true, "запомнил цвет значка в состоянии «" + label + "» (RGB " + Color.red(rgb) + "," + Color.green(rgb) + "," + Color.blue(rgb) + ")")
        }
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
            tv.text = if (t.learnColor) "Коснитесь значка, который сейчас " + (if (t.turnOn) "ВКЛЮЧЁН" else "ВЫКЛЮЧЕН") + " — приложение запомнит его цвет. Сам значок при этом не сработает."
                else if (AutomationCustom.isCustom(t.feature)) "Коснитесь значка, на который должно нажимать приложение («" + title(t.feature) + "») — оно запомнит, где он. Сам значок при этом не сработает."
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
        if (t.learnColor) {
            // подсказка уже снята; даём экрану миг перерисоваться без затемнения, потом снимаем цвет (отдельный от значков карточек: цвет общий)
            val loc = Located(target ?: hit, x, y)
            handler.postDelayed({ learnColorAt(t, loc) }, 160L)
            return
        }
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
        sb.append("Состояние по системе: ").append(AutomationSystemState.describeAll(applicationContext)).append(". ")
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
                var extra = ""
                try {
                    if (a.isEmpty() && b.isEmpty()) {
                        val inner = subtreeLabels(nd, 3)
                        if (inner.isNotEmpty()) extra += "{" + inner.joinToString("/") + "}"
                    }
                    val parts = ArrayList<String>()
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) { val sd = nd.stateDescription?.toString()?.trim() ?: ""; if (sd.isNotEmpty()) parts.add("sd=" + sd) }
                    if (nd.isCheckable) parts.add("chk=" + nd.isChecked)
                    if (nd.isSelected) parts.add("sel")
                    if (parts.isNotEmpty()) extra += "[" + parts.joinToString(",") + "]"
                } catch (e: Exception) { }
                clicks.add((if (id.isEmpty()) "?" else id) + "|" + (nd.className?.toString() ?: "").substringAfterLast('.') + "|" + (if (b.isNotEmpty()) b else a) + extra +
                    "@" + (r.exactCenterX() / w * 100).toInt() + "," + (r.exactCenterY() / h * 100).toInt())
            }
            if (labels.size >= 40 && clicks.size >= 30) break
        }
        sb.append("Надписи: ").append(if (labels.isEmpty()) "нет" else labels.take(40).joinToString(" | "))
        sb.append(". Нажимаемые (id|класс|описание@x%,y%): ").append(if (clicks.isEmpty()) "нет" else clicks.joinToString("; "))
        return sb.toString()
    }
}
