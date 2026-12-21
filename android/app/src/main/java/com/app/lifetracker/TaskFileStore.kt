package com.app.lifetracker
// Версия: 1.1 (16.12) — BoundedInputStream.skip переставляет позицию файла, а не читает его. Откат: TaskFileStore.kt 1.0.
// Версия: 1.0 (15.12) — хранилище видео и файлов, прикреплённых к задачам и заметкам (раньше они лежали в OPFS браузерного движка).
// Откат: файл удалить (страница сама вернётся к OPFS), NativeBridge.kt 35.9, WebAssetServer.kt 1.2, FileSaver.kt, MainActivity.kt прежних версий.

import android.content.Context
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicLong
import java.util.zip.CRC32

/**
 * Файлы задач в обычной папке приложения: `files/taskfiles/<id>/<имя файла>`. Настоящий путь, поэтому файл можно отдать странице
 * адресом с перемоткой (WebAssetServer: `./__tf/<id>/...`), открыть системным плеером или программой. Другие приложения папку не видят.
 *
 * Запись — сессиями: страница присылает куски (base64), всё пишется во временную папку `.tmp/`, и только после проверки размера
 * файл переименовывается на место. Недописанный файл в списке не появляется; недописанное при старте процесса убирается.
 * CRC32 считается при записи и хранится в `.crc.json`: им страница сверяет перенос из OPFS и собирает архив экспорта.
 */
object TaskFileStore {

    const val DIR_NAME = "taskfiles"
    private const val TMP_DIR = ".tmp"
    private const val CRC_FILE = ".crc.json"
    private const val SPACE_MARGIN = 32L * 1024 * 1024

    private val ID_RE = Regex("^[a-z0-9]{8,24}$")
    private val BAD_NAME_CHARS = Regex("[\\\\/:*?\"<>|\\u27e6\\u27e7\\u0000-\\u001f]")
    private val SPACES = Regex("\\s+")
    private val EXT_TAIL = Regex("(\\.[A-Za-z0-9]{1,8})$")

    /** Нет подходящего диапазона (416). Сравнивается по первому элементу: < 0. */
    private val UNSATISFIABLE = longArrayOf(-1L, -1L)

    private class Session(val id: String, val name: String, val total: Long, val tmp: File, val fos: FileOutputStream) {
        val out: OutputStream = BufferedOutputStream(fos, 1 shl 16)
        val crc = CRC32()
        var written = 0L
    }

    private val sessions = ConcurrentHashMap<String, Session>()
    private val counter = AtomicLong(0)
    private val lock = Any()
    private var cleaned = false
    private var crcMap: JSONObject? = null

    // ------------------------------------------------------------------ чистая логика (проверяется юнит-тестами)

    fun validId(id: String?): Boolean = id != null && ID_RE.matches(id)

    /** То же правило, что `safeName` в taskfiles.js: без разделителей путей и служебных символов, не длиннее 120 знаков. */
    fun safeName(raw: String?): String {
        var n = (raw ?: "").replace(BAD_NAME_CHARS, "_").replace(SPACES, " ").trim().trimStart('.')
        if (n.isEmpty()) n = "файл"
        if (n.length > 120) {
            val ext = EXT_TAIL.find(n)?.value ?: ""
            n = n.substring(0, 120 - ext.length) + ext
        }
        return n
    }

    /**
     * Разбор заголовка Range для файла размером [size]. null — заголовка нет, он непонятный или это несколько диапазонов:
     * отдаём файл целиком (200). Иначе [начало, конец] включительно; первый элемент < 0 — диапазон невыполним (416).
     */
    fun parseRange(header: String?, size: Long): LongArray? {
        if (header == null || size <= 0) return null
        val h = header.trim()
        if (!h.startsWith("bytes=", ignoreCase = true)) return null
        val spec = h.substring(6).trim()
        if (spec.contains(',')) return null
        val dash = spec.indexOf('-')
        if (dash < 0) return null
        val a = spec.substring(0, dash).trim()
        val b = spec.substring(dash + 1).trim()
        val start: Long
        val end: Long
        if (a.isEmpty()) {
            val n = b.toLongOrNull() ?: return null
            if (n <= 0) return UNSATISFIABLE
            start = maxOf(0L, size - n)
            end = size - 1
        } else {
            val s = a.toLongOrNull() ?: return null
            if (s < 0 || s >= size) return UNSATISFIABLE
            val e = if (b.isEmpty()) size - 1 else (b.toLongOrNull() ?: return null)
            if (e < s) return null
            start = s
            end = minOf(e, size - 1)
        }
        return longArrayOf(start, end)
    }

    /** Читает не больше [left] байт из [inner]: тело ответа 206 для запрошенного диапазона. */
    class BoundedInputStream(private val inner: InputStream, private var left: Long) : InputStream() {
        override fun read(): Int {
            if (left <= 0) return -1
            val b = inner.read()
            if (b >= 0) left--
            return b
        }

        override fun read(b: ByteArray, off: Int, len: Int): Int {
            if (left <= 0) return -1
            val n = inner.read(b, off, minOf(len.toLong(), left).toInt())
            if (n > 0) left -= n.toLong()
            return n
        }

        // перемотка без чтения пропускаемых байт (WebView так переходит к началу диапазона)
        override fun skip(n: Long): Long {
            if (n <= 0 || left <= 0) return 0
            val s = inner.skip(minOf(n, left))
            if (s > 0) left -= s
            return s
        }

        override fun available(): Int = minOf(inner.available().toLong(), left).toInt()

        override fun close() {
            inner.close()
        }
    }

    // ------------------------------------------------------------------ папка и список

    private fun dir(ctx: Context): File = File(ctx.filesDir, DIR_NAME)

    class Entry(val id: String, val name: String, val file: File)

    private fun entryOf(d: File): Entry? {
        if (!d.isDirectory || !validId(d.name)) return null
        val f = d.listFiles()?.firstOrNull { it.isFile } ?: return null
        return Entry(d.name, f.name, f)
    }

    fun list(ctx: Context): List<Entry> {
        cleanTmpOnce(ctx)
        val root = dir(ctx)
        val dirs = root.listFiles() ?: return emptyList()
        val out = ArrayList<Entry>()
        for (d in dirs) {
            val e = entryOf(d)
            if (e != null) out.add(e)
        }
        return out
    }

    /** Файл по id или null. Id проверяется, поэтому выйти за папку нельзя. */
    fun fileFor(ctx: Context, id: String?): File? {
        if (!validId(id)) return null
        return entryOf(File(dir(ctx), id!!))?.file
    }

    /** JSON-массив [{id, name, size, mtime, crc}]; crc = -1, если ещё не посчитан. */
    fun listJson(ctx: Context): String {
        val arr = JSONArray()
        for (e in list(ctx)) {
            val size = e.file.length()
            val crc = knownCrc(ctx, e.id, size)
            arr.put(
                JSONObject().put("id", e.id).put("name", e.name).put("size", size)
                    .put("mtime", e.file.lastModified()).put("crc", crc)
            )
        }
        return arr.toString()
    }

    private fun cleanTmpOnce(ctx: Context) {
        synchronized(lock) {
            if (cleaned) return
            cleaned = true
            try {
                File(dir(ctx), TMP_DIR).listFiles()?.forEach { it.delete() }
            } catch (e: Exception) {
                // временные куски недописанных файлов; на работу не влияют
            }
        }
    }

    // ------------------------------------------------------------------ запись сессиями

    /** Начало записи файла [id]. JSON {"ok":true,"token":"..."} или {"ok":false,"error":"..."}. */
    fun begin(ctx: Context, id: String?, rawName: String?, total: Long): String {
        return try {
            if (!validId(id)) return fail("неверный id файла")
            cleanTmpOnce(ctx)
            val root = dir(ctx)
            val tmpDir = File(root, TMP_DIR)
            if (!tmpDir.isDirectory && !tmpDir.mkdirs()) return fail("не удалось создать папку файлов")
            if (total > 0 && ctx.filesDir.usableSpace < total + SPACE_MARGIN) return fail("не хватает места на телефоне")
            val token = "w" + counter.incrementAndGet()
            val tmp = File(tmpDir, "${System.currentTimeMillis()}_$token.part")
            sessions[token] = Session(id!!, safeName(rawName), total, tmp, FileOutputStream(tmp))
            JSONObject().put("ok", true).put("token", token).toString()
        } catch (e: Exception) {
            fail(e.message ?: e.toString())
        }
    }

    /** Дописывает кусок (base64 без префикса). false: сессии нет, запись не удалась или файл стал больше заявленного — сессия отменяется. */
    fun append(token: String?, base64: String?): Boolean {
        val bytes = try {
            Base64.decode(base64 ?: "", Base64.DEFAULT)
        } catch (e: Exception) {
            abort(token)
            return false
        }
        return appendBytes(token, bytes)
    }

    /** То же для уже готовых байтов ([LanFetch]). */
    fun appendBytes(token: String?, bytes: ByteArray): Boolean {
        val s = sessions[token ?: return false] ?: return false
        return try {
            if (s.total > 0 && s.written + bytes.size > s.total) throw IOException("файл больше заявленного размера")
            s.out.write(bytes)
            s.crc.update(bytes, 0, bytes.size)
            s.written += bytes.size.toLong()
            true
        } catch (e: Exception) {
            abort(token)
            false
        }
    }

    /**
     * Завершает запись: сверяет размер ([expected] < 0 — не сверять), переименовывает файл на место (прежний файл с этим id заменяется).
     * JSON {"ok":true,"size":N,"crc":C} или {"ok":false,"error":"..."}; при ошибке недописанное удаляется.
     */
    fun finish(ctx: Context, token: String?, expected: Long): String {
        val s = sessions.remove(token ?: return fail("нет сессии")) ?: return fail("нет сессии")
        return try {
            s.out.flush()
            s.fos.fd.sync()
            s.out.close()
            if (expected >= 0 && s.written != expected) throw IOException("размер не совпал: записано ${s.written}, ожидалось $expected")
            if (s.tmp.length() != s.written) throw IOException("файл записан не полностью")
            val target = File(File(dir(ctx), s.id), s.name)
            val targetDir = target.parentFile!!
            if (targetDir.isDirectory) targetDir.listFiles()?.forEach { it.delete() } else if (!targetDir.mkdirs()) throw IOException("не удалось создать папку файла")
            if (!s.tmp.renameTo(target)) {
                s.tmp.inputStream().use { ins -> target.outputStream().use { o -> ins.copyTo(o) } }
                s.tmp.delete()
            }
            if (target.length() != s.written) throw IOException("файл на месте не совпал по размеру")
            val crc = s.crc.value
            putCrc(ctx, s.id, s.written, crc)
            JSONObject().put("ok", true).put("size", s.written).put("crc", crc).toString()
        } catch (e: Exception) {
            try { s.out.close() } catch (e2: Exception) { }
            s.tmp.delete()
            fail(e.message ?: e.toString())
        }
    }

    /** Отмена записи: недописанное удаляется. */
    fun abort(token: String?) {
        val s = sessions.remove(token ?: return) ?: return
        try { s.out.close() } catch (e: Exception) { }
        s.tmp.delete()
    }

    /** Удаляет файл (папку с id). true — файла больше нет. */
    fun remove(ctx: Context, id: String?): Boolean {
        if (!validId(id)) return false
        val d = File(dir(ctx), id!!)
        val ok = !d.exists() || d.deleteRecursively()
        dropCrc(ctx, id)
        return ok
    }

    // ------------------------------------------------------------------ CRC32

    private fun crcFile(ctx: Context) = File(dir(ctx), CRC_FILE)

    private fun loadCrc(ctx: Context): JSONObject {
        val cur = crcMap
        if (cur != null) return cur
        val m = try {
            val f = crcFile(ctx)
            if (f.isFile) JSONObject(f.readText()) else JSONObject()
        } catch (e: Exception) {
            JSONObject()
        }
        crcMap = m
        return m
    }

    private fun saveCrc(ctx: Context) {
        try {
            val root = dir(ctx)
            if (!root.isDirectory) root.mkdirs()
            val tmp = File(root, "$CRC_FILE.tmp")
            tmp.writeText(loadCrc(ctx).toString())
            if (!tmp.renameTo(crcFile(ctx))) {
                crcFile(ctx).writeText(tmp.readText())
                tmp.delete()
            }
        } catch (e: Exception) {
            // CRC — только удобство: потерянный пересчитывается по требованию
        }
    }

    private fun putCrc(ctx: Context, id: String, size: Long, crc: Long) {
        synchronized(lock) {
            loadCrc(ctx).put(id, JSONArray().put(size).put(crc))
            saveCrc(ctx)
        }
    }

    private fun dropCrc(ctx: Context, id: String?) {
        synchronized(lock) {
            val m = loadCrc(ctx)
            if (id != null && m.has(id)) {
                m.remove(id)
                saveCrc(ctx)
            }
        }
    }

    /** Сохранённый CRC32, если он посчитан для файла именно такого размера; иначе -1. */
    private fun knownCrc(ctx: Context, id: String, size: Long): Long {
        synchronized(lock) {
            val a = loadCrc(ctx).optJSONArray(id) ?: return -1L
            return if (a.optLong(0, -2L) == size) a.optLong(1, -1L) else -1L
        }
    }

    /** CRC32 файла: из записи, а если её нет (или размер другой) — читает файл целиком и запоминает. -1 — файла нет или он не читается. */
    fun crc(ctx: Context, id: String?): Long {
        val f = fileFor(ctx, id) ?: return -1L
        val size = f.length()
        val known = knownCrc(ctx, id!!, size)
        if (known >= 0) return known
        return try {
            val c = CRC32()
            FileInputStream(f).use { ins ->
                val buf = ByteArray(1 shl 16)
                var n = ins.read(buf)
                while (n >= 0) {
                    c.update(buf, 0, n)
                    n = ins.read(buf)
                }
            }
            putCrc(ctx, id, size, c.value)
            c.value
        } catch (e: Exception) {
            -1L
        }
    }

    // ------------------------------------------------------------------ чтение

    /** Поток части файла [start, start + length) — тело ответа 206. */
    fun openRange(f: File, start: Long, length: Long): InputStream {
        val ins = FileInputStream(f)
        try {
            ins.channel.position(start)
        } catch (e: IOException) {
            ins.close()
            throw e
        }
        return BoundedInputStream(ins, length)
    }

    private fun fail(message: String): String = JSONObject().put("ok", false).put("error", message).toString()
}
