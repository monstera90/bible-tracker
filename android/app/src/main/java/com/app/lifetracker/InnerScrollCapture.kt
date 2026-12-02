package com.app.lifetracker
// Версия: 3.0 (02.12) — длинный скриншот на Redmi/Poco (HyperOS): кнопка «Прокрутка» оставалась неактивной. Что изменено: (1) быстрый путь поиска — сначала проверяются известные прокручиваемые блоки (#taskProjectArea, затем #settingsTabContent) и, если видны и прокручиваются, берутся сразу, без обхода всего DOM (система ждёт ответ на поиск ограниченное время, а обход DOM большой страницы мог не успеть); (2) сторож ответа сокращён с 4 с до 2 с и даёт запасной ответ — границы прошлого успешного поиска, а не «пусто»; (3) журнал стадий (поиск, старт, кадры, конец, время и результат каждой) — виден в панели отладки кнопкой «▶ Длинный скриншот: журнал» и через `LifeTrackerNative.scrollCaptureLog()`: по нему видно, доходит ли система до приложения вообще. Откат: InnerScrollCapture.kt 2.1.
// Версия: 2.1 (01.12) — на время длинного скриншота прячутся ВСЕ плавающие кнопки поверх прокручиваемого блока, а не только перечисленные по классам: нижний ряд (полный экран, Ж/К/Ч/З, размер шрифта и значков, скрепка, «+», домик) раньше оставался на экране и повторялся в каждом куске склейки. Прячутся элементы position:fixed/absolute размером не больше 220 px, лежащие поверх блока и не входящие в него; список классов прежней версии сохранён. Остатки скрытия от оборванного снимка возвращаются при следующем поиске. Сторож: если страница не ответила на запрос за 4 с, снимок отвечает системе «пусто» вместо зависания. Откат: InnerScrollCapture.kt 2.0.
// Версия: 2.0 (29.11) — длинный скриншот работал только на вкладках с прокруткой в #settingsTabContent: список задач проекта (#taskProjectArea), ленты и прочие внутренние блоки системе были не видны. Теперь прокручиваемый блок ищется на странице сам: берётся самый большой видимый и не закрытый другим окном, а если внутри него есть вложенная лента сопоставимой площади — она. Выбранный блок запоминается на время снимка (все кадры берутся с одного и того же элемента), плавающие кнопки на это время прячутся, чтобы не повторяться в каждом куске склейки. Прежняя версия 1.0 (17.11): главный WebView стал целью системной прокрутки снимка. — длинный скриншот («Прокрутка» в системной плашке снимка экрана): главный WebView стал целью системной прокрутки снимка. Страница приложения — окно на всю высоту (position:fixed), а прокручивается внутренний блок #settingsTabContent, поэтому у самого WebView нечего прокручивать и система считала его непрокручиваемым (кнопка «Прокрутка» была неактивна). Теперь WebView сам сообщает системе область этого блока, двигает его через JS и отдаёт кадры. Android 12+ (API 31); на старых — ничего не делает. Откат: удалить файл и строку InnerScrollCapture.install в MainActivity.

import android.graphics.Rect
import android.os.Build
import android.os.CancellationSignal
import android.util.Log
import android.view.ScrollCaptureCallback
import android.view.ScrollCaptureSession
import android.view.View
import android.webkit.WebView
import androidx.annotation.RequiresApi
import java.util.function.Consumer

/**
 * Подключает к главному WebView обработчик «прокрутки снимка экрана». Прокручиваемая область — внутренний блок страницы
 * (#settingsTabContent; если он не прокручивается — сам документ), её границы и положение берутся из страницы через evaluateJavascript.
 * Страница возвращается в исходное положение, когда снимок закончен.
 */
object InnerScrollCapture {
    private const val TAG = "ScrollCapture"
    private const val TIMEOUT = "\u0000timeout"
    /** Сколько ждать ответ страницы, мс: система сама ограничивает ожидание, дольше нет смысла. */
    private const val JS_WAIT_MS = 2000L
    private const val LOG_LINES = 120

    private val ring = java.util.ArrayDeque<String>()
    @Volatile private var logFile: java.io.File? = null
    /** Границы последнего успешного поиска (px WebView): запасной ответ, если страница не успела ответить. */
    @Volatile private var lastBounds: Rect? = null

    fun log(msg: String) {
        Log.i(TAG, msg)
        try {
            synchronized(ring) {
                ring.addLast(java.text.SimpleDateFormat("HH:mm:ss.SSS", java.util.Locale.US).format(java.util.Date()) + " " + msg)
                while (ring.size > LOG_LINES) ring.removeFirst()
                logFile?.writeText(ring.joinToString("\n"))
            }
        } catch (e: Throwable) { }
    }

    /** Текст журнала: из памяти, а если после перезапуска пусто — из файла. Пусто — система ни разу не обращалась к приложению. */
    fun logText(): String = try {
        val mem = synchronized(ring) { ring.joinToString("\n") }
        if (mem.isNotEmpty()) mem else (logFile?.takeIf { it.exists() }?.readText() ?: "")
    } catch (e: Throwable) { "" }

    fun install(web: WebView) {
        if (Build.VERSION.SDK_INT < 31) {
            Log.i(TAG, "install: API " + Build.VERSION.SDK_INT + " < 31, не подключено")
            return
        }
        try {
            logFile = java.io.File(web.context.applicationContext.filesDir, "scrollcapture.log")
            log("install: API " + Build.VERSION.SDK_INT + ", " + Build.MANUFACTURER + " " + Build.MODEL)
            web.setScrollCaptureHint(View.SCROLL_CAPTURE_HINT_INCLUDE)
            web.setScrollCaptureCallback(Callback(web))
        } catch (e: Throwable) {
            Log.e(TAG, "install: " + e)
        }
    }

    /**
     * Находит прокручиваемый элемент страницы и запоминает его в window.__ltSc на время снимка.
     * Кандидат: overflow-y auto/scroll/overlay, scrollHeight больше clientHeight, виден на экране, не закрыт другим окном
     * (проверка по точкам elementFromPoint). Берётся самый большой по видимой площади; если внутри него есть кандидат
     * площадью не меньше половины — берётся самый вложенный такой. Нет кандидатов — документ, если он прокручивается; иначе пусто.
     */
    private const val FIND =
        "var e=window.__ltSc;" +
        "if(e&&(!e.isConnected||(e!==document.scrollingElement&&!e.getClientRects().length)))e=null;" +
        "if(!e){var fq=['taskProjectArea','settingsTabContent'];" +
        "for(var f=0;f<fq.length&&!e;f++){var o=document.getElementById(fq[f]);" +
        "if(!o||o.scrollHeight<=o.clientHeight+2||!o.getClientRects().length)continue;" +
        "var cq=getComputedStyle(o);if(cq.visibility==='hidden'||cq.display==='none')continue;" +
        "var rq=o.getBoundingClientRect(),vx=Math.max(rq.left,0)+(Math.min(rq.right,innerWidth)-Math.max(rq.left,0))/2,vy=Math.max(rq.top,0)+(Math.min(rq.bottom,innerHeight)-Math.max(rq.top,0))/2;" +
        "var tq=document.elementFromPoint(vx,vy);if(tq&&(tq===o||o.contains(tq)))e=o;}}" +
        "if(!e){" +
        "var W=innerWidth,H=innerHeight,best=null,all=[];" +
        "var els=document.body?document.body.getElementsByTagName('*'):[];" +
        "for(var i=0;i<els.length;i++){var n=els[i];" +
        "if(n.scrollHeight<=n.clientHeight+2||n.clientHeight<40)continue;" +
        "var cs=getComputedStyle(n);if(!/(auto|scroll|overlay)/.test(cs.overflowY)||cs.visibility==='hidden'||cs.display==='none')continue;" +
        "var r=n.getBoundingClientRect();" +
        "var vw=Math.min(r.right,W)-Math.max(r.left,0),vh=Math.min(r.bottom,H)-Math.max(r.top,0);" +
        "if(vw<40||vh<40)continue;" +
        "var pts=[[.5,.5],[.5,.2],[.5,.8]],hit=false;" +
        "for(var k=0;k<pts.length&&!hit;k++){var px=Math.max(r.left,0)+vw*pts[k][0],py=Math.max(r.top,0)+vh*pts[k][1];" +
        "var t=document.elementFromPoint(px,py);if(t&&(t===n||n.contains(t)))hit=true;}" +
        "if(!hit)continue;" +
        "all.push({n:n,a:vw*vh});}" +
        "for(var j=0;j<all.length;j++){if(!best||all[j].a>best.a)best=all[j];}" +
        "if(best){var cur=best;for(var j2=0;j2<all.length;j2++){var c=all[j2];" +
        "if(c.n!==cur.n&&cur.n.contains(c.n)&&c.a>=best.a*0.5&&(cur===best||cur.n.contains(c.n)))cur=c;}" +
        "e=cur.n;}" +
        "if(!e){var fb=['taskProjectArea','settingsTabContent'];for(var u=0;u<fb.length&&!e;u++){var o=document.getElementById(fb[u]);if(o&&o.scrollHeight>o.clientHeight+2&&o.getClientRects().length)e=o;}}" +
        "if(!e){var d=document.scrollingElement;if(d&&d.scrollHeight>d.clientHeight+2)e=d;}" +
        "window.__ltSc=e||null;}" +
        "if(!e)return '';"

    /** Классы плавающих кнопок, которые прячутся всегда (как в версии 2.0), даже если они не подошли под общий признак ниже. */
    private const val LEGACY_FABS =
        ".mdeditor-fab-row,.task-add-fab,.task-tag-wrap,.task-info-wrap,.settings-fab,.task-project-fab-link,.task-project-fab-home"

    /**
     * Прячет плавающие кнопки поверх блока на время снимка (visibility не меняет вёрстку) и запоминает их в window.__ltScH.
     * Кроме классов из [LEGACY_FABS] прячутся элементы position:fixed/absolute размером от 8 до 220 px, пересекающиеся с блоком e и не лежащие
     * в нём (и не содержащие его). Для прокрутки самого документа условие «не лежат в блоке» не проверяется. Выполняется после FIND (e уже есть).
     */
    private const val HIDE_FABS =
        "if(!window.__ltScH){var H=[],dm=(e===document.scrollingElement)," +
        "R=dm?{left:0,top:0,right:innerWidth,bottom:innerHeight}:e.getBoundingClientRect()," +
        "els=document.body.getElementsByTagName('*');" +
        "for(var i=0;i<els.length;i++){var n=els[i];" +
        "if(n===e||(!dm&&(e.contains(n)||n.contains(e))))continue;" +
        "var cs=getComputedStyle(n);if(cs.visibility==='hidden'||cs.display==='none')continue;" +
        "var lg=n.matches('" + LEGACY_FABS + "');" +
        "if(!lg){if(cs.position!=='fixed'&&cs.position!=='absolute')continue;" +
        "var b=n.getBoundingClientRect();" +
        "if(b.width<8||b.height<8||b.width>220||b.height>220)continue;" +
        "if(b.right<=R.left||b.left>=R.right||b.bottom<=R.top||b.top>=R.bottom)continue;}" +
        "H.push({n:n,v:n.style.visibility});n.style.visibility='hidden';}" +
        "window.__ltScH=H;}"
    /** Возвращает спрятанное (то же самое выражение работает и как «убрать остатки» перед новым поиском). */
    private const val SHOW_FABS =
        "var H1=window.__ltScH;if(H1){for(var q=0;q<H1.length;q++)H1[q].n.style.visibility=H1[q].v;window.__ltScH=null;}"

    @RequiresApi(31)
    private class Callback(private val web: WebView) : ScrollCaptureCallback {
        /** Область прокрутки в координатах WebView (px). */
        private var bounds = Rect()
        /** Положение прокрутки блока в начале снимка (css px): все запросы системы отсчитываются от него. */
        private var startTop = 0.0

        private fun density(): Float = web.resources.displayMetrics.density

        /**
         * Выполняет код на странице. [fresh] — забыть прежний выбранный блок и искать заново (начало поиска);
         * [find] = false — выполнить код как есть, без поиска блока (завершение снимка: кнопки должны вернуться, даже если блок пропал).
         */
        private fun js(code: String, fresh: Boolean = false, find: Boolean = true, done: (String) -> Unit) {
            // ответ приходит один раз: либо от страницы, либо от сторожа (страница занята и молчит — система не должна ждать вечно);
            // сторож отвечает TIMEOUT, чтобы вызывающий мог дать запасной ответ вместо «пусто»
            val answered = java.util.concurrent.atomic.AtomicBoolean(false)
            val once: (String) -> Unit = { s -> if (answered.compareAndSet(false, true)) done(s) }
            try {
                val head = (if (fresh) SHOW_FABS + "window.__ltSc=null;" else "") + (if (find) FIND else "")
                web.postDelayed({ once(TIMEOUT) }, JS_WAIT_MS)
                web.evaluateJavascript("(function(){" + head + code + "})()") { raw ->
                    val s = if (raw == null || raw == "null") "" else raw.trim().removeSurrounding("\"")
                    once(s)
                }
            } catch (e: Throwable) {
                log("js: исключение " + e)
                once("")
            }
        }

        override fun onScrollCaptureSearch(signal: CancellationSignal, onReady: Consumer<Rect>) {
            val t0 = android.os.SystemClock.uptimeMillis()
            log("search: запрос системы, WebView " + web.width + "x" + web.height + ", shown=" + web.isShown)
            js(
                fresh = true,
                code = "var r=(e===document.scrollingElement)?{left:0,top:0,right:innerWidth,bottom:innerHeight}:e.getBoundingClientRect();" +
                    "return [r.left,r.top,r.right,r.bottom].join(',');"
            ) { s ->
                val d = density()
                val p = if (s == TIMEOUT) emptyList() else s.split(',').mapNotNull { it.toDoubleOrNull() }
                val ms = android.os.SystemClock.uptimeMillis() - t0
                if (s == TIMEOUT) {
                    val lb = lastBounds
                    log("search: страница не ответила за " + ms + " мс; запасной ответ=" + lb)
                    bounds = Rect(lb ?: Rect())
                    onReady.accept(Rect(bounds))
                } else if (p.size != 4 || web.width <= 0 || web.height <= 0) {
                    log("search: прокручиваемого блока нет (ответ «" + s + "»), " + ms + " мс")
                    onReady.accept(Rect()) // прокручивать нечего
                } else {
                    val r = Rect((p[0] * d).toInt(), (p[1] * d).toInt(), (p[2] * d).toInt(), (p[3] * d).toInt())
                    if (!r.intersect(0, 0, web.width, web.height) || r.width() < 8 || r.height() < 8) r.setEmpty()
                    bounds = Rect(r)
                    if (!r.isEmpty) lastBounds = Rect(r)
                    log("search: блок " + r + ", " + ms + " мс")
                    onReady.accept(r)
                }
            }
        }

        override fun onScrollCaptureStart(session: ScrollCaptureSession, signal: CancellationSignal, onReady: Runnable) {
            val t0 = android.os.SystemClock.uptimeMillis()
            log("start: буфер " + session.scrollBounds + ", в окне " + session.positionInWindow)
            js(HIDE_FABS + "return String(e.scrollTop);") { s ->
                startTop = s.toDoubleOrNull() ?: 0.0
                log("start: scrollTop=" + startTop + " («" + s.take(20) + "»), " + (android.os.SystemClock.uptimeMillis() - t0) + " мс")
                onReady.run()
            }
        }

        override fun onScrollCaptureImageRequest(session: ScrollCaptureSession, signal: CancellationSignal, captureArea: Rect, onComplete: Consumer<Rect>) {
            val d = density()
            val want = startTop + captureArea.top / d // верх запрошенной области — к верху блока (браузер сам обрежет по краям)
            js("e.scrollTop=" + want + ";return String(e.scrollTop);") { s ->
                val actual = s.toDoubleOrNull()
                log("image: запрос " + captureArea + ", прокрутка до " + want + " → " + s.take(20))
                if (actual == null || signal.isCanceled) {
                    onComplete.accept(Rect())
                } else {
                    // сдвиг блока относительно начала снимка (px): в окне сейчас область [delta, delta + высота блока] в координатах запроса
                    val delta = Math.round((actual - startTop) * d).toInt()
                    val avail = Rect(captureArea)
                    if (!avail.intersect(0, delta, bounds.width(), delta + bounds.height())) {
                        onComplete.accept(Rect()) // край страницы: больше ничего нет
                    } else {
                        // даём странице дорисовать кадр после прокрутки
                        web.postDelayed({ draw(session, avail, delta, onComplete) }, 150L)
                    }
                }
            }
        }

        private fun draw(session: ScrollCaptureSession, avail: Rect, delta: Int, onComplete: Consumer<Rect>) {
            var ok = false
            try {
                val canvas = session.surface.lockHardwareCanvas()
                try {
                    canvas.clipRect(0, 0, avail.width(), avail.height())
                    // левый верхний угол буфера — левый верхний угол доступной области; в координатах WebView она лежит в (x, y)
                    canvas.translate(-(bounds.left + avail.left).toFloat(), -(bounds.top + avail.top - delta).toFloat())
                    web.draw(canvas)
                    ok = true
                } finally {
                    session.surface.unlockCanvasAndPost(canvas)
                }
            } catch (e: Throwable) {
                log("draw: ошибка " + e)
            }
            log("draw: " + avail + " ok=" + ok)
            onComplete.accept(if (ok) avail else Rect())
        }

        override fun onScrollCaptureEnd(onReady: Runnable) {
            log("end")
            js("var e=window.__ltSc;if(e)e.scrollTop=" + startTop + ";" + SHOW_FABS + "window.__ltSc=null;return '';", find = false) { onReady.run() }
        }
    }
}
