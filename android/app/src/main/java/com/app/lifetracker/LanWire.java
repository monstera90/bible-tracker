package com.app.lifetracker;
// Версия: 2.0 (18.12) — вторая «область» связи для участников общих задач: у них разные коды аккаунта, поэтому ключ связи строится на коде ГРУППЫ
// ([groupKey]). Область = имя + ключ + метка ([Realm]); рукопожатие группы начинается с «LTL2» и 8 байт метки области — по ней сервер выбирает ключ,
// не раскрывая его. Личная область идёт по-старому («LTL1»), поэтому устройства с прежней версией приложения продолжают видеть друг друга.
// Откат: LanWire.java 1.0.
// Версия: 1.0 (07.12) — обмен между устройствами одного аккаунта по Wi-Fi / точке доступа, без интернета (ядро протокола).
//
// Чистая Java без Android: компилируется и проверяется отдельно (LanWireTest). Всё, что связано с Android (сокет-сервер, поиск
// устройств, мост к странице), лежит в LanSync.kt и только вызывает этот класс.
//
// Почему не HTTP и не TLS:
//  * в манифесте `usesCleartextTraffic=false`: обычный http:// из приложения запрещён, а «сырые» сокеты политика не трогает;
//  * сертификаты на телефонах без домена и без доверенного центра — лишняя возня; общий секрет у устройств и так есть.
//
// Общий секрет — код синхронизации аккаунта (syncId). Ключ связи = SHA-256("lifetracker-lan-v1:" + syncId): другая строка, чем у
// шифрования данных в облаке (там SHA-256(syncId)), поэтому один ключ не открывает другой канал. Посторонний в той же сети
// syncId не знает: рукопожатие не пройдёт, данных он не увидит и своих не подсунет.
//
// Одно соединение = один запрос и один ответ (состояние между запросами не хранится):
//   клиент → «LTL1», id устройства, nonceC(16)
//   сервер → id устройства, nonceS(16), HMAC(key, "S"|nonceC|nonceS|idС|idS)
//   клиент → HMAC(key, "C"|nonceS|nonceC|idС|idS)          (оба убедились, что другой знает ключ; nonce от replay)
//   дальше кадры [4 байта длина][AES-256-GCM], ключи по направлениям HMAC(key, "k1"/"k2"|nonceC|nonceS), nonce GCM — счётчик
//   кадра (не совпал с ожидаемым — кадр отброшен: повтор и перестановка не проходят).
//   запрос  : 'Q' reqId(4) флаг(1: 0 сырой, 1 gzip) путь(UTF-8, до \n) тело
//   ответ   : 'R' reqId(4) статус(2) флаг(1) тело
// До рукопожатия читаются только короткие поля (≤ 64 байт идентификатор), после — кадры не больше MAX_FRAME.

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

public final class LanWire {

    private LanWire() {}

    public static final int MAX_FRAME = 96 * 1024 * 1024;   // зашифрованный кадр (состояние и записи — единицы мегабайт)
    public static final int MAX_ID_LEN = 64;
    private static final byte[] MAGIC = new byte[]{'L', 'T', 'L', '1'};
    private static final int NONCE_LEN = 16;
    private static final int GCM_TAG_BITS = 128;
    private static final SecureRandom RANDOM = new SecureRandom();

    /** Ключ связи аккаунта из кода синхронизации. */
    public static byte[] accountKey(String syncId) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return md.digest(("lifetracker-lan-v1:" + syncId).getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Ключ связи группы общих задач из кода группы. Строка отличается и от ключа аккаунта, и от ключа шифрования данных группы в облаке SHA-256(groupId). */
    public static byte[] groupKey(String groupId) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return md.digest(("lifetracker-lan-v1-group:" + groupId).getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    public static final String REALM_ACCOUNT = "account";
    public static final String REALM_GROUP = "group";
    private static final byte[] MAGIC2 = new byte[]{'L', 'T', 'L', '2'};
    private static final int TAG_LEN = 8;

    /** Область связи: кто имеет право говорить с этим устройством этим ключом (устройства одного аккаунта или участники одной группы). */
    public static final class Realm {
        public final String name;
        public final byte[] key;
        final byte[] tag; // HMAC(key, "realm") — первые 8 байт: по ней сервер находит нужный ключ, самого ключа она не раскрывает

        Realm(String name, byte[] key) {
            this.name = name;
            this.key = key;
            byte[] full = hmac(key, utf("realm"));
            this.tag = new byte[TAG_LEN];
            System.arraycopy(full, 0, this.tag, 0, TAG_LEN);
        }
    }

    public static Realm realm(String name, byte[] key) {
        return new Realm(name, key);
    }

    // ---------- метка «свой» для маячков поиска (UDP): чужой маячок без ключа подделать нельзя ----------

    /** 16 hex-символов: HMAC(key, "beacon|id|port"). Маячок не шифруется (id и порт не секрет), но подписан. */
    public static String beaconTag(byte[] key, String deviceId, int port) {
        byte[] mac = hmac(key, ("beacon|" + deviceId + "|" + port).getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 8; i++) sb.append(String.format("%02x", mac[i] & 0xff));
        return sb.toString();
    }

    /** Текст маячка: LTB1|id|порт|метка. */
    public static String beaconText(byte[] key, String deviceId, int port) {
        return "LTB1|" + deviceId + "|" + port + "|" + beaconTag(key, deviceId, port);
    }

    /** Разбор маячка: {id, порт} или null, если не наш/подпись не сошлась. */
    public static Object[] parseBeacon(byte[] key, String text) {
        if (text == null) return null;
        String[] p = text.split("\\|");
        if (p.length != 4 || !"LTB1".equals(p[0])) return null;
        if (p[1].isEmpty() || p[1].length() > MAX_ID_LEN) return null;
        int port;
        try {
            port = Integer.parseInt(p[2]);
        } catch (NumberFormatException e) {
            return null;
        }
        if (port < 1 || port > 65535) return null;
        String want = beaconTag(key, p[1], port);
        if (!constantTimeEquals(want.getBytes(StandardCharsets.US_ASCII), p[3].getBytes(StandardCharsets.US_ASCII))) return null;
        return new Object[]{p[1], Integer.valueOf(port)};
    }

    /** Разбор маячка по списку областей: {id, порт, Realm той области, чей ключ подписал маячок} или null. */
    public static Object[] parseBeacon(java.util.List<Realm> realms, String text) {
        if (realms == null) return null;
        for (Realm r : realms) {
            Object[] p = parseBeacon(r.key, text);
            if (p != null) return new Object[]{p[0], p[1], r};
        }
        return null;
    }

    // ---------- сессия после рукопожатия ----------

    /** Зашифрованный канал с уже проверенным собеседником. */
    public static final class Session {
        public final String peerId;
        /** Имя области, по ключу которой прошло рукопожатие ([REALM_ACCOUNT] / [REALM_GROUP]). */
        public final String realm;
        private final DataInputStream in;
        private final DataOutputStream out;
        private final byte[] sendKey;
        private final byte[] recvKey;
        private long sendCounter = 0;
        private long recvCounter = 0;

        Session(String peerId, String realm, DataInputStream in, DataOutputStream out, byte[] sendKey, byte[] recvKey) {
            this.peerId = peerId;
            this.realm = realm;
            this.in = in;
            this.out = out;
            this.sendKey = sendKey;
            this.recvKey = recvKey;
        }

        public synchronized void send(byte[] plain) throws IOException {
            byte[] enc = gcm(true, sendKey, sendCounter++, plain);
            if (enc.length > MAX_FRAME) throw new IOException("frame too large");
            out.writeInt(enc.length);
            out.write(enc);
            out.flush();
        }

        public synchronized byte[] recv() throws IOException {
            int len = in.readInt();
            if (len < 16 || len > MAX_FRAME) throw new IOException("bad frame length");
            byte[] enc = new byte[len];
            in.readFully(enc);
            return gcm(false, recvKey, recvCounter++, enc);
        }
    }

    /** Клиентская сторона личной области (как в 1.0). */
    public static Session clientHandshake(Socket s, byte[] key, String myId) throws IOException {
        return clientHandshake(s, realm(REALM_ACCOUNT, key), myId);
    }

    /**
     * Клиентская сторона: подключились сокетом → проверили друг друга. Бросает IOException при любом несоответствии.
     * Личная область начинается с «LTL1» (как в 1.0), любая другая — с «LTL2» и метки области.
     */
    public static Session clientHandshake(Socket s, Realm realm, String myId) throws IOException {
        byte[] key = realm.key;
        DataInputStream in = new DataInputStream(s.getInputStream());
        DataOutputStream out = new DataOutputStream(s.getOutputStream());
        byte[] nonceC = randomBytes(NONCE_LEN);
        if (REALM_ACCOUNT.equals(realm.name)) {
            out.write(MAGIC);
        } else {
            out.write(MAGIC2);
            out.write(realm.tag);
        }
        writeId(out, myId);
        out.write(nonceC);
        out.flush();

        String serverId = readId(in);
        byte[] nonceS = new byte[NONCE_LEN];
        in.readFully(nonceS);
        byte[] macS = new byte[32];
        in.readFully(macS);
        byte[] wantS = hmac(key, concat(utf("S"), nonceC, nonceS, utf(myId), utf("|"), utf(serverId)));
        if (!constantTimeEquals(wantS, macS)) throw new IOException("server auth failed");

        byte[] macC = hmac(key, concat(utf("C"), nonceS, nonceC, utf(myId), utf("|"), utf(serverId)));
        out.write(macC);
        out.flush();
        return new Session(serverId, realm.name, in, out, hmac(key, concat(utf("k1"), nonceC, nonceS)), hmac(key, concat(utf("k2"), nonceC, nonceS)));
    }

    /** Серверная сторона личной области (как в 1.0). */
    public static Session serverHandshake(Socket s, byte[] key, String myId) throws IOException {
        java.util.List<Realm> one = new java.util.ArrayList<Realm>();
        one.add(realm(REALM_ACCOUNT, key));
        return serverHandshake(s, one, myId);
    }

    /**
     * Серверная сторона: приняли сокет → проверили друг друга. Область определяется по началу рукопожатия: «LTL1» — личная
     * (первая область с именем account), «LTL2» + метка — та, чья метка совпала. Нет такой области — IOException без единого байта ответа.
     * Бросает IOException (в т.ч. «чужой», если ключ не тот).
     */
    public static Session serverHandshake(Socket s, java.util.List<Realm> realms, String myId) throws IOException {
        DataInputStream in = new DataInputStream(s.getInputStream());
        DataOutputStream out = new DataOutputStream(s.getOutputStream());
        byte[] magic = new byte[4];
        in.readFully(magic);
        Realm realm = null;
        if (constantTimeEquals(magic, MAGIC)) {
            for (Realm r : realms) if (REALM_ACCOUNT.equals(r.name)) { realm = r; break; }
        } else if (constantTimeEquals(magic, MAGIC2)) {
            byte[] tag = new byte[TAG_LEN];
            in.readFully(tag);
            for (Realm r : realms) if (constantTimeEquals(tag, r.tag)) { realm = r; break; }
        } else {
            throw new IOException("bad magic");
        }
        if (realm == null) throw new IOException("unknown realm");
        byte[] key = realm.key;
        String clientId = readId(in);
        byte[] nonceC = new byte[NONCE_LEN];
        in.readFully(nonceC);
        byte[] nonceS = randomBytes(NONCE_LEN);
        writeId(out, myId);
        out.write(nonceS);
        out.write(hmac(key, concat(utf("S"), nonceC, nonceS, utf(clientId), utf("|"), utf(myId))));
        out.flush();

        byte[] macC = new byte[32];
        in.readFully(macC);
        byte[] wantC = hmac(key, concat(utf("C"), nonceS, nonceC, utf(clientId), utf("|"), utf(myId)));
        if (!constantTimeEquals(wantC, macC)) throw new IOException("client auth failed");
        // направления зеркально: клиент шлёт ключом k1, сервер — k2
        return new Session(clientId, realm.name, in, out, hmac(key, concat(utf("k2"), nonceC, nonceS)), hmac(key, concat(utf("k1"), nonceC, nonceS)));
    }

    // ---------- сообщения ----------

    /** Один запрос на готовой сессии клиента: отправил — дождался ответа с тем же reqId. Возвращает {статус, тело}. */
    public static Object[] clientCall(Session ses, int reqId, String path, byte[] body) throws IOException {
        ses.send(packRequest(reqId, path, body));
        byte[] plain = ses.recv();
        return unpackResponse(plain, reqId);
    }

    public static byte[] packRequest(int reqId, String path, byte[] body) throws IOException {
        if (path.indexOf('\n') >= 0) throw new IOException("bad path");
        byte[] pathB = utf(path);
        byte[] payload = pack(body);
        ByteArrayOutputStream bo = new ByteArrayOutputStream(payload.length + pathB.length + 16);
        DataOutputStream d = new DataOutputStream(bo);
        d.writeByte('Q');
        d.writeInt(reqId);
        d.writeByte(payload[0]);
        d.write(pathB);
        d.writeByte('\n');
        d.write(payload, 1, payload.length - 1);
        d.flush();
        return bo.toByteArray();
    }

    /** Разбор запроса: {reqId (Integer), путь (String), тело (byte[])}. */
    public static Object[] unpackRequest(byte[] plain) throws IOException {
        DataInputStream d = new DataInputStream(new ByteArrayInputStream(plain));
        if (d.readByte() != 'Q') throw new IOException("not a request");
        int reqId = d.readInt();
        int flag = d.readByte();
        int pos = 6;
        int nl = -1;
        for (int i = pos; i < plain.length; i++) {
            if (plain[i] == '\n') {
                nl = i;
                break;
            }
        }
        if (nl < 0) throw new IOException("no path end");
        String path = new String(plain, pos, nl - pos, StandardCharsets.UTF_8);
        byte[] raw = new byte[plain.length - nl - 1];
        System.arraycopy(plain, nl + 1, raw, 0, raw.length);
        return new Object[]{Integer.valueOf(reqId), path, unpack(flag, raw)};
    }

    public static byte[] packResponse(int reqId, int status, byte[] body) throws IOException {
        byte[] payload = pack(body);
        ByteArrayOutputStream bo = new ByteArrayOutputStream(payload.length + 16);
        DataOutputStream d = new DataOutputStream(bo);
        d.writeByte('R');
        d.writeInt(reqId);
        d.writeShort(status);
        d.writeByte(payload[0]);
        d.write(payload, 1, payload.length - 1);
        d.flush();
        return bo.toByteArray();
    }

    /** Ответ без сжатия: для кусков файлов (видео и архивы не сжимаются, а время уходит). Разбирается тем же [unpackResponse]. */
    public static byte[] packResponseRaw(int reqId, int status, byte[] body) throws IOException {
        ByteArrayOutputStream bo = new ByteArrayOutputStream(body.length + 16);
        DataOutputStream d = new DataOutputStream(bo);
        d.writeByte('R');
        d.writeInt(reqId);
        d.writeShort(status);
        d.writeByte(0);
        d.write(body);
        d.flush();
        return bo.toByteArray();
    }

    /** Разбор ответа: {статус (Integer), тело (byte[])}. reqId обязан совпасть. */
    public static Object[] unpackResponse(byte[] plain, int wantReqId) throws IOException {
        DataInputStream d = new DataInputStream(new ByteArrayInputStream(plain));
        if (d.readByte() != 'R') throw new IOException("not a response");
        int reqId = d.readInt();
        if (reqId != wantReqId) throw new IOException("reqId mismatch");
        int status = d.readUnsignedShort();
        int flag = d.readByte();
        byte[] raw = new byte[plain.length - 8];
        System.arraycopy(plain, 8, raw, 0, raw.length);
        return new Object[]{Integer.valueOf(status), unpack(flag, raw)};
    }

    // ---------- сжатие тела: от 512 байт и только если стало короче ----------

    /** Первый байт результата — флаг (0 сырой, 1 gzip), дальше тело. */
    private static byte[] pack(byte[] body) throws IOException {
        if (body == null) body = new byte[0];
        if (body.length >= 512) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream(body.length / 3 + 32);
            GZIPOutputStream g = new GZIPOutputStream(bo);
            g.write(body);
            g.close();
            byte[] z = bo.toByteArray();
            if (z.length < body.length) {
                byte[] r = new byte[z.length + 1];
                r[0] = 1;
                System.arraycopy(z, 0, r, 1, z.length);
                return r;
            }
        }
        byte[] r = new byte[body.length + 1];
        r[0] = 0;
        System.arraycopy(body, 0, r, 1, body.length);
        return r;
    }

    private static byte[] unpack(int flag, byte[] raw) throws IOException {
        if (flag == 0) return raw;
        if (flag != 1) throw new IOException("bad body flag");
        GZIPInputStream g = new GZIPInputStream(new ByteArrayInputStream(raw));
        ByteArrayOutputStream bo = new ByteArrayOutputStream(raw.length * 3);
        byte[] buf = new byte[16384];
        long total = 0;
        int n;
        while ((n = g.read(buf)) > 0) {
            total += n;
            if (total > MAX_FRAME) throw new IOException("body too large");
            bo.write(buf, 0, n);
        }
        return bo.toByteArray();
    }

    // ---------- примитивы ----------

    private static byte[] gcm(boolean encrypt, byte[] key, long counter, byte[] data) throws IOException {
        try {
            byte[] iv = new byte[12];
            for (int i = 0; i < 8; i++) iv[11 - i] = (byte) (counter >>> (8 * i));
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(encrypt ? Cipher.ENCRYPT_MODE : Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(GCM_TAG_BITS, iv));
            return c.doFinal(data);
        } catch (GeneralSecurityException e) {
            throw new IOException("crypto: " + e.getClass().getSimpleName());
        }
    }

    static byte[] hmac(byte[] key, byte[] data) {
        try {
            Mac m = Mac.getInstance("HmacSHA256");
            m.init(new SecretKeySpec(key, "HmacSHA256"));
            return m.doFinal(data);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    private static boolean constantTimeEquals(byte[] a, byte[] b) {
        return MessageDigest.isEqual(a, b);
    }

    private static byte[] randomBytes(int n) {
        byte[] b = new byte[n];
        RANDOM.nextBytes(b);
        return b;
    }

    private static byte[] utf(String s) {
        return s.getBytes(StandardCharsets.UTF_8);
    }

    private static byte[] concat(byte[]... parts) {
        int n = 0;
        for (byte[] p : parts) n += p.length;
        byte[] r = new byte[n];
        int o = 0;
        for (byte[] p : parts) {
            System.arraycopy(p, 0, r, o, p.length);
            o += p.length;
        }
        return r;
    }

    private static void writeId(DataOutputStream out, String id) throws IOException {
        byte[] b = utf(id);
        if (b.length == 0 || b.length > MAX_ID_LEN) throw new IOException("bad id");
        out.writeByte(b.length);
        out.write(b);
    }

    private static String readId(DataInputStream in) throws IOException {
        int n = in.readUnsignedByte();
        if (n == 0 || n > MAX_ID_LEN) throw new IOException("bad id length");
        byte[] b = new byte[n];
        in.readFully(b);
        return new String(b, StandardCharsets.UTF_8);
    }

    /** Для тестов и диагностики: хватило ли данных (конец потока посреди кадра). */
    static boolean isEof(IOException e) {
        return e instanceof EOFException;
    }
}
