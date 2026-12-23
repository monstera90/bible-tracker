// Версия: 1.0 (20.12) — синхронизация по Wi-Fi / точке доступа (PLAN_WINDOWS.md, этап 5): порт LanSync.kt 2.0 на Rust.
//
// Что делает оболочка. Страница (lansync.js) решает, ЧТО обменивать (общий state, хранилища движка, книги, файлы задач), а оболочка только:
//  * слушает TCP-порт и принимает запросы от других устройств этого же аккаунта (протокол и шифрование — lanwire.rs, тот же провод, что у Android);
//  * ищет эти устройства: маячки по UDP (широковещательно в каждой подсети, на «вероятный шлюз» — хозяин точки доступа, на адреса-подсказки из облака),
//    плюс ответный маячок тому, кто нас нашёл;
//  * по запросу страницы отправляет запрос выбранному устройству и возвращает ответ.
// Сами тела запросов и ответов страница читает и пишет обычным fetch на `http://lt.localhost/__lan/in/<id>` и `__lan/out/<id>` (main.rs): мегабайты
// состояния не гоняются через мост строками. Мост — синхронный window.LifeTrackerWinLan (адреса /__bridge/lan*, тот же ключ запуска, что у tf* и nt*),
// с теми же именами методов, что у Android-объекта LifeTrackerNative: lansync.js и my.js берут «то, что есть» (my.js 200.6, lansync.js 2.0 не менялся).
//
// Отличия от Android (там, где у Windows другая природа):
//  * шлюза из DHCP нет: вместо него пробуется «первый адрес подсети» (x.x.x.1 — так обычно выглядит хозяин точки доступа и домашний роутер);
//  * привязки сокета к сети (bindToNetwork) нет — Windows сам выбирает интерфейс по подсети адреса; широковещание шлётся с привязкой к адресу интерфейса;
//  * дежурства при погашенном экране (LanKeep) нет: приложение живёт в трее (tray.rs), процесс и приём работают всегда; страницу оболочка будит обычным скриптом;
//  * брандмауэр Windows при первом приёме спросит разрешение для LifeTracker.exe (нужны «частные сети») — без него другие устройства достучаться не смогут.
//
// Чистая логика (LanLogic) и обмен двух экземпляров по петле 127.0.0.1 проверяются `cargo test`.

use std::collections::{HashMap, VecDeque};
use std::io;
use std::net::{IpAddr, Ipv4Addr, SocketAddr, TcpListener, TcpStream, UdpSocket};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use std::sync::{mpsc, Arc, Mutex, MutexGuard};
use std::time::{Duration, Instant};

use serde_json::{json, Value};

use crate::lanwire::{self, Realm};
use crate::taskfiles::TaskFileStore;

// 1.2 (23.12) — Wi-Fi в приоритете: адрес из своей локальной подсети не вытесняется адресом похуже (VPN и т.п.); CGNAT-адреса не публикуются.
// 1.1 (22.12) — прямая передача файлов задач (как LanFetch.kt): `/lan/rawfile` {id, o, n}, ответ — 8 байт «размер» + байты куска.
const RAW_PATH: &str = "/lan/rawfile";
const RAW_CHUNK: u64 = 4 * 1024 * 1024;
const RAW_PAUSES_MS: [u64; 5] = [500, 1500, 3000, 6000, 10000];

/// Ход одной прямой передачи.
#[derive(Clone, Default)]
struct Fetch {
    state: &'static str,
    done: u64,
    total: u64,
    error: String,
}

pub const UDP_PORT: u16 = 47820;
pub const TCP_PORT_BASE: u16 = 47821;
const TCP_PORT_COUNT: u16 = 10;
const BEACON_EVERY_MS: u64 = 4000;
const PEER_FRESH_MS: u64 = 15_000;
const PEER_FORGET_MS: u64 = 120_000;
const RESPOND_TIMEOUT: Duration = Duration::from_millis(40_000);
const ACK_TIMEOUT: Duration = Duration::from_millis(15_000);
const LOG_MAX: usize = 60;
const KNOWN_MAX: usize = 16;
const GROUP_ID_MAX: usize = 128;
/// Файл с последними адресами найденных устройств рядом с notify.json (в Android — SharedPreferences `lan_known`).
pub const KNOWN_FILE: &str = "lan-known.json";

/// Выполнить скрипт на странице; второй аргумент — что сделать с его результатом (None — результат не нужен).
pub type RunJs = Arc<dyn Fn(String, Option<Box<dyn FnOnce(String) + Send>>) + Send + Sync>;

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

// ---------- правила без сети (LanLogic из LanSync.kt) ----------

pub mod logic {
    use crate::lanwire::{REALM_ACCOUNT, REALM_GROUP};

    /// Префикс id устройства группы в списке страницы: id одного и того же компьютера в личной области и в группе не должны совпасть.
    pub const GROUP_PREFIX: &str = "g:";

    pub fn mask_of(prefix: u32) -> u32 {
        let p = prefix.min(32);
        if p == 0 {
            0
        } else {
            u32::MAX << (32 - p)
        }
    }

    /// Широковещательный адрес подсети: адрес с единицами во всех битах за пределами префикса.
    pub fn broadcast_of(ip: [u8; 4], prefix: u32) -> [u8; 4] {
        (u32::from_be_bytes(ip) | !mask_of(prefix)).to_be_bytes()
    }

    /// Два адреса в одной подсети с данным префиксом.
    pub fn same_subnet(a: [u8; 4], b: [u8; 4], prefix: u32) -> bool {
        let m = mask_of(prefix);
        (u32::from_be_bytes(a) & m) == (u32::from_be_bytes(b) & m)
    }

    /// Первый адрес подсети (x.x.x.1): вместо шлюза из DHCP, которого у Windows без WinAPI не узнать.
    pub fn first_host(ip: [u8; 4], prefix: u32) -> [u8; 4] {
        ((u32::from_be_bytes(ip) & mask_of(prefix)) | 1).to_be_bytes()
    }

    /// Адрес CGNAT (100.64.0.0/10): мобильные операторы и VPN-сети вроде Tailscale.
    pub fn is_cgnat(ip: [u8; 4]) -> bool {
        ip[0] == 100 && (64..=127).contains(&ip[1])
    }

    /// Насколько хорош адрес устройства (как LanLogic.rankOf в Android): 3 — 192.168.x.x в нашей подсети, 2 — другой адрес нашей подсети, 0 — остальное.
    pub fn rank_of(ip: [u8; 4], locals: &[([u8; 4], u32)]) -> u8 {
        if is_cgnat(ip) || !locals.iter().any(|(a, p)| same_subnet(*a, ip, *p)) {
            0
        } else if ip[0] == 192 && ip[1] == 168 {
            3
        } else {
            2
        }
    }

    /// Подходит ли адрес для связи по локальной сети: не пустой IPv4 и не «сам на себя».
    pub fn usable_local_v4(ip: [u8; 4]) -> bool {
        if ip[0] == 0 || ip[0] == 127 {
            return false;
        }
        if ip[0] == 169 && ip[1] == 254 {
            return false; // link-local без DHCP
        }
        true
    }

    /// Id в списке страницы: у устройства аккаунта — сам id устройства, у участника группы — `g:<id>`.
    pub fn peer_key(realm: &str, device_id: &str) -> String {
        if realm == REALM_GROUP {
            format!("{GROUP_PREFIX}{device_id}")
        } else {
            device_id.to_string()
        }
    }

    /// Область по id из списка страницы.
    pub fn realm_of_key(key: &str) -> &'static str {
        if key.starts_with(GROUP_PREFIX) {
            REALM_GROUP
        } else {
            REALM_ACCOUNT
        }
    }

    /// Групповой канал: `/lan/grp…` (имя из букв, цифр, `_` и `-`).
    pub fn is_group_path(path: &str) -> bool {
        match path.strip_prefix("/lan/grp") {
            Some(rest) => rest.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-'),
            None => false,
        }
    }

    /// Какие пути можно в какой области: участнику группы — только групповые каналы, устройству аккаунта — любые, кроме групповых.
    pub fn path_allowed(realm: &str, path: &str) -> bool {
        if realm == REALM_GROUP {
            is_group_path(path)
        } else {
            !path.starts_with("/lan/grp")
        }
    }
}

#[derive(Clone)]
struct Peer {
    key: String,
    dev_id: String,
    realm: &'static str,
    ip: String,
    port: u16,
    seen: Instant,
}

#[derive(Clone)]
struct Cfg {
    sync_id: String,
    device_id: String,
    realms: Vec<Realm>,
    tcp_port: u16,
}

#[derive(Clone, Copy)]
struct LocalAddr {
    ip: [u8; 4],
    prefix: u32,
}

pub struct LanSync {
    run_js: RunJs,
    known_path: PathBuf,
    running: AtomicBool,
    gen: AtomicU64,
    cfg: Mutex<Cfg>,
    /// Код группы от страницы; живёт между запусками приёма.
    desired_group: Mutex<String>,
    peers: Mutex<HashMap<String, Peer>>,
    last_reply: Mutex<HashMap<String, Instant>>,
    hints: Mutex<(Vec<String>, u16)>,
    nudge: AtomicBool,
    /// id → «ip:порт» последнего успешного контакта; живёт между запусками (peers забывает через PEER_FORGET_MS).
    known: Mutex<HashMap<String, String>>,
    known_loaded: AtomicBool,
    in_bodies: Mutex<HashMap<u32, Vec<u8>>>,
    out_bodies: Mutex<HashMap<u32, Vec<u8>>>,
    waiters: Mutex<HashMap<u32, mpsc::SyncSender<(u16, Vec<u8>)>>>,
    local_req: AtomicU32,
    wire_req: AtomicU32,
    log_lines: Mutex<VecDeque<String>>,
    files: std::sync::OnceLock<Arc<TaskFileStore>>,
    fetches: Mutex<HashMap<u32, Fetch>>,
    /// id файла → (сессия записи, принято, всего): недокачанное до перезапуска приложения.
    partials: Mutex<HashMap<String, (String, u64, u64)>>,
    active: Mutex<std::collections::HashSet<String>>,
}

/// Строка JS в кавычках (JSON — частный случай литерала JS).
fn js_quote(s: &str) -> String {
    Value::String(s.to_string()).to_string()
}

fn open_server() -> Option<(TcpListener, u16)> {
    for i in 0..TCP_PORT_COUNT {
        let port = TCP_PORT_BASE + i;
        if let Ok(l) = TcpListener::bind((Ipv4Addr::UNSPECIFIED, port)) {
            return Some((l, port));
        }
    }
    None
}

fn local_addrs() -> Vec<LocalAddr> {
    let mut out: Vec<LocalAddr> = Vec::new();
    let Ok(list) = if_addrs::get_if_addrs() else {
        return out; // пустой список — останутся подсказки и известные адреса
    };
    for iface in list {
        if iface.is_loopback() {
            continue;
        }
        if let if_addrs::IfAddr::V4(v4) = &iface.addr {
            let ip = v4.ip.octets();
            let prefix = u32::from(v4.netmask).count_ones();
            if logic::usable_local_v4(ip) && !logic::is_cgnat(ip) && (8..=30).contains(&prefix) && !out.iter().any(|a| a.ip == ip) {
                out.push(LocalAddr { ip, prefix });
            }
        }
    }
    out
}

impl LanSync {
    pub fn new(known_path: PathBuf, run_js: RunJs) -> Arc<LanSync> {
        Arc::new(LanSync {
            run_js,
            known_path,
            running: AtomicBool::new(false),
            gen: AtomicU64::new(0),
            cfg: Mutex::new(Cfg { sync_id: String::new(), device_id: String::new(), realms: Vec::new(), tcp_port: 0 }),
            desired_group: Mutex::new(String::new()),
            peers: Mutex::new(HashMap::new()),
            last_reply: Mutex::new(HashMap::new()),
            hints: Mutex::new((Vec::new(), 0)),
            nudge: AtomicBool::new(false),
            known: Mutex::new(HashMap::new()),
            known_loaded: AtomicBool::new(false),
            in_bodies: Mutex::new(HashMap::new()),
            out_bodies: Mutex::new(HashMap::new()),
            waiters: Mutex::new(HashMap::new()),
            local_req: AtomicU32::new(1),
            wire_req: AtomicU32::new(1),
            log_lines: Mutex::new(VecDeque::new()),
            files: Default::default(),
            fetches: Default::default(),
            partials: Default::default(),
            active: Default::default(),
        })
    }

    fn log(&self, text: &str) {
        let mut l = lock(&self.log_lines);
        l.push_back(text.to_string());
        while l.len() > LOG_MAX {
            l.pop_front();
        }
    }

    fn cfg_snapshot(&self) -> Cfg {
        lock(&self.cfg).clone()
    }

    fn alive(&self, g: u64) -> bool {
        self.gen.load(Ordering::SeqCst) == g
    }

    fn js(&self, script: String) {
        (self.run_js)(script, None);
    }

    pub fn is_running(&self) -> bool {
        self.running.load(Ordering::SeqCst)
    }

    fn rebuild_realms(&self, cfg: &mut Cfg) {
        let mut list: Vec<Realm> = Vec::new();
        if !cfg.sync_id.is_empty() {
            list.push(Realm::account(&cfg.sync_id));
            let group = lock(&self.desired_group).clone();
            if !group.is_empty() {
                list.push(Realm::group(&group));
            }
        }
        cfg.realms = list;
    }

    // ---------- запуск и остановка ----------

    /// Запускает приём и поиск. Повторный вызов с теми же данными ничего не меняет. false — не удалось занять порт.
    pub fn start(self: &Arc<Self>, sync_id: &str, device_id: &str) -> bool {
        if sync_id.is_empty() || device_id.is_empty() || device_id.len() > lanwire::MAX_ID_LEN {
            return false;
        }
        let mut cfg = lock(&self.cfg);
        if self.is_running() && cfg.sync_id == sync_id && cfg.device_id == device_id {
            return true;
        }
        self.stop_locked(&mut cfg);
        self.load_known();
        cfg.sync_id = sync_id.to_string();
        cfg.device_id = device_id.to_string();
        self.rebuild_realms(&mut cfg);
        let Some((listener, port)) = open_server() else {
            self.log(&format!("не удалось занять порт {}..{}", TCP_PORT_BASE, TCP_PORT_BASE + TCP_PORT_COUNT - 1));
            return false;
        };
        cfg.tcp_port = port;
        // Только что остановленный экземпляр может ещё секунду держать UDP-порт: пробуем несколько раз.
        let mut udp: Option<UdpSocket> = None;
        for attempt in 0..6 {
            match UdpSocket::bind((Ipv4Addr::UNSPECIFIED, UDP_PORT)) {
                Ok(s) => {
                    let _ = s.set_broadcast(true);
                    let _ = s.set_read_timeout(Some(Duration::from_millis(300)));
                    udp = Some(s);
                    break;
                }
                Err(e) => {
                    if attempt == 5 {
                        self.log(&format!("UDP-приём не запущен: {e} (поиск только по подсказкам и первому адресу подсети)"));
                    } else {
                        std::thread::sleep(Duration::from_millis(100));
                    }
                }
            }
        }
        self.running.store(true, Ordering::SeqCst);
        let g = self.gen.fetch_add(1, Ordering::SeqCst) + 1;
        let me = Arc::clone(self);
        let _ = std::thread::Builder::new().name("lan-accept".to_string()).spawn(move || me.accept_loop(g, listener));
        if let Some(rx) = udp {
            let me = Arc::clone(self);
            let _ = std::thread::Builder::new().name("lan-udp".to_string()).spawn(move || me.udp_loop(g, rx));
        }
        let me = Arc::clone(self);
        let _ = std::thread::Builder::new().name("lan-beacon".to_string()).spawn(move || me.beacon_loop(g));
        self.log(&format!("запущено: порт {port}, устройство {device_id}"));
        true
    }

    pub fn stop(&self) {
        let mut cfg = lock(&self.cfg);
        self.stop_locked(&mut cfg);
    }

    fn stop_locked(&self, cfg: &mut Cfg) {
        if !self.is_running() {
            return;
        }
        self.running.store(false, Ordering::SeqCst);
        self.gen.fetch_add(1, Ordering::SeqCst);
        lock(&self.peers).clear();
        lock(&self.last_reply).clear();
        cfg.realms = Vec::new();
        cfg.tcp_port = 0;
        // ждущие ответа страницы входящие запросы получают 503: другая сторона повторит позже
        let waiters: Vec<mpsc::SyncSender<(u16, Vec<u8>)>> = lock(&self.waiters).drain().map(|(_, w)| w).collect();
        for w in waiters {
            let _ = w.try_send((503, Vec::new()));
        }
        lock(&self.in_bodies).clear();
        lock(&self.out_bodies).clear();
        self.log("остановлено");
    }

    /// Код группы общих задач от страницы ("" — группы нет). Устройства группы ищутся и принимаются тем же приёмом, что и свои, но по ключу группы.
    /// Сменилась или пропала группа — найденные устройства прежней группы забываются.
    pub fn set_group(&self, group_id: &str) {
        let id: String = group_id.trim().chars().take(GROUP_ID_MAX).collect();
        {
            let mut g = lock(&self.desired_group);
            if *g == id {
                return;
            }
            *g = id.clone();
        }
        {
            let mut cfg = lock(&self.cfg);
            self.rebuild_realms(&mut cfg);
        }
        lock(&self.peers).retain(|_, p| p.realm != lanwire::REALM_GROUP);
        lock(&self.known).retain(|k, _| !k.starts_with(logic::GROUP_PREFIX));
        lock(&self.last_reply).retain(|k, _| !k.starts_with(logic::GROUP_PREFIX));
        if self.is_running() {
            self.log(if id.is_empty() { "группа общих задач отключена" } else { "группа общих задач подключена" });
            self.notify_peers();
            self.nudge.store(true, Ordering::SeqCst);
        }
    }

    /// Окно сверки открылось: не ждать следующего круга маячков, искать прямо сейчас.
    pub fn nudge(&self) {
        self.nudge.store(true, Ordering::SeqCst);
    }

    /// Адреса подсказок из облака (чужие устройства) — для маячков и пробных рукопожатий.
    pub fn set_hints(&self, ips: Vec<String>, port: u16) {
        let list: Vec<String> = ips.into_iter().filter(|ip| !ip.is_empty() && ip.len() <= 45).take(24).collect();
        *lock(&self.hints) = (list, port);
    }

    // ---------- приём запросов от других устройств ----------

    fn accept_loop(self: Arc<Self>, g: u64, listener: TcpListener) {
        let _ = listener.set_nonblocking(true);
        while self.alive(g) {
            match listener.accept() {
                Ok((s, _)) => {
                    let me = Arc::clone(&self);
                    let _ = std::thread::Builder::new().name("lan-serve".to_string()).spawn(move || {
                        let _ = me.serve(g, s); // чужой, оборванный или не прошедший проверку — молча закрываем
                    });
                }
                Err(e) if e.kind() == io::ErrorKind::WouldBlock => std::thread::sleep(Duration::from_millis(10)),
                Err(_) => {
                    if !self.alive(g) {
                        break;
                    }
                    std::thread::sleep(Duration::from_millis(200));
                }
            }
        }
    }

    fn serve(self: &Arc<Self>, g: u64, stream: TcpStream) -> io::Result<()> {
        // принятое от неблокирующего слушателя соединение в Windows наследует неблокирующий режим — возвращаем обычный
        stream.set_nonblocking(false)?;
        let ctl = stream.try_clone()?;
        ctl.set_read_timeout(Some(Duration::from_secs(15)))?;
        ctl.set_write_timeout(Some(Duration::from_secs(30)))?;
        let _ = stream.set_nodelay(true);
        let remote = stream.peer_addr().ok().map(|a| a.ip().to_string());
        let cfg = self.cfg_snapshot();
        let mut ses = lanwire::server_handshake(stream, &cfg.realms, &cfg.device_id)?;
        ctl.set_read_timeout(Some(Duration::from_secs(30)))?;
        let (wire_id, raw_path, body) = lanwire::unpack_request(&ses.recv()?)?;
        // «путь \t порт»: клиент сообщает свой порт приёма, чтобы мы могли ответить ему первыми, даже если его маячков не слышим
        let (path, peer_port) = match raw_path.split_once('\t') {
            Some((p, port)) => (p.to_string(), port.trim().parse::<u16>().unwrap_or(0)),
            None => (raw_path.clone(), 0),
        };
        let realm = ses.realm;
        let peer_id = ses.peer_id.clone();
        if let Some(ip) = &remote {
            if peer_port >= 1 {
                self.note_seen(realm, &peer_id, ip, peer_port);
            }
        }
        // участник группы получает только групповые каналы, устройство аккаунта — только свои: чужую область страница не видит вовсе
        if !logic::path_allowed(realm, &path) {
            self.log(&format!("запрос {path} от {peer_id} ({realm}) отклонён"));
            ses.send(&lanwire::pack_response(wire_id, 403, &[])?)?;
            return Ok(());
        }
        // кусок файла задачи отдаём прямо с диска (только своим устройствам), страницу не трогаем
        if path == RAW_PATH && realm != lanwire::REALM_GROUP {
            let (status, out) = self.serve_raw(&body);
            ses.send(&lanwire::pack_response_raw(wire_id, status, &out))?;
            return Ok(());
        }
        let key = logic::peer_key(realm, &peer_id);
        let id = self.local_req.fetch_add(1, Ordering::SeqCst);
        lock(&self.in_bodies).insert(id, body);
        let (tx, rx) = mpsc::sync_channel::<(u16, Vec<u8>)>(1);
        lock(&self.waiters).insert(id, tx);
        let (ack_tx, ack_rx) = mpsc::sync_channel::<String>(1);
        let script = format!(
            "window.LanSync&&window.LanSync.onRequest&&window.LanSync.onRequest({id},{},{})",
            js_quote(&key),
            js_quote(&path)
        );
        (self.run_js)(
            script,
            Some(Box::new(move |r: String| {
                let _ = ack_tx.try_send(r);
            })),
        );
        let mut res: Option<(u16, Vec<u8>)> = None;
        if self.alive(g) {
            if let Ok(a) = ack_rx.recv_timeout(ACK_TIMEOUT) {
                if a.trim() == "true" {
                    res = rx.recv_timeout(RESPOND_TIMEOUT).ok();
                }
            }
        }
        lock(&self.in_bodies).remove(&id);
        lock(&self.waiters).remove(&id);
        let (status, out) = res.unwrap_or((503, Vec::new()));
        ses.send(&lanwire::pack_response(wire_id, status, &out)?)?;
        Ok(())
    }

    // ---------- исходящие запросы по просьбе страницы ----------

    /// Запрос устройству `peer_id`; ответ (статус 0 — не дошли) страница заберёт на `__lan/out/<reqId>` после вызова onResponse.
    pub fn request_async(self: &Arc<Self>, req_id: u32, peer_id: &str, path: &str, body: Vec<u8>) {
        let g = self.gen.load(Ordering::SeqCst);
        let me = Arc::clone(self);
        let peer_id = peer_id.to_string();
        let path = path.to_string();
        let _ = std::thread::Builder::new().name("lan-request".to_string()).spawn(move || {
            let mut status: u16 = 0;
            let result: io::Result<(u16, Vec<u8>)> = (|| {
                let peer = lock(&me.peers).get(&peer_id).cloned().ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "устройство не найдено в сети"))?;
                if !logic::path_allowed(peer.realm, &path) {
                    return Err(io::Error::new(io::ErrorKind::InvalidInput, format!("путь {path} не для этой области ({})", peer.realm)));
                }
                me.call(&peer, &path, &body)
            })();
            match result {
                Ok((st, out)) => {
                    status = st;
                    if me.alive(g) {
                        lock(&me.out_bodies).insert(req_id, out);
                    }
                }
                Err(e) => me.log(&format!("запрос {path} к {peer_id}: {e}")),
            }
            if me.alive(g) {
                me.js(format!("window.LanSync&&window.LanSync.onResponse&&window.LanSync.onResponse({req_id},{status})"));
            }
        });
    }

    // ---------- прямая передача файлов задач ----------

    pub fn set_files(&self, files: Arc<TaskFileStore>) {
        let _ = self.files.set(files);
    }

    fn serve_raw(&self, body: &[u8]) -> (u16, Vec<u8>) {
        let q: Value = serde_json::from_slice(body).unwrap_or(Value::Null);
        let id = q.get("id").and_then(|v| v.as_str()).unwrap_or("");
        let Some((_, path)) = self.files.get().and_then(|f| f.entry_of(id)) else { return (410, Vec::new()) };
        let Ok(meta) = std::fs::metadata(&path) else { return (410, Vec::new()) };
        let total = meta.len();
        let off = q.get("o").and_then(|v| v.as_u64()).unwrap_or(u64::MAX);
        if off > total {
            return (410, Vec::new());
        }
        let n = q.get("n").and_then(|v| v.as_u64()).unwrap_or(RAW_CHUNK).clamp(1, RAW_CHUNK).min(total - off);
        let data = if n == 0 { Ok(Vec::new()) } else { crate::taskfiles::read_range(&path, off, n) };
        match data {
            Ok(d) if d.len() as u64 == n => {
                let mut out = Vec::with_capacity(d.len() + 8);
                out.extend_from_slice(&total.to_be_bytes());
                out.extend_from_slice(&d);
                (200, out)
            }
            _ => (500, Vec::new()),
        }
    }

    fn set_fetch(&self, req: u32, state: &'static str, done: u64, total: u64, error: &str) {
        lock(&self.fetches).insert(req, Fetch { state, done, total, error: error.to_string() });
    }

    fn start_fetch(self: &Arc<Self>, req: u32, peer_id: String, id: String, name: String, max: u64) {
        if !lock(&self.active).insert(id.clone()) {
            self.set_fetch(req, "error", 0, 0, "этот файл уже принимается");
            return;
        }
        self.set_fetch(req, "run", 0, 0, "");
        let me = Arc::clone(self);
        let _ = std::thread::Builder::new().name("lan-fetch".to_string()).spawn(move || {
            let (state, error) = match me.fetch(req, &peer_id, &id, &name, max) {
                Ok(s) => (s, String::new()),
                Err(e) => ("error", e),
            };
            lock(&me.active).remove(&id);
            let mut all = lock(&me.fetches);
            let f = all.entry(req).or_default();
            f.state = state;
            f.error = error;
        });
    }

    fn drop_partial(&self, id: &str) {
        let taken = lock(&self.partials).remove(id);
        if let (Some((token, _, _)), Some(files)) = (taken, self.files.get()) {
            files.abort(&token);
        }
    }

    fn fetch(&self, req: u32, peer_id: &str, id: &str, name: &str, max: u64) -> Result<&'static str, String> {
        let Some(files) = self.files.get() else { return Ok("unsupported") };
        let mut fails = 0usize;
        loop {
            let part = lock(&self.partials).get(id).cloned();
            let off = part.as_ref().map(|p| p.1).unwrap_or(0);
            self.set_fetch(req, "run", off, part.as_ref().map(|p| p.2).unwrap_or(0), "");
            let body = json!({ "id": id, "o": off, "n": RAW_CHUNK }).to_string();
            let peer = lock(&self.peers).get(peer_id).cloned();
            let res = match peer {
                Some(p) if p.realm != lanwire::REALM_GROUP => self.call(&p, RAW_PATH, body.as_bytes()).map_err(|e| e.to_string()),
                _ => Err("устройство не найдено в сети".to_string()),
            };
            let failure = match res {
                Err(e) => e,
                Ok((404, _)) => return Ok("unsupported"),
                Ok((503, _)) if part.is_none() => return Ok("unsupported"),
                Ok((410, _)) => {
                    self.drop_partial(id);
                    return Ok("gone");
                }
                Ok((200, data)) if data.len() >= 8 => {
                    fails = 0;
                    let mut head = [0u8; 8];
                    head.copy_from_slice(&data[..8]);
                    let total = u64::from_be_bytes(head);
                    let bytes = &data[8..];
                    if max > 0 && total > max {
                        return Ok("toobig");
                    }
                    let (token, done) = match part {
                        Some((token, done, t)) if t == total => (token, done),
                        Some(_) => {
                            self.drop_partial(id); // файл сменился — заново
                            continue;
                        }
                        None => {
                            let r: Value = serde_json::from_str(&files.begin(id, name, total)).unwrap_or(Value::Null);
                            let token = r.get("token").and_then(|v| v.as_str()).ok_or("не удалось начать запись")?.to_string();
                            (token, 0)
                        }
                    };
                    if bytes.is_empty() && done < total {
                        files.abort(&token);
                        lock(&self.partials).remove(id);
                        return Err("пустой кусок".to_string());
                    }
                    if !files.append_bytes(&token, bytes) {
                        lock(&self.partials).remove(id);
                        return Err("запись прервалась (нет места?)".to_string());
                    }
                    let done = done + bytes.len() as u64;
                    self.set_fetch(req, "run", done, total, "");
                    if done >= total {
                        lock(&self.partials).remove(id);
                        let r: Value = serde_json::from_str(&files.finish(&token, total as i64)).unwrap_or(Value::Null);
                        return if r.get("ok").and_then(|v| v.as_bool()) == Some(true) { Ok("ok") } else { Err("запись не завершилась".to_string()) };
                    }
                    lock(&self.partials).insert(id.to_string(), (token, done, total));
                    continue;
                }
                Ok((code, _)) => format!("ответ {code}"),
            };
            if fails >= RAW_PAUSES_MS.len() || !self.is_running() {
                return Err(failure); // недокачанное остаётся: продолжим со следующей сверкой
            }
            std::thread::sleep(Duration::from_millis(RAW_PAUSES_MS[fails]));
            fails += 1;
        }
    }

    fn fetch_json(&self, req: u32) -> String {
        let mut all = lock(&self.fetches);
        let Some(f) = all.get(&req).cloned() else { return json!({ "s": "error", "e": "нет такой передачи" }).to_string() };
        if f.state != "run" {
            all.remove(&req);
        }
        json!({ "s": f.state, "d": f.done, "t": f.total, "e": f.error }).to_string()
    }

    fn call(&self, peer: &Peer, path: &str, body: &[u8]) -> io::Result<(u16, Vec<u8>)> {
        let cfg = self.cfg_snapshot();
        let ip: IpAddr = peer.ip.parse().map_err(|_| io::Error::new(io::ErrorKind::InvalidInput, "неверный адрес устройства"))?;
        let s = TcpStream::connect_timeout(&SocketAddr::new(ip, peer.port), Duration::from_secs(6))?;
        s.set_read_timeout(Some(Duration::from_secs(15)))?;
        s.set_write_timeout(Some(Duration::from_secs(90)))?;
        let _ = s.set_nodelay(true);
        let ctl = s.try_clone()?;
        let realm = cfg
            .realms
            .iter()
            .find(|r| r.name == peer.realm)
            .ok_or_else(|| io::Error::new(io::ErrorKind::NotConnected, "область связи уже отключена"))?;
        let mut ses = lanwire::client_handshake(s, realm, &cfg.device_id)?;
        if ses.peer_id != peer.dev_id {
            return Err(io::Error::new(io::ErrorKind::InvalidData, "по этому адресу уже другое устройство"));
        }
        ctl.set_read_timeout(Some(Duration::from_secs(90)))?;
        let id = 1 + (self.wire_req.fetch_add(1, Ordering::SeqCst) & 0x3fff_ffff);
        ses.call(id, &format!("{path}\t{}", cfg.tcp_port), body)
    }

    // ---------- поиск устройств ----------

    fn note_seen(&self, realm: &'static str, id: &str, ip: &str, port: u16) {
        let cfg = self.cfg_snapshot();
        if id == cfg.device_id {
            return;
        }
        let key = logic::peer_key(realm, id);
        let now = Instant::now();
        // тот же сосед слышен и по Wi-Fi, и по другому пути: пока Wi-Fi-адрес жив, худший его не вытесняет
        let current = lock(&self.peers).get(&key).map(|p| (p.ip.clone(), p.seen));
        if let Some((old_ip, seen)) = current {
            if old_ip != ip && now.duration_since(seen) <= Duration::from_millis(PEER_FRESH_MS) {
                let locals: Vec<([u8; 4], u32)> = local_addrs().iter().map(|a| (a.ip, a.prefix)).collect();
                let rank = |s: &str| s.parse::<Ipv4Addr>().map(|a| logic::rank_of(a.octets(), &locals)).unwrap_or(0);
                if rank(ip) < rank(&old_ip) {
                    return;
                }
            }
        }
        self.remember_known(&key, ip, port);
        let mut notify = false;
        let mut is_new = false;
        {
            let mut peers = lock(&self.peers);
            match peers.get_mut(&key) {
                None => {
                    peers.insert(key.clone(), Peer { key: key.clone(), dev_id: id.to_string(), realm, ip: ip.to_string(), port, seen: now });
                    notify = true;
                    is_new = true;
                }
                Some(old) => {
                    let changed = old.ip != ip || old.port != port;
                    let was_stale = now.duration_since(old.seen) > Duration::from_millis(PEER_FRESH_MS);
                    old.ip = ip.to_string();
                    old.port = port;
                    old.seen = now;
                    if changed || was_stale {
                        notify = true;
                    }
                }
            }
        }
        if is_new {
            self.log(&format!("найдено устройство {key} по адресу {ip}:{port}"));
        }
        if notify {
            self.notify_peers();
        }
    }

    fn notify_peers(&self) {
        self.js("window.LanSync&&window.LanSync.onPeers&&window.LanSync.onPeers()".to_string());
    }

    fn udp_loop(self: Arc<Self>, g: u64, rx: UdpSocket) {
        let mut buf = [0u8; 512];
        while self.alive(g) {
            match rx.recv_from(&mut buf) {
                Ok((n, src)) => {
                    let Ok(text) = std::str::from_utf8(&buf[..n]) else { continue };
                    let cfg = self.cfg_snapshot();
                    let Some((id, port, ri)) = lanwire::parse_beacon_realms(&cfg.realms, text) else { continue };
                    if id == cfg.device_id {
                        continue;
                    }
                    let realm = &cfg.realms[ri];
                    let ip = src.ip().to_string();
                    self.note_seen(realm.name, &id, &ip, port);
                    // ответный маячок тому, кто нас нашёл (не чаще раза в 3 с), — той же области, в которой он нас нашёл
                    let rkey = logic::peer_key(realm.name, &id);
                    let now = Instant::now();
                    let due = {
                        let mut lr = lock(&self.last_reply);
                        let ok = lr.get(&rkey).map(|t| now.duration_since(*t) > Duration::from_secs(3)).unwrap_or(true);
                        if ok {
                            lr.insert(rkey, now);
                        }
                        ok
                    };
                    if due {
                        self.send_unicast(&ip, &self.beacon_for(&cfg, realm));
                    }
                }
                // тихо ждём дальше: на Windows чужой «порт недоступен» тоже приходит ошибкой чтения (WSAECONNRESET)
                Err(_) => {
                    if !self.alive(g) {
                        break;
                    }
                    std::thread::sleep(Duration::from_millis(50));
                }
            }
        }
    }

    fn beacon_for(&self, cfg: &Cfg, realm: &Realm) -> Vec<u8> {
        lanwire::beacon_text(&realm.key, &cfg.device_id, cfg.tcp_port).into_bytes()
    }

    fn send_unicast(&self, ip: &str, bytes: &[u8]) {
        let Ok(IpAddr::V4(addr)) = ip.parse::<IpAddr>() else { return };
        if let Ok(ds) = UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0)) {
            let _ = ds.send_to(bytes, SocketAddr::new(IpAddr::V4(addr), UDP_PORT));
        }
    }

    /// Широковещание из конкретного интерфейса: сокет привязан к его адресу, иначе Windows отправила бы пакет не в ту сеть.
    fn send_broadcast_from(&self, la: &LocalAddr, bytes: &[u8]) {
        let bc = logic::broadcast_of(la.ip, la.prefix);
        if let Ok(ds) = UdpSocket::bind((Ipv4Addr::from(la.ip), 0)) {
            let _ = ds.set_broadcast(true);
            let _ = ds.send_to(bytes, SocketAddr::new(IpAddr::V4(Ipv4Addr::from(bc)), UDP_PORT));
        }
    }

    fn any_fresh(&self) -> bool {
        let now = Instant::now();
        lock(&self.peers).values().any(|p| now.duration_since(p.seen) <= Duration::from_millis(PEER_FRESH_MS))
    }

    fn beacon_loop(self: Arc<Self>, g: u64) {
        let mut round: u64 = 0;
        while self.alive(g) {
            let cfg = self.cfg_snapshot();
            let beacons: Vec<Vec<u8>> = cfg.realms.iter().map(|r| self.beacon_for(&cfg, r)).collect();
            let locals = local_addrs();
            for la in &locals {
                for b in &beacons {
                    self.send_broadcast_from(la, b);
                }
            }
            // «шлюз»: если мы клиент чужой точки доступа, хозяин обычно живёт на первом адресе подсети
            let mut gateways: Vec<String> = Vec::new();
            for la in &locals {
                let gw = logic::first_host(la.ip, la.prefix);
                if gw != la.ip {
                    gateways.push(Ipv4Addr::from(gw).to_string());
                }
            }
            for gw in &gateways {
                for b in &beacons {
                    self.send_unicast(gw, b);
                }
            }
            // адреса-подсказки из облака и последние известные адреса устройств
            let (hint_ips, hint_port) = lock(&self.hints).clone();
            for ip in &hint_ips {
                for b in &beacons {
                    self.send_unicast(ip, b);
                }
            }
            let peer_ips: Vec<String> = lock(&self.peers).values().map(|p| p.ip.clone()).collect();
            for ip in &peer_ips {
                for b in &beacons {
                    self.send_unicast(ip, b);
                }
            }
            // где UDP закрыт, а TCP пускает: пробуем рукопожатием по первому адресу подсети и подсказкам (раз в несколько кругов, пока никого свежего)
            if round % 3 == 0 && !self.any_fresh() {
                for gw in &gateways {
                    for i in 0..3 {
                        self.probe_tcp(g, &cfg, gw, TCP_PORT_BASE + i, None);
                    }
                }
                if hint_port > 0 {
                    for ip in &hint_ips {
                        self.probe_tcp(g, &cfg, ip, hint_port, None);
                    }
                }
            }
            // давно знакомые устройства, которых сейчас не слышно: стучимся по последнему адресу — если проснулись, ответят
            if round % 2 == 0 || self.nudge.load(Ordering::SeqCst) {
                let known: Vec<(String, String)> = lock(&self.known).iter().map(|(k, v)| (k.clone(), v.clone())).collect();
                let now = Instant::now();
                let have_group = cfg.realms.iter().any(|r| r.name == lanwire::REALM_GROUP);
                for (kid, addr) in known {
                    let fresh = lock(&self.peers).get(&kid).map(|p| now.duration_since(p.seen) <= Duration::from_millis(PEER_FRESH_MS)).unwrap_or(false);
                    if fresh {
                        continue;
                    }
                    let k_realm = logic::realm_of_key(&kid);
                    if k_realm == lanwire::REALM_GROUP && !have_group {
                        continue;
                    }
                    let Some((kip, kport)) = addr.rsplit_once(':') else { continue };
                    let Ok(kport) = kport.parse::<u16>() else { continue };
                    let Ok(IpAddr::V4(k4)) = kip.parse::<IpAddr>() else { continue };
                    // только адреса из подсетей, в которых мы сейчас есть: адрес чужой (домашней) сети пробовать незачем
                    if !locals.iter().any(|la| logic::same_subnet(la.ip, k4.octets(), la.prefix)) {
                        continue;
                    }
                    self.probe_tcp(g, &cfg, kip, kport, Some(k_realm));
                }
            }
            let now = Instant::now();
            lock(&self.peers).retain(|_, p| now.duration_since(p.seen) <= Duration::from_millis(PEER_FORGET_MS));
            round += 1;
            self.nudge.store(false, Ordering::SeqCst);
            let mut waited = 0u64;
            while self.alive(g) && waited < BEACON_EVERY_MS && !self.nudge.load(Ordering::SeqCst) {
                std::thread::sleep(Duration::from_millis(250));
                waited += 250;
            }
        }
    }

    /// Пробное рукопожатие по TCP: настоящее устройство нашего аккаунта (или группы) назовёт свой id — запоминаем его адрес. `only` — пробовать только эту область.
    fn probe_tcp(self: &Arc<Self>, g: u64, cfg: &Cfg, ip: &str, port: u16, only: Option<&'static str>) {
        if port == 0 {
            return;
        }
        for realm in &cfg.realms {
            if let Some(o) = only {
                if realm.name != o {
                    continue;
                }
            }
            let me = Arc::clone(self);
            let realm = realm.clone();
            let device_id = cfg.device_id.clone();
            let ip = ip.to_string();
            let _ = std::thread::Builder::new().name("lan-probe".to_string()).spawn(move || {
                let Ok(addr) = ip.parse::<IpAddr>() else { return };
                let Ok(s) = TcpStream::connect_timeout(&SocketAddr::new(addr, port), Duration::from_millis(900)) else { return };
                let _ = s.set_read_timeout(Some(Duration::from_secs(3)));
                let _ = s.set_write_timeout(Some(Duration::from_secs(3)));
                if let Ok(ses) = lanwire::client_handshake(s, &realm, &device_id) {
                    if me.alive(g) {
                        me.note_seen(realm.name, &ses.peer_id, &ip, port);
                    }
                }
            });
        }
    }

    // ---------- запомненные адреса ----------

    fn load_known(&self) {
        if self.known_loaded.swap(true, Ordering::SeqCst) {
            return;
        }
        let Ok(raw) = std::fs::read_to_string(&self.known_path) else { return };
        let Ok(Value::Object(map)) = serde_json::from_str::<Value>(&raw) else { return };
        let mut known = lock(&self.known);
        for (k, v) in map {
            if let Some(s) = v.as_str() {
                if !k.is_empty() && !s.is_empty() && known.len() < KNOWN_MAX {
                    known.insert(k, s.to_string());
                }
            }
        }
    }

    fn remember_known(&self, id: &str, ip: &str, port: u16) {
        let v = format!("{ip}:{port}");
        let snapshot: Value = {
            let mut known = lock(&self.known);
            if known.get(id) == Some(&v) {
                return;
            }
            if known.len() >= KNOWN_MAX && !known.contains_key(id) {
                return;
            }
            known.insert(id.to_string(), v);
            Value::Object(known.iter().map(|(k, a)| (k.clone(), Value::String(a.clone()))).collect())
        };
        // адрес не сохранился — после перезапуска поищем маячками
        let _ = std::fs::write(&self.known_path, snapshot.to_string());
    }

    // ---------- что видит страница ----------

    pub fn state_json(&self) -> String {
        let cfg = self.cfg_snapshot();
        let running = self.is_running();
        let ips: Vec<String> = local_addrs().iter().map(|a| Ipv4Addr::from(a.ip).to_string()).collect();
        let now = Instant::now();
        let peers: Vec<Value> = lock(&self.peers)
            .values()
            .filter(|p| now.duration_since(p.seen) <= Duration::from_millis(PEER_FRESH_MS))
            .map(|p| json!({ "id": p.key, "realm": p.realm, "ip": p.ip, "port": p.port, "ageMs": now.duration_since(p.seen).as_millis() as u64 }))
            .collect();
        json!({
            "running": running,
            "port": cfg.tcp_port,
            "group": !lock(&self.desired_group).is_empty(),
            "ips": ips,
            "peers": peers,
        })
        .to_string()
    }

    pub fn in_body(&self, id: u32) -> Option<Vec<u8>> {
        lock(&self.in_bodies).get(&id).cloned()
    }

    pub fn out_body(&self, id: u32) -> Option<Vec<u8>> {
        lock(&self.out_bodies).get(&id).cloned()
    }

    pub fn release(&self, id: u32) {
        lock(&self.out_bodies).remove(&id);
    }

    /// Ответ страницы на входящий запрос `id`.
    pub fn respond(&self, id: u32, status: u16, body: Vec<u8>) {
        if let Some(w) = lock(&self.waiters).get(&id) {
            let _ = w.try_send((status, body));
        }
    }

    pub fn log_json(&self) -> String {
        let l = lock(&self.log_lines);
        Value::Array(l.iter().map(|s| Value::String(s.clone())).collect()).to_string()
    }

    // ---------- синхронный мост страницы (window.LifeTrackerWinLan) ----------

    pub fn is_sync_method(m: &str) -> bool {
        matches!(
            m,
            "lanStart"
                | "lanStop"
                | "lanGet"
                | "lanHint"
                | "lanGroup"
                | "lanRequest"
                | "lanFetchFile"
                | "lanFetchState"
                | "lanRespond"
                | "lanRelease"
                | "lanLog"
                | "lanBackground"
                | "lanBackgroundInfo"
                | "lanWindowDone"
        )
    }

    /// Исполняет вызов lan* от страницы. Значения повторяют Android-мост: JSON-ответы возвращаются СТРОКОЙ, которую страница сама разбирает.
    pub fn handle_sync(self: &Arc<Self>, method: &str, args: &[Value]) -> Result<Value, String> {
        fn s(args: &[Value], i: usize) -> &str {
            args.get(i).and_then(|v| v.as_str()).unwrap_or("")
        }
        fn n(args: &[Value], i: usize) -> i64 {
            args.get(i).and_then(|v| v.as_i64()).unwrap_or(0)
        }
        match method {
            "lanStart" => {
                self.start(s(args, 0), s(args, 1));
                Ok(Value::String(if self.is_running() { self.state_json() } else { "{\"running\":false}".to_string() }))
            }
            "lanStop" => {
                self.stop();
                Ok(Value::Null)
            }
            "lanGet" => Ok(Value::String(self.state_json())),
            "lanHint" => {
                if let Ok(v) = serde_json::from_str::<Value>(s(args, 0)) {
                    let ips: Vec<String> = v.get("ips").and_then(|a| a.as_array()).map(|a| a.iter().filter_map(|x| x.as_str().map(|t| t.to_string())).collect()).unwrap_or_default();
                    let port = v.get("port").and_then(|p| p.as_u64()).unwrap_or(0).min(65535) as u16;
                    self.set_hints(ips, port);
                }
                Ok(Value::Null)
            }
            "lanGroup" => {
                self.set_group(s(args, 0));
                Ok(Value::Null)
            }
            "lanRequest" => {
                let id = n(args, 0);
                if id <= 0 || id > u32::MAX as i64 {
                    return Err("lanRequest: неверный номер запроса".to_string());
                }
                self.request_async(id as u32, s(args, 1), s(args, 2), s(args, 3).as_bytes().to_vec());
                Ok(Value::Null)
            }
            "lanFetchFile" => {
                let id = n(args, 0);
                if id <= 0 || id > u32::MAX as i64 {
                    return Err("lanFetchFile: неверный номер запроса".to_string());
                }
                let max = args.get(4).and_then(|v| v.as_f64()).unwrap_or(0.0).max(0.0) as u64;
                self.start_fetch(id as u32, s(args, 1).to_string(), s(args, 2).to_string(), s(args, 3).to_string(), max);
                Ok(Value::Null)
            }
            "lanFetchState" => Ok(Value::String(self.fetch_json(n(args, 0).clamp(0, u32::MAX as i64) as u32))),
            "lanRespond" => {
                let id = n(args, 0);
                if id <= 0 || id > u32::MAX as i64 {
                    return Err("lanRespond: неверный номер запроса".to_string());
                }
                self.respond(id as u32, n(args, 1).clamp(0, 65535) as u16, s(args, 2).as_bytes().to_vec());
                Ok(Value::Null)
            }
            "lanRelease" => {
                let id = n(args, 0);
                if id > 0 && id <= u32::MAX as i64 {
                    self.release(id as u32);
                }
                Ok(Value::Null)
            }
            "lanLog" => Ok(Value::String(self.log_json())),
            // Дежурства при погашенном экране на Windows нет: приложение живёт в трее и приём работает постоянно (страницу будит оболочка).
            "lanBackground" | "lanBackgroundInfo" => {
                let wanted = args.first().and_then(|v| v.as_bool()).unwrap_or(false);
                Ok(Value::String(json!({ "wanted": wanted, "platform": "windows", "mode": "tray", "periodMin": 0, "saver": false, "exempt": true }).to_string()))
            }
            "lanWindowDone" => Ok(Value::Null),
            other => Err(format!("неизвестный метод {other}")),
        }
    }
}

/// `/__lan/in/<id>` и `/__lan/out/<id>`: тело входящего запроса или ответа на наш. (None — адрес не наш или id неверный.)
pub fn body_for(lan: &LanSync, rest: &str) -> Option<Option<Vec<u8>>> {
    let (kind, id) = rest.split_once('/')?;
    let id: u32 = id.trim_end_matches('/').parse().ok()?;
    match kind {
        "in" => Some(lan.in_body(id)),
        "out" => Some(lan.out_body(id)),
        _ => None,
    }
}

const LAN_SCRIPT: &str = r#"
(function () {
  try { if (location.origin !== "http://lt.localhost") return; } catch (e) { return; }
  if (window.LifeTrackerWinLan) return;
  var TOKEN = "__LT_TOKEN__";
  function call(method, args) {
    var x = new XMLHttpRequest();
    x.open("POST", "/__bridge/" + method, false);
    x.setRequestHeader("X-LT-Token", TOKEN);
    x.setRequestHeader("Content-Type", "text/plain");
    x.send(JSON.stringify(args || []));
    if (x.status !== 200) throw new Error("мост " + method + ": код " + x.status);
    return JSON.parse(x.responseText).r;
  }
  function str(m, a, d) { try { var r = call(m, a); return r == null ? d : String(r); } catch (e) { return d; } }
  // Имена и значения — как у методов Android-моста (NativeBridge.kt): lansync.js и my.js берут их из этого объекта, когда LifeTrackerNative нет.
  window.LifeTrackerWinLan = {
    platform: "windows",
    lanStart: function (syncId, deviceId) { return str("lanStart", [String(syncId || ""), String(deviceId || "")], '{"running":false}'); },
    lanStop: function () { try { call("lanStop", []); } catch (e) {} },
    lanGet: function () { return str("lanGet", [], '{"running":false}'); },
    lanHint: function (json) { try { call("lanHint", [String(json || "{}")]); } catch (e) {} },
    lanGroup: function (id) { try { call("lanGroup", [String(id || "")]); } catch (e) {} },
    lanRequest: function (reqId, peerId, path, body) { call("lanRequest", [reqId | 0, String(peerId || ""), String(path || ""), String(body || "")]); },
    lanFetchFile: function (reqId, peerId, id, name, max) { call("lanFetchFile", [reqId | 0, String(peerId || ""), String(id || ""), String(name || ""), Number(max) || 0]); },
    lanFetchState: function (reqId) { return str("lanFetchState", [reqId | 0], '{"s":"error"}'); },
    lanRespond: function (id, status, body) { try { call("lanRespond", [id | 0, status | 0, String(body || "")]); } catch (e) {} },
    lanRelease: function (id) { try { call("lanRelease", [id | 0]); } catch (e) {} },
    lanLog: function () { return str("lanLog", [], "[]"); },
    lanBackground: function (wanted) { return str("lanBackground", [!!wanted], "{}"); },
    lanBackgroundInfo: function () { return str("lanBackgroundInfo", [false], "{}"); },
    lanWindowDone: function () { try { call("lanWindowDone", []); } catch (e) {} }
  };
})();
"#;

/// Скрипт, который оболочка вставляет в страницы: window.LifeTrackerWinLan (синхронный мост обмена по Wi-Fi).
pub fn init_script(token: &str) -> String {
    LAN_SCRIPT.replace("__LT_TOKEN__", token)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::AtomicUsize;

    type JsDone = Option<Box<dyn FnOnce(String) + Send>>;

    fn noop_js() -> RunJs {
        Arc::new(|_js: String, _cb: JsDone| {})
    }

    #[test]
    fn subnet_math_like_android() {
        assert_eq!(logic::broadcast_of([192, 168, 1, 17], 24), [192, 168, 1, 255]);
        assert_eq!(logic::broadcast_of([10, 1, 2, 3], 8), [10, 255, 255, 255]);
        assert_eq!(logic::broadcast_of([192, 168, 43, 130], 26), [192, 168, 43, 191]);
        assert!(logic::same_subnet([192, 168, 1, 5], [192, 168, 1, 200], 24));
        assert!(!logic::same_subnet([192, 168, 1, 5], [192, 168, 2, 5], 24));
        assert!(logic::same_subnet([10, 0, 0, 1], [10, 200, 3, 4], 8));
        assert_eq!(logic::first_host([192, 168, 43, 77], 24), [192, 168, 43, 1]);
        assert_eq!(logic::mask_of(0), 0);
        assert_eq!(logic::mask_of(32), u32::MAX);
    }

    #[test]
    fn wifi_address_ranks_higher() {
        let locals = [([192, 168, 1, 5], 24), ([10, 8, 0, 2], 24)];
        assert_eq!(logic::rank_of([192, 168, 1, 7], &locals), 3);
        assert_eq!(logic::rank_of([10, 8, 0, 3], &locals), 2);
        assert_eq!(logic::rank_of([10, 99, 0, 3], &locals), 0);
        assert_eq!(logic::rank_of([100, 70, 1, 1], &locals), 0);
    }

    #[test]
    fn usable_addresses() {
        assert!(logic::usable_local_v4([192, 168, 0, 5]));
        assert!(!logic::usable_local_v4([127, 0, 0, 1]));
        assert!(!logic::usable_local_v4([0, 0, 0, 0]));
        assert!(!logic::usable_local_v4([169, 254, 3, 4]));
    }

    #[test]
    fn realms_and_paths() {
        assert_eq!(logic::peer_key("group", "dev1"), "g:dev1");
        assert_eq!(logic::peer_key("account", "dev1"), "dev1");
        assert_eq!(logic::realm_of_key("g:dev1"), "group");
        assert_eq!(logic::realm_of_key("dev1"), "account");
        assert!(logic::is_group_path("/lan/grptasks"));
        assert!(logic::is_group_path("/lan/grp"));
        assert!(!logic::is_group_path("/lan/grptasks/x"));
        assert!(!logic::is_group_path("/lan/state"));
        // участнику группы — только групповые, своим устройствам — всё, кроме групповых
        assert!(logic::path_allowed("group", "/lan/grparchive"));
        assert!(!logic::path_allowed("group", "/lan/state"));
        assert!(logic::path_allowed("account", "/lan/state"));
        assert!(!logic::path_allowed("account", "/lan/grptasks"));
    }

    #[test]
    fn body_routes() {
        let lan = LanSync::new(std::env::temp_dir().join("lt-lan-known-test-a.json"), noop_js());
        lock(&lan.in_bodies).insert(5, b"hello".to_vec());
        lock(&lan.out_bodies).insert(6, b"world".to_vec());
        assert_eq!(body_for(&lan, "in/5"), Some(Some(b"hello".to_vec())));
        assert_eq!(body_for(&lan, "out/6"), Some(Some(b"world".to_vec())));
        assert_eq!(body_for(&lan, "out/7"), Some(None));
        assert_eq!(body_for(&lan, "sec/5"), None);
        assert_eq!(body_for(&lan, "in/abc"), None);
        lan.release(6);
        assert_eq!(body_for(&lan, "out/6"), Some(None));
    }

    #[test]
    fn bridge_methods() {
        let lan = LanSync::new(std::env::temp_dir().join("lt-lan-known-test-b.json"), noop_js());
        assert!(LanSync::is_sync_method("lanStart") && LanSync::is_sync_method("lanBackground"));
        assert!(!LanSync::is_sync_method("ntSetReminders") && !LanSync::is_sync_method("tfList"));
        let st: Value = serde_json::from_str(lan.handle_sync("lanGet", &[]).unwrap().as_str().unwrap()).unwrap();
        assert_eq!(st["running"], json!(false));
        // без кода синхронизации приём не запускается
        let r: Value = serde_json::from_str(lan.handle_sync("lanStart", &[json!(""), json!("dev")]).unwrap().as_str().unwrap()).unwrap();
        assert_eq!(r["running"], json!(false));
        let bg: Value = serde_json::from_str(lan.handle_sync("lanBackground", &[json!(true)]).unwrap().as_str().unwrap()).unwrap();
        assert_eq!((bg["wanted"].clone(), bg["mode"].clone()), (json!(true), json!("tray")));
        assert!(lan.handle_sync("lanRequest", &[json!(0), json!("p"), json!("/lan/x"), json!("")]).is_err());
        assert!(lan.handle_sync("lanNope", &[]).is_err());
        assert_eq!(lan.handle_sync("lanLog", &[]).unwrap().as_str().unwrap(), "[]");
    }

    #[test]
    fn init_script_carries_token() {
        let s = init_script("tok999");
        assert!(s.contains("\"tok999\""));
        assert!(!s.contains("__LT_TOKEN__"));
        assert!(s.contains("LifeTrackerWinLan"));
    }

    /// Два экземпляра в одном процессе, настоящее рукопожатие и шифрование по петле: B просит A, A (поддельная «страница») отвечает.
    #[test]
    fn request_between_two_instances() {
        let responses = Arc::new(Mutex::new(Vec::<String>::new()));
        let a_cell: Arc<Mutex<Option<Arc<LanSync>>>> = Arc::new(Mutex::new(None));

        // «Страница» устройства A: на onRequest подтверждает приём и отвечает телом, в котором эхо запроса.
        let a_for_js = Arc::clone(&a_cell);
        let run_a: RunJs = Arc::new(move |js: String, cb: JsDone| {
            if js.contains(".onRequest(") {
                let id: u32 = js.split(".onRequest(").nth(1).unwrap().split(',').next().unwrap().parse().unwrap();
                let lan = a_for_js.lock().unwrap().clone().unwrap();
                if let Some(cb) = cb {
                    cb("true".to_string());
                }
                let echo = lan.in_body(id).unwrap_or_default();
                let mut out = b"echo:".to_vec();
                out.extend_from_slice(&echo);
                lan.respond(id, 200, out);
            }
        });
        let a = LanSync::new(std::env::temp_dir().join("lt-lan-known-test-c.json"), run_a);
        *a_cell.lock().unwrap() = Some(Arc::clone(&a));

        let resp_log = Arc::clone(&responses);
        let run_b: RunJs = Arc::new(move |js: String, _cb: JsDone| {
            if js.contains(".onResponse(") {
                resp_log.lock().unwrap().push(js);
            }
        });
        let b = LanSync::new(std::env::temp_dir().join("lt-lan-known-test-d.json"), run_b);

        assert!(a.start("sync-test", "dev-A"));
        assert!(b.start("sync-test", "dev-B"));
        let a_port = a.cfg_snapshot().tcp_port;
        assert_ne!(a_port, b.cfg_snapshot().tcp_port);

        b.note_seen(lanwire::REALM_ACCOUNT, "dev-A", "127.0.0.1", a_port);
        // тело больше 512 байт: заодно проверяем gzip на проводе
        let payload: Vec<u8> = "привет ".repeat(300).into_bytes();
        b.request_async(41, "dev-A", "/lan/state", payload.clone());

        let deadline = Instant::now() + Duration::from_secs(10);
        while responses.lock().unwrap().is_empty() && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(50));
        }
        let got = responses.lock().unwrap().clone();
        assert_eq!(got.len(), 1, "ответа нет: {:?}", b.log_json());
        assert!(got[0].contains("onResponse(41,200)"), "{}", got[0]);
        let mut want = b"echo:".to_vec();
        want.extend_from_slice(&payload);
        assert_eq!(b.out_body(41), Some(want));

        // участник другой области и чужой путь: личный канал по ключу группы не проходит
        assert!(!logic::path_allowed("group", "/lan/state"));
        a.stop();
        b.stop();
        assert!(!a.is_running() && !b.is_running());
    }

    #[test]
    fn unknown_peer_gives_status_zero() {
        let count = Arc::new(AtomicUsize::new(0));
        let seen = Arc::clone(&count);
        let last = Arc::new(Mutex::new(String::new()));
        let last2 = Arc::clone(&last);
        let run: RunJs = Arc::new(move |js: String, _cb: JsDone| {
            if js.contains(".onResponse(") {
                *last2.lock().unwrap() = js;
                seen.fetch_add(1, Ordering::SeqCst);
            }
        });
        let lan = LanSync::new(std::env::temp_dir().join("lt-lan-known-test-e.json"), run);
        assert!(lan.start("sync-test-2", "dev-X"));
        lan.request_async(9, "dev-nobody", "/lan/state", Vec::new());
        let deadline = Instant::now() + Duration::from_secs(5);
        while count.load(Ordering::SeqCst) == 0 && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(30));
        }
        assert_eq!(count.load(Ordering::SeqCst), 1);
        assert!(last.lock().unwrap().contains("onResponse(9,0)"));
        lan.stop();
    }
}
