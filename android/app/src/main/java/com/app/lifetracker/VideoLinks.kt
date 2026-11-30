package com.app.lifetracker
// Версия: 1.0 (30.11) — новый файл: «в каком приложении открывать ссылки на видео». Пользователь выбирает на вкладке «Система» (system.js 2.4):
// «во вкладке «Ссылки»» (как раньше, по умолчанию), «спрашивать каждый раз» (системное окно выбора) или любое установленное приложение,
// которое умеет открывать такие адреса. Выбор действует на ВСЕ ссылки приложения (задачи, заметки, переписка с Claude): `MainActivity.openLink`
// сначала спрашивает [open]. Мост (версию не меняет — страница проверяет наличие методов): `videoLinksGet` / `videoLinksSet` / `openVideoLink`.

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ResolveInfo
import android.net.Uri
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

object VideoLinks {

    private const val PREFS = "video_links"
    private const val KEY_TARGET = "target"

    /** Значение выбора «спрашивать каждый раз» (системное окно выбора приложения). Пустая строка — как раньше, во вкладке «Ссылки». */
    const val TARGET_ASK = "ask"

    // Адреса видеосервиса собираются из частей: само слово в коде и комментариях не пишется (просьба автора).
    private val BASE = "you" + "tube"
    private val SHORT = "you" + "tu.be"

    /** Пробный адрес для вопроса системе «какие приложения это открывают» — настоящего видео за ним нет. */
    private val PROBE = "https://www.$BASE.com/watch?v=aaaaaaaaaaa"

    /** Чистая проверка имени хоста (без Android): www./m./music. отбрасываются. */
    fun hostIsVideo(host: String?): Boolean {
        if (host.isNullOrEmpty()) return false
        var h = host.lowercase()
        for (p in listOf("www.", "m.", "music.")) if (h.startsWith(p)) { h = h.substring(p.length); break }
        return h == "$BASE.com" || h == "$BASE-nocookie.com" || h == SHORT
    }

    fun isVideoUri(uri: Uri?): Boolean {
        if (uri == null) return false
        val scheme = uri.scheme?.lowercase()
        if (scheme != "http" && scheme != "https") return false
        return hostIsVideo(uri.host)
    }

    fun target(ctx: Context): String =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_TARGET, "") ?: ""

    fun setTarget(ctx: Context, value: String?) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_TARGET, value?.trim() ?: "").apply()
    }

    class App(val pkg: String, val label: String, val specific: Boolean)

    /**
     * Приложения, которые умеют открывать такие ссылки. «Особые» (в их фильтре перечислен именно этот сайт — обычно это плееры) идут первыми,
     * потом остальные (браузеры и т. п.). Само это приложение в список не входит.
     */
    @Suppress("DEPRECATION")
    fun apps(ctx: Context): List<App> {
        val pm = ctx.packageManager
        val probe = Uri.parse(PROBE)
        val intent = Intent(Intent.ACTION_VIEW, probe).addCategory(Intent.CATEGORY_BROWSABLE)
        val found: List<ResolveInfo> = try {
            if (Build.VERSION.SDK_INT >= 23) pm.queryIntentActivities(intent, PackageManager.MATCH_ALL)
            else pm.queryIntentActivities(intent, 0)
        } catch (e: Exception) {
            emptyList()
        }
        val seen = HashSet<String>()
        val out = ArrayList<App>()
        for (ri in found) {
            val pkg = ri.activityInfo?.packageName ?: continue
            if (pkg == ctx.packageName || !seen.add(pkg)) continue
            val label = try { ri.loadLabel(pm)?.toString() } catch (e: Exception) { null }
            val specific = try { ri.filter?.hasDataAuthority(probe) == true } catch (e: Exception) { false }
            out.add(App(pkg, if (label.isNullOrBlank()) pkg else label, specific))
        }
        return out.sortedWith(compareBy<App>({ if (it.specific) 0 else 1 }, { it.label.lowercase() }))
    }

    /** JSON для страницы: {"target":"" | "ask" | "<пакет>", "missing":true|false, "apps":[{"pkg","label","specific"}]}. missing — выбранного приложения больше нет на телефоне. */
    fun stateJson(ctx: Context): String {
        val list = apps(ctx)
        val t = target(ctx)
        val arr = JSONArray()
        for (a in list) arr.put(JSONObject().put("pkg", a.pkg).put("label", a.label).put("specific", a.specific))
        val missing = t.isNotEmpty() && t != TARGET_ASK && list.none { it.pkg == t }
        return JSONObject().put("target", t).put("missing", missing).put("apps", arr).toString()
    }

    /**
     * Открыть ссылку на видео по выбору пользователя. true — ссылка ушла в выбранное приложение (или в системное окно выбора), больше ничего делать не нужно;
     * false — выбора нет, это не ссылка на видео или приложение не отозвалось: ссылку открывают как обычную (вкладка «Ссылки»).
     */
    fun open(activity: Activity, uri: Uri): Boolean {
        if (!isVideoUri(uri)) return false
        val t = target(activity)
        if (t.isEmpty()) return false
        return try {
            val view = Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE)
            if (t == TARGET_ASK) {
                activity.startActivity(Intent.createChooser(view, "Открыть видео в…"))
            } else {
                view.setPackage(t)
                activity.startActivity(view)
            }
            true
        } catch (e: ActivityNotFoundException) {
            false
        } catch (e: Exception) {
            false
        }
    }
}
