package com.app.lifetracker
// Версия: 1.0 (02.12) — умная очередь занятий плавающего острова: порядок по приоритету, короткие «выходы» на передний план при ключевых событиях (агент стартовал / закоммитил, скачано, фаза помодоро), ручной выбор человека не сбивается возвратом.

/**
 * Очередь занятий плавающего острова ([InAppIsland]). Чистая логика без Android — проверяется JVM-тестом ([IslandQueueTest]).
 *
 * Порядок складывается из трёх слоёв, сверху вниз:
 *  1. **Ручной выбор** ([pick]): человек пролистал или раскрыл карточку другого занятия — оно остаётся в капсуле, пока не появится
 *     что-то важнее него (новое занятие выше рангом, поднялось ждущее человека). Выбор того же занятия, что и так первое по приоритету, не запоминается.
 *  2. **Короткий выход** (пульс): занятие объявляет ключевое событие (`Entry.event`) — оно встаёт в капсулу на `eventMs`, потом всё возвращается
 *     на прежнее место. Выходы идут по одному, по очереди. Они не перебивают ждущее человека и сигналы, а пока висит сигнал («Открыть»,
 *     звенящий таймер) — стоят на паузе и доигрывают после него. Если человек в это время сам выбрал занятие — пульс отменяется, назад не листает.
 *  3. **Приоритет** ([Entry.rank], меньше — выше): сигналы с ограниченным временем → ждущее человека → помодоро → таймеры → тренировка →
 *     секундомер → играющие музыка/видео → на паузе (таймер, секундомер, тренировка) → агент → загрузка → музыка/видео на паузе.
 */
class IslandQueue {

    companion object {
        const val RANK_OPEN = 0 // скачано, на кнопку «Открыть» есть несколько секунд: важнее всего, потому что успеть нужно именно сейчас
        const val RANK_RINGING = 1 // сработавший таймер звенит, пока его не погасят
        const val RANK_SIGNAL_MAX = 9 // всё, что выше или равно этому рангу, — сигнал: перед ним пульсы стоят на паузе
        const val RANK_ATTN = 10 // агент ждёт человека (вопрос, токены кончились — крестик, «Далее», ошибка): остаётся сверху, пока человек не решит
        const val RANK_NOTICE = 15 // выход по событию встаёт выше помодоро, но ниже ждущего человека
        const val RANK_POMO = 20
        const val RANK_TIMER = 30
        const val RANK_WORKOUT = 40
        const val RANK_SW = 50
        const val RANK_MEDIA = 60 // музыка или видео, которое играет
        const val RANK_PAUSED = 65 // таймер, секундомер или тренировка на паузе: ниже играющего видео, выше всего остального
        const val RANK_AGENT = 70 // агент работает без вопросов
        const val RANK_DOWNLOAD = 75
        const val RANK_MEDIA_PAUSED = 80

        /** Сколько держится выход по событию (мс). */
        const val MS_AGENT_START = 4000L
        const val MS_AGENT_DONE = 3000L
        const val MS_DL_DONE = 3000L
        const val MS_DL_FAIL = 4000L
        const val MS_POMO_NOTICE = 3000L

        /** Событие «свежее»: занятие заявляет его только первые столько мс после самого события (иначе после перезапуска всплывали бы давние). */
        const val EVENT_WINDOW_MS = 6000L

        private const val MAX_STEP_MS = 2000L // длиннее перерыва между обновлениями не считаем (остров мог быть скрыт)
        private const val PENDING_TTL_MS = 10_000L // выход, не дождавшийся очереди дольше этого, неактуален
        private const val MAX_PENDING = 3

        /**
         * Приоритет по умолчанию для вида занятия ([IslandOrder.KIND_POMO] …). [timerDone] — таймер сработал (звенит);
         * [paused] — на паузе; [playing] — музыка/видео играет.
         */
        fun baseRank(kind: Int, timerDone: Boolean = false, paused: Boolean = false, playing: Boolean = true): Int = when (kind) {
            IslandOrder.KIND_TIMER -> if (timerDone) RANK_RINGING else if (paused) RANK_PAUSED else RANK_TIMER
            IslandOrder.KIND_POMO -> RANK_POMO
            IslandOrder.KIND_WORKOUT -> if (paused) RANK_PAUSED else RANK_WORKOUT
            IslandOrder.KIND_SW -> if (paused) RANK_PAUSED else RANK_SW
            IslandOrder.KIND_MUSIC, IslandOrder.KIND_VIDEO -> if (playing) RANK_MEDIA else RANK_MEDIA_PAUSED
            IslandOrder.KIND_AGENT -> RANK_AGENT
            IslandOrder.KIND_DOWNLOAD -> RANK_DOWNLOAD
            else -> 90
        }
    }

    /**
     * Занятие, как его видит очередь.
     * [order] — место в списке сборки (при равном ранге раньше собранное выше); [event] — ключевое событие: непустое новое значение
     * вызывает выход на [eventMs] мс, пока значение не меняется — выход не повторяется; [attn] — подпись состояния «ждёт человека»
     * (её смена снимает ручной выбор); [newerFirst] — при равном ранге выше то, что появилось позже (музыка и видео).
     */
    class Entry(
        val key: String,
        val rank: Int,
        val order: Int,
        val event: String = "",
        val eventMs: Long = 0L,
        val attn: String = "",
        val newerFirst: Boolean = false
    )

    private class Pulse(val key: String, val ms: Long, val bornAt: Long) {
        var until = 0L
    }

    private val firstSeen = HashMap<String, Long>()
    private val lastRank = HashMap<String, Int>()
    private val lastEvent = HashMap<String, String>()
    private val lastAttn = HashMap<String, String>()
    private val pending = ArrayList<Pulse>()
    private var pulse: Pulse? = null
    private var pin: String? = null // занятие, выбранное человеком; null — по приоритету
    private var baseFront: String? = null // первое по приоритету без ручного выбора и выходов (на прошлом обновлении)
    private var lastAt = 0L

    /** Занятие, выбранное вручную (для журнала и тестов). */
    val pinnedKey: String? get() = pin

    /** Занятие, чей выход по событию идёт сейчас (может быть скрыто сигналом или раскрытой карточкой). */
    val pulseKey: String? get() = pulse?.key

    /** Всё забыть: занятий не осталось. */
    fun reset() {
        firstSeen.clear()
        lastRank.clear()
        lastEvent.clear()
        lastAttn.clear()
        pending.clear()
        pulse = null
        pin = null
        baseFront = null
        lastAt = 0L
    }

    /**
     * Человек выбрал занятие (смахнул капсулу, нажал кружок, закрыл раскрытую карточку на нём). Оно остаётся в капсуле; идущий выход
     * и ждущие своей очереди отменяются — назад к прежнему не листаем. Если выбрано то, что и так первое по приоритету, выбор не запоминается.
     */
    fun pick(key: String) {
        pin = if (key == baseFront) null else key
        pulse = null
        pending.clear()
    }

    /**
     * Занятия в порядке показа: первое — в капсуле. [frozen] — карточка раскрыта или раскрывается: выходы не меняют порядок,
     * а новые события пропускаются (человек уже с островом, дёргать нечего).
     */
    fun arrange(entries: List<Entry>, now: Long, frozen: Boolean): List<Entry> {
        if (entries.isEmpty()) {
            reset()
            return emptyList()
        }
        val dt = if (lastAt == 0L) 0L else (now - lastAt).coerceIn(0L, MAX_STEP_MS)
        lastAt = now
        val byKey = HashMap<String, Entry>()
        for (e in entries) byKey[e.key] = e
        firstSeen.keys.retainAll(byKey.keys)
        lastRank.keys.retainAll(byKey.keys)
        lastEvent.keys.retainAll(byKey.keys)
        lastAttn.keys.retainAll(byKey.keys)

        // ручной выбор: занятие кончилось — снимаем
        val pinned0 = pin
        if (pinned0 != null && !byKey.containsKey(pinned0)) pin = null
        val pinEntry = pin?.let { byKey[it] }

        // что нового: появилось выше выбранного, поднялось ждущее человека, объявлено событие
        var unpin = false
        for (e in entries) {
            val isNew = !firstSeen.containsKey(e.key)
            if (isNew) firstSeen[e.key] = now
            val prev = lastRank[e.key]
            if (pinEntry != null && e.key != pinEntry.key) {
                val rose = isNew || prev == null || e.rank < prev
                if (rose && e.rank < pinEntry.rank) unpin = true
                if (e.attn.isNotEmpty() && e.attn != (lastAttn[e.key] ?: "")) unpin = true
            }
            lastRank[e.key] = e.rank
            lastAttn[e.key] = e.attn
            val was = lastEvent[e.key] ?: ""
            // выход нужен тому, кто и так не первый и не выше уведомлений
            if (e.event.isNotEmpty() && e.event != was && e.rank > RANK_NOTICE && e.key != baseFront) {
                if (pending.size >= MAX_PENDING) pending.removeAt(0)
                pending.add(Pulse(e.key, e.eventMs, now))
            }
            lastEvent[e.key] = e.event
        }
        if (unpin) pin = null
        if (frozen) pending.clear() // карточка раскрыта: человек уже с островом, события пропускаем

        // порядок по приоритету
        val sorted = entries.sortedWith(
            compareBy<Entry>({ it.rank }, { if (it.newerFirst) -(firstSeen[it.key] ?: 0L) else 0L }, { it.order })
        )
        baseFront = sorted[0].key
        var ordered = sorted
        val keep = pin?.let { byKey[it] }
        if (keep != null && sorted[0].key != keep.key) ordered = listOf(keep) + sorted.filter { it.key != keep.key }
        val front = ordered[0]
        val signal = entries.any { it.rank <= RANK_SIGNAL_MAX }
        val calm = front.rank > RANK_NOTICE // в капсуле не сигнал и не ждущее человека

        // идущий выход: сигнал ставит его на паузу, иначе время идёт
        val p0 = pulse
        if (p0 != null) {
            if (!byKey.containsKey(p0.key)) pulse = null
            else if (signal) p0.until += dt
            else if (now >= p0.until) pulse = null
        }
        pending.removeAll { now - it.bornAt > PENDING_TTL_MS || !byKey.containsKey(it.key) }
        if (pulse == null && !signal && !frozen && calm) {
            while (pending.isNotEmpty()) {
                val q = pending.removeAt(0)
                if (!byKey.containsKey(q.key)) continue
                q.until = now + q.ms
                pulse = q
                break
            }
        }
        val pl = pulse
        if (pl != null && !frozen && calm) {
            val pe = byKey[pl.key]
            if (pe != null && ordered[0].key != pl.key) ordered = listOf(pe) + ordered.filter { it.key != pl.key }
        }
        return ordered
    }
}
