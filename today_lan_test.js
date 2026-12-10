// today_lan_test.js — проверка обмена фото и голосовыми записями экрана «Сегодня» по Wi-Fi (today.js 22.0) без телефона:
// today.js загружается дважды — как два устройства, каждое со своими localStorage и IndexedDB (поддельными); записи ходят настоящими каналами lanchannels.js.
// Запуск: node today_lan_test.js
// Версия: 1.0 (10.12)
var assert = require('assert');
var fs = require('fs');
var vm = require('vm');
var LC = require('./lanchannels.js');

function fakeIndexedDB() {
  var stores = {};
  function req(fn) {
    var r = { result: undefined, error: null };
    setImmediate(function () { try { r.result = fn(); } catch (e) { r.error = e; if (r.onerror) r.onerror(); return; } if (r.onsuccess) r.onsuccess(); });
    return r;
  }
  return {
    open: function (name) {
      var r = { result: null };
      setImmediate(function () {
        var fresh = !stores[name];
        stores[name] = stores[name] || { rows: {} };
        var db = {
          transaction: function () {
            var tx = {};
            tx.objectStore = function () {
              var rows = stores[name].rows;
              return {
                put: function (v) { rows[v.id] = v; setImmediate(function () { if (tx.oncomplete) tx.oncomplete(); }); },
                delete: function (k) { delete rows[k]; setImmediate(function () { if (tx.oncomplete) tx.oncomplete(); }); },
                get: function (k) { return req(function () { return rows[k]; }); },
                openKeyCursor: function () {
                  var keys = Object.keys(rows), i = 0, q = { result: null };
                  function step() { q.result = i < keys.length ? { key: keys[i], continue: function () { i++; setImmediate(function () { step(); fire(); }); } } : null; }
                  function fire() { if (q.onsuccess) q.onsuccess(); }
                  setImmediate(function () { step(); fire(); });
                  return q;
                }
              };
            };
            return tx;
          },
          createObjectStore: function () {}
        };
        r.result = db;
        if (fresh && r.onupgradeneeded) r.onupgradeneeded();
        if (r.onsuccess) r.onsuccess();
      });
      return r;
    }
  };
}

// «устройство»: свой today.js со своими хранилищами
function makeDevice(label) {
  var ls = {};
  var win = {
    addEventListener: function () {},
    matchMedia: function () { return { matches: false }; },
    getComputedStyle: function () { return { getPropertyValue: function () { return ''; } }; },
    MediaRecorder: null
  };
  var doc = { head: { appendChild: function () {} }, getElementById: function () { return null; }, addEventListener: function () {}, documentElement: {}, body: {} };
  var sandbox = {
    window: win, document: doc, navigator: {}, console: console, setTimeout: setTimeout, clearTimeout: clearTimeout, setInterval: setInterval, clearInterval: clearInterval,
    localStorage: { getItem: function (k) { return Object.prototype.hasOwnProperty.call(ls, k) ? ls[k] : null; }, setItem: function (k, v) { ls[k] = String(v); }, removeItem: function (k) { delete ls[k]; } },
    indexedDB: fakeIndexedDB(), Date: Date, JSON: JSON, Math: Math, Promise: Promise, Uint8Array: Uint8Array, ArrayBuffer: ArrayBuffer, URL: { revokeObjectURL: function () {} }, Blob: function () {}
  };
  sandbox.self = sandbox.window;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(__dirname + '/today.js', 'utf8'), sandbox, { filename: 'today.js' });
  var T = win.TodayTab;
  assert(T && T.lanIndex && T.lanGet && T.lanPut && T.voiceAdapter && T.lanInit, 'экспорт TodayTab для обмена по Wi-Fi');
  var d = { label: label, T: T, ls: ls, win: win, fileStamps: [], changed: 0 };
  T.lanInit({ fileStamp: function (id, dead) { d.fileStamps.push([id, dead ? 1 : 0]); }, changed: function () { d.changed++; } });
  d.photos = function () { return JSON.parse(ls['todayPhotos_v1'] || '[]'); };
  d.voices = function () { return JSON.parse(ls['todayVoices_v1'] || '[]'); };
  d.setPhotos = function (a) { ls['todayPhotos_v1'] = JSON.stringify(a); };
  d.setVoices = function (a) { ls['todayVoices_v1'] = JSON.stringify(a); };
  return d;
}

// обмен записями так, как это делает инициатор в lansync.js: сначала список соседа, потом `get`/`put`
function exchange(a, b) {
  function chans(d) {
    return LC.recordChannels({
      name: 'todaymedia',
      isEnabled: function () { return true; },
      index: function () { return Promise.resolve(d.T.lanIndex()); },
      get: function (ids) { return Promise.resolve(d.T.lanGet(ids)); },
      put: function (recs) { return Promise.resolve(d.T.lanPut(recs)); },
      getBatch: 100
    });
  }
  var ca = chans(a), cb = chans(b);
  var byB = {}; cb.forEach(function (c) { byB[c.name] = c; });
  var ctx = {
    request: function (name, data) {
      var c = byB[name];
      return Promise.resolve(c.serve(JSON.parse(JSON.stringify(data))));
    }
  };
  return byB['todaymedia'].export().then(function (remote) { return ca[0].followUp(JSON.parse(JSON.stringify(remote)), ctx); });
}

function run() {
  var A = makeDevice('A'), B = makeDevice('B');
  var now = Date.now();
  var steps = Promise.resolve();
  function step(f) { steps = steps.then(f); }

  // 1. фото и голосовая на A (в том числе «старые», сделанные до этого выпуска — без меток)
  step(function () {
    A.setPhotos([{ id: 'pold1', at: now - 5000, img: 'IMG_0001.jpg' }]);
    A.setVoices([{ id: 'vold1', at: now - 4000, dur: 3.2, mime: 'audio/webm;codecs=opus' }]);
    return exchange(A, B).then(function () {
      assert.deepStrictEqual(B.photos(), [{ id: 'pold1', at: now - 5000, img: 'IMG_0001.jpg' }], 'старое фото дошло до B');
      assert.deepStrictEqual(B.voices(), [{ id: 'vold1', at: now - 4000, dur: 3.2, mime: 'audio/webm;codecs=opus' }], 'старая голосовая дошла до B');
    });
  });

  // 2. повтор обмена ничего не меняет (и не плодит дубликатов)
  step(function () {
    return exchange(A, B).then(function () { return exchange(B, A); }).then(function () {
      assert.strictEqual(A.photos().length, 1);
      assert.strictEqual(B.photos().length, 1);
      assert.strictEqual(B.voices().length, 1);
    });
  });

  // 3. новое фото на B (метка ставится при добавлении) доходит до A в обратную сторону
  step(function () {
    var list = B.photos(); list.push({ id: 'pnew2', at: now, img: 'today-abc.jpg' }); B.setPhotos(list);
    B.T.lanPut([]); // ничего
    // как addPhoto: запись + метка (lanTouch зовётся самим today.js; здесь — через принятие собственной записи с меткой)
    var st = JSON.parse(B.ls['todayMediaLan_v1'] || '{}'); st['p:pnew2'] = { t: Date.now(), d: 0 }; B.ls['todayMediaLan_v1'] = JSON.stringify(st);
    return exchange(A, B).then(function () {
      assert.deepStrictEqual(A.photos().map(function (x) { return x.id; }).sort(), ['pnew2', 'pold1'], 'новое фото дошло до A');
    });
  });

  // 4. удаление на A доходит до B, а третье устройство C не возвращает удалённое
  step(function () {
    var C = makeDevice('C');
    return exchange(A, C).then(function () {
      assert.strictEqual(C.photos().length, 2);
      // удаляем pold1 на A: убираем запись и ставим «надгробие» (как photoRemove)
      A.setPhotos(A.photos().filter(function (x) { return x.id !== 'pold1'; }));
      var st = JSON.parse(A.ls['todayMediaLan_v1'] || '{}'); st['p:pold1'] = { t: Date.now() + 10, d: 1 }; A.ls['todayMediaLan_v1'] = JSON.stringify(st);
      return exchange(A, B);
    }).then(function () {
      assert.deepStrictEqual(B.photos().map(function (x) { return x.id; }), ['pnew2'], 'удаление дошло до B');
      return exchange(C, B); // C ещё с фото: надгробие B должно победить
    }).then(function () {
      assert.deepStrictEqual(C.photos().map(function (x) { return x.id; }), ['pnew2'], 'удалённое не вернулось с третьего устройства');
      assert.deepStrictEqual(B.photos().map(function (x) { return x.id; }), ['pnew2'], 'и не воскресло на B');
    });
  });

  // 5. удаление голосовой: запись уходит, а звук получает метку удаления для файлового канала
  step(function () {
    var st = JSON.parse(A.ls['todayMediaLan_v1'] || '{}'); st['v:vold1'] = { t: Date.now() + 20, d: 1 }; A.ls['todayMediaLan_v1'] = JSON.stringify(st);
    A.setVoices([]);
    return exchange(A, B).then(function () {
      assert.deepStrictEqual(B.voices(), [], 'удаление голосовой дошло до B');
      assert.strictEqual(JSON.stringify(B.fileStamps.filter(function (x) { return x[0] === 'vold1'; })), JSON.stringify([['vold1', 1]]), 'файл звука на B помечен удалённым');
    });
  });

  // 6. чужие и испорченные записи отвергаются
  step(function () {
    var r = B.T.lanPut([
      { id: 'p:../../x', t: Date.now() + 1000, d: 0, at: now, img: 'a.jpg' },
      { id: 'p:okid1', t: Date.now() + 1000, d: 0, at: now, img: '../evil.jpg' },
      { id: 'p:okid2', t: Date.now() + 1000, d: 0, at: now, img: '.hidden' },
      { id: 'v:okid3', t: 'x', d: 0, at: now },
      { id: 'q:what', t: Date.now() + 1000, d: 0, at: now },
      { id: 'v:okid4', t: Date.now() + 1000, d: 0, at: now, dur: 5, mime: 'text/html' }
    ]);
    assert.strictEqual(r.applied, 1, 'принята только корректная запись');
    var v = B.voices().filter(function (x) { return x.id === 'okid4'; })[0];
    assert(v && v.mime === 'audio/webm', 'неизвестный тип звука заменён на audio/webm');
    assert.strictEqual(B.photos().filter(function (x) { return /okid|x$/.test(x.id); }).length, 0, 'фото с плохим именем файла не принято');
  });

  // 7. адаптер звука: список, чтение и приём файла
  step(function () {
    B.setVoices([{ id: 'vabc12', at: now, dur: 1, mime: 'audio/mp4' }]);
    var ad = B.T.voiceAdapter;
    return ad.getLocalManifest().then(function (m) {
      assert.strictEqual(JSON.stringify(m), '{}', 'звука на устройстве ещё нет — в списке пусто (запись без звука не предлагается соседям)');
      return ad.saveIncoming('vabc12', 'vabc12.mp4', new Uint8Array([1, 2, 3, 4]));
    }).then(function () { return ad.getLocalManifest(); }).then(function (m) {
      assert.strictEqual(JSON.stringify(m), JSON.stringify({ vabc12: 'vabc12.mp4' }), 'принятый звук виден в списке под именем с расширением по типу');
      return ad.readLocalBytes('vabc12');
    }).then(function (buf) {
      assert.strictEqual(buf.byteLength, 4);
      return ad.removeLocal('vabc12');
    }).then(function () { return ad.getLocalManifest(); }).then(function (m) {
      assert.strictEqual(JSON.stringify(m), '{}', 'после удаления файла в списке пусто');
      return ad.saveIncoming('../bad', 'x.webm', new Uint8Array([1])).then(function () { assert.fail('плохой id должен отвергаться'); }, function () {});
    });
  });

  return steps;
}

run().then(function () { console.log('today_lan_test: всё в порядке'); }, function (e) { console.error(e && e.stack || e); process.exit(1); });
