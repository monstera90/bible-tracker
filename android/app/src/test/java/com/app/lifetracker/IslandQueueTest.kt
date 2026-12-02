package com.app.lifetracker
// Версия: 1.0 (02.12) — тесты умной очереди острова (IslandQueue): приоритеты, выход по событию на 3–4 с, ручной выбор, «Открыть» над ждущим агентом, пауза выхода на время сигнала. Запуск: ./gradlew testDebugUnitTest

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class IslandQueueTest {

    private fun e(key: String, rank: Int, order: Int, event: String = "", ms: Long = 0L, attn: String = "", newer: Boolean = false) =
        IslandQueue.Entry(key, rank, order, event, ms, attn, newer)

    private fun IslandQueue.front(list: List<IslandQueue.Entry>, now: Long, frozen: Boolean = false): String = arrange(list, now, frozen)[0].key

    private val video = e("video", IslandQueue.RANK_MEDIA, 0)
    private fun agentRun(event: String = "") = e("ag:1", IslandQueue.RANK_AGENT, 1, event, IslandQueue.MS_AGENT_START)
    private fun agentAsk(attn: String = "1:6") = e("ag:1", IslandQueue.RANK_ATTN, 1, attn = attn)

    @Test fun restingOrder() {
        val q = IslandQueue()
        val list = listOf(
            e("dl", IslandQueue.RANK_DOWNLOAD, 0), e("agent", IslandQueue.RANK_AGENT, 1), e("mediaPaused", IslandQueue.RANK_MEDIA_PAUSED, 2),
            e("sw", IslandQueue.RANK_SW, 3), e("music", IslandQueue.RANK_MEDIA, 4), e("timer", IslandQueue.RANK_TIMER, 5),
            e("pomo", IslandQueue.RANK_POMO, 6), e("workout", IslandQueue.RANK_WORKOUT, 7), e("swPaused", IslandQueue.RANK_PAUSED, 8)
        )
        assertEquals(
            listOf("pomo", "timer", "workout", "sw", "music", "swPaused", "agent", "dl", "mediaPaused"),
            q.arrange(list, 0L, false).map { it.key }
        )
    }

    @Test fun pausedStopwatchSitsBelowPlayingVideo() {
        assertEquals(IslandQueue.RANK_SW, IslandQueue.baseRank(IslandOrder.KIND_SW))
        assertEquals(IslandQueue.RANK_PAUSED, IslandQueue.baseRank(IslandOrder.KIND_SW, paused = true))
        assertEquals(IslandQueue.RANK_MEDIA_PAUSED, IslandQueue.baseRank(IslandOrder.KIND_VIDEO, playing = false))
    }

    @Test fun newerMediaWinsAmongPlaying() {
        val q = IslandQueue()
        val music = e("music", IslandQueue.RANK_MEDIA, 0, newer = true)
        assertEquals("music", q.front(listOf(music), 0L))
        val vid = e("video", IslandQueue.RANK_MEDIA, 1, newer = true)
        assertEquals("video", q.front(listOf(music, vid), 1000L))
    }

    @Test fun agentStartPeeksFourSecondsThenVideoReturns() {
        val q = IslandQueue()
        assertEquals("video", q.front(listOf(video), 0L))
        assertEquals("ag:1", q.front(listOf(video, agentRun("start")), 1000L))
        assertEquals("ag:1", q.front(listOf(video, agentRun("start")), 4900L))
        assertEquals("video", q.front(listOf(video, agentRun("start")), 5200L))
        // событие не повторяется, пока его значение то же
        assertEquals("video", q.front(listOf(video, agentRun("start")), 9000L))
    }

    @Test fun manualPickDuringPeekIsNotScrolledBack() {
        val q = IslandQueue()
        q.front(listOf(video), 0L)
        assertEquals("ag:1", q.front(listOf(video, agentRun("start")), 1000L))
        q.pick("ag:1") // человек сам дошёл до агента
        assertEquals("ag:1", q.front(listOf(video, agentRun("start")), 1500L))
        assertEquals("ag:1", q.front(listOf(video, agentRun("start")), 9000L))
        assertEquals("ag:1", q.pinnedKey)
    }

    @Test fun pickingTheTopItemIsNotRemembered() {
        val q = IslandQueue()
        q.front(listOf(video), 0L)
        q.pick("video")
        assertNull(q.pinnedKey)
    }

    @Test fun commitPeeksThreeSeconds() {
        val q = IslandQueue()
        val run = e("ag:1", IslandQueue.RANK_AGENT, 1)
        assertEquals("video", q.front(listOf(video, run), 0L))
        val done = e("ag:1", IslandQueue.RANK_AGENT, 1, "done", IslandQueue.MS_AGENT_DONE)
        assertEquals("ag:1", q.front(listOf(video, done), 1000L))
        assertEquals("ag:1", q.front(listOf(video, done), 3900L))
        assertEquals("video", q.front(listOf(video, done), 4100L))
    }

    @Test fun waitingAgentStaysOnTopUntilResolved() {
        val q = IslandQueue()
        assertEquals("ag:1", q.front(listOf(video, agentAsk()), 0L))
        assertEquals("ag:1", q.front(listOf(video, agentAsk()), 600_000L))
        assertEquals("video", q.front(listOf(video), 600_500L)) // решил — агент исчез
    }

    @Test fun peekDoesNotInterruptWaitingAgent() {
        val q = IslandQueue()
        val other = e("ag:2", IslandQueue.RANK_AGENT, 2)
        assertEquals("ag:1", q.front(listOf(video, agentAsk(), other), 0L))
        val otherStart = e("ag:2", IslandQueue.RANK_AGENT, 2, "start", IslandQueue.MS_AGENT_START)
        assertEquals("ag:1", q.front(listOf(video, agentAsk(), otherStart), 1000L))
        assertEquals("ag:1", q.front(listOf(video, agentAsk(), otherStart), 3000L))
    }

    @Test fun downloadOpenBeatsWaitingAgentThenAgentReturns() {
        val q = IslandQueue()
        assertEquals("ag:1", q.front(listOf(video, agentAsk()), 0L))
        val open = e("dl:1", IslandQueue.RANK_OPEN, 2)
        assertEquals("dl:1", q.front(listOf(video, agentAsk(), open), 1000L))
        assertEquals("dl:1", q.front(listOf(video, agentAsk(), open), 10_500L))
        assertEquals("ag:1", q.front(listOf(video, agentAsk()), 11_000L)) // таймер «Открыть» вышел — снова агент, а не видео
    }

    @Test fun peekWaitsWhileSignalIsShownThenFinishes() {
        val q = IslandQueue()
        q.front(listOf(video), 0L)
        assertEquals("ag:1", q.front(listOf(video, agentRun("start")), 1000L)) // выход до 5000
        val open = e("dl:1", IslandQueue.RANK_OPEN, 2)
        var t = 2000L
        while (t <= 11_000L) { // 10 с висит «Открыть»: выход стоит на паузе
            assertEquals("dl:1", q.front(listOf(video, agentRun("start"), open), t))
            t += 500L
        }
        assertEquals("ag:1", q.front(listOf(video, agentRun("start")), 11_500L)) // доигрывает свои секунды
        assertEquals("video", q.front(listOf(video, agentRun("start")), 15_500L))
    }

    @Test fun peeksGoOneByOne() {
        val q = IslandQueue()
        val a1 = e("ag:1", IslandQueue.RANK_AGENT, 1)
        val a2 = e("ag:2", IslandQueue.RANK_AGENT, 2)
        q.front(listOf(video, a1, a2), 0L)
        val s1 = e("ag:1", IslandQueue.RANK_AGENT, 1, "start", 4000L)
        val s2 = e("ag:2", IslandQueue.RANK_AGENT, 2, "start", 4000L)
        assertEquals("ag:1", q.front(listOf(video, s1, s2), 1000L))
        assertEquals("ag:1", q.front(listOf(video, s1, s2), 4500L))
        assertEquals("ag:2", q.front(listOf(video, s1, s2), 5100L)) // второй получает свои 4 с
        assertEquals("video", q.front(listOf(video, s1, s2), 9300L))
    }

    @Test fun frozenCardIgnoresPeeks() {
        val q = IslandQueue()
        q.front(listOf(video), 0L)
        assertEquals("video", q.front(listOf(video, agentRun("start")), 1000L, frozen = true))
        assertEquals("video", q.front(listOf(video, agentRun("start")), 1500L, frozen = false)) // событие при раскрытой карточке пропущено
    }

    @Test fun newHigherItemDropsManualChoice() {
        val q = IslandQueue()
        val music = e("music", IslandQueue.RANK_MEDIA, 1)
        q.front(listOf(video, music), 0L)
        q.pick("music")
        assertEquals("music", q.front(listOf(video, music), 500L))
        val lower = e("ag:1", IslandQueue.RANK_AGENT, 2)
        assertEquals("music", q.front(listOf(video, music, lower), 1000L)) // ниже выбранного — выбор держится
        val timer = e("t:1", IslandQueue.RANK_TIMER, 3)
        assertEquals("t:1", q.front(listOf(video, music, lower, timer), 1500L)) // таймер важнее — выбор снят
        assertNull(q.pinnedKey)
    }

    @Test fun agentTurnsWaitingDropsManualChoice() {
        val q = IslandQueue()
        q.front(listOf(video, agentRun()), 0L)
        q.pick("ag:1")
        assertEquals("ag:1", q.pinnedKey)
        // агент ушёл в «ждёт человека», потом снова — выбор уже не мешает
        assertEquals("ag:1", q.front(listOf(video, agentAsk("1:6")), 500L))
        q.pick("video")
        assertEquals("video", q.front(listOf(video, agentAsk("1:6")), 1000L))
        assertEquals("ag:1", q.front(listOf(video, agentAsk("1:5")), 1500L)) // новое ждущее состояние встаёт первым
    }

    @Test fun pomodoroIsAboveTimersStopwatchAndVideo() {
        val q = IslandQueue()
        val pomo = e("pomo", IslandQueue.RANK_POMO, 5)
        val timer = e("t:1", IslandQueue.RANK_TIMER, 1)
        val sw = e("sw", IslandQueue.RANK_SW, 2)
        assertEquals(listOf("pomo", "t:1", "sw", "video"), q.arrange(listOf(video, sw, timer, pomo), 0L, false).map { it.key })
    }
}
