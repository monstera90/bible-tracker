package com.app.lifetracker
// Версия: 1.1 (03.12) — `target` в stateJson («lock» на Xiaomi / Redmi / Poco — «Режим в кармане» там в «Блокировка экрана»; иначе «display») и `openSettings(c)`: открывает настройки блокировки экрана (несколько известных окон MIUI / HyperOS по очереди, затем общие настройки), у остальных — настройки экрана. Откат: PocketMode.kt 1.0.
// Версия: 1.0 (03.12) — узнаёт, включён ли на телефоне «режим в кармане» (защита от случайных нажатий / не будить экран в кармане): при включённом режиме нажатия службы доступности вкладки «Автоматизация» не проходят. У Android такой настройки нет — её заводит прошивка (у Xiaomi, Samsung и др. — со своим именем), поэтому читаются все записи системных настроек (System, Secure, Global), в имени которых есть «pocket»; значения 1 / true — включено, 0 / false — выключено. Нет ни одной такой записи (прошивка хранит настройку у себя) — состояние «не определено». Откат: удалить файл и его вызовы (AutomationSchedule.stateJson, AutomationAccessibilityService, NativeBridge.automationOpenDisplaySettings).

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject

object PocketMode {
    const val ON = "on"
    const val OFF = "off"
    const val UNKNOWN = "unknown"

    /** Найденная запись: таблица, имя, значение, включено ли (null — значение не похоже на «да / нет»). */
    private class Entry(val table: String, val name: String, val value: String, val enabled: Boolean?)

    private fun scan(c: Context): List<Entry> {
        val out = ArrayList<Entry>()
        val tables = arrayOf(
            "system" to Settings.System.CONTENT_URI,
            "secure" to Settings.Secure.CONTENT_URI,
            "global" to Settings.Global.CONTENT_URI
        )
        for ((table, uri) in tables) readTable(c, table, uri, out)
        return out
    }

    private fun readTable(c: Context, table: String, uri: Uri, out: MutableList<Entry>) {
        try {
            c.contentResolver.query(uri, arrayOf("name", "value"), null, null, null)?.use { cur ->
                val ni = cur.getColumnIndex("name")
                val vi = cur.getColumnIndex("value")
                if (ni < 0 || vi < 0) return
                while (cur.moveToNext()) {
                    val name = cur.getString(ni) ?: continue
                    if (!name.contains("pocket", true)) continue
                    val v = cur.getString(vi) ?: ""
                    val on = when (v.trim().lowercase()) {
                        "1", "true", "on" -> true
                        "0", "false", "off" -> false
                        else -> null
                    }
                    out.add(Entry(table, name, v, on))
                }
            }
        } catch (e: Exception) { }
    }

    /** [ON] — хотя бы одна запись включена; [OFF] — записи есть и все выключены; иначе [UNKNOWN]. */
    private fun stateOf(list: List<Entry>): String {
        if (list.any { it.enabled == true }) return ON
        if (list.any { it.enabled == false }) return OFF
        return UNKNOWN
    }

    fun isOn(c: Context): Boolean = try { stateOf(scan(c)) == ON } catch (e: Exception) { false }

    /** Для страницы: `{state: "on"|"off"|"unknown", keys: ["system:имя=значение", …]}`. */
    fun stateJson(c: Context): JSONObject {
        val list = try { scan(c) } catch (e: Exception) { emptyList() }
        val keys = JSONArray()
        for (e in list.take(12)) keys.put(e.table + ":" + e.name + "=" + e.value)
        return JSONObject().put("state", stateOf(list)).put("keys", keys).put("target", if (isXiaomi()) "lock" else "display")
    }

    /** Xiaomi / Redmi / Poco (MIUI, HyperOS): «Режим в кармане» лежит в «Блокировка экрана», а не в «Экран». */
    fun isXiaomi(): Boolean {
        val s = (Build.MANUFACTURER + " " + Build.BRAND).lowercase()
        return s.contains("xiaomi") || s.contains("redmi") || s.contains("poco")
    }

    /** Открыть окно, где искать «Режим в кармане»: на Xiaomi — блокировка экрана, у остальных — экран. */
    fun openSettings(c: Context): Boolean {
        val list = ArrayList<Intent>()
        if (isXiaomi()) {
            // имена окон MIUI / HyperOS на разных сборках отличаются — пробуем по очереди, в конце — общие настройки
            for (cls in arrayOf(
                "com.android.settings.Settings\$LockScreenSettingsActivity",
                "com.android.settings.Settings\$LockSettingsActivity",
                "com.android.settings.LockScreenSettings"
            )) list.add(Intent().setComponent(ComponentName("com.android.settings", cls)))
            list.add(Intent(Settings.ACTION_SETTINGS))
        } else {
            list.add(Intent(Settings.ACTION_DISPLAY_SETTINGS))
        }
        for (i in list) {
            try {
                c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                return true
            } catch (e: Exception) { }
        }
        return false
    }

    /** Для «Что видит служба». */
    fun describe(c: Context): String {
        val list = try { scan(c) } catch (e: Exception) { emptyList() }
        val st = when (stateOf(list)) { ON -> "включён"; OFF -> "выключен"; else -> "не определён" }
        if (list.isEmpty()) return st + " (записей «pocket» в настройках системы нет)"
        return st + " (" + list.take(12).joinToString(", ") { it.table + ":" + it.name + "=" + it.value } + ")"
    }
}
