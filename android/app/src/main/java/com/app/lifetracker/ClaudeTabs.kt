package com.app.lifetracker
// Версия: 3.8 (18.12) — companion [idsInOrder]: список вкладок по порядку для оболочки ([AgentInbox] 3.0). Откат: ClaudeTabs.kt прежней версии.
// Версия: 3.7 (13.12) — [attachRepo] с флагом `fixit` (выбор архива на кнопке «ящик со стрелкой»). Откат: ClaudeTabs.kt 3.6.
// Версия: 3.6 (12.12) — [sendTask] с fixit = true (задача проекта swipeglide): скачивается архив репозитория swipeglide (адрес из настроек блока «Автокоммит fixit.zip»), агента просят отдать fixit.zip ([ClaudeTaskChats.FIXIT_NOTE] / [ClaudeTaskChats.RESUME_TEXT_FIXIT]); запуск в острове помечается fixit. Нет owner / repo — понятная ошибка. Откат: ClaudeTabs.kt 3.5.
// Версия: 3.5 (07.12) — [sendTask]: архив репозитория скачивается с повторами ([downloadRetrying]); один сбой связи больше не убивает отправку «доделать в том же диалоге». Откат: ClaudeTabs.kt 3.4.
// Версия: 3.4 (06.12) — причина «нет токенов» в [sendScheduledHello] берётся из [AgentHelloSchedule.WHY_NO_TOKENS]: по ней расписание откладывает «Привет» агенту без токенов. Откат: ClaudeTabs.kt 3.3.
// Версия: 3.3 (05.12) — остановка «токены кончились» отключает автопродление запуска ([AgentRuns.Run.autoRenew]): задачу теперь ставит в очередь «ждёт агента N» страница (my.js 169.9) и в назначенное время отправляет в тот же диалог со свежим архивом; «Дальше» от автопродления в этот же момент мешало бы. Откат: ClaudeTabs.kt 3.2.
// Версия: 3.2 (04.12) — нет интернета ([NetState]): [sendTask] задачу не принимает, «Привет» (всем и по расписанию) не отправляется — расписание повторит проход, когда сеть вернётся. Откат: ClaudeTabs.kt 3.1.
// Версия: 2.10 (03.12)
// Версия: 3.1 (02.12) — «доделать в том же диалоге» (+N+ у задачи): [sendTask] получил признак `resume` — задача fix.zip уходит не в новый чат, а в прежний чат этого агента ([ClaudeTaskChats]) с текстом «Доделай работу…» и свежим архивом; остановленные запуски задачи закрываются ([AgentRuns.supersede]). Остановка «токены кончились» запоминается для страницы ([AgentRuns.onTokenStop] → [ClaudeTaskChats.noteStop]). Откат: ClaudeTabs.kt 3.0.
// Версия: 3.0 (01.12) — вкладки принадлежат процессу, а не окну (ТЗ «Привет без открытого приложения», 3.1–3.2): конструктор берёт контекст приложения вместо MainActivity и FrameLayout окна, создаёт и держит [ClaudeRuntime]; поток интерфейса — [ClaudeRuntime.ui]; окно подключается через [onWindowAdopted] / [onWindowReleased] (вкладки не уничтожаются вместе с окном); в [sendTask] исключение из экономии батареи спрашивается только при открытом окне, остров — через контекст приложения. Откат: ClaudeTabs.kt 2.9.
// Версия: 2.9 (01.12) — «Привет» по расписанию ([AgentHelloSchedule]): [helloAgentIds] и [sendScheduledHello] (проход по всем агентам: занятым и без токенов «Привет» откладывается, остальным уходит принудительно), расписание подключается в init и отключается в destroy. Откат: ClaudeTabs.kt 2.8.
// Версия: 2.8 (01.12) — [onAppHidden] / [onAppVisible]: свёрнутое приложение — страницы агентов с работой переезжают в окно-насест (ClaudeTab 3.9). Откат: ClaudeTabs.kt 2.7.
// Версия: 2.7 (30.11) — агент, у которого кончились токены ([AgentRuns.tokensOutUntil]): «Привет» ему не шлётся (в `skipped`), в [helloState] приходит `tok`. Откат: ClaudeTabs.kt 2.6.
// Версия: 2.6 (30.11) — [attachRepo]: «ящик со стрелкой» нижнего ряда — архив репозитория в ТЕКУЩИЙ диалог текущей вкладки (ClaudeTab.attachRepo). Откат: ClaudeTabs.kt 2.5.
// Версия: 2.5 (29.11) — «Привет» всем агентам: [sendHelloAll] (уходит в новый чат каждого свободного агента как «Обычная задача», запуска и занятости нет) и [helloState] для второго экрана вкладки Claude; окна токенов от «Привета» ([AgentHello]) переживают перезапуск приложения. Откат: ClaudeTabs.kt 2.4.
// Версия: 2.4 (29.11) — AgentRuns.restore: не закоммиченные запуски fix.zip поднимаются после перезапуска приложения и держат очередь fix.zip. Откат: ClaudeTabs.kt 2.3.
// Версия: 2.3 (29.11) — работа в фоне: в init подключается AgentKeepAlive (служба переднего плана, процессор и будильник на время работы агентов), при первой отправке задачи один раз показывается системное окно «Не ограничивать работу в фоне». Откат: ClaudeTabs.kt 2.2.
// Версия: 2.2 (28.11) — очередь задач: [canAccept] (задача годится к отправке — проверка до постановки в очередь), очередь ClaudeQueue подключается в init и отключается в destroy. Откат: ClaudeTabs.kt 2.1.
// Версия: 2.1 (28.11) — обычная задача тоже получает плашку агента в острове (один шаг «Claude думает», затем галочка). Откат: ClaudeTabs.kt 2.0.
// Версия: 2.0 (28.11)
// Версия: 1.5 (28.11) — [sendTask] с plain = true («Обычная задача»): архив репозитория не скачивается, плашка агента не заводится, в чат уходят только текст и картинки. Откат: ClaudeTabs.kt 1.4.
// Версия: 1.4 (27.11) — [sendTask]: задача, которая уже отправляется (тот же id), второй раз не принимается (ClaudeTaskResults.begin). Откат: ClaudeTabs.kt 1.3.
// Версия: 1.3 (25.11) — [sendTask] принимает картинки задачи ([imagesJson]): они сохраняются в кэш ([ClaudeTaskImages]) и уходят в чат вместе с архивом. Откат: ClaudeTabs.kt 1.2.
// Версия: 1.2 (25.11) — `numberOf` (номер вкладки = номер агента) и запуск плашки агента в острове при отправке задачи (AgentRuns.start). Откат: ClaudeTabs.kt 1.1.
// Версия: 1.1 (24.11) — [sendTask]: задача из сундучка уходит в НОВЫЙ диалог указанной вкладки, не меняя текущую вкладку (скачивание архива в фоне — ClaudeTask.kt, отправка — ClaudeTab.enqueueTask). Откат: ClaudeTabs.kt 1.0.
// Версия: 1.0 (24.11) — несколько вкладок Claude: диспетчер экземпляров [ClaudeTab]. Вкладка «main» — прежняя (общий вход приложения), остальные создаются кнопкой «+» ряда внутри вкладки Claude (claudetab.js), каждая со своим входом (профиль WebView). Методы повторяют [ClaudeTab]: вызовы моста claude* и MainActivity идут к ТЕКУЩЕЙ вкладке ([select]).

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

class ClaudeTabs(private val appCtx: Context) {

    companion object {
        private const val PREFS = "claude_tabs"
        private const val KEY_IDS = "ids"
        private val ID_RE = Regex("^[a-z0-9]{1,24}$")
        /** Сколько «Приветов» по расписанию отправляется одновременно. */
        private const val HELLO_PARALLEL = 2
        private val REQ_RE = Regex("^[A-Za-z0-9]{1,64}$")
        private const val MAX_TASK_CHARS = 100_000
        @Volatile private var inst: ClaudeTabs? = null

        /** Круг с треугольником в острове: отправить «Далее» в чат агента (вкладки Claude) [tabId]. Звать из любого потока. */
        fun continueAgent(tabId: String) { inst?.continueTask(tabId) }

        /**
         * Все вкладки Claude по порядку («main», дальше по порядку создания): i-я вкладка — агент i + 1 (тот же порядок, что у `tabIds()` страницы).
         * Оболочка берёт отсюда вкладку для запроса агенту со второго устройства, пока страница не прислала свой список ([AgentInbox]).
         */
        fun idsInOrder(ctx: Context): List<String> {
            val saved = (ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_IDS, "") ?: "")
                .split(",").map { it.trim() }.filter { ID_RE.matches(it) }.distinct()
            return listOf(ClaudeTab.MAIN_ID) + saved
        }

        /** Номер вкладки Claude в её ряду (1 — «main», дальше по порядку создания) — это и есть «номер агента» в острове. */
        fun numberOf(ctx: Context, id: String): Int {
            if (id == ClaudeTab.MAIN_ID) return 1
            val ids = (ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_IDS, "") ?: "")
                .split(",").map { it.trim() }.filter { ID_RE.matches(it) }.distinct()
            val i = ids.indexOf(id)
            return if (i < 0) 1 else i + 2
        }
    }

    private val prefs = appCtx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private val tabs = LinkedHashMap<String, ClaudeTab>()
    @Volatile private var curId = ClaudeTab.MAIN_ID
    private var kb = 0
    private var holesSpec: String? = null

    init {
        tabs[ClaudeTab.MAIN_ID] = ClaudeTab(appCtx, ClaudeTab.MAIN_ID)
        inst = this
        AgentRuns.restore(object : AgentRuns.PendingStore { // запуски fix.zip, не доведённые до коммита, переживают перезапуск приложения
            private val sp = appCtx.getSharedPreferences("agent_pending_fix", Context.MODE_PRIVATE)
            override fun load(): String = sp.getString("runs", "") ?: ""
            override fun save(data: String) { sp.edit().putString("runs", data).apply() }
        })
        AgentHello.attach(object : AgentHello.Store { // окна токенов от «Привета» переживают перезапуск приложения
            private val sp = appCtx.getSharedPreferences("agent_hello", Context.MODE_PRIVATE)
            override fun load(): String = sp.getString("tabs", "") ?: ""
            override fun save(data: String) { sp.edit().putString("tabs", data).apply() }
        })
        AgentRuns.onTokenStop = { r ->
            r.autoRenew = false // страница ставит задачу «ждёт агента N» на время сброса токенов и сама отправит её в тот же диалог со свежим архивом — «Дальше» от автопродления не нужно
            ClaudeTaskChats.noteStop(appCtx, r.reqId, r.tabId, numberOf(appCtx, r.tabId))
        } // красный крестик у задачи → страница ставит +N+ и ставит задачу в очередь «ждёт агента N»
        ClaudeQueue.attach(this, appCtx)
        AgentKeepAlive.attach(appCtx)
        AgentHelloSchedule.attach(this, appCtx) // «Привет» по расписанию: будильник, догон пропущенного, опрос
    }

    /** Отправить «Далее» в текущий чат вкладки [id]; плашка агента снова «идёт», когда отправка удалась. */
    fun continueTask(id: String) {
        val tab = synchronized(this) { tabs[id] } ?: return
        ClaudeRuntime.ui { tab.continueTask() }
    }

    @Synchronized private fun cur(): ClaudeTab = tabs[curId] ?: tabs.getValue(ClaudeTab.MAIN_ID)

    @Synchronized private fun savedIds(): List<String> =
        (prefs.getString(KEY_IDS, "") ?: "").split(",").map { it.trim() }.filter { ID_RE.matches(it) }.distinct()

    @Synchronized private fun saveIds(ids: List<String>) {
        prefs.edit().putString(KEY_IDS, ids.joinToString(",")).apply()
    }

    @Synchronized private fun obtain(id: String): ClaudeTab? {
        tabs[id]?.let { return it }
        if (id == ClaudeTab.MAIN_ID || !ID_RE.matches(id)) return null
        val t = ClaudeTab(appCtx, id)
        if (kb > 0) t.setKeyboardInset(kb)
        holesSpec?.let { t.setHoles(it) }
        tabs[id] = t
        return t
    }

    /** Отдельный вход на вкладку возможен (WebView с профилями). Иначе «+» новых вкладок не создаёт. */
    fun supported(): Boolean = ClaudeTab.profilesSupported()

    /** Сделать вкладку [id] текущей (создаётся при первом обращении). Прежняя текущая прячется. */
    @Synchronized fun select(id: String?): Boolean {
        val want = (id ?: ClaudeTab.MAIN_ID).ifEmpty { ClaudeTab.MAIN_ID }
        if (want != ClaudeTab.MAIN_ID && !supported()) return false
        val t = obtain(want) ?: return false
        val prev = cur()
        curId = want
        // Выбор вступает в силу сразу (страница тут же читает claudeGetState), прятать прежнюю вкладку — в потоке интерфейса, до следующего claudeShow.
        if (prev !== t) ClaudeRuntime.ui { prev.hide() }
        if (want != ClaudeTab.MAIN_ID) {
            val ids = savedIds()
            if (want !in ids) saveIds(ids + want)
        }
        return true
    }

    /** Годится ли задача к отправке (то же, что проверяет [sendTask]): id задачи, текст, вкладка Claude. Для очереди — отказать сразу, а не при отправке. */
    fun canAccept(id: String?, reqId: String?, text: String?): Boolean {
        val rid = reqId ?: return false
        if (!REQ_RE.matches(rid)) return false
        if ((text ?: "").trim().isEmpty()) return false
        val want = (id ?: ClaudeTab.MAIN_ID).ifEmpty { ClaudeTab.MAIN_ID }
        return synchronized(this) { want == ClaudeTab.MAIN_ID || (supported() && want in savedIds()) }
    }

    /**
     * Сундучок у задачи: в фоне скачать свежий архив репозитория и отправить его вместе с текстом [text] в новый диалог вкладки [id]
     * (текущая вкладка не меняется). true — задача принята; итог (успех/причина сбоя) страница забирает через [ClaudeTaskResults] по [reqId].
     */
    fun sendTask(id: String?, reqId: String?, text: String?, imagesJson: String? = null, plain: Boolean = false, resume: Boolean = false, fixit: Boolean = false): Boolean {
        val rid = reqId ?: return false
        if (!REQ_RE.matches(rid)) return false
        if (!NetState.online(appCtx)) return false // нет интернета: агенту задачу не отправляем (очередь ждёт сети, страница скажет об этом)
        var body = (text ?: "").trim().take(MAX_TASK_CHARS)
        if (body.isEmpty()) return false
        val want = (id ?: ClaudeTab.MAIN_ID).ifEmpty { ClaudeTab.MAIN_ID }
        val tab: ClaudeTab = synchronized(this) {
            if (want != ClaudeTab.MAIN_ID && (!supported() || want !in savedIds())) return false
            obtain(want) ?: return false
        }
        if (!ClaudeTaskResults.begin(rid)) return true // эта задача уже отправляется: вторую отправку не ставим
        // доделать в том же диалоге: чат этой задачи у этого же агента известен — идём в него с коротким текстом (задача там уже есть); иначе — как новая задача
        var resumePath: String? = null
        var imgJson = imagesJson
        if (resume && !plain) {
            val ch = try { ClaudeTaskChats.get(appCtx, rid) } catch (e: Exception) { null }
            if (ch != null && ch.tabId == want) {
                resumePath = ch.path
                body = if (fixit) ClaudeTaskChats.RESUME_TEXT_FIXIT else ClaudeTaskChats.RESUME_TEXT
                imgJson = null // картинки задачи в том чате уже есть
            }
            AgentRuns.supersede(rid) // остановленный запуск этой задачи (красный крестик) больше не держит агента и очередь
        }
        if (fixit && !plain && resumePath == null) body = (body + "\n\n" + ClaudeTaskChats.FIXIT_NOTE).take(MAX_TASK_CHARS + 600) // новая задача swipeglide: имя архива-ответа — fixit.zip
        AgentRuns.start(want, rid, plain = plain, fixit = fixit && !plain) // плашка агента в острове: шаг 1; у обычной задачи один шаг — «Claude думает», потом галочка
        InAppIsland.ensureBackground(appCtx)
        // один раз: без исключения из экономии батареи Doze замораживает агентов при долгом простое экрана; системное окно — только при открытом окне приложения
        val win = ClaudeRuntime.window
        if (win != null) ClaudeRuntime.ui { try { AgentKeepAlive.askBatteryExemptionOnce(win.activity) } catch (e: Exception) { } }
        Thread {
            try {
                val images = try {
                    ClaudeTaskImages.save(appCtx.cacheDir, rid, imgJson)
                } catch (e: Exception) {
                    ClaudeTaskResults.add(rid, false, "не удалось принять картинки задачи: " + (e.message ?: "ошибка"))
                    return@Thread
                }
                // fixit.zip: архив репозитория swipeglide (адрес из настроек); bible-tracker скачивается как раньше
                val zipUrl: String = if (fixit && !plain) {
                    AutoCommit.fixitArchiveUrl(appCtx) ?: run {
                        images.forEach { try { it.file.delete() } catch (x: Exception) { } }
                        ClaudeTaskResults.add(rid, false, "в блоке «Автокоммит fixit.zip (swipeglide)» не заданы owner и repo")
                        return@Thread
                    }
                } else ClaudeTaskZip.URL_MAIN
                val zip: File? = if (plain) null else try {
                    ClaudeTaskZip.downloadRetrying(appCtx.cacheDir, rid, url = zipUrl)
                } catch (e: Exception) {
                    images.forEach { try { it.file.delete() } catch (x: Exception) { } }
                    ClaudeTaskResults.add(rid, false, "не удалось скачать репозиторий: " + (e.message ?: "нет сети"))
                    return@Thread
                }
                ClaudeRuntime.ui { tab.enqueueTask(rid, body, zip, images, plain, resumePath, fixit && !plain) }
            } catch (e: Exception) {
                ClaudeTaskResults.add(rid, false, "не удалось отправить: " + (e.message ?: "ошибка"))
            }
        }.start()
        return true
    }

    /** Все агенты: «main» и добавленные вкладки (если WebView умеет отдельные входы). */
    private fun agentIds(): List<String> =
        synchronized(this) { if (supported()) listOf(ClaudeTab.MAIN_ID) + savedIds() else listOf(ClaudeTab.MAIN_ID) }

    /**
     * «Отправить всем «Привет»»: каждому агенту в новый чат уходит «Привет» («Обычная задача» без архива и без автокоммита), но агент
     * не занимается — плашки в острове и занятости нет. Зато у него сразу идёт окно токенов 5 ч 1 мин ([AgentHello]).
     * Не отправляется: агенту, который работает над задачей; агенту, у которого окно токенов уже идёт (его начала «Привет» не сдвигает),
     * и агентам из [skipJson] — JSON-массив id вкладок, которым страница уже давала задачу в последние 5 ч 1 мин (их окно началось с задачи).
     * Возвращает JSON `{"sent":[id],"busy":[id],"active":[id],"skipped":[id]}`; итог каждой отправки видно в [helloState].
     */
    fun sendHelloAll(skipJson: String?): String {
        val now = System.currentTimeMillis()
        val skip = HashSet<String>()
        try {
            val arr = JSONArray(skipJson ?: "[]")
            for (i in 0 until arr.length()) { val v = arr.optString(i, ""); if (ID_RE.matches(v) || v == ClaudeTab.MAIN_ID) skip.add(v) }
        } catch (e: Exception) { }
        val sent = JSONArray(); val busy = JSONArray(); val active = JSONArray(); val skipped = JSONArray()
        if (!NetState.online(appCtx)) return JSONObject().put("sent", sent).put("busy", busy).put("active", active).put("skipped", skipped).put("offline", true).toString()
        for (id in agentIds()) {
            when {
                id in skip -> skipped.put(id)
                AgentRuns.tokensOutUntil(id, now) > 0L -> skipped.put(id)
                AgentHello.windowEnd(id, now) > 0L -> active.put(id)
                AgentRuns.tabBusy(id, now) -> busy.put(id)
                else -> {
                    val tab = synchronized(this) { obtain(id) }
                    val rid = AgentHello.newReqId(id, now)
                    if (tab != null) {
                        if (AgentHello.begin(id, rid, now)) {
                            ClaudeRuntime.ui { tab.enqueueTask(rid, AgentHello.TEXT, null, emptyList(), true) }
                            sent.put(id)
                        } else active.put(id) // «Привет» этому агенту уже отправляется
                    }
                }
            }
        }
        return JSONObject().put("sent", sent).put("busy", busy).put("active", active).put("skipped", skipped).toString()
    }

    /** Id всех агентов (вкладок Claude) — для расписания «Привета». */
    fun helloAgentIds(): List<String> = agentIds()

    /**
     * Один проход «Привета» по расписанию ([AgentHelloSchedule]): каждому агенту из [skip]-дополнения, кому сейчас можно, в новый чат уходит «Привет»
     * (принудительно: даже если окно токенов уже идёт). Не трогаются: агенты из [skip] (уже получили или недавно пробовали), агент, у которого «Привет»
     * ещё отправляется, у которого кончились токены или который работает над задачей — их причина попадает в [HelloPass.wait], и расписание повторит проход.
     */
    fun sendScheduledHello(skip: Set<String>): HelloPass {
        val now = System.currentTimeMillis()
        val started = ArrayList<String>()
        val wait = LinkedHashMap<String, String>()
        // «Привет» уходит не всем сразу: десять страниц claude.ai, загружаемых разом при погашенном экране, не успевают собраться — часть отправок срывалась по времени
        var inFlight = agentIds().count { AgentHello.isPending(it, now) }
        val offline = !NetState.online(appCtx) // нет интернета: «Привет» не уходит, расписание повторит проход, когда сеть вернётся
        for (id in agentIds()) {
            if (id in skip) continue
            if (offline && !AgentHello.isPending(id, now)) {
                wait[id] = "нет интернета"
            } else if (AgentHello.isPending(id, now)) {
                wait[id] = "отправляется"
            } else if (AgentRuns.tokensOutUntil(id, now) > 0L) {
                wait[id] = AgentHelloSchedule.WHY_NO_TOKENS
            } else if (AgentRuns.tabBusy(id, now)) {
                wait[id] = "работает над задачей"
            } else if (inFlight >= HELLO_PARALLEL) {
                wait[id] = "в очереди"
            } else {
                val tab = synchronized(this) { obtain(id) }
                val rid = AgentHello.newReqId(id, now)
                if (tab == null) {
                    wait[id] = "вкладка недоступна"
                } else if (AgentHello.begin(id, rid, now, true)) {
                    ClaudeRuntime.ui { tab.enqueueTask(rid, AgentHello.TEXT, null, emptyList(), true) }
                    started.add(id)
                    inFlight++
                } else {
                    wait[id] = "отправляется"
                }
            }
        }
        return HelloPass(started, wait)
    }

    /** Скачать архив репозитория и прикрепить его в открытом чате текущей вкладки (сообщение не отправляется). Поток интерфейса. */
    fun attachRepo(fixit: Boolean = false): Boolean = cur().attachRepo(fixit)

    /** Состояние «Привета» по агентам для второго экрана вкладки: см. [AgentHello.stateJson]. */
    fun helloState(): String {
        val now = System.currentTimeMillis()
        return AgentHello.stateJson(agentIds(), { AgentRuns.tabBusy(it, now) }, now, { AgentRuns.tokensOutUntil(it, now) })
    }

    /** Закрыть вкладку насовсем вместе с её входом. «main» удалить нельзя. */
    @Synchronized fun remove(id: String?) {
        val rid = id ?: return
        if (rid == ClaudeTab.MAIN_ID || !ID_RE.matches(rid)) return
        val t = tabs.remove(rid) ?: ClaudeTab(appCtx, rid)
        t.hide()
        t.purge()
        saveIds(savedIds().filter { it != rid })
        AgentHello.forget(rid)
        if (curId == rid) curId = ClaudeTab.MAIN_ID
    }

    val isVisible: Boolean get() = synchronized(this) { tabs.values.any { it.isVisible } }

    @Synchronized fun canGoBack(): Boolean = tabs.values.firstOrNull { it.isVisible }?.canGoBack() == true
    @Synchronized fun goBack() { tabs.values.firstOrNull { it.isVisible }?.goBack() }

    /** При запуске: вкладки с включённым «Авто» поднимаются в фоне и без захода на вкладку. */
    @Synchronized fun startIfEnabled() {
        tabs.getValue(ClaudeTab.MAIN_ID).startIfEnabled()
        if (!supported()) return
        for (id in savedIds()) obtain(id)?.startIfEnabled()
    }

    @Synchronized fun show(x: Double, y: Double, w: Double, h: Double) { cur().show(x, y, w, h) }

    @Synchronized fun setKeyboardInset(px: Int) {
        kb = px
        tabs.values.forEach { it.setKeyboardInset(px) }
    }

    @Synchronized fun setHoles(spec: String?) {
        holesSpec = spec
        tabs.values.forEach { it.setHoles(spec) }
    }

    @Synchronized fun hide() { tabs.values.forEach { it.hide() } }
    @Synchronized fun reload() { cur().reload() }
    @Synchronized fun goHome() { cur().goHome() }
    @Synchronized fun setAuto(enabled: Boolean, text: String?) { cur().setAuto(enabled, text) }
    @Synchronized fun armTimer(minutes: Int) { cur().armTimer(minutes) }
    @Synchronized fun disarm() { cur().disarm() }
    @Synchronized fun sendNow() { cur().sendNow() }
    @Synchronized fun stateJson(): String = cur().stateJson()
    @Synchronized fun pause() { tabs.values.forEach { it.pause() } }
    /** MainActivity.onStop: окно приложения больше не рисуется. */
    @Synchronized fun onAppHidden() { ClaudeTab.appHidden = true; tabs.values.forEach { it.onAppHidden() } }
    /** MainActivity.onStart: приложение снова на экране. */
    @Synchronized fun onAppVisible() { ClaudeTab.appHidden = false; tabs.values.forEach { it.onAppVisible() } }
    /**
     * Открылось окно приложения ([ClaudeRuntime.adopt]): уже существующие вкладки подхватываются — их WebView остаются теми же (страница и идущая отправка не теряются).
     * Вкладка, чей WebView сидит в окне-насесте, вернётся на место, когда приложение станет видимым ([onAppVisible]).
     */
    @Synchronized fun onWindowAdopted() {
        kb = 0
        holesSpec = null
        tabs.values.forEach { it.onWindowAdopted() }
    }

    /** Окно приложения уничтожено ([ClaudeRuntime.release]): вкладки живут дальше без окна — их WebView уходят в окно-насест. */
    @Synchronized fun onWindowReleased() {
        kb = 0
        holesSpec = null
        tabs.values.forEach { it.onWindowReleased() }
    }

    /** Процесс закрывает вкладки насовсем (в обычной работе не зовётся: окно приложения вкладки больше НЕ уничтожает). */
    @Synchronized fun destroy() {
        ClaudeQueue.detach(this)
        AgentHelloSchedule.detach(this)
        tabs.values.forEach { it.destroy() }
    }
}
