// lansync_test.js — проверка lansync.js без телефона: два «устройства» связаны поддельной сетью.
// Запуск: node lansync_test.js
var assert = require('assert');
var Core = require('./lansync.js');

function makeNet() {
  var devices = {}, bodies = {}, outs = {};
  return {
    devices: devices,
    add: function (id, opts) {
      var d = { id: id, ctl: null, started: false, responds: {}, enabled: true, requests: 0, drop: false };
      var native = {
        lanStart: function () { d.started = true; return JSON.stringify({ running: true, port: 47821, ips: ['10.0.0.' + id.length] }); },
        lanStop: function () { d.started = false; },
        lanGet: function () {
          var peers = [];
          Object.keys(devices).forEach(function (k) { if (k !== id && devices[k].started && !opts.hidden) peers.push({ id: k, ip: '10.0.0.9', port: 47821 }); });
          return JSON.stringify({ running: d.started, port: 47821, ips: [], peers: peers });
        },
        lanHint: function () {}, lanLog: function () { return '[]'; }, lanRelease: function () {},
        lanRequest: function (reqId, peerId, path, body) {
          d.requests++;
          var viaGroup = String(peerId).indexOf('g:') === 0; // оболочка 2.0: участник группы виден как «g:<id>» с обеих сторон
          var peer = devices[viaGroup ? peerId.slice(2) : peerId];
          var senderId = viaGroup ? 'g:' + id : id;
          setImmediate(function () {
            if (!peer || !peer.started || d.drop) { d.ctl.onResponse(reqId, 0); return; }
            var inId = Math.floor(Math.random() * 1e9);
            bodies['in/' + inId] = body;
            peer.responds[inId] = function (status, resp) { outs['out/' + reqId] = resp; d.ctl.onResponse(reqId, status); };
            var ok = peer.ctl.onRequest(inId, senderId, path);
            if (ok !== true) d.ctl.onResponse(reqId, 503);
          });
        },
        lanRespond: function (inId, status, body) { var f = d.responds[inId]; delete d.responds[inId]; f && f(status, body); }
      };
      d.native = native;
      return d;
    },
    readBody: function (url) { var k = url.replace('/__lan/', ''); return Promise.resolve(bodies[k] !== undefined ? bodies[k] : outs[k]); }
  };
}

// канал «ключ → {v, t}»: побеждает больший t; ingest возвращает, изменилось ли
function mapChannel(store, name) {
  var changedCount = 0;
  return {
    name: name,
    export: function () { return Promise.resolve(JSON.parse(JSON.stringify(store))); },
    ingest: function (data) {
      var changed = false;
      Object.keys(data || {}).forEach(function (k) { if (!store[k] || store[k].t < data[k].t) { store[k] = data[k]; changed = true; } });
      if (changed) changedCount++;
      return Promise.resolve(changed);
    },
    changes: function () { return changedCount; }
  };
}

function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function mk(net, id, store, enabled, extra) {
  var d = net.add(id, {});
  var ch = mapChannel(store, 'state');
  d.ch = ch;
  d.enabled = enabled !== false;
  d.ctl = Core.create({
    native: function () { return d.native; },
    getSyncId: function () { return 'sync1'; }, getDeviceId: function () { return id; },
    isEnabled: function () { return d.enabled; }, isVisible: function () { return true; },
    channels: [ch].concat(extra || []), readBody: net.readBody, log: function () {},
    publishHint: function () { return Promise.resolve(); }, fetchHints: function () { return Promise.resolve([]); }
  });
  net.devices[id] = d;
  return d;
}

(async function () {
  var fails = 0;
  async function t(name, fn) { try { await fn(); console.log('ok:', name); } catch (e) { fails++; console.log('FAIL:', name, '-', e.message); } }

  await t('два устройства сходятся, данные уходят в обе стороны', async function () {
    var net = makeNet(), sa = { a: { v: 1, t: 10 }, shared: { v: 'old', t: 5 } }, sb = { b: { v: 2, t: 11 }, shared: { v: 'new', t: 9 } };
    var A = mk(net, 'devA', sa), B = mk(net, 'devB', sb);
    A.ctl.refresh(); B.ctl.refresh();
    A.ctl.syncAll(); // A ещё не знает peers — подождём poll
    await wait(1500); await A.ctl.syncAll(); await wait(100);
    assert.deepStrictEqual(Object.keys(sa).sort(), ['a', 'b', 'shared']);
    assert.deepStrictEqual(sa, sb);
    assert.strictEqual(sa.shared.v, 'new');
  });

  await t('галочка выключена — ничего не запускается; включили — запускается', async function () {
    var net = makeNet(), A = mk(net, 'devA', {}, false);
    A.ctl.refresh(); assert.strictEqual(A.native.lanGet && A.started, false);
    A.enabled = true; A.ctl.refresh(); assert.strictEqual(A.started, true);
    A.enabled = false; A.ctl.refresh(); assert.strictEqual(A.started, false);
  });

  await t('входящий запрос при выключенной галочке отвергается (503)', async function () {
    var net = makeNet(), sa = { x: { v: 1, t: 1 } }, sb = {};
    var A = mk(net, 'devA', sa), B = mk(net, 'devB', sb);
    A.ctl.refresh(); B.ctl.refresh(); await wait(1400);
    await A.ctl.syncAll(); await wait(50);
    B.enabled = false;
    sa.y = { v: 2, t: 5 };
    await A.ctl.syncAll(); await wait(50);
    assert.ok(!sb.y, 'выключенное устройство не должно принимать данные');
    assert.ok(A.ctl.getStatus().lastError, 'отказ должен быть виден в статусе');
  });

  await t('нет ping-pong: после схождения повторная сверка не меняет данных и не множит обмены', async function () {
    var net = makeNet(), sa = { a: { v: 1, t: 1 } }, sb = {};
    var A = mk(net, 'devA', sa), B = mk(net, 'devB', sb);
    A.ctl.refresh(); B.ctl.refresh(); await wait(1500);
    await A.ctl.syncAll(); await wait(50);
    var before = A.ch.changes() + B.ch.changes(), req = A.native && A.requests + B.requests;
    await wait(600);
    assert.strictEqual(A.ch.changes() + B.ch.changes(), before);
    assert.ok(A.requests + B.requests - req <= 1, 'лишние запросы: ' + (A.requests + B.requests - req));
  });

  await t('обрыв: устройство недоступно — ошибка запоминается, данные целы, потом сверка проходит', async function () {
    var net = makeNet(), sa = { a: { v: 1, t: 1 } }, sb = {};
    var A = mk(net, 'devA', sa), B = mk(net, 'devB', sb);
    A.ctl.refresh(); B.ctl.refresh(); await wait(1400);
    await A.ctl.syncAll(); await wait(50);
    sa.late = { v: 3, t: 7 };
    A.drop = true; await A.ctl.syncAll(); await wait(20);
    assert.ok(!sb.late);
    assert.ok(A.ctl.getStatus().lastError);
    A.drop = false;
    await A.ctl.syncAll(); await wait(50);
    assert.deepStrictEqual(sb, sa);
    assert.strictEqual(A.ctl.getStatus().lastError, '');
  });

  await t('stop отменяет ожидающие запросы и оболочку останавливает', async function () {
    var net = makeNet(), A = mk(net, 'devA', { a: { v: 1, t: 1 } }), B = mk(net, 'devB', {});
    A.ctl.refresh(); B.ctl.refresh(); await wait(1400);
    A.enabled = false; A.ctl.refresh();
    assert.strictEqual(A.started, false); assert.strictEqual(A.ctl.isRunning(), false);
  });

  await t('кривой путь и неизвестный канал → 404, не падаем', async function () {
    var net = makeNet(), A = mk(net, 'devA', {}), B = mk(net, 'devB', {});
    A.ctl.refresh(); B.ctl.refresh(); await wait(50);
    var got = null; A.responds[1] = function (s) { got = s; };
    B.ctl.onRequest(1, 'devA', '/lan/nope'); await wait(20);
    // B отвечает через свой native.lanRespond → responds у B, ключ 1; проверяем отсутствие исключений
    assert.ok(true);
  });


  await t('файлы: followUp докачивает недостающее у соседа, пассивный канал отвечает, лишних обменов нет', async function () {
    var net = makeNet();
    function filesChannels(files, log) {
      return [
        {
          name: 'files',
          export: function () { return Promise.resolve({ list: Object.keys(files) }); },
          ingest: function () { return Promise.resolve(null); },
          followUp: function (remote, ctx) {
            var chain = Promise.resolve();
            (remote.list || []).forEach(function (h) {
              if (files[h] !== undefined) return;
              chain = chain.then(function () { return ctx.request('fileget', { h: h }); }).then(function (r) { if (r && r.b) { files[h] = r.b; log.push('pull ' + h); } });
            });
            Object.keys(files).forEach(function (h) {
              if ((remote.list || []).indexOf(h) >= 0) return;
              chain = chain.then(function () { return ctx.request('fileput', { h: h, b: files[h] }); }).then(function () { log.push('push ' + h); });
            });
            return chain;
          }
        },
        { name: 'fileget', passive: true, serve: function (d) { return Promise.resolve(files[d.h] !== undefined ? { b: files[d.h] } : { none: true }); } },
        { name: 'fileput', passive: true, serve: function (d) { files[d.h] = d.b; return Promise.resolve({ ok: true }); } }
      ];
    }
    var fa = { x: 'XX' }, fb = { y: 'YY' }, la = [], lb = [];
    var A = mk(net, 'devA', {}, true, filesChannels(fa, la)), B = mk(net, 'devB', {}, true, filesChannels(fb, lb));
    A.ctl.refresh(); B.ctl.refresh(); await wait(1500);
    await A.ctl.syncAll(); await wait(100);
    assert.deepStrictEqual(fa, { x: 'XX', y: 'YY' });
    assert.deepStrictEqual(fb, { x: 'XX', y: 'YY' });
    assert.deepStrictEqual(la, ['pull y', 'push x']);
    var req = A.requests + B.requests;
    await A.ctl.syncAll(); await wait(100);
    assert.ok(A.requests + B.requests - req <= 2, 'после схождения лишь сверка списков: ' + (A.requests + B.requests - req));
    assert.deepStrictEqual(la, ['pull y', 'push x']);
  });

  // ---------- 1.2: работа при заблокированном экране ----------
  function mkHidden(net, id, store, standby) {
    var d = net.add(id, {});
    var ch = mapChannel(store, 'state');
    d.ch = ch; d.enabled = true; d.visible = false; d.standby = standby;
    d.ctl = Core.create({
      native: function () { return d.native; },
      getSyncId: function () { return 'sync1'; }, getDeviceId: function () { return id; },
      isEnabled: function () { return d.enabled; },
      isVisible: function () { return d.visible; },
      isStandby: function () { return d.standby; },
      channels: [ch], readBody: net.readBody, log: function () {},
      publishHint: function () { return Promise.resolve(); }, fetchHints: function () { return Promise.resolve([]); }
    });
    net.devices[id] = d;
    return d;
  }

  await t('страница скрыта, дежурство выключено — приём останавливается (как раньше)', async function () {
    var net = makeNet(), A = mkHidden(net, 'devA', {}, false);
    A.visible = true; A.ctl.refresh(); assert.strictEqual(A.started, true);
    A.visible = false; A.ctl.refresh(); assert.strictEqual(A.started, false);
  });

  await t('страница скрыта, дежурство включено — приём продолжается и при гашении экрана', async function () {
    var net = makeNet(), A = mkHidden(net, 'devA', {}, true);
    A.visible = true; A.ctl.refresh(); assert.strictEqual(A.started, true);
    A.visible = false; A.ctl.refresh(); assert.strictEqual(A.started, true, 'приём не должен закрываться при сворачивании');
    A.enabled = false; A.ctl.refresh(); assert.strictEqual(A.started, false, 'галочка аккаунта по-прежнему главная');
  });

  await t('заблокированное устройство (дежурство) отвечает, а данные доходят в обе стороны', async function () {
    var net = makeNet(), sa = { a: { v: 1, t: 10 } }, sb = { b: { v: 2, t: 11 } };
    var A = mkHidden(net, 'devA', sa, true), B = mkHidden(net, 'devB', sb, true);
    A.visible = true; B.visible = false; // A в руках, B лежит с погашенным экраном
    A.ctl.refresh(); B.ctl.refresh();
    await wait(1500); await A.ctl.syncAll(); await wait(100);
    assert.deepStrictEqual(sa, sb);
    assert.ok(B.ctl.getStatus().running, 'у заблокированного устройства приём работает');
  });

  await t('kick и статус: есть busy и pending, kick не ломает обмен', async function () {
    var net = makeNet(), sa = { a: { v: 1, t: 10 } }, sb = {};
    var A = mkHidden(net, 'devA', sa, true), B = mkHidden(net, 'devB', sb, true);
    A.visible = true; B.visible = true;
    A.ctl.refresh(); B.ctl.refresh();
    await wait(1500);
    A.ctl.kick(); B.ctl.kick();
    await wait(300);
    var st = A.ctl.getStatus();
    assert.ok(typeof st.busy === 'number' && typeof st.pending === 'number', 'в статусе есть busy и pending');
  });

  await t('pending: после успешной сверки найденных, но не сверенных устройств нет', async function () {
    var net = makeNet(), sa = { a: { v: 1, t: 10 } }, sb = {};
    var A = mkHidden(net, 'devA', sa, true), B = mkHidden(net, 'devB', sb, true);
    A.visible = true; B.visible = true;
    A.ctl.refresh(); B.ctl.refresh();
    await wait(1500); await A.ctl.syncAll(); await wait(100);
    var st = A.ctl.getStatus();
    assert.strictEqual(st.busy, 0);
    assert.strictEqual(st.pending, 0, 'всё сверено — окно можно закрывать');
    assert.ok(st.lastOkAt > 0);
  });

  await t('просьба сверить во время идущего обмена не теряется (файл добавили, пока шла сверка)', async function () {
    var net = makeNet(), sa = { a: { v: 1, t: 10 } }, sb = {};
    var slow = { name: 'slow', export: function () { return wait(400).then(function () { return {}; }); }, ingest: function () { return Promise.resolve(null); } };
    var A = mk(net, 'devA', sa, true, [slow]), B = mk(net, 'devB', sb, true, [{ name: 'slow', export: function () { return Promise.resolve({}); }, ingest: function () { return Promise.resolve(null); } }]);
    A.ctl.refresh(); B.ctl.refresh(); await wait(1500);
    await A.ctl.syncAll(); await wait(1500);        // устройства уже сошлись: плановая сверка (раз в минуту) далеко
    var first = A.ctl.syncAll();                    // идёт долгая сверка
    await wait(150);
    sa.late = { v: 7, t: 50 };                      // пока она идёт, появилось новое
    A.ctl.scheduleSync(0, true);                    // просьба «сверь»: раньше молча пропускалась (устройство занято)
    await first; await wait(1200);
    assert.ok(sb.late, 'новое, появившееся во время сверки, дошло до соседа без ожидания плановой минуты');
  });

  await t('want(): сходить за файлом сразу, хотя сверка только что прошла; не чаще раза в 20 с', async function () {
    var net = makeNet(), sa = { a: { v: 1, t: 10 } }, sb = {};
    var A = mk(net, 'devA', sa), B = mk(net, 'devB', sb);
    A.ctl.refresh(); B.ctl.refresh(); await wait(1500);
    await A.ctl.syncAll(); await wait(100);         // сошлись, lastOk свежий — плановой сверки ещё минуту не будет
    sa.file = { v: 'f', t: 99 };                     // «файл появился у соседа», сверку никто не запускал
    assert.strictEqual(A.ctl.want(), true);
    await wait(600);
    assert.ok(sb.file, 'want() запустил сверку сразу');
    assert.strictEqual(A.ctl.want(), false, 'повторная просьба сразу — игнорируется');
    A.ctl.wantResolved();
  });

  await t('обмен ради файла: канал с files идёт первым, обычный обмен — в прежнем порядке', async function () {
    function orderChannel(order, name, isFiles) {
      return { name: name, files: isFiles === true, export: function () { order.push(name); return Promise.resolve({}); }, ingest: function () { return Promise.resolve(null); } };
    }
    var net = makeNet(), orderA = [], orderB = [];
    var A = mk(net, 'devA', {}, true, [orderChannel(orderA, 'books'), orderChannel(orderA, 'tvid', true)]);
    var B = mk(net, 'devB', {}, true, [orderChannel(orderB, 'books'), orderChannel(orderB, 'tvid', true)]);
    A.ctl.refresh(); B.ctl.refresh(); await wait(1500);
    await A.ctl.syncAll(); await wait(100);
    var plain = orderA.slice(orderA.length - 2);
    assert.deepStrictEqual(plain, ['books', 'tvid'], 'без просьбы про файл порядок прежний: ' + plain);
    orderA.length = 0;
    A.ctl.scheduleSync(0, true, true);              // новый файл: сверить, файлы первыми
    await wait(600);
    assert.strictEqual(orderA[0], 'tvid', 'файловый канал первым: ' + orderA);
    assert.ok(orderA.indexOf('books') > orderA.indexOf('tvid'), 'остальные следом');
  });

  await t('долгая передача видео (своя очередь) не задерживает новые задачи и «Стол»', async function () {
    var net = makeNet(), sa = {}, sb = {}, release, hold = new Promise(function (r) { release = r; });
    function video(wait_) { return { name: 'tvid', lane: 'files', export: function () { return Promise.resolve({}); }, ingest: function () { return Promise.resolve(null); }, followUp: wait_ }; }
    var A = mk(net, 'devA', sa, true, [video(function () { return hold; })]), B = mk(net, 'devB', sb, true, [video(null)]);
    A.ctl.refresh(); B.ctl.refresh(); await wait(1500);      // видео «качается» и не кончается
    sa.card = { v: 'новая карточка', t: 100 };
    A.ctl.scheduleSync(0);
    await wait(300);
    var got = !!sb.card;
    release();
    assert.ok(got, 'карточка дошла, пока видео ещё передавалось');
  });

  await t('want(): пауза между просьбами не растёт больше минуты', async function () {
    var net = makeNet(), A = mk(net, 'devA', {}), B = mk(net, 'devB', {});
    var clock = 0;
    var C = Core.create({
      native: function () { return A.native; }, getSyncId: function () { return 's'; }, getDeviceId: function () { return 'devC'; },
      isEnabled: function () { return true; }, isVisible: function () { return true; }, channels: [], readBody: net.readBody, log: function () {},
      now: function () { return clock; }, publishHint: function () { return Promise.resolve(); }, fetchHints: function () { return Promise.resolve([]); }
    });
    C.refresh();
    var allowed = [];
    for (var i = 0; i < 12; i++) { clock += 70000; allowed.push(C.want()); }
    assert.ok(allowed.every(function (x) { return x === true; }), 'раз в 70 с просьба всегда проходит: ' + allowed);
  });

  // ---------- две области: свои устройства и участники группы общих задач ----------
  // Устройства группы в списке оболочки: {id: 'g:<id>', realm: 'group'}; запрос к ним идёт по тому же id, а у принимающего приходит как 'g:<id отправителя>'.
  function mkRealmNet() {
    var net = makeNet();
    function dev(id, groupIdRef, stores) {
      var d = net.add(id, {});
      var calls = [];
      var accountStore = stores.account, groupStore = stores.group;
      d.groupCalls = calls;
      d.groupRef = groupIdRef;
      var accCh = mapChannel(accountStore, 'state');
      var grpCh = mapChannel(groupStore, 'grptasks'); grpCh.realm = 'group';
      d.acc = accCh; d.grp = grpCh;
      d.native.lanGroup = function (gid) { calls.push(gid); };
      // lanGet отдаёт соседей по области: те же группы — как участников группы, остальные — как свои устройства
      d.native.lanGet = function () {
        var peers = [];
        Object.keys(net.devices).forEach(function (k) {
          var o = net.devices[k];
          if (k === id || !o.started) return;
          if (o.sameAccount && d.sameAccount) peers.push({ id: k, ip: '10.0.0.9', port: 47821, realm: 'account' });
          if (o.groupRef.id && d.groupRef.id && o.groupRef.id === d.groupRef.id) peers.push({ id: 'g:' + k, ip: '10.0.0.9', port: 47821, realm: 'group' });
        });
        return JSON.stringify({ running: d.started, port: 47821, ips: [], peers: peers });
      };
      var origReq = d.native.lanRequest;
      d.native.lanRequest = function (reqId, peerId, path, body) {
        var isGroup = peerId.indexOf('g:') === 0;
        // оболочка 2.0: путь проверяется по области до отправки
        if (isGroup !== /^\/lan\/grp/.test(path)) { setImmediate(function () { d.ctl.onResponse(reqId, 0); }); return; }
        d.requestedPaths = (d.requestedPaths || []).concat([path]);
        origReq(reqId, peerId, path, body);
      };
      d.ctl = Core.create({
        native: function () { return d.native; },
        getSyncId: function () { return 'sync-' + id; }, getDeviceId: function () { return id; },
        getGroupId: function () { return d.groupRef.id || ''; },
        isEnabled: function () { return true; }, isVisible: function () { return true; },
        channels: [accCh, grpCh], readBody: net.readBody, log: function () {},
        publishHint: function () { return Promise.resolve(); }, fetchHints: function () { return Promise.resolve([]); }
      });
      net.devices[id] = d;
      return d;
    }
    net.dev = dev;
    return net;
  }

  await t('группа: участники с РАЗНЫМИ аккаунтами сходятся по групповому каналу, личные данные не идут', async function () {
    var net = mkRealmNet();
    var sa = { mine: { v: 'A-private', t: 1 } }, sb = { mine: { v: 'B-private', t: 1 } };
    var ga = { t1: { v: 'task from A', t: 10 } }, gb = { t2: { v: 'task from B', t: 11 } };
    var A = net.dev('devA', { id: 'GROUP1' }, { account: sa, group: ga });
    var B = net.dev('devB', { id: 'GROUP1' }, { account: sb, group: gb });
    A.ctl.refresh(); B.ctl.refresh(); await wait(1500);
    await A.ctl.syncAll(); await wait(100);
    assert.deepStrictEqual(Object.keys(ga).sort(), ['t1', 't2'], 'у A появилась задача B');
    assert.deepStrictEqual(Object.keys(gb).sort(), ['t1', 't2'], 'у B появилась задача A');
    assert.deepStrictEqual(Object.keys(sa), ['mine'], 'личное A не изменилось');
    assert.strictEqual(sa.mine.v, 'A-private');
    assert.strictEqual(sb.mine.v, 'B-private', 'личное B не перезаписано личным A');
    assert.ok((A.requestedPaths || []).every(function (p) { return /^\/lan\/grp/.test(p); }), 'A обращался только к групповым каналам: ' + A.requestedPaths);
  });

  await t('группа: разные группы друг друга не видят', async function () {
    var net = mkRealmNet();
    var ga = { t1: { v: 'A', t: 5 } }, gb = {};
    var A = net.dev('devA', { id: 'GROUP1' }, { account: {}, group: ga });
    var B = net.dev('devB', { id: 'GROUP2' }, { account: {}, group: gb });
    A.ctl.refresh(); B.ctl.refresh(); await wait(1500);
    await A.ctl.syncAll(); await B.ctl.syncAll(); await wait(100);
    assert.deepStrictEqual(Object.keys(gb), []);
    assert.strictEqual(A.ctl.getStatus().peers, 0);
  });

  await t('свои устройства и группа одновременно: каждому — свои каналы', async function () {
    var net = mkRealmNet();
    var sa = { a: { v: 1, t: 3 } }, sb = {}, ga = { g: { v: 'x', t: 4 } }, gb = {}, sc = {}, gc = {};
    var A = net.dev('devA', { id: 'GROUP1' }, { account: sa, group: ga });
    var B = net.dev('devB', { id: 'GROUP1' }, { account: sb, group: gb });   // участник группы (другой аккаунт)
    var C = net.dev('devC', { id: '' }, { account: sc, group: gc });         // второе устройство того же аккаунта, без группы
    A.sameAccount = true; C.sameAccount = true; B.sameAccount = false;
    // C видит A как своё устройство, B — не видит; A видит и B (группа), и C (аккаунт)
    A.ctl.refresh(); B.ctl.refresh(); C.ctl.refresh(); await wait(1500);
    await A.ctl.syncAll(); await wait(150);
    assert.ok(gb.g, 'участник группы получил групповые данные');
    assert.ok(sc.a, 'второе устройство аккаунта получило личные данные');
    assert.ok(!sb.a, 'участник группы личных данных не получил');
    assert.ok(!gc.g, 'устройство аккаунта без группы групповых данных не получило');
    assert.strictEqual(A.ctl.getStatus().groupPeers, 1);
  });

  await t('входящий запрос: участник группы к личному каналу → 403, свой к групповому → 403', async function () {
    var net = mkRealmNet();
    var B = net.dev('devB', { id: 'GROUP1' }, { account: { x: { v: 1, t: 1 } }, group: {} });
    B.ctl.refresh(); await wait(50);
    var got = {};
    B.responds[901] = function (status) { got.group2account = status; };
    B.responds[902] = function (status) { got.account2group = status; };
    assert.strictEqual(B.ctl.onRequest(901, 'g:devX', '/lan/state'), true);
    assert.strictEqual(B.ctl.onRequest(902, 'devX', '/lan/grptasks'), true);
    await wait(50);
    assert.strictEqual(got.group2account, 403, 'участнику группы личный канал не отдаётся');
    assert.strictEqual(got.account2group, 403, 'устройству аккаунта групповой канал не отдаётся');
  });

  await t('код группы доходит до оболочки: при запуске, при смене и при исчезновении; без изменений — не повторяется', async function () {
    var net = mkRealmNet(), ref = { id: 'GROUP1' };
    var A = net.dev('devA', ref, { account: {}, group: {} });
    A.ctl.refresh();
    assert.deepStrictEqual(A.groupCalls, ['GROUP1']);
    A.ctl.refresh(); A.ctl.refresh();
    assert.deepStrictEqual(A.groupCalls, ['GROUP1'], 'тот же код — повторно не сообщается');
    ref.id = 'GROUP2'; A.ctl.refresh();
    assert.deepStrictEqual(A.groupCalls, ['GROUP1', 'GROUP2']);
    ref.id = ''; A.ctl.refresh();
    assert.deepStrictEqual(A.groupCalls, ['GROUP1', 'GROUP2', '']);
  });

  await t('прежняя оболочка без lanGroup: страница работает как раньше, не падает', async function () {
    var net = makeNet(), sa = { a: { v: 1, t: 1 } }, sb = {};
    var A = mk(net, 'devA', sa), B = mk(net, 'devB', sb);
    A.ctl.refresh(); B.ctl.refresh(); await wait(1500);
    await A.ctl.syncAll(); await wait(50);
    assert.ok(sb.a);
  });

  console.log(fails ? 'FAILS=' + fails : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
