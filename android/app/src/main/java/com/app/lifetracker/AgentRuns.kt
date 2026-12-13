package com.app.lifetracker
// Версия: 6.0 (13.12)
// Версия: 5.1 (12.12) — запуск знает свой вид ([Run.fixit]): задача проекта swipeglide ждёт и принимает `fixit.zip` вместо `fix.zip` (шаг 3 называется «fixit.zip»); в остальном ведёт себя как fix.zip (очередь, ожидание, +N+, пауза после коммита). [awaitingFixit] / [peekFixit] подсказывают странице и перехвату скачивания, какой архив ждать. Откат: AgentRuns.kt 5.0.
// Версия: 5.0 (11.12)
// Версия: 4.2 (07.12) — [resolveUncommitted]: успешный коммит fix.zip снимает красные плашки «!» (ошибка после «Claude думает», fix.zip мог не закоммититься) той же вкладки, а ручной коммит из «Загрузок» — всех: они больше не висят и не держат очередь fix.zip. Откат: AgentRuns.kt 4.1.
// Версия: 4.1 (07.12) — красный крестик «токены кончились» сам закрывается через [TOKEN_STOP_CLOSE_MS] (10 с): уходит из острова и перестаёт держать очередь fix.zip ([fixBusy]) — следующая задача сразу идёт другому агенту, решения человека ждать не нужно. Сам агент остаётся занятым ([tabBusy]) до времени снятия лимита: его задачу (+N+) страница доделает ему же в тот же диалог, автопродление работает как раньше. Откат: AgentRuns.kt 4.0.
// Версия: 4.0 (05.12)
// Версия: 3.6 (04.12) — [keepState]: пока страница бодрствует в фоне ради отправки задачи по часам ([TaskSendWake.holding]), служба и процессор нужны — иначе система замораживала свёрнутое приложение, не дав странице отдать задачу. Откат: AgentRuns.kt 3.5.
// Версия: 3.5 (02.12) — «+N+» не ставилось при красном крестике: остановка «токены кончились» цеплялась к САМОМУ ДАВНЕМУ запуску вкладки, который стоял на «Claude думает» (старый, завис, без задачи), а не к последней отправленной задаче; теперь берётся последний запуск fix.zip с задачей. Плюс страховка: остановка, о которой не удалось сообщить (обработчика ещё не было), отдаётся при следующем опросе страницы ([Run.stopSent]). Откат: AgentRuns.kt 3.4.
// Версия: 3.4 (02.12) — «доделать в том же диалоге» (+N+ у задачи): [onTokenStop] сообщает, что у запуска задачи кончились токены (красный крестик), а [supersede] снимает остановленные запуски задачи, когда её отправили доделывать в прежний чат (они больше не держат ни агента, ни очередь, автопродление у них выключено). Откат: AgentRuns.kt 3.3.
// Версия: 3.3 (01.12) — [awaitingFix]: подсказка странице автоскачивания (auto_fix.js 1.7), что агент вкладки ждёт fix.zip на шаге «Claude думает». Откат: AgentRuns.kt 3.2.
// Версия: 3.3 (01.12) — «Привет» по расписанию ([AgentHelloSchedule]): [keepState] учитывает расписание — пока в нём есть время, служба переднего плана держит процесс (будильник за [AgentHelloSchedule.HOT_LEAD_MS] до срабатывания, процессор — с этого момента и первые минуты запуска); [Keep] получил поля `helloAt` (ближайшее срабатывание) и `helloRun` (запуск «Привета» идёт). Откат: AgentRuns.kt 3.2.
// Версия: 3.2 (30.11) — график «Агенты не должны работать» ([AgentSchedule]): [keepState] учитывает ждущие в очереди fix.zip — пока идёт перерыв, служба переднего плана держит процесс (будильник на конец перерыва, процессор — за [KEEP_LEAD_MS] до него), а после конца ещё [QUEUE_HOT_AFTER_REST_MS], чтобы очередь успела отправить задачу при погашенном экране. Откат: AgentRuns.kt 3.1.
// Версия: 3.2 (01.12) — защита от пустого «Далее»: если после нажатия «Далее» Claude не начал писать ответ, а страница снова показывает «инструменты кончились» ([Run.fruitless]), приложение больше само не нажимает (скорее всего это токены или иная остановка, которую страница не распознала) — дальше только руками (круг в острове). Откат: AgentRuns.kt 3.1.
// Версия: 3.1 (30.11) — [tokensOutUntil]: токены кончились у АГЕНТА (вкладки) по странице чата — независимо от запусков и задач; до времени снятия лимита (со страницы, иначе окно «Привета», иначе 5 ч 1 мин) агенту нельзя отправить задачу ([ClaudeTabs.helloState] → поле `tok`, страница claudetab.js 2.12). Снимается, когда Claude снова пишет ответ или показано «Далее» / вопрос. Откат: AgentRuns.kt 3.0.
// Версия: 3.0 (29.11) — токены кончились, а время снятия лимита со страницы не прочитано: если у агента идёт окно токенов от «Привета» ([AgentHello.windowEnd]), ждём его конца (5 ч 1 мин от «Привета»), а не от остановки запуска. Прочитанное со страницы время по-прежнему важнее. Откат: AgentRuns.kt 2.9.
// Версия: 2.9 (29.11) — «Claude задал вопрос»: состояние [ST_ASK] (кружок с «?» справа от камеры; нажатие открывает вкладку агента, где ждёт вопрос). Запуск, на котором Claude остановился с вопросом (страница сообщила kind "ask"), ждёт человека: держит агента и очередь, как «Далее»; ответ человека (Claude снова пишет) или пришедший fix.zip возвращают его в работу. Откат: AgentRuns.kt 2.8.
// Версия: 2.8 (29.11)
// Версия: 2.7 (29.11) — fix.zip, который мог остаться не закоммиченным, держит очередь fix.zip: запуск, который агент уже получил (шаг «Claude думает» и дальше), но кончился ошибкой («ответ не пришёл», сбой скачивания или коммита), и запуск, потерянный при перезапуске приложения (хранится в SharedPreferences через [PendingStore], встаёт плашкой-ошибкой), не отпускают [fixBusy], пока человек не закроет плашку крестиком или не нажмёт «Не ждать» (не дольше [STOP_HOLD_MS]); пришедший позже fix.zip возрождает такой запуск ([beginFix]). Ошибка до получения задачи агентом (репозиторий) очередь не держит. Откат: AgentRuns.kt 2.6.
// Версия: 2.6 (29.11) — работа в фоне (AgentKeepAlive): [keepState] говорит службе, нужна ли она (идёт запуск / ждём «Далее» / ждём снятия лимита), нужен ли процессор прямо сейчас и когда проснуться; [onChange] будит службу при любом изменении запусков. Откат: AgentRuns.kt 2.5.
// Версия: 2.5 (28.11) — очередь задач (ClaudeQueue): `tabBusy` (агент занят), `fixBusy` (идёт задача fix.zip: от отправки до коммита), `releaseWaiting` (снять ожидание), крестик на остановленной плашке снимает её с очереди, запуск, который держит очередь, не вытесняется из списка. Откат: AgentRuns.kt 2.4.
// Версия: 2.4 (28.11) — автопродление: у запуска, остановленного токенами («Задача не выполнена») или инструментами («Далее»), есть флажок [Run.autoRenew] (по умолчанию включён, снимается кнопкой-петлёй на карточке острова). Для токенов запоминается время и дата, когда лимит снимется ([Run.resumeAt] = время из плашки страницы + минута, нет времени — 5 часов + минута); [autoRenewStep] в это время просит вкладку перезагрузить страницу (плашка могла остаться), а когда плашки лимита нет — отправить «Дальше». Выключенное автопродление отключает и автонажатие «Далее». Плашка «Бесплатные сообщения недоступны до …» больше не принимается за «ждёт Далее»: [pageState] переводит запуск из «Далее» в «токены», если страница показывает токены. Откат: AgentRuns.kt 2.3.
// Версия: 2.3 (28.11) — «Далее» нажимается само: если инструменты кончились, а fix.zip у запуска ещё не пришёл (запуск на шаге «Claude думает», не «Обычная задача»), [autoNextDue] через AUTO_NEXT_DELAY_MS говорит вкладке отправить «Далее». Если fix.zip уже пришёл (шаг 3–4 или закончено), а Claude всё равно просит «Далее» — не нажимается: архив получен и закоммичен, задача выполнена. Откат: AgentRuns.kt 2.2.
// Версия: 2.2 (28.11) — история агентов: у запуска список отметок (начал, токены/инструменты кончились, продолжил, закончил, ошибка), по каждой зовётся onMark, а historyText собирает фразу для журнала событий («Агент 2 начал работать над задачей в 09:24 и закончил в 09:30»). Откат: AgentRuns.kt 2.1.
// Версия: 2.1 (28.11) — «Обычная задача» (plain): плашка с одним шагом «Claude думает» и галочкой, когда Claude закончил ответ (без шагов репозитория, fix.zip и коммита). Откат: AgentRuns.kt 2.0.
// Версия: 2.0 (28.11)
// Версия: 1.0 (25.11) — ТЗ «прогресс агента в плавающем острове» (TASK_AGENT_ISLAND.md): состояние запусков агента Claude по четырём шагам (репозиторий → Claude думает → fix.zip → коммит) для плашки InAppIsland.

import java.text.SimpleDateFormat
import java.util.Locale
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.roundToInt

/**
 * Запуски агента Claude, которые показывает плавающий остров ([InAppIsland]). Без Android, чтобы логика проверялась JVM-тестами.
 *
 * Шаги: 1 — скачивание репозитория и передача его в чат; 2 — Claude думает; 3 — скачивание `fix.zip`; 4 — коммит архива.
 * Запуск рождается в [start] (сундучок у задачи), а если `fix.zip` пришёл сам (задачу отправляли руками во вкладке Claude) —
 * в [beginFix] сразу с шага 3. «Номер агента» — номер вкладки Claude в её ряду (считает [ClaudeTabs.numberOf]).
 * Состояния пишут разные потоки, остров читает раз в 0,5 с, поэтому изменяемые поля `@Volatile`.
 */
object AgentRuns {
    const val STEP_REPO = 1
    const val STEP_THINK = 2
    const val STEP_DOWNLOAD = 3
    const val STEP_COMMIT = 4

    const val ST_RUN = 0
    const val ST_DONE = 1
    const val ST_NOTHING = 2 // коммитить было нечего
    const val ST_ERROR = 3
    const val ST_NO_TOKENS = 4 // у Claude кончились токены: задача не выполнена (крестик)
    const val TOKENS_SEND_PREFIX = "токены кончились: " // начало ошибки send_task.js: задача не ушла из-за окна Claude Pro
    const val ST_NEXT = 5 // у Claude кончились инструменты, нужно нажать «Далее» (треугольник в круге)
    const val ST_ASK = 6 // Claude задал вопрос и ждёт ответа человека (кружок с «?»; нажатие открывает чат агента)

    const val DONE_HOLD_MS = 8_000L // «готово» висит в острове столько, потом исчезает
    const val ERROR_HOLD_MS = 10L * 60_000L // ошибка висит, пока её не закроют, но не дольше
    const val STALE_MS = 45L * 60_000L // идёт без движения дольше — считаем, что ответа не будет
    const val TOKEN_STOP_CLOSE_MS = 10_000L // красный крестик «токены кончились» висит в острове столько и закрывается сам; очередь fix.zip после этого свободна
    const val STOP_HOLD_MS = 6L * 3_600_000L // плашка, которая ждёт человека (токены / «Далее»), висит, пока её не закроют, но не дольше
    const val RESUME_GRACE_MS = 12_000L // после «Далее» страница ещё несколько секунд показывает прежнее состояние — ему не верим
    const val FIX_SETTLE_MS = 8_000L // после коммита архив ветки на GitHub обновляется не мгновенно: следующая задача fix.zip скачивает репозиторий не раньше
    const val PLAIN_IDLE_MS = 8_000L // обычная задача: ответ не идёт столько подряд — Claude закончил, плашка получает галочку
    const val AUTO_NEXT_DELAY_MS = 20_000L // «Далее» само нажимается не сразу: за это время успевает прийти fix.zip (автоскачивание → beginFix) — тогда нажимать уже не нужно
    const val AUTO_NEXT_RETRY_MS = 30_000L // не вышло нажать (например, в поле ввода чужой текст) — пробуем снова не чаще, чем раз в столько
    const val AUTO_NEXT_MAX = 20 // защита от бесконечной переписки: больше стольких автонажатий на один запуск — дальше только руками (круг в острове)
    const val RENEW_AFTER_MS = 60_000L // запас после времени, когда лимит должен сняться
    const val RENEW_FALLBACK_MS = 5L * 3_600_000L // время снятия не прочитано из страницы — ждём столько (окно лимита)
    const val RENEW_MAX_AHEAD_MS = 30L * 3_600_000L // время снятия дальше этого — считаем нераспознанным
    const val RENEW_SETTLE_MS = 20_000L // после перезагрузки страницы столько ждём, пока она покажет, снят ли лимит
    const val RENEW_RELOAD_RETRY_MS = 5L * 60_000L // лимит ещё на странице — перезагружаем не чаще, чем раз в столько
    const val RENEW_SEND_RETRY_MS = 60_000L // «Дальше» не ушло — повтор не чаще, чем раз в столько
    const val RENEW_MAX = 6 // попыток автопродления на одну остановку; потом — только руками
    const val RENEW_NONE = 0
    const val RENEW_RELOAD = 1 // перезагрузить страницу чата
    const val RENEW_SEND = 2 // отправить «Дальше»
    const val CROSS_WAIT_MAX_MS = 10L * 60_000L // чужой проект ждёт скачивания / коммита соседнего не дольше этого: зависший шаг не держит обе очереди
    private const val MAX_KEPT = 20

    // отметки в жизни запуска — из них собирается запись в журнале событий приложения
    const val M_START = 0 // начал работать
    const val M_TOKENS = 1 // кончились токены
    const val M_NEXT = 2 // кончились инструменты, нужно «Далее»
    const val M_RESUME = 3 // после остановки продолжил работу
    const val M_DONE = 4 // закончил
    const val M_NOTHING = 5 // закончил, коммитить было нечего
    const val M_ERROR = 6 // ошибка
    const val M_ASK = 7 // задал вопрос, ждёт ответа

    class Mark(val kind: Int, val at: Long)

    /** Зовётся при каждой новой отметке запуска (из любого потока); ставит [AgentHistory]. */
    @Volatile var onMark: ((Run) -> Unit)? = null

    /** Зовётся при любом заметном изменении запусков (новый запуск, смена шага, остановка, продолжение); из любого потока. Ставит [AgentKeepAlive]. */
    @Volatile var onChange: (() -> Unit)? = null

    /** Зовётся, когда у запуска задачи кончились токены (красный крестик); запуск без задачи и «Обычная задача» не в счёт. Из любого потока. */
    @Volatile var onTokenStop: ((Run) -> Unit)? = null

    private fun changed() {
        try { persist() } catch (e: Exception) { }
        try { onChange?.invoke() } catch (e: Exception) { }
    }

    // ---------- запуски, пережившие перезапуск приложения ----------

    /** Где лежат запуски fix.zip, не доведённые до коммита (SharedPreferences в приложении; в тестах — память). Строки: `reqId \t вкладка \t начало \t время`. */
    interface PendingStore {
        fun load(): String
        fun save(data: String)
    }

    @Volatile private var store: PendingStore? = null
    @Volatile private var restoredOnce = false

    /**
     * Подключить хранилище и один раз за жизнь процесса поднять из него запуски, которые не закончились до закрытия приложения.
     * Агент в чате мог дописать fix.zip, пока приложение не работало, а скачать и закоммитить его было некому — такой запуск встаёт
     * плашкой-ошибкой на шаге «Claude думает» и держит очередь fix.zip ([fixBusy]), пока человек его не закроет.
     */
    fun restore(s: PendingStore, now: Long = System.currentTimeMillis()) {
        store = s
        if (restoredOnce) return
        restoredOnce = true
        var any = false
        try {
            for (line in s.load().split('\n')) {
                val p = line.split('\t')
                if (p.size < 4) continue
                val tab = p[1]
                val at = p[3].toLongOrNull() ?: continue
                if (tab.isEmpty() || now - at >= STOP_HOLD_MS) continue
                val r = Run(seq.incrementAndGet(), tab, p[0], p[2].toLongOrNull() ?: at)
                r.fixit = p.size > 4 && p[4] == "1"
                r.step = STEP_THINK
                r.state = ST_ERROR
                r.text = "приложение перезапускалось, " + stepName(STEP_DOWNLOAD, r.fixit) + " мог не закоммититься"
                r.finishedAt = at
                r.changedAt = at
                r.restored = true
                list.add(r)
                any = true
            }
        } catch (e: Exception) { }
        if (any) changed() else try { persist() } catch (e: Exception) { }
    }

    /** Записать запуски fix.zip, которые ещё могут быть не закоммичены. Зовётся при каждом изменении запусков. */
    private fun persist() {
        val s = store ?: return
        val sb = StringBuilder()
        for (r in list) {
            if (r.plain || r.released || r.hidden) continue
            val keep = r.state == ST_RUN || r.state == ST_NO_TOKENS || r.state == ST_NEXT || r.state == ST_ASK || (r.state == ST_ERROR && r.step >= STEP_THINK)
            if (!keep) continue
            val at = if (r.state == ST_RUN) r.changedAt else r.finishedAt
            if (sb.isNotEmpty()) sb.append('\n')
            sb.append(r.reqId.filter { it.isLetterOrDigit() }).append('\t').append(r.tabId.filter { it.isLetterOrDigit() })
                .append('\t').append(r.startedAt).append('\t').append(at).append('\t').append(if (r.fixit) '1' else '0')
        }
        s.save(sb.toString())
    }

    class Run(val id: Long, val tabId: String, val reqId: String, val startedAt: Long, val plain: Boolean = false, @Volatile var fixit: Boolean = false) {
        @Volatile var step = STEP_REPO
        @Volatile var frac = -1f // доля шага 0..1; -1 — неизвестна (кольцо-загрузка)
        @Volatile var state = ST_RUN
        @Volatile var text = "" // итог: «5 файлов, a1b2c3d» или причина ошибки
        @Volatile var changedAt = startedAt
        @Volatile var finishedAt = 0L
        @Volatile var hidden = false
        @Volatile var released = false // человек снял ожидание этого запуска в очереди: он больше не держит ни агента, ни очередь
        @Volatile var restored = false // запуск восстановлен после перезапуска приложения: ответа агента мы не видели, fix.zip мог не дойти
        @Volatile var resumedAt = 0L // когда после остановки работа пошла дальше
        @Volatile var sent = false // обычная задача: сообщение ушло в чат (итог отправки пришёл)
        @Volatile var sawGen = false // обычная задача: после отправки видели, как Claude пишет ответ
        @Volatile var idleSince = 0L // обычная задача: с какого момента ответ не идёт (0 — идёт или не начинался)
        @Volatile var autoNexts = 0 // сколько раз приложение само пыталось нажать «Далее» в этом запуске
        @Volatile var genSinceResume = true // после последнего возобновления видели, как Claude пишет ответ
        @Volatile var fruitless = false // «Далее» нажали, а ответ не пошёл и страница опять просит «Далее»: само больше не нажимаем
        @Volatile var autoNextAt = 0L // когда была последняя такая попытка
        @Volatile var stopSent = false // об остановке «токены кончились» уже сообщено странице ([onTokenStop]): она ставит у задачи +N+
        @Volatile var autoRenew = true // автопродление (кнопка-петля на карточке): по умолчанию включено у любого невыполненного запуска
        @Volatile var resumeAt = 0L // токены кончились: когда можно запускать снова (мс, с датой); 0 — не ждём
        @Volatile var renewTries = 0 // попыток автопродления на текущую остановку
        @Volatile var renewAt = 0L // когда была последняя попытка
        @Volatile var renewKind = RENEW_NONE // какой была последняя попытка
        val marks = CopyOnWriteArrayList<Mark>() // отметки для истории
    }

    private val list = CopyOnWriteArrayList<Run>()
    private val seq = AtomicLong(0L)

    /** Задача ушла в работу: шаг 1. */
    fun start(tabId: String, reqId: String, now: Long = System.currentTimeMillis(), plain: Boolean = false, fixit: Boolean = false): Run {
        val r = Run(seq.incrementAndGet(), tabId, reqId, now, plain, fixit && !plain)
        if (plain) r.step = STEP_THINK // у обычной задачи один шаг — «Claude думает»
        list.add(r)
        while (list.size > MAX_KEPT) {
            // вытесняем самый давний закончивший запуск; тот, что ещё держит агента или очередь, остаётся
            val gone = list.firstOrNull { it.state != ST_RUN && it.state != ST_NO_TOKENS && it.state != ST_NEXT && it.state != ST_ASK } ?: list[0]
            list.remove(gone)
        }
        mark(r, M_START, now)
        return r
    }

    private fun mark(r: Run, kind: Int, now: Long) {
        r.marks.add(Mark(kind, now))
        try { onMark?.invoke(r) } catch (e: Exception) { }
        changed()
    }

    private fun byReq(reqId: String): Run? =
        if (reqId.isEmpty()) null else list.lastOrNull { it.reqId == reqId && it.state == ST_RUN }

    /** Итог отправки задачи в чат ([ClaudeTaskResults.add]): успех — Claude думает (шаг 2), сбой — ошибка на текущем шаге. */
    fun taskResult(reqId: String, ok: Boolean, msg: String, now: Long = System.currentTimeMillis()) {
        val r = byReq(reqId) ?: return
        if (ok) {
            r.sent = true
            r.sawGen = false
            r.idleSince = 0L
            // итог отправки мог прийти позже fix.zip (страница тормозила): запуск уже на скачивании/коммите — назад на «Claude думает» не возвращаем
            if (r.step <= STEP_THINK) setStep(r, STEP_THINK, -1f, now)
        } else if (msg.startsWith(TOKENS_SEND_PREFIX)) noTokensAtSend(r, now)
        else fail(r, msg.ifEmpty { "не удалось отправить задачу" }, now)
    }

    /**
     * Задача не ушла: после «Отправить» claude.ai показал окно «Продолжайте общаться с Claude Pro» (send_task.js закрыл его).
     * Это не сбой, а кончившиеся токены: крестик «Задача не выполнена» вместо «!». Сообщения в чате нет — «Дальше» после снятия лимита
     * слать некуда, поэтому автопродление выключено и отметка +N+ не ставится; агент помечается как ждущий токены.
     */
    private fun noTokensAtSend(r: Run, now: Long) {
        trackTokens(r.tabId, "tokens", false, now, 0L)
        r.state = ST_NO_TOKENS
        r.resumeAt = resumeTime(r.tabId, 0L, now)
        r.autoRenew = false
        r.renewTries = 0
        r.renewAt = 0L
        r.renewKind = RENEW_NONE
        r.stopSent = true
        r.text = ""
        r.finishedAt = now
        r.changedAt = now
        mark(r, M_TOKENS, now)
    }

    /**
     * Пришёл `fix.zip` из вкладки [tabId]: находим запуск, которому он принадлежит ([fixTarget]); нет такого
     * (например, задачу отправляли руками) — заводим запуск без задачи. Дальше он на шаге 3.
     * [reqHint] — id задачи, чей чат сейчас открыт на странице ([ClaudeTaskChats.reqOf]); пусто — чат не опознан.
     */
    fun beginFix(tabId: String, now: Long = System.currentTimeMillis(), reqHint: String = "", fixit: Boolean = false): Run {
        val r = fixTarget(tabId, reqHint, now, fixit) ?: start(tabId, "", now, fixit = fixit)
        r.fixit = fixit // пришёл именно этот архив — по нему и называется запуск
        if (r.state != ST_RUN) { // остановленный запуск довели руками или он доработал сам — снова идёт
            r.state = ST_RUN
            r.text = ""
            r.finishedAt = 0L
            mark(r, M_RESUME, now)
        }
        setStep(r, STEP_DOWNLOAD, -1f, now)
        return r
    }

    /** Запуск ещё ждёт свой fix.zip: идёт на шаге «Репозиторий» / «Claude думает», остановлен (токены / «Далее» / вопрос) или кончился ошибкой уже после того, как агент получил задачу. */
    private fun awaitsFix(r: Run): Boolean = !r.plain && when (r.state) {
        ST_RUN -> r.step == STEP_REPO || r.step == STEP_THINK
        ST_NO_TOKENS, ST_NEXT, ST_ASK -> true
        ST_ERROR -> r.step >= STEP_THINK
        else -> false
    }

    /**
     * Какому запуску вкладки [tabId] принадлежит пришедший fix.zip.
     * 1) Чат на странице опознан ([reqHint]) — это ровно запуск этой задачи; если он уже закоммичен, значит это ещё один fix.zip в том же чате: null (новый запуск без задачи), чужие запуски не трогаем.
     * 2) Иначе — живой запуск, который ждёт ответа и не снят человеком («Не ждать», крестик): самый давний.
     * 3) Затем запуск, итог отправки которого ещё не дошёл (шаг «Репозиторий»), и запуск, который мог остаться не закоммиченным (ошибка / перезапуск).
     * 4) В последнюю очередь — снятые вручную. Раньше брался просто самый давний запуск вкладки, в том числе закрытый крестиком или снятый кнопкой «Не ждать»:
     *    он забирал fix.zip следующей задачи, а сама задача оставалась на шаге «Claude думает» и держала очередь, пока не истекали 45 минут.
     */
    private fun fixTarget(tabId: String, reqHint: String, now: Long, fixit: Boolean? = null): Run? {
        val all = list.filter { !it.plain && it.tabId == tabId }
        if (reqHint.isNotEmpty()) return all.lastOrNull { it.reqId == reqHint && awaitsFix(it) }
        val mine = all.filter { fixit == null || it.fixit == fixit } // чат не опознан: архив одного проекта не забирает запуск другого
        mine.firstOrNull {
            !it.released && ((it.state == ST_RUN && it.step == STEP_THINK) ||
                (!it.hidden && (it.state == ST_NO_TOKENS || it.state == ST_NEXT || it.state == ST_ASK)))
        }?.let { return it }
        mine.firstOrNull { !it.released && it.state == ST_RUN && it.step == STEP_REPO && it.reqId.isNotEmpty() }?.let { return it }
        mine.firstOrNull { uncommitted(it, now) }?.let { return it }
        return mine.firstOrNull { it.state != ST_ERROR && awaitsFix(it) }
    }

    /**
     * Состояние чата вкладки [tabId] (assets/claude/agent_state.js): [kind] — "tokens" (токены кончились), "tools" (инструменты кончились,
     * ждёт «Далее») или "" (ничего); [gen] — Claude пишет ответ. Запуск, который ждал ответа (шаг 2), встаёт на «не выполнена» / «Далее»;
     * остановленный запуск, у которого ответ снова пошёл (человек нажал сам или сработала автоотправка), опять «идёт». [kind] "ask" — Claude закончил ответ вопросом: запуск встаёт на «задал вопрос» ([ST_ASK]),
     * пока человек не ответит (Claude снова пишет → «идёт») или не придёт fix.zip.
     */
    fun pageState(tabId: String, kind: String, gen: Boolean, now: Long = System.currentTimeMillis(), resetAt: Long = 0L) {
        trackTokens(tabId, kind, gen, now, resetAt)
        if (gen) {
            list.firstOrNull { it.tabId == tabId && (it.state == ST_NO_TOKENS || it.state == ST_NEXT || it.state == ST_ASK) }?.let { resume(it, now) }
            for (r in list) if (r.tabId == tabId) { r.genSinceResume = true; r.fruitless = false }
            // обычная задача: Claude пишет ответ — запоминаем это, «простой» сбрасывается
            for (r in list) if (r.plain && r.tabId == tabId && r.state == ST_RUN && r.sent) {
                r.sawGen = true
                r.idleSince = 0L
            }
            return
        }
        if (kind == "ask") {
            askStep(tabId, now)
            return
        }
        if (kind != "tokens" && kind != "tools") {
            // обычная задача: ответ шёл и не идёт уже давно — задача сделана (галочка)
            for (r in list) if (r.plain && r.tabId == tabId && r.state == ST_RUN && r.sent && r.sawGen) {
                if (r.idleSince == 0L) r.idleSince = now
                else if (now - r.idleSince >= PLAIN_IDLE_MS) finish(r, ST_DONE, "", now)
            }
            return
        }
        // «токены» важнее «Далее» и вопроса: запуск, который встал на «Далее» (или «вопрос»), а страница показывает лимит, переходит на «не выполнена»
        if (kind == "tokens") reportMissedStops(tabId)
        val cands = list.filter { it.tabId == tabId && ((it.state == ST_RUN && it.step == STEP_THINK) || (kind == "tokens" && (it.state == ST_NEXT || it.state == ST_ASK))) }
        // лимит упёрся в тот диалог, куда агент работает СЕЙЧАС, — это последняя отправленная задача fix.zip, а не давний запуск, застрявший на «Claude думает»
        val r = (if (kind == "tokens") cands.lastOrNull { !it.plain && it.reqId.isNotEmpty() } else null) ?: cands.firstOrNull() ?: return
        if (r.state == ST_RUN && r.resumedAt != 0L && now - r.resumedAt < RESUME_GRACE_MS) return
        if (kind != "tokens" && r.resumedAt != 0L && !r.genSinceResume) r.fruitless = true // «Далее» не дало ответа
        r.state = if (kind == "tokens") ST_NO_TOKENS else ST_NEXT
        r.resumeAt = if (kind == "tokens") resumeTime(tabId, resetAt, now) else 0L
        r.renewTries = 0
        r.renewAt = 0L
        r.renewKind = RENEW_NONE
        r.text = ""
        r.finishedAt = now
        r.changedAt = now
        mark(r, if (kind == "tokens") M_TOKENS else M_NEXT, now)
        if (kind == "tokens") { r.stopSent = false; reportStop(r) }
    }

    /** Сообщает странице, что у запуска задачи кончились токены (страница ставит у задачи +N+). Не больше раза на остановку; обычная задача и запуск без задачи не в счёт. */
    private fun reportStop(r: Run) {
        if (r.stopSent || r.plain || r.reqId.isEmpty()) return
        val cb = onTokenStop ?: return // обработчика ещё нет — не отмечаем, отдадим при следующем опросе
        r.stopSent = true
        try { cb(r) } catch (e: Exception) { }
    }

    /** Остановки по токенам вкладки [tabId], о которых странице ещё не сообщили. */
    private fun reportMissedStops(tabId: String) {
        for (x in list) if (x.tabId == tabId && x.state == ST_NO_TOKENS) reportStop(x)
    }

    /**
     * Задачу [reqId] отправили доделывать в прежний диалог: её остановленные запуски (токены / «Далее» / вопрос / ошибка) закрываются —
     * не держат агента и очередь fix.zip, из острова уходят, сами ничего не продолжают. Идущие и закоммиченные не трогаются.
     */
    fun supersede(reqId: String) {
        if (reqId.isEmpty()) return
        var n = 0
        for (r in list) {
            if (r.reqId != reqId || r.plain) continue
            if (r.state != ST_NO_TOKENS && r.state != ST_NEXT && r.state != ST_ASK && r.state != ST_ERROR) continue
            r.autoRenew = false
            r.hidden = true
            r.released = true
            r.state = ST_DONE
            r.finishedAt = 0L
            n++
        }
        if (n > 0) changed()
    }

    // токены кончились у вкладки (агента) — по странице её чата, без привязки к запускам: tabId -> до какого времени (мс)
    private val tokensOut = HashMap<String, Long>()

    /** До какого времени у агента [tabId] нет токенов (мс), или 0, если они есть / лимит не замечен. */
    fun tokensOutUntil(tabId: String, now: Long = System.currentTimeMillis()): Long = synchronized(tokensOut) {
        val u = tokensOut[tabId] ?: 0L
        if (u > now) u else { tokensOut.remove(tabId); 0L }
    }

    /**
     * Лимит на странице — запоминаем; Claude снова пишет ответ (gen), показано «Далее» или вопрос — токены есть, забываем.
     * Пустое состояние ничего не снимает (страница могла уйти из чата, а лимит остался) — отметка кончается сама ко времени снятия.
     */
    private fun trackTokens(tabId: String, kind: String, gen: Boolean, now: Long, resetAt: Long) {
        synchronized(tokensOut) {
            if (gen || kind == "tools" || kind == "ask") { tokensOut.remove(tabId); return }
            if (kind != "tokens") return
            val readable = resetAt > now && resetAt - now <= RENEW_MAX_AHEAD_MS
            if (readable) tokensOut[tabId] = resetAt + RENEW_AFTER_MS
            else if ((tokensOut[tabId] ?: 0L) <= now) tokensOut[tabId] = resumeTime(tabId, resetAt, now)
        }
    }

    /**
     * Claude закончил ответ вопросом (страница вкладки [tabId] показывает kind "ask"): запуск, который ждал ответа (шаг «Claude думает»), встаёт на [ST_ASK].
     * «Обычная задача» — только если Claude уже писал ответ на неё. Запуск, который уже скачивает fix.zip или коммитит, не трогается.
     */
    private fun askStep(tabId: String, now: Long) {
        val r = list.firstOrNull {
            it.tabId == tabId && it.state == ST_RUN && it.step == STEP_THINK && (!it.plain || (it.sent && it.sawGen))
        } ?: return
        if (r.resumedAt != 0L && now - r.resumedAt < RESUME_GRACE_MS) return
        r.state = ST_ASK
        r.resumeAt = 0L
        r.renewTries = 0
        r.renewAt = 0L
        r.renewKind = RENEW_NONE
        r.idleSince = 0L
        r.text = ""
        r.finishedAt = now
        r.changedAt = now
        mark(r, M_ASK, now)
    }

    /**
     * Когда запускать после токенов: время снятия лимита со страницы + минута; не прочитано (или нелепое) — конец окна токенов от «Привета»
     * ([AgentHello], уже с минутой), если оно ещё идёт (задачу дали внутри окна — токены обновятся раньше, чем через 5 ч 1 мин от этой задачи);
     * иначе 5 часов + минута от остановки.
     */
    private fun resumeTime(tabId: String, resetAt: Long, now: Long): Long {
        if (resetAt > now && resetAt - now <= RENEW_MAX_AHEAD_MS) return resetAt + RENEW_AFTER_MS
        val hello = AgentHello.windowEnd(tabId, now)
        if (hello > now) return hello
        return now + RENEW_FALLBACK_MS + RENEW_AFTER_MS
    }

    /**
     * Нажали «Далее» (круг с треугольником): самый давний запуск вкладки, ждущий «Далее», снова идёт. [fromTokens] — «Дальше» ушло само
     * после снятия лимита ([autoRenewStep]): так же продолжается запуск, остановленный токенами.
     */
    fun resumeTab(tabId: String, now: Long = System.currentTimeMillis(), fromTokens: Boolean = false) {
        list.firstOrNull { it.tabId == tabId && (it.state == ST_NEXT || (fromTokens && it.state == ST_NO_TOKENS)) }?.let { resume(it, now) }
    }

    /** Кнопка-петля на карточке: включить / выключить автопродление у запуска [id]. */
    fun setAutoRenew(id: Long, on: Boolean) {
        list.firstOrNull { it.id == id }?.autoRenew = on
    }

    /**
     * Автопродление запуска, остановленного токенами: что делать вкладке [tabId] сейчас. [pageKind] / [inChat] — что видно на странице.
     * [RENEW_NONE] — ничего (автопродление выключено, время ещё не пришло, ждём страницу, попытки кончились); [RENEW_RELOAD] — лимит ещё
     * нарисован на странице (старая плашка или время ошибочное) — перезагрузить её; [RENEW_SEND] — плашки лимита нет, чат открыт — отправить «Дальше».
     * Зовётся при каждом опросе страницы; возвращает действие один раз на попытку.
     */
    fun autoRenewStep(tabId: String, pageKind: String, inChat: Boolean, now: Long = System.currentTimeMillis()): Int {
        val r = list.firstOrNull { it.tabId == tabId && it.state == ST_NO_TOKENS && it.autoRenew && it.resumeAt > 0L } ?: return RENEW_NONE
        if (now < r.resumeAt || r.renewTries >= RENEW_MAX) return RENEW_NONE
        if (r.renewAt != 0L) {
            val gap = if (r.renewKind == RENEW_SEND) RENEW_SEND_RETRY_MS else RENEW_SETTLE_MS
            if (now - r.renewAt < gap) return RENEW_NONE
        }
        if (pageKind == "tokens") {
            if (r.renewAt != 0L && now - r.renewAt < RENEW_RELOAD_RETRY_MS) return RENEW_NONE
            r.renewAt = now
            r.renewKind = RENEW_RELOAD
            r.renewTries++
            return RENEW_RELOAD
        }
        if (!inChat) return RENEW_NONE // страница не в чате — «Дальше» ушло бы в чужой (новый) диалог
        r.renewAt = now
        r.renewKind = RENEW_SEND
        r.renewTries++
        return RENEW_SEND
    }

    /**
     * Пора ли приложению самому нажать «Далее» в чате вкладки [tabId] ([ClaudeTab.continueTask]). Да — только если у запуска кончились инструменты
     * ([ST_NEXT]) и fix.zip ещё не пришёл: запуск остаётся на шаге «Claude думает», потому что пришедший fix.zip ([beginFix]) переводит его
     * на шаг 3 и [pageState] такой запуск уже не останавливает. Поэтому если fix.zip отдан, а Claude всё равно просит «Далее», сюда дело не доходит:
     * архив получен и закоммичен, задача выполнена. «Обычная задача» ([Run.plain]) без fix.zip — тоже не наш случай, её двигает человек.
     * Зовётся при каждом опросе страницы; возвращает true один раз на попытку.
     */
    fun autoNextDue(tabId: String, now: Long = System.currentTimeMillis()): Boolean {
        val r = list.firstOrNull { it.tabId == tabId && it.state == ST_NEXT && !it.plain && it.autoRenew } ?: return false
        if (now - r.finishedAt < AUTO_NEXT_DELAY_MS) return false
        if (r.autoNexts >= AUTO_NEXT_MAX || r.fruitless) return false
        if (r.autoNextAt != 0L && now - r.autoNextAt < AUTO_NEXT_RETRY_MS) return false
        r.autoNexts++
        r.autoNextAt = now
        return true
    }

    private fun resume(r: Run, now: Long) {
        if (r.state != ST_NO_TOKENS && r.state != ST_NEXT && r.state != ST_ASK) return
        r.state = ST_RUN
        r.step = STEP_THINK
        r.frac = -1f
        r.finishedAt = 0L
        r.genSinceResume = false
        r.resumedAt = now
        r.changedAt = now
        r.resumeAt = 0L
        r.renewTries = 0
        r.renewAt = 0L
        r.renewKind = RENEW_NONE
        mark(r, M_RESUME, now)
    }

    fun setStep(r: Run, step: Int, frac: Float, now: Long = System.currentTimeMillis()) {
        if (r.state != ST_RUN) return
        r.step = step.coerceIn(STEP_REPO, STEP_COMMIT)
        r.frac = normFrac(frac)
        r.changedAt = now
        changed()
    }

    /** Доля текущего шага; не движется назад и не выходит за 0..1. */
    fun progress(r: Run, frac: Float, now: Long = System.currentTimeMillis()) {
        if (r.state != ST_RUN) return
        val f = normFrac(frac)
        if (f >= 0f && f < r.frac) return
        r.frac = f
        r.changedAt = now
    }

    private fun normFrac(f: Float): Float = if (f.isNaN() || f < 0f) -1f else if (f > 1f) 1f else f

    fun done(r: Run, text: String, now: Long = System.currentTimeMillis()) = finish(r, ST_DONE, text, now)

    fun nothing(r: Run, now: Long = System.currentTimeMillis()) = finish(r, ST_NOTHING, "Нечего коммитить", now)

    fun fail(r: Run, text: String, now: Long = System.currentTimeMillis()) = finish(r, ST_ERROR, text, now)

    private fun finish(r: Run, state: Int, text: String, now: Long) {
        if (r.state != ST_RUN) return
        r.state = state
        r.text = text
        r.frac = if (state == ST_ERROR) r.frac else 1f
        if (state != ST_ERROR) r.step = STEP_COMMIT
        r.finishedAt = now
        r.changedAt = now
        mark(r, when (state) { ST_ERROR -> M_ERROR; ST_NOTHING -> M_NOTHING; else -> M_DONE }, now)
    }

    /** Крестик на карточке / долгое нажатие на капсулу: плашка убирается, работа не прерывается. */
    fun dismiss(id: Long) {
        list.firstOrNull { it.id == id }?.hidden = true
        try { persist() } catch (e: Exception) { }
    }

    /** Запуски для острова, самый давний первым. Заодно зависшие (ответа нет слишком долго) переводятся в ошибку. */
    fun visible(now: Long = System.currentTimeMillis()): List<Run> {
        for (r in list) if (r.state == ST_RUN && now - r.changedAt > STALE_MS) fail(r, "ответ не пришёл", now)
        return list.filter {
            !it.hidden && when (it.state) {
                ST_RUN -> true
                ST_ERROR -> uncommitted(it, now) || now - it.finishedAt < ERROR_HOLD_MS // fix.zip мог остаться не закоммиченным — плашка висит, пока её не закроют
                ST_NO_TOKENS -> !tokenStopClosed(it, now) && now - maxOf(it.finishedAt, it.resumeAt) < STOP_HOLD_MS // крестик закрывается сам через TOKEN_STOP_CLOSE_MS
                ST_NEXT, ST_ASK -> now - it.finishedAt < STOP_HOLD_MS
                else -> now - it.finishedAt < DONE_HOLD_MS
            }
        }
    }

    // ---------- очередь задач (ClaudeQueue) ----------

    /**
     * Красный крестик «токены кончились» отработал свои [TOKEN_STOP_CLOSE_MS]: плашка из острова уходит сама, а очередь fix.zip не ждёт человека.
     * Это не закрытие вручную ([Run.hidden]): запуск остаётся остановленным, агент занят ([tabBusy]) до снятия лимита, автопродление идёт,
     * а если запуск снова пошёл (Claude пишет ответ) — плашка возвращается в остров.
     */
    private fun tokenStopClosed(r: Run, now: Long): Boolean =
        r.state == ST_NO_TOKENS && now - r.finishedAt >= TOKEN_STOP_CLOSE_MS

    /**
     * Fix.zip закоммичен (или менять нечего): красные плашки «!» с ошибкой после шага «Claude думает» уже не нужны — правки в репозитории.
     * Закрываются запуски вкладки [tabId] (null — любой вкладки, ручной коммит из «Загрузок»), кроме [exceptId]: уходят из острова
     * и перестают держать очередь fix.zip ([uncommitted]). Идущие и остановленные токенами / «Далее» / вопросом не трогаются. Возвращает, сколько закрыто.
     */
    fun resolveUncommitted(tabId: String?, exceptId: Long = -1L, fixit: Boolean? = null): Int {
        var n = 0
        for (r in list) {
            if (r.id == exceptId || r.plain || r.state != ST_ERROR || r.step < STEP_THINK || r.released && r.hidden) continue
            if (tabId != null && r.tabId != tabId) continue
            if (fixit != null && r.fixit != fixit) continue // коммит одного проекта не снимает ошибку другого
            r.hidden = true
            r.released = true
            n++
        }
        if (n > 0) changed()
        return n
    }

    /** Запуск ещё занимает агента (идёт или остановлен и ждёт человека) и держит очередь. Остановленный висит, пока его не закроют крестиком или не пройдёт [STOP_HOLD_MS]. */
    private fun holds(r: Run, now: Long): Boolean {
        if (r.released) return false
        return when (r.state) {
            ST_RUN -> true
            // токены кончились: запуск ждёт снятия лимита и держит очередь до времени снятия + STOP_HOLD_MS (как плашка в visible()), а не только
            // STOP_HOLD_MS от остановки — иначе при долгом ожидании (лимит снимется через 6 ч и больше) очередь отпускала бы следующий fix.zip
            ST_NO_TOKENS -> !r.hidden && now - maxOf(r.finishedAt, r.resumeAt) < STOP_HOLD_MS
            ST_NEXT, ST_ASK -> !r.hidden && now - r.finishedAt < STOP_HOLD_MS // вопрос ждёт человека так же, как «Далее»
            else -> false
        }
    }

    /**
     * fix.zip этого запуска мог остаться не закоммиченным: агент получил задачу (шаг «Claude думает» и дальше), но запуск кончился ошибкой —
     * «ответ не пришёл» (телефон был выключен или без сети), сбой скачивания или коммита — либо приложение перезапускалось ([restore]).
     * Такой запуск не держит агента, но держит очередь fix.zip: следующая задача опирается на репозиторий без этих правок.
     * Висит, пока человек не закроет плашку крестиком или не нажмёт «Не ждать» ([releaseWaiting]), но не дольше [STOP_HOLD_MS].
     */
    private fun uncommitted(r: Run, now: Long): Boolean =
        !r.plain && !r.released && !r.hidden && r.state == ST_ERROR && r.step >= STEP_THINK && now - r.finishedAt < STOP_HOLD_MS

    private fun failStale(now: Long) {
        for (r in list) if (r.state == ST_RUN && now - r.changedAt > STALE_MS) fail(r, "ответ не пришёл", now)
    }

    /**
     * Агент вкладки [tabId] ещё должен прислать fix.zip: у него есть запуск на шаге «Claude думает» (не «Обычная задача»).
     * Страница (auto_fix.js) по этой подсказке не считает новую карточку «историей», даже если не застала «идёт ответ» (её таймеры замедлены).
     */
    fun awaitingFix(tabId: String): Boolean = list.any { !it.plain && it.tabId == tabId && it.state == ST_RUN && it.step == STEP_THINK }

    /** Тот запуск вкладки, что ждёт ответ, — задача swipeglide (ждёт fixit.zip, а не fix.zip). Страница (auto_fix.js) по этому ищет карточку нужного имени. */
    fun awaitingFixit(tabId: String): Boolean = list.any { !it.plain && it.fixit && it.tabId == tabId && it.state == ST_RUN && it.step == STEP_THINK }

    /** Какой архив ждёт запуск, которому достанется пришедший zip без имени ([fixTarget]): true — fixit.zip. Ничего не меняет. */
    fun peekFixit(tabId: String, reqHint: String = "", now: Long = System.currentTimeMillis()): Boolean = fixTarget(tabId, reqHint, now)?.fixit ?: false

    /** Агент (вкладка Claude [tabId]) занят: у него есть запуск, который не закончился. Новую задачу ему отправлять нельзя — она откроет новый чат поверх рабочего. */
    fun tabBusy(tabId: String, now: Long = System.currentTimeMillis()): Boolean {
        failStale(now)
        return list.any { it.tabId == tabId && holds(it, now) }
    }

    /**
     * Занята ли очередь архива вида [fixit] (false — `fix.zip`, true — `fixit.zip`). Проекты не связаны, у каждого своя очередь.
     * Свой проект: занято от отправки (шаг 1, скачивание репозитория) до конца коммита; если у Claude кончились токены или инструменты —
     * всё равно занято (следующая задача не идёт). Сразу после успешного коммита ещё [FIX_SETTLE_MS].
     * Снятый вручную запуск ([releaseWaiting]) не держит, но пока он скачивает архив или коммитит файлы, очередь ждёт в любом случае.
     * Не закоммиченный архив ([uncommitted]) — запуск с ошибкой после «Claude думает» или потерянный при перезапуске — тоже держит очередь, пока плашку не закроют.
     * Чужой проект: ждём только пока он нагружает приложение — шаги 1, 3, 4; пока его агент думает (или стоит), не ждём ([busyNow]).
     */
    fun fixBusy(now: Long = System.currentTimeMillis(), fixit: Boolean = false): Boolean {
        failStale(now)
        return list.any {
            if (it.plain) return@any false
            if (it.fixit != fixit) return@any busyNow(it, now)
            when {
                it.state == ST_RUN && (it.step == STEP_DOWNLOAD || it.step == STEP_COMMIT) -> true
                holds(it, now) && !tokenStopClosed(it, now) || uncommitted(it, now) -> true // токены кончились и крестик закрылся сам — очередь идёт к другим агентам
                it.state == ST_DONE -> now - it.finishedAt < FIX_SETTLE_MS
                else -> false
            }
        }
    }

    /** Запуск прямо сейчас скачивает репозиторий, скачивает архив или коммитит. Застрявший дольше [CROSS_WAIT_MAX_MS] не в счёт. */
    private fun busyNow(r: Run, now: Long): Boolean =
        r.state == ST_RUN && r.step != STEP_THINK && now - r.changedAt < CROSS_WAIT_MAX_MS

    /**
     * Снять ожидание: запуски, у которых [match] верно и которые ещё ждут ответа Claude (шаг «думает») или остановлены, перестают держать агента и очередь.
     * Запуск, который уже скачивает fix.zip или коммитит, не трогается. Возвращает, сколько запусков снято.
     */
    fun releaseWaiting(now: Long = System.currentTimeMillis(), match: (Run) -> Boolean): Int {
        var n = 0
        for (r in list) {
            if (r.released || !match(r) || !(holds(r, now) || uncommitted(r, now))) continue
            if (r.state == ST_RUN && r.step != STEP_REPO && r.step != STEP_THINK) continue
            r.released = true
            n++
        }
        if (n > 0) try { persist() } catch (e: Exception) { }
        return n
    }

    // ---------- работа в фоне (AgentKeepAlive) ----------

    const val KEEP_LEAD_MS = 2L * 60_000L // процессор просыпается за столько до момента, когда нужно действовать (снятие лимита)
    const val QUEUE_HOT_AFTER_REST_MS = 10L * 60_000L // после конца перерыва ждущая fix.zip держит процессор столько, чтобы очередь её отправила
    const val KEEP_GIVEUP_MS = 60L * 60_000L // ждём снятия лимита не дольше, чем столько после назначенного времени (дальше — только руками)

    /**
     * Что нужно оболочке, пока приложение свёрнуто. [alive] — служба переднего плана нужна (процесс с вкладками Claude не должен умереть);
     * [hot] — процессор не должен засыпать (ответ ждём прямо сейчас или действовать пора в ближайшие минуты); [nextAt] — ближайший момент,
     * к которому надо проснуться, мс (0 — будить не нужно); [running] — сколько запусков идёт; [waitAt] — когда снимется ближайший лимит токенов (0 — нет).
     */
    class Keep(val alive: Boolean, val hot: Boolean, val nextAt: Long, val running: Int, val waitAt: Long, val restEnd: Long = 0L, val helloAt: Long = 0L, val helloRun: Boolean = false)

    /**
     * Нужна ли оболочке служба, процессор и будильник именно сейчас. Правила повторяют то, что приложение делает само:
     * — запуск идёт (отправка, ответ Claude, скачивание fix.zip, коммит) — служба и процессор нужны: опросы страницы и скачивание не должны засыпать;
     * — только что закончился — ещё несколько секунд (очередь fix.zip ждёт [FIX_SETTLE_MS] и отправляет следующую);
     * — инструменты кончились, «Далее» нажмётся само ([autoNextDue]) — служба и процессор нужны, пока не кончатся попытки;
     * — токены кончились, автопродление включено ([autoRenewStep]) — служба нужна без процессора: проснуться надо к времени снятия лимита ([nextAt]);
     *   за [KEEP_LEAD_MS] до него и после — процессор тоже, пока идут попытки.
     * Запуск, который ждёт человека (автопродление выключено, попытки кончились, Claude задал вопрос — [ST_ASK]), службу не держит.
     */
    fun keepState(now: Long = System.currentTimeMillis()): Keep {
        failStale(now)
        var alive = false
        var hot = false
        var next = 0L
        var running = 0
        var waitAt = 0L
        var restEnd = 0L
        for (r in list) {
            when (r.state) {
                ST_RUN -> if (!r.released) { // снятое человеком ожидание: ответа от Claude уже не ждём
                    alive = true
                    hot = true
                    running++
                }
                ST_DONE, ST_NOTHING -> if (now - r.finishedAt < FIX_SETTLE_MS + KEEP_LEAD_MS / 4) {
                    alive = true
                    hot = true
                }
                ST_NEXT -> if (!r.plain && r.autoRenew && r.autoNexts < AUTO_NEXT_MAX && !r.fruitless && now - r.finishedAt < STOP_HOLD_MS) {
                    alive = true
                    hot = true
                }
                ST_NO_TOKENS -> if (r.autoRenew && r.resumeAt > 0L && r.renewTries < RENEW_MAX && now < r.resumeAt + KEEP_GIVEUP_MS) {
                    alive = true
                    if (waitAt == 0L || r.resumeAt < waitAt) waitAt = r.resumeAt
                    val wake = r.resumeAt - KEEP_LEAD_MS
                    if (now >= wake) hot = true
                    else if (next == 0L || wake < next) next = wake
                }
            }
        }
        // fix.zip ждут в очереди конца перерыва («Агенты не должны работать»): процесс не должен умереть, а к концу перерыва телефон должен проснуться
        try {
            if (ClaudeQueue.fixWaiting()) {
                val end = AgentSchedule.restEnd(now)
                if (end > 0L) {
                    alive = true
                    restEnd = end
                    val wake = end - KEEP_LEAD_MS
                    if (now >= wake) hot = true
                    else if (next == 0L || wake < next) next = wake
                } else if (now - AgentSchedule.lastRestEnd(now) < QUEUE_HOT_AFTER_REST_MS) {
                    alive = true
                    hot = true
                }
            }
        } catch (e: Exception) { }
        // «Привет» по расписанию: процесс не должен умереть до ближайшего времени, а к нему телефон должен проснуться
        var helloAt = 0L
        var helloRun = false
        try {
            val h = AgentHelloSchedule.keep(now)
            if (h.alive) alive = true
            if (h.hot) hot = true
            if (h.wakeAt > 0L && (next == 0L || h.wakeAt < next)) next = h.wakeAt
            helloAt = h.dueAt
            helloRun = h.running
        } catch (e: Exception) { }
        // страница разбужена будильником ради отправки задачи по часам: пока она отдаёт задачу очереди, процесс не должен замёрзнуть
        if (TaskSendWake.holding) {
            alive = true
            hot = true
        }
        return Keep(alive, hot, next, running, waitAt, restEnd, helloAt, helloRun)
    }

    /** Для тестов. */
    fun clear() {
        store = null
        restoredOnce = false
        list.clear()
        synchronized(tokensOut) { tokensOut.clear() }
    }

    // ---------- тексты плашки ----------

    fun percent(r: Run): Int = if (r.frac < 0f) -1 else (r.frac * 100f).roundToInt()

    /** Крупная строка карточки: что происходит сейчас. */
    fun title(r: Run): String = when (r.state) {
        ST_DONE -> if (r.plain) "Готово" else "Закоммичено"
        ST_NOTHING -> "Нечего коммитить"
        ST_ERROR -> if (r.plain) "Ошибка" else "Ошибка · " + stepName(r.step, r.fixit)
        ST_NO_TOKENS -> "Задача не выполнена"
        ST_NEXT -> "Нужно нажать «Далее»"
        ST_ASK -> "Claude задал вопрос"
        else -> stepName(r.step, r.fixit)
    }

    private fun stepName(step: Int, fixit: Boolean = false): String = when (step) {
        STEP_REPO -> "Репозиторий"
        STEP_THINK -> "Claude думает"
        STEP_DOWNLOAD -> if (fixit) "fixit.zip" else "fix.zip"
        else -> "Коммит"
    }

    /** Вторая строка карточки: агент, шаг и подробность («Агент 2 · шаг 3 из 4 · 62 %»). */
    fun detail(r: Run, agentNumber: Int, now: Long = System.currentTimeMillis()): String {
        val head = "Агент $agentNumber"
        return when (r.state) {
            ST_RUN -> if (r.plain) head + " · обычная задача" else {
                val p = percent(r)
                head + " · шаг " + r.step + " из 4" + (if (p >= 0) " · $p %" else "")
            }
            ST_ERROR -> head + " · " + r.text.ifEmpty { "сбой" }
            ST_NOTHING -> head + " · файлы не изменились"
            ST_NO_TOKENS -> head + " · токены закончились" + renewTail(r, now)
            ST_ASK -> head + " · нажмите на круг, чтобы ответить"
            ST_NEXT -> head + (if (r.plain || !r.autoRenew) " · инструменты закончились, нажмите на круг" else " · инструменты закончились, нажму «Далее» сам")
            else -> if (r.plain) head + " · задача выполнена" else head + (if (r.text.isNotEmpty()) " · " + r.text else "")
        }
    }

    /** Хвост строки «токены закончились»: когда продолжу сам («продолжу в 22:01», «продолжу 29.11 в 03:01») или почему не продолжу. */
    private fun renewTail(r: Run, now: Long): String = when {
        !r.autoRenew -> " · автопродление выключено"
        r.renewTries >= RENEW_MAX -> " · автопродление не сработало"
        r.resumeAt > 0L -> " · продолжу " + whenText(r.resumeAt, now)
        else -> ""
    }

    /** «в 22:01» — если это сегодня, иначе «29.11 в 03:01» (по часовому поясу телефона). */
    fun whenText(at: Long, now: Long): String {
        val a = java.util.Calendar.getInstance().apply { timeInMillis = at }
        val b = java.util.Calendar.getInstance().apply { timeInMillis = now }
        val sameDay = a.get(java.util.Calendar.YEAR) == b.get(java.util.Calendar.YEAR) && a.get(java.util.Calendar.DAY_OF_YEAR) == b.get(java.util.Calendar.DAY_OF_YEAR)
        return if (sameDay) "в " + clockOf(at) else SimpleDateFormat("dd.MM", Locale.US).format(java.util.Date(at)) + " в " + clockOf(at)
    }

    // ---------- история агентов (журнал событий) ----------

    /** Время для журнала: «09:24» (по часовому поясу телефона). */
    fun clockOf(ms: Long): String = SimpleDateFormat("HH:mm", Locale.US).format(java.util.Date(ms))

    /**
     * Одна запись журнала на запуск, меняется по ходу дела: «Агент 2 начал работать над задачей в 09:24 и закончил в 09:30»,
     * «Агент 3 начал работать над задачей в 10:23 и в 10:30 у него закончились токены». Время обёрнуто в ⟦…⟧ — страница показывает его жирным.
     */
    fun historyText(r: Run, agentNumber: Int, clock: (Long) -> String = ::clockOf): String {
        val parts = ArrayList<String>()
        for (m in r.marks) {
            val t = "⟦" + clock(m.at) + "⟧"
            parts.add(when (m.kind) {
                M_START -> "начал работать над задачей в $t"
                M_TOKENS -> "в $t у него закончились токены"
                M_NEXT -> "в $t у него закончились инструменты, нужно было нажать «Далее»"
                M_ASK -> "в $t задал вопрос"
                M_RESUME -> "в $t продолжил работу"
                M_DONE -> "закончил в $t"
                M_NOTHING -> "закончил в $t (коммитить было нечего)"
                else -> "в $t произошла ошибка" + (if (r.text.isNotEmpty()) ": " + r.text else "")
            })
        }
        if (parts.isEmpty()) return ""
        val sb = StringBuilder("Агент ").append(agentNumber).append(' ').append(parts[0])
        for (i in 1 until parts.size) sb.append(if (i == parts.size - 1) " и " else ", ").append(parts[i])
        return sb.toString()
    }
}
