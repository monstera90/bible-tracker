package com.app.lifetracker
// Версия: 2.0 (12.12) — [ClaudeWindow.whenPageDrawn]: окно сообщает вкладке, когда главная страница приложения нарисована после возврата (ClaudeTab 5.0: WebView агента возвращается из окна-насеста только тогда — не мелькает при разворачивании). Откат: ClaudeRuntime.kt 1.0.
// Версия: 1.0 (01.12) — ТЗ «Привет по расписанию без открытого приложения» (TASK_HEADLESS_AGENTS.md, разделы 3.1–3.2): страницы Claude (WebView агентов) принадлежат ПРОЦЕССУ, а не окну приложения. Здесь живёт единственный [ClaudeTabs] процесса; окно ([MainActivity]) при открытии «усыновляет» вкладки ([adopt]), при уничтожении «отпускает» ([release]) — WebView остаются жить в окне-насесте (ClaudeTab.perchOn), пока вкладку не закроют насовсем или не умрёт процесс. Без окна вкладки создаются по требованию службы / будильника / очереди ([get]).
// Почему так (а не «хозяин»-интерфейс на каждую вкладку): у вкладки два вида хозяев — процесс (контекст приложения, потоки, assets, окно-насест: нужны ВСЕГДА) и окно (показ, клавиатура, меню выделения, хоткеи, выбор файла, ссылки: нужны только пока окно есть). Первое — объект [ClaudeRuntime], второе — необязательный интерфейс [ClaudeWindow] (его реализует MainActivity через небольшой переходник); безоконная «реализация» — это просто `window == null`: все оконные возможности тогда пустые безопасные заглушки (не падают). Откат: ClaudeTabs.kt / ClaudeTab.kt / MainActivity.kt / AutoCommit.kt / PageDownloads.kt / AgentHelloSchedule.kt / AgentKeepAlive.kt / QrWidgetProvider.kt прежних версий, удалить этот файл и PerchSpot.kt.
// Проверка при ПОГАШЕННОМ экране (ТЗ 3.4, «неизвестное»): на телефоне не проверялась (в песочнице агента телефона нет). Предположение: при выключенном экране система не посылает кадры (vsync), и окно-насест может их не получать. Поэтому в ClaudeTab есть страховка, которая включается ТОЛЬКО если безоконная отправка «Привета» застряла при погашенном экране: тогда экран на время отправки (не дольше минуты, до конца задачи) включается приглушённо; если отправка идёт без неё — экран не включается. Итог проверки на телефоне — в отчёте пользователя; признак срабатывания страховки — запись в «Последний результат».

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.ContextThemeWrapper
import android.webkit.CookieManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.FrameLayout

/**
 * Окно приложения, как его видят вкладки Claude. Все возможности необязательны для вкладки: без окна ([ClaudeRuntime.window] == null) вкладка их просто не использует.
 * Реализация — переходник в MainActivity (прежние методы активности остаются как были).
 */
interface ClaudeWindow {
    /** Activity окна: нужна только для системных окон (исключение из экономии батареи). */
    val activity: Activity
    /** FrameLayout вокруг главного WebView: сюда вкладки кладут свои WebView, когда приложение на экране. */
    val webHost: FrameLayout
    /** Круговое меню выделения текста окна; вкладка подписывает на него свой WebView. */
    val siteSelectionMenu: SiteSelectionMenu
    fun setSiteKeyboardOverlay(enabled: Boolean)
    /** Зовёт [done] в потоке интерфейса, когда главная страница приложения нарисована (не позже чем через пару секунд — в любом случае). */
    fun whenPageDrawn(done: () -> Unit)
    fun forwardHotkey(combo: String)
    fun handleFileChooser(callback: ValueCallback<Array<Uri>>?, params: WebChromeClient.FileChooserParams?): Boolean
    fun openLink(uri: Uri)
    /** Скачивание файла со страницы Claude (не fix.zip): та же логика, что и раньше ([DownloadLauncher.handlePage]). true — адрес принят. */
    fun downloadPageFile(
        view: WebView, url: String?, userAgent: String?, contentDisposition: String?, mimeType: String?,
        referer: String?, originTab: String, cookies: CookieManager?
    ): Boolean
}

object ClaudeRuntime {
    private val lock = Any()
    @Volatile private var appCtx: Context? = null
    @Volatile private var themedCtx: Context? = null
    @Volatile private var tabsInst: ClaudeTabs? = null
    @Volatile private var win: ClaudeWindow? = null
    private val main by lazy { Handler(Looper.getMainLooper()) }

    /** Окно приложения, если оно сейчас есть; null — вкладки живут без окна. */
    val window: ClaudeWindow? get() = win

    /** Вкладки Claude процесса, если они уже созданы (ничего не создаёт). */
    fun peek(): ClaudeTabs? = tabsInst

    /**
     * Вкладки Claude процесса; при первом обращении создаются (дёшево: WebView при этом не создаются — их создаёт вкладка, когда есть что отправлять).
     * Можно звать из любого потока и без окна.
     */
    fun get(ctx: Context): ClaudeTabs {
        tabsInst?.let { return it }
        synchronized(lock) {
            tabsInst?.let { return it }
            val app = ctx.applicationContext
            appCtx = app
            val t = ClaudeTabs(app)
            tabsInst = t
            return t
        }
    }

    /** Контекст приложения; null — вкладки ещё не создавались. */
    fun appContext(): Context? = appCtx

    /**
     * Контекст для WebView вкладок: контекст приложения, обёрнутый темой приложения (без Activity WebView иначе может получить чужие стили и диалоги).
     * Один на процесс.
     */
    fun viewContext(): Context {
        themedCtx?.let { return it }
        synchronized(lock) {
            themedCtx?.let { return it }
            val app = appCtx ?: throw IllegalStateException("ClaudeRuntime: вкладки ещё не созданы")
            val c: Context = ContextThemeWrapper(app, R.style.Theme_LifeTracker)
            themedCtx = c
            return c
        }
    }

    /** Выполнить в потоке интерфейса: уже в нём — сразу, иначе через Handler (как Activity.runOnUiThread, но без Activity). */
    fun ui(block: () -> Unit) {
        if (Looper.myLooper() == Looper.getMainLooper()) block() else main.post { block() }
    }

    /** MainActivity.buildLayout: окно открыто и берёт вкладки себе. Существующие вкладки (в том числе созданные безоконно) возвращаются из окна-насеста, когда приложение на экране. */
    fun adopt(w: ClaudeWindow): ClaudeTabs {
        val t = get(w.activity.applicationContext)
        win = w
        t.onWindowAdopted()
        return t
    }

    /** MainActivity.onDestroy: окно закрыто. Вкладки НЕ уничтожаются — их WebView уходят из окна приложения в окно-насест (или отцепляются, если нет разрешения). */
    fun release(w: ClaudeWindow) {
        if (win !== w) return // уже открылось новое окно (пересоздание Activity): его вкладки не трогаем
        win = null
        tabsInst?.onWindowReleased()
    }

    /** Разрешение «Поверх других приложений»: без него безоконный режим невозможен (окно-насест — системное окно). */
    fun canPerch(ctx: Context): Boolean = try {
        Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(ctx.applicationContext)
    } catch (e: Exception) { false }

    /** На рабочем столе есть виджет «Стопка QR-карточек» (опора после перезагрузки, если приложению запрещён автозапуск). */
    fun hasWidget(ctx: Context): Boolean = try {
        val app = ctx.applicationContext
        AppWidgetManager.getInstance(app).getAppWidgetIds(ComponentName(app, QrWidgetProvider::class.java)).isNotEmpty()
    } catch (e: Exception) { false }
}
