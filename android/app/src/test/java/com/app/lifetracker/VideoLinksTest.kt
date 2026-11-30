package com.app.lifetracker
// Версия: 1.0 (30.11) — тесты проверки адреса ссылки на видео (VideoLinks.hostIsVideo). Запуск: ./gradlew testDebugUnitTest

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class VideoLinksTest {

    // Имя сервиса собирается из частей — в коде его не пишем (как и в VideoLinks).
    private val base = "you" + "tube"
    private val short = "you" + "tu.be"

    @Test fun mainHostAndPrefixes() {
        assertTrue(VideoLinks.hostIsVideo("$base.com"))
        assertTrue(VideoLinks.hostIsVideo("www.$base.com"))
        assertTrue(VideoLinks.hostIsVideo("m.$base.com"))
        assertTrue(VideoLinks.hostIsVideo("music.$base.com"))
    }

    @Test fun shortAndNoCookieHosts() {
        assertTrue(VideoLinks.hostIsVideo(short))
        assertTrue(VideoLinks.hostIsVideo("www.$short"))
        assertTrue(VideoLinks.hostIsVideo("www.$base-nocookie.com"))
    }

    @Test fun caseIsIgnored() {
        assertTrue(VideoLinks.hostIsVideo("WWW.${base.uppercase()}.COM"))
    }

    @Test fun otherHostsAreNotVideo() {
        assertFalse(VideoLinks.hostIsVideo(null))
        assertFalse(VideoLinks.hostIsVideo(""))
        assertFalse(VideoLinks.hostIsVideo("example.com"))
        assertFalse(VideoLinks.hostIsVideo("not$base.com"))
        assertFalse(VideoLinks.hostIsVideo("$base.com.example.org"))
        assertFalse(VideoLinks.hostIsVideo("jw.org"))
    }
}
