// MailAuth.kt — вход в почту (mail.js): браузер телефона + приём ответа на 127.0.0.1, и запрос токена. Версия: 1.0 (30.12). Откат: удалить файл и методы mail* в NativeBridge.kt.
package com.app.lifetracker

import android.app.Activity
import android.content.Intent
import android.net.Uri
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.InetAddress
import java.net.ServerSocket
import java.net.URL
import java.net.URLEncoder
import kotlin.concurrent.thread

object MailAuth {
    private val authHosts = setOf("accounts.google.com", "login.microsoftonline.com")
    private val tokenHosts = setOf("oauth2.googleapis.com", "login.microsoftonline.com")
    @Volatile private var server: ServerSocket? = null
    @Volatile private var authAnswer = ""
    @Volatile private var tokenAnswer = ""

    private fun fail(text: String) = JSONObject().put("ok", false).put("error", text).toString()

    /** [authUrl] содержит {redirect}; [host] — "127.0.0.1" (Google) или "localhost" (Microsoft). */
    fun start(activity: Activity, authUrl: String, host: String): String {
        val check = Uri.parse(authUrl)
        if (check.scheme != "https" || check.host !in authHosts) return fail("Неверный адрес входа")
        if (host != "127.0.0.1" && host != "localhost") return fail("Неверный адрес возврата")
        try { server?.close() } catch (e: Exception) { }
        val s = ServerSocket(0, 4, InetAddress.getByName("127.0.0.1"))
        s.soTimeout = 300_000
        server = s
        authAnswer = ""
        val redirect = "http://$host:${s.localPort}"
        thread {
            try {
                while (true) {
                    val done = s.accept().use { c ->
                        c.soTimeout = 5000
                        val line = try { c.getInputStream().bufferedReader().readLine() ?: "" } catch (e: Exception) { "" }
                        val query = line.split(" ").getOrElse(1) { "" }.substringAfter("?", "")
                        val got = query.contains("code=") || query.contains("error=")
                        val page = "<meta charset=utf-8><meta name=viewport content='width=device-width'><h2>Вернитесь в приложение</h2>"
                        c.getOutputStream().write(("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nConnection: close\r\n\r\n$page").toByteArray())
                        if (got && server === s) authAnswer = JSONObject().put("ok", true).put("query", query).put("redirect", redirect).toString()
                        got
                    }
                    if (done) break
                }
            } catch (e: Exception) {
                if (server === s) authAnswer = fail("Вход не завершён")
            } finally {
                try { s.close() } catch (e: Exception) { }
            }
        }
        val url = authUrl.replace("{redirect}", URLEncoder.encode(redirect, "UTF-8"))
        activity.runOnUiThread {
            try { activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE)) }
            catch (e: Exception) { authAnswer = fail("Не найден браузер") }
        }
        return JSONObject().put("ok", true).toString()
    }

    fun result(): String = authAnswer.ifEmpty { "{\"pending\":true}" }

    fun tokenStart(urlText: String, body: String): String {
        val url = try { URL(urlText) } catch (e: Exception) { return fail("Неверный адрес") }
        if (url.protocol != "https" || url.host !in tokenHosts) return fail("Адрес не разрешён")
        tokenAnswer = ""
        thread {
            tokenAnswer = try {
                val c = url.openConnection() as HttpURLConnection
                c.requestMethod = "POST"
                c.connectTimeout = 20_000
                c.readTimeout = 20_000
                c.instanceFollowRedirects = false
                c.doOutput = true
                c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
                c.outputStream.use { it.write(body.toByteArray()) }
                val code = c.responseCode
                val text = (if (code >= 400) c.errorStream else c.inputStream)?.bufferedReader()?.use { it.readText() } ?: ""
                c.disconnect()
                JSONObject().put("ok", true).put("status", code).put("body", text).toString()
            } catch (e: Exception) { fail(e.message ?: "Нет связи") }
        }
        return JSONObject().put("ok", true).toString()
    }

    fun tokenResult(): String = tokenAnswer.ifEmpty { "{\"pending\":true}" }
}
