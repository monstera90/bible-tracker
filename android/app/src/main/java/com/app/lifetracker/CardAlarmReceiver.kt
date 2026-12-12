package com.app.lifetracker
// Версия: 1.3 (12.12) — ACTION_TAP: нажатие на звонящую карточку гасит звонок, не открывая приложение. Откат: CardAlarmReceiver.kt 1.2.
// Версия: 1.2 (24.11) — работает и до первой разблокировки телефона (directBootAware в манифесте): смахивание карточки не трогает закрытое хранилище виджетов. Откат: CardAlarmReceiver.kt 1.1.
// Версия: 1.1 (14.11)

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Получатель будильников карточек (CardAlarms), работает без запущенного приложения: наступил звонок — показать карточку
 * и поставить следующий повтор. Перезагрузку и смену времени обрабатывает NotifyReceiver (зовёт CardAlarms.restore).
 */
class CardAlarmReceiver : BroadcastReceiver() {

    companion object {
        const val ACTION_FIRE = "com.app.lifetracker.CARD_ALARM_FIRE"
        const val ACTION_DISMISS = "com.app.lifetracker.CARD_ALARM_DISMISS"
        const val ACTION_TAP = "com.app.lifetracker.CARD_ALARM_TAP"
        const val EXTRA_ID = "alarmId"
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == ACTION_DISMISS) { // звонящую карточку смахнули — порядок карточек в виджетах пересчитать
            try { QrWidgets.onAlarmsChanged(context.applicationContext) } catch (e: Exception) { /* телефон ещё заблокирован после включения: виджеты обновятся после разблокировки */ }
            return
        }
        if (intent.action == ACTION_TAP) { // нажали на звонящую карточку: гасим звонок, приложение не открываем, будильник и повторы остаются
            val id = intent.getStringExtra(EXTRA_ID) ?: return
            CardAlarms.silence(context.applicationContext, id)
            return
        }
        if (intent.action != ACTION_FIRE) return
        val id = intent.getStringExtra(EXTRA_ID) ?: return
        CardAlarms.fire(context.applicationContext, id)
    }
}
