package com.app.lifetracker
// Версия: 3.1 (30.12) — у серого агента есть срок (`offUntil`): после него оболочка отдаёт ему запросы, даже если приложение не открывали. Откат: AgentInbox.kt 3.0.
// Версия: 3.0 (18.12) — «агент не начинает работать, пока не открою приложение»: все слабые места фонового пути разом. (1) Опрос ящика больше не зависит ТОЛЬКО от будильника раз в 2 минуты (в Doze система пускает такой будильник не чаще ~9 минут, а на Xiaomi убитое «смахиванием» приложение теряет его совсем): за ящиком следит ещё и служба переднего плана с живым соединением к базе ([AgentInboxStream] — запись второго устройства будит оболочку сразу), а её страховочный будильник и приём будильника опроса запускают опрос сами ([pollSoon]). (2) Вкладку агента оболочка берёт из СВОИХ данных ([ClaudeTabs.idsInOrder]), если страница ещё не прислала список агентов: раньше при пустом списке запрос молча уходил «странице», которая в фоне спит, и после 4 таких попыток запись навсегда оставалась ждать открытия приложения. (3) Временная помеха (процесс ещё не готов, сбой при передаче очереди) больше не тратит «попытки пробуждения страницы» — запись остаётся в ящике и берётся на следующем проходе. (4) Запрос в базу повторяется (телефон только проснулся, Wi-Fi ещё поднимается) и не идёт параллельно сам с собой ([poll]: одна проверка за раз, новая просьба во время проверки даёт ещё один круг). (5) Ошибки опроса пишутся в журнал не чаще раза в 10 минут — частый опрос не засоряет его. Откат: AgentInbox.kt 2.1, удалить AgentInboxStream.kt, прежние AgentKeepAlive.kt / NativeBridge.kt / NotifyReceiver.kt / BootRestore.kt / ClaudeTabs.kt.
// Версия: 2.1 (12.12) — запись ящика может быть задачей fixit.zip (swipeglide): режим `m` = "fixit" ([Entry.fixit]) уходит в очередь и в итог для страницы (поле `fixit`). Откат: AgentInbox.kt 2.0.
// Версия: 2.0 (10.12) — запрос агенту со второго устройства основное устройство выполняет само, без страницы и без открытия приложения. Причина жалобы «агент не начинает, пока не открою приложение»: оболочка лишь будила страницу, а при закрытом приложении окно из фона система (MIUI) молча не пускала — оставалось уведомление «откройте приложение». Теперь запись ящика несёт зашифрованный текст задачи ({t, n, m, x}: x — AES-256-GCM, ключ SHA-256(syncId), как у личных задач), оболочка расшифровывает его и отдаёт очереди ([ClaudeQueue.submit]) выбранного агента — так же, как отправку по часам ([ScheduledSend]). Итог кладётся в ящик итогов ([doneJson]); страница при следующем запуске отмечает задачу и снимает запрос, не отправляя её второй раз ([ack]). Страница по-прежнему хозяин сложных случаев (картинки, «+N+», «молния», «любой свободный агент», отключённый агент, открытое приложение). Откат: AgentInbox.kt 1.0, AgentInboxTest.kt 1.0.
// Версия: 1.0 (05.12) — «ящик запросов агенту»: задачу, отданную агенту со второго устройства, основное устройство забирало только когда приложение открывали (страница в свёрнутом приложении спит и в облако не ходит). Теперь второе устройство, отдавая задачу, кладёт в облако крошечную запись /syncs/<код>/claudeInbox/<id задачи> = {t, n}, а основное устройство раз в ~10 минут — в том же будильнике, что и опрос общих задач ([GroupWatcher], [NotifyReceiver.ACTION_POLL]) — спрашивает у облака только эту ветку (обычно «null», несколько байт). Есть запись — оболочка будит страницу ([TaskSendWake.wake] с [WAKE_JS]): страница синхронизируется, забирает запрос и отправляет задачу агенту обычным путём (claudeRemoteProcess в my.js), затем удаляет запись из ящика. Если окна нет, приложение открывается само (нужно «Поверх других приложений»), иначе — уведомление «откройте приложение». Откат: удалить файл и его вызовы из NotifyReceiver / GroupWatcher / NativeBridge, TaskSendWake.kt и MainActivity.kt прежних версий.

import android.content.Context
import android.net.Uri
import android.os.PowerManager
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Решение «кого будить» без Android — чтобы JVM-тесты ([AgentInboxTest]) проверяли его без телефона.
 * Запись ящика — id задачи и метка t (когда второе устройство отдало задачу).
 */
object AgentInboxLogic {
    /** Запрос старше суток основное устройство не выполняет (как CLAUDE_REQ_MAX_AGE_MS в my.js) — такую запись только удаляем. */
    const val MAX_AGE_MS = 24L * 3600 * 1000
    /** Сколько раз будить страницу ради одной записи: страница не справилась (нет сети, нет свободного агента) — дальше ждём, пока приложение откроют. */
    const val MAX_WAKES = 4

    /** n — номер агента (0 — любой свободный: это решает страница), plain — обычная задача, x — зашифрованный текст (пусто — оболочка задачу не отправляет). */
    class Entry(val id: String, val t: Long, val n: Int = 0, val x: String = "", val plain: Boolean = false, val fixit: Boolean = false) {
        /** Новая отправка той же задачи (другая метка t) считается новой записью — счёт бужений начинается заново. */
        val key: String get() = "$id@$t"
    }

    class Verdict(val wake: List<Entry>, val expired: List<Entry>, val spent: Int)

    /**
     * Какой вкладке оболочка отдаст задачу: [n] — номер агента (1…N, как у страницы), [tabs] — id вкладок по порядку, [off] — отключённые (серые) агенты.
     * null — оболочка эту задачу не берёт (любой свободный агент, нет такого агента, агент отключён): её отправит страница.
     */
    fun pickTab(n: Int, tabs: List<String>, off: Set<String>): String? {
        if (n <= 0 || n > tabs.size) return null
        val id = tabs[n - 1]
        return if (id.isEmpty() || id in off) null else id
    }

    fun decide(entries: List<Entry>, now: Long, wakes: Map<String, Int>): Verdict {
        val wake = ArrayList<Entry>()
        val expired = ArrayList<Entry>()
        var spent = 0
        for (e in entries) {
            if (e.t <= 0L || now - e.t > MAX_AGE_MS) {
                expired.add(e)
                continue
            }
            if ((wakes[e.key] ?: 0) >= MAX_WAKES) {
                spent++
                continue
            }
            wake.add(e)
        }
        return Verdict(wake, expired, spent)
    }

    /** Новые счётчики бужений: только по записям, что ещё лежат в ящике (минус просроченные); у разбуженных — на 1 больше. */
    fun nextWakes(entries: List<Entry>, expired: List<Entry>, woken: List<Entry>, wakes: Map<String, Int>): Map<String, Int> {
        val gone = HashSet<String>()
        for (e in expired) gone.add(e.key)
        val out = LinkedHashMap<String, Int>()
        for (e in entries) {
            if (gone.contains(e.key)) continue
            out[e.key] = wakes[e.key] ?: 0
        }
        for (e in woken) out[e.key] = (out[e.key] ?: 0) + 1
        return out
    }
}

object AgentInbox {
    /** Что выполнить на странице при пробуждении (определено в my.js). */
    const val WAKE_JS = "window.__ltAgentInboxWake && window.__ltAgentInboxWake()"

    private const val PREFS = "agent_inbox"
    private const val K_WATCH = "watch"
    private const val K_WAKES = "wakes"
    private const val K_HANDLED = "handled"
    private const val K_DONE = "done"
    /** Сколько помним, что запрос уже выполнен оболочкой (дольше суток запрос и так не живёт), и сколько итогов держим для страницы. */
    private const val HANDLED_KEEP_MS = 48L * 3600 * 1000
    private const val MAX_DONE = 40
    private const val MAX_TEXT = 20_000
    private const val CPU_MS = 90_000L
    /** Короткий предел: опрос идёт внутри приёма широковещательного сообщения (goAsync, около 10 с) вместе с опросом общих задач. */
    private const val TIMEOUT_MS = 5000
    private val lock = Any()

    /** Что вышло у оболочки с записью ящика ([handleInShell]). */
    private const val SH_PAGE = 0  // оболочка эту запись не берёт — её отправит страница
    private const val SH_DONE = 1  // отправлено (или принято очередью агента)
    private const val SH_RETRY = 2 // временная помеха: запись остаётся в ящике, на следующем проходе попробуем снова
    /** Сколько раз подряд передача очереди может упасть с исключением, прежде чем запись отдаётся странице. */
    private const val MAX_SHELL_FAILS = 3
    private val shellFails = HashMap<String, Int>()

    private val polling = AtomicBoolean(false)
    private val rerun = AtomicBoolean(false)
    @Volatile private var lastPollAt = 0L
    @Volatile private var lastErrText = ""
    @Volatile private var lastErrAt = 0L
    private const val ERR_LOG_EVERY_MS = 10L * 60 * 1000

    private fun prefs(ctx: Context) = ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /**
     * Настройки слежения от страницы (мост setAgentInboxWatch): JSON {db, syncId, deviceId} — только когда это устройство основное
     * и включена синхронизация; пустая строка / null — слежение выключается (и забывается счёт бужений).
     */
    fun setWatch(ctx: Context, json: String?): Boolean = synchronized(lock) {
        if (json.isNullOrEmpty()) {
            prefs(ctx).edit().remove(K_WATCH).remove(K_WAKES).apply()
            return true
        }
        val o = try {
            JSONObject(json)
        } catch (e: Exception) {
            return false
        }
        if (o.optString("db").isEmpty() || o.optString("syncId").isEmpty()) return false
        prefs(ctx).edit().putString(K_WATCH, json).apply()
        true
    }

    /** Настройки слежения от страницы (для [AgentInboxStream]); null — слежение выключено. */
    fun getWatch(ctx: Context): JSONObject? = synchronized(lock) {
        val raw = prefs(ctx).getString(K_WATCH, null) ?: return null
        try {
            JSONObject(raw)
        } catch (e: Exception) {
            null
        }
    }

    /** Слежение включено: [GroupWatcher.scheduleNextPoll] тогда держит будильник, даже если общей группы нет. */
    fun active(ctx: Context): Boolean = getWatch(ctx) != null

    private fun readWakes(ctx: Context): Map<String, Int> = synchronized(lock) {
        val out = HashMap<String, Int>()
        try {
            val o = JSONObject(prefs(ctx).getString(K_WAKES, "{}") ?: "{}")
            val keys = o.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                out[k] = o.optInt(k, 0)
            }
        } catch (e: Exception) {
            out.clear()
        }
        out
    }

    private fun saveWakes(ctx: Context, wakes: Map<String, Int>) = synchronized(lock) {
        val o = JSONObject()
        for ((k, v) in wakes) o.put(k, v)
        prefs(ctx).edit().putString(K_WAKES, o.toString()).apply()
    }

    // ---------- запросы, которые оболочка выполняет сама ----------

    private fun readHandled(ctx: Context): JSONObject = synchronized(lock) {
        try { JSONObject(prefs(ctx).getString(K_HANDLED, "{}") ?: "{}") } catch (e: Exception) { JSONObject() }
    }

    private fun isHandled(ctx: Context, key: String): Boolean = readHandled(ctx).has(key)

    private fun markHandled(ctx: Context, key: String) = synchronized(lock) {
        val o = readHandled(ctx)
        val now = System.currentTimeMillis()
        val dead = ArrayList<String>()
        val it = o.keys()
        while (it.hasNext()) { val k = it.next(); if (now - o.optLong(k, 0L) > HANDLED_KEEP_MS) dead.add(k) }
        for (k in dead) o.remove(k)
        o.put(key, now)
        prefs(ctx).edit().putString(K_HANDLED, o.toString()).apply()
    }

    private fun readDone(ctx: Context): JSONArray = synchronized(lock) {
        try { JSONArray(prefs(ctx).getString(K_DONE, "[]") ?: "[]") } catch (e: Exception) { JSONArray() }
    }

    private fun addDone(ctx: Context, e: AgentInboxLogic.Entry, tab: String, st: String) = synchronized(lock) {
        val all = readDone(ctx)
        all.put(JSONObject().put("id", e.id).put("t", e.t).put("tab", tab).put("plain", e.plain).put("fixit", e.fixit).put("st", st).put("sentAt", System.currentTimeMillis()))
        val trimmed = JSONArray()
        for (k in maxOf(0, all.length() - MAX_DONE) until all.length()) trimmed.put(all.get(k))
        prefs(ctx).edit().putString(K_DONE, trimmed.toString()).apply()
    }

    /**
     * Итоги запросов, выполненных оболочкой, которые страница ещё не отметила у задач: JSON-массив [{id, t, tab, plain, st, sentAt}].
     * Не очищается при чтении: задача с запросом могла ещё не долететь до страницы — страница снимает запись сама ([ack]), когда отметила задачу.
     */
    fun doneJson(ctx: Context): String = readDone(ctx).toString()

    /** Страница отметила задачи из [idsJson] (JSON-массив id): убрать их итоги. */
    fun ack(ctx: Context, idsJson: String?): Boolean = synchronized(lock) {
        val ids = HashSet<String>()
        try {
            val a = JSONArray(idsJson ?: "[]")
            for (i in 0 until a.length()) ids.add(a.optString(i))
        } catch (e: Exception) {
            return false
        }
        val left = JSONArray()
        val all = readDone(ctx)
        for (i in 0 until all.length()) {
            val o = all.optJSONObject(i) ?: continue
            if (o.optString("id") !in ids) left.put(o)
        }
        prefs(ctx).edit().putString(K_DONE, left.toString()).apply()
        true
    }

    /** Окна приложения нет или оно скрыто: страница спит, и разбудить её из фона система может не пустить. Открытому приложению запрос отдаёт страница сама. */
    private fun pageIsAsleep(): Boolean = MainActivity.instance == null || ClaudeTab.appHidden

    private fun decryptText(syncId: String, payload: String): String {
        val key = MessageDigest.getInstance("SHA-256").digest(syncId.toByteArray(Charsets.UTF_8))
        val raw = android.util.Base64.decode(payload, android.util.Base64.DEFAULT)
        if (raw.size < 12 + 16) throw IllegalArgumentException("слишком короткая запись")
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, raw.copyOfRange(0, 12)))
        val plain = cipher.doFinal(raw, 12, raw.size - 12)
        return JSONObject(String(plain, Charsets.UTF_8)).optString("text")
    }

    /** Вкладки агентов по порядку: список страницы, а пока страница его не прислала — то, что оболочка знает сама (иначе запрос уходил «странице», а она в фоне спит). */
    private fun tabIdsFor(ctx: Context, w: JSONObject): List<String> {
        val fromPage = strings(w.optJSONArray("tabs"))
        if (fromPage.isNotEmpty()) return fromPage
        return try { ClaudeTabs.idsInOrder(ctx) } catch (e: Throwable) { emptyList() }
    }

    private fun strings(a: JSONArray?): List<String> {
        val out = ArrayList<String>()
        if (a != null) for (i in 0 until a.length()) out.add(a.optString(i))
        return out
    }

    private var cpuLock: PowerManager.WakeLock? = null

    @Synchronized fun holdCpu(c: Context, ms: Long) {
        try {
            val l = cpuLock ?: (c.getSystemService(Context.POWER_SERVICE) as PowerManager)
                .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "lifetracker:agentinbox").also { it.setReferenceCounted(false); cpuLock = it }
            l.acquire(ms)
        } catch (e: Throwable) { }
    }

    /**
     * Выполнить запрос самой оболочкой: расшифровать текст, отдать очереди нужного агента ([ClaudeQueue.submit]), записать итог для страницы и убрать запись из облака.
     * [SH_PAGE] — оболочка запрос не берёт (нет текста, любой свободный агент, агент отключён/не найден, очередь не приняла): его будит страница, как раньше.
     * [SH_RETRY] — временная помеха: запись остаётся в ящике без траты «попыток пробуждения страницы».
     */
    private fun handleInShell(ctx: Context, w: JSONObject, base: String, e: AgentInboxLogic.Entry): Int {
        if (e.x.isEmpty() || e.n <= 0) return SH_PAGE
        // серый агент возвращается сам, когда вышел срок (offUntil от страницы), даже если приложение с тех пор не открывали
        val until = w.optJSONObject("offUntil")
        val now = System.currentTimeMillis()
        val off = strings(w.optJSONArray("off")).filter { id -> val u = until?.optLong(id, 0L) ?: 0L; u <= 0L || u > now }.toSet()
        val tabId = AgentInboxLogic.pickTab(e.n, tabIdsFor(ctx, w), off) ?: return SH_PAGE
        if (isHandled(ctx, e.key)) { // уже выполнена, а запись из облака не удалилась — повторно не отправляем
            try { request(base + "/" + Uri.encode(e.id) + ".json", "DELETE") } catch (ex: Exception) { }
            return SH_DONE
        }
        val text = try { decryptText(w.optString("syncId"), e.x).trim() } catch (ex: Exception) { return SH_PAGE }
        if (text.isEmpty() || text.length > MAX_TEXT) return SH_PAGE
        holdCpu(ctx, CPU_MS)
        val tabs = try { ClaudeRuntime.get(ctx) } catch (ex: Throwable) { null }
        if (tabs == null) return failShell(e, SH_RETRY)
        val st = try { ClaudeQueue.submit(tabs, tabId, e.id, text, null, e.plain, false, e.fixit) } catch (ex: Throwable) { return failShell(e, SH_RETRY) }
        if (st.isEmpty()) return SH_PAGE // очередь отказала по существу (нет такой вкладки, неверный id): страница разберётся
        synchronized(shellFails) { shellFails.remove(e.key) }
        markHandled(ctx, e.key)
        addDone(ctx, e, tabId, st)
        try { request(base + "/" + Uri.encode(e.id) + ".json", "DELETE") } catch (ex: Exception) { } // не вышло — запись уберёт страница или оболочка по сроку; повтор отсечёт [isHandled]
        try { AgentKeepAlive.ensure(ctx, fromAlarm = true) } catch (ex: Exception) { }
        try {
            val now = System.currentTimeMillis()
            AgentHistory.note(ctx, "inbox:" + e.key, "Задача с другого устройства: " + (if (st == ClaudeQueue.ST_QUEUED) "принята очередью агента " + e.n + ", уйдёт, как только он освободится" else "отправлена агенту " + e.n) + " (без открытия приложения) — " + AgentRuns.clockOf(now), e.t)
        } catch (ex: Throwable) { }
        return SH_DONE
    }

    /** Сбой передачи очереди: первые попытки — «подождать следующего прохода», после [MAX_SHELL_FAILS] подряд — отдать странице. */
    private fun failShell(e: AgentInboxLogic.Entry, retry: Int): Int = synchronized(shellFails) {
        val n = (shellFails[e.key] ?: 0) + 1
        shellFails[e.key] = n
        if (n >= MAX_SHELL_FAILS) { shellFails.remove(e.key); SH_PAGE } else retry
    }

    private fun request(url: String, method: String): String {
        val conn = URL(url).openConnection() as HttpURLConnection
        try {
            conn.connectTimeout = TIMEOUT_MS
            conn.readTimeout = TIMEOUT_MS
            conn.requestMethod = method
            val code = conn.responseCode
            if (code != 200 && code != 204) throw RuntimeException("HTTP $code")
            if (code == 204) return ""
            return conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }

    /** Запрос с повторами: телефон только проснулся, Wi-Fi ещё поднимается — первая попытка нередко не доходит. */
    private fun requestRetry(url: String, method: String, tries: Int): String {
        var last: Exception? = null
        for (k in 1..maxOf(1, tries)) {
            try {
                return request(url, method)
            } catch (e: Exception) {
                last = e
                if (k < tries) try { Thread.sleep(1500L) } catch (ie: InterruptedException) { break }
            }
        }
        throw last ?: RuntimeException("нет ответа")
    }

    /** Ошибку опроса в журнал — не чаще раза в 10 минут для одного и того же текста: опрос теперь частый. */
    private fun logError(ctx: Context, text: String) {
        val now = System.currentTimeMillis()
        if (text == lastErrText && now - lastErrAt < ERR_LOG_EVERY_MS) return
        lastErrText = text
        lastErrAt = now
        NotifyStore.logPoll(ctx, text)
    }

    /** Опрос не чаще раза в [gapMs] (звать можно часто: из службы, будильника, потока слежения) — в отдельном потоке, без ожидания. */
    fun pollSoon(ctx: Context, gapMs: Long = 20_000L) {
        if (System.currentTimeMillis() - lastPollAt < gapMs) return
        val app = ctx.applicationContext
        Thread { try { poll(app, true) } catch (e: Throwable) { } }.start()
    }

    /**
     * Один проход: заглянуть в ящик и, если там есть свежий запрос, разбудить страницу. Состояние данных оболочка не меняет
     * (удаляет из ящика только просроченное). Приложение открыто или нет — всё равно: страница сама ящик не опрашивает.
     * В журнал опроса ([NotifyStore.logPoll]) пишется только то, что произошло (запрос найден, просрочка, ошибка) — пустой ящик не засоряет его
     * каждые 10 минут.
     */
    fun poll(ctx: Context, quick: Boolean = false) {
        if (getWatch(ctx) == null) return
        if (!polling.compareAndSet(false, true)) { // уже идёт проверка: просьба «посмотри ещё раз» не теряется — запись могла появиться уже после её запроса к базе
            rerun.set(true)
            return
        }
        try {
            var rounds = 0
            do {
                rerun.set(false)
                lastPollAt = System.currentTimeMillis()
                pollOnce(ctx, quick)
                rounds++
            } while (rerun.get() && rounds < 3)
        } finally {
            polling.set(false)
        }
    }

    private fun pollOnce(ctx: Context, quick: Boolean) {
        val w = getWatch(ctx) ?: return
        val db = w.optString("db").trimEnd('/')
        val base = db + "/syncs/" + Uri.encode(w.optString("syncId")) + "/claudeInbox"
        try {
            val text = requestRetry("$base.json", "GET", if (quick) 1 else 3).trim()
            if (text.isEmpty() || text == "null") {
                if (readWakes(ctx).isNotEmpty()) saveWakes(ctx, emptyMap())
                return
            }
            val obj = JSONObject(text)
            val entries = ArrayList<AgentInboxLogic.Entry>()
            val keys = obj.keys()
            while (keys.hasNext()) {
                val id = keys.next()
                val o = obj.optJSONObject(id)
                val t = o?.optLong("t", 0L) ?: 0L
                entries.add(AgentInboxLogic.Entry(id, t, o?.optInt("n", 0) ?: 0, o?.optString("x") ?: "", o?.optString("m") == "plain", o?.optString("m") == "fixit"))
            }
            val wakes = readWakes(ctx)
            val verdict = AgentInboxLogic.decide(entries, System.currentTimeMillis(), wakes)

            var removed = 0
            for (e in verdict.expired) {
                try {
                    request(base + "/" + Uri.encode(e.id) + ".json", "DELETE")
                    removed++
                } catch (ex: Exception) {
                    // удалим при следующем проходе
                }
            }
            // страница спит — запросы, которые под силу оболочке, она выполняет сама; остальные (и всё, если приложение открыто) — страница
            val byShell = ArrayList<AgentInboxLogic.Entry>()
            val forPage = ArrayList<AgentInboxLogic.Entry>()
            val later = ArrayList<AgentInboxLogic.Entry>()
            if (verdict.wake.isNotEmpty() && pageIsAsleep()) {
                for (e in verdict.wake) {
                    val r = try { handleInShell(ctx, w, base, e) } catch (ex: Throwable) { SH_PAGE }
                    when (r) {
                        SH_DONE -> byShell.add(e)
                        SH_RETRY -> later.add(e)
                        else -> forPage.add(e)
                    }
                }
            } else {
                forPage.addAll(verdict.wake)
            }
            saveWakes(ctx, AgentInboxLogic.nextWakes(entries, verdict.expired + byShell, forPage, wakes))

            if (byShell.isNotEmpty()) {
                NotifyStore.logPoll(ctx, "агенту: запросов с другого устройства выполнено оболочкой без страницы: ${byShell.size}")
            }
            if (later.isNotEmpty()) {
                NotifyStore.logPoll(ctx, "агенту: запросов с другого устройства ${later.size} — оболочка повторит на следующем проходе")
            }
            if (forPage.isNotEmpty()) {
                TaskSendWake.wake(ctx, WAKE_JS, true)
                NotifyStore.logPoll(ctx, "агенту: запросов с другого устройства ${forPage.size} — страница разбужена")
            }
            if (verdict.spent > 0) {
                NotifyStore.logPoll(ctx, "агенту: ${verdict.spent} запрос(ов) не обработаны за ${AgentInboxLogic.MAX_WAKES} попытки — ждут, пока откроете приложение")
            }
            if (removed > 0) NotifyStore.logPoll(ctx, "агенту: убрано просроченных запросов: $removed")
        } catch (e: Exception) {
            logError(ctx, "агенту: ошибка: " + (e.message ?: e.javaClass.simpleName))
        }
    }
}
