package com.app.lifetracker
// Версия: 2.5 (23.12) — при [CloudOff] автопроверка не идёт, проверка по кнопке работает.
// Версия: 2.4 (09.12) — «в релизах нет сборок приложения (apk-v*)», хотя APK-релиз есть: проверка смотрела только 30 последних релизов, а релизы веб-части (web-v*) выходят при каждой версии и вытесняли APK-релиз за пределы первой страницы. Теперь релизы читаются постранично (по 100, до [MAX_PAGES] страниц) и перебор останавливается, как только найден APK-релиз. Откат: ApkUpdater.kt 2.3.
// Версия: 2.3 (08.12) — получение новой сборки APK с других устройств этого аккаунта (по Wi-Fi / точке доступа, через обмен [LanSync]): галочка «Получать обновления приложения с других устройств этого аккаунта» (`peer`, [setPeer], поле `peer` в describe()); [peerOwnInfo] / [peerOwnChunk] отдают свою установленную сборку кусками, [peerBegin] / [peerWrite] / [peerFinish] / [peerAbort] принимают чужую в files/apkupdate/ (SHA-256 и versionCode проверяются; подпись проверит сам Android при установке). Полученная сборка учитывается в [latest] наравне с релизами GitHub, дальше — обычная кнопка «Скачать и установить» (файл уже на месте, сеть не нужна). Откат: ApkUpdater.kt 2.2.
// Версия: 2.2 (08.12) — диалог «Доступна новая версия приложения» при автопроверке показывается не чаще раза в неделю ([PROMPT_GAP_MS], время последнего показа — `lastPrompt`); галочка «Я хочу получать все последние обновления первым» на вкладке «Проверка обновлений» (`early`, [setEarly], поле `early` в describe()) возвращает прежнее поведение — диалог о каждой новой сборке. Ручная проверка и установка не ограничены. Откат: ApkUpdater.kt 2.1.
// Версия: 2.1 (22.11) — APK скачивается в несколько потоков (`DlMode.MULTI`, число потоков — настройка скачивания, по умолчанию 4); если сервер не отдаёт диапазоны, движок сам переходит на один поток. Откат: ApkUpdater.kt 2.0.
// Версия: 2.0 (22.11) — этап 5 ТЗ «скачивание файлов»: APK скачивает общий движок ([FileDownloads], `source = APP_UPDATE`, ход виден в острове); старый код скачивания удалён. Контракт describe()/downloadedBytes сохранён. Откат: ApkUpdater.kt 1.0.
// Версия: 1.0 (15.11) — обновление самого APK из GitHub Releases: проверка, скачивание, запуск системного установщика (ТЗ TASK_APK_SELF_UPDATE.md).

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Base64
import android.util.Log
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Обновление самого приложения (не веб-части: её обновляет [WebUpdater]).
 *
 * Как это работает:
 *  1. Проверка: список релизов `https://api.github.com/repos/<REPO>/releases` (не `/latest`: «последним» там остаётся релиз веб-части). Берётся самая
 *     свежая сборка среди релизов с тегом `apk-v*` (не draft, не prerelease): номер сборки — из тега `…-b<номер>` (иначе из «versionCode N» в описании),
 *     файл — первый `.apk` из assets с адресом `https://github.com/<REPO>/releases/download/…`. Номер сравнивается с установленным `versionCode`
 *     (его в workflow задаёт номер запуска: -PversionCode=${{ github.run_number }}).
 *  2. Автопроверка при запуске и возврате в приложение — не чаще раза в [MIN_GAP_MS]; кнопка «Проверка обновлений» проверяет принудительно.
 *     Если сборка новее и о ней ещё не отказывались, MainActivity показывает диалог «Скачать / Позже»; отказ запоминается до выхода следующей сборки.
 *     Диалог — не чаще раза в [PROMPT_GAP_MS] (неделя), если не включено «получать все обновления первым» ([setEarly]): тогда — о каждой сборке.
 *  3. Скачивание — общим движком загрузок ([FileDownloads], источник APP_UPDATE, без диалога выбора способа, один поток) в files/apkupdate/;
 *     ход виден в плавающем острове и странице «Система». Проверка размера и [verify] (тот же пакет, нужный versionCode) — хуком задачи.
 *     Если категория «Обновление приложения» включена и выбрана папка — после проверки копия ложится и туда; в «Загрузках» ничего не остаётся.
 *  4. Установка: интент ACTION_VIEW через FileProvider. На Android 8+ сначала нужно разрешение «Установка неизвестных приложений»: если его нет,
 *     открываются настройки, пользователь включает и нажимает «Установить» ещё раз. Тихой установки нет: системное подтверждение обязательно.
 * Обновление встанет поверх установленного только при той же подписи (ключ в секретах workflow менять нельзя).
 */
object ApkUpdater {
    private const val TAG = "ApkUpdater"

    /** Страниц релизов (по 100) просматривать, пока не найдётся APK-релиз: релизы веб-части (web-v*) идут впереди и могут занять первые страницы. */
    private const val MAX_PAGES = 5
    private const val API_URL = "https://api.github.com/repos/${WebUpdater.REPO}/releases?per_page=100"
    private const val DOWNLOAD_PREFIX = "https://github.com/${WebUpdater.REPO}/releases/download/"

    const val MIN_GAP_MS = 3L * 60L * 60L * 1000L
    /** Предложение обновиться при автопроверке — не чаще раза в неделю (если не включено [isEarly]). */
    const val PROMPT_GAP_MS = 7L * 24L * 60L * 60L * 1000L
    private const val MAX_APK_BYTES = 300L * 1024L * 1024L
    /** Самый большой кусок своей сборки за один ответ другому устройству (в base64 — на треть больше). */
    private const val PEER_CHUNK_MAX = 768 * 1024
    private val SHA_RE = Regex("^[0-9a-f]{64}$")
    private const val AWAIT_MAX_MS = 60L * 60L * 1000L // дольше часа ждать закачку не будем
    private const val CONNECT_TIMEOUT_MS = 15_000
    private const val READ_TIMEOUT_MS = 30_000
    private const val PREFS = "apk_updater"

    private val BUILD_RE = Regex("-b([0-9]+)$")
    private val CODE_RE = Regex("versionCode\\s+([0-9]+)")
    private val NAME_RE = Regex("^apk-v(.+?)(?:-b[0-9]+)?$")

    /** Найденная в релизах сборка: [build] — её versionCode, [name] — versionName, [size] — байт (0 — неизвестно). */
    class Info(val tag: String, val build: Long, val name: String, val url: String, val size: Long)

    @Volatile
    var latest: Info? = null
        private set

    @Volatile
    var lastResult: String = "проверок ещё не было"
        private set

    /** Сколько проверок завершилось с запуска приложения: страница по нему узнаёт, что проверка кончилась. */
    @Volatile
    var checkSeq: Int = 0
        private set

    @Volatile
    var lastCheckWall: Long = 0L
        private set

    @Volatile
    var downloading: Boolean = false
        private set

    @Volatile
    var downloadedBytes: Long = 0L
        private set

    /** Итог последней попытки установки для страницы: «» (ещё не пробовали), «установщик открыт» или «ошибка: …». */
    @Volatile
    var installNote: String = ""
        private set

    @Volatile
    private var installedCode: Long = 0L

    @Volatile
    private var installedName: String = ""

    private val checking = AtomicBoolean(false)
    private val dlBusy = AtomicBoolean(false)

    /** Сборка, полученная с другого устройства аккаунта (файл уже лежит в files/apkupdate/); null — не получали. */
    @Volatile
    private var peerInfo: Info? = null

    /** Идёт приём сборки с другого устройства. */
    private val peerBusy = AtomicBoolean(false)
    private val peerLock = Any()
    private var peerOut: java.io.RandomAccessFile? = null
    private var peerPart: File? = null
    private var peerTarget: File? = null
    private var peerBuild = 0L
    private var peerSize = 0L
    private var peerSha = ""
    private var peerName = ""

    /** Номер сборки, чей проверенный файл уже лежит в files/apkupdate/ (с GitHub или с другого устройства); 0 — не знаем. */
    @Volatile
    private var haveBuild = 0L

    @Volatile
    private var ownShaKey = ""

    @Volatile
    private var ownSha = ""

    private fun prefs(ctx: Context) = ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun loadInstalled(ctx: Context) {
        try {
            val info = ctx.packageManager.getPackageInfo(ctx.packageName, 0)
            installedCode = PackageInfoCompat.getLongVersionCode(info)
            installedName = info.versionName ?: ""
        } catch (e: Exception) {
            // версия установленной сборки неизвестна: любая найденная считается новее
        }
    }

    /** versionCode установленной сборки (0 — не удалось прочитать). */
    fun installedCode(ctx: Context): Long {
        loadInstalled(ctx)
        return installedCode
    }

    // ---------------------------------------------------------------- проверка

    /** Фоновая проверка. [onNewer] вызывается (в фоновом потоке), если найдена сборка новее установленной и о ней ещё не отказывались. */
    fun checkInBackground(ctx: Context, force: Boolean, onNewer: ((Info) -> Unit)? = null) {
        val app = ctx.applicationContext
        if (checking.get()) return
        if (!force && CloudOff.get(app)) return
        if (!force) {
            val last = prefs(app).getLong("lastAuto", 0L)
            val now = System.currentTimeMillis()
            if (last != 0L && now >= last && now - last < MIN_GAP_MS) return
        }
        val t = Thread({
            Thread.currentThread().priority = Thread.MIN_PRIORITY
            check(app)
            val l = latest
            if (onNewer != null && l != null && l.build > installedCode && prefs(app).getLong("dismissed", 0L) < l.build && promptAllowed(app)) {
                prefs(app).edit().putLong("lastPrompt", System.currentTimeMillis()).apply()
                onNewer(l)
            }
        }, "apk-updater")
        t.isDaemon = true
        t.start()
    }

    /** «Получать все обновления первым»: диалог о каждой новой сборке, без недельного промежутка. */
    fun isEarly(ctx: Context): Boolean = prefs(ctx).getBoolean("early", false)

    fun setEarly(ctx: Context, on: Boolean) {
        prefs(ctx).edit().putBoolean("early", on).apply()
    }

    /** «Получать обновления приложения с других устройств этого аккаунта» (на этом устройстве). */
    fun isPeer(ctx: Context): Boolean = prefs(ctx).getBoolean("peer", false)

    fun setPeer(ctx: Context, on: Boolean) {
        prefs(ctx).edit().putBoolean("peer", on).apply()
    }

    /** Можно ли сейчас предложить обновление: включено [isEarly] или с прошлого предложения прошла неделя (часы назад — тоже можно). */
    private fun promptAllowed(ctx: Context): Boolean {
        if (isEarly(ctx)) return true
        val last = prefs(ctx).getLong("lastPrompt", 0L)
        val now = System.currentTimeMillis()
        return last == 0L || now < last || now - last >= PROMPT_GAP_MS
    }

    /** Синхронная проверка (не из главного потока). Возвращает текст результата. */
    fun check(ctx: Context): String {
        if (!checking.compareAndSet(false, true)) return "проверка уже идёт"
        try {
            loadInstalled(ctx)
            val result = try {
                doCheck()
            } catch (e: Exception) {
                "ошибка: ${e.message ?: e.javaClass.simpleName}"
            }
            lastResult = result
            lastCheckWall = System.currentTimeMillis()
            prefs(ctx).edit().putLong("lastAuto", lastCheckWall).apply()
            checkSeq++
            Log.i(TAG, result)
            return result
        } finally {
            checking.set(false)
        }
    }

    private fun doCheck(): String {
        var best: Info? = null
        for (page in 1..MAX_PAGES) {
        val arr = JSONArray(fetchText("$API_URL&page=$page", 2 * 1024 * 1024))
        for (i in 0 until arr.length()) {
            val r = arr.optJSONObject(i) ?: continue
            if (r.optBoolean("draft", false) || r.optBoolean("prerelease", false)) continue
            val tag = r.optString("tag_name", "")
            if (!tag.startsWith("apk-v")) continue
            val fromTag = BUILD_RE.find(tag)?.groupValues?.get(1)?.toLongOrNull()
            val fromBody = CODE_RE.find(r.optString("body", ""))?.groupValues?.get(1)?.toLongOrNull()
            val build = fromTag ?: fromBody ?: continue
            val assets = r.optJSONArray("assets") ?: continue
            var url = ""
            var size = 0L
            for (j in 0 until assets.length()) {
                val a = assets.optJSONObject(j) ?: continue
                val n = a.optString("name", "")
                val u = a.optString("browser_download_url", "")
                if (n.endsWith(".apk") && u.startsWith(DOWNLOAD_PREFIX) && u.none { it.isWhitespace() }) {
                    url = u
                    size = a.optLong("size", 0L)
                    break
                }
            }
            if (url.isEmpty()) continue
            val name = NAME_RE.find(tag)?.groupValues?.get(1) ?: tag
            val cur = best
            if (cur == null || build > cur.build) best = Info(tag, build, name, url, size)
        }
        if (best != null || arr.length() < 100) break // APK-релиз найден (старее него других нет — прежние удаляются) или релизы кончились
        }
        val b = best
        var p = peerInfo
        if (p != null && p.build <= installedCode) { // уже установлена: помнить нечего
            peerInfo = null
            p = null
        }
        // сборка, полученная с другого устройства, учитывается наравне с релизами GitHub (и когда GitHub недоступен или там старее)
        val pick = if (p != null && (b == null || p.build > b.build)) p else b
        latest = pick
        if (pick == null) return "в релизах нет сборок приложения (apk-v*)"
        return if (pick.build > installedCode) {
            if (pick === p) "доступна сборка ${pick.build} (${pick.name}), получена с другого устройства, у вас $installedCode"
            else "доступна новая сборка ${pick.build} (${pick.name}), у вас $installedCode"
        } else {
            "актуально: у вас сборка $installedCode, на GitHub ${pick.build}"
        }
    }

    private fun open(url: String): HttpURLConnection {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = CONNECT_TIMEOUT_MS
        c.readTimeout = READ_TIMEOUT_MS
        c.instanceFollowRedirects = true
        c.useCaches = false
        c.setRequestProperty("User-Agent", "LifeTracker-ApkUpdater")
        c.setRequestProperty("Accept", "application/vnd.github+json, application/octet-stream, */*")
        return c
    }

    private fun fetchText(url: String, limit: Int): String {
        val c = open(url)
        try {
            val code = c.responseCode
            if (code != 200) throw IOException("HTTP $code при запросе списка релизов")
            val out = java.io.ByteArrayOutputStream()
            c.inputStream.use { input ->
                val buf = ByteArray(8 * 1024)
                while (true) {
                    val n = input.read(buf)
                    if (n < 0) break
                    out.write(buf, 0, n)
                    if (out.size() > limit) throw IOException("список релизов слишком большой")
                }
            }
            return out.toString("UTF-8")
        } finally {
            c.disconnect()
        }
    }

    // ---------------------------------------------------------------- скачивание и установка

    /** Запомнить отказ от сборки [build]: диалог про неё больше не показывается (кнопка в «Проверке обновлений» работает всегда). */
    fun dismiss(ctx: Context, build: Long) {
        prefs(ctx).edit().putLong("dismissed", build).apply()
    }

    /** Установка разрешена (до Android 8 разрешение глобальное, отдельного запроса нет). */
    fun canInstall(ctx: Context): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.O || ctx.packageManager.canRequestPackageInstalls()

    private fun verify(ctx: Context, f: File, build: Long): Boolean {
        val pi = ctx.packageManager.getPackageArchiveInfo(f.absolutePath, 0) ?: return false
        return pi.packageName == ctx.packageName && PackageInfoCompat.getLongVersionCode(pi) == build
    }

    private fun downloadIfNeeded(ctx: Context, info: Info): File {
        val d = File(ctx.filesDir, "apkupdate")
        d.mkdirs()
        val target = File(d, "LifeTracker-${info.build}.apk")
        d.listFiles()?.forEach { if (it.name != target.name) it.delete() } // прежние сборки и недокачанное не копим
        if (target.isFile && (info.size <= 0L || target.length() == info.size) && verify(ctx, target, info.build)) {
            downloadedBytes = target.length()
            haveBuild = info.build
            return target
        }
        target.delete()
        if (info.url.isEmpty()) throw IOException("файл сборки ${info.build}, полученный с другого устройства, пропал: получите его заново или проверьте обновления")
        if (!UpdateChecks.urlAllowed(info.url, DOWNLOAD_PREFIX)) throw IOException("адрес скачивания не из $DOWNLOAD_PREFIX")
        val app = ctx.applicationContext
        val task = FileDownloads.enqueue(
            app, info.url, mapOf("User-Agent" to "LifeTracker-ApkUpdater", "Accept" to "application/octet-stream, */*"),
            target.name, DlMode.MULTI, FileDownloads.threads(app), "", // несколько потоков (число — из настройки скачивания); сервер без Range — движок сам качает в один
            source = DlSource.APP_UPDATE, silent = true, showInIsland = true,
            verify = UpdateChecks.apkVerifier(info.size, MAX_APK_BYTES) { f -> verify(app, f, info.build) },
            title = "Обновление приложения", maxBytes = MAX_APK_BYTES, dest = target
        )
        val res = FileDownloads.awaitFinish(app, task, AWAIT_MAX_MS) { t ->
            downloadedBytes = t.doneBytes
            if (t.state == DlState.FAILED) { // ошибка видна в острове (там можно «повторить»): страница показывает её же
                installNote = "ошибка: " + t.error.ifEmpty { "ошибка скачивания" }
            } else if (installNote.startsWith("ошибка")) {
                installNote = ""
            }
        }
        if (!res.ok) throw IOException(res.error)
        downloadedBytes = target.length()
        haveBuild = info.build
        return target
    }

    private fun launchInstall(activity: Activity, f: File) {
        val uri = FileProvider.getUriForFile(activity, FileSaver.AUTHORITY, f)
        val i = Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        activity.startActivity(i)
    }

    /**
     * Скачать найденную сборку и открыть установщик. Возвращает «ok» (скачивание идёт в фоне, ход — в [describe]), «permission» (открыты настройки
     * «Установка неизвестных приложений»: включить и нажать ещё раз) или текст причины отказа.
     */
    fun startInstall(activity: Activity): String {
        val info = latest ?: return "сначала проверьте обновления"
        loadInstalled(activity)
        if (info.build <= installedCode) return "уже установлена последняя сборка"
        if (!canInstall(activity)) {
            installNote = ""
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                activity.runOnUiThread {
                    try {
                        val i = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.packageName))
                        activity.startActivity(i)
                    } catch (e: Exception) {
                        // настройки не открылись: пользователь включит разрешение вручную
                    }
                }
            }
            return "permission"
        }
        if (peerBusy.get()) return "идёт получение сборки с другого устройства, подождите"
        if (!dlBusy.compareAndSet(false, true)) return "уже скачивается"
        downloading = true
        downloadedBytes = 0L
        installNote = ""
        val app = activity.applicationContext
        val t = Thread({
            try {
                val f = downloadIfNeeded(app, info)
                downloading = false
                if (activity.isFinishing) {
                    installNote = "ошибка: приложение закрыто до начала установки, нажмите ещё раз"
                } else {
                    activity.runOnUiThread {
                        try {
                            launchInstall(activity, f)
                            installNote = "установщик открыт"
                        } catch (e: Exception) {
                            installNote = "ошибка: ${e.message ?: e.javaClass.simpleName}"
                        }
                    }
                }
            } catch (e: Exception) {
                installNote = "ошибка: ${e.message ?: e.javaClass.simpleName}"
            } finally {
                downloading = false
                dlBusy.set(false)
            }
        }, "apk-download")
        t.isDaemon = true
        t.start()
        return "ok"
    }

    // ---------------------------------------------------------------- получение с других устройств аккаунта

    /** Своя установленная сборка как один APK-файл: если приложение поставлено из частей (split) или файла нет — null (отдавать нечего). */
    private fun ownApk(ctx: Context): File? {
        val ai = ctx.applicationInfo
        if (!ai.splitSourceDirs.isNullOrEmpty()) return null
        val f = File(ai.sourceDir)
        return if (f.isFile && f.length() > 0L && f.length() <= MAX_APK_BYTES) f else null
    }

    private fun sha256Of(f: File): String {
        val md = MessageDigest.getInstance("SHA-256")
        f.inputStream().use { input ->
            val buf = ByteArray(64 * 1024)
            while (true) {
                val n = input.read(buf)
                if (n < 0) break
                md.update(buf, 0, n)
            }
        }
        return md.digest().joinToString("") { "%02x".format(it) }
    }

    /** JSON {code, name, size, sha} своей установленной сборки для другого устройства; «{}» — отдавать нечего. */
    fun peerOwnInfo(ctx: Context): String {
        loadInstalled(ctx)
        val f = ownApk(ctx) ?: return "{}"
        val key = f.absolutePath + ":" + f.length() + ":" + f.lastModified()
        if (key != ownShaKey) {
            ownSha = sha256Of(f)
            ownShaKey = key
        }
        return JSONObject().put("code", installedCode).put("name", installedName).put("size", f.length()).put("sha", ownSha).toString()
    }

    /** Кусок своей сборки в base64 (пустая строка — нет файла или смещение за концом). */
    fun peerOwnChunk(ctx: Context, offset: Long, len: Int): String {
        val f = ownApk(ctx) ?: return ""
        if (offset < 0L || offset >= f.length() || len <= 0) return ""
        val n = minOf(len.toLong(), PEER_CHUNK_MAX.toLong(), f.length() - offset).toInt()
        return java.io.RandomAccessFile(f, "r").use { r ->
            r.seek(offset)
            val buf = ByteArray(n)
            r.readFully(buf)
            Base64.encodeToString(buf, Base64.NO_WRAP)
        }
    }

    private fun peerReset() {
        try { peerOut?.close() } catch (e: Exception) { /* уже закрыт */ }
        peerOut = null
        peerPart?.delete()
        peerPart = null
        peerTarget = null
        peerBusy.set(false)
    }

    /** Запомнить файл сборки [build] как найденное обновление (как будто его нашла проверка). */
    private fun peerRemember(build: Long, name: String, size: Long) {
        val info = Info("peer-b$build", build, name.ifEmpty { "b$build" }, "", size)
        peerInfo = info
        val l = latest
        if (l == null || info.build > l.build) latest = info
        lastResult = "доступна сборка $build ($name), получена с другого устройства, у вас $installedCode"
        haveBuild = build
        checkSeq++
    }

    /**
     * Начать приём сборки [build] с другого устройства. «ok» — можно присылать куски с нуля ([peerWrite]), «have» — такой файл уже лежит и проверен,
     * иначе — причина отказа (не ошибка: например, галочка выключена или сборка не новее установленной).
     */
    fun peerBegin(ctx: Context, build: Long, size: Long, sha: String, name: String): String {
        loadInstalled(ctx)
        if (!isPeer(ctx)) return "выключено"
        if (build <= installedCode) return "не новее установленной"
        if (size <= 0L || size > MAX_APK_BYTES) return "неподходящий размер"
        if (!SHA_RE.matches(sha)) return "нет контрольной суммы"
        if (dlBusy.get() || downloading) return "идёт обычное скачивание"
        if (!peerBusy.compareAndSet(false, true)) return "уже принимается"
        return synchronized(peerLock) {
            try {
                val d = File(ctx.filesDir, "apkupdate")
                d.mkdirs()
                val target = File(d, "LifeTracker-$build.apk")
                if (target.isFile && target.length() == size && verify(ctx, target, build)) {
                    peerRemember(build, name.take(40), size)
                    peerBusy.set(false)
                    "have"
                } else {
                    d.listFiles()?.forEach { it.delete() } // прежние сборки и недокачанное не копим
                    val part = File(d, target.name + ".part")
                    val out = java.io.RandomAccessFile(part, "rw")
                    out.setLength(0L)
                    peerOut = out
                    peerPart = part
                    peerTarget = target
                    peerBuild = build
                    peerSize = size
                    peerSha = sha
                    peerName = name.take(40)
                    "ok"
                }
            } catch (e: Exception) {
                peerReset()
                "ошибка: ${e.message ?: e.javaClass.simpleName}"
            }
        }
    }

    /** Дописать кусок (base64) в конец принимаемого файла; [offset] должен совпадать с тем, сколько уже записано. «ok» или текст ошибки (приём при ошибке сбрасывается). */
    fun peerWrite(offset: Long, b64: String): String {
        return synchronized(peerLock) {
            val out = peerOut
            if (out == null) {
                "приём не начат"
            } else {
                try {
                    if (offset != out.length()) throw IOException("кусок не по порядку")
                    val bytes = Base64.decode(b64, Base64.DEFAULT)
                    if (bytes.isEmpty() || bytes.size > PEER_CHUNK_MAX) throw IOException("неподходящий размер куска")
                    if (offset + bytes.size > peerSize) throw IOException("кусков больше, чем размер файла")
                    out.seek(offset)
                    out.write(bytes)
                    "ok"
                } catch (e: Exception) {
                    peerReset()
                    "ошибка: ${e.message ?: e.javaClass.simpleName}"
                }
            }
        }
    }

    /** Закончить приём: размер, SHA-256, пакет и versionCode. «ok» — файл лежит на месте и учтён как найденное обновление. */
    fun peerFinish(ctx: Context): String {
        return synchronized(peerLock) {
            val out = peerOut
            val part = peerPart
            val target = peerTarget
            if (out == null || part == null || target == null) {
                "приём не начат"
            } else {
                try {
                    if (out.length() != peerSize) throw IOException("файл получен не целиком")
                    out.fd.sync()
                    out.close()
                    peerOut = null
                    if (sha256Of(part) != peerSha) throw IOException("контрольная сумма не совпала")
                    target.delete()
                    if (!part.renameTo(target)) throw IOException("не удалось сохранить файл")
                    if (!verify(ctx, target, peerBuild)) {
                        target.delete()
                        throw IOException("это не та сборка приложения")
                    }
                    val build = peerBuild
                    val name = peerName
                    val size = peerSize
                    peerPart = null
                    peerTarget = null
                    peerBusy.set(false)
                    peerRemember(build, name, size)
                    "ok"
                } catch (e: Exception) {
                    peerReset()
                    "ошибка: ${e.message ?: e.javaClass.simpleName}"
                }
            }
        }
    }

    /** Бросить приём (сеть оборвалась): недокачанный файл удаляется. */
    fun peerAbort() {
        synchronized(peerLock) { peerReset() }
    }

    /** JSON для страницы («Проверка обновлений»). */
    fun describe(ctx: Context): String {
        loadInstalled(ctx)
        val l = latest
        return JSONObject()
            .put("installedCode", installedCode)
            .put("installedName", installedName)
            .put("latestBuild", l?.build ?: 0L)
            .put("latestName", l?.name ?: "")
            .put("latestTag", l?.tag ?: "")
            .put("size", l?.size ?: 0L)
            .put("newer", l != null && l.build > installedCode)
            .put("busy", checking.get())
            .put("downloading", downloading)
            .put("downloaded", downloadedBytes)
            .put("canInstall", canInstall(ctx))
            .put("lastResult", lastResult)
            .put("lastCheckAt", lastCheckWall)
            .put("checkSeq", checkSeq)
            .put("note", installNote)
            .put("early", isEarly(ctx))
            .put("peer", isPeer(ctx))
            .put("peerBusy", peerBusy.get())
            .put("haveBuild", haveBuild)
            .put("fromPeer", latest?.tag?.startsWith("peer-") == true)
            .put("lastPromptAt", prefs(ctx).getLong("lastPrompt", 0L))
            .toString()
    }
}
