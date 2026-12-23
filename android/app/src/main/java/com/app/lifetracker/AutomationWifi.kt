package com.app.lifetracker
// Версия: 1.1 (23.12) — вкладка «Отложенные загрузки» (DeferredDownloads.kt): [now] и [lastName]; после сверки сети продвигаются очереди. Откат: AutomationWifi.kt 1.0.
// Версия: 1.0 (07.12) — события «Подключение к сети Wi-Fi» / «Отключение от сети Wi-Fi» вкладки «Автоматизация». Следит за Wi-Fi через ConnectivityManager (колбэк на транспорт Wi-Fi),
// узнаёт имя сети (WifiManager; для имени нужна геолокация — на Android 10+ из фона ещё и «Разрешить всегда», на Android до 13 включённая геолокация телефона) и зовёт
// [AutomationCustom.onTrigger] с именем: срабатывают карточки, у которых выбрана именно эта сеть. Имя последней сети хранится на телефоне, поэтому отключение знает,
// от какой сети отключились, даже когда система имени уже не отдаёт. Список сетей для выбора ([listJson]): текущая, ранее виденные приложением, сохранённые (если система отдаёт)
// и найденные поиском. Работает, пока жив процесс приложения (запуск, перезагрузка — [BootRestore]). Откат: удалить файл и вызовы из AutomationCustom.kt / NativeBridge.kt / MainActivity.kt / BootRestore.kt.

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.location.LocationManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject

object AutomationWifi {
    private const val PREFS = "automation_wifi"
    private const val KEY_LAST = "last"
    private const val KEY_SEEN = "seen"
    private const val MAX_SEEN = 40

    /** Имя сети появляется у системы не сразу после подключения: проверяем сразу и ещё дважды. */
    private val CHECK_DELAYS_MS = longArrayOf(0L, 1500L, 4000L)

    @Volatile private var started = false
    private val handler = Handler(Looper.getMainLooper())
    private val checks: List<Runnable> = CHECK_DELAYS_MS.map { Runnable { appCtx?.let { c -> evaluate(c); DeferredDownloads.pump(c) } } }
    @Volatile private var appCtx: Context? = null

    // ---------- чистая логика (без Android — проверяется JVM-тестами) ----------

    /** Имя сети из системной строки: без кавычек; «<unknown ssid>» (нет разрешения или геолокация выключена) — пусто. */
    fun cleanSsid(raw: String?): String {
        var t = (raw ?: "").trim()
        if (t.length >= 2 && t.startsWith("\"") && t.endsWith("\"")) t = t.substring(1, t.length - 1).trim()
        if (t.equals("<unknown ssid>", ignoreCase = true) || t == "0x") return ""
        return t.take(AutomationCustom.MAX_SSID)
    }

    // ---------- состояние разрешений ----------

    private fun granted(c: Context, perm: String): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.M || c.checkSelfPermission(perm) == PackageManager.PERMISSION_GRANTED

    /** «none» — геолокации нет (имя сети не узнать); «fg» — только при открытом приложении; «all» — хватает и в фоне. */
    fun permState(c: Context): String {
        val fine = granted(c, Manifest.permission.ACCESS_FINE_LOCATION)
        if (!fine) return "none"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && !granted(c, Manifest.permission.ACCESS_BACKGROUND_LOCATION)) return "fg"
        return "all"
    }

    private fun locationOn(c: Context): Boolean = try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) (c.getSystemService(Context.LOCATION_SERVICE) as LocationManager).isLocationEnabled else true
    } catch (e: Exception) { true }

    // ---------- чтение сети ----------

    private fun prefs(c: Context) = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** Есть ли сейчас подключение по Wi-Fi. */
    @Suppress("DEPRECATION")
    private fun wifiConnected(c: Context): Boolean = try {
        val cm = c.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        var found = false
        for (n in cm.allNetworks) {
            val caps = cm.getNetworkCapabilities(n) ?: continue
            if (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) { found = true; break }
        }
        found
    } catch (e: Exception) { false }

    /** Имя текущей сети; пусто — нет Wi-Fi или система имени не отдаёт. */
    @Suppress("DEPRECATION")
    private fun currentSsid(c: Context): String = try {
        if (!granted(c, Manifest.permission.ACCESS_FINE_LOCATION)) ""
        else cleanSsid((c.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager).connectionInfo?.ssid)
    } catch (e: Exception) { "" }

    private fun rememberSeen(c: Context, ssid: String) {
        try {
            val p = prefs(c)
            val arr = try { JSONArray(p.getString(KEY_SEEN, "[]")) } catch (e: Exception) { JSONArray() }
            val list = ArrayList<String>()
            list.add(ssid)
            for (i in 0 until arr.length()) { val s = arr.optString(i, ""); if (s.isNotEmpty() && s != ssid) list.add(s) }
            val out = JSONArray()
            for (s in list.take(MAX_SEEN)) out.put(s)
            p.edit().putString(KEY_SEEN, out.toString()).apply()
        } catch (e: Exception) { }
    }

    private fun seen(c: Context): List<String> = try {
        val arr = JSONArray(prefs(c).getString(KEY_SEEN, "[]"))
        (0 until arr.length()).map { arr.optString(it, "") }.filter { it.isNotEmpty() }
    } catch (e: Exception) { emptyList() }

    /** Сейчас: есть ли Wi-Fi и имя сети (пусто — нет сети или система имени не отдаёт). */
    fun now(c: Context): Pair<Boolean, String> {
        val on = wifiConnected(c)
        return Pair(on, if (on) currentSsid(c) else "")
    }

    /** Имя последней сети, которое удалось узнать. */
    fun lastName(c: Context): String = prefs(c).getString(KEY_LAST, "") ?: ""

    // ---------- слежение ----------

    /** Подписаться на смену Wi-Fi (один раз) и сразу сверить состояние. Можно звать сколько угодно раз. */
    fun start(ctx: Context) {
        val c = ctx.applicationContext
        appCtx = c
        if (!started) {
            synchronized(this) {
                if (!started) {
                    try {
                        val cm = c.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
                        val req = NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI).build()
                        cm.registerNetworkCallback(req, object : ConnectivityManager.NetworkCallback() {
                            override fun onAvailable(network: Network) { changed() }
                            override fun onLost(network: Network) { changed() }
                            override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) { changed() }
                        })
                        started = true
                    } catch (e: Exception) {
                        // без колбэка события Wi-Fi не придут; остальная автоматизация работает как прежде
                    }
                }
            }
        }
        changed()
    }

    private fun changed() {
        for (r in checks) handler.removeCallbacks(r)
        for (i in checks.indices) handler.postDelayed(checks[i], CHECK_DELAYS_MS[i])
    }

    /** Сверить сеть с запомненной и сообщить о подключении / отключении. */
    private fun evaluate(c: Context) {
        try {
            val last = prefs(c).getString(KEY_LAST, "") ?: ""
            if (!wifiConnected(c)) {
                if (last.isNotEmpty()) {
                    prefs(c).edit().putString(KEY_LAST, "").apply()
                    AutomationCustom.onTrigger(c, AutomationCustom.TRIGGER_WIFI_DISCONNECT, last)
                }
                return
            }
            val now = currentSsid(c)
            if (now.isEmpty() || now == last) return // имя ещё не известно (повторим) или сеть та же
            prefs(c).edit().putString(KEY_LAST, now).apply()
            rememberSeen(c, now)
            if (last.isNotEmpty()) AutomationCustom.onTrigger(c, AutomationCustom.TRIGGER_WIFI_DISCONNECT, last) // переход из одной сети в другую
            AutomationCustom.onTrigger(c, AutomationCustom.TRIGGER_WIFI_CONNECT, now)
        } catch (e: Exception) { }
    }

    // ---------- список сетей для страницы ----------

    /**
     * JSON для страницы: `{perm: "none"|"fg"|"all", locOn, connected, current, ssids: [..]}`. Сети: текущая, виденные ранее, сохранённые в телефоне
     * (современный Android их приложениям не отдаёт) и найденные последним поиском. Заодно просит систему обновить поиск (нажать «Обновить» ещё раз).
     */
    @Suppress("DEPRECATION")
    fun listJson(c: Context): String {
        val app = c.applicationContext
        val names = LinkedHashSet<String>()
        val connected = wifiConnected(app)
        val cur = if (connected) currentSsid(app) else ""
        if (cur.isNotEmpty()) names.add(cur)
        for (s in seen(app)) names.add(s)
        if (granted(app, Manifest.permission.ACCESS_FINE_LOCATION)) {
            try {
                val wm = app.getSystemService(Context.WIFI_SERVICE) as WifiManager
                try { for (n in wm.configuredNetworks ?: emptyList()) { val s = cleanSsid(n.SSID); if (s.isNotEmpty()) names.add(s) } } catch (e: Exception) { }
                try { for (r in wm.scanResults ?: emptyList()) { val s = cleanSsid(r.SSID); if (s.isNotEmpty()) names.add(s) } } catch (e: Exception) { }
                try { wm.startScan() } catch (e: Exception) { }
            } catch (e: Exception) { }
        }
        val arr = JSONArray()
        for (s in names.take(80)) arr.put(s)
        return JSONObject().put("perm", permState(app)).put("locOn", locationOn(app)).put("connected", connected).put("current", cur).put("ssids", arr).toString()
    }
}
