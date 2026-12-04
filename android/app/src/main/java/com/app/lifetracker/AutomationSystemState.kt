package com.app.lifetracker
// Версия: 1.2 (04.12) — переключатель мобильных данных в шторке подписан не «Мобильные данные», а названием оператора и «Сигнал телефонной сети» («lifecell,Сигнал телефонной сети: два деления.») и не опознавался: добавлено «сигнал телефонной сети». Откат: AutomationSystemState.kt 1.1.
// Версия: 1.1 (04.12) — (1) плитка «Экономия» не опознавалась (в подписи нет слов «энергосбережение»): добавлены «экономия» / «економія»; (2) «Без звука» и «Вибрация» — отдельные плитки: раньше «без звука» считалось включённым и при вибрации. Теперь «без звука» — звонок в беззвучном режиме, «вибрация» — в режиме вибрации; (3) точка доступа: если когда-либо был замечен включённый интерфейс раздачи (на этом телефоне ap0), его отсутствие потом считается «выключена» — иначе «выключена» нельзя было отличить от «система не отвечает». Откат: AutomationSystemState.kt 1.0.
// Версия: 1.0 (04.12) — состояние значков шторки (Wi-Fi, точка доступа, Bluetooth, мобильные данные, геолокация, режим полёта, энергосбережение, «не беспокоить», без звука, NFC, автояркость, режим чтения, тёмный режим) берётся у САМОЙ СИСТЕМЫ, а не по цвету значка на снимке экрана: цвет зависит от обоев, темы и прозрачности, системное состояние — нет. [kindOf] определяет, какой это значок, по его подписи («Bluetooth», «Режим полета», «Точка доступа» — русский, украинский, английский); [read] возвращает 1 — включён, 0 — выключен, -1 — система этого не сообщает (тогда служба работает по-старому: по значку, потом по цвету). Откат: удалить файл и вызовы из AutomationAccessibilityService.kt 5.2.

import android.app.NotificationManager
import android.bluetooth.BluetoothAdapter
import android.content.Context
import android.content.res.Configuration
import android.content.res.Resources
import android.location.LocationManager
import android.net.wifi.WifiManager
import android.nfc.NfcAdapter
import android.os.Build
import android.os.PowerManager
import android.media.AudioManager
import android.provider.Settings
import java.net.Inet4Address
import java.net.NetworkInterface

object AutomationSystemState {
    const val WIFI = "wifi"
    const val HOTSPOT = "hotspot"
    const val BLUETOOTH = "bluetooth"
    const val DATA = "data"
    const val LOCATION = "location"
    const val AIRPLANE = "airplane"
    const val SAVER = "saver"
    const val DND = "dnd"
    const val SILENT = "silent"
    const val VIBRATE = "vibrate"
    const val NFC = "nfc"
    const val AUTOBRIGHT = "autobright"
    const val READING = "reading"
    const val DARK = "dark"

    private class Def(val kind: String, val title: String, val words: List<String>)

    /** Порядок важен: «Точка доступа Wi-Fi» должна стать точкой доступа, а не Wi-Fi; «автояркость» — раньше любых общих слов. */
    private val defs = listOf(
        Def(HOTSPOT, "точка доступа", listOf("точка доступа", "точка доступу", "hotspot", "тетеринг", "tethering", "раздача")),
        Def(AIRPLANE, "режим полёта", listOf("режим полет", "режим полёт", "режим польот", "режим у літаку", "airplane", "flight mode", "авиарежим", "авіарежим")),
        Def(AUTOBRIGHT, "автояркость", listOf("автояркость", "автояскравість", "автоматическая яркость", "автоматична яскравість", "auto brightness", "auto-brightness", "adaptive brightness")),
        Def(READING, "режим чтения", listOf("режим чтения", "режим читання", "reading mode", "reader mode", "paper mode")),
        Def(DARK, "тёмный режим", listOf("тёмный режим", "темный режим", "тёмная тема", "темная тема", "темний режим", "темна тема", "dark mode", "dark theme")),
        Def(DND, "не беспокоить", listOf("не беспокоить", "не турбувати", "do not disturb", "dnd")),
        Def(SAVER, "энергосбережение", listOf("энергосбер", "енергозбер", "экономия", "економія", "экономия заряда", "экономия энергии", "экономия батареи", "економія заряду", "battery saver", "power saving", "power saver")),
        Def(DATA, "мобильные данные", listOf("мобильные данные", "мобильный интернет", "сигнал телефонной сети", "передача данных", "мобільні дані", "мобільний інтернет", "передача даних", "mobile data", "cellular data")),
        Def(LOCATION, "геолокация", listOf("службы местоположения", "местоположен", "геолокац", "геопозиц", "розташуван", "location")),
        Def(NFC, "NFC", listOf("nfc")),
        Def(BLUETOOTH, "Bluetooth", listOf("bluetooth", "блютуз", "блутус")),
        Def(WIFI, "Wi-Fi", listOf("wi-fi", "wifi", "вай-фай", "вайфай")),
        Def(VIBRATE, "вибрация", listOf("вибрация", "вібрація", "vibrat")),
        Def(SILENT, "без звука", listOf("без звука", "без звуку", "беззвуч", "silent", "mute", "звук", "sound", "ringer"))
    )

    fun title(kind: String): String = defs.firstOrNull { it.kind == kind }?.title ?: kind

    /** Какой это значок — по его подписям (описание, текст, подписи внутри значка). null — не опознан. */
    fun kindOf(labels: List<String>): String? {
        val low = labels.map { it.trim().lowercase() }.filter { it.isNotEmpty() }
        if (low.isEmpty()) return null
        for (d in defs) {
            for (l in low) {
                if (d.words.any { l.contains(it) }) return d.kind
            }
        }
        return null
    }

    /** Значки, у которых включение и выключение — не одно нажатие (три положения) или долгое (секунды): повторное нажатие после неудачи не делается. */
    fun slow(kind: String): Boolean = kind == HOTSPOT || kind == DATA || kind == SILENT || kind == VIBRATE

    /** Сколько ждать, пока состояние сменится после нажатия, мс. */
    fun waitMs(kind: String): Long = if (kind == HOTSPOT || kind == DATA) 8000L else 3000L

    /** 1 — включён, 0 — выключен, -1 — система не сообщает. */
    fun read(c: Context, kind: String): Int {
        val app = c.applicationContext
        return try {
            when (kind) {
                WIFI -> wifi(app)
                HOTSPOT -> hotspot(app)
                BLUETOOTH -> bluetooth(app)
                DATA -> data(app)
                LOCATION -> location(app)
                AIRPLANE -> bool(Settings.Global.getInt(app.contentResolver, Settings.Global.AIRPLANE_MODE_ON, -1))
                SAVER -> saver(app)
                DND -> dnd(app)
                SILENT -> if (AudioMode.get(app) == AudioManager.RINGER_MODE_SILENT) 1 else 0
                VIBRATE -> if (AudioMode.get(app) == AudioManager.RINGER_MODE_VIBRATE) 1 else 0
                NFC -> nfc(app)
                AUTOBRIGHT -> bool(Settings.System.getInt(app.contentResolver, Settings.System.SCREEN_BRIGHTNESS_MODE, -1))
                READING -> bool(Settings.System.getInt(app.contentResolver, "screen_paper_mode_enabled", -1))
                DARK -> if ((Resources.getSystem().configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES) 1 else 0
                else -> -1
            }
        } catch (e: Throwable) {
            -1
        }
    }

    /** Все значения сразу — для «Что видит служба»: можно сверить с тем, что на самом деле включено. */
    fun describeAll(c: Context): String {
        val sb = StringBuilder()
        for (d in defs) {
            if (sb.isNotEmpty()) sb.append(", ")
            val r = read(c, d.kind)
            sb.append(d.title).append(" ").append(if (r == 1) "вкл" else if (r == 0) "выкл" else "?")
        }
        sb.append(". Сетевые интерфейсы: ").append(interfaces())
        return sb.toString()
    }

    private fun bool(v: Int): Int = if (v < 0) -1 else if (v == 0) 0 else 1

    private fun wifi(c: Context): Int {
        try {
            val wm = c.getSystemService(Context.WIFI_SERVICE) as WifiManager
            return if (wm.isWifiEnabled) 1 else 0
        } catch (e: Throwable) { }
        val v = Settings.Global.getInt(c.contentResolver, "wifi_on", -1)
        return if (v < 0) -1 else if (v == 0) 0 else 1
    }

    private fun bluetooth(c: Context): Int {
        val v = Settings.Global.getInt(c.contentResolver, "bluetooth_on", -1)
        if (v >= 0) return if (v == 0) 0 else 1
        try {
            @Suppress("DEPRECATION")
            val a = BluetoothAdapter.getDefaultAdapter() ?: return -1
            return if (a.isEnabled) 1 else 0
        } catch (e: Throwable) { }
        return -1
    }

    private fun data(c: Context): Int {
        val v = Settings.Global.getInt(c.contentResolver, "mobile_data", -1)
        return if (v < 0) -1 else if (v == 0) 0 else 1
    }

    private fun location(c: Context): Int {
        val lm = c.getSystemService(Context.LOCATION_SERVICE) as LocationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) return if (lm.isLocationEnabled) 1 else 0
        val m = Settings.Secure.getInt(c.contentResolver, Settings.Secure.LOCATION_MODE, -1)
        return if (m < 0) -1 else if (m == 0) 0 else 1
    }

    private fun saver(c: Context): Int {
        val pm = c.getSystemService(Context.POWER_SERVICE) as PowerManager
        if (pm.isPowerSaveMode) return 1
        // у части прошивок свой переключатель экономии; если ключа нет — остаётся ответ системы
        val x = Settings.System.getInt(c.contentResolver, "POWER_SAVE_MODE_OPEN", -1)
        return if (x == 1) 1 else 0
    }

    private fun dnd(c: Context): Int {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return -1
        val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return when (nm.currentInterruptionFilter) {
            NotificationManager.INTERRUPTION_FILTER_ALL -> 0
            NotificationManager.INTERRUPTION_FILTER_UNKNOWN -> -1
            else -> 1
        }
    }

    private fun nfc(c: Context): Int {
        val a = NfcAdapter.getDefaultAdapter(c) ?: return -1
        return if (a.isEnabled) 1 else 0
    }

    /**
     * Точка доступа: у системы нет открытого способа её узнать. Сначала скрытый метод (если прошивка его пускает), потом сетевые интерфейсы раздачи.
     * «Включена» верим всегда; «выключена» — только если скрытый метод ответил (отсутствие интерфейса само по себе ничего не доказывает), иначе -1.
     */
    private fun hotspot(c: Context): Int {
        var viaMethod = -1
        try {
            val wm = c.getSystemService(Context.WIFI_SERVICE) as WifiManager
            val m = WifiManager::class.java.getDeclaredMethod("isWifiApEnabled")
            m.isAccessible = true
            viaMethod = if (m.invoke(wm) as Boolean) 1 else 0
        } catch (e: Throwable) { }
        if (viaMethod == 1) return 1
        val prefs = c.getSharedPreferences("automation_system_state", Context.MODE_PRIVATE)
        if (apInterfaceUp()) {
            // этот телефон показывает интерфейс раздачи: запоминаем, после этого его отсутствие что-то значит
            try { prefs.edit().putBoolean("ap_iface_seen", true).apply() } catch (e: Exception) { }
            return 1
        }
        if (viaMethod == 0) return 0
        return if (prefs.getBoolean("ap_iface_seen", false)) 0 else -1
    }

    private fun apInterfaceUp(): Boolean {
        try {
            val en = NetworkInterface.getNetworkInterfaces() ?: return false
            for (ni in en) {
                val n = ni.name.lowercase()
                if (!(n == "ap0" || n.startsWith("swlan") || n.startsWith("softap") || n == "wlan1" || n == "wlan2")) continue
                if (!ni.isUp) continue
                for (a in ni.interfaceAddresses) {
                    val ip = a.address
                    if (ip is Inet4Address && ip.isSiteLocalAddress) return true
                }
            }
        } catch (e: Throwable) { }
        return false
    }

    private fun interfaces(): String {
        val sb = StringBuilder()
        try {
            val en = NetworkInterface.getNetworkInterfaces()
            if (en != null) {
                for (ni in en) {
                    if (ni.isLoopback) continue
                    val ip = ni.interfaceAddresses.map { it.address }.filterIsInstance<Inet4Address>().firstOrNull()?.hostAddress ?: "-"
                    if (sb.isNotEmpty()) sb.append("; ")
                    sb.append(ni.name).append(if (ni.isUp) " up " else " down ").append(ip)
                }
            }
        } catch (e: Throwable) { }
        return if (sb.isEmpty()) "нет" else sb.toString()
    }
}

/** Режим звонка системы (обычный / вибрация / без звука). */
private object AudioMode {
    fun get(c: Context): Int = (c.getSystemService(Context.AUDIO_SERVICE) as AudioManager).ringerMode
}
