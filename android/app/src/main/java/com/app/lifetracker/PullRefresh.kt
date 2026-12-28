package com.app.lifetracker
// Версия: 1.0 (28.12) — потянуть страницу вниз, чтобы обновить (вкладки «Интернет» и «Claude»).

import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.os.SystemClock
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.webkit.WebView
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.min

/**
 * Жест «потянуть вниз — обновить» поверх WebView чужой страницы.
 *
 * Многие сайты (и claude.ai) прокручивают не документ, а внутренний блок: `scrollY` самого WebView там всегда 0. Поэтому на каждое
 * касание страницу спрашивают, стоит ли всё под пальцем в самом верху ([probe]). Жест начинается только после ответа «да».
 * Не начинается над чужим iframe и canvas (карты, рисование), над элементами с `touch-action: none`, после долгого нажатия
 * (это выделение текста) и при движении вбок. Моста в страницу нет — только `evaluateJavascript`.
 */
internal class PullRefresh(private val view: WebView, private val allowed: () -> Boolean) {

    private val density = view.resources.displayMetrics.density
    private val slop = ViewConfiguration.get(view.context).scaledTouchSlop.toFloat()
    private val trigger = 64f * density
    private val maxPull = 96f * density

    private var seq = 0
    private var tracking = false
    private var pulling = false
    private var swallow = false        // касание забрано жестом: страница его больше не получает
    private var moved = false
    private var atTop: Boolean? = null // ответ страницы; null — ещё не пришёл
    private var downX = 0f
    private var downY = 0f
    private var startY = 0f
    private var dist = 0f
    private var refreshing = false
    private var refreshAt = 0L

    private val bg = Paint(Paint.ANTI_ALIAS_FLAG)
    private val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeWidth = 2.5f * density
    }
    private val arc = RectF()
    private val head = Path()

    private val timeout = Runnable { stop() }

    /** true — событие забрано жестом. [toPage] отдаёт событие самой странице (нужно для отмены начатого касания). */
    fun onTouch(ev: MotionEvent, toPage: (MotionEvent) -> Unit): Boolean {
        when (ev.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                swallow = false
                pulling = false
                moved = false
                atTop = null
                tracking = !refreshing && allowed() && view.scrollY <= 0 && view.width > 0 && view.height > 0
                val my = ++seq
                downX = ev.x
                downY = ev.y
                if (tracking) probe(ev.x / view.width, ev.y / view.height) { if (my == seq) atTop = it }
            }
            MotionEvent.ACTION_POINTER_DOWN -> {
                tracking = false
                if (pulling) release(false)
            }
            MotionEvent.ACTION_MOVE -> {
                if (pulling) {
                    dist = ((ev.y - startY) * 0.5f).coerceIn(0f, maxPull)
                    view.invalidate()
                    return true
                }
                if (tracking) {
                    val dx = ev.x - downX
                    val dy = ev.y - downY
                    if (!moved && hypot(dx, dy) > slop) {
                        moved = true
                        if (ev.eventTime - ev.downTime >= ViewConfiguration.getLongPressTimeout()) tracking = false
                    }
                    if (dy < -slop || (abs(dx) > slop && abs(dx) > dy) || atTop == false) tracking = false
                    if (tracking && atTop == true && view.scrollY <= 0 && dy > slop * 2 && dy > abs(dx) * 1.5f) {
                        pulling = true
                        swallow = true
                        startY = ev.y
                        dist = 0f
                        val cancel = MotionEvent.obtain(ev)
                        cancel.action = MotionEvent.ACTION_CANCEL
                        toPage(cancel)
                        cancel.recycle()
                        view.parent?.requestDisallowInterceptTouchEvent(true)
                        return true
                    }
                }
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                tracking = false
                if (pulling) release(ev.actionMasked == MotionEvent.ACTION_UP)
            }
        }
        return swallow
    }

    private fun release(mayRefresh: Boolean) {
        pulling = false
        if (mayRefresh && dist >= trigger) {
            refreshing = true
            refreshAt = SystemClock.uptimeMillis()
            dist = trigger
            view.reload()
            view.postDelayed(timeout, 10000L)
        } else {
            dist = 0f
        }
        view.invalidate()
    }

    /** Страница загрузилась: значок убирается (не раньше чем через полсекунды, чтобы не мигнул). */
    fun done() {
        if (!refreshing) return
        view.removeCallbacks(timeout)
        view.postDelayed(timeout, maxOf(0L, 500L - (SystemClock.uptimeMillis() - refreshAt)))
    }

    private fun stop() {
        refreshing = false
        dist = 0f
        view.invalidate()
    }

    private fun probe(fx: Float, fy: Float, done: (Boolean) -> Unit) {
        view.evaluateJavascript("$PROBE_JS($fx,$fy)") { done(it == "1") }
    }

    /** Кружок со стрелкой: выезжает из-за верхнего края, при обновлении крутится. */
    fun draw(canvas: Canvas) {
        if (!refreshing && dist <= 0f) return
        val dark = SiteBackdrop.color(view.context) != -1
        val r = 20f * density
        val cx = view.scrollX + view.width / 2f
        val cy = view.scrollY - r + min(dist, maxPull)
        bg.color = if (dark) 0xFF303134.toInt() else 0xFFFFFFFF.toInt()
        bg.setShadowLayer(4f * density, 0f, 2f * density, 0x47000000)
        canvas.drawCircle(cx, cy, r, bg)
        ring.color = if (dark) 0xFF8AB4F8.toInt() else 0xFF1A73E8.toInt()
        ring.alpha = if (refreshing || dist >= trigger) 255 else 120
        val a = 9f * density
        arc.set(cx - a, cy - a, cx + a, cy + a)
        val start = if (refreshing) (SystemClock.uptimeMillis() % 800L) * 0.45f else dist / trigger * 270f
        val sweep = if (refreshing) 270f else 270f * min(1f, dist / trigger)
        canvas.drawArc(arc, start, sweep, false, ring)
        if (!refreshing) {
            val end = Math.toRadians((start + sweep).toDouble())
            val ex = cx + a * Math.cos(end).toFloat()
            val ey = cy + a * Math.sin(end).toFloat()
            val tx = -Math.sin(end).toFloat()
            val ty = Math.cos(end).toFloat()
            val s = 4f * density
            head.reset()
            head.moveTo(ex - tx * s - ty * s, ey - ty * s + tx * s)
            head.lineTo(ex, ey)
            head.lineTo(ex - tx * s + ty * s, ey - ty * s - tx * s)
            canvas.drawPath(head, ring)
        } else {
            view.postInvalidateOnAnimation()
        }
    }

    private companion object {
        /** 1 — под точкой (доли видимой области) всё прокручено в самый верх и жест странице не нужен. */
        const val PROBE_JS = "(function(fx,fy){try{var v=window.visualViewport;if(v&&v.offsetTop>1)return 0;" +
            "var x=v?v.offsetLeft+fx*v.width:fx*innerWidth,y=v?v.offsetTop+fy*v.height:fy*innerHeight;" +
            "var d=document.scrollingElement;if(d&&d.scrollTop>0)return 0;" +
            "var e=document.elementFromPoint(x,y);" +
            "while(e&&e.shadowRoot){var n=e.shadowRoot.elementFromPoint(x,y);if(!n||n===e)break;e=n;}" +
            "while(e){if(e.tagName==='IFRAME'||e.tagName==='CANVAS')return 0;" +
            "var s=getComputedStyle(e);if(s.touchAction==='none')return 0;" +
            "if(s.flexDirection==='column-reverse'&&e.scrollHeight>e.clientHeight+1){if(e.scrollTop+e.scrollHeight-e.clientHeight>1)return 0;}" +
            "else if(e.scrollTop>0)return 0;" +
            "e=e.parentElement||(e.getRootNode&&e.getRootNode().host)||null;}" +
            "return 1;}catch(err){return 0;}})"
    }
}
