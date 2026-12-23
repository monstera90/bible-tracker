package com.app.lifetracker
// Версия: 4.1 (23.12) — вкладка «Отложенные загрузки» (DeferredDownloads.kt): события передаются и ей. Откат: AutomationCustom.kt 4.0.
// Версия: 4.0 (07.12) — события «Подключение к сети Wi-Fi» / «Отключение от сети Wi-Fi» ([TRIGGER_WIFI_CONNECT] / [TRIGGER_WIFI_DISCONNECT]): у карточки появилось поле `ssid` — имя выбранной сети; карточка срабатывает, только когда подключились к этой сети / отключились от неё ([AutomationWifi] зовёт [onTrigger] с именем сети). Откат: AutomationCustom.kt 3.0 (вместе с AutomationWifi.kt и вызовами из NativeBridge.kt / MainActivity.kt / BootRestore.kt).
// Версия: 3.0 (07.12)
// Версия: 2.0 (03.12) — [hasEnabled]: есть ли хотя бы одна включённая карточка (нужна ли вообще служба доступности; по этому условию [AutomationSchedule] повторно просит включить отозванную службу). Откат: AutomationCustom.kt 1.1.
// Версия: 1.1 (03.12) — значок хранит действие и два цвета ([AutomationTiles.Tile]); [setTileAction], [setTileColor]; в состояние для страницы добавлены `action`, `hasOn`, `hasOff`. Откат: AutomationCustom.kt 1.0.
// Версия: 1.0 (03.12) — собственные карточки вкладки «Автоматизация» (кнопка «+»): заглавие, событие («по расписанию» / «начало тренировки» / «окончание тренировки») и список значков шторки быстрых настроек, на которые нужно нажать по очереди (через доли секунды, [AutomationAccessibilityService]). Карточка не привязана к режиму полёта или точке доступа: что нажимать, пользователь показывает сам («Добавить значок» → касание иконки в открытой шторке). Расписание карточки — те же правила, что у режима полёта ([AutomationPlan]), но только «нажать в ЧЧ:ММ». Триггеры тренировки зовутся из [WorkoutTracker]/[NativeBridge]/[MainActivity] через [onTrigger]. Хранится на этом телефоне в SharedPreferences. Откат: удалить файл и вызовы из AutomationSchedule.kt / AutomationAccessibilityService.kt / NativeBridge.kt / WorkoutTracker.kt / MainActivity.kt.

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

object AutomationCustom {
    /** Ключ карточки в заданиях, расписании и журнале: «c:» + id. */
    const val PREFIX = "c:"
    const val TRIGGER_SCHEDULE = "schedule"
    const val TRIGGER_WORKOUT_START = "workout_start"
    const val TRIGGER_WORKOUT_END = "workout_end"
    const val TRIGGER_WIFI_CONNECT = "wifi_connect"
    const val TRIGGER_WIFI_DISCONNECT = "wifi_disconnect"
    val TRIGGERS: List<String> = listOf(TRIGGER_SCHEDULE, TRIGGER_WORKOUT_START, TRIGGER_WORKOUT_END, TRIGGER_WIFI_CONNECT, TRIGGER_WIFI_DISCONNECT)

    fun isWifi(trigger: String): Boolean = trigger == TRIGGER_WIFI_CONNECT || trigger == TRIGGER_WIFI_DISCONNECT

    const val SOURCE_EVENT = "по событию"
    const val MAX_CARDS = 20
    const val MAX_TILES = 12
    const val MAX_TITLE = 60
    const val MAX_SSID = 64

    /** Пауза перед нажатиями по событию: дать приложению и экрану успокоиться после нажатия на кнопку тренировки. */
    const val EVENT_DELAY_MS = 1200L

    private const val PREFS = "automation_custom"
    private const val KEY = "cards"
    private val ID_RE = Regex("^[a-z0-9]{1,24}$")

    /** [feature]: enabled — карточка включена; rules — расписание (используется только при событии «по расписанию»). */
    class Card(val id: String, val title: String, val trigger: String, val feature: AutomationPlan.Feature, val tiles: List<AutomationTiles.Tile>, val ssid: String = "")

    private class Parsed(val id: String, val title: String, val trigger: String, val enabled: Boolean, val rules: List<IntArray>, val ssid: String)

    private val lock = Any()
    private var loaded = false
    private var cards: List<Card> = emptyList()

    fun isCustom(feature: String?): Boolean = feature != null && feature.startsWith(PREFIX) && feature.length > PREFIX.length
    fun keyOf(id: String): String = PREFIX + id
    private fun idOf(key: String): String = key.removePrefix(PREFIX)

    // ---------- хранение ----------

    private fun tileToJson(t: AutomationTiles.Tile): JSONObject =
        JSONObject().put("nx", t.nx.toDouble()).put("ny", t.ny.toDouble()).put("id", t.id).put("desc", t.desc).put("text", t.text).put("cls", t.cls)
            .put("act", t.action).put("con", t.onColor).put("coff", t.offColor)

    private fun tileFromJson(o: JSONObject): AutomationTiles.Tile? {
        val t = AutomationTiles.Tile(o.optDouble("nx", -1.0).toFloat(), o.optDouble("ny", -1.0).toFloat(), o.optString("id", ""), o.optString("desc", ""), o.optString("text", ""), o.optString("cls", ""),
            o.optString("act", AutomationTiles.ACTION_TOGGLE).let { if (it == AutomationTiles.ACTION_ON || it == AutomationTiles.ACTION_OFF) it else AutomationTiles.ACTION_TOGGLE },
            o.optInt("con", AutomationTiles.NO_COLOR), o.optInt("coff", AutomationTiles.NO_COLOR))
        return if (t.nx in 0f..1f && t.ny in 0f..1f) t else null
    }

    private fun ensureLoaded(c: Context) {
        synchronized(lock) {
            if (loaded) return
            loaded = true
            try {
                val raw = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "") ?: ""
                if (raw.isEmpty()) return
                val arr = JSONArray(raw)
                val list = ArrayList<Card>()
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    val id = o.optString("id", "")
                    if (!ID_RE.matches(id)) continue
                    val trigger = o.optString("trigger", TRIGGER_SCHEDULE).let { if (it in TRIGGERS) it else TRIGGER_SCHEDULE }
                    val tiles = ArrayList<AutomationTiles.Tile>()
                    val ta = o.optJSONArray("tiles") ?: JSONArray()
                    for (k in 0 until ta.length()) {
                        val t = tileFromJson(ta.optJSONObject(k) ?: continue) ?: continue
                        tiles.add(t)
                    }
                    list.add(Card(id, o.optString("title", ""), trigger, AutomationPlan.decode(o.optString("sched", "")), tiles.take(MAX_TILES), o.optString("ssid", "").take(MAX_SSID)))
                }
                cards = list.take(MAX_CARDS)
            } catch (e: Exception) { }
        }
    }

    /** Под замком. */
    private fun persist(c: Context) {
        try {
            val arr = JSONArray()
            for (cd in cards) {
                val tiles = JSONArray()
                for (t in cd.tiles) tiles.put(tileToJson(t))
                arr.put(JSONObject().put("id", cd.id).put("title", cd.title).put("trigger", cd.trigger).put("sched", AutomationPlan.encode(cd.feature)).put("tiles", tiles).put("ssid", cd.ssid))
            }
            c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, arr.toString()).apply()
        } catch (e: Exception) { }
    }

    // ---------- чтение ----------

    /** Карточка по ключу «c:id»; null — такой нет. */
    fun get(c: Context, key: String): Card? {
        if (!isCustom(key)) return null
        ensureLoaded(c)
        val id = idOf(key)
        synchronized(lock) { return cards.firstOrNull { it.id == id } }
    }

    fun title(c: Context, key: String): String {
        val t = get(c, key)?.title?.trim() ?: ""
        return if (t.isEmpty()) "Без названия" else t
    }

    /** Есть ли хотя бы одна включённая карточка: только тогда отключённая служба доступности — проблема, о которой стоит напоминать. */
    fun hasEnabled(c: Context): Boolean {
        ensureLoaded(c)
        synchronized(lock) { return cards.any { it.feature.enabled } }
    }

    /** Расписания карточек с событием «по расписанию» (ключ «c:id»), для общего будильника [AutomationSchedule]. */
    fun scheduleFeatures(c: Context): Map<String, AutomationPlan.Feature> {
        ensureLoaded(c)
        val out = LinkedHashMap<String, AutomationPlan.Feature>()
        synchronized(lock) {
            for (cd in cards) if (cd.trigger == TRIGGER_SCHEDULE) out[keyOf(cd.id)] = cd.feature
        }
        return out
    }

    /** JSON-массив для страницы: `{id, title, trigger, enabled, rules:[{on, off, days}], tiles:[{x, y, label}]}` (x, y — место значка в % экрана). */
    fun stateJson(c: Context): JSONArray {
        ensureLoaded(c)
        val arr = JSONArray()
        synchronized(lock) {
            for (cd in cards) {
                val rules = JSONArray()
                for (r in cd.feature.rules) rules.put(JSONObject().put("on", r.onMin).put("off", r.offMin).put("days", r.days))
                val tiles = JSONArray()
                for (t in cd.tiles) {
                    val label = if (t.desc.isNotEmpty()) t.desc else t.text
                    tiles.put(JSONObject().put("action", t.action).put("hasOn", t.onColor != AutomationTiles.NO_COLOR).put("hasOff", t.offColor != AutomationTiles.NO_COLOR).put("x", Math.round(t.nx * 100f)).put("y", Math.round(t.ny * 100f)).put("label", label.take(40)))
                }
                arr.put(JSONObject().put("id", cd.id).put("title", cd.title).put("trigger", cd.trigger).put("enabled", cd.feature.enabled).put("rules", rules).put("tiles", tiles).put("ssid", cd.ssid))
            }
        }
        return arr
    }

    // ---------- правка ----------

    /**
     * Сохранить карточки от страницы: JSON-массив `[{id, title, trigger, enabled, rules:[{on, days}]}]` — это весь список (чего в нём нет, то удалено;
     * значки сохраняются за теми, у кого id прежний). false — формат не годится, ничего не менялось.
     */
    fun save(c: Context, json: String?): Boolean {
        if (json == null) return false
        val parsed = ArrayList<Parsed>()
        try {
            val arr = JSONArray(json)
            if (arr.length() > MAX_CARDS) return false
            val seen = HashSet<String>()
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: return false
                var id = o.optString("id", "")
                if (!ID_RE.matches(id)) id = java.lang.Long.toString(System.currentTimeMillis(), 36) + i
                if (!seen.add(id)) return false
                val trigger = o.optString("trigger", TRIGGER_SCHEDULE).let { if (it in TRIGGERS) it else TRIGGER_SCHEDULE }
                val ra = o.optJSONArray("rules") ?: JSONArray()
                if (ra.length() > AutomationPlan.MAX_RULES) return false
                val rules = ArrayList<IntArray>()
                for (k in 0 until ra.length()) {
                    val ro = ra.optJSONObject(k) ?: return false
                    val on = ro.optInt("on", -1)
                    val days = ro.optInt("days", 0) and AutomationPlan.ALL_DAYS
                    if (on < 0 || on > 1439 || days == 0) return false
                    rules.add(intArrayOf(on, -1, days)) // у карточки только «нажать в»
                }
                parsed.add(Parsed(id, o.optString("title", "").trim().take(MAX_TITLE), trigger, o.optBoolean("enabled", false), rules, if (isWifi(trigger)) o.optString("ssid", "").trim().take(MAX_SSID) else ""))
            }
        } catch (e: Exception) {
            return false
        }
        ensureLoaded(c)
        val now = System.currentTimeMillis()
        synchronized(lock) {
            val old = cards.associateBy { it.id }
            val next = ArrayList<Card>()
            for (p in parsed) {
                val prev = old[p.id]
                val feature = AutomationPlan.merge(prev?.feature ?: AutomationPlan.emptyFeature(), p.enabled, p.rules, now)
                next.add(Card(p.id, p.title, p.trigger, feature, prev?.tiles ?: emptyList(), p.ssid))
            }
            cards = next
            persist(c)
        }
        AutomationSchedule.afterCustomChange(c)
        return true
    }

    /** Запомнить ещё один значок карточки [key]; возвращает, каким по счёту он стал (0 — не получилось: карточки нет или значков уже [MAX_TILES]). */
    fun addTile(c: Context, key: String, t: AutomationTiles.Tile): Int {
        if (!isCustom(key)) return 0
        ensureLoaded(c)
        val id = idOf(key)
        synchronized(lock) {
            val cd = cards.firstOrNull { it.id == id } ?: return 0
            if (cd.tiles.size >= MAX_TILES) return 0
            val tiles = cd.tiles + t
            cards = cards.map { if (it.id == id) Card(it.id, it.title, it.trigger, it.feature, tiles, it.ssid) else it }
            persist(c)
            return tiles.size
        }
    }

    /** Убрать значок номер [index] (с нуля) у карточки [key]. */
    fun removeTile(c: Context, key: String, index: Int): Boolean {
        if (!isCustom(key)) return false
        ensureLoaded(c)
        val id = idOf(key)
        synchronized(lock) {
            val cd = cards.firstOrNull { it.id == id } ?: return false
            if (index < 0 || index >= cd.tiles.size) return false
            val tiles = cd.tiles.filterIndexed { i, _ -> i != index }
            cards = cards.map { if (it.id == id) Card(it.id, it.title, it.trigger, it.feature, tiles, it.ssid) else it }
            persist(c)
            return true
        }
    }

    /** Заменить значок номер [index] (с нуля) у карточки [key] результатом [f]. false — карточки или значка нет. */
    private fun updateTile(c: Context, key: String, index: Int, f: (AutomationTiles.Tile) -> AutomationTiles.Tile): Boolean {
        if (!isCustom(key)) return false
        ensureLoaded(c)
        val id = idOf(key)
        synchronized(lock) {
            val cd = cards.firstOrNull { it.id == id } ?: return false
            if (index < 0 || index >= cd.tiles.size) return false
            val tiles = cd.tiles.mapIndexed { i, t -> if (i == index) f(t) else t }
            cards = cards.map { if (it.id == id) Card(it.id, it.title, it.trigger, it.feature, tiles, it.ssid) else it }
            persist(c)
            return true
        }
    }

    /** Действие значка: [AutomationTiles.ACTION_TOGGLE] / [AutomationTiles.ACTION_ON] / [AutomationTiles.ACTION_OFF]. */
    fun setTileAction(c: Context, key: String, index: Int, action: String): Boolean {
        if (action != AutomationTiles.ACTION_TOGGLE && action != AutomationTiles.ACTION_ON && action != AutomationTiles.ACTION_OFF) return false
        return updateTile(c, key, index) { it.with(action = action) }
    }

    /** Запомнить цвет значка: [on] — во включённом состоянии, иначе в выключенном. */
    fun setTileColor(c: Context, key: String, index: Int, on: Boolean, color: Int): Boolean =
        updateTile(c, key, index) { if (on) it.with(onColor = color) else it.with(offColor = color) }

    // ---------- профиль устройства (для облака) ----------

    /**
     * Профиль автоматизаций для облака: JSON-массив `[{id, title, trigger, enabled, rules:[{on, days}], tiles:[{nx, ny, id, desc, text, cls, act}]}]`.
     * Только сами автоматизации. Цвета значков шторки (общие и у значков) и разрешения (служба доступности и прочее) в профиль не входят —
     * на каждом устройстве они настраиваются отдельно.
     */
    fun profileJson(c: Context): String {
        ensureLoaded(c)
        val arr = JSONArray()
        synchronized(lock) {
            for (cd in cards) {
                val rules = JSONArray()
                for (r in cd.feature.rules) rules.put(JSONObject().put("on", r.onMin).put("days", r.days))
                val tiles = JSONArray()
                for (t in cd.tiles) {
                    tiles.put(JSONObject().put("nx", t.nx.toDouble()).put("ny", t.ny.toDouble()).put("id", t.id).put("desc", t.desc).put("text", t.text).put("cls", t.cls).put("act", t.action))
                }
                arr.put(JSONObject().put("id", cd.id).put("title", cd.title).put("trigger", cd.trigger).put("enabled", cd.feature.enabled).put("rules", rules).put("tiles", tiles).put("ssid", cd.ssid))
            }
        }
        return arr.toString()
    }

    /**
     * Применить профиль [json] (формат [profileJson]) к этому устройству: список карточек заменяется целиком. Цвета значков и разрешения не трогаются
     * (цвета значков самих карточек остаются «не запомнены»: служба берёт общие цвета этого устройства). false — формат не годится, ничего не менялось.
     */
    fun applyProfile(c: Context, json: String?): Boolean {
        if (json == null) return false
        val next = ArrayList<Card>()
        val now = System.currentTimeMillis()
        try {
            val arr = JSONArray(json)
            if (arr.length() > MAX_CARDS) return false
            val seen = HashSet<String>()
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: return false
                val id = o.optString("id", "")
                if (!ID_RE.matches(id) || !seen.add(id)) return false
                val trigger = o.optString("trigger", TRIGGER_SCHEDULE).let { if (it in TRIGGERS) it else TRIGGER_SCHEDULE }
                val ra = o.optJSONArray("rules") ?: JSONArray()
                if (ra.length() > AutomationPlan.MAX_RULES) return false
                val rules = ArrayList<IntArray>()
                for (k in 0 until ra.length()) {
                    val ro = ra.optJSONObject(k) ?: return false
                    val on = ro.optInt("on", -1)
                    val days = ro.optInt("days", 0) and AutomationPlan.ALL_DAYS
                    if (on < 0 || on > 1439 || days == 0) return false
                    rules.add(intArrayOf(on, -1, days))
                }
                val tiles = ArrayList<AutomationTiles.Tile>()
                val ta = o.optJSONArray("tiles") ?: JSONArray()
                for (k in 0 until ta.length()) {
                    val to = ta.optJSONObject(k) ?: return false
                    val act = to.optString("act", AutomationTiles.ACTION_TOGGLE).let { if (it == AutomationTiles.ACTION_ON || it == AutomationTiles.ACTION_OFF) it else AutomationTiles.ACTION_TOGGLE }
                    val t = AutomationTiles.Tile(to.optDouble("nx", -1.0).toFloat(), to.optDouble("ny", -1.0).toFloat(), to.optString("id", ""), to.optString("desc", ""), to.optString("text", ""), to.optString("cls", ""), act)
                    if (t.nx !in 0f..1f || t.ny !in 0f..1f) return false
                    tiles.add(t)
                }
                val feature = AutomationPlan.merge(AutomationPlan.emptyFeature(), o.optBoolean("enabled", false), rules, now)
                next.add(Card(id, o.optString("title", "").trim().take(MAX_TITLE), trigger, feature, tiles.take(MAX_TILES), if (isWifi(trigger)) o.optString("ssid", "").trim().take(MAX_SSID) else ""))
            }
        } catch (e: Exception) {
            return false
        }
        ensureLoaded(c)
        synchronized(lock) {
            cards = next
            persist(c)
        }
        AutomationSchedule.afterCustomChange(c)
        return true
    }

    // ---------- события ----------

    /**
     * Наступило событие [trigger] (начало / окончание тренировки, подключение к Wi-Fi / отключение от него): выполнить все включённые карточки с таким событием.
     * Для событий Wi-Fi [ssid] — имя сети: срабатывают только карточки, у которых выбрана именно она. Не бросает исключений.
     */
    fun onTrigger(c: Context, trigger: String, ssid: String? = null) {
        try {
            val app = c.applicationContext
            ensureLoaded(app)
            val wifi = isWifi(trigger)
            if (wifi && ssid.isNullOrEmpty()) return
            DeferredDownloads.onTrigger(app, trigger, ssid) // те же условия запускают отложенные загрузки
            val ids = synchronized(lock) { cards.filter { it.trigger == trigger && it.feature.enabled && (!wifi || it.ssid == ssid) }.map { it.id } }
            for (id in ids) AutomationRunner.requestCustom(app, id, SOURCE_EVENT)
        } catch (e: Exception) { }
    }
}
