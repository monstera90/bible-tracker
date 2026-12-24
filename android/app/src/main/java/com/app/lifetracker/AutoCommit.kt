package com.app.lifetracker
// Версия: 2.8 (24.12) — двойной коммит: один и тот же архив, скачанный из чата второй раз, пропускается ([claimZip] / [releaseZip], по SHA-256 содержимого, 12 часов). Запуск агента заводится только после этой проверки. Ручной коммит из «Загрузок» не проверяется. Откат: AutoCommit.kt 2.7.
// Версия: 2.7 (20.12) — ручной коммит («Закоммитить fix.zip» / «Закоммитить fixit.zip»): после успешного коммита (и «нечего коммитить») закоммиченный архив удаляется из «Загрузок» ([deleteCommitted]); при ошибке остаётся. [process] возвращает true, если архив уже в репозитории. Откат: AutoCommit.kt 2.6.
// Версия: 2.6 (16.12) — «Закоммичено…», «Нечего коммитить» и ошибки — верхним тостом приложения, если оно открыто (`MainActivity.toastTop`), иначе системным. Откат: AutoCommit.kt 2.5.
// Версия: 2.5 (14.12) — удаление файлов архивом: `_DELETE.txt` в корне fix.zip / fixit.zip (см. GitHubCommit 1.3); архив, где есть только список удаления, больше не считается пустым; в итоге коммита пишется, сколько файлов удалено. Откат: AutoCommit.kt 2.4.
// Версия: 2.4 (13.12)
// Версия: 2.3 (12.12) — второй проект «swipeglide»: архив `fixit.zip` (имена `fixit (1).zip`, `fixit-1.zip`) коммитится в репозиторий из настроек fixit_* ([isFixitZipName], [fixitStateJson], [saveFixit], [fixitArchiveUrl]); токен общий. `fix.zip` и `fixit.zip` никогда не путаются: каждое имя проверяется своим регулярным выражением, а zip без имени после автонажатия относится к тому виду, которого ждёт запуск ([intercept] expectedFixit). Ручной коммит [commitFromDownloads] берёт fix.zip или fixit.zip по параметру. Откат: AutoCommit.kt 2.2.
// Версия: 2.2 (07.12) — после успешного коммита (и «нечего коммитить») красные плашки «!» вкладки закрываются ([AgentRuns.resolveUncommitted]); ручной коммит закрывает все. Откат: AutoCommit.kt 2.1.
// Версия: 2.1 (05.12)
// Версия: 2.0 (01.12) — ручной коммит: [commitFromDownloads] берёт самый свежий fix.zip из папки «Загрузки» и коммитит его той же цепочкой (кнопка «Закоммитить fix.zip» на экране «Агенты»; мост commitFixZip / commitFixZipState). [process] принимает run = null (без плашки в острове). Откат: AutoCommit.kt 1.5.
// Версия: 1.5 (01.12) — [intercept] / [process] / [toast] / [fail] принимают Context вместо MainActivity: страницы Claude живут без окна приложения (ТЗ «Привет без открытого приложения», 3.1), и fix.zip, пришедший при закрытом окне, скачивается и коммитится как обычно; сообщение (тост) показывается через главный поток без Activity. Откат: AutoCommit.kt 1.4.
// Версия: 1.4 (28.11) — успешный коммит (не «нечего коммитить» и не ошибка) запоминает id задачи и вкладку ([noteTaskCommit]); страница забирает их через [takeTaskCommits] (мост claudeTaskCommits) и рисует у сундучка задачи белую окантовку. Очередь в SharedPreferences — переживает перезапуск приложения. Откат: AutoCommit.kt 1.3.
// Версия: 1.3 (25.11) — плашка агента в острове (AgentRuns): fix.zip пришёл — шаг 3 с долей по Content-Length (blob: — без доли), коммит — шаг 4 с долей по запросам GitHubCommit; итог — галочка / «нечего коммитить» / ошибка. `intercept(..., tabId)`. Откат: AutoCommit.kt 1.2.
// Версия: 1.2 (24.11) — intercept(expected): скачивание zip сразу после автонажатия на карточку считается fix.zip даже без имени. Откат: AutoCommit.kt 1.1.
// Версия: 1.1 (24.11) — autoClickReady / recordNote для автоскачивания карточки fix.zip (auto_fix.js). Откат: AutoCommit.kt 1.0.
// Версия: 1.0 (24.11) — ТЗ «автокоммит fix.zip» (TASK_AUTO_COMMIT.md): перехват скачивания fix.zip во вкладке Claude, настройки и токен, итог тостом.

import android.content.Context
import android.content.SharedPreferences
import android.media.MediaScannerConnection
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.Toast
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.SecureRandom
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Цепочка: вкладка Claude скачивает `fix.zip` → [intercept] забирает байты (blob: / https: / data:) → [GitHubCommit] коммитит в ветку.
 * Всё сразу в ветку, без подтверждений (ТЗ). Итог — тост и строка «Последний результат» в настройках.
 *
 * Токен: API 23+ — EncryptedSharedPreferences (Keystore); API 21–22 — приватные SharedPreferences (androidx.security там недоступна).
 * Токен не уходит в страницу (в веб-часть приходит только флаг «задан»), не пишется в лог, бэкап приложения выключен (allowBackup=false).
 */
object AutoCommit {

    private const val TAG = "AutoCommit"
    private const val PREFS = "autocommit"
    private const val SECURE_PREFS = "autocommit_secure"
    private const val K_ENABLED = "enabled"
    private const val K_OWNER = "owner"
    private const val K_REPO = "repo"
    private const val K_BRANCH = "branch"
    private const val K_TOKEN = "token"
    private const val K_LAST_TIME = "last_time"
    private const val K_LAST_STATUS = "last_status"
    private const val K_LAST_TEXT = "last_text"
    // второй проект (swipeglide, архив fixit.zip): свои ключи; токен общий (K_TOKEN)
    private const val K_F_ENABLED = "fixit_enabled"
    private const val K_F_OWNER = "fixit_owner"
    private const val K_F_REPO = "fixit_repo"
    private const val K_F_BRANCH = "fixit_branch"
    private const val K_F_LAST_TIME = "fixit_last_time"
    private const val K_F_LAST_STATUS = "fixit_last_status"
    private const val K_F_LAST_TEXT = "fixit_last_text"
    private const val MAX_DOWNLOAD_BYTES = 150L * 1024 * 1024

    private val main = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor()

    /** `fix.zip`, а также `fix (1).zip` и `fix-1.zip` (браузер и DownloadManager добавляют номер). */
    private val FIX_NAME = Regex("^fix(?:\\s*\\(\\d+\\)|-\\d+)?\\.zip$", RegexOption.IGNORE_CASE)

    fun isFixZipName(name: String?): Boolean = name != null && FIX_NAME.matches(name.trim())

    /** `fixit.zip`, а также `fixit (1).zip` и `fixit-1.zip`. Имя `fix.zip` сюда не подходит, а `fixit.zip` не подходит под [isFixZipName]. */
    private val FIXIT_NAME = Regex("^fixit(?:\\s*\\(\\d+\\)|-\\d+)?\\.zip$", RegexOption.IGNORE_CASE)

    fun isFixitZipName(name: String?): Boolean = name != null && FIXIT_NAME.matches(name.trim())

    // ---------- настройки ----------

    private fun plain(ctx: Context): SharedPreferences = ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    @Volatile private var secureCache: SharedPreferences? = null

    /** null — хранилище токена открыть не удалось (на API 23+ бывают сбои Keystore). В обычные настройки токен тогда не пишем. */
    private fun secure(ctx: Context): SharedPreferences? {
        secureCache?.let { return it }
        synchronized(this) {
            secureCache?.let { return it }
            val app = ctx.applicationContext
            val p: SharedPreferences? = if (Build.VERSION.SDK_INT >= 23) {
                try {
                    val key = androidx.security.crypto.MasterKey.Builder(app)
                        .setKeyScheme(androidx.security.crypto.MasterKey.KeyScheme.AES256_GCM)
                        .build()
                    androidx.security.crypto.EncryptedSharedPreferences.create(
                        app, SECURE_PREFS, key,
                        androidx.security.crypto.EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                        androidx.security.crypto.EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
                    )
                } catch (e: Throwable) {
                    Log.w(TAG, "secure prefs unavailable: " + e.javaClass.simpleName)
                    null
                }
            } else {
                app.getSharedPreferences(SECURE_PREFS, Context.MODE_PRIVATE)
            }
            secureCache = p
            return p
        }
    }

    private fun token(ctx: Context): String = try { secure(ctx)?.getString(K_TOKEN, "") ?: "" } catch (e: Throwable) { "" }

    fun enabled(ctx: Context): Boolean = plain(ctx).getBoolean(K_ENABLED, true)

    /** Автокоммит fixit.zip (swipeglide): по умолчанию выключен, пока человек не введёт owner / repo и не включит. */
    fun fixitEnabled(ctx: Context): Boolean = plain(ctx).getBoolean(K_F_ENABLED, false)

    private fun enabledFor(ctx: Context, fixit: Boolean): Boolean = if (fixit) fixitEnabled(ctx) else enabled(ctx)

    /** Состояние блока «Автокоммит fixit.zip (swipeglide)» для страницы; токен не отдаётся (флаг tokenSet — общий). */
    fun fixitStateJson(ctx: Context): String {
        val p = plain(ctx)
        return JSONObject()
            .put("enabled", fixitEnabled(ctx))
            .put("owner", p.getString(K_F_OWNER, "") ?: "")
            .put("repo", p.getString(K_F_REPO, "") ?: "")
            .put("branch", p.getString(K_F_BRANCH, "main") ?: "main")
            .put("tokenSet", token(ctx).isNotEmpty())
            .put("secureOk", secure(ctx) != null)
            .put("last", JSONObject()
                .put("time", p.getLong(K_F_LAST_TIME, 0L))
                .put("status", p.getString(K_F_LAST_STATUS, "") ?: "")
                .put("text", p.getString(K_F_LAST_TEXT, "") ?: ""))
            .toString()
    }

    fun saveFixit(ctx: Context, owner: String?, repo: String?, branch: String?, enabled: Boolean) {
        val b = branch?.trim().orEmpty().ifEmpty { "main" }
        plain(ctx).edit()
            .putString(K_F_OWNER, owner?.trim().orEmpty())
            .putString(K_F_REPO, repo?.trim().orEmpty())
            .putString(K_F_BRANCH, b)
            .putBoolean(K_F_ENABLED, enabled)
            .apply()
    }

    /**
     * Адрес архива ветки swipeglide для задач fixit.zip: https://github.com/<owner>/<repo>/archive/refs/heads/<branch>.zip.
     * null — owner или repo не заданы. Репозиторий публичный, токен для скачивания не нужен.
     */
    fun fixitArchiveUrl(ctx: Context): String? {
        val p = plain(ctx)
        val owner = p.getString(K_F_OWNER, "")?.trim().orEmpty()
        val repo = p.getString(K_F_REPO, "")?.trim().orEmpty()
        val branch = p.getString(K_F_BRANCH, "main")?.trim().orEmpty().ifEmpty { "main" }
        if (owner.isEmpty() || repo.isEmpty()) return null
        fun seg(s: String) = java.net.URLEncoder.encode(s, "UTF-8").replace("+", "%20")
        return "https://github.com/" + seg(owner) + "/" + seg(repo) + "/archive/refs/heads/" + branch.split('/').joinToString("/") { seg(it) } + ".zip"
    }

    /** Состояние для страницы: токен не отдаётся, только `tokenSet`. */
    fun stateJson(ctx: Context): String {
        val p = plain(ctx)
        return JSONObject()
            .put("enabled", enabled(ctx))
            .put("owner", p.getString(K_OWNER, "") ?: "")
            .put("repo", p.getString(K_REPO, "") ?: "")
            .put("branch", p.getString(K_BRANCH, "main") ?: "main")
            .put("tokenSet", token(ctx).isNotEmpty())
            .put("secureOk", secure(ctx) != null)
            .put("last", JSONObject()
                .put("time", p.getLong(K_LAST_TIME, 0L))
                .put("status", p.getString(K_LAST_STATUS, "") ?: "")
                .put("text", p.getString(K_LAST_TEXT, "") ?: ""))
            .toString()
    }

    fun save(ctx: Context, owner: String?, repo: String?, branch: String?, enabled: Boolean) {
        val b = branch?.trim().orEmpty().ifEmpty { "main" }
        plain(ctx).edit()
            .putString(K_OWNER, owner?.trim().orEmpty())
            .putString(K_REPO, repo?.trim().orEmpty())
            .putString(K_BRANCH, b)
            .putBoolean(K_ENABLED, enabled)
            .apply()
    }

    fun setToken(ctx: Context, value: String?): Boolean {
        val s = secure(ctx) ?: return false
        return try {
            s.edit().putString(K_TOKEN, value?.trim().orEmpty()).commit()
        } catch (e: Throwable) { false }
    }

    private const val K_COMMITS = "task_commits"
    private const val MAX_COMMITS = 50

    /** Успешный коммит fix.zip: запоминаем задачу ([reqId], пусто — если запуск не от задачи) и вкладку Claude, пока страница не заберёт. */
    private fun noteTaskCommit(ctx: Context, reqId: String, tabId: String) {
        synchronized(this) {
            val p = plain(ctx)
            val arr = try { org.json.JSONArray(p.getString(K_COMMITS, "[]") ?: "[]") } catch (e: Exception) { org.json.JSONArray() }
            arr.put(JSONObject().put("id", reqId).put("tab", tabId).put("t", System.currentTimeMillis()))
            val out = org.json.JSONArray()
            for (i in maxOf(0, arr.length() - MAX_COMMITS) until arr.length()) out.put(arr.get(i))
            p.edit().putString(K_COMMITS, out.toString()).apply()
        }
    }

    /** Накопленные успешные коммиты одним JSON-массивом [{id, tab, t}]; очередь очищается. */
    fun takeTaskCommits(ctx: Context): String {
        synchronized(this) {
            val p = plain(ctx)
            val s = p.getString(K_COMMITS, "[]") ?: "[]"
            if (s == "[]") return s
            p.edit().putString(K_COMMITS, "[]").commit()
            return s
        }
    }

    private fun record(ctx: Context, status: String, text: String, fixit: Boolean = false) {
        val e = plain(ctx).edit()
        if (fixit) e.putLong(K_F_LAST_TIME, System.currentTimeMillis()).putString(K_F_LAST_STATUS, status).putString(K_F_LAST_TEXT, text)
        else e.putLong(K_LAST_TIME, System.currentTimeMillis()).putString(K_LAST_STATUS, status).putString(K_LAST_TEXT, text)
        e.apply()
    }

    /** Включено ли автоскачивание карточки fix.zip (или fixit.zip, если [fixit]) (auto_fix.js): переключатель своего блока включён и токен задан. */
    fun autoClickReady(ctx: Context, fixit: Boolean = false): Boolean = enabledFor(ctx, fixit) && token(ctx).isNotEmpty()

    /** Ошибка автоскачивания со страницы (скрипт не нашёл карточку или кнопку) — в «Последний результат» своего блока. */
    fun recordNote(ctx: Context, text: String, fixit: Boolean = false) {
        record(ctx, "error", text, fixit)
    }

    private fun toast(activity: Context, text: String) {
        main.post { MainActivity.toastTop(activity, text) }
    }

    private fun fail(activity: Context, reason: String, run: AgentRuns.Run? = null, fixit: Boolean = false) {
        run?.let { AgentRuns.fail(it, reason) }
        record(activity, "error", reason, fixit)
        toast(activity, "Ошибка: $reason")
    }

    // ---------- защита от повтора ----------

    private const val K_DONE_ZIPS = "done_zips"
    private const val DONE_ZIP_TTL = 12 * 3600 * 1000L
    private val zipsInWork = HashSet<String>()

    /** Ключ архива: репозиторий, ветка и SHA-256 содержимого. */
    private fun zipKey(ctx: Context, bytes: ByteArray, fixit: Boolean): String {
        val p = plain(ctx)
        val target = listOf(if (fixit) K_F_OWNER else K_OWNER, if (fixit) K_F_REPO else K_REPO, if (fixit) K_F_BRANCH else K_BRANCH)
            .joinToString("/") { p.getString(it, "")?.trim().orEmpty() }
        val hash = java.security.MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
        return "$target:$hash"
    }

    private fun doneZips(ctx: Context): JSONObject =
        try { JSONObject(plain(ctx).getString(K_DONE_ZIPS, "{}") ?: "{}") } catch (e: Exception) { JSONObject() }

    /** false — этот архив уже коммитится или недавно закоммичен; true — занят за вызывающим до [releaseZip]. */
    private fun claimZip(ctx: Context, key: String): Boolean {
        synchronized(zipsInWork) {
            if (System.currentTimeMillis() - doneZips(ctx).optLong(key, 0L) < DONE_ZIP_TTL) return false
            return zipsInWork.add(key)
        }
    }

    /** [committed] — архив в репозитории: запоминаем его. После ошибки тот же архив можно скачать снова. */
    private fun releaseZip(ctx: Context, key: String, committed: Boolean) {
        synchronized(zipsInWork) {
            zipsInWork.remove(key)
            if (!committed) return
            val now = System.currentTimeMillis()
            val old = doneZips(ctx)
            val out = JSONObject()
            for (k in old.keys()) if (now - old.optLong(k, 0L) < DONE_ZIP_TTL) out.put(k, old.optLong(k))
            out.put(key, now)
            plain(ctx).edit().putString(K_DONE_ZIPS, out.toString()).commit()
        }
    }

    // ---------- перехват скачивания ----------

    /**
     * Вызывается из слушателя скачивания вкладки Claude ([name] — имя файла из заголовка или запомненное страницей).
     * @return true — файл забрало приложение (обычное скачивание не нужно); false — загрузка идёт как раньше.
     */
    fun intercept(
        activity: Context, view: WebView, name: String?, url: String?, userAgent: String?, mime: String?, cookies: CookieManager,
        expected: Boolean = false, tabId: String = ClaudeTab.MAIN_ID, reqHint: String = "", expectedFixit: Boolean = false
    ): Boolean {
        // expected — скрипт автоскачивания только что нажал на карточку fix.zip: zip без имени (WebView его часто не передаёт) тоже берём.
        val zipLike = (mime?.contains("zip", ignoreCase = true) == true) || (name?.endsWith(".zip", ignoreCase = true) == true) || (name?.startsWith("download", ignoreCase = true) == true)
        // Вид архива: по имени (fix.zip / fixit.zip — разные регулярные выражения, друг под друга не подходят); zip без имени — того вида, которого ждёт запуск ([expectedFixit]).
        val named = isFixZipName(name) || isFixitZipName(name)
        if (!named && !(expected && zipLike)) return false
        val fixit = if (named) isFixitZipName(name) else expectedFixit
        val label = if (fixit) "fixit.zip" else "fix.zip"
        // Временный лог (ТЗ, раздел 1): какой из способов реально приходит — только схема и хост, без пути и параметров.
        Log.d(TAG, label + ": scheme=" + schemeOf(url) + " host=" + hostOf(url) + " mime=" + mime + " sdk=" + Build.VERSION.SDK_INT)
        if (!enabledFor(activity, fixit) || url.isNullOrBlank()) return false
        if (token(activity).isEmpty()) {
            toast(activity, "Задайте токен GitHub в настройках")
            return false
        }
        val u = url.trim()
        // Сообщаем скрипту автоскачивания (auto_fix.js), что файл забрало приложение: вторую кнопку «Скачать» он нажимать не будет.
        try { view.evaluateJavascript("window.__ltFixDl=Date.now();", null) } catch (e: Exception) { }
        // Запуск агента (плашка в острове) заводим, только когда ясно, что это не повтор: иначе второй такой же архив
        // открывал новый запуск (или забирал ждущий чужой) и коммитился ещё раз. reqHint — задача, чей чат открыт на странице.
        val begin = {
            val r = AgentRuns.beginFix(tabId, reqHint = reqHint, fixit = fixit)
            InAppIsland.ensureBackground(activity)
            r
        }
        val got = { bytes: ByteArray?, err: String? ->
            if (bytes == null) {
                main.post { fail(activity, err ?: "не удалось получить файл", begin(), fixit) }
            } else {
                val key = zipKey(activity, bytes, fixit)
                if (!claimZip(activity, key)) {
                    toast(activity, "Повторный $label пропущен")
                } else {
                    main.post {
                        val run = begin()
                        worker.execute {
                            var committed = false
                            try { committed = process(activity, bytes, run, fixit) } finally { releaseZip(activity, key, committed) }
                        }
                    }
                }
            }
            Unit
        }
        when {
            u.startsWith("blob:", ignoreCase = true) -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PageDownloads.fetchBlobBytes(activity, view, u, MAX_DOWNLOAD_BYTES, got)
                else LegacyBlob.fetch(view, u, MAX_DOWNLOAD_BYTES, got)
            }
            u.startsWith("data:", ignoreCase = true) -> worker.execute {
                val d = try { PageDownloadLogic.parseDataUrl(u) } catch (e: Exception) { null }
                if (d == null) got(null, "ссылка data: повреждена") else got(d.bytes, null)
            }
            u.startsWith("http://", ignoreCase = true) || u.startsWith("https://", ignoreCase = true) -> worker.execute {
                try {
                    got(downloadHttp(u, userAgent, cookies), null)
                } catch (e: java.net.UnknownHostException) {
                    got(null, "нет сети")
                } catch (e: java.net.SocketTimeoutException) {
                    got(null, "нет сети (таймаут)")
                } catch (e: Exception) {
                    got(null, "скачивание " + label + " не удалось: " + (e.message ?: e.javaClass.simpleName))
                }
            }
            else -> {
                AgentRuns.fail(begin(), "неподдерживаемая ссылка на " + label)
                return false
            }
        }
        return true
    }

    private fun schemeOf(url: String?): String = url?.substringBefore(':', "")?.lowercase() ?: ""
    private fun hostOf(url: String?): String = try { URL(url).host } catch (e: Exception) { "" }

    /** Обычная ссылка: байты напрямую, с cookie WebView и тем же user-agent (адрес закрыт входом на claude.ai). */
    private fun downloadHttp(url: String, userAgent: String?, cookies: CookieManager): ByteArray {
        val conn = URL(url).openConnection() as HttpURLConnection
        try {
            conn.connectTimeout = 20_000
            conn.readTimeout = 60_000
            conn.instanceFollowRedirects = true
            val ck = try { cookies.getCookie(url) } catch (e: Exception) { null }
            if (!ck.isNullOrBlank()) conn.setRequestProperty("Cookie", ck)
            if (!userAgent.isNullOrBlank()) conn.setRequestProperty("User-Agent", userAgent)
            val code = conn.responseCode
            if (code !in 200..299) throw java.io.IOException("HTTP $code")
            val out = ByteArrayOutputStream()
            conn.inputStream.use { ins ->
                val buf = ByteArray(16384)
                while (true) {
                    val n = ins.read(buf)
                    if (n < 0) break
                    out.write(buf, 0, n)
                    if (out.size() > MAX_DOWNLOAD_BYTES) throw java.io.IOException("файл слишком большой")
                }
            }
            return out.toByteArray()
        } finally {
            conn.disconnect()
        }
    }

    // ---------- распаковка и коммит ----------

    /** @return true — архив теперь в репозитории (закоммичен или там уже всё есть); false — ошибка, архив ещё нужен. */
    private fun process(activity: Context, bytes: ByteArray, run: AgentRuns.Run?, fixit: Boolean = false): Boolean {
        if (run != null) AgentRuns.setStep(run, AgentRuns.STEP_COMMIT, 0f) // шаг 4: коммит (ручной коммит — run = null, плашки нет)
        val p = plain(activity)
        // fix.zip — в репозиторий блока «Автокоммит fix.zip», fixit.zip — в репозиторий блока fixit (swipeglide); токен общий
        val owner = p.getString(if (fixit) K_F_OWNER else K_OWNER, "")?.trim().orEmpty()
        val repo = p.getString(if (fixit) K_F_REPO else K_REPO, "")?.trim().orEmpty()
        val branch = p.getString(if (fixit) K_F_BRANCH else K_BRANCH, "main")?.trim().orEmpty().ifEmpty { "main" }
        val tk = token(activity)
        if (tk.isEmpty()) { fail(activity, "не задан токен GitHub", run, fixit); return false }
        if (owner.isEmpty() || repo.isEmpty()) { fail(activity, if (fixit) "в блоке «Автокоммит fixit.zip» не заданы owner и repo" else "в настройках не заданы owner и repo", run, fixit); return false }

        val content = try {
            GitHubCommit.readZip(bytes)
        } catch (e: java.io.IOException) {
            fail(activity, "повреждённый архив (" + (e.message ?: "ошибка чтения") + ")", run, fixit); return false
        } catch (e: Exception) {
            fail(activity, "повреждённый архив", run, fixit); return false
        }
        if (content.entries.isEmpty() && content.deletions.isEmpty()) {
            fail(activity, if (content.skipped.isEmpty()) "архив пуст или повреждён" else "в архиве нет допустимых файлов (небезопасных путей: ${content.skipped.size})", run, fixit)
            return false
        }
        val message = (if (fixit) "fixit.zip " else "fix.zip ") + SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).format(Date())
        return when (val r = GitHubCommit.commit(GitHubCommit.Config(tk, owner, repo, branch), content.entries, message, content.deletions) { d, t -> if (run != null) AgentRuns.progress(run, d.toFloat() / t) }) {
            is GitHubCommit.Result.Committed -> {
                val skip = if (content.skipped.isEmpty()) "" else "; пропущено небезопасных путей: ${content.skipped.size}"
                AgentRuns.resolveUncommitted(run?.tabId, run?.id ?: -1L, fixit) // архив в репозитории — старые плашки «!» не нужны
                val delNote = if (r.deleted > 0) ", удалено ${r.deleted}" else ""
                if (run != null) {
                    AgentRuns.done(run, "${r.files} файлов$delNote, ${r.sha.take(7)}")
                    try { noteTaskCommit(activity, run.reqId, run.tabId) } catch (e: Exception) { }
                }
                record(activity, "ok", "${r.files} файлов$delNote, ${r.sha.take(7)}$skip", fixit)
                toast(activity, "Закоммичено: ${r.files} файлов$delNote" + (if (content.skipped.isEmpty()) "" else "\nПропущено небезопасных путей: ${content.skipped.size}"))
                true
            }
            is GitHubCommit.Result.NothingToCommit -> {
                AgentRuns.resolveUncommitted(run?.tabId, run?.id ?: -1L, fixit)
                if (run != null) AgentRuns.nothing(run)
                record(activity, "nothing", "Нечего коммитить", fixit)
                toast(activity, "Нечего коммитить")
                true
            }
            is GitHubCommit.Result.Failed -> { fail(activity, r.reason, run, fixit); false }
        }
    }

    // ---------- ручной коммит из «Загрузок» ----------

    private val manualBusy = AtomicBoolean(false)

    /** Идёт ли сейчас ручной коммит (страница рисует кнопку недоступной и ждёт итог). */
    fun manualRunning(): Boolean = manualBusy.get()

    /** Самый свежий `fix.zip` (в том числе `fix (1).zip`) среди обычных файлов папки «Загрузки»; null — такого нет. */
    private fun findFixZip(fixit: Boolean = false): File? {
        val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
        val files = try { dir.listFiles() } catch (e: Exception) { null }
        return files?.filter { it.isFile && (if (fixit) isFixitZipName(it.name) else isFixZipName(it.name)) }?.maxByOrNull { it.lastModified() }
    }

    /**
     * Кнопка «Закоммитить fix.zip» (экран «Агенты»): архив из папки «Загрузки» коммитится так же, как при автокоммите, независимо от переключателя «включено».
     * Работает в фоне; итог — в «Последний результат» ([record]) и тостом, страница видит его через [stateJson] и [manualRunning].
     * @return true — запущено; false — предыдущий ручной коммит ещё идёт.
     */
    fun commitFromDownloads(activity: MainActivity, fixit: Boolean = false): Boolean {
        if (!manualBusy.compareAndSet(false, true)) return false
        worker.execute {
            try {
                manualCommit(activity, fixit)
            } catch (e: Throwable) {
                fail(activity, "ошибка: " + (e.message ?: e.javaClass.simpleName), null, fixit)
            } finally {
                manualBusy.set(false)
            }
        }
        return true
    }

    private fun manualCommit(activity: MainActivity, fixit: Boolean = false) {
        val label = if (fixit) "fixit.zip" else "fix.zip"
        if (!AllFilesAccess.granted(activity.applicationContext)) {
            // без доступа ко всем файлам чужой файл из «Загрузок» не прочитать: открываем запрос, дальше — повторное нажатие
            main.post { try { activity.requestAllFilesAccess() } catch (e: Exception) { } }
            fail(activity, "нужен доступ ко всем файлам: выдайте его на открывшемся экране и нажмите кнопку ещё раз", null, fixit)
            return
        }
        val file = findFixZip(fixit)
        if (file == null) { fail(activity, label + " в папке «Загрузки» не найден", null, fixit); return }
        if (file.length() > MAX_DOWNLOAD_BYTES) { fail(activity, label + " слишком большой", null, fixit); return }
        val bytes = try { file.readBytes() } catch (e: Exception) {
            fail(activity, "не удалось прочитать " + label + ": " + (e.message ?: e.javaClass.simpleName), null, fixit); return
        }
        // Архив в репозитории — в «Загрузках» он больше не нужен (цепочка агентов вообще не кладёт файл в «Загрузки»: байты идут прямо в коммит).
        // При ошибке файл остаётся: им можно повторить коммит. Удаляется только тот файл, что закоммитили, другие копии (`fix (1).zip`) не трогаем.
        if (process(activity, bytes, null, fixit)) deleteCommitted(activity, file, label, fixit)
    }

    private fun deleteCommitted(activity: Context, file: File, label: String, fixit: Boolean) {
        val gone = try { file.delete() || !file.exists() } catch (e: Exception) { false }
        if (gone) {
            try { MediaScannerConnection.scanFile(activity.applicationContext, arrayOf(file.absolutePath), null, null) } catch (e: Exception) { } // убрать запись из списка загрузок
            toast(activity, label + " удалён из «Загрузок»")
        } else {
            toast(activity, "Закоммичено, но " + label + " из «Загрузок» удалить не удалось: удалите вручную")
        }
    }

    // ---------- blob: на Android 5.0–5.1 ----------

    /**
     * На API 21–22 нет `WebMessagePort`, поэтому файл `blob:` отдаётся через узкий `@JavascriptInterface` (ТЗ, раздел 1).
     * Объект ставится во WebView вкладки Claude только на этих версиях, до загрузки страницы ([install]), под случайным именем.
     * Принимает данные лишь для задачи с одноразовым токеном, который приложение вписывает в скрипт; ничего из приложения не отдаёт.
     * JS — ES5 (XMLHttpRequest с responseType = 'blob' + FileReader).
     */
    object LegacyBlob {
        private val random = SecureRandom()
        val NAME: String = "ltfix" + hex(8)

        private class Job(val limit: Long, val cb: (ByteArray?, String?) -> Unit) {
            val buf = ByteArrayOutputStream()
            @Volatile var done = false
            val watchdog = Runnable { finish(null, "страница не отвечает") }

            @Synchronized fun finish(bytes: ByteArray?, err: String?) {
                if (done) return
                done = true
                main.removeCallbacks(watchdog)
                cb(bytes, err)
            }
        }

        private val jobs = HashMap<String, Job>()

        private fun hex(n: Int): String {
            val b = ByteArray(n)
            random.nextBytes(b)
            return b.joinToString("") { "%02x".format(it) }
        }

        fun install(view: WebView) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) return
            try { view.addJavascriptInterface(Sink(), NAME) } catch (e: Exception) { }
        }

        fun fetch(view: WebView, blobUrl: String, limit: Long, cb: (ByteArray?, String?) -> Unit) {
            val token = hex(16)
            val job = Job(limit, cb)
            synchronized(jobs) { jobs[token] = job }
            main.postDelayed(job.watchdog, 25_000L)
            val js = script(token, blobUrl)
            try {
                view.evaluateJavascript(js, null)
            } catch (e: Exception) {
                synchronized(jobs) { jobs.remove(token) }
                job.finish(null, "не удалось связаться со страницей")
            }
        }

        private fun script(token: String, blobUrl: String): String =
            "(function(){var N=" + PageDownloadLogic.jsString(NAME) + ",T=" + PageDownloadLogic.jsString(token) + ",U=" + PageDownloadLogic.jsString(blobUrl) + ",CH=786432;" +
                "function S(){return window[N];}" +
                "function fail(w){try{S().fail(T,w);}catch(x){}}" +
                "try{var x=new XMLHttpRequest();x.open(\"GET\",U,true);x.responseType=\"blob\";" +
                "x.onload=function(){var b=x.response;if(!b){fail(\"empty\");return;}" +
                "var size=b.size,off=0;try{S().begin(T,String(size));}catch(e){return;}" +
                "function next(){if(off>=size){S().end(T);return;}" +
                "var fr=new FileReader();" +
                "fr.onload=function(){var s=String(fr.result),i=s.indexOf(\",\");S().chunk(T,i>=0?s.slice(i+1):\"\");next();};" +
                "fr.onerror=function(){fail(\"read\");};" +
                "var end=Math.min(off+CH,size);var part=b.slice(off,end);off=end;fr.readAsDataURL(part);}" +
                "next();};" +
                "x.onerror=function(){fail(\"xhr\");};x.send();}catch(e){fail(\"exception\");}})();"

        /** Вызывается из потока JavaBridge. Каждая операция сверяет токен: чужие вызовы с неизвестным токеном игнорируются. */
        private class Sink {
            private fun job(t: String?): Job? = synchronized(jobs) { jobs[t ?: ""] }
            private fun drop(t: String?) { synchronized(jobs) { jobs.remove(t ?: "") } }

            @JavascriptInterface fun begin(t: String?, size: String?) {
                val j = job(t) ?: return
                val n = size?.toLongOrNull() ?: -1L
                if (n > j.limit) { drop(t); j.finish(null, "файл слишком большой") }
            }

            @JavascriptInterface fun chunk(t: String?, b64: String?) {
                val j = job(t) ?: return
                if (j.done) return
                try {
                    val part = Base64.decode(b64 ?: "", Base64.DEFAULT)
                    j.buf.write(part, 0, part.size)
                    if (j.buf.size() > j.limit) { drop(t); j.finish(null, "файл слишком большой") }
                } catch (e: Exception) {
                    drop(t); j.finish(null, "кусок файла повреждён")
                }
            }

            @JavascriptInterface fun end(t: String?) {
                val j = job(t) ?: return
                drop(t)
                j.finish(j.buf.toByteArray(), null)
            }

            @JavascriptInterface fun fail(t: String?, reason: String?) {
                val j = job(t) ?: return
                drop(t)
                j.finish(null, "страница не отдала файл (" + (reason ?: "ошибка") + ")")
            }
        }
    }
}
