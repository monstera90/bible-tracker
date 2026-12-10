package com.app.lifetracker
// Версия: 1.0 (09.12) — новый файл: запросы вкладки «Розетки» (sockets.js) к облаку Tuya. Откат: удалить файл и два метода `socketsHttpStart` / `socketsHttpResult` в NativeBridge.kt.

import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicLong

/**
 * Один https-запрос от страницы к облаку Tuya (умные розетки).
 *
 * Зачем в оболочке: облачный API Tuya не отдаёт заголовков CORS, поэтому страница (https://localhost) не может обратиться к нему сама.
 * Подпись запроса (HMAC-SHA256) страница считает сама — оболочка только отправляет готовый запрос и возвращает ответ как есть.
 * Ключи доступа остаются на устройстве: оболочка их не хранит и никуда, кроме адреса из белого списка, не отправляет.
 *
 * Не «открытый прокси»: разрешены только адреса Tuya ([hostAllowed]), только https и только методы GET / POST / PUT / DELETE.
 *
 * Работа идёт в фоне, страница не ждёт: [start] возвращает номер запроса сразу, [result] отдаёт ответ (`pending`, пока запрос идёт).
 */
object SocketsHttp {

    /** Окончания адресов дата-центров Tuya (Китай, США, Европа, Индия, Сингапур). */
    private val hostSuffixes = listOf(".tuyacn.com", ".tuyaus.com", ".tuyaeu.com", ".tuyain.com", ".iotbing.com")
    private val methods = listOf("GET", "POST", "PUT", "DELETE")

    private const val TIMEOUT_MS = 15_000
    private const val MAX_BODY = 1_000_000
    private const val KEEP_MS = 180_000L

    private val pool = Executors.newFixedThreadPool(2)
    private val counter = AtomicLong(0)

    /** Запрос → (момент запуска, ответ JSON). Пустой ответ — запрос ещё идёт. */
    private val results = ConcurrentHashMap<String, Pair<Long, String>>()

    fun hostAllowed(host: String?): Boolean {
        val h = host?.lowercase() ?: return false
        return hostSuffixes.any { h.endsWith(it) }
    }

    private fun fail(text: String): String = JSONObject().put("ok", false).put("error", text).toString()

    /**
     * [reqJson]: `{"method":"GET","url":"https://openapi.tuyaeu.com/v1.0/token?grant_type=1","headers":{"client_id":"…"},"body":"…"}`.
     * Возвращает `{"ok":true,"req":"<номер>"}` или `{"ok":false,"error":"…"}`.
     */
    fun start(reqJson: String?): String {
        val spec = try { JSONObject(reqJson ?: "") } catch (e: Exception) { return fail("Непонятный запрос") }
        val urlText = spec.optString("url").trim()
        val method = spec.optString("method", "GET").uppercase()
        val body = spec.optString("body", "")
        if (method !in methods) return fail("Метод не поддерживается")
        val url = try { URL(urlText) } catch (e: Exception) { return fail("Неверный адрес") }
        if (!url.protocol.equals("https", ignoreCase = true)) return fail("Нужен https")
        if (!hostAllowed(url.host)) return fail("Адрес не из облака Tuya")
        val headers = spec.optJSONObject("headers")

        val now = System.currentTimeMillis()
        // старые, не забранные страницей ответы не копим
        val iter = results.entries.iterator()
        while (iter.hasNext()) {
            if (now - iter.next().value.first > KEEP_MS) iter.remove()
        }
        val id = "s" + counter.incrementAndGet()
        results[id] = Pair(now, "")
        pool.execute {
            val answer = try { doRequest(url, method, headers, body) } catch (e: Exception) { fail(e.message ?: "Нет связи") }
            results[id] = Pair(System.currentTimeMillis(), answer)
        }
        return JSONObject().put("ok", true).put("req", id).toString()
    }

    private fun doRequest(url: URL, method: String, headers: JSONObject?, body: String): String {
        val conn = url.openConnection() as HttpURLConnection
        try {
            conn.requestMethod = method
            conn.connectTimeout = TIMEOUT_MS
            conn.readTimeout = TIMEOUT_MS
            conn.instanceFollowRedirects = false
            if (headers != null) {
                val keys = headers.keys()
                while (keys.hasNext()) {
                    val k = keys.next()
                    if (k.equals("host", ignoreCase = true)) continue
                    conn.setRequestProperty(k, headers.optString(k))
                }
            }
            if (method != "GET" && body.isNotEmpty()) {
                val bytes = body.toByteArray(Charsets.UTF_8)
                conn.doOutput = true
                conn.setFixedLengthStreamingMode(bytes.size)
                conn.outputStream.use { os -> os.write(bytes) }
            }
            val code = conn.responseCode
            val stream = if (code >= 400) conn.errorStream else conn.inputStream
            val out = ByteArrayOutputStream()
            if (stream != null) {
                stream.use { s ->
                    val buf = ByteArray(8192)
                    while (true) {
                        val n = s.read(buf)
                        if (n < 0) break
                        if (out.size() + n > MAX_BODY) break
                        out.write(buf, 0, n)
                    }
                }
            }
            return JSONObject().put("ok", true).put("status", code).put("body", String(out.toByteArray(), Charsets.UTF_8)).toString()
        } finally {
            conn.disconnect()
        }
    }

    /** Ответ на запрос: `{"pending":true}`, пока идёт; затем `{"ok":true,"status":200,"body":"…"}` или `{"ok":false,"error":"…"}` (отдаётся один раз). */
    fun result(req: String?): String {
        val key = req ?: return fail("Нет такого запроса")
        val r = results[key] ?: return fail("Нет такого запроса")
        if (r.second.isEmpty()) return JSONObject().put("pending", true).toString()
        results.remove(key)
        return r.second
    }
}
