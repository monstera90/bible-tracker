package com.app.lifetracker
// Версия: 1.0 (22.12) — прямая передача файлов задач по Wi-Fi: с диска на диск, без страницы, base64 и сжатия.
// Протокол: запрос `/lan/rawfile` {id, o, n} по обычному зашифрованному соединению (LanWire), ответ — 8 байт «размер файла» + байты куска.
// Старая версия на другой стороне отвечает 404/503 — тогда страница качает прежним способом. Откат: удалить файл и его вызовы.

import android.content.Context
import android.net.wifi.WifiManager
import android.os.Handler
import android.os.Looper
import org.json.JSONObject
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.util.concurrent.ConcurrentHashMap

object LanFetch {
    const val PATH = "/lan/rawfile"
    private const val CHUNK = 4 * 1024 * 1024
    private val PAUSES = longArrayOf(500L, 1500L, 3000L, 6000L, 10000L)

    private class Partial(val token: String, var done: Long, val total: Long)
    private class State(@Volatile var s: String = "run", @Volatile var done: Long = 0L, @Volatile var total: Long = 0L, @Volatile var error: String = "")

    private val partials = ConcurrentHashMap<String, Partial>()
    private val states = ConcurrentHashMap<Int, State>()
    private val active = ConcurrentHashMap<String, Boolean>()

    private var wifiLock: WifiManager.WifiLock? = null
    private val handler by lazy { Handler(Looper.getMainLooper()) }
    private val release = Runnable {
        synchronized(this) { try { wifiLock?.let { if (it.isHeld) it.release() } } catch (e: Exception) { } }
    }

    /** Пока идут куски — Wi-Fi не экономит энергию (иначе скорость падает в разы); отпускается через 10 с тишины. */
    @Suppress("DEPRECATION")
    private fun holdWifi(ctx: Context) {
        synchronized(this) {
            try {
                var l = wifiLock
                if (l == null) {
                    val wm = ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
                    l = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "lifetracker:lanfile")
                    l.setReferenceCounted(false)
                    wifiLock = l
                }
                if (!l.isHeld) l.acquire()
            } catch (e: Exception) {
                return
            }
        }
        handler.removeCallbacks(release)
        handler.postDelayed(release, 10_000L)
    }

    /** Отдающая сторона: {статус, тело}. */
    fun serve(ctx: Context, body: ByteArray): Pair<Int, ByteArray> {
        return try {
            val q = JSONObject(String(body, Charsets.UTF_8))
            val file = TaskFileStore.fileFor(ctx, q.optString("id")) ?: return Pair(410, ByteArray(0))
            val off = q.optLong("o", -1L)
            val total = file.length()
            if (off < 0 || off > total) return Pair(410, ByteArray(0))
            holdWifi(ctx)
            val n = minOf(q.optLong("n", CHUNK.toLong()).coerceIn(1L, CHUNK.toLong()), total - off).toInt()
            val out = ByteArray(8 + n)
            ByteBuffer.wrap(out).putLong(total)
            RandomAccessFile(file, "r").use { f -> f.seek(off); f.readFully(out, 8, n) }
            Pair(200, out)
        } catch (e: Exception) {
            Pair(500, ByteArray(0))
        }
    }

    /** Принимающая сторона: качает файл в отдельном потоке; ход и итог — [stateJson]. */
    fun start(ctx: Context, reqId: Int, peerId: String, id: String, name: String, max: Long) {
        val st = State()
        states[reqId] = st
        if (!TaskFileStore.validId(id) || active.putIfAbsent(id, true) != null) {
            st.error = "этот файл уже принимается"
            st.s = "error"
            return
        }
        Thread({
            try {
                run(ctx, st, peerId, id, name, max)
            } catch (e: Exception) {
                st.error = e.message ?: e.javaClass.simpleName
                st.s = "error"
            } finally {
                active.remove(id)
            }
        }, "lan-fetch").apply { isDaemon = true }.start()
    }

    private fun run(ctx: Context, st: State, peerId: String, id: String, name: String, max: Long) {
        var part = partials[id]
        var fails = 0
        while (true) {
            val off = part?.done ?: 0L
            st.done = off
            st.total = part?.total ?: 0L
            val rq = JSONObject().put("id", id).put("o", off).put("n", CHUNK).toString().toByteArray(Charsets.UTF_8)
            val res: Pair<Int, ByteArray> = try {
                holdWifi(ctx)
                LanKeep.touch(ctx)
                LanSync.callPeer(peerId, PATH, rq)
            } catch (e: Exception) {
                if (fails >= PAUSES.size || !LanSync.isRunning()) throw e // недокачанное остаётся: продолжим со следующей сверкой
                Thread.sleep(PAUSES[fails++])
                continue
            }
            val code = res.first
            val data = res.second
            if (code == 404 || (code == 503 && part == null)) { st.s = "unsupported"; return }
            if (code == 410) { drop(id); st.s = "gone"; return }
            if (code != 200 || data.size < 8) {
                if (fails >= PAUSES.size) throw java.io.IOException("ответ $code")
                Thread.sleep(PAUSES[fails++])
                continue
            }
            fails = 0
            val total = ByteBuffer.wrap(data, 0, 8).long
            if (max > 0 && total > max) { st.s = "toobig"; return }
            if (part != null && part.total != total) { drop(id); part = null; continue } // файл сменился — заново
            var p = part
            if (p == null) {
                val r = JSONObject(TaskFileStore.begin(ctx, id, name, total))
                if (!r.optBoolean("ok")) throw java.io.IOException(r.optString("error", "не удалось начать запись"))
                p = Partial(r.getString("token"), 0L, total)
                partials[id] = p
                part = p
            }
            val bytes = data.copyOfRange(8, data.size)
            if (bytes.isEmpty() && p.done < total) { drop(id); throw java.io.IOException("пустой кусок") }
            if (!TaskFileStore.appendBytes(p.token, bytes)) { partials.remove(id); throw java.io.IOException("запись прервалась (нет места?)") }
            p.done += bytes.size.toLong()
            st.done = p.done
            st.total = total
            if (p.done >= total) {
                partials.remove(id)
                val r = JSONObject(TaskFileStore.finish(ctx, p.token, total))
                if (!r.optBoolean("ok")) throw java.io.IOException(r.optString("error", "запись не завершилась"))
                st.s = "ok"
                return
            }
        }
    }

    private fun drop(id: String) {
        partials.remove(id)?.let { TaskFileStore.abort(it.token) }
    }

    fun stateJson(reqId: Int): String {
        val st = states[reqId] ?: return "{\"s\":\"error\",\"e\":\"нет такой передачи\"}"
        val s = st.s
        val o = JSONObject().put("s", s).put("d", st.done).put("t", st.total).put("e", st.error)
        if (s != "run") states.remove(reqId)
        return o.toString()
    }
}
