package com.app.lifetracker
// Версия: 1.0 (10.12) — состояние видео из заметок и задач на острове: время «М:СС», вторая строка карточки, устаревание играющего видео, пауза остаётся. Запуск: ./gradlew testDebugUnitTest

import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AppVideoTest {

    @After fun cleanUp() = AppVideo.end()

    @Test fun clockShowsMinutesAndHours() {
        assertEquals("0:00", AppVideo.clock(0L))
        assertEquals("0:09", AppVideo.clock(9_999L)) // секунды отбрасываются вниз
        assertEquals("1:05", AppVideo.clock(65_000L))
        assertEquals("12:00", AppVideo.clock(720_000L))
        assertEquals("1:02:03", AppVideo.clock(3_723_000L))
        assertEquals("0:00", AppVideo.clock(-5L))
    }

    @Test fun statusTextHasSourceStateAndPlace() {
        AppVideo.set("клип.mp4", "Заметки", true, 65_000L, 270_000L, "set2s_1", now = 1_000L)
        val s = AppVideo.snapshot(1_000L)!!
        assertEquals("Заметки · играет · 1:05 / 4:30", AppVideo.statusText(s))
        AppVideo.set("клип.mp4", "Заметки", false, 65_000L, 0L, "set2s_1", now = 2_000L)
        assertEquals("Заметки · пауза · 1:05", AppVideo.statusText(AppVideo.snapshot(2_000L)!!))
    }

    @Test fun statusTextWithoutSourceSkipsIt() {
        AppVideo.set("клип.mp4", "", true, 0L, 0L, "", now = 0L)
        assertEquals("играет · 0:00", AppVideo.statusText(AppVideo.snapshot(0L)!!))
    }

    @Test fun playingVideoDisappearsWhenPageGoesSilent() {
        AppVideo.set("a.mp4", "Задачи", true, 1_000L, 10_000L, "", now = 10_000L)
        assertNotNull(AppVideo.snapshot(10_000L + AppVideo.STALE_PLAYING_MS))
        assertNull(AppVideo.snapshot(10_000L + AppVideo.STALE_PLAYING_MS + 1L))
    }

    @Test fun pausedVideoStaysUntilClosed() {
        AppVideo.set("a.mp4", "Задачи", false, 1_000L, 10_000L, "", now = 10_000L)
        val s = AppVideo.snapshot(10_000L + 10 * 60_000L)
        assertNotNull(s)
        assertFalse(s!!.playing)
        AppVideo.end()
        assertNull(AppVideo.snapshot(10_000L + 10 * 60_000L))
    }

    @Test fun valuesAreTrimmedAndClamped() {
        AppVideo.set("  имя  ", " Заметки ", true, -5L, -1L, " set2s_1 ", now = 0L)
        val s = AppVideo.snapshot(0L)!!
        assertEquals("имя", s.title)
        assertEquals("Заметки", s.source)
        assertEquals("set2s_1", s.tabKey)
        assertEquals(0L, s.posMs)
        assertEquals(0L, s.durMs)
    }

    @Test fun commandGoesToSenderAndEndForgetsIt() {
        val got = ArrayList<String>()
        AppVideo.sender = { got.add(it) }
        AppVideo.command(AppVideo.CMD_TOGGLE)
        AppVideo.command(AppVideo.CMD_CLOSE)
        assertEquals(listOf("toggle", "close"), got)
        AppVideo.end()
        AppVideo.command(AppVideo.CMD_TOGGLE) // страницы нет — тихо ничего
        assertEquals(2, got.size)
        assertTrue(AppVideo.sender == null)
    }
}
