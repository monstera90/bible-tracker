package com.app.lifetracker
// Версия: 1.0 (30.11) — плавающие часы: настройка «Отображать плавающие часы» (вкладка «Дополнительные возможности», мост `floatingClockGet` / `floatingClockSet`), запуск и остановка службы [FloatingClockService].

import android.content.Context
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

    fun enabled(ctx: Context): Boolean =
        ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_ON, false)

    fun setEnabled(ctx: Context, on: Boolean) {
        ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_ON, on).apply()
    }

    fun canOverlay(ctx: Context): Boolean = try {
        Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(ctx.applicationContext)
    } catch (e: Exception) {
        false
    }

    /** JSON: {"on":true|false,"overlay":true|false,"running":true|false}; running — окно с часами сейчас на экране. */
    fun stateJson(ctx: Context): String = try {
        JSONObject()
            .put("on", enabled(ctx))
            .put("overlay", canOverlay(ctx))
            .put("running", FloatingClockService.running)
            .toString()
    } catch (e: Exception) {
        "{}"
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
