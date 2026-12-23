package com.app.lifetracker
// Версия: 2.2 (23.12) — Wi-Fi в приоритете: мобильные и VPN-интерфейсы не участвуют в поиске и не попадают в подсказки; адрес из своей Wi-Fi-подсети
// не вытесняется адресом похуже; сокет не привязывается к мобильной сети или VPN. Откат: LanSync.kt 2.1.
// Версия: 2.1 (22.12) — прямая передача файлов задач ([LanFetch]): `/lan/rawfile` обслуживается без страницы; ожидание соединения 6 с. Откат: LanSync.kt 2.0.
// Версия: 2.0 (18.12) — структурная правка: две области связи. Кроме устройств своего аккаунта (ключ от кода синхронизации) оболочка находит и принимает участников
// ОБЩИХ ЗАДАЧ: у них разные коды аккаунта, поэтому их ключ связи строится на коде группы ([LanWire.groupKey]); код группы сообщает страница ([setGroup], мост `lanGroup`).
// В группе доступны только каналы `/lan/grp…` ([LanLogic.pathAllowed]) — личные данные (state, заметки, книги…) участнику группы не отдаются ни при каких условиях;
// и наоборот, личные устройства к групповым каналам не допускаются. Устройство группы в списке страницы имеет id `g:<id устройства>` и `realm:"group"`.
// Откат: LanSync.kt 1.1, LanWire.java 1.0, убрать `lanGroup` из NativeBridge.kt.
// Версия: 1.1 (08.12) — работа при заблокированном экране ([LanKeep]): приём не закрывается при сворачивании; входящее и исходящее обращение будит страницу ([LanKeep.touch]);
// блокировка multicast держится только в окнах сверки ([setRadioActive]); [nudge] — «ищи прямо сейчас» в начале окна; адреса найденных устройств запоминаются надолго
// (SharedPreferences `lan_known`) и пробуются рукопожатием, даже когда маячков не слышно, — так спящее устройство, у которого сменился только экран, находится сразу, как проснётся.
// Откат: LanSync.kt 1.0.
// Версия: 1.0 (07.12) — синхронизация устройств одного аккаунта по Wi-Fi или точке доступа, без интернета (шаг 1: транспорт и поиск устройств).
//
// Что делает оболочка. Страница (lansync.js) решает, ЧТО обменивать (общий state, хранилища движка), а оболочка только:
//  * слушает TCP-порт и принимает запросы от других устройств этого же аккаунта (протокол и шифрование — [LanWire]);
//  * ищет эти устройства: маячки по UDP (широковещательно в каждой подсети, на шлюз — это хозяин точки доступа, на адреса-подсказки из облака),
//    плюс ответный маячок тому, кто нас нашёл (хватает, чтобы один из двух слышал другого);
//  * по запросу страницы отправляет запрос выбранному устройству и возвращает ответ.
// Сами тела запросов и ответов страница читает и пишет обычным fetch на `https://localhost/__lan/in/<id>` и `__lan/out/<id>` ([WebAssetServer]):
// мегабайты состояния не гоняются через мост строками.
//
// Mac-адреса не используются: с Android 6 система отдаёт приложению заглушку, с Android 10 адрес ещё и случайный для каждой сети.
// Устройство однозначно определяет его deviceId (тот же, что у реестра устройств в облаке), адрес — IP из маячка или из облака.
//
// Страница отвечает на запросы, пока она бодрствует: на экране — всегда, в фоне — когда её разбудила оболочка ([LanKeep]: по запросу другого устройства,
// в окнах сверки, на зарядке). Если фоновое дежурство выключено, страница по-прежнему вызывает lanStop при скрытии. Запрос, на который страница не успела
// ответить, получает 503 — другая сторона повторит позже.
//
// Откат: удалить файл, LanWire.java, вызовы LanSync из NativeBridge.kt / MainActivity.kt / WebAssetServer.kt и строку CHANGE_WIFI_MULTICAST_STATE в манифесте.

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.wifi.WifiManager
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.net.SocketTimeoutException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

/** Правила без Android — проверяются JVM-тестами ([LanSyncTest]). */
object LanLogic {
    /** Широковещательный адрес подсети: адрес с единицами во всех битах за пределами префикса. */
    fun broadcastOf(ip: ByteArray, prefix: Int): ByteArray {
        val out = ip.copyOf()
        val p = prefix.coerceIn(0, 32)
        for (i in out.indices) {
            val bitsInByte = (p - i * 8).coerceIn(0, 8)
            val hostMask = 0xFF shr bitsInByte
            out[i] = (out[i].toInt() or hostMask).toByte()
        }
        return out
    }

    /** Два адреса в одной подсети с данным префиксом. */
    fun sameSubnet(a: ByteArray, b: ByteArray, prefix: Int): Boolean {
        if (a.size != b.size) return false
        val p = prefix.coerceIn(0, a.size * 8)
        for (i in a.indices) {
            val bitsInByte = (p - i * 8).coerceIn(0, 8)
            val mask = (0xFF shl (8 - bitsInByte)) and 0xFF
            if ((a[i].toInt() and mask) != (b[i].toInt() and mask)) return false
        }
        return true
    }

    /** Адрес из DhcpInfo.gateway (целое, младший байт — первый октет) в текст; 0 — нет шлюза. */
    fun gatewayText(g: Int): String? {
        if (g == 0) return null
        return "" + (g and 0xFF) + "." + ((g shr 8) and 0xFF) + "." + ((g shr 16) and 0xFF) + "." + ((g shr 24) and 0xFF)
    }

    /** Префикс id устройства группы в списке страницы: id одного и того же телефона в личной области и в группе не должны совпасть. */
    const val GROUP_PREFIX = "g:"

    /** Id в списке страницы: у устройства аккаунта — сам id устройства, у участника группы — `g:<id>`. */
    fun peerKey(realm: String, deviceId: String): String = if (realm == LanWire.REALM_GROUP) GROUP_PREFIX + deviceId else deviceId

    /** Область по id из списка страницы. */
    fun realmOfKey(key: String): String = if (key.startsWith(GROUP_PREFIX)) LanWire.REALM_GROUP else LanWire.REALM_ACCOUNT

    /** Групповой канал: `/lan/grp…` (имя из букв, цифр, `_` и `-`). */
    fun isGroupPath(path: String): Boolean = Regex("^/lan/grp[A-Za-z0-9_-]*$").matches(path)

    /** Какие пути можно в какой области: участнику группы — только групповые каналы, устройству аккаунта — любые, кроме групповых. */
    fun pathAllowed(realm: String, path: String): Boolean =
        if (realm == LanWire.REALM_GROUP) isGroupPath(path) else !path.startsWith("/lan/grp")

    private val NOT_LAN_PREFIXES = listOf("rmnet", "r_rmnet", "rev_rmnet", "ccmni", "ccinet", "pdp", "ppp", "tun", "tap", "wg", "ipsec", "clat", "v4-", "dummy", "seth")

    /** Интерфейс локальной сети (Wi-Fi, точка доступа, Ethernet, USB-модем): не мобильные данные и не VPN. */
    fun isLanInterface(name: String): Boolean {
        val n = name.lowercase()
        return NOT_LAN_PREFIXES.none { n.startsWith(it) }
    }

    /**
     * Насколько хорош адрес устройства: 3 — 192.168.x.x в нашей локальной подсети, 2 — другой адрес нашей локальной подсети,
     * 0 — всё остальное (через маршрутизацию, VPN, мобильную сеть). [locals] — пары «наш адрес, префикс».
     */
    fun rankOf(ip: ByteArray, locals: List<Pair<ByteArray, Int>>): Int {
        if (ip.size != 4) return 0
        val b0 = ip[0].toInt() and 0xFF
        val b1 = ip[1].toInt() and 0xFF
        if (b0 == 100 && b1 in 64..127) return 0 // CGNAT и VPN-сети вроде Tailscale
        if (locals.none { sameSubnet(it.first, ip, it.second) }) return 0
        return if (b0 == 192 && b1 == 168) 3 else 2
    }

    /** Подходит ли адрес для связи по локальной сети: не пустой IPv4 и не «сам на себя». */
    fun usableLocalV4(ip: ByteArray): Boolean {
        if (ip.size != 4) return false
        val b0 = ip[0].toInt() and 0xFF
        val b1 = ip[1].toInt() and 0xFF
        if (b0 == 0 || b0 == 127) return false
        if (b0 == 169 && b1 == 254) return false // link-local без DHCP
        return true
    }
}

object LanSync {

    const val UDP_PORT = 47820
    const val TCP_PORT_BASE = 47821
    private const val TCP_PORT_COUNT = 10
    private const val BEACON_EVERY_MS = 4000L
    private const val PEER_FRESH_MS = 15000L
    private const val PEER_FORGET_MS = 120000L
    private const val RESPOND_TIMEOUT_MS = 40000L
    private const val ACK_TIMEOUT_MS = 15000L // страницу, спавшую в фоне, надо сперва разбудить
    private const val LOG_MAX = 60
    private const val KNOWN_MAX = 16
    private const val GROUP_ID_MAX = 128
    private const val KNOWN_PREFS = "lan_known"

    /** [key] — id в списке страницы (см. [LanLogic.peerKey]), [devId] — настоящий id устройства, [realm] — область, в которой оно найдено. */
    class Peer(val key: String, val devId: String, val realm: String, @Volatile var ip: String, @Volatile var port: Int, @Volatile var seen: Long)

    private class LocalAddr(val ip: Inet4Address, val prefix: Int)

    private val lock = Any()
    @Volatile private var running = false
    @Volatile private var gen = 0
    private var appCtx: Context? = null
    private var syncId = ""
    private var deviceId = ""
    private var accountRealm: LanWire.Realm? = null
    @Volatile private var realms: List<LanWire.Realm> = emptyList() // области, с которыми принимаем и ищем: личная и (если есть код группы) групповая
    @Volatile private var desiredGroupId = "" // код группы от страницы; живёт между запусками приёма
    private var server: ServerSocket? = null
    private var udpRx: DatagramSocket? = null
    @Volatile private var tcpPort = 0
    private var multicastLock: WifiManager.MulticastLock? = null
    private val pool: ExecutorService = Executors.newCachedThreadPool()

    private val peers = ConcurrentHashMap<String, Peer>()
    private val lastReply = ConcurrentHashMap<String, Long>()
    @Volatile private var hintIps: List<String> = emptyList()
    @Volatile private var hintPort = 0
    @Volatile private var nudgeFlag = false
    // id → «ip:порт» последнего успешного контакта; живёт между запусками и в фоне (peers забывает через PEER_FORGET_MS)
    private val known = ConcurrentHashMap<String, String>()

    private val inBodies = ConcurrentHashMap<Int, ByteArray>()
    private val outBodies = ConcurrentHashMap<Int, ByteArray>()
    private val waiters = ConcurrentHashMap<Int, LinkedBlockingQueue<Pair<Int, ByteArray>>>()
    private val localReqId = AtomicInteger(1)
    private val wireReqId = AtomicInteger(1)
    private val logLines = ArrayDeque<String>()

    // ---------- запуск и остановка ----------

    /** Запускает приём и поиск. Повторный вызов с теми же данными ничего не меняет. false — не удалось занять порт. */
    fun start(ctx: Context, syncId: String, deviceId: String): Boolean {
        if (syncId.isEmpty() || deviceId.isEmpty() || deviceId.toByteArray(Charsets.UTF_8).size > LanWire.MAX_ID_LEN) return false
        return synchronized(lock) { startLocked(ctx, syncId, deviceId) }
    }

    private fun startLocked(ctx: Context, syncId: String, deviceId: String): Boolean {
        if (running && syncId == this.syncId && deviceId == this.deviceId) return true
        stopLocked()
        appCtx = ctx.applicationContext
        loadKnown()
        this.syncId = syncId
        this.deviceId = deviceId
        accountRealm = LanWire.realm(LanWire.REALM_ACCOUNT, LanWire.accountKey(syncId))
        rebuildRealmsLocked()
        val ss = openServer()
        if (ss == null) {
            log("не удалось занять порт ${TCP_PORT_BASE}..${TCP_PORT_BASE + TCP_PORT_COUNT - 1}")
            return false
        }
        server = ss
        tcpPort = ss.localPort
        val rx: DatagramSocket? = try {
            val d = DatagramSocket(null)
            d.reuseAddress = true
            d.broadcast = true
            d.bind(InetSocketAddress(UDP_PORT))
            d.soTimeout = 2000
            d
        } catch (e: Exception) {
            log("UDP-приём не запущен: ${e.message} (поиск только по подсказкам и шлюзу)")
            null
        }
        udpRx = rx
        try {
            val wm = ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
            val ml = wm?.createMulticastLock("lifetracker-lan")
            ml?.setReferenceCounted(false)
            ml?.acquire()
            multicastLock = ml
        } catch (e: Exception) {
            log("MulticastLock: ${e.message}")
        }
        running = true
        gen++
        val g = gen
        Thread({ acceptLoop(g, ss) }, "lan-accept").apply { isDaemon = true }.start()
        if (rx != null) Thread({ udpLoop(g, rx) }, "lan-udp").apply { isDaemon = true }.start()
        Thread({ beaconLoop(g) }, "lan-beacon").apply { isDaemon = true }.start()
        log("запущено: порт $tcpPort, устройство $deviceId")
        return true
    }

    fun stop() {
        synchronized(lock) { stopLocked() }
    }

    private fun stopLocked() {
        if (!running && server == null && udpRx == null) return
        running = false
        gen++
        try { server?.close() } catch (e: Exception) { }
        try { udpRx?.close() } catch (e: Exception) { }
        server = null
        udpRx = null
        try { multicastLock?.release() } catch (e: Exception) { }
        multicastLock = null
        peers.clear()
        lastReply.clear()
        realms = emptyList()
        accountRealm = null
        for (q in waiters.values) q.offer(Pair(503, ByteArray(0)))
        waiters.clear()
        inBodies.clear()
        outBodies.clear()
        log("остановлено")
    }

    private fun rebuildRealmsLocked() {
        val list = ArrayList<LanWire.Realm>(2)
        accountRealm?.let { list.add(it) }
        if (accountRealm != null && desiredGroupId.isNotEmpty()) list.add(LanWire.realm(LanWire.REALM_GROUP, LanWire.groupKey(desiredGroupId)))
        realms = list
    }

    /**
     * Код группы общих задач от страницы ("" — группы нет). Устройства группы ищутся и принимаются тем же приёмом, что и свои, но по ключу группы.
     * Сменилась или пропала группа — найденные устройства прежней группы забываются.
     */
    fun setGroup(groupId: String?) {
        val id = (groupId ?: "").trim().take(GROUP_ID_MAX)
        synchronized(lock) {
            if (id == desiredGroupId) return
            desiredGroupId = id
            rebuildRealmsLocked()
            for (p in peers.values.toList()) if (p.realm == LanWire.REALM_GROUP) peers.remove(p.key)
            for (k in known.keys.toList()) if (k.startsWith(LanLogic.GROUP_PREFIX)) known.remove(k)
            for (k in lastReply.keys.toList()) if (k.startsWith(LanLogic.GROUP_PREFIX)) lastReply.remove(k)
            if (running) log(if (id.isEmpty()) "группа общих задач отключена" else "группа общих задач подключена")
        }
        if (running) {
            notifyPeers()
            nudge()
        }
    }

    private fun openServer(): ServerSocket? {
        for (i in 0 until TCP_PORT_COUNT) {
            try {
                val ss = ServerSocket()
                ss.reuseAddress = true
                ss.bind(InetSocketAddress(TCP_PORT_BASE + i))
                return ss
            } catch (e: IOException) {
                // порт занят — следующий
            }
        }
        return null
    }

    // ---------- приём запросов от других устройств ----------

    private fun acceptLoop(g: Int, ss: ServerSocket) {
        while (g == gen && !ss.isClosed) {
            val s = try { ss.accept() } catch (e: IOException) { break }
            pool.execute { serve(g, s) }
        }
    }

    private fun serve(g: Int, s: Socket) {
        try {
            s.soTimeout = 15000
            s.tcpNoDelay = true
            val ses = LanWire.serverHandshake(s, realms, deviceId)
            appCtx?.let { LanKeep.knock(it) } // достучался свой (рукопожатие прошло): процессору не засыпать, пока придёт запрос (пробные подключения запроса не шлют)
            s.soTimeout = 30000
            val rq = LanWire.unpackRequest(ses.recv())
            appCtx?.let { LanKeep.touch(it) } // настоящий запрос: страницу, если она спит в фоне, будим
            val wireId = rq[0] as Int
            val rawPath = rq[1] as String
            val body = rq[2] as ByteArray
            // «путь \t порт»: клиент сообщает свой порт приёма, чтобы мы могли ответить ему первыми, даже если его маячков не слышим
            val tab = rawPath.indexOf('\t')
            val path = if (tab >= 0) rawPath.substring(0, tab) else rawPath
            val peerPort = if (tab >= 0) rawPath.substring(tab + 1).toIntOrNull() ?: 0 else 0
            val remote = s.inetAddress?.hostAddress
            if (remote != null && peerPort in 1..65535) noteSeen(ses.realm, ses.peerId, remote, peerPort)
            // участник группы получает только групповые каналы, устройство аккаунта — только свои: чужую область страница не видит вовсе
            if (!LanLogic.pathAllowed(ses.realm, path)) {
                log("запрос $path от ${ses.peerId} (${ses.realm}) отклонён")
                ses.send(LanWire.packResponse(wireId, 403, ByteArray(0)))
                return
            }
            // кусок файла задачи отдаём прямо с диска (только своим устройствам), страницу не трогаем
            val ctx = appCtx
            if (path == LanFetch.PATH && ses.realm == LanWire.REALM_ACCOUNT && ctx != null) {
                val raw = LanFetch.serve(ctx, body)
                ses.send(LanWire.packResponseRaw(wireId, raw.first, raw.second))
                return
            }
            val peerKeyForPage = LanLogic.peerKey(ses.realm, ses.peerId)

            val id = localReqId.getAndIncrement()
            inBodies[id] = body
            val q = LinkedBlockingQueue<Pair<Int, ByteArray>>(1)
            waiters[id] = q
            val ack = LinkedBlockingQueue<String>(1)
            val sent = runJs(
                "window.LanSync&&window.LanSync.onRequest&&window.LanSync.onRequest($id,${JSONObject.quote(peerKeyForPage)},${JSONObject.quote(path)})"
            ) { r -> ack.offer(r ?: "null") }
            var res: Pair<Int, ByteArray>? = null
            if (sent && g == gen) {
                val a = ack.poll(ACK_TIMEOUT_MS, TimeUnit.MILLISECONDS)
                if (a == "true") res = q.poll(RESPOND_TIMEOUT_MS, TimeUnit.MILLISECONDS)
            }
            inBodies.remove(id)
            waiters.remove(id)
            val status = res?.first ?: 503
            ses.send(LanWire.packResponse(wireId, status, res?.second ?: ByteArray(0)))
        } catch (e: Exception) {
            // чужой, оборванный или не прошедший проверку — молча закрываем
        } finally {
            try { s.close() } catch (e: Exception) { }
        }
    }

    // ---------- исходящие запросы по просьбе страницы ----------

    /** Запрос устройству [peerId]; ответ (статус 0 — не дошли) страница заберёт на `__lan/out/<reqId>` после вызова onResponse. */
    fun requestAsync(reqId: Int, peerId: String, path: String, body: ByteArray) {
        val g = gen
        appCtx?.let { LanKeep.touch(it) }
        pool.execute {
            var status = 0
            try {
                val peer = peers[peerId] ?: throw IOException("устройство не найдено в сети")
                if (!LanLogic.pathAllowed(peer.realm, path)) throw IOException("путь $path не для этой области (${peer.realm})")
                val r = call(peer, path, body)
                status = r.first
                appCtx?.let { LanKeep.touch(it) } // обмен идёт — страница и процессор ещё нужны
                if (g == gen) outBodies[reqId] = r.second
            } catch (e: Exception) {
                log("запрос $path к $peerId: ${e.message ?: e.javaClass.simpleName}")
            }
            if (g == gen) runJs("window.LanSync&&window.LanSync.onResponse&&window.LanSync.onResponse($reqId,$status)", null)
        }
    }

    /** Запрос найденному устройству для [LanFetch] (только личная область). */
    fun callPeer(peerId: String, path: String, body: ByteArray): Pair<Int, ByteArray> {
        val peer = peers[peerId] ?: throw IOException("устройство не найдено в сети")
        if (peer.realm != LanWire.REALM_ACCOUNT) throw IOException("не своё устройство")
        return call(peer, path, body)
    }

    private fun call(peer: Peer, path: String, body: ByteArray): Pair<Int, ByteArray> {
        val s = connect(peer.ip, peer.port, 6000)
        try {
            s.soTimeout = 15000
            s.tcpNoDelay = true
            val realm = realms.firstOrNull { it.name == peer.realm } ?: throw IOException("область связи уже отключена")
            val ses = LanWire.clientHandshake(s, realm, deviceId)
            if (ses.peerId != peer.devId) throw IOException("по этому адресу уже другое устройство")
            s.soTimeout = 90000
            val id = 1 + (wireReqId.incrementAndGet() and 0x3fffffff)
            val r = LanWire.clientCall(ses, id, path + "\t" + tcpPort, body)
            return Pair(r[0] as Int, r[1] as ByteArray)
        } finally {
            try { s.close() } catch (e: Exception) { }
        }
    }

    private fun connect(ip: String, port: Int, timeoutMs: Int): Socket {
        val s = Socket()
        try {
            bindToNetworkFor(s, ip)
            s.connect(InetSocketAddress(ip, port), timeoutMs)
            return s
        } catch (e: IOException) {
            try { s.close() } catch (e2: Exception) { }
            throw e
        }
    }

    /**
     * Если у Wi-Fi нет интернета (чужая точка доступа без мобильных данных), система может считать главной сетью мобильную, и обращение
     * к 192.168.x.x уйдёт мимо Wi-Fi. Поэтому сокет привязывается к той сети, в подсети которой лежит адрес. Не вышло — как есть.
     */
    @Suppress("DEPRECATION")
    private fun networkFor(ip: ByteArray): Network? {
        val ctx = appCtx ?: return null
        return try {
            val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            for (n in cm.allNetworks) {
                val caps = cm.getNetworkCapabilities(n)
                if (caps != null && (caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN) || caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR))) continue
                val lp = cm.getLinkProperties(n) ?: continue
                for (la in lp.linkAddresses) {
                    val a = la.address
                    if (a is Inet4Address && LanLogic.sameSubnet(a.address, ip, la.prefixLength)) return n
                }
            }
            null
        } catch (e: Exception) {
            null
        }
    }

    private fun bindToNetworkFor(s: Socket, ip: String) {
        try {
            val addr = InetAddress.getByName(ip)
            val n = networkFor(addr.address) ?: return
            n.bindSocket(s)
        } catch (e: Exception) {
            // не критично: пойдёт по маршруту системы
        }
    }

    // ---------- поиск устройств ----------

    private fun noteSeen(realm: String, id: String, ip: String, port: Int) {
        if (id == deviceId) return
        val key = LanLogic.peerKey(realm, id)
        val now = System.currentTimeMillis()
        val old = peers[key]
        // тот же сосед слышен и по Wi-Fi, и по другому пути: пока Wi-Fi-адрес жив, худший его не вытесняет
        if (old != null && old.ip != ip && now - old.seen <= PEER_FRESH_MS && rankIp(ip) < rankIp(old.ip)) return
        rememberKnown(key, ip, port)
        if (old == null) {
            peers[key] = Peer(key, id, realm, ip, port, now)
            log("найдено устройство $key по адресу $ip:$port")
            notifyPeers()
        } else {
            val changed = old.ip != ip || old.port != port
            old.ip = ip
            old.port = port
            val wasStale = now - old.seen > PEER_FRESH_MS
            old.seen = now
            if (changed || wasStale) notifyPeers()
        }
    }

    private fun rankIp(ip: String): Int = try {
        LanLogic.rankOf(InetAddress.getByName(ip).address, localAddrs().map { Pair(it.ip.address, it.prefix) })
    } catch (e: Exception) {
        0
    }

    private fun notifyPeers() {
        runJs("window.LanSync&&window.LanSync.onPeers&&window.LanSync.onPeers()", null)
    }

    private fun udpLoop(g: Int, rx: DatagramSocket) {
        val buf = ByteArray(512)
        while (g == gen && !rx.isClosed) {
            try {
                val pkt = DatagramPacket(buf, buf.size)
                rx.receive(pkt)
                val text = String(pkt.data, 0, pkt.length, Charsets.UTF_8)
                val parsed = LanWire.parseBeacon(realms, text) ?: continue
                val id = parsed[0] as String
                val port = parsed[1] as Int
                val realm = parsed[2] as LanWire.Realm
                if (id == deviceId) continue
                val ip = pkt.address?.hostAddress ?: continue
                noteSeen(realm.name, id, ip, port)
                // ответный маячок тому, кто нас нашёл (не чаще раза в 3 с), — той же области, в которой он нас нашёл: если наши широковещательные до него не доходят, он узнает о нас отсюда
                val now = System.currentTimeMillis()
                val rkey = LanLogic.peerKey(realm.name, id)
                val last = lastReply[rkey] ?: 0L
                if (now - last > 3000) {
                    lastReply[rkey] = now
                    sendUnicast(ip, beaconBytesFor(realm))
                }
            } catch (e: SocketTimeoutException) {
                // тихо ждём дальше
            } catch (e: Exception) {
                if (g != gen) break
            }
        }
    }

    private fun beaconBytesFor(r: LanWire.Realm): ByteArray = LanWire.beaconText(r.key, deviceId, tcpPort).toByteArray(Charsets.UTF_8)

    /** Маячки всех областей: личного и (если есть группа) группового. */
    private fun allBeacons(): List<ByteArray> = realms.map { beaconBytesFor(it) }

    private fun sendUnicastAll(ip: String, beacons: List<ByteArray>) {
        for (b in beacons) sendUnicast(ip, b)
    }

    private fun beaconLoop(g: Int) {
        var round = 0
        while (g == gen) {
            try {
                val beacons = allBeacons()
                val locals = localAddrs()
                for (la in locals) {
                    val bc = LanLogic.broadcastOf(la.ip.address, la.prefix)
                    for (bytes in beacons) sendFrom(la, InetAddress.getByAddress(bc), bytes)
                }
                // шлюз: если мы клиент чужой точки доступа, шлюз — это её хозяин
                val gw = gatewayIp()
                if (gw != null) sendUnicastAll(gw, beacons)
                // адреса-подсказки из облака и последние известные адреса устройств
                for (ip in hintIps) sendUnicastAll(ip, beacons)
                for (p in peers.values) sendUnicastAll(p.ip, beacons)
                // где UDP закрыт, а TCP пускает: пробуем рукопожатием по шлюзу и подсказкам (раз в несколько кругов, пока никого свежего)
                if (round % 3 == 0 && !anyFresh()) {
                    if (gw != null) for (i in 0 until 3) probeTcp(gw, TCP_PORT_BASE + i)
                    if (hintPort > 0) for (ip in hintIps) probeTcp(ip, hintPort)
                }
                // давно знакомые устройства, которых сейчас не слышно (спят, экран погашен): стучимся по последнему адресу — если проснулись, ответят
                if (round % 2 == 0 || nudgeFlag) {
                    val now0 = System.currentTimeMillis()
                    for ((kid, addr) in known) {
                        val p = peers[kid]
                        if (p != null && now0 - p.seen <= PEER_FRESH_MS) continue
                        val kRealm = LanLogic.realmOfKey(kid)
                        if (kRealm == LanWire.REALM_GROUP && desiredGroupId.isEmpty()) continue
                        val c = addr.lastIndexOf(':')
                        if (c <= 0) continue
                        val kip = addr.substring(0, c)
                        val kport = addr.substring(c + 1).toIntOrNull() ?: continue
                        // только адреса из подсетей, в которых мы сейчас есть: адрес чужой (домашней) сети не стоит пробовать — запрос ушёл бы в мобильную сеть и зря будил радио
                        val kb = try { InetAddress.getByName(kip).address } catch (e: Exception) { null } ?: continue
                        if (locals.none { LanLogic.sameSubnet(it.ip.address, kb, it.prefix) }) continue
                        probeTcp(kip, kport, kRealm)
                    }
                }
                val now = System.currentTimeMillis()
                for (p in peers.values) if (now - p.seen > PEER_FORGET_MS) peers.remove(p.key)
            } catch (e: Exception) {
                log("маячок: ${e.message ?: e.javaClass.simpleName}")
            }
            round++
            nudgeFlag = false
            var waited = 0L
            while (g == gen && waited < BEACON_EVERY_MS && !nudgeFlag) {
                try { Thread.sleep(250) } catch (e: InterruptedException) { return }
                waited += 250
            }
        }
    }

    private fun anyFresh(): Boolean {
        val now = System.currentTimeMillis()
        for (p in peers.values) if (now - p.seen <= PEER_FRESH_MS) return true
        return false
    }

    /** Пробное рукопожатие по TCP: настоящее устройство нашего аккаунта (или группы) назовёт свой id — запоминаем его адрес. [only] — пробовать только эту область. */
    private fun probeTcp(ip: String, port: Int, only: String? = null) {
        if (port !in 1..65535) return
        val g = gen
        for (realm in realms) {
            if (only != null && realm.name != only) continue
            pool.execute {
                var s: Socket? = null
                try {
                    s = connect(ip, port, 900)
                    s.soTimeout = 3000
                    val ses = LanWire.clientHandshake(s, realm, deviceId)
                    if (g == gen) noteSeen(realm.name, ses.peerId, ip, port)
                } catch (e: Exception) {
                    // нет такого устройства по этому адресу
                } finally {
                    try { s?.close() } catch (e: Exception) { }
                }
            }
        }
    }

    private fun sendUnicast(ip: String, bytes: ByteArray) {
        try {
            val addr = InetAddress.getByName(ip)
            if (addr !is Inet4Address) return
            val n = networkFor(addr.address)
            val ds = DatagramSocket()
            try {
                if (n != null) { try { n.bindSocket(ds) } catch (e: Exception) { } }
                ds.send(DatagramPacket(bytes, bytes.size, addr, UDP_PORT))
            } finally {
                ds.close()
            }
        } catch (e: Exception) {
            // адрес недоступен — не страшно
        }
    }

    private fun sendFrom(la: LocalAddr, to: InetAddress, bytes: ByteArray) {
        try {
            val n = networkFor(la.ip.address)
            val ds: DatagramSocket
            if (n != null) {
                ds = DatagramSocket()
                try { n.bindSocket(ds) } catch (e: Exception) { }
            } else {
                // интерфейс без «сети» в ConnectivityManager (раздаваемая нами точка доступа): привязка к своему адресу
                ds = DatagramSocket(InetSocketAddress(la.ip, 0))
            }
            try {
                ds.broadcast = true
                ds.send(DatagramPacket(bytes, bytes.size, to, UDP_PORT))
            } finally {
                ds.close()
            }
        } catch (e: Exception) {
            // интерфейс пропал между перечислением и отправкой
        }
    }

    private fun localAddrs(): List<LocalAddr> {
        val out = ArrayList<LocalAddr>()
        try {
            val en = NetworkInterface.getNetworkInterfaces() ?: return out
            while (en.hasMoreElements()) {
                val ni = en.nextElement()
                if (!ni.isUp || ni.isLoopback || ni.isVirtual || !LanLogic.isLanInterface(ni.name)) continue
                for (ia in ni.interfaceAddresses) {
                    val a = ia.address
                    if (a is Inet4Address && LanLogic.usableLocalV4(a.address)) {
                        val prefix = ia.networkPrefixLength.toInt()
                        if (prefix in 8..30) out.add(LocalAddr(a, prefix))
                    }
                }
            }
        } catch (e: Exception) {
            // пустой список — останутся шлюз и подсказки
        }
        return out
    }

    @Suppress("DEPRECATION")
    private fun gatewayIp(): String? {
        val ctx = appCtx ?: return null
        return try {
            val wm = ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager ?: return null
            LanLogic.gatewayText(wm.dhcpInfo?.gateway ?: 0)
        } catch (e: Exception) {
            null
        }
    }

    // ---------- запомненные адреса ----------

    private fun loadKnown() {
        val ctx = appCtx ?: return
        if (known.isNotEmpty()) return
        try {
            val o = JSONObject(ctx.getSharedPreferences(KNOWN_PREFS, Context.MODE_PRIVATE).getString("m", "{}") ?: "{}")
            val it = o.keys()
            while (it.hasNext()) {
                val k = it.next()
                val v = o.optString(k, "")
                if (k.isNotEmpty() && v.isNotEmpty() && known.size < KNOWN_MAX) known[k] = v
            }
        } catch (e: Exception) {
            // нет сохранённых адресов — найдём заново
        }
    }

    private fun rememberKnown(id: String, ip: String, port: Int) {
        val v = "$ip:$port"
        if (known[id] == v) return
        if (known.size >= KNOWN_MAX && !known.containsKey(id)) return
        known[id] = v
        val ctx = appCtx ?: return
        try {
            val o = JSONObject()
            for ((k, a) in known) o.put(k, a)
            ctx.getSharedPreferences(KNOWN_PREFS, Context.MODE_PRIVATE).edit().putString("m", o.toString()).apply()
        } catch (e: Exception) {
            // адрес не сохранился — после перезапуска поищем маячками
        }
    }

    // ---------- что делает дежурный режим ([LanKeep]) ----------

    fun isRunning(): Boolean = running

    /**
     * Блокировка multicast нужна, пока слушаем маячки на включённом экране, в окнах сверки и на зарядке. В остальное время в фоне она отпущена:
     * иначе при погашенном экране процессор просыпается от каждого широковещательного пакета чужой сети.
     */
    fun setRadioActive(active: Boolean) {
        val ml = multicastLock ?: return
        try {
            if (active) {
                if (running && !ml.isHeld) ml.acquire()
            } else {
                if (ml.isHeld) ml.release()
            }
        } catch (e: Exception) {
            // блокировка уже в нужном состоянии
        }
    }

    /** Окно сверки открылось: не ждать следующего круга маячков, искать прямо сейчас. */
    fun nudge() {
        nudgeFlag = true
    }

    /** Строка в журнал обмена (для панели отладки). */
    fun note(text: String) = log(text)

    // ---------- что видит страница ----------

    /** Адреса подсказок из облака (чужие устройства) — для маячков и пробных рукопожатий. */
    fun setHints(ips: List<String>, port: Int) {
        hintIps = ips.filter { it.isNotEmpty() && it.length <= 45 }.take(24)
        hintPort = port
    }

    fun stateJson(): String {
        val o = JSONObject()
        o.put("running", running)
        o.put("port", tcpPort)
        o.put("group", desiredGroupId.isNotEmpty())
        val ips = JSONArray()
        for (la in localAddrs()) ips.put(la.ip.hostAddress)
        o.put("ips", ips)
        val now = System.currentTimeMillis()
        val arr = JSONArray()
        for (p in peers.values) {
            if (now - p.seen > PEER_FRESH_MS) continue
            val po = JSONObject()
            po.put("id", p.key)
            po.put("realm", p.realm)
            po.put("ip", p.ip)
            po.put("port", p.port)
            po.put("ageMs", now - p.seen)
            arr.put(po)
        }
        o.put("peers", arr)
        return o.toString()
    }

    fun inBody(id: Int): ByteArray? = inBodies[id]
    fun outBody(id: Int): ByteArray? = outBodies[id]
    fun release(id: Int) { outBodies.remove(id) }

    /** Ответ страницы на входящий запрос [id]. */
    fun respond(id: Int, status: Int, body: ByteArray) {
        waiters[id]?.offer(Pair(status, body))
    }

    fun logJson(): String {
        val arr = JSONArray()
        synchronized(logLines) { for (l in logLines) arr.put(l) }
        return arr.toString()
    }

    private fun log(text: String) {
        synchronized(logLines) {
            logLines.addLast(text)
            while (logLines.size > LOG_MAX) logLines.removeFirst()
        }
    }

    /** Выполнить скрипт на странице; false — страницы нет. Результат скрипта приходит в [cb]. */
    private fun runJs(js: String, cb: ((String?) -> Unit)?): Boolean {
        val a = MainActivity.instance
        if (a == null) {
            cb?.invoke(null)
            return false
        }
        a.runPageJs(js, cb)
        return true
    }
}
