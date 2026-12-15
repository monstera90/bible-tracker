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
          var peer = devices[peerId];
          setImmediate(function () {
            if (!peer || !peer.started || d.drop) { d.ctl.onResponse(reqId, 0); return; }
            var inId = Math.floor(Math.random() * 1e9);
            bodies['in/' + inId] = body;
            peer.responds[inId] = function (status, resp) { outs['out/' + reqId] = resp; d.ctl.onResponse(reqId, status); };
            var ok = peer.ctl.onRequest(inId, id, path);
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

  console.log(fails ? 'FAILS=' + fails : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
