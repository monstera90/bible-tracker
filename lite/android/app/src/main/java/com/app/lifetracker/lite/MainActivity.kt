package com.app.lifetracker.lite
// Версия: 2.0 (29.12) — `checkUpdate`/`downloadUpdate`/`installUpdate`/`updateState`: обновление приложения по кнопке ([LiteUpdater]).
// Версия: 1.3 (28.12) — `shareFiles`: «Поделиться» бланками (PNG) выбранных заданий.
// Версия: 1.2 (28.12) — `shareFile`: системное меню «Поделиться» для таблицы.
// Версия: 1.1 (27.12) — `setTextZoom`: размер шрифта со вкладки «Внешний вид».
// Версия: 1.0 (27.12) — оболочка мини-приложения: WebView, выбор файла, сохранение в «Загрузки».

import android.Manifest
import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import java.io.File
import java.io.OutputStream
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicLong

class MainActivity : ComponentActivity() {

    private lateinit var web: WebView
    private lateinit var root: FrameLayout
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var baseTextZoom = 100 // масштаб текста, который WebView выставил сам (системный размер шрифта)

    private val picker = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r.resultCode, r.data))
        fileCallback = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        root = FrameLayout(this)
        root.addView(web)
        setContentView(root)

        // страница не заезжает под системные панели и клавиатуру
        WindowCompat.setDecorFitsSystemWindows(window, false)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val i = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime()
            )
            v.setPadding(i.left, i.top, i.right, i.bottom)
            WindowInsetsCompat.CONSUMED
        }

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        baseTextZoom = web.settings.textZoom
        web.settings.allowFileAccess = false
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)

            // чужие страницы открываются в браузере: у них не должно быть доступа к мосту
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.host == WebViewAssetLoader.DEFAULT_DOMAIN) return false
                try { startActivity(Intent(Intent.ACTION_VIEW, request.url)) } catch (e: Exception) { }
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                return try {
                    picker.launch(params.createIntent())
                    true
                } catch (e: Exception) {
                    fileCallback = null
                    false
                }
            }
        }
        web.addJavascriptInterface(Bridge(), "LiteNative")

        if (Build.VERSION.SDK_INT in 23..28 &&
            checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE), 1)
        }
        web.loadUrl("https://${WebViewAssetLoader.DEFAULT_DOMAIN}/assets/index.html")
    }

    private class Session(val out: OutputStream, val uri: Uri?, val file: File?)

    inner class Bridge {
        private val sessions = ConcurrentHashMap<String, Session>()
        private val counter = AtomicLong()

        @JavascriptInterface
        fun begin(rawName: String, replace: Boolean): String = try {
            val name = rawName.replace(Regex("[\\\\/:*?\"<>|\\u0000-\\u001F]"), "_").trim('.', ' ').ifEmpty { "file" }
            val session = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) mediaStore(name, replace) else plainFile(name, replace)
            val id = counter.incrementAndGet().toString()
            sessions[id] = session
            id
        } catch (e: Exception) {
            ""
        }

        @androidx.annotation.RequiresApi(Build.VERSION_CODES.Q)
        private fun mediaStore(name: String, replace: Boolean): Session {
            val table = MediaStore.Downloads.EXTERNAL_CONTENT_URI
            if (replace) {
                try {
                    contentResolver.delete(table, "${MediaStore.MediaColumns.DISPLAY_NAME} = ?", arrayOf(name))
                } catch (e: Exception) { }
            }
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
            val uri = contentResolver.insert(table, values) ?: error("insert")
            return Session(contentResolver.openOutputStream(uri) ?: error("open"), uri, null)
        }

        private fun plainFile(name: String, replace: Boolean): Session {
            val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
            dir.mkdirs()
            var file = File(dir, name)
            var n = 1
            while (!replace && file.exists()) {
                file = File(dir, "${name.substringBeforeLast('.')} (${n++}).${name.substringAfterLast('.')}")
            }
            return Session(file.outputStream(), null, file)
        }

        @JavascriptInterface
        fun append(id: String, data: String): Boolean = try {
            sessions[id]!!.out.write(Base64.decode(data, Base64.DEFAULT))
            true
        } catch (e: Exception) {
            false
        }

        @JavascriptInterface
        fun finish(id: String): Boolean = try {
            val s = sessions.remove(id)!!
            s.out.close()
            if (s.uri != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                contentResolver.update(s.uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
            }
            s.file?.let { MediaScannerConnection.scanFile(applicationContext, arrayOf(it.path), null, null) }
            true
        } catch (e: Exception) {
            false
        }

        @JavascriptInterface
        fun cancel(id: String) {
            val s = sessions.remove(id) ?: return
            try {
                s.out.close()
                s.uri?.let { contentResolver.delete(it, null, null) }
                s.file?.delete()
            } catch (e: Exception) { }
        }

        /** Системное меню «Поделиться»: файл кладётся в cache/share/ и отдаётся через FileProvider. */
        @JavascriptInterface
        fun shareFile(rawName: String, data: String): Boolean = try {
            val dir = File(cacheDir, "share").apply { mkdirs() }
            val file = File(dir, File(rawName).name)
            file.writeBytes(Base64.decode(data, Base64.DEFAULT))
            val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.fileprovider", file)
            val send = Intent(Intent.ACTION_SEND).apply {
                type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                putExtra(Intent.EXTRA_STREAM, uri)
                clipData = android.content.ClipData.newRawUri(file.name, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            runOnUiThread {
                try {
                    startActivity(Intent.createChooser(send, null))
                } catch (e: Exception) {
                    Toast.makeText(this@MainActivity, "Не удалось открыть меню «Поделиться»", Toast.LENGTH_SHORT).show()
                }
            }
            true
        } catch (e: Exception) {
            false
        }

        /** «Поделиться» картинками: [json] — `[{"name","data"(base64)}]`. */
        @JavascriptInterface
        fun shareFiles(json: String): Boolean = try {
            val dir = File(cacheDir, "share").apply { mkdirs() }
            val list = org.json.JSONArray(json)
            val uris = ArrayList<Uri>()
            for (i in 0 until list.length()) {
                val o = list.getJSONObject(i)
                val file = File(dir, File(o.getString("name")).name)
                file.writeBytes(Base64.decode(o.getString("data"), Base64.DEFAULT))
                uris.add(FileProvider.getUriForFile(this@MainActivity, "$packageName.fileprovider", file))
            }
            val send = if (uris.size == 1) {
                Intent(Intent.ACTION_SEND).apply { putExtra(Intent.EXTRA_STREAM, uris[0]) }
            } else {
                Intent(Intent.ACTION_SEND_MULTIPLE).apply { putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris) }
            }
            send.type = "image/png"
            val clip = android.content.ClipData.newRawUri("", uris[0])
            for (i in 1 until uris.size) clip.addItem(android.content.ClipData.Item(uris[i]))
            send.clipData = clip
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            runOnUiThread {
                try {
                    startActivity(Intent.createChooser(send, null))
                } catch (e: Exception) {
                    Toast.makeText(this@MainActivity, "Не удалось открыть меню «Поделиться»", Toast.LENGTH_SHORT).show()
                }
            }
            true
        } catch (e: Exception) {
            false
        }

        @JavascriptInterface
        fun updateState(): String = LiteUpdater.state(applicationContext)

        @JavascriptInterface
        fun checkUpdate() = LiteUpdater.check(applicationContext)

        @JavascriptInterface
        fun downloadUpdate() = LiteUpdater.download(applicationContext)

        @JavascriptInterface
        fun installUpdate() = runOnUiThread { LiteUpdater.install(this@MainActivity) }

        @JavascriptInterface
        fun toast(text: String) = runOnUiThread { Toast.makeText(this@MainActivity, text, Toast.LENGTH_SHORT).show() }

        @JavascriptInterface
        fun setTextZoom(percent: Int) = runOnUiThread {
            web.settings.textZoom = baseTextZoom * percent.coerceIn(50, 200) / 100
        }

        @Suppress("DEPRECATION")
        @JavascriptInterface
        fun setBarColor(color: String) = runOnUiThread {
            val c = try { Color.parseColor(color.trim()) } catch (e: Exception) { return@runOnUiThread }
            root.setBackgroundColor(c)
            window.statusBarColor = c
            window.navigationBarColor = c
            val light = Color.red(c) * 0.299 + Color.green(c) * 0.587 + Color.blue(c) * 0.114 > 150
            WindowCompat.getInsetsController(window, root).apply {
                isAppearanceLightStatusBars = light
                isAppearanceLightNavigationBars = light
            }
        }
    }
}
