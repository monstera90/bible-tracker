package com.app.lifetracker
// Версия: 1.0 (04.12) — состояние интернета для отправки задач агентам: есть ли сейчас выход в сеть (Wi-Fi или мобильная), а не просто подключение.
// Нет интернета — задачи агентам не уходят (очередь [ClaudeQueue] держит их, «Привет» ждёт), с возвращением сети очередь и расписание «Привета» подхватываются сами.
// Откат: удалить файл и вызовы NetState из ClaudeQueue.kt / ClaudeTabs.kt / NativeBridge.kt, разрешение ACCESS_NETWORK_STATE можно оставить.

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Build

/** Правило без Android — проверяется JVM-тестами ([NetStateTest]). */
object NetLogic {
    /** Сеть годится для отправки: у неё есть выход в интернет и система его подтвердила (Wi-Fi без интернета и «вход через браузер» не годятся). */
    fun usable(hasInternet: Boolean, validated: Boolean): Boolean = hasInternet && validated
}

object NetState {
    @Volatile private var appCtx: Context? = null
    @Volatile private var cb: ConnectivityManager.NetworkCallback? = null
    @Volatile private var lastOnline = true

    /** Подписаться на смену сети (один раз): когда интернет вернулся — очередь задач и «Привет» по расписанию проверяются сразу, а не по таймеру. */
    fun start(ctx: Context) {
        val c = ctx.applicationContext
        appCtx = c
        if (cb != null) return
        synchronized(this) {
            if (cb != null) return
            try {
                val cm = c.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
                lastOnline = online()
                val callback = object : ConnectivityManager.NetworkCallback() {
                    override fun onAvailable(network: Network) { changed() }
                    override fun onLost(network: Network) { changed() }
                    override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) { changed() }
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) cm.registerDefaultNetworkCallback(callback)
                else cm.registerNetworkCallback(
                    android.net.NetworkRequest.Builder().addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build(), callback
                )
                cb = callback
            } catch (e: Exception) {
                // без колбэка очередь всё равно проверяет связь на каждом своём шаге (раз в 1,5 с), расписание «Привета» — на каждом проходе
            }
        }
    }

    private fun changed() {
        val now = online()
        val was = lastOnline
        lastOnline = now
        if (now && !was) {
            try { ClaudeQueue.netChanged() } catch (e: Exception) { }
            try { AgentHelloSchedule.tick() } catch (e: Exception) { }
        }
    }

    /**
     * Есть ли сейчас интернет. Спрашивает систему каждый раз (дёшево), поэтому верно и без [start]. Нет данных о сети — считаем, что есть:
     * лучше попытаться отправить, чем навсегда держать задачу из-за сбоя самой проверки.
     */
    fun online(ctx: Context? = null): Boolean = try {
        val c = ctx?.applicationContext ?: appCtx
        if (c == null) true else {
            val cm = c.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val net = cm.activeNetwork
            val caps = if (net == null) null else cm.getNetworkCapabilities(net)
            if (caps == null) false else NetLogic.usable(
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET),
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
            )
        }
    } catch (e: Exception) {
        true
    }
}
