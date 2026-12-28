package com.app.lifetracker
// Версия: 1.1 (20.12) — [heldBySite]: видео свёрнутого приложения удерживается службой [SiteMediaService] (см. MainActivity 22.5), остров рисует одну карточку. Откат: AppVideo.kt 1.0.
// Версия: 1.0 (10.12) — первая версия: состояние «видео из заметок и задач играет» для плавающего острова ([InAppIsland]).

/**
 * Видео, которое играет в самой странице приложения: плеер заметки «Моего блокнота» или окно просмотра видео задачи
 * (taskfiles.js). Страница сообщает мостом ([NativeBridge.appVideoSet] / [NativeBridge.appVideoEnd]) название, «играет/пауза» и место
 * в ролике; остров рисует по этому карточку видео, а его кнопки («Пауза/Играть», «Стоп») возвращаются странице командами
 * ([command] → `window.__ltAppVideoCmd`). Видео вкладок-сайтов ведёт [SiteMedia] — это другое занятие острова, они не мешают друг другу.
 *
 * Чистая логика без Android: время подставляется снаружи, проверяется JVM-тестом ([AppVideoTest]).
 */
object AppVideo {

    const val CMD_TOGGLE = "toggle"
    const val CMD_CLOSE = "close"

    /** Играющее видео, о котором страница молчит дольше этого, считается пропавшим (страница заморожена или перезагружена). */
    const val STALE_PLAYING_MS = 8_000L

    /** Состояние на момент опроса острова. [posMs] / [durMs] — место и длина ролика (длина 0 — неизвестна); [tabKey] — вкладка, куда ведёт нажатие на карточку (пусто — никуда). */
    class Snap(
        val title: String,
        val source: String,
        val playing: Boolean,
        val posMs: Long,
        val durMs: Long,
        val tabKey: String
    )

    private val lock = Any()
    private var cur: Snap? = null
    private var updatedAt = 0L

    /** Свёрнутое приложение держит это видео живым через [SiteMedia] / [SiteMediaService]: карточку видео-сайта остров тогда не рисует (есть эта). */
    @Volatile
    var heldBySite = false

    /** Как отправить команду странице (задаёт мост; null — страницы нет). */
    @Volatile
    var sender: ((String) -> Unit)? = null

    /** Страница сообщила состояние видео ([now] — `SystemClock.elapsedRealtime()`). */
    fun set(title: String, source: String, playing: Boolean, posMs: Long, durMs: Long, tabKey: String, now: Long) {
        synchronized(lock) {
            cur = Snap(
                title = title.trim().take(200),
                source = source.trim().take(60),
                playing = playing,
                posMs = posMs.coerceAtLeast(0L),
                durMs = durMs.coerceAtLeast(0L),
                tabKey = tabKey.trim()
            )
            updatedAt = now
        }
    }

    /** Видео кончилось, закрыто или страница перезагружена. */
    fun end() {
        synchronized(lock) {
            cur = null
            updatedAt = 0L
        }
        sender = null
    }

    /** Состояние для острова; null — видео нет или играющее давно не подаёт признаков жизни. На паузе карточка остаётся, пока её не закроют. */
    fun snapshot(now: Long): Snap? = synchronized(lock) {
        val s = cur ?: return null
        if (s.playing && now - updatedAt > STALE_PLAYING_MS) return null
        s
    }

    /** Кнопка острова → страница. */
    fun command(cmd: String) {
        try {
            sender?.invoke(cmd)
        } catch (e: Exception) {
            // страницы нет: остров сам уберёт карточку по устареванию
        }
    }

    /** «1:05» или «1:02:03». */
    fun clock(ms: Long): String {
        val total = (ms.coerceAtLeast(0L) / 1000L)
        val h = total / 3600L
        val m = (total % 3600L) / 60L
        val s = total % 60L
        return if (h > 0L) "$h:${two(m)}:${two(s)}" else "$m:${two(s)}"
    }

    /** Время на свёрнутой капсуле: на большом экране — «9:10/12:18» (если длина известна), иначе только место. */
    fun pillText(s: Snap, large: Boolean): String =
        if (large && s.durMs > 0L) clock(s.posMs) + "/" + clock(s.durMs) else clock(s.posMs)

    private fun two(v: Long): String = if (v < 10L) "0$v" else v.toString()

    /** Вторая строка карточки: «Заметки · играет · 1:05 / 4:30» (длина — если известна). */
    fun statusText(s: Snap): String {
        val parts = ArrayList<String>()
        if (s.source.isNotEmpty()) parts.add(s.source)
        parts.add(if (s.playing) "играет" else "пауза")
        parts.add(if (s.durMs > 0L) clock(s.posMs) + " / " + clock(s.durMs) else clock(s.posMs))
        return parts.joinToString(" · ")
    }
}
