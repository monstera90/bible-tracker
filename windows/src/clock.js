// Версия: 1.1 (24.12)
// 11 стилей плавающих часов для Windows: перенос FloatingClockView.kt на canvas.
// Один и тот же код рисует окно часов (clock.html) и превью в настройках (clock.rs, init_script).
var LTClock = (function () {
  var NAMES = ["Классика","Неон","Жидкие кристаллы","Терминал","Стикер","Флип-табло","Кольцо секунд","Пиксели 8-bit","Тонкая линия","Циферблат","Остров"];
  var BASE = 39, MIN = 100, CAP = 500; // 100 % — высота капсулы острова Windows
  var UI = '"Segoe UI", sans-serif', MONO = 'Consolas, monospace', HAND = '"Segoe Script", cursive', COND = '"Bahnschrift Condensed", "Arial Narrow", sans-serif';
  var SEG = [0x3F,0x06,0x5B,0x4F,0x66,0x6D,0x7D,0x07,0x7F,0x6F];
  function hf(s) { return s === 4 ? 1.12 : s === 5 ? 1.18 : s === 9 ? 1.08 : 1; }
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function time(date, is24) {
    var h = date.getHours(), m = date.getMinutes(), s = date.getSeconds();
    return { h: h, m: m, s: s, H: is24 ? p2(h) : String(h % 12 || 12), M: p2(m), S: p2(s) };
  }
  function font(c, weight, size, family, italic) { c.font = (italic ? "italic " : "") + weight + " " + size + "px " + family; }
  function tw(c, s) { return c.measureText(s).width; }
  function digitW(c) { var m = 0; for (var i = 0; i < 10; i++) m = Math.max(m, tw(c, String(i))); return m; }
  function cellsW(c) { return digitW(c) * 6 + tw(c, ":") * 2; }
  function base(c, cy) { var m = c.measureText("0"); return cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; }
  function cells(c, s, left, cy, cell, colon, total) {
    var w = 0, i;
    for (i = 0; i < s.length; i++) w += s[i] === ":" ? colon : cell;
    var x = left + total - w, by = base(c, cy);
    for (i = 0; i < s.length; i++) {
      var cw = s[i] === ":" ? colon : cell;
      c.fillText(s[i], x + (cw - tw(c, s[i])) / 2, by);
      x += cw;
    }
  }
  function path(c, x, y, w, h, r) {
    var a = typeof r === "number" ? [r, r, r, r] : r; // лв, пв, пн, лн
    var k = function (v) { return Math.max(0, Math.min(v, w / 2, h / 2)); };
    c.beginPath();
    c.moveTo(x + k(a[0]), y);
    c.arcTo(x + w, y, x + w, y + h, k(a[1]));
    c.arcTo(x + w, y + h, x, y + h, k(a[2]));
    c.arcTo(x, y + h, x, y, k(a[3]));
    c.arcTo(x, y, x + w, y, k(a[0]));
    c.closePath();
  }
  function box(c, x, y, w, h, r, color) { path(c, x, y, w, h, r); c.fillStyle = color; c.fill(); }
  function edge(c, x, y, w, h, r, color, lw) { path(c, x, y, w, h, r); c.strokeStyle = color; c.lineWidth = lw; c.stroke(); }
  function rect(c, x, y, w, h, color) { c.fillStyle = color; c.fillRect(x, y, w, h); }
  function circle(c, x, y, r, color) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = color; c.fill(); }

  function lcdDims(h) { var dh = h * 0.6, dw = dh * 0.56, t = dw * 0.19, gap = dw * 0.26; return { dh: dh, dw: dw, t: t, gap: gap, colon: t * 1.4 + gap * 1.2 }; }
  function flipDims(h) { var m = h * 0.1, ch = h - 2 * m; return { m: m, ch: ch, cw: ch * 0.62, inGap: h * 0.05, pair: h * 0.3 }; }

  function width(c, s, h) {
    switch (s) {
      case 0: font(c, 700, h * 0.56, UI); return cellsW(c) + h * 0.84;
      case 1: font(c, 600, h * 0.54, UI); return cellsW(c) + h * 0.9 + 8;
      case 2: var a = lcdDims(h); return h * 0.68 + a.dw * 6 + a.gap * 5 + a.colon * 2;
      case 3: font(c, 700, h * 0.5, MONO); return tw(c, "$ 88:88:88_") + h * 0.7;
      case 4: font(c, 400, h * 0.6, HAND, true); return cellsW(c) + h * 0.9 + 8;
      case 5: var f = flipDims(h); return f.m * 2 + f.cw * 6 + f.inGap * 3 + f.pair * 2;
      case 6: font(c, 700, h * 0.5, UI); return digitW(c) * 4 + tw(c, ":") + h * 0.92 + h * 0.78;
      case 7: font(c, 700, h * 0.5, MONO); return tw(c, "88:88:88") + h * 0.9 + 4;
      case 8:
        font(c, 200, h * 0.6, UI); var big = digitW(c) * 4 + tw(c, ":");
        font(c, 300, h * 0.4, UI); return big + tw(c, ":") + digitW(c) * 2 + h * 0.8;
      case 9: font(c, 700, h * 0.48, UI); return h * 1.68 + cellsW(c);
      default: font(c, 700, h * 0.5, UI); return cellsW(c) + h * 0.9;
    }
  }

  function segDigit(c, x, y, a, digit, lit, ghost) {
    var dw = a.dw, dh = a.dh, t = a.t, r = t / 2, e = t * 0.55, mid = y + dh / 2;
    var mask = digit >= 0 ? SEG[digit] : 0;
    var q = [
      [x + e, y, x + dw - e, y + t], [x + dw - t, y + e, x + dw, mid - e * 0.4], [x + dw - t, mid + e * 0.4, x + dw, y + dh - e],
      [x + e, y + dh - t, x + dw - e, y + dh], [x, mid + e * 0.4, x + t, y + dh - e], [x, y + e, x + t, mid - e * 0.4],
      [x + e, mid - t / 2, x + dw - e, mid + t / 2]
    ];
    for (var i = 0; i < 7; i++) box(c, q[i][0], q[i][1], q[i][2] - q[i][0], q[i][3] - q[i][1], r, (mask >> i) & 1 ? lit : ghost);
  }

  var DRAW = [
    function classic(c, w, h, t, o) {
      box(c, 0, 0, w, h, h / 2, o.night ? "#000" : "#fff");
      edge(c, 0.5, 0.5, w - 1, h - 1, (h - 1) / 2, o.night ? "rgba(255,255,255,.376)" : "rgba(0,0,0,.282)", 1);
      font(c, 700, h * 0.56, UI); c.fillStyle = o.night ? "#fff" : "#111";
      cells(c, t.H + ":" + t.M + ":" + t.S, h * 0.42, h / 2, digitW(c), tw(c, ":"), w - h * 0.84);
    },
    function neon(c, w, h, t, o) {
      var m = 3.5, r = (h - 2 * m) * 0.34;
      box(c, m, m, w - 2 * m, h - 2 * m, r, "rgb(10,6,32)");
      c.shadowColor = "rgb(255,40,200)"; c.shadowBlur = 6.4 * o.dpr;
      edge(c, m, m, w - 2 * m, h - 2 * m, r, "rgb(255,40,200)", 1.6);
      c.shadowBlur = 0;
      edge(c, m, m, w - 2 * m, h - 2 * m, r, "rgb(255,150,235)", 1);
      font(c, 600, h * 0.54, UI); c.fillStyle = "rgb(120,255,245)";
      c.shadowColor = "rgb(0,240,255)"; c.shadowBlur = 8 * o.dpr;
      var pad = m + h * 0.3;
      cells(c, t.H + ":" + t.M + ":" + t.S, pad, h / 2, digitW(c), tw(c, ":"), w - 2 * pad);
    },
    function lcd(c, w, h, t) {
      var ink = "rgb(32,44,28)", ghost = "rgba(32,44,28,.118)", a = lcdDims(h);
      box(c, 0, 0, w, h, 4, "rgb(172,188,146)");
      edge(c, 1, 1, w - 2, h - 2, 3.5, "rgb(70,82,58)", 2);
      c.transform(1, 0, -0.14, 1, 0, 0); c.translate(0.14 * h / 2, 0);
      var x = h * 0.34, top = (h - a.dh) / 2, d = (t.H.length < 2 ? " " : "") + t.H + t.M + t.S;
      for (var i = 0; i < 6; i++) {
        segDigit(c, x, top, a, d[i] === " " ? -1 : +d[i], ink, ghost);
        x += a.dw + a.gap;
        if (i === 1 || i === 3) {
          var sz = a.t * 1.4, cx = x + (a.colon - a.gap) / 2 - sz / 2, col = t.s % 2 === 0 ? ink : ghost;
          rect(c, cx, top + a.dh * 0.3 - sz / 2, sz, sz, col);
          rect(c, cx, top + a.dh * 0.7 - sz / 2, sz, sz, col);
          x += a.colon;
        }
      }
    },
    function terminal(c, w, h, t) {
      box(c, 0, 0, w, h, 3, "rgb(4,12,6)");
      edge(c, 0.5, 0.5, w - 1, h - 1, 2.5, "rgb(0,150,55)", 1);
      font(c, 700, h * 0.5, MONO);
      var by = base(c, h / 2), x0 = h * 0.35, text = t.H + ":" + t.M + ":" + t.S, px = x0 + tw(c, "$ ");
      c.fillStyle = "rgba(70,255,110,.59)"; c.fillText("$ ", x0, by);
      c.fillStyle = "rgb(70,255,110)"; c.fillText(text, px, by);
      if (t.s % 2 === 0) { var cw = tw(c, "0"); rect(c, px + tw(c, text) + cw * 0.15, h / 2 - h * 0.24, cw * 0.75, h * 0.48, "rgb(70,255,110)"); }
      for (var y = 1; y < h; y += 3) rect(c, 1, y, w - 2, 1, "rgba(0,0,0,.133)");
    },
    function sticker(c, w, h, t) {
      var m = 3.5, l = m, top = m, r = w - m, b = h - m, fold = h * 0.26;
      c.translate(w / 2, h / 2); c.rotate(-2.2 * Math.PI / 180); c.translate(-w / 2, -h / 2);
      box(c, m + 1, m + 1.6, w - 2 * m - 0.5, h - 2 * m, 2, "rgba(0,0,0,.275)");
      var poly = function (p, color) { c.beginPath(); c.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fillStyle = color; c.fill(); };
      poly([l, top, r, top, r, b - fold, r - fold, b, l, b], "rgb(255,232,110)");
      poly([r, b - fold, r - fold, b, r - fold, b - fold], "rgb(214,186,60)");
      c.save(); c.translate(w * 0.5, top); c.rotate(-3 * Math.PI / 180);
      rect(c, -h * 0.55, -h * 0.1, h * 1.1, h * 0.22, "rgba(235,235,235,.59)");
      c.restore();
      font(c, 400, h * 0.6, HAND, true); c.fillStyle = "rgb(28,48,130)";
      cells(c, t.H + ":" + t.M + ":" + t.S, l + h * 0.15, h * 0.55, digitW(c), tw(c, ":"), r - l - h * 0.3);
    },
    function flip(c, w, h, t) {
      var a = flipDims(h), d = p2(+t.H) + t.M + t.S, x = a.m, mid = h / 2;
      box(c, 0, 0, w, h, h * 0.2, "rgb(18,18,20)");
      font(c, 700, a.ch * 0.78, COND);
      for (var i = 0; i < 6; i++) {
        var g = c.createLinearGradient(0, a.m, 0, a.m + a.ch);
        g.addColorStop(0, "rgb(70,70,74)"); g.addColorStop(1, "rgb(38,38,41)");
        box(c, x, a.m, a.cw, a.ch, a.ch * 0.14, g);
        c.fillStyle = "rgb(244,244,238)"; c.fillText(d[i], x + (a.cw - tw(c, d[i])) / 2, base(c, mid));
        rect(c, x, mid - 0.5, a.cw, 1, "rgb(8,8,9)");
        rect(c, x - 0.5, mid - 1.5, 1.5, 3, "rgb(8,8,9)");
        rect(c, x + a.cw - 1, mid - 1.5, 1.5, 3, "rgb(8,8,9)");
        x += a.cw;
        if (i === 1 || i === 3) {
          circle(c, x + a.pair / 2, mid - a.ch * 0.17, 1.5, "rgb(230,120,40)");
          circle(c, x + a.pair / 2, mid + a.ch * 0.17, 1.5, "rgb(230,120,40)");
          x += a.pair;
        } else if (i % 2 === 0) x += a.inGap;
      }
    },
    function ring(c, w, h, t) {
      var g = c.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, "rgb(110,40,200)"); g.addColorStop(1, "rgb(255,110,60)");
      box(c, 0, 0, w, h, h / 2, g);
      font(c, 700, h * 0.5, UI); c.fillStyle = "#fff";
      var cell = digitW(c), colon = tw(c, ":");
      cells(c, t.H + ":" + t.M, h * 0.42, h / 2, cell, colon, cell * 4 + colon);
      var ringD = h * 0.78, cx = w - h * 0.3 - ringD / 2, cy = h / 2, sw = Math.max(2, h * 0.09), rr = ringD / 2 - sw / 2;
      c.lineWidth = sw; c.lineCap = "round";
      c.strokeStyle = "rgba(255,255,255,.314)"; c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2); c.stroke();
      var sweep = (t.s === 0 ? 4 : t.s * 6) * Math.PI / 180;
      c.strokeStyle = "#fff"; c.beginPath(); c.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + sweep); c.stroke();
      font(c, 700, ringD * 0.38, UI); var sc = digitW(c);
      cells(c, t.S, cx - sc, cy, sc, 0, sc * 2);
    },
    function pixel(c, w, h, t) {
      var u = 2;
      var px = function (l, top, r, b, color) { rect(c, l + u, top, r - l - 2 * u, b - top, color); rect(c, l, top + u, r - l, b - top - 2 * u, color); };
      px(u, u, w, h, "rgb(8,6,20)");
      px(0, 0, w - u, h - u, "rgb(80,220,255)");
      px(u, u, w - 2 * u, h - 2 * u, "rgb(28,22,58)");
      font(c, 700, h * 0.5, MONO);
      var by = base(c, (h - u) / 2), x = (w - u - tw(c, "88:88:88")) / 2, text = t.H + ":" + t.M + ":" + t.S;
      c.fillStyle = "rgb(230,50,130)"; c.fillText(text, x + u * 0.8, by + u * 0.8);
      c.fillStyle = "rgb(255,214,10)"; c.fillText(text, x, by);
    },
    function thin(c, w, h, t, o) {
      var accent = o.night ? "80,220,190" : "0,150,130";
      box(c, 0, 0, w, h, h * 0.3, o.night ? "rgb(16,30,28)" : "rgb(232,245,240)");
      var pad = h * 0.4, by0 = h * 0.46;
      font(c, 200, h * 0.6, UI); c.fillStyle = o.night ? "rgb(214,244,236)" : "rgb(20,60,56)";
      var cell = digitW(c), colon = tw(c, ":");
      cells(c, t.H + ":" + t.M, pad, by0, cell, colon, cell * 4 + colon);
      font(c, 300, h * 0.4, UI); c.fillStyle = "rgb(" + accent + ")";
      var sc = digitW(c), scol = tw(c, ":");
      cells(c, ":" + t.S, pad + cell * 4 + colon, by0 + h * 0.08, sc, scol, scol + sc * 2);
      var bh = Math.max(1.5, h * 0.06), y = h - h * 0.17, full = w - 2 * pad;
      box(c, pad, y, full, bh, bh / 2, "rgba(" + accent + ",.18)");
      box(c, pad, y, full * (t.s + 1) / 60, bh, bh / 2, "rgb(" + accent + ")");
    },
    function dial(c, w, h, t, o) {
      var fg = o.night ? "rgb(240,236,226)" : "rgb(40,34,28)";
      box(c, 0, 0, w, h, h * 0.5, o.night ? "rgb(34,34,42)" : "rgb(246,241,230)");
      edge(c, 0.5, 0.5, w - 1, h - 1, (h - 1) / 2, o.night ? "rgba(255,255,255,.43)" : "rgba(60,40,20,.353)", 1);
      var dl = h * 0.78, cx = h * 0.28 + dl / 2, cy = h / 2, rad = dl / 2;
      circle(c, cx, cy, rad, o.night ? "rgb(52,52,62)" : "#fff");
      c.strokeStyle = fg; c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI * 2); c.stroke();
      var hand = function (ang, from, to, color, lw) {
        c.strokeStyle = color; c.lineWidth = lw; c.beginPath();
        c.moveTo(cx + Math.sin(ang) * rad * from, cy - Math.cos(ang) * rad * from);
        c.lineTo(cx + Math.sin(ang) * rad * to, cy - Math.cos(ang) * rad * to); c.stroke();
      };
      for (var i = 0; i < 12; i++) hand(i * Math.PI / 6, i % 3 === 0 ? 0.72 : 0.84, 0.94, fg, 0.7);
      c.lineCap = "round";
      hand(((t.h % 12) + t.m / 60) * Math.PI / 6, 0, 0.5, fg, 1.6);
      hand((t.m + t.s / 60) * Math.PI / 30, 0, 0.74, fg, 1.2);
      hand(t.s * Math.PI / 30, 0, 0.84, "rgb(224,56,48)", 0.8);
      circle(c, cx, cy, 1.5, "rgb(224,56,48)");
      font(c, 700, h * 0.48, UI); c.fillStyle = fg;
      cells(c, t.H + ":" + t.M + ":" + t.S, h * 0.28 + dl + h * 0.22, h / 2, digitW(c), tw(c, ":"), cellsW(c));
    },
    function island(c, w, h, t, o) {
      // край, обращённый к капсуле острова, выпрямляется (IslandMerge.kt)
      var r = h / 2, sq = r * (1 - (o.merge || 0)), lr = o.side < 0 ? sq : r, rr = o.side > 0 ? sq : r;
      box(c, 0, 0, w, h, [lr, rr, rr, lr], "#000");
      font(c, 700, h * 0.5, UI); c.fillStyle = "#fff";
      cells(c, t.H + ":" + t.M + ":" + t.S, h * 0.45, h / 2, digitW(c), tw(c, ":"), w - h * 0.9);
    }
  ];

  // размер плашки в CSS-пикселях: percent — щипок/колесо, screenW — ширина экрана
  function layout(c, style, percent, screenW) {
    var maxW = screenW - 8, b = BASE * percent / 100 / hf(style), h, w, i = 0;
    for (;;) {
      h = Math.max(1, b * hf(style)); w = width(c, style, h); // без округления: размер меняется плавно
      if (w <= maxW || b <= 2 || i++ > 40) break;
      b = Math.min(b - 1, b * maxW / w);
    }
    var probe = 200 * hf(style), pw = width(c, style, probe);
    var max = Math.floor(maxW * probe / pw / BASE * 100);
    return { w: w, h: h, max: Math.max(MIN, Math.min(CAP, max)) };
  }
  function draw(canvas, style, size, date, o) {
    var c = canvas.getContext("2d"), dpr = o.dpr;
    canvas.width = Math.ceil(size.w * dpr); canvas.height = Math.ceil(size.h * dpr);
    canvas.style.width = size.w + "px"; canvas.style.height = size.h + "px";
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.textBaseline = "alphabetic"; c.textAlign = "left";
    c.save(); DRAW[style](c, size.w, size.h, time(date, o.is24), o); c.restore();
  }
  function night() { return !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches); }
  function previews(is24) {
    var out = [], dpr = window.devicePixelRatio || 1, now = new Date();
    for (var s = 0; s < NAMES.length; s++) {
      var cv = document.createElement("canvas"), h = Math.round(28 * hf(s));
      var size = { h: h, w: Math.round(width(cv.getContext("2d"), s, h)) };
      draw(cv, s, size, now, { dpr: dpr, night: night(), is24: is24 });
      out.push(cv.toDataURL("image/png"));
    }
    return out;
  }
  return { layout: layout, draw: draw, night: night, previews: previews };
})();
