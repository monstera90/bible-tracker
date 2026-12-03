package com.app.lifetracker
// Версия: 2.0 (03.12)
// Версия: 1.1 (30.11) — [stateJson]: поле `tok` — до какого времени у агента нет токенов (AgentRuns.tokensOutUntil; 0 — есть). Откат: AgentHello.kt 1.0.
// Версия: 1.0 (29.11) — «Привет» всем агентам (второй экран вкладки Claude, кнопка «Отправить всем «Привет»»): сообщение уходит в новый чат агента как «Обычная задача», но агента НЕ занимает (запуска в острове нет, [AgentRuns.tabBusy] остаётся ложным). Зато у агента сразу заводится окно токенов 5 ч 1 мин ([WINDOW_MS]): мы знаем, что через это время токены обновятся. Если агенту потом дадут задачу и токены кончатся, [AgentRuns] ждёт снятия лимита от «Привета», а не от задачи; страница ([claudetab.js] 2.6) тоже считает окно агента от «Привета». Откат: удалить файл и вызовы AgentHello из AgentRuns.kt / ClaudeTabs.kt / ClaudeTask.kt / NativeBridge.kt.

/**
 * Окна токенов, начатые «Приветом». Без Android — проверяется JVM-тестами ([AgentHelloTest]).
 * Время хранится по вкладке Claude ([tabId]): когда «Привет» ушёл. Окно кончается через [WINDOW_MS] (5 часов + минута запаса).
 */
object AgentHello {
    const val TEXT = "Привет"
    /** Префикс id отправки: по нему [ClaudeTaskResults] отличает «Привет» от задач страницы. */
    const val REQ_PREFIX = "agenthello"
    const val WINDOW_MS = (5L * 60L + 1L) * 60_000L // 5 часов и 1 минута
    private const val PENDING_MAX_MS = 6L * 60_000L // отправка без итога дольше этого — забыта

    /** Где лежат отметки (SharedPreferences в приложении; в тестах — память). Строки: `вкладка \t время`. */
    interface Store {
        fun load(): String
        fun save(data: String)
    }

    private class Pending(val reqId: String, val since: Long)

    private val lock = Any()
    private val sentAt = HashMap<String, Long>()
    private val pending = HashMap<String, Pending>()
    private val errors = HashMap<String, String>()
    private val okAtMap = HashMap<String, Long>()
    private val lastErrMap = HashMap<String, String>()
    private var store: Store? = null
    private var loaded = false

    /** Подключить хранилище и один раз поднять из него неистёкшие окна (они переживают перезапуск приложения). */
    fun attach(s: Store, now: Long = System.currentTimeMillis()) {
        synchronized(lock) {
            store = s
            if (loaded) return
            loaded = true
            try {
                for (line in s.load().split('\n')) {
                    val p = line.split('\t')
                    if (p.size < 2) continue
                    val tab = p[0]
                    val at = p[1].toLongOrNull() ?: continue
                    if (tab.isEmpty() || now - at >= WINDOW_MS || at > now) continue
                    sentAt[tab] = at
                }
            } catch (e: Exception) { }
        }
    }

    /** Когда у вкладки [tabId] кончится окно токенов, начатое «Приветом» (мс, уже с минутой запаса); 0 — окна нет или оно кончилось. */
    fun windowEnd(tabId: String, now: Long = System.currentTimeMillis()): Long = synchronized(lock) {
        val at = sentAt[tabId] ?: return 0L
        if (at > now || now - at >= WINDOW_MS) 0L else at + WINDOW_MS
    }

    /** Когда «Привет» вкладке [tabId] ушёл, если его окно ещё идёт; иначе 0. */
    fun startOf(tabId: String, now: Long = System.currentTimeMillis()): Long {
        val end = windowEnd(tabId, now)
        return if (end > 0L) end - WINDOW_MS else 0L
    }

    /** «Привет» вкладке [tabId] сейчас отправляется (итог ещё не пришёл). */
    fun isPending(tabId: String, now: Long = System.currentTimeMillis()): Boolean = synchronized(lock) {
        val p = pending[tabId] ?: return false
        now - p.since < PENDING_MAX_MS
    }

    /** Новый id отправки «Привета» (латиница и цифры, как у любой задачи). */
    fun newReqId(tabId: String, now: Long = System.currentTimeMillis()): String =
        REQ_PREFIX + tabId.filter { it.isLetterOrDigit() } + java.lang.Long.toString(now, 36)

    /**
     * Начать отправку «Привета» вкладке [tabId]. false — отправлять не нужно: окно уже идёт (повторный «Привет» его не сдвигает)
     * или предыдущий ещё отправляется. [force] — расписание ([AgentHelloSchedule]): окно уже идёт, а «Привет» всё равно нужен (его начало не меняется).
     */
    fun begin(tabId: String, reqId: String, now: Long = System.currentTimeMillis(), force: Boolean = false): Boolean = synchronized(lock) {
        if (!force && windowEnd(tabId, now) > 0L) return false
        if (isPending(tabId, now)) return false
        pending[tabId] = Pending(reqId, now)
        errors.remove(tabId)
        true
    }

    /** Итог отправки ([ClaudeTaskResults.add]): ушёл — с этого момента идёт окно токенов; не ушёл — причина запоминается. */
    fun onResult(reqId: String, ok: Boolean, msg: String, now: Long = System.currentTimeMillis()) {
        synchronized(lock) {
            val tab = pending.entries.firstOrNull { it.value.reqId == reqId }?.key ?: return
            pending.remove(tab)
            if (ok) {
                if (windowEnd(tab, now) == 0L) { // идущее окно «Привет» по расписанию не сдвигает: токены у Claude считаются от первого сообщения
                    sentAt[tab] = now
                    persist()
                }
                okAtMap[tab] = now
                errors.remove(tab)
                lastErrMap.remove(tab)
            } else {
                errors[tab] = msg.ifEmpty { "не удалось отправить" }
                lastErrMap[tab] = errors[tab] ?: ""
            }
        }
    }

    /** Когда «Привет» вкладке [tabId] последний раз успешно ушёл (мс, только в этом запуске приложения); 0 — не уходил. */
    fun okAt(tabId: String): Long = synchronized(lock) { okAtMap[tabId] ?: 0L }

    /** Причина последней неудачной отправки «Привета» вкладке [tabId] (не стирается новой попыткой, пока «Привет» не ушёл); пусто — неудач не было. */
    fun lastError(tabId: String): String = synchronized(lock) { lastErrMap[tabId] ?: "" }

    /** Вкладку закрыли насовсем: её окно и отметки забываются. */
    fun forget(tabId: String) {
        synchronized(lock) {
            sentAt.remove(tabId)
            pending.remove(tabId)
            errors.remove(tabId)
            okAtMap.remove(tabId)
            lastErrMap.remove(tabId)
            persist()
        }
    }

    /**
     * Состояние для страницы: `{"tabs":{"main":{"at":…,"end":…,"pending":false,"busy":false,"err":""}}}`.
     * [at] / [end] — когда «Привет» ушёл и когда окно кончится (0 — окна нет), [busy] — агент работает над задачей, [tok] — до какого времени у него нет токенов (0 — есть).
     */
    fun stateJson(ids: List<String>, busy: (String) -> Boolean, now: Long = System.currentTimeMillis(), tokens: (String) -> Long = { 0L }): String {
        val sb = StringBuilder("{\"tabs\":{")
        var first = true
        for (id in ids) {
            if (!first) sb.append(',')
            first = false
            val end = windowEnd(id, now)
            val err = synchronized(lock) { if (end > 0L) "" else errors[id] ?: "" }
            sb.append('"').append(id.filter { it.isLetterOrDigit() }).append("\":{")
                .append("\"at\":").append(if (end > 0L) end - WINDOW_MS else 0L)
                .append(",\"end\":").append(end)
                .append(",\"pending\":").append(isPending(id, now))
                .append(",\"busy\":").append(busy(id))
                .append(",\"tok\":").append(tokens(id))
                .append(",\"err\":\"").append(escape(err)).append("\"}")
        }
        return sb.append("}}").toString()
    }

    private fun escape(s: String): String {
        val sb = StringBuilder()
        for (c in s) when {
            c == '"' -> sb.append("\\\"")
            c == '\\' -> sb.append("\\\\")
            c < ' ' -> sb.append(' ')
            else -> sb.append(c)
        }
        return sb.toString()
    }

    /** Под замком. */
    private fun persist() {
        val s = store ?: return
        val sb = StringBuilder()
        for ((tab, at) in sentAt) {
            if (sb.isNotEmpty()) sb.append('\n')
            sb.append(tab.filter { it.isLetterOrDigit() }).append('\t').append(at)
        }
        try { s.save(sb.toString()) } catch (e: Exception) { }
    }

    /** Для тестов. */
    fun clear() {
        synchronized(lock) {
            sentAt.clear()
            pending.clear()
            errors.clear()
            okAtMap.clear()
            lastErrMap.clear()
            store = null
            loaded = false
        }
    }
}
