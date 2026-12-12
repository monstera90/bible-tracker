package com.app.lifetracker
// Версия: 2.1 (12.12) — нажатие на звонящую карточку больше не открывает приложение: только гасит текущий звонок (`tapIntent` → CardAlarmReceiver.ACTION_TAP → `silence`), будильник и его повторы остаются. Откат: CardAlarms.kt 2.0.
// Версия: 2.0 (25.11)
// Версия: 1.4 (24.11) — будильники ставятся заново и звонят сразу после включения телефона, ещё до первой разблокировки (Direct Boot): состояние лежит в хранилище, доступном до разблокировки (`prefs`, с переносом из старого), обновление виджетов безопасно при заблокированном телефоне (`notifyWidgets`). Откат: CardAlarms.kt 1.3.
// Версия: 1.3 (21.11) — нажатие на карточку-будильник: одно заглушает звонок (повторы остаются — `silence`), два подряд выключают будильник совсем; завести можно и одним, и двумя (`tapDecision`, общее для виджета и приложения). Откат: CardAlarms.kt 1.2.
// Версия: 1.2 (14.11)

import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.UserManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale

/**
 * Будильники карточек вкладки 9 (карточка «Будильник», QR `lt://v1/alarm/<ЧЧММ>[,<минут>,<раз>][/<название>]`).
 *
 * Скан кода (страница: мост setCardAlarm, окно ярлыка: ScanBridge.setAlarm) заводит будильник на ближайшее время ЧЧ:ММ —
 * сегодня, если оно ещё не прошло, иначе завтра. Звонит без открытого приложения: точный будильник системы
 * (`setAlarmClock` — не откладывается режимом Doze, значок будильника в строке состояния), в момент срабатывания — уведомление-карточка:
 * категория «будильник», максимальная важность, видно на заблокированном экране, звук будильника и вибрация повторяются, пока карточку
 * не смахнут (FLAG_INSISTENT; самой не тронутой карточке — не дольше NOTIFY_TIMEOUT_MS). Смахивание гасит звонок.
 *
 * Повторы: если заданы (каждые 5/15/30 минут, 1–4 раза), будильник звонит ещё столько же раз через равные промежутки —
 * независимо от того, смахнули ли предыдущую карточку (звонков всего 1 + повторов; новый звонок заменяет прежнюю карточку).
 * Состояние — SharedPreferences `card_alarms`; после перезагрузки, смены времени и обновления приложения будильники ставятся заново
 * (NotifyReceiver → restore): звонок, опоздавший больше чем на LATE_GRACE_MS, пропускается.
 */
object CardAlarms {

    const val CHANNEL = "card_alarm"
    private const val TAG = "card-alarm-"
    private const val NOTIFICATION_ID = 4
    private const val PREFS = "card_alarms"
    private const val KEY = "alarms"
    private const val ACCENT = 0xFF8F7FB8.toInt()
    private val ID_RE = Regex("^[A-Za-z0-9]{4,32}$")
    private val EVERY_OK = setOf(0, 5, 15, 30)
    private const val TIMES_MAX = 4
    private const val LATE_GRACE_MS = 5L * 60 * 1000       // звонок, опоздавший больше чем на 5 минут (телефон был выключен), пропускается
    private const val NOTIFY_TIMEOUT_MS = 10L * 60 * 1000  // не смахнутая карточка убирается сама через 10 минут
    private val VIBRATE = longArrayOf(0, 500, 300, 500, 300, 900)
    private val LOCK = Any()

    class Alarm(
        val id: String,
        val title: String,
        val hour: Int,
        val minute: Int,
        val everyMin: Int,   // 0 — без повторов
        val times: Int,      // повторов после первого звонка (0..4)
        val firstAt: Long,   // момент первого звонка (мс)
        val k: Int           // номер ближайшего звонка: 0 — первый, 1..times — повторы
    ) {
        fun ringAt(n: Int): Long = firstAt + n.toLong() * everyMin * 60_000L
        fun nextAt(): Long = ringAt(k)
    }

    // ---------- хранилище ----------
    /**
     * Хранилище, доступное и до первой разблокировки после включения телефона (Direct Boot, Android 7+). Обычное хранилище приложения
     * в этот момент закрыто, поэтому раньше будильники нельзя было поставить заново, пока телефон не разблокируют: системные будильники
     * при перезагрузке сбрасываются. Старые данные из обычного хранилища переносятся один раз, как только оно доступно ([migrate]).
     */
    private fun prefs(ctx: Context): android.content.SharedPreferences {
        val app = ctx.applicationContext ?: ctx
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val dev = app.createDeviceProtectedStorageContext()
        val p = dev.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        migrate(app, p)
        return p
    }

    @Volatile private var migrated = false

    /** Один раз после разблокировки: будильники из обычного хранилища (версии до 1.4) дописываются в защищённое, затем удаляются из старого. */
    private fun migrate(app: Context, dev: android.content.SharedPreferences) {
        if (migrated) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            val um = app.getSystemService(Context.USER_SERVICE) as UserManager
            if (!um.isUserUnlocked) return // обычное хранилище ещё закрыто: перенесём при следующем обращении после разблокировки
        }
        try {
            val old = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val oldJson = old.getString(KEY, null)
            if (oldJson != null) {
                val merged = JSONObject(dev.getString(KEY, "{}") ?: "{}")
                val src = JSONObject(oldJson)
                val it = src.keys()
                while (it.hasNext()) {
                    val id = it.next()
                    if (!merged.has(id)) merged.put(id, src.get(id)) // то, что уже есть в новом хранилище, новее
                }
                dev.edit().putString(KEY, merged.toString()).commit()
                old.edit().remove(KEY).commit()
            }
            migrated = true
        } catch (e: Exception) {
            // перенос не удался: повторим при следующем обращении
        }
    }

    /** Перерисовка виджетов: их данные лежат в обычном хранилище, до разблокировки оно закрыто — тогда пропускаем (после разблокировки виджеты обновятся сами). */
    private fun notifyWidgets(ctx: Context) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                val um = ctx.applicationContext.getSystemService(Context.USER_SERVICE) as UserManager
                if (!um.isUserUnlocked) return
            }
            QrWidgets.onAlarmsChanged(ctx)
        } catch (e: Exception) {
            // виджет не должен мешать звонку
        }
    }

    private fun load(ctx: Context): MutableMap<String, Alarm> {
        val out = LinkedHashMap<String, Alarm>()
        try {
            val o = JSONObject(prefs(ctx).getString(KEY, "{}") ?: "{}")
            val it = o.keys()
            while (it.hasNext()) {
                val id = it.next()
                val a = o.optJSONObject(id) ?: continue
                out[id] = Alarm(
                    id, a.optString("title", ""), a.optInt("hour"), a.optInt("minute"), a.optInt("every"),
                    a.optInt("times"), a.optLong("firstAt"), a.optInt("k")
                )
            }
        } catch (e: Exception) {
            // повреждённая запись — начинаем с пустого списка
        }
        return out
    }

    private fun save(ctx: Context, map: Map<String, Alarm>) {
        val o = JSONObject()
        for ((id, a) in map) {
            o.put(
                id,
                JSONObject().put("title", a.title).put("hour", a.hour).put("minute", a.minute).put("every", a.everyMin)
                    .put("times", a.times).put("firstAt", a.firstAt).put("k", a.k)
            )
        }
        prefs(ctx).edit().putString(KEY, o.toString()).apply()
    }

    /** Заведённые будильники для страницы: [{id, title, hour, minute, every, times, k, firstAt, nextAt, now}]. */
    fun listJson(ctx: Context): String = synchronized(LOCK) {
        val now = System.currentTimeMillis()
        val arr = JSONArray()
        for (a in load(ctx).values) {
            arr.put(
                JSONObject().put("id", a.id).put("title", a.title).put("hour", a.hour).put("minute", a.minute)
                    .put("every", a.everyMin).put("times", a.times).put("k", a.k).put("firstAt", a.firstAt)
                    .put("nextAt", a.nextAt()).put("now", now)
            )
        }
        arr.toString()
    }

    /** Ближайший звонок каждого заведённого будильника: id → момент (мс). Для порядка карточек ([QrPriority]). */
    fun nextTimes(ctx: Context): Map<String, Long> = synchronized(LOCK) {
        val out = HashMap<String, Long>()
        for (a in load(ctx).values) out[a.id] = a.nextAt()
        out
    }

    /** id будильников, карточка-уведомление которых сейчас на экране (звонят, пока не смахнули). Android 6 и ниже узнать не могут — пусто. */
    fun ringingIds(ctx: Context): Set<String> {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return emptySet()
        return try {
            val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val out = HashSet<String>()
            for (n in nm.activeNotifications) {
                val tag = n.tag
                if (n.id == NOTIFICATION_ID && tag != null && tag.startsWith(TAG)) out.add(tag.substring(TAG.length))
            }
            out
        } catch (e: Exception) {
            emptySet()
        }
    }

    /** Заведён ли будильник [id] (запись есть, пока не отзвонил последний повтор): по этому виджет рисует лицо «Заведён». */
    fun isArmed(ctx: Context, id: String): Boolean = synchronized(LOCK) { load(ctx).containsKey(id) }

    // ---------- действия ----------
    /** Ближайшее ЧЧ:ММ строго после now: сегодня, если ещё не наступило, иначе завтра. */
    private fun nextOccurrence(hour: Int, minute: Int, now: Long): Long {
        val cal = Calendar.getInstance()
        cal.timeInMillis = now
        cal.set(Calendar.HOUR_OF_DAY, hour)
        cal.set(Calendar.MINUTE, minute)
        cal.set(Calendar.SECOND, 0)
        cal.set(Calendar.MILLISECOND, 0)
        if (cal.timeInMillis <= now) cal.add(Calendar.DAY_OF_YEAR, 1)
        return cal.timeInMillis
    }

    /** Заводит (или заводит заново) будильник. Возвращает момент первого звонка (мс) или 0, если параметры неверны. */
    fun set(ctx: Context, id: String, title: String, hour: Int, minute: Int, everyMin: Int, times: Int): Long = synchronized(LOCK) {
        if (!ID_RE.matches(id) || hour !in 0..23 || minute !in 0..59 || everyMin !in EVERY_OK) return 0L
        val n = if (everyMin == 0) 0 else times.coerceIn(1, TIMES_MAX)
        val firstAt = nextOccurrence(hour, minute, System.currentTimeMillis())
        val a = Alarm(id, title.take(200), hour, minute, everyMin, n, firstAt, 0)
        val map = load(ctx)
        map[id] = a // тот же id — заново
        save(ctx, map)
        cancelNotification(ctx, id) // повторный скан гасит звонок прежнего заведения
        schedule(ctx, a)
        notifyWidgets(ctx)
        firstAt
    }

    // ---------- нажатие на карточку (одно — заглушить, два — выключить) ----------
    const val TAP_ARM = 0       // будильник не заведён: завести (в виджете и в приложении не заведённый будильник ждёт второго нажатия: два подряд открывают форму правки)
    const val TAP_SILENCE = 1   // заведён, первое нажатие: заглушить звонок, повторы остаются
    const val TAP_CANCEL = 2    // второе нажатие сразу после «заглушить»: выключить совсем, вместе с повторами
    const val TAP_IGNORE = 3    // второе нажатие сразу после «завести»: ничего (иначе завели бы и тут же выключили)
    const val DOUBLE_MS = 400L  // окно двойного нажатия — то же, что ScanActivity.HABIT_DOUBLE_MS
    private val lastTap = HashMap<String, Pair<Long, Int>>() // id → (когда, что решили на первом нажатии)

    /**
     * Что делать с нажатием на карточку будильника [id] (виджет и приложение решают одинаково). Первое нажатие: не заведён — [TAP_ARM], заведён — [TAP_SILENCE];
     * второе в течение [DOUBLE_MS] — [TAP_CANCEL] (после «заглушить») или [TAP_IGNORE] (после «завести»). Решение запоминается здесь, вызывать один раз на нажатие.
     */
    fun tapDecision(ctx: Context, id: String): Int = synchronized(LOCK) {
        val now = android.os.SystemClock.elapsedRealtime()
        val last = lastTap[id]
        if (last != null && now - last.first <= DOUBLE_MS) {
            lastTap.remove(id)
            return@synchronized if (last.second == TAP_ARM) TAP_IGNORE else TAP_CANCEL
        }
        val d = if (load(ctx).containsKey(id)) TAP_SILENCE else TAP_ARM
        lastTap[id] = Pair(now, d)
        d
    }

    /** Заведён ли будильник [id] сейчас (запись в оболочке есть, пока не отзвонил последний повтор). */
    fun isSet(ctx: Context, id: String): Boolean = synchronized(LOCK) { load(ctx).containsKey(id) }

    /** Заглушить звонок: звонящая карточка-уведомление убирается, сам будильник и его повторы остаются. */
    fun silence(ctx: Context, id: String) = synchronized(LOCK) {
        if (!ID_RE.matches(id)) return@synchronized
        cancelNotification(ctx, id)
        notifyWidgets(ctx) // виджеты пересчитывают порядок: будильник больше не «звонит»
    }

    /** «Выкл.» на карточке и удаление карточки: будильник снимается вместе с повторами, звонящая карточка убирается. */
    fun cancel(ctx: Context, id: String) = synchronized(LOCK) {
        val map = load(ctx)
        map.remove(id)
        save(ctx, map)
        try {
            (ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(fireIntent(ctx, id))
        } catch (e: Exception) {
            // будильника уже нет
        }
        cancelNotification(ctx, id)
        notifyWidgets(ctx)
    }

    /** Сработал системный будильник: звонок (если не опоздал) и постановка следующего повтора. */
    fun fire(ctx: Context, id: String) = synchronized(LOCK) {
        val map = load(ctx)
        val a = map[id] ?: return@synchronized
        val now = System.currentTimeMillis()
        if (a.nextAt() > now + 2000) { // сработал раньше срока (сдвиг часов): ставим заново
            schedule(ctx, a)
            return@synchronized
        }
        if (now - a.nextAt() <= LATE_GRACE_MS) ring(ctx, a)
        var n = a.k + 1
        while (n <= a.times && a.ringAt(n) + LATE_GRACE_MS < now) n++ // пропущенные повторы не звонят
        if (n > a.times) {
            map.remove(id) // звонки закончились
            save(ctx, map)
            notifyWidgets(ctx)
        } else {
            val next = Alarm(a.id, a.title, a.hour, a.minute, a.everyMin, a.times, a.firstAt, n)
            map[id] = next
            save(ctx, map)
            schedule(ctx, next)
            notifyWidgets(ctx) // повтор прозвонил: карточка будильника поднимается наверх стопки
        }
    }

    /** После перезагрузки, смены времени и обновления приложения: будильники — заново, опоздавшие звонки пропускаются. */
    fun restore(ctx: Context) {
        val now = System.currentTimeMillis()
        val items = synchronized(LOCK) { load(ctx).values.toList() }
        for (a in items) {
            if (a.nextAt() <= now) fire(ctx, a.id) else synchronized(LOCK) { schedule(ctx, a) }
        }
    }

    // ---------- системный будильник ----------
    private fun fireIntent(ctx: Context, id: String): PendingIntent {
        val intent = Intent(ctx, CardAlarmReceiver::class.java).apply {
            action = CardAlarmReceiver.ACTION_FIRE
            data = Uri.parse("ltcardalarm://fire/$id")
            putExtra(CardAlarmReceiver.EXTRA_ID, id)
        }
        return PendingIntent.getBroadcast(ctx, ("alarmfire$id").hashCode(), intent, Compat.pendingFlags())
    }

    /** Смахивание звонящей карточки: виджеты пересчитывают порядок (будильник больше не «звонит»). */
    private fun dismissIntent(ctx: Context, id: String): PendingIntent {
        val intent = Intent(ctx, CardAlarmReceiver::class.java).apply {
            action = CardAlarmReceiver.ACTION_DISMISS
            data = Uri.parse("ltcardalarm://dismiss/$id")
            putExtra(CardAlarmReceiver.EXTRA_ID, id)
        }
        return PendingIntent.getBroadcast(ctx, ("alarmdismiss$id").hashCode(), intent, Compat.pendingFlags())
    }

    /** Нажатие на звонящую карточку: приложение не открывается, звонок гасится, будильник и повторы остаются. */
    private fun tapIntent(ctx: Context, id: String): PendingIntent {
        val intent = Intent(ctx, CardAlarmReceiver::class.java).apply {
            action = CardAlarmReceiver.ACTION_TAP
            data = Uri.parse("ltcardalarm://tap/$id")
            putExtra(CardAlarmReceiver.EXTRA_ID, id)
        }
        return PendingIntent.getBroadcast(ctx, ("alarmtap$id").hashCode(), intent, Compat.pendingFlags())
    }

    private fun openApp(ctx: Context): PendingIntent {
        val intent = Intent(ctx, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        return PendingIntent.getActivity(ctx, 6002, intent, Compat.pendingFlags())
    }

    private fun schedule(ctx: Context, a: Alarm) {
        val at = a.nextAt()
        val pending = fireIntent(ctx, a.id)
        try {
            // как у будильника-часов: точный, не откладывается Doze, не требует разрешения на точные будильники
            val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            am.setAlarmClock(AlarmManager.AlarmClockInfo(at, openApp(ctx)), pending)
        } catch (e: Exception) {
            try {
                ReminderScheduler.setAlarm(ctx, pending, at)
            } catch (e2: Exception) {
                // будильник не поставился: звонка не будет
            }
        }
    }

    // ---------- уведомление-карточка ----------
    private fun alarmSound(): Uri? =
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)

    private fun ensureChannel(ctx: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (nm.getNotificationChannel(CHANNEL) != null) return
        val ch = NotificationChannel(CHANNEL, "Будильники карточек", NotificationManager.IMPORTANCE_HIGH)
        ch.description = "Карточка на экране (в том числе заблокированном), пока её не смахнут"
        ch.enableVibration(true)
        ch.vibrationPattern = VIBRATE
        ch.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        val attrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        ch.setSound(alarmSound(), attrs)
        nm.createNotificationChannel(ch)
    }

    /** Подсвечивает экран на несколько секунд, чтобы карточка была видна на заблокированном телефоне. */
    @Suppress("DEPRECATION")
    @SuppressLint("WakelockTimeout")
    private fun wakeScreen(ctx: Context) {
        try {
            val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
            val wl = pm.newWakeLock(
                PowerManager.SCREEN_BRIGHT_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP,
                "lifetracker:card_alarm"
            )
            wl.acquire(8000L)
        } catch (e: Exception) {
            // нет разрешения или режим экономии: карточка всё равно появится
        }
    }

    @SuppressLint("MissingPermission")
    private fun ring(ctx: Context, a: Alarm) {
        try {
            ensureChannel(ctx)
            wakeScreen(ctx)
            val head = if (a.title.isBlank()) "Будильник" else a.title
            val clock = String.format(Locale.US, "%02d:%02d", a.hour, a.minute)
            val text = if (a.k > 0) "Будильник $clock · повтор ${a.k} из ${a.times}" else "Будильник $clock"
            val b = NotificationCompat.Builder(ctx, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setColor(ACCENT)
                .setContentTitle(head)
                .setContentText(text)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(false)  // смахивается в любую сторону, в том числе на заблокированном экране
                .setAutoCancel(true)
                .setWhen(a.nextAt())
                .setShowWhen(true)
                .setContentIntent(tapIntent(ctx, a.id)) // не открывает приложение
                .setDeleteIntent(dismissIntent(ctx, a.id))
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
                // каналов нет: звук и вибрацию задаёт само уведомление (канал на Android 8+ делает то же)
                b.setSound(alarmSound(), AudioManager.STREAM_ALARM)
                b.setVibrate(VIBRATE)
            } else {
                b.setTimeoutAfter(NOTIFY_TIMEOUT_MS)
            }
            val n = b.build()
            n.flags = n.flags or Notification.FLAG_INSISTENT // звук и вибрация повторяются, пока карточку не смахнут
            NotificationManagerCompat.from(ctx).notify(TAG + a.id, NOTIFICATION_ID, n)
        } catch (e: Exception) {
            // уведомления выключены: звонить нечем
        }
    }

    private fun cancelNotification(ctx: Context, id: String) {
        try {
            NotificationManagerCompat.from(ctx).cancel(TAG + id, NOTIFICATION_ID)
        } catch (e: Exception) {
            // уведомления уже нет
        }
    }
}
