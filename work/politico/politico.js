// Politico as a background. The line sits where the world's governments lean:
// red share = left, blue share = right. 12 drawings a second, 60 drawings a loop.
(function () {
  var LEAN = 0.053;                       // last known value, used until lean.json loads. -1 all left, +1 all right
  var RED = '#ff2c2b', BLUE = '#0027ff', NAVY = '#01014f', BORDER = '#010163', STEP = LINE.P / 60;
  var c = document.createElement('canvas'), x = c.getContext('2d', { alpha: false }), W, H, S, D, last = -1, grain, still = matchMedia('(prefers-reduced-motion: reduce)');
  c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;z-index:-1';
  document.body.prepend(c);
  var img = new Image(); img.onload = function () { grain = x.createPattern(img, 'repeat'); size(); }; img.src = 'grain.png';

  function size() {
    D = Math.min(devicePixelRatio || 1, 2); W = c.width = Math.round(innerWidth * D); H = c.height = Math.round(innerHeight * D);
    S = Math.min(H / 720, W / 520); last = -1; if (grain) grain.setTransform(new DOMMatrix().scale(S));     // one original frame tall; on a phone, both faces fit
  }
  function side(e, X, off, edge) {                 // one colour: down the drawn edge, then back along the screen edge
    x.beginPath(); x.moveTo(edge, -99);
    for (var y0 = -off - LINE.P; y0 < H / S + LINE.P; y0 += LINE.P) { if (y0 + LINE.P < -60) continue; for (var i = 0; i < e.length; i += 2) x.lineTo(X + e[i] * S / 10, (e[i + 1] / 10 + y0) * S); if (y0 > H / S) break; }
    x.lineTo(edge, H + 99 * S); x.closePath(); x.fill(); if (grain) { x.fillStyle = grain; x.fill(); }   // paper grain on the colours only, the navy stays flat
  }
  function draw(n) {
    var b = 16 * S, keep = 200 * S, X = Math.max(keep, Math.min(W - keep, W * (1 - LEAN) / 2)), off = n * STEP - 18, k = n % 10;
    x.fillStyle = BORDER; x.fillRect(0, 0, W, H); x.fillStyle = NAVY; x.fillRect(b, b, W - 2 * b, H - 2 * b);
    x.save(); x.beginPath(); x.rect(b, b, W - 2 * b, H - 2 * b); x.clip();
    x.fillStyle = RED; side(LINE.red[k], X, off, -9); x.fillStyle = BLUE; side(LINE.blue[k], X, off, W + 9); x.restore();
  }
  function tick(t) { var n = still.matches ? 0 : Math.floor(t / 1000 * 12) % 60; if (n !== last) { last = n; draw(n); } requestAnimationFrame(tick); }
  addEventListener('resize', size); size(); requestAnimationFrame(tick);
  fetch('lean.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) { if (isFinite(d.people)) { LEAN = d.people; last = -1; if (window.onLean) onLean(d); } }).catch(function () {});
  window.politico = { draw: draw, lean: function (v) { LEAN = v; last = -1; } };
})();
