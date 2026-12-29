package com.app.lifetracker
// Версия: 1.0 (29.12), ПРОБНАЯ — звук вкладок-сайтов («Claude», «Интернет») в динамик при подключённых наушниках.
// Приложение захватывает то, что играет само (AudioPlaybackCapture, Android 10+, нужно согласие на захват), и проигрывает это своим
// плеером в динамик; громкость в наушниках на это время ставится в ноль. Проверяется на устройстве: глушится ли оригинал, какова задержка,
// отдаёт ли прошивка звук WebView. Откат: этот файл, записи в AndroidManifest.xml, AudioRoute.kt 1.0, NativeBridge.kt 38.3.

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.widget.Toast
import androidx.annotation.RequiresApi

object AudioCapture {
    private const val PREFS = "audio_capture"
    private const val KEY_VOLUME = "volume"

    @Volatile
    var on = false

    val supported: Boolean
        get() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q

    fun start(activity: Activity) {
        if (!supported || on) return
        activity.startActivity(Intent(activity, AudioCaptureActivity::class.java))
    }

    fun stop(ctx: Context) {
        ctx.stopService(Intent(ctx, AudioCaptureService::class.java))
    }

    /** Заглушить наушники (пока они — обычный выход системы), запомнив прежнюю громкость и на случай гибели процесса. */
    fun mute(ctx: Context) {
        val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val now = am.getStreamVolume(AudioManager.STREAM_MUSIC)
        if (now > 0) prefs.edit().putInt(KEY_VOLUME, now).apply()
        am.setStreamVolume(AudioManager.STREAM_MUSIC, 0, 0)
    }

    /** Вернуть громкость наушников; вызывать, только когда они подключены. */
    fun restoreVolume(ctx: Context) {
        val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val saved = prefs.getInt(KEY_VOLUME, 0)
        if (saved <= 0) return
        try {
            val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            // пользователь сам уже прибавил — не трогать
            if (am.getStreamVolume(AudioManager.STREAM_MUSIC) == 0) am.setStreamVolume(AudioManager.STREAM_MUSIC, saved, 0)
            prefs.edit().remove(KEY_VOLUME).apply()
        } catch (e: Exception) {
            // режим «Не беспокоить» может запретить — повторим при следующем опросе
        }
    }
}

/** Прозрачное окно: разрешение на запись звука, затем системное согласие на захват. */
class AudioCaptureActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState != null) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
            checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 1)
        } else {
            askProjection()
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) {
            askProjection()
        } else {
            Toast.makeText(this, "Без разрешения на запись звука захват невозможен", Toast.LENGTH_LONG).show()
            finish()
        }
    }

    private fun askProjection() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            finish()
            return
        }
        val manager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        @Suppress("DEPRECATION")
        startActivityForResult(manager.createScreenCaptureIntent(), 2)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == 2 && resultCode == RESULT_OK && data != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForegroundService(
                Intent(this, AudioCaptureService::class.java).putExtra("code", resultCode).putExtra("data", data)
            )
        }
        finish()
    }
}

class AudioCaptureService : Service() {
    private val main = Handler(Looper.getMainLooper())
    private var projection: MediaProjection? = null
    private var thread: Thread? = null
    private var devices: AudioDeviceCallback? = null
    private var previousRoute: Boolean? = null

    @Volatile
    private var running = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent == null || intent.action == "stop" || Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (running) return START_NOT_STICKY
        try {
            begin(intent)
        } catch (e: Exception) {
            say("Захват звука не запустился: " + (e.message ?: e.javaClass.simpleName))
            stopSelf()
        }
        return START_NOT_STICKY
    }

    @RequiresApi(Build.VERSION_CODES.Q)
    @SuppressLint("MissingPermission")
    private fun begin(intent: Intent) {
        startForeground(NOTE_ID, note(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
        @Suppress("DEPRECATION")
        val data = intent.getParcelableExtra<Intent>("data") ?: throw IllegalStateException("нет согласия")
        val manager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val mp = manager.getMediaProjection(intent.getIntExtra("code", 0), data) ?: throw IllegalStateException("нет доступа")
        projection = mp
        mp.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() {
                stopSelf()
            }
        }, main)

        val (headphones, speaker) = AudioRoute.devices(this)
        if (headphones == null || speaker == null) throw IllegalStateException("наушники не подключены")

        val config = AudioPlaybackCaptureConfiguration.Builder(mp)
            .addMatchingUid(android.os.Process.myUid())
            .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
            .addMatchingUsage(AudioAttributes.USAGE_GAME)
            .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
            .build()
        val minIn = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_STEREO, AudioFormat.ENCODING_PCM_16BIT)
        val record = AudioRecord.Builder()
            .setAudioFormat(format(AudioFormat.CHANNEL_IN_STEREO))
            .setBufferSizeInBytes(maxOf(minIn, CHUNK * 4))
            .setAudioPlaybackCaptureConfig(config)
            .build()
        val minOut = AudioTrack.getMinBufferSize(RATE, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_16BIT)
        val track = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    // свой повтор в захват не попадает, иначе было бы эхо по кругу
                    .setAllowedCapturePolicy(AudioAttributes.ALLOW_CAPTURE_BY_NONE)
                    .build()
            )
            .setAudioFormat(format(AudioFormat.CHANNEL_OUT_STEREO))
            .setBufferSizeInBytes(maxOf(minOut, CHUNK * 2))
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()
        track.setPreferredDevice(speaker)

        // плееры приложения — в (заглушённые) наушники: их звук тоже придёт в динамик через захват, а не дважды
        previousRoute = AudioRoute.swap(true)
        AudioCapture.mute(this)
        running = true
        AudioCapture.on = true
        thread = Thread({ pump(record, track) }, "audio-capture").also { it.start() }

        val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val callback = object : AudioDeviceCallback() {
            override fun onAudioDevicesRemoved(removedDevices: Array<out AudioDeviceInfo>?) {
                if (AudioRoute.devices(this@AudioCaptureService).first == null) stopSelf()
            }
        }
        am.registerAudioDeviceCallback(callback, main)
        devices = callback
    }

    private fun format(mask: Int): AudioFormat =
        AudioFormat.Builder().setSampleRate(RATE).setChannelMask(mask).setEncoding(AudioFormat.ENCODING_PCM_16BIT).build()

    private fun pump(record: AudioRecord, track: AudioTrack) {
        val buf = ByteArray(CHUNK)
        var total = 0L
        var heard = false
        var warned = false
        var routeChecked = false
        try {
            record.startRecording()
            track.play()
            while (running) {
                val n = record.read(buf, 0, buf.size)
                if (n <= 0) break
                if (!heard) heard = (0 until n).any { buf[it] != 0.toByte() }
                track.write(buf, 0, n)
                total += n
                if (!routeChecked && total > RATE * 4L) { // около секунды
                    routeChecked = true
                    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) track.routedDevice?.type else null
                    if (type != null && type != AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) {
                        say("Система не пустила повтор в динамик (устройство $type)")
                        break
                    }
                }
                if (!heard && !warned && total > RATE * 4L * 8) {
                    warned = true
                    say("Захват пока получает тишину. Если видео уже играет — прошивка не отдаёт его звук")
                }
            }
        } catch (e: Exception) {
            say("Захват звука прервался: " + (e.message ?: e.javaClass.simpleName))
        } finally {
            try { record.release() } catch (e: Exception) { }
            try { track.release() } catch (e: Exception) { }
            if (running) main.post { stopSelf() }
        }
    }

    private fun say(text: String) {
        val app = applicationContext
        main.post { Toast.makeText(app, text, Toast.LENGTH_LONG).show() }
    }

    @RequiresApi(Build.VERSION_CODES.O)
    private fun note(): Notification {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Звук в динамик", NotificationManager.IMPORTANCE_LOW))
        val stop = PendingIntent.getService(
            this, 0, Intent(this, AudioCaptureService::class.java).setAction("stop"),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        return Notification.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_lock_silent_mode_off)
            .setContentTitle("Звук идёт в динамик")
            .setContentText("Нажмите, чтобы вернуть в наушники")
            .setContentIntent(stop)
            .setOngoing(true)
            .build()
    }

    override fun onDestroy() {
        val was = running
        running = false
        try { thread?.join(500) } catch (e: InterruptedException) { }
        thread = null
        val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) devices?.let { am.unregisterAudioDeviceCallback(it) }
        devices = null
        try { projection?.stop() } catch (e: Exception) { }
        projection = null
        if (was) {
            AudioCapture.on = false
            AudioRoute.swap(previousRoute)
            // наушников уже нет — громкость вернётся при следующем опросе, когда они подключатся
            if (AudioRoute.devices(this).first != null) AudioCapture.restoreVolume(this)
        }
        super.onDestroy()
    }

    private companion object {
        const val CHANNEL = "audio_capture"
        const val NOTE_ID = 7641
        const val RATE = 48000
        const val CHUNK = 3840 // 20 мс стерео 16 бит
    }
}
