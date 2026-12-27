/* lite-save.js — версия 1.0 (27.12). <a download href="blob:…">.click() → файл в «Загрузки» через мост LiteNative. */
(function(){
  "use strict";
  var N = window.LiteNative;
  if(!N) return;
  var blobs = {}, create = URL.createObjectURL, click = HTMLAnchorElement.prototype.click;
  var queue = Promise.resolve();
  var CHUNK = 768 * 1024; // кратно 3: base64 кусков не нужно склеивать

  URL.createObjectURL = function(obj){
    var url = create.call(URL, obj);
    if(obj instanceof Blob) blobs[url] = obj;
    return url;
  };

  function readBase64(blob){
    return new Promise(function(resolve, reject){
      var r = new FileReader();
      r.onload = function(){ resolve(String(r.result).split(",")[1] || ""); };
      r.onerror = function(){ reject(r.error); };
      r.readAsDataURL(blob);
    });
  }

  function save(blob, name, replace){
    var id = N.begin(name, replace);
    if(!id) return Promise.reject(new Error("не удалось создать файл"));
    var pos = 0;
    function next(){
      if(pos >= blob.size){
        if(!N.finish(id)) throw new Error("не удалось сохранить файл");
        return;
      }
      return readBase64(blob.slice(pos, pos + CHUNK)).then(function(b64){
        if(!N.append(id, b64)) throw new Error("ошибка записи");
        pos += CHUNK;
        return next();
      });
    }
    return Promise.resolve().then(next).catch(function(e){ N.cancel(id); throw e; });
  }

  HTMLAnchorElement.prototype.click = function(){
    var name = this.getAttribute("download"), blob = blobs[this.href];
    if(name === null || !blob) return click.call(this);
    var replace = this.getAttribute("data-lt-replace") === "1";
    queue = queue.then(function(){ return save(blob, name, replace); }).then(function(){
      N.toast("Сохранено в «Загрузки»: " + name);
    }).catch(function(e){
      N.toast("Не удалось сохранить «" + name + "»: " + e.message);
    });
  };
})();
