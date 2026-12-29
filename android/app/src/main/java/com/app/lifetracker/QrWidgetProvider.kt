package com.app.lifetracker
// Версия: 2.7 (29.12) — onUpdate заново отправляет виджетам готовые карточки ([QrWidgets.resendInline]). Откат: QrWidgetProvider.kt 2.6.
// Версия: 2.6 (01.12) — onUpdate и тик виджета звонят AgentHelloSchedule.widgetBeat: «Привет» агентам по расписанию — будильник перепоставляется, если его потеряли, наступившее время ловится; цепочка «перезагрузка → виджет → BootRestore.ensure → будильник → служба» не требует открывать приложение (ТЗ TASK_HEADLESS_AGENTS.md, 3.5). Службу из виджета напрямую не запускаем. Тики виджета не учащаются, вид и логика виджета не менялись. Откат: QrWidgetProvider.kt 2.5.
// Версия: 2.5 (22.11) — после загрузки телефона onUpdate/onEnabled/тик восстанавливают будильники и таймеры (BootRestore.ensure), если BOOT_COMPLETED приложению не пришёл. Откат: QrWidgetProvider.kt 2.4.
// Версия: 2.4 (14.11)

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.os.Bundle

/** Виджет «Стопка QR-карточек» 2×2. Всё содержимое и логика — в [QrWidgets]. */
class QrWidgetProvider : AppWidgetProvider() {

    override fun onEnabled(context: Context) {
        try { BootRestore.ensure(context) } catch (e: Exception) { /* виджет работает и без этого */ }
        super.onEnabled(context)
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        // после загрузки телефона система зовёт onUpdate у виджетов, даже когда запрещён автозапуск: заодно ставим будильники заново
        try { BootRestore.ensure(context) } catch (e: Exception) { /* виджет работает и без этого */ }
        QrWidgets.resendInline(context, appWidgetIds)
        AgentHelloSchedule.widgetBeat(context) // страховка будильника «Привета» (сама ловит сбои)
        for (id in appWidgetIds) {
            try {
                QrWidgets.update(context, appWidgetManager, id)
            } catch (e: Exception) {
                // не получилось собрать один виджет — остальные обновятся
            }
        }
        QrWidgets.refreshAll(context)
    }

    override fun onAppWidgetOptionsChanged(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int, newOptions: Bundle) {
        try {
            QrWidgets.updateHostLayout(context, appWidgetManager, appWidgetId)
        } catch (e: Exception) {
            // виджет удалили или лаунчер не принял обновление
        }
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions)
    }

    override fun onDeleted(context: Context, appWidgetIds: IntArray) {
        QrWidgets.forget(context, appWidgetIds)
    }

    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            QrWidgets.ACTION_ROTATE -> {
                val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
                if (id != AppWidgetManager.INVALID_APPWIDGET_ID) QrWidgets.rotate(context, id)
            }
            QrWidgets.ACTION_RETURN -> {
                val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
                if (id != AppWidgetManager.INVALID_APPWIDGET_ID) QrWidgets.fireReturn(context, id)
            }
            QrWidgets.ACTION_TICK -> {
                try { BootRestore.ensure(context) } catch (e: Exception) { /* см. onUpdate */ }
                AgentHelloSchedule.widgetBeat(context)
                QrWidgets.refreshAll(context)
            }
            QrWidgets.ACTION_BATTERY -> QrWidgets.onBatteryTick(context)
            QrWidgets.ACTION_BT_BURST -> QrWidgets.onBtBurst(
                context,
                intent.getIntExtra(QrWidgets.EXTRA_STEP, 0),
                intent.getLongExtra(QrWidgets.EXTRA_SINCE, 0L),
                intent.getBooleanExtra(QrWidgets.EXTRA_CONNECTED, true)
            )
            "android.bluetooth.device.action.ACL_CONNECTED" -> {
                QrBattery.noteAcl(intent, true) // процесс мог быть выгружен: сразу отмечаем устройство подключённым
                QrWidgets.onBluetoothChanged(context, true)
            }
            "android.bluetooth.device.action.ACL_DISCONNECTED" -> {
                QrBattery.noteAcl(intent, false)
                QrWidgets.onBluetoothChanged(context, false)
            }
            else -> super.onReceive(context, intent)
        }
    }
}
