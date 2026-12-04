package com.app.lifetracker
// Версия: 1.0 (04.12) — тесты правила «есть ли интернет» для отправки задач агентам (NetLogic.usable).

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NetStateTest {
    @Test fun validatedInternetIsUsable() = assertTrue(NetLogic.usable(hasInternet = true, validated = true))

    @Test fun wifiWithoutInternetIsNotUsable() = assertFalse(NetLogic.usable(hasInternet = true, validated = false))

    @Test fun noInternetCapabilityIsNotUsable() {
        assertFalse(NetLogic.usable(hasInternet = false, validated = false))
        assertFalse(NetLogic.usable(hasInternet = false, validated = true))
    }
}
