/* ===========================================================================
   photoedit.js
   Версия: 2.2 (23.12) — тёмные темы: белые меню, окна и поля берут цвет темы.
   Версия: 2.1 (21.12)
   всплывают на время настройки (#peTip). Окно во всю ширину, как «Стол» (modals.css); фото проходит под кнопками, подложки нет:
   панель лежит поверх, при 100% кадр вписан над ней (bottomInset). Откат: photoedit.js 1.0 + modals.css.
   Вкладка «Редактор фото» (set2s_18, кнопка settingsTabSet2Btn18; боковой ряд «Инструменты», под «Изменением
   размера изображения»). Полностью в браузере, без сервера: открываете фото (скрепка), правите, сохраняете (стрелка вниз)
   — получается новый файл «<имя>_edit.jpg/.png», исходник не трогается.

   Нижний ряд — обычный .mdeditor-fab-row (тот же размер и место, что на других вкладках):
     скрепка · «Коррекция» · «Резкость» · «Обрезка» · «Горизонт» · «Сохранить» · «Во весь экран».
   Над рядом — панель выбранного инструмента.
   - «Коррекция»: бегунок на один параметр, параметр выбирается плашкой над бегунком: яркость, контраст, насыщенность,
     атмосфера (мягкий локальный контраст), света, тени, теплота. Диапазон −100…+100, ноль — без изменений.
   - «Резкость»: два бегунка — «Структура» (−100…+100: крупные детали, минус — смягчение) и «Резкость» (0…100: мелкие
     детали, тонкий контур).
   - «Обрезка»: рамка с угловыми/боковыми ручками, пропорции (свободно, исходные, 1:1, 4:3, 3:4, 16:9, 9:16), поворот на 90°.
     Рамка действует, пока открыт инструмент; «Применить» (или переход на другой инструмент) закрепляет обрезку.
   - «Горизонт»: поворот на −45…+45° с сеткой; пустые углы не остаются — кадр сам немного увеличивается.
   Зум: щипок двумя пальцами (заодно перемещает), одним пальцем — сдвиг приближенного фото, двойной тап — 2,5× / обратно,
   колесо мыши на компьютере. Значок процента в углу возвращает масштаб 100%.

   Порядок обработки: поворот на 90° → горизонт (с заполнением) → обрезка → коррекция → резкость. Правки не портят исходник:
   это набор чисел, картинка каждый раз собирается заново из исходного файла. На экране работаем с уменьшенной копией
   (длинная сторона до PREVIEW_MAX), при сохранении — с полным размером (до EXPORT_MAX по длинной стороне). Радиусы
   размытия для резкости/структуры/атмосферы заданы долей длинной стороны кадра, поэтому результат на экране и в файле
   выглядит одинаково. Состояние (открытое фото и правки) живёт, пока открыта страница, — при уходе на другую вкладку
   и возврате ничего не теряется.
   =========================================================================== */

window.initPhotoEditModule = function(deps){
  "use strict";
  deps = deps || {};

  var PREVIEW_MAX = 1920;   // длинная сторона копии для экрана
  var EXPORT_MAX = 4096;    // длинная сторона файла при сохранении (больше — не помещается в память WebView)
  var MIN_Z = 1, MAX_Z = 8; // пределы зума относительно «вписано в экран»

  var ICON = {
    tune: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h8"></path><path d="M17 7h3"></path><path d="M4 17h3"></path><path d="M12 17h8"></path><circle cx="14.5" cy="7" r="2.3"></circle><circle cx="9.5" cy="17" r="2.3"></circle></svg>',
    sharp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5L3.5 20h17z"></path><path d="M12 10l-3.4 6.5h6.8z"></path></svg>',
    crop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2v14a2 2 0 0 0 2 2h14"></path><path d="M2 6h14a2 2 0 0 1 2 2v14"></path></svg>',
    level: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="7.5" width="16" height="9" rx="1.5" transform="rotate(-14 12 12)"></rect><path d="M2 12h3"></path><path d="M19 12h3"></path></svg>',
    reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7"></path><path d="M4 4v4.6h4.6"></path></svg>',
    rot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.4-5.7"></path><path d="M20 4v4.6h-4.6"></path></svg>',
    save: deps.DOWNLOAD_ICON_SVG || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v11"></path><path d="M7.5 10.5L12 15l4.5-4.5"></path><path d="M4.5 18.5h15"></path></svg>',
    clip: deps.PAPERCLIP_ICON_SVG || ""
  };

  function svg(body){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>'; }
  function box(w, h, extra){ return svg('<rect x="' + (12 - w / 2) + '" y="' + (12 - h / 2) + '" width="' + w + '" height="' + h + '" rx="1.5"' + (extra || '') + '></rect>'); }
  var PI = {
    brightness: svg('<circle cx="12" cy="12" r="4"></circle><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3L7 7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7"></path>'),
    contrast: svg('<circle cx="12" cy="12" r="8.5"></circle><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"></path>'),
    saturation: svg('<path d="M12 3.5s6 6.4 6 10.8a6 6 0 0 1-12 0C6 9.9 12 3.5 12 3.5z"></path><path d="M6.2 14.5h11.6"></path>'),
    ambiance: svg('<circle cx="12" cy="12" r="3"></circle><circle cx="12" cy="12" r="8.5" stroke-dasharray="2.2 3.2"></circle>'),
    highlights: svg('<path d="M3 17h18M6.5 17a5.5 5.5 0 0 1 11 0M12 5v3M4.8 9.2l2 2M19.2 9.2l-2 2"></path>'),
    shadows: svg('<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"></path>'),
    warmth: svg('<path d="M14 14.5V5a2 2 0 0 0-4 0v9.5a4 4 0 1 0 4 0z"></path><path d="M12 10v7"></path>'),
    structure: svg('<path d="M12 3.5l8.5 4.5-8.5 4.5L3.5 8z"></path><path d="M3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5"></path>'),
    free: box(16, 16, ' stroke-dasharray="3.2 3"'),
    orig: svg('<rect x="3.5" y="5" width="17" height="14" rx="2"></rect><circle cx="9" cy="10" r="1.5"></circle><path d="M5 18l5-5 3 3 3-3 4 4"></path>'),
    "1:1": box(14, 14), "4:3": box(17, 12.75), "3:4": box(12.75, 17), "16:9": box(19, 10.7), "9:16": box(10.7, 19),
    rotate: svg('<rect x="3.5" y="11" width="11" height="9.5" rx="1.5"></rect><path d="M9 4.5h5a5 5 0 0 1 5 5V13"></path><path d="M11.5 2L9 4.5 11.5 7M16.5 10.5L19 13l2.5-2.5"></path>'),
    apply: svg('<path d="M4.5 12.5l5 5 10-11"></path>')
  };
  PI.sharpness = ICON.sharp;
  PI.angle = ICON.level;
  var TOOL_NAMES = { tune: "Коррекция", sharpen: "Резкость", crop: "Обрезка", straighten: "Горизонт" };
  var NAMES = { structure: "Структура", sharpness: "Резкость", angle: "Угол" };
  var PANEL_RESERVE = 80; // высота панели над нижним рядом: при 100% кадр вписывается выше неё
  var tipTimer = 0;

  // всплывающая подпись над панелью
  function tip(text){
    var t = q("peTip");
    if(!t) return;
    clearTimeout(tipTimer);
    t.textContent = text;
    t.classList.add("on");
    tipTimer = setTimeout(function(){ t.classList.remove("on"); }, 1500);
  }
  function ibHtml(attr, val, name, icon, cls){
    return '<button type="button" class="mdeditor-fab-btn pe-ib' + (cls || "") + '" ' + attr + '="' + val + '" title="' + name + '" aria-label="' + name + '">' + icon + '</button>';
  }

  // параметры вкладки «Коррекция»: [ключ, подпись]
  var TUNE = [
    ["brightness", "Яркость"], ["contrast", "Контраст"], ["saturation", "Насыщенность"], ["ambiance", "Атмосфера"],
    ["highlights", "Света"], ["shadows", "Тени"], ["warmth", "Теплота"]
  ];
  var ASPECTS = [
    ["free", "Свободно"], ["orig", "Исходное"], ["1:1", "1:1"], ["4:3", "4:3"], ["3:4", "3:4"], ["16:9", "16:9"], ["9:16", "9:16"]
  ];

  function defaultParams(){
    return { brightness: 0, contrast: 0, saturation: 0, ambiance: 0, highlights: 0, shadows: 0, warmth: 0, structure: 0, sharpness: 0 };
  }

  var S = null;                       // открытое фото и правки
  var Z = { z: 1, tx: 0, ty: 0 };     // зум и сдвиг слоя с картинкой
  var fit = { x: 0, y: 0, w: 0, h: 0 }; // где лежит холст в слое при зуме 1 (в пикселях экрана)
  var rafId = 0, ro = null, toastTimer = 0, quickTimer = 0, winBound = false;

  // ---------------------------------------------------------------- мелочи
  function q(id){ return document.getElementById(id); }
  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function dist(a, b){ var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }
  function isJpegFile(f){ return /^image\/jpeg$/i.test(f.type) || /\.jpe?g$/i.test(f.name); }
  function baseName(n){ var i = n.lastIndexOf("."); return i > 0 ? n.slice(0, i) : n; }

  function downloadFile(blob, filename){
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  }

  function toast(text, ms){
    if(window.LtToast){ window.LtToast.show(text, { progress: !ms }); return; }
    var t = q("peToast");
    if(!t) return;
    clearTimeout(toastTimer);
    if(!text){ t.classList.remove("on"); return; }
    t.textContent = text;
    t.classList.add("on");
    if(ms) toastTimer = setTimeout(function(){ var t2 = q("peToast"); if(t2) t2.classList.remove("on"); }, Math.round(ms / 2));
  }

  // ---------------------------------------------------------------- стили
  function ensureStyle(){
    if(q("peTabStyle")) return;
    var st = document.createElement("style");
    st.id = "peTabStyle";
    st.textContent =
      ".pe-root{position:relative;display:flex;flex-direction:column;flex:1 1 auto;min-height:0;color:var(--wood,#5b4a8a);}" +
      ".pe-stage{position:relative;flex:1 1 auto;min-height:140px;overflow:hidden;background:rgba(127,127,127,.2);" +
        "-ms-touch-action:none;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;}" +
      ".pe-layer{position:absolute;left:0;top:0;width:100%;height:100%;-webkit-transform-origin:0 0;transform-origin:0 0;}" +
      ".pe-canvas{position:absolute;display:none;pointer-events:none;}" +
      ".pe-hint{position:absolute;left:0;right:0;top:40%;padding:0 20px;text-align:center;font-size:15px;line-height:1.45;opacity:.85;}" +
      ".pe-badge{position:absolute;top:8px;right:8px;z-index:7;display:none;padding:5px 10px;border-radius:14px;font-size:13px;font-weight:700;background:rgba(0,0,0,.65);color:#fff;}" +
      ".pe-toast{position:absolute;left:50%;right:auto;-webkit-transform:translateX(-50%);transform:translateX(-50%);width:max-content;max-width:86%;box-sizing:border-box;top:44px;z-index:8;padding:12px 20px;border-radius:24px;text-align:center;font:400 14px/1.3 sans-serif;background:#323232;color:#fff;pointer-events:none;opacity:0;-webkit-transition:opacity .2s;transition:opacity .2s;}" +
      ".pe-toast.on{opacity:1;}" +
      ".pe-grid{position:absolute;display:none;pointer-events:none;z-index:3;background-image:linear-gradient(to right,rgba(255,255,255,.6) 1px,transparent 1px),linear-gradient(to bottom,rgba(255,255,255,.6) 1px,transparent 1px);background-size:16.6667% 16.6667%;}" +
      ".pe-crop{position:absolute;display:none;z-index:4;box-sizing:border-box;border:2px solid #fff;box-shadow:0 0 0 4000px rgba(0,0,0,.55);pointer-events:none;}" +
      ".pe-crop i{position:absolute;background:rgba(255,255,255,.55);}" +
      ".pe-crop i.v{top:0;bottom:0;width:1px;}" +
      ".pe-crop i.h{left:0;right:0;height:1px;}" +
      ".pe-crop b{position:absolute;}" +
      ".pe-crop b.c{width:24px;height:24px;border:0 solid #fff;}" +
      ".pe-crop b.tl{left:-4px;top:-4px;border-width:5px 0 0 5px;}" +
      ".pe-crop b.tr{right:-4px;top:-4px;border-width:5px 5px 0 0;}" +
      ".pe-crop b.bl{left:-4px;bottom:-4px;border-width:0 0 5px 5px;}" +
      ".pe-crop b.br{right:-4px;bottom:-4px;border-width:0 5px 5px 0;}" +
      ".pe-crop b.e{background:#fff;border-radius:2px;}" +
      ".pe-crop b.t,.pe-crop b.bt{left:50%;width:28px;height:5px;margin-left:-14px;}" +
      ".pe-crop b.t{top:-4px;}" +
      ".pe-crop b.bt{bottom:-4px;}" +
      ".pe-crop b.l,.pe-crop b.r{top:50%;height:28px;width:5px;margin-top:-14px;}" +
      ".pe-crop b.l{left:-4px;}" +
      ".pe-crop b.r{right:-4px;}" +
      ".pe-crop.locked b.e{display:none;}" +
      ".pe-panel{position:absolute;left:var(--fab-gap,8px);right:var(--fab-gap,8px);bottom:calc(var(--fab-size,31px) + var(--fab-gap,8px) * 2);z-index:6;pointer-events:none;}" +
      ".pe-tip{position:absolute;left:50%;bottom:100%;margin-bottom:8px;-webkit-transform:translate(-50%,4px);transform:translate(-50%,4px);padding:5px 12px;border-radius:14px;font-size:13px;white-space:nowrap;background:rgba(0,0,0,.68);color:#fff;font-variant-numeric:tabular-nums;opacity:0;pointer-events:none;-webkit-transition:opacity .2s,-webkit-transform .2s;transition:opacity .2s,transform .2s;}" +
      ".pe-tip.on{opacity:1;-webkit-transform:translate(-50%,0);transform:translate(-50%,0);}" +
      ".pe-btns{display:flex;flex-wrap:wrap;justify-content:center;margin:0 -3px;}" +
      ".pe-btns .pe-ib{position:relative;margin:3px;padding:0;}" +
      ".pe-ib.mod:after{content:'';position:absolute;top:2px;right:2px;width:6px;height:6px;border-radius:50%;background:#7F00FF;}" +
      ".pe-row{display:flex;align-items:center;gap:8px;min-height:34px;margin-top:3px;}" +
      ".pe-row .pe-ib{pointer-events:auto;}" +
      ".pe-lab{flex:0 0 auto;display:flex;align-items:center;justify-content:center;width:var(--fab-size,31px);height:var(--fab-size,31px);box-sizing:border-box;border-radius:8px;background:var(--popup-bg,#fffef8);border:1px solid var(--groove-shadow,rgba(0,0,0,.35));box-shadow:0 2px 6px rgba(0,0,0,.28);}" +
      ".pe-lab svg{width:16px;height:16px;}" +
      ".pe-range{pointer-events:auto;-webkit-appearance:none;appearance:none;flex:1 1 auto;min-width:0;height:30px;margin:0;background:transparent;}" +
      ".pe-range::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:rgba(127,127,127,.85);box-shadow:0 0 0 1px rgba(255,255,255,.7);}" +
      ".pe-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;box-sizing:border-box;width:26px;height:26px;margin-top:-11px;border-radius:50%;background:#fffef8;border:2px solid var(--wood,#5b4a8a);box-shadow:0 1px 4px rgba(0,0,0,.4);}" +
      ".pe-range::-moz-range-track{height:4px;border-radius:2px;background:rgba(127,127,127,.85);box-shadow:0 0 0 1px rgba(255,255,255,.7);}" +
      ".pe-range::-moz-range-thumb{box-sizing:border-box;width:22px;height:22px;border-radius:50%;background:#fffef8;border:2px solid var(--wood,#5b4a8a);}";
    document.head.appendChild(st);
  }

  // ---------------------------------------------------------------- геометрия кадра
  // Размеры кадра после поворота на 90° (до горизонта и обрезки), в пикселях исходника.
  function frameDims(){
    var odd = S.rot % 2;
    return { w: odd ? S.H : S.W, h: odd ? S.W : S.H };
  }

  // Во сколько раз надо увеличить повёрнутое на deg градусов фото, чтобы оно закрывало исходный кадр w×h без пустых углов.
  function fillScale(w, h, deg){
    var a = Math.abs(deg) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return Math.max(c + (h / w) * s, c + (w / h) * s);
  }

  // Собирает кадр на холсте: поворот на 90°, горизонт, обрезка (crop — доли кадра или null), длинная сторона до maxSide.
  function buildFrame(maxSide, crop, bg){
    var fd = frameDims();
    var cx = crop ? crop.x : 0, cy = crop ? crop.y : 0, cw = crop ? crop.w : 1, ch = crop ? crop.h : 1;
    var pw = cw * fd.w, ph = ch * fd.h;
    var sc = Math.min(1, maxSide / Math.max(pw, ph));
    var ow = Math.max(1, Math.round(pw * sc)), oh = Math.max(1, Math.round(ph * sc));
    var cv = document.createElement("canvas");
    cv.width = ow;
    cv.height = oh;
    var ctx = cv.getContext("2d");
    if(bg){ ctx.fillStyle = bg; ctx.fillRect(0, 0, ow, oh); }
    ctx.imageSmoothingEnabled = true;
    if(ctx.imageSmoothingQuality) ctx.imageSmoothingQuality = "high";
    ctx.setTransform(ow / pw, 0, 0, oh / ph, 0, 0);
    ctx.translate(-cx * fd.w, -cy * fd.h);
    ctx.translate(fd.w / 2, fd.h / 2);
    ctx.rotate((S.rot * 90 + S.angle) * Math.PI / 180);
    var k = fillScale(fd.w, fd.h, S.angle);
    ctx.scale(k, k);
    ctx.drawImage(S.img, -S.W / 2, -S.H / 2, S.W, S.H);
    return cv;
  }

  // Холст -> набор данных для обработки: пиксели, яркость (0..255) и место под размытые копии яркости.
  function makeBundle(cv){
    var ctx = cv.getContext("2d");
    var id = ctx.getImageData(0, 0, cv.width, cv.height);
    var n = cv.width * cv.height, d = id.data, L = new Uint8Array(n);
    for(var i = 0, j = 0; i < n; i++, j += 4) L[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
    return { w: cv.width, h: cv.height, src: id, out: ctx.createImageData(cv.width, cv.height), L: L, bs: null, bm: null, bl: null, key: "" };
  }

  // ---------------------------------------------------------------- размытие (для резкости, структуры, атмосферы)
  function boxesForGauss(sigma, n){
    var wIdeal = Math.sqrt(12 * sigma * sigma / n + 1);
    var wl = Math.floor(wIdeal);
    if(wl % 2 === 0) wl--;
    var wu = wl + 2;
    var mIdeal = (12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4);
    var m = Math.round(mIdeal), sizes = [];
    for(var i = 0; i < n; i++) sizes.push(i < m ? wl : wu);
    return sizes;
  }
  function boxBlurH(s, t, w, h, r){
    var iarr = 1 / (r + r + 1);
    for(var i = 0; i < h; i++){
      var ti = i * w, li = ti, ri = ti + r;
      var fv = s[ti], lv = s[ti + w - 1], val = (r + 1) * fv, j;
      for(j = 0; j < r; j++) val += s[ti + j];
      for(j = 0; j <= r; j++){ val += s[ri++] - fv; t[ti++] = Math.round(val * iarr); }
      for(j = r + 1; j < w - r; j++){ val += s[ri++] - s[li++]; t[ti++] = Math.round(val * iarr); }
      for(j = w - r; j < w; j++){ val += lv - s[li++]; t[ti++] = Math.round(val * iarr); }
    }
  }
  function boxBlurV(s, t, w, h, r){
    var iarr = 1 / (r + r + 1);
    for(var i = 0; i < w; i++){
      var ti = i, li = ti, ri = ti + r * w;
      var fv = s[ti], lv = s[ti + w * (h - 1)], val = (r + 1) * fv, j;
      for(j = 0; j < r; j++) val += s[ti + j * w];
      for(j = 0; j <= r; j++){ val += s[ri] - fv; t[ti] = Math.round(val * iarr); ri += w; ti += w; }
      for(j = r + 1; j < h - r; j++){ val += s[ri] - s[li]; t[ti] = Math.round(val * iarr); li += w; ri += w; ti += w; }
      for(j = h - r; j < h; j++){ val += lv - s[li]; t[ti] = Math.round(val * iarr); li += w; ti += w; }
    }
  }
  // Гауссово размытие тремя проходами «коробочного» (по яркости, 8 бит — экономит память при сохранении большого фото).
  function gaussBlur(src, w, h, sigma){
    var out = new Uint8Array(src), tmp = new Uint8Array(src.length);
    var rMax = Math.max(0, (Math.min(w, h) - 1) >> 1);
    var sizes = boxesForGauss(sigma, 3);
    for(var i = 0; i < 3; i++){
      var r = Math.min(rMax, (sizes[i] - 1) >> 1);
      if(r < 1) continue;
      boxBlurH(out, tmp, w, h, r);
      boxBlurV(tmp, out, w, h, r);
    }
    return out;
  }
  function ensureBlurs(B, P){
    var longSide = Math.max(B.w, B.h);
    if(P.sharpness && !B.bs) B.bs = gaussBlur(B.L, B.w, B.h, Math.max(0.7, longSide * 0.0007));
    if(P.structure && !B.bm) B.bm = gaussBlur(B.L, B.w, B.h, Math.max(3, longSide * 0.006));
    if(P.ambiance && !B.bl) B.bl = gaussBlur(B.L, B.w, B.h, Math.max(8, longSide * 0.03));
  }

  // ---------------------------------------------------------------- обработка цвета и резкости
  function smooth(a, b, x){ var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  var W_HI = new Float32Array(256), W_LO = new Float32Array(256), W_MID = new Float32Array(256);
  (function(){
    for(var i = 0; i < 256; i++){
      var x = i / 255;
      W_HI[i] = smooth(0.45, 1, x);
      W_LO[i] = 1 - smooth(0, 0.55, x);
      W_MID[i] = 1 - 0.7 * Math.pow(Math.abs(2 * x - 1), 2);
    }
  })();

  function isIdentity(P){
    for(var k in P) if(P.hasOwnProperty(k) && P[k] !== 0) return false;
    return true;
  }

  // Таблица яркости и контраста для одного канала: вход 0..255 -> выход 0..1.
  function buildLut(P){
    var lut = new Float32Array(256);
    var gam = P.brightness ? Math.pow(2, -P.brightness / 100 * 0.85) : 1;
    var cp = P.contrast > 0 ? P.contrast / 100 * 1.25 : 0;
    var cn = P.contrast < 0 ? 1 + P.contrast / 100 * 0.6 : 1;
    for(var i = 0; i < 256; i++){
      var x = i / 255;
      if(gam !== 1) x = Math.pow(x, gam);
      if(cp){ var s = x * x * (3 - 2 * x); x = x + (s - x) * cp; }
      else if(cn !== 1) x = 0.5 + (x - 0.5) * cn;
      lut[i] = clamp(x, 0, 1);
    }
    return lut;
  }

  // B.src -> B.out с параметрами P. noBlur — не считать новые размытые копии (резкость/структура/атмосфера берутся
  // только если уже посчитаны): так горизонт можно крутить без задержек, а детали дорисовываются после паузы.
  function applyPipeline(B, P, noBlur){
    var s = B.src.data, o = B.out.data;
    if(isIdentity(P)){ o.set(s); return; }
    if(!noBlur) ensureBlurs(B, P);
    var n = B.w * B.h, L = B.L;
    var lut = buildLut(P);
    var bs = P.sharpness ? B.bs : null, bm = P.structure ? B.bm : null, bl = P.ambiance ? B.bl : null;
    var hiK = P.highlights / 100 * 0.4;
    var shK = P.shadows / 100 * 0.4 + Math.max(0, P.ambiance) / 100 * 0.08;
    var warm = P.warmth / 100, wr = 1 + warm * 0.16, wb = 1 - warm * 0.16;
    var sat = Math.max(0, 1 + P.saturation / 100 + P.ambiance / 100 * 0.3), doSat = Math.abs(sat - 1) > 0.001;
    var kL = (P.ambiance > 0 ? P.ambiance * 0.9 : P.ambiance * 0.8) / 100 / 255;
    var kM = (P.structure > 0 ? P.structure * 1.3 : P.structure * 0.9) / 100 / 255;
    var kS = P.sharpness * 1.6 / 100 / 255;
    var doDetail = !!(bs || bm || bl);
    for(var i = 0, j = 0; i < n; i++, j += 4){
      var l = L[i];
      var r = lut[s[j]], g = lut[s[j + 1]], b = lut[s[j + 2]];
      var t = hiK * W_HI[l] + shK * W_LO[l];
      r = (r + t) * wr; g = g + t; b = (b + t) * wb;
      if(doSat){
        var gray = 0.299 * r + 0.587 * g + 0.114 * b;
        r = gray + (r - gray) * sat; g = gray + (g - gray) * sat; b = gray + (b - gray) * sat;
      }
      if(doDetail){
        var dd = 0;
        if(bl) dd += kL * (l - bl[i]);
        if(bm) dd += kM * W_MID[l] * (l - bm[i]);
        if(bs) dd += kS * (l - bs[i]);
        r += dd; g += dd; b += dd;
      }
      o[j] = (r < 0 ? 0 : (r > 1 ? 255 : r * 255 + 0.5)) | 0;
      o[j + 1] = (g < 0 ? 0 : (g > 1 ? 255 : g * 255 + 0.5)) | 0;
      o[j + 2] = (b < 0 ? 0 : (b > 1 ? 255 : b * 255 + 0.5)) | 0;
      o[j + 3] = s[j + 3];
    }
  }

  // ---------------------------------------------------------------- показ на экране
  function normCrop(d){
    if(!d) return null;
    if(d.w >= 0.999 && d.h >= 0.999) return null;
    return { x: d.x, y: d.y, w: d.w, h: d.h };
  }
  function viewCrop(){ return S.mode === "crop" ? null : S.crop; } // пока открыта обрезка, показываем кадр целиком

  function getBundle(crop){
    var key = S.rot + "|" + S.angle.toFixed(2) + "|" + (crop ? [crop.x, crop.y, crop.w, crop.h].map(function(v){ return v.toFixed(4); }).join(",") : "full");
    if(S.bundle && S.bundle.key === key) return S.bundle;
    S.bundle = null; // освобождаем прежнюю копию до создания новой
    var B = makeBundle(buildFrame(PREVIEW_MAX, crop, null));
    B.key = key;
    S.bundle = B;
    return B;
  }

  function render(){
    if(!S || !S.img) return;
    var cv = q("pePreview");
    if(!cv) return;
    var B = getBundle(viewCrop());
    var changed = (cv.width !== B.w || cv.height !== B.h || !S.view);
    if(changed){
      cv.width = B.w;
      cv.height = B.h;
      S.view = { w: B.w, h: B.h };
      Z.z = 1; Z.tx = 0; Z.ty = 0;
    }
    applyPipeline(B, S.p, S.quick);
    cv.getContext("2d").putImageData(B.out, 0, 0);
    if(changed || !fit.w) layoutStage();
    else updateOverlay();
  }
  function requestRender(){
    if(rafId) return;
    rafId = requestAnimationFrame(function(){ rafId = 0; render(); });
  }

  // ---------------------------------------------------------------- раскладка, зум
  // высота, занятая кнопками снизу
  function bottomInset(st){
    var row = st.parentNode.parentNode.querySelector(".mdeditor-fab-row");
    var need = ((row && row.offsetHeight) || 31) + 16 + PANEL_RESERVE;
    return Math.min(need, Math.round(st.clientHeight * 0.5));
  }
  function layoutStage(){
    var st = q("peStage"), cv = q("pePreview");
    if(!st || !cv || !S || !S.view) return;
    var sw = st.clientWidth, sh = st.clientHeight;
    if(!sw || !sh) return;
    var free = sh - bottomInset(st);
    var sc = Math.min(sw / S.view.w, free / S.view.h);
    fit.w = S.view.w * sc;
    fit.h = S.view.h * sc;
    fit.x = (sw - fit.w) / 2;
    fit.y = (free - fit.h) / 2;
    cv.style.left = fit.x + "px";
    cv.style.top = fit.y + "px";
    cv.style.width = fit.w + "px";
    cv.style.height = fit.h + "px";
    applyZoom();
  }
  function clampAxis(t, f, len, size){
    var z = Z.z;
    if(len * z <= size) return size / 2 - z * (f + len / 2);
    var a = t + z * f, b = t + z * (f + len);
    if(a > 0) t -= a;
    if(b < size) t += size - b;
    return t;
  }
  function applyZoom(){
    var st = q("peStage"), layer = q("peLayer");
    if(!st || !layer) return;
    Z.z = clamp(Z.z, MIN_Z, MAX_Z);
    Z.tx = clampAxis(Z.tx, fit.x, fit.w, st.clientWidth);
    Z.ty = clampAxis(Z.ty, fit.y, fit.h, st.clientHeight - bottomInset(st));
    var tr = (Z.z === 1 && Math.abs(Z.tx) < 0.5 && Math.abs(Z.ty) < 0.5) ? "" : "translate(" + Z.tx.toFixed(1) + "px," + Z.ty.toFixed(1) + "px) scale(" + Z.z.toFixed(4) + ")";
    layer.style.webkitTransform = tr;
    layer.style.transform = tr;
    updateOverlay();
  }
  function toNorm(p){ return { x: ((p.x - Z.tx) / Z.z - fit.x) / fit.w, y: ((p.y - Z.ty) / Z.z - fit.y) / fit.h }; }
  function fromNorm(n){ return { x: Z.tx + Z.z * (fit.x + n.x * fit.w), y: Z.ty + Z.z * (fit.y + n.y * fit.h) }; }
  function zoomAt(p, nz){
    nz = clamp(nz, MIN_Z, MAX_Z);
    var lx = (p.x - Z.tx) / Z.z, ly = (p.y - Z.ty) / Z.z;
    Z.z = nz; Z.tx = p.x - nz * lx; Z.ty = p.y - nz * ly;
    applyZoom();
  }

  // рамка обрезки, сетка горизонта, значок масштаба — поверх слоя, в координатах экрана
  function updateOverlay(){
    var crop = q("peCrop"), grid = q("peGrid"), badge = q("peBadge");
    if(!crop || !grid) return;
    var has = !!(S && S.img && S.view && fit.w);
    if(has && S.mode === "crop" && S.draft){
      var a = fromNorm({ x: S.draft.x, y: S.draft.y }), b = fromNorm({ x: S.draft.x + S.draft.w, y: S.draft.y + S.draft.h });
      crop.style.left = a.x + "px"; crop.style.top = a.y + "px";
      crop.style.width = (b.x - a.x) + "px"; crop.style.height = (b.y - a.y) + "px";
      crop.style.display = "block";
      crop.classList.toggle("locked", S.aspect !== "free");
    } else crop.style.display = "none";
    if(has && S.mode === "straighten"){
      var g0 = fromNorm({ x: 0, y: 0 }), g1 = fromNorm({ x: 1, y: 1 });
      grid.style.left = g0.x + "px"; grid.style.top = g0.y + "px";
      grid.style.width = (g1.x - g0.x) + "px"; grid.style.height = (g1.y - g0.y) + "px";
      grid.style.display = "block";
    } else grid.style.display = "none";
    if(badge){
      var zoomed = has && Z.z > 1.02;
      badge.style.display = zoomed ? "block" : "none";
      if(zoomed) badge.textContent = Math.round(Z.z * 100) + "%";
    }
  }

  // ---------------------------------------------------------------- обрезка
  function aspectRatio(a){
    if(a === "free") return null;
    if(a === "orig"){ var fd = frameDims(); return fd.w / fd.h; }
    var p = a.split(":");
    return parseFloat(p[0]) / parseFloat(p[1]);
  }
  function startCrop(){
    S.draft = S.crop ? { x: S.crop.x, y: S.crop.y, w: S.crop.w, h: S.crop.h } : { x: 0, y: 0, w: 1, h: 1 };
  }
  function commitCrop(){
    S.crop = normCrop(S.draft);
    S.draft = null;
  }
  function setAspect(a){
    S.aspect = a;
    var ar = aspectRatio(a), d = S.draft;
    if(ar && d){
      var fd = frameDims(), w, h;
      if(fd.w / fd.h > ar){ h = 1; w = ar * fd.h / fd.w; } else { w = 1; h = fd.w / (ar * fd.h); }
      var cx = d.x + d.w / 2, cy = d.y + d.h / 2;
      d.w = w; d.h = h;
      d.x = clamp(cx - w / 2, 0, 1 - w);
      d.y = clamp(cy - h / 2, 0, 1 - h);
    }
    renderPanel();
    updateOverlay();
  }
  function rotate90(){
    S.rot = (S.rot + 1) % 4;
    S.crop = null;
    startCrop();
    S.bundle = null; S.view = null;
    if(S.aspect !== "free") setAspect(S.aspect);
    render();
    renderPanel();
  }
  function resetCropFrame(){
    S.draft = { x: 0, y: 0, w: 1, h: 1 };
    if(S.aspect !== "free") setAspect(S.aspect); else updateOverlay();
  }

  // Какая часть рамки под пальцем: угол (tl,tr,bl,br), сторона (t,b,l,r), «внутри» (move) или ничего.
  function hitCrop(p){
    var d = S.draft;
    var a = fromNorm({ x: d.x, y: d.y }), b = fromNorm({ x: d.x + d.w, y: d.y + d.h });
    var R = 30, best = null, bestD = R;
    var cs = [["tl", a.x, a.y], ["tr", b.x, a.y], ["bl", a.x, b.y], ["br", b.x, b.y]];
    for(var i = 0; i < cs.length; i++){
      var dd = dist(p, { x: cs[i][1], y: cs[i][2] });
      if(dd < bestD){ bestD = dd; best = cs[i][0]; }
    }
    if(best) return best;
    if(S.aspect === "free"){
      var E = 24;
      if(p.x > a.x && p.x < b.x){
        if(Math.abs(p.y - a.y) <= E) return "t";
        if(Math.abs(p.y - b.y) <= E) return "b";
      }
      if(p.y > a.y && p.y < b.y){
        if(Math.abs(p.x - a.x) <= E) return "l";
        if(Math.abs(p.x - b.x) <= E) return "r";
      }
    }
    if(p.x >= a.x && p.x <= b.x && p.y >= a.y && p.y <= b.y) return "move";
    return null;
  }

  function dragCrop(g, pn){
    var d = S.draft, b0 = g.box0, MIN = 0.04;
    if(g.h === "move"){
      d.x = clamp(b0.x + (pn.x - g.p0.x), 0, 1 - b0.w);
      d.y = clamp(b0.y + (pn.y - g.p0.y), 0, 1 - b0.h);
      return;
    }
    var h = g.h, left = h.indexOf("l") >= 0, right = h.indexOf("r") >= 0, top = h.indexOf("t") >= 0, bottom = h.indexOf("b") >= 0;
    var px = clamp(pn.x, 0, 1), py = clamp(pn.y, 0, 1);
    var x1 = b0.x, y1 = b0.y, x2 = b0.x + b0.w, y2 = b0.y + b0.h;
    var ar = aspectRatio(S.aspect);
    if(!ar){
      if(left) x1 = Math.min(px, x2 - MIN);
      if(right) x2 = Math.max(px, x1 + MIN);
      if(top) y1 = Math.min(py, y2 - MIN);
      if(bottom) y2 = Math.max(py, y1 + MIN);
      d.x = x1; d.y = y1; d.w = x2 - x1; d.h = y2 - y1;
      return;
    }
    // пропорции закреплены: тянем только за углы, противоположный угол неподвижен
    var fd = frameDims();
    var ax = left ? x2 : x1, ay = top ? y2 : y1;
    var sx = left ? -1 : 1, sy = top ? -1 : 1;
    var wpx = Math.max(0, (px - ax) * sx) * fd.w, hpx = Math.max(0, (py - ay) * sy) * fd.h;
    var w = Math.max(wpx, hpx * ar);
    var maxW = (sx > 0 ? 1 - ax : ax) * fd.w, maxH = (sy > 0 ? 1 - ay : ay) * fd.h;
    if(w > maxW) w = maxW;
    if(w / ar > maxH) w = maxH * ar;
    var minW = MIN * fd.w;
    if(w < minW) w = Math.min(minW, maxW, maxH * ar);
    var nw = w / fd.w, nh = (w / ar) / fd.h;
    d.w = nw; d.h = nh;
    d.x = sx > 0 ? ax : ax - nw;
    d.y = sy > 0 ? ay : ay - nh;
  }

  // ---------------------------------------------------------------- жесты (касания и мышь)
  function bindStage(){
    var st = q("peStage");
    var g = null, lastTouchAt = 0, tap = { t: 0, x: 0, y: 0 };

    function pointsOf(e){
      var r = st.getBoundingClientRect(), out = [];
      for(var i = 0; i < e.touches.length; i++) out.push({ x: e.touches[i].clientX - r.left, y: e.touches[i].clientY - r.top });
      return out;
    }
    function mouseP(e){ var r = st.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function mid(a, b){ return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

    function begin(p){
      if(!S || !S.img){ g = null; return; }
      if(p.length >= 2){
        var c = mid(p[0], p[1]);
        g = { type: "zoom", d0: Math.max(10, dist(p[0], p[1])), z0: Z.z, lx: (c.x - Z.tx) / Z.z, ly: (c.y - Z.ty) / Z.z };
        return;
      }
      var pt = p[0];
      if(S.mode === "crop" && S.draft){
        var hh = hitCrop(pt);
        if(hh){
          g = { type: "crop", h: hh, p0: toNorm(pt), box0: { x: S.draft.x, y: S.draft.y, w: S.draft.w, h: S.draft.h } };
          return;
        }
      }
      g = { type: "pan", sx: pt.x, sy: pt.y, tx0: Z.tx, ty0: Z.ty, moved: false, t0: Date.now() };
    }
    function move(p){
      if(!g) return;
      if(g.type === "zoom" && p.length >= 2){
        var c = mid(p[0], p[1]), nz = clamp(g.z0 * dist(p[0], p[1]) / g.d0, MIN_Z, MAX_Z);
        Z.z = nz; Z.tx = c.x - nz * g.lx; Z.ty = c.y - nz * g.ly;
        applyZoom();
      } else if(g.type === "pan" && p.length === 1){
        var dx = p[0].x - g.sx, dy = p[0].y - g.sy;
        if(!g.moved && Math.abs(dx) + Math.abs(dy) > 8) g.moved = true;
        if(Z.z > 1.001){ Z.tx = g.tx0 + dx; Z.ty = g.ty0 + dy; applyZoom(); }
      } else if(g.type === "crop" && p.length === 1){
        dragCrop(g, toNorm(p[0]));
        updateOverlay();
      }
    }
    function finishPan(pt){
      // короткое касание без сдвига: двойное — переключает зум 100% / 250%
      if(!g || g.type !== "pan" || g.moved || S.mode === "crop") return;
      var now = Date.now();
      if(now - g.t0 > 300) return;
      if(now - tap.t < 350 && dist(tap, pt) < 40){
        tap.t = 0;
        if(Z.z > 1.05){ Z.z = 1; Z.tx = 0; Z.ty = 0; applyZoom(); } else zoomAt(pt, 2.5);
      } else { tap.t = now; tap.x = pt.x; tap.y = pt.y; }
    }

    st.addEventListener("touchstart", function(e){
      lastTouchAt = Date.now();
      if(!S || !S.img) return;
      if(e.touches.length > 2) return;
      if(e.cancelable) e.preventDefault();
      if(e.target && e.target.id === "peBadge"){ g = null; Z.z = 1; Z.tx = 0; Z.ty = 0; applyZoom(); return; }
      begin(pointsOf(e));
    }, { passive: false });
    st.addEventListener("touchmove", function(e){
      lastTouchAt = Date.now();
      if(e.cancelable) e.preventDefault();
      move(pointsOf(e));
    }, { passive: false });
    function touchDone(e){
      lastTouchAt = Date.now();
      if(e.touches && e.touches.length === 1 && g && g.type === "zoom"){
        // остался один палец — дальше он сдвигает фото
        var r = st.getBoundingClientRect(), t0 = e.touches[0];
        var pt = { x: t0.clientX - r.left, y: t0.clientY - r.top };
        g = { type: "pan", sx: pt.x, sy: pt.y, tx0: Z.tx, ty0: Z.ty, moved: true, t0: 0 };
        return;
      }
      if(e.touches && e.touches.length > 0) return;
      if(g && g.type === "pan" && e.changedTouches && e.changedTouches.length){
        var rr = st.getBoundingClientRect(), ct = e.changedTouches[0];
        finishPan({ x: ct.clientX - rr.left, y: ct.clientY - rr.top });
      }
      g = null;
    }
    st.addEventListener("touchend", touchDone, { passive: true });
    st.addEventListener("touchcancel", function(){ lastTouchAt = Date.now(); g = null; }, { passive: true });

    // колесо мыши (компьютер): масштаб вокруг указателя
    st.addEventListener("wheel", function(e){
      if(!S || !S.img) return;
      if(e.cancelable) e.preventDefault();
      // щипок тачпада (ctrlKey) шлёт много мелких шагов — масштаб по величине шага
      zoomAt(mouseP(e), Z.z * (e.ctrlKey ? Math.exp(-Math.max(-30, Math.min(30, e.deltaY)) * 0.01) : (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    }, { passive: false });

    // мышь; эмулированные после касания события игнорируем
    st.addEventListener("mousedown", function(e){
      if(Date.now() - lastTouchAt < 700 || e.button !== 0) return;
      if(!S || !S.img) return;
      e.preventDefault();
      if(e.target && e.target.id === "peBadge"){ Z.z = 1; Z.tx = 0; Z.ty = 0; applyZoom(); return; }
      begin([mouseP(e)]);
      function mm(ev){ move([mouseP(ev)]); }
      function mu(ev){
        document.removeEventListener("mousemove", mm, false);
        document.removeEventListener("mouseup", mu, false);
        finishPan(mouseP(ev));
        g = null;
      }
      document.addEventListener("mousemove", mm, false);
      document.addEventListener("mouseup", mu, false);
    }, false);
  }

  // ---------------------------------------------------------------- панель инструмента
  function getVal(key){ return key === "angle" ? S.angle : S.p[key]; }
  function setVal(key, v){ if(key === "angle") S.angle = v; else S.p[key] = v; }
  function fmtVal(key){
    var v = getVal(key);
    if(key === "angle") return (v > 0 ? "+" : "") + v.toFixed(1) + "°";
    if(key === "sharpness") return String(Math.round(v));
    return (v > 0 ? "+" : "") + Math.round(v);
  }
  function rowHtml(key, label, min, max, step){
    return '<div class="pe-row">' +
      (label ? '<span class="pe-lab" title="' + label + '">' + PI[key] + '</span>' : '') +
      '<input type="range" class="pe-range" data-k="' + key + '" aria-label="' + paramName(key) + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + getVal(key) + '">' +
      ibHtml("data-r", key, "Сбросить", ICON.reset) +
    '</div>';
  }
  function paramName(key){
    if(NAMES[key]) return NAMES[key];
    for(var i = 0; i < TUNE.length; i++) if(TUNE[i][0] === key) return TUNE[i][1];
    return key;
  }
  function tipValue(key){ tip(paramName(key) + "  " + fmtVal(key)); }

  function renderPanel(){
    var panel = q("peControls");
    if(!panel) return;
    if(!S || !S.img){ panel.innerHTML = ""; return; }
    var html = "", i;
    if(S.mode === "tune"){
      html = '<div class="pe-btns">';
      for(i = 0; i < TUNE.length; i++){
        var k = TUNE[i][0];
        html += ibHtml("data-t", k, TUNE[i][1], PI[k], (S.tuneKey === k ? " pressed" : "") + (S.p[k] !== 0 ? " mod" : ""));
      }
      html += '</div>' + rowHtml(S.tuneKey, "", -100, 100, 1);
    } else if(S.mode === "sharpen"){
      html = rowHtml("structure", "Структура", -100, 100, 1) + rowHtml("sharpness", "Резкость", 0, 100, 1);
    } else if(S.mode === "straighten"){
      html = rowHtml("angle", "Угол", -45, 45, 0.1);
    } else if(S.mode === "crop"){
      html = '<div class="pe-btns">';
      for(i = 0; i < ASPECTS.length; i++) html += ibHtml("data-a", ASPECTS[i][0], ASPECTS[i][1], PI[ASPECTS[i][0]], S.aspect === ASPECTS[i][0] ? " pressed" : "");
      html += '</div><div class="pe-btns">' +
        ibHtml("data-act", "rot", "Повернуть на 90°", PI.rotate) +
        ibHtml("data-act", "full", "Сбросить рамку", ICON.reset) +
        ibHtml("data-act", "apply", "Применить", PI.apply, " pressed") + '</div>';
    }
    panel.innerHTML = html;
  }

  function bindPanel(){
    var panel = q("pePanel");
    panel.addEventListener("input", function(e){
      var el = e.target;
      if(!S || !el || !el.getAttribute || !el.classList.contains("pe-range")) return;
      var key = el.getAttribute("data-k");
      setVal(key, parseFloat(el.value));
      tipValue(key);
      if(S.mode === "tune"){
        var chip = panel.querySelector('[data-t="' + key + '"]');
        if(chip) chip.classList.toggle("mod", S.p[key] !== 0);
      }
      if(key === "angle"){
        // пока бегунок движется — без тяжёлого пересчёта деталей; через паузу дорисовываем
        S.quick = true;
        clearTimeout(quickTimer);
        quickTimer = setTimeout(function(){ if(S){ S.quick = false; requestRender(); } }, 350);
      }
      requestRender();
    });
    panel.addEventListener("click", function(e){
      if(!S) return;
      var el = e.target;
      while(el && el !== panel && !(el.getAttribute && (el.getAttribute("data-t") || el.getAttribute("data-a") || el.getAttribute("data-act") || el.getAttribute("data-r")))) el = el.parentNode;
      if(!el || el === panel) return;
      var v;
      if((v = el.getAttribute("data-t"))){ S.tuneKey = v; renderPanel(); tipValue(v); }
      else if((v = el.getAttribute("data-a"))){ tip(el.title); setAspect(v); }
      else if((v = el.getAttribute("data-r"))){
        setVal(v, 0);
        renderPanel();
        requestRender();
        tipValue(v);
      } else if((v = el.getAttribute("data-act"))){
        tip(el.title);
        if(v === "rot") rotate90();
        else if(v === "full") resetCropFrame();
        else if(v === "apply"){ setMode("tune"); }
      }
    });
  }

  // ---------------------------------------------------------------- режимы, кнопки нижнего ряда
  var TOOL_BTNS = { tune: "peToolTune", sharpen: "peToolSharpen", crop: "peToolCrop", straighten: "peToolLevel" };

  function setMode(m){
    if(!S || !S.img) return;
    if(S.mode === m) return;
    if(S.mode === "crop") commitCrop();
    S.mode = m;
    S.quick = false;
    if(m === "crop"){ S.aspect = "free"; startCrop(); Z.z = 1; Z.tx = 0; Z.ty = 0; applyZoom(); } // рамка целиком над кнопками
    syncUi();
    render();
    tip(TOOL_NAMES[m]);
  }

  function syncUi(){
    var has = !!(S && S.img), k;
    for(k in TOOL_BTNS){
      var b = q(TOOL_BTNS[k]);
      if(!b) continue;
      b.disabled = !has;
      b.classList.toggle("pressed", has && S.mode === k);
    }
    var sb = q("peSaveBtn");
    if(sb) sb.disabled = !has || !!(S && S.saving);
    var hint = q("peHint"), cv = q("pePreview");
    if(hint) hint.style.display = has ? "none" : "block";
    if(cv) cv.style.display = has ? "block" : "none";
    renderPanel();
    updateOverlay();
  }

  // ---------------------------------------------------------------- открытие и сохранение файла
  function loadFile(f){
    if(!f) return;
    toast("Загружаю…", 0);
    var url = URL.createObjectURL(f), img = new Image();
    img.onload = function(){
      if(!(img.naturalWidth > 0 && img.naturalHeight > 0)){ img.onerror(); return; }
      if(S && S.url) URL.revokeObjectURL(S.url);
      S = {
        img: img, url: url, name: f.name || "photo", isJpeg: isJpegFile(f),
        W: img.naturalWidth, H: img.naturalHeight,
        rot: 0, angle: 0, crop: null, draft: null, aspect: "free",
        mode: "tune", tuneKey: "brightness", p: defaultParams(),
        bundle: null, view: null, saving: false, quick: false
      };
      Z.z = 1; Z.tx = 0; Z.ty = 0; fit.w = 0;
      toast("");
      syncUi();
      render();
    };
    img.onerror = function(){
      URL.revokeObjectURL(url);
      toast("Не удалось прочитать изображение.", 5000);
    };
    img.src = url;
  }

  function doSave(){
    if(!S || !S.img || S.saving) return;
    S.saving = true;
    syncUi();
    toast("Сохраняю…", 0);
    var jpeg = S.isJpeg, name = baseName(S.name) + "_edit" + (jpeg ? ".jpg" : ".png");
    var crop = (S.mode === "crop" && S.draft) ? normCrop(S.draft) : S.crop;
    var P = {}, key;
    for(key in S.p) if(S.p.hasOwnProperty(key)) P[key] = S.p[key];
    function fail(e){
      if(S) S.saving = false;
      syncUi();
      toast("Не удалось сохранить" + (e && e.message ? ": " + e.message : "."), 6000);
    }
    // шаги разнесены по таймерам, чтобы экран успевал показать «Сохраняю…» и не замирал на весь расчёт
    setTimeout(function(){
      try{
        var cv = buildFrame(EXPORT_MAX, crop, jpeg ? "#ffffff" : null);
        var B = makeBundle(cv);
        setTimeout(function(){
          try{
            applyPipeline(B, P);
            cv.getContext("2d").putImageData(B.out, 0, 0);
            var w = cv.width, h = cv.height;
            B = null;
            cv.toBlob(function(blob){
              if(!blob){ fail(); return; }
              downloadFile(blob, name);
              if(S) S.saving = false;
              syncUi();
              toast("Готово: " + name + " (" + w + "×" + h + " px)", 5000);
            }, jpeg ? "image/jpeg" : "image/png", 0.92);
          }catch(e2){ fail(e2); }
        }, 30);
      }catch(e1){ fail(e1); }
    }, 30);
  }

  // ---------------------------------------------------------------- вкладка
  function btnHtml(id, title, icon){
    return '<button type="button" class="mdeditor-fab-btn" id="' + id + '" title="' + title + '">' + icon + '</button>';
  }

  function renderSettingsTabPhotoEdit(){
    var c = q("settingsTabContent");
    if(!c) return;
    ensureStyle();
    if(ro){ try{ ro.disconnect(); }catch(e0){} ro = null; }
    fit.w = 0;
    Z.z = 1; Z.tx = 0; Z.ty = 0;
    if(S){ S.view = null; S.bundle = null; }
    c.innerHTML =
      '<div class="pe-root" id="peRoot">' +
        '<div class="pe-stage" id="peStage">' +
          '<div class="pe-layer" id="peLayer"><canvas class="pe-canvas" id="pePreview"></canvas></div>' +
          '<div class="pe-grid" id="peGrid"></div>' +
          '<div class="pe-crop" id="peCrop"><i class="v" style="left:33.333%"></i><i class="v" style="left:66.666%"></i><i class="h" style="top:33.333%"></i><i class="h" style="top:66.666%"></i>' +
            '<b class="c tl"></b><b class="c tr"></b><b class="c bl"></b><b class="c br"></b><b class="e t"></b><b class="e bt"></b><b class="e l"></b><b class="e r"></b></div>' +
          '<div class="pe-hint" id="peHint">Нажмите, чтобы открыть фото</div>' +
          '<div class="pe-badge" id="peBadge">100%</div>' +
          '<div class="pe-toast" id="peToast"></div>' +
        '</div>' +
        '<div class="pe-panel" id="pePanel"><div class="pe-tip" id="peTip"></div><div id="peControls"></div></div>' +
        '<input type="file" id="peFileInput" accept="image/*" style="display:none;">' +
      '</div>' +
      '<div class="mdeditor-fab-row">' +
        btnHtml("peAttachBtn", "Открыть фото", ICON.clip) +
        btnHtml("peToolTune", "Коррекция: яркость, контраст и другое", ICON.tune) +
        btnHtml("peToolSharpen", "Резкость и структура", ICON.sharp) +
        btnHtml("peToolCrop", "Обрезка", ICON.crop) +
        btnHtml("peToolLevel", "Выравнивание горизонта", ICON.level) +
        btnHtml("peSaveBtn", "Сохранить", ICON.save) +
        '<button type="button" class="mdeditor-fab-btn fullscreen-mode-btn" id="peFullscreenBtn" title="Полноэкранный режим"></button>' +
      '</div>';

    var fileInput = q("peFileInput");
    q("peAttachBtn").addEventListener("click", function(){ fileInput.click(); });
    q("peHint").addEventListener("click", function(){ fileInput.click(); });
    fileInput.addEventListener("change", function(){
      var f = fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
      fileInput.value = "";
      loadFile(f);
    });
    q("peToolTune").addEventListener("click", function(){ setMode("tune"); });
    q("peToolSharpen").addEventListener("click", function(){ setMode("sharpen"); });
    q("peToolCrop").addEventListener("click", function(){ setMode("crop"); });
    q("peToolLevel").addEventListener("click", function(){ setMode("straighten"); });
    q("peSaveBtn").addEventListener("click", doSave);

    var fsb = q("peFullscreenBtn");
    if(deps.handleFullscreenBtnTap && deps.bindTapOrHold){
      var fsOn = deps.getHideStatusBarEnabled ? deps.getHideStatusBarEnabled() : false;
      fsb.innerHTML = fsOn ? deps.FULLSCREEN_MODE_ON_ICON_SVG : deps.FULLSCREEN_MODE_ICON_SVG;
      fsb.title = fsOn ? "Выйти из полноэкранного режима" : "Полноэкранный режим";
      fsb.addEventListener("mousedown", function(ev){ ev.preventDefault(); });
      deps.bindTapOrHold(fsb, function(){
        deps.handleFullscreenBtnTap();
        // окно меняет высоту не сразу — подгоняем картинку под новый размер несколько раз
        [120, 450, 1000].forEach(function(ms){ setTimeout(function(){ if(q("peRoot")) layoutStage(); }, ms); });
      }, function(){});
    } else fsb.style.display = "none";

    bindStage();
    bindPanel();
    syncUi();

    if(typeof ResizeObserver !== "undefined"){
      ro = new ResizeObserver(function(){ if(q("peRoot")) layoutStage(); });
      ro.observe(q("peStage"));
    }
    if(!winBound){
      winBound = true;
      window.addEventListener("resize", function(){ if(q("peRoot")) layoutStage(); });
    }
    if(S && S.img){
      if(S.mode === "crop" && !S.draft) startCrop();
      render();
      setTimeout(function(){ if(q("peRoot")) layoutStage(); }, 60);
    }
  }

  return {
    renderSettingsTabPhotoEdit: renderSettingsTabPhotoEdit
  };
};
