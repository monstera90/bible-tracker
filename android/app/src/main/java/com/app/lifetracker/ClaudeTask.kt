package com.app.lifetracker
// Версия: 1.7 (12.12) — архив репозитория может быть не только bible-tracker: [download] / [downloadRetrying] принимают адрес (по умолчанию [URL_MAIN], bible-tracker не тронут); для задач fixit.zip (swipeglide) адрес берётся из настроек ([AutoCommit.fixitArchiveUrl]), имя вложения [FILE_NAME_FIXIT]. Откат: ClaudeTask.kt 1.6.
// Версия: 1.6 (11.12) — файлы задачи (видео, документы и любые другие, не картинки) уходят агенту в чат вместе с архивом и картинками. Файл передаётся странице-оболочке кусками ([ClaudeTaskFiles]: begin → append → finish, до 30 МБ на файл), в списке вложений задачи он идёт записью {name, mime, ref} вместо {name, mime, b64}; [ClaudeTaskImages.save] подбирает такой файл по ref. Откат: ClaudeTask.kt 1.5.
// Версия: 1.5 (07.12) — [ClaudeTaskZip.downloadRetrying]: скачивание архива репозитория повторяется (4 раза с паузами 4/12/30/60 с). Раньше один сбой связи (телефон долго простоял в Doze, GitHub ответил 5xx/429) сразу давал красный «!» в острове на шаге «Репозиторий», а задача «доделать в том же диалоге» терялась. Откат: ClaudeTask.kt 1.4.
// Версия: 1.4 (29.11) — итог отправки «Привета» ([AgentHello]) в [ClaudeTaskResults.add] идёт в [AgentHello.onResult], а не странице и не плашке агента: «Привет» агента не занимает. Откат: ClaudeTask.kt 1.3.
// Версия: 1.3 (27.11) — [ClaudeTaskResults.begin/end]: задача, которая уже отправляется, второй раз не принимается (повторный вызов моста с тем же id не ставит вторую отправку в очередь). Откат: ClaudeTask.kt 1.2.
// Версия: 1.2 (25.11) — [ClaudeTaskImages]: картинки задачи (JSON от страницы: имя, тип, base64) складываются в кэш и уходят в чат вместе с архивом. Откат: ClaudeTask.kt 1.1.
// Версия: 1.1 (25.11) — итог отправки задачи передаётся плашке агента в острове (AgentRuns.taskResult). Откат: ClaudeTask.kt 1.0.
// Версия: 1.0 (24.11) — отправка задачи в Claude (сундучок у задачи, my.js/claudetab.js): скачивание свежего архива репозитория в фоне ([ClaudeTaskZip]) и очередь итогов для страницы ([ClaudeTaskResults]). Саму отправку в новый диалог ведёт [ClaudeTab] (assets/claude/send_task.js).

import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ConcurrentLinkedQueue

/** Архив репозитория, который уходит в Claude вместе с текстом задачи. */
object ClaudeTaskZip {
    const val URL_MAIN = "https://github.com/monstera90/bible-tracker/archive/refs/heads/main.zip"
    /** Под этим именем архив прикрепляется в чате (так его называет и сам GitHub). */
    const val FILE_NAME = "bible-tracker-main.zip"
    /** Имя вложения для задач swipeglide (так называет архив и сам GitHub: <repo>-<ветка>.zip). */
    const val FILE_NAME_FIXIT = "swipeglide-main.zip"
    private const val DIR = "claude_task"
    private const val MAX_BYTES = 120L * 1024 * 1024
    private const val KEEP_MS = 24L * 3600 * 1000

    private fun dir(cache: File): File = File(cache, DIR).also { it.mkdirs() }

    /** Скачивает архив в кэш приложения (блокирует поток — вызывать не из потока интерфейса). */
    @Throws(IOException::class)
    fun download(cache: File, reqId: String, url: String = URL_MAIN): File {
        val d = dir(cache)
        // старые недокачанные и забытые файлы — прочь
        d.listFiles()?.forEach { if (System.currentTimeMillis() - it.lastModified() > KEEP_MS) it.delete() }
        val part = File(d, "$reqId.part")
        val out = File(d, "$reqId.zip")
        var conn: HttpURLConnection? = null
        try {
            conn = (URL(url).openConnection() as HttpURLConnection).apply {
                connectTimeout = 15000
                readTimeout = 30000
                instanceFollowRedirects = true // github.com → codeload.github.com, оба https
                setRequestProperty("User-Agent", "LifeTracker")
                setRequestProperty("Accept", "application/zip, application/octet-stream")
            }
            val code = conn.responseCode
            if (code != 200) throw IOException("GitHub ответил $code")
            var total = 0L
            conn.inputStream.use { input ->
                FileOutputStream(part).use { fos ->
                    val bufArr = ByteArray(64 * 1024)
                    while (true) {
                        val n = input.read(bufArr)
                        if (n < 0) break
                        total += n
                        if (total > MAX_BYTES) throw IOException("архив слишком большой")
                        fos.write(bufArr, 0, n)
                    }
                }
            }
            if (total < 1000) throw IOException("архив пустой")
            part.inputStream().use { ins ->
                val sig = ByteArray(2)
                if (ins.read(sig) != 2 || sig[0] != 'P'.code.toByte() || sig[1] != 'K'.code.toByte()) throw IOException("получен не zip")
            }
            out.delete()
            if (!part.renameTo(out)) throw IOException("не удалось сохранить архив")
            TrafficMeter.addRepo(cache, total)
            return out
        } catch (e: IOException) {
            part.delete()
            throw e
        } finally {
            conn?.disconnect()
        }
    }
}

/** Пауз между попытками скачивания архива (мс): после первой неудачи ждём и пробуем снова. */
private val ZIP_RETRY_DELAYS_MS = longArrayOf(4_000L, 12_000L, 30_000L, 60_000L)

/**
 * Скачивает архив с повторами: связь после долгого простоя телефона (Doze) поднимается не сразу, GitHub изредка отвечает 429/5xx.
 * Не повторяются только ошибки, которые от повтора не уйдут (архив слишком большой). Блокирует поток (до ~2 минут) — не из потока интерфейса.
 */
@Throws(IOException::class)
fun ClaudeTaskZip.downloadRetrying(cache: File, reqId: String, delaysMs: LongArray = ZIP_RETRY_DELAYS_MS, url: String = ClaudeTaskZip.URL_MAIN): File {
    var last: IOException? = null
    for (i in 0..delaysMs.size) {
        try {
            return download(cache, reqId, url)
        } catch (e: IOException) {
            last = e
            if ((e.message ?: "").contains("слишком большой") || i >= delaysMs.size) break
            try { Thread.sleep(delaysMs[i]) } catch (x: InterruptedException) { Thread.currentThread().interrupt(); break }
        }
    }
    throw last ?: IOException("не удалось скачать архив")
}

/**
 * Файлы задачи (видео, документы…), которые страница передаёт оболочке кусками: begin → append (base64) … → finish, дальше файл упоминается
 * в списке вложений по ссылке ref ([ClaudeTaskImages.save]). Целиком файл в памяти и в одном вызове моста не живёт — поэтому годится и для видео.
 */
object ClaudeTaskFiles {
    const val MAX_ONE_BYTES = 30L * 1024 * 1024   // столько принимает чат claude.ai на один файл
    const val MAX_TOTAL_BYTES = 60L * 1024 * 1024
    private const val DIR = "claude_task_refs"
    private const val KEEP_MS = 3L * 24 * 3600 * 1000
    private const val SESSION_MAX_MS = 60L * 60 * 1000
    private val REF_RE = Regex("^f[0-9a-z]{4,40}$")

    private class Sess(val file: File, val out: java.io.OutputStream, val at: Long) { var bytes = 0L }
    private val sessions = java.util.concurrent.ConcurrentHashMap<String, Sess>()
    private val counter = java.util.concurrent.atomic.AtomicLong(0)

    private fun dir(cache: File): File = File(cache, DIR).also { it.mkdirs() }

    /** Начало передачи файла. Возвращает ссылку (ref) или пустую строку при ошибке. */
    fun begin(cache: File): String {
        return try {
            val now = System.currentTimeMillis()
            // брошенные передачи (страница закрылась посреди файла) и забытые файлы — прочь
            sessions.entries.toList().forEach { if (now - it.value.at > SESSION_MAX_MS) cancel(it.key) }
            val d = dir(cache)
            d.listFiles()?.forEach { if (now - it.lastModified() > KEEP_MS && !sessions.values.any { s -> s.file == it }) it.delete() }
            val ref = "f" + java.lang.Long.toString(now, 36) + java.lang.Long.toString(counter.incrementAndGet(), 36)
            val f = File(d, "$ref.bin")
            sessions[ref] = Sess(f, FileOutputStream(f).buffered(1 shl 16), now)
            ref
        } catch (e: Exception) {
            ""
        }
    }

    /** Очередной кусок (base64 без префикса). false — передача прервана (нет сессии, нет места, файл больше лимита): файл удалён. */
    fun append(ref: String?, b64: String?): Boolean {
        val s = sessions[ref ?: return false] ?: return false
        return try {
            val bytes = Base64.decode(b64 ?: "", Base64.DEFAULT)
            if (s.bytes + bytes.size > MAX_ONE_BYTES) throw IOException("файл слишком большой")
            s.out.write(bytes)
            s.bytes += bytes.size
            true
        } catch (e: Exception) {
            cancel(ref)
            false
        }
    }

    /** Конец передачи. JSON {"ok":true,"ref":"…","bytes":N} или {"ok":false,"error":"…"}. */
    fun finish(ref: String?): String {
        val s = sessions.remove(ref ?: return fail("нет передачи")) ?: return fail("нет передачи")
        return try {
            s.out.flush()
            s.out.close()
            JSONObject().put("ok", true).put("ref", ref).put("bytes", s.bytes).toString()
        } catch (e: Exception) {
            try { s.file.delete() } catch (x: Exception) { }
            fail(e.message ?: "ошибка записи")
        }
    }

    fun cancel(ref: String?) {
        val s = sessions.remove(ref ?: return) ?: return
        try { s.out.close() } catch (e: Exception) { }
        try { s.file.delete() } catch (e: Exception) { }
    }

    /** Файл по ссылке (только законченные передачи); null — нет такого. */
    fun take(cache: File, ref: String): File? {
        if (!REF_RE.matches(ref) || sessions.containsKey(ref)) return null
        val f = File(dir(cache), "$ref.bin")
        return if (f.isFile) f else null
    }

    private fun fail(msg: String): String = JSONObject().put("ok", false).put("error", msg).toString()
}

/** Картинка задачи, которая прикрепляется в чате рядом с архивом. */
class ClaudeTaskImage(val name: String, val mime: String, val file: File)

/** Картинки задачи: страница присылает JSON-массив [{name, mime, b64}], здесь они сохраняются файлами в кэше приложения. */
object ClaudeTaskImages {
    private const val MAX_COUNT = 15 // до 10 картинок и до 5 файлов (в чате не больше 20 вложений, один слот занимает архив)
    private const val MAX_ONE_BYTES = 12L * 1024 * 1024
    private const val MAX_TOTAL_BYTES = 24L * 1024 * 1024

    /** Имя файла для чата: без путей и управляющих знаков, с расширением (по типу, если своего нет). */
    private fun cleanName(raw: String, mime: String, idx: Int, isFile: Boolean = false): String {
        var n = raw.replace(Regex("[\\\\/:*?\"<>|\\p{Cntrl}]"), "_").trim().take(120)
        if (n.isEmpty()) n = (if (isFile) "file" else "image") + (idx + 1)
        if (!Regex("\\.[A-Za-z0-9]{2,5}$").containsMatchIn(n)) {
            n += if (isFile) ".bin" else when (mime) {
                "image/jpeg" -> ".jpg"
                "image/webp" -> ".webp"
                "image/gif" -> ".gif"
                "image/svg+xml" -> ".svg"
                else -> ".png"
            }
        }
        return n
    }

    /** Пустой/некорректный список — пустой результат; ошибка записи или превышение размера — IOException. Блокирует поток. */
    @Throws(IOException::class)
    fun save(cache: File, reqId: String, json: String?): List<ClaudeTaskImage> {
        if (json.isNullOrBlank()) return emptyList()
        val arr = try { JSONArray(json) } catch (e: Exception) { throw IOException("список картинок повреждён") }
        val d = File(cache, "claude_task").also { it.mkdirs() }
        val out = ArrayList<ClaudeTaskImage>()
        var total = 0L
        var fileTotal = 0L
        try {
            for (i in 0 until minOf(arr.length(), MAX_COUNT)) {
                val o = arr.optJSONObject(i) ?: continue
                val ref = o.optString("ref", "")
                if (ref.isNotEmpty()) { // файл задачи, переданный кусками ([ClaudeTaskFiles]): копируем в кэш отправки
                    val src = ClaudeTaskFiles.take(cache, ref) ?: throw IOException("файл задачи не найден (мог быть удалён системой)")
                    val size = src.length()
                    if (size <= 0L) continue
                    if (size > ClaudeTaskFiles.MAX_ONE_BYTES) throw IOException("файл слишком большой")
                    fileTotal += size
                    if (fileTotal > ClaudeTaskFiles.MAX_TOTAL_BYTES) throw IOException("файлы слишком большие")
                    var fmime = o.optString("mime", "").lowercase()
                    if (!Regex("^[a-z0-9.+-]+/[a-z0-9.+-]+$").matches(fmime)) fmime = "application/octet-stream"
                    val ff = File(d, reqId + "_i" + i + ".bin")
                    src.copyTo(ff, overwrite = true) // ref-файл остаётся: очередь может повторить отправку; убирается по возрасту
                    out.add(ClaudeTaskImage(cleanName(o.optString("name", ""), fmime, i, true), fmime, ff))
                    continue
                }
                val b64 = o.optString("b64", "")
                if (b64.isEmpty()) continue
                val bytes = try { Base64.decode(b64, Base64.DEFAULT) } catch (e: IllegalArgumentException) { throw IOException("картинка повреждена") }
                if (bytes.isEmpty()) continue
                if (bytes.size > MAX_ONE_BYTES) throw IOException("картинка слишком большая")
                total += bytes.size
                if (total > MAX_TOTAL_BYTES) throw IOException("картинки слишком большие")
                var mime = o.optString("mime", "").lowercase()
                if (!mime.startsWith("image/")) mime = "image/png"
                val f = File(d, reqId + "_i" + i + ".bin")
                FileOutputStream(f).use { it.write(bytes) }
                out.add(ClaudeTaskImage(cleanName(o.optString("name", ""), mime, i), mime, f))
            }
        } catch (e: IOException) {
            out.forEach { it.file.delete() }
            throw e
        }
        return out
    }
}

/** Итоги отправок, которые страница забирает опросом (`claudeTaskResults`). Живут, пока жив процесс приложения. */
object ClaudeTaskResults {
    private val queue = ConcurrentLinkedQueue<JSONObject>()
    /** Задачи, принятые к отправке и ещё без итога: id → когда приняты. Запись старше [IN_FLIGHT_MAX_MS] считается забытой. */
    private val inFlight = java.util.concurrent.ConcurrentHashMap<String, Long>()
    private const val IN_FLIGHT_MAX_MS = 6L * 60 * 1000

    /** true — задача принята к отправке; false — такая отправка уже идёт (второй раз не ставим). */
    fun begin(reqId: String): Boolean {
        val now = System.currentTimeMillis()
        inFlight.entries.removeAll { now - it.value > IN_FLIGHT_MAX_MS }
        return inFlight.putIfAbsent(reqId, now) == null
    }

    /** Снять отметку «отправляется» без итога (отправка не началась). */
    fun end(reqId: String) { inFlight.remove(reqId) }

    fun add(reqId: String, ok: Boolean, msg: String) {
        inFlight.remove(reqId)
        if (reqId.startsWith(AgentHello.REQ_PREFIX)) { // «Привет» агентам: итог — только окну токенов, страница и плашка агента его не ждут
            try { AgentHello.onResult(reqId, ok, msg) } catch (e: Exception) { }
            return
        }
        queue.add(JSONObject().put("id", reqId).put("ok", ok).put("msg", msg))
        try { AgentRuns.taskResult(reqId, ok, msg) } catch (e: Exception) { } // плашка острова: успех — шаг 2, сбой — ошибка
        while (queue.size > 50) queue.poll()
    }

    /** Все накопленные итоги одним JSON-массивом; очередь очищается. */
    fun take(): String {
        val arr = JSONArray()
        while (true) {
            val r = queue.poll() ?: break
            arr.put(r)
        }
        return arr.toString()
    }
}
