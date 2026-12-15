package com.app.lifetracker
// Версия: 1.0 (15.12) — тесты чистой логики хранилища файлов задач: id, имя, разбор Range, чтение диапазона. Запуск: ./gradlew testDebugUnitTest

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayInputStream

class TaskFileStoreTest {

    @Test fun idsAreCheckedStrictly() {
        assertTrue(TaskFileStore.validId("abc12345"))
        assertTrue(TaskFileStore.validId("m1x2y3z4w5q6r7s8"))
        assertFalse(TaskFileStore.validId(null))
        assertFalse(TaskFileStore.validId(""))
        assertFalse(TaskFileStore.validId("short"))
        assertFalse(TaskFileStore.validId("ABCDEFGH"))
        assertFalse(TaskFileStore.validId("../etc/passwd"))
        assertFalse(TaskFileStore.validId("abc12345/.."))
        assertFalse(TaskFileStore.validId("a".repeat(25)))
    }

    @Test fun namesLoseSeparatorsAndMarkers() {
        assertEquals("a_b.mp4", TaskFileStore.safeName("a/b.mp4"))
        assertEquals("a_b.mp4", TaskFileStore.safeName("a\\b.mp4"))
        assertEquals("_passwd", TaskFileStore.safeName("../passwd"))
        assertEquals("файл", TaskFileStore.safeName(""))
        assertEquals("файл", TaskFileStore.safeName(null))
        assertEquals("x_y_.txt", TaskFileStore.safeName("x\u27e6y\u27e7.txt"))
        assertEquals("a b.txt", TaskFileStore.safeName("a   b.txt"))
    }

    @Test fun longNamesKeepExtension() {
        val n = TaskFileStore.safeName("я".repeat(300) + ".mp4")
        assertEquals(120, n.length)
        assertTrue(n.endsWith(".mp4"))
    }

    @Test fun noRangeMeansWholeFile() {
        assertNull(TaskFileStore.parseRange(null, 1000))
        assertNull(TaskFileStore.parseRange("", 1000))
        assertNull(TaskFileStore.parseRange("items=0-5", 1000))
        assertNull(TaskFileStore.parseRange("bytes=0-5,10-20", 1000))
        assertNull(TaskFileStore.parseRange("bytes=abc-", 1000))
        assertNull(TaskFileStore.parseRange("bytes=0-", 0))
    }

    @Test fun plainRanges() {
        assertArrayEquals(longArrayOf(0, 99), TaskFileStore.parseRange("bytes=0-99", 1000))
        assertArrayEquals(longArrayOf(0, 999), TaskFileStore.parseRange("bytes=0-", 1000))
        assertArrayEquals(longArrayOf(500, 999), TaskFileStore.parseRange("bytes=500-", 1000))
        assertArrayEquals(longArrayOf(900, 999), TaskFileStore.parseRange("bytes=900-5000", 1000))
        assertArrayEquals(longArrayOf(990, 999), TaskFileStore.parseRange("bytes=-10", 1000))
        assertArrayEquals(longArrayOf(0, 999), TaskFileStore.parseRange("bytes=-5000", 1000))
        assertArrayEquals(longArrayOf(5, 5), TaskFileStore.parseRange("BYTES=5-5", 1000))
    }

    @Test fun beyondTheEndIsUnsatisfiable() {
        val r = TaskFileStore.parseRange("bytes=1000-", 1000)
        assertTrue(r != null && r[0] < 0)
        val r2 = TaskFileStore.parseRange("bytes=-0", 1000)
        assertTrue(r2 != null && r2[0] < 0)
    }

    @Test fun backwardsRangeIsIgnored() {
        assertNull(TaskFileStore.parseRange("bytes=50-10", 1000))
    }

    @Test fun boundedStreamStopsAtLimit() {
        val src = ByteArray(100) { it.toByte() }
        val ins = TaskFileStore.BoundedInputStream(ByteArrayInputStream(src), 10)
        val got = ins.readBytes()
        assertEquals(10, got.size)
        assertArrayEquals(src.copyOfRange(0, 10), got)
        assertEquals(-1, ins.read())
    }

    @Test fun boundedStreamSingleBytes() {
        val ins = TaskFileStore.BoundedInputStream(ByteArrayInputStream(byteArrayOf(1, 2, 3, 4)), 2)
        assertEquals(1, ins.read())
        assertEquals(2, ins.read())
        assertEquals(-1, ins.read())
    }
}
