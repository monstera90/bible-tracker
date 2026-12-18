// syncengine_groupbinding.js
// Версия: 2.0 (18.12)
// Версия: 1.3 (22.09) — TASK_UNIFIED_SYNC.md, Шаг 10: moveTo(targetBinding, id, data, opts)
// принимает необязательный 4-й аргумент opts.toRecordId (id в целевом store, если он должен
// отличаться от id в этом — граница личное/общее, разные пространства id) и opts.updatedAt;
// пробрасываются в engine.moveRecord как есть (engine v2.3+). Без opts — как раньше. Остальное
// не менялось.
// Версия: 1.2 (19.09) — Шаг 4.2: moveTo(targetBinding, id, data) — перенос записи
// из этого binding в другой одним вызовом движка (engine.moveRecord), и
// ensureStoreId(); put адаптера стал «всё или ничего» (если cache.save() бросил —
// запись в кэше возвращается к прежней). Остальная логика не менялась.
// Версия: 1.1 (19.09) — только диагностика: save/remove/syncNow пишут строку в
// журнал (opts.log). Логика не менялась.
//
// TASK_UNIFIED_SYNC.md, Шаг 3: связка «групповой облачный путь ↔ sync-engine ↔
// транспорт ↔ локальный кэш my.js». Первый реальный потребитель движка.
//
// Зачем отдельный файл. my.js — ~17 тыс. строк, а эта логика (адаптер
// хранилища, жизненный цикл store при смене группы, события транспорта) не
// зависит от DOM и остальных функций my.js — так её можно гонять в Node
// синтетическими тестами (syncengine_groupbinding_test.js) против настоящих
// syncengine.js / syncengine_transport.js / syncengine_groupcrypto.js. Шаг 4
// (архив общих задач) подключается тем же файлом: другой `name` ('archive') и
// другой кэш — новый код push/pull не нужен.
//
// Модель. Один binding = один облачный путь группы:
//   /groups/<groupId>/<name>/<id> = { c: <шифротекст>, t: <мс> }   (формат
//   {c,t} и шифрование SHA-256(groupId) → AES-GCM — те же, что у старого
//   клиента, поэтому участники со старой версией приложения не ломаются).
//
// Локальный кэш остаётся СИНХРОННЫМ (my.js читает его прямо во время
// отрисовки: getAllGroupTasks/getGroupTaskById). Поэтому адаптер хранилища
// для движка — тонкая обёртка над кэшем my.js: id → {c, t}, где c === null —
// тумбстоун. Движок пишет в кэш ТОЛЬКО через адаптер (storage.put), а значит
// «изменить запись» и «поставить на отправку» — один вызов save()/remove().
//
// ⚠️ Контракт, на который опирается my.js: локальная запись в кэш происходит
// СИНХРОННО внутри вызова save()/remove() (put адаптера выполняется до первого
// await внутри engine.saveRecord), а dirty-флаг и событие 'dirty' — на
// микротакт позже. Отрисовка сразу после save() поэтому уже видит новую
// запись. Тест «локальная запись синхронна» в syncengine_groupbinding_test.js
// ловит поломку этого контракта при обновлении движка.
//
// Смена/выход из группы: у каждой привязки к группе свой storeId
// ('groupbinding:<name>:<groupId>:<n>') — незавершённые dirty старой привязки
// не переезжают в новую. Адаптер хранилища привязан к своей привязке и
// отказывает (reject), если группа уже другая/отвязана — записи чужой группы в
// кэш текущей попасть не могут.
//
// Что НЕ делает: не читает и не показывает ничего пользователю, не решает
// «активна ли группа» (это getGroupId() из my.js), не хранит dirty-флаги между
// перезагрузками (их лечит transport.syncNow — сверка «локально новее облака»).
//
// Отладка — только через opts.log (в проекте window.Debug.log).

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SyncEngineGroupBinding = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function errMessage(err) {
    return err && err.message ? err.message : String(err);
  }

  // Выполняет fn СРАЗУ (синхронно) и заворачивает результат/исключение в
  // Promise — важно для контракта «локальная запись синхронна», см. шапку.
  function runNow(fn) {
    try {
      return Promise.resolve(fn());
    } catch (err) {
      return Promise.reject(err);
    }
  }

  /**
   * createGroupBinding(opts) -> binding
   *   opts.engine        — экземпляр SyncEngine (v2.0+), общий для приложения
   *   opts.transport     — экземпляр SyncEngineTransport (attachStore/syncNow/...),
   *                        созданный с allowProductionPaths: true
   *   opts.makeHooks     — SyncEngineGroupCrypto.makeGroupHooks
   *   opts.name          — имя ветки группы: 'tasks' (шаг 3), 'archive' (шаг 4)
   *   opts.groupsPath    — корень групп в базе, у my.js '/groups'
   *   opts.getGroupId    — () => текущий groupId или null
   *   opts.cache         — синхронный локальный кэш my.js:
   *                          load(groupId) — загрузить кэш этой группы (идемпотентно),
   *                          get()         — ТЕКУЩИЙ объект id → {c, t} (после load),
   *                          save()        — записать кэш в localStorage
   *   opts.onRemoteChange— (событие) вызывается, когда pull применил чужие правки
   *   opts.log           — функция(строка) для отладки
   *
   * binding:
   *   save(id, data)     -> Promise<record>   создать/изменить запись
   *   remove(id)         -> Promise<record>   soft-delete (тумбстоун)
   *   moveTo(target, id, data, opts?) -> Promise<{target, tombstone}>  перенос в другой
   *                        binding одним вызовом движка (шаг 4.2; opts.toRecordId/opts.updatedAt
   *                        — шаг 10, см. engine.moveRecord)
   *   ensureStoreId()    -> string            привязать store к группе, отдать storeId
   *   syncNow()          -> Promise<{pull, push}>  pull → сверка → push
   *   pushNow(opts)      -> Promise<{pushed, failed, error}>
   *   detach()                                отключиться от текущей группы
   *   getStoreId()       -> string|null
   *   destroy()                               снять подписки (для тестов)
   */
  function createGroupBinding(opts) {
    opts = opts || {};
    var engine = opts.engine;
    var transport = opts.transport;
    var makeHooks = opts.makeHooks;
    var name = opts.name;
    var groupsPath = opts.groupsPath || '/groups';
    var getGroupId = opts.getGroupId;
    var cache = opts.cache;
    var onRemoteChange = typeof opts.onRemoteChange === 'function' ? opts.onRemoteChange : function () {};
    var log = typeof opts.log === 'function' ? opts.log : function () {};

    if (!engine || typeof engine.registerStore !== 'function') throw new Error('[GroupBinding] opts.engine обязателен');
    if (!transport || typeof transport.attachStore !== 'function') throw new Error('[GroupBinding] opts.transport обязателен');
    if (typeof makeHooks !== 'function') throw new Error('[GroupBinding] opts.makeHooks обязателен');
    if (typeof name !== 'string' || !/^[A-Za-z0-9_-]+$/.test(name)) throw new Error('[GroupBinding] opts.name должен быть простым словом (tasks/archive)');
    if (typeof getGroupId !== 'function') throw new Error('[GroupBinding] opts.getGroupId обязателен');
    if (!cache || typeof cache.load !== 'function' || typeof cache.get !== 'function' || typeof cache.save !== 'function') {
      throw new Error('[GroupBinding] opts.cache должен иметь load/get/save');
    }

    var current = null; // { groupId, storeId } — текущая привязка
    var seq = 0;

    // ---- адаптер хранилища движка поверх синхронного кэша my.js ------------
    function makeStorage(att) {
      function open() {
        if (current !== att || getGroupId() !== att.groupId) {
          throw new Error('[GroupBinding:' + name + '] привязка к группе уже неактуальна (группа сменилась/отвязана)');
        }
        cache.load(att.groupId);
        return cache.get();
      }
      function toRecord(id, rec) {
        var dead = rec.c === null || rec.c === undefined;
        return {
          id: id,
          data: dead ? null : rec.c,
          deleted: dead,
          updatedAt: typeof rec.t === 'number' ? rec.t : 0,
        };
      }
      return {
        getAll: function () {
          return runNow(function () {
            var st = open();
            var out = [];
            Object.keys(st).forEach(function (id) {
              if (st[id] && typeof st[id] === 'object') out.push(toRecord(id, st[id]));
            });
            return out;
          });
        },
        get: function (id) {
          return runNow(function () {
            var st = open();
            var rec = st[id];
            return rec && typeof rec === 'object' ? toRecord(id, rec) : null;
          });
        },
        put: function (record) {
          return runNow(function () {
            var st = open();
            var had = Object.prototype.hasOwnProperty.call(st, record.id);
            var prev = st[record.id];
            st[record.id] = { c: record.deleted ? null : record.data, t: record.updatedAt };
            try {
              cache.save();
            } catch (err) {
              // put — «всё или ничего» (на этом стоит откат engine.moveRecord):
              // если кэш не смог сохраниться, возвращаем прежнее содержимое.
              if (had) st[record.id] = prev; else delete st[record.id];
              throw err;
            }
          });
        },
      };
    }

    // ---- привязка к текущей группе -----------------------------------------
    function ensure() {
      var groupId = getGroupId();
      if (!groupId) throw new Error('[GroupBinding:' + name + '] нет активной группы');
      if (current && current.groupId === groupId) return current;
      if (current) detach(); // группа сменилась — старую привязку отключаем
      seq += 1;
      var att = { groupId: groupId, storeId: 'groupbinding:' + name + ':' + groupId + ':' + seq };
      var hooks = makeHooks(groupId);
      engine.registerStore(att.storeId, {
        cloudPath: groupsPath + '/' + groupId + '/' + name,
        encryptHook: hooks.encryptHook,
        decryptHook: hooks.decryptHook,
        storage: makeStorage(att),
      });
      current = att; // до attachStore: адаптер сверяет current === att
      try {
        transport.attachStore(att.storeId);
      } catch (err) {
        current = null;
        throw err;
      }
      log('GroupBinding:' + name + ' подключён к группе, store=' + att.storeId);
      return att;
    }

    function detach() {
      if (!current) return;
      var att = current;
      current = null;
      try {
        transport.detachStore(att.storeId);
      } catch (err) {
        log('GroupBinding:' + name + ' detach: ' + errMessage(err));
      }
      log('GroupBinding:' + name + ' отключён, store=' + att.storeId);
    }

    // ---- события транспорта (общий emitter на все store — фильтруем по своему) ----
    var offs = [];
    if (typeof transport.on === 'function') {
      offs.push(transport.on('pulled', function (e) {
        if (current && e && e.storeId === current.storeId) {
          try { onRemoteChange(e); } catch (err) { log('GroupBinding:' + name + ' onRemoteChange: ' + errMessage(err)); }
        }
      }));
      offs.push(transport.on('warning', function (e) {
        if (current && e && e.storeId === current.storeId) {
          log('GroupBinding:' + name + ' предупреждение транспорта: ' + e.kind + ' (' + (e.ids ? e.ids.length : 0) + ' зап.)');
        }
      }));
      offs.push(transport.on('error', function (e) {
        if (current && e && e.storeId === current.storeId) {
          log('GroupBinding:' + name + ' ошибка транспорта (' + e.phase + '): ' + errMessage(e.error));
        }
      }));
    }

    function save(id, data) {
      log('GroupBinding:' + name + ' save ' + id);
      return engine.saveRecord(ensure().storeId, id, data);
    }

    function remove(id) {
      log('GroupBinding:' + name + ' remove ' + id);
      return engine.deleteRecord(ensure().storeId, id);
    }

    // Публичный вариант ensure(): привязывает store к текущей группе (если ещё
    // не привязан) и отдаёт его storeId. Нужен moveTo другого binding'а.
    function ensureStoreId() {
      return ensure().storeId;
    }

    // Шаг 4.2: перенос записи ИЗ этого binding В targetBinding (например,
    // tasks → archive) одним вызовом движка: запись в целевом store + тумбстоун
    // в этом, см. engine.moveRecord (те же гарантии: обе локальные записи
    // синхронно, одна метка updatedAt, dirty — только если обе легли, откат
    // при частичном сбое). Оба binding должны работать на одном engine и одной
    // группе; иначе — исключение до любых записей.
    function moveTo(targetBinding, id, data, opts) {
      if (!targetBinding || typeof targetBinding.ensureStoreId !== 'function') {
        throw new Error('[GroupBinding:' + name + '] moveTo: targetBinding обязателен');
      }
      var fromId = ensure().storeId;
      var toId = targetBinding.ensureStoreId();
      var toRecordId = (opts && typeof opts.toRecordId === 'string' && opts.toRecordId) ? opts.toRecordId : id;
      log('GroupBinding:' + name + ' moveTo ' + toId + ' ' + id + (toRecordId !== id ? ' -> ' + toRecordId : ''));
      return engine.moveRecord(fromId, toId, id, data, opts);
    }

    function syncNow() {
      log('GroupBinding:' + name + ' syncNow');
      return transport.syncNow(ensure().storeId);
    }

    function pushNow(pushOpts) {
      return transport.pushNow(ensure().storeId, pushOpts);
    }

    // ---- обмен записями с другим участником группы по Wi-Fi, без облака (lansync.js, канал grp…) ----
    // exportRecords: все записи ветки группы, включая тумбстоуны — [{id, data, deleted, updatedAt}]; нет группы — пусто.
    function exportRecords() {
      if (!getGroupId()) return Promise.resolve([]);
      var storeId = ensure().storeId;
      return engine.listRecords(storeId, { includeDeleted: true }).then(function (list) {
        return list.map(function (r) {
          return { id: r.id, data: r.deleted ? null : JSON.parse(JSON.stringify(r.data)), deleted: !!r.deleted, updatedAt: r.updatedAt };
        });
      });
    }

    var lanCloudTimer = null;
    // ingestRecords: приём записей другого участника. Побеждает запись с большей меткой (engine.mergeIncoming); принятое потом уходит в облако обычной
    // сверкой (syncNow) с того устройства, у которого есть интернет. Некорректные записи пропускаются. Результат — {applied, skipped}.
    function ingestRecords(records) {
      if (!getGroupId()) return Promise.resolve({ applied: 0, skipped: 0 });
      var incoming = [];
      (Array.isArray(records) ? records : []).forEach(function (r) {
        if (!r || typeof r.id !== 'string' || !r.id || r.id.length > 200 || typeof r.updatedAt !== 'number' || !isFinite(r.updatedAt) || r.updatedAt < 0) return;
        var dead = !!r.deleted;
        if (!dead && (r.data === undefined || r.data === null)) return;
        var data = null;
        if (!dead) { try { data = JSON.parse(JSON.stringify(r.data)); } catch (e) { return; } }
        incoming.push({ id: r.id, data: data, deleted: dead, updatedAt: r.updatedAt });
      });
      if (!incoming.length) return Promise.resolve({ applied: 0, skipped: 0 });
      var att = ensure();
      return engine.mergeIncoming(att.storeId, incoming).then(function (merge) {
        if (merge.applied.length) {
          log('GroupBinding:' + name + ' по локальной сети применено ' + merge.applied.length + ' зап., уже актуальны ' + merge.skipped.length);
          try { onRemoteChange({ storeId: att.storeId, applied: merge.applied.length, source: 'lan' }); } catch (err) { log('GroupBinding:' + name + ' onRemoteChange: ' + errMessage(err)); }
          if (lanCloudTimer) clearTimeout(lanCloudTimer);
          lanCloudTimer = setTimeout(function () {
            lanCloudTimer = null;
            try { Promise.resolve(syncNow()).catch(function (err) { log('GroupBinding:' + name + ' облако после Wi-Fi: ' + errMessage(err)); }); } catch (err) { /* нет группы */ }
          }, 3000);
        }
        return { applied: merge.applied.length, skipped: merge.skipped.length };
      });
    }

    function destroy() {
      offs.forEach(function (off) { try { off(); } catch (e) { /* ignore */ } });
      offs = [];
      detach();
    }

    return {
      save: save,
      remove: remove,
      moveTo: moveTo,
      ensureStoreId: ensureStoreId,
      syncNow: syncNow,
      pushNow: pushNow,
      exportRecords: exportRecords,
      ingestRecords: ingestRecords,
      detach: detach,
      getStoreId: function () { return current ? current.storeId : null; },
      destroy: destroy,
    };
  }

  return { createGroupBinding: createGroupBinding };
});
