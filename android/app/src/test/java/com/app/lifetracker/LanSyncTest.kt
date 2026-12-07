package com.app.lifetracker
// Версия: 1.0 (07.12) — тесты обмена по Wi-Fi без Android: подсети и адреса (LanLogic), маячки поиска и упаковка сообщений (LanWire).

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LanSyncTest {
    private fun ip(a: Int, b: Int, c: Int, d: Int) = byteArrayOf(a.toByte(), b.toByte(), c.toByte(), d.toByte())

    @Test fun broadcastOfClassC() = assertArrayEquals(ip(192, 168, 43, 255), LanLogic.broadcastOf(ip(192, 168, 43, 17), 24))

    @Test fun broadcastOfOddPrefix() {
        assertArrayEquals(ip(10, 1, 15, 255), LanLogic.broadcastOf(ip(10, 1, 2, 3), 20))
        assertArrayEquals(ip(192, 168, 1, 7), LanLogic.broadcastOf(ip(192, 168, 1, 5), 30))
    }

    @Test fun sameSubnetByPrefix() {
        assertTrue(LanLogic.sameSubnet(ip(192, 168, 43, 1), ip(192, 168, 43, 200), 24))
        assertFalse(LanLogic.sameSubnet(ip(192, 168, 43, 1), ip(192, 168, 44, 1), 24))
        assertTrue(LanLogic.sameSubnet(ip(10, 1, 2, 3), ip(10, 1, 15, 200), 20))
        assertFalse(LanLogic.sameSubnet(ip(10, 1, 2, 3), ip(10, 1, 16, 1), 20))
    }

    @Test fun gatewayTextFromDhcpInt() {
        assertEquals("192.168.1.1", LanLogic.gatewayText(0x0101A8C0))
        assertNull(LanLogic.gatewayText(0))
    }

    @Test fun unusableLocalAddresses() {
        assertFalse(LanLogic.usableLocalV4(ip(127, 0, 0, 1)))
        assertFalse(LanLogic.usableLocalV4(ip(169, 254, 3, 4)))
        assertFalse(LanLogic.usableLocalV4(ip(0, 0, 0, 0)))
        assertTrue(LanLogic.usableLocalV4(ip(192, 168, 43, 1)))
    }

    @Test fun beaconRoundTripAndForgery() {
        val key = LanWire.accountKey("s123")
        val text = LanWire.beaconText(key, "dAbc", 47821)
        val parsed = LanWire.parseBeacon(key, text)
        assertNotNull(parsed)
        assertEquals("dAbc", parsed!![0])
        assertEquals(47821, parsed[1])
        assertNull(LanWire.parseBeacon(LanWire.accountKey("other"), text))
        assertNull(LanWire.parseBeacon(key, text.replace("47821", "47822")))
        assertNull(LanWire.parseBeacon(key, "garbage"))
    }

    @Test fun requestAndResponsePacking() {
        val body = "привет".repeat(200).toByteArray(Charsets.UTF_8) // длинное — пойдёт через gzip
        val rq = LanWire.unpackRequest(LanWire.packRequest(9, "/lan/state", body))
        assertEquals(9, rq[0])
        assertEquals("/lan/state", rq[1])
        assertArrayEquals(body, rq[2] as ByteArray)
        val rs = LanWire.unpackResponse(LanWire.packResponse(9, 200, body), 9)
        assertEquals(200, rs[0])
        assertArrayEquals(body, rs[1] as ByteArray)
    }
}
