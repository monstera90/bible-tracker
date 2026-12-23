package com.app.lifetracker
// Версия: 1.0 (23.12) — галочка «Временно отключить синхронизацию через интернет-соединение»: копия выбора страницы для оболочки,
// чтобы она не проверяла обновления сама (в том числе при запуске, до загрузки страницы). Ручная проверка не затрагивается.

import android.content.Context

object CloudOff {
    private fun prefs(ctx: Context) = ctx.applicationContext.getSharedPreferences("cloud_off", Context.MODE_PRIVATE)

    fun get(ctx: Context): Boolean = prefs(ctx).getBoolean("on", false)

    fun set(ctx: Context, on: Boolean) {
        prefs(ctx).edit().putBoolean("on", on).apply()
    }
}
