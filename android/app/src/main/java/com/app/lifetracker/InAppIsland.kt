package com.app.lifetracker
// Версия: 31.0 (11.12) — остров снова не нажимался при открытом приложении (рисовался, но касания не доходили). Вероятная причина: его окно было TYPE_APPLICATION_OVERLAY, а у Xiaomi/HyperOS окна SystemUI (строка состояния, жест шторки) лежат выше таких окон и могут забирать касания у самого верха экрана, где стоит капсула. Теперь, когда подключена служба доступности «LifeTracker: автоматизация», окно острова (и кружки) ставится окном службы TYPE_ACCESSIBILITY_OVERLAY: оно выше строки состояния и всех окон «поверх всех», разрешение «Поверх других приложений» ему не нужно. Служба не включена — всё как раньше (окно «поверх всех»). Окно переставляется само при подключении и отключении службы (журнал «bg»). Новое: приложение просит включить службу доступности (`askAccessibilityOnce`): при открытом приложении показывает подсказку и открывает настройки доступности, не чаще раза в сутки и сразу после обновления APK; пока не выдано «Поверх других приложений», не спрашивает (сначала просится оно). Откат: InAppIsland.kt 30.6.
// Версия: 30.6 (11.12) — убрана временная проверка «остров не раскрывается в приложении» (`probe`): всплывающее сообщение при нажатии на остров в открытом приложении больше не показывается (журнал `dlog` остался). Откат: InAppIsland.kt 30.5.
// Версия: 30.5 (10.12) — ВРЕМЕННАЯ проверка «остров не раскрывается в приложении»: при открытом приложении после нажатия всплывает сообщение, что получил остров (`probe`). Откат: InAppIsland.kt 30.4.
// Версия: 30.5 (20.12) — пока свёрнутое приложение держит видео из карточки задачи через [SiteMedia] ([AppVideo.heldBySite]), карточка «видео сайта» не рисуется — остаётся одна карточка [AppVideo] (с местом в ролике). Откат: InAppIsland.kt 30.4.
// Версия: 30.4 (10.12) — видео из заметок и задач (плеер заметки, окно просмотра задачи; [AppVideo]) на острове: карточка «видео» с названием файла, «Заметки/Задачи · играет/пауза · место / длина»; справа на капсуле — место в ролике, кнопки «Пауза/Играть» и «Стоп» ведут в страницу. Нажатие на карточку открывает вкладку заметок. Видео вкладок-сайтов ([SiteMedia]) без изменений. Откат: InAppIsland.kt 30.3.
// Версия: 30.3 (09.12) — «в приложении остров не раскрывается, вне приложения раскрывается»: убраны все различия между островом при открытом приложении и при свёрнутом. (1) Вырез камеры берётся одним способом — запомненный (`loadCutout`), как у свёрнутого острова; живой из WindowInsets — только если запомненного нет (раньше при открытом приложении остров зависел от каждой выдачи WindowInsets: пропавший на миг вырез сносил окно и сбрасывал раскрытие, `hideAfterCutoutLoss`). (2) Потеря выреза больше не прячет остров вслепую — остров пересчитывается тем же `refresh`, что и всегда. (3) При выходе приложения на экран окно острова ставится заново (как после «свернуть»), чтобы оно было выше всех окон и получало касания. (4) Журнал «bg»: строка «окно приложения получило касание у верха» с состоянием острова — по ней видно, куда уходят нажатия, если остров всё ещё не раскрывается. Откат: InAppIsland.kt 30.2.
// Версия: 30.2 (09.12) — большой экран: капсула острова снова не выше строки состояния (высота и отступ сверху — `FloatingClockView.islandMetrics`, как у часов), крупный шрифт ограничен высотой капсулы, а не наоборот. Откат: InAppIsland.kt 30.1.
// Версия: 30.1 (09.12)
// Версия: 29.0 (07.12) — структурная правка: остров показывается на планшетах и других больших экранах (наименьшая сторона ≥ 600 dp), где нет выреза камеры сверху: раньше без выреза `refresh` прятал остров, а строка состояния там есть. Теперь вместо выреза берётся «виртуальный» — точка по центру верха экрана (`isLargeScreen`, `virtualCutout`); капсула считается как на телефоне (`designW`: ширина не больше 440 dp, а не от ширины планшета), середина под камеру узкая (камеры нет). На телефонах поведение прежнее. Откат: InAppIsland.kt 28.0.
// Версия: +слияние (03.12) — свёрнутая капсула сообщает своё место в [IslandMerge]; когда к ней вплотную стоят плавающие часы (стиль «Остров»), обращённый к ним край капсулы плавно становится прямым (`setMerge`, `applyPillCorners`). Откат: убрать вызовы IslandMerge/publishMerge и вернуть `pill.background = GradientDrawable().apply { setColor(Color.BLACK); cornerRadius = h / 2f }`.
// Версия: 28.0 (02.12) — умная очередь острова ([IslandQueue]): порядок по приоритету (сигналы «Открыть»/звенящий таймер → ждущий человека агент → помодоро → таймеры → тренировка → секундомер → играющие музыка и видео → агент → загрузки → пауза); при ключевых событиях (агент стартовал / закоммитил, файл скачан, фаза помодоро) занятие выходит в капсулу на 3–4 с и возвращается; ручной выбор (смахивание, кружок, карточка) возврата не вызывает. Убраны `frontKey` и `orderItems`, сортировка в `collectItems`. Откат: InAppIsland.kt 27.0.
// Версия: 27.0 (01.12) — остров не нажимался при открытом приложении, хотя рисовался и обновлялся: его окно «поверх всех» переставало получать касания, и они доставались окну приложения под ним (свёрнутое приложение — работало, окна под островом нет). Логика острова (`trackTap`, `healCollapsed`) тут ни при чём, поэтому прежние правки не помогали. Теперь: (1) `onActivityTouch` — касание по плашке, дошедшее до окна приложения, обрабатывает сам остров (то же нажатие и смахивание, что в `trackTap`); (2) после него окно острова пересоздаётся (`recreateWindow`) и встаёт выше остальных; (3) окно острова принимает разделённые касания (FLAG_SPLIT_TOUCH): второй палец не глушит остров; (4) в журнал «bg» — строка «касание дошло до окна приложения». Откат: InAppIsland.kt 26.6.
// Версия: 26.6 (01.12) — остров не нажимался после запуска нового агента, пока приложение не свернёшь и не развернёшь: (1) при появлении нового агента окно острова поднимается выше всех окон «поверх всех» (`raiseSoon`, отложенно — не внутри собственного тапа, чтобы не рвать жест); (2) самолечение свёрнутой плашки (`healCollapsed`): не раскрыта и не движется, а прогресс/карточка/прозрачность плашки/размер окна не в исходном состоянии — приводятся в исходное, как при сворачивании приложения; (3) журнал нажатий: в строке DOWN причина (`why=`), состояние карточки и прозрачность плашки. Откат: InAppIsland.kt 26.5.
// Версия: 26.5 (01.12) — агент Claude ждёт человека (задал вопрос / кончились токены — крестик / остановился на «Далее» / ошибка): остров занимает капсулу первым, при появлении такого занятия поднимается выше окна видео (`raiseToTop`) и остаётся на экране, даже когда играет полноэкранное видео сайта или экран повёрнут в альбомный (вместо «прятаться» — капсула по центру сверху, размер как в портрете). Откат: InAppIsland.kt 26.4.
// Версия: 26.4 (30.11) — разрешение «Поверх других приложений»: вместо окна с кнопками («Открыть настройки», «Общий экран», «Позже») приложение само открывает страницу разрешений именно этого приложения; повтор — по-прежнему не чаще раза в 12 часов и сразу после обновления APK; параметр `standard` у `openOverlaySettings` убран. Откат: InAppIsland.kt 26.3.
// Версия: 26.3 (29.11) — журнал нажатий на остров (`dlog` → журнал «bg» через SiteMedia.log): что решили DOWN/UP, состояние окна, исключения при раскрытии; `expand` больше не залипает в «раскрыта», если отрисовка карточки упала. Откат: InAppIsland.kt 26.2.
// Версия: 26.2 (29.11) — Claude задал вопрос: у запуска агента состояние ST_ASK — справа от камеры голубой кружок с «?», нажатие по нему открывает вкладку Claude этого агента (где ждёт вопрос); такое занятие встаёт в капсуле первым (`Item.urgent`). Откат: InAppIsland.kt 26.1.
// Версия: 26.1 (28.11) — карточка агента: круглая кнопка-петля «автопродление» у остановленной задачи (токены кончились / «Далее»): нажатие включает и выключает AgentRuns.autoRenew, в строке карточки — когда продолжу. Откат: InAppIsland.kt 26.0.
// Версия: 26.0 (28.11)
// Версия: 25.1 (25.11) — нажатия на остров внутри приложения: плавающее окно видео (FloatingVideo) создаётся позже острова и лежало выше него — перекрывало капсулу/карточку и забирало тапы; теперь после показа окна видео остров поднимается выше (`raiseOverlay`); тап по капсуле не теряется во время анимации сворачивания и при «залипшем» состоянии «раскрыта». Откат: InAppIsland.kt 25.0.
// Версия: 25.1 (28.11) — карточка агента Claude открывает именно ту вкладку Claude, где работает агент (`Item.tabKey` = `set2s_10` или `set2s_10_<id>`, `tabKeyOf`), на любом шаге; «Обычная задача» — без цифры шага в кольце. Откат: InAppIsland.kt 25.0.
// Версия: 25.0 (25.11) — занятие «агент Claude» (`K_AGENT`, `agentItem`; ТЗ TASK_AGENT_ISLAND.md): номер агента слева от камеры, кольцо шага 1–4 справа (`pillRing`, `Item.ringFn`), карточка с шагом и подробностью, нажатие открывает вкладку Claude. Откат: InAppIsland.kt 24.3.
// Версия: 24.3 (22.11) — разрешение «Поверх других приложений»: на Xiaomi/Redmi/POCO кнопка открывает страницу разрешений именно этого приложения (редактор MIUI/HyperOS), а не общий список; запрос показывается сразу после обновления APK (не ждёт 12 часов); в запросе добавлена кнопка «Общий экран». Откат: InAppIsland.kt 24.2.
// Версия: 24.2 (22.11) — этап 5: у загрузки-обновления в капсуле имя `title` («Обновление приложения» / «Обновление веб-части»). Откат: InAppIsland.kt 24.1.
// Версия: 24.2 (22.11) — у скачанного файла вместо «Готово» — «Открыть»: нажатие открывает файл и убирает плашку, не нажали за 10 с — плашка исчезает. Откат: InAppIsland.kt 24.1.
// Версия: 24.1 (22.11) — «Готово» у загрузки показывает, куда сохранён файл: «→ Загрузки» / «→ <папка>» или пометку «Папка недоступна — сохранено в «Загрузки»» (ТЗ 7.2, этап 4). Откат: InAppIsland.kt 24.0.
// Версия: 24.0 (21.11) — занятие «загрузка файла» (`K_DOWNLOAD`, `downloadItem`; ТЗ TZ_downloads.md, этап 1); порядок занятий задаёт `IslandOrder` (помодоро → музыка → видео → загрузки → таймеры → секундомер → тренировка); ряд значков карточки листается вбок (`stripScroll`). Откат: InAppIsland.kt 23.1.
// Версия: 23.1 (15.11)

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.view.Surface
import android.graphics.PixelFormat
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.view.WindowManager
import android.graphics.Color
import android.graphics.Rect
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.Choreographer
import android.os.SystemClock
import android.view.animation.AccelerateDecelerateInterpolator
import android.view.animation.OvershootInterpolator
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint

// Виды занятий на плашке; порядок на плашке задаёт IslandQueue (первое — в капсуле, остальные — в раскрытой карточке).
private const val K_POMO = IslandOrder.KIND_POMO
private const val K_TIMER = IslandOrder.KIND_TIMER
private const val K_SW = IslandOrder.KIND_SW
private const val K_MUSIC = IslandOrder.KIND_MUSIC
private const val K_VIDEO = IslandOrder.KIND_VIDEO
private const val K_WORKOUT = IslandOrder.KIND_WORKOUT
private const val K_DOWNLOAD = IslandOrder.KIND_DOWNLOAD
private const val K_AGENT = IslandOrder.KIND_AGENT

/** Одно занятие на плашке: всё, что нужно нарисовать свёрнутую капсулу, кружок и раскрытую карточку. */
private class Item(val key: String, val kind: Int) {
    var iconKey = "" // меняется, когда значок надо перерисовать
    var iconFn: (Int) -> Bitmap = { XiaomiIsland.iconBitmap(0, it) }
    var time = "" // справа на плашке (пусто — только значок)
    var samples: List<String> = emptyList() // образцы ширины времени (цифры — «8»)
    var name = "" // название слева на плашке одного занятия (пусто — без названия)
    var big = "" // главная строка раскрытой карточки
    var sub = "" // вторая строка
    var btnKey = ""
    var btnFn: (() -> Bitmap)? = null
    var onToggle: (() -> Unit)? = null
    var onStop: (() -> Unit)? = null
    var endKey = "" // крайняя правая кнопка карточки вместо крестика «Стоп» (музыка: пауза/играть); меняется, когда её надо перерисовать
    var endFn: (() -> Bitmap)? = null
    var onEnd: (() -> Unit)? = null // null — справа обычный крестик (onStop)
    var onExtra: (() -> Unit)? = null // добавочная кнопка карточки слева от паузы (помодоро: «+5»); null — кнопки нет
    var modeKey = "" // кнопка режима вместо значка карточки (видео: фон / фон с плавающим окном); меняется, когда её надо перерисовать
    var modeFn: (() -> Bitmap)? = null
    var onMode: (() -> Unit)? = null // null — у занятия обычный значок, кнопки режима нет
    var tabKey: String? = null // вкладка, откуда запущено занятие (скачивание): нажатие на карточку открывает её
    var ringKey = "" // кольцо шага агента (справа от камеры и в карточке вместо значка); меняется, когда его надо перерисовать
    var ringFn: ((Int) -> Bitmap)? = null // null — у занятия обычное время справа
    var onRing: (() -> Unit)? = null // нажатие на кружок занятия (агент Claude: «Далее» или открыть вкладку с вопросом); null — кружок ничего не делает, нажатие раскрывает карточку как обычно
    var attn = "" // занятие требует человека (агент: вопрос, токены кончились, «Далее», ошибка): непусто — остров над видео и не прячется; значение меняется со сменой состояния
    var rank = IslandQueue.RANK_MEDIA // приоритет в очереди ([IslandQueue.baseRank]): меньше — выше
    var event = "" // ключевое событие занятия (агент стартовал / закоммитил, файл скачан, фаза помодоро): новое непустое значение выводит занятие в капсулу на `eventMs` мс
    var eventMs = 0L
    var newerFirst = false // при равном ранге выше то, что появилось позже (музыка и видео)
    var onDone: (() -> Unit)? = null // сработавший таймер: капсула висит прежнего размера, одинарное нажатие гасит вибрацию и убирает её; карточки нет

    /** Есть карточка, которая листается смахиванием: у всех занятий. Нажатием на капсулу раскрываются все ([activate]). */
    val expandable: Boolean get() = onDone == null

    /** Карточка с крупными цифрами (таймер, помодоро, секундомер, тренировка); у музыки и видео — название одной строкой. */
    val digitCard: Boolean get() = kind != K_MUSIC && kind != K_VIDEO && kind != K_AGENT
}

class InAppIsland private constructor(private val appCtx: Context) {

    companion object {
        private const val TABLET_TEXT_SCALE = 1.4f // планшет (виртуальный вырез): цифры и название в свёрнутой капсуле крупнее в столько раз; высота капсулы не меняется, растёт только ширина
        private const val MIN_TIME_SAMPLE = "8:88" // образец времени секундомера (М:СС): по нему считается наименьшая ширина свёрнутой капсулы
        private const val ASK_A11Y_EVERY_MS = 24L * 60L * 60L * 1000L // как часто повторно просить включить службу доступности
        private const val ASK_EVERY_MS = 12L * 60L * 60L * 1000L // как часто повторно просить разрешение «Поверх других приложений»
        private const val IDLE_STOP_TICKS = 20 // в фоне: столько тиков (по 0,5 с) без плашки — и цикл останавливается до следующего вызова службы

        @Volatile
        private var instance: InAppIsland? = null

        /**
         * Опорная ширина, от которой остров считает свою высоту и отступ сверху ([layoutFor]: высота = 0,0878 · ширина,
         * отступ = max(2 dp, 0,0077 · ширина)). Если остров уже раскладывался — берётся ровно та ширина, по которой он нарисован;
         * иначе считается так же: наименьшая сторона экрана, а на большом экране без выреза (планшет) — не больше 440 dp.
         * Плавающие часы берут её, чтобы их высота совпадала с высотой острова на любом экране.
         */
        fun designWidthPx(ctx: Context): Int {
            val w = instance?.scrW ?: 0
            if (w > 0) return w
            val dm = ctx.applicationContext.resources.displayMetrics
            val base = min(dm.widthPixels, dm.heightPixels)
            val large = try {
                ctx.applicationContext.resources.configuration.smallestScreenWidthDp >= 600
            } catch (e: Exception) {
                false
            }
            return if (large) min(base, (440f * dm.density).roundToInt()) else base
        }

        /** Единственная плашка процесса. Зовётся только из главного потока (создаёт View). */
        fun get(ctx: Context): InAppIsland {
            instance?.let { return it }
            val i = InAppIsland(ctx.applicationContext)
            instance = i
            return i
        }

        /**
         * Экран разрешения «Поверх других приложений». На Xiaomi/Redmi/POCO (HyperOS) общий экран открывается списком всех приложений,
         * поэтому сначала — редактор разрешений именно этого приложения; дальше — стандартный экран, запасной — сведения о приложении.
         */
        fun openOverlaySettings(ctx: Context) {
            val maker = Build.MANUFACTURER ?: ""
            if ((maker.equals("xiaomi", true) || maker.equals("redmi", true) || maker.equals("poco", true))) {
                try {
                    ctx.startActivity(
                        Intent("miui.intent.action.APP_PERM_EDITOR").apply {
                            setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
                            putExtra("extra_pkgname", ctx.packageName)
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        }
                    )
                    return
                } catch (e: Exception) {
                    // редактор недоступен в этой версии оболочки — стандартный экран ниже
                }
            }
            try {
                ctx.startActivity(
                    Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + ctx.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
            } catch (e: Exception) {
                try {
                    ctx.startActivity(
                        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    )
                } catch (e2: Exception) {
                }
            }
        }

        /**
         * Из FloatingVideo после показа его окна (главный поток): окно видео — отдельное окно «поверх всех», созданное позже плашки,
         * поэтому лежит выше неё и перехватывает нажатия там, где перекрывает капсулу или раскрытую карточку. Плашка поднимается выше.
         */
        fun raiseOverlay() {
            val i = instance ?: return
            Handler(Looper.getMainLooper()).post {
                try {
                    i.raiseToTop()
                } catch (e: Exception) {
                    // плашка — украшение
                }
            }
        }

        /**
         * Из служб таймера, помодоро и секундомера (любой поток): системный остров выключен — запускает цикл плашки, даже если
         * приложение не открыто (ярлык «Секундомер», службы переднего плана держат процесс). Включён — ничего не делает.
         */
        fun ensureBackground(ctx: Context) {
            val app = ctx.applicationContext
            if (IslandSettings.systemEnabled(app)) return
            Handler(Looper.getMainLooper()).post {
                try {
                    get(app).startBackground()
                } catch (e: Exception) {
                    // плашка — украшение
                }
            }
        }
    }

    /** Приложение на экране (между onResume и onPause MainActivity) — тогда есть Activity; в фоне и без приложения — null. */
    private var activity: Activity? = null

    private val handler = Handler(Looper.getMainLooper())
    private val density = appCtx.resources.displayMetrics.density

    // Корень окна: тап распознаётся здесь (trackTap), а не только кликом дочерней плашки — так нажатие не зависит от того,
    // дошло ли оно до вложенного View, и «залипшая» анимация/состояние раскрытия не глушат плашку.
    private val layer = object : FrameLayout(appCtx) {
        override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
            try {
                trackTap(ev)
            } catch (e: Exception) {
                // распознавание тапа — украшение: ошибка не должна ломать касания
            }
            return super.dispatchTouchEvent(ev)
        }
    }
    private val pill = LinearLayout(appCtx)
    private val pillIcon = ImageView(appCtx)
    private val pillName = TextView(appCtx)
    private val pillTime = StrokeText(appCtx) // время первого занятия (справа от камеры)
    private val pillRing = ImageView(appCtx) // кольцо шага агента вместо времени (справа от камеры)
    private var shownRing: String? = null
    private val dots = Array(1) { ImageView(appCtx) } // кружок следующего занятия справа от капсулы (один); с разрешением «Поверх других приложений» — в своём окне
    private val dotLps = arrayOfNulls<WindowManager.LayoutParams>(1)
    private val dotMode = IntArray(1) // 0 — не показан, 1 — ребёнок layer (запасной режим), 2 — своё окно
    private val dotShown = arrayOfNulls<String>(1) // что нарисовано в кружке — перерисовка только при изменении
    private val dotKeys = arrayOfNulls<String>(1) // чьё занятие в кружке
    private val card = FrameLayout(appCtx)
    private val cardContent = FrameLayout(appCtx)
    private val cardIcon = ImageView(appCtx)
    private val cardTime = StrokeText(appCtx)
    private val cardName = TextView(appCtx)
    private val pauseBtn = ImageView(appCtx)
    private val stopBtn = ImageView(appCtx)
    private val plusBtn = ImageView(appCtx) // «+5» помодоро
    private val modeBtn = ImageView(appCtx) // видео: режим «фон» / «фон с плавающим окном» — на месте значка карточки
    private val strip = LinearLayout(appCtx) // карточка с двумя и больше занятиями: ряд значков для переключения
    private val stripScroll = android.widget.HorizontalScrollView(appCtx) // ряд значков листается вбок, когда занятий так много, что значки уже не помещаются
    private val cardBar = View(appCtx) // полоска внизу карточки (при одном занятии с карточкой)
    private val cardBg = GradientDrawable().apply { setColor(Color.BLACK) }

    // геометрия плашки и карточки (px), считается в layoutFor
    private var pillLeft = 0
    private var pillShift = 0 // на сколько середина капсулы смещена вправо от камеры (px): левая половина уже правой, когда слева только значок
    private var pillLeftW = 0 // ширина левой половины капсулы (значок и название слева от камеры)
    private var pillRightW = 0 // ширина правой половины (время справа от камеры)
    private var pillTop = 0
    private var pillW = 0
    private var pillH = 0
    private var pillMaxW = 0 // самая широкая плашка (прежний размер); по содержимому ширина подгоняется вниз — fitPill/setPillWidth
    private var camGap = 0 // чёрная середина капсулы под камеру: слева от неё значок и название, справа время
    private var cardTop = 0
    private var cardW = 0
    private var cardH = 0
    private var cardR = 0f
    private var centerX = 0
    private var progress = 0f
    private var animating = false
    private var animStart = 0L
    private var animFrom = 0f
    private var animTo = 0f
    private var animDur = 1L
    private var animInterp: android.view.animation.Interpolator = AccelerateDecelerateInterpolator()
    private var winY = 0

    private var cutout: Rect? = null
    private var attached = false
    private var mode = 0 // 0 — нигде, 1 — в decorView (не нажимается), 2 — своё окно поверх всех
    private var winLp: WindowManager.LayoutParams? = null
    private var winW = 0
    private var winH = 0
    private var started = false
    private var expanded = false
    private var expandedAt = 0L
    private var builtFor: Rect? = null
    private var virtualCut = false // в этом обновлении вырез не настоящий, а виртуальный (большой экран без выреза камеры)
    private var builtVirtual = false // для какого выреза (настоящего или виртуального) собрана раскладка
    private var scrW = 0
    private var btnStep = 0 // ширина кнопки карточки с промежутком (px): на столько уже текст, когда есть кнопка «+5»
    private var cardPlus = false // в карточке показана кнопка «+5»
    private var textMaxW = 0 // предельная ширина текста раскрытой карточки музыки/видео (левее кнопок)
    private var pillCapW = 0 // предельная ширина капсулы (= pillMaxW)
    private var gapPx = 0 // зазор между значком и временем/названием

    private var curItems: List<Item> = emptyList() // занятия последнего обновления, в порядке показа ([IslandQueue.arrange])
    private val queue = IslandQueue() // порядок занятий: приоритет, выходы по событиям, ручной выбор
    private var selKey: String? = null // чьё занятие показано в раскрытой карточке
    private val shownIc = arrayOfNulls<String>(1) // что сейчас нарисовано в значке капсулы — перерисовка только при изменении
    private val shownTxt = arrayOfNulls<String>(2) // тексты капсулы (название/время)
    private var shownCardIcon: String? = null
    private var shownCardBig: String? = null
    private var shownCardSub: String? = null
    private var shownCardBtn: String? = null
    private var shownCardMode: String? = null
    private var shownCardEnd: String? = null
    private var shownStrip: String? = null
    private var cardMusicStyle: Boolean? = null
    private var tapItem: Item? = null // чьё занятие нажато (капсула — первое)
    private var cardSwiped = false
    private var swipeX = 0f
    private var swipeY = 0f
    /** Долгое нажатие (≈0,7 с) на свёрнутую капсулу любого занятия — то же, что крестик «Стоп» в карточке (`Item.onStop`), с лёгкой вибрацией. */
    private val longStopTask = Runnable {
        val m = tapItem
        if (tapArmed && m != null) {
            tapArmed = false
            try { pill.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS) } catch (e: Exception) { }
            m.onStop?.invoke()
            handler.postDelayed({ refresh() }, 150L)
            refresh()
        }
    }

    private fun dp(v: Float) = (v * density).roundToInt()

    /** Журнал нажатий на остров: попадает в журнал «bg» вместе с записями видео (пока видео играет в фоне). */
    private fun dlog(text: String) {
        try { SiteMedia.log("остров: " + text) } catch (e: Exception) { }
    }

    /** Начертание нужного веса (как у системного острова: название 400, время 700); на старых Android — обычное/жирное. */
    private fun weighted(weight: Int): Typeface =
        if (android.os.Build.VERSION.SDK_INT >= 28) Typeface.create(Typeface.DEFAULT, weight, false)
        else Typeface.create(Typeface.DEFAULT, if (weight >= 600) Typeface.BOLD else Typeface.NORMAL)

    init {
        layer.visibility = View.GONE
        pill.orientation = LinearLayout.HORIZONTAL
        pill.gravity = Gravity.CENTER_VERTICAL
        pill.isClickable = true // принимает касание (ACTION_UP дойдёт до окна); само раскрытие — trackTap
        layer.setOnTouchListener { _, e -> onLayerTouch(e) }
        pillName.apply {
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        }
        for (t in listOf(pillTime)) {
            t.setTextColor(Color.WHITE)
            t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            t.typeface = Typeface.DEFAULT
            t.letterSpacing = 0.08f
            t.maxLines = 1
        }
        for (i in dots.indices) {
            val d = dots[i]
            d.background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(Color.BLACK) }
            d.scaleType = ImageView.ScaleType.FIT_CENTER
            d.setOnClickListener {
                val k = dotKeys[i]
                curItems.firstOrNull { m -> m.key == k }?.let { m -> onCircleTap(m) }
            }
        }

        card.visibility = View.GONE
        card.background = cardBg
        card.isClickable = true // не пропускает нажатия на страницу под карточкой; нажатие мимо кнопок сворачивает
        // нажатие на карточку (мимо кнопок) открывает вкладку занятия — помодоро, музыка, видео, тренировка (`tabKeyOf`); у таймеров и секундомера вкладки нет, нажатие ничего не делает
        card.setOnClickListener {
            if (!cardSwiped && expanded && !animating) {
                val key = selItem()?.let { tabKeyOf(it) }
                if (key != null) {
                    collapse()
                    openTab(key)
                }
            }
        }
        // Смахивание по карточке влево/вправо — переключение между занятиями (кнопки и значки внизу получают нажатия сами).
        card.setOnTouchListener { _, e ->
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    swipeX = e.x
                    swipeY = e.y
                    cardSwiped = false
                }
                MotionEvent.ACTION_UP -> {
                    val dx = e.x - swipeX
                    val dy = e.y - swipeY
                    cardSwiped = abs(dx) > tapSlop || abs(dy) > tapSlop // смахивание — не нажатие: вкладку не открываем
                    if (expanded && !animating && abs(dx) > scrW * 0.1f && abs(dx) > abs(dy) * 1.5f) stepCard(if (dx < 0) 1 else -1)
                }
            }
            false
        }
        cardTime.apply {
            setTextColor(Color.WHITE)
            maxLines = 1
        }
        cardName.apply {
            setTextColor(0xFF8A8A8A.toInt())
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        }
        pauseBtn.setOnClickListener { onPauseClick() }
        cardIcon.setOnClickListener { onRingClick() }
        cardIcon.isClickable = false // нажимается только у занятия с onRing (bindCard), иначе нажатие по значку, как и раньше, открывает вкладку
        plusBtn.setImageBitmap(XiaomiIsland.pomoButtonBitmap(2))
        plusBtn.setOnClickListener { onExtraClick() }
        modeBtn.setOnClickListener { onModeClick() }
        stopBtn.apply {
            setImageBitmap(XiaomiIsland.crossBitmap())
            setOnClickListener { onStopClick() }
        }
        strip.orientation = LinearLayout.HORIZONTAL
        strip.gravity = Gravity.CENTER
        stripScroll.visibility = View.GONE
        cardBar.background = GradientDrawable().apply { setColor(0xFF3A3A3A.toInt()) }
        card.addView(cardContent)
        layer.addView(card)
        layer.addView(pill) // плашка выше карточки: её значок и текст проявляются/гаснут поверх, а не появляются рывком
    }

    /** Рамка выреза камеры (координаты окна) из WindowInsets; null — выреза сверху нет. */
    fun setCutout(rect: Rect?) {
        if (rect != null) {
            handler.removeCallbacks(hideAfterCutoutLoss)
            cutout = rect
            saveCutout(rect)
            return
        }
        // При открытии приложения и смене режима панелей WindowInsets приходят заново и вырез на миг может пропасть:
        // убирать окно сразу нельзя — плашка мигает. Реально пропавший вырез (поворот) убираем через паузу.
        if (cutout != null) {
            handler.removeCallbacks(hideAfterCutoutLoss)
            handler.postDelayed(hideAfterCutoutLoss, 400L)
        }
    }

    private val hideAfterCutoutLoss = Runnable {
        cutout = null
        // Прятать остров вслепую нельзя: окно сносится и раскрытая карточка сбрасывается. Решает `refresh`: вырез берётся запомненный
        // (как у свёрнутого острова), а если и его нет — остров прячется там же.
        try { refresh() } catch (e: Exception) { hide() }
    }

    fun start() {
        if (started) return
        started = true
        idleTicks = 0
        handler.post(tick)
    }

    fun stop() {
        started = false
        handler.removeCallbacks(tick)
        handler.removeCallbacks(hideAfterCutoutLoss)
        hide()
    }

    /** MainActivity.onResume: приложение на экране — плашка работает как всегда (и привязана к его окну в запасном режиме). */
    fun setActivity(a: Activity?) {
        if (activity === a) return
        val comingToScreen = activity == null && a != null
        if (attached && mode == 1) detach() // запасное место — decorView прежней Activity
        activity = a
        // Приложение вышло на экран: окно острова ставится заново — как после «свернуть», когда остров нажимался. Новое окно выше всех
        // остальных окон «поверх всех» и получает свой канал касаний; в покое (не раскрыт и не движется) этого не видно.
        if (comingToScreen && attached && mode == 2 && !expanded && !animating) {
            handler.post {
                try {
                    if (attached && mode == 2 && !expanded && !animating) {
                        dlog("приложение на экране: окно острова ставится заново")
                        detach()
                        refresh()
                    }
                } catch (e: Exception) {
                    // следующий тик поставит окно заново
                }
            }
        }
    }

    /** MainActivity.onPause: системный остров включён — плашка уходит вместе с приложением; выключен — остаётся поверх других приложений. */
    fun onActivityPaused(a: Activity) {
        if (activity !== a) return
        setActivity(null)
        if (!backgroundWanted()) stop()
    }

    /** Из служб ([ensureBackground]): приложение не на экране, системный остров выключен — крутим цикл плашки сами. */
    private fun startBackground() {
        if (activity == null && backgroundWanted()) start()
    }

    /** Свёрнутое приложение показывает плашку, только если системный остров выключен и выдано «Поверх других приложений». */
    private fun backgroundWanted(): Boolean = !IslandSettings.systemEnabled(appCtx) && canOverlay()

    /** Вне приложения плашка рисуется только при обычном портретном положении экрана (вырез сохранён из портрета). */
    @Suppress("DEPRECATION")
    /** Ширина экрана в портрете: размеры острова считаются от неё и в альбомной ориентации (иначе капсула выходит огромной). */
    private fun baseW(): Int {
        val dm = appCtx.resources.displayMetrics
        return min(dm.widthPixels, dm.heightPixels)
    }

    private fun isUpright(): Boolean = try {
        appWm().defaultDisplay.rotation == Surface.ROTATION_0
    } catch (e: Exception) {
        false
    }

    private fun prefs() = appCtx.getSharedPreferences("island", Context.MODE_PRIVATE)

    /** Вырез, виденный приложением в портрете, запоминается: без приложения (служба, ярлык) WindowInsets взять неоткуда. */
    private fun saveCutout(r: Rect) {
        if (!isUpright()) return
        val key = "" + r.left + "," + r.top + "," + r.right + "," + r.bottom + "," + baseW()
        val sp = prefs()
        if (sp.getString("cut", "") == key) return
        sp.edit().putString("cut", key).apply()
    }

    private fun loadCutout(): Rect? {
        val parts = (prefs().getString("cut", null) ?: return null).split(",")
        if (parts.size != 5) return null
        val v = IntArray(5)
        for (i in 0 until 5) v[i] = parts[i].toIntOrNull() ?: return null
        if (v[4] != baseW()) return null // ширина другая (другой масштаб экрана) — вырез не тот
        return Rect(v[0], v[1], v[2], v[3])
    }

    private var idleTicks = 0
    private var needsAttn = false // сейчас есть занятие, ждущее человека (Item.attn)
    private var lastRaiseKey = "" // при какой подписи/полноэкранности остров уже поднимали
    private var lastAgentKeys = emptySet<String>() // агенты, что были в острове на прошлом обновлении: новый — повод поднять окно
    private var raisePending = false // отложенный подъём окна уже запланирован
    private var lastHeal = "" // что лечила последняя починка свёрнутой плашки (журнал — без повторов)


    private val tick = object : Runnable {
        override fun run() {
            if (!started) return
            val inBackground = activity == null
            if (inBackground && !backgroundWanted()) { // настройку включили обратно или разрешение отозвали
                stop()
                return
            }
            try {
                refresh()
            } catch (e: Exception) {
                hide() // плашка — украшение: любая ошибка не должна мешать приложению
            }
            if (inBackground) {
                // нечего показывать (таймер кончился, ландшафт): цикл не крутим вхолостую — службы запустят его снова
                if (layer.visibility == View.VISIBLE) idleTicks = 0 else if (++idleTicks > IDLE_STOP_TICKS) {
                    stop()
                    return
                }
            }
            handler.postDelayed(this, 500L)
        }
    }

    /** Окна острова стоят окном службы доступности (TYPE_ACCESSIBILITY_OVERLAY): выше строки состояния и всех окон «поверх всех». */
    private var a11y = false

    private fun appWm() = appCtx.getSystemService(Context.WINDOW_SERVICE) as WindowManager

    /** Менеджер окон для окон острова: у службы доступности (окно службы) или обычный приложения. */
    private fun wm(): WindowManager {
        if (a11y) {
            try {
                (AutomationAccessibilityService.instance?.getSystemService(Context.WINDOW_SERVICE) as? WindowManager)?.let { return it }
            } catch (e: Exception) {
                // служба отключается: окно снимется обычным менеджером
            }
        }
        return appWm()
    }

    private fun a11yConnected(): Boolean = AutomationAccessibilityService.instance != null

    /** Разрешение «Поверх других приложений» выдано (без учёта службы доступности). */
    private fun overlayGranted(): Boolean = try {
        Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(appCtx)
    } catch (e: Exception) {
        false
    }

    /** Остров может жить в своём окне: есть служба доступности или разрешение «Поверх других приложений». */
    private fun canOverlay(): Boolean = a11yConnected() || overlayGranted()

    /** Ставит слой в нужное место: своё окно поверх всех (нажимается) или, без разрешения, decorView. */
    private fun attach() {
        val want = if (canOverlay()) 2 else 1
        val wantA11y = want == 2 && a11yConnected()
        if (want == 1 && activity == null) return // без разрешения и без приложения на экране плашке негде жить
        if (attached && mode == want && a11y == wantA11y) return
        if (attached && mode == 2 && a11y != wantA11y) dlog("окно острова переставляется: служба доступности " + (if (wantA11y) "подключилась" else "отключилась"))
        detach()
        a11y = wantA11y // до addView: от него зависят менеджер окон и тип окна
        mode = want // сначала режим: от него зависят отступы и размер окна
        fixPillMargin()
        applyProgress(progress)
        try {
            if (want == 2) {
                // Окно НЕ должно быть FLAG_NOT_TOUCHABLE: с Android 12 такое окно поверх всех система принудительно делает
                // не более 80 % непрозрачным (полупрозрачная плашка). Поэтому оно принимает нажатия, а размер подгоняется под
                // плашку/карточку (см. setWindowBig), чтобы не перекрывать строку состояния и страницу вокруг.
                val flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                    WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH or WindowManager.LayoutParams.FLAG_SPLIT_TOUCH or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
                val big = expanded || animating
                val wl = WindowManager.LayoutParams(max(if (big) winW else pillW, 1), max(if (big) winH else pillH, 1), windowType(), flags, PixelFormat.TRANSLUCENT)
                wl.gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
                wl.x = if (big) 0 else pillShift
                wl.y = winY
                if (Build.VERSION.SDK_INT >= 28) wl.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                winLp = wl
                wm().addView(layer, wl)
            } else {
                val host = activity?.window?.decorView as? ViewGroup ?: return
                host.addView(
                    layer, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                )
            }
            attached = true
        } catch (e: Exception) {
            mode = 0 // окно не готово или разрешение отозвано: попробуем при следующем обновлении
        }
    }

    /**
     * Поднимает окно плашки выше остальных окон «поверх всех» (плавающее видео): порядок окон одного типа — по времени добавления,
     * поэтому окно снимается и добавляется заново с теми же параметрами. В запасном режиме (в decorView) — на верх своего родителя.
     */
    private fun raiseToTop() {
        if (!attached) return
        if (mode == 1) {
            layer.bringToFront()
            return
        }
        if (mode != 2) return
        val old = winLp ?: return
        dlog("raiseToTop: остров поднимается выше окна видео")
        val lp = WindowManager.LayoutParams()
        lp.copyFrom(old)
        try {
            wm().removeViewImmediate(layer)
            wm().addView(layer, lp)
            winLp = lp
        } catch (e: Exception) {
            attached = false // окно не встало: refresh() поставит его заново при следующем обновлении
            mode = 0
        }
    }

    /** То же, что [raiseToTop], но не сразу: вызов может идти из собственного тапа по острову (trackTap → expand → refresh), а пересоздание окна посреди жеста его рвёт. */
    private fun raiseSoon() {
        if (raisePending) return
        raisePending = true
        handler.post {
            raisePending = false
            try {
                raiseToTop()
            } catch (e: Exception) {
                // плашка — украшение
            }
        }
    }

    /**
     * Свёрнутая плашка (не раскрыта и не движется) обязана быть в исходном виде: прогресс 0, карточки не видно, плашка непрозрачна и видна,
     * окно ровно по плашке. Иначе нажатие по капсуле не распознаётся (`tapArmed` требует видимую плашку), а чинилось только сворачиванием
     * приложения (`hide()`). Здесь то же приведение в исходное — без сворачивания.
     */
    private fun healCollapsed() {
        var why = ""
        if (progress > 0.001f) { applyProgress(0f); why += " progress" }
        if (card.visibility == View.VISIBLE) { card.visibility = View.GONE; why += " card" }
        if (pill.visibility != View.VISIBLE || pill.alpha < 1f) { pill.alpha = 1f; pill.visibility = View.VISIBLE; why += " pill" }
        if (mode == 2) {
            val lp = winLp
            if (lp != null && (lp.width != max(pillW, 1) || lp.height != max(pillH, 1) || lp.x != pillShift)) { setWindowBig(false); why += " window" }
        }
        if (why.isNotEmpty() && why != lastHeal) dlog("самолечение свёрнутой плашки:$why")
        lastHeal = why
    }

    private fun detach() {
        detachDots()
        if (!attached) return
        try {
            if (mode == 2) wm().removeViewImmediate(layer) else (layer.parent as? ViewGroup)?.removeView(layer)
        } catch (e: Exception) {
        }
        attached = false
        mode = 0
        IslandMerge.setIsland(null)
    }

    private fun detachDots() {
        for (i in dots.indices) detachDot(i)
    }

    private fun detachDot(i: Int) {
        val m = dotMode[i]
        if (m == 0) return
        try {
            if (m == 2) wm().removeViewImmediate(dots[i]) else (dots[i].parent as? ViewGroup)?.removeView(dots[i])
        } catch (e: Exception) {
        }
        dotMode[i] = 0
        dotLps[i] = null
        dotShown[i] = null
    }

    /**
     * Занятия-кружки: круглой плашки справа от капсулы больше нет — список всегда пуст ([updateDots] прячет кружок).
     * К остальным занятиям ведёт раскрытая карточка (смахивание, ряд значков внизу).
     */
    @Suppress("UNUSED_PARAMETER")
    private fun circleItems(items: List<Item>): List<Item> = emptyList()


    /**
     * Нажатие на кружок: при раскрытой карточке — переключает её на это занятие; при свёрнутой капсуле — занятие из кружка
     * становится капсулой и запоминается как ручной выбор ([IslandQueue.pick]).
     */
    private fun onCircleTap(m: Item) {
        if (expanded && !animating && m.expandable) {
            selectCard(m.key)
            return
        }
        queue.pick(m.key)
        refresh()
    }

    /** Нажатие снаружи окна, попавшее в кружок: это нажатие на кружок, а не «мимо карточки». */
    private fun hitsDot(rx: Float, ry: Float): Boolean {
        val loc = IntArray(2)
        val pad = dp(4f)
        for (i in dots.indices) {
            if (dotMode[i] != 2) continue
            dots[i].getLocationOnScreen(loc)
            if (rx >= loc[0] - pad && rx <= loc[0] + dots[i].width + pad && ry >= loc[1] - pad && ry <= loc[1] + dots[i].height + pad) return true
        }
        return false
    }

    /**
     * Кружок справа от капсулы — следующее занятие ([circleItems]); остальные не видны, на кружке «+N» (сколько их ещё;
     * нажатие по кружку меняет занятия местами, см. [onCircleTap]). Рисуются в своих маленьких окнах (одно окно с капсулой пришлось бы
     * делать симметричным, и оно закрывало бы строку состояния слева); без разрешения «Поверх других приложений» — внутри layer.
     */
    private fun updateDots(items: List<Item>) {
        val circles = if (attached && pillH > 0) circleItems(items) else emptyList()
        val shown = circles.take(dots.size)
        for (i in dots.indices) {
            if (i >= shown.size) {
                detachDot(i)
                continue
            }
            val m = shown[i]
            val extra = if (i == shown.size - 1) circles.size - shown.size else 0
            val key = m.key + "|" + m.iconKey + "|" + extra
            if (key != dotShown[i]) {
                dotShown[i] = key
                var bmp = m.iconFn(96)
                if (extra > 0) bmp = withBadge(bmp, extra)
                dots[i].setImageBitmap(bmp)
            }
            dotKeys[i] = m.key
            placeDot(i, pillShift + pillW / 2 + dp(6f) + pillH / 2 + i * (pillH + dp(6f)))
        }
    }

    /** Ставит кружок i так, чтобы его центр был на x от середины капсулы. */
    private fun placeDot(i: Int, x: Int) {
        val d = dots[i]
        if (mode == 2) {
            if (dotMode[i] == 1) detachDot(i)
            val lp = dotLps[i]
            if (dotMode[i] != 2 || lp == null) {
                val flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
                val wl = WindowManager.LayoutParams(pillH, pillH, windowType(), flags, PixelFormat.TRANSLUCENT)
                wl.gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
                wl.x = x
                wl.y = winY
                if (Build.VERSION.SDK_INT >= 28) wl.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                try {
                    wm().addView(d, wl)
                    dotLps[i] = wl
                    dotMode[i] = 2
                } catch (e: Exception) {
                    dotMode[i] = 0
                }
            } else if (lp.x != x || lp.width != pillH || lp.y != winY) {
                lp.x = x
                lp.width = pillH
                lp.height = pillH
                lp.y = winY
                try {
                    wm().updateViewLayout(d, lp)
                } catch (e: Exception) {
                }
            }
        } else {
            if (dotMode[i] == 2) detachDot(i)
            val lp = d.layoutParams as? FrameLayout.LayoutParams
            if (dotMode[i] != 1 || lp == null) {
                val nl = FrameLayout.LayoutParams(pillH, pillH).apply {
                    gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
                    topMargin = pillTop
                    leftMargin = x
                }
                try {
                    layer.addView(d, nl)
                    dotMode[i] = 1
                } catch (e: Exception) {
                    dotMode[i] = 0
                }
            } else if (lp.leftMargin != x || lp.width != pillH || lp.topMargin != pillTop) {
                lp.width = pillH
                lp.height = pillH
                lp.topMargin = pillTop
                lp.leftMargin = x
                d.layoutParams = lp
            }
        }
    }

    /** Значок с белым кружком «+N» в углу: кружков больше, чем помещается справа; скрытые видны в раскрытой карточке. */
    private fun withBadge(src: Bitmap, extra: Int): Bitmap {
        val out = src.copy(Bitmap.Config.ARGB_8888, true)
        val c = Canvas(out)
        val s = out.width.toFloat()
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        p.color = Color.WHITE
        c.drawCircle(s * 0.78f, s * 0.78f, s * 0.26f, p)
        p.color = Color.BLACK
        p.typeface = Typeface.DEFAULT_BOLD
        p.textSize = s * 0.3f
        p.textAlign = Paint.Align.CENTER
        c.drawText((if (extra > 9) "9+" else "+" + extra), s * 0.78f, s * 0.78f + s * 0.1f, p)
        return out
    }

    private fun windowType(): Int =
        if (a11y) WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY
        else if (Build.VERSION.SDK_INT >= 26) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY else WindowManager.LayoutParams.TYPE_PHONE

    /**
     * Размер окна с картинкой: большое (рамка всего движения) — во время анимации и пока карточка раскрыта; маленькое —
     * ровно по свёрнутой плашке. Меняется только там, где раскладка внутри окна не меняется (при p=0 карточка и плашка
     * лежат в левом верхнем углу окна, по центру экрана), поэтому прыжков нет.
     */
    private fun setWindowBig(big: Boolean) {
        if (mode != 2 || !attached) return
        val lp = winLp ?: return
        val w = max(if (big) winW else pillW, 1)
        val h = max(if (big) winH else pillH, 1)
        val x = if (big) 0 else pillShift // свёрнутое окно сдвинуто вместе с капсулой, большое — по центру экрана (карточка по центру)
        fixPillMargin(big)
        if (lp.width == w && lp.height == h && lp.x == x) return
        lp.width = w
        lp.height = h
        lp.x = x
        try {
            wm().updateViewLayout(layer, lp)
        } catch (e: Exception) {
        }
    }

    /** Нажатия, до которых не дошли плашка и карточка: мимо раскрытой карточки (в запасе окна или снаружи) — сворачивает. */
    private fun onLayerTouch(e: MotionEvent): Boolean {
        if (mode != 2) return false
        when (e.actionMasked) {
            MotionEvent.ACTION_OUTSIDE -> if (expanded && !animating && !hitsDot(e.rawX, e.rawY)) collapse()
            MotionEvent.ACTION_DOWN -> if (expanded && !animating) collapse()
        }
        return true
    }

    private fun selItem(): Item? = curItems.firstOrNull { it.key == selKey }

    private fun onPauseClick() {
        val m = selItem() ?: return
        m.onToggle?.invoke()
        expandedAt = System.currentTimeMillis()
        if (m.kind != K_TIMER) handler.postDelayed({ refresh() }, 150L) // музыка и видео выполняют команду в другом потоке — обновляем чуть позже
        refresh()
    }

    private fun onExtraClick() {
        val m = selItem() ?: return
        m.onExtra?.invoke()
        expandedAt = System.currentTimeMillis()
        handler.postDelayed({ refresh() }, 150L)
        refresh()
    }

    private fun onModeClick() {
        val m = selItem() ?: return
        m.onMode?.invoke()
        expandedAt = System.currentTimeMillis()
        handler.postDelayed({ refresh() }, 150L)
        refresh()
    }

    /** Нажатие на кружок в раскрытой карточке (агент Claude: круг с треугольником — «Далее»). */
    private fun onRingClick() {
        val m = selItem() ?: return
        val f = m.onRing ?: return
        f()
        expandedAt = System.currentTimeMillis()
        handler.postDelayed({ refresh() }, 150L)
        refresh()
    }

    /** Нажатие на кружок свёрнутой капсулы: действие кружка вместо раскрытия карточки. */
    private fun ringTap(m: Item) {
        m.onRing?.invoke()
        handler.postDelayed({ refresh() }, 150L)
        refresh()
    }

    /** Попало ли нажатие (экранные координаты) в кружок справа от камеры в капсуле. */
    private fun hitsRing(rx: Float, ry: Float): Boolean {
        if (pillRing.visibility != View.VISIBLE || pillRing.width <= 0) return false
        val loc = IntArray(2)
        pillRing.getLocationOnScreen(loc)
        val pad = dp(6f)
        return rx >= loc[0] - pad && rx <= loc[0] + pillRing.width + pad && ry >= loc[1] - pad && ry <= loc[1] + pillRing.height + pad
    }

    private fun onStopClick() {
        val m = selItem() ?: return
        val end = m.onEnd
        if (end != null) { // справа не крестик, а своя кнопка (музыка: пауза/играть) — карточка остаётся
            end()
            expandedAt = System.currentTimeMillis()
            handler.postDelayed({ refresh() }, 150L)
            refresh()
            return
        }
        m.onStop?.invoke()
        expandedAt = System.currentTimeMillis()
        // последнее занятие с карточкой — сворачиваем сразу; иначе карточка перейдёт на соседнее при обновлении
        if (curItems.count { it.expandable } <= 1) collapse()
        handler.postDelayed({ refresh() }, 150L)
        refresh()
    }

    /** Выбрать, чьё занятие показано в раскрытой карточке (значок в ряду внизу, смахивание). */
    private fun selectCard(key: String) {
        if (key == selKey) return
        selKey = key
        expandedAt = System.currentTimeMillis()
        resetCardCache()
        refresh()
    }

    private fun stepCard(dir: Int) {
        val ex = curItems.filter { it.expandable }
        if (ex.size < 2) return
        val i = ex.indexOfFirst { it.key == selKey }.coerceAtLeast(0)
        selectCard(ex[(i + dir + ex.size) % ex.size].key)
    }

    private fun resetCardCache() {
        shownCardIcon = null
        shownCardBig = null
        shownCardSub = null
        shownCardBtn = null
        shownCardMode = null
        shownCardEnd = null
        shownStrip = null
        cardMusicStyle = null
    }

    /**
     * Просит включить службу доступности «LifeTracker: автоматизация»: с ней остров стоит окном службы — выше строки состояния — и всегда нажимается.
     * Показывает подсказку и открывает настройки доступности; не чаще раза в сутки и сразу после обновления APK. Сначала должно быть выдано
     * «Поверх других приложений» (его просит [askOverlayOnce]), чтобы две страницы настроек не открывались друг за другом.
     */
    private fun askAccessibilityOnce() {
        val act = activity ?: return // страница открывается только при открытом приложении
        if (act.isFinishing || a11yConnected() || !overlayGranted()) return
        if (AutomationAccessibilityService.isEnabledInSettings(appCtx)) return // включена, система вот-вот её соединит
        val prefs = prefs()
        val now = System.currentTimeMillis()
        val last = prefs.getLong("askedA11yAt", 0L)
        val upd = try { appCtx.packageManager.getPackageInfo(appCtx.packageName, 0).lastUpdateTime } catch (e: Exception) { 0L }
        val updated = upd != 0L && prefs.getLong("askedA11yForUpdate", 0L) != upd
        if (!updated && last in 1..now && now - last < ASK_A11Y_EVERY_MS) return
        prefs.edit().putLong("askedA11yAt", now).putLong("askedA11yForUpdate", upd).apply()
        try {
            android.widget.Toast.makeText(appCtx, "Включите службу «" + appCtx.getString(R.string.automation_service_label) + "» — тогда остров всегда нажимается", android.widget.Toast.LENGTH_LONG).show()
            appCtx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: Exception) {
        }
    }

    /**
     * Сам открывает страницу разрешения «Поверх других приложений» (на HyperOS/MIUI — «Отображение всплывающих окон»), пока его нет:
     * система время от времени его сбрасывает, а без него плашку нельзя нажать. Без вопроса и кнопок.
     * Повторно — не чаще раза в `ASK_EVERY_MS` (иначе страница открывалась бы снова и снова, пока разрешение не выдано).
     */
    private fun askOverlayOnce() {
        val act = activity ?: return // страница открывается только при открытом приложении
        if (Build.VERSION.SDK_INT < 23 || canOverlay() || act.isFinishing) return
        val prefs = prefs()
        val now = System.currentTimeMillis()
        val last = prefs.getLong("askedAt", 0L)
        val upd = try { appCtx.packageManager.getPackageInfo(appCtx.packageName, 0).lastUpdateTime } catch (e: Exception) { 0L }
        val updated = upd != 0L && prefs.getLong("askedForUpdate", 0L) != upd // приложение обновили с прошлого раза: система могла сбросить разрешение — открываем сразу
        if (!updated && last in 1..now && now - last < ASK_EVERY_MS) return
        prefs.edit().putLong("askedAt", now).putLong("askedForUpdate", upd).apply()
        try {
            openOverlaySettings(appCtx)
        } catch (e: Exception) {
        }
    }


    // ---------- слияние с плавающими часами ([IslandMerge]) ----------

    private var pillBg: GradientDrawable? = null
    private var mergeSide = 0 // какой край капсулы прямой: -1 левый, +1 правый, 0 никакой
    private var mergeF = 0f // доля выпрямления 0..1 (плавно)
    private var mergeAnim: android.animation.ValueAnimator? = null

    init {
        IslandMerge.onIsland = { side -> setMerge(side) }
    }

    /** Часы встали вплотную ([side] ≠ 0) или отошли (0): обращённый к ним край капсулы выпрямляется / возвращается в полукруг. */
    private fun setMerge(side: Int) {
        val target = if (side == 0) 0f else 1f
        if (side != 0) mergeSide = side
        mergeAnim?.cancel()
        if (mergeF == target) {
            if (target == 0f) mergeSide = 0
            applyPillCorners()
            return
        }
        val a = android.animation.ValueAnimator.ofFloat(mergeF, target)
        a.duration = 160L
        a.addUpdateListener {
            mergeF = it.animatedValue as Float
            applyPillCorners()
        }
        a.addListener(object : android.animation.AnimatorListenerAdapter() {
            override fun onAnimationEnd(an: android.animation.Animator) { if (mergeF == 0f) mergeSide = 0 }
        })
        mergeAnim = a
        a.start()
    }

    private fun applyPillCorners() {
        val bg = pillBg ?: return
        val r = pillH / 2f
        val sq = r * (1f - mergeF)
        val lr = if (mergeSide < 0) sq else r
        val rr = if (mergeSide > 0) sq else r
        bg.cornerRadii = floatArrayOf(lr, lr, rr, rr, rr, rr, lr, lr)
        pill.invalidate()
    }

    /** Сообщает координатору, где сейчас стоит свёрнутая капсула на экране; раскрыта, скрыта или движется — null (сливаться не с чем). */
    private fun publishMerge() {
        var r: Rect? = null
        try {
            if (attached && !expanded && !animating && progress <= 0.001f && curItems.isNotEmpty() &&
                layer.visibility == View.VISIBLE && pill.visibility == View.VISIBLE && pill.alpha >= 1f && pill.width > 0 && pill.height > 0
            ) {
                val loc = IntArray(2)
                pill.getLocationOnScreen(loc)
                r = Rect(loc[0], loc[1], loc[0] + pill.width, loc[1] + pill.height)
            }
        } catch (e: Exception) {
            r = null
        }
        IslandMerge.setIsland(r)
    }

    private fun hide() {
        stopAnim()
        layer.visibility = View.GONE
        expanded = false
        progress = 0f
        card.visibility = View.GONE
        pill.alpha = 1f
        pill.visibility = View.VISIBLE
        selKey = null
        curItems = emptyList()
        detachDots()
        if (mode == 2) detach() // окно поверх всех не должно оставаться и перехватывать касания
        IslandMerge.setIsland(null)
    }

    /**
     * Нажатие на капсулу (или кружок). Любое занятие раскрывается в карточку именно этого занятия; нажатие на саму карточку (мимо кнопок)
     * у помодоро, музыки, видео и тренировки открывает вкладку занятия ([openTab]), у таймеров и секундомера — ничего; долгое нажатие на капсулу любого занятия — «Стоп», см. [longStopTask].
     */
    private fun activate(m: Item) {
        val done = m.onDone
        if (done != null) { // сработавший таймер: одинарное нажатие — вибрация стихает, капсула исчезает
            done()
            handler.postDelayed({ refresh() }, 150L)
            refresh()
            return
        }
        // состояние «раскрыта», хотя карточка давно свёрнута (прервалась анимация/пересборка окна) — считаем свёрнутой
        if (expanded && !animating && progress <= 0.001f) expanded = false
        if (expanded) collapse() else expand(m.key)
    }

    /** Ключ вкладки приложения, связанной с занятием; null — вкладки нет (таймер карточки, секундомер) или её не определить. */
    private fun tabKeyOf(m: Item): String? = when (m.kind) {
        K_POMO -> "set2s_16"
        K_MUSIC -> "set2s_11"
        K_WORKOUT -> "workouts"
        K_VIDEO -> m.tabKey?.takeIf { it.isNotEmpty() } // видео из заметок и задач: вкладка задана самим занятием
            ?: SiteMedia.tabId.takeIf { it.isNotEmpty() }?.let { "utab_$it" }
        K_DOWNLOAD -> m.tabKey?.takeIf { it.isNotEmpty() }
        K_AGENT -> m.tabKey?.takeIf { it.isNotEmpty() } ?: "set2s_10" // вкладка Claude: та, где работает агент (set2s_10_<id> для добавленных вкладок ряда)
        else -> null
    }

    private fun openTab(key: String) {
        val a = activity
        if (a is MainActivity) a.openAppTab(key) else openAppOnTab(key)
    }

    /** Нажатие на карточку, когда приложение не на экране: выносим его вперёд сразу на вкладку занятия. */
    private fun openAppOnTab(key: String) {
        try {
            val i = Intent(appCtx, MainActivity::class.java)
            i.action = MainActivity.ACTION_OPEN_TAB
            i.putExtra(MainActivity.EXTRA_TAB, key)
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            appCtx.startActivity(i)
        } catch (e: Exception) {
            // запуск из фона не разрешён: приложение откроется нажатием на уведомление
        }
    }

    private var tapArmed = false
    private var swipeArmed = false // палец лёг на свёрнутую капсулу — смахивание влево/вправо листает занятия по кругу
    private var tapX = 0f
    private var tapY = 0f
    private val tapSlop = ViewConfiguration.get(appCtx).scaledTouchSlop

    private fun inPill(x: Float, y: Float): Boolean {
        if (pill.width <= 0 || pill.height <= 0) return true // раскладка ещё не прошла: всё окно — плашка
        val pad = dp(6f)
        return x >= pill.left - pad && x <= pill.right + pad && y >= pill.top - pad && y <= pill.bottom + pad
    }

    /** Анимация не дошла до конца (кадры не пришли): доводим до конечной точки, чтобы плашка снова нажималась. */
    private fun finishStuckAnim() {
        stopAnim()
        applyProgress(animTo)
        if (animTo == 0f) {
            card.visibility = View.GONE
            setWindowBig(false)
        }
    }

    /** Нажатие на свёрнутую плашку = тап (ACTION_DOWN и ACTION_UP на плашке, палец не уехал дальше порога прокрутки). */
    private fun trackTap(ev: MotionEvent) {
        when (ev.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                if (animating && SystemClock.uptimeMillis() - animStart > animDur + 500L) finishStuckAnim()
                // «раскрыта», хотя карточка давно свёрнута и не движется (прервалась анимация/пересборка окна): без этого плашка не нажималась бы вовсе
                if (expanded && !animating && progress <= 0.001f) expanded = false
                // во время сворачивания (animTo == 0) нажатие не теряется: плашка тут же раскроется снова
                tapArmed = !expanded && (!animating || animTo == 0f) && pill.visibility == View.VISIBLE && inPill(ev.x, ev.y)
                tapItem = if (tapArmed) curItems.firstOrNull() else null
                if (tapItem == null) tapArmed = false
                swipeArmed = tapArmed && curItems.size > 1
                val why = when {
                    tapArmed -> "ok"
                    expanded -> "раскрыта"
                    animating && animTo != 0f -> "анимация раскрытия"
                    pill.visibility != View.VISIBLE -> "плашка скрыта"
                    !inPill(ev.x, ev.y) -> "мимо плашки"
                    curItems.isEmpty() -> "нет занятий"
                    else -> "?"
                }
                dlog("DOWN armed=$tapArmed why=$why card=${card.visibility == View.VISIBLE} pillAlpha=${pill.alpha} item=${tapItem?.key} first=${curItems.firstOrNull()?.key} exp=$expanded anim=$animating prog=$progress pillVis=${pill.visibility == View.VISIBLE} inPill=${inPill(ev.x, ev.y)} xy=${ev.x.toInt()},${ev.y.toInt()} mode=$mode attached=$attached win=${winLp?.width}x${winLp?.height}@${winLp?.x},${winLp?.y} pill=${pill.left},${pill.top},${pill.right},${pill.bottom}")
                tapX = ev.x
                tapY = ev.y
                handler.removeCallbacks(longStopTask)
                if (tapArmed && tapItem?.onStop != null) handler.postDelayed(longStopTask, 700L)
            }
            MotionEvent.ACTION_MOVE -> if (tapArmed && (abs(ev.x - tapX) > tapSlop || abs(ev.y - tapY) > tapSlop)) {
                tapArmed = false
                handler.removeCallbacks(longStopTask)
            }
            MotionEvent.ACTION_UP -> {
                handler.removeCallbacks(longStopTask)
                val m = tapItem
                val fire = tapArmed && !expanded && (!animating || animTo == 0f) && inPill(ev.x, ev.y)
                val sdx = ev.x - tapX
                val sdy = ev.y - tapY
                val swiped = swipeArmed && !expanded && !animating && abs(sdx) > max(dp(28f), tapSlop * 2) && abs(sdx) > abs(sdy) * 1.5f
                swipeArmed = false
                if (swiped) {
                    tapArmed = false
                    stepPill(if (sdx < 0) 1 else -1)
                    return
                }
                dlog("UP fire=$fire armed=${tapArmed} item=${m?.key} exp=$expanded anim=$animating inPill=${inPill(ev.x, ev.y)}")
                tapArmed = false
                if (fire && m != null) {
                    if (m.onRing != null && hitsRing(ev.rawX, ev.rawY)) ringTap(m) else activate(m)
                }
            }
            MotionEvent.ACTION_CANCEL -> {
                dlog("CANCEL armed=$tapArmed exp=$expanded anim=$animating")
                swipeArmed = false
                handler.removeCallbacks(longStopTask)
                tapArmed = false
            }
        }
    }

    private var fbActive = false // касание, начатое на плашке, но пришедшее в окно приложения: ведёт остров сам до UP/CANCEL
    private var lastRecreateAt = 0L

    /**
     * Из MainActivity.dispatchTouchEvent (главный поток). Касание, что дошло до окна приложения, а не до окна острова, но легло на видимую
     * свёрнутую плашку, — признак, что окно острова перестало получать касания. Остров забирает такое касание сам (нажатие, смахивание,
     * долгое нажатие — всё как в [trackTap]) и после него пересоздаёт своё окно. true — касание забрано, странице его не отдавать.
     */
    fun onActivityTouch(ev: MotionEvent): Boolean {
        if (ev.actionMasked == MotionEvent.ACTION_DOWN && ev.rawY < dp(120f) && curItems.isNotEmpty()) {
            // В окно приложения (а не острова) пришло касание у самого верха, где стоит капсула: журнал показывает, почему остров его не взял.
            val loc = IntArray(2)
            try { layer.getLocationOnScreen(loc) } catch (e: Exception) { }
            dlog("окно приложения получило касание у верха: xy=${ev.rawX.toInt()},${ev.rawY.toInt()} mode=$mode attached=$attached layerVis=${layer.visibility == View.VISIBLE} layerAt=${loc[0]},${loc[1]} layer=${layer.width}x${layer.height} win=${winLp?.width}x${winLp?.height}@${winLp?.x},${winLp?.y} exp=$expanded anim=$animating pillVis=${pill.visibility == View.VISIBLE} pill=${pill.left},${pill.top},${pill.right},${pill.bottom} cutoutLive=$cutout")
        }
        if (activity == null || mode != 2 || !attached) return false
        val act = ev.actionMasked
        if (act == MotionEvent.ACTION_DOWN) {
            fbActive = false
            if (layer.visibility != View.VISIBLE || expanded || (animating && animTo != 0f) || pill.visibility != View.VISIBLE || curItems.isEmpty()) return false
            val loc = IntArray(2)
            layer.getLocationOnScreen(loc)
            if (!inPill(ev.rawX - loc[0], ev.rawY - loc[1])) return false
            fbActive = true
            dlog("касание дошло до окна приложения, не до окна острова: берём сами xy=${ev.rawX.toInt()},${ev.rawY.toInt()} win=${winLp?.width}x${winLp?.height}@${winLp?.x},${winLp?.y}")
        }
        if (!fbActive) return false
        val loc = IntArray(2)
        layer.getLocationOnScreen(loc)
        val e = MotionEvent.obtain(ev)
        try {
            e.setLocation(ev.rawX - loc[0], ev.rawY - loc[1])
            trackTap(e)
        } catch (x: Exception) {
            // распознавание — украшение
        } finally {
            e.recycle()
        }
        if (act == MotionEvent.ACTION_UP || act == MotionEvent.ACTION_CANCEL) {
            fbActive = false
            handler.post { recreateWindow() }
        }
        return true
    }

    /** Окно острова снимается и ставится заново (оно оказывается выше остальных окон «поверх всех» и получает новый канал касаний); не чаще раза в 2 с и не посреди раскрытия. */
    private fun recreateWindow() {
        val now = SystemClock.uptimeMillis()
        if (now - lastRecreateAt < 2000L || expanded || animating || mode != 2 || !attached) return
        lastRecreateAt = now
        dlog("окно острова пересоздаётся")
        try {
            detach()
            refresh()
        } catch (e: Exception) {
            // следующий тик поставит окно заново
        }
    }

    /** Смахивание по свёрнутой капсуле: влево — следующее занятие, вправо — предыдущее; по кругу (после последнего снова первое). */
    private fun stepPill(dir: Int) {
        val n = curItems.size
        if (n < 2) return
        queue.pick(curItems[if (dir > 0) 1 else n - 1].key)
        refresh()
    }

    private fun expand(key: String) {
        if (expanded) return
        expanded = true
        selKey = key
        resetCardCache()
        expandedAt = System.currentTimeMillis()
        card.visibility = View.VISIBLE
        try {
            refresh()
        } catch (e: Exception) {
            // отрисовка карточки упала: без этого остров залипал в «раскрыта» без анимации и больше не нажимался
            dlog("expand($key): исключение " + e.javaClass.simpleName + ": " + e.message + " @ " + (e.stackTrace.firstOrNull()?.toString() ?: ""))
            expanded = false
            card.visibility = View.GONE
            selKey = null
            return
        }
        dlog("expand($key): ok, items=" + curItems.size + " selFound=" + (selItem() != null))
        animateTo(1f, 420L, OvershootInterpolator(1.1f))
    }

    private fun collapse() {
        if (!expanded) return
        expanded = false
        // свёрнутой остаётся то занятие, что было в карточке (в том числе после смахивания): оно становится главным в капсуле
        val shown = selKey
        if (shown != null && curItems.any { it.key == shown }) queue.pick(shown)
        animateTo(0f, 280L, AccelerateDecelerateInterpolator())
    }

    private val frame = object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
            if (!animating) return
            val t = ((SystemClock.uptimeMillis() - animStart) / animDur.toFloat()).coerceIn(0f, 1f)
            applyProgress(animFrom + (animTo - animFrom) * animInterp.getInterpolation(t))
            if (t < 1f) {
                Choreographer.getInstance().postFrameCallback(this)
            } else {
                animating = false
                applyProgress(animTo)
                if (animTo == 0f) card.visibility = View.GONE
                if (animTo == 0f) setWindowBig(false) // свёрнуто: окно ровно по плашке
                if (animTo == 0f) pill.post { publishMerge() }
            }
        }
    }

    private fun stopAnim() {
        animating = false
        Choreographer.getInstance().removeFrameCallback(frame)
    }

    /** Анимация по кадрам экрана: не зависит от настройки «Убрать анимацию» в системе. */
    private fun animateTo(target: Float, duration: Long, interpolator: android.view.animation.Interpolator) {
        stopAnim()
        animFrom = progress
        animTo = target
        animDur = duration
        animInterp = interpolator
        animStart = SystemClock.uptimeMillis()
        animating = true
        setWindowBig(true) // на время движения окно — рамка всего движения
        Choreographer.getInstance().postFrameCallback(frame)
    }

    private fun fixPillMargin(big: Boolean = expanded || animating) {
        val lp = pill.layoutParams as? FrameLayout.LayoutParams ?: return
        lp.topMargin = if (mode == 2) 0 else pillTop // в своём окне плашка стоит у верха окна
        lp.leftMargin = if (mode == 2 && !big) 0 else pillShift // в маленьком окне сдвинуто само окно
        pill.layoutParams = lp
    }

    private fun lerp(a: Float, b: Float, p: Float) = a + (b - a) * p

    /** p = 0 — карточка точно по плашке, p = 1 — раскрыта (на отскоке p чуть больше 1). Окно не трогаем — двигаются только View внутри него. */
    private fun applyProgress(p: Float) {
        progress = p
        if (cardW == 0) return
        val w = lerp(pillW.toFloat(), cardW.toFloat(), p).roundToInt().coerceAtLeast(pillW)
        val h = lerp(pillH.toFloat(), cardH.toFloat(), p).roundToInt().coerceAtLeast(pillH)
        val top = lerp(pillTop.toFloat(), cardTop.toFloat(), p).roundToInt()
        val lp = card.layoutParams as FrameLayout.LayoutParams
        lp.width = w
        lp.height = h
        lp.gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
        lp.leftMargin = (pillShift * (1f - p.coerceIn(0f, 1f))).roundToInt() // при p = 0 карточка точно по смещённой капсуле
        lp.topMargin = top - (if (mode == 2) pillTop else 0) // в своём окне отсчёт от верха окна (он на уровне плашки)
        card.layoutParams = lp
        cardBg.cornerRadius = lerp(pillH / 2f, cardR, p.coerceIn(0f, 1f))
        cardContent.alpha = ((p - 0.3f) / 0.7f).coerceIn(0f, 1f)
        val pillAlpha = (1f - p / 0.25f).coerceIn(0f, 1f)
        pill.alpha = pillAlpha
        pill.visibility = if (pillAlpha <= 0f) View.INVISIBLE else View.VISIBLE
        if (p > 0.001f) publishMerge() // капсула раскрывается: сливаться больше не с чем
    }

    /**
     * Все занятия, которые сейчас можно показать, в порядке сборки; у каждого — приоритет `rank`, а при ключевом событии ещё `event`/`eventMs`
     * (порядок показа и выходы в капсулу решает [IslandQueue.arrange], см. [refresh]). Первое — в капсуле, остальные — в карточке (см. [bindCompact]). Музыка и видео вне приложения — только при выключенном системном острове.
     */
    private fun collectItems(): List<Item> {
        val out = ArrayList<Item>(6)
        val now = System.currentTimeMillis()
        val ctx = appCtx
        val timerInfos = CardTimers.allInfos(ctx)
        for (inf in timerInfos) {
            if (!inf.done) continue
            // сработавший таймер: тот же значок (красный) и тот же образец ширины, что у идущего, — размер капсулы не меняется
            val m = Item("t:" + inf.id, K_TIMER)
            m.iconKey = "t" + XiaomiIsland.STAGE_RED
            m.iconFn = { s -> XiaomiIsland.iconBitmap(XiaomiIsland.STAGE_RED, s) }
            m.time = XiaomiIsland.clockText(0L)
            m.samples = listOf(if (inf.totalMs >= 3_600_000L) "8:88:88" else if (inf.totalMs >= 600_000L) "88:88" else "8:88")
            m.name = inf.title
            val id = inf.id
            m.onDone = { CardTimers.silence(ctx, id) }
            m.onStop = m.onDone
            m.rank = IslandQueue.baseRank(K_TIMER, timerDone = true)
            out.add(m)
        }
        val pomo = PomodoroTimer.islandInfo(ctx)
        if (pomo != null) {
            val m = Item("pomo", K_POMO)
            val color = PomodoroTimer.colorFor(pomo, now)
            val frac = PomodoroTimer.fractionLeft(pomo)
            val glyph = if (pomo.flash) 1 else if (!pomo.running && pomo.phase != PomodoroTimer.PH_WAIT) 2 else 0
            m.iconKey = "" + color + "/" + (frac * 60f).toInt() + "/" + glyph
            m.iconFn = { s -> XiaomiIsland.pomoRingBitmap(color, frac, s, glyph) }
            m.time = PomodoroTimer.pillText(pomo)
            // образцы ширины — по длине фазы, а не «на все случаи» (запас под «+88:88» и «Готово» оставлял пустоту в середине капсулы)
            m.samples = listOf(timePattern(m.time), if (pomo.totalMs >= 3_600_000L) "8:88:88" else if (pomo.totalMs >= 600_000L) "88:88" else "8:88")
            m.big = m.time
            m.name = pomo.task // название задачи — только на свёрнутой капсуле (если указано)
            // в карточке — только «цикл N из M»; фаза называется, лишь когда это не обычная работа (перерыв, пауза, «Готово»)
            m.sub = if (pomo.phase == PomodoroTimer.PH_WORK && pomo.running && !pomo.flash) PomodoroTimer.cycleText(pomo)
            else PomodoroTimer.label(pomo) + " · " + PomodoroTimer.cycleText(pomo)
            val pomoWait = pomo.phase == PomodoroTimer.PH_WAIT
            val pomoPaused = !pomo.running || pomoWait
            m.btnKey = "" + (frac * 200f).roundToInt() + "/" + color + "/" + pomoPaused
            m.btnFn = { XiaomiIsland.pauseBitmap(frac, 0, pomoPaused, color) }
            m.onToggle = { if (pomoWait) PomodoroTimer.skip(ctx) else PomodoroTimer.togglePause(ctx) }
            m.onStop = { PomodoroTimer.stop(ctx) }
            if (!pomoWait) m.onExtra = { PomodoroTimer.plus5(ctx) } // в ожидании после перерыва продлевать нечего
            m.rank = IslandQueue.RANK_POMO
            // конец фазы («Готово») и ожидание после перерыва: короткий выход в капсулу, если помодоро сейчас не первое
            if (pomo.flash) { m.event = "flash:" + pomo.phase + ":" + pomo.cycle; m.eventMs = IslandQueue.MS_POMO_NOTICE }
            else if (pomoWait) { m.event = "wait:" + pomo.cycle; m.eventMs = IslandQueue.MS_POMO_NOTICE }
            out.add(m)
        }
        for (inf in timerInfos) {
            if (inf.done) continue
            val m = Item("t:" + inf.id, K_TIMER)
            val stage = XiaomiIsland.stageFor(inf.leftMs)
            val paused = !inf.running
            val fraction = (if (inf.totalMs > 0) inf.leftMs.toFloat() / inf.totalMs else 1f).coerceIn(0f, 1f)
            m.iconKey = "t" + stage
            m.iconFn = { s -> XiaomiIsland.iconBitmap(stage, s) }
            m.time = XiaomiIsland.clockText(inf.leftMs)
            val span = max(inf.totalMs, inf.leftMs)
            m.samples = listOf(if (span >= 3_600_000L) "8:88:88" else if (span >= 600_000L) "88:88" else "8:88")
            m.name = inf.title
            m.big = m.time
            m.sub = if (inf.running) inf.title else inf.title + " · пауза"
            m.btnKey = "" + (fraction * 200f).roundToInt() + "/" + stage + "/" + paused
            m.btnFn = { XiaomiIsland.pauseBitmap(fraction, stage, paused) }
            val id = inf.id
            m.onToggle = { if (paused) CardTimers.resume(ctx, id) else CardTimers.pause(ctx, id) }
            m.onStop = { CardTimers.cancel(ctx, id) }
            m.rank = IslandQueue.baseRank(K_TIMER, paused = paused)
            out.add(m)
        }
        val sw = StopwatchTimer.snapshot(ctx)
        if (sw != null) {
            val m = Item("sw", K_SW)
            m.iconKey = "sw" + sw.running
            m.iconFn = { s -> XiaomiIsland.stopwatchBitmap(sw.running, s) }
            m.time = XiaomiIsland.elapsedText(sw.elapsedMs)
            m.samples = listOf(timePattern(m.time))
            m.big = m.time
            m.sub = if (sw.running) "Секундомер" else "Секундомер · пауза"
            val swRun = sw.running
            m.btnKey = "sw" + swRun
            m.btnFn = { XiaomiIsland.pauseBitmap(1f, 0, !swRun, if (swRun) 0xFF1E88E5.toInt() else 0xFFFFB300.toInt()) }
            m.onToggle = {
                StopwatchTimer.togglePause(ctx)
                StopwatchService.refresh(ctx)
            }
            m.onStop = {
                StopwatchTimer.stop(ctx)
                StopwatchService.stop(ctx)
            }
            m.rank = IslandQueue.baseRank(K_SW, paused = !swRun)
            out.add(m)
        }
        val outside = activity != null || !IslandSettings.systemEnabled(ctx)
        if (MusicPlayer.active && outside) {
            val m = Item("music", K_MUSIC)
            val title = MusicPlayer.title
            val counter = MusicPlayer.counterText()
            val playing = MusicPlayer.playing
            m.iconKey = "mu" + playing
            m.iconFn = { s -> XiaomiIsland.musicIconBitmap(s, !playing) }
            m.time = counter
            m.samples = listOf(timePattern(counter))
            m.big = if (title.isBlank()) "Музыка" else title
            val parts = ArrayList<String>()
            if (MusicPlayer.folderTitle.isNotBlank()) parts.add(MusicPlayer.folderTitle)
            if (counter.isNotEmpty()) parts.add("трек " + counter.replace("/", " из "))
            parts.add(if (playing) "играет" else "пауза")
            m.sub = parts.joinToString(" · ")
            // в карточке: слева «следующий трек», справа (на месте крестика) пауза/играть; закрытие — долгим нажатием на капсулу ([longStopTask])
            m.btnKey = "munext"
            m.btnFn = { XiaomiIsland.musicButtonBitmap(3) }
            m.onToggle = { MusicPlayer.next() }
            m.endKey = "mu" + playing
            m.endFn = { XiaomiIsland.musicButtonBitmap(if (playing) 2 else 1) }
            m.onEnd = { MusicPlayer.toggle() }
            m.onStop = { MusicPlayer.close() }
            m.rank = IslandQueue.baseRank(K_MUSIC, playing = playing)
            m.newerFirst = true // играют и музыка, и видео — выше то, что включили позже
            out.add(m)
        }
        if (SiteMedia.active && outside && !AppVideo.heldBySite) {
            val m = Item("video", K_VIDEO)
            val playing = SiteMedia.playing
            val title = if (SiteMedia.title.isNotEmpty()) SiteMedia.title else "Видео"
            m.iconKey = "vi"
            m.iconFn = { s -> XiaomiIsland.videoIconBitmap(s) }
            m.big = title
            val site = SiteMedia.sub
            m.sub = (if (site.isNotBlank()) site + " · " else "") + (if (playing) "играет" else "пауза")
            m.btnKey = "vi" + playing
            m.btnFn = { XiaomiIsland.musicButtonBitmap(if (playing) 2 else 1) }
            m.onToggle = { SiteMedia.listener?.onToggle() }
            m.onStop = { SiteMedia.listener?.onClose() }
            val floatOn = IslandSettings.floatVideo(ctx)
            m.modeKey = "fl$floatOn"
            m.modeFn = { XiaomiIsland.videoModeBitmap(floatOn) }
            m.onMode = { SiteMedia.listener?.onToggleFloat() }
            m.rank = IslandQueue.baseRank(K_VIDEO, playing = playing)
            m.newerFirst = true
            out.add(m)
        }
        val appVideo = if (outside) AppVideo.snapshot(android.os.SystemClock.elapsedRealtime()) else null
        if (appVideo != null) { // видео из заметки или задачи играет в самой странице приложения (taskfiles.js)
            val m = Item("appvideo", K_VIDEO)
            val playing = appVideo.playing
            val large = isLargeScreen()
            val clock = AppVideo.pillText(appVideo, large)
            m.iconKey = "vi"
            m.iconFn = { s -> XiaomiIsland.videoIconBitmap(s) }
            m.time = clock
            val full = AppVideo.clock(appVideo.durMs) // ширина по длине ролика, чтобы капсула не «дышала»
            m.samples = if (large && appVideo.durMs > 0L) listOf(timePattern("$full/$full"))
                else listOf(timePattern(clock), if (appVideo.durMs >= 3_600_000L) "8:88:88" else "88:88")
            m.big = if (appVideo.title.isNotBlank()) appVideo.title else "Видео"
            m.sub = AppVideo.statusText(appVideo)
            m.btnKey = "vi" + playing
            m.btnFn = { XiaomiIsland.musicButtonBitmap(if (playing) 2 else 1) }
            m.onToggle = { AppVideo.command(AppVideo.CMD_TOGGLE) }
            m.onStop = { AppVideo.command(AppVideo.CMD_CLOSE) }
            m.tabKey = appVideo.tabKey.takeIf { it.isNotEmpty() }
            m.rank = IslandQueue.baseRank(K_VIDEO, playing = playing)
            m.newerFirst = true
            out.add(m)
        }
        if (outside) {
            val ws = WorkoutTracker.snapshot()
            val searching = ws.status == WorkoutTracker.ST_SEARCH
            val paused = ws.status == WorkoutTracker.ST_PAUSE
            if (searching || paused || ws.status == WorkoutTracker.ST_RUN) {
                val m = Item("workout", K_WORKOUT)
                val dot = if (paused) 1 else if (ws.status == WorkoutTracker.ST_RUN && ws.fix) 2 else 0 // 0 — красная, 1 — жёлтая, 2 — зелёная (как на острове)
                val km = WorkoutService.kmText(ws.distM)
                val total = XiaomiIsland.elapsedText(ws.totalMs)
                m.iconKey = "wk" + dot
                m.iconFn = { s -> XiaomiIsland.workoutDotBitmap(dot, s) }
                m.time = if (searching) "Поиск" else total
                m.samples = listOf(timePattern(m.time), if (ws.totalMs >= 3_600_000L) "8:88:88" else "88:88")
                m.big = if (searching) "Поиск…" else total
                m.sub = when {
                    searching -> if (ws.sat >= 0) "Найдено спутников: " + ws.sat else "Ждём сигнал GPS"
                    ws.status == WorkoutTracker.ST_RUN && !ws.fix -> "Связи нет · " + km
                    paused -> km + " · пауза"
                    else -> km
                }
                if (!searching) { // в поиске спутников пауза недоступна — только «Стоп»
                    val color = XiaomiIsland.workoutDotColor(dot)
                    m.btnKey = "wk" + dot + paused
                    m.btnFn = { XiaomiIsland.pauseBitmap(1f, 0, paused, color) }
                    m.onToggle = {
                        WorkoutTracker.togglePause()
                        WorkoutService.refresh(ctx)
                    }
                }
                m.onStop = {
                    WorkoutTracker.stop(ctx)
                    WorkoutService.refresh(ctx)
                }
                m.rank = IslandQueue.baseRank(K_WORKOUT, paused = paused)
                out.add(m)
            }
        }
        if (outside) {
            for (r in AgentRuns.visible(now)) out.add(agentItem(r, now))
            for (t in FileDownloads.islandTasks(now)) out.add(downloadItem(t, now))
        }
        return out
    }

    /**
     * Занятие «агент Claude» (ТЗ TASK_AGENT_ISLAND.md): слева от камеры номер агента, справа кольцо с номером шага 1–4
     * (1, 2 — кольцо-загрузка; 3, 4 — круговой прогресс; готово — галочка; токены кончились — крестик и «Задача не выполнена»; кончились инструменты — треугольник в круге, нажатие по кругу отправляет «Далее»; Claude задал вопрос — «?» в круге, нажатие по кругу открывает вкладку с этим чатом). Карточка: шаг и подробность одной строкой каждая, нажатие открывает
     * вкладку Claude, крестик (и долгое нажатие на капсулу) убирает плашку, не прерывая работу.
     */
    private fun agentItem(r: AgentRuns.Run, now: Long): Item {
        val id = r.id
        val m = Item("ag:$id", K_AGENT)
        m.rank = IslandQueue.RANK_AGENT
        val num = ClaudeTabs.numberOf(appCtx, r.tabId)
        val state = r.state
        val step = r.step
        val frac = r.frac
        val phase = if (state == AgentRuns.ST_RUN && frac < 0f) ((now / 500L) % 8L).toInt() else 0 // дуга кольца-загрузки сдвигается на каждом тике
        m.tabKey = if (r.tabId == ClaudeTab.MAIN_ID) "set2s_10" else "set2s_10_" + r.tabId
        m.iconKey = "a$num"
        m.iconFn = { s -> XiaomiIsland.agentBadgeBitmap(num, s) }
        m.ringKey = (if (r.plain) "p" else "") + state + "/" + step + "/" + (if (frac < 0f) -1 else (frac * 50f).roundToInt()) + "/" + phase
        m.ringFn = { s -> XiaomiIsland.agentRingBitmap(step, frac, state, s, phase, r.plain) }
        m.big = AgentRuns.title(r)
        m.sub = AgentRuns.detail(r, num, now)
        m.onStop = { AgentRuns.dismiss(id) }
        if (state == AgentRuns.ST_NEXT) m.onRing = { ClaudeTabs.continueAgent(r.tabId) } // круг с треугольником: «Далее» в чат этого агента
        if (state == AgentRuns.ST_ASK || state == AgentRuns.ST_NEXT || state == AgentRuns.ST_NO_TOKENS || state == AgentRuns.ST_ERROR) {
            m.attn = "$id:$state"
            m.rank = IslandQueue.RANK_ATTN // вопрос / «Далее» / токены кончились / ошибка: капсула первой и остаётся сверху, пока человек не решит; остров над видео; выходы по событиям его не перебивают
        } else if (state == AgentRuns.ST_RUN && now - r.startedAt < IslandQueue.EVENT_WINDOW_MS) {
            m.event = "start" // агент стартовал: на 4 с выходит вперёд
            m.eventMs = IslandQueue.MS_AGENT_START
        } else if ((state == AgentRuns.ST_DONE || state == AgentRuns.ST_NOTHING) && now - r.finishedAt < IslandQueue.EVENT_WINDOW_MS) {
            m.event = "done" // шаг 4: закоммитил (или коммитить было нечего) — на 3 с вперёд
            m.eventMs = IslandQueue.MS_AGENT_DONE
        }
        if (state == AgentRuns.ST_ASK) { // круг с «?»: открыть вкладку Claude этого агента — там чат, в котором Claude ждёт ответа
            val tab = m.tabKey
            if (!tab.isNullOrEmpty()) m.onRing = {
                collapse() // из раскрытой карточки: сначала сворачиваем, затем переходим в приложение
                openTab(tab)
            }
        }
        // круглая кнопка-петля «автопродление» у остановленной задачи (токены / инструменты): горит — продолжу сам, не горит — только руками
        if (state == AgentRuns.ST_NO_TOKENS || (state == AgentRuns.ST_NEXT && !r.plain)) {
            val renewOn = r.autoRenew
            m.btnKey = "ar" + renewOn
            m.btnFn = { XiaomiIsland.renewBitmap(renewOn) }
            m.onToggle = { AgentRuns.setAutoRenew(id, !r.autoRenew) }
        }
        return m
    }

    /** Открыть скачанный файл приложением по умолчанию; нет подходящей программы — короткое сообщение. */
    private fun openDownloaded(t: DownloadTask) {
        val i = DownloadTarget.viewIntent(t) ?: return
        try {
            appCtx.startActivity(i)
        } catch (e: Exception) {
            try { android.widget.Toast.makeText(appCtx, "Нет приложения, которое откроет этот файл", android.widget.Toast.LENGTH_SHORT).show() } catch (e2: Exception) { }
        }
    }

    /** Занятие «загрузка файла» (ТЗ скачивания, 7.1): капсула — значок с кольцом, имя файла и процент; карточка — прогресс, скорость, потоки. */
    private fun downloadItem(t: DownloadTask, now: Long): Item {
        val ctx = appCtx
        val id = t.id
        val m = Item("dl:" + t.id, K_DOWNLOAD)
        m.rank = IslandQueue.RANK_DOWNLOAD
        m.tabKey = t.originTab
        m.name = t.title.ifEmpty { t.fileName } // обновления — «Обновление приложения» / «Обновление веб-части»
        val total = t.totalBytes
        val done = t.doneBytes
        val pct = DownloadLogic.percent(done, total)
        val frac = if (pct >= 0) pct / 100f else 1f
        val canOpen = t.state == DlState.DONE && t.openUri.isNotEmpty()
        val doneWord = if (canOpen) "Открыть" else "Готово"
        m.samples = if (total > 0) listOf("88 %", "100 %", doneWord) else listOf("888 МБ", doneWord)
        if (t.state == DlState.DONE) {
            m.iconKey = "dl-done"
            m.iconFn = { s -> XiaomiIsland.downloadIconBitmap(1f, s, 1) }
            m.time = doneWord
            m.big = m.time
            m.sub = if (t.targetNote.isNotEmpty()) t.targetNote else if (t.targetLabel.isNotEmpty()) "→ " + t.targetLabel else t.title.ifEmpty { t.fileName }
            val dismiss: () -> Unit = { FileDownloads.dismiss(ctx, id) }
            // нажатие на «Открыть»: файл открывается и плашка убирается; не нажали — плашка исчезает сама через FileDownloads.OPEN_HOLD_MS
            val open: () -> Unit = { openDownloaded(t); dismiss() }
            m.onDone = if (canOpen) open else dismiss
            m.onStop = dismiss
            if (canOpen) {
                m.rank = IslandQueue.RANK_OPEN // на «Открыть» есть 10 с: важнее агента и всего остального, а когда время выйдет — остров вернётся к прежнему
            } else {
                m.event = "done" // «Готово» без кнопки: короткий выход
                m.eventMs = IslandQueue.MS_DL_DONE
            }
            return m
        }
        val failed = t.state == DlState.FAILED
        if (failed) {
            m.event = "fail" // ошибка скачивания: один короткий выход
            m.eventMs = IslandQueue.MS_DL_FAIL
        }
        m.iconKey = "dl" + (if (pct >= 0) pct / 2 else -1) + (if (failed) "e" else "")
        m.iconFn = { s -> XiaomiIsland.downloadIconBitmap(if (pct >= 0) frac else 0f, s, if (failed) 2 else 0) }
        m.time = if (failed) "Ошибка" else if (pct >= 0) "$pct %" else DownloadLogic.formatSize(done)
        m.big = m.time
        val parts = ArrayList<String>()
        when (t.state) {
            DlState.QUEUED -> parts.add("в очереди")
            DlState.WAITING_NET -> parts.add("Нет сети · ждём")
            DlState.FAILED -> parts.add(t.error.ifEmpty { "Ошибка скачивания" })
            else -> {
                if (t.copying) parts.add("копирование…") else parts.add(DownloadLogic.formatProgress(done, total))
                if (t.state == DlState.PAUSED) parts.add("пауза")
                else if (!t.copying) {
                    if (t.speed > 0) parts.add(DownloadLogic.formatSpeed(t.speed))
                    if (t.mode == DlMode.MULTI && t.note.isEmpty()) parts.add(DownloadLogic.threadsText(t.activeThreads))
                }
                if (t.note.isNotEmpty()) parts.add(t.note)
            }
        }
        m.sub = parts.joinToString(" · ")
        val color = XiaomiIsland.DOWNLOAD_COLOR
        if (failed) {
            m.btnKey = "dl-retry"
            m.btnFn = { XiaomiIsland.pauseBitmap(1f, 0, true, 0xFFE53935.toInt()) }
            m.onToggle = { FileDownloads.retry(ctx, id) }
        } else if (t.state == DlState.PAUSED) {
            m.btnKey = "dl-play" + (frac * 200f).roundToInt()
            m.btnFn = { XiaomiIsland.pauseBitmap(frac, 0, true, color) }
            m.onToggle = { FileDownloads.resume(ctx, id) }
        } else if (t.canPause) {
            m.btnKey = "dl-pause" + (frac * 200f).roundToInt()
            m.btnFn = { XiaomiIsland.pauseBitmap(frac, 0, false, color) }
            m.onToggle = { FileDownloads.pause(ctx, id) }
        }
        m.onStop = { FileDownloads.cancel(ctx, id) }
        return m
    }

    /** Вырез для альбомной ориентации и полноэкранного видео: портретный (запомненный) вырез, поставленный по центру повёрнутого экрана. */
    private fun landscapeCutout(): Rect? {
        val base = cutout?.takeIf { isUpright() } ?: loadCutout() ?: return null
        val cx = appCtx.resources.displayMetrics.widthPixels / 2
        val half = base.width() / 2
        return Rect(cx - half, base.top, cx - half + base.width(), base.bottom)
    }

    /** Большой экран (планшет, развёрнутый складной): наименьшая сторона не меньше 600 dp. Там выреза камеры сверху обычно нет. */
    private fun isLargeScreen(): Boolean = try {
        appCtx.resources.configuration.smallestScreenWidthDp >= 600
    } catch (e: Exception) {
        false
    }

    /**
     * Виртуальный вырез для большого экрана без камеры сверху: небольшая рамка по центру верхнего края текущей ориентации.
     * Раскладка берёт из неё только середину ([layoutFor]: `r.centerX()`), поэтому важна лишь горизонтальная середина экрана.
     * На телефоне — null: там без выреза остров не показывается (в альбомной ориентации вырез уходит вбок).
     */
    private fun virtualCutout(): Rect? {
        if (!isLargeScreen()) return null
        val cx = appCtx.resources.displayMetrics.widthPixels / 2
        val half = dp(12f)
        return Rect(cx - half, 0, cx + half, dp(24f))
    }

    /** Опорная ширина экрана для размеров капсулы и карточки: на большом экране без выреза — как у телефона, а не от ширины планшета. */
    private fun designW(): Int = if (virtualCut) min(baseW(), dp(440f)) else baseW()

    private fun refresh() {
        val fs = (activity as? MainActivity)?.isSiteFullscreen == true
        // Один источник выреза и при открытом приложении, и при свёрнутом: запомненный портретный (устойчивый), живой из WindowInsets — запасной.
        var r = (if (isUpright()) loadCutout() else null) ?: (if (activity != null) cutout else null)
        val raw = collectItems()
        val attn = raw.filter { it.attn.isNotEmpty() }.joinToString(",") { it.attn }
        needsAttn = attn.isNotEmpty()
        // Агент ждёт человека — остров не прячется ни в полноэкранном видео, ни в альбомной ориентации (вырез там пропадает).
        if (needsAttn && (fs || !isUpright())) r = landscapeCutout() ?: r
        // Планшет: выреза камеры нет, но строка состояния есть — остров рисуется по центру сверху, как будто вырез там.
        virtualCut = false
        if (r == null) {
            val v = virtualCutout()
            if (v != null) {
                r = v
                virtualCut = true
            }
        }
        if (fs && !needsAttn) { // полноэкранное видео сайта: поверх него плашка не нужна
            hide()
            return
        }
        // порядок: приоритет, выходы по событиям, ручной выбор; новое ждущее человека занятие снимает ручной выбор само (IslandQueue)
        val items = if (r == null) emptyList() else {
            val byKey = raw.associateBy { it.key }
            val entries = raw.mapIndexed { i, m -> IslandQueue.Entry(m.key, m.rank, i, m.event, m.eventMs, m.attn, m.newerFirst) }
            queue.arrange(entries, System.currentTimeMillis(), expanded || animating).mapNotNull { byKey[it.key] }
        }
        if (r == null || items.isEmpty()) {
            hide()
            return
        }
        curItems = items
        layoutFor(r)
        fitFor(items)
        attach()
        if (!attached) {
            hide()
            return
        }
        // Остров выше окна видео (плавающее окно, полноэкранный вид): поднимается, когда появилось ждущее занятие или сменилась полноэкранность.
        val raiseKey = if (needsAttn) attn + "|" + fs else ""
        if (raiseKey.isNotEmpty() && raiseKey != lastRaiseKey) raiseSoon()
        lastRaiseKey = raiseKey
        // Новый агент: окно острова могло оказаться ниже окон, что появились после него, и нажатия до острова не доходили (помогало только свернуть и открыть приложение).
        val agentKeys = items.filter { it.kind == K_AGENT }.map { it.key }.toSet()
        if (agentKeys.any { it !in lastAgentKeys }) {
            dlog("новый агент в острове: $agentKeys mode=$mode attached=$attached exp=$expanded anim=$animating prog=$progress win=${winLp?.width}x${winLp?.height}@${winLp?.x},${winLp?.y}")
            raiseSoon()
        }
        lastAgentKeys = agentKeys
        if (!expanded && !animating) healCollapsed()
        askOverlayOnce()
        askAccessibilityOnce()
        if (expanded && mode == 1 && System.currentTimeMillis() - expandedAt > 6000L) collapse() // без окна поверх всех «мимо» не поймать — по таймеру
        bindCompact(items)
        bindCard(items)
        updateDots(items)
        layer.visibility = View.VISIBLE
        pill.post { publishMerge() }
    }

    private fun setIcon(slot: Int, view: ImageView, m: Item) {
        val k = m.key + "|" + m.iconKey
        if (shownIc[slot] == k) return
        shownIc[slot] = k
        view.setImageBitmap(m.iconFn(96))
    }

    private fun setTxt(slot: Int, view: TextView, text: String) {
        if (shownTxt[slot] == text) return
        shownTxt[slot] = text
        view.text = text
    }

    /** Свёрнутая капсула — первое занятие: значок и название слева от камеры, время справа. Остальные занятия — кружки ([updateDots]). */
    private fun bindCompact(items: List<Item>) {
        val a = items[0]
        pillName.visibility = if (a.name.isNotEmpty()) View.VISIBLE else View.GONE
        setIcon(0, pillIcon, a)
        setTxt(0, pillName, a.name)
        val ring = a.ringFn
        pillRing.visibility = if (ring != null) View.VISIBLE else View.GONE
        pillTime.visibility = if (ring != null) View.GONE else View.VISIBLE
        if (ring != null) {
            val rk = a.key + "|" + a.ringKey
            if (shownRing != rk) {
                shownRing = rk
                pillRing.setImageBitmap(ring(96))
            }
        }
        setTxt(1, pillTime, a.time)
    }

    /** Раскрытая карточка выбранного занятия (с карточкой: таймеры, музыка, видео); с двумя и больше — ряд значков внизу. */
    private fun bindCard(items: List<Item>) {
        val ex = items.filter { it.expandable }
        val found = ex.firstOrNull { it.key == selKey }
        val sel: Item
        if (found != null) {
            sel = found
        } else if (expanded && ex.isNotEmpty()) { // выбранное занятие кончилось: карточка переходит на соседнее
            sel = ex[0]
            selKey = sel.key
            resetCardCache()
        } else {
            if (expanded) collapse() // карточкам показывать больше нечего
            if (!expanded) selKey = null
            return
        }
        val music = !sel.digitCard
        val plus = sel.onExtra != null
        if (cardMusicStyle != music || cardPlus != plus) {
            cardMusicStyle = music
            cardPlus = plus
            applyCardTextMode(music)
        }
        plusBtn.visibility = if (plus) View.VISIBLE else View.GONE
        val ik = sel.key + "|" + sel.iconKey + "|" + sel.ringKey
        if (ik != shownCardIcon) {
            shownCardIcon = ik
            val iconDraw = sel.ringFn ?: sel.iconFn // у агента в карточке — кольцо шага, номер агента слева в капсуле
            cardIcon.setImageBitmap(iconDraw(192))
        }
        val hasMode = sel.onMode != null
        cardIcon.visibility = if (hasMode) View.INVISIBLE else View.VISIBLE
        cardIcon.isClickable = sel.onRing != null
        modeBtn.visibility = if (hasMode) View.VISIBLE else View.GONE
        if (hasMode) {
            val mk = sel.key + "|" + sel.modeKey
            if (mk != shownCardMode) {
                shownCardMode = mk
                sel.modeFn?.let { modeBtn.setImageBitmap(it()) }
            }
        }
        if (sel.big != shownCardBig) {
            shownCardBig = sel.big
            cardTime.text = sel.big
        }
        if (sel.sub != shownCardSub) {
            shownCardSub = sel.sub
            cardName.text = sel.sub
        }
        pauseBtn.visibility = if (sel.onToggle != null) View.VISIBLE else View.INVISIBLE
        if (card.visibility == View.VISIBLE) {
            val bk = sel.key + "|" + sel.btnKey
            if (bk != shownCardBtn) {
                shownCardBtn = bk
                sel.btnFn?.let { pauseBtn.setImageBitmap(it()) }
            }
        }
        if (card.visibility == View.VISIBLE) {
            val ek = sel.key + "|" + (if (sel.onEnd != null) sel.endKey else "x")
            if (ek != shownCardEnd) {
                shownCardEnd = ek
                stopBtn.setImageBitmap(sel.endFn?.invoke() ?: XiaomiIsland.crossBitmap())
            }
        }
        rebuildStrip(ex, sel.key)
    }

    private fun rebuildStrip(ex: List<Item>, current: String) {
        val sig = ex.joinToString(",") { it.key + it.iconKey } + "|" + current
        if (sig == shownStrip) return
        shownStrip = sig
        strip.removeAllViews()
        if (ex.size < 2) {
            stripScroll.visibility = View.GONE
            cardBar.visibility = View.VISIBLE
            return
        }
        cardBar.visibility = View.GONE
        stripScroll.visibility = View.VISIBLE
        // много занятий (например, десяток таймеров): значки уменьшаются, чтобы ряд поместился в ширину карточки
        // значки не мельче ~14 dp: если больше не помещаются — ряд листается вбок, выбранное занятие подводится в середину
        val sd = max(min(scrW * 0.032f, scrW * 0.84f / (2 * ex.size - 1)), min(dp(14f).toFloat(), scrW * 0.032f)).roundToInt().coerceAtLeast(1)
        for ((i, m) in ex.withIndex()) {
            val iv = ImageView(appCtx)
            iv.setImageBitmap(m.iconFn(96))
            iv.alpha = if (m.key == current) 1f else 0.4f
            val key = m.key
            iv.setOnClickListener { selectCard(key) }
            strip.addView(iv, LinearLayout.LayoutParams(sd, sd).apply { if (i > 0) marginStart = sd })
        }
        val cur = ex.indexOfFirst { it.key == current }
        stripScroll.post {
            val v = strip.getChildAt(cur.coerceAtLeast(0)) ?: return@post
            stripScroll.scrollTo((v.left + v.width / 2 - stripScroll.width / 2).coerceAtLeast(0), 0)
        }
    }

    /** Текст карточки: у музыки и видео — название одной строкой, обрезается многоточием левее кнопок; у таймера — крупные цифры. */
    private fun applyCardTextMode(music: Boolean) {
        cardTime.letterSpacing = if (music) 0.01f else 0.06f
        cardTime.ellipsize = if (music) TextUtils.TruncateAt.END else null
        cardTime.maxWidth = if (music && textMaxW > 0) textMaxW - (if (cardPlus) btnStep else 0) else Int.MAX_VALUE
        cardName.maxWidth = if (textMaxW > 0) textMaxW - (if (cardPlus) btnStep else 0) else Int.MAX_VALUE
    }

    /** Цифры заменяются «8» (самая широкая): ширина плашки считается по образцу и не прыгает на каждой смене цифры. */
    private fun timePattern(text: String): String = text.replace(Regex("[0-9]"), "8")

    /**
     * Подгоняет капсулу под САМОЕ ШИРОКОЕ из занятий, что идут сейчас: левая половина (значок и название, если есть) и правая
     * (время) берут наибольшую ширину среди всех занятий, поэтому при смене занятия в капсуле (смахиванием, по окончании)
     * размер не прыгает. Наименьший размер — секундомера (значок слева, время М:СС справа, [MIN_TIME_SAMPLE]): видео и другие занятия
     * без времени или с коротким временем не уже его. Середина под камеру; капсула
     * смещена к более широкой половине ([pillShift]). Предел — прежняя ширина ([pillMaxW]); не влезло — название обрезается.
     */
    private fun fitFor(items: List<Item>) {
        if (pillMaxW <= 0 || scrW <= 0) return
        val iconW = pillH * 0.57f
        val extra = pillTime.strokePx + dp(2f)
        pillCapW = pillMaxW
        var left = scrW * 0.024f + iconW + dp(2f) // значок без названия
        var right = pillTime.paint.measureText(MIN_TIME_SAMPLE) + extra + scrW * 0.0272f // время М:СС
        for (a in items) {
            var l = scrW * 0.024f + iconW + dp(2f)
            if (a.name.isNotEmpty()) l += gapPx + pillName.paint.measureText(a.name)
            var timeW = 0f
            for (t in a.samples) timeW = max(timeW, pillTime.paint.measureText(t))
            left = max(left, l)
            // у агента справа не время, а кольцо шага — ширина значка; больше секундомера капсула не становится
            right = max(right, (if (a.ringFn != null) iconW else timeW + extra) + scrW * 0.0272f)
        }
        setPillWidth(left.roundToInt(), right.roundToInt())
    }

    /**
     * Меняет ширину свёрнутой плашки вместе с окном. Только в покое (не раскрыта и не анимируется): размер окна и раскладка
     * внутри него в это время не двигаются, иначе «дрожание»; отложенное применится при следующем обновлении.
     */
    private fun setPillWidth(wantLeft: Int, wantRight: Int) {
        if (expanded || animating) return
        val minHalf = dp(8f)
        val room = max(pillCapW, 1) - camGap
        var l = max(wantLeft, minHalf)
        var r = max(wantRight, minHalf)
        if (l + r > room) { // не влезло: уступает левая половина (название обрезается), потом правая
            l = max(room - r, minHalf)
            if (l + r > room) r = max(room - l, minHalf)
        }
        val w = camGap + l + r
        val shift = ((r - l) / 2f).roundToInt()
        if (w == pillW && shift == pillShift && l == pillLeftW && r == pillRightW) return
        pillW = w
        pillShift = shift
        pillLeftW = l
        pillRightW = r
        pillLeft = centerX + shift - w / 2
        (pill.getChildAt(0)?.layoutParams as? LinearLayout.LayoutParams)?.let {
            it.width = l
            it.weight = 0f
            pill.getChildAt(0).layoutParams = it
        }
        (pill.getChildAt(2)?.layoutParams as? LinearLayout.LayoutParams)?.let {
            it.width = r
            it.weight = 0f
            pill.getChildAt(2).layoutParams = it
        }
        (pill.layoutParams as? FrameLayout.LayoutParams)?.let {
            it.width = w
            pill.layoutParams = it
        }
        fixPillMargin()
        pill.post { publishMerge() } // ширина поменялась: край капсулы сдвинулся
        applyProgress(progress)
        setWindowBig(false)
    }

    /** Размеры и места плашки и карточки считаются от выреза; пересчёт — только когда вырез поменялся. */
    private fun layoutFor(r: Rect) {
        if (builtFor == r && builtVirtual == virtualCut) return
        builtFor = Rect(r)
        builtVirtual = virtualCut
        if (attached) detach() // геометрия поменялась: окно с картинкой создаётся заново уже нужного размера
        val screenW = designW()
        scrW = screenW
        // Рамка выреза у Xiaomi — размером со всю строку состояния, по ней плашка выходит огромной. Размеры берём
        // от ширины экрана, как у настоящего острова (замер на Poco X6 Pro: 500 × 105 px при ширине 1220, отступ сверху 13 px).
        var h = (screenW * 0.0878f).roundToInt()
        val w = (screenW * 0.4117f).roundToInt()
        var top = max(dp(2f), (screenW * 0.0077f).roundToInt())
        // Большой экран: капсула не выше строки состояния (за вычетом полей по 2 dp) — те же размеры, что у плавающих часов
        if (virtualCut) {
            val m = FloatingClockView.islandMetrics(appCtx)
            h = min(h, m.x).coerceAtLeast(1)
            top = if (m.x < (screenW * 0.0878f).roundToInt()) m.y else top
        }
        val left = r.centerX() - w / 2
        // Планшет: цифры и название крупнее (в пикселях от плотности, без масштаба шрифта системы — чтобы текст точно не вышел за неизменную высоту капсулы)
        val ts = if (virtualCut) TABLET_TEXT_SCALE else 1f
        if (virtualCut) {
            // шрифт крупнее, но не выше капсулы: высота капсулы (строка состояния) не меняется
            val namePx = min(13f * ts * density, h * 0.62f)
            pillName.setTextSize(TypedValue.COMPLEX_UNIT_PX, namePx)
            pillTime.setTextSize(TypedValue.COMPLEX_UNIT_PX, namePx * 12f / 13f)
        } else {
            pillName.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            pillTime.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        }

        // дети переезжают в новые контейнеры: сначала отцепляем от старых (иначе addView бросает исключение)
        for (v in listOf<View>(pillIcon, pillName, pillTime, pillRing)) (v.parent as? ViewGroup)?.removeView(v)
        pill.removeAllViews()
        pillBg = GradientDrawable().apply { setColor(Color.BLACK); cornerRadius = h / 2f }
        pill.background = pillBg
        val side = (screenW * 0.024f).roundToInt()
        pill.setPadding(0, 0, 0, 0)
        pillTime.strokePx = screenW * 0.0021f * (if (virtualCut) 1.2f else 1f)
        gapPx = (screenW * 0.0087f).roundToInt()
        val iconSize = (h * 0.57f).roundToInt()
        camGap = if (virtualCut) dp(6f) else (screenW * 0.066f).roundToInt() // виртуальный вырез: камеры нет, чёрная середина узкая
        // Левая половина (значок, название) и правая (время) — каждая своей ширины (setPillWidth), чёрная середина — под камеру:
        // капсула сдвигается (pillShift) так, чтобы середина оставалась точно против выреза, а название не уходило под камеру.
        val leftBox = LinearLayout(appCtx).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.START or Gravity.CENTER_VERTICAL
            setPadding(side, 0, 0, 0)
            addView(pillIcon, LinearLayout.LayoutParams(iconSize, iconSize))
            addView(pillName, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = gapPx })
        }
        pillTime.setPadding(0, 0, 0, 0)
        val rightBox = LinearLayout(appCtx).apply {
            gravity = Gravity.END or Gravity.CENTER_VERTICAL
            setPadding(0, 0, (screenW * 0.0272f).roundToInt(), 0)
            addView(pillRing, LinearLayout.LayoutParams(iconSize, iconSize))
            addView(pillTime)
        }
        // порядок детей важен: setPillWidth меняет ширины половин (0 — левая, 2 — правая)
        pillShift = 0
        pillLeftW = (w - camGap) / 2
        pillRightW = w - camGap - pillLeftW
        pill.addView(leftBox, LinearLayout.LayoutParams(pillLeftW, ViewGroup.LayoutParams.MATCH_PARENT))
        pill.addView(View(appCtx), LinearLayout.LayoutParams(camGap, ViewGroup.LayoutParams.MATCH_PARENT))
        pill.addView(rightBox, LinearLayout.LayoutParams(pillRightW, ViewGroup.LayoutParams.MATCH_PARENT))
        pill.layoutParams = FrameLayout.LayoutParams(w, h).apply { gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL; topMargin = top }

        pillLeft = left
        pillTop = top
        pillW = w
        pillMaxW = (w * ts).roundToInt() // крупный текст — предел ширины шире (высота та же)
        pillCapW = pillMaxW
        val dotPad = (h * 0.16f).roundToInt()
        for (d in dots) d.setPadding(dotPad, dotPad, dotPad, dotPad)
        pillH = h
        applyPillCorners() // слияние с часами переживает пересборку капсулы
        centerX = r.centerX()

        // раскрытая карточка — размеры по записи экрана острова Xiaomi (ширина экрана 1220 px: 1130 × 260, отступ сверху 18)
        cardW = (screenW * 0.9286f).roundToInt()
        cardH = (screenW * 0.2147f).roundToInt()
        cardTop = (screenW * 0.108f).roundToInt()
        cardR = screenW * 0.082f
        val btn = (screenW * 0.131f).roundToInt()
        val edge = (screenW * 0.041f).roundToInt()
        val gap = (screenW * 0.029f).roundToInt()
        val ic = (screenW * 0.123f).roundToInt()

        // большой размер окна с картинкой: рамка всего движения карточки (с запасом на отскок)
        winW = (cardW * 1.12f).roundToInt()
        winY = pillTop
        winH = (cardTop + cardH * 1.12f).roundToInt() - pillTop
        for (v in listOf<View>(cardIcon, modeBtn, cardTime, cardName, plusBtn, pauseBtn, stopBtn, cardBar, strip, stripScroll)) (v.parent as? ViewGroup)?.removeView(v)
        cardContent.removeAllViews()
        cardTime.setTextSize(TypedValue.COMPLEX_UNIT_PX, screenW * 0.0450f) // высота цифр как у настоящего (замер: 40 px при 1159; было 0.0483 — выше на 7 %)
        cardTime.letterSpacing = 0.06f // цифры у настоящего шире (125 px против 112 у копии)
        cardTime.fontFeatureSettings = "tnum"
        cardTime.strokePx = screenW * 0.0012f // чуть плотнее обычного, как время настоящего острова (0.0026 вышло слишком жирно)
        cardName.setTextSize(TypedValue.COMPLEX_UNIT_PX, screenW * 0.0354f) // как у настоящего острова (было 0.0328)
        cardTime.translationY = -screenW * 0.0017f
        cardName.translationY = -screenW * 0.0034f
        btnStep = btn + gap
        textMaxW = (cardW - screenW * 0.2f - (edge + 2 * btn + gap) - screenW * 0.02f).roundToInt() // текст карточки музыки не заходит под кнопки
        applyCardTextMode(cardMusicStyle == true)
        val texts = LinearLayout(appCtx).apply {
            orientation = LinearLayout.VERTICAL
            addView(cardTime)
            addView(cardName)
        }
        cardContent.addView(cardIcon, FrameLayout.LayoutParams(ic, ic).apply { gravity = Gravity.START or Gravity.CENTER_VERTICAL; marginStart = (screenW * 0.045f).roundToInt() })
        // кнопка режима видео — на месте значка (центр тот же), размером с остальные кнопки карточки
        cardContent.addView(modeBtn, FrameLayout.LayoutParams(btn, btn).apply { gravity = Gravity.START or Gravity.CENTER_VERTICAL; marginStart = edge })
        cardContent.addView(texts, FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            gravity = Gravity.START or Gravity.CENTER_VERTICAL
            marginStart = (screenW * 0.2f).roundToInt()
        })
        cardContent.addView(pauseBtn, FrameLayout.LayoutParams(btn, btn).apply { gravity = Gravity.END or Gravity.CENTER_VERTICAL; marginEnd = edge + btn + gap })
        cardContent.addView(plusBtn, FrameLayout.LayoutParams(btn, btn).apply { gravity = Gravity.END or Gravity.CENTER_VERTICAL; marginEnd = edge + 2 * (btn + gap) })
        cardContent.addView(stopBtn, FrameLayout.LayoutParams(btn, btn).apply { gravity = Gravity.END or Gravity.CENTER_VERTICAL; marginEnd = edge })
        (cardBar.background as? GradientDrawable)?.cornerRadius = screenW * 0.004f
        cardContent.addView(cardBar, FrameLayout.LayoutParams((screenW * 0.152f).roundToInt(), (screenW * 0.008f).roundToInt()).apply {
            gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
            bottomMargin = (screenW * 0.008f).roundToInt()
        })
        // ряд значков для переключения между занятиями (при двух и больше карточках) — вместо полоски
        stripScroll.isHorizontalScrollBarEnabled = false
        stripScroll.overScrollMode = View.OVER_SCROLL_NEVER
        stripScroll.removeAllViews()
        stripScroll.addView(strip, FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.MATCH_PARENT))
        cardContent.addView(stripScroll, FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, (screenW * 0.032f).roundToInt()).apply {
            gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
            bottomMargin = (screenW * 0.005f).roundToInt()
        })
        shownStrip = null
        card.removeView(cardContent)
        card.addView(cardContent, FrameLayout.LayoutParams(cardW, cardH).apply { gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL })
        card.layoutParams = FrameLayout.LayoutParams(w, h)
        fixPillMargin()
        applyProgress(progress)
    }
}

/** Текст с обводкой того же цвета: утолщает штрихи, когда системный шрифт не даёт жирного начертания. */
class StrokeText(context: android.content.Context) : TextView(context) {
    var strokePx = 0f
    override fun onDraw(canvas: android.graphics.Canvas) {
        val p = paint
        p.style = android.graphics.Paint.Style.FILL_AND_STROKE
        p.strokeWidth = strokePx
        p.strokeJoin = android.graphics.Paint.Join.ROUND
        super.onDraw(canvas)
    }
}

