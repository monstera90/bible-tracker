// Версия: 1.0 (20.12) — обмен по Wi-Fi / точке доступа (PLAN_WINDOWS.md, этап 5): ядро протокола, порт LanWire.java 2.0 один в один.
// Устройство на Windows и телефон на Android говорят по одному проводу, поэтому формат байтов здесь НЕЛЬЗЯ менять отдельно от LanWire.java:
//   клиент → «LTL1» (личная область) или «LTL2» + метка области (8 байт), id устройства (1 байт длины + UTF-8), nonceC(16)
//   сервер → id устройства, nonceS(16), HMAC(key, "S"|nonceC|nonceS|idС|"|"|idS)
//   клиент → HMAC(key, "C"|nonceS|nonceC|idС|"|"|idS)
//   дальше кадры [4 байта длина, big-endian][AES-256-GCM]; ключи по направлениям HMAC(key, "k1"/"k2"|nonceC|nonceS) (клиент шлёт k1, сервер k2),
//   nonce GCM — 12 байт: счётчик кадра big-endian в последних 8 байтах.
//   запрос  : 'Q' reqId(4) флаг(1: 0 сырой, 1 gzip) путь(UTF-8, до \n) тело
//   ответ   : 'R' reqId(4) статус(2) флаг(1) тело
// Здесь только протокол (без окна и без поиска устройств): он проверяется `cargo test`, в том числе тестовыми векторами, снятыми с настоящего LanWire.java.

use std::io::{self, Read, Write};

use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce};
use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};

type HmacSha256 = Hmac<Sha256>;

pub const MAX_FRAME: usize = 96 * 1024 * 1024;
pub const MAX_ID_LEN: usize = 64;
const MAGIC: &[u8; 4] = b"LTL1";
const MAGIC2: &[u8; 4] = b"LTL2";
const NONCE_LEN: usize = 16;
const TAG_LEN: usize = 8;

pub const REALM_ACCOUNT: &str = "account";
pub const REALM_GROUP: &str = "group";

fn err(text: &str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, text.to_string())
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect::<String>()
}

fn sha256(text: &str) -> [u8; 32] {
    let mut h = Sha256::new();
    h.update(text.as_bytes());
    h.finalize().into()
}

/// Ключ связи аккаунта: SHA-256("lifetracker-lan-v1:" + код синхронизации).
pub fn account_key(sync_id: &str) -> [u8; 32] {
    sha256(&format!("lifetracker-lan-v1:{sync_id}"))
}

/// Ключ связи группы общих задач: SHA-256("lifetracker-lan-v1-group:" + код группы).
pub fn group_key(group_id: &str) -> [u8; 32] {
    sha256(&format!("lifetracker-lan-v1-group:{group_id}"))
}

pub fn hmac(key: &[u8], data: &[u8]) -> [u8; 32] {
    let mut m = <HmacSha256 as Mac>::new_from_slice(key).expect("HMAC принимает ключ любой длины");
    m.update(data);
    m.finalize().into_bytes().into()
}

fn ct_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn random_bytes<const N: usize>() -> io::Result<[u8; N]> {
    let mut b = [0u8; N];
    getrandom::getrandom(&mut b).map_err(|_| err("нет случайных байт"))?;
    Ok(b)
}

/// Область связи: кто имеет право говорить с этим устройством этим ключом (устройства одного аккаунта или участники одной группы).
#[derive(Clone)]
pub struct Realm {
    pub name: &'static str,
    pub key: [u8; 32],
    /// HMAC(key, "realm") — первые 8 байт: по ней сервер находит нужный ключ, самого ключа она не раскрывает.
    tag: [u8; TAG_LEN],
}

impl Realm {
    pub fn new(name: &'static str, key: [u8; 32]) -> Realm {
        let full = hmac(&key, b"realm");
        let mut tag = [0u8; TAG_LEN];
        tag.copy_from_slice(&full[..TAG_LEN]);
        Realm { name, key, tag }
    }
    pub fn account(sync_id: &str) -> Realm {
        Realm::new(REALM_ACCOUNT, account_key(sync_id))
    }
    pub fn group(group_id: &str) -> Realm {
        Realm::new(REALM_GROUP, group_key(group_id))
    }
}

// ---------- маячки поиска (UDP) ----------

/// 16 hex-символов: HMAC(key, "beacon|id|port").
pub fn beacon_tag(key: &[u8], device_id: &str, port: u16) -> String {
    hex(&hmac(key, format!("beacon|{device_id}|{port}").as_bytes())[..8])
}

/// Текст маячка: LTB1|id|порт|метка.
pub fn beacon_text(key: &[u8], device_id: &str, port: u16) -> String {
    format!("LTB1|{device_id}|{port}|{}", beacon_tag(key, device_id, port))
}

/// Разбор маячка одним ключом: (id, порт) или None, если не наш или подпись не сошлась.
pub fn parse_beacon(key: &[u8], text: &str) -> Option<(String, u16)> {
    let parts: Vec<&str> = text.split('|').collect();
    if parts.len() != 4 || parts[0] != "LTB1" {
        return None;
    }
    let id = parts[1];
    if id.is_empty() || id.as_bytes().len() > MAX_ID_LEN {
        return None;
    }
    let port: u32 = parts[2].parse().ok()?;
    if !(1..=65535).contains(&port) {
        return None;
    }
    let want = beacon_tag(key, id, port as u16);
    if !ct_eq(want.as_bytes(), parts[3].as_bytes()) {
        return None;
    }
    Some((id.to_string(), port as u16))
}

/// Разбор маячка по списку областей: (id, порт, номер области, чей ключ подписал маячок).
pub fn parse_beacon_realms(realms: &[Realm], text: &str) -> Option<(String, u16, usize)> {
    for (i, r) in realms.iter().enumerate() {
        if let Some((id, port)) = parse_beacon(&r.key, text) {
            return Some((id, port, i));
        }
    }
    None
}

// ---------- сжатие тела: от 512 байт и только если стало короче ----------

/// Первый байт результата — флаг (0 сырой, 1 gzip), дальше тело.
fn pack(body: &[u8]) -> io::Result<Vec<u8>> {
    if body.len() >= 512 {
        let mut enc = flate2::write::GzEncoder::new(Vec::with_capacity(body.len() / 3 + 32), flate2::Compression::default());
        enc.write_all(body)?;
        let z = enc.finish()?;
        if z.len() < body.len() {
            let mut r = Vec::with_capacity(z.len() + 1);
            r.push(1);
            r.extend_from_slice(&z);
            return Ok(r);
        }
    }
    let mut r = Vec::with_capacity(body.len() + 1);
    r.push(0);
    r.extend_from_slice(body);
    Ok(r)
}

fn unpack(flag: u8, raw: &[u8]) -> io::Result<Vec<u8>> {
    match flag {
        0 => Ok(raw.to_vec()),
        1 => {
            let mut out = Vec::with_capacity(raw.len() * 3);
            // читаем не больше MAX_FRAME + 1 байта: «бомба» из сжатых данных не съест память
            let mut dec = flate2::read::GzDecoder::new(raw).take(MAX_FRAME as u64 + 1);
            dec.read_to_end(&mut out)?;
            if out.len() > MAX_FRAME {
                return Err(err("body too large"));
            }
            Ok(out)
        }
        _ => Err(err("bad body flag")),
    }
}

pub fn pack_request(req_id: u32, path: &str, body: &[u8]) -> io::Result<Vec<u8>> {
    if path.contains('\n') {
        return Err(err("bad path"));
    }
    let payload = pack(body)?;
    let mut out = Vec::with_capacity(payload.len() + path.len() + 8);
    out.push(b'Q');
    out.extend_from_slice(&req_id.to_be_bytes());
    out.push(payload[0]);
    out.extend_from_slice(path.as_bytes());
    out.push(b'\n');
    out.extend_from_slice(&payload[1..]);
    Ok(out)
}

/// Разбор запроса: (reqId, путь, тело).
pub fn unpack_request(plain: &[u8]) -> io::Result<(u32, String, Vec<u8>)> {
    if plain.len() < 6 || plain[0] != b'Q' {
        return Err(err("not a request"));
    }
    let req_id = u32::from_be_bytes([plain[1], plain[2], plain[3], plain[4]]);
    let flag = plain[5];
    let nl = plain[6..].iter().position(|b| *b == b'\n').ok_or_else(|| err("no path end"))? + 6;
    let path = String::from_utf8(plain[6..nl].to_vec()).map_err(|_| err("bad path"))?;
    let body = unpack(flag, &plain[nl + 1..])?;
    Ok((req_id, path, body))
}

pub fn pack_response(req_id: u32, status: u16, body: &[u8]) -> io::Result<Vec<u8>> {
    let payload = pack(body)?;
    let mut out = Vec::with_capacity(payload.len() + 8);
    out.push(b'R');
    out.extend_from_slice(&req_id.to_be_bytes());
    out.extend_from_slice(&status.to_be_bytes());
    out.push(payload[0]);
    out.extend_from_slice(&payload[1..]);
    Ok(out)
}

/// Ответ без сжатия: для кусков файлов. Разбирается тем же `unpack_response`.
pub fn pack_response_raw(req_id: u32, status: u16, body: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(body.len() + 8);
    out.push(b'R');
    out.extend_from_slice(&req_id.to_be_bytes());
    out.extend_from_slice(&status.to_be_bytes());
    out.push(0);
    out.extend_from_slice(body);
    out
}

/// Разбор ответа: (статус, тело). reqId обязан совпасть.
pub fn unpack_response(plain: &[u8], want_req_id: u32) -> io::Result<(u16, Vec<u8>)> {
    if plain.len() < 8 || plain[0] != b'R' {
        return Err(err("not a response"));
    }
    let req_id = u32::from_be_bytes([plain[1], plain[2], plain[3], plain[4]]);
    if req_id != want_req_id {
        return Err(err("reqId mismatch"));
    }
    let status = u16::from_be_bytes([plain[5], plain[6]]);
    let body = unpack(plain[7], &plain[8..])?;
    Ok((status, body))
}

// ---------- шифрованные кадры ----------

fn gcm_iv(counter: u64) -> [u8; 12] {
    let mut iv = [0u8; 12];
    iv[4..].copy_from_slice(&counter.to_be_bytes());
    iv
}

fn gcm_encrypt(key: &[u8], counter: u64, data: &[u8]) -> io::Result<Vec<u8>> {
    let c = Aes256Gcm::new_from_slice(key).map_err(|_| err("crypto"))?;
    c.encrypt(Nonce::from_slice(&gcm_iv(counter)), data).map_err(|_| err("crypto"))
}

fn gcm_decrypt(key: &[u8], counter: u64, data: &[u8]) -> io::Result<Vec<u8>> {
    let c = Aes256Gcm::new_from_slice(key).map_err(|_| err("crypto"))?;
    c.decrypt(Nonce::from_slice(&gcm_iv(counter)), data).map_err(|_| err("crypto"))
}

/// Зашифрованный канал с уже проверенным собеседником.
pub struct Session<S: Read + Write> {
    pub peer_id: String,
    /// Имя области, по ключу которой прошло рукопожатие (REALM_ACCOUNT / REALM_GROUP).
    pub realm: &'static str,
    stream: S,
    send_key: [u8; 32],
    recv_key: [u8; 32],
    send_counter: u64,
    recv_counter: u64,
}

impl<S: Read + Write> Session<S> {
    pub fn send(&mut self, plain: &[u8]) -> io::Result<()> {
        let enc = gcm_encrypt(&self.send_key, self.send_counter, plain)?;
        self.send_counter += 1;
        if enc.len() > MAX_FRAME {
            return Err(err("frame too large"));
        }
        self.stream.write_all(&(enc.len() as u32).to_be_bytes())?;
        self.stream.write_all(&enc)?;
        self.stream.flush()
    }

    pub fn recv(&mut self) -> io::Result<Vec<u8>> {
        let mut len_b = [0u8; 4];
        self.stream.read_exact(&mut len_b)?;
        let len = u32::from_be_bytes(len_b) as usize;
        if !(16..=MAX_FRAME).contains(&len) {
            return Err(err("bad frame length"));
        }
        let mut enc = vec![0u8; len];
        self.stream.read_exact(&mut enc)?;
        let plain = gcm_decrypt(&self.recv_key, self.recv_counter, &enc)?;
        self.recv_counter += 1;
        Ok(plain)
    }

    /// Один запрос на готовой сессии клиента: отправил — дождался ответа с тем же reqId. (статус, тело)
    pub fn call(&mut self, req_id: u32, path: &str, body: &[u8]) -> io::Result<(u16, Vec<u8>)> {
        self.send(&pack_request(req_id, path, body)?)?;
        let plain = self.recv()?;
        unpack_response(&plain, req_id)
    }
}

fn write_id<W: Write>(out: &mut W, id: &str) -> io::Result<()> {
    let b = id.as_bytes();
    if b.is_empty() || b.len() > MAX_ID_LEN {
        return Err(err("bad id"));
    }
    out.write_all(&[b.len() as u8])?;
    out.write_all(b)
}

fn read_id<R: Read>(inp: &mut R) -> io::Result<String> {
    let mut n = [0u8; 1];
    inp.read_exact(&mut n)?;
    let n = n[0] as usize;
    if n == 0 || n > MAX_ID_LEN {
        return Err(err("bad id length"));
    }
    let mut b = vec![0u8; n];
    inp.read_exact(&mut b)?;
    String::from_utf8(b).map_err(|_| err("bad id"))
}

fn cat(parts: &[&[u8]]) -> Vec<u8> {
    let mut out = Vec::new();
    for p in parts {
        out.extend_from_slice(p);
    }
    out
}

/// Подписи и ключи направлений для заданных id и nonce (вынесено для проверки тестовыми векторами).
pub struct Keys {
    pub mac_server: [u8; 32],
    pub mac_client: [u8; 32],
    pub k1: [u8; 32],
    pub k2: [u8; 32],
}

pub fn derive(key: &[u8], nonce_c: &[u8], nonce_s: &[u8], id_c: &str, id_s: &str) -> Keys {
    Keys {
        mac_server: hmac(key, &cat(&[b"S", nonce_c, nonce_s, id_c.as_bytes(), b"|", id_s.as_bytes()])),
        mac_client: hmac(key, &cat(&[b"C", nonce_s, nonce_c, id_c.as_bytes(), b"|", id_s.as_bytes()])),
        k1: hmac(key, &cat(&[b"k1", nonce_c, nonce_s])),
        k2: hmac(key, &cat(&[b"k2", nonce_c, nonce_s])),
    }
}

/// Клиентская сторона: подключились сокетом → проверили друг друга. Любое несоответствие — ошибка.
pub fn client_handshake<S: Read + Write>(mut s: S, realm: &Realm, my_id: &str) -> io::Result<Session<S>> {
    let nonce_c: [u8; NONCE_LEN] = random_bytes()?;
    // всё начало рукопожатия — одним write: на проводе это один сегмент, как у Java (DataOutputStream + flush)
    let mut head: Vec<u8> = Vec::new();
    if realm.name == REALM_ACCOUNT {
        head.extend_from_slice(MAGIC);
    } else {
        head.extend_from_slice(MAGIC2);
        head.extend_from_slice(&realm.tag);
    }
    write_id(&mut head, my_id)?;
    head.extend_from_slice(&nonce_c);
    s.write_all(&head)?;
    s.flush()?;

    let server_id = read_id(&mut s)?;
    let mut nonce_s = [0u8; NONCE_LEN];
    s.read_exact(&mut nonce_s)?;
    let mut mac_s = [0u8; 32];
    s.read_exact(&mut mac_s)?;
    let k = derive(&realm.key, &nonce_c, &nonce_s, my_id, &server_id);
    if !ct_eq(&k.mac_server, &mac_s) {
        return Err(err("server auth failed"));
    }
    s.write_all(&k.mac_client)?;
    s.flush()?;
    Ok(Session { peer_id: server_id, realm: realm.name, stream: s, send_key: k.k1, recv_key: k.k2, send_counter: 0, recv_counter: 0 })
}

/// Серверная сторона: область определяется по началу рукопожатия — «LTL1» личная (первая область account), «LTL2» + метка — та, чья метка совпала.
/// Нет такой области — ошибка без единого байта ответа.
pub fn server_handshake<S: Read + Write>(mut s: S, realms: &[Realm], my_id: &str) -> io::Result<Session<S>> {
    let mut magic = [0u8; 4];
    s.read_exact(&mut magic)?;
    let realm: &Realm = if ct_eq(&magic, MAGIC) {
        realms.iter().find(|r| r.name == REALM_ACCOUNT).ok_or_else(|| err("unknown realm"))?
    } else if ct_eq(&magic, MAGIC2) {
        let mut tag = [0u8; TAG_LEN];
        s.read_exact(&mut tag)?;
        realms.iter().find(|r| ct_eq(&tag, &r.tag)).ok_or_else(|| err("unknown realm"))?
    } else {
        return Err(err("bad magic"));
    };
    let client_id = read_id(&mut s)?;
    let mut nonce_c = [0u8; NONCE_LEN];
    s.read_exact(&mut nonce_c)?;
    let nonce_s: [u8; NONCE_LEN] = random_bytes()?;
    let k = derive(&realm.key, &nonce_c, &nonce_s, &client_id, my_id);
    let mut head: Vec<u8> = Vec::new();
    write_id(&mut head, my_id)?;
    head.extend_from_slice(&nonce_s);
    head.extend_from_slice(&k.mac_server);
    s.write_all(&head)?;
    s.flush()?;

    let mut mac_c = [0u8; 32];
    s.read_exact(&mut mac_c)?;
    if !ct_eq(&k.mac_client, &mac_c) {
        return Err(err("client auth failed"));
    }
    // направления зеркально: клиент шлёт ключом k1, сервер — k2
    Ok(Session { peer_id: client_id, realm: realm.name, stream: s, send_key: k.k2, recv_key: k.k1, send_counter: 0, recv_counter: 0 })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::{TcpListener, TcpStream};

    fn from_hex(s: &str) -> Vec<u8> {
        (0..s.len() / 2).map(|i| u8::from_str_radix(&s[i * 2..i * 2 + 2], 16).unwrap()).collect()
    }

    // Все «настоящие» значения ниже сняты с LanWire.java 2.0 (Java 21).

    #[test]
    fn keys_match_java() {
        assert_eq!(hex(&account_key("sync-code-1")), "1555ce8fdf21fe8984412768e86e4969abe9aa7523ad3bd7412d0272594162fb");
        assert_eq!(hex(&group_key("group-code-1")), "e5dd8ed17e3c8a8df4fbcc75b803a86ff70386a4d7be6f4067f3d46aa99fd654");
    }

    #[test]
    fn beacons_match_java() {
        let ak = account_key("sync-code-1");
        let gk = group_key("group-code-1");
        assert_eq!(beacon_text(&ak, "dev-A", 47821), "LTB1|dev-A|47821|06336bac00457992");
        assert_eq!(beacon_text(&gk, "dev-B", 47822), "LTB1|dev-B|47822|774418d28e8ab7b1");
        assert_eq!(parse_beacon(&ak, "LTB1|dev-A|47821|06336bac00457992"), Some(("dev-A".to_string(), 47821)));
        // чужой ключ, подделанный порт и мусор не проходят
        assert_eq!(parse_beacon(&gk, "LTB1|dev-A|47821|06336bac00457992"), None);
        assert_eq!(parse_beacon(&ak, "LTB1|dev-A|47822|06336bac00457992"), None);
        assert_eq!(parse_beacon(&ak, "LTB1|dev-A|0|06336bac00457992"), None);
        assert_eq!(parse_beacon(&ak, "LTB1|dev-A|47821"), None);
        assert_eq!(parse_beacon(&ak, "XXX1|dev-A|47821|06336bac00457992"), None);
        let realms = vec![Realm::account("sync-code-1"), Realm::group("group-code-1")];
        assert_eq!(parse_beacon_realms(&realms, "LTB1|dev-B|47822|774418d28e8ab7b1"), Some(("dev-B".to_string(), 47822, 1)));
        assert_eq!(parse_beacon_realms(&realms, "LTB1|dev-A|47821|06336bac00457992"), Some(("dev-A".to_string(), 47821, 0)));
    }

    #[test]
    fn realm_tag_matches_java() {
        assert_eq!(hex(&Realm::group("group-code-1").tag), "7290fd9aa7a36b53");
    }

    #[test]
    fn packing_matches_java() {
        assert_eq!(
            hex(&pack_request(7, "/lan/state\t47821", b"{\"a\":1}").unwrap()),
            "5100000007002f6c616e2f73746174650934373832310a7b2261223a317d"
        );
        assert_eq!(hex(&pack_response(7, 200, b"ok").unwrap()), "520000000700c8006f6b");
        let (id, path, body) = unpack_request(&from_hex("5100000007002f6c616e2f73746174650934373832310a7b2261223a317d")).unwrap();
        assert_eq!((id, path.as_str(), body.as_slice()), (7, "/lan/state\t47821", &b"{\"a\":1}"[..]));
        let (st, body) = unpack_response(&from_hex("520000000700c8006f6b"), 7).unwrap();
        assert_eq!((st, body.as_slice()), (200, &b"ok"[..]));
        assert!(unpack_response(&from_hex("520000000700c8006f6b"), 8).is_err());
    }

    #[test]
    fn handshake_values_match_java() {
        let key = account_key("sync-code-1");
        let nc: Vec<u8> = (0..16u8).map(|i| i + 1).collect();
        let ns: Vec<u8> = (0..16u8).map(|i| 0xA0 + i).collect();
        let k = derive(&key, &nc, &ns, "dev-A", "dev-B");
        assert_eq!(hex(&k.mac_server), "115911d586785fa2c06b46cd11d61c056d5fb5f62b422e43cef83ae3360747e7");
        assert_eq!(hex(&k.mac_client), "6933726b521cddc977c566689254db9e03cc92fc021b6102d662d6868dea24e6");
        assert_eq!(hex(&k.k1), "d7f1bf62ce9a8f1b5d0cd486f6bb307012e7940093a0b85c0d01e51be275c1f9");
        assert_eq!(hex(&k.k2), "172d026c2025ed82da947b4ba61a3e4468c95a31ffac706cd6d69aa6e65f70cd");
    }

    #[test]
    fn gcm_frame_matches_java() {
        let k1 = from_hex("d7f1bf62ce9a8f1b5d0cd486f6bb307012e7940093a0b85c0d01e51be275c1f9");
        assert_eq!(hex(&gcm_iv(3)), "000000000000000000000003");
        let enc = gcm_encrypt(&k1, 3, "привет, frame".as_bytes()).unwrap();
        assert_eq!(hex(&enc), "f0a80144010daf9cf96db83296662025b4994e7e60c3e5750d72d96725e5dd4ec12c29");
        assert_eq!(gcm_decrypt(&k1, 3, &enc).unwrap(), "привет, frame".as_bytes());
        // другой счётчик — другой nonce: кадр не расшифровывается (повтор и перестановка не проходят)
        assert!(gcm_decrypt(&k1, 4, &enc).is_err());
    }

    #[test]
    fn compression_roundtrip() {
        let big: Vec<u8> = (0..5000u32).map(|i| (i % 7) as u8 + b'a').collect();
        let p = pack(&big).unwrap();
        assert_eq!(p[0], 1);
        assert!(p.len() < big.len());
        assert_eq!(unpack(p[0], &p[1..]).unwrap(), big);
        // короткое тело идёт сырым
        let small = pack(b"abc").unwrap();
        assert_eq!(small, vec![0, b'a', b'b', b'c']);
        assert!(unpack(7, b"x").is_err());
        // чужой «gzip» не разбирается
        assert!(unpack(1, b"not gzip at all").is_err());
    }

    fn pair() -> (TcpStream, TcpStream) {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = l.local_addr().unwrap();
        let c = TcpStream::connect(addr).unwrap();
        let (s, _) = l.accept().unwrap();
        (c, s)
    }

    #[test]
    fn full_exchange_over_loopback() {
        let (c, s) = pair();
        let server = std::thread::spawn(move || {
            let realms = vec![Realm::account("sync-code-1")];
            let mut ses = server_handshake(s, &realms, "dev-B").unwrap();
            assert_eq!((ses.peer_id.as_str(), ses.realm), ("dev-A", REALM_ACCOUNT));
            let (id, path, body) = unpack_request(&ses.recv().unwrap()).unwrap();
            assert_eq!(path, "/lan/x\t47821");
            assert_eq!(body.len(), 2000);
            ses.send(&pack_response(id, 200, &vec![9u8; 3000]).unwrap()).unwrap();
        });
        let mut ses = client_handshake(c, &Realm::account("sync-code-1"), "dev-A").unwrap();
        assert_eq!(ses.peer_id, "dev-B");
        let (st, body) = ses.call(5, "/lan/x\t47821", &vec![1u8; 2000]).unwrap();
        assert_eq!((st, body.len()), (200, 3000));
        server.join().unwrap();
    }

    #[test]
    fn group_realm_and_wrong_key() {
        // участник группы заходит по «LTL2»
        let (c, s) = pair();
        let server = std::thread::spawn(move || {
            let realms = vec![Realm::account("acc"), Realm::group("grp")];
            let ses = server_handshake(s, &realms, "dev-B").unwrap();
            assert_eq!((ses.peer_id.as_str(), ses.realm), ("dev-G", REALM_GROUP));
        });
        let ses = client_handshake(c, &Realm::group("grp"), "dev-G").unwrap();
        assert_eq!(ses.realm, REALM_GROUP);
        server.join().unwrap();

        // чужой код синхронизации: рукопожатие не проходит с обеих сторон
        let (c, s) = pair();
        let server = std::thread::spawn(move || server_handshake(s, &[Realm::account("one")], "dev-B").is_err());
        assert!(client_handshake(c, &Realm::account("two"), "dev-A").is_err());
        assert!(server.join().unwrap());

        // неизвестная область: сервер закрывает, не ответив ни байтом
        let (c, s) = pair();
        let server = std::thread::spawn(move || server_handshake(s, &[Realm::account("one")], "dev-B").is_err());
        assert!(client_handshake(c, &Realm::group("grp"), "dev-A").is_err());
        assert!(server.join().unwrap());
    }

    #[test]
    fn rejects_bad_ids_and_paths() {
        assert!(write_id(&mut Vec::new(), "").is_err());
        assert!(write_id(&mut Vec::new(), &"x".repeat(65)).is_err());
        assert!(pack_request(1, "/a\nb", b"").is_err());
        assert!(unpack_request(b"Q\x00\x00\x00\x01\x00/no-newline").is_err());
        assert!(unpack_request(b"X").is_err());
    }
}
