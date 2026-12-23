package com.app.lifetracker
// Версия: 1.2 (18.12)
// Версия: 1.1 (08.12) — + правила дежурного режима при заблокированном экране (LanKeepLogic): периоды, окна по часам, разрешение по заряду. Откат: LanSyncTest.kt 1.0.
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

    // ---------- две области связи: свои устройства и участники группы общих задач ----------

    @Test fun peerKeysByRealm() {
        assertEquals("dAbc", LanLogic.peerKey(LanWire.REALM_ACCOUNT, "dAbc"))
        assertEquals("g:dAbc", LanLogic.peerKey(LanWire.REALM_GROUP, "dAbc"))
        assertEquals(LanWire.REALM_GROUP, LanLogic.realmOfKey("g:dAbc"))
        assertEquals(LanWire.REALM_ACCOUNT, LanLogic.realmOfKey("dAbc"))
    }

    @Test fun groupSeesOnlyGroupChannels() {
        assertTrue(LanLogic.pathAllowed(LanWire.REALM_GROUP, "/lan/grptasks"))
        assertTrue(LanLogic.pathAllowed(LanWire.REALM_GROUP, "/lan/grparchive"))
        assertFalse(LanLogic.pathAllowed(LanWire.REALM_GROUP, "/lan/state"))
        assertFalse(LanLogic.pathAllowed(LanWire.REALM_GROUP, "/lan/notes"))
        assertFalse(LanLogic.pathAllowed(LanWire.REALM_GROUP, "/lan/grptasks/../state"))
        assertFalse(LanLogic.pathAllowed(LanWire.REALM_GROUP, "/lan/grp tasks"))
        assertFalse(LanLogic.pathAllowed(LanWire.REALM_GROUP, "/other"))
    }

    @Test fun accountDoesNotReachGroupChannels() {
        assertTrue(LanLogic.pathAllowed(LanWire.REALM_ACCOUNT, "/lan/state"))
        assertTrue(LanLogic.pathAllowed(LanWire.REALM_ACCOUNT, "/lan/books"))
        assertFalse(LanLogic.pathAllowed(LanWire.REALM_ACCOUNT, "/lan/grptasks"))
    }

    @Test fun groupKeyDiffersFromAccountKey() {
        assertFalse(LanWire.accountKey("same").contentEquals(LanWire.groupKey("same")))
        assertTrue(LanWire.groupKey("g1").contentEquals(LanWire.groupKey("g1")))
        assertFalse(LanWire.groupKey("g1").contentEquals(LanWire.groupKey("g2")))
    }

    @Test fun beaconIsRecognisedByRealm() {
        val acc = LanWire.realm(LanWire.REALM_ACCOUNT, LanWire.accountKey("s123"))
        val grp = LanWire.realm(LanWire.REALM_GROUP, LanWire.groupKey("grp1"))
        val realms = listOf(acc, grp)
        val fromGroup = LanWire.parseBeacon(realms, LanWire.beaconText(grp.key, "dG", 47821))
        assertNotNull(fromGroup)
        assertEquals("dG", fromGroup!![0])
        assertEquals(LanWire.REALM_GROUP, (fromGroup[2] as LanWire.Realm).name)
        val fromAccount = LanWire.parseBeacon(realms, LanWire.beaconText(acc.key, "dA", 47822))
        assertNotNull(fromAccount)
        assertEquals(LanWire.REALM_ACCOUNT, (fromAccount!![2] as LanWire.Realm).name)
        // чужая группа и прежний приёмник (знает только личную область) маячок группы не принимают
        assertNull(LanWire.parseBeacon(realms, LanWire.beaconText(LanWire.groupKey("grp2"), "dX", 47821)))
        assertNull(LanWire.parseBeacon(listOf(acc), LanWire.beaconText(grp.key, "dG", 47821)))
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

    // ---------- дежурный режим (LanKeepLogic) ----------

    @Test fun keepPeriodsAreNested() {
        // вложенные периоды: окно редкого периода всегда совпадает с окном частого — устройства с разными периодами всё равно встречаются
        assertEquals(0L, LanKeepLogic.PERIOD_NORMAL_MS % LanKeepLogic.PERIOD_HOT_MS)
        assertEquals(0L, LanKeepLogic.PERIOD_SAVER_MS % LanKeepLogic.PERIOD_NORMAL_MS)
    }

    @Test fun keepPeriodChoice() {
        assertEquals(LanKeepLogic.PERIOD_NORMAL_MS, LanKeepLogic.periodFor(50, false, false))
        assertEquals(LanKeepLogic.PERIOD_HOT_MS, LanKeepLogic.periodFor(50, false, true))
        assertEquals(LanKeepLogic.PERIOD_SAVER_MS, LanKeepLogic.periodFor(50, true, true)) // экономия заряда важнее «горячего» обмена
        assertEquals(LanKeepLogic.PERIOD_SAVER_MS, LanKeepLogic.periodFor(19, false, true))
        assertEquals(LanKeepLogic.PERIOD_NORMAL_MS, LanKeepLogic.periodFor(20, false, false))
        assertEquals(LanKeepLogic.PERIOD_NORMAL_MS, LanKeepLogic.periodFor(-1, false, false)) // заряд неизвестен
    }

    @Test fun keepStandbyByBattery() {
        assertTrue(LanKeepLogic.standbyAllowed(true, 3)) // на зарядке всегда
        assertFalse(LanKeepLogic.standbyAllowed(false, 9))
        assertTrue(LanKeepLogic.standbyAllowed(false, 10))
        assertTrue(LanKeepLogic.standbyAllowed(false, -1))
    }

    @Test fun keepWindowBoundaries() {
        val p = LanKeepLogic.PERIOD_NORMAL_MS
        val b = 5 * p
        assertEquals(b, LanKeepLogic.windowBoundary(b + 20_000L, p)) // после границы, в пределах окна
        assertEquals(b, LanKeepLogic.windowBoundary(b, p))
        assertNull(LanKeepLogic.windowBoundary(b + 40_000L, p)) // окно закрыто
        assertNull(LanKeepLogic.windowBoundary(b + p / 2, p))
        assertEquals(b + p, LanKeepLogic.windowBoundary(b + p - 5_000L, p)) // уже в окне предстоящей границы
        assertNull(LanKeepLogic.windowBoundary(b + p - 15_000L, p)) // ещё рано
    }

    @Test fun keepWindowsAgreeDespiteClockSkew() {
        // два устройства с расхождением часов в 8 секунд попадают в одно и то же окно (одна граница) вокруг границы периода
        val p = LanKeepLogic.PERIOD_NORMAL_MS
        val b = 7 * p
        val t = b - 5_000L
        assertEquals(LanKeepLogic.windowBoundary(t, p), LanKeepLogic.windowBoundary(t + 8_000L, p))
        assertEquals(b, LanKeepLogic.windowBoundary(t + 8_000L, p))
    }

    @Test fun keepNextWindowStart() {
        val p = LanKeepLogic.PERIOD_NORMAL_MS
        val b = 5 * p
        assertEquals(b + p - LanKeepLogic.BEFORE_MS, LanKeepLogic.nextWindowStart(b + 40_000L, p))
        // «сейчас» уже в упреждении следующей границы — следующее окно через период, а не в прошлом
        assertEquals(b + 2 * p - LanKeepLogic.BEFORE_MS, LanKeepLogic.nextWindowStart(b + p - 5_000L, p))
        assertTrue(LanKeepLogic.nextWindowStart(123_456_789L, p) > 123_456_789L)
    }

    @Test fun keepWindowEnd() = assertEquals(1_000_000L + LanKeepLogic.AFTER_MS, LanKeepLogic.windowEnd(1_000_000L))

    @Test
    fun wifiAddressRanksHigher() {
        val locals = listOf(Pair(ip(192, 168, 1, 5), 24))
        assertEquals(3, LanLogic.rankOf(ip(192, 168, 1, 7), locals))
        assertEquals(0, LanLogic.rankOf(ip(10, 20, 30, 40), locals))
        assertTrue(LanLogic.isLanInterface("wlan0"))
        assertTrue(LanLogic.isLanInterface("ap0"))
        assertFalse(LanLogic.isLanInterface("rmnet_data0"))
        assertFalse(LanLogic.isLanInterface("tun0"))
    }
}
