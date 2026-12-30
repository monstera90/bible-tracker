package com.app.lifetracker
// Версия: 20.9 (23.12) — автопроверка веб-части выключается вместе с синхронизацией через интернет ([CloudOff]).
// Версия: 22.7 (17.12) — горячие клавиши (Ctrl/Alt + …) работают сразу, без нажатия на содержимое вкладки: если клавиатурный фокус Android не у главного WebView (после касаний язычков, вкладок-сайтов, окон), фокус возвращается ему до разбора нажатия (`dispatchKeyEvent`). Откат: MainActivity.kt 22.6.
// Версия: 22.6 (16.12) — короткие сообщения приложения (`toast`) показываются верхним тостом страницы (`window.LTShortToast`), а не системным Toast внизу экрана; системный остаётся запасным (страница не готова, приложение не на экране). Статический `MainActivity.toastTop(ctx, text)` — для кода вне окна (AutoCommit, ClaudeTab). Откат: MainActivity.kt 22.5.
// Версия: 22.5 (16.12) — главный WebView: mediaPlaybackRequiresUserGesture = false, чтобы встроенный плеер ролика по ссылке (taskfiles.js 5.7) запускался сам на Android 16. Откат: MainActivity.kt 22.4.
// Версия: 22.5 (20.12) — видео из карточки задачи (и заметки, и окна просмотра) продолжает играть при сворачивании приложения: раньше onStop безусловно ставил WebView на паузу ([webView.onPause]), и Chromium глушил ролик. Теперь, если на странице играет видео ([AppVideo]), в onStop WebView не паузится и поднимается служба переднего плана ([SiteMedia] → [SiteMediaService]: удерживает процесс и процессор, уведомление «Пауза/Играть» и «Закрыть» ведут в страницу командами [AppVideo.command]); каждую секунду [checkAppVideoHold] следит за видео: кончилось/закрыто/устарело или стоит на паузе дольше 2 минут — служба снимается и WebView паузится; возврат в приложение (onStart) и onDestroy снимают удержание. Откат: MainActivity.kt 22.4.
// Версия: 22.4 (15.12) — `shouldInterceptRequest` передаёт серверу веб-части заголовки запроса (нужен Range для `./__tf/<id>/...`: перемотка видео из файлов задач, WebAssetServer 1.3). Откат: MainActivity.kt 22.3.
// Версия: 22.3 (15.12) — видео в карточке задачи «на весь экран»: у WebChromeClient главного WebView появились onShowCustomView / onHideCustomView (раньше кнопку полного экрана WebView молча игнорировал), показ — тот же showSiteFullscreen; поворот экрана выбирает страница (`setPageVideoFsOrientation`: вертикальное видео — портрет, остальное — альбомная), при выходе ориентация возвращается. Откат: MainActivity.kt 22.2.
// Версия: 22.2 (13.12) — планшет: строка состояния была не цвета темы (бледно-розовая). На большом экране окно может не уходить под строку состояния (оконный режим, отступ сверху 0), тогда полоса [statusStrip] её не закрывает и цвет берётся из самого окна. Теперь на большом экране (наименьшая сторона от 600 dp) цвет темы ставится ещё и в `window.statusBarColor` ([applyWindowStatusBarColor]); на телефоне поведение прежнее. В журнал «dbg» пишется, какой отступ сверху получило окно. Откат: MainActivity.kt 22.1.
// Версия: 22.1 (13.12)
// Версия: 22.1 (14.12) — возврат из фона без пустого фиолетового экрана: перед сворачиванием (onPause) делается снимок того, что видно на месте страницы (PixelCopy, API 26+), а при возврате (onStart) он сразу ложится поверх WebView и плавно убирается, когда страница снова нарисована ([whenPageDrawn]). Раньше Chromium после паузы ~0,5–1 с не рисовал кадры, и поверх анимации открытия окна был виден только цвет фона, а интерфейс «выезжал» уже в середине анимации. На API ниже 26, при смене размера/поворота окна и пока страница ещё грузится снимок не используется (всё как раньше). Откат: MainActivity.kt 22.0.
// Версия: 22.0 (12.12) — [whenPageDrawn]: сообщает вкладкам Claude, когда главная страница нарисована после возврата в приложение (postVisualStateCallback, API 23+, на старых — выдержка по времени; пока страница грузится — после onPageFinished; не дольше [PAGE_DRAWN_MAX_MS]). Нужно ClaudeTab 5.0: WebView агента возвращается из фонового окна-насеста под главную страницу только тогда, и при разворачивании не мелькает окно агента перед местом, где человек был. Откат: MainActivity.kt 21.2.
// Версия: 21.2 (10.12) — страница загружается заново или Activity уничтожается: видео из заметок и задач на острове сбрасывается ([AppVideo.end]), чтобы карточка не висела без плеера. Откат: MainActivity.kt 21.1.
// Версия: 21.1 (09.12) — убраны escalate и вывод окна поверх экрана блокировки (20.9): страница больше не нужна для отправки простой задачи по часам ([ScheduledSend]), а повторные пробуждения лечили симптом. [releaseSendHold] по-прежнему не зависит от истечения удержания. Откат: MainActivity.kt 21.0.
// Версия: 21.0 (09.12) — [focusPageView]: клавиатурный фокус главному WebView (мост focusPage; вкладка «Стол»). Откат: MainActivity.kt 20.9.
// Версия: 20.9 (09.12) — [wakePageForSend] принимает escalate: прошлая попытка разбудить страницу по сроку отправки задачи не удалась, экран погашен или заблокирован — окно выходит вперёд поверх экрана блокировки ([showOverLock]) и экран включается (TaskSendWake 3.0); [releaseSendHold] больше не зависит от истечения удержания (убирает окно поверх блокировки, паузит WebView и возвращает окно назад всегда). Откат: MainActivity.kt 20.8.
// Версия: 20.8 (08.12) — сторож пробной версии веб-части ([trialWatchdog]) считает 30 секунд только при открытом окне: пока приложение свёрнуто или запущено в фоне (будильник, «Привет» агентам, приём по Wi-Fi), страница может не получить кадров и не позвать appReady — это не вина версии. Таймер доводится до конца после возвращения в приложение ([onResume]); причина отказа записывается в WebUpdater. Откат: MainActivity.kt 20.7, WebUpdater.kt 2.0.
// Версия: 20.7 (08.12) — приём по Wi-Fi при погашенном экране ([LanKeep]): [wakePageForLan] / [shortenLanHold] — страница бодрствует в фоне по просьбе оболочки (по запросу другого устройства, в окнах сверки, на зарядке); onStart / onStop / onDestroy сообщают [LanKeep], onStop не паузит WebView, пока страница удерживается. Откат: MainActivity.kt 20.6.
// Версия: 20.6 (07.12) — [runPageJs]: выполнить скрипт на странице и получить его результат (приём запросов других устройств по Wi-Fi, [LanSync]); onDestroy останавливает [LanSync]. Откат: MainActivity.kt 20.5.
// Версия: 20.5 (05.12) — [wakePageForSend] принимает js для страницы (по умолчанию прежний `__ltSendWake`): им же основное устройство будит страницу, когда в облаке ждёт запрос агенту со второго устройства ([AgentInbox], `__ltAgentInboxWake`). Откат: MainActivity.kt 20.4.
// Версия: 20.4 (04.12) — отправка задачи агенту по часам при свёрнутом приложении ([TaskSendWake]): [wakePageForSend] будит страницу точным будильником (WebView.onResume + вызов window.__ltSendWake), onStop не паузит WebView, пока страница удерживается; закрытое приложение будильник открывает сам (EXTRA_WAKE) — после отправки окно уходит назад, если пользователь его не трогал. Откат: MainActivity.kt 20.3.
// Версия: 20.3 (03.12) — onResume: [AutomationSchedule.promptIfRevoked] — если служба доступности «Автоматизации» была включена, а её отключили, и есть включённые карточки, предлагает открыть настройки доступности (не чаще раза в 6 часов). Откат: MainActivity.kt 20.2.
// Версия: 20.2 (03.12) — после выдачи разрешения на геолокацию начавшаяся запись тренировки запускает карточки «Автоматизации» с событием «начало тренировки». Откат: MainActivity.kt 20.1.
// Версия: 20.1 (01.12) — вкладки Claude принадлежат процессу ([ClaudeRuntime]), а не окну (ТЗ «Привет по расписанию без открытого приложения», 3.1): buildLayout «усыновляет» их ([ClaudeRuntime.adopt]) через переходник [claudeWindow], onDestroy «отпускает» ([ClaudeRuntime.release]) — WebView агентов больше не уничтожаются вместе с окном, а остаются жить в окне-насесте; закрытие окна (смахивание) во время «Привета» или задачи fix.zip их не прерывает. Откат: MainActivity.kt 20.0.
// Версия: 20.0 (01.12) — `dispatchTouchEvent`: касание по плашке острова, дошедшее до окна приложения (а не до окна острова), забирает сам остров (`InAppIsland.onActivityTouch`) — остров нажимается и листается при открытом приложении, даже когда его окно «поверх всех» перестало получать касания. Откат: MainActivity.kt 19.3.
// Версия: 19.3 (01.12) — onStop / onStart: `claudeTab.onAppHidden()` / `onAppVisible()` — в свёрнутом приложении страницы агентов Claude, у которых есть работа, переезжают в крошечное окно поверх приложений и продолжают получать кадры (ClaudeTab 3.9: без кадров панель просмотра fix.zip не достраивалась, автоскачивание не находило «Скачать»). Откат: MainActivity.kt 19.2.
// Версия: 19.2 (30.11) — onResume: `FloatingClock.sync` — плавающие часы поднимаются при входе в приложение (в том числе сразу после выдачи «Поверх других приложений»). Откат: MainActivity.kt 19.1.
// Версия: 19.1 (30.11) — `openLink`: ссылка на видео сначала уходит в приложение, которое пользователь выбрал для таких ссылок (`VideoLinks.open`); выбора нет — всё как раньше. Откат: MainActivity.kt 19.0.
// Версия: 19.0 (30.11) — мерцание при запуске и возврате в приложение: цвет окна настроек страницы (тот же, что у строки состояния) запоминается (`rememberBackdrop`, SharedPreferences `boot_ui`) и с первого кадра красит окно, корень, WebView и полосу строки состояния (раньше — светло-сиреневый и фиолетовый по умолчанию, из-за чего на каждом старте и после сворачивания мелькал чужой цвет); полноэкранный режим (`applyFullscreenFromPage`) запоминается и включается при создании окна, а не после загрузки страницы (раньше строка состояния сначала была видна, потом пряталась, и раскладка прыгала). Откат: MainActivity.kt 18.10.
// Версия: 18.10 (29.11) — внешние ссылки http/https (из заметок, задач, переписки с Claude и т. д.) открываются во вкладке «Ссылки» ряда «Интернет» (`openLink`, страница: window.__ltOpenLink) поверх её истории, а не во внешнем браузере; если страница ссылку не взяла — прежний путь (внешнее приложение). Ссылки на стихи и главы (jw.org/finder) по-прежнему уходят в JW Library. Остальные схемы (mailto, tel, jwlibrary, intent…) — как раньше. Откат: MainActivity.kt 18.9.
// Версия: 18.9 (28.11) — `AgentHistory.install` при создании: записи об агентах Claude попадают в журнал событий. Откат: MainActivity.kt 18.8.
// Версия: 18.8 (25.11)
// Версия: 18.7 (22.11) — `WebUpdater.appContext` задаётся при создании (общий движок скачивания, ТЗ TZ_downloads.md, этап 5). Откат: MainActivity.kt 18.6.
// Версия: 18.6 (22.11) — вкладка «Сохранение загрузок»: системное окно выбора папки для типа файла (`downloadFolderLauncher`, `pickDownloadFolder`; ТЗ TZ_downloads.md, этап 4). Откат: MainActivity.kt 18.5.
// Версия: 18.5 (21.11) — главный WebView: `setDownloadListener` → `DownloadLauncher` (скачивание http/https самим приложением, ТЗ TZ_downloads.md, этап 1). Откат: MainActivity.kt 18.4.
// Версия: 18.4 (17.11) — главный WebView подключён к длинному скриншоту ([InnerScrollCapture.install]): кнопка «Прокрутка» в плашке снимка экрана была неактивна, потому что страница прокручивает внутренний блок, а не сам WebView. Откат: MainActivity.kt 18.3.
// Версия: 18.3 (15.11) — белый экран после возврата из другого приложения: после возврата (onStop → onResume) проверяется, что страница рисует кадры (requestAnimationFrame отвечает); если нет — встряска окна WebView (INVISIBLE → VISIBLE), затем reload, затем recreate. Откат: MainActivity.kt 18.2.
// Версия: 18.2 (15.11) — проверка новой сборки APK при запуске и возврате ([ApkUpdater], не чаще раза в 3 часа): диалог «Скачать / Позже»; versionCode установленного APK сообщается WebUpdater (`minApk`).
// Версия: 18.1 (13.11)
// Версия: 11.0 (04.11)
// Версия: 5.0 (27.10) — вкладка «Тренировки»: запрос разрешения на геолокацию (`requestLocationForWorkout`), `WorkoutTracker.onAppBackground` в onPause. Откат: MainActivity.kt 4.0.
// Версия: 4.1 (25.10) — onPause перепоставляет уведомление плеера (`MusicPlayer.onAppBackground`): остров «Музыки» появляется после сворачивания приложения. Откат: MainActivity.kt 4.0.
// Версия: 4.0 (25.10) — выбор папки с музыкой (`musicFolderLauncher`, `pickMusicFolder`) для вкладки «Музыка».
// Версия: 3.1 (22.10) — onPause сразу перепоставляет уведомления идущих таймеров (`CardTimers.tickIsland`): пока приложение на экране, тик их не трогает, и остров в шторке получает свежее время без ожидания следующего тика. Откат: MainActivity.kt 3.0.
// Версия: 3.0 (21.10) — плашка таймера в приложении: `inAppIsland` (InAppIsland.kt), вырез камеры берётся из WindowInsets, старт/стоп в onResume/onPause. Откат: MainActivity.kt 2.1.
// Версия: 2.1 (21.10) — onResume гасит вибрацию конца таймера карточки (CardTimers.stopVibration).
// Версия: 2.1 (24.11) — `claudeTab` теперь [ClaudeTabs] (диспетчер нескольких вкладок Claude); прежние вызовы (isVisible/canGoBack/goBack/startIfEnabled/setKeyboardInset/pause/destroy) работают без изменений. Откат: MainActivity.kt 2.0.
// Версия: 2.0 (21.10) — вкладка Claude: `webHost` (FrameLayout вокруг главного WebView) и `claudeTab` (ClaudeTab.kt), `handleFileChooser`/`openExternalLink` вынесены для второго WebView.
// Версия: 1.3 (17.11) — вход ACTION_OPEN_BOOK (виджет → книга на основной закладке: window.__ltOpenBook / ?book=<id>).
// Версия: 1.2 (16.11) — вход ACTION_OPEN_WIDGET_TASK (виджет → форма задачи: window.__ltOpenTaskForm / ?taskform=<id>); forwardHotkey — горячие клавиши из WebView сайтов уходят странице (HotkeysMod.press).
// Версия: 1.1 (14.11) — вход ACTION_OPEN_EVENT (виджет → форма мероприятия: window.__ltOpenCalendarEvent / ?calev=<id>&calat=<мс>).
// Версия: 1.0 (16.10) — вход ACTION_OPEN_CARD (ScanActivity → страница: window.__ltOpenCard / ?card=<id>).

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.net.Uri
import android.provider.Settings
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.Toast
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ImageView
import android.view.PixelCopy
import android.widget.LinearLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.graphics.ColorUtils
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.Lifecycle
import androidx.webkit.WebViewCompat
import org.json.JSONObject
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Единственный экран: WebView с веб-частью приложения (https://localhost).
 * Разметка: [полоса статус-бара] / [WebView] / [полоса под системной навигацией и клавиатурой].
 * Полосы нужны потому, что на Android 15+ edge-to-edge принудительный: окно рисуется под системными панелями,
 * а цвет статус-бара задаём сами (ставит страница через LifeTrackerNative.setStatusBarColor).
 */
class MainActivity : ComponentActivity() {

    companion object {
        const val ACTION_DIAG = "com.app.lifetracker.DIAG"

        // ScanActivity (ярлык «Сканировать QR-код») просит открыть приложение внутри карточки: заметка по id либо
        // создание карточки под уже напечатанный код. Страница получает это как window.__ltOpenCard(id, mode).
        const val ACTION_OPEN_CARD = "com.app.lifetracker.OPEN_CARD"
        /** Нажатие на карточку события календаря в виджете (ScanActivity): страница открывает форму этого мероприятия — window.__ltOpenCalendarEvent(id, at) / ?calev=<id>&calat=<мс>. */
        const val ACTION_OPEN_EVENT = "com.app.lifetracker.OPEN_EVENT"
        /** Нажатие на карточку «Книги» в виджете (ScanActivity): страница открывает книгу на основной закладке — window.__ltOpenBook(id) / ?book=<id>. */
        const val ACTION_OPEN_BOOK = "com.app.lifetracker.OPEN_BOOK"
        const val EXTRA_BOOK_ID = "bookId"
        private val BOOK_ID_RE = Regex("^[A-Za-z0-9_-]{1,24}$")
        const val EXTRA_EVENT_ID = "eventId"
        const val EXTRA_EVENT_AT = "eventAt"
        private val EVENT_ID_RE = Regex("^[A-Za-z0-9_-]{1,64}$")
        const val EXTRA_CARD_ID = "cardId"
        const val EXTRA_CARD_MODE = "cardMode"
        private val CARD_ID_RE = Regex("^[A-Za-z0-9]{4,32}$")

        /** Одно нажатие на карточку задачи в виджете (ScanActivity): страница открывает форму этой задачи — window.__ltOpenTaskForm(id) / ?taskform=<id>. */
        const val ACTION_OPEN_WIDGET_TASK = "com.app.lifetracker.OPEN_WIDGET_TASK"
        const val EXTRA_WIDGET_TASK_ID = "widgetTaskId"
        private val WIDGET_TASK_ID_RE = Regex("^[A-Za-z0-9_-]{1,80}$")

        // Шаг 5: клик по уведомлению (NotifyHelper.openIntent) открывает приложение с этими данными.
        const val ACTION_OPEN_TASK = "com.app.lifetracker.OPEN_TASK"
        const val EXTRA_TASK_ID = "taskId"
        const val EXTRA_KIND = "kind"

        // Нажатие на карточку острова (InAppIsland), когда приложение не на экране: вынести вперёд и открыть вкладку занятия (ключ — EXTRA_TAB).
        const val ACTION_OPEN_TAB = "com.app.lifetracker.OPEN_TAB"
        const val EXTRA_TAB = "tab"
        private val TAB_KEY_RE = Regex("[A-Za-z0-9_]{1,60}")

        /** Запущенная Activity (или null): получатель кнопок уведомления сообщает через неё странице о новом действии. */
        @Volatile
        var instance: MainActivity? = null
        /** Сообщение вверху окна приложения, если оно открыто; иначе системный Toast (из любого потока, в том числе из служб). */
        fun toastTop(ctx: android.content.Context, text: String) {
            val a = instance
            if (a != null) a.toast(text) else android.os.Handler(android.os.Looper.getMainLooper()).post { try { Toast.makeText(ctx.applicationContext, text, Toast.LENGTH_LONG).show() } catch (e: Exception) { } }
        }

        // До первого сообщения от страницы: theme_color и background_color из manifest.json.
        private const val DEFAULT_STATUS_COLOR = 0xFF8F7FB8.toInt()
        private const val PAGE_BG_COLOR = 0xFFF4F0F8.toInt()

        // Запомненное с прошлого запуска (страница сообщает цвет окна настроек и полноэкранный режим): окно встаёт сразу в них.
        private const val BOOT_PREFS = "boot_ui"
        private const val BOOT_KEY_COLOR = "backdrop_color"
        private const val BOOT_KEY_FULLSCREEN = "fullscreen"
        private const val BOOT_KEY_KEEP_NAV = "fullscreenKeepNav"

        // Сторож live-update: если пробная версия веб-части не подтвердила запуск (appReady) за это время после
        // загрузки страницы, откатываемся сразу, а не при следующем запуске.
        private const val TRIAL_TIMEOUT_MS = 30_000L

        // Ждём, пока главная страница нарисуется после возврата ([whenPageDrawn]): дольше этого не ждём; после сигнала даём компоновщику ещё немного.
        private const val PAGE_DRAWN_MAX_MS = 2_000L
        private const val PAGE_DRAWN_SETTLE_MS = 120L

        // Веб-часть использует OPFS (navigator.storage.getDirectory, Chrome 86+): на более старом WebView хранилище не заработает.
        // На Android 5.0-7.x WebView обновляется через Google Play («Android System WebView» / Chrome).
        private const val MIN_WEBVIEW_MAJOR = 86
    }

    private lateinit var server: WebAssetServer

    /** Live-update веб-части (скачивание, применение при запуске, откат). Мост обращается к нему из appReady. */
    lateinit var webUpdater: WebUpdater
        private set

    /** Сохранение файлов в «Загрузки» и подготовка файлов для «Поделиться» (шаг 4). Мост обращается к нему. */
    lateinit var fileSaver: FileSaver
        private set

    /** Полноэкранный режим включён страницей (шаг 4); восстанавливается при возврате фокуса окну. */
    @Volatile
    private var fullscreen = false

    /** В полноэкранном режиме скрыта только строка состояния, системная навигация остаётся. */
    private var keepNavBar = false

    /** Насколько окно поднялось из-за скрытой строки состояния (CSS px): на столько страница опускает верхние значки. */
    @Volatile
    var statusOffsetDp = 0f
        private set

    /** Выход из режима «без строки состояния»: окно уже укорочено, а значки строки ещё не показаны. */
    private var showBarsPending = false

    private var modeCover: ImageView? = null
    private val removeModeCover = Runnable {
        val iv = modeCover
        if (iv != null) {
            modeCover = null
            (iv.parent as? ViewGroup)?.removeView(iv)
            iv.setImageDrawable(null)
        }
    }

    /**
     * Цвет окна настроек страницы (= цвет строки состояния): им закрашены окно, корень и WebView, пока страница не нарисована или
     * Chromium заново создаёт поверхность (запуск, возврат из другого приложения). До первого сообщения страницы — запомненный с
     * прошлого запуска, а при самом первом запуске — цвет темы по умолчанию (как в theme.css).
     */
    private var backdropColor = DEFAULT_STATUS_COLOR
    private var lastDbgBarsTop = -1

    /** Полноэкранный режим, запомненный с прошлого запуска: включается при создании окна, не дожидаясь загрузки страницы. */
    private var bootFullscreen = false

    /**
     * Клавиатура «поверх страницы» (аналог navigator.virtualKeyboard.overlaysContent из Chrome). Включает страница на время
     * ввода в задачу/комментарий/заметку (native-shell.js, setKeyboardOverlay): WebView при этом НЕ сжимается клавиатурой,
     * вкладки остаются на местах, а страница сама поднимает текст над клавиатурой (initTaskKeyboardLift в my.js) по высоте,
     * которую сообщает оболочка (window.__ltOnKeyboard). Выключено — как раньше: WebView сжимается до верха клавиатуры.
     */
    @Volatile
    private var keyboardOverlay = false

    /** Показан WebView вкладки-сайта или «Claude»: клавиатура не сжимает окно (вкладки на местах), а сам WebView укорачивается до её верха. */
    @Volatile
    private var siteOverlay = false
    private var lastDbgIme = -1
    private var lastDbgSite = false

    /** Последняя высота клавиатуры, отправленная странице (CSS-пиксели), и отложенная отправка (склейка кадров анимации). */
    private var sentKeyboardCssPx = 0
    private var pendingKeyboardCssPx = 0
    private val keyboardPush = Runnable { pushKeyboardHeight(pendingKeyboardCssPx) }

    private val handler = Handler(Looper.getMainLooper())

    // ---- отправка задачи агенту по часам при свёрнутом приложении (TaskSendWake) ----
    /** Окно открыто будильником ради отправки задачи; пользователь его ещё не трогал — после отправки оно уходит назад. */
    private var launchedForSend = false
    private val sendHoldEnd = Runnable { releaseSendHold() }

    /**
     * Подошёл срок отправки задачи ([TaskSendWake.onAlarm]): будим страницу. В свёрнутом приложении WebView стоит на паузе (onStop),
     * а таймеры страницы вместе с ним — задача ждала бы, пока пользователь зайдёт сам. Страница отправляет наступившие задачи, оболочка держит её
     * бодрствующей [TaskSendWake.HOLD_MS] (хватает на картинки и передачу очереди), потом WebView снова паузится.
     */
    fun wakePageForSend(js: String? = null) {
        runOnUiThread {
            if (isDestroyed || !::webView.isInitialized) return@runOnUiThread
            TaskSendWake.beginHold()
            try {
                webView.onResume()
                webView.resumeTimers()
            } catch (e: Throwable) { }
            if (pageTrusted) webView.evaluateJavascript(js ?: "window.__ltSendWake && window.__ltSendWake()", null)
            handler.removeCallbacks(sendHoldEnd)
            handler.postDelayed(sendHoldEnd, TaskSendWake.HOLD_MS)
            try { AgentKeepAlive.ensure(applicationContext, fromAlarm = true) } catch (e: Exception) { }
        }
    }

    /** Выполняет [js] на странице приложения (главный поток); результат скрипта — в [cb] (null — страницы нет). Нужен [LanSync]. */
    fun runPageJs(js: String, cb: ((String?) -> Unit)?) {
        runOnUiThread {
            if (isDestroyed || !::webView.isInitialized || !pageTrusted) {
                cb?.invoke(null)
                return@runOnUiThread
            }
            try {
                webView.evaluateJavascript(js) { r -> cb?.invoke(r) }
            } catch (e: Exception) {
                cb?.invoke(null)
            }
        }
    }

    // ---- приём по Wi-Fi при погашенном экране (LanKeep) ----
    private val lanHoldEnd = Runnable { releaseLanHold() }

    /**
     * Оболочка просит страницу бодрствовать ещё [holdMs] в свёрнутом приложении ([LanKeep.holdPage]): пришёл запрос от другого устройства аккаунта,
     * открылось окно сверки или телефон на зарядке. Как [wakePageForSend]: WebView просыпается, страница узнаёт об этом (`__ltLanHold`) и сверяется.
     */
    fun wakePageForLan(holdMs: Long) {
        runOnUiThread {
            if (isDestroyed || !::webView.isInitialized) return@runOnUiThread
            val until = System.currentTimeMillis() + holdMs
            if (!LanKeep.holding || until > LanKeep.holdUntil) LanKeep.beginHold(until)
            try {
                webView.onResume()
                webView.resumeTimers()
            } catch (e: Throwable) { }
            if (pageTrusted) webView.evaluateJavascript("window.__ltLanHold && window.__ltLanHold(true)", null)
            handler.removeCallbacks(lanHoldEnd)
            handler.postDelayed(lanHoldEnd, maxOf(500L, LanKeep.holdUntil - System.currentTimeMillis()))
        }
    }

    /** Со всеми устройствами сверились: страница может заснуть через [ms], если никто не продлит удержание. */
    fun shortenLanHold(ms: Long) {
        runOnUiThread {
            if (!LanKeep.holding) return@runOnUiThread
            LanKeep.holdUntil = System.currentTimeMillis() + ms
            handler.removeCallbacks(lanHoldEnd)
            handler.postDelayed(lanHoldEnd, ms)
        }
    }

    // ---- Видео из карточки задачи при сворачивании (22.5) ----
    private var appVideoHolding = false
    private var appVideoPausedSince = 0L
    private val appVideoWatch = Runnable { checkAppVideoHold() }
    private val appVideoListener = object : SiteMedia.Listener {
        override fun onToggle() { AppVideo.command(AppVideo.CMD_TOGGLE) }
        override fun onClose() { AppVideo.command(AppVideo.CMD_CLOSE) }
        override fun onToggleFloat() { }
    }

    /** Приложение уходит с экрана: если на странице играет видео, страницу не усыпляем и держим процесс службой переднего плана. */
    private fun beginAppVideoHold() {
        if (appVideoHolding) return
        val s = AppVideo.snapshot(android.os.SystemClock.elapsedRealtime()) ?: return
        if (!s.playing) return
        appVideoHolding = true
        appVideoPausedSince = 0L
        if (!SiteMedia.active) { // видео вкладки-сайта служба уже держит — её не трогаем
            AppVideo.heldBySite = true
            SiteMedia.begin(applicationContext, if (s.title.isNotBlank()) s.title else "Видео", s.source, appVideoListener)
        }
        handler.removeCallbacks(appVideoWatch)
        handler.postDelayed(appVideoWatch, 1000L)
    }

    private fun checkAppVideoHold() {
        if (!appVideoHolding) return
        if (isDestroyed || lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) { endAppVideoHold(false); return }
        val now = android.os.SystemClock.elapsedRealtime()
        val s = AppVideo.snapshot(now)
        if (s == null) { endAppVideoHold(true); return } // кончилось, закрыто или страница замолчала
        if (s.playing) {
            appVideoPausedSince = 0L
        } else {
            if (appVideoPausedSince == 0L) appVideoPausedSince = now
            if (now - appVideoPausedSince > 120_000L) { endAppVideoHold(true); return } // долгая пауза: служба и страница больше не нужны
        }
        if (AppVideo.heldBySite && SiteMedia.listener === appVideoListener) {
            SiteMedia.update(applicationContext, if (s.title.isNotBlank()) s.title else "Видео", s.source, s.playing)
        }
        handler.postDelayed(appVideoWatch, 1000L)
    }

    private fun endAppVideoHold(sleep: Boolean) {
        handler.removeCallbacks(appVideoWatch)
        if (!appVideoHolding) return
        appVideoHolding = false
        appVideoPausedSince = 0L
        if (AppVideo.heldBySite) {
            AppVideo.heldBySite = false
            if (SiteMedia.listener === appVideoListener) SiteMedia.end(applicationContext)
        }
        if (sleep && !isDestroyed && ::webView.isInitialized && !lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED) &&
            !TaskSendWake.holding && !LanKeep.holding) {
            try { webView.onPause() } catch (e: Throwable) { } // окно скрыто, видео нет — страница снова может спать
        }
    }

    private fun releaseLanHold() {
        handler.removeCallbacks(lanHoldEnd)
        if (!LanKeep.holding) return
        val left = LanKeep.holdUntil - System.currentTimeMillis()
        if (left > 500L) { // обмен продлил удержание — ждём до нового срока
            handler.postDelayed(lanHoldEnd, left)
            return
        }
        LanKeep.endHold()
        if (isDestroyed || !::webView.isInitialized) return
        if (pageTrusted) webView.evaluateJavascript("window.__ltLanHold && window.__ltLanHold(false)", null)
        if (!lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED) && !TaskSendWake.holding && !appVideoHolding) {
            try { webView.onPause() } catch (e: Throwable) { } // окно скрыто — страница снова может спать
        }
    }

    private fun releaseSendHold() {
        handler.removeCallbacks(sendHoldEnd)
        TaskSendWake.endHold()
        if (isDestroyed || !::webView.isInitialized) return
        if (!lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED) && !LanKeep.holding && !appVideoHolding) {
            try { webView.onPause() } catch (e: Throwable) { } // окно скрыто — страница снова может спать (если её не держит приём по Wi-Fi)
        }
        if (launchedForSend) {
            launchedForSend = false
            try { moveTaskToBack(true) } catch (e: Exception) { } // окно открывал будильник, а не человек: возвращаем всё как было
        }
    }

    override fun onUserInteraction() {
        super.onUserInteraction()
        launchedForSend = false // человек взял окно в руки — назад его не убираем
    }

    private var trialWatchdogStarted = false
    private var trialWatchdogWaitsResume = false
    private val trialWatchdog = Runnable {
        if (isDestroyed) return@Runnable
        if (!lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) {
            trialWatchdogWaitsResume = true // окно не на экране: ждём возвращения, а не хороним версию
            return@Runnable
        }
        if (webUpdater.failTrial("страница не подтвердила запуск за ${TRIAL_TIMEOUT_MS / 1000} с при открытом окне")) recreate()
    }
    private lateinit var root: LinearLayout
    private lateinit var statusStrip: View
    private lateinit var navStrip: View
    private lateinit var webView: WebView
    private lateinit var webHost: FrameLayout

    /** Плашка таймера вокруг выреза камеры, пока приложение на экране (как остров Xiaomi, которого в приложении нет). */
    private lateinit var inAppIsland: InAppIsland

    /**
     * Переходник окна для вкладок Claude, которые живут в процессе ([ClaudeRuntime]): всё, что вкладке нужно от окна (показ, клавиатура, меню выделения,
     * хоткеи, выбор файла, ссылки, скачивание), — прежние методы этой активности. Без окна вкладки эти возможности просто не используют.
     */
    private val claudeWindow = object : ClaudeWindow {
        override val activity: android.app.Activity get() = this@MainActivity
        override val webHost: FrameLayout get() = this@MainActivity.webHost
        override val siteSelectionMenu: SiteSelectionMenu get() = this@MainActivity.siteSelectionMenu
        override fun setSiteKeyboardOverlay(enabled: Boolean) { this@MainActivity.setSiteKeyboardOverlay(enabled) }
        override fun whenPageDrawn(done: () -> Unit) { this@MainActivity.whenPageDrawn(done) }
        override fun forwardHotkey(combo: String) { this@MainActivity.forwardHotkey(combo) }
        override fun handleFileChooser(callback: ValueCallback<Array<Uri>>?, params: WebChromeClient.FileChooserParams?): Boolean =
            this@MainActivity.handleFileChooser(callback, params)
        override fun openLink(uri: Uri) { this@MainActivity.openLink(uri) }
        override fun downloadPageFile(
            view: WebView, url: String?, userAgent: String?, contentDisposition: String?, mimeType: String?,
            referer: String?, originTab: String, cookies: android.webkit.CookieManager?
        ): Boolean = DownloadLauncher.handlePage(this@MainActivity, view, url, userAgent, contentDisposition, mimeType, referer, originTab, cookies)
    }

    /** Страница приложения загружена (onPageFinished) и не начала грузиться заново. */
    private var mainPageLoaded = false
    /** Просьба [whenPageDrawn], пришедшая, пока страница ещё грузилась: выполняется в onPageFinished. */
    private var drawWaiter: (() -> Unit)? = null
    private var drawSeq = 0L

    /**
     * Зовёт [done], когда главная страница нарисована: после возврата в приложение Chromium первые кадры ещё не рисует, и всё, что лежит под ним
     * (WebView агента Claude), просвечивает. Ждём, пока страница загружена и её DOM отрисован ([WebView.postVisualStateCallback]), плюс короткая выдержка;
     * не дождались за [PAGE_DRAWN_MAX_MS] — зовём всё равно. [done] вызывается один раз.
     */
    private fun whenPageDrawn(done: () -> Unit) {
        var fired = false
        val fire = Runnable {
            if (fired) return@Runnable
            fired = true
            done()
        }
        handler.postDelayed(fire, PAGE_DRAWN_MAX_MS)
        val ask: () -> Unit = {
            if (Build.VERSION.SDK_INT >= 23) {
                try {
                    webView.postVisualStateCallback(++drawSeq, object : WebView.VisualStateCallback() {
                        override fun onComplete(requestId: Long) { handler.postDelayed(fire, PAGE_DRAWN_SETTLE_MS) }
                    })
                } catch (e: Throwable) {
                    handler.postDelayed(fire, PAGE_DRAWN_SETTLE_MS)
                }
            } else {
                handler.postDelayed(fire, PAGE_DRAWN_SETTLE_MS * 3) // до API 23 сигнала нет — выдержка по времени
            }
        }
        if (mainPageLoaded) ask() else drawWaiter = ask
    }

    /** Вкладка Claude (set2s_10): второй WebView поверх области содержимого; управляется мостом (claude*). Сами вкладки живут в процессе ([ClaudeRuntime]), здесь — они же. */
    lateinit var claudeTab: ClaudeTabs
        private set

    /** Вкладки-сайты ряда «Интернет» (кнопка «+»): по WebView на вкладку; управляется мостом (utab*). */
    lateinit var userTabs: UserTabs
        private set

    /** Круговое меню выделения текста на страницах сайтов и вкладки «Claude» (аналог ctxmenu.js главной страницы). */
    lateinit var siteSelectionMenu: SiteSelectionMenu
        private set

    /** true, пока загружена страница приложения (https://localhost); мост отвечает только в этом случае. */
    @Volatile
    var pageTrusted: Boolean = false
        private set

    /** Вкладка-сайт, которую просит открыть плавающее видео (кнопка «развернуть»); выполняется, когда приложение на экране. */
    private var pendingOpenTab: String? = null
    private var pendingOpenAppTab: String? = null // ключ вкладки, которую надо открыть в странице, когда окно встанет на место

    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var pendingPermission: PermissionRequest? = null

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = fileCallback
            fileCallback = null
            callback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data))
        }

    private val cameraPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            val request = pendingPermission
            pendingPermission = null
            if (request != null) {
                if (granted) request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) else request.deny()
            }
        }

    // Микрофон для голосовых записей экрана «Сегодня» (today.js: getUserMedia({audio:true}) + MediaRecorder).
    private var pendingAudioPermission: PermissionRequest? = null

    private val audioPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            val request = pendingAudioPermission
            pendingAudioPermission = null
            if (request != null) {
                if (granted) request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) else request.deny()
            }
        }

    // Android 6-9: разрешение на запись в «Загрузки» (FileSaver ждёт ответ в потоке моста, см. requestStoragePermissionBlocking).
    @Volatile
    private var storageLatch: CountDownLatch? = null

    @Volatile
    private var storageGranted = false

    private val storagePermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            storageGranted = granted
            storageLatch?.countDown()
        }

    // Шаг 5: системный запрос разрешения на уведомления (Android 13+); ответ уходит странице.
    private val notifyPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            runOnUiThread {
                if (!isDestroyed && pageTrusted) {
                    webView.evaluateJavascript("window.__ltOnNotifyPermission && window.__ltOnNotifyPermission($granted)", null)
                }
            }
        }

    // Карточка «Заряд» в виджете: на Android 12+ заряд Bluetooth-наушников доступен только с разрешением «Устройства поблизости» (BLUETOOTH_CONNECT).
    private val btPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) {
            try {
                QrWidgets.onBatteryChanged(applicationContext, true)
            } catch (e: Exception) {
                // виджеты не должны мешать приложению
            }
        }

    fun requestBluetoothForWidget() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED) return
        try {
            btPermissionLauncher.launch(Manifest.permission.BLUETOOTH_CONNECT)
        } catch (e: Exception) {
            // запрос не открылся — виджет покажет только телефон
        }
    }

    // Вкладка «Тренировки»: запрос геолокации. После «Разрешить» запись начинается сама, страница узнаёт об этом из workoutState.
    private val locationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
            val granted = result[Manifest.permission.ACCESS_FINE_LOCATION] == true
            if (granted && WorkoutService.gpsEnabled(applicationContext) && WorkoutTracker.begin(WorkoutTracker.nextKind)) {
                WorkoutService.refresh(applicationContext)
                AutomationCustom.onTrigger(applicationContext, AutomationCustom.TRIGGER_WORKOUT_START) // запись началась после выдачи разрешения — тоже «начало тренировки»
            }
            runOnUiThread {
                if (!isDestroyed && pageTrusted) {
                    webView.evaluateJavascript("window.__ltOnLocationPermission && window.__ltOnLocationPermission($granted)", null)
                }
            }
        }

    // Вкладка «Автоматизация», события Wi-Fi: геолокация нужна, чтобы система называла сети (запись тренировки при этом не начинается).
    private val wifiPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
            val granted = result[Manifest.permission.ACCESS_FINE_LOCATION] == true
            if (granted) AutomationWifi.start(applicationContext)
            runOnUiThread {
                if (!isDestroyed && pageTrusted) {
                    webView.evaluateJavascript("window.__ltOnWifiPermission && window.__ltOnWifiPermission($granted)", null)
                }
            }
        }

    /** Вызывается мостом в главном потоке: системный запрос геолокации для имён Wi-Fi сетей. */
    fun requestLocationForWifi() {
        try {
            wifiPermissionLauncher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
        } catch (e: Exception) {
            toast("Не удалось запросить разрешение на геолокацию")
        }
    }

    /** Вызывается мостом в главном потоке: системный запрос разрешения на точную геолокацию. */
    fun requestLocationForWorkout() {
        try {
            locationPermissionLauncher.launch(
                arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
            )
        } catch (e: Exception) {
            toast("Не удалось запросить разрешение на геолокацию")
        }
    }

    // Вкладка «Музыка»: системное окно выбора папки (с правом на чтение и запись — запись нужна, чтобы удалять треки);
    // страница узнаёт результат через window.__ltOnMusicFolder(true|false).
    private val musicFolderLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val uri = if (result.resultCode == android.app.Activity.RESULT_OK) result.data?.data else null
            val ok = if (uri != null) MusicLibrary.setTree(applicationContext, uri) else false
            if (ok) MusicPlayer.close(false) // папка сменилась — старая очередь больше не нужна (группу комбо это не останавливает)
            runOnUiThread {
                if (!isDestroyed && pageTrusted) {
                    webView.evaluateJavascript("window.__ltOnMusicFolder && window.__ltOnMusicFolder($ok)", null)
                }
            }
        }

    /** Вызывается мостом в главном потоке. */
    fun pickMusicFolder() {
        try {
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION or
                    Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
                    Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION or
                    Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
            )
            musicFolderLauncher.launch(intent)
        } catch (e: Exception) {
            toast("Не удалось открыть выбор папки")
        }
    }

    // Доступ ко всем файлам (AllFilesAccess): Android 11+ — экран настроек (ответ ловим в onResume), Android 6–10 — системный запрос.
    // Страница узнаёт результат через window.__ltOnAllFiles(true|false).
    private var awaitingAllFiles = false

    private val allFilesPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { _ ->
            notifyAllFiles()
        }

    private fun notifyAllFiles() {
        val ok = AllFilesAccess.granted(applicationContext)
        runOnUiThread {
            if (!isDestroyed && pageTrusted) {
                webView.evaluateJavascript("window.__ltOnAllFiles && window.__ltOnAllFiles($ok)", null)
            }
        }
    }

    /** Вызывается мостом в главном потоке. */
    fun requestAllFilesAccess() {
        if (AllFilesAccess.granted(applicationContext)) {
            notifyAllFiles()
            return
        }
        try {
            if (AllFilesAccess.usesSettingsScreen()) {
                awaitingAllFiles = true
                try {
                    startActivity(AllFilesAccess.settingsIntent(this))
                } catch (e: ActivityNotFoundException) {
                    startActivity(AllFilesAccess.settingsListIntent())
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                allFilesPermissionLauncher.launch(
                    arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE, Manifest.permission.WRITE_EXTERNAL_STORAGE)
                )
            }
        } catch (e: Exception) {
            awaitingAllFiles = false
            toast("Не удалось открыть настройки доступа к файлам")
        }
    }

    // Вкладка «Поиск», режим PDF: системное окно выбора папки; страница узнаёт результат через window.__ltOnPdfFolder(true|false).
    private val pdfFolderLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { uri ->
            val ok = if (uri != null) PdfLibrary.setTree(applicationContext, uri) else false
            runOnUiThread {
                if (!isDestroyed && pageTrusted) {
                    webView.evaluateJavascript("window.__ltOnPdfFolder && window.__ltOnPdfFolder($ok)", null)
                }
            }
        }

    /** Вызывается мостом в главном потоке. */
    fun pickPdfFolder() {
        try {
            pdfFolderLauncher.launch(null)
        } catch (e: Exception) {
            toast("Не удалось открыть выбор папки")
        }
    }

    // Вкладка «Сохранение загрузок»: системное окно выбора папки для записи (категории или «своего формата»); с правом на чтение и запись.
    // Страница узнаёт результат через window.__ltOnDownloadFolder(ключ, true|false); ключ — `cat:<key>` или `rule:<ext>`.
    private var pendingDownloadFolderKey: String? = null

    private val downloadFolderLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val key = pendingDownloadFolderKey
            pendingDownloadFolderKey = null
            val uri = if (result.resultCode == android.app.Activity.RESULT_OK) result.data?.data else null
            val ok = if (key != null && uri != null) DownloadFolders.setFolder(applicationContext, key, uri) else false
            if (key != null) {
                runOnUiThread {
                    if (!isDestroyed && pageTrusted) {
                        webView.evaluateJavascript("window.__ltOnDownloadFolder && window.__ltOnDownloadFolder(" + org.json.JSONObject.quote(key) + ", $ok)", null)
                    }
                }
            }
        }

    /** Вызывается мостом в главном потоке. */
    fun pickDownloadFolder(key: String) {
        try {
            pendingDownloadFolderKey = key
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION or
                    Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
                    Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION or
                    Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
            )
            downloadFolderLauncher.launch(intent)
        } catch (e: Exception) {
            pendingDownloadFolderKey = null
            toast("Не удалось открыть выбор папки")
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        instance = this
        if (intent?.getBooleanExtra(TaskSendWake.EXTRA_WAKE, false) == true) {
            // приложение было закрыто, окно открыл будильник отправки задачи: страница сама отправит наступившее при запуске; держим её, пока идёт отправка
            launchedForSend = true
            TaskSendWake.beginHold()
            handler.postDelayed(sendHoldEnd, TaskSendWake.HOLD_MS + 30_000L)
        }
        loadBootUi()
        window.setBackgroundDrawable(ColorDrawable(backdropColor)) // окно сразу в цвете темы, а не в светло-сиреневом из темы Android
        WindowCompat.setDecorFitsSystemWindows(window, false)
        setupLegacySystemBars()

        AgentHistory.install(applicationContext) // записи об агентах Claude → журнал событий
        fileSaver = FileSaver(applicationContext)
        fileSaver.cleanStale()
        SharedInbox.cleanStale(applicationContext)

        // Live-update: до загрузки страницы выбираем бандл (скачанный или встроенный) и применяем ожидающую версию.
        WebUpdater.appContext = applicationContext // общий движок скачивания (ТЗ скачивания, этап 5)
        webUpdater = WebUpdater(File(filesDir, "web"), { readBuiltinVersion() })
        webUpdater.autoAllowed = { !CloudOff.get(applicationContext) }
        WebUpdater.installedApk = ApkUpdater.installedCode(applicationContext)
        val bundle = try {
            webUpdater.startLaunch()
        } catch (e: Exception) {
            null
        }
        server = WebAssetServer(applicationContext, bundle)
        buildLayout()
        setContentView(root)
        if (bootFullscreen) applyFullscreen(true) // строка состояния прячется до загрузки страницы: раскладка потом не прыгает
        setupWebView()

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (isSiteFullscreen) {
                    hideSiteFullscreen()
                } else if (userTabs.isVisible && userTabs.canGoBack()) {
                    userTabs.goBack()
                } else if (claudeTab.isVisible && claudeTab.canGoBack()) {
                    claudeTab.goBack()
                } else if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    moveTaskToBack(true)
                }
            }
        })

        handleNotifyIntent(intent)
        handleShareIntent(intent)
        val cardLaunch = cardLaunchOf(intent)
        val eventLaunch = eventLaunchOf(intent)
        val taskLaunch = widgetTaskLaunchOf(intent)
        val bookLaunch = widgetBookLaunchOf(intent)
        webView.loadUrl(
            when {
                intent?.action == ACTION_DIAG -> WebAssetServer.DIAG_URL
                taskLaunch != null -> WebAssetServer.START_URL + "?taskform=" + taskLaunch
                bookLaunch != null -> WebAssetServer.START_URL + "?book=" + bookLaunch
                eventLaunch != null -> WebAssetServer.START_URL + "?calev=" + eventLaunch.first + "&calat=" + eventLaunch.second
                cardLaunch != null -> WebAssetServer.START_URL + "?card=" + cardLaunch.first + "&cardmode=" + cardLaunch.second
                else -> WebAssetServer.START_URL
            }
        )
        webUpdater.checkInBackground()
        checkApkUpdate()
        warnIfWebViewTooOld()
        claudeTab.startIfEnabled()
        userTabs.preloadLast()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.getBooleanExtra(TaskSendWake.EXTRA_WAKE, false)) wakePageForSend()
        // Шаг 5: клик по уведомлению при уже запущенном приложении.
        handleNotifyIntent(intent)
        // Шаг 4: «Поделиться» (ACTION_SEND / ACTION_SEND_MULTIPLE) при уже запущенном приложении.
        handleShareIntent(intent)
        if (intent.action == ACTION_DIAG) webView.loadUrl(WebAssetServer.DIAG_URL)
        if (intent.action == ACTION_OPEN_TAB) pendingOpenAppTab = intent.getStringExtra(EXTRA_TAB) // выполнится в onResume, как только окно встанет на место
        val eventLaunch = eventLaunchOf(intent)
        if (eventLaunch != null) {
            if (pageTrusted) {
                // id проверен (буквы, цифры, «_», «-»), время — число: в строку скрипта попадать нечему
                webView.evaluateJavascript("window.__ltOpenCalendarEvent && window.__ltOpenCalendarEvent('${eventLaunch.first}',${eventLaunch.second})", null)
            } else {
                webView.loadUrl(WebAssetServer.START_URL + "?calev=" + eventLaunch.first + "&calat=" + eventLaunch.second)
            }
        }
        val taskLaunch = widgetTaskLaunchOf(intent)
        if (taskLaunch != null) {
            if (pageTrusted) {
                // id проверен (буквы, цифры, «_», «-»): в строку скрипта попадать нечему
                webView.evaluateJavascript("window.__ltOpenTaskForm && window.__ltOpenTaskForm('$taskLaunch')", null)
            } else {
                webView.loadUrl(WebAssetServer.START_URL + "?taskform=" + taskLaunch)
            }
        }
        val bookLaunch = widgetBookLaunchOf(intent)
        if (bookLaunch != null) {
            if (pageTrusted) {
                // id проверен (буквы, цифры, «_», «-»): в строку скрипта попадать нечему
                webView.evaluateJavascript("window.__ltOpenBook && window.__ltOpenBook('$bookLaunch')", null)
            } else {
                webView.loadUrl(WebAssetServer.START_URL + "?book=" + bookLaunch)
            }
        }
        val cardLaunch = cardLaunchOf(intent)
        if (cardLaunch != null) {
            if (pageTrusted) {
                // id и режим прошли проверку (только буквы и цифры / фиксированные слова): в строку скрипта попадать нечему
                webView.evaluateJavascript(
                    "window.__ltOpenCard && window.__ltOpenCard('${cardLaunch.first}','${cardLaunch.second}')", null
                )
            } else {
                webView.loadUrl(WebAssetServer.START_URL + "?card=" + cardLaunch.first + "&cardmode=" + cardLaunch.second)
            }
        }
    }

    /** Id книги из intent ACTION_OPEN_BOOK или null. */
    private fun widgetBookLaunchOf(intent: Intent?): String? {
        if (intent?.action != ACTION_OPEN_BOOK) return null
        val id = intent.getStringExtra(EXTRA_BOOK_ID) ?: return null
        return if (BOOK_ID_RE.matches(id)) id else null
    }

    /** Id задачи из intent ACTION_OPEN_WIDGET_TASK или null. */
    private fun widgetTaskLaunchOf(intent: Intent?): String? {
        if (intent?.action != ACTION_OPEN_WIDGET_TASK) return null
        val id = intent.getStringExtra(EXTRA_WIDGET_TASK_ID) ?: return null
        return if (WIDGET_TASK_ID_RE.matches(id)) id else null
    }

    /** Клавиатурный фокус Android — главному WebView страницы (после вкладки-сайта фокус мог остаться вне его, и клавиши до страницы не доходили). */
    fun focusPageView() {
        if (isDestroyed) return
        if (!webView.hasFocus()) webView.requestFocus()
    }

    /**
     * Горячие клавиши с Ctrl/Alt: если фокус не у WebView и не в поле ввода (после касаний язычков фокус часто «никуда»), отдаём его главному WebView до разбора нажатия —
     * иначе первое нажатие терялось, пока не коснёшься содержимого вкладки. Фокус в WebView сайта или в поле ввода не трогаем.
     */
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.action == KeyEvent.ACTION_DOWN && (event.isCtrlPressed || event.isAltPressed) &&
            ::webView.isInitialized && !isDestroyed && pageTrusted
        ) {
            val f = currentFocus
            if (f == null || (f !is android.webkit.WebView && f !is android.widget.EditText)) webView.requestFocus()
        }
        return super.dispatchKeyEvent(event)
    }

    /**
     * Горячая клавиша физической клавиатуры, нажатая в WebView вкладки-сайта или «Claude» (там страница приложения событий клавиш не видит):
     * комбинация (`ctrl+arrowright`, `ctrl+3`, …) уходит странице — window.HotkeysMod.press. [combo] собирает SelectionMenuWebView из фиксированного набора.
     */
    fun forwardHotkey(combo: String) {
        if (isDestroyed || !pageTrusted) return
        if (!Regex("^[a-z0-9+]{1,40}$").matches(combo)) return
        runOnUiThread { webView.evaluateJavascript("window.HotkeysMod && window.HotkeysMod.press && window.HotkeysMod.press('$combo')", null) }
    }

    /** (id события, начало повторения в мс) из intent ACTION_OPEN_EVENT или null. */
    private fun eventLaunchOf(intent: Intent?): Pair<String, Long>? {
        if (intent?.action != ACTION_OPEN_EVENT) return null
        val id = intent.getStringExtra(EXTRA_EVENT_ID) ?: return null
        if (!EVENT_ID_RE.matches(id)) return null
        return Pair(id, Math.max(0L, intent.getLongExtra(EXTRA_EVENT_AT, 0L)))
    }

    /** (id, режим) из intent ACTION_OPEN_CARD или null; id проверяется, режим — только "note", "create", "habitmap" (карта дней привычки) или "alarmedit" (форма правки будильника). */
    private fun cardLaunchOf(intent: Intent?): Pair<String, String>? {
        if (intent?.action != ACTION_OPEN_CARD) return null
        val id = intent.getStringExtra(EXTRA_CARD_ID) ?: return null
        if (!CARD_ID_RE.matches(id)) return null
        val mode = when (intent.getStringExtra(EXTRA_CARD_MODE)) {
            "create" -> "create"
            "habitmap" -> "habitmap"
            "alarmedit" -> "alarmedit"
            else -> "note"
        }
        return Pair(id, mode)
    }

    override fun onStart() {
        super.onStart()
        // Первый же кадр после возврата — снимок страницы, а не пустой фон (см. [captureResumeShot]).
        showResumeShot()
        // WebView паузится только в onStop (см. ниже), а здесь гарантированно «просыпается» при любом возврате в приложение.
        webView.onResume()
        endAppVideoHold(false) // приложение на экране: служба видео не нужна, ролик играет в странице как обычно
        // Страницы агентов Claude возвращаются из фонового окна-насеста на своё место.
        claudeTab.onAppVisible()
        // Видео, ушедшее в плавающее окно при сворачивании, возвращается на свою (открытую) вкладку.
        userTabs.onAppVisible()
        // Приложение на экране: дежурная служба приёма по Wi-Fi не нужна (страница слушает сама).
        try { LanKeep.onAppVisible(applicationContext) } catch (e: Exception) { }
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        if (trialWatchdogWaitsResume) {
            trialWatchdogWaitsResume = false
            if (webUpdater.hasTrial()) handler.postDelayed(trialWatchdog, TRIAL_TIMEOUT_MS)
        }
        // Видео, игравшее в фоне, пока приложение было на паузе (шторка, переключение), снова на экране — остров не нужен.
        userTabs.onAppVisible()
        // Chromium мог не нарисовать кадр, пока окно было скрыто/на паузе (возврат жестом «назад», быстрое переключение приложений):
        // просим перерисовать сразу после того, как окно встало на место.
        webView.post { if (!isDestroyed) webView.invalidate() }
        // Возврат из другого приложения: убеждаемся, что страница действительно рисуется (иначе — белый экран до перезапуска).
        if (wasStopped) {
            wasStopped = false
            startPageHealthCheck()
        }
        // Шаг 5: пока приложение на экране, напоминания и общие задачи показывает страница, а не оболочка.
        NotifyStore.appForeground = true
        // Открыл приложение (в том числе по уведомлению «Таймер закончился») — вибрация конца таймера карточки больше не нужна.
        CardTimers.stopVibration(applicationContext)
        try { VolumeBoost.restore(applicationContext) } catch (e: Exception) { /* усиление громкости поднимется при следующем входе */ }
        try { FloatingClock.sync(applicationContext) } catch (e: Exception) { /* плавающие часы поднимутся при следующем входе (например, после выдачи «Поверх других приложений») */ }
        // Первый вход после перезагрузки телефона: если BOOT_COMPLETED приложению не пришёл (Xiaomi, запрет автозапуска), всё ставится заново здесь;
        // будильники карточек — при каждом входе (после «Остановить» в настройках они тоже пропадают; повторная постановка безвредна)
        try { BootRestore.ensure(applicationContext) } catch (e: Exception) { /* ниже будильники ставятся ещё раз */ }
        try { CardAlarms.restore(applicationContext) } catch (e: Exception) { /* будильники поставятся при следующем входе */ }
        inAppIsland.setActivity(this)
        inAppIsland.start()
        // «Автоматизация»: службу доступности отключили (разрешение отозвано) — предложить включить снова.
        AutomationSchedule.promptIfRevoked(this)
        try { AutomationWifi.start(applicationContext) } catch (e: Exception) { /* события Wi-Fi начнутся при следующем входе */ }
        try { DeferredDownloads.restore(applicationContext) } catch (e: Exception) { /* очереди продолжатся по следующему событию */ }
        // Подстраховка: будильники пропадают после «Остановить» в настройках, ставим заново из сохранённых данных.
        try {
            ReminderScheduler.scheduleNext(applicationContext)
            GroupWatcher.scheduleNextPoll(applicationContext)
        } catch (e: Exception) {
            // уведомления остаются на странице; приложение работает
        }
        // Возврат на передний план: проверка обновления веб-части (не чаще раза в 15 минут, внутри WebUpdater) и новой сборки APK (не чаще раза в 3 часа).
        webUpdater.checkInBackground()
        checkApkUpdate()
        // Страница возвращает прокрутку открытой заметки (visibilitychange на возврате приходит не всегда).
        if (pageTrusted) {
            webView.evaluateJavascript("window.__ltOnAppResume && window.__ltOnAppResume()", null)
        }
        // Вернулись с экрана «Доступ ко всем файлам» — сообщаем странице, выдан ли доступ.
        if (awaitingAllFiles) {
            awaitingAllFiles = false
            notifyAllFiles()
        }
        runPendingOpenTab()
        val appTab = pendingOpenAppTab
        if (appTab != null && pageTrusted) {
            pendingOpenAppTab = null
            openAppTab(appTab)
        }
    }

    /** Кнопка «развернуть» плавающего видео: открыть вкладку-сайт [id] (в странице) и, если приложение свёрнуто, вынести его на передний план. */
    fun openUserTabFromIsland(id: String) {
        if (!Regex("[A-Za-z0-9_]{1,40}").matches(id)) return
        pendingOpenTab = id
        if (lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) {
            runPendingOpenTab()
            return
        }
        try {
            val i = Intent(applicationContext, MainActivity::class.java)
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            applicationContext.startActivity(i)
        } catch (e: Exception) {
            // приложение не вынесено вперёд — вкладка откроется, когда человек вернётся сам (onResume)
        }
    }

    private fun runPendingOpenTab() {
        val id = pendingOpenTab ?: return
        pendingOpenTab = null
        if (pageTrusted) {
            // id проверен выше (только буквы, цифры и «_»): в строку скрипта попадать нечему
            webView.evaluateJavascript("window.__ltOpenUserTab && window.__ltOpenUserTab('$id')", null)
        }
    }

    /** Нажатие на карточку острова (InAppIsland): страница открывает вкладку [key] («Помодоро», «Музыка», «Тренировки», вкладка-сайт). */
    fun openAppTab(key: String) {
        // ключ проверен (только буквы, цифры и «_»): в строку скрипта попадать нечему; допустимость вкладки решает страница
        if (!TAB_KEY_RE.matches(key)) return
        if (pageTrusted) webView.evaluateJavascript("window.__ltOpenTab && window.__ltOpenTab('$key')", null)
    }

    /**
     * Остров при открытом приложении: если его окно «поверх всех» не получило касание (система отдала его окну приложения),
     * а палец лёг на плашку, касание забирает остров ([InAppIsland.onActivityTouch]). Касания, что дошли до окна острова, сюда не приходят.
     */
    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        try {
            if (::inAppIsland.isInitialized && inAppIsland.onActivityTouch(ev)) return true
        } catch (e: Exception) {
            // остров — украшение: касание идёт странице как обычно
        }
        return super.dispatchTouchEvent(ev)
    }

    override fun onPause() {
        // Снимок — раньше всего остального: страница ещё на экране и __ltOnAppPause ниже её не тронул.
        captureResumeShot()
        NotifyStore.appForeground = false
        inAppIsland.onActivityPaused(this)
        // Пока приложение было на экране, тик службы не перепоставлял уведомления таймеров — остров в шторке освежаем сразу.
        try {
            CardTimers.tickIsland(applicationContext)
        } catch (e: Exception) {
            // остров обновится следующим тиком службы
        }
        // Музыка играет: пока приложение было на экране, остров плеера не показывался — перепоставляем его сразу.
        try {
            MusicPlayer.onAppBackground(applicationContext)
        } catch (e: Exception) {
            // остров обновится при следующем изменении трека
        }
        // Идёт помодоро: вкладка больше не на экране, остров не показывался — перепоставляем уведомление сразу.
        try {
            PomodoroTimer.onAppBackground(applicationContext)
        } catch (e: Exception) {
            // остров обновится следующим тиком службы
        }
        // Идёт запись тренировки: пока приложение было на экране, остров не показывался — перепоставляем уведомление сразу.
        try {
            WorkoutTracker.onAppBackground(applicationContext)
        } catch (e: Exception) {
            // остров обновится следующим тиком службы
        }
        // Сворачивание: страница успевает сохранить автозакладку и позицию чтения, пока WebView ещё не на паузе
        // (visibilitychange в WebView в этот момент может не прийти).
        if (pageTrusted) {
            webView.evaluateJavascript("window.__ltOnAppPause && window.__ltOnAppPause()", null)
        }
        // webView.onPause() здесь НЕ вызывается: пока Activity только на паузе (жест возврата/переключения приложений, плавающие и
        // боковые окна, шторка), окно приложения ещё может быть на экране, а Chromium перестаёт рисовать поставленный на паузу
        // WebView — получался белый экран. Пауза WebView — в onStop, когда окно действительно скрыто.
        claudeTab.pause()
        userTabs.pause()
        super.onPause()
    }

    override fun onStop() {
        dropResumeShot()
        wasStopped = true
        pageHealthSeq++ // проверка прошлого возврата больше не нужна
        // Окно скрыто: теперь можно остановить анимации и таймеры страницы (страница о паузе уже узнала в onPause).
        // Исключение — страница разбужена ради отправки задачи по часам ([TaskSendWake.holding]): паузится в [releaseSendHold].
        // Играет видео из карточки задачи — страницу не усыпляем (иначе Chromium глушит ролик) и держим процесс службой ([beginAppVideoHold]).
        beginAppVideoHold()
        if (!TaskSendWake.holding && !LanKeep.holding && !appVideoHolding) webView.onPause()
        // Окно приложения больше не рисуется: страницы агентов Claude с работой переезжают в крошечное окно поверх приложений и продолжают получать кадры
        // (иначе в свёрнутом приложении не достраивается панель просмотра fix.zip и автоскачивание не находит кнопку «Скачать»).
        claudeTab.onAppHidden()
        // Играет видео на открытой вкладке-сайте — оно уходит в плавающее окно и не прерывается (нужно «Поверх других приложений»).
        userTabs.onAppHidden()
        // Включено «Продолжать при заблокированном экране»: служба дежурства берёт приём по Wi-Fi на себя (запрос соседнего устройства будит страницу).
        try { LanKeep.onAppHidden(applicationContext) } catch (e: Exception) { }
        super.onStop()
    }

    // ---- Снимок страницы на время возврата из фона ----
    // После onStop WebView стоит на паузе, и Chromium при возврате ещё ~0,5–1 с не отдаёт кадр: окно уже открывается, а на месте страницы виден
    // только цвет фона (фиолетовый), потом интерфейс появляется «на ходу». Чтобы этого не видеть, в onPause запоминаем то, что на экране
    // на месте страницы, а в onStart сразу показываем это поверх WebView; когда страница нарисована — снимок плавно убираем.
    private var resumeShotBmp: Bitmap? = null
    private var resumeShotOk = false
    private var resumeShotKey = ""
    private var resumeShotView: ImageView? = null
    private var resumeShotBusy = false // снимок на экране или ещё гаснет: новый снимок не делаем
    private var resumeShotSeq = 0

    private fun resumeShotKeyNow(): String {
        val c = resources.configuration
        return "${webHost.width}x${webHost.height}@${c.orientation}/${c.screenWidthDp}x${c.screenHeightDp}"
    }

    private fun captureResumeShot() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        if (isFinishing || isDestroyed || !::webHost.isInitialized || resumeShotBusy) return
        val w = webHost.width
        val h = webHost.height
        if (w <= 0 || h <= 0 || !webHost.isShown || fullscreen) return
        try {
            resumeShotOk = false
            var bmp = resumeShotBmp
            if (bmp == null || bmp.isRecycled || bmp.width != w || bmp.height != h) {
                bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
                resumeShotBmp = bmp
            }
            val loc = IntArray(2)
            webHost.getLocationInWindow(loc)
            val rect = android.graphics.Rect(loc[0], loc[1], loc[0] + w, loc[1] + h)
            val key = resumeShotKeyNow()
            val target = bmp!!
            PixelCopy.request(window, rect, target, { result ->
                if (result == PixelCopy.SUCCESS && !isDestroyed) {
                    resumeShotKey = key
                    resumeShotOk = true
                }
            }, handler)
        } catch (e: Throwable) {
            resumeShotOk = false // снимок — украшение: без него возврат идёт как раньше
        }
    }

    private fun showResumeShot() {
        if (resumeShotBusy || !resumeShotOk || !::webHost.isInitialized) return
        val bmp = resumeShotBmp ?: return
        if (bmp.isRecycled) return
        // Размер/поворот окна изменились, либо страница ещё грузится (её ожидание занято вкладками Claude) — снимок не подходит.
        if (!mainPageLoaded || resumeShotKeyNow() != resumeShotKey) return
        try {
            val iv = ImageView(this).apply {
                setImageBitmap(bmp)
                scaleType = ImageView.ScaleType.FIT_XY
                isClickable = true // касания не должны уходить на страницу под снимком
            }
            webHost.addView(iv, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
            resumeShotView = iv
            resumeShotBusy = true
            val seq = ++resumeShotSeq
            whenPageDrawn { hideResumeShot(seq) }
            // Страховка: снимок не должен остаться навсегда, даже если страница так и не сообщила, что нарисована.
            handler.postDelayed({ hideResumeShot(seq) }, PAGE_DRAWN_MAX_MS + 600L)
        } catch (e: Throwable) {
            dropResumeShot()
        }
    }

    private fun hideResumeShot(seq: Int) {
        if (seq != resumeShotSeq) return
        val iv = resumeShotView ?: return
        resumeShotView = null
        iv.isClickable = false
        iv.animate().alpha(0f).setDuration(120L).withEndAction {
            try { webHost.removeView(iv) } catch (e: Exception) { }
            iv.setImageDrawable(null)
            if (seq == resumeShotSeq) resumeShotBusy = false
        }.start()
    }

    /** Убрать снимок сразу, без анимации (приложение снова уходит в фон). */
    private fun dropResumeShot() {
        resumeShotSeq++
        val iv = resumeShotView
        resumeShotView = null
        if (iv != null) {
            try { iv.animate().cancel() } catch (e: Exception) { }
            try { webHost.removeView(iv) } catch (e: Exception) { }
            iv.setImageDrawable(null)
        }
        resumeShotBusy = false
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        // Системе не хватает памяти: снимок (несколько мегабайт) — первое, чем можно пожертвовать.
        if (level >= android.content.ComponentCallbacks2.TRIM_MEMORY_MODERATE && !resumeShotBusy) {
            resumeShotOk = false
            resumeShotBmp = null
        }
    }

    // ---- Самолечение белого экрана после возврата ----
    // Белый экран целиком (интерфейса нет, перезапуск помогает, бывает не каждый раз) — страница жива, но WebView не рисует
    // (кадр вытеснен системой в фоне или окно осталось «скрытым» для Chromium) либо рендер убит без вызова onRenderProcessGone.
    // Живая видимая страница получает requestAnimationFrame несколько раз в секунду; если за ~1,2 с он не сработал:
    // ступень 0 — «встряска» окна (INVISIBLE → VISIBLE), 1 — reload страницы (данные уже сохранены в onPause), 2 — recreate().
    private var wasStopped = false
    private var pageHealthSeq = 0

    private fun startPageHealthCheck() {
        val seq = ++pageHealthSeq
        handler.postDelayed({ pageHealthStep(seq, 0) }, 1500L)
    }

    private fun pageHealthStep(seq: Int, stage: Int) {
        if (isDestroyed || seq != pageHealthSeq || !pageTrusted) return
        if (!lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) return
        val v = webView
        v.evaluateJavascript("(function(){window.__ltRafAt=0;requestAnimationFrame(function(){window.__ltRafAt=Date.now()});return 1})()", null)
        handler.postDelayed({
            if (isDestroyed || seq != pageHealthSeq) return@postDelayed
            var answered = false
            v.evaluateJavascript("window.__ltRafAt||0") { res ->
                if (answered) return@evaluateJavascript
                answered = true
                if (isDestroyed || seq != pageHealthSeq) return@evaluateJavascript
                val painted = res != null && res != "0" && res != "null"
                if (painted) {
                    if (stage > 0) {
                        android.util.Log.w("LTHealth", "страница снова рисует после ступени ${stage - 1}")
                        debugLog("health", "страница снова рисует после ступени ${stage - 1}")
                    }
                } else {
                    pageHealthRecover(seq, stage, "кадры не рисуются")
                }
            }
            // ответа нет вообще — страница/рендер не отвечает
            handler.postDelayed({
                if (answered || isDestroyed || seq != pageHealthSeq) return@postDelayed
                answered = true
                pageHealthRecover(seq, stage, "страница не отвечает")
            }, 3000L)
        }, 1200L)
    }

    private fun pageHealthRecover(seq: Int, stage: Int, why: String) {
        if (isDestroyed || seq != pageHealthSeq) return
        android.util.Log.w("LTHealth", "белый экран: $why, ступень $stage")
        debugLog("health", "белый экран: $why, ступень $stage")
        when (stage) {
            0 -> {
                webView.onResume()
                webView.visibility = View.INVISIBLE
                handler.post {
                    if (isDestroyed || seq != pageHealthSeq) return@post
                    webView.visibility = View.VISIBLE
                    webView.requestLayout()
                    webView.invalidate()
                    pageHealthStep(seq, 1)
                }
            }
            1 -> {
                webView.reload()
                handler.postDelayed({ pageHealthStep(seq, 2) }, 4000L)
            }
            else -> recreate()
        }
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        try { LanSync.stop() } catch (e: Exception) { }
        try { LanKeep.onActivityDestroyed(applicationContext) } catch (e: Exception) { }
        NotifyStore.appForeground = false
        endAppVideoHold(false)
        AppVideo.end() // команды острова не должны держать ссылку на уничтоженное окно
        inAppIsland.onActivityPaused(this) // страховка: Activity уходит насовсем, плашка не должна держать на неё ссылку
        handler.removeCallbacks(trialWatchdog)
        handler.removeCallbacks(keyboardPush)
        fileSaver.cancelAll()
        hideSiteFullscreen()
        ClaudeRuntime.release(claudeWindow) // вкладки Claude НЕ уничтожаются: их WebView остаются жить в окне-насесте
        userTabs.destroy()
        (webView.parent as? ViewGroup)?.removeView(webView)
        webView.destroy()
        super.onDestroy()
    }

    /** Вызывается мостом (в главном потоке): цвет полосы статус-бара и светлые/тёмные значки по яркости цвета. */
    fun applyStatusBarColor(color: Int) {
        var shown = color
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            // Android 5.x: тёмных значков строки состояния нет, они всегда белые. На светлой шапке их не видно,
            // поэтому полосу чуть затемняем, пока значки не станут читаемыми.
            var guard = 0
            while (ColorUtils.calculateLuminance(shown) > 0.5 && guard++ < 10) {
                shown = ColorUtils.blendARGB(shown, Color.BLACK, 0.25f)
            }
        }
        statusStrip.setBackgroundColor(shown)
        applyWindowStatusBarColor(shown)
        WindowCompat.getInsetsController(window, root).isAppearanceLightStatusBars =
            ColorUtils.calculateLuminance(shown) > 0.5
        rememberBackdrop(color)
    }

    /**
     * Большой экран (планшет, развёрнутый складной): окно не всегда уходит под строку состояния (оконный режим системы), отступ
     * сверху тогда 0, полоса [statusStrip] строку не закрывает, и система красит её сама — цветом по умолчанию из темы Android
     * (бледно-розовый). Здесь цвет темы отдаём самому окну: если система его учитывает — строка в цвете темы, если нет
     * (окно под строкой, её закрывает полоса) — ничего не меняется. На телефоне (наименьшая сторона меньше 600 dp) не трогаем:
     * там всё работает через полосу и прозрачную строку состояния.
     */
    @Suppress("DEPRECATION")
    private fun applyWindowStatusBarColor(color: Int) {
        try {
            val large = resources.configuration.smallestScreenWidthDp >= 600
            if (!large) return
            window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS)
            window.statusBarColor = color
        } catch (e: Exception) {
            // цвет строки состояния окну не поставился: остаётся цвет полосы под ней
        }
    }

    /** Читает запомненные с прошлого запуска цвет окна настроек и полноэкранный режим (до buildLayout). */
    private fun loadBootUi() {
        try {
            val p = getSharedPreferences(BOOT_PREFS, Context.MODE_PRIVATE)
            if (p.contains(BOOT_KEY_COLOR)) backdropColor = p.getInt(BOOT_KEY_COLOR, DEFAULT_STATUS_COLOR)
            bootFullscreen = p.getBoolean(BOOT_KEY_FULLSCREEN, false)
            keepNavBar = p.getBoolean(BOOT_KEY_KEEP_NAV, false)
        } catch (e: Exception) {
            // без запомненного: цвет темы по умолчанию, строка состояния видна до ответа страницы
        }
    }

    /**
     * Страница сообщила цвет окна настроек (он же цвет строки состояния): окно, корень и WebView перекрашиваются в него, чтобы при
     * пересоздании поверхности (возврат из другого приложения) и на следующем запуске не мелькал светло-сиреневый цвет по умолчанию.
     */
    private fun rememberBackdrop(color: Int) {
        if (color == backdropColor) return
        backdropColor = color
        window.setBackgroundDrawable(ColorDrawable(color))
        root.setBackgroundColor(color)
        webView.setBackgroundColor(color)
        try {
            getSharedPreferences(BOOT_PREFS, Context.MODE_PRIVATE).edit().putInt(BOOT_KEY_COLOR, color).apply()
        } catch (e: Exception) {
            // не запомнилось: на следующем запуске цвет придёт от страницы, как раньше
        }
    }

    /**
     * Полноэкранный режим по просьбе страницы (мост setFullscreen): запоминается для следующего запуска (см. onCreate), чтобы окно
     * вставало без строки состояния сразу. Если режим уже такой — панели не трогаем: лишний пересчёт отступов сдвигает раскладку.
     */
    fun applyFullscreenFromPage(enabled: Boolean, statusBarOnly: Boolean = false) {
        try {
            val p = getSharedPreferences(BOOT_PREFS, Context.MODE_PRIVATE)
            if (p.getBoolean(BOOT_KEY_FULLSCREEN, false) != enabled || p.getBoolean(BOOT_KEY_KEEP_NAV, false) != statusBarOnly) {
                p.edit().putBoolean(BOOT_KEY_FULLSCREEN, enabled).putBoolean(BOOT_KEY_KEEP_NAV, statusBarOnly).apply()
            }
        } catch (e: Exception) {
            // режим просто не запомнится
        }
        if (enabled == fullscreen && statusBarOnly == keepNavBar) return
        if (!enabled && keepNavBar) {
            // сначала окно становится меньше, и только потом появляются значки строки состояния
            underModeCover(after = { showPendingBars() }) {
                keepNavBar = statusBarOnly
                fullscreen = false
                showBarsPending = true
                ViewCompat.requestApplyInsets(root)
            }
        } else {
            underModeCover {
                keepNavBar = statusBarOnly
                applyFullscreen(enabled)
            }
        }
    }

    private fun showPendingBars() {
        // режим успели включить снова — показывать нечего
        if (!showBarsPending || fullscreen) return
        WindowCompat.getInsetsController(window, root).show(WindowInsetsCompat.Type.systemBars())
    }

    /**
     * Смена режима под снимком окна: WebView и страница перестраиваются не за один кадр, и без снимка значки
     * дёргаются. Снимок держится, пока раскладка не встанет. Android 5-7 (нет PixelCopy) — без снимка.
     */
    private fun underModeCover(after: () -> Unit = {}, change: () -> Unit) {
        // change — перестройка под снимком, after — то, что должно быть видно уже после неё
        val plain = {
            change()
            handler.postDelayed({ after() }, 400L)
            Unit
        }
        val decor = window.decorView as ViewGroup
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || decor.width <= 0 || decor.height <= 0 || modeCover != null) {
            plain()
            return
        }
        try {
            val bmp = Bitmap.createBitmap(decor.width, decor.height, Bitmap.Config.ARGB_8888)
            PixelCopy.request(window, bmp, { result ->
                if (result == PixelCopy.SUCCESS && !isDestroyed && modeCover == null) {
                    val iv = ImageView(this)
                    iv.setImageBitmap(bmp)
                    iv.scaleType = ImageView.ScaleType.MATRIX // снимок не растягивается и не сдвигается
                    modeCover = iv
                    decor.addView(iv, ViewGroup.LayoutParams(bmp.width, bmp.height))
                    // панели меняются только после того, как снимок нарисован
                    iv.postOnAnimation {
                        iv.postOnAnimation {
                            change()
                            handler.postDelayed({
                                removeModeCover.run()
                                after()
                            }, 400L)
                        }
                    }
                } else {
                    plain()
                }
            }, handler)
        } catch (e: Throwable) {
            plain()
        }
    }

    /**
     * Android 5.0-9: системные панели по умолчанию закрашены (тема DeviceDefault), и наши полосы под ними не видны.
     * Делаем строку состояния прозрачной, чтобы был виден цвет шапки страницы. Панель навигации: на Android 8-9 тоже
     * прозрачная (значки темнеют через isAppearanceLightNavigationBars), на 5.0-7.1 тёмных значков нет — остаётся чёрной.
     * На Android 10-14 делаем прозрачной только строку состояния.
     */
    private fun setupLegacySystemBars() {
        val sdk = Build.VERSION.SDK_INT
        if (sdk >= Build.VERSION_CODES.Q) {
            // Android 10-14: окно само не делает строку состояния прозрачной, и цвет темы Android закрывает нашу полосу.
            // На 15+ (API 35) прозрачность принудительная, там ничего не трогаем.
            if (sdk < 35) window.statusBarColor = Color.TRANSPARENT
            return
        }
        window.clearFlags(
            WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS or WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION
        )
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS)
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = if (sdk >= Build.VERSION_CODES.O) Color.TRANSPARENT else Color.BLACK
    }

    /** Автопроверка новой сборки APK (не чаще раза в 3 часа, внутри ApkUpdater): нашлась новее и о ней не отказывались — диалог «Скачать / Позже». */
    private fun checkApkUpdate() {
        ApkUpdater.checkInBackground(applicationContext, false) { info -> runOnUiThread { showApkUpdateDialog(info) } }
    }

    private fun showApkUpdateDialog(info: ApkUpdater.Info) {
        if (isFinishing || isDestroyed) return
        try {
            android.app.AlertDialog.Builder(this)
                .setTitle("Доступна новая версия приложения")
                .setMessage("Версия ${info.name} (сборка ${info.build}). Скачать и установить?")
                .setPositiveButton("Скачать") { _, _ -> ApkUpdater.startInstall(this) }
                .setNegativeButton("Позже") { _, _ -> ApkUpdater.dismiss(applicationContext, info.build) }
                .show()
        } catch (e: Exception) {
            // окно не показалось: проверка и кнопка в «Проверке обновлений» работают как обычно
        }
    }

    /** Предупреждение, если установленный WebView старее нужного (на Android 5-7 его обновляют через Google Play). */
    private fun warnIfWebViewTooOld() {
        try {
            val name = WebViewCompat.getCurrentWebViewPackage(this)?.versionName ?: return
            val major = name.substringBefore('.').toIntOrNull() ?: return
            if (major < MIN_WEBVIEW_MAJOR) {
                toast("Системный WebView устарел (версия $major, нужна $MIN_WEBVIEW_MAJOR+). Обновите «Android System WebView» в Google Play, иначе часть функций не заработает.")
            }
        } catch (e: Exception) {
            // версию не определить: молчим
        }
    }

    /**
     * Полноэкранный режим (шаг 4, замена requestFullscreen из PWA): скрыты строка состояния и системная навигация,
     * по свайпу с края панели показываются на время. Страница вызывает через LifeTrackerNative.setFullscreen.
     * Вырез экрана учтён в WindowInsets (полоса statusStrip остаётся высотой выреза и красится цветом шапки).
     */
    fun applyFullscreen(enabled: Boolean) {
        fullscreen = enabled
        showBarsPending = false
        val controller = WindowCompat.getInsetsController(window, root)
        if (enabled) {
            controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            // Полноэкранное видео всегда скрывает обе панели.
            if (keepNavBar && siteFsView == null) {
                controller.show(WindowInsetsCompat.Type.navigationBars())
                controller.hide(WindowInsetsCompat.Type.statusBars())
            } else {
                controller.hide(WindowInsetsCompat.Type.systemBars())
            }
        } else {
            controller.show(WindowInsetsCompat.Type.systemBars())
        }
        // Высота полосы зависит от флага fullscreen: пересчитываем сразу, не дожидаясь смены панелей.
        ViewCompat.requestApplyInsets(root)
    }

    // ===== Полноэкранное видео вкладок-сайтов (WebChromeClient.onShowCustomView) =====
    private var siteFsView: View? = null
    private var siteFsHolder: FrameLayout? = null
    private var siteFsCallback: WebChromeClient.CustomViewCallback? = null
    private var siteFsPrevFullscreen = false
    private var siteFsPrevOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
    private var siteFsOnExit: (() -> Unit)? = null

    /**
     * Как повернуть экран на время ближайшего полноэкранного видео из страницы (видео в карточке задачи, taskfiles.js: страница вызывает
     * LifeTrackerNative.setVideoFullscreenOrientation перед requestFullscreen): "portrait" — вертикальное видео, всё остальное — альбомный
     * (как у видео вкладок-сайтов). Значение действует один раз: [showSiteFullscreen] его забирает и сбрасывает.
     */
    @Volatile
    private var pageFsOrientation: String = ""

    fun setPageVideoFsOrientation(mode: String) {
        pageFsOrientation = mode
    }

    val isSiteFullscreen: Boolean get() = siteFsView != null

    /**
     * Кнопка «во весь экран» у плеера на сайте вкладки «Интернет»: WebView отдаёт готовый вид ролика [view] — кладём его чёрным
     * слоем поверх всего окна, прячем системные панели и поворачиваем экран в альбомный. Выход — кнопка плеера или «назад».
     */
    fun showSiteFullscreen(view: View, callback: WebChromeClient.CustomViewCallback, onExit: (() -> Unit)? = null) {
        if (siteFsView != null) {
            callback.onCustomViewHidden()
            return
        }
        siteFsOnExit = onExit
        siteFsView = view
        siteFsCallback = callback
        siteFsPrevFullscreen = fullscreen
        siteFsPrevOrientation = requestedOrientation
        (view.parent as? ViewGroup)?.removeView(view)
        val holder = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            isClickable = true
            keepScreenOn = true
            addView(view, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        }
        siteFsHolder = holder
        addContentView(holder, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        val wantPortrait = pageFsOrientation == "portrait"
        pageFsOrientation = ""
        requestedOrientation = if (wantPortrait) {
            ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
        } else {
            ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        }
        applyFullscreen(true)
    }

    /** Закрывает полноэкранное видео сайта (можно звать сколько угодно раз: без открытого вида ничего не делает). */
    fun hideSiteFullscreen() {
        val view = siteFsView ?: return
        val callback = siteFsCallback
        val holder = siteFsHolder
        siteFsView = null
        siteFsCallback = null
        siteFsHolder = null
        if (holder != null) {
            holder.removeView(view)
            (holder.parent as? ViewGroup)?.removeView(holder)
        }
        requestedOrientation = siteFsPrevOrientation
        applyFullscreen(siteFsPrevFullscreen)
        try {
            callback?.onCustomViewHidden()
        } catch (e: Exception) {
            // WebView уже закрыл полноэкранный режим сам
        }
        val onExit = siteFsOnExit
        siteFsOnExit = null
        try {
            onExit?.invoke() // вернуть страницу на место, где открывали полный экран
        } catch (e: Exception) {
            // страницы уже нет
        }
    }

    /**
     * Вызывается мостом (в главном потоке): страница включает/выключает режим «клавиатура поверх страницы».
     * Нижняя полоса пересчитывается сразу: при включении она перестаёт расти вместе с клавиатурой.
     */
    /** ВРЕМЕННАЯ отладка: строка в панель отладки страницы (видна при галочке «Включить режим отладки»). */
    private fun dbg(text: String) {
        if (isDestroyed || !pageTrusted) return
        val safe = text.replace("\\", "/").replace("'", " ")
        webView.evaluateJavascript("window.Debug && window.Debug.log('kb', '$safe')", null)
    }

    /** Строка в панель отладки страницы (метка [tag]); без доверенной страницы или при выключенной отладке ничего не делает. */
    fun debugLog(tag: String, text: String) {
        if (isDestroyed || !pageTrusted) return
        val safeTag = tag.replace(Regex("[^A-Za-z0-9_]"), "")
        val safe = text.replace("\\", "/").replace("'", " ").replace("\n", " ")
        webView.evaluateJavascript("window.Debug && window.Debug.log('$safeTag', '$safe')", null)
    }

    fun setSiteKeyboardOverlay(enabled: Boolean) {
        dbg("siteOverlay $siteOverlay -> $enabled sdk=${android.os.Build.VERSION.SDK_INT}")
        if (siteOverlay == enabled) return
        siteOverlay = enabled
        ViewCompat.requestApplyInsets(root)
    }

    fun applyKeyboardOverlay(enabled: Boolean) {
        if (keyboardOverlay == enabled) return
        keyboardOverlay = enabled
        ViewCompat.requestApplyInsets(root)
    }

    /** Отправляет странице высоту клавиатуры над нижним краем WebView (CSS-пиксели; 0 — клавиатуры нет или она сжимает WebView). */
    private fun pushKeyboardHeight(cssPx: Int) {
        if (cssPx == sentKeyboardCssPx) return
        sentKeyboardCssPx = cssPx
        if (isDestroyed || !pageTrusted) return
        webView.evaluateJavascript("window.__ltOnKeyboard && window.__ltOnKeyboard($cssPx)", null)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        // Окно снова в фокусе, а приложение на экране: WebView не должен оставаться на паузе (подстраховка для нестандартных
        // последовательностей onPause/onResume при возврате из других приложений).
        if (hasFocus && ::webView.isInitialized && !isDestroyed && lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) {
            webView.onResume()
        }
        // После диалогов, шторки и возврата из других приложений система может вернуть панели: прячем снова.
        if (hasFocus && fullscreen) applyFullscreen(true)
    }

    /** Выполняет скрипт в главной странице приложения (только доверенной); [cb] получает результат (JSON) в главном потоке. */
    fun evalInPage(js: String, cb: ((String?) -> Unit)? = null) {
        runOnUiThread {
            if (!pageTrusted) {
                cb?.invoke(null)
            } else {
                webView.evaluateJavascript(js) { r -> cb?.invoke(r) }
            }
        }
    }

    /** Короткое сообщение внизу экрана (из любого потока). */
    fun toast(text: String) {
        runOnUiThread {
            val flat = text.replace("\n", " · ")
            val visible = try { pageTrusted && !isFinishing && !isDestroyed && lifecycle.currentState.isAtLeast(androidx.lifecycle.Lifecycle.State.RESUMED) } catch (e: Exception) { false }
            if (!visible) {
                // приложение свёрнуто: показывает система, но запись в «События» всё равно делается
                try { if (pageTrusted) webView.evaluateJavascript("window.EventLog&&window.EventLog.add(" + org.json.JSONObject.quote(flat) + ")", null) } catch (e: Exception) { }
                Toast.makeText(this, text, Toast.LENGTH_LONG).show()
            } else {
                try {
                    webView.evaluateJavascript("(window.LTShortToast?(window.LTShortToast(" + org.json.JSONObject.quote(flat) + ",4000),true):false)") { r ->
                        if (r?.trim() != "true") try { Toast.makeText(this, text, Toast.LENGTH_LONG).show() } catch (e: Exception) { }
                    }
                } catch (e: Exception) {
                    Toast.makeText(this, text, Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    /**
     * Android 6-9: запрос разрешения на запись в «Загрузки» из потока моста WebView (не из главного: он ждёт ответа).
     * Возвращает true, если разрешение есть. Синхронизирован: параллельные сохранения ждут один и тот же запрос.
     */
    @Synchronized
    fun requestStoragePermissionBlocking(): Boolean {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED) {
            return true
        }
        if (Looper.myLooper() == Looper.getMainLooper()) return false
        val latch = CountDownLatch(1)
        storageLatch = latch
        storageGranted = false
        runOnUiThread {
            try {
                storagePermissionLauncher.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
            } catch (e: Exception) {
                latch.countDown()
            }
        }
        try {
            latch.await(120, TimeUnit.SECONDS)
        } catch (e: InterruptedException) {
            // ответа нет
        }
        storageLatch = null
        return storageGranted
    }

    /** Запуск системного меню (выбор приложения для «Поделиться») из любого потока. */
    fun startChooser(intent: Intent): Boolean {
        runOnUiThread {
            try {
                startActivity(intent)
            } catch (e: Exception) {
                toast("Не удалось открыть меню «Поделиться»")
            }
        }
        return true
    }

    // ===== Шаг 5: уведомления =====

    /** Системный запрос разрешения на уведомления (Android 13+); на старых версиях и при выданном разрешении отвечает сразу. */
    fun requestNotifyPermission() {
        val needed = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        if (needed) {
            try {
                notifyPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                return
            } catch (e: Exception) {
                // запрос не открылся: сообщаем страницей текущее состояние ниже
            }
        }
        val granted = NotifyHelper.enabled(applicationContext)
        webView.evaluateJavascript("window.__ltOnNotifyPermission && window.__ltOnNotifyPermission($granted)", null)
    }

    /** Настройки уведомлений приложения (если разрешение выключено и системный запрос уже не показывается). */
    fun openNotifySettings() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            // Отдельного экрана уведомлений приложения до Android 8.0 нет: открываем сведения о приложении.
            openAppDetails()
            return
        }
        try {
            startActivity(
                Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
            )
        } catch (e: Exception) {
            openAppDetails()
        }
    }

    /**
     * Настройки работы в фоне. Xiaomi/HyperOS: экран «Автозапуск»; иначе список оптимизации батареи; запасной вариант —
     * сведения о приложении. Что включить, написано в странице диагностики (автозапуск, «Нет ограничений»).
     */
    fun openBackgroundSettings() {
        val candidates = ArrayList<Intent>()
        if (Build.MANUFACTURER.equals("xiaomi", true) || Build.MANUFACTURER.equals("redmi", true) ||
            Build.MANUFACTURER.equals("poco", true)
        ) {
            candidates.add(
                Intent().setComponent(
                    ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity")
                )
            )
        }
        // Список оптимизации батареи появился в Android 6.0; на 5.x остаются автозапуск (Xiaomi) и сведения о приложении.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            candidates.add(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        }
        for (candidate in candidates) {
            try {
                startActivity(candidate)
                return
            } catch (e: Exception) {
                // этого экрана на устройстве нет — пробуем следующий
            }
        }
        openAppDetails()
    }

    private fun openAppDetails() {
        try {
            startActivity(
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null))
            )
        } catch (e: Exception) {
            toast("Не удалось открыть настройки")
        }
    }

    /** Клик по уведомлению: id задачи ставится в очередь действий страницы (она откроет задачу и подсветит строку). */
    private fun handleNotifyIntent(source: Intent?) {
        if (source == null || source.action != ACTION_OPEN_TASK) return
        val id = source.getStringExtra(EXTRA_TASK_ID) ?: return
        val kind = source.getStringExtra(EXTRA_KIND) ?: ""
        source.action = null // повторная обработка того же Intent (пересоздание Activity) не нужна
        NotifyStore.addAction(applicationContext, id, "", kind, 0L)
        notifyPageAboutAction()
    }

    /** Сообщает странице, что в очереди появились действия из уведомлений (она заберёт их takeNotifyActions). */
    fun notifyPageAboutAction() {
        runOnUiThread {
            if (!isDestroyed && pageTrusted) {
                webView.evaluateJavascript("window.__ltOnNativeAction && window.__ltOnNativeAction()", null)
            }
        }
    }

    /** Принимает файлы из системного «Поделиться» и сообщает странице, когда копия готова. */
    private fun handleShareIntent(source: Intent?) {
        SharedInbox.accept(
            this,
            source,
            onAdded = { notifyPageAboutShare() },
            onFailed = { toast("Не удалось принять файл") }
        )
    }

    private fun notifyPageAboutShare() {
        runOnUiThread {
            if (!isDestroyed && pageTrusted) {
                webView.evaluateJavascript("window.__ltOnNativeShare && window.__ltOnNativeShare()", null)
            }
        }
    }

    /**
     * Intent выбора файла для <input type="file">. Если accept содержит расширения (.zip, .fb2, .jwlibrary:
     * системный список типов по ним не строится) или пуст, показываем все файлы; один MIME-тип передаём как есть.
     */
    private fun buildFileChooserIntent(params: WebChromeClient.FileChooserParams): Intent {
        val tokens = params.acceptTypes.map { it.trim() }.filter { it.isNotEmpty() }
        val mimes = tokens.filter { it.contains('/') && !it.startsWith(".") }
        val intent = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
        if (tokens.isEmpty() || tokens.any { it.startsWith(".") }) {
            intent.type = "*/*"
        } else if (mimes.size == 1) {
            intent.type = mimes[0]
        } else {
            intent.type = "*/*"
            intent.putExtra(Intent.EXTRA_MIME_TYPES, mimes.toTypedArray())
        }
        if (params.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) {
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        }
        return intent
    }

    /** Версия встроенного бандла (assets/www/version.json, его пишет tools/android_prepare.py). */
    private fun readBuiltinVersion(): String? = try {
        val text = assets.open("www/version.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
        WebUpdater.normalizeVersion(JSONObject(text).optString("version", ""))
    } catch (e: Exception) {
        null
    }

    private fun buildLayout() {
        statusStrip = View(this).apply { setBackgroundColor(backdropColor) }
        navStrip = View(this).apply { setBackgroundColor(PAGE_BG_COLOR) }
        webView = SelectionMenuWebView(this) // без системного меню выделения (копирование — своя кнопка страницы)
        InnerScrollCapture.install(webView) // длинный скриншот: прокручивается внутренний блок страницы (Android 12+)
        webHost = FrameLayout(this).apply { addView(webView, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)) }
        siteSelectionMenu = SiteSelectionMenu(this, webHost)
        claudeTab = ClaudeRuntime.adopt(claudeWindow) // вкладки процесса (в том числе созданные без окна) переходят в это окно; WebView не пересоздаются
        userTabs = UserTabs(this, webHost)
        inAppIsland = InAppIsland.get(applicationContext)

        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(backdropColor)
            addView(statusStrip, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0))
            addView(webHost, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
            addView(navStrip, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0))
        }

        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            root.setPadding(bars.left, 0, bars.right, 0)
            // Вырез камеры сверху (если есть) — плашке таймера: она рисуется вокруг него
            val cut = try {
                insets.displayCutout?.boundingRects?.firstOrNull { it.top <= 0 && it.width() > 0 && it.height() > 0 }
            } catch (e: Exception) {
                null
            }
            inAppIsland.setCutout(cut?.let { android.graphics.Rect(it) })
            // В полноэкранном режиме верхняя полоса не нужна совсем: иначе под вырезом камеры остаётся
            // цветная полоса высотой с вырез (режим выреза shortEdges позволяет странице занять и его).
            statusOffsetDp = if (fullscreen && keepNavBar) {
                max(0, insets.getInsetsIgnoringVisibility(WindowInsetsCompat.Type.statusBars()).top) / resources.displayMetrics.density
            } else {
                0f
            }
            if (showBarsPending && insets.isVisible(WindowInsetsCompat.Type.statusBars())) showBarsPending = false
            val stripTop = if (fullscreen) {
                0
            } else if (showBarsPending) {
                max(bars.top, insets.getInsetsIgnoringVisibility(WindowInsetsCompat.Type.statusBars()).top)
            } else {
                bars.top
            }
            setStripHeight(statusStrip, stripTop)
            if (bars.top != lastDbgBarsTop) {
                lastDbgBarsTop = bars.top
                dbg("statusbar: sdk=${Build.VERSION.SDK_INT} sw=${resources.configuration.smallestScreenWidthDp}dp barsTop=${bars.top} fullscreen=$fullscreen")
            }
            // Обычный режим: WebView сжимается до верха клавиатуры. Режим «поверх страницы» (вводит текст задачи/заметки):
            // WebView не сжимается, клавиатура перекрывает его низ, а страница получает её высоту и поднимает текст сама.
            val overlay = keyboardOverlay
            val noResize = overlay || siteOverlay
            setStripHeight(navStrip, if (noResize) bars.bottom else max(bars.bottom, ime.bottom))
            val siteKbPx = if (siteOverlay) max(0, ime.bottom - bars.bottom) else 0
            if (ime.bottom != lastDbgIme || siteOverlay != lastDbgSite) {
                lastDbgIme = ime.bottom
                lastDbgSite = siteOverlay
                dbg("ime=${ime.bottom} bars=${bars.bottom} site=$siteOverlay pageOverlay=$overlay navStrip=${if (noResize) bars.bottom else max(bars.bottom, ime.bottom)} kb=$siteKbPx host=${webHost.height}")
            }
            userTabs.setKeyboardInset(siteKbPx)
            claudeTab.setKeyboardInset(siteKbPx)
            val kbPx = if (overlay) max(0, ime.bottom - bars.bottom) else 0
            val kbCss = (kbPx / resources.displayMetrics.density).roundToInt()
            if (kbCss != pendingKeyboardCssPx) {
                pendingKeyboardCssPx = kbCss
                // Анимация клавиатуры даёт значение на каждый кадр: отправляем итоговое, когда оно перестало меняться.
                handler.removeCallbacks(keyboardPush)
                handler.postDelayed(keyboardPush, if (kbCss == 0) 0L else 40L)
            }
            WindowInsetsCompat.CONSUMED
        }

        applyStatusBarColor(backdropColor)
        WindowCompat.getInsetsController(window, root).isAppearanceLightNavigationBars = true
        ViewCompat.requestApplyInsets(root)
    }

    private fun setStripHeight(strip: View, height: Int) {
        val params = strip.layoutParams
        if (params.height != height) {
            params.height = height
            strip.layoutParams = params
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        if ((applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true)
        }
        webView.setBackgroundColor(backdropColor)

        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.allowFileAccess = false
        settings.setSupportMultipleWindows(false)
        settings.javaScriptCanOpenWindowsAutomatically = true
        // Встроенный плеер ролика по ссылке (taskfiles.js) живёт в чужом iframe и стартует сам (autoplay=1); при значении по умолчанию (true)
        // WebView на новых версиях Android блокирует такой запуск, и в карточке остаётся одна обложка. Видео из файлов задач это не меняет.
        settings.mediaPlaybackRequiresUserGesture = false

        webView.addJavascriptInterface(NativeBridge(this), "LifeTrackerNative")
        // Скачивание http/https из главного WebView — тем же обработчиком, что на вкладках-сайтах (ТЗ скачивания, 6.4). blob: и data: страница
        // приложения сохраняет сама (native-shell.js → FileSaver), сюда они не доходят; чужие адреса остаются без действия, как и раньше.
        webView.setDownloadListener { url, ua, cd, mime, _ ->
            try { DownloadLauncher.handle(this, url, ua, cd, mime, webView.url, "") } catch (e: Exception) { }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                return if (request == null) null else server.intercept(request.url, request.requestHeaders)
            }

            // Android 7.0+ вызывает вариант с WebResourceRequest, Android 5.0-6.0 — только вариант со строкой.
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean =
                handleUrlLoading(request?.url)

            @Suppress("OVERRIDE_DEPRECATION", "DEPRECATION")
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean =
                handleUrlLoading(if (url == null) null else Uri.parse(url))

            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                pageTrusted = url != null && server.isAppUrl(Uri.parse(url))
                mainPageLoaded = false
                AppVideo.end() // плеера прежней страницы больше нет: карточка видео из заметок и задач на острове уходит
                // Страница загружается заново: её состояние клавиатуры сброшено (высота 0, режим «поверх» выключен).
                handler.removeCallbacks(keyboardPush)
                pendingKeyboardCssPx = 0
                sentKeyboardCssPx = 0
                if (keyboardOverlay) {
                    keyboardOverlay = false
                    ViewCompat.requestApplyInsets(root)
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                mainPageLoaded = true
                drawWaiter?.let { drawWaiter = null; it() } // вкладки Claude ждали, пока страница загрузится ([whenPageDrawn])
                if (pageTrusted && !trialWatchdogStarted && url != null && url.startsWith(WebAssetServer.START_URL)) {
                    trialWatchdogStarted = true
                    if (webUpdater.hasTrial()) handler.postDelayed(trialWatchdog, TRIAL_TIMEOUT_MS)
                }
            }

            override fun onRenderProcessGone(view: WebView?, detail: RenderProcessGoneDetail?): Boolean {
                // Процесс рендера WebView упал или убит системой: пересоздаём Activity вместо вылета приложения.
                runOnUiThread { recreate() }
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                view: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                params: FileChooserParams?
            ): Boolean = handleFileChooser(callback, params)

            override fun onPermissionRequest(request: PermissionRequest?) {
                if (request == null) return
                val wantsCamera = request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)
                val wantsMic = request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                if (server.isAppUrl(request.origin) && wantsMic && !wantsCamera) {
                    // только микрофон (голосовая запись): отдаём, если разрешение уже есть, иначе спрашиваем у пользователя
                    val micGranted = ContextCompat.checkSelfPermission(
                        this@MainActivity, Manifest.permission.RECORD_AUDIO
                    ) == PackageManager.PERMISSION_GRANTED
                    if (micGranted) {
                        request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                    } else {
                        pendingAudioPermission?.deny()
                        pendingAudioPermission = request
                        audioPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                    }
                    return
                }
                if (!server.isAppUrl(request.origin) || !wantsCamera) {
                    request.deny()
                    return
                }
                val granted = ContextCompat.checkSelfPermission(
                    this@MainActivity, Manifest.permission.CAMERA
                ) == PackageManager.PERMISSION_GRANTED
                if (granted) {
                    request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                } else {
                    pendingPermission?.deny()
                    pendingPermission = request
                    cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                }
            }

            override fun onPermissionRequestCanceled(request: PermissionRequest?) {
                if (request != null && request == pendingPermission) pendingPermission = null
                if (request != null && request == pendingAudioPermission) pendingAudioPermission = null
            }

            // Кнопка «на весь экран» у видео в карточке задачи (taskfiles.js, requestFullscreen на плеере): без этих двух методов WebView её
            // нажатие молча игнорирует. Показ, поворот экрана и возврат — те же, что у видео вкладок-сайтов (showSiteFullscreen / hideSiteFullscreen).
            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                if (view == null) {
                    callback?.onCustomViewHidden()
                    return
                }
                if (callback == null) return
                showSiteFullscreen(view, callback)
            }

            override fun onHideCustomView() {
                hideSiteFullscreen()
            }
        }
    }

    /** Выбор файла для <input type="file"> — общий для главного WebView и вкладки Claude. */
    fun handleFileChooser(callback: ValueCallback<Array<Uri>>?, params: WebChromeClient.FileChooserParams?): Boolean {
        if (callback == null || params == null) return false
        fileCallback?.onReceiveValue(null)
        fileCallback = callback
        return try {
            fileChooserLauncher.launch(buildFileChooserIntent(params))
            true
        } catch (e: ActivityNotFoundException) {
            fileCallback = null
            callback.onReceiveValue(null)
            false
        }
    }

    /** Открыть ссылку во внешнем приложении (для вкладки Claude: чужие адреса не грузятся в её WebView). */
    fun openExternalLink(uri: Uri) = openExternal(uri)

    /** true: переход перехвачен (внешняя ссылка ушла во вкладку «Ссылки» или в другое приложение); false: страницу приложения грузит сам WebView. */
    private fun handleUrlLoading(uri: Uri?): Boolean {
        if (uri == null) return true
        if (server.isAppUrl(uri)) return false
        openLink(uri)
        return true
    }

    /**
     * Ссылка из приложения (заметка, задача, переписка с Claude…): адрес http/https открывается во вкладке «Ссылки» ряда «Интернет» — страница
     * ложится поверх истории вкладки, «назад» возвращает на прежнюю (UserTabs.open); поделиться ссылкой во внешнее приложение можно с самой вкладки.
     * Во внешнем приложении по-прежнему открываются: ссылки на стихи и главы (адреса для JW Library, [isJwLibraryLink]), все прочие схемы (jwlibrary, mailto, tel, intent…),
     * а также любая ссылка, которую страница не взяла (страница ещё не загружена, старая веб-часть без вкладки «Ссылки»).
     */
    fun openLink(uri: Uri) {
        if (VideoLinks.open(this, uri)) return // ссылка на видео и пользователь выбрал для таких ссылок своё приложение (вкладка «Система»)
        val scheme = uri.scheme?.lowercase()
        if ((scheme != "http" && scheme != "https") || uri.host.isNullOrEmpty() || isJwLibraryLink(uri) || !pageTrusted) {
            openExternal(uri)
            return
        }
        runOnUiThread {
            try {
                webView.evaluateJavascript("(window.__ltOpenLink?window.__ltOpenLink(" + JSONObject.quote(uri.toString()) + "):false)") { r ->
                    if (r != "true") openExternal(uri)
                }
            } catch (e: Exception) {
                openExternal(uri)
            }
        }
    }

    /** Адрес для приложения JW Library (https://www.jw.org/finder?…): так приложение формирует ссылки на стихи и главы — они открываются в самом JW Library. */
    private fun isJwLibraryLink(uri: Uri): Boolean {
        val h = uri.host?.lowercase() ?: return false
        return (h == "www.jw.org" || h == "jw.org") && uri.path?.trimEnd('/') == "/finder"
    }

    /** Внешние ссылки и диплинки (JW Library, YouTube, почта и т.п.) открываются во внешнем приложении. */
    private fun openExternal(uri: Uri) {
        val scheme = uri.scheme?.lowercase() ?: return
        try {
            val intent = if (scheme == "intent") {
                Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME).apply {
                    addCategory(Intent.CATEGORY_BROWSABLE)
                    component = null
                    selector = null
                }
            } else if (scheme in setOf("http", "https", "jwlibrary", "mailto", "tel", "market", "geo")) {
                Intent(Intent.ACTION_VIEW, uri)
            } else {
                return
            }
            startActivity(intent)
        } catch (e: Exception) {
            // Нет приложения для ссылки или ссылка некорректна: ничего не делаем.
        }
    }
}
