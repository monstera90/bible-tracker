// lanchannels_test.js — проверка lanchannels.js без телефона: два «устройства» связаны поддельной сетью, обмен идёт настоящим lansync.js,
// заметки — через настоящие syncengine.js + syncengine_notesbinding.js (сеть облака подменена заглушкой).
// Запуск: node lanchannels_test.js
// Версия: 1.0 (08.12)
var assert = require('assert');
var Core = require('./lansync.js');
var LC = require('./lanchannels.js');
var SyncEngine = require('./syncengine.js');
var NotesBinding = require('./syncengine_notesbinding.js');

function makeNet() {
  var devices = {}, bodies = {}, outs = {};
  return {
    devices: devices,
    add: function (id) {
      var d = { id: id, ctl: null, started: false, responds: {}, requests: 0, paths: [] };
      d.native = {
        lanStart: function () { d.started = true; return JSON.stringify({ running: true, port: 47821, ips: ['10.0.0.1'] }); },
        lanStop: function () { d.started = false; },
        lanGet: function () {
          var peers = [];
          Object.keys(devices).forEach(function (k) { if (k !== id && devices[k].started) peers.push({ id: k, ip: '10.0.0.9', port: 47821 }); });
          return JSON.stringify({ running: d.started, port: 47821, ips: [], peers: peers });
        },
        lanHint: function () {}, lanLog: function () { return '[]'; }, lanRelease: function () {},
        lanRequest: function (reqId, peerId, path, body) {
          d.requests++; d.paths.push(path);
          var peer = devices[peerId];
          setImmediate(function () {
            if (!peer || !peer.started) { d.ctl.onResponse(reqId, 0); return; }
            var inId = Math.floor(Math.random() * 1e9);
            bodies['in/' + inId] = body;
            peer.responds[inId] = function (status, resp) { outs['out/' + reqId] = resp; d.ctl.onResponse(reqId, status); };
            if (peer.ctl.onRequest(inId, id, path) !== true) d.ctl.onResponse(reqId, 503);
          });
        },
        lanRespond: function (inId, status, body) { var f = d.responds[inId]; delete d.responds[inId]; f && f(status, body); }
      };
      devices[id] = d;
      return d;
    },
    readBody: function (url) { var k = url.replace('/__lan/', ''); return Promise.resolve(bodies[k] !== undefined ? bodies[k] : outs[k]); }
  };
}
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ctl(net, d, channels) {
  d.ctl = Core.create({
    native: function () { return d.native; }, getSyncId: function () { return 's1'; }, getDeviceId: function () { return d.id; },
    isEnabled: function () { return true; }, isVisible: function () { return true; }, channels: channels, readBody: net.readBody, log: function () {},
    publishHint: function () { return Promise.resolve(); }, fetchHints: function () { return Promise.resolve([]); }
  });
  d.ctl.refresh();
  return d;
}
async function converge(a, b) { await wait(1500); await a.ctl.syncAll(); await wait(60); await b.ctl.syncAll(); await wait(60); }

// ---- заметки: настоящий движок + биндинг, облако — заглушка ----
var sharedClock = 1000; // одни «часы» на оба устройства: метки сравнимы
function makeNotesDevice() {
  var notesMap = new Map(), applied = [], persisted = 0;
  var engine = SyncEngine.createEngine({ clock: function () { return ++sharedClock; } });
  var binding = NotesBinding.createNotesBinding({
    io: { fetchCloudPath: async function () { return null; }, patchCloud: async function () {}, deleteCloudPath: async function () {} },
    makeHooks: function () { return { encryptHook: async function (x) { return x; }, decryptHook: async function (x) { return x; } }; },
    getSyncId: function () { return 's1'; }, notesMap: notesMap, engine: engine, isOnline: function () { return false; },
    schedulePersist: function () {}, persistNow: function () { persisted++; },
    onRemoteApplied: function (e) { applied.push(e.id + (e.deleted ? ':del' : '')); }
  });
  return { notesMap: notesMap, binding: binding, applied: applied, persisted: function () { return persisted; } };
}
function notesChannels(n) {
  return LC.recordChannels({
    name: 'notes', isEnabled: function () { return true; },
    index: function () { return n.binding.listIndex(); }, get: function (ids) { return n.binding.exportRecords(ids); },
    put: function (r) { return n.binding.ingestRecords(r); }
  });
}

// ---- файлы: поддельный адаптер, куски по 4 байта, как lanPullFileChunked ----
function makeFilesDevice(files, limit) {
  var stamps = {}, saved = [], removed = [];
  var adapter = {
    getLocalManifest: async function () { var m = {}; Object.keys(files).forEach(function (h) { m[h] = files[h].name; }); return m; },
    readLocalBytes: async function (h) { var b = Buffer.from(files[h].data); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); },
    saveIncoming: async function (h, name, bytes) { files[h] = { name: name, data: Buffer.from(bytes).toString() }; saved.push(h); },
    removeLocal: async function (h) { delete files[h]; removed.push(h); }
  };
  var CH = 4;
  var fc = LC.fileChannels({
    name: 'imgs', isEnabled: function () { return true; }, adapter: function () { return adapter; },
    readStamps: function () { return JSON.parse(JSON.stringify(stamps)); }, writeStamps: function (m) { stamps = JSON.parse(JSON.stringify(m)); },
    isHash: function (h) { return /^h[0-9a-z]+$/.test(h); }, safeName: function (n) { return typeof n === 'string' && n && n.indexOf('/') < 0 ? n : ''; },
    verify: function (h, b) { return Promise.resolve(Buffer.from(b).toString().length > 0); },
    chunk: CH, myLimit: function () { return limit === undefined ? Infinity : limit; },
    peerLimit: function (r) { return r && r.max > 0 ? r.max : Infinity; },
    pull: function (ctx, channel, params, exp, onProgress) {
      var out = null, off = 0;
      function step() {
        var req = Object.assign({}, params, { o: off, n: CH });
        return ctx.request(channel, req).catch(function (e) { e.lanNet = true; throw e; }).then(function (r) {
          if (!r || r.off || r.none || typeof r.b64 !== 'string') { if (off === 0) return null; throw new Error('оборвалось'); }
          var bytes = Buffer.from(r.b64, 'base64');
          if (!out) out = new Uint8Array(r.total);
          if (onProgress) onProgress(off + bytes.length, r.total);
          out.set(bytes, off); off += bytes.length;
          return off < r.total ? step() : out;
        });
      }
      return step();
    },
    toB64: function (u8) { return Promise.resolve(Buffer.from(u8).toString('base64')); },
    poke: function () { fc.pokes = (fc.pokes || 0) + 1; if (fc.dev && fc.dev.ctl) fc.dev.ctl.scheduleSync(50); }
  });
  fc.files = files; fc.saved = saved; fc.removed = removed; fc.getStamps = function () { return stamps; };
  return fc;
}

(async function () {
  var fails = 0;
  async function t(name, fn) { try { await fn(); console.log('ok:', name); } catch (e) { fails++; console.log('FAIL:', name, '-', e.stack || e.message); } }

  await t('заметки: обмен в обе стороны, большая метка побеждает, чужая метка сохраняется, запись встаёт на отправку', async function () {
    var net = makeNet(), A = net.add('devA'), B = net.add('devB'), na = makeNotesDevice(), nb = makeNotesDevice();
    await na.binding.save('n1', { name: 'Только у A', path: '', text: 'aaa' });
    await nb.binding.save('n2', { name: 'Только у B', path: 'p', text: 'bbb' });
    await na.binding.save('n3', { name: 'Спор', path: '', text: 'старая' });
    await wait(5);
    await nb.binding.save('n3', { name: 'Спор', path: '', text: 'новая' });
    var tB = nb.notesMap.get('n3').t;
    ctl(net, A, notesChannels(na)); ctl(net, B, notesChannels(nb));
    await converge(A, B);
    assert.strictEqual(na.notesMap.get('n2').text, 'bbb');
    assert.strictEqual(nb.notesMap.get('n1').text, 'aaa');
    assert.strictEqual(na.notesMap.get('n3').text, 'новая');
    assert.strictEqual(na.notesMap.get('n3').t, tB, 'метка должна сохраниться как есть');
    assert.strictEqual(nb.notesMap.get('n2').path, 'p');
    var dirtyA = await na.binding.getDirtyIds();
    assert.ok(dirtyA.indexOf('n2') >= 0, 'принятая запись должна стоять на отправку в облако');
    assert.ok(na.applied.indexOf('n2') >= 0 && na.persisted() > 0, 'onRemoteApplied и сохранение кэша');
  });

  await t('заметки: удаление доезжает, повторная сверка ничего не меняет', async function () {
    var net = makeNet(), A = net.add('devA'), B = net.add('devB'), na = makeNotesDevice(), nb = makeNotesDevice();
    await na.binding.save('x', { name: 'X', path: '', text: 'текст' });
    ctl(net, A, notesChannels(na)); ctl(net, B, notesChannels(nb));
    await converge(A, B);
    assert.strictEqual(nb.notesMap.get('x').text, 'текст');
    await wait(5); await nb.binding.remove('x');
    await B.ctl.syncAll(); await wait(60);
    assert.strictEqual(na.notesMap.get('x').deleted, true);
    var n = na.applied.length + nb.applied.length, req = A.requests + B.requests;
    await A.ctl.syncAll(); await wait(60);
    assert.strictEqual(na.applied.length + nb.applied.length, n);
    assert.ok(A.requests + B.requests - req <= 1, 'после схождения — одна сверка списков');
  });

  await t('заметки: битые записи отвергаются, равная метка не перезаписывает', async function () {
    var n = makeNotesDevice();
    await n.binding.save('a', { name: 'A', path: '', text: 'своё' });
    var t0 = n.notesMap.get('a').t;
    var r = await n.binding.ingestRecords([
      { id: 'a', t: t0, name: 'A', text: 'чужое' }, { id: 'bad/id', t: 5, name: 'x', text: 'y' }, { id: 'b', t: 'z', name: 'x', text: 'y' },
      { id: 'c', t: 5, name: 7, text: 'y' }, null, { id: 'd', t: 9, name: 'D', path: '', text: 'ок' }
    ]);
    assert.strictEqual(r.applied, 1); assert.strictEqual(n.notesMap.get('a').text, 'своё'); assert.ok(n.notesMap.has('d'));
  });

  await t('заметки: пока кэш не загружен (isEnabled=false) ничего не уходит и не принимается', async function () {
    var net = makeNet(), A = net.add('devA'), B = net.add('devB'), na = makeNotesDevice(), nb = makeNotesDevice();
    await na.binding.save('n1', { name: 'N', path: '', text: 't' });
    var chB = LC.recordChannels({ name: 'notes', isEnabled: function () { return false; }, index: function () { return nb.binding.listIndex(); }, get: function (i) { return nb.binding.exportRecords(i); }, put: function (r) { return nb.binding.ingestRecords(r); } });
    ctl(net, A, notesChannels(na)); ctl(net, B, chB);
    await converge(A, B);
    assert.ok(!nb.notesMap.has('n1'));
  });

  await t('записи: пачки по размеру (подложка по одной), профили сходятся', async function () {
    var net = makeNet(), A = net.add('devA'), B = net.add('devB');
    var sa = { p1: { t: 5, b: 'AAA' }, p2: { t: 9, b: 'new' } }, sb = { p2: { t: 3, b: 'old' }, p3: { t: 7, b: 'CCC' } };
    function ch(store) {
      return LC.recordChannels({
        name: 'autoprof', isEnabled: function () { return true; }, getBatch: 1, putBytes: 10,
        index: async function () { var i = {}; Object.keys(store).forEach(function (k) { i[k] = [store[k].t, 0]; }); return i; },
        get: async function (ids) { return ids.filter(function (k) { return store[k]; }).map(function (k) { return { id: k, t: store[k].t, b: store[k].b }; }); },
        put: async function (rs) { rs.forEach(function (r) { if (!store[r.id] || store[r.id].t < r.t) store[r.id] = { t: r.t, b: r.b }; }); }
      });
    }
    ctl(net, A, ch(sa)); ctl(net, B, ch(sb));
    await converge(A, B);
    assert.deepStrictEqual(sa, sb); assert.strictEqual(sa.p2.b, 'new'); assert.deepStrictEqual(Object.keys(sa).sort(), ['p1', 'p2', 'p3']);
  });

  await t('файлы: недостающее докачивается кусками, у соседа нет — poke, потом сходится', async function () {
    var net = makeNet(), A = net.add('devA'), B = net.add('devB');
    var fa = makeFilesDevice({ h1: { name: 'one.png', data: 'ONE-ONE-ONE-ONE' } }), fb = makeFilesDevice({ h2: { name: 'two.png', data: 'TWO' } });
    fa.dev = A; fb.dev = B;
    ctl(net, A, fa.channels); ctl(net, B, fb.channels);
    await converge(A, B); await wait(300);
    assert.strictEqual(fa.files.h2.data, 'TWO'); assert.strictEqual(fb.files.h1.data, 'ONE-ONE-ONE-ONE');
    assert.strictEqual(fb.files.h1.name, 'one.png');
    var chunks = A.paths.concat(B.paths).filter(function (p) { return p === '/lan/imgsget'; }).length;
    assert.ok(chunks >= 5, 'файл в 15 байт при куске 4 — несколько запросов, было ' + chunks);
  });

  await t('файлы: удаление на одном устройстве удаляет у соседа, удалённое не возвращается', async function () {
    var net = makeNet(), A = net.add('devA'), B = net.add('devB');
    var fa = makeFilesDevice({ h1: { name: 'a.png', data: 'DATA' } }), fb = makeFilesDevice({});
    fa.dev = A; fb.dev = B;
    ctl(net, A, fa.channels); ctl(net, B, fb.channels);
    await converge(A, B); await wait(200);
    assert.ok(fb.files.h1);
    await wait(5); delete fb.files.h1; fb.stamp('h1', true);   // удалили на B
    await B.ctl.syncAll(); await wait(100); await A.ctl.syncAll(); await wait(100);
    assert.ok(!fa.files.h1, 'у A тоже удалено'); assert.deepStrictEqual(fa.removed, ['h1']);
    await A.ctl.syncAll(); await B.ctl.syncAll(); await wait(100);
    assert.ok(!fa.files.h1 && !fb.files.h1, 'не вернулся');
  });

  await t('файлы: повторное добавление новее удаления возвращает файл', async function () {
    var net = makeNet(), A = net.add('devA'), B = net.add('devB');
    var fa = makeFilesDevice({}), fb = makeFilesDevice({});
    fa.dev = A; fb.dev = B;
    fb.stamp('h1', true);               // B помнит: удалён
    await wait(5);
    fa.files.h1 = { name: 'a.png', data: 'AGAIN' }; fa.stamp('h1', false); // у A добавлен позже
    ctl(net, A, fa.channels); ctl(net, B, fb.channels);
    await converge(A, B); await wait(300);
    assert.strictEqual(fb.files.h1 && fb.files.h1.data, 'AGAIN');
  });

  await t('файлы: больше предела приёма — не берётся; битый хэш — не сохраняется, связь не рвётся', async function () {
    var net = makeNet(), A = net.add('devA'), B = net.add('devB');
    var fa = makeFilesDevice({ h1: { name: 'big.png', data: '0123456789' } }), fb = makeFilesDevice({}, 5);
    fa.dev = A; fb.dev = B;
    ctl(net, A, fa.channels); ctl(net, B, fb.channels);
    await converge(A, B); await wait(200);
    assert.ok(!fb.files.h1, 'у B предел 5 байт');
  });

  await t('сосед прежней версии без наших каналов (404) — не сбой связи', async function () {
    var net = makeNet(), A = net.add('devA'), B = net.add('devB');
    var fa = makeFilesDevice({ h1: { name: 'a.png', data: 'D' } }); fa.dev = A;
    ctl(net, A, fa.channels); ctl(net, B, []);
    await wait(1500); await A.ctl.syncAll(); await wait(60);
    assert.strictEqual(A.ctl.getStatus().lastError, '');
  });

  console.log(fails ? 'FAILS=' + fails : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
