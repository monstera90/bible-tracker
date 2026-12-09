package com.app.lifetracker
// Версия: 2.2 (09.12) — системный остров есть только на HyperOS (Xiaomi, фокусные уведомления) и на Android 16+ («живые обновления»): на остальных телефонах [systemEnabled] всегда false, а [setSystemEnabled] ничего не меняет — галочка на вкладке «Система» там снята и недоступна ([systemSupported]). Откат: IslandSettings.kt 2.1.
// Версия: 2.1 (21.11) — в описании добавлены загрузки файлов (DownloadService; ТЗ TZ_downloads.md, этап 1).
// Версия: 2.0 (10.11)

import android.content.Context

/**
 * Настройка «Использовать системный плавающий остров» (вкладка «Система», мост ≥27: `islandGet` / `islandSetSystem`).
 * Включена по умолчанию (только там, где системный остров есть — HyperOS и Android 16+; на остальных телефонах выключена и не меняется, [systemSupported]): острова таймера карточки, помодоро, секундомера, музыки, видео сайтов и тренировки отдаются системе
 * (остров Xiaomi / «живое обновление» Android 16 — [XiaomiIsland.available]). Выключена: уведомления остаются обычными, а
 * таймеры карточек, помодоро, секундомер, музыку, видео сайтов и загрузки файлов показывает плашка [InAppIsland] (до трёх занятий сразу), которая в этом режиме висит и при свёрнутом
 * приложении (окно поверх других приложений). Хранится на устройстве, в облако и экспорт не входит.
 *
 * Режим видео сайтов (`floatVideo`): false — воспроизведение в фоне (остров/уведомление), true — в фоне с плавающим окном
 * ([FloatingVideo]). Переключается кнопкой на раскрытой карточке видео в [InAppIsland]; одно значение на приложение, для всех видео.
 */
object IslandSettings {

    private const val PREFS = "island"
    private const val KEY_SYSTEM = "systemIsland"
    private const val KEY_FLOAT_VIDEO = "videoFloat"

    @Volatile
    private var cached: Boolean? = null

    @Volatile
    private var cachedFloat: Boolean? = null

    /** Первый Android с «живыми обновлениями» (Android 16, API 36). */
    const val LIVE_UPDATES_SDK = 36

    /** Чистое правило, без Android: остров HyperOS (Xiaomi + фокусные уведомления) или «живые обновления» Android 16+. */
    fun supportedFor(isXiaomi: Boolean, focusProtocol: Int, sdk: Int): Boolean =
        (isXiaomi && focusProtocol >= 2) || sdk >= LIVE_UPDATES_SDK

    @Volatile
    private var supportedCache: Boolean? = null

    /** Есть ли на этом телефоне системный остров. От настройки не зависит; на неподдерживаемом телефоне включить его нельзя. */
    fun systemSupported(ctx: Context): Boolean {
        supportedCache?.let { return it }
        val v = try {
            supportedFor(XiaomiIsland.isXiaomiDevice(), XiaomiIsland.protocolVersion(ctx.applicationContext), android.os.Build.VERSION.SDK_INT)
        } catch (e: Exception) {
            false
        }
        supportedCache = v
        return v
    }

    /** Отдавать ли острова системе: телефон поддерживает системный остров И галочка включена (на неподдерживаемом — всегда false). */
    fun systemEnabled(ctx: Context): Boolean {
        if (!systemSupported(ctx)) return false
        cached?.let { return it }
        val v = ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_SYSTEM, true)
        cached = v
        return v
    }

    fun setSystemEnabled(ctx: Context, on: Boolean) {
        if (!systemSupported(ctx)) return // на неподдерживаемом телефоне галочка заблокирована в «выключено»
        cached = on
        ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_SYSTEM, on).apply()
    }

    /** Видео сайтов уходит в плавающее окно (true) или играет только в фоне (false, по умолчанию). */
    fun floatVideo(ctx: Context): Boolean {
        cachedFloat?.let { return it }
        val v = ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_FLOAT_VIDEO, false)
        cachedFloat = v
        return v
    }

    fun setFloatVideo(ctx: Context, on: Boolean) {
        cachedFloat = on
        ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_FLOAT_VIDEO, on).apply()
    }
}
