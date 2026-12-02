package com.app.lifetracker
// Версия: 1.6 (02.12) — «ножницы», «ластик» и «выделить весь текст в области» делят общее место поровну: каждой кнопке по 48° (раньше ножницы с ластиком — по 36°, а «выделить всё» — целые 72°); копировать, вставить и история не менялись. Откат: SiteSelectionMenu.kt 1.5.
// Версия: 1.5 (01.12) — «ножницы» и «ластик» делят один сектор пополам (у каждой половины своя кнопка, значки поменьше); на месте ластика — «Выделить весь текст в области» (рамка-выделение со строками текста): растягивает выделение на всё поле ввода / редактируемый блок / абзац-блок страницы (повторное нажатие — блок выше) и круг НЕ закрывает: он остаётся на месте, «Копировать» и остальные кнопки сразу работают с новым выделением. Откат: SiteSelectionMenu.kt 1.4.
// Версия: 1.4 (30.11) — ластик убирает не только выделенный текст, но и ЭЛЕМЕНТ страницы: удерживаете любой блок/картинку/рекламную «пустышку» на вкладке-сайте — элемент подсвечивается красной рамкой, рядом с пальцем появляется круг, в котором активен ластик (на тексте круг тот же, ластик теперь активен и у обычного, не редактируемого текста — убирает подсвеченный блок). Убранное запоминает UserTabs (`eraseSink`) и применяет при каждой загрузке страницы (ElementEraser.kt). Работает только там, где у WebView задан `eraseSink` (вкладки-сайты, не Claude). Откат: SiteSelectionMenu.kt 1.3.
// Версия: 1.3 (19.11) — круг: центральная кнопка крупнее (радиус 27, внутренний радиус колец 30; было 22 и 25 — соседние сектора отдали ей место) и теперь «Переслать в задачи»; ластик — на её прежнем месте, четвёртым сектором (как в ctxmenu.js 2.3). Откат: SiteSelectionMenu.kt 1.2.
// Версия: 1.2 (16.11) — табличка «Переслать в задачи» больше не закрывается сама при касании: пока она на экране, снятие выделения сайта (сайт теряет фокус от нажатия на табличку), сдвиг и прокрутка круг/табличку не убирают; сама табличка не берёт фокус. Раньше табличка пропадала до клика и текст в задачу не уходил.
// Версия: 1.1 (16.11) — «Переслать в задачи» открывает табличку выбора списка задач (как в заметках), а не окно быстрой задачи; без `window.LTSiteTask` страницы (старая веб-часть) — прежнее окно быстрой задачи.
// Версия: 1.0 (11.11)

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.annotation.SuppressLint
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.text.TextUtils
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.graphics.ColorUtils
import androidx.core.graphics.PathParser
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

// номера частей круга (по ним же индексируется массив «доступно»): 0..4 — копировать, вставить, вырезать, ластик, история;
// 5 — «Переслать в задачи» в центре; 6 — «Выделить весь текст в области». Расположение по часовой стрелке от верхнего места:
// копировать, вставить, [вырезать | ластик] (одно место пополам), выделить всё, история.
private const val ACT_COPY = 0
private const val ACT_PASTE = 1
private const val ACT_CUT = 2
private const val ACT_ERASE = 3
private const val ACT_HIST = 4
private const val ACT_FWD = 5
private const val ACT_SELALL = 6
private const val ACT_COUNT = 7

/**
 * Круговое меню выделения текста на страницах вкладок-сайтов и вкладки «Claude» — то же, что `ctxmenu.js` в странице
 * приложения (сайты лежат отдельными WebView поверх неё, DOM страницы приложения над ними рисовать не может).
 * Пять мест (копировать, вставить, [вырезать | ластик] пополам, выделить весь текст в области, последние 10 скопированных) и «Переслать в задачи» в центре:
 * ластик удаляет выделенный текст, если его можно менять (поле ввода, contenteditable); у обычного текста страницы
 * неактивен — как остальные недоступные кнопки.
 *
 * Выделение приходит от [SelectionMenuWebView] ([SelectionMenuWebView.SelectionListener]): круг показывается, когда
 * выделение 380 мс не менялось. Что выделено и можно ли это менять, спрашивается у страницы скриптом [SEL_JS]; действия
 * над страницей — скриптами ([DEL_JS], [PASTE_JS]). Моста LifeTrackerNative в чужих страницах по-прежнему нет: буфер
 * обмена и история — на стороне приложения. История — `window.LTClip` главной страницы (её же пополняет «Копировать»
 * круга). «Переслать» открывает табличку со списками задач (те же вкладки, названия и пиктограммы, что в окне «Переслать в
 * список задач» заметок): список и создание задачи берутся у страницы приложения (`window.LTSiteTask`), саму табличку рисует
 * этот класс (DOM страницы под сайтами не виден). Если страница `LTSiteTask` не знает (старая веб-часть) или недоступна, текст
 * кладётся в черновик окна быстрой задачи ([QuickTaskActivity]) и открывается оно: задача уйдёт в Inbox.
 * Цвета — из палитры темы, которую страница присылает для окна быстрой задачи ([QuickTaskStore.palette]).
 */
class SiteSelectionMenu(
    private val activity: MainActivity,
    private val host: FrameLayout
) : SelectionMenuWebView.SelectionListener {

    companion object {
        private const val SHOW_DELAY_MS = 380L
        private const val UP_DELAY_MS = 250L
        private const val DISP_DP = 116f   // сторона круга, dp (как DISP в ctxmenu.js)
        private const val PAD_DP = 10f     // поле вокруг круга под тень
        private const val BLANK_DELAY_MS = 300L  // сколько ждём выделения текста после удержания, прежде чем показать круг «только ластик»
        private const val SAME_GESTURE_MS = 700L // выделение, начатое так давно, — не от этого удержания (ручки выделения, повторное касание)

        /** Что выделено на странице: {t: текст, e: можно ли менять}. Пароли не отдаются. */
        private const val SEL_JS = """(function(){try{
var D=document,W=window,ae=D.activeElement;
try{while(ae&&ae.tagName==='IFRAME'&&ae.contentDocument){D=ae.contentDocument;W=ae.contentWindow;ae=D.activeElement;}}catch(e){}
var tn=ae?ae.tagName:'',ty=(ae&&ae.getAttribute)?(ae.getAttribute('type')||'text'):'';
var t='',ed=false;
ty=ty.toLowerCase();
if(tn==='INPUT'&&ty==='password'){return JSON.stringify({t:'',e:false});}
if(tn==='TEXTAREA'||(tn==='INPUT'&&['text','search','url','tel','email'].indexOf(ty)>=0)){
var a=ae.selectionStart,b=ae.selectionEnd;
if(a!=null&&b!=null){t=ae.value.substring(a,b);}
ed=!ae.readOnly&&!ae.disabled;
}else{
var s=W.getSelection();t=s?s.toString():'';
ed=!!(ae&&ae.isContentEditable);
}
return JSON.stringify({t:t,e:ed});
}catch(e){return JSON.stringify({t:'',e:false});}})()"""

        /** Удаляет выделенное в активном элементе страницы; 1 — получилось. */
        private const val DEL_JS = """(function(){try{
var D=document,ae=D.activeElement;
try{while(ae&&ae.tagName==='IFRAME'&&ae.contentDocument){D=ae.contentDocument;ae=D.activeElement;}}catch(e){}
var ok=false;
try{ok=D.execCommand('delete');}catch(e){}
if(!ok&&ae&&(ae.tagName==='TEXTAREA'||ae.tagName==='INPUT')&&ae.selectionStart!=null){
var a=ae.selectionStart,b=ae.selectionEnd;
if(b>a){ae.setRangeText('',a,b,'end');ae.dispatchEvent(new Event('input',{bubbles:true}));ok=true;}
}
return ok?1:0;
}catch(e){return 0;}})()"""

        /** Заменяет выделенное в активном элементе текстом (вместо __T__ подставляется строка JS); 1 — получилось. */
        private const val PASTE_JS = """(function(t){try{
var D=document,ae=D.activeElement;
try{while(ae&&ae.tagName==='IFRAME'&&ae.contentDocument){D=ae.contentDocument;ae=D.activeElement;}}catch(e){}
var ok=false;
try{ok=D.execCommand('insertText',false,t);}catch(e){}
if(!ok&&ae&&(ae.tagName==='TEXTAREA'||ae.tagName==='INPUT')&&ae.selectionStart!=null){
ae.setRangeText(t,ae.selectionStart,ae.selectionEnd,'end');ae.dispatchEvent(new Event('input',{bubbles:true}));ok=true;
}
return ok?1:0;
}catch(e){return 0;}})(__T__)"""

        /**
         * «Выделить весь текст в области»: в поле ввода — весь его текст; в редактируемом блоке — весь блок; в обычном тексте —
         * ближайший блок вокруг выделения, выделенный не целиком (повторное нажатие поднимается на блок выше, до body). 1 — получилось.
         */
        private const val SELALL_JS = """(function(){try{
var D=document,W=window,ae=D.activeElement;
try{while(ae&&ae.tagName==='IFRAME'&&ae.contentDocument){D=ae.contentDocument;W=ae.contentWindow;ae=D.activeElement;}}catch(e){}
var tn=ae?ae.tagName:'',ty=((ae&&ae.getAttribute)?(ae.getAttribute('type')||'text'):'').toLowerCase();
if(tn==='INPUT'&&ty==='password'){return 0;}
var s=W.getSelection();
if(tn==='TEXTAREA'||(tn==='INPUT'&&['text','search','url','tel','email'].indexOf(ty)>=0)){
ae.focus();ae.setSelectionRange(0,ae.value.length);return 1;
}
var area=null;
if(ae&&ae.isContentEditable){
area=ae;while(area.parentElement&&area.parentElement.isContentEditable){area=area.parentElement;}
}else{
if(!s||!s.rangeCount){return 0;}
var rg=s.getRangeAt(0),n=rg.commonAncestorContainer,el=(n&&n.nodeType===1)?n:(n?n.parentElement:null);
var cov=function(e){try{var r=D.createRange();r.selectNodeContents(e);return rg.compareBoundaryPoints(W.Range.START_TO_START,r)<=0&&rg.compareBoundaryPoints(W.Range.END_TO_END,r)>=0;}catch(x){return true;}};
while(el&&el!==D.documentElement){
if(el===D.body){area=el;break;}
var d='';try{d=W.getComputedStyle(el).display;}catch(x){}
if(d&&d.indexOf('inline')!==0&&d!=='contents'&&d!=='none'&&!cov(el)&&el.textContent&&el.textContent.replace(/\s+/g,'')){area=el;break;}
el=el.parentElement;
}
if(!area){return 1;}
}
var r2=D.createRange();r2.selectNodeContents(area);s.removeAllRanges();s.addRange(r2);
return 1;
}catch(e){return 0;}})()"""

    }

    private class Sel(val text: String, val editable: Boolean) {
        val has: Boolean get() = text.isNotBlank()
        val key: String get() = text + "\u0000" + editable
    }

    private val handler = Handler(Looper.getMainLooper())
    private val d = activity.resources.displayMetrics.density
    private var target: WebView? = null
    private var anchor = Rect()
    private var sel: Sel? = null
    private var circle: CircleView? = null
    private var listBox: View? = null
    private var pickerBox: View? = null
    private var cx = 0f
    private var cy = 0f
    private var pending: Runnable? = null

    /** Выделение, с которым круг уже закрыли действием, снова не показывается, пока человек не тронет страницу. */
    private var dismissedKey: String? = null

    /** Круг для пустого выделения (курсор в поле: «Вставить») показывается один раз за сеанс выделения. */
    private var blankShown = false

    // выбор элемента удержанием (ластик для элемента страницы, ElementEraser)
    private var selActive = false   // у страницы сейчас есть выделение текста (системный режим действий открыт)
    private var selSince = 0L       // когда оно началось
    private var pickActive = false  // элемент под пальцем выбран и подсвечен на странице
    private var pickView: WebView? = null
    private var lpSeq = 0           // номер удержания: устаревшие ответы страницы отбрасываются
    private var lpX = 0f
    private var lpY = 0f

    // «Выделить весь текст»: до этого момента смена выделения не убирает круг, а обновляет его на том же месте
    private var keepUntil = 0L
    private val refreshRun = Runnable { target?.let { refreshAfterSelAll(it) } }

    // ---------------------------------------------------------------- события WebView

    override fun onSelectionRect(view: WebView, rect: Rect) {
        if (!selActive) {
            selActive = true
            selSince = SystemClock.uptimeMillis()
        }
        if (pickerBox != null) return // табличка выбора списка открыта: выделение уже взято в неё
        if (circle != null && view === target && SystemClock.uptimeMillis() < keepUntil) {
            // сразу после «Выделить весь текст»: круг остаётся, обновится по новому выделению
            handler.removeCallbacks(refreshRun)
            handler.postDelayed(refreshRun, 160L)
            return
        }
        removeViews()
        target = view
        anchor = Rect(rect)
        schedule(SHOW_DELAY_MS)
    }

    override fun onSelectionEnd(view: WebView) {
        selActive = false
        // нажатие на табличку забирает фокус у сайта, и тот снимает выделение: табличку из-за этого не закрываем
        if (pickerBox != null) return
        if (view !== target) return
        if (circle != null && SystemClock.uptimeMillis() < keepUntil) return // выделение пересобирается после «Выделить весь текст»
        blankShown = false
        hide()
    }

    override fun onTouchDown(view: WebView) {
        dismissedKey = null
        blankShown = false
        cancelPending()
        removeViews()
        // новое касание вне выделения снимает подсветку элемента (при выделении касание может быть за ручку — подсветка остаётся)
        if (!selActive) clearPick()
    }

    /**
     * Удержание пальца: берём элемент под ним (скрипт страницы подсвечивает его). Если выделения текста при этом не началось
     * (картинка, пустой блок, реклама) — показываем круг, в котором активен только ластик; если началось — тот же круг покажет [query],
     * и ластик в нём уберёт подсвеченный элемент.
     */
    override fun onLongPress(view: WebView, x: Float, y: Float) {
        if (pickerBox != null) return
        if (selActive && SystemClock.uptimeMillis() - selSince > SAME_GESTURE_MS) return
        val seq = ++lpSeq
        lpX = x
        lpY = y
        target = view
        view.evaluateJavascript(ElementEraser.pickJs(x, y)) { raw ->
            if (seq != lpSeq || target !== view) return@evaluateJavascript
            if (!pickOk(raw)) {
                clearPick()
                return@evaluateJavascript
            }
            pickActive = true
            pickView = view
            if (!selActive) handler.postDelayed({ showBlank(view, seq) }, BLANK_DELAY_MS)
        }
    }

    override fun onTouchUp(view: WebView) {
        // тап по выделенному тексту снова вызывает круг (если выделение осталось)
        if (view === target) schedule(UP_DELAY_MS)
    }

    override fun onScroll(view: WebView) {
        if (pickerBox != null) return
        if (view !== target) return
        if (circle != null || listBox != null) {
            removeViews()
            schedule(SHOW_DELAY_MS)
        }
    }

    /** Убирает круг и забывает выделение (смена вкладки, закрытие вкладки). */
    fun hide() {
        cancelPending()
        removeViews()
        clearPick()
        target = null
        sel = null
    }

    // ---------------------------------------------------------------- показ

    private fun schedule(delay: Long) {
        cancelPending()
        val r = Runnable {
            pending = null
            query()
        }
        pending = r
        handler.postDelayed(r, delay)
    }

    private fun cancelPending() {
        pending?.let { handler.removeCallbacks(it) }
        pending = null
    }

    private fun removeViews() {
        circle?.let { if (it.parent === host) host.removeView(it) }
        listBox?.let { if (it.parent === host) host.removeView(it) }
        pickerBox?.let {
            if (it.parent === host) host.removeView(it)
            (it as? ViewGroup)?.let { g -> destroyPickerWebView(g) }
        }
        circle = null
        listBox = null
        pickerBox = null
    }

    private fun query() {
        val v = target ?: return
        if (!v.isAttachedToWindow || v.width <= 0) return
        v.evaluateJavascript(SEL_JS) { raw ->
            if (target !== v) return@evaluateJavascript
            val s = parseSel(raw) ?: return@evaluateJavascript
            if (!s.has && !s.editable) return@evaluateJavascript
            if (!s.has && blankShown) return@evaluateJavascript
            if (dismissedKey == s.key) return@evaluateJavascript
            if (!s.has) blankShown = true
            sel = s
            showCircle(v, s)
        }
    }

    private fun parseSel(raw: String?): Sel? {
        if (raw == null || raw == "null") return null
        return try {
            val str = JSONTokener(raw).nextValue() as? String ?: return null
            val o = JSONObject(str)
            Sel(o.optString("t", ""), o.optBoolean("e", false))
        } catch (e: Exception) {
            null
        }
    }

    private fun visibleBottom(): Float {
        val vis = Rect()
        val hl = IntArray(2)
        host.getWindowVisibleDisplayFrame(vis)
        host.getLocationOnScreen(hl)
        return min(host.height.toFloat(), (vis.bottom - hl[1]).toFloat()) - 6f * d
    }

    private fun showCircle(v: WebView, s: Sel) {
        removeViews()
        if (host.width <= 0 || host.height <= 0) return
        val size = (DISP_DP * d).roundToInt()
        val pad = (PAD_DP * d).roundToInt()
        // границы выделения: из координат вида в координаты host
        val vl = IntArray(2)
        val hl = IntArray(2)
        v.getLocationOnScreen(vl)
        host.getLocationOnScreen(hl)
        val ox = (vl[0] - hl[0]).toFloat()
        val oy = (vl[1] - hl[1]).toFloat()
        val a = RectF(ox + anchor.left, oy + anchor.top, ox + anchor.right, oy + anchor.bottom)
        if (a.right < 0f || a.left > host.width) return // вкладка уехала за край
        val topLimit = 6f * d
        val botLimit = visibleBottom()
        val left = ((a.left + a.right) / 2f - size / 2f).coerceIn(6f * d, max(6f * d, host.width - size - 6f * d))
        var top = Float.NaN
        // сначала над выделением, затем под ним (ниже ручек выделения)
        for (cand in floatArrayOf(a.top - size - 10f * d, a.bottom + 36f * d)) {
            if (cand >= topLimit && cand + size <= botLimit) {
                top = cand
                break
            }
        }
        if (top.isNaN()) top = max(topLimit, (botLimit - size) / 2f)

        val en = enabledFor(v, s)
        val cv = CircleView(activity, size, pad, en, QuickTaskStore.palette(activity.applicationContext)) { idx -> onAct(idx) }
        val lp = FrameLayout.LayoutParams(size + 2 * pad, size + 2 * pad)
        lp.leftMargin = (left - pad).roundToInt()
        lp.topMargin = (top - pad).roundToInt()
        host.addView(cv, lp)
        circle = cv
        cx = left + size / 2f
        cy = top + size / 2f
        cv.alpha = 0f
        cv.scaleX = 0.86f
        cv.scaleY = 0.86f
        cv.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(120L).start()
    }

    // ---------------------------------------------------------------- действия

    private fun onAct(idx: Int) {
        val v = target ?: return
        val s = sel ?: return
        if (idx == ACT_HIST) {
            openList(v)
            return
        }
        if (idx == ACT_SELALL) {
            selectAll(v)
            return
        }
        dismissedKey = s.key
        removeViews()
        if (idx != ACT_ERASE) clearPick()
        when (idx) {
            ACT_COPY -> copyText(s.text)
            ACT_PASTE -> pasteInto(v, clipboardText())
            ACT_CUT -> if (copyText(s.text)) deleteSelection(v)
            ACT_FWD -> forward(v, s.text)
            ACT_ERASE -> if (s.editable && s.has) {
                clearPick()
                deleteSelection(v)
            } else if (pickActive && pickView === v) {
                eraseElement(v)
            }
        }
    }

    /** Какие части круга доступны; порядок — номера ACT_*: 3 — ластик (текст в поле ввода или подсвеченный элемент), 5 — переслать (центр), 6 — выделить всё. */
    private fun enabledFor(v: WebView, s: Sel): BooleanArray = booleanArrayOf(
        s.has,
        s.editable,
        s.editable && s.has,
        (s.editable && s.has) || (pickActive && pickView === v),
        s.editable,
        s.has,
        s.has || s.editable
    )

    // ---------------------------------------------------------------- выделить весь текст в области

    /** Растягивает выделение; круг остаётся на месте и обновляется по новому выделению ([refreshAfterSelAll]). */
    private fun selectAll(v: WebView) {
        keepUntil = SystemClock.uptimeMillis() + 900L
        v.evaluateJavascript(SELALL_JS) { raw ->
            if (raw != "1") {
                keepUntil = 0L
                activity.toast("Не удалось выделить")
                return@evaluateJavascript
            }
            handler.removeCallbacks(refreshRun)
            handler.postDelayed(refreshRun, 160L)
        }
    }

    private fun refreshAfterSelAll(v: WebView) {
        if (target !== v || circle == null || pickerBox != null) return
        v.evaluateJavascript(SEL_JS) { raw ->
            if (target !== v || circle == null) return@evaluateJavascript
            val s = parseSel(raw) ?: return@evaluateJavascript
            if (!s.has) return@evaluateJavascript
            sel = s
            dismissedKey = null
            circle?.updateEnabled(enabledFor(v, s))
        }
    }

    // ---------------------------------------------------------------- ластик для элемента страницы

    /** Круг «только ластик» там, где удержание не начало выделение текста. */
    private fun showBlank(v: WebView, seq: Int) {
        if (seq != lpSeq || selActive || !pickActive || pickView !== v || target !== v || pickerBox != null || circle != null) return
        val r = (12f * d).roundToInt()
        anchor = Rect((lpX - r).roundToInt(), (lpY - r).roundToInt(), (lpX + r).roundToInt(), (lpY + r).roundToInt())
        val s = Sel("", false)
        sel = s
        showCircle(v, s)
    }

    /** Ответ скрипта выбора: пустая строка — брать нечего (поле ввода, сама страница), иначе JSON с ok = 1. */
    private fun pickOk(raw: String?): Boolean {
        if (raw == null || raw == "null") return false
        return try {
            val str = JSONTokener(raw).nextValue() as? String ?: return false
            str.isNotEmpty() && JSONObject(str).optInt("ok", 0) == 1
        } catch (e: Exception) {
            false
        }
    }

    /** Снимает подсветку выбранного элемента и забывает выбор. Ещё не пришедший ответ скрипта выбора после этого отбрасывается. */
    private fun clearPick() {
        val v = pickView
        pickActive = false
        pickView = null
        lpSeq++
        if (v != null) {
            try {
                v.evaluateJavascript(ElementEraser.CLEAR_JS, null)
            } catch (e: Exception) {
            }
        }
    }

    /** Убирает подсвеченный элемент: страница строит его селектор и скрывает, правило запоминает владелец вида ([SelectionMenuWebView.eraseSink]). */
    private fun eraseElement(v: WebView) {
        val sink = (v as? SelectionMenuWebView)?.eraseSink
        pickActive = false
        pickView = null
        lpSeq++
        v.evaluateJavascript(ElementEraser.COMMIT_JS) { raw ->
            val rule = parseRule(raw)
            if (rule == null) {
                activity.toast("Не удалось убрать элемент")
                return@evaluateJavascript
            }
            if (rule.third.isEmpty()) {
                activity.toast("Элемент убран до перезагрузки страницы")
                return@evaluateJavascript
            }
            sink?.invoke(rule.first, rule.second, rule.third)
            activity.toast("Элемент убран")
        }
    }

    private fun parseRule(raw: String?): Triple<String, String, String>? {
        if (raw == null || raw == "null") return null
        return try {
            val str = JSONTokener(raw).nextValue() as? String ?: return null
            if (str.isEmpty()) return null
            val o = JSONObject(str)
            Triple(o.optString("h", ""), o.optString("p", ""), o.optString("s", ""))
        } catch (e: Exception) {
            null
        }
    }

    private fun copyText(text: String): Boolean {
        try {
            val cm = activity.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("text", text))
        } catch (e: Exception) {
            activity.toast("Не удалось скопировать")
            return false
        }
        // история «последние 10 скопированных» живёт в странице приложения (ctxmenu.js)
        activity.evalInPage("window.LTClip&&window.LTClip.push(" + JSONObject.quote(text) + ")", null)
        activity.toast("Скопировано")
        return true
    }

    private fun clipboardText(): String = try {
        val cm = activity.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        val clip = cm.primaryClip
        if (clip != null && clip.itemCount > 0) clip.getItemAt(0).coerceToText(activity).toString() else ""
    } catch (e: Exception) {
        ""
    }

    private fun pasteInto(v: WebView, text: String) {
        if (text.isEmpty()) {
            activity.toast("Буфер обмена пуст")
            return
        }
        v.evaluateJavascript(PASTE_JS.replace("__T__", JSONObject.quote(text))) { raw ->
            if (raw != "1") activity.toast("Не удалось вставить")
        }
    }

    private fun deleteSelection(v: WebView) {
        v.evaluateJavascript(DEL_JS) { raw ->
            if (raw != "1") activity.toast("Не удалось удалить")
        }
    }

    /** «Переслать»: табличка со списками задач; без поддержки страницы — прежнее окно быстрой задачи. */
    private fun forward(v: WebView, text: String) {
        val t = text.trim()
        if (t.isEmpty()) return
        activity.evalInPage("window.LTSiteTask?window.LTSiteTask.tabs():null") { raw ->
            val tabs = parseTabs(raw)
            if (tabs == null) {
                forwardViaQuickTask(t)
                return@evalInPage
            }
            if (target !== v) return@evalInPage
            showTaskPicker(t, tabs)
        }
    }

    private fun forwardViaQuickTask(t: String) {
        try {
            QuickTaskStore.saveDraft(activity.applicationContext, t, null, null, 0L)
            activity.startActivity(Intent(activity, QuickTaskActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: Exception) {
            activity.toast("Не удалось открыть окно задачи")
        }
    }

    private class TaskTab(val key: String, val title: String, val svg: String)

    private fun parseTabs(raw: String?): List<TaskTab>? {
        if (raw == null || raw == "null") return null
        return try {
            val str = JSONTokener(raw).nextValue() as? String ?: return null
            val arr = JSONObject(str).optJSONArray("tabs") ?: return null
            val out = ArrayList<TaskTab>()
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val key = o.optString("key", "")
                if (key.isEmpty()) continue
                out.add(TaskTab(key, o.optString("title", key), o.optString("svg", "")))
            }
            if (out.isEmpty()) null else out
        } catch (e: Exception) {
            null
        }
    }

    // ---------------------------------------------------------------- табличка «Переслать в список задач»

    private fun cssColor(c: Int): String = String.format("#%06X", 0xFFFFFF and c)

    private fun htmlEscape(s: String): String =
        s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;")

    /** Мост таблички: вызывается из её собственной страницы (в чужие страницы не подставляется). */
    private inner class PickBridge(private val text: String) {
        @JavascriptInterface
        fun pick(key: String) {
            handler.post { onTabPicked(key, text) }
        }

        @JavascriptInterface
        fun cancel() {
            handler.post { removeViews() }
        }
    }

    private fun destroyPickerWebView(group: ViewGroup) {
        for (i in 0 until group.childCount) {
            val c = group.getChildAt(i)
            if (c is WebView) {
                try {
                    c.removeJavascriptInterface("LTPick")
                    c.stopLoading()
                    c.destroy()
                } catch (e: Exception) {
                }
            } else if (c is ViewGroup) {
                destroyPickerWebView(c)
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun showTaskPicker(text: String, tabs: List<TaskTab>) {
        removeViews()
        if (host.width <= 0 || host.height <= 0) return
        val pal = QuickTaskStore.palette(activity.applicationContext)
        val w = min((336f * d).roundToInt(), host.width - (16f * d).roundToInt())
        val padDp = 14
        val cols = max(1, ((w / d - 2 * padDp + 8f) / 78f).toInt())
        val rows = (tabs.size + cols - 1) / cols
        val contentDp = 34f + rows * 70f + (rows - 1) * 8f + 2 * padDp
        val botLimit = visibleBottom()
        val maxH = max((140f * d).roundToInt(), min((host.height * 0.85f).roundToInt(), (botLimit - 8f * d).roundToInt()))
        val h = min((contentDp * d).roundToInt(), maxH)

        val buttons = StringBuilder()
        for (t in tabs) {
            buttons.append("<button type=\"button\" onclick=\"LTPick.pick(this.getAttribute('data-k'))\" data-k=\"")
                .append(htmlEscape(t.key)).append("\">").append(t.svg).append("<span>")
                .append(htmlEscape(t.title)).append("</span></button>")
        }
        val html = "<!DOCTYPE html><html><head><meta charset=\"utf-8\">" +
            "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,user-scalable=no\"><style>" +
            "html,body{margin:0;background:transparent;font-family:sans-serif;color:${cssColor(pal.ink)};" +
            "-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}" +
            "body{padding:${padDp}px}" +
            "h1{font-size:15px;font-weight:600;margin:0 0 12px;text-align:center;line-height:1.2}" +
            ".g{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}" +
            "button{width:70px;height:70px;display:flex;flex-direction:column;align-items:center;justify-content:center;" +
            "gap:4px;background:${cssColor(ColorUtils.blendARGB(pal.card, 0xFFFFFFFF.toInt(), 0.5f))};" +
            "border:1px solid ${cssColor(pal.groove)};border-radius:8px;color:${cssColor(pal.accent)};" +
            "font-family:sans-serif;font-size:10.5px;text-align:center;padding:0}" +
            "button:active{background:${cssColor(pal.accent)};color:${cssColor(pal.card)}}" +
            "button svg{width:22px;height:22px}" +
            "</style></head><body><h1>Переслать в список задач</h1><div class=\"g\">" +
            buttons + "</div></body></html>"

        val web = WebView(activity)
        web.settings.javaScriptEnabled = true
        web.settings.allowFileAccess = false
        web.settings.allowContentAccess = false
        web.setBackgroundColor(Color.TRANSPARENT)
        web.isVerticalScrollBarEnabled = false
        web.isHorizontalScrollBarEnabled = false
        web.isLongClickable = false
        web.setOnLongClickListener { true }
        // табличка не берёт фокус: иначе сайт под ней теряет выделение
        web.isFocusable = false
        web.isFocusableInTouchMode = false
        web.addJavascriptInterface(PickBridge(text), "LTPick")
        web.loadDataWithBaseURL(null, html, "text/html", "utf-8", null)

        val card = FrameLayout(activity)
        val bg = GradientDrawable()
        bg.setColor(pal.card)
        bg.cornerRadius = 12f * d
        bg.setStroke(max(1, d.roundToInt()), pal.groove)
        card.background = bg
        card.clipToOutline = true
        card.elevation = 8f * d
        card.isClickable = true // нажатие по самой табличке не закрывает её
        card.addView(web, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))

        // подложка на весь host: перехватывает нажатия (сайт под ней не реагирует), нажатие мимо таблички закрывает её
        val scrim = FrameLayout(activity)
        scrim.setBackgroundColor(0x55000000)
        scrim.isClickable = true
        scrim.setOnClickListener { removeViews() }
        val lp = FrameLayout.LayoutParams(w, h)
        lp.leftMargin = ((host.width - w) / 2f).roundToInt()
        lp.topMargin = (cy - h / 2f).coerceIn(8f * d, max(8f * d, botLimit - h)).roundToInt()
        scrim.addView(card, lp)
        host.addView(scrim, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        pickerBox = scrim
    }

    private fun onTabPicked(key: String, text: String) {
        dismissedKey = sel?.key
        removeViews()
        activity.evalInPage(
            "window.LTSiteTask?window.LTSiteTask.create(" + JSONObject.quote(key) + "," + JSONObject.quote(text) + "):null"
        ) { raw ->
            val msg = try {
                if (raw == null || raw == "null") {
                    null
                } else {
                    val str = JSONTokener(raw).nextValue() as? String
                    if (str == null) null else JSONObject(str).optString("msg", "")
                }
            } catch (e: Exception) {
                null
            }
            activity.toast(if (msg.isNullOrEmpty()) "Не удалось создать задачу" else msg)
        }
    }

    // ---------------------------------------------------------------- список скопированных

    private fun openList(v: WebView) {
        activity.evalInPage("JSON.stringify(window.LTClip?window.LTClip.list():[])") { raw ->
            if (target !== v) return@evalInPage
            showList(v, parseList(raw))
        }
    }

    private fun parseList(raw: String?): List<String> {
        if (raw == null || raw == "null") return emptyList()
        return try {
            val str = JSONTokener(raw).nextValue() as? String ?: return emptyList()
            val arr = JSONArray(str)
            val out = ArrayList<String>()
            for (i in 0 until arr.length()) {
                val t = arr.optString(i, "")
                if (t.isNotEmpty()) out.add(t)
            }
            out
        } catch (e: Exception) {
            emptyList()
        }
    }

    /** Первые две строки фрагмента и «…», если есть что-то ещё (вставляется всегда весь фрагмент). */
    private fun preview(text: String): String {
        val lines = text.trim().split(Regex("\\s*\\n\\s*"))
        var head = lines.take(2).joinToString("\n")
        var more = lines.size > 2
        if (head.length > 140) {
            head = head.substring(0, 140)
            more = true
        }
        return head.trimEnd() + if (more) "…" else ""
    }

    private fun showList(v: WebView, items: List<String>) {
        removeViews()
        if (host.width <= 0 || host.height <= 0) return
        val pal = QuickTaskStore.palette(activity.applicationContext)
        val w = min((340f * d).roundToInt(), host.width - (16f * d).roundToInt())
        val box = LinearLayout(activity)
        box.orientation = LinearLayout.VERTICAL
        if (items.isEmpty()) {
            val tv = TextView(activity)
            tv.text = "Пока ничего не скопировано"
            tv.setTextColor(pal.inkSoft)
            tv.textSize = 15f
            tv.gravity = Gravity.CENTER
            val p = (14f * d).roundToInt()
            tv.setPadding(p, p, p, p)
            box.addView(tv, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        } else {
            val line = ColorUtils.blendARGB(pal.card, pal.accent, 0.18f)
            val pressed = ColorUtils.blendARGB(pal.card, pal.accent, 0.30f)
            for ((i, full) in items.withIndex()) {
                val tv = TextView(activity)
                tv.text = preview(full)
                tv.setTextColor(pal.ink)
                tv.textSize = 15f
                tv.maxLines = 2
                tv.ellipsize = TextUtils.TruncateAt.END
                val ph = (14f * d).roundToInt()
                val pv = (10f * d).roundToInt()
                tv.setPadding(ph, pv, ph, pv)
                val st = android.graphics.drawable.StateListDrawable()
                st.addState(intArrayOf(android.R.attr.state_pressed), android.graphics.drawable.ColorDrawable(pressed))
                st.addState(intArrayOf(), android.graphics.drawable.ColorDrawable(0))
                tv.background = st
                tv.setOnClickListener {
                    dismissedKey = sel?.key
                    removeViews()
                    pasteInto(v, full)
                }
                box.addView(tv, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
                if (i < items.size - 1) {
                    val sep = View(activity)
                    sep.setBackgroundColor(line)
                    box.addView(sep, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, max(1, d.roundToInt())))
                }
            }
        }
        box.measure(
            View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY),
            View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)
        )
        val botLimit = visibleBottom()
        val maxH = max((120f * d).roundToInt(), min((host.height * 0.6f).roundToInt(), (botLimit - 8f * d).roundToInt()))
        val h = min(box.measuredHeight, maxH)
        val scroll = ScrollView(activity)
        scroll.isVerticalScrollBarEnabled = false
        scroll.addView(box, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        val wrap = FrameLayout(activity)
        val bg = GradientDrawable()
        bg.setColor(pal.card)
        bg.cornerRadius = 12f * d
        bg.setStroke(max(1, d.roundToInt()), pal.groove)
        wrap.background = bg
        wrap.clipToOutline = true
        wrap.elevation = 8f * d
        wrap.addView(scroll, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        val lp = FrameLayout.LayoutParams(w, h)
        lp.leftMargin = (cx - w / 2f).coerceIn(8f * d, max(8f * d, host.width - w - 8f * d)).roundToInt()
        lp.topMargin = (cy - h / 2f).coerceIn(8f * d, max(8f * d, botLimit - h)).roundToInt()
        host.addView(wrap, lp)
        listBox = wrap
    }

    // ---------------------------------------------------------------- круг

    /**
     * Круг 156×156 условных единиц (как SVG в ctxmenu.js): кольцо R=74 / r=30 (первое место — вверху по центру), в середине —
     * кнопка «Переслать в задачи» радиусом 27. Копировать, вставить и история — по 72°, а «вырезать», «ластик» и «выделить весь текст»
     * делят между собой 144° поровну (по 48°, по часовой в этом порядке), у этих трёх значки уменьшены до 0,72. Рисуется в пикселях (тень — setShadowLayer, поэтому программный слой).
     * [enabled] — по номерам ACT_*: недоступные рисуются полупрозрачными и не нажимаются; [updateEnabled] меняет их, не пересоздавая круг.
     */
    private class CircleView(
        ctx: Context,
        private val size: Int,
        private val pad: Int,
        private var enabled: BooleanArray,
        pal: QuickTaskStore.Palette,
        private val onAct: (Int) -> Unit
    ) : View(ctx) {

        private val dens = ctx.resources.displayMetrics.density
        private val k = size / 156f
        private val c = 78f
        private val outerR = 74f
        private val innerR = 30f
        private val hubR = 27f

        // части кольца: {действие, начало, конец (градусы по часовой от левого края первого места), зазор слева, зазор справа};
        // копировать, вставить и история — по 72°, а «вырезать», «ластик» и «выделить всё» делят оставшиеся 144° поровну (по 48°)
        private val layout = arrayOf(
            floatArrayOf(ACT_COPY.toFloat(), 0f, 72f, 1f, 1f),
            floatArrayOf(ACT_PASTE.toFloat(), 72f, 144f, 1f, 1f),
            floatArrayOf(ACT_CUT.toFloat(), 144f, 192f, 1f, 0.5f),
            floatArrayOf(ACT_ERASE.toFloat(), 192f, 240f, 0.5f, 0.5f),
            floatArrayOf(ACT_SELALL.toFloat(), 240f, 288f, 0.5f, 1f),
            floatArrayOf(ACT_HIST.toFloat(), 288f, 360f, 1f, 1f)
        )
        private val sectors = arrayOfNulls<Path>(ACT_COUNT)
        private val icons = arrayOfNulls<Path>(ACT_COUNT)
        private val smallIcon = BooleanArray(ACT_COUNT)
        private val eraserFill: Path = PathParser.createPathFromPathData("M9.132,6.404 L16.095,1.528 L21.831,9.72 L14.868,14.596 Z") // заливка ластика; переносится на его половину в init
        private val hubIcon: Path // стрелка «переслать» в центре
        private val hub = RectF()

        private val iconColor = ColorUtils.blendARGB(pal.accent, 0xFF000000.toInt(), 0.25f)
        private val cardColor = pal.card
        private val pressedColor = ColorUtils.blendARGB(pal.card, pal.accent, 0.30f)
        private val hubColor = ColorUtils.blendARGB(pal.card, pal.accent, 0.12f)

        private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
            setShadowLayer(3.5f * dens, 0f, 3f * dens, 0x61000000)
        }
        private val edge = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeJoin = Paint.Join.ROUND
            strokeWidth = 1.5f * k
            color = pal.accent
        }
        private val ico = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
            strokeWidth = 1.7f * k
            color = iconColor
        }
        private val icoSmall = Paint(ico).apply { strokeWidth = 1.6f * k } // значки половинок (путь уменьшен, штрих — нет)
        private val icoEraser = Paint(ico).apply { strokeWidth = 1.5f * k }
        private val icoFill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
            color = iconColor
            alpha = 64
        }

        private var downIdx = -1
        private var pressed = -1

        init {
            setLayerType(LAYER_TYPE_SOFTWARE, null)
            val m = Matrix()
            m.setScale(k, k)
            m.postTranslate(pad.toFloat(), pad.toFloat())
            val outer = RectF(c - outerR, c - outerR, c + outerR, c + outerR)
            val inner = RectF(c - innerR, c - innerR, c + innerR, c + innerR)
            for (part in layout) {
                val act = part[0].toInt()
                val a0 = -126f + part[1] + part[3]
                val sweep = part[2] - part[1] - part[3] - part[4]
                val small = part[2] - part[1] < 60f // узкие части (по 48°) — значки поменьше
                val p = Path()
                val o0 = pt(outerR, a0)
                p.moveTo(o0[0], o0[1])
                p.arcTo(outer, a0, sweep)
                val i1 = pt(innerR, a0 + sweep)
                p.lineTo(i1[0], i1[1])
                p.arcTo(inner, a0 + sweep, -sweep)
                p.close()
                p.transform(m)
                sectors[act] = p
                val sc = if (small) 0.72f else 1f
                smallIcon[act] = small
                val mp = pt((outerR + innerR) / 2f, a0 + sweep / 2f)
                val ip = iconPath(act)
                ip.transform(iconMatrix(mp[0] - 12f * sc, mp[1] - 12f * sc, sc))
                icons[act] = ip
                if (act == ACT_ERASE) eraserFill.transform(iconMatrix(mp[0] - 12f * sc, mp[1] - 12f * sc, sc))
            }
            // «Переслать в задачи» — стрелка 24×24 в центре круга
            hubIcon = iconPath(ACT_FWD)
            hubIcon.transform(iconMatrix(c - 12f, c - 12f, 1f))
            hub.set(pad + (c - hubR) * k, pad + (c - hubR) * k, pad + (c + hubR) * k, pad + (c + hubR) * k)
        }

        /** Меняет доступность частей, не пересоздавая круг (после «Выделить весь текст»). */
        fun updateEnabled(a: BooleanArray) {
            if (a.size < ACT_COUNT) return
            enabled = a
            invalidate()
        }

        private fun pt(r: Float, deg: Float): FloatArray {
            val a = Math.toRadians(deg.toDouble())
            return floatArrayOf((c + r * Math.cos(a)).toFloat(), (c + r * Math.sin(a)).toFloat())
        }

        /** Масштаб [sc] сетки 24×24 значка и перенос в точку (gx, gy) сетки круга (в px с полем под тень). */
        private fun iconMatrix(gx: Float, gy: Float, sc: Float): Matrix {
            val m = Matrix()
            m.setScale(k * sc, k * sc)
            m.postTranslate(pad + gx * k, pad + gy * k)
            return m
        }

        private fun parse(d: String): Path = PathParser.createPathFromPathData(d)

        private fun iconPath(act: Int): Path {
            val p = Path()
            when (act) {
                ACT_COPY -> {
                    p.addRoundRect(RectF(9f, 9f, 20f, 20f), 2f, 2f, Path.Direction.CW)
                    p.addPath(parse("M5 15V6a1 1 0 0 1 1-1h9"))
                }
                ACT_PASTE -> {
                    p.addPath(parse("M9 3h6v3H9z"))
                    p.addPath(parse("M8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2"))
                }
                ACT_CUT -> {
                    p.addCircle(6f, 6f, 2.6f, Path.Direction.CW)
                    p.addCircle(6f, 18f, 2.6f, Path.Direction.CW)
                    p.addPath(parse("M8 7.8L20 18"))
                    p.addPath(parse("M8 16.2L20 6"))
                }
                ACT_FWD -> {
                    p.addPath(parse("M5 12h13"))
                    p.addPath(parse("M13 6l6 6-6 6"))
                }
                ACT_ERASE -> {
                    p.addPath(parse("M2.169,11.28 L16.095,1.528 L21.831,9.72 L7.905,19.472 Z"))
                    p.addPath(parse("M9.132,6.404 L14.868,14.596"))
                    p.addPath(parse("M5,22 H19"))
                }
                ACT_SELALL -> { // рамка выделения (четыре уголка) со строками текста внутри
                    p.addPath(parse("M4 9V5a1 1 0 0 1 1-1h4"))
                    p.addPath(parse("M15 4h4a1 1 0 0 1 1 1v4"))
                    p.addPath(parse("M20 15v4a1 1 0 0 1-1 1h-4"))
                    p.addPath(parse("M9 20H5a1 1 0 0 1-1-1v-4"))
                    p.addPath(parse("M8 9.5h8"))
                    p.addPath(parse("M8 12.5h8"))
                    p.addPath(parse("M8 15.5h5"))
                }
                else -> {
                    p.addPath(parse("M3.5 12a8.5 8.5 0 1 0 2.6-6.1"))
                    p.addPath(parse("M3.5 4v4.5H8"))
                    p.addPath(parse("M12 7.5V12l3 2"))
                }
            }
            return p
        }

        override fun onDraw(canvas: Canvas) {
            for (part in layout) {
                val i = part[0].toInt()
                val on = enabled[i]
                val save = if (on) canvas.save() else canvas.saveLayerAlpha(0f, 0f, width.toFloat(), height.toFloat(), 97)
                fill.color = if (on && pressed == i) pressedColor else cardColor
                canvas.drawPath(sectors[i]!!, fill)
                canvas.drawPath(sectors[i]!!, edge)
                if (i == ACT_ERASE) { // ластик: бледная заливка резинки и штрих чуть тоньше остальных значков
                    canvas.drawPath(eraserFill, icoFill)
                    canvas.drawPath(icons[i]!!, icoEraser)
                } else {
                    canvas.drawPath(icons[i]!!, if (smallIcon[i]) icoSmall else ico)
                }
                canvas.restoreToCount(save)
            }
            val onHub = enabled[ACT_FWD]
            val save = if (onHub) canvas.save() else canvas.saveLayerAlpha(0f, 0f, width.toFloat(), height.toFloat(), 97)
            fill.color = if (onHub && pressed == ACT_FWD) pressedColor else hubColor
            canvas.drawCircle(hub.centerX(), hub.centerY(), hub.width() / 2f, fill)
            canvas.drawCircle(hub.centerX(), hub.centerY(), hub.width() / 2f, edge)
            canvas.drawPath(hubIcon, ico)
            canvas.restoreToCount(save)
        }

        /** Номер нажатой части (ACT_*): центральная «Переслать» или часть кольца, -1 — мимо (нажатие уходит странице под кругом). */
        private fun hit(x: Float, y: Float): Int {
            val gx = (x - pad) / k - c
            val gy = (y - pad) / k - c
            val dist = hypot(gx, gy)
            if (dist <= hubR + 2f) return ACT_FWD
            if (dist < innerR || dist > outerR) return -1
            var a = Math.toDegrees(atan2(gy, gx).toDouble()).toFloat()
            a = ((a + 126f) % 360f + 360f) % 360f
            return when {
                a < 72f -> ACT_COPY
                a < 144f -> ACT_PASTE
                a < 192f -> ACT_CUT
                a < 240f -> ACT_ERASE
                a < 288f -> ACT_SELALL
                else -> ACT_HIST
            }
        }

        override fun onTouchEvent(e: MotionEvent): Boolean {
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    val i = hit(e.x, e.y)
                    if (i < 0) return false
                    downIdx = i
                    pressed = i
                    invalidate()
                    return true
                }
                MotionEvent.ACTION_MOVE -> {
                    if (downIdx >= 0 && pressed != -1 && hit(e.x, e.y) != downIdx) {
                        pressed = -1
                        invalidate()
                    }
                    return downIdx >= 0
                }
                MotionEvent.ACTION_UP -> {
                    val was = downIdx
                    val fire = was >= 0 && hit(e.x, e.y) == was && enabled[was]
                    downIdx = -1
                    pressed = -1
                    invalidate()
                    if (fire) onAct(was)
                    return was >= 0
                }
                MotionEvent.ACTION_CANCEL -> {
                    downIdx = -1
                    pressed = -1
                    invalidate()
                    return true
                }
            }
            return false
        }
    }
}
