package com.app.lifetracker
// Версия: 1.6 (02.12) — `IslandOrder.rank` теперь отдаёт приоритет из `IslandQueue.baseRank`: помодоро → таймеры → тренировка → секундомер → играющие музыка/видео → агент → загрузки (прежде музыка и видео стояли выше таймеров и секундомера). Откат: DownloadTask.kt 1.5.
// Версия: 1.5 (25.11) — `KIND_AGENT`: занятие «агент Claude» (прогресс по шагам, AgentRuns) в порядке острова наравне с загрузками. Откат: DownloadTask.kt 1.4.
// Версия: 1.4 (22.11) — `openUri`: куда лёг скачанный файл (для кнопки «Открыть» в острове). Откат: DownloadTask.kt 1.3.
// Версия: 1.3 (22.11) — этап 2 (Flibusta, 6.2): `handoffId` — результат отдаётся странице (библиотека «Книги»), а не кладётся в «Загрузки». Откат: DownloadTask.kt 1.2.
// Версия: 1.2 (22.11) — этап 5: `title` (имя занятия в острове), `maxBytes` (предел размера), `dest` (итоговый файл обновления). Откат: DownloadTask.kt 1.1.
// Версия: 1.1 (22.11) — этап 4: `targetNote` (пометка «Папка недоступна…» для карточки «Готово»). Откат: DownloadTask.kt 1.0.
// Версия: 1.0 (21.11) — ТЗ «скачивание файлов» (TZ_downloads.md 1.1), этап 1.

import java.io.File
import java.util.concurrent.atomic.AtomicLong

enum class DlState { QUEUED, RUNNING, PAUSED, WAITING_NET, DONE, FAILED, CANCELED }

enum class DlMode { SINGLE, MULTI }

/** Откуда задача: пользователь, обновление APK, веб-часть приложения (обновления — этап 5, silent и без папок пользователя, ТЗ 6.5). */
enum class DlSource { USER, APP_UPDATE, WEB_BUNDLE }

/**
 * Задача скачивания (ТЗ 5.1). Без Android, чтобы движок [DownloadEngine] проверялся JVM-тестами. Поля пишут служба и движок
 * (разные потоки), читает остров раз в 0,5 с, поэтому изменяемые поля `@Volatile`.
 */
class DownloadTask(val id: Long, val url: String, val headers: Map<String, String>) {
    companion object {
        const val CTL_RUN = 0
        const val CTL_PAUSE = 1
        const val CTL_CANCEL = 2
    }

    @Volatile var fileName = "file"
    @Volatile var mode = DlMode.SINGLE
    @Volatile var threads = DownloadLogic.DEFAULT_THREADS
    @Volatile var totalBytes = -1L // -1 — размер неизвестен
    val done = AtomicLong(0L)
    @Volatile var speed = 0L
    @Volatile var state = DlState.QUEUED
    @Volatile var error = ""
    @Volatile var originTab = "" // ключ вкладки, откуда запущено: `utab_<id>` / ключ вкладки Claude / пусто
    @Volatile var supportsRange = false
    @Volatile var probed = false // разведка (probe) уже выполнена и успешна
    @Volatile var etag = "" // ETag или Last-Modified: по ним проверяем, что файл на сервере не поменялся при докачке
    @Volatile var source = DlSource.USER
    @Volatile var category = "other" // ключ раздела 13 ТЗ (этап 4)
    @Volatile var targetLabel = "" // «Загрузки» или название папки — для подписи «Готово»
    @Volatile var openUri = "" // Uri готового файла (строкой), чтобы открыть из острова; пусто — открывать нечего, остаётся «Готово»
    @Volatile var targetNote = "" // пометка вместо «→ папка», если пришлось взять запасное место («Папка недоступна — сохранено в «Загрузки»»)
    @Volatile var verify: ((File) -> String?)? = null // проверка готового файла: null — всё хорошо, иначе текст ошибки (этап 5)
    @Volatile var silent = false // без диалога «Обычное / В N потоков»
    @Volatile var title = "" // имя занятия в острове вместо имени файла («Обновление приложения»)
    @Volatile var maxBytes = 0L // предел размера (0 — без предела): больше — ошибка «Файл слишком большой» (обновления)
    @Volatile var dest: File? = null // обновления: итоговый файл в каталоге приложения (рабочая копия), а не «Загрузки»/папка пользователя
    @Volatile var handoffId = "" // этап 2: не пусто — файл готовит страница (Flibusta → библиотека «Книги»), id запроса в [PageHandoff]; в «Загрузки» не кладётся
    @Volatile var showInIsland = true
    @Volatile var note = "" // пояснение для второй строки карточки («Сервер не поддерживает потоки»)
    @Volatile var activeThreads = 1 // сколько потоков качает прямо сейчас
    @Volatile var control = CTL_RUN // команда движку: продолжать / пауза / отмена
    @Volatile var startedAt = 0L
    @Volatile var finishedAt = 0L
    @Volatile var work: File? = null // файл, куда пишет движок (`.part`)
    @Volatile var copying = false // готовый файл копируется в итоговое место

    val doneBytes: Long get() = done.get()

    /** Паузу можно ставить, только если сервер отдаёт диапазоны (ТЗ 5.3). */
    val canPause: Boolean get() = supportsRange && (state == DlState.RUNNING || state == DlState.QUEUED || state == DlState.WAITING_NET)
}

/**
 * Виды занятий плавающего острова и их базовый порядок (ТЗ 4.2; умная очередь с выходами по событиям — [IslandQueue]):
 * сработавший таймер → помодоро → идущие таймеры → тренировка → секундомер → играющие музыка/видео → агент → загрузки.
 * Чистая функция, проверяется тестом без Android.
 */
object IslandOrder {
    const val KIND_POMO = 0
    const val KIND_TIMER = 1
    const val KIND_SW = 2
    const val KIND_MUSIC = 3
    const val KIND_VIDEO = 4
    const val KIND_WORKOUT = 5
    const val KIND_DOWNLOAD = 6
    const val KIND_AGENT = 7

    /** Меньше — выше. [timerDone] — сработавший таймер (звонит): это сигнал, он всегда первый. Остальное (пауза, ожидание человека) — [IslandQueue.baseRank]. */
    fun rank(kind: Int, timerDone: Boolean = false): Int = IslandQueue.baseRank(kind, timerDone)

    /** Устойчивая сортировка: занятия одного вида остаются в том порядке, в каком пришли (таймеры — по близости конца, загрузки — по времени старта). */
    fun <T> sort(items: List<T>, rankOf: (T) -> Int): List<T> = items.sortedBy(rankOf)
}
