package com.app.lifetracker
// Версия: 1.1 (29.12) — захват звука вкладок-сайтов ([AudioCapture]): `canCapture`, `capture`, `swap`. Откат: AudioRoute.kt 1.0.
// Версия: 1.0 (29.12) — куда играют плееры самого приложения: в наушники или в динамик (кнопка рядом со значками заряда на большом экране,
// itemcards.js 64.0). Android не даёт приложению переназначить весь свой звук, поэтому выбор задаётся каждому плееру (setPreferredDevice):
// MediaPlayer и [AlacEngine] вкладки «Музыка», системный плеер файлов [NativeVideoActivity]. Звук WebView (сайты, видео на странице) не меняется.
// Это пожелание системе: прошивка вправе его не выполнить, тогда значок вернётся к тому, где звук играет на самом деле.

import android.content.Context
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Build
import org.json.JSONObject

object AudioRoute {
    /** null — пользователь не выбирал (решает Android), true — наушники, false — динамик. */
    @Volatile
    private var wanted: Boolean? = null

    // порядок — предпочтение, если подключено несколько
    private val HEADPHONES = intArrayOf(
        AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
        AudioDeviceInfo.TYPE_WIRED_HEADSET,
        AudioDeviceInfo.TYPE_USB_HEADSET,
        AudioDeviceInfo.TYPE_BLE_HEADSET,
        AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
        AudioDeviceInfo.TYPE_HEARING_AID
    )

    /** (наушники, динамик); до Android 9 у MediaPlayer нет выбора устройства — (null, null). */
    fun devices(ctx: Context): Pair<AudioDeviceInfo?, AudioDeviceInfo?> {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return Pair(null, null)
        val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val outputs = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
        val headphones = HEADPHONES.toList().mapNotNull { type -> outputs.firstOrNull { it.type == type } }.firstOrNull()
        val speaker = outputs.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
        return Pair(headphones, speaker)
    }

    /** Устройство для плеера; null — не навязывать. */
    fun target(ctx: Context): AudioDeviceInfo? {
        val want = wanted ?: return null
        val (headphones, speaker) = devices(ctx)
        if (headphones == null) return null
        return if (want) headphones else speaker
    }

    fun apply(ctx: Context, player: MediaPlayer) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return
        try {
            val device = target(ctx) ?: return
            player.setPreferredDevice(device)
        } catch (e: Exception) {
            // плеер уже освобождён
        }
    }

    /** Временно сменить выбор (на время захвата); возвращает прежний. */
    fun swap(value: Boolean?): Boolean? {
        val old = wanted
        wanted = value
        MusicPlayer.applyRoute()
        return old
    }

    fun choose(headphones: Boolean) {
        wanted = headphones
        MusicPlayer.applyRoute()
    }

    /** `{"ready":true,"hp":есть ли между чем переключать,"out":"hp"|"spk"}`. */
    fun state(ctx: Context): JSONObject {
        val (headphones, speaker) = devices(ctx)
        if (headphones == null && wanted != null) {
            // наушники отключили — выбор забывается
            wanted = null
            MusicPlayer.applyRoute()
        }
        if (headphones != null && !AudioCapture.on) AudioCapture.restoreVolume(ctx)
        // где звук играет на самом деле (0 — музыка не играет); ответ обновляется к следующему опросу
        val routed = MusicPlayer.routedType
        MusicPlayer.refreshRoutedType()
        val inHeadphones = when {
            routed == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER -> false
            HEADPHONES.contains(routed) -> true
            else -> wanted ?: true
        }
        return JSONObject()
            .put("ready", true)
            .put("hp", headphones != null && speaker != null)
            .put("out", if (inHeadphones) "hp" else "spk")
            .put("canCapture", AudioCapture.supported)
            .put("capture", AudioCapture.on)
    }
}
