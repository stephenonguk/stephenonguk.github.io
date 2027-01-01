// Stephen Ong portfolio — page behaviour. Sections run in order and each is self-contained.
// Needs p5 + smiley.js loaded first.

// ============ warm the reel after the page has loaded ============
// The video starts un-loaded so it can't compete with the first paint; the moment the page has loaded it comes in, in the background.
(function () {
  var v = document.getElementById('video'), card = document.getElementById('reel');
  if (!v || !card) return;
  var clicked = false; v.addEventListener('play', function () { clicked = true; }, { once: true });
  function warm() {
    if (v.preload === 'auto' || card.classList.contains('in')) return;
    v.poster = 'poster.webp'; v.preload = 'auto';
    if (!clicked) v.load();   // he was clicked first: it's loading already, and load() would start it again halfway through his move
  }
  if (document.readyState === 'complete') setTimeout(warm, 100); else window.addEventListener('load', function () { setTimeout(warm, 100); });
})();

// ============ analytics (GoatCounter events) ============
    // Count what people do (cookie-free, via GoatCounter)
    (function () {
      function hit(name) { if (window.goatcounter && goatcounter.count) goatcounter.count({ path: name, title: name, event: true }); }
      document.querySelector('.portfolio').addEventListener('click', function () { hit('click-portfolio'); });
      document.querySelector('a.mail').addEventListener('click', function () { hit('click-email'); });
      document.getElementById('smiley').addEventListener('click', function () { hit('click-smiley'); });
    })();
  

// ============ enter / exit the reel ============
    // Play with the smiley, click him to jump into the reel; click the reel to go back to him.
    (function () {
      var card = document.getElementById('reel'), video = document.getElementById('video'), sm = document.getElementById('smiley');
      var START = 0;   // reel.mp4 is now trimmed to begin on the second shot; the title shot is the poster on the page
      video.addEventListener('ended', function () { video.currentTime = START; video.play(); });   // loop from shot two, not shot one
      var touch = false, armed = false, armT, entering = false;
      var FACE = { cx: 0.502, cy: 0.443, w: 0.421, h: 0.29 };   // the face in the reel's first frame (poster.jpg), as fractions of the card
      sm.addEventListener('pointerdown', function (e) { touch = e.pointerType === 'touch'; try { video.muted = true; var wp = video.play(); if (wp && wp.then) wp.then(function () { video.pause(); video.currentTime = START; }).catch(function () {}); } catch (_) {}
      });   // iOS only loads / allows play inside a touch: unlock it now (play then pause on shot two), so the cut can start from there
      if (window.matchMedia('(hover: none)').matches) document.getElementById('hint').textContent = 'Play reel';
      sm.addEventListener('click', function () {
        if (entering) return;
        entering = true;
        try { video.muted = false; var up = video.play(); if (up && up.catch) up.catch(function () {}); video.pause(); video.muted = true; } catch (_) {}   // phones only allow sound that starts inside a tap: ask now (silently), so the reel can come in with its music at the cut
        if (window.bubbleOut) bubbleOut();   // the speech bubble pops out on the click itself, not at the cut
        // on touch he first squishes into the yellow hourglass, then the zoom up / crash down plays
        var delay = 0;
        if (touch && window.smileySqueeze) { smileySqueeze(300); delay = 300; }
        setTimeout(function () {
        card.classList.add('zoom');
        video.pause(); video.currentTime = START;   // pre-seek so shot two is decoded and waiting
        if (window.smileyZoom) smileyZoom(1500);
        // 1) he inflates to nearly the full card width  2) peak  3) crash zoom back: scales down + deflates fast  4) hard cut to the reel (he is trapped in the computer)
        var t0 = performance.now(), SLOW = 450, HOLD = 40, FR = 1000 / 24;
        function swell(t) { return 1 - Math.pow(1 - Math.pow(t / 800, 1.3), 5); }   // the inflate's curve is drawn over 800ms, but its second half barely moves: play the first 450ms of it and go
        var snap = false;
        (function step(now) {
          var t = now - t0;
          if (t >= SLOW + HOLD && !snap) {   // slow connection: he stays big until the reel has a picture to cut to (0.8s at most)
            if (video.readyState < 2 && t < SLOW + HOLD + 800) t = SLOW; else { snap = true; t0 = now - SLOW - HOLD; t = SLOW + HOLD; }
          }
          if (t < SLOW) { var ie = Math.min(1, swell(Math.max(0, t)) / swell(SLOW)); window.smileyInflate(ie); window.faceZoomX = window.faceZoomY = 1 + 0.16 * ie; }   // inflates: eased, heavy on the in
          else if (t < SLOW + HOLD) { window.smileyInflate(1); window.faceZoomX = window.faceZoomY = 1.16; }
          else if (t < SLOW + HOLD + 4 * FR) {   // crash zoom back, as held frames: full face, 90%, 85%, 25%, then the cut
            var fi_ = Math.floor((t - SLOW - HOLD) / FR), sc = [1, 0.9, 0.85, 0.25][fi_];
            window.smileyInflate(1); window.faceSmear = 0; window.faceZoomX = window.faceZoomY = 1.16 * sc;
            if (window.smileySad) smileySad(fi_ >= 1);   // frames 2-4: he turns sad as he's pulled back into the screen
            window.typeCrash = [1, 0.97, 0.94, 0.9][fi_]; window.typeSmear = [0, 0.4, 0.7, 1][fi_];   // the type lags behind the head: it stays near its original place and stretches in   // the type is pulled into the centre with him, smeared
          }
          else {
            window.faceZoomX = window.faceZoomY = 1; window.faceSmear = 0; window.typeCrash = 1; window.typeSmear = 0; window.smileyInflate(0); if (window.smileySad) smileySad(false); card.classList.remove('zoom');
            card.classList.add('go'); card.classList.add('in'); if (Math.abs(video.currentTime - START) > 0.05) video.currentTime = START; video.muted = false; var pp = video.play(); if (pp && pp.catch) pp.catch(function () { if (!card.classList.contains('in')) return; video.muted = true; var qp = video.play(); if (qp && qp.catch) qp.catch(function () { document.addEventListener('pointerdown', function () { video.play(); }, { once: true }); }); });   // comes in with its music; if the browser refuses sound it plays silent, and if Low Power Mode blocks even that the next tap starts it
            entering = false;
            void video.offsetWidth;
            if (video.animate) video.animate([{ transform: 'scale(1)' }, { transform: 'scale(.85)', offset: .5, easing: 'ease-in-out' }, { transform: 'scale(1)' }], { duration: 250, easing: 'cubic-bezier(.2,0,.2,1)' });   // scale push on the reel: 100 > 85 > 100 over ~6 frames
            return;
          }
          requestAnimationFrame(step);
        })(t0);
        }, delay);
      });
      document.getElementById('hint').addEventListener('click', function () { sm.click(); });
      video.addEventListener('click', function () {
        if (entering) return; entering = true;
        // reverse: cut to him blown up huge, he zooms down fast (ease-out 75), then deflates back into a sphere
        video.pause(); video.currentTime = 0;
        if (window.smileyReset) smileyReset();
        if (window.smileyZoom) smileyZoom(1400);
        card.classList.remove('in'); card.classList.remove('go'); card.classList.add('zoomout'); window.exitHold = true;
        window.smileyInflate(0); window.faceZoomX = window.faceZoomY = 0.25;
        sm.style.transform = 'translateY(-6%) scale(0.25, 0.25)';   // cut straight to the resting face at 25%
        if (window.redraw) redraw();
        function bez(x1, y1, x2, y2, x) {   // keyframe-influence easing as a cubic bezier
          var lo = 0, hi = 1, u = x;
          for (var n = 0; n < 24; n++) { u = (lo + hi) / 2; var bx_ = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u; if (bx_ < x) lo = u; else hi = u; }
          return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
        }
        var t0 = performance.now(), FR = 42, SETTLE = 500;
        // the entry crash played backwards, in held frames: 25% > 35% > 90% > overshoot 110%, then settle back down and deflate; the type un-stretches in step
        var ZF = [0.25, 0.35], SMEAR = [1, 0.7], CRASH = [0.9, 0.94], HELD = 2;
        // face, type and bubble all share one move after the held frames: ease up past their resting size, then come back down
        function up(w) { return bez(0, 0, 0.25, 1, Math.min(w / 0.4, 1)); }                 // 0 > 1 over the first 40%
        function down(w) { return w < 0.4 ? 0 : bez(0.5, 0, 0.25, 1, (w - 0.4) / 0.6); }     // 0 > 1 over the last 60%
        (function step(now) {
          var t = now - t0, fi_ = Math.floor(t / FR);
          window.smileyInflate(0);
          if (fi_ < HELD) {
            window.faceZoomX = window.faceZoomY = ZF[fi_];
            window.typeSmear = SMEAR[fi_]; window.typeCrash = CRASH[fi_];
          } else if (t < HELD * FR + SETTLE) {
            window.exitHold = false;   // face is up: the bubble pops in on the same beat
            var w = (t - HELD * FR) / SETTLE, u = up(w), d = down(w);
            var zz = w < 0.4 ? 0.35 + 0.85 * u : 1.2 - 0.2 * d, st = w < 0.4 ? u : 1 - d;   // st: stretch amount, full at the high point
            window.faceZoomX = zz * (1 + 0.20 * st); window.faceZoomY = zz * (1 - 0.06 * st); if (window.smileyBlob) smileyBlob(st);   // 35 > 120 > 100, stretched wide and blobby at the top then back to round
            window.typeCrash = w < 0.4 ? 0.94 + 0.16 * u : 1.10 - 0.10 * d;                       // type: 94 > 110 > 100
            window.typeSmear = 0.7 * (1 - u);                                                      // the stretch lets go as it rises
          } else { window.faceZoomX = window.faceZoomY = 1; window.typeSmear = 0; window.typeCrash = 1; card.classList.remove('zoomout'); window.exitHold = false; if (window.smileyBlob) smileyBlob(0); entering = false; return; }
          requestAnimationFrame(step);
        })(t0);
      });
    })();
  

// ============ tilt, depth and hover knock-back ============
    // Reel tilts toward the cursor, copy drifts/tilts behind it. Hovering any one piece
    // pushes it forward while the others recede back and knock out. Off for reduced-motion users.
    (function () {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var MAX = 14;                 // max reel tilt in degrees
      var tx = 0, ty = 0, cx = 0, cy = 0;
      var layers = [
        { el: document.getElementById('reel'),       drift: 0,  tilt: 1,    f: 0, z: 0 },
        { el: document.querySelector('.intro'),      drift: 10, tilt: 0.7, f: 0, z: 0, rest: -50, dy: 16, grow: 0, zf: 0, inward: 1 },
        { el: document.querySelector('.portfolio'),  drift: 14, tilt: 0.7,  f: 0, z: 0, grow: 0.28, inward: -1 }
      ];
      var wide = window.matchMedia('(min-width: 1100px)');   // side by side: side pieces only lean inward, toward the reel
      var hint = document.getElementById('hint');
      var lf = { x: 0, y: 0 }, lt = { x: 0, y: 0 };   // extra lag so the face and the type each trail the cursor a little, at different rates
      var hv = 0, card0 = document.getElementById('reel');   // hover amount: the type draws in toward the head
      var typeEl = document.querySelector('#reel .type'), typeEl2 = document.querySelector('#reel .type.top'), t1El = document.querySelector('#reel .t1'), t2El = document.querySelector('#reel .t2'), faceEl = document.getElementById('smiley');
      var linksEl = document.querySelector('.links'), lkv = 0, rpv = 0;
      var active = -1;              // index of the hovered layer, or -1
      layers.forEach(function (l, i) {
        l.el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'touch') return; active = i; });   // touch has no hover: scrolling past must not knock the other layers back
        l.el.addEventListener('pointerleave', function () { if (active === i) active = -1; });
      });
      window.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;   // scrolling on a phone must not tilt anything
        tx = -((e.clientY / window.innerHeight) * 2 - 1) * MAX;
        ty =  ((e.clientX / window.innerWidth)  * 2 - 1) * MAX;
      }, { passive: true });
      document.addEventListener('pointerleave', function () { tx = 0; ty = 0; active = -1; });

      (function frame() {
        if ((window.slideX || 0) <= -innerWidth) { setTimeout(function () { requestAnimationFrame(frame); }, 200); return; }   // the landing slide is off screen (slides.js): check back 5 times a second instead of drawing every frame
        cx += (tx - cx) * 0.08;
        cy += (ty - cy) * 0.08;
        var nx = cy / MAX, ny = -cx / MAX;
        var px = cy / MAX, py = -cx / MAX;      // pointer position, -1..1
        hint.style.setProperty('--rx', (cx * 1.6).toFixed(2) + 'deg');
        hint.style.setProperty('--ry', (cy * 1.6).toFixed(2) + 'deg');
        hint.style.setProperty('--ex', (-px * 4).toFixed(2) + 'px');
        hint.style.setProperty('--ey', (3 - py * 2.5).toFixed(2) + 'px');
        // depth inside the reel: the type sits far back and slides against the cursor, the face floats forward and slides with it
        lf.x += (nx - lf.x) * 0.10; lf.y += (ny - lf.y) * 0.10; lt.x += (nx - lt.x) * 0.045; lt.y += (ny - lt.y) * 0.045;
        if (typeEl) { var fi = window.faceInfl || 0; hv += (((card0.matches(':hover') || hint.matches(':hover')) && !card0.classList.contains('in') ? 1 : 0) - hv) * 0.1; typeEl.style.transform = 'perspective(900px) translate(' + (-lt.x * 22).toFixed(2) + 'px,' + (-lt.y * 22).toFixed(2) + 'px) rotateX(' + (-7 * fi).toFixed(2) + 'deg) scale(' + (1 + 0.16 * fi).toFixed(3) + ') scale(1,' + (1 - 0.07 * hv).toFixed(3) + ') scale(' + (window.typeCrash || 1).toFixed(3) + ')'; if (typeEl2) typeEl2.style.transform = typeEl.style.transform; var ts_ = window.typeSmear || 0;
          // the smear: each word is pulled toward the centre like a triangle receding into the distance, and stretched along the pull
          t1El.style.transform = ts_ > 0 ? 'perspective(560px) rotateX(' + (-56 * ts_).toFixed(1) + 'deg) scaleY(' + (1 + 5.6 * ts_).toFixed(3) + ')' : '';
          t2El.style.transform = ts_ > 0 ? 'perspective(560px) rotateX(' + (56 * ts_).toFixed(1) + 'deg) scaleY(' + (1 + 3.7 * ts_).toFixed(3) + ')' : ''; }
        if (faceEl) { var sm_ = window.faceSmear || 0; faceEl.style.filter = sm_ > 0.01 ? 'blur(' + (sm_ * 9).toFixed(1) + 'px)' : ''; faceEl.style.opacity = sm_ > 0.01 ? (1 - 0.75 * sm_).toFixed(3) : ''; }
        if (faceEl) faceEl.style.transform = 'translate(' + (lf.x * 9).toFixed(2) + 'px,' + (lf.y * 9).toFixed(2) + 'px) translateY(-6%) scale(' + (window.faceZoomX || 1).toFixed(3) + ',' + (window.faceZoomY || 1).toFixed(3) + ')';
        rpv += ((card0.classList.contains('in') ? 1 : 0) - rpv) * 0.12;   // reel playing: 0..1, eased
        lkv += ((card0.classList.contains('in') || active >= 0 ? 1 : 0) - lkv) * 0.12;   // reel playing, or any piece hovered: the icons recede
        layers.forEach(function (l, i) {
          // f: 1 = pushed forward, -1 = receded, 0 = rest (eased)
          if (i === 0) hint.classList.toggle('back', active > 0);   // the squeeze button knocks back when the intro or Portfolio is hovered
          var target = active < 0 ? 0 : (active === i ? 1 : -1);
          l.f += (target - l.f) * 0.09;
          var fwd = Math.max(l.f, 0), back = Math.max(-l.f, 0);
          var z = fwd * (l.zf === undefined ? 70 : l.zf) - back * 150 + (l.rest || 0) * (1 - fwd);
          var scale = 1 + fwd * (l.grow || 0.05) - back * 0.05;
          var ry = cy * l.tilt;
          if (l.inward && wide.matches) ry = Math.abs(ry) * l.inward;   // +: inner (right) edge recedes
          l.el.style.opacity = (1 - Math.max(back, i > 0 ? rpv * (1 - fwd) : 0) * 0.75).toFixed(3);   // receded layers knock out; while the reel plays the bio and Portfolio knock out too, like the icons, until you hover one: it comes back up and the reel carries on, knocked out behind it
          l.el.style.transform = 'perspective(900px) translate(' + (-nx * l.drift).toFixed(2) + 'px,' +
            (-ny * l.drift * 0.7 + (l.dy || 0)).toFixed(2) + 'px) translateZ(' + z.toFixed(1) + 'px) scale(' + scale.toFixed(3) +
            ') rotateX(' + (cx * l.tilt).toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
        });
        if (linksEl) {   // while the reel plays the icons recede like the other side items: pushed back, opacity knocked down
          linksEl.style.opacity = (1 - lkv * 0.75).toFixed(3);
          linksEl.style.transform = lkv > 0.002 ? 'perspective(900px) translateZ(' + (-150 * lkv).toFixed(1) + 'px) scale(' + (1 - 0.05 * lkv).toFixed(3) + ')' : '';
        }
        requestAnimationFrame(frame);
      })();
    })();
  

// ============ speech bubble tracks the mouth ============
    // the button is a speech bubble: its tail points at his mouth and follows it while he moves, until the reel is entered
    (function () {
      var st = document.querySelector('.stage'), sm = document.getElementById('smiley'), h = document.getElementById('hint'), tl = document.getElementById('tail'), card = document.getElementById('reel');
      if (!st || !sm || !h || !tl) return;
      var lx = null, ly = null, side = 0, bx = null, by = null, sl = null;
      function bez(x1, y1, x2, y2, x) { var lo = 0, hi = 1, u = x; for (var n = 0; n < 24; n++) { u = (lo + hi) / 2; var bx_ = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u; if (bx_ < x) lo = u; else hi = u; } return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u; }
      function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
      // classic cartoon tail: one curved, tapering stroke from the bubble to his mouth with a round cap at the end (no sharp twist)
      function tailPts(e0, e1, by0, bv, tx, ty) {
        var mx = (e0 + e1) / 2, hw0 = Math.abs(e1 - e0) / 2, r = 2.2;
        var dx = tx - mx, dy = ty - by0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, s = dx >= 0 ? 1 : -1;
        var k = Math.min(L * 0.3, 24) * s, ux = dx / L, uy = dy / L;
        var ex = tx - ux * r, ey = ty - uy * r;          // centre of the round end, so the cap just reaches the tip
        var cx = (mx + ex) / 2 + nx * k, cy = (by0 + ey) / 2 + ny * k, left = [], right = [], N = 12, tgx = 0, tgy = 1;
        for (var i = 0; i <= N; i++) {
          var t = i / N, u = 1 - t;
          var px = u * u * mx + 2 * u * t * cx + t * t * ex, py = u * u * by0 + 2 * u * t * cy + t * t * ey;
          var vx = 2 * u * (cx - mx) + 2 * t * (ex - cx), vy = 2 * u * (cy - by0) + 2 * t * (ey - cy), vl = Math.hypot(vx, vy) || 1;
          tgx = vx / vl; tgy = vy / vl;
          var w = hw0 + (r - hw0) * Math.pow(t, 0.7);   // tapers from the bubble's width down to the cap radius
          left.push([px - tgy * w, py + tgx * w]); right.push([px + tgy * w, py - tgx * w]);
        }
        var cap = [], a0 = Math.atan2(tgx, -tgy);        // from the left side round the end to the right side
        for (var j = 1; j < 8; j++) { var an = a0 - Math.PI * j / 8; cap.push([ex + Math.cos(an) * r, ey + Math.sin(an) * r]); }
        return left.concat(cap, right.reverse());
      }
      var gone = false, anim = 0;   // gone: popped out on click, stays hidden until he's back from the reel; anim: the newest pop in / out, so an older one stops
      // on click: pop straight out into the tail's corner (a quick swell, then shrink to nothing) instead of waiting for the cut to the reel
      window.bubbleOut = function () {
        if (gone) return;
        gone = true;
        if (h.style.visibility) return;   // not on screen yet: just keep it from popping in
        // s0: the size it's drawn at right now (1.3 once hovered, or partway through the hover's spring), read from the live transform rather than the hover's target, so it never jumps
        var m = getComputedStyle(h).transform, mv = m && m !== 'none' ? m.slice(m.indexOf('(') + 1, -1).split(',').map(parseFloat) : null;
        var my = ++anim, s0 = (mv ? Math.hypot(mv[0], mv[1], mv.length === 16 ? mv[2] : 0) : 1) || 1, pt0 = performance.now();
        h.style.transformOrigin = side === -1 ? '100% 100%' : '0% 100%'; h.style.transition = 'none'; tl.style.opacity = '0';   // the tail fades out alongside (0.3s, in the CSS)
        (function out(now) {   // 100% > 112% > 0 over 0.3s: eases up over the first 30%, then speeds up into the corner
          if (my !== anim) return;
          var w = Math.min(1, (now - pt0) / 300);
          var v = w < 0.3 ? s0 * (1 + 0.12 * bez(0, 0, 0.25, 1, w / 0.3)) : s0 * 1.12 * (1 - bez(0.5, 0, 1, 1, (w - 0.3) / 0.7));
          h.style.setProperty('--hs', v.toFixed(3));
          if (w >= 1) { h.style.visibility = tl.style.visibility = 'hidden'; h.style.transition = ''; return; }
          requestAnimationFrame(out);
        })(pt0);
      };
      (function frame() {
        if ((window.slideX || 0) <= -innerWidth) { setTimeout(function () { requestAnimationFrame(frame); }, 200); return; }   // the landing slide is off screen (slides.js): check back 5 times a second instead of drawing every frame
        var mf = window.mouthFrac;
        if (window.exitHold) {
          h.style.visibility = tl.style.visibility = 'hidden'; h.style.setProperty('--hs', '0'); tl.style.opacity = '0'; lx = ly = bx = by = sl = null; gone = false;   // the face is crashing back in: hold the bubble back, then snap it into place
        } else if (mf && !card.classList.contains('in') && h.offsetWidth) {
          if (h.style.visibility && !gone) {   // first appearance (index.html starts it hidden, so it never shows unplaced in the corner) or back from the reel: pop out of the tail's corner, quick and springy
            h.style.visibility = tl.style.visibility = '';
            h.style.transformOrigin = side === -1 ? '100% 100%' : '0% 100%';
            tl.style.opacity = ''; h.style.transition = 'none';
            var pt0 = performance.now(), my = ++anim;   // pop: 0 > 120% > 100% over 0.5s, keys (in 0, out 100) > (in 75, out 75)
            (function pop(now) {
              if (my !== anim) return;   // clicked mid-pop: the pop-out has taken over
              var w = Math.min(1, (now - pt0) / 500);
              var v = w < 0.4 ? 1.2 * bez(0, 0, 0.25, 1, w / 0.4) : 1.2 - 0.2 * bez(0.5, 0, 0.25, 1, (w - 0.4) / 0.6);
              if (w >= 1) { h.style.removeProperty('--hs'); h.style.transition = ''; h.style.transformOrigin = ''; return; }
              h.style.setProperty('--hs', v.toFixed(3)); requestAnimationFrame(pop);
            })(pt0);
          }
          var s = st.getBoundingClientRect(), r = sm.getBoundingClientRect(), W = h.offsetWidth, H = h.offsetHeight;
          var tx = r.left - s.left + mf.x * r.width, ty = r.top - s.top + mf.y * r.height;
          if (lx === null) { lx = tx; ly = ty; }
          lx += (tx - lx) * 0.35; ly += (ty - ly) * 0.35;
          if (bx === null) { bx = tx; by = ty; }
          bx += (tx - bx) * 0.25; by += (ty - by) * 0.25;   // the bubble follows the mouth closely
          var tt = performance.now(), fx = Math.sin(tt / 1150) * 2, fy = Math.sin(tt / 760) * 2;
          var hx = r.left - s.left + r.width / 2, R0 = r.width * 0.235 * (1 + 0.58 * (window.faceInfl || 0)), gap = h.offsetWidth < 80 ? 4 : 17;
          var roomR = innerWidth - s.left - (hx + R0), roomL = hx + s.left - R0;
          side = 1;   // always sits to the right of the face
          var left = side === 1 ? hx + R0 + gap : hx - R0 - gap - W;
          if (sl === null) sl = left; sl += (left - sl) * 0.32; left = sl;
          var sx = s.left - (window.slideX || 0);   // where the stage sits at rest: slides.js reports how far the landing slide has moved, so the bubble travels with it instead of sticking to the window edge
          left = clamp(left + fx, 8 - sx, innerWidth - sx - W - 8);
          var top = clamp(by - r.height * 0.17 + fy - H / 2, 0, s.height - H);
          h.style.left = left.toFixed(1) + 'px'; h.style.top = top.toFixed(1) + 'px';
          // classic bubble: the tail always springs from the bottom corner on the head's side and points down to the mouth
          var bv = top + H - 6, e0 = left + 14, e1 = left + 46;
          // the tail points along the line from the bubble's corner to his mouth and stops at the edge of his face
          var hy = r.top - s.top + r.height / 2, Rr = R0 * 0.97, p0x = e0, p0y = bv, dx = lx - p0x, dy = ly - p0y, dl = Math.hypot(dx, dy) || 1;
          dx /= dl; dy /= dl;
          var ox = p0x - hx, oy = p0y - hy, bq = dx * ox + dy * oy, cq = ox * ox + oy * oy - Rr * Rr, disc = bq * bq - cq, tt2 = disc >= 0 ? -bq - Math.sqrt(disc) : dl * 0.5;
          if (dy < 0.4) { dy = 0.4; dx = (dx >= 0 ? 1 : -1) * 0.9165; }   // always heads downward, so the length stays constant
          tt2 = Math.min(44, H * 0.9);   // constant tail length
          var tipx = p0x + dx * tt2, tipy = p0y + dy * tt2;
          var by0 = bv - 11;   // base buried well inside the bubble (same colour) so tilt / scale can't open a gap
          var px = tailPts(e0, e1, by0, bv, tipx, tipy), xs = px.map(function (p) { return p[0]; }), ys = px.map(function (p) { return p[1]; }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = by0, y1 = Math.max(Math.max.apply(null, ys), bv);
          tl.style.left = x0.toFixed(1) + 'px'; tl.style.top = y0.toFixed(1) + 'px'; tl.style.width = (x1 - x0).toFixed(1) + 'px'; tl.style.height = (y1 - y0).toFixed(1) + 'px';
          tl.style.clipPath = 'polygon(' + px.map(function (p) { return (p[0] - x0).toFixed(1) + 'px ' + (p[1] - y0).toFixed(1) + 'px'; }).join(',') + ')';
        }
        requestAnimationFrame(frame);
      })();
    })();
  

// ============ squidgy pill shape for the bubble ============
    // the button is a squidgy pill like the face: same underdamped spring, pinches in from the top and bottom, and the type is squashed along with it
    (function () {
      var h = document.getElementById('hint'), card = document.getElementById('reel'); if (!h || !card) return;
      var txt = h.textContent; h.setAttribute('aria-label', txt); h.textContent = '';
      var L = []; txt.split(' ').forEach(function (w, wi) { if (wi) h.appendChild(document.createTextNode(' ')); var sp = document.createElement('span'); sp.className = 'w'; sp.setAttribute('aria-hidden', 'true'); w.split('').forEach(function (c) { var i = document.createElement('i'); i.setAttribute('aria-hidden', 'true'); i.textContent = c; sp.appendChild(i); L.push(i); }); h.appendChild(sp); });
      var q = 0, qV = 0, cx = [], W = 1, H = 1, PAD = 8, rest = false;
      function measure() { W = h.offsetWidth; H = h.offsetHeight; cx = L.map(function (i) { return (i.offsetLeft + i.offsetWidth / 2) / W; }); rest = false; }
      function gs(x) { var d = (x - .5) / .40; return Math.exp(-d * d); }          // soft, wide waist
      function ends(x) { var d = 2 * x - 1; return d * d * d * d; }                 // ends push out
      // the whole pill outline is drawn here (round caps included) so the top and bottom can bend in the middle and bulge at the ends
      function pts(k) {
        var hh = (H - 2 * PAD) / 2, cy = H / 2, r = Math.min(hh, W / 2), top = [], bot = [], N = 36;   // a classic round bubble
        for (var n = 0; n <= N; n++) {
          var x = W * (1 - Math.cos(Math.PI * n / N)) / 2, f = x / W;
          var cap = x < r ? hh - r + Math.sqrt(Math.max(0, r * r - (r - x) * (r - x))) : (W - x) < r ? hh - r + Math.sqrt(Math.max(0, r * r - (r - (W - x)) * (r - (W - x)))) : hh;
          var e = Math.min(cap * (1 - .19 * k * gs(f) + .16 * k * ends(f)), H / 2);
          top.push(x.toFixed(1) + 'px ' + (cy - e).toFixed(1) + 'px'); bot.push(x.toFixed(1) + 'px ' + (cy + e).toFixed(1) + 'px');
        }
        return 'polygon(' + top.concat(bot.reverse()).join(',') + ')';
      }
      var running = false;
      function tick() {
        var on = false;   // squeeze removed: the bubble stays a plain round bubble (it still tints yellow and scales on hover via CSS)
        qV += ((on ? 1 + .05 * Math.sin(performance.now() / 130) : 0) - q) * .14 - qV * .20; q += qV;
        if (Math.abs(q) < .002 && Math.abs(qV) < .002 && !on) {
          q = 0; qV = 0;
          if (!rest) { h.style.clipPath = pts(0); L.forEach(function (i) { i.style.transform = ''; }); rest = true; }
          running = false; return;   // at rest nothing moves, so stop asking for frames (reading its size every frame forced an extra layout per frame on phones)
        }
        rest = false;
        h.style.clipPath = pts(Math.max(q, 0));
        for (var n = 0; n < L.length; n++) { var g = gs(cx[n]), sy = Math.max(.5, 1 - .2 * q * g + .06 * q * ends(cx[n])); L[n].style.transform = 'scale(' + (1 + .05 * q * g).toFixed(3) + ',' + sy.toFixed(3) + ')'; }
        requestAnimationFrame(tick);
      }
      function wake() { if (!running) { running = true; requestAnimationFrame(tick); } }   // to bring the squeeze back, call wake() when it starts
      // the outline is redrawn whenever the bubble changes size (first layout, the web font arriving, a resize)
      function resized() { if (!h.offsetWidth) return; measure(); wake(); }   // 0 wide: hidden (reel playing on mobile)
      if (window.ResizeObserver) new ResizeObserver(resized).observe(h); else window.addEventListener('resize', resized);
      (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(resized);
    })();
  

