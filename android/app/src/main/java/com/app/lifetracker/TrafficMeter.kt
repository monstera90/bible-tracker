// Версия: 1.0 (22.12) — вкладка «Трафик»: расход приложения по данным самой системы (NetworkStats, свой uid).
package com.app.lifetracker

import android.app.usage.NetworkStats
import android.app.usage.NetworkStatsManager
import android.content.Context
import android.net.ConnectivityManager
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.Calendar

object TrafficMeter {
    private const val REPO = "traffic-repo.txt"

    fun addRepo(cache: File, bytes: Long) {
        try { File(cache, REPO).appendText("${System.currentTimeMillis()} $bytes\n") } catch (e: Exception) { }
    }

    fun json(ctx: Context): String = try {
        val m = ctx.getSystemService(Context.NETWORK_STATS_SERVICE) as NetworkStatsManager
        val day = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
        }.timeInMillis
        val log = File(ctx.cacheDir, REPO).let { if (it.exists()) it.readLines() else emptyList() }
        val days = JSONArray()
        for (i in 0..1) {
            val from = day - i * 86400000L
            val to = from + 86400000L
            val hours = sortedMapOf<Long, Long>()
            var total = 0L
            var back = 0L
            val st = m.queryDetailsForUid(ConnectivityManager.TYPE_MOBILE, null, from, to, android.os.Process.myUid())
            val b = NetworkStats.Bucket()
            while (st.hasNextBucket()) {
                st.getNextBucket(b)
                val n = b.rxBytes + b.txBytes
                total += n
                hours[b.startTimeStamp] = (hours[b.startTimeStamp] ?: 0L) + n
            }
            st.close()
            if (android.os.Build.VERSION.SDK_INT >= 28) {
                val f = m.queryDetailsForUidTagState(ConnectivityManager.TYPE_MOBILE, null, from, to, android.os.Process.myUid(), NetworkStats.Bucket.TAG_NONE, NetworkStats.Bucket.STATE_FOREGROUND)
                var front = 0L
                while (f.hasNextBucket()) { f.getNextBucket(b); front += b.rxBytes + b.txBytes }
                f.close()
                back = maxOf(0L, total - front)
            } else back = -1L
            var repo = 0L
            for (l in log) {
                val p = l.split(' ')
                if (p.size == 2 && (p[0].toLongOrNull() ?: 0L) in from until to) repo += p[1].toLongOrNull() ?: 0L
            }
            val h = JSONArray()
            hours.forEach { (t, n) -> h.put(JSONArray().put(t).put(n)) }
            days.put(JSONObject().put("total", total).put("back", back).put("repo", repo).put("hours", h))
        }
        JSONObject().put("days", days).toString()
    } catch (e: Exception) {
        JSONObject().put("error", e.toString()).toString()
    }
}
