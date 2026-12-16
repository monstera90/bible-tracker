package com.app.lifetracker
// Версия: 1.4 (16.12) — видео в карточке на планшете: ответ 206 отдаётся с начала файла, смещение делает сам WebView (раньше пропускалось дважды). Откат: WebAssetServer.kt 1.3.
// Версия: 1.3 (15.12) — `./__tf/<id>/<имя>`: файл задачи или заметки из папки приложения ([TaskFileStore]) с перемоткой (заголовок Range → 206): видео играет обычным адресом, без blob-ссылок. Откат: WebAssetServer.kt 1.2.
// Версия: 1.2 (07.12) — `./__lan/in/<id>` и `./__lan/out/<id>`: тела запросов других устройств и ответов им ([LanSync], обмен по Wi-Fi). Откат: WebAssetServer.kt 1.1.
// Версия: 1.1 (22.11) — этап 2 (Flibusta): `./__dl/<id>` отдаёт готовый файл скачивания, запрошенного страницей (PageHandoff). Откат: WebAssetServer.kt 1.0.
// Версия: 1.0 (31.10)

import android.content.Context
import android.net.Uri
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileInputStream
import java.io.IOException
import java.io.InputStream

/**
 * Раздаёт веб-часть приложения под адресом https://localhost без сети.
 * Порядок: активный скачанный бандл (files/web/<версия>; папку выбирает WebUpdater.startLaunch() один раз при
 * создании Activity и передаёт сюда), затем встроенный из assets/www/. Бандл фиксируется на всё время работы
 * экрана: новая версия, скачанная в фоне, подхватывается только при следующем запуске (Q9).
 */
class WebAssetServer(private val context: Context, private val bundleDir: File?) {

    companion object {
        // ⚠️ НЕ МЕНЯТЬ ПОСЛЕ ПЕРВОГО РЕЛИЗА. От схемы и хоста зависит origin, а значит весь
        // localStorage / IndexedDB / OPFS приложения. Смена = пустое хранилище на устройстве (решение Q13).
        const val HOST = "localhost"
        const val ORIGIN = "https://$HOST"
        const val START_URL = "$ORIGIN/index.html"

        // Служебная страница диагностики (из assets/diag/), не часть веб-бандла.
        const val DIAG_URL = "$ORIGIN/__diag.html"
    }

    private val bundleCanon: String? = try {
        bundleDir?.canonicalPath
    } catch (e: IOException) {
        null
    }

    private val loader: WebViewAssetLoader = WebViewAssetLoader.Builder()
        .setDomain(HOST)
        .setHttpAllowed(false)
        .addPathHandler("/", AppPathHandler())
        .build()

    /** true, если адрес принадлежит самому приложению (https://localhost). */
    fun isAppUrl(uri: Uri?): Boolean {
        if (uri == null) return false
        return uri.scheme == "https" && uri.host == HOST && (uri.port == -1 || uri.port == 443)
    }

    /** Ответ для адресов приложения; для остальных (внешние сервисы) null: запрос уходит в сеть как обычно. */
    fun intercept(uri: Uri, headers: Map<String, String>? = null): WebResourceResponse? {
        if (isAppUrl(uri)) {
            val segs = uri.pathSegments
            if (segs.size >= 2 && segs[0] == "__tf") return taskFile(segs[1], headers)
        }
        return loader.shouldInterceptRequest(uri)
    }

    private inner class AppPathHandler : WebViewAssetLoader.PathHandler {
        override fun handle(path: String): WebResourceResponse? {
            var rel = path.trimStart('/')
            if (rel.isEmpty()) rel = "index.html"
            if (rel.split('/').any { it == ".." || it == "." }) return notFound()

            if (rel == "__diag.html") return openAsset("diag/diag.html", rel)

            // Файл, принятый из системного «Поделиться» (SharedInbox): ./__shared/<id>.
            if (rel.startsWith("__shared/")) return sharedFile(rel.removePrefix("__shared/"))

            // Готовая книга Flibusta, скачанная движком по запросу страницы (PageHandoff): ./__dl/<id>.
            if (rel.startsWith("__dl/")) return handoffFile(rel.removePrefix("__dl/"))

            // Обмен с другими устройствами по Wi-Fi (LanSync): ./__lan/in/<id> — тело входящего запроса, ./__lan/out/<id> — ответ на наш.
            if (rel.startsWith("__lan/")) return lanBody(rel.removePrefix("__lan/"))

            // PDF из выбранной папки поиска по PDF (PdfLibrary): ./__pdflib/<docId>.
            if (rel.startsWith("__pdflib/")) return pdfLibFile(rel.removePrefix("__pdflib/"))

            if (bundleDir != null && bundleCanon != null) {
                val file = File(bundleDir, rel)
                val inside = try {
                    file.canonicalPath.startsWith(bundleCanon + File.separator)
                } catch (e: IOException) {
                    false
                }
                if (inside && file.isFile) {
                    return try {
                        response(FileInputStream(file), rel)
                    } catch (e: IOException) {
                        notFound()
                    }
                }
            }
            return openAsset("www/$rel", rel)
        }
    }

    /** Отдаёт временную копию принятого файла страницы приложения (тот же origin). Чужие id и пути дают 404. */
    private fun sharedFile(id: String): WebResourceResponse {
        val item = SharedInbox.find(id) ?: return notFound()
        return try {
            val headers = mapOf(
                "Content-Length" to item.file.length().toString(),
                "Cache-Control" to "no-store"
            )
            WebResourceResponse(item.type, null, 200, "OK", headers, FileInputStream(item.file))
        } catch (e: IOException) {
            notFound()
        }
    }

    /** Отдаёт готовый файл скачивания по запросу страницы (тот же origin). Чужие, неготовые и уже забранные id дают 404. */
    private fun handoffFile(id: String): WebResourceResponse {
        val f = PageHandoff.file(id) ?: return notFound()
        return try {
            val headers = mapOf(
                "Content-Length" to f.length().toString(),
                "Cache-Control" to "no-store"
            )
            WebResourceResponse("application/octet-stream", null, 200, "OK", headers, FileInputStream(f))
        } catch (e: IOException) {
            notFound()
        }
    }

    /**
     * Файл задачи или заметки: `./__tf/<id>/<имя>` (имя в адресе — для вида; файл берётся по id). Понимает Range: плеер перематывает,
     * страница читает куски без загрузки файла целиком. Чужой и неверный id дают 404.
     */
    private fun taskFile(id: String, headers: Map<String, String>?): WebResourceResponse {
        val f = TaskFileStore.fileFor(context, id) ?: return notFound()
        val size = f.length()
        val mime = taskFileMime(f.name)
        val rangeHeader = headers?.entries?.firstOrNull { it.key.equals("Range", ignoreCase = true) }?.value
        val r = TaskFileStore.parseRange(rangeHeader, size)
        return try {
            if (r != null && r[0] < 0) {
                val h = mapOf("Content-Range" to "bytes */$size", "Accept-Ranges" to "bytes", "Cache-Control" to "no-store")
                WebResourceResponse(mime, null, 416, "Range Not Satisfiable", h, ByteArrayInputStream(ByteArray(0)))
            } else if (r != null) {
                val len = r[1] - r[0] + 1
                val h = mapOf(
                    "Content-Range" to "bytes ${r[0]}-${r[1]}/$size",
                    "Content-Length" to len.toString(),
                    "Accept-Ranges" to "bytes",
                    "Cache-Control" to "no-store"
                )
                // Начало диапазона WebView пропускает в потоке сам, поэтому поток идёт с нуля и обрывается на конце диапазона
                WebResourceResponse(mime, null, 206, "Partial Content", h, TaskFileStore.openRange(f, 0L, r[1] + 1))
            } else {
                val h = mapOf("Content-Length" to size.toString(), "Accept-Ranges" to "bytes", "Cache-Control" to "no-store")
                WebResourceResponse(mime, null, 200, "OK", h, FileInputStream(f))
            }
        } catch (e: IOException) {
            notFound()
        }
    }

    private fun taskFileMime(name: String): String =
        when (name.substringAfterLast('.', "").lowercase()) {
            "mp4", "m4v" -> "video/mp4"
            "mov" -> "video/quicktime"
            "webm" -> "video/webm"
            "mkv" -> "video/x-matroska"
            "3gp" -> "video/3gpp"
            "3g2" -> "video/3gpp2"
            "ogv" -> "video/ogg"
            "mp3" -> "audio/mpeg"
            "m4a" -> "audio/mp4"
            "aac" -> "audio/aac"
            "ogg", "oga", "opus" -> "audio/ogg"
            "weba" -> "audio/webm"
            "wav" -> "audio/wav"
            "flac" -> "audio/flac"
            else -> FileSaver.mimeForName(name)
        }

    /** Тело обмена по Wi-Fi: `in/<id>` или `out/<id>`; чужие и уже убранные id дают 404. */
    private fun lanBody(spec: String): WebResourceResponse {
        val parts = spec.split('/')
        if (parts.size != 2) return notFound()
        val id = parts[1].toIntOrNull() ?: return notFound()
        val bytes = (if (parts[0] == "in") LanSync.inBody(id) else if (parts[0] == "out") LanSync.outBody(id) else null) ?: return notFound()
        val headers = mapOf("Content-Length" to bytes.size.toString(), "Cache-Control" to "no-store")
        return WebResourceResponse("application/octet-stream", null, 200, "OK", headers, ByteArrayInputStream(bytes))
    }

    /** Отдаёт PDF из выбранной папки поиска по PDF странице приложения (тот же origin). Чужие id и снятое право дают 404. */
    private fun pdfLibFile(docId: String): WebResourceResponse {
        val stream = PdfLibrary.open(context, docId) ?: return notFound()
        val headers = HashMap<String, String>()
        headers["Cache-Control"] = "no-store"
        val size = PdfLibrary.size(context, docId)
        if (size > 0) headers["Content-Length"] = size.toString()
        return WebResourceResponse("application/pdf", null, 200, "OK", headers, stream)
    }

    private fun openAsset(assetPath: String, name: String): WebResourceResponse {
        return try {
            response(context.assets.open(assetPath), name)
        } catch (e: IOException) {
            notFound()
        }
    }

    private fun response(stream: InputStream, name: String): WebResourceResponse {
        val mime = mimeFor(name)
        val encoding = if (mime.startsWith("text/") || mime == "application/json" || mime == "text/javascript") "utf-8" else null
        return WebResourceResponse(mime, encoding, stream)
    }

    private fun notFound(): WebResourceResponse =
        WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))

    private fun mimeFor(name: String): String =
        when (name.substringAfterLast('.', "").lowercase()) {
            "html", "htm" -> "text/html"
            "js", "mjs" -> "text/javascript"
            "css" -> "text/css"
            "json" -> "application/json"
            "wasm" -> "application/wasm"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "gif" -> "image/gif"
            "webp" -> "image/webp"
            "svg" -> "image/svg+xml"
            "ttf" -> "font/ttf"
            "woff" -> "font/woff"
            "woff2" -> "font/woff2"
            "md", "txt" -> "text/plain"
            else -> "application/octet-stream"
        }
}
