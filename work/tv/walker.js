// TV Walker. Every picture is a PNG of Stephen's own drawing, cut from the reel.
// Nothing is drawn or smoothed here: code only picks a drawing and steps him across.
// Drawings face LEFT. frames/<channel>_walk_00..30 is the reel's own loop.

// ---- knobs ----
const FPS = 12;          // drawings a second, same as the reel (24fps on twos)
const FPS_SETTLE = 24;   // finishing the step once the key is let go
const SIZE = 0.6;        // his height as a share of the window
const FLOOR = 0.76;      // floor line as a share of the window

const PAD = window.PAD || {};                         // room to leave for whatever page he's in: top, bottom, or an exact floor
const EXT = window.EXT || 'png';
const W0 = 602, H0 = 962, FLOOR0 = 795, TALL = 780;   // PNG size, floor row, his full height
const CHANNELS = ['green', 'pink', 'orange'];

// How far he travels INTO each drawing, in PNG pixels. Measured off the planted boot so it doesn't slide.
const ADV = [17, 13, 35, 33, 12, 14, 16, 0, 18, 12, 40, 28, 12, 11, 15, 0,
             17, 13, 35, 33, 12, 13, 17, 0, 16, 14, 40, 28, 10, 15, 2].map(n => n * 1.8167);
const LOOP = ADV.length;
const PASSING = [2, 10, 18, 26];                      // one boot flat under him: safe to stop or turn

// Idle, one drawing a tick like the reel. 0-7: the telly squashes and stretches. 8-15: a smaller bob: eyes, telly, then antennas a beat behind.
const POP = [0, 1, 2, 3, 4, 5, 6, 7], BOB = [8, 9, 10, 11, 12, 13, 14, 15];
const IDLE = [...POP, ...BOB, ...BOB, ...BOB];        // add or drop a BOB to change the gap between stretches

const cv = document.getElementById('c'), g = cv.getContext('2d');
let W, H, S, Y;                                          // Y is the floor line
function size() {
  const r = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = W * r; cv.height = H * r;
  g.setTransform(r, 0, 0, r, 0, 0);
  g.imageSmoothingQuality = 'high';
  const top = PAD.top || 0;
  Y = PAD.floor || top + (H - top - (PAD.bottom || 0)) * FLOOR;
  S = Math.min((Y - top) * SIZE / FLOOR / TALL, W * .8 / W0);
}

// ---- pictures ----
const pics = {};
const load = name => {
  const i = pics[name] = new Image();
  const get = ext => { i.src = `frames/${name}.${ext}?v=7`; return i.decode(); };
  return get(EXT).catch(e => { if (EXT !== 'avif') throw e; return get('webp'); }).catch(() => console.error('missing drawing', name));
};
const two = n => String(n).padStart(2, '0');
const names = c => [...Array.from({ length: LOOP }, (_, j) => `${c}_walk_${two(j)}`), ...[...POP, ...BOB].map(j => `${c}_idle_${two(j)}`)];

// ---- state: one tick is one drawing ----
const me = { x: 0, face: 1, mode: 'stand', j: 2, i: 0, chan: 0 };
const held = [];                                        // last direction pressed wins
const want = () => held[held.length - 1] || 0;

function walkTo(j) {
  me.mode = 'walk'; me.j = j % LOOP;
  me.x += me.face * ADV[me.j] * S;
  const m = W0 / 2 * S;                                 // off one side, in the other
  if (me.x > W + m) me.x = -m;
  if (me.x < -m) me.x = W + m;
}
function stand() { me.mode = 'stand'; me.i = 0; }
function flip() {                                       // hard flip on the planted boot
  me.x += me.face * 82 * S;
  me.face *= -1; stand();
}

function step() {
  const w = want();
  if (me.mode === 'walk') {
    if (w === me.face || !PASSING.includes(me.j)) return walkTo(me.j + 1);
    return w ? flip() : stand();
  }
  if (w === me.face) return walkTo(3);
  if (w) return flip();
  me.i = (me.i + 1) % IDLE.length;
}
const tick = () => 1 / (me.mode === 'walk' && want() !== me.face ? FPS_SETTLE : FPS);

// ---- fuzz: the picture goes to snow while the channel changes. Counted in frames at 24fps, each one held ----
const FUZZ = 8, CLEAR = 3;                              // full snow, then the new picture breaking through in bands
const SWAP = 3;                                         // the rest of him changes colour this many frames in
const GRAIN = 5;                                        // size of a speck, in PNG pixels
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let fuzzAt = -1e9, was = 0, seen = -1;
const fuzzNow = () => { const k = Math.floor((performance.now() - fuzzAt) * 24 / 1000); return k < FUZZ + CLEAR ? k : -1; };
const SNOW = 160, snow = document.createElement('canvas'); snow.width = snow.height = SNOW;
{
  const c = snow.getContext('2d'), d = c.createImageData(SNOW, SNOW);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v < .45 ? 8 : v < .62 ? 110 : 232; d.data[i + 3] = 255; }
  c.putImageData(d, 0, 0);
}
function fuzz(shape, k) {                               // drawn in the PNG's own pixels, behind his frame
  g.save();
  g.beginPath();
  for (let i = 0; i < shape.length; i += 2) g.lineTo(shape[i], shape[i + 1]);
  g.clip();
  g.imageSmoothingEnabled = false;
  let x0 = W0, x1 = 0, y0 = H0, y1 = 0;
  for (let i = 0; i < shape.length; i += 2) { x0 = Math.min(x0, shape[i]); x1 = Math.max(x1, shape[i]); y0 = Math.min(y0, shape[i + 1]); y1 = Math.max(y1, shape[i + 1]); }
  const rows = Math.ceil((y1 - y0) / GRAIN), cols = Math.ceil((x1 - x0) / GRAIN);
  for (let y = 0; y < rows;) {                          // torn into bands, each shoved sideways on its own
    const h = Math.min(rows - y, 3 + Math.floor(Math.random() * 12));
    if (k < FUZZ || Math.random() > (k - FUZZ + 1) / (CLEAR + 1)) g.drawImage(snow, Math.floor(Math.random() * (SNOW - cols)), Math.floor(Math.random() * (SNOW - h)), cols, h, x0, y0 + y * GRAIN, cols * GRAIN, h * GRAIN);
    y += h;
  }
  if (k < FUZZ) {                                       // the dark bar that rolls down a lost picture
    g.fillStyle = 'rgba(0,0,8,.55)';
    g.fillRect(x0, y0 + ((k * .29 + .1) % 1) * (y1 - y0), x1 - x0, (y1 - y0) * .16);
  }
  g.restore();
}

function draw() {
  const k = seen = fuzzNow(), standing = me.mode === 'stand', j = standing ? IDLE[me.i] : me.j;
  const pic = pics[`${CHANNELS[k >= 0 && k < SWAP ? was : me.chan]}_${standing ? 'idle' : 'walk'}_${two(j)}`];
  if (!pic || !pic.naturalWidth) return;                // still loading: hold the last drawing
  g.clearRect(0, 0, W, H);
  g.save();
  g.translate(me.x, Y);
  g.scale(me.face < 0 ? S : -S, S);
  g.translate(-W0 / 2, -FLOOR0);
  g.drawImage(pic, 0, 0);
  if (k >= 0) fuzz(GLASS[standing ? 'idle' : 'walk'][j], k);
  g.restore();
}

let last = 0, acc = 0;
function loop(t) {
  acc += Math.min(.1, (t - last) / 1000); last = t;
  let dirty = false;
  while (acc >= tick()) { acc -= tick(); step(); dirty = true; }
  if (dirty || fuzzNow() !== seen) draw();
  requestAnimationFrame(loop);
}

// ---- controls ----
const KEYS = { ArrowLeft: -1, ArrowRight: 1, a: -1, d: 1, A: -1, D: 1 };
const pad = {};                                         // the four arrows on screen
document.querySelectorAll('#pad button').forEach(b => { pad[b.dataset.k] = b; });
function light(k, on) {                                 // lit while held, two drawings at the very least
  const b = pad[k]; clearTimeout(b.off);
  if (on) { b.classList.add('on'); b.since = performance.now(); }
  else b.off = setTimeout(() => b.classList.remove('on'), Math.max(0, 2000 / FPS - (performance.now() - (b.since || 0))));
}
const letGo = () => { held.length = 0; Object.keys(pad).forEach(k => light(k, false)); };
const tint = () => { document.body.dataset.channel = CHANNELS[me.chan]; };
function press(dir) {
  light(dir < 0 ? 'left' : 'right', true);
  if (held.includes(dir)) return;
  held.push(dir);
  if (me.mode === 'stand') { step(); draw(); acc = 0; }  // off he goes at once, even on a quick tap
}
function release(dir) {
  light(dir < 0 ? 'left' : 'right', false);
  const i = held.indexOf(dir); if (i >= 0) held.splice(i, 1);
}
function channel(by) {
  was = me.chan;
  me.chan = (me.chan + by + CHANNELS.length) % CHANNELS.length;
  if (!calm.matches) fuzzAt = performance.now();
  tint(); draw(); hiss();
}

// ---- the sound of it: white noise, thinned out like a small telly speaker, crackling, then cut dead ----
const VOLUME = 0.16;
let ac;
function kssht(ac, t, out) {
  const rate = ac.sampleRate, time = (FUZZ + CLEAR) / 24, len = Math.round(rate * time), b = ac.createBuffer(1, len, rate), d = b.getChannelData(0);
  let crackle = 1;
  for (let i = 0; i < len; i++) {
    const p = i / len;
    if (i % Math.round(rate / 90) === 0) crackle = p > FUZZ / (FUZZ + CLEAR) ? (Math.random() < .5 ? .15 : .8) : .7 + Math.random() * .3;   // breaks up as the picture comes back
    d[i] = (Math.random() * 2 - 1) * crackle * Math.min(1, i / (rate * .004)) * Math.min(1, (len - i) / (rate * .006));
  }
  const s = ac.createBufferSource(), lo = ac.createBiquadFilter(), hi = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; lo.type = 'highpass'; lo.frequency.value = 900; hi.type = 'lowpass'; hi.frequency.value = 7500; g.gain.value = VOLUME;
  s.connect(lo).connect(hi).connect(g).connect(out); s.start(t);
  return s;
}
let hissing;
function hiss() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = ac || new AC();
  const go = () => { if (hissing) hissing.stop(); hissing = kssht(ac, ac.currentTime, ac.destination); };   // a new press restarts it, never stacks up
  if (ac.state === 'running') return go();
  const asked = performance.now();                      // first press: the browser has to wake the sound up
  ac.resume().then(() => { if (performance.now() - asked < 400) go(); }).catch(() => {});
}
addEventListener('pointerup', () => { if (ac && ac.state !== 'running') ac.resume().catch(() => {}); });   // phones only allow sound once the finger lifts

addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (KEYS[e.key]) { e.preventDefault(); if (!e.repeat) press(KEYS[e.key]); }   // a key still down from the slide before doesn't count
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); if (!e.repeat) { const up = e.key === 'ArrowUp'; light(up ? 'up' : 'down', true); channel(up ? 1 : -1); } }
});
addEventListener('keyup', e => { if (KEYS[e.key]) release(KEYS[e.key]); else if (e.key === 'ArrowUp') light('up', false); else if (e.key === 'ArrowDown') light('down', false); });
addEventListener('blur', letGo);
document.addEventListener('visibilitychange', letGo);

// the on-screen arrows work with a mouse or a thumb too
for (const [k, b] of Object.entries(pad)) {
  const dir = { left: -1, right: 1 }[k];
  const up = () => dir ? release(dir) : light(k, false);
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); b.setPointerCapture(e.pointerId);
    if (dir) press(dir); else { light(k, true); channel(k === 'up' ? 1 : -1); }
  });
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
}

// touch: hold a side to walk, tap him to change channel
const fingers = new Map();
cv.addEventListener('pointerdown', e => {
  if (Math.abs(e.clientX - me.x) < 170 * S && e.clientY < Y && e.clientY > Y - TALL * S) return channel(1);
  const dir = e.clientX < me.x ? -1 : 1;
  fingers.set(e.pointerId, dir); press(dir);
});
const lift = e => { if (fingers.has(e.pointerId)) { release(fingers.get(e.pointerId)); fingers.delete(e.pointerId); } };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
addEventListener('contextmenu', e => { if (fingers.size) e.preventDefault(); });

addEventListener('resize', () => { const f = me.x / W; size(); me.x = f * W; draw(); });

size(); me.x = W / 2; tint();
load('green_idle_00').then(draw);                        // on screen straight away, the rest follows
Promise.all(names('green').map(load)).then(() => {
  draw();
  requestAnimationFrame(t => { last = t; loop(t); });
  names('pink').concat(names('orange')).forEach(load);
});
