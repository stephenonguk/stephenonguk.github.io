// The little head: a 64px copy of the landing page's face, top left on the work slides like a logo.
// Same build as src/smiley.js (lit sphere, 4x4 ordered dither, eyes and smile wrapped onto it) on a 32-cell grid,
// so every dither cell is a hard 2x2 block. He follows the cursor; with nobody moving, he drifts. Click: back to the start.
// One in each corner of the screen, each looking toward the cursor from where it sits.
Array.prototype.forEach.call(document.querySelectorAll('.minihead'), function (link) {
  var cv = link.querySelector('canvas'), cx = cv.getContext('2d');
  var N = 32, SPHERE = 0.47, c = N / 2, R = N * SPHERE;
  var LIGHT = norm3(-0.06, -0.78, 0.62), BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  var EYE_X = 0.58, EYE_Y = -0.26, EYE_R = 0.13, EYE_HALF = 0.08;   // a touch fatter than the big face, so they read at 64px
  var SMILE_R = 0.11, SMILE_END = 0.61, SMILE_DROP = 0.35, SMILE_Y = 0.465;
  var ACCENT = [255, 214, 10];
  var img = cx.createImageData(N, N), px = img.data;
  var yaw = 0, pitch = 0, tYaw = 0, tPitch = 0, lastMove = -99999, blink = 1, blinkT = -1, nextBlink = 1500, gr = 0, over = false, raf = 0;

  var smile = [];
  for (var i = 0; i <= 24; i++) { var u = -1 + 2 * i / 24; smile.push(u * SMILE_END, SMILE_Y - SMILE_DROP * u * u); }

  addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var r = cv.getBoundingClientRect(), hx = r.left + r.width / 2, hy = r.top + r.height / 2;
    // he sits in the corner, so he looks across the whole screen toward you: half the screen away is a full turn
    tYaw = clamp((e.clientX - hx) / (innerWidth * 0.5), -1, 1) * 0.75;
    tPitch = clamp(-(e.clientY - hy) / (innerHeight * 0.5), -1, 1) * 0.5;
    lastMove = performance.now();
  }, { passive: true });
  link.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') over = true; });
  link.addEventListener('pointerleave', function () { over = false; });

  function frame(t) {
    raf = 0;
    if (exitT >= 0) {
      var e = out(t);
      if (e < 0 || !document.body.classList.contains('at-home')) { exitT = -1; link.classList.remove('leaving'); link.style.transform = ''; }
      else { link.style.transform = 'scale(' + e.toFixed(4) + ')'; render(t); raf = requestAnimationFrame(frame); return; }
    }
    if (document.body.classList.contains('at-home') || document.hidden) return;   // only runs while he's on screen
    if (t - lastMove > 2500) { tYaw = Math.sin(t / 1900) * 0.45; tPitch = Math.sin(t / 1300 + 1) * 0.18; }
    yaw += (tYaw - yaw) * 0.09; pitch += (tPitch - pitch) * 0.09;
    gr += ((over ? 1 : 0) - gr) * 0.18;   // the big face's hover yellow
    if (blinkT < 0 && t > nextBlink) blinkT = t;
    if (blinkT >= 0) { var k = (t - blinkT) / 160; blink = k < 1 ? 1 - 0.88 * Math.sin(k * Math.PI) : 1; if (k >= 1) { blinkT = -1; blink = 1; nextBlink = t + 1800 + Math.random() * 3200; } }
    var k = pop(t); link.style.transform = k === 1 ? '' : 'scale(' + k.toFixed(4) + ')';
    render(t);
    raf = requestAnimationFrame(frame);
  }
  // Pop in when the folio comes on: a short wait while the slides start moving, then 0 to 100% on a spring
  // with one small overshoot (about 112%, then a dip to 98%) and settled in about 0.4s.
  var POP_WAIT = 180, POP_W = 18, POP_Z = 0.55, popT = -1, home = document.body.classList.contains('at-home');
  function pop(t) {
    if (popT < 0) return 1;
    var u = (t - popT) / 1000; if (u <= 0) return 0;
    var wd = POP_W * Math.sqrt(1 - POP_Z * POP_Z), s = 1 - Math.exp(-POP_Z * POP_W * u) * (Math.cos(wd * u) + POP_Z * POP_W / wd * Math.sin(wd * u));
    if (u > 0.7) { popT = -1; return 1; }
    return s;
  }
  // Back to the reel: he pops up to 118% (100ms, ease out) then drops to nothing (160ms, ease in), and he's gone.
  var exitT = -1;
  function out(t) {
    var u = t - exitT;
    if (u < 100) { var k = u / 100; return 1 + 0.18 * (1 - Math.pow(1 - k, 3)); }
    if (u < 260) { var k2 = (u - 100) / 160; return 1.18 * (1 - k2 * k2); }
    return -1;   // done
  }
  window.miniheadPop = function (u) { return pop(popT < 0 ? -1 : popT + u * 1000); };   // for frame checks
  function wake() {
    var h = document.body.classList.contains('at-home');
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches;   // reduced motion: he just appears and goes
    if (home && !h && !still) popT = performance.now() + POP_WAIT;
    if (!home && h && !still) { exitT = performance.now(); popT = -1; link.classList.add('leaving'); }
    home = h;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  new MutationObserver(wake).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', wake);
  wake();

  function render(t) {
    var cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    var breathe = Math.sin(t / 700) * 0.012, sx = 1 - breathe * 0.9, sy = 1 + breathe;
    for (var y = 0; y < N; y++) {
      var Yd = (y + 0.5 - c) / (R * sy), bay = BAYER[y & 3];
      for (var x = 0; x < N; x++) {
        var i = (y * N + x) * 4, v = 0, feat = false;
        var Xd = (x + 0.5 - c) / (R * sx), r2 = Xd * Xd + Yd * Yd;
        if (r2 < 1) {
          var Z = Math.sqrt(1 - r2);
          var b = Xd * LIGHT[0] + Yd * LIGHT[1] + Z * LIGHT[2], k = Math.min(1, Math.max(0, (b + 0.72) / 0.95));
          var sphereShade = 0.06 + 0.94 * (k * k * (3 - 2 * k));
          var uy = Math.min(1, Math.max(0, (Yd + 1) / 2)), vShade = uy < 0.62 ? 1 : Math.max(0.03, 1 - Math.pow((uy - 0.62) / 0.38, 1.2));
          v = sphereShade * (0.45 + 0.55 * vShade) > (bay[x & 3] + 0.5) / 16 ? 255 : 0;
          var y1 = Yd * cp + Z * sp, z1 = -Yd * sp + Z * cp, x2 = Xd * cyw - z1 * syw, z2 = Xd * syw + z1 * cyw;
          if (z2 > 0.04 && isFeature(x2, y1)) { v = 0; feat = true; }
        }
        var f = v / 255;
        px[i] = v + (ACCENT[0] * f - v) * gr; px[i + 1] = v + (ACCENT[1] * f - v) * gr; px[i + 2] = v + (ACCENT[2] * f - v) * gr;
        px[i + 3] = (v > 0 || feat) ? 255 : 0;
      }
    }
    cx.putImageData(img, 0, 0);
  }
  function isFeature(x, y) {
    var dy = Math.max(0, Math.abs((y - EYE_Y) / blink) - EYE_HALF);
    if (Math.hypot(x + EYE_X, dy) < EYE_R || Math.hypot(x - EYE_X, dy) < EYE_R) return true;
    for (var k = 0; k < smile.length; k += 2) { var dx = x - smile[k], dd = y - smile[k + 1]; if (dx * dx + dd * dd < SMILE_R * SMILE_R) return true; }
    return false;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function norm3(x, y, z) { var l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }
});
