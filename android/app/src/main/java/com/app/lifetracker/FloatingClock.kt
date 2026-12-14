package com.app.lifetracker
// Версия: 2.1 (14.12) — `saveSizeQuiet`: размер из щипка на плашке ([FloatingClockService]) сохраняется без перезапуска службы на каждый шаг. Бегунок размера в настройках убран (мост `floatingClockSetSize` оставлен для совместимости). Откат: FloatingClock.kt 2.0.
// Версия: 2.0 (07.12)
// Версия: 1.2 (02.12) — «Зафиксировать плавающий таймер» (`locked` / `setLocked`, поле `locked` в `stateJson`): окно не принимает нажатия и не двигается, стоит в левом верхнем углу над системными часами; 11-й стиль «Остров» (диапазон стилей 0..10). Откат: FloatingClock.kt 1.1.
// Версия: 1.1 (01.12) — выбор из 10 стилей (`style` / `setStyle`, поле `style` и список `names` в `stateJson`), превью плашек картинками (`previewsJson`). Откат: FloatingClock.kt 1.0.
// Версия: 1.0 (30.11) — плавающие часы: настройка «Отображать плавающие часы» (вкладка «Дополнительные возможности», мост `floatingClockGet` / `floatingClockSet`), запуск и остановка службы [FloatingClockService].

import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
import android.text.format.DateFormat
import android.util.Base64
import org.json.JSONArray
import android.os.Build
import android.provider.Settings
import org.json.JSONObject

/**
 * Настройка «Отображать плавающие часы». Включена — служба [FloatingClockService] держит маленькую непрозрачную плашку
 * с часами, минутами и секундами поверх всех приложений и строки состояния. Для окна поверх других приложений нужно
 * разрешение «Поверх других приложений» (то же, что у плавающего острова): без него настройка запоминается, а часы
 * появляются, как только разрешение выдано и приложение открыто ([sync] зовёт MainActivity.onResume).
 * Хранится на устройстве, в облако и экспорт не входит.
 */
object FloatingClock {

    private const val PREFS = "floating_clock"
    private const val KEY_ON = "on"
    private const val KEY_STYLE = "style"
    private const val KEY_LOCKED = "locked"
    private const val KEY_SIZE = "size"

    fun enabled(ctx: Context): Boolean =
        ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_ON, false)

    fun setEnabled(ctx: Context, on: Boolean) {
        ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_ON, on).apply()
    }

    /** Номер выбранного стиля плашки, 0..10 (0 — «Классика», 10 — «Остров»). */
    fun style(ctx: Context): Int =
        FloatingClockView.clampStyle(ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(KEY_STYLE, 0))

    /** Запоминает стиль; если окно с часами уже на экране — оно тут же перерисовывается в новом стиле. */
    fun setStyle(ctx: Context, style: Int) {
        val app = ctx.applicationContext
        app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt(KEY_STYLE, FloatingClockView.clampStyle(style)).apply()
        if (FloatingClockService.running) FloatingClockService.refresh(app)
    }

    /**
     * Размер плавающих часов, % (меняется щипком двумя пальцами на самой плашке): 100 — наименьший (по умолчанию), высота окна равна высоте плавающего острова на этом экране;
     * дальше пропорционально, до [FloatingClockView.maxPercent] — пока плашка помещается по ширине экрана.
     */
    fun size(ctx: Context): Int {
        val raw = ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(KEY_SIZE, FloatingClockView.SIZE_MIN)
        return raw.coerceIn(FloatingClockView.SIZE_MIN, FloatingClockView.maxPercent(ctx.applicationContext, style(ctx)))
    }

    /** Запоминает размер; если окно уже на экране — оно тут же перерисовывается в новом размере. */
    fun setSize(ctx: Context, percent: Int) {
        val app = ctx.applicationContext
        val p = percent.coerceIn(FloatingClockView.SIZE_MIN, FloatingClockView.SIZE_CAP)
        app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt(KEY_SIZE, p).apply()
        if (FloatingClockService.running) FloatingClockService.refresh(app)
    }

    /** Запоминает размер, не трогая окно: его уже перестроил сам щипок на плашке (шаги идут десятки раз в секунду). */
    fun saveSizeQuiet(ctx: Context, percent: Int) {
        val p = percent.coerceIn(FloatingClockView.SIZE_MIN, FloatingClockView.SIZE_CAP)
        ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt(KEY_SIZE, p).apply()
    }

    /** Плавающий таймер зафиксирован: не принимает нажатия и стоит в левом верхнем углу над системными часами. */
    fun locked(ctx: Context): Boolean =
        ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_LOCKED, false)

    /** Запоминает фиксацию; если окно уже на экране — оно тут же переезжает в угол (или освобождается). */
    fun setLocked(ctx: Context, on: Boolean) {
        val app = ctx.applicationContext
        app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_LOCKED, on).apply()
        if (FloatingClockService.running) FloatingClockService.refresh(app)
    }

    fun canOverlay(ctx: Context): Boolean = try {
        Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(ctx.applicationContext)
    } catch (e: Exception) {
        false
    }

    /**
     * JSON: {"on":…,"overlay":…,"running":…,"style":0..10,"locked":…,"size":%,"sizeMin":100,"sizeMax":%,"names":["Классика",…]};
     * running — окно с часами сейчас на экране; sizeMax зависит от стиля и ширины экрана.
     */
    fun stateJson(ctx: Context): String = try {
        JSONObject()
            .put("on", enabled(ctx))
            .put("overlay", canOverlay(ctx))
            .put("running", FloatingClockService.running)
            .put("style", style(ctx))
            .put("locked", locked(ctx))
            .put("size", size(ctx))
            .put("sizeMin", FloatingClockView.SIZE_MIN)
            .put("sizeMax", FloatingClockView.maxPercent(ctx.applicationContext, style(ctx)))
            .put("names", JSONArray(FloatingClockView.NAMES.toList()))
            .toString()
    } catch (e: Exception) {
        "{}"
    }

    /** Из страницы: зафиксировать / освободить плавающий таймер; возвращает состояние, как [stateJson]. */
    fun setLockedState(ctx: Context, on: Boolean): String {
        setLocked(ctx, on)
        return stateJson(ctx)
    }

    /** Из страницы: размер плавающих часов, % (100 — наименьший); возвращает состояние, как [stateJson]. */
    fun setSizeState(ctx: Context, percent: Int): String {
        setSize(ctx, percent)
        return stateJson(ctx)
    }

    /** Из страницы: выбрать стиль плашки (0..10); возвращает состояние, как [stateJson]. */
    fun setStyleState(ctx: Context, style: Int): String {
        setStyle(ctx, style)
        return stateJson(ctx)
    }

    /**
     * Превью всех стилей для страницы настроек: JSON-массив из 11 строк `data:image/png;base64,…` — те же плашки, что рисует окно
     * (тема системы учитывается), на текущий момент. Размер картинки — в физических пикселях (страница делит на devicePixelRatio).
     */
    fun previewsJson(ctx: Context): String = try {
        val app = ctx.applicationContext
        val night = (app.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        val d = app.resources.displayMetrics.density
        val is24 = DateFormat.is24HourFormat(app)
        val now = System.currentTimeMillis()
        val arr = JSONArray()
        for (i in 0 until FloatingClockView.COUNT) {
            val bmp = FloatingClockView.renderBitmap(app, i, night, (28f * d).toInt(), now, is24)
            val out = java.io.ByteArrayOutputStream()
            bmp.compress(Bitmap.CompressFormat.PNG, 100, out)
            bmp.recycle()
            arr.put("data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP))
        }
        arr.toString()
    } catch (e: Exception) {
        "[]"
    }

    /** Из страницы: включить или выключить часы; возвращает состояние, как [stateJson]. */
    fun set(ctx: Context, on: Boolean): String {
        setEnabled(ctx, on)
        sync(ctx)
        return stateJson(ctx)
    }

    /**
     * Приводит службу в соответствие с настройкой: нужна и есть разрешение — запускает (если ещё не идёт), иначе останавливает.
     * Безвредно звать сколько угодно (вход в приложение, перезагрузка телефона).
     */
    fun sync(ctx: Context) {
        val app = ctx.applicationContext
        if (enabled(app) && canOverlay(app)) {
            if (!FloatingClockService.running) FloatingClockService.start(app)
        } else {
            FloatingClockService.stop(app)
        }
    }

    /** После перезагрузки телефона ([BootRestore]). */
    fun restore(ctx: Context) = sync(ctx)
}
