package com.app.lifetracker
// Версия: 1.0 (09.12) — когда на телефоне есть системный остров: HyperOS (Xiaomi с фокусными уведомлениями) или Android 16+ (API 36). Запуск: ./gradlew testDebugUnitTest

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class IslandSupportTest {

    @Test fun hyperOsWithFocusProtocolIsSupported() {
        assertTrue(IslandSettings.supportedFor(isXiaomi = true, focusProtocol = 2, sdk = 34))
        assertTrue(IslandSettings.supportedFor(isXiaomi = true, focusProtocol = 3, sdk = 35))
    }

    @Test fun androidSixteenAndNewerIsSupported() {
        assertTrue(IslandSettings.supportedFor(isXiaomi = false, focusProtocol = 0, sdk = 36))
        assertTrue(IslandSettings.supportedFor(isXiaomi = false, focusProtocol = 0, sdk = 37))
    }

    @Test fun olderAndroidWithoutHyperOsIsNotSupported() {
        assertFalse(IslandSettings.supportedFor(isXiaomi = false, focusProtocol = 0, sdk = 35))
        assertFalse(IslandSettings.supportedFor(isXiaomi = false, focusProtocol = 3, sdk = 34)) // протокол есть, но не Xiaomi
        assertFalse(IslandSettings.supportedFor(isXiaomi = true, focusProtocol = 0, sdk = 34))  // Xiaomi без HyperOS (старая MIUI)
        assertFalse(IslandSettings.supportedFor(isXiaomi = true, focusProtocol = 1, sdk = 33))
    }
}
