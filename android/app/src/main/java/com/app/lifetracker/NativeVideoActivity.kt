package com.app.lifetracker
// Версия: 1.1 (29.12) — звук идёт туда, куда выбрано кнопкой «наушники / динамик» (AudioRoute.kt). Откат: NativeVideoActivity.kt 1.0.
// Версия: 1.0 (15.12) — встроенный плеер на системном MediaPlayer (VideoView) для видео из файлов задач ([TaskFileStore]).
// Зачем: WebView планшета (Android 13) не получал данные видео по адресу `./__tf/...` (метаданных нет → «код нет данных»),
// хотя те же файлы без труда играют обычные плееры. Здесь файл открывается прямо по пути, минуя сеть и перехват запросов WebView.
// Откат: файл и запись в AndroidManifest.xml удалить, NativeBridge.kt 36.0, taskfiles.js прежней версии.

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.MediaController
import android.widget.TextView
import android.widget.Toast
import android.widget.VideoView

class NativeVideoActivity : Activity() {

    companion object {
        const val EXTRA_ID = "id"
        const val EXTRA_NAME = "name"
        const val EXTRA_START_MS = "start_ms"
        private const val PREFS = "native_video_pos"

        /** Последнее место просмотра: "сек,длительность_сек" ("0,0" — досмотрено, начать заново) или "" (не открывали) — страница забирает его после возврата (tfVideoPos). */
        fun lastPos(ctx: Context, id: String): String =
            ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(id, "") ?: ""

        fun intentFor(ctx: Context, id: String, name: String, startMs: Int): Intent =
            Intent(ctx, NativeVideoActivity::class.java)
                .putExtra(EXTRA_ID, id).putExtra(EXTRA_NAME, name).putExtra(EXTRA_START_MS, startMs)
    }

    private var video: VideoView? = null
    private var id = ""
    private var resumeAt = 0
    private var failed = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        id = intent.getStringExtra(EXTRA_ID) ?: ""
        val name = intent.getStringExtra(EXTRA_NAME) ?: ""
        resumeAt = savedInstanceState?.getInt("pos", -1)?.takeIf { it >= 0 } ?: intent.getIntExtra(EXTRA_START_MS, 0)
        val file = TaskFileStore.fileFor(this, id)
        if (file == null || !file.isFile) {
            Toast.makeText(this, "Файл не найден на этом устройстве.", Toast.LENGTH_LONG).show()
            finish()
            return
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        val root = FrameLayout(this)
        root.setBackgroundColor(Color.BLACK)
        val vv = VideoView(this)
        root.addView(vv, FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT, Gravity.CENTER))
        val title = TextView(this).apply {
            text = name
            setTextColor(Color.WHITE)
            setBackgroundColor(0x66000000)
            textSize = 14f
            setPadding(24, 16, 24, 16)
            maxLines = 1
        }
        root.addView(title, FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP))
        setContentView(root)
        @Suppress("DEPRECATION")
        root.systemUiVisibility = View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
            View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY

        val mc = MediaController(this)
        mc.setAnchorView(root)
        vv.setMediaController(mc)
        vv.setOnPreparedListener { mp ->
            mp.isLooping = false
            AudioRoute.apply(this, mp)
            if (resumeAt > 0 && resumeAt < vv.duration - 2000) vv.seekTo(resumeAt)
            vv.start()
            mc.show(2500)
        }
        vv.setOnErrorListener { _, what, extra ->
            if (!failed) {
                failed = true
                Toast.makeText(this, "Системный плеер не открыл этот файл (код $what/$extra).", Toast.LENGTH_LONG).show()
                finish()
            }
            true
        }
        vv.setOnCompletionListener { savePos(0, 0) }
        // файл папки приложения: настоящий путь, FileDescriptor открывает сам MediaPlayer — без WebView и без сети
        vv.setVideoPath(file.absolutePath)
        video = vv
    }

    private fun savePos(posMs: Int, durMs: Int) {
        if (id.isEmpty()) return
        val v = if (posMs <= 0) "0,0" else "${posMs / 1000.0},${durMs / 1000.0}"
        getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(id, v).apply()
    }

    private fun rememberPos() {
        val v = video ?: return
        try {
            val d = v.duration
            val p = v.currentPosition
            if (d > 0 && p >= 0) {
                resumeAt = p
                if (p < 1000 || p >= d - 2000) savePos(0, 0) else savePos(p, d)
            }
        } catch (e: Exception) {
            // плеер ещё не готов — место не обновляем
        }
    }

    override fun onPause() {
        rememberPos()
        video?.pause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        video?.let { if (resumeAt > 0 && !it.isPlaying) it.seekTo(resumeAt) }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        rememberPos()
        outState.putInt("pos", resumeAt)
        super.onSaveInstanceState(outState)
    }

    override fun onDestroy() {
        try { video?.stopPlayback() } catch (e: Exception) {}
        super.onDestroy()
    }
}
