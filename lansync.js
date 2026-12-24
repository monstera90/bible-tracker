// lansync.js
// Версия: 3.4 (24.12) — долгая передача видео, книг или APK больше не держит устройство «занятым»: занятость считается по очередям, и новые задачи,
// карточки и страницы «Стола» уходят соседу, пока файлы ещё качаются. Откат: lansync.js 3.3.
// Версия: 3.3 (23.12) — Wi-Fi в приоритете: своё изменение уходит соседу через 300 мс (было 1,5 с), раньше отправки в облако. Откат: lansync.js 3.2.
// Версия: 3.2 (22.12) — одиночный сбой запроса («устройство недоступно», 503) повторяется, а не обрывает сверку; в ctx есть `touch`. Откат: lansync.js 3.1.
// Версия: 3.1 (21.12) — у канала может быть `lane`: каналы с разными `lane` идут параллельными очередями. Книги (`lane: 'books'`) больше не ждут,
// пока передадутся все видео и файлы задач. Откат: lansync.js 3.0.
// Версия: 3.0 (21.12) — видео и файлы не доходили до устройства, к которому с обменом приходят сами (компьютер Windows): файлы докачивает только
// начавшая сверку сторона, а входящая сверка отменяла свою на минуту. Теперь, увидев в присланном списке файл, которого нет (`lacks` канала,
// lanchannels.js 2.0), устройство само начинает сверку (тот же набор файлов — не чаще раза в минуту). `want(true)` — нажатие пользователя:
// просить сразу, без паузы. Откат: lansync.js 2.1.
// Версия: 2.1 (21.12) — зависший канал не останавливает остальные (картинки и книги идут в конце очереди). Откат: lansync.js 2.0.
// Версия: 2.0 (18.12)
// Версия: 1.5 (15.12) — файлы задач (видео и др.) доходили до другого устройства долго, хотя сама задача с квадратиком файла уже появилась. Причины: (1) обмен с соседом идёт цепочкой каналов по порядку, а каналы файлов стояли в самом конце — после полного обмена state/задачами/заметками, после книг и обновления APK (те докачивают целые файлы); просьба «принеси файл» (`want()`, `poke` соседа, новый файл) ждала всю цепочку; (2) просьбы `want()` разрежались вдвое при каждой попытке (20 с, 40 с … до 10 минут) и после неудачной первой попытки следующая могла прийти через минуты. Теперь: у канала может быть `files: true`; если обмен просили ради файла (`want()` или `scheduleSync(задержка, force, true)` — новый файл, `poke`), каналы с `files` идут первыми, остальные — следом, как раньше; предел паузы между просьбами `want()` — 1 минута (окно ожидания всё равно 3 минуты). Откат: lansync.js 1.4.
// Версия: 1.4 (11.12) — файлы (видео, картинки) доходили до второго устройства, только когда на первом открывали приложение. Причины: (1) просьба «сверься» (после добавления файла, `poke` от соседа), пришедшая во время уже идущей сверки с тем же устройством, молча терялась (`syncAll` пропускал занятое устройство), а следующая плановая сверка была через минуту, причём «сошедшееся» устройство плановой не считалось; (2) просьба, пришедшая во время приёма чужих данных, тоже терялась; (3) принимающее устройство само никогда не шло за файлом, который упомянут в тексте задачи, но ещё не лежит у него. Теперь: `scheduleSync(задержка, force)` ставит метку «есть неотданное» (`dirtyAt`): пока сверка с устройством не началась ПОСЛЕ метки, оно считается «пора» (опрос раз в 5 с) и после занятого обмена сверка повторяется сразу; `force` не гасится приёмом чужих данных; `want()` — «в задаче есть файл, которого нет у меня»: сверка со всеми найденными и с теми, кто найдётся в ближайшие 3 минуты, не чаще раза в 20 с (при повторных безрезультатных просьбах интервал растёт до 10 мин), `wantResolved()` — файл пришёл, интервал сбрасывается. Откат: lansync.js 1.3.
// Версия: 1.3 (08.12)
// Версия: 1.2 (08.12) — работа при заблокированном экране (оболочка: LanKeep.kt). Новое: зависимость `isStandby` (фоновое дежурство включено: приём не останавливается, когда страница скрыта — оболочка сама будит
// страницу по запросу другого устройства, в окнах сверки и на зарядке); `kick()` — «страница проснулась: опроси оболочку сейчас»; в статусе `busy` (идёт обмен) и `pending` (найденных устройств,
// с которыми ещё не сверились) — по ним страница решает, что окно сверки можно закрыть раньше срока. Откат: lansync.js 1.1.
// Версия: 1.1 (08.12) — каналы с «дозапросами» для файлов: `serve` (пассивный канал — только отвечает на запрос, сам в обмен не входит) и `followUp`
// (после обычного обмена инициатор может докачать/дослать файлы отдельными запросами). Нужно для книг, которые больше не ходят через интернет.
// Откат: lansync.js 1.0.
// Версия: 1.0 (07.12) — синхронизация устройств одного аккаунта по Wi-Fi или точке доступа, без интернета (шаг 1: общий state и хранилища движка).
//
// Зачем. Два устройства одного аккаунта оказались в одной Wi-Fi сети или одно раздаёт другому точку доступа — а интернета нет (мобильные данные
// кончились или выключены). Облако недоступно, но телефоны рядом: они сверяются напрямую. Включается одной галочкой «Использовать вай-фай
// соединение или точку доступа для синхронизации устройств в рамках этого аккаунта» (вкладка «Дополнительные возможности»); сама галочка
// ездит между устройствами через state (`__lanSync`), как плавающие часы.
//
// Как устроено (по принципу Syncthing).
//  * Поиск устройств — оболочка APK (LanSync.kt): маячки по UDP в подсети и на шлюз (хозяин точки доступа), плюс адреса, которые устройства
//    заранее выложили в облако, пока интернет был (`devices/<id>/lan`, см. publishHint ниже). Mac-адреса не нужны (с Android 6 их не отдают).
//  * Доверие — общий код синхронизации аккаунта: рукопожатие и шифрование (LanWire.java) строятся на нём. Чужое устройство в той же сети
//    ничего не получит и ничего не подложит.
//  * Обмен — по «каналам»: канал = имя + `export()` (что у меня) + `ingest(данные)` (принять чужое и слить). Инициатор шлёт свои данные
//    на `/lan/<канал>`, другая сторона сливает их у себя и в том же ответе возвращает своё уже после слияния; инициатор сливает ответ.
//    За раз сходятся оба. Слияние везде своё, уже существующее (mergeStates, mergeIncoming по метке времени), поэтому повторы безопасны.
//  * Запуск — пока приложение на экране; в фоне — только если включено дежурство (`isStandby`): тогда страницу в нужные моменты будит оболочка (в остальное время она спит, и ответить не может никто).
//
// Этот файл ничего не знает ни про state, ни про движок: каналы и мост ему передаёт my.js (create(deps)). Проверяется отдельно: lansync_test.js.

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LanSyncCore = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var POLL_MS = 5000;             // как часто спрашивать у оболочки список найденных устройств
  var RESYNC_MS = 60000;          // как часто сверяться с устройством, с которым всё и так сошлось
  var RETRY_AFTER_FAIL_MS = 15000;
  var YIELD_TO_PEER_MS = 8000;    // «младшему» устройству даём время: старший сам придёт первым
  var REQUEST_TIMEOUT_MS = 120000;
  var REQUEST_RETRY_MS = [700, 2000, 4000]; // паузы перед повтором запроса, не дошедшего до соседа
  var HINTS_EVERY_MS = 90000;
  var HINT_REPUBLISH_MS = 5 * 60000;
  var LOCAL_CHANGE_DELAY_MS = 300;
  var DIRTY_WINDOW_MS = 30 * 60000; // сколько метка «есть неотданное» (dirtyAt) остаётся в силе для устройств, которые найдутся позже
  var WANT_WINDOW_MS = 3 * 60000;   // сколько после просьбы want() ждём устройства, которых пока не слышно (спят — оболочка их будит стуком)
  var WANT_GAP_MIN_MS = 20000;      // не чаще: просьба «нет файла» приходит при каждой отрисовке списка
  var STALL_MS = 180000;          // канал без единого запроса столько времени — завис: идём дальше, не держим остальные
  var WANT_GAP_MAX_MS = 60000;      // было 10 минут: после неудачной первой попытки файл ждал следующей просьбы минутами

  function errText(e) { return e && e.message ? e.message : String(e); }

  // Две области связи (оболочка LanSync.kt 2.0): 'account' — устройства этого аккаунта, 'group' — участники общих задач (у них другой код аккаунта, ключ
  // связи строится на коде группы). Устройство группы приходит в списке как {id: 'g:<id устройства>', realm: 'group'}. Канал без поля `realm` — личный;
  // групповые каналы (`realm: 'group'`) называются `grp…` и ходят ТОЛЬКО с участниками группы, личные — ТОЛЬКО со своими устройствами.
  var GROUP_ID_PREFIX = 'g:';
  function peerRealm(p) { return p && p.realm === 'group' ? 'group' : 'account'; }
  function realmOfPeerId(id) { return String(id || '').indexOf(GROUP_ID_PREFIX) === 0 ? 'group' : 'account'; }
  function channelRealm(ch) { return ch && ch.realm === 'group' ? 'group' : 'account'; }
  function deviceOf(p) { return peerRealm(p) === 'group' ? String(p.id).slice(GROUP_ID_PREFIX.length) : String(p.id); }

  function create(deps) {
    deps = deps || {};
    var log = typeof deps.log === 'function' ? deps.log : function () {};
    var now = typeof deps.now === 'function' ? deps.now : Date.now;
    var setT = typeof deps.setTimeout === 'function' ? deps.setTimeout : setTimeout;
    var clearT = typeof deps.clearTimeout === 'function' ? deps.clearTimeout : clearTimeout;
    var setI = typeof deps.setInterval === 'function' ? deps.setInterval : setInterval;
    var clearI = typeof deps.clearInterval === 'function' ? deps.clearInterval : clearInterval;
    var channels = Array.isArray(deps.channels) ? deps.channels : [];
    var readBody = typeof deps.readBody === 'function' ? deps.readBody : function (url) {
      return fetch(url, { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      });
    };

    var running = false;
    var seq = 0;
    var pending = {};
    var pollTimer = null;
    var hintsTimer = null;
    var syncTimer = null;
    var applying = 0;               // >0, пока идёт приём чужих данных: собственные «изменилось» от него не запускают обмен заново
    var busy = {};                  // id устройства → {очередь: true}: какие очереди обмена сейчас идут ('' — основная)
    var laneRetry = {};             // id → долгая очередь (файлы, книги, APK) не прошла: повторить
    var firstSeen = {};             // id → когда увидели в этом запуске
    var lastOk = {};                // id → когда обмен удался (в любую сторону)
    var lastFail = {};              // id → когда не удался
    var lastPeers = [];
    var lastError = '';
    var lastHintKey = '';
    var lastHintAt = 0;
    var dirtyAt = 0;                // когда последний раз просили сверить (force): устройство, с которым сверка началась раньше этой метки, «не досверено»
    var wantAt = 0;                 // когда последний раз просили сходить за файлом (want)
    var filesAt = 0;                // когда последний раз просили сверить ради файла (want, новый файл, poke соседа): каналы файлов идут первыми
    var lastWantAt = 0;
    var lackAsked = {};             // «устройство|канал» → {sig, at}: за какими файлами уже пошли сами после чужой сверки
    var wantGap = WANT_GAP_MIN_MS;
    var status = { running: false, peers: 0, groupPeers: 0, lastOkAt: 0, lastError: '', busy: 0, pending: 0 };
    var appliedGroupId = null;      // код группы, о котором оболочка уже знает (null — ещё не сообщали)

    function nat() {
      var n = typeof deps.native === 'function' ? deps.native() : null;
      return n && typeof n.lanStart === 'function' && typeof n.lanRequest === 'function' ? n : null;
    }

    function wantRun() {
      return !!(deps.isEnabled && deps.isEnabled() && deps.getSyncId && deps.getSyncId() && deps.getDeviceId && deps.getDeviceId() &&
        ((typeof deps.isVisible === 'function' ? deps.isVisible() : true) || (typeof deps.isStandby === 'function' && !!deps.isStandby())) && nat());
    }

    // Сообщает оболочке код группы общих задач ("" — группы нет); только когда он изменился (или оболочка перезапускалась). Старая оболочка без `lanGroup` просто не ищет группу.
    function applyGroup(force) {
      var n = nat();
      if (!n || typeof n.lanGroup !== 'function') return;
      var id = '';
      try { id = typeof deps.getGroupId === 'function' ? String(deps.getGroupId() || '') : ''; } catch (e) { id = ''; }
      if (!force && id === appliedGroupId) return;
      try { n.lanGroup(id); appliedGroupId = id; } catch (e) { /* ignore */ }
    }

    function isBusy(id) { return !!busy[id] && Object.keys(busy[id]).length > 0; }
    function mainBusy(id) { return !!(busy[id] && busy[id]['']); }

    function emitStatus() {
      var t = now();
      var pending = 0;
      lastPeers.forEach(function (p) { if (!lastOk[p.id] || t - lastOk[p.id] > RESYNC_MS) pending++; });
      status = {
        running: running,
        peers: lastPeers.length,
        groupPeers: lastPeers.filter(function (p) { return peerRealm(p) === 'group'; }).length,
        lastOkAt: Math.max.apply(null, [0].concat(Object.keys(lastOk).map(function (k) { return lastOk[k]; }))),
        lastError: lastError,
        busy: Object.keys(busy).filter(isBusy).length,
        pending: pending
      };
      if (typeof deps.onStatus === 'function') { try { deps.onStatus(status); } catch (e) { /* ignore */ } }
    }

    // ---------- запуск / остановка по состоянию (галочка, аккаунт, экран) ----------

    function refresh() {
      if (wantRun()) { if (!running) start(); else applyGroup(false); }
      else if (running) stop();
    }

    function start() {
      var n = nat();
      if (!n) return;
      var st = null;
      try { st = JSON.parse(String(n.lanStart(deps.getSyncId(), deps.getDeviceId()) || '{}')); } catch (e) { st = null; }
      if (!st || !st.running) {
        lastError = 'не удалось запустить приём по Wi-Fi';
        log('LAN: ' + lastError);
        emitStatus();
        return;
      }
      running = true;
      lastError = '';
      applyGroup(true);
      log('LAN: запущено, порт ' + st.port + ', адреса ' + (st.ips || []).join(', '));
      firstSeen = {};
      pollTimer = setI(poll, POLL_MS);
      hintsTimer = setI(pullHints, HINTS_EVERY_MS);
      setT(poll, 1200);
      setT(pullHints, 300);
      publishHint(st);
      emitStatus();
    }

    function stop() {
      var n = nat();
      if (pollTimer) { clearI(pollTimer); pollTimer = null; }
      if (hintsTimer) { clearI(hintsTimer); hintsTimer = null; }
      if (syncTimer) { clearT(syncTimer); syncTimer = null; }
      Object.keys(pending).forEach(function (id) {
        var p = pending[id];
        delete pending[id];
        clearT(p.timer);
        p.rej(new Error('stopped'));
      });
      if (running && n) { try { n.lanStop(); } catch (e) { /* ignore */ } }
      if (running) log('LAN: остановлено');
      running = false;
      appliedGroupId = null;
      busy = {};
      laneRetry = {};
      lastPeers = [];
      emitStatus();
    }

    // ---------- адреса-подсказки через облако (пока интернет есть) ----------

    function publishHint(st) {
      if (typeof deps.publishHint !== 'function' || !st) return;
      var ips = (st.ips || []).slice().sort();
      var key = ips.join(',') + ':' + st.port;
      if (key === lastHintKey && now() - lastHintAt < HINT_REPUBLISH_MS) return;
      lastHintKey = key;
      lastHintAt = now();
      try {
        Promise.resolve(deps.publishHint({ ips: ips, port: st.port, t: now() })).catch(function () { /* нет интернета — не страшно */ });
      } catch (e) { /* ignore */ }
    }

    function pullHints() {
      if (!running || typeof deps.fetchHints !== 'function') return;
      var n = nat();
      Promise.resolve(deps.fetchHints()).then(function (list) {
        if (!running || !n || !Array.isArray(list)) return;
        var me = deps.getDeviceId();
        var ips = [];
        var port = 0;
        list.forEach(function (h) {
          if (!h || h.id === me || !Array.isArray(h.ips)) return;
          h.ips.forEach(function (ip) { if (typeof ip === 'string' && ips.indexOf(ip) < 0) ips.push(ip); });
          if (h.port) port = h.port;
        });
        if (typeof n.lanHint === 'function') n.lanHint(JSON.stringify({ ips: ips, port: port }));
      }).catch(function () { /* нет интернета — работаем по маячкам */ });
    }

    // ---------- список найденных устройств и решение «кому сверяться» ----------

    function poll() {
      if (!running) return;
      var n = nat();
      if (!n) return;
      var st = null;
      try { st = JSON.parse(String(n.lanGet() || '{}')); } catch (e) { st = null; }
      if (!st || !st.running) {
        // оболочка перезапустилась (Activity пересоздана) — поднимаем заново
        running = false;
        start();
        return;
      }
      publishHint(st);
      applyGroup(false);
      var peers = Array.isArray(st.peers) ? st.peers : [];
      var seen = {};
      peers.forEach(function (p) { seen[p.id] = true; if (!firstSeen[p.id]) firstSeen[p.id] = now(); });
      Object.keys(firstSeen).forEach(function (id) { if (!seen[id]) delete firstSeen[id]; });
      lastPeers = peers;
      emitStatus();
      var me = deps.getDeviceId();
      peers.forEach(function (p) {
        if (mainBusy(p.id)) return; // долгие очереди (файлы) основную не держат
        var t = now();
        if (lastFail[p.id] && t - lastFail[p.id] < RETRY_AFTER_FAIL_MS) return;
        var due = !lastOk[p.id] || t - lastOk[p.id] > RESYNC_MS || !!laneRetry[p.id];
        // просили сверить (после добавления файла, poke соседа), а сверка с этим устройством с тех пор не начиналась; или ждём файл, а сверки после просьбы не было
        if (!due && dirtyAt && lastOk[p.id] < dirtyAt && t - dirtyAt < DIRTY_WINDOW_MS) due = true;
        if (!due && wantAt && lastOk[p.id] < wantAt && t - wantAt < WANT_WINDOW_MS) due = true;
        if (!due) return;
        // два устройства видят друг друга одновременно: первым идёт то, у которого id «меньше»; второе ждёт и, если к нему не пришли, идёт само
        if (me > deviceOf(p) && t - firstSeen[p.id] < YIELD_TO_PEER_MS && !lastOk[p.id]) return;
        syncWith(p);
      });
    }

    // Что-то изменилось на этом устройстве — сверить со всеми найденными (с небольшой задержкой, чтобы собрать серию правок).
    // force — просьба не от приёма чужих данных (новый файл, poke соседа): её не гасит идущий приём и она не теряется, если с устройством как раз идёт обмен.
    function scheduleSync(delayMs, force, files) {
      if (!running) return;
      if (applying > 0 && !force) return;
      dirtyAt = now(); // своё изменение во время идущего обмена не теряется: обмен повторится сразу после него
      if (files === true) filesAt = now();
      if (syncTimer) clearT(syncTimer);
      syncTimer = setT(function () {
        syncTimer = null;
        syncAll();
      }, delayMs === undefined ? LOCAL_CHANGE_DELAY_MS : delayMs);
    }

    // В задаче, заметке или карточке есть файл, которого нет на этом устройстве: сходить за ним к устройствам рядом, не дожидаясь плановой сверки.
    function want(force) {
      if (!running) return false;
      var t = now();
      if (force === true) wantGap = WANT_GAP_MIN_MS;
      else if (t - lastWantAt < wantGap) return false;
      lastWantAt = t;
      wantAt = t;
      filesAt = t;
      wantGap = Math.min(wantGap * 2, WANT_GAP_MAX_MS);
      setT(poll, 0); // опрос найденных устройств; «пора» для них теперь по wantAt
      return true;
    }
    function wantResolved() { wantGap = WANT_GAP_MIN_MS; }

    // К нам пришли со списком файлов, и каких-то здесь нет: забрать их можем только сами, своей сверкой
    function noticeLack(ch, data, peerId) {
      if (typeof ch.lacks !== 'function') return;
      Promise.resolve().then(function () { return ch.lacks(data); }).then(function (ids) {
        if (!running || !ids || !ids.length) return;
        var key = peerId + '|' + ch.name, sig = ids.slice().sort().join(','), prev = lackAsked[key];
        if (prev && prev.sig === sig && now() - prev.at < 60000) return;
        lackAsked[key] = { sig: sig, at: now() };
        log('LAN ' + ch.name + ': у соседа есть файлы, которых нет здесь (' + ids.length + ') — иду за ними');
        scheduleSync(800, true, true);
      }).catch(function (e) { log('LAN ' + ch.name + ': ' + errText(e)); });
    }

    function syncAll() {
      if (!running) return Promise.resolve();
      return Promise.all(lastPeers.map(function (p) { return syncWith(p); }));
    }

    function syncWith(peer) {
      if (!running) return Promise.resolve();
      var id = peer.id;
      var slots = busy[id] || (busy[id] = {});
      var t0 = now();
      var order = channels;
      // обмен просили ради файла, а с этим устройством после просьбы ещё не сверялись: файлы — первыми (иначе они ждут весь обмен state и задач)
      if (filesAt && (lastOk[id] || 0) < filesAt && t0 - filesAt < DIRTY_WINDOW_MS) {
        order = channels.filter(function (c) { return c.files === true; }).concat(channels.filter(function (c) { return c.files !== true; }));
      }
      var realm = peerRealm(peer);
      var lanes = {};                 // имя очереди → каналы; очереди идут параллельно и занимаются по отдельности
      order.forEach(function (ch) {
        if (ch.passive) return; // пассивные каналы (serve) только отвечают на чужие запросы
        if (channelRealm(ch) !== realm) return; // личные каналы — только своим устройствам, групповые — только участникам группы
        var lane = ch.lane || '';
        if (slots[lane]) return; // эта очередь ещё идёт (например, качается видео) — остальные не ждут её
        (lanes[lane] = lanes[lane] || []).push(ch);
      });
      var names = Object.keys(lanes);
      if (!names.length) return Promise.resolve();
      delete laneRetry[id];
      return Promise.all(names.map(function (lane) { return runLane(peer, lane, lanes[lane], t0); }));
    }

    function runLane(peer, lane, list, t0) {
      var id = peer.id;
      var slots = busy[id];
      var failed = null;
      slots[lane] = true;
      var chain = Promise.resolve();
      list.forEach(function (ch) {
        chain = chain.then(function () { return guarded(peer, ch); }).catch(function (e) {
          // 404: сосед прежней версии не знает этого канала — это не сбой связи (иначе сверка повторялась бы каждые 15 с)
          if (e && e.status === 404) { log('LAN: у ' + id + ' нет канала «' + ch.name + '» (прежняя версия)'); return; }
          failed = failed || e;
          log('LAN: канал «' + ch.name + '» с ' + id + ' — ' + errText(e));
        });
      });
      return chain.then(function () {
        delete slots[lane];
        if (busy[id] !== slots) return; // обмен останавливали
        if (failed) {
          lastFail[id] = now();
          lastError = errText(failed);
          if (lane) laneRetry[id] = true;
          tailNativeLog();
        } else if (!lane) {
          delete lastFail[id];
          lastOk[id] = t0; // момент НАЧАЛА сверки: просьба, пришедшая во время неё, осталась «неотданной» (см. dirtyAt)
          lastError = '';
          log('LAN: сверка с ' + id + ' (' + peer.ip + ') прошла за ' + (now() - t0) + ' мс');
        }
        emitStatus();
        // за время сверки просили ещё раз (новая правка, новый файл, poke) — повторяем сразу, а не через минуту
        if (!failed && running && (lane ? filesAt : dirtyAt) > t0) {
          setT(function () { if (running) syncWith(peer); }, 200);
        }
      });
    }

    // Канал, который так и не завершился (зависло хранилище и т.п.), раньше оставлял устройство «занятым» навсегда:
    // все следующие каналы (картинки «Стола», книги) не шли до перезапуска приложения.
    function guarded(peer, ch) {
      return new Promise(function (resolve, reject) {
        var timer = null, done = false;
        function touch() {
          if (done) return;
          if (timer) clearT(timer);
          timer = setT(function () { done = true; reject(new Error('канал завис')); }, STALL_MS);
        }
        function end(fn, v) {
          if (done) return;
          done = true;
          clearT(timer);
          fn(v);
        }
        touch();
        exchangeChannel(peer, ch, touch).then(function (v) { end(resolve, v); }, function (e) { end(reject, e); });
      });
    }

    function exchangeChannel(peer, ch, touch) {
      return Promise.resolve(ch.export()).then(function (mine) {
        touch();
        return request(peer.id, '/lan/' + ch.name, JSON.stringify({ v: 1, from: deps.getDeviceId(), data: mine }));
      }).then(function (text) {
        var msg = JSON.parse(text);
        if (!msg || msg.v !== 1) throw new Error('непонятный ответ');
        if (msg.data === undefined) return null;
        return ingest(ch, msg.data).then(function () {
          if (typeof ch.followUp !== 'function') return null;
          // дозапросы к тому же устройству (файлы): запрос к пассивному каналу `name`, в ответе — его данные
          var ctx = {
            peerId: peer.id,
            touch: touch,
            request: function (name, data) {
              touch();
              return request(peer.id, '/lan/' + name, JSON.stringify({ v: 1, from: deps.getDeviceId(), data: data })).then(function (t) {
                var m = JSON.parse(t);
                if (!m || m.v !== 1) throw new Error('непонятный ответ');
                return m.data;
              });
            }
          };
          return ch.followUp(msg.data, ctx);
        });
      });
    }

    function ingest(ch, data) {
      applying++;
      var open = true;
      function fin() { if (open) { open = false; applying--; clearT(timer); } }
      var timer = setT(fin, STALL_MS); // зависший приём не должен навсегда гасить «изменилось — сверить»
      return Promise.resolve().then(function () { return ch.ingest(data); }).then(function (r) {
        fin();
        return r;
      }, function (e) {
        fin();
        throw e;
      });
    }

    function tailNativeLog() {
      var n = nat();
      if (!n || typeof n.lanLog !== 'function') return;
      try {
        var lines = JSON.parse(String(n.lanLog() || '[]'));
        if (lines.length) log('LAN (оболочка): ' + lines.slice(-4).join(' | '));
      } catch (e) { /* ignore */ }
    }

    // ---------- запросы через оболочку ----------

    // Повторять безопасно: каналы идемпотентны. 0 — не дошли, 503 — страница соседа не успела проснуться.
    function request(peerId, path, bodyStr, attempt) {
      var n = attempt || 0;
      return requestOnce(peerId, path, bodyStr).catch(function (e) {
        if (!running || n >= REQUEST_RETRY_MS.length || !(e && (e.status === 0 || e.status === 503))) throw e;
        return new Promise(function (res) { setT(res, REQUEST_RETRY_MS[n]); }).then(function () { return request(peerId, path, bodyStr, n + 1); });
      });
    }

    function requestOnce(peerId, path, bodyStr) {
      return new Promise(function (resolve, reject) {
        var n = nat();
        if (!n || !running) { reject(new Error('приём по Wi-Fi не запущен')); return; }
        var id = ++seq;
        var timer = setT(function () {
          delete pending[id];
          reject(new Error('нет ответа'));
        }, REQUEST_TIMEOUT_MS);
        pending[id] = { res: resolve, rej: reject, timer: timer };
        try { n.lanRequest(id, peerId, path, bodyStr); }
        catch (e) { delete pending[id]; clearT(timer); reject(e); }
      });
    }

    // Зовётся оболочкой: ответ на наш запрос готов (status 0 — не дошли).
    function onResponse(id, status) {
      var p = pending[id];
      if (!p) return;
      delete pending[id];
      clearT(p.timer);
      if (status !== 200) { var er = new Error(status ? 'ответ ' + status : 'устройство недоступно'); er.status = status; p.rej(er); return; }
      readBody('/__lan/out/' + id).then(function (text) {
        var n = nat();
        if (n && typeof n.lanRelease === 'function') { try { n.lanRelease(id); } catch (e) { /* ignore */ } }
        p.res(text);
      }, function (e) { p.rej(e); });
    }

    // Зовётся оболочкой: пришёл запрос от другого устройства. true — берём, ответим через lanRespond.
    function onRequest(id, peerId, path) {
      var n = nat();
      if (!n || !running || !(deps.isEnabled && deps.isEnabled())) return false;
      handle(id, peerId, path).catch(function (e) {
        log('LAN: входящий ' + path + ' от ' + peerId + ' — ' + errText(e));
        respond(id, 500, '');
      });
      return true;
    }

    function respond(id, status, body) {
      var n = nat();
      if (n && typeof n.lanRespond === 'function') { try { n.lanRespond(id, status, body); } catch (e) { /* ignore */ } }
    }

    function handle(id, peerId, path) {
      var m = /^\/lan\/([A-Za-z0-9_-]+)$/.exec(path || '');
      var ch = null;
      if (m) channels.forEach(function (c) { if (c.name === m[1]) ch = c; });
      if (!ch) { respond(id, 404, ''); return Promise.resolve(); }
      // чужая область: участник группы не получает личных каналов, свои устройства — групповых (оболочка проверяет то же самое по имени канала)
      if (channelRealm(ch) !== realmOfPeerId(peerId)) { respond(id, 403, ''); return Promise.resolve(); }
      return readBody('/__lan/in/' + id).then(function (text) {
        var msg = JSON.parse(text);
        if (!msg || msg.v !== 1) throw new Error('непонятный запрос');
        if (typeof ch.serve === 'function') return Promise.resolve(ch.serve(msg.data, peerId)); // пассивный канал: ответ на дозапрос
        return ingest(ch, msg.data).then(function () {
          noticeLack(ch, msg.data, peerId);
          return ch.export();
        });
      }).then(function (mine) {
        // раз к нам пришли и мы сошлись — повторную сверку «от себя» в ближайшую минуту можно не затевать
        // (дозапрос файла сверкой не считается)
        if (typeof ch.serve !== 'function' && !ch.lane) lastOk[peerId] = now();
        respond(id, 200, JSON.stringify({ v: 1, data: mine }));
        emitStatus();
      });
    }

    return {
      refresh: refresh,
      scheduleSync: scheduleSync,
      want: want,
      wantResolved: wantResolved,
      syncAll: syncAll,
      onRequest: onRequest,
      onResponse: onResponse,
      onPeers: function () { setT(poll, 0); },
      kick: function () { if (running) setT(poll, 0); },
      isRunning: function () { return running; },
      getStatus: function () { return status; },
      _poll: poll
    };
  }

  return { create: create };
});
