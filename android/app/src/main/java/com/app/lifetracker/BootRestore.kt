package com.app.lifetracker
// Версия: 1.7 (23.12) — вкладка «Отложенные загрузки» (DeferredDownloads.kt): восстановление после перезагрузки. Откат: BootRestore.kt 1.6.
// Версия: 1.6 (18.12) — шаг AgentKeepAlive.ensure: служба слежения за ящиком запросов агенту поднимается после перезагрузки. Откат: BootRestore.kt 1.5.
// Версия: 1.5 (09.12) — шаг ScheduledSend.restore: будильник отправки простых задач по часам самой оболочкой заново после перезагрузки. Откат: BootRestore.kt 1.4.
// Версия: 1.4 (04.12) — шаг TaskSendWake.restore: будильник отправки задачи агенту по часам заново после перезагрузки / смены времени. Откат: BootRestore.kt 1.3.
// Версия: 1.3 (02.12) — шаг AutomationSchedule.restore: расписание режима полёта и точки доступа (вкладка «Автоматизация») — будильник заново и догон пропущенного после перезагрузки / смены времени. Откат: BootRestore.kt 1.2.
// Версия: 1.2 (01.12) — шаг AgentHelloSchedule.restore: «Привет» агентам по расписанию — будильник заново и догон пропущенного после перезагрузки / смены времени и часового пояса. Откат: BootRestore.kt 1.1.
// Версия: 1.1 (30.11) — шаг FloatingClock.restore: плавающие часы после перезагрузки. Откат: BootRestore.kt 1.0.
// Версия: 1.0 (22.11)

import android.content.Context
import android.os.SystemClock

/**
 * Восстановление будильников, таймеров и прочего после перезагрузки телефона. Раньше это делал только [NotifyReceiver] по BOOT_COMPLETED,
 * а на Xiaomi/HyperOS (запрет «Автозапуска») эту рассылку приложению часто не доставляют — будильники карточек оставались несозданными,
 * пока приложение не откроют. Теперь то же самое запускается ещё и с виджета «Стопка QR-карточек» (система сама зовёт его onUpdate после
 * загрузки — запрет автозапуска на это не действует) и при входе в приложение.
 *
 * [ensure] выполняет восстановление один раз за загрузку телефона (момент загрузки запоминается), поэтому звать его можно сколько угодно.
 * [run] — безусловное восстановление (смена времени/пояса, обновление приложения, BOOT_COMPLETED).
 */
object BootRestore {
    private const val PREFS = "boot_restore"
    private const val KEY_BOOT = "bootAt"
    private const val SAME_BOOT_MS = 2 * 60 * 1000L
    private val LOCK = Any()

    /** Момент загрузки телефона (мс, по настенным часам) — одинаков в пределах одной загрузки, с запасом на подстройку часов. */
    private fun bootMoment(): Long = System.currentTimeMillis() - SystemClock.elapsedRealtime()

    private fun mark(ctx: Context) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong(KEY_BOOT, bootMoment()).apply()
    }

    /** Восстановление, если после этой загрузки телефона оно ещё не выполнялось. Возвращает true, если выполнило. */
    fun ensure(ctx: Context): Boolean {
        val c = ctx.applicationContext
        synchronized(LOCK) {
            val last = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getLong(KEY_BOOT, 0L)
            if (last != 0L && Math.abs(last - bootMoment()) < SAME_BOOT_MS) return false
            mark(c) // сначала отметка: параллельный вызов (виджет и приложение сразу после загрузки) второй раз не пойдёт
        }
        run(c)
        return true
    }

    /** Всё, что система теряет при перезагрузке: каждый шаг сам по себе — сбой одного не мешает остальным. */
    fun run(ctx: Context) {
        val c = ctx.applicationContext
        synchronized(LOCK) { mark(c) }
        step { ReminderScheduler.fireDue(c) } // просроченное, пока телефон был выключен, показывается сразу (с исходным временем в тексте)
        step { ReminderScheduler.scheduleNext(c) }
        step { GroupWatcher.scheduleNextPoll(c) }
        step { AgentKeepAlive.ensure(c, fromAlarm = true) } // слежение за ящиком запросов агенту: служба и живое соединение заново, если оно было включено
        step { CardTimers.restore(c) }        // таймеры карточек: будильники и уведомления заново, закончившиеся — сразу
        step { CardAlarms.restore(c) }        // будильники карточек: заново, опоздавшие звонки пропускаются
        step { VolumeBoost.restore(c) }       // усиление громкости: эффект и служба заново, если было включено
        step { PomodoroTimer.restore(c) }     // помодоро: будильник фазы и служба заново, опоздавшие переходы догоняются
        step { StopwatchService.refresh(c) }  // секундомер: служба и остров заново, если он шёл (из фона на новых Android может быть запрещено)
        step { FloatingClock.restore(c) }     // плавающие часы: служба с окном заново, если галочка включена и есть «Поверх других приложений»
        step { AgentHelloSchedule.restore(c) } // «Привет» агентам по расписанию: будильник заново, пропущенное (до 2 ч) догоняется
        step { AutomationSchedule.restore(c) } // «Автоматизация»: режим полёта / точка доступа по расписанию — будильник заново, пропущенное (до 2 ч) догоняется
        step { AutomationWifi.start(c) }       // «Автоматизация»: события «Подключение к Wi-Fi» / «Отключение от Wi-Fi» — слежение за сетью заново
        step { DeferredDownloads.restore(c) }  // «Отложенные загрузки»: будильники и очереди заново
        step { TaskSendWake.restore(c) }       // отправка задачи агенту по часам: будильник заново, срок, пропущенный до перезагрузки, срабатывает сразу
        step { ScheduledSend.restore(c) }     // отправка простых задач по часам самой оболочкой: будильник заново, пропущенный срок сработает сразу
    }

    private fun step(f: () -> Unit) {
        try { f() } catch (e: Exception) { /* этот шаг не удался — остальные выполняются */ }
    }
}
