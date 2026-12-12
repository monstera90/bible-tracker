package com.app.lifetracker
// Версия: 2.2 (12.12) — [RESUME_TEXT_FIXIT] и [FIXIT_NOTE]: задача проекта swipeglide просит у агента `fixit.zip` (не fix.zip), в том числе при «доделать в том же диалоге». Откат: ClaudeTaskChats.kt 2.1.
// Версия: 2.1 (07.12) — [forget]: оболочка забывает чат задачи, если claude.ai его больше не открывает (удалён): следующая «доделка» уйдёт в новый диалог, а не будет биться в закрытую дверь. Откат: ClaudeTaskChats.kt 2.0.
// Версия: 2.0 (05.12)
// Версия: 1.1 (02.12) — остановка несёт номер агента (`n`, как в острове): страница ставит +N+ по нему, если сама не нашла вкладку в своём списке. Откат: ClaudeTaskChats.kt 1.0.
// Версия: 1.0 (02.12) — «Доделать задачу в том же диалоге» (+N+ у задачи, сундучок): (а) запоминаем, в каком чате (/chat/…) какого агента ушла каждая задача fix.zip ([put] / [get]);
// (б) копим остановки «токены кончились» (красный крестик в острове) по задачам ([noteStop] / [takeStops], мост claudeTaskStops) — страница ставит у такой задачи отметку +N+
// и снимает сундучок. Хранится в SharedPreferences — переживает перезапуск приложения.

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

object ClaudeTaskChats {
    /** Текст, который уходит агенту в прежний диалог вместе со свежим архивом репозитория. */
    const val RESUME_TEXT = "Доделай работу и примени диффы к обновленному репозиторию (прилагается). Отдай для скачивания fix.zip"

    /** То же для проекта swipeglide: архив называется fixit.zip, не fix.zip. */
    const val RESUME_TEXT_FIXIT = "Доделай работу и примени диффы к обновленному репозиторию swipeglide (прилагается swipeglide-main.zip). Отдай для скачивания fixit.zip (именно fixit.zip, не fix.zip): только изменённые и новые файлы целиком, пути от корня репозитория swipeglide."

    /** Дописывается к тексту новой задачи swipeglide: чтобы агент назвал результат fixit.zip, а не fix.zip (проект bible-tracker использует fix.zip). */
    const val FIXIT_NOTE = "Проект: swipeglide (мобильная клавиатура, прилагается swipeglide-main.zip). Результат отдай для скачивания архивом fixit.zip — именно fixit.zip, не fix.zip: только изменённые и новые файлы целиком, пути от корня репозитория swipeglide."

    class Chat(val tabId: String, val path: String)

    private const val PREFS = "claude_task_chats"
    private const val K_CHATS = "chats"
    private const val K_STOPS = "stops"
    private const val MAX_CHATS = 200
    private const val MAX_STOPS = 50
    private val lock = Any()

    private fun sp(ctx: Context) = ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun clean(s: String): String = s.replace("\t", "").replace("\n", "").replace("\r", "").trim()

    /** Задача [reqId] ушла агенту [tabId] в чат [path] ("/chat/…"). Прежняя запись этой задачи заменяется. */
    fun put(ctx: Context, reqId: String, tabId: String, path: String) {
        val rid = clean(reqId)
        val tab = clean(tabId)
        val p = clean(path)
        if (rid.isEmpty() || tab.isEmpty() || !p.startsWith("/chat/")) return
        synchronized(lock) {
            val prefs = sp(ctx)
            val lines = (prefs.getString(K_CHATS, "") ?: "").split("\n").filter { it.isNotBlank() && !it.startsWith(rid + "\t") }.toMutableList()
            lines.add(rid + "\t" + tab + "\t" + p)
            while (lines.size > MAX_CHATS) lines.removeAt(0)
            prefs.edit().putString(K_CHATS, lines.joinToString("\n")).apply()
        }
    }

    /** Чат, в который ушла задача [reqId] в последний раз, или null. */
    fun get(ctx: Context, reqId: String): Chat? {
        val rid = clean(reqId)
        if (rid.isEmpty()) return null
        synchronized(lock) {
            val raw = sp(ctx).getString(K_CHATS, "") ?: ""
            for (line in raw.split("\n").asReversed()) {
                val p = line.split("\t")
                if (p.size >= 3 && p[0] == rid && p[2].startsWith("/chat/")) return Chat(p[1], p[2])
            }
        }
        return null
    }

    /** Чат задачи [reqId] больше недоступен (удалён): забываем его, дальше задача уйдёт в новый диалог. */
    fun forget(ctx: Context, reqId: String) {
        val rid = clean(reqId)
        if (rid.isEmpty()) return
        synchronized(lock) {
            val prefs = sp(ctx)
            val lines = (prefs.getString(K_CHATS, "") ?: "").split("\n").filter { it.isNotBlank() && !it.startsWith(rid + "\t") }
            prefs.edit().putString(K_CHATS, lines.joinToString("\n")).apply()
        }
    }

    /** Какая задача ушла агенту [tabId] в чат [path] (последняя); пусто — чат не опознан (не из задач fix.zip или адреса нет). */
    fun reqOf(ctx: Context, tabId: String, path: String?): String {
        val tab = clean(tabId)
        val p = clean(path ?: "")
        if (tab.isEmpty() || !p.startsWith("/chat/")) return ""
        synchronized(lock) {
            val raw = sp(ctx).getString(K_CHATS, "") ?: ""
            for (line in raw.split("\n").asReversed()) {
                val f = line.split("\t")
                if (f.size >= 3 && f[1] == tab && f[2] == p) return f[0]
            }
        }
        return ""
    }

    /** У агента [tabId] кончились токены на задаче [reqId] (красный крестик): запоминаем, пока страница не заберёт. */
    fun noteStop(ctx: Context, reqId: String, tabId: String, num: Int = 0) {
        val rid = clean(reqId)
        if (rid.isEmpty()) return
        synchronized(lock) {
            val prefs = sp(ctx)
            val arr = try { JSONArray(prefs.getString(K_STOPS, "[]") ?: "[]") } catch (e: Exception) { JSONArray() }
            arr.put(JSONObject().put("id", rid).put("tab", clean(tabId)).put("n", num).put("t", System.currentTimeMillis()))
            val out = JSONArray()
            for (i in maxOf(0, arr.length() - MAX_STOPS) until arr.length()) out.put(arr.get(i))
            prefs.edit().putString(K_STOPS, out.toString()).apply()
        }
    }

    /** Накопленные остановки одним JSON-массивом [{id, tab, n, t}]; очередь очищается. */
    fun takeStops(ctx: Context): String {
        synchronized(lock) {
            val prefs = sp(ctx)
            val s = prefs.getString(K_STOPS, "[]") ?: "[]"
            if (s == "[]" || s.isEmpty()) return "[]"
            prefs.edit().putString(K_STOPS, "[]").commit()
            return s
        }
    }
}
