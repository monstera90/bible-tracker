package com.app.lifetracker
// Версия: 5.7 (24.12) — без белой вспышки в тёмной теме: фон WebView сайта берёт цвет темы (SiteBackdrop из UserTabs.kt). Откат: ClaudeTab.kt 5.6.
// Версия: 5.7 (28.12) — потянуть страницу вниз, чтобы обновить (PullRefresh.kt). Откат: ClaudeTab.kt 5.6.
// Версия: 5.6 (16.12) — `setHoles` принимает пятым числом скругление окна (плашка выбора архива). Откат: ClaudeTab.kt 5.5.
// Версия: 5.5 (16.12) — сообщения вкладки Claude — верхним тостом приложения (`MainActivity.toastTop`). Откат: ClaudeTab.kt 5.4.
// Версия: 5.4 (15.12) — область страницы Claude округляется наружу и по вертикали (верх вниз, низ вверх): раньше высота округлялась отдельно и над рядом нижних вкладок на планшете оставалась щель в 1–2 px — тонкая сиреневая линия. Откат: ClaudeTab.kt 5.3.
// Версия: 5.3 (15.12) — область страницы Claude (`show`) округляется наружу: левый край вниз, правый вверх, ширина из разности краёв; раньше `roundToInt` отдельно у левого края и у ширины оставлял щель до 1 px у колонки вкладок агентов — тонкую сиреневую линию. Откат: ClaudeTab.kt 5.2.
// Версия: 5.2 (13.12) — [attachRepo] принимает `fixit`: кнопка «ящик со стрелкой» даёт выбор между fix.zip и fixit.zip; для fixit.zip в диалог прикрепляется архив репозитория swipeglide (адрес из блока «Автокоммит fixit.zip», вложение swipeglide-main.zip), для fix.zip — bible-tracker, как раньше. Откат: ClaudeTab.kt 5.1.
// Версия: 5.1 (12.12) — задача swipeglide (TaskJob.fixit): вложение называется swipeglide-main.zip, страница отправки получает `fixit`; перехват скачивания и автоскачивание ждут fixit.zip у запуска, которому оно принадлежит ([AgentRuns.peekFixit] / [AgentRuns.awaitingFixit]). Откат: ClaudeTab.kt 5.0.
// Версия: 5.0 (12.12) — при разворачивании приложения мелькало окно, где работает агент, и только потом появлялось место, где человек был. Причина: [onAppVisible] сразу возвращал WebView агента из окна-насеста под главную страницу ([renderBehind]), а главная страница после возврата ещё не успела нарисоваться — сквозь неё несколько кадров был виден агент. Теперь WebView остаётся в насесте (он невидим и продолжает получать кадры), пока главное окно не сообщит, что страница нарисована ([ClaudeWindow.whenPageDrawn]), и только потом встаёт на место ([finishReturn]); страховка — [RETURN_MAX_MS]. Если человек зашёл на вкладку Claude раньше, [show] возвращает WebView сразу. Откат: ClaudeTab.kt 4.5.
// Версия: 4.5 (10.12) — отправка задачи ждёт скрипт дольше (TASK_TIMEOUT_MS 4 → 10 мин): send_task.js 1.7 повторно прикрепляет архив, если он не загрузился или в чате помечен «Больше недоступно», и пишет агенту заново; раньше такая отправка обрывалась по таймауту. Откат: ClaudeTab.kt 4.4.
// Версия: 4.4 (07.12) — «доделать в том же диалоге»: если claude.ai уводит с адреса прежнего чата на /new (чат удалён), оболочка забывает этот чат ([ClaudeTaskChats.forget]) — повтор задачи уйдёт в новый диалог. Откат: ClaudeTab.kt 4.3.
// Версия: 4.3 (06.12) — у страницы Claude скруглён правый верхний угол на 14 dp (как у вкладок-сайтов, `UserTabs.roundTopRight`): раньше угол страницы был прямым, и у окна без скругления сверху терялся вид «карточки». Откат: ClaudeTab.kt 4.2.
// Версия: 4.2 (05.12)
// Версия: 4.1 (02.12) — «доделать в том же диалоге»: задача может уйти не в новый чат, а в прежний (TaskJob.resumePath, /chat/…): страница агента открывается по адресу чата, архив и текст отправляются в него; готовность определяется по скрипту (send_task.js 1.5, `resume`), а не по адресу страницы. Адрес чата каждой отправленной задачи fix.zip запоминается ([ClaudeTaskChats.put]). Откат: ClaudeTab.kt 4.0.
// Версия: 4.0 (01.12) — страницы Claude живут независимо от окна приложения (ТЗ «Привет по расписанию без открытого приложения», TASK_HEADLESS_AGENTS.md, 3.1–3.4). (1) Вместо ссылки на MainActivity вкладка берёт у процесса [ClaudeRuntime] (контекст приложения, поток интерфейса, assets, окно-насест), а возможности окна (показ, клавиатура, меню выделения, хоткеи, выбор файла, ссылки, скачивание) — у необязательного [ClaudeWindow]; без окна они пустые заглушки, ничего не падает. (2) WebView создаётся с контекстом приложения в теме приложения ([ClaudeRuntime.viewContext]); профили, cookies и скрипты assets работают без Activity. (3) [onWindowAdopted] / [onWindowReleased]: окно закрыли — WebView не уничтожается, а переезжает в окно-насест (если у агента есть работа) или остаётся отцепленным; окно открыли — те же WebView возвращаются на место, идущая отправка не теряется. (4) Окно-насест каждый раз в РАЗНОМ месте экрана ([PerchSpot]: случайная точка не ближе четверти меньшей стороны экрана к прежней, не повторяет недавние) и перемещается раз в 2–3 минуты ([perchMove], updateViewLayout, без перезагрузки страницы) — чтобы на AMOLED не «мучился» один пиксель; размер 1×1 px и alpha 0,01 прежние. (5) Страховка для погашенного экрана ([screenAssist]): если безоконная отправка стоит без движения 20 с при выключенном экране, экран на время отправки (не дольше 90 с) включается приглушённо; не застряла — экран не включается. Не проверено на телефоне. Откат: ClaudeTab.kt 3.9.
// Версия: 3.9 (01.12) — НАСТОЯЩАЯ причина, что в фоне шаг 2 висит, а fix.zip не скачивается и не коммитится, пока человек не зайдёт на вкладку: когда приложение свёрнуто, окно Activity останавливается и перестаёт рисоваться, а WebView в нём получает кадры (BeginFrame) только от рисования окна. Без кадров у страницы не работают requestAnimationFrame, CSS-анимации и всё, что на них держится в интерфейсе claude.ai: панель просмотра fix.zip открывается, но кнопка «Скачать» не собирается — скрипт её не находит. Видимость окна (keepAwake, 3.8) кадров не даёт; поэтому видео в фоне играет (звуку кадры не нужны, а у видео WebView вдобавок переезжает в плавающее окно поверх приложений, FloatingVideo), а страница Claude замирала. Теперь, пока приложение свёрнуто ([onAppHidden], MainActivity.onStop) и у агента есть работа, WebView вкладки переезжает в крошечное (1×1 px, почти прозрачное, без касаний) окно поверх приложений — [perchOn]: оно остаётся на экране и рисуется, страница получает кадры; размер WebView прежний, страница не перестраивается. При возврате ([onAppVisible]) или когда работа кончилась — WebView возвращается на место ([perchOff]). Нужно разрешение «Поверх других приложений» (то же, что для плавающего видео); без него — запись в «Последний результат». Откат: ClaudeTab.kt 3.8.
// Версия: 3.8 (01.12) — (причина названа не верно, см. 3.9) зависание шага 2 в фоне: свёрнутое приложение получает видимость окна GONE, и Chromium считал страницу Claude скрытой (кадры не рисуются, таймеры замедлены, панель просмотра fix.zip не собирается — автоскачивание не находило кнопку «Скачать», пока человек сам не заходил на вкладку). Теперь, пока у агента есть работа ([needsRender]), включается SiteWebView.keepAwake ([setKeepAwake]): страница остаётся «видимой» и в свёрнутом приложении, как у вкладок-сайтов с фоновым видео. Также: подталкивание скриптов (kick) работает и когда вкладка не на экране (как обещала запись 3.7), а скрытая вкладка в простое всегда паркуется за краем экрана (раньше после ухода с вкладки окно Claude оставалось поверх интерфейса). Откат: ClaudeTab.kt 3.7.
// Версия: 3.7 (01.12) — автоскачивание fix.zip не зависает, если страница тормозит (полноэкранное видео другой вкладки): опрос подталкивает скрипты (kick) и когда вкладка не на экране, а не только при свёрнутом приложении; странице передаётся «агент ждёт fix.zip» (waiting, AgentRuns.awaitingFix) — работает вместе с auto_fix.js 1.7 (повторы вместо одной попытки). Откат: ClaudeTab.kt 3.6.
// Версия: 3.6 (30.11) — [attachRepo]: кнопка «ящик со стрелкой вверх» вкладки Claude — архив репозитория с GitHub скачивается и прикрепляется в ТЕКУЩИЙ диалог (поле ввода открытого чата, assets/claude/attach_repo.js); сообщение не отправляется. Во время отправки задачи и пока идёт прикрепление не принимается. Откат: ClaudeTab.kt 3.5.
// Версия: 3.5 (29.11) — чужие адреса из чата Claude открываются во вкладке «Ссылки» ряда «Интернет» (`MainActivity.openLink`), а не во внешнем браузере. Откат: ClaudeTab.kt 3.4.
// Версия: 3.4 (29.11) — зависший чат: если «Стоп» на странице горит, а ответ не меняется дольше STALL_MS (потеря сети, страница скрыта), и агент ждёт ответа — страница перезагружается (не чаще раза в STALL_GAP_MS), потерянный fix.zip подхватывает auto_fix.js 1.6; сбой загрузки страницы при ждущем агенте — повтор через RETRY_MS. Откат: ClaudeTab.kt 3.3.
// Версия: 3.3 (29.11) — работа в фоне: при свёрнутом приложении опрос просит скрипты страницы (agent_state / auto_next / auto_fix) сделать тик самим — таймеры скрытой страницы замедлены; удержание процесса и процессора — AgentKeepAlive. Откат: ClaudeTab.kt 3.2.
// Версия: 3.2 (28.11) — автопродление после токенов: опрос страницы передаёт AgentRuns время снятия лимита (resetAt из agent_state.js) и спрашивает [AgentRuns.autoRenewStep]: в назначенное время страница перезагружается (если плашка лимита ещё нарисована), а когда её нет — отправляется «Дальше» (continueTask(afterTokens = true)). Откат: ClaudeTab.kt 3.1.
// Версия: 3.1 (28.11) — «Далее» нажимается само: после каждого опроса состояния чата спрашиваем AgentRuns.autoNextDue и, если пора (инструменты кончились, fix.zip ещё не пришёл), зовём continueTask(quiet = true) — без сообщения об ошибке на каждую попытку. Откат: ClaudeTab.kt 3.0.
// Версия: 3.0 (28.11)
// Версия: 2.7 (28.11) — «Обычная задача»: задача уходит без архива репозитория (TaskJob.zip может быть null, TaskJob.plain), а чат, созданный такой отправкой, запоминается ([markPlainChat], SharedPreferences): fix.zip в нём не скачивается автоматически (auto_fix.js выключается для адреса чата) и автокоммитом не забирается (скачивание идёт как у любого файла). Откат: ClaudeTab.kt 2.6.
// Версия: 2.6 (27.11) — отправка задачи не дублируется: (а) у попытки свой номер (TaskJob.attempt) — скрипт отправки по нему не даёт отправить одно и то же дважды, даже после перезагрузки страницы; (б) если страница ушла в чат (/chat/…) или скрипт дошёл до «Отправить» (sentSeen), страницу заново не грузим — раньше при потере состояния скрипта через 40 с срабатывал restartJob и задача уходила в новый чат ещё раз (до трёх раз); (в) уход в чат считается успешной отправкой. Откат: ClaudeTab.kt 2.5.
// Версия: 2.5 (25.11) — к задаче из сундучка можно приложить картинки: они уходят в чат вместе с архивом (TaskJob.images, startUpload передаёт каждый файл кусками; предупреждение скрипта при успехе доходит до страницы). Откат: ClaudeTab.kt 2.4.
// Версия: 2.4 (25.11) — перехват fix.zip знает вкладку (tabId): по ней плашка агента в острове находит свой запуск. Откат: ClaudeTab.kt 2.3.
// Версия: 2.3 (24.11) — перехват fix.zip учитывает метку автоскачивания (__ltFixExpect). Откат: ClaudeTab.kt 2.2.
// Версия: 2.2 (24.11) — автоскачивание fix.zip: injectAutoFix (assets/claude/auto_fix.js), настройка и ошибки скрипта через statusPoll. Откат: ClaudeTab.kt 2.1.
// Версия: 2.1 (24.11) — скачивание fix.zip перехватывает AutoCommit (автокоммит в GitHub). Откат: ClaudeTab.kt 2.0.

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Outline
import android.graphics.PixelFormat
import android.graphics.RectF
import android.os.Build
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.util.Base64
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ViewOutlineProvider
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.ProfileStore
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import android.widget.FrameLayout
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.util.ArrayDeque
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt
import kotlin.random.Random

/**
 * Вкладка «Claude» (set2s_10): отдельный WebView с https://claude.ai, который лежит поверх области содержимого
 * главного WebView (страница приложения присылает его прямоугольник через мост: claudeShow). В этот WebView мост
 * LifeTrackerNative НЕ добавляется — чужой сайт не получает доступа к приложению.
 * Автоотправка: после загрузки страницы вставляется assets/claude/auto_next.js; настройки лежат в SharedPreferences,
 * статус раз в несколько секунд читается из страницы и отдаётся вкладке (claudeState).
 * Скрытие — сдвиг за край (а не INVISIBLE): скрытый WebView Chromium считает невидимым и душит таймеры страницы.
 */
class ClaudeTab(private val appCtx: Context, val tabId: String = MAIN_ID) {

    companion object {
        const val HOME_URL = "https://claude.ai/"
        /** Новый чат: загрузка этого адреса всегда открывает пустой диалог. */
        const val NEW_URL = "https://claude.ai/new"
        private const val TASK_TIMEOUT_MS = 600_000L // с запасом на повторные прикрепления архива и «лечение» недоступного архива (send_task.js 1.7)
        private const val TASK_POLL_MS = 1500L
        private const val TASK_STALL_MS = 40_000L // скрипт отправки не стартовал за это время — страницу грузим заново
        private const val TASK_KICK_MS = 10_000L // то же при заходе на вкладку
        private const val TASK_MAX_RESTARTS = 3
        /** Этап, который скрипт отправки (send_task.js) ставит сразу после нажатия «Отправить»; с него страницу заново не грузим. */
        private const val STAGE_SENT = "Отправлено, жду подтверждения"
        private const val TASK_CHUNK = 393216 // кратно 3: куски base64 декодируются по отдельности
        const val MAIN_ID = "main"
        /** Приложение свёрнуто (Activity остановлена): окно приложения не рисуется. Ставит ClaudeTabs из MainActivity.onStop / onStart. */
        @Volatile var appHidden = false
        /** Умеет ли установленный Android System WebView отдельные профили (отдельный вход на вкладку). */
        fun profilesSupported(): Boolean = try {
            WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)
        } catch (e: Throwable) { false }
        const val DEFAULT_TEXT = "Дальше"
        private const val PREFS = "claude_tab"
        private const val KEY_ENABLED = "auto_enabled"
        private const val KEY_TEXT = "auto_text"
        private const val KEY_PLAIN_CHATS = "plain_chats"
        private const val MAX_PLAIN_CHATS = 60
        private const val OFFSCREEN_X = 20000f
        /** Дольше этого WebView не ждёт в насесте сигнала «главная страница нарисована» ([finishReturn] звать всё равно). */
        private const val RETURN_MAX_MS = 2500L
        /** Безоконная отправка стоит без движения столько при погашенном экране — включаем экран приглушённо ([screenAssist]). */
        private const val SCREEN_ASSIST_AFTER_MS = 20_000L
        /** Экран, включённый страховкой, гаснет сам не позже чем через столько. */
        private const val SCREEN_ASSIST_MS = 90_000L
        private const val STATUS_POLL_MS = 4000L
        /** На сколько dp страница claude.ai шире видимой области с каждой стороны (боковые поля уходят за границы; было ~17 dp, станет ~6 dp). 0 — как раньше. */
        private const val CROP_DP = 11f
        private const val STALL_MS = 3L * 60_000L        // «Стоп» горит, ответ не меняется — поток завис
        private const val STALL_GAP_MS = 6L * 60_000L    // не перезагружать чат чаще
        private const val RETRY_MS = 20_000L             // повтор загрузки после сбоя сети
        private const val MAX_RETRIES = 30
        private val ALLOWED_HOSTS = listOf("claude.ai", "anthropic.com", "claude.com")
    }

    private val profileName: String? = if (tabId == MAIN_ID) null else "claude_$tabId"
    private fun k(base: String): String = if (tabId == MAIN_ID) base else base + "_" + tabId
    private val handler = Handler(Looper.getMainLooper())
    private val prefs = appCtx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    /** Окно приложения, если оно сейчас есть; null — страницы живут без окна (в окне-насесте). */
    private val window: ClaudeWindow? get() = ClaudeRuntime.window
    /** FrameLayout окна, куда кладётся WebView, когда приложение на экране; null — окна нет. */
    private val host: FrameLayout? get() = window?.webHost
    private var view: WebView? = null
    private var shown = false
    private var lastStatus = "{}"
    /** Фон страницы claude.ai (computed background-color body/html), нужен вкладке для закраски полосы за вкладками агентов. */
    private var pageBg = ""
    private var rL = 0
    private var rT = 0
    private var rW = 1
    private var rH = 1
    private var kb = 0
    private var holes: List<RectF> = emptyList() // окна под кнопки страницы, px родителя

    val isVisible: Boolean get() = shown && view != null

    fun autoEnabled(): Boolean = prefs.getBoolean(k(KEY_ENABLED), false)
    fun autoText(): String = prefs.getString(k(KEY_TEXT), DEFAULT_TEXT)?.ifBlank { DEFAULT_TEXT } ?: DEFAULT_TEXT

    /** CookieManager профиля этой вкладки (у «main» — общий, как раньше). */
    private fun cookieMgr(): CookieManager {
        val pn = profileName ?: return CookieManager.getInstance()
        return try {
            if (profilesSupported()) ProfileStore.getInstance().getOrCreateProfile(pn).cookieManager else CookieManager.getInstance()
        } catch (e: Throwable) { CookieManager.getInstance() }
    }

    /** Вызывается при запуске приложения: если автоотправка включена, страница живёт в фоне и без захода на вкладку. */
    fun startIfEnabled() {
        if (autoEnabled()) ensureView()
    }

    fun canGoBack(): Boolean = view?.canGoBack() == true
    fun goBack() { view?.goBack() }

    /** Прямоугольник области в CSS-пикселях страницы приложения (координаты внутри главного WebView). */
    fun show(x: Double, y: Double, w: Double, h: Double) {
        val v = ensureView()
        val d = appCtx.resources.displayMetrics.density
        // края области округляются наружу (левый вниз, правый вверх), а не ширина отдельно от левого края: иначе у колонки вкладок остаётся щель в 1 px
        val leftPx = floor(x * d).toInt()
        val rightPx = ceil((x + w) * d).toInt()
        val wPx = (rightPx - leftPx).coerceAtLeast(1)
        val topPx = floor(y * d).toInt()
        val hPx = (ceil((y + h) * d).toInt() - topPx).coerceAtLeast(1)
        // WebView шире видимой области на CROP_DP с каждой стороны: боковые поля claude.ai уходят за границы (SiteWebView.setCrop)
        val crop = if (Build.VERSION.SDK_INT >= 29) (CROP_DP * d).roundToInt() else 0
        rL = leftPx - crop
        rT = topPx
        rW = wPx + 2 * crop
        rH = hPx
        if (returnPending) cancelReturn(v) // человек зашёл на эту вкладку, пока WebView ждал в насесте возврата, — страница нужна сразу
        if (perch == null) {
            (v as? SiteWebView)?.setCrop(crop, crop)
            layoutShown(v)
            behind = false
            v.translationZ = 0f
            v.translationX = 0f
        } // иначе WebView в окне-насесте: положение восстановит perchOff
        shown = true
        if (visSentGone) { visSentGone = false; try { v.dispatchWindowVisibilityChanged(View.VISIBLE) } catch (e: Throwable) { } }
        window?.setSiteKeyboardOverlay(true)
        // Зашли на вкладку, а отправка стоит без движения (скрипт не запустился) — подталкиваем: страница грузится заново.
        job?.let { if (!it.done && (it.lastSig.isEmpty() || it.lastSig.startsWith("idle")) && System.currentTimeMillis() - it.lastChangeAt > TASK_KICK_MS) restartJob(it, v) }
    }

    /** Экранная клавиатура окно не сжимает (вкладки на местах): WebView укорачивается до её верха. */
    private fun layoutShown(v: WebView) {
        if (perch != null) return // в окне-насесте размер WebView не трогаем
        val hostNow = host ?: return // окна нет — класть некуда
        val h = if (kb > 0) minOf(rH, maxOf(1, hostNow.height - kb - rT)) else rH
        val cur = v.layoutParams as? FrameLayout.LayoutParams
        if (cur != null && cur.width == rW && cur.height == h && cur.leftMargin == rL && cur.topMargin == rT) return
        val lp = FrameLayout.LayoutParams(rW, h)
        lp.leftMargin = rL
        lp.topMargin = rT
        v.layoutParams = lp
    }

    fun setKeyboardInset(px: Int) {
        if (kb == px) return
        kb = px
        val v = view ?: return
        if (shown) layoutShown(v)
    }

    /**
     * Окна под кнопки страницы: [spec] — «x,y,w,h;x,y,w,h» в CSS-пикселях страницы (как прямоугольник в [show]); пусто — окон нет.
     * Сквозь окна виден главный WebView с кнопками нижнего ряда, а сам claude.ai растянут под них. Работает с Android 10 (API 29).
     */
    fun setHoles(spec: String?) {
        if (Build.VERSION.SDK_INT < 29) return
        val d = appCtx.resources.displayMetrics.density
        val list = ArrayList<RectF>()
        if (!spec.isNullOrEmpty() && spec.length < 400) {
            for (part in spec.split(";")) {
                val nums = part.split(",").mapNotNull { it.trim().toFloatOrNull() }
                if (nums.size !in 4..5 || nums[2] <= 0f || nums[3] <= 0f) continue
                val box = RectF(nums[0] * d, nums[1] * d, (nums[0] + nums[2]) * d, (nums[1] + nums[3]) * d)
                list.add(if (nums.size == 5) HoleRect(box, nums[4] * d) else box)
                if (list.size >= 8) break
            }
        }
        holes = list
        if (perch == null) (view as? SiteWebView)?.setHoles(list, 8f * d)
    }

    fun hide() {
        shown = false
        (view as? SiteWebView)?.setCrop(0, 0)
        window?.let { it.siteSelectionMenu.hide(); it.setSiteKeyboardOverlay(false) }
        val v = view ?: return
        v.clearFocus()
        syncRender(v)
    }

    fun reload() { view?.reload() }

    /** «Домик»: первый экран вкладки. */
    fun goHome() { if (profileName == null || profilesSupported()) view?.loadUrl(HOME_URL) }

    fun setAuto(enabled: Boolean, text: String?) {
        val clean = (text ?: "").replace(Regex("\\s+"), " ").trim().take(200).ifEmpty { DEFAULT_TEXT }
        prefs.edit().putBoolean(k(KEY_ENABLED), enabled).putString(k(KEY_TEXT), clean).apply()
        view?.evaluateJavascript("window.__ltAutoCfg=" + cfgJson(), null)
        if (enabled) ensureView()
    }

    fun armTimer(minutes: Int) {
        view?.evaluateJavascript("window.__ltAuto&&window.__ltAuto.arm(" + minutes.coerceIn(1, 360) + ")", null)
    }

    fun disarm() { view?.evaluateJavascript("window.__ltAuto&&window.__ltAuto.disarm()", null) }

    fun sendNow() { view?.evaluateJavascript("window.__ltAuto&&window.__ltAuto.sendNow()", null) }

    /**
     * «Далее» в текущий чат вкладки (круг с треугольником в острове): нажимает «Продолжить» в чате или отправляет текст автоотправки
     * ([autoText]). Удалось — плашка агента снова «идёт»; не удалось (нет страницы, в поле ввода чужой текст) — короткое сообщение.
     */
    fun continueTask(quiet: Boolean = false, afterTokens: Boolean = false) {
        val v = view
        if (v == null) {
            if (!quiet) toast("Вкладка Claude не открыта")
            return
        }
        v.evaluateJavascript("window.__ltAutoCfg=" + cfgJson() + ";(window.__ltAgent?window.__ltAgent.next():false)") { raw ->
            if (raw?.trim() == "true") AgentRuns.resumeTab(tabId, fromTokens = afterTokens) else if (!quiet) toast("Не удалось нажать «Далее»: проверьте поле ввода в чате")
        }
    }

    private fun toast(msg: String) {
        ClaudeRuntime.ui { try { MainActivity.toastTop(appCtx, msg) } catch (e: Exception) { } }
    }

    /** JSON для вкладки: настройки + последний прочитанный из страницы статус. */
    fun stateJson(): String = JSONObject()
        .put("created", view != null)
        .put("auto", autoEnabled())
        .put("text", autoText())
        .put("status", try { JSONObject(lastStatus) } catch (e: Exception) { JSONObject() })
        .put("bg", pageBg)
        .toString()

    fun pause() { try { cookieMgr().flush() } catch (e: Throwable) { } }

    fun destroy() {
        failAllTasks("вкладка закрыта")
        handler.removeCallbacksAndMessages(null)
        screenAssist(false)
        dropPerch()
        val v = view ?: return
        view = null
        (v.parent as? ViewGroup)?.removeView(v)
        v.destroy()
    }

    /** Вкладку закрыли насовсем: WebView уничтожается, настройки «Авто» и профиль со входом удаляются. У «main» не вызывается. */
    fun purge() {
        destroy()
        prefs.edit().remove(k(KEY_ENABLED)).remove(k(KEY_TEXT)).apply()
        val pn = profileName ?: return
        try { if (profilesSupported()) ProfileStore.getInstance().deleteProfile(pn) } catch (e: Throwable) { }
    }

    // ---------- отправка задачи в новый диалог ----------
    private class TaskJob(val reqId: String, val text: String, val zip: File?, val images: List<ClaudeTaskImage> = emptyList(), val plain: Boolean = false, val resumePath: String? = null, val fixit: Boolean = false) {
        /** Адрес чата (/chat/…), который страница назвала после отправки (нужен у обычной задачи). */
        @Volatile var chatPath = ""
        @Volatile var gen = 0
        @Volatile var done = false
        /** Когда в последний раз что-то двигалось: загрузка страницы, кусок архива, смена этапа в скрипте. */
        @Volatile var lastChangeAt = System.currentTimeMillis()
        @Volatile var lastSig = ""
        @Volatile var stage = ""
        @Volatile var restarts = 0
        /** Номер попытки: скрипт отправки помечает его в localStorage claude.ai после нажатия «Отправить» и не отправляет повторно. */
        val attempt: String = java.util.UUID.randomUUID().toString().replace("-", "").take(16)
        /** Сообщение уже могло уйти (скрипт дошёл до «Отправить» или страница в чате): страницу заново не грузим. */
        @Volatile var sentSeen = false
        /** Страховка погашенного экрана уже включалась для этой отправки. */
        @Volatile var assisted = false
        fun deleteFiles() {
            try { zip?.delete() } catch (e: Exception) { }
            images.forEach { try { it.file.delete() } catch (e: Exception) { } }
        }
    }
    private val taskQueue = ArrayDeque<TaskJob>()
    private var job: TaskJob? = null

    /** Поток интерфейса. Задачи одной вкладки идут по очереди: каждая — в свой новый чат. */
    fun enqueueTask(reqId: String, text: String, zip: File?, images: List<ClaudeTaskImage> = emptyList(), plain: Boolean = false, resumePath: String? = null, fixit: Boolean = false) {
        taskQueue.addLast(TaskJob(reqId, text, zip, images, plain, resumePath, fixit))
        if (job == null) nextTask()
    }

    private fun nextTask() {
        val j = taskQueue.pollFirst() ?: return
        job = j
        val v = ensureView()
        j.lastChangeAt = System.currentTimeMillis()
        renderBehind(v)
        if (hiddenNow()) syncRender(v) // приложение свёрнуто или окна нет: страницу сразу в окно-насест, чтобы она получала кадры
        v.loadUrl(taskUrl(j))
        handler.postDelayed(jobTimeout, TASK_TIMEOUT_MS)
        handler.postDelayed(taskPoll, TASK_POLL_MS)
    }

    /** Куда идёт отправка: новый чат или (доделать в том же диалоге) адрес прежнего чата. */
    private fun taskUrl(j: TaskJob): String = if (j.resumePath != null) "https://claude.ai" + j.resumePath else NEW_URL

    private val jobTimeout = Runnable { job?.let { finishJob(it, false, "время ожидания вышло" + stageNote(it)) } }

    private fun stageNote(j: TaskJob): String =
        if (j.stage.isNotEmpty()) " (этап: ${j.stage})" else " (страница не запустила отправку)"

    /**
     * Пока идёт отправка, а вкладка не на экране: WebView стоит на месте, но ПОД главным (отрицательная глубина), а не за краем экрана.
     * Закрытый, но нарисованный WebView Chromium не усыпляет; вне экрана страницу могут не рисовать, и claude.ai не успевает собрать поле ввода.
     */
    private fun renderBehind(v: WebView) {
        if (shown || perch != null || host == null) return
        behind = true
        setKeepAwake(v, true)
        try { v.onResume(); v.resumeTimers() } catch (e: Throwable) { }
        val cur = v.layoutParams as? FrameLayout.LayoutParams
        if (cur == null || cur.width != ViewGroup.LayoutParams.MATCH_PARENT || cur.height != ViewGroup.LayoutParams.MATCH_PARENT || cur.leftMargin != 0 || cur.topMargin != 0) {
            v.layoutParams = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        }
        v.translationZ = -1f
        v.translationX = 0f
    }

    /** Мы сказали Chromium «окно скрыто» (GONE) — при следующем показе или включении keepAwake это нужно отменить. */
    private var visSentGone = false

    /**
     * Пока у агента есть работа, страница не должна считаться скрытой, даже когда приложение свёрнуто. Свёрнутое окно получает видимость GONE,
     * Chromium признаёт страницу скрытой: кадры не рисуются, таймеры замедлены, а интерфейс claude.ai (панель просмотра fix.zip с кнопкой «Скачать»)
     * не собирается — автоскачивание тогда виснет на шаге 2, пока человек не зайдёт на вкладку. SiteWebView.keepAwake подменяет GONE на VISIBLE
     * (так же держатся вкладки-сайты с фоновым видео); если окно уже скрыто, видимость отправляется странице заново.
     */
    private fun setKeepAwake(v: WebView, on: Boolean) {
        val sv = v as? SiteWebView ?: return
        if (sv.keepAwake == on) return
        sv.keepAwake = on
        try {
            if (on) {
                visSentGone = false
                sv.dispatchWindowVisibilityChanged(View.VISIBLE)
            } else if (!NotifyStore.appForeground && !shown && perch == null) {
                visSentGone = true
                sv.dispatchWindowVisibilityChanged(View.GONE)
            }
        } catch (e: Throwable) { }
    }

    // ---------- окно-насест: страница получает кадры и в свёрнутом приложении ----------
    // Окно Activity в свёрнутом приложении не рисуется, а WebView получает кадры (BeginFrame) только от рисования своего окна. Без кадров у страницы
    // замирают requestAnimationFrame и CSS-анимации, и панель просмотра fix.zip не достраивается (нет кнопки «Скачать»). Поэтому на время работы
    // агента WebView переезжает в отдельное окно поверх приложений — его система продолжает рисовать (так же держится видео вкладок-сайтов: FloatingVideo).

    /** Окно-насест с WebView этой вкладки; null — WebView лежит в [host] (или окна нет и WebView отцеплен). */
    private var perch: FrameLayout? = null
    private var perchLp: WindowManager.LayoutParams? = null
    private var perchNoted = false
    /** Где сейчас точка (px экрана) и недавние места: см. [PerchSpot]. Живут, пока жива вкладка, — новое окно-насест не повторяет прежние места. */
    private var perchX = -1
    private var perchY = -1
    private val perchRecent = ArrayList<Pair<Int, Int>>()
    private val perchRnd: Random = Random.Default

    private fun overlayAllowed(): Boolean = ClaudeRuntime.canPerch(appCtx)

    private fun windowManager(): WindowManager = appCtx.getSystemService(Context.WINDOW_SERVICE) as WindowManager

    private fun perchNote(msg: String) {
        if (perchNoted) return
        perchNoted = true
        try { AutoCommit.recordNote(appCtx, msg) } catch (e: Exception) { }
    }

    /** Приложение свёрнуто или окна приложения нет вовсе: страница живёт без окна приложения. */
    private fun hiddenNow(): Boolean = appHidden || window == null

    /** Размер экрана в px (вместе с системными панелями): в его пределах выбирается место точки. */
    @Suppress("DEPRECATION")
    private fun screenSize(): Pair<Int, Int> {
        try {
            val wm = windowManager()
            if (Build.VERSION.SDK_INT >= 30) {
                val b = wm.currentWindowMetrics.bounds
                if (b.width() > 0 && b.height() > 0) return Pair(b.width(), b.height())
            } else {
                val dm = android.util.DisplayMetrics()
                wm.defaultDisplay.getRealMetrics(dm)
                if (dm.widthPixels > 0 && dm.heightPixels > 0) return Pair(dm.widthPixels, dm.heightPixels)
            }
        } catch (e: Throwable) { }
        val dm = appCtx.resources.displayMetrics
        return Pair(dm.widthPixels, dm.heightPixels)
    }

    /** Новое случайное место точки (см. [PerchSpot.next]); запоминается в недавних. */
    private fun pickPerchSpot(): Pair<Int, Int> {
        val size = screenSize()
        val p = PerchSpot.next(perchX, perchY, size.first, size.second, perchRecent, perchRnd)
        perchX = p.first
        perchY = p.second
        PerchSpot.remember(perchRecent, p)
        android.util.Log.d("ClaudeTab", "perch " + tabId + " x=" + p.first + " y=" + p.second + " screen=" + size.first + "x" + size.second)
        return p
    }

    /** Каждые 2–3 минуты точка перескакивает на новое место: тот же WebView, страница не перезагружается и не мигает. */
    private val perchMove = object : Runnable {
        override fun run() {
            val box = perch
            val lp = perchLp
            if (box == null || lp == null) return
            try {
                val spot = pickPerchSpot()
                lp.x = spot.first
                lp.y = spot.second
                windowManager().updateViewLayout(box, lp)
            } catch (e: Exception) { }
            handler.postDelayed(this, PerchSpot.delayMs(perchRnd))
        }
    }

    private fun schedulePerchMove() {
        handler.removeCallbacks(perchMove)
        handler.postDelayed(perchMove, PerchSpot.delayMs(perchRnd))
    }

    /** WebView переезжает в крошечное окно поверх приложений. true — он там (уже был или переехал). */
    private fun perchOn(v: WebView): Boolean {
        if (perch != null) return true
        if (!overlayAllowed()) {
            perchNote("страницам Claude без открытого приложения нужно разрешение «Поверх других приложений»: без него страница в фоне не рисуется, «Привет» по расписанию и fix.zip не работают")
            return false
        }
        val dm = appCtx.resources.displayMetrics
        val hostNow = host
        // размер WebView остаётся прежним — страница не перестраивается, окно показывает лишь его угол
        val w = if (v.width > 0) v.width else if (hostNow != null && hostNow.width > 0) hostNow.width else dm.widthPixels
        val h = if (v.height > 0) v.height else if (hostNow != null && hostNow.height > 0) hostNow.height else dm.heightPixels
        val box = FrameLayout(ClaudeRuntime.viewContext())
        box.clipChildren = true
        val type = if (Build.VERSION.SDK_INT >= 26) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY else WindowManager.LayoutParams.TYPE_PHONE
        val flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
            WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
            WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED // без него WebView в окне не рисуется
        val lp = WindowManager.LayoutParams(1, 1, type, flags, PixelFormat.TRANSLUCENT)
        // абсолютные координаты экрана; место каждый раз случайное (AMOLED: один и тот же пиксель постоянно гореть не должен)
        lp.gravity = Gravity.TOP or Gravity.START
        val spot = pickPerchSpot()
        lp.x = spot.first
        lp.y = spot.second
        lp.alpha = 0.01f // точка 1×1 px, глазом не видна
        try {
            (v.parent as? ViewGroup)?.removeView(v)
            v.translationX = 0f
            v.translationY = 0f
            v.translationZ = 0f
            // вырезы и обрезка по краям рисуют страницу не с угла: в окне-насесте они не нужны
            (v as? SiteWebView)?.let { it.setCrop(0, 0); it.setHoles(emptyList(), 0f) }
            box.addView(v, FrameLayout.LayoutParams(w, h))
            windowManager().addView(box, lp)
            perch = box
            perchLp = lp
            schedulePerchMove()
            return true
        } catch (e: Exception) {
            try { box.removeView(v) } catch (e2: Exception) { }
            try { windowManager().removeViewImmediate(box) } catch (e3: Exception) { }
            backToHost(v)
            perchNote("не удалось поставить страницу Claude в фоновое окно: " + (e.message ?: e.javaClass.simpleName))
            return false
        }
    }

    /** Окно-насест убирается, WebView возвращается в [host] на своё место (окна нет — остаётся отцепленным). */
    private fun perchOff(v: WebView?) {
        val box = perch ?: return
        perch = null
        perchLp = null
        handler.removeCallbacks(perchMove)
        try { windowManager().removeViewImmediate(box) } catch (e: Exception) { }
        val w = v ?: view
        if (w != null) backToHost(w)
    }

    /** Вкладку закрывают: окно-насест убирается вместе с WebView в нём (сам WebView уничтожит destroy). */
    private fun dropPerch() {
        val box = perch ?: return
        perch = null
        perchLp = null
        handler.removeCallbacks(perchMove)
        try { windowManager().removeViewImmediate(box) } catch (e: Exception) { }
        try { box.removeAllViews() } catch (e: Exception) { }
    }

    /** WebView снова в [host]: на экране (если вкладка открыта), под главным окном (агент работает) или за краем (простой). Окна нет — WebView просто отцепляется. */
    private fun backToHost(v: WebView) {
        (v.parent as? ViewGroup)?.removeView(v)
        val hostNow = host ?: return
        hostNow.addView(v, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        val d = appCtx.resources.displayMetrics.density
        (v as? SiteWebView)?.setHoles(holes, 8f * d)
        if (shown) {
            val crop = if (Build.VERSION.SDK_INT >= 29) (CROP_DP * d).roundToInt() else 0
            (v as? SiteWebView)?.setCrop(crop, crop)
            layoutShown(v)
            behind = false
            v.translationZ = 0f
            v.translationX = 0f
        } else if (needsRender()) {
            behind = false
            renderBehind(v)
        } else parkOffscreen(v)
    }

    /** Приложение свёрнуто (MainActivity.onStop): страницам, у которых есть работа, нужно окно-насест. */
    fun onAppHidden() {
        val v = view ?: return
        returnPending = false
        returnSeq++ // отложенный возврат прошлого разворачивания больше не нужен
        syncRender(v)
    }

    /**
     * Приложение снова на экране (MainActivity.onStart): WebView возвращается из окна-насеста. Если вкладка не открыта, он встаёт ПОД главную
     * страницу ([renderBehind]), а она в первые кадры после возврата ещё не нарисована — сквозь неё мелькает окно агента, и только потом появляется
     * место, где человек был. Поэтому WebView остаётся в насесте (невидим, кадры получает), пока главное окно не скажет «страница нарисована».
     */
    fun onAppVisible() {
        if (view == null) return
        val w = window
        if (perch != null && !shown && w != null) {
            returnPending = true
            val seq = ++returnSeq
            val back = Runnable { if (seq == returnSeq && returnPending) finishReturn() }
            handler.postDelayed(back, RETURN_MAX_MS) // страховка: сигнала нет — возвращаем всё равно
            try { w.whenPageDrawn { handler.post(back) } } catch (e: Throwable) { handler.post(back) }
            return
        }
        finishReturn()
    }

    /** Возврат из насеста отложен до того, как главная страница нарисуется ([onAppVisible]). */
    private var returnPending = false
    private var returnSeq = 0

    /** WebView возвращается на место (после ожидания в насесте или сразу). */
    private fun finishReturn() {
        returnPending = false
        returnSeq++
        val v = view ?: return
        perchOff(v)
        syncRender(v)
    }

    /** Отложенный возврат больше не нужен (вкладку открыли): WebView сразу уходит из насеста на место. */
    private fun cancelReturn(v: WebView) {
        returnPending = false
        returnSeq++
        perchOff(v)
    }

    /**
     * Открылось окно приложения ([ClaudeRuntime.adopt], MainActivity.buildLayout): WebView подписывается на меню выделения нового окна.
     * Если он сидит в окне-насесте, там и остаётся до [onAppVisible] (идущая отправка не прерывается); если отцеплен — возвращается в окно.
     */
    fun onWindowAdopted() {
        val v = view ?: return
        (v as? SiteWebView)?.selectionListener = window?.siteSelectionMenu
        if (perch != null) return
        backToHost(v)
    }

    /**
     * Окно приложения уничтожено ([ClaudeRuntime.release], MainActivity.onDestroy): WebView НЕ уничтожается. Он выходит из окна приложения
     * (иначе держит дерево уничтоженной Activity) и, если у агента есть работа, живёт в окне-насесте; без работы остаётся отцепленным.
     */
    fun onWindowReleased() {
        shown = false
        returnPending = false
        returnSeq++ // сигнала от закрытого окна не будет
        val v = view ?: return
        (v as? SiteWebView)?.let { it.selectionListener = null; it.setCrop(0, 0); it.setHoles(emptyList(), 0f) }
        try { v.clearFocus() } catch (e: Exception) { }
        if (perch == null) (v.parent as? ViewGroup)?.removeView(v)
        syncRender(v)
    }

    // ---------- страховка: отправка без окна при погашенном экране ----------
    // Неизвестное (ТЗ 3.4): получает ли окно-насест кадры при выключенном экране. Если отправка «Привета» стоит без движения при погашенном экране —
    // экран на время отправки включается приглушённо (SCREEN_DIM + ACQUIRE_CAUSES_WAKEUP), не дольше SCREEN_ASSIST_MS; в нормальном случае экран не трогается.
    private var screenLock: PowerManager.WakeLock? = null

    private fun screenIsOff(): Boolean = try {
        !(appCtx.getSystemService(Context.POWER_SERVICE) as PowerManager).isInteractive
    } catch (e: Throwable) { false }

    @Suppress("DEPRECATION")
    private fun screenAssist(on: Boolean) {
        try {
            if (on) {
                if (screenLock?.isHeld == true) return
                val pm = appCtx.getSystemService(Context.POWER_SERVICE) as PowerManager
                val l = pm.newWakeLock(PowerManager.SCREEN_DIM_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP, "lifetracker:agentscreen")
                l.setReferenceCounted(false)
                l.acquire(SCREEN_ASSIST_MS)
                screenLock = l
            } else {
                val l = screenLock
                screenLock = null
                if (l != null && l.isHeld) l.release()
            }
        } catch (e: Throwable) {
            // без страховки отправка идёт как есть
        }
    }

    private fun parkOffscreen(v: WebView) {
        if (perch != null) return // за краем экрана WebView в окне-насесте кадров не получает
        behind = false
        v.translationZ = 0f
        v.translationX = OFFSCREEN_X
    }

    private fun taskActive(): Boolean = job?.let { !it.done } == true

    /** Страница стоит под главным окном и рисуется (а не запаркована за краем экрана). */
    @Volatile private var behind = false

    /**
     * Агенту нужна рисуемая страница: идёт отправка задачи или у него есть незаконченный запуск (ждёт ответа Claude, скачивает и коммитит fix.zip).
     * Запаркованную за краем экрана страницу Chromium не рисует: ни кадров, ни анимаций, и интерфейс claude.ai (панель просмотра файла с кнопкой
     * «Скачать») собирается нестабильно — автоскачивание fix.zip тогда не находит кнопку, а шаг 2 в острове висит. Поэтому, пока у агента есть
     * работа, страница остаётся нарисованной под главным окном ([renderBehind]), а паркуется только в простое.
     */
    private fun needsRender(): Boolean = taskActive() || AgentRuns.tabBusy(tabId)

    /** Привести положение скрытой вкладки в соответствие с работой агента (зовётся при скрытии, после задачи и из опроса). */
    private fun syncRender(v: WebView) {
        val need = needsRender()
        setKeepAwake(v, need)
        // Приложение свёрнуто, а у агента есть работа: WebView живёт в окне-насесте (там страница получает кадры), иначе возвращается на место.
        if (hiddenNow() && need) {
            if (perch != null || perchOn(v)) return
        } else if (perch != null) {
            if (returnPending) return // возврат ждёт кадра главной страницы ([onAppVisible]): WebView пока остаётся в насесте
            perchOff(v)
        }
        if (host == null) return // окна нет, насеста тоже: WebView отцеплен, класть некуда
        if (shown) return
        if (need) {
            if (!behind) renderBehind(v)
            else if (!NotifyStore.appForeground) { try { v.onResume(); v.resumeTimers() } catch (e: Throwable) { } }
        } else parkOffscreen(v) // паркуем всегда: после show() страница стоит на экране (behind = false), и без этого скрытая вкладка оставалась поверх интерфейса
    }

    // ---------- чаты «обычной задачи» ----------
    // В таких чатах fix.zip не качается автоматически и не коммитится: адреса (/chat/<id>) помнит вкладка (SharedPreferences, не больше MAX_PLAIN_CHATS).
    private fun plainChatList(): MutableList<String> =
        (prefs.getString(k(KEY_PLAIN_CHATS), "") ?: "").split("\n").filter { it.startsWith("/chat/") }.toMutableList()

    /** Путь /chat/<id> из адреса claude.ai; null — страница не в чате. */
    private fun chatPathOf(url: String?): String? {
        if (url.isNullOrBlank()) return null
        return try {
            val u = Uri.parse(url)
            if (u.host?.lowercase() != "claude.ai") null else u.path?.takeIf { it.startsWith("/chat/") && it.length > 6 }?.trimEnd('/')
        } catch (e: Exception) { null }
    }

    private fun markPlainChat(path: String) {
        val l = plainChatList()
        if (path in l) return
        l.add(path)
        while (l.size > MAX_PLAIN_CHATS) l.removeAt(0)
        prefs.edit().putString(k(KEY_PLAIN_CHATS), l.joinToString("\n")).apply()
    }

    /** Открыт ли сейчас чат, созданный обычной задачей. */
    private fun inPlainChat(v: WebView?): Boolean {
        val p = chatPathOf(try { v?.url } catch (e: Exception) { null }) ?: return false
        return p in plainChatList()
    }

    /** Страница сейчас в чате (/chat/…): новый диалог создан, то есть сообщение ушло. */
    private fun onChatPage(v: WebView): Boolean {
        val p = try { Uri.parse(v.url ?: "").path ?: "" } catch (e: Exception) { "" }
        return p.startsWith("/chat/")
    }

    /** Страницу грузим заново: onPageFinished снова запустит передачу архива. */
    private fun restartJob(j: TaskJob, v: WebView) {
        if (j.done || j.restarts >= TASK_MAX_RESTARTS) return
        // Сообщение могло уйти: заново страницу не грузим, иначе задача отправится ещё раз.
        if (j.sentSeen) return
        if (j.resumePath == null && j.gen > 0 && onChatPage(v)) { j.sentSeen = true; finishJob(j, true, ""); return }
        j.restarts++
        j.lastChangeAt = System.currentTimeMillis()
        j.lastSig = ""
        j.stage = ""
        v.loadUrl(taskUrl(j))
    }

    private val taskPoll = object : Runnable {
        override fun run() {
            val j = job ?: return
            val v = view
            if (v == null) { finishJob(j, false, "страница Claude не открыта"); return }
            v.evaluateJavascript("(window.__ltTask?window.__ltTask.status():null)") { raw ->
                if (job !== j) return@evaluateJavascript
                val now = System.currentTimeMillis()
                var o: JSONObject? = null
                if (raw != null && raw.startsWith("{")) {
                    try { o = JSONObject(raw) } catch (e: Exception) { o = null }
                }
                if (o == null || o.optString("reqId") != j.reqId) {
                    // страница ушла в чат — сообщение отправлено, скрипт остался в прежней странице; заново не отправляем
                    // (при отправке в прежний чат страница и так в чате — там готовность говорит только скрипт)
                    if (j.resumePath == null && j.gen > 0 && onChatPage(v)) { j.sentSeen = true; finishJob(j, true, ""); return@evaluateJavascript }
                    // скрипт отправки ещё не стартовал (или страница потеряла его): ждём, а если долго — грузим заново
                    assistScreenIfStuck(j, now)
                    if (now - j.lastChangeAt > TASK_STALL_MS) restartJob(j, v)
                    return@evaluateJavascript
                }
                val sig = o.optString("state") + "|" + o.optString("msg")
                if (sig != j.lastSig) { j.lastSig = sig; j.lastChangeAt = now }
                assistScreenIfStuck(j, now)
                if (o.optString("state") == "working") j.stage = o.optString("msg")
                if (o.optString("msg") == STAGE_SENT) j.sentSeen = true
                o.optString("path").let { if (it.startsWith("/chat/")) j.chatPath = it }
                when (o.optString("state")) {
                    "sent" -> finishJob(j, true, o.optString("msg")) // непустое msg — предупреждение (например, картинка не подтвердилась)
                    "error" -> finishJob(j, false, o.optString("msg").ifEmpty { "не удалось отправить" })
                }
            }
            handler.postDelayed(this, TASK_POLL_MS)
        }
    }

    /** Отправка стоит без движения, окно приложения не рисуется (или его нет), а экран погашен — на время отправки включаем экран приглушённо. Один раз за отправку. */
    private fun assistScreenIfStuck(j: TaskJob, now: Long) {
        if (j.assisted || j.done) return
        if (!hiddenNow() || now - j.lastChangeAt < SCREEN_ASSIST_AFTER_MS) return
        if (!screenIsOff()) return
        j.assisted = true
        screenAssist(true)
        try { AutoCommit.recordNote(appCtx, "отправка без окна при погашенном экране застряла на " + (SCREEN_ASSIST_AFTER_MS / 1000) + " с — экран включён приглушённо на время отправки") } catch (e: Exception) { }
    }

    private fun finishJob(j: TaskJob, ok: Boolean, msg: String) {
        if (j.done) return
        j.done = true
        if (j.assisted) screenAssist(false)
        handler.removeCallbacks(jobTimeout)
        handler.removeCallbacks(taskPoll)
        // обычная задача ушла: чат запоминается, чтобы fix.zip в нём не забирался автоматически (адрес берём у страницы, а если её нет — у самой вкладки)
        if (ok && j.plain) {
            val cp = if (j.chatPath.startsWith("/chat/")) j.chatPath else chatPathOf(try { view?.url } catch (e: Exception) { null })
            if (cp != null) markPlainChat(cp)
        }
        // задача fix.zip ушла: запоминаем чат агента — туда же её можно отправить доделывать, если токены кончатся (+N+ у задачи)
        if (ok && !j.plain) {
            val cp = j.resumePath ?: (if (j.chatPath.startsWith("/chat/")) j.chatPath else chatPathOf(try { view?.url } catch (e: Exception) { null }))
            if (cp != null) try { ClaudeTaskChats.put(appCtx, j.reqId, tabId, cp) } catch (e: Exception) { }
        }
        ClaudeTaskResults.add(j.reqId, ok, msg)
        j.deleteFiles()
        if (job === j) job = null
        if (taskQueue.isEmpty() && !shown) view?.let { if (ok) renderBehind(it) else syncRender(it) } // задача ушла — агент ждёт ответа, страница должна рисоваться
        nextTask()
    }

    private fun failAllTasks(msg: String) {
        job?.let { finishJobNoNext(it, msg) }
        job = null
        while (true) { val q = taskQueue.pollFirst() ?: break; finishJobNoNext(q, msg) }
    }

    private fun finishJobNoNext(j: TaskJob, msg: String) {
        if (j.done) return
        j.done = true
        if (j.assisted) screenAssist(false)
        ClaudeTaskResults.add(j.reqId, false, msg)
        j.deleteFiles()
    }

    private fun onTaskPageFinished(v: WebView?, url: String?) {
        val j = job ?: return
        if (v == null || j.done) return
        val u = try { Uri.parse(url) } catch (e: Exception) { return }
        if (u.host?.lowercase() != "claude.ai") return
        val path = u.path ?: "/"
        if (path.startsWith("/login") || path.startsWith("/logout")) {
            finishJob(j, false, "во вкладке нет входа в Claude — войдите и повторите")
            return
        }
        // Отправка в прежний чат: страница должна открыться именно на нём, а не на новом диалоге (чат удалён — claude.ai уводит на /new)
        val resume = j.resumePath
        if (resume != null) {
            if (path.trimEnd('/') == resume) { if (!j.sentSeen) startUpload(v, j) }
            else if (path == "/new" || path == "/" || path.isEmpty()) {
                try { ClaudeTaskChats.forget(appCtx, j.reqId) } catch (e: Exception) { }
                finishJob(j, false, "прежний диалог агента не найден (возможно, удалён)")
            }
            return
        }
        // Страница ушла в чат: сообщение отправлено (скрипт остался в прежней странице). Заново не отправляем.
        if (path.startsWith("/chat/")) {
            if (j.gen > 0) { j.sentSeen = true; finishJob(j, true, "") }
            return
        }
        if (path == "/new" || path == "/" || path.isEmpty()) startUpload(v, j)
    }

    /** Страница нового чата загружена: кладём в неё архив кусками и запускаем отправку. Новая загрузка страницы начинает заново (gen). */
    private fun startUpload(v: WebView, j: TaskJob) {
        val myGen = ++j.gen
        val script = try {
            appCtx.assets.open("claude/send_task.js").bufferedReader(Charsets.UTF_8).use { it.readText() }
        } catch (e: Exception) {
            finishJob(j, false, "в приложении нет скрипта отправки")
            return
        }
        // файл №0 — архив (у обычной задачи его нет), №1… — картинки задачи (send_task.js 1.2)
        val zip = j.zip
        val files = ArrayList<Pair<Int, File>>()
        if (zip != null) files.add(0 to zip)
        j.images.forEachIndexed { i, im -> files.add((i + 1) to im.file) }
        v.evaluateJavascript(script + (if (zip != null) "\nwindow.__ltTaskInit(" + zip.length() + ", 0);" else ""), null)
        Thread {
            try {
                for ((idx, f) in files) {
                    if (idx > 0) {
                        val size = f.length()
                        ClaudeRuntime.ui {
                            val cur = view
                            if (cur != null && !j.done && j.gen == myGen) cur.evaluateJavascript("window.__ltTaskInit(" + size + ", " + idx + ")", null)
                        }
                    }
                    f.inputStream().use { ins ->
                        val raw = ByteArray(TASK_CHUNK)
                        while (true) {
                            if (j.done || j.gen != myGen) return@Thread
                            j.lastChangeAt = System.currentTimeMillis()
                            val n = readFully(ins, raw)
                            if (n <= 0) break
                            val b64 = Base64.encodeToString(raw, 0, n, Base64.NO_WRAP)
                            val latch = CountDownLatch(1)
                            ClaudeRuntime.ui {
                                val cur = view
                                if (cur == null || j.done || j.gen != myGen) latch.countDown()
                                else cur.evaluateJavascript("window.__ltTaskPut&&window.__ltTaskPut('" + b64 + "', " + idx + ")") { latch.countDown() }
                            }
                            if (!latch.await(30, TimeUnit.SECONDS)) throw IOException("страница не отвечает")
                            if (n < raw.size) break
                        }
                    }
                }
                if (j.done || j.gen != myGen) return@Thread
                val imgs = JSONArray()
                j.images.forEach { imgs.put(JSONObject().put("name", it.name).put("type", it.mime)) }
                val cfg = JSONObject().put("reqId", j.reqId).put("text", j.text).put("name", if (zip != null) (if (j.fixit) ClaudeTaskZip.FILE_NAME_FIXIT else ClaudeTaskZip.FILE_NAME) else "").put("plain", j.plain).put("fixit", j.fixit).put("resume", j.resumePath != null).put("images", imgs).put("attempt", j.attempt).toString()
                ClaudeRuntime.ui {
                    if (!j.done && j.gen == myGen) view?.evaluateJavascript("window.__ltTaskStart(" + cfg + ")", null)
                }
            } catch (e: Exception) {
                ClaudeRuntime.ui { if (j.gen == myGen) finishJob(j, false, "не удалось передать архив странице: " + (e.message ?: "ошибка")) }
            }
        }.start()
    }

    // ---------- архив репозитория в ТЕКУЩИЙ диалог (кнопка «ящик со стрелкой» нижнего ряда) ----------
    @Volatile private var attaching = false

    /** Поток интерфейса. Скачивает архив с GitHub и прикрепляет его в открытом чате вкладки; сообщение не отправляет. Ход и итог — всплывающими подсказками. */
    fun attachRepo(fixit: Boolean = false): Boolean {
        val v = view
        if (v == null) { toast("Страница Claude ещё не загружена"); return false }
        if (attaching) { toast("Архив уже прикрепляется"); return false }
        if (taskActive()) { toast("Сейчас идёт отправка задачи — подождите"); return false }
        // fixit.zip — архив репозитория swipeglide (адрес из настроек), fix.zip — bible-tracker
        val zipUrl: String = if (fixit) {
            AutoCommit.fixitArchiveUrl(appCtx) ?: run { toast("В блоке «Автокоммит fixit.zip (swipeglide)» не заданы owner и repo"); return false }
        } else ClaudeTaskZip.URL_MAIN
        val attachName = if (fixit) ClaudeTaskZip.FILE_NAME_FIXIT else ClaudeTaskZip.FILE_NAME
        attaching = true
        toast("Скачиваю репозиторий с GitHub…")
        val rid = "attach" + java.lang.Long.toString(System.currentTimeMillis(), 36)
        Thread {
            var zip: File? = null
            var err = ""
            try {
                val file: File = try { ClaudeTaskZip.download(appCtx.cacheDir, rid, url = zipUrl) } catch (e: Exception) { throw IOException("не удалось скачать репозиторий: " + (e.message ?: "нет сети")) }
                zip = file
                val script = try {
                    appCtx.assets.open("claude/attach_repo.js").bufferedReader(Charsets.UTF_8).use { it.readText() }
                } catch (e: Exception) { throw IOException("в приложении нет скрипта прикрепления") }
                ClaudeRuntime.ui { toast("Прикрепляю архив к диалогу…") }
                runOnUiAndWait { cur -> cur.evaluateJavascript(script + "\nwindow.__ltAttachInit(" + file.length() + ");", null) }
                file.inputStream().use { ins ->
                    val raw = ByteArray(TASK_CHUNK)
                    while (true) {
                        val n = readFully(ins, raw)
                        if (n <= 0) break
                        val b64 = Base64.encodeToString(raw, 0, n, Base64.NO_WRAP)
                        runOnUiAndWait { cur -> cur.evaluateJavascript("window.__ltAttachPut&&window.__ltAttachPut('" + b64 + "')", null) }
                        if (n < raw.size) break
                    }
                }
                val cfg = JSONObject().put("name", attachName).toString()
                runOnUiAndWait { cur -> cur.evaluateJavascript("window.__ltAttachStart(" + cfg + ")", null) }
                // ждём итог от страницы (до 3 минут)
                val end = System.currentTimeMillis() + 180_000L
                var state = ""
                var msg = ""
                while (System.currentTimeMillis() < end) {
                    Thread.sleep(1000)
                    val raw = evalAndWait("(window.__ltAttach?JSON.stringify(window.__ltAttach.status()):null)") ?: continue
                    val txt = raw.trim()
                    if (txt == "null" || txt.isEmpty()) { state = "error"; msg = "страница сменилась до конца прикрепления"; break }
                    try {
                        val inner = org.json.JSONTokener(txt).nextValue() // evaluateJavascript отдаёт строку JSON в кавычках
                        val o = JSONObject(inner as String)
                        state = o.optString("state"); msg = o.optString("msg")
                    } catch (e: Exception) { }
                    if (state == "done" || state == "error") break
                }
                if (state == "done") { /* итог ниже */ }
                else if (state == "error") err = msg.ifEmpty { "ошибка" }
                else err = "время ожидания вышло"
            } catch (e: Exception) {
                err = e.message ?: "ошибка"
            } finally {
                try { zip?.delete() } catch (e: Exception) { }
                attaching = false
            }
            ClaudeRuntime.ui { toast(if (err.isEmpty()) "Репозиторий прикреплён к диалогу" else "Не прикрепил архив: $err") }
        }.start()
        return true
    }

    /** Выполнить на потоке интерфейса действие с WebView вкладки и дождаться его (не звать из потока интерфейса). */
    private fun runOnUiAndWait(block: (WebView) -> Unit) {
        val latch = CountDownLatch(1)
        var gone = false
        ClaudeRuntime.ui {
            try { val cur = view; if (cur == null) gone = true else block(cur) } catch (e: Exception) { gone = true } finally { latch.countDown() }
        }
        if (!latch.await(30, TimeUnit.SECONDS)) throw IOException("страница не отвечает")
        if (gone) throw IOException("страница Claude закрыта")
    }

    /** Выполнить скрипт и вернуть его результат (JSON-текст) или null; не звать из потока интерфейса. */
    private fun evalAndWait(js: String): String? {
        val latch = CountDownLatch(1)
        var out: String? = null
        ClaudeRuntime.ui {
            try { val cur = view; if (cur == null) latch.countDown() else cur.evaluateJavascript(js) { r -> out = r; latch.countDown() } } catch (e: Exception) { latch.countDown() }
        }
        return if (latch.await(10, TimeUnit.SECONDS)) out else null
    }

    private fun readFully(ins: InputStream, buf: ByteArray): Int {
        var total = 0
        while (total < buf.size) {
            val n = ins.read(buf, total, buf.size - total)
            if (n < 0) break
            total += n
        }
        return total
    }

    private fun cfgJson(): String = JSONObject().put("enabled", autoEnabled()).put("text", autoText()).toString()

    @SuppressLint("SetJavaScriptEnabled")
    /**
     * Скругляет правый верхний угол страницы Claude на 14 dp (как у вкладок-сайтов и окна настроек). Без обрезки полей работает контур вида,
     * с обрезкой (WebView шире видимой области на CROP_DP с каждой стороны) угол видимой области скругляется в SiteWebView.onDraw (cornerTR).
     */
    private fun roundTopRight(v: WebView) {
        val r = 14f * appCtx.resources.displayMetrics.density
        v.outlineProvider = object : ViewOutlineProvider() {
            override fun getOutline(view: View, outline: Outline) {
                outline.setRoundRect(-r.toInt(), 0, view.width, (view.height + r).toInt(), r)
            }
        }
        v.clipToOutline = true
        v.invalidateOutline()
        (v as? SiteWebView)?.setCornerTopRight(r)
    }

    private fun ensureView(): WebView {
        view?.let { it.setBackgroundColor(SiteBackdrop.color(appCtx)); return it }
        val v = SiteWebView(ClaudeRuntime.viewContext()) // контекст приложения в теме приложения: WebView не привязан к Activity
        // Профиль задаётся до любых других действий с WebView. Не вышло — вкладка не грузит claude.ai (общий вход подставлять нельзя).
        var profileOk = true
        if (profileName != null) {
            profileOk = try {
                if (!profilesSupported()) false else {
                    ProfileStore.getInstance().getOrCreateProfile(profileName)
                    WebViewCompat.setProfile(v, profileName)
                    true
                }
            } catch (e: Throwable) { false }
        }
        v.setHoles(holes, 8f * appCtx.resources.displayMetrics.density)
        v.enablePullRefresh { perch == null }
        roundTopRight(v)
        v.selectionListener = window?.siteSelectionMenu // нет окна — нет и меню; подпишется при открытии окна (onWindowAdopted)
        v.hotkeyForwarder = { combo -> window?.forwardHotkey(combo) }
        v.setBackgroundColor(SiteBackdrop.color(appCtx))
        v.isVerticalScrollBarEnabled = false
        v.isHorizontalScrollBarEnabled = false
        val s = v.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.allowFileAccess = false
        s.allowContentAccess = false
        s.setSupportMultipleWindows(false)
        s.javaScriptCanOpenWindowsAutomatically = false
        // Метка «; wv» в user-agent заставляет часть сайтов показывать упрощённую страницу или отказывать во входе.
        s.userAgentString = s.userAgentString.replace("; wv", "")
        val cookies = if (profileOk) cookieMgr() else CookieManager.getInstance()
        cookies.setAcceptCookie(true)
        cookies.setAcceptThirdPartyCookies(v, true)

        // Файл с claude.ai скачивает само приложение: http/https — движок, ход виден в плавающем острове; blob: и data: — PageDownloads (этап 6).
        // Имя из атрибута `download` WebView не передаёт (приходит пусто → «download» без расширения): спрашиваем у страницы, что она запомнила ([injectDownloadHook]).
        // Android 5.0–5.1: blob: отдаётся узким мостом (на 6.0+ — одноразовым каналом PageDownloads); ставится до загрузки страницы.
        AutoCommit.LegacyBlob.install(v)
        v.setDownloadListener { url, ua, cd, mime, _ ->
            val go = { disposition: String? ->
                // fix.zip с ответом агента забирает автокоммит (AutoCommit); любой другой файл — как раньше.
                // Скрипт автоскачивания (auto_fix.js) только что нажал на карточку? Тогда zip без имени — тоже ожидаемый fix.zip.
                val decide = { expected: Boolean ->
                    // в чате «обычной задачи» fix.zip не коммитится: файл скачивается как любой другой
                    val taken = if (inPlainChat(v)) false else try {
                        // чат на странице известен (задача ушла в него из приложения) — fix.zip достанется запуску именно этой задачи, а не самому давнему запуску вкладки
                        val hint = try { ClaudeTaskChats.reqOf(appCtx, tabId, chatPathOf(v.url)) } catch (e: Exception) { "" }
                        AutoCommit.intercept(appCtx, v, PageDownloadLogic.pageFileName(disposition, mime), url, ua, mime, cookieMgr(), expected, tabId, hint, AgentRuns.peekFixit(tabId, hint))
                    } catch (e: Exception) { false }
                    if (!taken) {
                        try { window?.downloadPageFile(v, url, ua, disposition, mime, v.url, "set2s_10", cookieMgr()) } catch (e: Exception) { } // без окна файл со страницы не сохраняется: fix.zip забирает AutoCommit выше
                    }
                }
                try {
                    v.evaluateJavascript("(Date.now()-(window.__ltFixExpect||0)<30000)") { raw -> decide(raw?.trim() == "true") }
                } catch (e: Exception) {
                    decide(false)
                }
            }
            if (!cd.isNullOrBlank() || url.isNullOrBlank()) {
                go(cd)
            } else {
                try {
                    v.evaluateJavascript(PageDownloadLogic.nameLookupScript(url)) { raw ->
                        go(PageDownloadLogic.dispositionFor(PageDownloadLogic.nameFromJsResult(raw)) ?: cd)
                    }
                } catch (e: Exception) {
                    go(cd)
                }
            }
        }

        v.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean =
                handleUrl(request?.url)

            @Suppress("OVERRIDE_DEPRECATION", "DEPRECATION")
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean =
                handleUrl(if (url == null) null else Uri.parse(url))

            @Suppress("OVERRIDE_DEPRECATION")
            override fun onReceivedError(view: WebView?, request: WebResourceRequest?, error: android.webkit.WebResourceError?) {
                // не загрузилась сама страница (нет сети) при ждущем агенте — пробуем снова, пока сеть не вернётся
                if (request?.isForMainFrame != true) return
                if (loadRetries >= MAX_RETRIES || !AgentRuns.tabBusy(tabId)) return
                loadRetries++
                handler.postDelayed({ val vv = this@ClaudeTab.view; if (vv != null && AgentRuns.tabBusy(tabId)) vv.reload() }, RETRY_MS)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                if (url != null && url.startsWith("https://")) loadRetries = 0
                view?.evaluateJavascript(SiteBackdrop.FILL_JS, null)
                (view as? SiteWebView)?.pullDone()
                injectDownloadHook(view)
                injectAuto(view)
                injectAutoFix(view)
                injectAgentState(view)
                onTaskPageFinished(view, url)
            }

            override fun onRenderProcessGone(view: WebView?, detail: RenderProcessGoneDetail?): Boolean {
                // Процесс рендера упал: убираем WebView, при следующем заходе на вкладку он создастся заново.
                ClaudeRuntime.ui {
                    val old = this@ClaudeTab.view
                    this@ClaudeTab.view = null
                    dropPerch() // WebView упавшей страницы мог сидеть в окне-насесте: окно снимается вместе с ним
                    if (old != null) {
                        (old.parent as? ViewGroup)?.removeView(old)
                        old.destroy()
                    }
                    lastStatus = "{}"
                    if (shown) shown = false
                    job?.let { finishJob(it, false, "страница Claude перезапустилась, повторите") }
                }
                return true
            }
        }
        v.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                view: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                params: FileChooserParams?
            ): Boolean {
                val w = window
                if (w != null) return w.handleFileChooser(callback, params)
                try { callback?.onReceiveValue(null) } catch (e: Exception) { } // без окна выбирать файл некому
                return true
            }
        }

        v.translationX = OFFSCREEN_X
        host?.addView(v, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)) // окна нет — WebView отцеплен, насест подставит syncRender
        view = v
        if (profileOk) v.loadUrl(HOME_URL)
        else v.loadDataWithBaseURL(null,
            "<html><body style='font-family:sans-serif;padding:24px;color:#444'>Для этой вкладки нужен отдельный вход, но установленный Android System WebView не поддерживает отдельные профили. Обновите WebView в Google Play.</body></html>",
            "text/html", "utf-8", null)
        handler.postDelayed(statusPoll, STATUS_POLL_MS)
        return v
    }

    private var fixSeq = 0
    private var lastStallReload = 0L
    private var loadRetries = 0

    private val statusPoll = object : Runnable {
        override fun run() {
            val v = view
            if (v != null) {
                // Положение скрытой вкладки: рисуется под главным окном, пока у агента есть работа, иначе запаркована.
                syncRender(v)
                // Приложение свёрнуто или экран погашен: страница скрыта, её таймеры Chromium замедляет (до раза в минуту) — просим скрипты сделать тик самим.
                if (!NotifyStore.appForeground || !shown) {
                    v.evaluateJavascript("(function(){try{var a=window.__ltAgent,b=window.__ltAuto,c=window.__ltFix;a&&a.kick&&a.kick();b&&b.kick&&b.kick();c&&c.kick&&c.kick();}catch(e){}return 0;})()", null)
                }
                // Цвет фона страницы (светлая/тёмная тема claude.ai) — для полосы за вкладками агентов в приложении.
                v.evaluateJavascript("(function(){try{var t=function(e){var c=e?getComputedStyle(e).backgroundColor:'';return(c&&c!=='transparent'&&c!=='rgba(0, 0, 0, 0)')?c:''};return t(document.body)||t(document.documentElement)||''}catch(e){return ''}})()") { raw ->
                    val c = raw?.trim()?.removeSurrounding("\"") ?: ""
                    pageBg = if (c.startsWith("rgb")) c else ""
                }
                v.evaluateJavascript("(window.__ltAuto?window.__ltAuto.status():null)") { raw ->
                    if (raw != null && raw != "null" && raw.startsWith("{")) lastStatus = raw
                }
                // Состояние чата для плашки агента в острове (agent_state.js): токены кончились / инструменты кончились / идёт ответ.
                v.evaluateJavascript("(window.__ltAgent?window.__ltAgent.status():null)") { raw ->
                    try {
                        if (raw != null && raw.startsWith("{")) {
                            val o = JSONObject(raw)
                            val pageKind = o.optString("kind", "")
                            AgentRuns.pageState(tabId, pageKind, o.optBoolean("gen", false), resetAt = o.optLong("resetAt", 0L))
                            // поток ответа завис (сеть пропала, пока приложение было свёрнуто): сервер дописал ответ, а страница об этом не знает — перезагружаем
                            val now = System.currentTimeMillis()
                            if (o.optBoolean("gen", false) && o.optLong("stall", 0L) >= STALL_MS &&
                                now - lastStallReload >= STALL_GAP_MS && AgentRuns.tabBusy(tabId)) {
                                lastStallReload = now
                                AutoCommit.recordNote(appCtx, "страница Claude зависла на ответе — перезагружена")
                                v.reload()
                            }
                            // инструменты кончились, а fix.zip ещё не отдан — сами отправляем «Далее» (если fix.zip уже пришёл, запуск сюда не попадёт)
                            if (AgentRuns.autoNextDue(tabId)) continueTask(quiet = true)
                            // токены кончились: пришло время снятия лимита (+ минута) — перезагрузить страницу или отправить «Дальше», если автопродление включено
                            when (AgentRuns.autoRenewStep(tabId, pageKind, o.optBoolean("chat", false))) {
                                AgentRuns.RENEW_RELOAD -> v.reload()
                                AgentRuns.RENEW_SEND -> continueTask(quiet = true, afterTokens = true)
                            }
                        }
                    } catch (e: Exception) { }
                }
                // Автоскачивание fix.zip (auto_fix.js): свежая настройка в страницу и ошибка скрипта — в «Последний результат».
                v.evaluateJavascript("window.__ltFixCfg={enabled:" + (AutoCommit.autoClickReady(appCtx, AgentRuns.awaitingFixit(tabId)) && !inPlainChat(v)) + ",waiting:" + AgentRuns.awaitingFix(tabId) + ",fixit:" + AgentRuns.awaitingFixit(tabId) + "};(window.__ltFix?window.__ltFix.status():null)") { raw ->
                    try {
                        if (raw != null && raw.startsWith("{")) {
                            val o = JSONObject(raw)
                            val sq = o.optInt("seq", 0)
                            if (sq != fixSeq) {
                                fixSeq = sq
                                val err = o.optString("error", "")
                                if (err.isNotEmpty()) AutoCommit.recordNote(appCtx, err, AgentRuns.awaitingFixit(tabId))
                            }
                        }
                    } catch (e: Exception) { }
                }
                handler.postDelayed(this, STATUS_POLL_MS)
            }
        }
    }

    /** Страница запоминает имена из `<a download>`, чтобы скачанный файл получил своё имя и расширение. */
    private fun injectDownloadHook(v: WebView?) {
        try { v?.evaluateJavascript(PageDownloadLogic.nameHookScript(), null) } catch (e: Exception) { }
    }

    /** Скрипт автоскачивания fix.zip (auto_fix.js): сам нажимает на новую карточку fix.zip после ответа агента. */
    private fun injectAutoFix(v: WebView?) {
        if (v == null) return
        val script = try {
            appCtx.assets.open("claude/auto_fix.js").bufferedReader(Charsets.UTF_8).use { it.readText() }
        } catch (e: Exception) {
            return
        }
        v.evaluateJavascript("window.__ltFixCfg={enabled:" + (AutoCommit.autoClickReady(appCtx, AgentRuns.awaitingFixit(tabId)) && !inPlainChat(v)) + ",waiting:" + AgentRuns.awaitingFix(tabId) + ",fixit:" + AgentRuns.awaitingFixit(tabId) + "};\n" + script, null)
    }

    /** Скрипт состояния чата (agent_state.js): токены кончились / инструменты кончились — для плашки агента в острове. */
    private fun injectAgentState(v: WebView?) {
        if (v == null) return
        val script = try {
            appCtx.assets.open("claude/agent_state.js").bufferedReader(Charsets.UTF_8).use { it.readText() }
        } catch (e: Exception) {
            return
        }
        v.evaluateJavascript(script, null)
    }

    private fun injectAuto(v: WebView?) {
        if (v == null) return
        val script = try {
            appCtx.assets.open("claude/auto_next.js").bufferedReader(Charsets.UTF_8).use { it.readText() }
        } catch (e: Exception) {
            return
        }
        v.evaluateJavascript("window.__ltAutoCfg=" + cfgJson() + ";\n" + script, null)
    }

    /** true — переход перехвачен (чужой адрес уходит во вкладку «Ссылки», см. MainActivity.openLink), false — грузит сам WebView. */
    private fun handleUrl(uri: Uri?): Boolean {
        if (uri == null) return true
        val scheme = uri.scheme?.lowercase()
        if (scheme == "about" || scheme == "blob" || scheme == "data") return false
        val h = uri.host?.lowercase() ?: return true
        if (scheme == "https" && ALLOWED_HOSTS.any { h == it || h.endsWith(".$it") }) return false
        window?.openLink(uri) // без окна ссылку открывать некому: переход просто не выполняется
        return true
    }
}
