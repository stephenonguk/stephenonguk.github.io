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

// changing channel: he flickers through the others, a frame each at 24fps, then holds the new one
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let flick = [], flickAt = 0, shown = 0;
const chanNow = () => { const k = Math.floor((performance.now() - flickAt) * 24 / 1000); return k < flick.length ? flick[k] : me.chan; };

function draw() {
  const standing = me.mode === 'stand', j = standing ? IDLE[me.i] : me.j;
  const pic = pics[`${CHANNELS[shown = chanNow()]}_${standing ? 'idle' : 'walk'}_${two(j)}`];
  if (!pic || !pic.naturalWidth) return;                // still loading: hold the last drawing
  g.clearRect(0, 0, W, H);
  g.save();
  g.translate(me.x, Y);
  g.scale(me.face < 0 ? S : -S, S);
  g.drawImage(pic, -W0 / 2, -FLOOR0);
  g.restore();
}

let last = 0, acc = 0;
function loop(t) {
  acc += Math.min(.1, (t - last) / 1000); last = t;
  let dirty = false;
  while (acc >= tick()) { acc -= tick(); step(); dirty = true; }
  if (dirty || chanNow() !== shown) draw();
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
  const n = CHANNELS.length, from = me.chan;
  me.chan = (from + by + n) % n;
  flick = calm.matches ? [] : [me.chan, from, (me.chan + by + n) % n]; flickAt = performance.now();
  tint(); draw(); blip(by);
}

// ---- the blip: two short square notes, up for up, down for down, with a tick of static in front ----
const VOLUME = 0.07;
let ac;
function notes(ac, t, by, out) {
  const amp = ac.createGain(); amp.gain.value = VOLUME; amp.connect(out);
  (by > 0 ? [740, 1110] : [1110, 740]).forEach((hz, i) => {
    const o = ac.createOscillator(), g = ac.createGain(), a = t + .012 + i * .075;
    o.type = 'square'; o.frequency.value = hz;
    g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(1, a + .003);
    g.gain.setValueAtTime(1, a + .04); g.gain.linearRampToValueAtTime(0, a + .055);
    o.connect(g).connect(amp); o.start(a); o.stop(a + .06);
  });
  const len = Math.round(ac.sampleRate * .014), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ac.createBufferSource(); s.buffer = b; s.connect(amp); s.start(t);
}
function blip(by) {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = ac || new AC();
  if (ac.state === 'running') return notes(ac, ac.currentTime, by, ac.destination);
  const asked = performance.now();                      // first press: the browser has to wake the sound up
  ac.resume().then(() => { if (performance.now() - asked < 400) notes(ac, ac.currentTime, by, ac.destination); }).catch(() => {});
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
