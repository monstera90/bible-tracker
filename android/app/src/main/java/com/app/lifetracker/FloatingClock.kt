package com.app.lifetracker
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

    fun enabled(ctx: Context): Boolean =
        ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_ON, false)

    fun setEnabled(ctx: Context, on: Boolean) {
        ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_ON, on).apply()
    }

    /** Номер выбранного стиля плашки, 0..9 (0 — «Классика»). */
    fun style(ctx: Context): Int =
        FloatingClockView.clampStyle(ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(KEY_STYLE, 0))

    /** Запоминает стиль; если окно с часами уже на экране — оно тут же перерисовывается в новом стиле. */
    fun setStyle(ctx: Context, style: Int) {
        val app = ctx.applicationContext
        app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt(KEY_STYLE, FloatingClockView.clampStyle(style)).apply()
        if (FloatingClockService.running) FloatingClockService.refresh(app)
    }

    fun canOverlay(ctx: Context): Boolean = try {
        Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(ctx.applicationContext)
    } catch (e: Exception) {
        false
    }

    /** JSON: {"on":…,"overlay":…,"running":…,"style":0..9,"names":["Классика",…]}; running — окно с часами сейчас на экране. */
    fun stateJson(ctx: Context): String = try {
        JSONObject()
            .put("on", enabled(ctx))
            .put("overlay", canOverlay(ctx))
            .put("running", FloatingClockService.running)
            .put("style", style(ctx))
            .put("names", JSONArray(FloatingClockView.NAMES.toList()))
            .toString()
    } catch (e: Exception) {
        "{}"
    }

    /** Из страницы: выбрать стиль плашки (0..9); возвращает состояние, как [stateJson]. */
    fun setStyleState(ctx: Context, style: Int): String {
        setStyle(ctx, style)
        return stateJson(ctx)
    }

    /**
     * Превью всех стилей для страницы настроек: JSON-массив из 10 строк `data:image/png;base64,…` — те же плашки, что рисует окно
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
