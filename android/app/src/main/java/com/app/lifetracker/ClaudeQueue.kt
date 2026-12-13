package com.app.lifetracker
// Версия: 2.0 (13.12)
// Версия: 1.5 (12.12) — режим «fixit.zip» (проект swipeglide): запись очереди имеет признак `fixit` (хранится, уходит в [ClaudeTabs.sendTask], в [stateJson] mode = "fixit"). По поведению fixit — тот же fix.zip: общая очередь, один архив на всех агентов, перерыв «Агенты не должны работать», пауза после коммита. Старые сохранённые записи без поля читаются как раньше. Откат: ClaudeQueue.kt 1.4.
// Версия: 1.4 (09.12) — [preload]: сохранённая очередь и график перерывов поднимаются БЕЗ вкладок Claude. Раньше очередь читалась только при создании [ClaudeTabs], а служба без ждущих задач не запускалась, чтобы их создать: свежий процесс (система убила приложение ночью, потом сработал будильник конца перерыва / пробуждение) не видел ждущих задач ([fixWaiting] ложно), службу не запускал — и задачи стояли в очереди, пока человек не откроет приложение. Теперь [AgentKeepAlive.ensure] зовёт [preload] до решения «жить или нет». Откат: ClaudeQueue.kt 1.3.
// Версия: 1.3 (04.12) — нет интернета ([NetState]): задачи из очереди не уходят агентам, а ждут; с возвращением сети (или на ближайшем шаге) уходят сами. Задача, у которой связь пропала в момент отправки, остаётся в очереди, а не падает ошибкой. Откат: ClaudeQueue.kt 1.2.
// Версия: 1.2 (02.12) — запись очереди может быть «доделкой в том же диалоге» (`resume`, +N+ у задачи): при постановке остановленные запуски этой задачи закрываются ([AgentRuns.supersede]), иначе красный крестик держал бы агента, а в [ClaudeTabs.sendTask] уходит признак `resume`. Хранится и переживает перезапуск. Откат: ClaudeQueue.kt 1.1.
// Версия: 1.1 (30.11) — график «Агенты не должны работать» ([AgentSchedule]): в перерыв задачи fix.zip не уходят и своего агента не занимают (обычные задачи идут как всегда), ждут в очереди и с концом перерыва уходят по одной (общее правило очереди fix.zip). Пока fix.zip ждёт конца перерыва, служба переднего плана держит процесс и ставит будильник на конец перерыва ([fixWaiting], AgentRuns.keepState). Откат: ClaudeQueue.kt 1.0.
// Версия: 1.0 (28.11) — очередь задач вкладки «Задачи в работе» (ТЗ пользователя от 28.11): две отдельные очереди — обычных задач и fix.zip. Обычные не ждут друг друга, а только своего агента (две задачи одному агенту — вторая идёт, когда первая закончена). fix.zip: в работе одна задача на все агенты, следующая — когда прошла все циклы (в том числе «Далее») и закоммитилась; если у Claude кончились токены, очередь стоит. Очередь живёт в оболочке и идёт сама, пока страница спит. Откат: удалить файл и вызовы ClaudeQueue из ClaudeTabs.kt / NativeBridge.kt.

import android.content.Context
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/** Правила очереди без Android — проверяются JVM-тестами ([ClaudeQueueTest]). */
object ClaudeQueueLogic {
    class Entry(val reqId: String, val tabId: String, val plain: Boolean, val fixit: Boolean = false) { // fixit — тоже «не plain»: в очереди ведёт себя как fix.zip
        /** Отправка уже началась (запуск агента вот-вот заведётся): агент и очередь fix.zip заняты. */
        @Volatile var sending = false
    }

    /**
     * Какие задачи из [entries] (в порядке постановки) можно отправлять прямо сейчас.
     * — Агент получает задачи строго по порядку: пока у него есть более ранняя задача в очереди или он занят ([tabBusy]), следующая ждёт.
     * — Обычные задачи разных агентов друг друга не ждут.
     * — fix.zip и fixit.zip — две независимые очереди (проекты не связаны). Внутри каждой — строго по порядку и по одной на все агенты:
     *   берётся только самая ранняя, и только когда [fixBusy] этого вида ложно. Если она ждёт своего агента, остальные того же вида ждут
     *   вместе с ней (порядок правок важен: следующая может опираться на предыдущую).
     * — Отправки двух проектов не начинаются одновременно: репозитории скачиваются по одному.
     * — Перерыв ([fixAllowed] ложно): fix.zip не берётся вообще и агента не занимает; обычные задачи идут как всегда.
     */
    fun pickReady(entries: List<Entry>, tabBusy: (String) -> Boolean, fixBusy: (Boolean) -> Boolean, fixAllowed: () -> Boolean = { true }): List<Entry> {
        val taken = HashSet<String>() // агенты, у которых есть более ранняя задача (в очереди или уже уходит)
        val heads = HashSet<Boolean>() // очереди (false — fix.zip, true — fixit.zip), чья самая ранняя задача уже встретилась
        var starting = false           // fix.zip / fixit.zip уже уходит: вторую в этот момент не начинаем
        for (e in entries) if (e.sending) { taken.add(e.tabId); if (!e.plain) { heads.add(e.fixit); starting = true } }
        val fixOk = fixAllowed()      // false — перерыв («Агенты не должны работать»): fix.zip и fixit.zip не уходят
        val out = ArrayList<Entry>()
        for (e in entries) {
            if (e.sending) continue
            if (!e.plain && !fixOk) continue // в перерыв только ждёт: свой агент ей не закреплён, обычные задачи этого агента идут
            val free = taken.add(e.tabId)
            if (e.plain) {
                if (free && !tabBusy(e.tabId)) out.add(e)
            } else {
                if (!heads.add(e.fixit)) continue
                if (!starting && free && !tabBusy(e.tabId) && !fixBusy(e.fixit)) {
                    out.add(e)
                    starting = true
                }
            }
        }
        return out
    }
}

/**
 * Очередь задач, отправленных сундучком у задачи. Страница отдаёт задачу сюда ([submit]); оболочка либо сразу отправляет её
 * ([ClaudeTabs.sendTask]), либо держит в очереди и отправляет сама, когда агент и очередь fix.zip освободятся ([AgentRuns.tabBusy] / [AgentRuns.fixBusy]).
 * Страница в фоне засыпает, а агенты работают дальше — поэтому очередь здесь, а не в странице. Очередь переживает перезапуск приложения (SharedPreferences);
 * картинки ждущей задачи лежат файлом в filesDir/claude_queue.
 */
object ClaudeQueue {
    const val MODE_FIX = "fix"
    const val MODE_PLAIN = "plain"
    const val MODE_FIXIT = "fixit"
    const val ST_SENT = "sent"
    const val ST_QUEUED = "queued"

    private const val PREFS = "claude_queue"
    private const val KEY_ITEMS = "items"
    private const val DIR = "claude_queue"
    private const val TICK_MS = 1_500L
    private const val MAX_ITEMS = 40

    private class Item(val reqId: String, val tabId: String, val plain: Boolean, val text: String, val hasImages: Boolean, val at: Long, val resume: Boolean = false, val fixit: Boolean = false) {
        val entry = ClaudeQueueLogic.Entry(reqId, tabId, plain, fixit && !plain)
    }

    private val lock = Any()
    private val items = ArrayList<Item>()
    private var loaded = false
    @Volatile private var tabs: ClaudeTabs? = null
    @Volatile private var ctx: Context? = null
    private val handler by lazy { Handler(Looper.getMainLooper()) }
    @Volatile private var looping = false

    /** [ClaudeTabs] создан: очередь подхватывает сохранённое и начинает следить за агентами. */
    fun attach(t: ClaudeTabs, appContext: Context) {
        tabs = t
        ctx = appContext.applicationContext
        AgentSchedule.ensureLoaded(ctx)
        NetState.start(appContext)
        synchronized(lock) {
            if (!loaded) {
                loaded = true
                load()
            }
        }
        kick()
        wakeService()
    }

    /**
     * Поднять сохранённую очередь и график перерывов без вкладок Claude: свежий процесс (будильник, перезагрузка) должен знать, ждут ли задачи,
     * ещё до решения «запускать службу или нет». Вкладки при создании подхватят уже загруженное ([attach]). Дёшево: после первого раза ничего не делает.
     */
    fun preload(appContext: Context) {
        val app = appContext.applicationContext
        if (ctx == null) ctx = app
        try { AgentSchedule.ensureLoaded(app) } catch (e: Exception) { }
        synchronized(lock) {
            if (!loaded) {
                loaded = true
                load()
            }
        }
    }

    /** Есть ждущие задачи fix.zip (не уходящие прямо сейчас): если сейчас перерыв — служба должна дожить до его конца. */
    fun fixWaiting(): Boolean = synchronized(lock) { items.any { !it.plain && !it.entry.sending } }

    /** Разбудить службу переднего плана: ждущая очередь может требовать будильника на конец перерыва. Дёшево, звать откуда угодно. */
    private fun wakeService() {
        val c = ctx ?: return
        try { AgentKeepAlive.ensure(c) } catch (e: Exception) { }
    }

    /** График изменился (мост): проверить очередь сразу — перерыв мог кончиться — и пересчитать службу. */
    /** Интернет вернулся ([NetState]): проверить очередь сразу, не дожидаясь шага таймера. */
    fun netChanged() {
        handler.post { tick(); kick() }
    }

    fun scheduleChanged() {
        tick()
        kick()
        wakeService()
    }

    fun detach(t: ClaudeTabs) {
        if (tabs !== t) return
        tabs = null
        handler.removeCallbacks(loop)
        looping = false
    }

    // ---------- вызовы страницы (мост) ----------

    /**
     * Принять задачу: [ST_SENT] — ушла сразу (или уже уходит), [ST_QUEUED] — ждёт своей очереди, пустая строка — не принята.
     * Та же задача, отправленная ещё раз, вторым экземпляром не встаёт: прежняя запись заменяется (место — в конце очереди).
     */
    fun submit(t: ClaudeTabs, tabId: String?, reqId: String?, text: String?, imagesJson: String?, plain: Boolean, resume: Boolean = false, fixit: Boolean = false): String {
        val rid = reqId ?: return ""
        val tid = (tabId ?: ClaudeTab.MAIN_ID).ifEmpty { ClaudeTab.MAIN_ID }
        if (!t.canAccept(tid, rid, text)) return ""
        val body = (text ?: "").trim()
        val hasImages = !imagesJson.isNullOrBlank() && imagesJson.trim() != "[]"
        synchronized(lock) {
            val old = items.firstOrNull { it.reqId == rid }
            if (old != null) {
                if (old.entry.sending) return ST_SENT // эта задача уже уходит
                items.remove(old)
                deleteImages(rid)
            }
            if (items.size >= MAX_ITEMS) return ""
            if (hasImages && !writeImages(rid, imagesJson!!)) return ""
            items.add(Item(rid, tid, plain, body, hasImages, System.currentTimeMillis(), resume && !plain, fixit && !plain))
            persist()
        }
        if (resume && !plain) AgentRuns.supersede(rid) // красный крестик этой задачи агента больше не держит
        tick() // свободный агент и свободная очередь — задача уйдёт прямо сейчас
        kick()
        wakeService()
        return synchronized(lock) {
            val cur = items.firstOrNull { x -> x.reqId == rid }
            if (cur != null && !cur.entry.sending) ST_QUEUED else ST_SENT
        }
    }

    /** Убрать ждущую задачу из очереди (долгое нажатие на сундучок и др.). true — убрана; ушедшую уже не вернуть. */
    fun cancel(reqId: String?): Boolean {
        val rid = reqId ?: return false
        synchronized(lock) {
            val cur = items.firstOrNull { x -> x.reqId == rid } ?: return false
            if (cur.entry.sending) return false
            items.remove(cur)
            deleteImages(rid)
            persist()
        }
        kick()
        wakeService()
        return true
    }

    /** Ждущие задачи по порядку: JSON-массив [{id, tab, mode, sending}]. Страница сверяет с ним свои записи. */
    fun stateJson(): String {
        val arr = JSONArray()
        synchronized(lock) {
            for (i in items) arr.put(JSONObject().put("id", i.reqId).put("tab", i.tabId).put("mode", if (i.plain) MODE_PLAIN else if (i.fixit) MODE_FIXIT else MODE_FIX).put("sending", i.entry.sending))
        }
        return arr.toString()
    }

    /**
     * «Не ждать»: снять ожидание запусков, которые держат очередь [mode] (например, агент ответил вопросом и fix.zip не пришлёт).
     * Для fix.zip / fixit.zip — все ждущие запуски этого вида; для обычных — запуски агентов, у которых есть ждущая обычная задача.
     * Запуск, который уже скачивает fix.zip или коммитит, не снимается. Возвращает, сколько запусков снято.
     */
    fun release(mode: String?): Int {
        val n = if (mode == MODE_PLAIN) {
            val waiting = synchronized(lock) { items.filter { it.plain && !it.entry.sending }.map { it.tabId }.toSet() }
            AgentRuns.releaseWaiting { it.tabId in waiting }
        } else {
            val fixit = mode == MODE_FIXIT
            AgentRuns.releaseWaiting { !it.plain && it.fixit == fixit }
        }
        if (n > 0) { tick(); kick() }
        return n
    }

    // ---------- ход очереди ----------

    private val loop = object : Runnable {
        override fun run() {
            tick()
            val more = synchronized(lock) { items.isNotEmpty() }
            if (more && tabs != null) handler.postDelayed(this, TICK_MS) else looping = false
        }
    }

    /** Запустить опрос, если в очереди что-то есть. Звать из любого потока. */
    private fun kick() {
        if (tabs == null) return
        val need = synchronized(lock) { items.isNotEmpty() }
        if (!need || looping) return
        looping = true
        handler.postDelayed(loop, TICK_MS)
    }

    private fun tick() {
        val t = tabs ?: return
        val now = System.currentTimeMillis()
        val ready: List<Item> = synchronized(lock) {
            if (items.isEmpty()) return
            if (!NetState.online(ctx)) return // нет интернета: все задачи ждут, агентам ничего не уходит
            val byReq = items.associateBy { it.entry }
            val picked = ClaudeQueueLogic.pickReady(items.map { it.entry }, { AgentRuns.tabBusy(it, now) }, { AgentRuns.fixBusy(now, it) }, { !AgentSchedule.isRest(now) })
            picked.forEach { it.sending = true }
            picked.mapNotNull { byReq[it] }
        }
        for (i in ready) dispatch(t, i)
    }

    /** Отправка в отдельном потоке (чтение картинок, скачивание архива); запись остаётся в очереди «уходящей», пока агент не получит запуск. */
    private fun dispatch(t: ClaudeTabs, i: Item) {
        Thread {
            var ok = false
            try {
                if (!NetState.online(ctx)) { // связь пропала между решением об отправке и самой отправкой: задача остаётся в очереди
                    i.entry.sending = false
                    return@Thread
                }
                val images = if (i.hasImages) readImages(i.reqId) else null
                ok = t.sendTask(i.tabId, i.reqId, i.text, images, i.plain, i.resume, i.fixit)
            } catch (e: Exception) {
                ok = false
            }
            if (!ok && !NetState.online(ctx)) { // отказ из-за пропавшей сети — не ошибка задачи: ждёт интернета в очереди
                i.entry.sending = false
                return@Thread
            }
            if (!ok) ClaudeTaskResults.add(i.reqId, false, "не удалось отправить задачу из очереди")
            synchronized(lock) {
                items.remove(i)
                persist()
            }
            deleteImages(i.reqId)
        }.start()
    }

    // ---------- хранение ----------

    private fun dir(): File? = ctx?.let { File(it.filesDir, DIR).also { d -> d.mkdirs() } }
    private fun imgFile(reqId: String): File? = dir()?.let { File(it, "$reqId.json") }

    private fun writeImages(reqId: String, json: String): Boolean = try {
        val f = imgFile(reqId)
        if (f == null) false else { f.writeText(json, Charsets.UTF_8); true }
    } catch (e: Exception) { false }

    private fun readImages(reqId: String): String? = try {
        imgFile(reqId)?.takeIf { it.exists() }?.readText(Charsets.UTF_8)
    } catch (e: Exception) { null }

    private fun deleteImages(reqId: String) {
        try { imgFile(reqId)?.delete() } catch (e: Exception) { }
    }

    /** Под замком. */
    private fun persist() {
        val c = ctx ?: return
        val arr = JSONArray()
        for (i in items) arr.put(JSONObject().put("id", i.reqId).put("tab", i.tabId).put("plain", i.plain).put("text", i.text).put("img", i.hasImages).put("at", i.at).put("resume", i.resume).put("fixit", i.fixit))
        try { c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_ITEMS, arr.toString()).apply() } catch (e: Exception) { }
    }

    /** Под замком. Запись, которая уходила в момент закрытия приложения, встаёт в очередь снова. */
    private fun load() {
        val c = ctx ?: return
        try {
            val raw = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_ITEMS, "") ?: ""
            if (raw.isEmpty()) return
            val arr = JSONArray(raw)
            for (n in 0 until arr.length()) {
                val o = arr.optJSONObject(n) ?: continue
                val id = o.optString("id", "")
                val text = o.optString("text", "")
                if (id.isEmpty() || text.isEmpty() || items.any { it.reqId == id }) continue
                items.add(Item(id, o.optString("tab", ClaudeTab.MAIN_ID).ifEmpty { ClaudeTab.MAIN_ID }, o.optBoolean("plain", false), text, o.optBoolean("img", false), o.optLong("at", 0L), o.optBoolean("resume", false), o.optBoolean("fixit", false)))
            }
        } catch (e: Exception) { }
    }
}
