// lanchannels.js
// Версия: 2.2 (22.12) — `nativeFetch(ctx, хэш, имя, предел)` → Promise<bool>: прямой приём оболочкой (false — качать по-старому); `lane` — своя очередь канала. Откат: lanchannels.js 2.1.
// Версия: 2.1 (21.12) — потоковый приём продолжается после обрыва связи с того же места. Нужен my.js 201.5. Откат: lanchannels.js 2.0.
// Версия: 2.0 (21.12) — у файлового канала есть `lacks(список соседа)`: какие файлы соседа отсутствуют здесь. Нужен, чтобы устройство, к которому
// ПРИШЛИ с обменом, само сходило за файлами (lansync.js 3.0). Откат: lanchannels.js 1.2.
// Версия: 1.2 (11.12) — `onChanged(имена)`: после приёма файлов вызывающему передаётся список имён принятых файлов (по ним картинка в задаче заменяет заглушку-скрепку). Остальное — как в 1.1. Откат: lanchannels.js 1.1.
// Версия: 1.1 (08.12) — файловые каналы умеют потоковую передачу: если у адаптера есть readLocalSlice / beginIncoming (а у вызывающего pullStream),
// большой файл (видео, архив) отдаётся и принимается кусками, без загрузки целиком в память (файлы задач, taskfiles.js). Остальное — как в 1.0.
// Версия: 1.0 (08.12)
//
// Каналы обмена по Wi-Fi для lansync.js: записи с метками времени (заметки, подложка S-89, профили автоматизаций) и файлы с метками
// добавления/удаления (картинки заметок и «Стола»). Ничего не знает ни про state, ни про хранилища: всё нужное передаёт my.js.
// Проверяется отдельно: lanchannels_test.js.
//
// Общий принцип (оба вида каналов): обмен идёт по лёгкому списку, а не целиком. Инициатор шлёт свой список, получает список соседа и
// сам решает, что взять и что отдать: берёт запросом `<имя>get`, отдаёт запросом `<имя>put`. Побеждает большая метка времени;
// при равенстве остаётся своё. Повторы безопасны.

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LanChannels = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function errText(e) { return e && e.message ? e.message : String(e); }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function seq(list, fn) {
    var chain = Promise.resolve();
    list.forEach(function (x) { chain = chain.then(function () { return fn(x); }); });
    return chain;
  }

  // Метки — миллисекунды: «| 0» обрезал бы их до 32 бит (отрицательные и перемешанные по порядку)
  function ms(x) { return Number(x) || 0; }

  // ======================= записи с метками времени =======================
  // o: name — имя канала (латиница/цифры); isEnabled() — можно ли обмениваться; index() → {id: [t, удалено 0|1]};
  //    get(ids) → [запись {id, t, ...}]; put(записи) → Promise (запись применяет только если её метка больше своей);
  //    weigh(запись) → условный размер (по умолчанию длина JSON); getBatch — сколько id за один запрос; putBytes — размер пачки при отдаче.
  function recordChannels(o) {
    var log = typeof o.log === 'function' ? o.log : function () {};
    var getBatch = o.getBatch || 40;
    var putBytes = o.putBytes || 2500000;
    var maxIds = Math.max(getBatch * 10, 400);
    function weigh(r) { return typeof o.weigh === 'function' ? o.weigh(r) : JSON.stringify(r).length; }
    function on() { return !!(typeof o.isEnabled === 'function' ? o.isEnabled() : true); }

    function cleanIndex(idx) {
      var out = {};
      if (!isObj(idx)) return out;
      Object.keys(idx).forEach(function (id) {
        var e = idx[id];
        if (!Array.isArray(e) || typeof e[0] !== 'number' || !isFinite(e[0])) return;
        out[id] = [e[0], e[1] ? 1 : 0];
      });
      return out;
    }

    function exportIndex() {
      if (!on()) return Promise.resolve({ off: true });
      return Promise.resolve(o.index()).then(function (idx) { return { v: 1, idx: cleanIndex(idx) }; });
    }

    function followUp(remote, ctx) {
      if (!on() || !remote || remote.off || !isObj(remote.idx)) return Promise.resolve(null);
      var theirs = cleanIndex(remote.idx);
      return Promise.resolve(o.index()).then(function (mineRaw) {
        var mine = cleanIndex(mineRaw), want = [], have = [];
        Object.keys(theirs).forEach(function (id) {
          if (!mine[id] || theirs[id][0] > mine[id][0]) want.push(id);
        });
        Object.keys(mine).forEach(function (id) {
          if (!theirs[id] || mine[id][0] > theirs[id][0]) have.push(id);
        });
        var batches = [];
        for (var i = 0; i < want.length; i += getBatch) batches.push(want.slice(i, i + getBatch));
        var got = 0, sent = 0;
        return seq(batches, function (ids) {
          return ctx.request(o.name + 'get', { ids: ids }).then(function (r) {
            if (!r || r.off || !Array.isArray(r.records) || !r.records.length) return null;
            return Promise.resolve(o.put(r.records)).then(function () { got += r.records.length; });
          });
        }).then(function () {
          var chunks = [];
          for (var j = 0; j < have.length; j += getBatch) chunks.push(have.slice(j, j + getBatch));
          return seq(chunks, function (ids) {
            return Promise.resolve(o.get(ids)).then(function (recs) {
              recs = (recs || []).filter(function (x) { return !!x; });
              var packs = [], cur = [], size = 0;
              recs.forEach(function (r) {
                var w = weigh(r);
                if (cur.length && size + w > putBytes) { packs.push(cur); cur = []; size = 0; }
                cur.push(r); size += w;
              });
              if (cur.length) packs.push(cur);
              return seq(packs, function (pack) {
                return ctx.request(o.name + 'put', { records: pack }).then(function () { sent += pack.length; });
              });
            });
          });
        }).then(function () {
          if (got || sent) log('LAN ' + o.name + ': получено ' + got + ', отдано ' + sent);
          return { got: got, sent: sent };
        });
      });
    }

    function serveGet(d) {
      if (!on()) return Promise.resolve({ off: true });
      var ids = d && Array.isArray(d.ids) ? d.ids.filter(function (x) { return typeof x === 'string'; }).slice(0, maxIds) : [];
      if (!ids.length) return Promise.resolve({ records: [] });
      return Promise.resolve(o.get(ids)).then(function (recs) { return { records: (recs || []).filter(function (x) { return !!x; }) }; });
    }

    function servePut(d) {
      if (!on()) return Promise.resolve({ off: true });
      var recs = d && Array.isArray(d.records) ? d.records : [];
      if (!recs.length) return Promise.resolve({ ok: true });
      return Promise.resolve(o.put(recs)).then(function () { return { ok: true }; });
    }

    return [
      { name: o.name, export: exportIndex, ingest: function () { return Promise.resolve(null); }, followUp: followUp },
      { name: o.name + 'get', passive: true, serve: serveGet },
      { name: o.name + 'put', passive: true, serve: servePut }
    ];
  }

  // ======================= файлы =======================
  // Передача по правилам my.js (179.0): большие файлы едут кусками, размер проверяется общими функциями. Поэтому «отдать» файл соседу
  // сам себе мы не можем — вместо этого просим соседа сверить списки (`<имя>poke`), и он докачает недостающее сам.
  // o: name — имя канала; isEnabled(); adapter() → {getLocalManifest() → {хэш: имя}, readLocalBytes(хэш, имя) → ArrayBuffer,
  //    saveIncoming(хэш, имя, Uint8Array), removeLocal(хэш, имя)}; readStamps() → {хэш: {t, d}}; writeStamps(m);
  //    isHash(h); safeName(n) → имя или ""; verify(хэш, Uint8Array) → Promise<bool> (необязательно);
  //    chunk — размер куска; myLimit() → до какого размера принимаем и отдаём (Infinity — без предела);
  //    peerLimit(remote) → то же для соседа по его списку; pull(ctx, канал, параметры, ожидаемый размер, onProgress) → Promise<Uint8Array|null>
  //    (качает кусками; сбой сети помечен e.lanNet); toB64(Uint8Array) → Promise<string>; poke() — начать сверку; onChanged(); now().
  //    Необязательно, для больших файлов (видео и т.п., taskfiles.js): adapter().readLocalSlice(хэш, имя, смещение, размер) → {total, bytes}
  //    (отдача куска без чтения всего файла) и adapter().beginIncoming(хэш, имя, total) → {write(bytes), finish(), abort()} вместе с
  //    pullStream(ctx, канал, параметры, {begin(total), write(bytes)}) → Promise<bool> (приём кусок за куском прямо в файл).
  //    urgent: true — канал идёт первым, когда обмен просили ради файла (lansync.js 1.5, `files`); у каналов, зависящих от записи другого канала (голос), не ставить.
  function fileChannels(o) {
    var log = typeof o.log === 'function' ? o.log : function () {};
    var now = typeof o.now === 'function' ? o.now : Date.now;
    var chunk = o.chunk || 1536 * 1024;
    function on() { return !!(typeof o.isEnabled === 'function' ? o.isEnabled() : true); }
    function myLimit() { return typeof o.myLimit === 'function' ? o.myLimit() : Infinity; }
    function changed(names) { if (typeof o.onChanged === 'function') { try { o.onChanged(names || []); } catch (e) { /* ignore */ } } }
    var cache = { h: '', buf: null, at: 0 }; // последний прочитанный файл: куски одного файла не читаем заново

    // Метки: новая метка на этом устройстве строго новее прежней
    function stamp(hash, dead) {
      var m = o.readStamps() || {}, prev = m[hash];
      var t = Math.max(now(), prev ? ms(prev.t) + 1 : 0);
      m[hash] = { t: t, d: dead ? 1 : 0 };
      o.writeStamps(m);
      return t;
    }
    function setStamp(hash, t, dead) {
      var m = o.readStamps() || {};
      m[hash] = { t: ms(t), d: dead ? 1 : 0 };
      o.writeStamps(m);
    }

    function exportList() {
      if (!on()) return Promise.resolve({ off: true });
      return Promise.resolve(o.adapter().getLocalManifest()).then(function (manifest) {
        manifest = manifest || {};
        var stamps = o.readStamps() || {}, files = {}, dead = {};
        Object.keys(manifest).forEach(function (h) {
          if (!o.isHash(h) || !o.safeName(manifest[h])) return;
          var st = stamps[h];
          files[h] = { n: manifest[h], t: (st && !st.d) ? ms(st.t) : 0 };
        });
        Object.keys(stamps).forEach(function (h) {
          if (o.isHash(h) && stamps[h] && stamps[h].d && !files[h]) dead[h] = { t: ms(stamps[h].t) };
        });
        var lim = myLimit();
        return { v: 1, files: files, dead: dead, max: isFinite(lim) ? lim : 0 };
      });
    }

    // Чужие удаления: удаляем у себя, если там удалили позже, чем добавлено у нас; «надгробие» запоминаем и без самого файла.
    function ingestDead(data) {
      if (!on() || !data || data.off || !isObj(data.dead)) return Promise.resolve(null);
      return Promise.resolve(o.adapter().getLocalManifest()).then(function (manifest) {
        manifest = manifest || {};
        var stamps = o.readStamps() || {}, removed = 0;
        return seq(Object.keys(data.dead), function (h) {
          if (!o.isHash(h) || !data.dead[h]) return null;
          var t = ms(data.dead[h].t), st = stamps[h], localT = st ? ms(st.t) : 0;
          if (manifest[h]) {
            if (t < localT) return null;
            return Promise.resolve(o.adapter().removeLocal(h, manifest[h])).then(function () {
              setStamp(h, t, 1); removed++;
            });
          }
          if (!st || ms(st.t) < t) setStamp(h, t, 1);
          return null;
        }).then(function () {
          if (removed) { log('LAN ' + o.name + ': удалено по сигналу соседа: ' + removed); changed(); }
          return removed;
        });
      });
    }

    // Каких файлов из списка соседа здесь нет (и не удалены позже) — по тем же правилам, что и докачка в followUp
    function lacks(remote) {
      if (!on() || !remote || remote.off || !isObj(remote.files)) return Promise.resolve([]);
      return Promise.resolve(o.adapter().getLocalManifest()).then(function (manifest) {
        manifest = manifest || {};
        var stamps = o.readStamps() || {};
        return Object.keys(remote.files).filter(function (h) {
          var f = remote.files[h], st = stamps[h];
          if (!o.isHash(h) || manifest[h] || !f || !o.safeName(f.n)) return false;
          return !(st && st.d && ms(st.t) >= ms(f.t));
        });
      });
    }

    var partials = {}; // хэш → {sink, done, total}: недокачанные большие файлы

    function followUp(remote, ctx) {
      if (!on() || !remote || remote.off || !isObj(remote.files)) return Promise.resolve(null);
      var rf = remote.files, rd = isObj(remote.dead) ? remote.dead : {};
      var peerLim = typeof o.peerLimit === 'function' ? o.peerLimit(remote) : Infinity;
      return Promise.resolve(o.adapter().getLocalManifest()).then(function (manifest) {
        manifest = manifest || {};
        var stamps = o.readStamps() || {}, pull = [], needPoke = false;
        Object.keys(rf).forEach(function (h) {
          var f = rf[h];
          if (!o.isHash(h) || manifest[h] || !f || !o.safeName(f.n)) return;
          var st = stamps[h];
          if (st && st.d && ms(st.t) >= ms(f.t)) return;
          pull.push(h);
        });
        Object.keys(manifest).forEach(function (h) {
          if (!o.isHash(h) || rf[h] || !o.safeName(manifest[h])) return;
          var st = stamps[h], myT = (st && !st.d) ? ms(st.t) : 0;
          if (rd[h] && ms(rd[h].t) >= myT) return;
          needPoke = true;
        });
        var got = 0, gotNames = [];
        var ad = o.adapter();
        var streaming = !!(ad && typeof ad.beginIncoming === 'function' && typeof o.pullStream === 'function');
        // Потоковый приём (большие файлы: видео и т.п.): куски пишутся в файл по мере прихода, в памяти — только один кусок.
        // Файл появляется на диске только после finish(); при сбое abort() ничего не оставляет.
        // 2.1: при обрыве связи недокачанное остаётся (до перезапуска приложения) и в следующую сверку принимается дальше.
        function pullStreaming(h, f) {
          var old = partials[h] || null;
          delete partials[h];
          var sink = old ? old.sink : null, done = old ? old.done : 0, size = old ? old.total : 0;
          function begin(total) {
            if (total > myLimit()) throw new Error('файл больше предела этого устройства');
            return Promise.resolve(ad.beginIncoming(h, o.safeName(f.n), total)).then(function (s) { sink = s; size = total; });
          }
          function write(bytes) {
            return Promise.resolve(sink.write(bytes)).then(function () { done += bytes.length; });
          }
          return Promise.resolve(o.pullStream(ctx, o.name + 'get', { h: h }, { begin: begin, write: write, from: done, total: size })).then(function (ok) {
            if (!ok) { if (sink) { try { sink.abort(); } catch (e) { /* ignore */ } } return null; }
            return Promise.resolve(sink.finish()).then(function () { setStamp(h, ms(f.t), 0); got++; gotNames.push(o.safeName(f.n)); });
          }).catch(function (e) {
            if (e && e.lanNet && sink && done > 0 && done < size && !partials[h]) partials[h] = { sink: sink, done: done, total: size };
            else if (sink) { try { sink.abort(); } catch (e2) { /* ignore */ } }
            throw e;
          });
        }
        // файл уже появился другим путём или удалён — недокачанное больше не нужно
        Object.keys(partials).forEach(function (h) {
          if (!manifest[h] && !(stamps[h] && stamps[h].d)) return;
          try { partials[h].sink.abort(); } catch (e) { /* ignore */ }
          delete partials[h];
        });
        return seq(pull, function (h) {
          var f = rf[h];
          function onProgress(done, total) {
            if (total > myLimit()) throw new Error('файл больше предела этого устройства');
          }
          if (streaming) {
            var direct = typeof o.nativeFetch === 'function' && !partials[h]
              ? o.nativeFetch(ctx, h, o.safeName(f.n), myLimit())
              : Promise.resolve(false);
            return direct.then(function (done) {
              if (!done) return pullStreaming(h, f);
              setStamp(h, ms(f.t), 0); got++; gotNames.push(o.safeName(f.n));
            }).catch(function (e) {
              if (e && e.lanNet) throw e; // связь оборвалась — сверка прерывается
              log('LAN ' + o.name + ': не удалось принять «' + f.n + '» — ' + errText(e));
            });
          }
          return Promise.resolve(o.pull(ctx, o.name + 'get', { h: h }, 0, onProgress)).then(function (bytes) {
            if (!bytes) return null;
            var okP = typeof o.verify === 'function' ? Promise.resolve(o.verify(h, bytes)) : Promise.resolve(true);
            return okP.then(function (ok) {
              if (!ok) throw new Error('хэш не совпал');
              return o.adapter().saveIncoming(h, o.safeName(f.n), bytes);
            }).then(function () { setStamp(h, ms(f.t), 0); got++; gotNames.push(o.safeName(f.n)); });
          }).catch(function (e) {
            if (e && e.lanNet) throw e; // связь оборвалась — сверка прерывается
            log('LAN ' + o.name + ': не удалось принять «' + f.n + '» — ' + errText(e));
          });
        }).then(function () {
          if (got) { log('LAN ' + o.name + ': получено ' + got); changed(gotNames); }
          // у нас есть то, чего нет у соседа: пусть сам начнёт сверку и докачает
          return needPoke ? ctx.request(o.name + 'poke', {}) : null;
        });
      });
    }

    // Ответ на `<имя>get`: кусок файла по хэшу. Запрос {h, o, n} — кусок [o, o+n), ответ {n: имя, total, o, b64}.
    function serveGet(d) {
      if (!on()) return Promise.resolve({ off: true });
      var h = d && d.h;
      if (!o.isHash(h) || typeof d.o !== 'number' || !(d.o >= 0) || d.o !== Math.floor(d.o)) return Promise.resolve({ none: true });
      var off = d.o, want = Math.min((d.n | 0) > 0 ? (d.n | 0) : chunk, chunk);
      function slice(name, buf) {
        var size = buf.byteLength;
        if (size > myLimit() || off >= size) return { none: true };
        var bytes = new Uint8Array(buf, off, Math.min(want, size - off));
        return Promise.resolve(o.toB64(bytes)).then(function (b64) { return { n: name, total: size, o: off, b64: b64 }; });
      }
      var ad = o.adapter();
      // Адаптер умеет отдавать кусок файла, не читая его целиком (большие файлы): берём только нужные байты
      if (ad && typeof ad.readLocalSlice === 'function') {
        return Promise.resolve(ad.getLocalManifest()).then(function (manifest) {
          var name = manifest && manifest[h];
          if (!name) return { none: true };
          return Promise.resolve(ad.readLocalSlice(h, name, off, want)).then(function (r) {
            if (!r || !r.bytes || !(r.total > 0) || r.total > myLimit() || off >= r.total) return { none: true };
            return Promise.resolve(o.toB64(r.bytes)).then(function (b64) { return { n: name, total: r.total, o: off, b64: b64 }; });
          }, function () { return { none: true }; });
        });
      }
      if (cache.h === h && cache.buf && now() - cache.at < 30000) return Promise.resolve(slice(cache.name, cache.buf));
      return Promise.resolve(o.adapter().getLocalManifest()).then(function (manifest) {
        var name = manifest && manifest[h];
        if (!name) return { none: true };
        return Promise.resolve(o.adapter().readLocalBytes(h, name)).then(function (buf) {
          cache = { h: h, name: name, buf: buf, at: now() };
          return slice(name, buf);
        }, function () { return { none: true }; });
      });
    }

    function servePoke() {
      if (!on()) return Promise.resolve({ off: true });
      if (typeof o.poke === 'function') { try { o.poke(); } catch (e) { /* ignore */ } }
      return Promise.resolve({ ok: true });
    }

    return {
      channels: [
        { name: o.name, export: exportList, ingest: ingestDead, followUp: followUp, lacks: lacks, files: o.urgent === true, lane: o.lane || '' },
        { name: o.name + 'get', passive: true, serve: serveGet },
        { name: o.name + 'poke', passive: true, serve: servePoke }
      ],
      stamp: stamp,
      setStamp: setStamp
    };
  }

  return { recordChannels: recordChannels, fileChannels: fileChannels };
});
