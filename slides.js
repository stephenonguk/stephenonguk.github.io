// Slideshow: landing page first, work to the right. One strip of slides moves sideways; everything on screen is drawn from
// one number: P (where the strip is, in slides). The captions ride with their slide and fade up as it arrives. No CSS transitions drive the move.
(function () {
  // ---- tune the feel here ----
  var DUR = 600;                  // ms for one move, however many slides it passes
  var EASE = [0.25, 0, 0, 1];     // 25 in, 100 out
  var LAG = 1;                    // (the captions used to trail the film; they move with it now)

  var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var strip = $('#strip'), deck = $('#deck'), slides = $$('.slide'), caps = $$('.cap'), bar = $('.tabs'), block = $('.tabs .block'), links = $$('.tabs a');
  var prev = $('.arrow.prev'), next = $('.arrow.next'), card = document.getElementById('reel'), reel = document.getElementById('video');
  var films = slides.map(function (s) { return s.classList.contains('work') ? s.querySelector('video') : null; });
  var live = slides.map(function (s) { return s.querySelector('iframe[data-src]'); });   // live pieces (the glass icon): loaded a slide early, like the films
  var names = slides.map(function (s) { return s.id.replace('slide-', ''); }), last = slides.length - 1;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var cur = 0, P = 0, T = 0, W = 1, box = [], run = 0;

  function bez(x) {   // After Effects style influence as a cubic bezier
    if (x <= 0) return 0; if (x >= 1) return 1;
    var lo = 0, hi = 1, u = x;
    for (var n = 0; n < 24; n++) { u = (lo + hi) / 2; var b = 3 * (1 - u) * (1 - u) * u * EASE[0] + 3 * (1 - u) * u * u * EASE[2] + u * u * u; if (b < x) lo = u; else hi = u; }
    return 3 * (1 - u) * (1 - u) * u * EASE[1] + 3 * (1 - u) * u * u * EASE[3] + u * u * u;
  }

  function measure() { W = deck.clientWidth || 1; box = links.map(function (a) { var pad = parseFloat(getComputedStyle(a).paddingLeft) || 0; return { x: a.offsetLeft + pad, w: a.offsetWidth - 2 * pad }; }); }   // the label itself, not its padding: the underline sits under the word
  function tabAt(p) { var i = Math.min(last, Math.max(0, Math.floor(p))), j = Math.min(last, i + 1), f = p - i; return { x: box[i].x + (box[j].x - box[i].x) * f, w: box[i].w + (box[j].w - box[i].w) * f }; }
  function scrollFor(p) { var t = tabAt(p); return Math.max(0, Math.min(bar.scrollWidth - bar.clientWidth, t.x + t.w / 2 - bar.clientWidth / 2)); }

  function draw() {
    strip.style.transform = P ? 'translate3d(' + (-P * W).toFixed(2) + 'px,0,0)' : '';
    window.slideX = -P * W;       // site.js reads this so the speech bubble leaves with the landing page
    // the arrows ride in with the first work slide, stay put between work slides, and the next arrow leaves as the last slide arrives
    var inn = Math.max(0, 1 - P) * W, out = Math.max(0, P - (last - 1)) * W;
    prev.style.transform = inn ? 'translate3d(' + inn.toFixed(2) + 'px,0,0)' : '';
    next.style.transform = inn || out ? 'translate3d(' + (inn - out).toFixed(2) + 'px,0,0)' : '';
    prev.hidden = P <= 0; next.hidden = P <= 0 || P >= last;
    var t = tabAt(P); block.style.transform = 'translate3d(' + t.x.toFixed(2) + 'px,0,0) scaleX(' + t.w.toFixed(2) + ')';
  }

  function posters() { films.forEach(function (v, n) { if (v && !v.poster && Math.abs(n - cur) <= 1) v.poster = v.dataset.poster; }); }   // only this slide's and its neighbours' stills, not all of them up front
  function wakeUp(i) {
    var f = live[i]; if (!f) return;
    if (!f.src) { f.src = f.dataset.src; f.addEventListener('load', function () { if (live.indexOf(f) !== cur) rest(f); }); }   // loaded a slide early: hold still until it's on screen
    else if (i === cur) { try { if (f.contentWindow.loop) f.contentWindow.loop(); } catch (e) {} }
  }
  function rest(f) {   // off screen: the glass light goes back to rest, and every sketch stops drawing
    try { var w = f.contentWindow; if (!f.src || !w) return; if (w.release) w.release(); if (w.noLoop) w.noLoop(); } catch (e) {}
  }
  function warm(i) { wakeUp(i); var v = films[i]; if (v && v.preload !== 'auto') { v.preload = 'auto'; v.load(); } }   // next slide's film loads while this one plays
  function play(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }

  function settle() {   // the move has landed
    films.forEach(function (v, i) { if (v && i !== cur && (!v.paused || v.currentTime)) { v.pause(); if (v.readyState) v.currentTime = 0; } });
    films.forEach(function (v, i) { if (v && i !== cur) hush(i); });   // rewound, so it starts on its first frame next time
    if (cur !== 0) { mouth('smile'); reel.pause(); if (window.noLoop) window.noLoop(); }   // nobody is looking at the landing page: rest the reel and the face
    live.forEach(function (f, i) { if (f && i !== cur) rest(f); });
    warm(cur + 1);
  }

  function go(i, cut) {
    i = Math.max(0, Math.min(last, i));
    if (i === cur && !cut) return;
    mouth(i ? 'smirk' : 'smile');   // he smirks as he slides off, and comes back with the smile
    cur = i; posters();
    var f = document.activeElement; if (links.indexOf(f) > -1 && f !== links[i]) f.blur();   // clicked a tab, then used the arrow keys: don't leave a focus ring on the old tab
    slides.forEach(function (s, n) { s.inert = n !== i; });
    links.forEach(function (a, n) { if (n === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    document.body.classList.toggle('at-home', i === 0);
    document.body.classList.toggle('at-play', names[i] === 'play');   // phones: Play has its own back and next, so the slide arrows step aside (slides.css)
    document.body.classList.remove('on-light');   // white arrows and icons to start with: Play turns them black itself while a pale piece is up
    history.replaceState(null, '', i ? '#' + names[i] : location.pathname + location.search);
    if (films[i]) { films[i].preload = 'auto'; if (!sounds[i]) play(films[i]); }   // films with sound wait for their play button
    var cap = slides[i].querySelector('.cap'); if (cap && !cut) { cap.classList.remove('rise'); void cap.offsetWidth; cap.classList.add('rise'); }   // the words fade up a touch as the slide lands
    wakeUp(i);
    if (i === 0) { if (window.loop) window.loop(); if (card.classList.contains('in')) play(reel); }   // back to the landing page as it was left

    var my = ++run, p0 = P, t0 = T, s0 = bar.scrollLeft, s1 = scrollFor(i), start = performance.now();
    if (cut || still.matches) { P = T = i; draw(); bar.scrollLeft = s1; settle(); return; }
    (function step(now) {
      if (my !== run) return;     // another tab or arrow was pressed: that move carries on from here
      var t = Math.max(0, now - start), a = bez(t / DUR), b = bez(t / (DUR * LAG));
      P = t >= DUR ? i : p0 + (i - p0) * a; T = t >= DUR * LAG ? i : t0 + (i - t0) * b;
      draw(); bar.scrollLeft = s0 + (s1 - s0) * a;
      if (t >= DUR * LAG) return settle();
      requestAnimationFrame(step);
    })(start);
  }

  // ---- his other two mouths (smileyMouth lives in smiley.js; the face, its hover and the click sequence keep the smile) ----
  function mouth(m) { if (window.smileyMouth) window.smileyMouth(m); }
  function mouthOn(el, m) {
    el.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch' && cur === 0) mouth(m); });
    el.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch' && cur === 0) mouth('smile'); });
  }
  mouthOn($('.home .portfolio'), 'smirk');   // anything that leads to the work: a smirk
  links.slice(1).forEach(function (a) { mouthOn(a, 'smirk'); });
  $$('.home .links a').forEach(function (a) { mouthOn(a, 'o'); });   // email, Instagram, LinkedIn: an o
  $$('.contact a').forEach(function (a) { mouthOn(a, 'o'); });   // the same three, kept bottom right on every slide: an o too

  // ---- play: films with a soundtrack (data-sound) don't play by themselves. They sit on their thumbnail (a frame from the
  // film) with a standard play button: a white triangle in a soft dark circle. Click it, or anywhere on the film: it plays with
  // sound, once through, like a normal video. Click again to pause. Leaving the slide stops it and puts the thumbnail back ----
  var PLAY = '<span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8.3 5v14l11.2-7z"/></svg></span>';
  var sounds = films.map(function (v) {
    if (!v || !v.hasAttribute('data-sound')) return null;
    v.loop = false;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'play'; b.innerHTML = PLAY;
    b.addEventListener('click', function () {
      if (v.paused) { v.muted = false; play(v); } else v.pause();
      label(b, v);
    });
    ['play', 'pause', 'ended'].forEach(function (e) { v.addEventListener(e, function () { label(b, v); }); });
    v.parentNode.appendChild(b); label(b, v);
    return b;
  });
  function label(b, v) {
    var on = !v.paused;
    b.classList.toggle('on', on);
    b.setAttribute('aria-label', on ? 'Pause' : 'Play with sound');
  }
  function hush(i) {   // left the slide: stopped, and back to its thumbnail
    var v = films[i], b = sounds[i]; if (!b) return;
    v.pause(); v.muted = true;
    if (v.played.length) v.load();   // once it has played, only a reload brings the thumbnail back
    label(b, v);
  }

  // ---- ways to move ----
  next.addEventListener('click', function () { go(cur + 1); });
  prev.addEventListener('click', function () { go(cur - 1); });
  $('.home .portfolio').addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(1); });   // the landing page's own arrow
  links.forEach(function (a, i) { a.addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(i); }); });
  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    if (e.key === 'ArrowRight') go(cur + 1); else if (e.key === 'ArrowLeft') go(cur - 1);
  });
  var sx = 0, sy = 0, one = false;   // a sideways swipe on a phone; up and down still scrolls the landing page
  deck.addEventListener('touchstart', function (e) { one = e.touches.length === 1; sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  deck.addEventListener('touchend', function (e) { if (!one) return; one = false; var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) go(cur + (dx < 0 ? 1 : -1)); }, { passive: true });
  reel.addEventListener('play', function () { if (cur !== 0) reel.pause(); });   // left mid click-sequence: the reel waits until he's back

  // ---- start ----
  function fit() { measure(); draw(); bar.scrollLeft = scrollFor(P); }
  function fromHash() { var h = location.hash.slice(1), moved = h === 'techdeck' || h === 'burbs', i = names.indexOf(moved || h === 'shaders' ? 'play' : h);   // Play used to be called Shaders, and Tech Deck and Burbs had their own tabs: old links still work
    if (moved) window.playFirst = h;   // and Play opens on that piece (work/shaders/)
    return i < 0 ? 0 : i; }
  window.addEventListener('resize', fit);
  window.addEventListener('hashchange', function () { go(fromHash()); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);   // tab widths change when Poppins arrives
  window.addEventListener('load', function () { setTimeout(posters, 600); setTimeout(function () { if (cur === 0) warm(1); }, 4000); });
  measure(); go(fromHash(), true);
  window.slidesStep = function (d) { go(cur + d); };   // the glass icon's frame hands its arrow keys and swipes back here
  window.slidesAt = function (p, t) { run++; P = p; T = t === undefined ? p : t; draw(); };   // hold any frame of the move, for checking it still by still
})();
