package com.app.lifetracker
// Версия: 1.0 (18.12) — живое соединение с «ящиком запросов агенту» ([AgentInbox]). Причина жалобы «агент в фоне не начинает работать, пока не открою приложение»: оболочка узнавала о задаче со второго устройства только по будильнику (раз в 2 минуты; в режиме Doze система пускает такой будильник не чаще ~9 минут, а на Xiaomi убитое смахиванием приложение теряет будильники совсем) — задача ждала минуты, а то и до открытия приложения. Теперь, пока на основном устройстве включено слежение, служба переднего плана ([AgentKeepAliveService]) держит открытым поток событий базы (Firebase REST streaming, `Accept: text/event-stream`) на ветку ящика: запись второго устройства доходит до оболочки за секунды, и та сразу выполняет обычный опрос [AgentInbox.poll]. Сам поток ничего не решает — он только «звонок»: что делать с записью, определяет проверенный путь [AgentInbox]. Будильники остаются страховкой. Откат: удалить файл и вызовы AgentInboxStream из AgentKeepAlive.kt / NativeBridge.kt, прежний AgentInbox.kt 2.1.

import android.content.Context
import android.net.Uri
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

object AgentInboxStream {
    private const val CONNECT_MS = 10_000
    /** База шлёт «keep-alive» примерно раз в 30 с; тишина дольше — соединение мертво (сеть сменилась, Doze). */
    private const val READ_MS = 75_000
    private const val BACKOFF_MIN_MS = 3_000L
    private const val BACKOFF_MAX_MS = 60_000L
    /** Пока идёт обработка события, процессор не засыпает (хватает на расшифровку, передачу очереди и удаление записи). */
    private const val CPU_MS = 45_000L

    private val lock = Any()
    @Volatile private var thread: Thread? = null
    @Volatile private var conn: HttpURLConnection? = null
    /** Меняется при [stop] / [restart]: старый поток видит чужое поколение и выходит. */
    @Volatile private var generation = 0

    /** Поток слежения запущен (или запускается): звать можно часто — работающий второй раз не стартует. */
    fun ensure(ctx: Context) {
        val app = ctx.applicationContext
        synchronized(lock) {
            val t = thread
            if (t != null && t.isAlive) return
            val gen = ++generation
            val nt = Thread(Runnable { loop(app, gen) }, "agent-inbox-stream")
            nt.isDaemon = true
            thread = nt
            nt.start()
        }
    }

    /** Слежение выключено (устройство больше не основное / нет синхронизации) или служба остановлена. */
    fun stop() {
        synchronized(lock) {
            generation++
            thread = null
        }
        try { conn?.disconnect() } catch (e: Exception) { }
    }

    /** Настройки слежения изменились (другой код синхронизации, другая база): подключиться заново. */
    fun restart(ctx: Context) {
        stop()
        ensure(ctx)
    }

    private fun streamUrl(ctx: Context): String? {
        val w = AgentInbox.getWatch(ctx) ?: return null
        val db = w.optString("db").trimEnd('/')
        val sid = w.optString("syncId")
        if (db.isEmpty() || sid.isEmpty()) return null
        return db + "/syncs/" + Uri.encode(sid) + "/claudeInbox.json"
    }

    /** У события есть что показать: запись появилась или изменилась (`{"path":..., "data": null}` — удаление, оно оболочку не касается). */
    private fun hasPayload(dataLine: String): Boolean = try {
        val o = JSONObject(dataLine)
        !o.isNull("data")
    } catch (e: Exception) {
        false
    }

    private fun loop(app: Context, gen: Int) {
        var backoff = BACKOFF_MIN_MS
        while (gen == generation) {
            val url = streamUrl(app) ?: break
            try {
                val c = URL(url).openConnection() as HttpURLConnection
                conn = c
                c.connectTimeout = CONNECT_MS
                c.readTimeout = READ_MS
                c.requestMethod = "GET"
                c.setRequestProperty("Accept", "text/event-stream")
                c.instanceFollowRedirects = true
                val code = c.responseCode
                if (code != 200) throw RuntimeException("HTTP $code")
                backoff = BACKOFF_MIN_MS
                c.inputStream.bufferedReader(Charsets.UTF_8).use { r ->
                    var event = ""
                    while (gen == generation) {
                        val line = r.readLine() ?: break
                        if (line.startsWith("event:")) {
                            event = line.substring(6).trim()
                        } else if (line.startsWith("data:")) {
                            if (event == "cancel" || event == "auth_revoked") break
                            if ((event == "put" || event == "patch") && hasPayload(line.substring(5).trim())) {
                                AgentInbox.holdCpu(app, CPU_MS)
                                try { AgentInbox.poll(app, true) } catch (e: Throwable) { }
                            }
                        } else if (line.isEmpty()) {
                            event = ""
                        }
                    }
                }
            } catch (e: Exception) {
                // обрыв, тишина дольше READ_MS, нет сети — переподключаемся после паузы; страховка — будильники
            } finally {
                try { conn?.disconnect() } catch (e: Exception) { }
                conn = null
            }
            if (gen != generation) break
            try { Thread.sleep(backoff) } catch (e: InterruptedException) { break }
            backoff = minOf(backoff * 2, BACKOFF_MAX_MS)
        }
        synchronized(lock) { if (thread === Thread.currentThread()) thread = null }
    }
}
