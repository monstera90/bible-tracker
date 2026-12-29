package com.app.lifetracker
// Версия: 4.0 (29.12) — [inlineItems] отдаёт ещё подпись содержимого ([Inline.sig]): без изменений готовые карточки повторно не отправляются. Откат: QrWidgetService.kt 3.0.
// Версия: 3.0 (29.12) — [inlineItems]: готовые карточки стопки без службы (Android 12+), для мгновенного листания у краёв. Откат: QrWidgetService.kt 2.26.
// Версия: 2.26 (29.12) — отменено изменение 2.25 (сохранение показанного порядка больше не нужно). Откат: QrWidgetService.kt 2.25.
// Версия: 2.24 (10.12) — раскладку карточки стопки выбирает [QrWidgets.itemLayout]: на планшетах `qr_widget_item_large` (картинка занимает весь слот, а не свой размер в пикселях). На телефонах прежняя `qr_widget_item`. Откат: QrWidgetService.kt 2.23.
// Версия: 2.23 (30.11) — после добавления карточки (особенно нового типа) виджет какое-то время не отвечал и не листался: карточки, картинки и группы фабрики теперь публикуются ОДНИМ неизменяемым снимком ([Factory.State]), а не тремя отдельными присвоениями (getViewAt на соседнем потоке видел новые карточки со старыми картинками/группами и отдавал лицо-заготовку группы, которую система кэшировала); getViewAt при сбое отдаёт заглушку, а не исключение (иначе система оставляла позицию «загружается» навсегда). Откат: QrWidgetService.kt 2.22.
// Версия: 2.22 (19.11) — у служебной карточки «Заряд телефона достиг 80 %» ([QrCharge.KEY]) нет нажатия (как у карточек заряда). Откат: QrWidgetService.kt 2.21.
// Версия: 2.22 (20.11) — нажатие на карточку «Книги»/«Заметки» несёт ещё `wid`, `slot` и `bkey` (полный ключ показанного элемента): ScanActivity запоминает открытый последним (QrWidgets.groupOpened). Откат: QrWidgetService.kt 2.21.
// Версия: 2.21 (19.11) — ТОЛЬКО ДИАГНОСТИКА (журнал `QrDiag`, QrWidgets.diag): что собрала фабрика (ключи карточек, группы, размеры картинок), что отдано в getViewAt, запрос заглушки загрузки; исключение в onDataSetChanged больше не проглатывается молча — пишется в журнал (поведение прежнее). Откат: QrWidgetService.kt 2.20.
// Версия: 2.20 (18.11) — карточка «Заметки» (dyn = "note") в том же разборе нажатий, что и «Книги»: `booktap` несёт id заметки (ключ без «bk_»), приложение открывает заметку. Откат: QrWidgetService.kt 2.19.
// Версия: 2.19 (17.11) — нажатие по центру и по самой карточке «Книги» открывает показанную книгу на основной закладке: `booktap` несёт id книги (ключ без «bk_»), ScanActivity открывает приложение.
// Версия: 2.18 (17.11) — карточка «Книги»: у центра и самой карточки теперь всегда есть fill-in intent `booktap`. Без него переиспользованный элемент стопки сохранял нажатие прежней карточки (таймер «Кофе» запускался от нажатия на книгу). Откат: QrWidgetService.kt 2.17.
// Версия: 2.17 (17.11) — карточка «Книги»: края листают книги (как у других групп), по центру и по самой карточке нажатие ничего не делает. Откат: QrWidgetService.kt 2.16.
// Версия: 2.16 (17.11) — порядок карточек берётся с учётом заморозки диспетчера движения (`QrWidgets.order(ctx, cfg, widgetId)`): пока пользователь работает с карточками, стопка не перестраивается под рукой, меняются только лица; показанный порядок запоминается (`QrWidgets.noteShown`). Откат: QrWidgetService.kt 2.15.
// Версия: 2.15 (16.11) — не запущенный таймер в карточке «Таймеры»: нажатие запускает его сразу (`timerstart`), без окна с карточкой на весь экран; код карточки лежит рядом как запасной путь. Откат: QrWidgetService.kt 2.14.
// Версия: 2.14 (16.11) — таймер в карточке «Таймеры»: нажатие на идущий или приостановленный таймер останавливает его (`timerstop`), а не «ничего не меняет». Откат: QrWidgetService.kt 2.13.
// Версия: 2.13 (15.11) — карточка «Таймеры» (dyn = "timer", слот «tmr_0») — ещё одна карточка-группа: края листают таймеры (`habnav` + ключ карточки), нажатие в центре запускает показанный таймер (код его карточки, как скан), у идущего — ничего не делает.
// Версия: 2.12 (15.11) — карточки-группы («Привычки» «hab_0», «Будильники» «alm_0») обслуживаются одним кодом: лицо и нажатие в центре берутся из показанного элемента ([QrWidgets.GroupView]), края листают элементы группы (`habnav` + ключ карточки), внизу точки по всем элементам.
// Версия: 2.11 (14.11) — карточка «Привычки» (dyn = "habit", слоты «hab_N»): края листают привычки (`habnav`), нажатие в центре — как у обычной привычки (одно открывает карту дней, двойное отмечает), внизу точки.
// Версия: 2.10 (14.11) — направление смахивания поменяно: смахивание снизу вверх ведёт ко второй карточке (позиции стопки отданы в обратном порядке, см. [getViewAt]).
// Версия: 2.9 (14.11) — карточка «Будильники» (dyn = "alarm"): края листают будильники (`alnav`), центр заводит/выключает показанный (`alarm`), внизу точки.
// Версия: 2.8 (14.11)

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService

/**
 * Поставщик карточек для StackView виджета «Стопка QR-карточек»: по одной картинке-лицу на карточку, нажатие несёт код QR и ключ (id) карточки.
 *
 * ⚠️ Смахивание стопки фабрике не видно: система кэширует загруженные карточки (лимит кэша RemoteViews ≈ 2 МБ, а лицо — ≈ 1 МБ) и
 * `getViewAt` зовёт только для новых позиций. Поэтому счётчик отдаётся в [VIRT] раз больше числа карточек (позиция % число): окно
 * кэша сдвигается, и фабрику зовут при каждом смахивании (`QrWidgets.onPossibleSwipe` — точки справа и возврат наверх).
 * Пока система подгружает карточку, стопка показывает заглушку (`getLoadingView`), а не пустое место: все картинки готовятся заранее,
 * в `onDataSetChanged`, и `getViewAt` их только отдаёт.
 */
class QrWidgetService : RemoteViewsService() {

    class Inline(val views: List<RemoteViews>, val slots: List<String>, val sig: String)

    companion object {
        fun inlineItems(ctx: Context, widgetId: Int): Inline? =
            Factory(ctx.applicationContext, widgetId).snapshotViews()
    }

    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory =
        Factory(applicationContext, intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID))

    private class Factory(private val ctx: Context, private val widgetId: Int) : RemoteViewsFactory {

        /** Всё, что фабрика отдаёт системе, — одним снимком: getCount/getViewAt идут с других потоков и не должны видеть полуобновлённое состояние. */
        private class State(
            val cards: List<QrWidgets.Card>,
            val bitmaps: Map<String, Bitmap>,
            val groupViews: Map<String, QrWidgets.GroupView>
        )

        @Volatile private var st = State(emptyList(), emptyMap(), emptyMap())

        // Первые обращения после загрузки данных — не смахивание: точки показываем только после этой паузы.
        @Volatile private var quietUntil = 0L

        override fun onCreate() {
            quietUntil = SystemClock.uptimeMillis() + QUIET_MS
            QrWidgets.ensureGuard(ctx)
        }

        override fun onDataSetChanged() {
            try {
                val cfg = QrWidgets.cfgFor(ctx, widgetId)
                val list = if (cfg == null) emptyList() else QrWidgets.order(ctx, cfg, widgetId).cards
                val fresh = HashMap<String, Bitmap>()
                val pos = if (cfg != null && cfg.events) QrWidgets.eventPos(ctx, cfg) else Pair(0, 0)
                val tpos = if (cfg != null && cfg.tasks) QrWidgets.taskPos(ctx, cfg) else Pair(0, 0)
                val gviews = if (cfg != null) QrWidgets.groupViews(ctx, cfg) else emptyMap()
                for (c in list) {
                    val gv = if (QrPriority.isGroupKey(c.key)) gviews[c.key] else null
                    val bmp = QrWidgets.bitmapFor(ctx, gv?.card ?: c) // карточка-группа рисует лицо того элемента, который показывает
                    fresh[c.key] = when {
                        gv != null -> QrWidgets.withEventDots(bmp, gv.index, gv.total) // точки — по всем элементам группы
                        c.dyn == "event" -> QrWidgets.withEventDots(bmp, pos.first, pos.second)
                        c.dyn == "task" -> QrWidgets.withEventDots(bmp, tpos.first, tpos.second)
                        else -> bmp
                    }
                }
                QrWidgets.diag("svc-data:" + widgetId, "фабрика wid=" + widgetId + " cfg=" + (cfg?.id ?: "НЕТ") + " карточек=" + list.size + " ключи=" + list.map { it.key + "/" + it.dyn } + " группы=" + gviews.map { it.key + "→" + it.value.card.key + " " + (it.value.index + 1) + "/" + it.value.total } + " картинки=" + fresh.map { it.key + ":" + it.value.width + "x" + it.value.height })
                st = State(list, fresh, gviews)
                QrWidgets.noteShown(widgetId, list)
            } catch (e: Throwable) {
                // не хватило памяти или сбой данных — остаются прежние карточки
                QrWidgets.diagErr("фабрика wid=" + widgetId + ": onDataSetChanged УПАЛ, остались прежние карточки (" + st.cards.size + ")", e)
            }
            quietUntil = SystemClock.uptimeMillis() + QUIET_MS
        }

        override fun onDestroy() {
            st = State(st.cards, emptyMap(), st.groupViews)
        }

        override fun getCount(): Int {
            val n = st.cards.size
            return if (n >= 2) n * VIRT else n
        }

        override fun getViewAt(position: Int): RemoteViews = try {
            buildView(position, st)
        } catch (e: Throwable) {
            // сбой на одной карточке не должен оставлять позицию стопки «загружающейся» навсегда: отдаём заглушку, следующая перезагрузка данных исправит
            QrWidgets.diagErr("getViewAt wid=" + widgetId + " pos=" + position + " УПАЛ", e)
            RemoteViews(ctx.packageName, QrWidgets.itemLayout(ctx)).also { it.setImageViewBitmap(R.id.qr_card_img, QrWidgets.skeletonBitmap()) }
        }

        private fun buildView(position: Int, state: State): RemoteViews {
            val cards = state.cards
            val bitmaps = state.bitmaps
            val groupViews = state.groupViews
            val rv = RemoteViews(ctx.packageName, QrWidgets.itemLayout(ctx))
            val n = cards.size
            if (n == 0) {
                QrWidgets.diag("svc-view:" + widgetId, "getViewAt wid=" + widgetId + " pos=" + position + ": карточек 0 — отдан скелет")
                rv.setImageViewBitmap(R.id.qr_card_img, QrWidgets.skeletonBitmap())
                return rv
            }
            // Позиции идут в обратную сторону: позиция p показывает карточку (−p) по модулю n. Система делает «вперёд» (позиция + 1) и «назад» (позиция − 1)
            // по направлению смахивания; так смахивание, которое раньше вело к последней карточке, теперь ведёт ко второй (и наоборот). Позиция 0 — по-прежнему первая.
            val c = cards[(((-position) % n) + n) % n]
            val bmp = bitmaps[c.key] ?: QrWidgets.bitmapFor(ctx, c)
            QrWidgets.diag("svc-view:" + widgetId, "getViewAt wid=" + widgetId + " n=" + n + " key=" + c.key + " из кэша=" + (bitmaps[c.key] != null) + " картинка=" + bmp.width + "x" + bmp.height + " переработана=" + bmp.isRecycled)
            rv.setImageViewBitmap(R.id.qr_card_img, bmp)
            // «Как тренировка?»: поверх картинки — десять прозрачных зон-кнопок 1…10, у каждой своё число в fill-in intent (ScanActivity ловит его без окна);
            // у остальных карточек зоны скрыты (видимость задаётся всегда: элемент списка может быть переиспользован)
            val isRpe = c.key == QrRpe.KEY
            rv.setViewVisibility(R.id.rpe_grid, if (isRpe) View.VISIBLE else View.GONE)
            if (isRpe) for (i in RPE_BUTTONS.indices) rv.setOnClickFillInIntent(RPE_BUTTONS[i], Intent().putExtra("rpe", i + 1))
            // «Как настроение?»: восемь прозрачных зон-кнопок с эмодзи, у каждой свой номер 0…7 в fill-in intent (ScanActivity ловит его без окна); у остальных зоны скрыты
            val isMood = c.key == QrMood.KEY
            rv.setViewVisibility(R.id.mood_grid, if (isMood) View.VISIBLE else View.GONE)
            if (isMood) for (i in MOOD_BUTTONS.indices) rv.setOnClickFillInIntent(MOOD_BUTTONS[i], Intent().putExtra("mood", i))
            // карточка события: три зоны поверх лица (видимость задаётся всегда — элемент списка может быть переиспользован)
            val isEv = c.dyn == "event"
            val isTk = c.dyn == "task"
            val isGr = QrPriority.isGroupKey(c.key)
            rv.setViewVisibility(R.id.ev_zones, if (isEv || isTk || isGr) View.VISIBLE else View.GONE)
            if (isGr) {
                // карточка-группа (привычки, будильники): края листают ВСЕ элементы группы (QrWidgets.groupNav, без зацикливания); центр и вся карточка — действие показанного элемента
                rv.setOnClickFillInIntent(R.id.ev_left, Intent().putExtra("habnav", -1).putExtra("wid", widgetId).putExtra("slot", c.key))
                rv.setOnClickFillInIntent(R.id.ev_right, Intent().putExtra("habnav", 1).putExtra("wid", widgetId).putExtra("slot", c.key))
                val item = groupViews[c.key]?.card
                if (c.dyn == "book" || item?.dyn == "book" || c.dyn == "note" || item?.dyn == "note") {
                    // у книг и заметок нажатия по центру нет (нажатие открывает книгу или заметку в приложении), но fill-in intent задаётся ВСЕГДА: элемент списка переиспользуется, и без него у книги оставалось нажатие
                    // прежней карточки в этом же элементе (таймер «Кофе» запускался от нажатия на книгу). ScanActivity по `booktap` открывает книгу в приложении.
                    val noop = Intent().putExtra("booktap", (item?.key ?: "").removePrefix(QrPriority.BOOK_SLOT_PREFIX)).putExtra("wid", widgetId).putExtra("slot", c.key).putExtra("bkey", item?.key ?: "")
                    rv.setOnClickFillInIntent(R.id.ev_center, noop)
                    rv.setOnClickFillInIntent(R.id.qr_card_img, Intent(noop))
                } else if (item != null) {
                    val tap = if (c.dyn == "habit") {
                        // привычка: ScanActivity ждёт второго нажатия (одно открывает карту дней показанной привычки, двойное отмечает её и убирает из стопки до полуночи)
                        Intent().putExtra("key", item.key).putExtra("habit", true).putExtra("code", item.code)
                    } else if (c.dyn == "progress") {
                        // кольцо прогресса: нажатие по центру — код «открыть вкладку Прогресс» (как у обычной карточки)
                        Intent().putExtra("key", item.key).putExtra("habit", false).putExtra("code", item.code)
                    } else if (c.dyn == "timer") {
                        // таймер: не запущен — запуск прямо в оболочке без окна (ScanActivity, `timerstart`; если не вышло — прежний путь кодом карточки, как скан); идёт или на паузе — повторное нажатие останавливает его (ScanActivity, `timerstop`)
                        if (QrWidgets.timerStateOf(ctx, item) != null) Intent().putExtra("timerstop", item.key).putExtra("wid", widgetId) else Intent().putExtra("timerstart", item.key).putExtra("code", item.code).putExtra("wid", widgetId)
                    } else {
                        // будильник: завести/выключить показанный будильник (ScanActivity)
                        if (item.alarmSpec != null) Intent().putExtra("alarm", item.key) else Intent().putExtra("code", "alarmmark:" + item.key)
                    }
                    rv.setOnClickFillInIntent(R.id.ev_center, tap)
                    rv.setOnClickFillInIntent(R.id.qr_card_img, Intent(tap))
                }
            }
            if (isTk) {
                // карточка задач: края листают ряд задач (QrWidgets.taskNav, без зацикливания), центр — двойное нажатие отмечает показанную задачу (ScanActivity)
                rv.setOnClickFillInIntent(R.id.ev_left, Intent().putExtra("tknav", -1).putExtra("wid", widgetId))
                rv.setOnClickFillInIntent(R.id.ev_right, Intent().putExtra("tknav", 1).putExtra("wid", widgetId))
                if (c.tid.isNotEmpty()) rv.setOnClickFillInIntent(R.id.ev_center, Intent().putExtra("task", c.tid))
            }
            if (isEv) {
                // у первого и последнего события нажатие у края ничего не меняет (QrWidgets.eventNav: ряд не зациклен), но intent у зоны всегда один и тот же
                rv.setOnClickFillInIntent(R.id.ev_left, Intent().putExtra("evnav", -1).putExtra("wid", widgetId))
                rv.setOnClickFillInIntent(R.id.ev_right, Intent().putExtra("evnav", 1).putExtra("wid", widgetId))
                rv.setOnClickFillInIntent(R.id.ev_center, Intent().putExtra("evopen", c.eid).putExtra("evat", c.at))
            }
            // карточки заряда и «Заряд телефона достиг 80 %» — не QR-карточки: нажатие на них ничего не делает; у задач — своё (ниже) (без fill-in intent шаблон не срабатывает)
            if (!isRpe && !isMood && c.key != QrCharge.KEY && !QrBattery.isBatteryKey(c.key) && c.dyn.isEmpty()) {
                val fill = Intent().putExtra("key", c.key).putExtra("habit", c.habit)
                // будильник: ScanActivity заводит/выключает его сама, без окна и страницы (`alarm`); нет настроек от страницы — прежний путь (`alarmmark:<id>`)
                if (c.alarmId.isNotEmpty() && c.alarmSpec != null) fill.putExtra("alarm", c.key)
                else fill.putExtra("code", if (c.alarmId.isNotEmpty()) "alarmmark:" + c.key else c.code)
                rv.setOnClickFillInIntent(R.id.qr_card_img, fill)
            }
            // карточка задачи: двойное нажатие отмечает задачу выполненной (одно — ничего; ждёт окно ScanActivity)
            if (c.dyn == "task" && c.tid.isNotEmpty()) rv.setOnClickFillInIntent(R.id.qr_card_img, Intent().putExtra("task", c.tid))
            if (n > 1 && SystemClock.uptimeMillis() > quietUntil) QrWidgets.onPossibleSwipe(ctx, widgetId, n)
            return rv
        }

        override fun getLoadingView(): RemoteViews? {
            val rv = RemoteViews(ctx.packageName, QrWidgets.itemLayout(ctx))
            QrWidgets.diag("svc-loading:" + widgetId, "getLoadingView wid=" + widgetId + ": система просит заглушку загрузки (карточек сейчас " + st.cards.size + ")")
            rv.setImageViewBitmap(R.id.qr_card_img, QrWidgets.skeletonBitmap())
            return rv
        }

        override fun getViewTypeCount(): Int = 1
        override fun getItemId(position: Int): Long = position.toLong()
        override fun hasStableIds(): Boolean = false

        /** Карточки по одной на позицию (стопка зациклена сама, `loopViews`), порядок их слотов и подпись содержимого; null — данных нет. */
        fun snapshotViews(): Inline? {
            onDataSetChanged() // внутри же ставит паузу QUIET_MS: построение видов не считается смахиванием
            val s = st
            if (s.cards.isEmpty()) return null
            val sig = s.cards.joinToString("|") { c ->
                val item = s.groupViews[c.key]?.card ?: c
                val running = item.dyn == "timer" && QrWidgets.timerStateOf(ctx, item) != null
                "" + QrWidgets.slotOf(c) + ":" + item.key + ":" + item.code + ":" + (item.alarmSpec != null) + ":" + c.tid + ":" + c.eid + ":" + c.at + ":" + running + ":" + pixelHash(s.bitmaps[c.key])
            }
            return Inline(s.cards.indices.map { buildView(it, s) }, s.cards.map { QrWidgets.slotOf(it) }, sig)
        }

        private fun pixelHash(b: Bitmap?): Int {
            if (b == null) return 0
            val px = IntArray(b.width * b.height)
            b.getPixels(px, 0, b.width, 0, 0, b.width, b.height)
            return px.contentHashCode()
        }

        companion object {
            private const val QUIET_MS = 4000L

            /** Зоны кнопок 1…10 карточки «Как тренировка?» (layout/qr_widget_item.xml). */
            private val RPE_BUTTONS = intArrayOf(
                R.id.rpe_b1, R.id.rpe_b2, R.id.rpe_b3, R.id.rpe_b4, R.id.rpe_b5,
                R.id.rpe_b6, R.id.rpe_b7, R.id.rpe_b8, R.id.rpe_b9, R.id.rpe_b10
            )

            /** Зоны кнопок-эмодзи карточки «Как настроение?» (layout/qr_widget_item.xml). */
            private val MOOD_BUTTONS = intArrayOf(
                R.id.mood_b1, R.id.mood_b2, R.id.mood_b3, R.id.mood_b4,
                R.id.mood_b5, R.id.mood_b6, R.id.mood_b7, R.id.mood_b8
            )

            /** Во сколько раз счётчик больше числа карточек (при двух и больше): позиции «по кругу», карточка = (−позиция) % число (в обратную сторону, см. getViewAt). */
            private const val VIRT = 12
        }
    }
}
