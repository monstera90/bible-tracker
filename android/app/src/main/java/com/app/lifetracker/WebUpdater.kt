package com.app.lifetracker
// Версия: 2.1 (23.12) — `autoAllowed`: автопроверку можно запретить, проверка по кнопке работает.
// Версия: 2.1 (08.12) — версия веб-части больше не получает «неудачную» пометку навсегда из-за одного неподтверждённого запуска. Раньше любой повторный запуск Activity до `appReady` (пересоздание после падения рендера или «белого экрана», ручной перезапуск, убийство процесса системой, запуск в фоне по будильнику) и сторож в 30 с даже при свёрнутом приложении сразу заносили версию в `bad`, а `bad` не снималась ничем — телефон оставался на старой веб-части, пока не выйдет следующая. Теперь: (1) неподтверждённый запуск считается (`tries`), в `bad` версия попадает после MAX_TRIAL_STARTS запусков подряд без `appReady` или когда сторож (MainActivity 20.8) не дождался подтверждения при открытом окне; (2) для каждой неудачной версии записана причина (`why`, в describe() и в тексте проверки); (3) ручная проверка («Проверить обновления») снимает пометку и пробует версию снова, автопроверка по-прежнему пропускает; (4) старый state.json (rev < 2) теряет `bad` — те пометки ставились по прежнему правилу «один раз и навсегда». Откат: WebUpdater.kt 2.0.
// Версия: 2.0 (22.11) — этап 5 ТЗ «скачивание файлов»: zip веб-части скачивает общий движок ([FileDownloads], `source = WEB_BUNDLE`; в «Загрузки» и папки не попадает), старый `download` удалён; в острове — только при ручной проверке. Откат: WebUpdater.kt 1.2.
// Версия: 1.2 (15.11) — `minApk` в version.json: если установленный versionCode меньше, веб-часть не скачивается и страница получает `needApk`; в describe() ещё `latest` (последняя версия в репозитории) и `lastCheckAt`.
// Версия: 1.1 (24.10) — счётчик завершённых проверок `checkSeq` (в describe() и для вкладки «Проверка обновлений»).
// Версия: 1.0 (16.10) — activeBundleReadOnly(): чтение активного бандла без изменения состояния (для ScanActivity).

import android.content.Context
import android.os.SystemClock
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream

/**
 * Live-update веб-части (ПЕРЕЕЗД_В_APK.md, 6.5). Своя реализация, без сторонних плагинов.
 *
 * Как это работает:
 *  1. Проверка: скачивается version.json из последнего GitHub Release ({version, url, sha256}).
 *  2. Если версия новее известных (встроенной, активной, ожидающей), zip скачивается в фоне, проверяется sha256,
 *     распаковывается в files/web/<версия>.tmp (с защитой от zip-slip), проверяется и атомарно переименовывается
 *     в files/web/<версия>. Версия записывается как «ожидающая» (pending). Работающая страница не меняется.
 *  3. При СЛЕДУЮЩЕМ запуске (startLaunch) ожидающая версия становится активной и идёт «пробным» запуском (trial).
 *     Страница после старта вызывает LifeTrackerNative.appReady(версия), и пробный запуск подтверждается.
 *  4. Если подтверждения нет (следующий запуск застаёт неподтверждённую пробную версию, либо сработал сторож в
 *     MainActivity), версия помечается неудачной (bad), указатель откатывается на последнюю рабочую (lastGood),
 *     а при её отсутствии на встроенный бандл из assets/www/.
 *  5. Хранятся только активная, последняя рабочая и ожидающая версии, остальные папки удаляются.
 *
 * Состояние: files/web/state.json (запись атомарная). Данные приложения (localStorage, IndexedDB, OPFS) не
 * затрагиваются: адрес https://localhost не меняется (см. WebAssetServer.HOST).
 */
class WebUpdater(
    private val webRoot: File,
    private val builtinVersionProvider: () -> String?,
    private val guardBusy: Boolean = true
) {

    /** false — сама веб-часть не проверяется и не качается (только по кнопке, force = true). */
    var autoAllowed: () -> Boolean = { true }

    class State(
        var active: String? = null,
        var lastGood: String? = null,
        var pending: String? = null,
        var trial: String? = null,
        val bad: MutableList<String> = mutableListOf(),
        var tries: Int = 0, // сколько запусков подряд пробная версия не подтвердила запуск
        val why: MutableMap<String, String> = mutableMapOf() // версия из bad → причина
    )

    companion object {
        private const val TAG = "WebUpdater"

        // Репозиторий зашит намеренно: адрес архива из version.json принимается только отсюда.
        const val REPO = "monstera90/bible-tracker"
        const val VERSION_URL = "https://github.com/$REPO/releases/latest/download/version.json"
        const val ZIP_URL_PREFIX = "https://github.com/$REPO/releases/download/"

        const val MIN_CHECK_GAP_MS = 15L * 60L * 1000L
        const val MAX_ZIP_BYTES = 40L * 1024L * 1024L
        const val MAX_UNPACKED_BYTES = 120L * 1024L * 1024L
        const val MAX_ENTRIES = 1000
        const val MAX_BAD = 20

        // Столько запусков подряд пробная версия может не дойти до appReady, прежде чем её признают неудачной.
        // Один неподтверждённый запуск ничего не доказывает: окно могли закрыть, процесс убить, Activity пересоздать.
        const val MAX_TRIAL_STARTS = 3
        private const val STATE_REV = 2
        private const val CONNECT_TIMEOUT_MS = 15_000
        private const val READ_TIMEOUT_MS = 30_000

        private val VERSION_RE = Regex("^v[0-9]+(\\.[0-9]+){1,3}$")
        private val SHA_RE = Regex("^[0-9a-f]{64}$")

        private val LOCK = Any()
        private val busy = AtomicBoolean(false)

        @Volatile
        private var lastCheckAt = 0L

        @Volatile
        var lastResult: String = "проверок ещё не было"
            private set

        /** Сколько проверок завершилось с запуска приложения (растёт после каждой): страница по нему узнаёт, что проверка кончилась. */
        @Volatile
        var checkSeq: Int = 0
            private set

        /** versionCode установленного APK (задаёт MainActivity до проверки; 0 — неизвестно, ограничение `minApk` тогда не действует). */
        @Volatile
        var installedApk: Long = 0L

        /** Контекст приложения для общего движка скачивания (задаёт MainActivity; без него веб-часть не скачивается). */
        @Volatile
        var appContext: Context? = null

        private const val AWAIT_MAX_MS = 30L * 60L * 1000L // дольше получаса ждать закачку не будем

        /** Нужная сборка APK, если последняя веб-часть требует оболочку новее установленной (0 — не требует). */
        @Volatile
        var needApk: Long = 0L
            private set

        /** Последняя версия веб-части в репозитории по итогу последней проверки (пусто — не узнали). */
        @Volatile
        var latestWeb: String = ""
            private set

        @Volatile
        var lastCheckWall: Long = 0L
            private set

        /** "0.38.41" и "V0.38.41" приводятся к "v0.38.41"; всё, что не похоже на версию, даёт null. */
        fun normalizeVersion(raw: String?): String? {
            val t = raw?.trim()?.lowercase() ?: return null
            if (t.isEmpty()) return null
            val v = if (t.startsWith("v")) t else "v$t"
            return if (VERSION_RE.matches(v)) v else null
        }

        /** Сравнение по числам: v0.38.9 < v0.38.10. */
        fun compareVersions(a: String, b: String): Int {
            val pa = a.removePrefix("v").split('.').map { it.toIntOrNull() ?: 0 }
            val pb = b.removePrefix("v").split('.').map { it.toIntOrNull() ?: 0 }
            val n = maxOf(pa.size, pb.size)
            for (i in 0 until n) {
                val x = if (i < pa.size) pa[i] else 0
                val y = if (i < pb.size) pb[i] else 0
                if (x != y) return x.compareTo(y)
            }
            return 0
        }

        private fun sha256Hex(bytes: ByteArray): String =
            MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
    }

    /** Версия бандла, который отдаёт WebAssetServer в этом запуске (null = встроенный). */
    @Volatile
    private var served: String? = null

    // ---------------------------------------------------------------- состояние

    private fun dir(name: String): File = File(webRoot, name)

    private fun load(): State {
        val s = State()
        try {
            val f = File(webRoot, "state.json")
            if (f.isFile) {
                val o = JSONObject(f.readText(Charsets.UTF_8))
                s.active = normalizeVersion(o.optString("active", ""))
                s.lastGood = normalizeVersion(o.optString("lastGood", ""))
                s.pending = normalizeVersion(o.optString("pending", ""))
                s.trial = normalizeVersion(o.optString("trial", ""))
                val arr = o.optJSONArray("bad")
                if (arr != null) {
                    for (i in 0 until arr.length()) {
                        val v = normalizeVersion(arr.optString(i))
                        if (v != null && !s.bad.contains(v)) s.bad.add(v)
                    }
                }
                s.tries = o.optInt("tries", 0).coerceAtLeast(0)
                val w = o.optJSONObject("why")
                if (w != null) {
                    val keys = w.keys()
                    while (keys.hasNext()) {
                        val k = keys.next()
                        val v = normalizeVersion(k)
                        if (v != null) s.why[v] = w.optString(k, "")
                    }
                }
                if (o.optInt("rev", 1) < STATE_REV) { // пометки старого правила «один раз и навсегда»
                    s.bad.clear()
                    s.why.clear()
                    s.tries = 0
                }
            }
        } catch (e: Exception) {
            // Битый файл состояния: считаем, что скачанных бандлов нет (работает встроенный).
        }
        return s
    }

    private fun save(s: State) {
        webRoot.mkdirs()
        while (s.bad.size > MAX_BAD) s.bad.removeAt(0)
        val o = JSONObject()
            .put("active", s.active ?: "")
            .put("lastGood", s.lastGood ?: "")
            .put("pending", s.pending ?: "")
            .put("trial", s.trial ?: "")
            .put("bad", JSONArray(s.bad))
            .put("tries", s.tries)
            .put("rev", STATE_REV)
        val whyJson = JSONObject()
        for (v in s.bad) s.why[v]?.let { whyJson.put(v, it) }
        o.put("why", whyJson)
        val tmp = File(webRoot, "state.json.tmp")
        val dst = File(webRoot, "state.json")
        tmp.writeText(o.toString(), Charsets.UTF_8)
        if (!tmp.renameTo(dst)) {
            dst.delete()
            if (!tmp.renameTo(dst)) throw IOException("не удалось записать state.json")
        }
    }

    private fun addBad(s: State, version: String, reason: String) {
        if (!s.bad.contains(version)) s.bad.add(version)
        s.why[version] = reason
    }

    private fun isValidBundle(d: File): Boolean =
        d.isDirectory && File(d, "index.html").isFile && File(d, "my.js").isFile && File(d, "version.json").isFile

    private fun readVersionFile(f: File): String? = try {
        normalizeVersion(JSONObject(f.readText(Charsets.UTF_8)).optString("version", ""))
    } catch (e: Exception) {
        null
    }

    // ---------------------------------------------------------------- запуск приложения

    /**
     * Вызывается один раз при создании Activity, ДО загрузки страницы. Применяет ожидающую версию, откатывает
     * неподтверждённую пробную и возвращает папку бандла, который надо раздавать (null = встроенный из assets).
     */
    fun startLaunch(): File? = synchronized(LOCK) {
        val s = load()
        val builtin = builtinVersionProvider()

        // Встроенный бандл не старше скачанных: после установки нового APK скачанное не должно откатывать веб.
        fun obsolete(v: String?): Boolean = v != null && builtin != null && compareVersions(v, builtin) <= 0
        if (obsolete(s.active)) s.active = null
        if (obsolete(s.lastGood)) s.lastGood = null
        if (obsolete(s.pending)) s.pending = null
        if (s.trial != null && s.trial != s.active) {
            s.trial = null
            s.tries = 0
        }

        // Пробная версия не подтвердила запуск с прошлого раза. Это ещё не приговор: запуск могли прервать (закрыли окно,
        // система убила процесс, Activity пересоздали). Версия идёт пробным запуском снова и признаётся неудачной,
        // только когда MAX_TRIAL_STARTS запусков подряд так и не дошли до appReady (при открытом окне — раньше, сторожем).
        val failed = s.trial
        if (failed != null) {
            s.tries++
            if (s.tries >= MAX_TRIAL_STARTS) {
                addBad(s, failed, "не подтвердила запуск за $MAX_TRIAL_STARTS запуска подряд")
                if (s.active == failed) s.active = s.lastGood
                s.trial = null
                s.tries = 0
            }
        }

        val activeNow = s.active
        if (activeNow != null && !isValidBundle(dir(activeNow))) s.active = null
        val goodNow = s.lastGood
        if (goodNow != null && !isValidBundle(dir(goodNow))) s.lastGood = null

        // Ожидающая версия становится активной и идёт пробным запуском.
        val p = s.pending
        if (p != null) {
            s.pending = null
            val cur = s.active
            val newer = cur == null || compareVersions(p, cur) > 0
            if (!s.bad.contains(p) && newer && isValidBundle(dir(p))) {
                if (s.trial == null) s.lastGood = s.active // активная ещё не подтверждена — рабочей её не считаем
                s.active = p
                s.trial = p
                s.tries = 0
            }
        }

        cleanup(s)
        try {
            save(s)
        } catch (e: Exception) {
            Log.w(TAG, "не удалось записать состояние: ${e.message}")
        }
        served = s.active
        s.active?.let { dir(it) }
    }

    /**
     * Только чтение (состояние не меняется): папка бандла, который сейчас раздаёт приложение, либо null — встроенный из assets.
     * Для ScanActivity (отдельное окно ярлыка): startLaunch() там вызывать нельзя, он применяет ожидающую версию и
     * запускает пробный режим, а подтверждать его некому.
     */
    fun activeBundleReadOnly(): File? = synchronized(LOCK) {
        val s = load()
        val builtin = builtinVersionProvider()
        val a = s.active ?: return null
        if (builtin != null && compareVersions(a, builtin) <= 0) return null
        val d = dir(a)
        if (isValidBundle(d)) d else null
    }

    /** Страница сообщает, что запустилась. Подтверждает пробный запуск, если версия совпадает с раздаваемой. */
    fun confirm(version: String?): Boolean = synchronized(LOCK) {
        val v = normalizeVersion(version) ?: return false
        val s = load()
        if (s.trial == null || s.trial != v || served != v) return false
        s.trial = null
        s.tries = 0
        try {
            save(s)
        } catch (e: Exception) {
            return false
        }
        true
    }

    /** true, если в этом запуске идёт пробный запуск скачанной версии (ждём appReady). */
    fun hasTrial(): Boolean = synchronized(LOCK) {
        val s = load()
        s.trial != null && s.trial == served
    }

    /** Сторож: подтверждения нет слишком долго при открытом окне. Версия помечается неудачной (с причиной), указатель откатывается. */
    fun failTrial(reason: String = "не подтвердила запуск за отведённое время"): Boolean = synchronized(LOCK) {
        val s = load()
        val t = s.trial ?: return false
        if (served != t) return false
        addBad(s, t, reason)
        if (s.active == t) s.active = s.lastGood
        s.trial = null
        s.tries = 0
        try {
            save(s)
        } catch (e: Exception) {
            return false
        }
        true
    }

    /** Оставляет только активную, последнюю рабочую и ожидающую версии; остальное (в т.ч. хвосты загрузок) удаляет. */
    private fun cleanup(s: State) {
        if (guardBusy && busy.get()) return
        val keep = setOfNotNull(s.active, s.lastGood, s.pending)
        val children = webRoot.listFiles() ?: return
        for (f in children) {
            val n = f.name
            if (n == "state.json") continue
            if (f.isDirectory && keep.contains(n)) continue
            f.deleteRecursively()
        }
    }

    // ---------------------------------------------------------------- проверка и загрузка

    /** Запускает проверку в отдельном потоке (не чаще раза в MIN_CHECK_GAP_MS, если не force). */
    fun checkInBackground(force: Boolean = false) {
        if (busy.get()) return
        if (!force && lastCheckAt != 0L && SystemClock.elapsedRealtime() - lastCheckAt < MIN_CHECK_GAP_MS) return
        val t = Thread({
            Thread.currentThread().priority = Thread.MIN_PRIORITY
            checkAndDownload(force)
        }, "web-updater")
        t.isDaemon = true
        t.start()
    }

    /** Синхронная проверка и загрузка (вызывать не из главного потока). Возвращает текст результата. */
    fun checkAndDownload(force: Boolean): String {
        if (!force && !autoAllowed()) return "пропущено: синхронизация через интернет отключена"
        if (!busy.compareAndSet(false, true)) return "проверка уже идёт"
        try {
            val now = SystemClock.elapsedRealtime()
            if (!force && lastCheckAt != 0L && now - lastCheckAt < MIN_CHECK_GAP_MS) {
                return "пропущено: проверяли недавно"
            }
            lastCheckAt = now
            val result = try {
                doCheck(force)
            } catch (e: Exception) {
                "ошибка: ${e.message ?: e.javaClass.simpleName}"
            }
            lastResult = result
            lastCheckWall = System.currentTimeMillis()
            checkSeq++
            Log.i(TAG, result)
            return result
        } finally {
            busy.set(false)
        }
    }

    private fun doCheck(force: Boolean): String {
        webRoot.mkdirs()
        needApk = 0L
        val info = JSONObject(fetchText(VERSION_URL, 64 * 1024))
        val ver = normalizeVersion(info.optString("version", ""))
            ?: throw IOException("в version.json нет корректной версии")
        val url = info.optString("url", "")
        if (!url.startsWith(ZIP_URL_PREFIX) || !url.endsWith(".zip") || url.any { it.isWhitespace() }) {
            throw IOException("адрес архива не из $ZIP_URL_PREFIX")
        }
        val sha = info.optString("sha256", "").trim().lowercase()
        if (!SHA_RE.matches(sha)) throw IOException("в version.json нет корректного sha256")
        latestWeb = ver
        val minApk = info.optLong("minApk", 0L)

        val s = synchronized(LOCK) { load() }
        var known: String? = null
        for (v in listOfNotNull(builtinVersionProvider(), s.active, s.pending)) {
            val k = known
            if (k == null || compareVersions(v, k) > 0) known = v
        }
        val knownNow = known
        if (knownNow != null && compareVersions(ver, knownNow) <= 0) {
            return "актуально: у приложения $knownNow, на GitHub $ver"
        }
        if (s.bad.contains(ver)) {
            if (!force) {
                return "версия $ver не запустилась на этом телефоне (${s.why[ver] ?: "причина не записана"}), пропускаем; ручная проверка попробует ещё раз"
            }
            // Человек сам нажал «Проверить обновления»: пометку снимаем и пробуем версию заново. Если она и правда сломана,
            // сторож или счётчик запусков снова откатят её — но уже с записанной причиной.
            synchronized(LOCK) {
                val st = load()
                st.bad.remove(ver)
                st.why.remove(ver)
                save(st)
            }
        }
        if (minApk > 0L && installedApk in 1L until minApk) {
            needApk = minApk
            return "для версии $ver нужно обновить приложение (нужна сборка $minApk, у вас $installedApk)"
        }

        val zip = File(webRoot, "$ver.zip")
        val part = File(webRoot, "$ver.zip.part") // рабочий файл движка и его служебный файл частей
        try {
            downloadZip(url, zip, sha, force)
            installFromZip(zip, ver)
        } finally {
            zip.delete()
            part.delete()
            File(part.path + ".json").delete()
        }
        synchronized(LOCK) {
            val st = load()
            st.pending = ver
            save(st)
        }
        return "скачано $ver, применится при следующем запуске"
    }

    private fun open(url: String): HttpURLConnection {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = CONNECT_TIMEOUT_MS
        c.readTimeout = READ_TIMEOUT_MS
        c.instanceFollowRedirects = true
        c.useCaches = false
        c.setRequestProperty("User-Agent", "LifeTracker-WebUpdater")
        c.setRequestProperty("Accept", "*/*")
        return c
    }

    private fun fetchText(url: String, limit: Int): String {
        val c = open(url)
        try {
            val code = c.responseCode
            if (code != 200) throw IOException("HTTP $code при запросе version.json")
            val out = java.io.ByteArrayOutputStream()
            c.inputStream.use { input ->
                val buf = ByteArray(8 * 1024)
                while (true) {
                    val n = input.read(buf)
                    if (n < 0) break
                    out.write(buf, 0, n)
                    if (out.size() > limit) throw IOException("version.json слишком большой")
                }
            }
            return out.toString("UTF-8")
        } finally {
            c.disconnect()
        }
    }

    /**
     * Скачивает zip веб-части общим движком ([FileDownloads]): один поток, без диалога, предел [MAX_ZIP_BYTES]; SHA-256 сверяется хуком
     * задачи по готовому файлу. [showInIsland] — только если проверку запустил пользователь (автопроверка при запуске остров не показывает).
     * Блокирует поток до конца; не вышло — [IOException] с причиной.
     */
    private fun downloadZip(url: String, dest: File, sha: String, showInIsland: Boolean) {
        val ctx = appContext ?: throw IOException("нет контекста приложения для скачивания")
        val task = FileDownloads.enqueue(
            ctx, url, mapOf("User-Agent" to "LifeTracker-WebUpdater", "Accept" to "*/*"),
            dest.name, DlMode.SINGLE, 1, "",
            source = DlSource.WEB_BUNDLE, silent = true, showInIsland = showInIsland,
            verify = UpdateChecks.shaVerifier(sha, MAX_ZIP_BYTES),
            title = "Обновление веб-части", maxBytes = MAX_ZIP_BYTES, dest = dest
        )
        val res = FileDownloads.awaitFinish(ctx, task, AWAIT_MAX_MS)
        if (!res.ok) throw IOException(res.error)
    }

    // ---------------------------------------------------------------- распаковка

    /**
     * Распаковывает zip в files/web/<версия>.tmp, проверяет содержимое и атомарно переименовывает в files/web/<версия>.
     * При любой ошибке временная папка удаляется, а исключение пробрасывается: ничего не меняется.
     */
    private fun installFromZip(zip: File, version: String) {
        val tmp = File(webRoot, "$version.tmp")
        val fin = File(webRoot, version)
        tmp.deleteRecursively()
        try {
            extractZip(zip, tmp)
            if (!isValidBundle(tmp)) throw IOException("в архиве нет index.html, my.js или version.json в корне")
            val inside = readVersionFile(File(tmp, "version.json"))
            if (inside != version) throw IOException("версия внутри архива ($inside) не совпадает с заявленной ($version)")
            fin.deleteRecursively()
            if (!tmp.renameTo(fin)) throw IOException("не удалось переименовать папку бандла")
        } catch (e: Exception) {
            tmp.deleteRecursively()
            throw e
        }
    }

    private fun extractZip(zip: File, dest: File) {
        dest.deleteRecursively()
        if (!dest.mkdirs()) throw IOException("не удалось создать папку ${dest.name}")
        val destCanon = dest.canonicalPath
        var total = 0L
        var count = 0
        ZipInputStream(BufferedInputStream(FileInputStream(zip))).use { zin ->
            while (true) {
                val e: ZipEntry = zin.nextEntry ?: break
                count++
                if (count > MAX_ENTRIES) throw IOException("в архиве слишком много файлов")
                val name = e.name
                if (name.isEmpty() || name.startsWith("/") || name.contains('\\') || name.contains('\u0000') ||
                    name.split('/').any { it == ".." }
                ) {
                    throw IOException("недопустимый путь в архиве: $name")
                }
                val out = File(dest, name)
                val canon = out.canonicalPath
                if (canon != destCanon && !canon.startsWith(destCanon + File.separator)) {
                    throw IOException("путь выходит за пределы папки (zip-slip): $name")
                }
                if (e.isDirectory) {
                    out.mkdirs()
                    continue
                }
                out.parentFile?.mkdirs()
                FileOutputStream(out).use { fo ->
                    val buf = ByteArray(64 * 1024)
                    while (true) {
                        val n = zin.read(buf)
                        if (n < 0) break
                        total += n
                        if (total > MAX_UNPACKED_BYTES) throw IOException("распакованный бандл слишком большой")
                        fo.write(buf, 0, n)
                    }
                }
            }
        }
        if (count == 0) throw IOException("пустой архив")
    }

    // ---------------------------------------------------------------- диагностика

    /** JSON для страницы диагностики. */
    fun describe(): String {
        val s = synchronized(LOCK) { load() }
        return JSONObject()
            .put("builtin", builtinVersionProvider() ?: "")
            .put("served", served ?: "встроенный")
            .put("active", s.active ?: "")
            .put("lastGood", s.lastGood ?: "")
            .put("pending", s.pending ?: "")
            .put("trial", s.trial ?: "")
            .put("bad", JSONArray(s.bad))
            .put("tries", s.tries)
            .put("why", JSONObject().also { j -> for (v in s.bad) s.why[v]?.let { j.put(v, it) } })
            .put("busy", busy.get())
            .put("lastResult", lastResult)
            .put("checkSeq", checkSeq)
            .put("latest", latestWeb)
            .put("needApk", needApk)
            .put("lastCheckAt", lastCheckWall)
            .toString()
    }

    private fun writeZip(target: File, entries: List<Pair<String, String>>) {
        ZipOutputStream(FileOutputStream(target)).use { zout ->
            for ((name, text) in entries) {
                zout.putNextEntry(ZipEntry(name))
                zout.write(text.toByteArray(Charsets.UTF_8))
                zout.closeEntry()
            }
        }
    }

    private fun writeTestBundle(d: File, version: String) {
        d.mkdirs()
        File(d, "index.html").writeText("<html></html>")
        File(d, "my.js").writeText("// test")
        File(d, "version.json").writeText("{\"version\":\"$version\"}")
    }

    /**
     * Самотест на устройстве, без сети и без влияния на настоящее состояние (работает в files/web-selftest):
     * цикл обновления, откат без подтверждения (на предыдущую версию и на встроенную), сторож, устаревшие скачанные
     * бандлы, битый и вредный zip, сравнение версий и SHA-256. Возвращает текст с ✅/❌ по строкам.
     */
    fun selfTest(): String {
        val log = StringBuilder()
        var failed = 0
        fun ck(ok: Boolean, name: String, detail: String = "") {
            if (!ok) failed++
            log.append(if (ok) "✅ " else "❌ ").append(name)
            if (detail.isNotEmpty()) log.append(" — ").append(detail)
            log.append('\n')
        }

        val root = File(webRoot.parentFile ?: webRoot, "web-selftest")
        root.deleteRecursively()
        root.mkdirs()
        var n = 0
        fun fresh(builtin: String): WebUpdater {
            n++
            val w = File(root, "w$n")
            w.mkdirs()
            return WebUpdater(w, { builtin }, false)
        }

        try {
            // Версии и хэш.
            ck(compareVersions("v0.38.9", "v0.38.10") < 0 && compareVersions("v0.39.0", "v0.38.99") > 0 &&
                compareVersions("v0.38.40", "v0.38.40") == 0, "сравнение версий по числам")
            ck(normalizeVersion("0.38.41") == "v0.38.41" && normalizeVersion("v0.38.41") == "v0.38.41" &&
                normalizeVersion("../x") == null && normalizeVersion("v1") == null, "разбор номера версии")
            ck(sha256Hex("abc".toByteArray()) == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
                "SHA-256")

            // 1. Без скачанных бандлов работает встроенный.
            val t1 = fresh("v0.38.40")
            ck(t1.startLaunch() == null, "без скачанных версий раздаётся встроенный бандл")

            // 2. Нормальный цикл: ожидающая версия включается пробно и подтверждается.
            t1.writeTestBundle(File(t1.webRoot, "v0.38.41"), "v0.38.41")
            var s = t1.load()
            s.pending = "v0.38.41"
            t1.save(s)
            var d = t1.startLaunch()
            s = t1.load()
            ck(d?.name == "v0.38.41" && s.active == "v0.38.41" && s.trial == "v0.38.41" && s.pending == null,
                "ожидающая версия включается при следующем запуске (пробный запуск)")
            ck(!t1.confirm("v0.38.42"), "appReady с чужой версией игнорируется")
            ck(t1.confirm("v0.38.41"), "appReady подтверждает пробный запуск")
            d = t1.startLaunch()
            s = t1.load()
            ck(d?.name == "v0.38.41" && s.trial == null && s.bad.isEmpty(), "подтверждённая версия остаётся активной")

            // 3. Откат без подтверждения: на предыдущую рабочую версию.
            t1.writeTestBundle(File(t1.webRoot, "v0.38.42"), "v0.38.42")
            s = t1.load()
            s.pending = "v0.38.42"
            t1.save(s)
            d = t1.startLaunch()
            ck(d?.name == "v0.38.42", "новая версия 0.38.42 включена пробно")
            d = t1.startLaunch() // следующий запуск, appReady не было (прервали / пересоздали)
            s = t1.load()
            ck(d?.name == "v0.38.42" && s.trial == "v0.38.42" && s.tries == 1 && s.bad.isEmpty(),
                "один неподтверждённый запуск версию не хоронит: пробуется снова")
            repeat(MAX_TRIAL_STARTS - 2) { t1.startLaunch() }
            d = t1.startLaunch()
            s = t1.load()
            ck(d?.name == "v0.38.41" && s.active == "v0.38.41" && s.bad.contains("v0.38.42") &&
                !s.why["v0.38.42"].isNullOrEmpty() && !File(t1.webRoot, "v0.38.42").exists(),
                "после $MAX_TRIAL_STARTS запусков без подтверждения откат на предыдущую версию, причина записана, неудачная удалена")

            // 4. Откат на встроенный бандл, если предыдущей скачанной нет.
            val t2 = fresh("v0.38.40")
            t2.writeTestBundle(File(t2.webRoot, "v0.38.41"), "v0.38.41")
            s = t2.load()
            s.pending = "v0.38.41"
            t2.save(s)
            t2.startLaunch()
            repeat(MAX_TRIAL_STARTS - 1) { t2.startLaunch() }
            d = t2.startLaunch()
            s = t2.load()
            ck(d == null && s.active == null && s.bad.contains("v0.38.41"), "без предыдущей версии откат на встроенный бандл")

            // 5. Сторож (долгое отсутствие appReady).
            val t3 = fresh("v0.38.40")
            t3.writeTestBundle(File(t3.webRoot, "v0.38.41"), "v0.38.41")
            s = t3.load()
            s.pending = "v0.38.41"
            t3.save(s)
            t3.startLaunch()
            ck(t3.hasTrial(), "пробный запуск виден сторожу")
            ck(t3.failTrial(), "сторож откатывает версию")
            d = t3.startLaunch()
            ck(d == null && t3.load().bad.contains("v0.38.41") && !t3.load().why["v0.38.41"].isNullOrEmpty(),
                "после сторожа раздаётся встроенный бандл, причина записана")

            // 5а. Подтверждение обнуляет счётчик; более новая ожидающая версия не делает неподтверждённую «рабочей»; старый state.json теряет bad.
            val t3b = fresh("v0.38.40")
            t3b.writeTestBundle(File(t3b.webRoot, "v0.38.41"), "v0.38.41")
            t3b.writeTestBundle(File(t3b.webRoot, "v0.38.42"), "v0.38.42")
            s = t3b.load()
            s.pending = "v0.38.41"
            t3b.save(s)
            t3b.startLaunch()
            t3b.startLaunch() // не подтверждена, tries = 1
            s = t3b.load()
            s.pending = "v0.38.42"
            t3b.save(s)
            d = t3b.startLaunch()
            s = t3b.load()
            ck(d?.name == "v0.38.42" && s.trial == "v0.38.42" && s.tries == 0 && s.lastGood == null && s.bad.isEmpty(),
                "новая версия вместо неподтверждённой: та не становится рабочей и не помечается неудачной")
            ck(t3b.confirm("v0.38.42") && t3b.load().tries == 0, "подтверждение обнуляет счётчик запусков")
            File(t3b.webRoot, "state.json").writeText("{\"bad\":[\"v0.38.42\"],\"trial\":\"\"}", Charsets.UTF_8)
            ck(t3b.load().bad.isEmpty(), "пометки старого правила (state.json без rev) сбрасываются")

            // 6. Скачанная версия не новее встроенной (после установки нового APK) отбрасывается.
            val t4 = fresh("v0.38.45")
            t4.writeTestBundle(File(t4.webRoot, "v0.38.41"), "v0.38.41")
            s = t4.load()
            s.active = "v0.38.41"
            t4.save(s)
            d = t4.startLaunch()
            ck(d == null && t4.load().active == null && !File(t4.webRoot, "v0.38.41").exists(),
                "новый APK со встроенной 0.38.45 не откатывается на скачанную 0.38.41")

            // 7. Битый, обрезанный и вредный zip.
            val zips = File(root, "zips")
            zips.mkdirs()
            // Случайные буквы почти не сжимаются, поэтому обрезка архива пополам попадает внутрь данных.
            val rnd = java.util.Random(42)
            val noise = StringBuilder()
            for (i in 0 until 30000) noise.append('a' + rnd.nextInt(26))
            val good = File(zips, "good.zip")
            writeZip(good, listOf(
                "index.html" to "<html></html>",
                "my.js" to noise.toString(),
                "version.json" to "{\"version\":\"v0.38.50\"}"
            ))
            val t5 = fresh("v0.38.40")
            try {
                t5.installFromZip(good, "v0.38.50")
                ck(t5.isValidBundle(File(t5.webRoot, "v0.38.50")) && !File(t5.webRoot, "v0.38.50.tmp").exists(),
                    "корректный zip распаковывается и переименовывается")
            } catch (e: Exception) {
                ck(false, "корректный zip распаковывается", e.message ?: "")
            }

            val bytes = good.readBytes()
            val cut = File(zips, "cut.zip")
            cut.writeBytes(bytes.copyOf(bytes.size / 2))
            val t6 = fresh("v0.38.40")
            var threw = false
            try {
                t6.installFromZip(cut, "v0.38.50")
            } catch (e: Exception) {
                threw = true
            }
            ck(threw && !File(t6.webRoot, "v0.38.50").exists() && !File(t6.webRoot, "v0.38.50.tmp").exists(),
                "обрезанный zip отклоняется, следов не остаётся")

            val garbage = File(zips, "garbage.zip")
            garbage.writeText("это вообще не zip")
            threw = false
            try {
                t6.installFromZip(garbage, "v0.38.50")
            } catch (e: Exception) {
                threw = true
            }
            ck(threw && !File(t6.webRoot, "v0.38.50").exists(), "не-zip отклоняется")

            val evil = File(zips, "evil.zip")
            writeZip(evil, listOf(
                "index.html" to "x", "my.js" to "x", "version.json" to "{\"version\":\"v0.38.50\"}",
                "../evil.txt" to "zip-slip"
            ))
            threw = false
            try {
                t6.installFromZip(evil, "v0.38.50")
            } catch (e: Exception) {
                threw = true
            }
            ck(threw && !File(t6.webRoot, "evil.txt").exists() && !File(t6.webRoot, "v0.38.50").exists(),
                "zip с путём «..» (zip-slip) отклоняется")

            val wrong = File(zips, "wrongversion.zip")
            writeZip(wrong, listOf("index.html" to "x", "my.js" to "x", "version.json" to "{\"version\":\"v0.38.51\"}"))
            threw = false
            try {
                t6.installFromZip(wrong, "v0.38.50")
            } catch (e: Exception) {
                threw = true
            }
            ck(threw && !File(t6.webRoot, "v0.38.50").exists(), "версия внутри архива не совпала с заявленной: отклонён")

            val noIndex = File(zips, "noindex.zip")
            writeZip(noIndex, listOf("www/index.html" to "x", "my.js" to "x", "version.json" to "{\"version\":\"v0.38.50\"}"))
            threw = false
            try {
                t6.installFromZip(noIndex, "v0.38.50")
            } catch (e: Exception) {
                threw = true
            }
            ck(threw, "zip без index.html в корне отклонён")

            // Файл состояния не повреждён откатами.
            ck(t6.load().pending == null && t6.load().active == null, "после отказов состояние не изменилось")
        } catch (e: Throwable) {
            ck(false, "самотест упал с исключением", e.toString())
        } finally {
            root.deleteRecursively()
        }
        log.append(if (failed == 0) "ИТОГ: всё в порядке\n" else "ИТОГ: ошибок $failed\n")
        return log.toString()
    }
}
