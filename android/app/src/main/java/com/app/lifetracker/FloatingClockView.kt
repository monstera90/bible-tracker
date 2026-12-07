package com.app.lifetracker
// Версия: 2.0 (07.12)
// Версия: 1.2 (03.12) — стиль «Остров»: сторона слияния с капсулой острова (`setMerge`, плавно за 160 мс): обращённый к острову край капсулы становится прямым ([IslandMerge]). Откат: FloatingClockView.kt 1.1.
// Версия: 1.2 (07.12) — на планшете опорная высота часов (100 %) не больше строки состояния за вычетом полей по 2 dp, часы по её середине (islandMetrics). Откат: FloatingClockView.kt 1.1.
// Версия: 1.1 (02.12) — 11-й стиль «Остров»: чёрная пилюля с белыми цифрами, высота и отступ сверху — как у плавающего острова ([InAppIsland]); размеры острова считает [islandMetrics]. Откат: FloatingClockView.kt 1.0.
// Версия: 1.0 (01.12) — 10 стилей плавающих часов: Классика, Неон, LCD, Терминал, Стикер, Флип-табло, Кольцо секунд, Пиксель, Тонкая линия, Циферблат. Одна и та же отрисовка — и в окне поверх приложений, и в превью на странице настроек.

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Point
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.view.View
import java.util.Calendar
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sin

/**
 * Плашка с часами «ЧЧ:ММ:СС», нарисованная вручную (Canvas). Стиль выбирается [setStyle]; размер окна для стиля даёт
 * [desiredSize] от базовой высоты плашки (высота строки состояния). Ширина каждого стиля зафиксирована по самому
 * широкому времени («88:88:88»), а цифры рисуются по ячейкам одной ширины, поэтому плашка не «дышит» при смене цифр.
 * Стили «Классика», «Тонкая линия» и «Циферблат» подстраиваются под тёмную/светлую тему системы, остальные имеют свою палитру.
 */
class FloatingClockView(ctx: Context) : View(ctx) {

    companion object {
        const val COUNT = 11
        /** Номер стиля «Остров»: его высота и положение сверху берутся у плавающего острова, а не от строки состояния. */
        const val STYLE_ISLAND = 10
        val NAMES = arrayOf(
            "Классика", "Неон", "Жидкие кристаллы", "Терминал", "Стикер",
            "Флип-табло", "Кольцо секунд", "Пиксели 8-bit", "Тонкая линия", "Циферблат", "Остров"
        )

        /**
         * Размеры свёрнутой капсулы плавающего острова ([InAppIsland.layoutFor]): высота = 0,0878 · опорная ширина,
         * отступ сверху = max(2 dp, 0,0077 · опорная ширина). Опорную ширину отдаёт сам остров ([InAppIsland.designWidthPx]) —
         * та же, по которой нарисована капсула (на планшете без выреза она ограничена 440 dp), поэтому часы совпадают с островом
         * на любом экране. Возвращает (высота, отступ сверху) в пикселях. Окно часов ставится на этот отступ сверху экрана
         * (то же начало координат, что у окна острова), поэтому высоты и места совпадают.
         */
        fun islandMetrics(ctx: Context): Point {
            val dm = ctx.resources.displayMetrics
            val base = InAppIsland.designWidthPx(ctx)
            val h = (base * 0.0878f).roundToInt().coerceAtLeast(1)
            val top = max((2f * dm.density).roundToInt(), (base * 0.0077f).roundToInt())
            // планшет: капсула острова (до 440 dp шириной) выше строки состояния, и часы вылезали за неё вниз. Опорную высоту
            // (100 % бегунка) ограничиваем строкой состояния с полем по 2 dp сверху и снизу и ставим по её середине
            val large = try {
                ctx.resources.configuration.smallestScreenWidthDp >= 600
            } catch (e: Exception) {
                false
            }
            val sb = statusBarHeightPx(ctx)
            if (large && sb > 0) {
                val pad = (2f * dm.density).roundToInt()
                val fit = (sb - 2 * pad).coerceAtLeast(1)
                if (h > fit) return Point(fit, pad)
            }
            return Point(h, top)
        }

        /** Высота строки состояния, px (0 — не удалось узнать). */
        private fun statusBarHeightPx(ctx: Context): Int = try {
            val r = ctx.resources
            val id = r.getIdentifier("status_bar_height", "dimen", "android")
            if (id > 0) r.getDimensionPixelSize(id) else 0
        } catch (e: Exception) {
            0
        }

        /** Наименьший размер плавающих часов, %: высота окна равна высоте плавающего острова. Он же размер по умолчанию. */
        const val SIZE_MIN = 100
        /** Верхняя граница бегунка, %; на узком экране он ещё урезается так, чтобы плашка помещалась по ширине ([maxPercent]). */
        const val SIZE_CAP = 500

        /** Мост зовёт из своего потока, а View создаются на главном: считаем там и ждём результат (как превью стилей). */
        private fun <T> onMain(default: T, block: () -> T): T {
            if (android.os.Looper.myLooper() == android.os.Looper.getMainLooper()) return block()
            var out = default
            val latch = java.util.concurrent.CountDownLatch(1)
            android.os.Handler(android.os.Looper.getMainLooper()).post {
                try {
                    out = block()
                } catch (e: Exception) {
                    // остаётся значение по умолчанию
                }
                latch.countDown()
            }
            latch.await(3, java.util.concurrent.TimeUnit.SECONDS)
            return out
        }

        /** Во сколько раз окно стиля выше базовой высоты ([desiredSize]). */
        private fun heightFactor(s: Int): Float = when (s) {
            4 -> 1.12f
            5 -> 1.18f
            9 -> 1.08f
            else -> 1f
        }

        /** Самая широкая плашка, которая ещё помещается на экране: ширина экрана без полей по 4 dp. */
        private fun fitWidth(ctx: Context, narrowest: Boolean): Int {
            val dm = ctx.resources.displayMetrics
            val w = if (narrowest) minOf(dm.widthPixels, dm.heightPixels) else dm.widthPixels
            return (w - (8f * dm.density).roundToInt()).coerceAtLeast(1)
        }

        /**
         * Базовая высота плашки ([desiredSize]) для размера [percent] %: 100 % — окно стиля ровно высотой с остров, дальше
         * пропорционально. Если плашка не помещается по ширине экрана, высота урезается. [narrowest] — считать по узкой стороне
         * экрана (для бегунка: выбор должен помещаться в портрете).
         */
        fun baseHeightFor(ctx: Context, style: Int, percent: Int, narrowest: Boolean = false): Int {
            val st = clampStyle(style)
            val p = percent.coerceIn(SIZE_MIN, SIZE_CAP)
            val want = islandMetrics(ctx).x * p / 100f / heightFactor(st)
            val first = want.roundToInt().coerceAtLeast(1)
            return onMain(first) {
                var base = first
                val v = FloatingClockView(ctx)
                v.setStyle(st, false)
                val maxW = fitWidth(ctx, narrowest)
                var i = 0
                while (v.desiredSize(base).x > maxW && base > 1 && i < 40) {
                    val w = v.desiredSize(base).x.toFloat()
                    base = minOf(base - 1, (base * maxW / w).toInt()).coerceAtLeast(1)
                    i++
                }
                base
            }
        }

        /** Наибольший размер бегунка для стиля [style], %: плашка вплотную по ширине экрана, но не больше [SIZE_CAP]. */
        fun maxPercent(ctx: Context, style: Int): Int {
            val st = clampStyle(style)
            val islandH = islandMetrics(ctx).x.toFloat()
            return onMain(SIZE_MIN) {
                val v = FloatingClockView(ctx)
                v.setStyle(st, false)
                val sz = v.desiredSize(200)
                val maxH = fitWidth(ctx, true).toFloat() * sz.y / sz.x.coerceAtLeast(1)
                (maxH / islandH * 100f).toInt().coerceIn(SIZE_MIN, SIZE_CAP)
            }
        }

        fun clampStyle(s: Int): Int = if (s in 0 until COUNT) s else 0

        /** Рисует плашку стиля [style] в картинку (превью на странице настроек). [baseH] — базовая высота плашки в пикселях. */
        fun renderBitmap(ctx: Context, style: Int, night: Boolean, baseH: Int, nowMs: Long, is24: Boolean): Bitmap {
            val v = FloatingClockView(ctx)
            v.setStyle(style, night)
            v.setTime(nowMs, is24)
            val sz = v.desiredSize(baseH)
            val bmp = Bitmap.createBitmap(max(1, sz.x), max(1, sz.y), Bitmap.Config.ARGB_8888)
            v.layout(0, 0, sz.x, sz.y)
            v.draw(Canvas(bmp))
            return bmp
        }
    }

    private val d = resources.displayMetrics.density
    private var style = 0
    private var night = false
    private var is24 = true
    private var hour = 0
    private var minute = 0
    private var second = 0
    private var hStr = "00"
    private var mStr = "00"
    private var sStr = "00"

    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val line = Paint(Paint.ANTI_ALIAS_FLAG)
    private val txt = Paint(Paint.ANTI_ALIAS_FLAG)
    private val rect = RectF()

    // слияние с островом: сторона (-1 левый край прямой, +1 правый, 0 нет) и доля выпрямления 0..1 (плавно)
    private var mergeSide = 0
    private var mergeFrom = 0f
    private var mergeF = 0f
    private var mergeAnim: android.animation.ValueAnimator? = null

    /** Слияние с капсулой острова: [side] — какой край стал прямым (см. [IslandMerge]). Меняется плавно. */
    fun setMerge(side: Int) {
        val target = if (side == 0) 0f else 1f
        if (side != 0) mergeSide = side // при расхождении сторона помнится, пока край выпрямляется обратно
        mergeAnim?.cancel()
        mergeFrom = mergeF
        if (mergeFrom == target) { if (target == 0f) mergeSide = 0; invalidate(); return }
        val a = android.animation.ValueAnimator.ofFloat(mergeFrom, target)
        a.duration = 160L
        a.addUpdateListener {
            mergeF = it.animatedValue as Float
            invalidate()
        }
        a.addListener(object : android.animation.AnimatorListenerAdapter() {
            override fun onAnimationEnd(an: android.animation.Animator) { if (mergeF == 0f) mergeSide = 0 }
        })
        mergeAnim = a
        a.start()
    }

    override fun onDetachedFromWindow() {
        mergeAnim?.cancel()
        super.onDetachedFromWindow()
    }

    fun setStyle(s: Int, isNight: Boolean) {
        style = clampStyle(s)
        night = isNight
        // свечение неона (BlurMaskFilter, теневой слой текста) надёжно рисуется только программным слоем
        setLayerType(if (style == 1) LAYER_TYPE_SOFTWARE else LAYER_TYPE_NONE, null)
        invalidate()
    }

    fun setTime(ms: Long, use24: Boolean) {
        val c = Calendar.getInstance()
        c.timeInMillis = ms
        is24 = use24
        minute = c.get(Calendar.MINUTE)
        second = c.get(Calendar.SECOND)
        hour = c.get(Calendar.HOUR_OF_DAY)
        val h12 = c.get(Calendar.HOUR).let { if (it == 0) 12 else it }
        hStr = if (use24) pad2(hour) else h12.toString()
        mStr = pad2(minute)
        sStr = pad2(second)
        invalidate()
    }

    private fun pad2(n: Int) = if (n < 10) "0$n" else n.toString()

    // ---------- размеры ----------

    /** Размер окна под стиль: высота — от базовой высоты плашки, ширина — по самому широкому времени. */
    fun desiredSize(baseH: Int): Point {
        val h = heightFor(style, baseH)
        return Point(widthFor(style, h), h)
    }

    private fun heightFor(s: Int, base: Int): Int = (base * heightFactor(s)).roundToInt()

    /** Ширина ячейки цифры: самая широкая цифра шрифта. */
    private fun digitW(p: Paint): Float {
        var m = 0f
        for (ch in "0123456789") m = max(m, p.measureText(ch.toString()))
        return m
    }

    /** Ширина «ЧЧ:ММ:СС» по ячейкам: 6 цифр и 2 двоеточия. */
    private fun cellsWidth(p: Paint, colon: Float = p.measureText(":")): Float = digitW(p) * 6f + colon * 2f

    private fun widthFor(s: Int, h: Int): Int {
        val hf = h.toFloat()
        return when (s) {
            0 -> { setupText(Typeface.DEFAULT_BOLD, hf * 0.56f, true); (cellsWidth(txt) + hf * 0.84f).roundToInt() }
            1 -> { setupText(Typeface.create("sans-serif-medium", Typeface.NORMAL), hf * 0.54f, true); (cellsWidth(txt) + hf * 0.9f + 8f * d).roundToInt() }
            2 -> lcdWidth(hf).roundToInt()
            3 -> { setupText(Typeface.MONOSPACE, hf * 0.5f, false); (txt.measureText("$ 88:88:88_") + hf * 0.7f).roundToInt() }
            4 -> { setupText(Typeface.create("cursive", Typeface.ITALIC), hf * 0.6f, false); (cellsWidth(txt) + hf * 0.9f + 8f * d).roundToInt() }
            5 -> flipWidth(hf).roundToInt()
            6 -> {
                setupText(Typeface.DEFAULT_BOLD, hf * 0.5f, true)
                val ring = hf * 0.78f
                (digitW(txt) * 4f + txt.measureText(":") + hf * 0.42f + hf * 0.2f + ring + hf * 0.3f).roundToInt()
            }
            7 -> { setupText(Typeface.MONOSPACE, hf * 0.5f, false); (txt.measureText("88:88:88") + hf * 0.9f + 4f * d).roundToInt() }
            8 -> {
                setupText(Typeface.create("sans-serif-thin", Typeface.NORMAL), hf * 0.6f, true)
                val big = digitW(txt) * 4f + txt.measureText(":")
                setupText(Typeface.create("sans-serif-light", Typeface.NORMAL), hf * 0.4f, true)
                (big + txt.measureText(":") + digitW(txt) * 2f + hf * 0.8f).roundToInt()
            }
            9 -> {
                setupText(Typeface.DEFAULT_BOLD, hf * 0.48f, true)
                (hf * 0.28f + hf * 0.78f + hf * 0.22f + cellsWidth(txt) + hf * 0.4f).roundToInt()
            }
            else -> { setupText(Typeface.DEFAULT_BOLD, hf * 0.5f, true); (cellsWidth(txt) + hf * 0.9f).roundToInt() } // «Остров»
        }
    }

    private fun setupText(tf: Typeface, size: Float, tnum: Boolean) {
        txt.reset()
        txt.isAntiAlias = true
        txt.typeface = tf
        txt.textSize = size
        txt.textAlign = Paint.Align.LEFT
        txt.fontFeatureSettings = if (tnum) "tnum" else null
    }

    // ---------- рисование ----------

    override fun onDraw(canvas: Canvas) {
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return
        when (style) {
            0 -> drawClassic(canvas, w, h)
            1 -> drawNeon(canvas, w, h)
            2 -> drawLcd(canvas, w, h)
            3 -> drawTerminal(canvas, w, h)
            4 -> drawSticker(canvas, w, h)
            5 -> drawFlip(canvas, w, h)
            6 -> drawRing(canvas, w, h)
            7 -> drawPixel(canvas, w, h)
            8 -> drawThin(canvas, w, h)
            9 -> drawDial(canvas, w, h)
            else -> drawIsland(canvas, w, h)
        }
    }

    private fun timeText(): String = "$hStr:$mStr:$sStr"

    private fun baselineFor(cy: Float, p: Paint): Float = cy - (p.ascent() + p.descent()) / 2f

    /**
     * Рисует [s] по ячейкам: каждая цифра по центру ячейки шириной [cell], двоеточие — по центру ячейки [colon].
     * Строка короче «88:88:88» (12-часовой формат) выравнивается вправо внутри [totalW].
     */
    private fun drawCells(c: Canvas, s: String, p: Paint, left: Float, cy: Float, cell: Float, colon: Float, totalW: Float) {
        var width = 0f
        for (ch in s) width += if (ch == ':') colon else cell
        var x = left + (totalW - width)
        val by = baselineFor(cy, p)
        for (ch in s) {
            val cw = if (ch == ':') colon else cell
            val str = ch.toString()
            c.drawText(str, x + (cw - p.measureText(str)) / 2f, by, p)
            x += cw
        }
    }

    private fun roundRect(c: Canvas, l: Float, t: Float, r: Float, b: Float, rad: Float, p: Paint) {
        rect.set(l, t, r, b)
        c.drawRoundRect(rect, rad, rad, p)
    }

    // 0. Классика: чёрная/белая таблетка по теме системы, жирные цифры
    private fun drawClassic(c: Canvas, w: Float, h: Float) {
        val bg = if (night) Color.BLACK else Color.WHITE
        val fg = if (night) Color.WHITE else Color.rgb(17, 17, 17)
        val stroke = if (night) Color.argb(96, 255, 255, 255) else Color.argb(72, 0, 0, 0)
        val sw = max(1f, d)
        fill.reset(); fill.isAntiAlias = true; fill.style = Paint.Style.FILL; fill.color = bg
        roundRect(c, 0f, 0f, w, h, h / 2f, fill)
        line.reset(); line.isAntiAlias = true; line.style = Paint.Style.STROKE; line.strokeWidth = sw; line.color = stroke
        roundRect(c, sw / 2f, sw / 2f, w - sw / 2f, h - sw / 2f, (h - sw) / 2f, line)
        setupText(Typeface.DEFAULT_BOLD, h * 0.56f, true)
        txt.color = fg
        val pad = h * 0.42f
        drawCells(c, timeText(), txt, pad, h / 2f, digitW(txt), txt.measureText(":"), w - 2f * pad)
    }

    // 1. Неон: тёмно-синий фон, голубые цифры и розовая рамка со свечением
    private fun drawNeon(c: Canvas, w: Float, h: Float) {
        val m = 3.5f * d
        fill.reset(); fill.isAntiAlias = true; fill.style = Paint.Style.FILL; fill.color = Color.rgb(10, 6, 32)
        roundRect(c, m, m, w - m, h - m, (h - 2 * m) * 0.34f, fill)
        line.reset(); line.isAntiAlias = true; line.style = Paint.Style.STROKE
        line.strokeWidth = 1.6f * d
        line.color = Color.rgb(255, 40, 200)
        line.maskFilter = BlurMaskFilter(3.2f * d, BlurMaskFilter.Blur.NORMAL)
        roundRect(c, m, m, w - m, h - m, (h - 2 * m) * 0.34f, line)
        line.maskFilter = null
        line.strokeWidth = 1f * d
        line.color = Color.rgb(255, 150, 235)
        roundRect(c, m, m, w - m, h - m, (h - 2 * m) * 0.34f, line)
        setupText(Typeface.create("sans-serif-medium", Typeface.NORMAL), h * 0.54f, true)
        txt.color = Color.rgb(120, 255, 245)
        txt.setShadowLayer(5f * d, 0f, 0f, Color.rgb(0, 240, 255))
        val pad = m + h * 0.3f
        drawCells(c, timeText(), txt, pad, h / 2f, digitW(txt), txt.measureText(":"), w - 2f * pad)
    }

    // 2. Жидкие кристаллы: серо-зелёный экран и семисегментные цифры с бледными «погашенными» сегментами
    private val segMasks = intArrayOf(0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F) // биты: a b c d e f g

    private fun lcdDims(h: Float): FloatArray {
        val dh = h * 0.6f
        val dw = dh * 0.56f
        val t = dw * 0.19f
        val gap = dw * 0.26f
        val colon = t * 1.4f + gap * 1.2f
        return floatArrayOf(dw, dh, t, gap, colon)
    }

    private fun lcdWidth(h: Float): Float {
        val a = lcdDims(h)
        val pad = h * 0.34f
        return pad * 2f + a[0] * 6f + a[3] * 4f + a[4] * 2f + a[3]
    }

    private fun drawSegDigit(c: Canvas, x: Float, y: Float, dw: Float, dh: Float, t: Float, digit: Int, lit: Int, ghost: Int, blank: Boolean) {
        val mask = if (digit in 0..9) segMasks[digit] else 0
        val r = t / 2f
        val e = t * 0.55f
        val midY = y + dh / 2f
        val segs = arrayOf(
            RectF(x + e, y, x + dw - e, y + t),                         // a
            RectF(x + dw - t, y + e, x + dw, midY - e * 0.4f),          // b
            RectF(x + dw - t, midY + e * 0.4f, x + dw, y + dh - e),     // c
            RectF(x + e, y + dh - t, x + dw - e, y + dh),               // d
            RectF(x, midY + e * 0.4f, x + t, y + dh - e),               // e
            RectF(x, y + e, x + t, midY - e * 0.4f),                    // f
            RectF(x + e, midY - t / 2f, x + dw - e, midY + t / 2f)      // g
        )
        for (i in 0 until 7) {
            fill.color = if (!blank && ((mask shr i) and 1) == 1) lit else ghost
            c.drawRoundRect(segs[i], r, r, fill)
        }
    }

    private fun drawLcd(c: Canvas, w: Float, h: Float) {
        fill.reset(); fill.isAntiAlias = true; fill.style = Paint.Style.FILL
        val ink = Color.rgb(32, 44, 28)
        val ghost = Color.argb(30, 32, 44, 28)
        fill.color = Color.rgb(172, 188, 146)
        roundRect(c, 0f, 0f, w, h, 4f * d, fill)
        line.reset(); line.isAntiAlias = true; line.style = Paint.Style.STROKE; line.strokeWidth = 2f * d; line.color = Color.rgb(70, 82, 58)
        roundRect(c, d, d, w - d, h - d, 3.5f * d, line)
        val a = lcdDims(h)
        val dw = a[0]; val dh = a[1]; val t = a[2]; val gap = a[3]; val colon = a[4]
        val pad = h * 0.34f
        val top = (h - dh) / 2f
        c.save()
        c.skew(-0.14f, 0f)
        c.translate(0.14f * h / 2f, 0f) // компенсация сдвига наклона по центру высоты
        var x = pad
        val digits = (hStr.padStart(2, ' ') + mStr + sStr)
        for (i in 0 until 6) {
            val ch = digits[i]
            drawSegDigit(c, x, top, dw, dh, t, if (ch == ' ') -1 else ch - '0', ink, ghost, ch == ' ')
            x += dw + gap
            if (i == 1 || i == 3) {
                val on = second % 2 == 0
                fill.color = if (on) ink else ghost
                val sz = t * 1.4f
                val cx = x + (colon - gap) / 2f - sz / 2f // середина просвета между парами цифр
                rect.set(cx, top + dh * 0.3f - sz / 2f, cx + sz, top + dh * 0.3f + sz / 2f); c.drawRect(rect, fill)
                rect.set(cx, top + dh * 0.7f - sz / 2f, cx + sz, top + dh * 0.7f + sz / 2f); c.drawRect(rect, fill)
                x += colon
            }
        }
        c.restore()
    }

    // 3. Терминал: чёрный экран, зелёный моноширинный текст, мигающий курсор, строки развёртки
    private fun drawTerminal(c: Canvas, w: Float, h: Float) {
        fill.reset(); fill.isAntiAlias = true; fill.style = Paint.Style.FILL; fill.color = Color.rgb(4, 12, 6)
        roundRect(c, 0f, 0f, w, h, 3f * d, fill)
        line.reset(); line.isAntiAlias = true; line.style = Paint.Style.STROKE; line.strokeWidth = d; line.color = Color.rgb(0, 150, 55)
        roundRect(c, d / 2f, d / 2f, w - d / 2f, h - d / 2f, 2.5f * d, line)
        setupText(Typeface.MONOSPACE, h * 0.5f, false)
        txt.isFakeBoldText = true
        val green = Color.rgb(70, 255, 110)
        txt.color = Color.argb(150, 70, 255, 110)
        val by = baselineFor(h / 2f, txt)
        val x0 = h * 0.35f
        c.drawText("$ ", x0, by, txt)
        txt.color = green
        val px = x0 + txt.measureText("$ ")
        c.drawText(timeText(), px, by, txt)
        if (second % 2 == 0) {
            val cw = txt.measureText("0")
            val cx = px + txt.measureText(timeText()) + cw * 0.15f
            fill.color = green
            rect.set(cx, h / 2f - h * 0.24f, cx + cw * 0.75f, h / 2f + h * 0.24f)
            c.drawRect(rect, fill)
        }
        line.style = Paint.Style.FILL; line.color = Color.argb(34, 0, 0, 0)
        var y = 1f
        while (y < h) { c.drawRect(1f, y, w - 1f, y + max(1f, d * 0.6f), line); y += 3f * d }
    }

    // 4. Стикер: жёлтый листок со сложенным уголком, скотчем и рукописными цифрами, чуть повёрнут
    private fun drawSticker(c: Canvas, w: Float, h: Float) {
        val m = 3.5f * d
        c.save()
        c.rotate(-2.2f, w / 2f, h / 2f)
        fill.reset(); fill.isAntiAlias = true; fill.style = Paint.Style.FILL
        fill.color = Color.argb(70, 0, 0, 0)
        roundRect(c, m + d, m + 1.6f * d, w - m + d * 0.5f, h - m + 1.6f * d, 2f * d, fill)
        fill.color = Color.rgb(255, 232, 110)
        val l = m; val t = m; val r = w - m; val b = h - m
        val fold = h * 0.26f
        val p = Path()
        p.moveTo(l, t); p.lineTo(r, t); p.lineTo(r, b - fold); p.lineTo(r - fold, b); p.lineTo(l, b); p.close()
        c.drawPath(p, fill)
        fill.color = Color.rgb(214, 186, 60)
        val f = Path()
        f.moveTo(r, b - fold); f.lineTo(r - fold, b); f.lineTo(r - fold, b - fold); f.close()
        c.drawPath(f, fill)
        fill.color = Color.argb(150, 235, 235, 235)
        c.save()
        c.rotate(-3f, w * 0.5f, t)
        rect.set(w * 0.5f - h * 0.55f, t - h * 0.1f, w * 0.5f + h * 0.55f, t + h * 0.12f)
        c.drawRect(rect, fill)
        c.restore()
        setupText(Typeface.create("cursive", Typeface.ITALIC), h * 0.6f, false)
        txt.color = Color.rgb(28, 48, 130)
        val inner = (r - l) - h * 0.3f
        drawCells(c, timeText(), txt, l + h * 0.15f, h * 0.55f, digitW(txt), txt.measureText(":"), inner)
        c.restore()
    }

    // 5. Флип-табло: тёмная плита, на ней шесть карточек-цифр с линией перегиба
    private fun flipDims(h: Float): FloatArray {
        val m = h * 0.1f
        val ch = h - 2f * m
        val cw = ch * 0.62f
        val inGap = h * 0.05f
        val pairGap = h * 0.3f
        return floatArrayOf(m, ch, cw, inGap, pairGap)
    }

    private fun flipWidth(h: Float): Float {
        val a = flipDims(h)
        return a[0] * 2f + a[2] * 6f + a[3] * 3f + a[4] * 2f
    }

    private fun drawFlip(c: Canvas, w: Float, h: Float) {
        val a = flipDims(h)
        val m = a[0]; val ch = a[1]; val cw = a[2]; val inGap = a[3]; val pairGap = a[4]
        fill.reset(); fill.isAntiAlias = true; fill.style = Paint.Style.FILL; fill.color = Color.rgb(18, 18, 20)
        roundRect(c, 0f, 0f, w, h, h * 0.2f, fill)
        setupText(Typeface.create("sans-serif-condensed", Typeface.BOLD), ch * 0.78f, true)
        val digits = hStr.padStart(2, '0') + mStr + sStr
        var x = m
        val rad = ch * 0.14f
        for (i in 0 until 6) {
            fill.reset(); fill.isAntiAlias = true; fill.style = Paint.Style.FILL
            fill.shader = LinearGradient(0f, m, 0f, m + ch, Color.rgb(70, 70, 74), Color.rgb(38, 38, 41), Shader.TileMode.CLAMP)
            roundRect(c, x, m, x + cw, m + ch, rad, fill)
            fill.shader = null
            txt.color = Color.rgb(244, 244, 238)
            val s = digits[i].toString()
            c.drawText(s, x + (cw - txt.measureText(s)) / 2f, baselineFor(h / 2f, txt), txt)
            fill.color = Color.rgb(8, 8, 9)
            rect.set(x, h / 2f - d * 0.5f, x + cw, h / 2f + d * 0.5f); c.drawRect(rect, fill)
            fill.color = Color.rgb(8, 8, 9)
            rect.set(x - d * 0.5f, h / 2f - d * 1.5f, x + d, h / 2f + d * 1.5f); c.drawRect(rect, fill)
            rect.set(x + cw - d, h / 2f - d * 1.5f, x + cw + d * 0.5f, h / 2f + d * 1.5f); c.drawRect(rect, fill)
            x += cw
            if (i == 1 || i == 3) {
                fill.color = Color.rgb(230, 120, 40)
                val dot = max(1.5f, d * 1.5f)
                c.drawCircle(x + pairGap / 2f, h / 2f - ch * 0.17f, dot, fill)
                c.drawCircle(x + pairGap / 2f, h / 2f + ch * 0.17f, dot, fill)
                x += pairGap
            } else if (i % 2 == 0) {
                x += inGap
            }
        }
    }

    // 6. Кольцо секунд: закатный градиент, «ЧЧ:ММ» слева и кружок, по которому бежит дуга секунд
    private fun drawRing(c: Canvas, w: Float, h: Float) {
        fill.reset(); fill.isAntiAlias = true; fill.style = Paint.Style.FILL
        fill.shader = LinearGradient(0f, 0f, w, 0f, Color.rgb(110, 40, 200), Color.rgb(255, 110, 60), Shader.TileMode.CLAMP)
        roundRect(c, 0f, 0f, w, h, h / 2f, fill)
        fill.shader = null
        setupText(Typeface.DEFAULT_BOLD, h * 0.5f, true)
        txt.color = Color.WHITE
        val cell = digitW(txt)
        val colon = txt.measureText(":")
        val padL = h * 0.42f
        val hm = "$hStr:$mStr"
        drawCells(c, hm, txt, padL, h / 2f, cell, colon, cell * 4f + colon)
        val ring = h * 0.78f
        val cx = w - h * 0.3f - ring / 2f
        val cy = h / 2f
        val sw = max(2f, h * 0.09f)
        line.reset(); line.isAntiAlias = true; line.style = Paint.Style.STROKE; line.strokeWidth = sw; line.strokeCap = Paint.Cap.ROUND
        line.color = Color.argb(80, 255, 255, 255)
        val rr = ring / 2f - sw / 2f
        rect.set(cx - rr, cy - rr, cx + rr, cy + rr)
        c.drawOval(rect, line)
        line.color = Color.WHITE
        val sweep = if (second == 0) 4f else second / 60f * 360f
        c.drawArc(rect, -90f, sweep, false, line)
        setupText(Typeface.DEFAULT_BOLD, ring * 0.38f, true)
        txt.color = Color.WHITE
        val sCell = digitW(txt)
        drawCells(c, sStr, txt, cx - sCell, cy, sCell, 0f, sCell * 2f)
    }

    // 7. Пиксели 8-bit: ступенчатые углы, жёлтый моноширинный шрифт с розовой «тенью»
    private fun pixelRect(c: Canvas, l: Float, t: Float, r: Float, b: Float, u: Float, p: Paint) {
        c.drawRect(l + u, t, r - u, b, p)
        c.drawRect(l, t + u, r, b - u, p)
    }

    private fun drawPixel(c: Canvas, w: Float, h: Float) {
        val u = max(2f, (d * 1.6f).roundToInt().toFloat())
        fill.reset(); fill.isAntiAlias = false; fill.style = Paint.Style.FILL
        fill.color = Color.rgb(8, 6, 20)
        pixelRect(c, u, u, w, h, u, fill)
        fill.color = Color.rgb(80, 220, 255)
        pixelRect(c, 0f, 0f, w - u, h - u, u, fill)
        fill.color = Color.rgb(28, 22, 58)
        pixelRect(c, u, u, w - 2f * u, h - 2f * u, u, fill)
        setupText(Typeface.MONOSPACE, h * 0.5f, false)
        txt.isFakeBoldText = true
        txt.isAntiAlias = false
        val by = baselineFor((h - u) / 2f, txt)
        val x = (w - u - txt.measureText("88:88:88")) / 2f
        txt.color = Color.rgb(230, 50, 130)
        c.drawText(timeText(), x + u * 0.8f, by + u * 0.8f, txt)
        txt.color = Color.rgb(255, 214, 10)
        c.drawText(timeText(), x, by, txt)
    }

    // 8. Тонкая линия: тонкие цифры на мятном фоне (по теме) и тонкая полоса прогресса минуты внизу
    private fun drawThin(c: Canvas, w: Float, h: Float) {
        val bg = if (night) Color.rgb(16, 30, 28) else Color.rgb(232, 245, 240)
        val fg = if (night) Color.rgb(214, 244, 236) else Color.rgb(20, 60, 56)
        val accent = if (night) Color.rgb(80, 220, 190) else Color.rgb(0, 150, 130)
        fill.reset(); fill.isAntiAlias = true; fill.style = Paint.Style.FILL; fill.color = bg
        roundRect(c, 0f, 0f, w, h, h * 0.3f, fill)
        val padL = h * 0.4f
        setupText(Typeface.create("sans-serif-thin", Typeface.NORMAL), h * 0.6f, true)
        txt.color = fg
        val cell = digitW(txt)
        val colon = txt.measureText(":")
        val by0 = h * 0.46f
        drawCells(c, "$hStr:$mStr", txt, padL, by0, cell, colon, cell * 4f + colon)
        val sx = padL + cell * 4f + colon
        setupText(Typeface.create("sans-serif-light", Typeface.NORMAL), h * 0.4f, true)
        txt.color = accent
        val sc = digitW(txt)
        val scol = txt.measureText(":")
        drawCells(c, ":$sStr", txt, sx, by0 + h * 0.08f, sc, scol, scol + sc * 2f)
        val barH = max(1.5f, h * 0.06f)
        val bl = padL
        val br = w - padL
        val by = h - h * 0.17f
        fill.color = Color.argb(46, Color.red(accent), Color.green(accent), Color.blue(accent))
        roundRect(c, bl, by, br, by + barH, barH / 2f, fill)
        fill.color = accent
        val frac = (second + 1) / 60f
        roundRect(c, bl, by, bl + (br - bl) * frac, by + barH, barH / 2f, fill)
    }

    // 10. Остров: чёрная капсула без обводки и белые цифры, как свёрнутый плавающий остров (высоту и место задаёт служба по [islandMetrics])
    private fun drawIsland(c: Canvas, w: Float, h: Float) {
        fill.reset(); fill.isAntiAlias = true; fill.style = Paint.Style.FILL; fill.color = Color.BLACK
        if (mergeF > 0f && mergeSide != 0) { // край, обращённый к острову, выпрямляется: капсулы стыкуются без шва
            val r = h / 2f
            val sq = r * (1f - mergeF) // радиус обращённых углов: от полукруга до прямого угла
            val lr = if (mergeSide < 0) sq else r
            val rr = if (mergeSide > 0) sq else r
            val path = Path()
            rect.set(0f, 0f, w, h)
            path.addRoundRect(rect, floatArrayOf(lr, lr, rr, rr, rr, rr, lr, lr), Path.Direction.CW)
            c.drawPath(path, fill)
        } else {
            roundRect(c, 0f, 0f, w, h, h / 2f, fill)
        }
        setupText(Typeface.DEFAULT_BOLD, h * 0.5f, true)
        txt.color = Color.WHITE
        val pad = h * 0.45f
        drawCells(c, timeText(), txt, pad, h / 2f, digitW(txt), txt.measureText(":"), w - 2f * pad)
    }

    // 9. Циферблат: маленькие аналоговые часы со стрелками и цифры рядом, цвета по теме
    private fun drawDial(c: Canvas, w: Float, h: Float) {
        val bg = if (night) Color.rgb(34, 34, 42) else Color.rgb(246, 241, 230)
        val fg = if (night) Color.rgb(240, 236, 226) else Color.rgb(40, 34, 28)
        val edge = if (night) Color.argb(110, 255, 255, 255) else Color.argb(90, 60, 40, 20)
        fill.reset(); fill.isAntiAlias = true; fill.style = Paint.Style.FILL; fill.color = bg
        roundRect(c, 0f, 0f, w, h, h * 0.5f, fill)
        line.reset(); line.isAntiAlias = true; line.style = Paint.Style.STROKE; line.strokeWidth = max(1f, d); line.color = edge
        roundRect(c, d / 2f, d / 2f, w - d / 2f, h - d / 2f, (h - d) / 2f, line)
        val dial = h * 0.78f
        val cx = h * 0.28f + dial / 2f
        val cy = h / 2f
        val rad = dial / 2f
        fill.color = if (night) Color.rgb(52, 52, 62) else Color.WHITE
        c.drawCircle(cx, cy, rad, fill)
        line.strokeWidth = max(1f, d * 0.9f); line.color = fg
        c.drawCircle(cx, cy, rad, line)
        line.strokeWidth = max(1f, d * 0.7f)
        for (i in 0 until 12) {
            val ang = i * PI / 6.0
            val r1 = rad * (if (i % 3 == 0) 0.72f else 0.84f)
            c.drawLine(cx + (sin(ang) * r1).toFloat(), cy - (cos(ang) * r1).toFloat(), cx + (sin(ang) * rad * 0.94f).toFloat(), cy - (cos(ang) * rad * 0.94f).toFloat(), line)
        }
        line.strokeCap = Paint.Cap.ROUND
        val hAng = ((hour % 12) + minute / 60.0) * PI / 6.0
        val mAng = (minute + second / 60.0) * PI / 30.0
        val sAng = second * PI / 30.0
        line.strokeWidth = max(1.5f, d * 1.6f)
        c.drawLine(cx, cy, cx + (sin(hAng) * rad * 0.5f).toFloat(), cy - (cos(hAng) * rad * 0.5f).toFloat(), line)
        line.strokeWidth = max(1.2f, d * 1.2f)
        c.drawLine(cx, cy, cx + (sin(mAng) * rad * 0.74f).toFloat(), cy - (cos(mAng) * rad * 0.74f).toFloat(), line)
        line.color = Color.rgb(224, 56, 48)
        line.strokeWidth = max(1f, d * 0.8f)
        c.drawLine(cx, cy, cx + (sin(sAng) * rad * 0.84f).toFloat(), cy - (cos(sAng) * rad * 0.84f).toFloat(), line)
        fill.color = Color.rgb(224, 56, 48)
        c.drawCircle(cx, cy, max(1.5f, d * 1.5f), fill)
        setupText(Typeface.DEFAULT_BOLD, h * 0.48f, true)
        txt.color = fg
        val left = h * 0.28f + dial + h * 0.22f
        drawCells(c, timeText(), txt, left, h / 2f, digitW(txt), txt.measureText(":"), cellsWidth(txt))
    }
}
