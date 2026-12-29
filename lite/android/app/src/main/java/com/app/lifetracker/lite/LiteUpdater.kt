package com.app.lifetracker.lite
// Версия: 1.0 (29.12) — обновление приложения из GitHub Releases (теги lite-v…): проверка и скачивание полного APK по кнопке, системный установщик.

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/**
 * Автоматической проверки нет: всё запускается кнопкой на вкладке «Настройки».
 * Номер сборки берётся из тега релиза `lite-v<версия>-b<номер>` и сравнивается с установленным versionCode.
 * Обновление встанет поверх установленного только при той же подписи.
 */
object LiteUpdater {
    private const val REPO = "monstera90/bible-tracker"
    private const val API = "https://api.github.com/repos/$REPO/releases?per_page=100"
    private const val PREFIX = "https://github.com/$REPO/releases/download/"
    private const val MAX_PAGES = 5
    private val TAG_RE = Regex("^lite-v(.+)-b([0-9]+)$")

    private class Info(val build: Long, val name: String, val url: String, val size: Long)

    // idle | checking | latest | available | downloading | ready
    @Volatile private var state = "idle"
    @Volatile private var error = ""
    @Volatile private var info: Info? = null
    @Volatile private var done = 0L

    fun state(ctx: Context): String {
        val own = ctx.packageManager.getPackageInfo(ctx.packageName, 0)
        return JSONObject()
            .put("state", state)
            .put("error", error)
            .put("installed", "${own.versionName} (сборка ${PackageInfoCompat.getLongVersionCode(own)})")
            .put("latest", info?.let { "${it.name} (сборка ${it.build})" } ?: "")
            .put("size", info?.size ?: 0L)
            .put("done", done)
            .toString()
    }

    private fun installedCode(ctx: Context): Long =
        PackageInfoCompat.getLongVersionCode(ctx.packageManager.getPackageInfo(ctx.packageName, 0))

    @Synchronized
    fun check(ctx: Context) {
        if (state == "checking" || state == "downloading") return
        state = "checking"
        error = ""
        Thread {
            try {
                val found = findLatest()
                info = found
                state = if (found != null && found.build > installedCode(ctx)) "available" else "latest"
            } catch (e: Exception) {
                error = "Не удалось проверить обновления: проверьте интернет и попробуйте ещё раз."
                state = "idle"
            }
        }.start()
    }

    private fun connect(url: String): HttpURLConnection {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 15_000
        c.readTimeout = 30_000
        c.useCaches = false
        c.setRequestProperty("User-Agent", "LifeTrackerLite-Updater")
        if (c.responseCode != 200) {
            val code = c.responseCode
            c.disconnect()
            throw IOException("HTTP $code")
        }
        return c
    }

    /** Релизы веб-части идут впереди, поэтому список читается постранично, пока не найдётся lite-релиз. */
    private fun findLatest(): Info? {
        var best: Info? = null
        for (page in 1..MAX_PAGES) {
            val c = connect("$API&page=$page")
            val list = try {
                JSONArray(c.inputStream.bufferedReader().use { it.readText() })
            } finally {
                c.disconnect()
            }
            for (i in 0 until list.length()) {
                val r = list.getJSONObject(i)
                if (r.optBoolean("draft") || r.optBoolean("prerelease")) continue
                val m = TAG_RE.find(r.optString("tag_name")) ?: continue
                val build = m.groupValues[2].toLongOrNull() ?: continue
                val assets = r.optJSONArray("assets") ?: continue
                for (j in 0 until assets.length()) {
                    val a = assets.getJSONObject(j)
                    val url = a.optString("browser_download_url")
                    if (!url.startsWith(PREFIX) || !url.endsWith(".apk")) continue
                    if (build > (best?.build ?: 0L)) best = Info(build, m.groupValues[1], url, a.optLong("size"))
                    break
                }
            }
            if (best != null || list.length() < 100) break
        }
        return best
    }

    /** До Android 7 установщик не принимает content://, поэтому там файл лежит во внешнем кэше. */
    private fun apkFile(ctx: Context, build: Long): File {
        val base = if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) ctx.externalCacheDir ?: ctx.cacheDir else ctx.cacheDir
        return File(File(base, "update").apply { mkdirs() }, "LifeTrackerLite-$build.apk")
    }

    private fun valid(ctx: Context, f: File, build: Long): Boolean {
        val p = ctx.packageManager.getPackageArchiveInfo(f.absolutePath, 0) ?: return false
        return p.packageName == ctx.packageName && PackageInfoCompat.getLongVersionCode(p) == build
    }

    @Synchronized
    fun download(ctx: Context) {
        val i = info ?: return
        if (state != "available") return
        state = "downloading"
        error = ""
        done = 0L
        Thread {
            var part: File? = null
            try {
                val target = apkFile(ctx, i.build)
                if (!(target.isFile && valid(ctx, target, i.build))) {
                    target.parentFile?.listFiles()?.forEach { it.delete() } // прежние сборки не копим
                    val tmp = File(target.path + ".part")
                    part = tmp
                    val c = connect(i.url)
                    try {
                        c.inputStream.use { input ->
                            tmp.outputStream().use { out ->
                                val buf = ByteArray(64 * 1024)
                                while (true) {
                                    val n = input.read(buf)
                                    if (n < 0) break
                                    out.write(buf, 0, n)
                                    done += n
                                }
                            }
                        }
                    } finally {
                        c.disconnect()
                    }
                    if (i.size > 0 && tmp.length() != i.size) throw IOException("файл получен не целиком")
                    if (!tmp.renameTo(target) || !valid(ctx, target, i.build)) throw IOException("файл повреждён")
                }
                state = "ready"
            } catch (e: Exception) {
                part?.delete()
                error = "Не удалось скачать: ${e.message ?: e.javaClass.simpleName}. Нажмите ещё раз."
                state = "available"
            }
        }.start()
    }

    /** Вызывать из главного потока. Без разрешения на установку сначала открываются настройки. */
    fun install(activity: Activity) {
        val i = info ?: return
        if (state != "ready") return
        val f = apkFile(activity, i.build)
        if (!f.isFile) {
            state = "available" // кэш очищен системой
            return
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.packageManager.canRequestPackageInstalls()) {
                Toast.makeText(activity, "Разрешите установку, вернитесь и нажмите «Установить»", Toast.LENGTH_LONG).show()
                activity.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.packageName)))
                return
            }
            val uri = if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) {
                f.setReadable(true, false)
                Uri.fromFile(f)
            } else {
                FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", f)
            }
            activity.startActivity(
                Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            )
        } catch (e: Exception) {
            Toast.makeText(activity, "Не удалось открыть установщик", Toast.LENGTH_LONG).show()
        }
    }
}
