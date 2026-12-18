// 8-bit smiley: a lit 3D sphere, 1-bit ordered dither, features wrapped onto the surface.
//   cursor away      -> full round face, looks at you
//   cursor over him  -> elastic hourglass squeeze; mouth stretches, eyes pulse
//   click / tap      -> extra jelly bounce
//   press S          -> save a PNG

const N = 260;                  // dither grid (cells across). Lower = chunkier.
const SPHERE = 0.235;            // sphere radius as a fraction of the grid (0.5 would touch the edges)
const LIGHT = norm3(-0.06, -0.78, 0.62);   // from above, like the reel: white on top, dither fading out toward the bottom
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

// Face layout in unit-sphere coordinates (X right, Y down), measured from the reel frame.
const EYE_X = 0.58, EYE_Y = -0.26, EYE_R = 0.115, EYE_HALF = 0.07;
const SMILE_R = 0.085;
const SMILE_END = 0.61, SMILE_DROP = 0.35, SMILE_Y = 0.465;
// Two more mouths, drawn with the same round brush (SMILE_R) as the smile:
//   smirk: the smile's right half kept (pulled up a touch), the left half cut short and laid flat
//   o:     the same line curled round into a ring
const SMIRK_X = 0.09, SMIRK_W = 0.51, SMIRK_LIFT = 0.39, SMIRK_FLAT = 0.04;
const O_Y = 0.36, O_R = 0.215;
const MOUTH_SNAP = 0.4;         // how fast one mouth turns into another (about 4 frames)

// ---- squeeze tuning -------------------------------------------------------------------
const PINCH = 0.40;             // how much the waist narrows at full squeeze (0..1)
const WAIST_Y = 0.05;           // where the waist sits (0 = middle of the ball)
const WAIST_W = 0.50;           // how tall/soft the pinched zone is
const FLARE = 0.10;             // top & bottom bulge outwards a bit as the middle pinches
const STRETCH = 0.16;           // he gets taller as he squeezes
const MOUTH_WIDE = 0.34;        // smile gets this much wider at full squeeze
const MOUTH_DEEP = 0.25;        // ...and deeper
const EYE_TALL = 0.95;          // eyes get taller at full squeeze
const EYE_PULSE_HZ = 3.2;       // eye pulse rate while squeezed

let img;
let yaw = 0, pitch = 0, tYaw = 0, tPitch = 0;
let jelly = 0, jellyV = 0;      // click bounce
let q = 0, qV = 0;              // squeeze amount (springy: overshoots a little)
let blink = 1, nextBlink = 1800, blinkT = -1;
let lastMove = -99999;
let gx = 1, gy = 1, so = 0, gr = 0;   // gr: accent tint amount (eases to 1 while hovered)
const ACCENT = [255, 214, 10];   // smiley yellow;   // pointer position over the whole window (0..1); 'o' surprise amount
let onBtn = false, onCard = false;   // pointer is over the button under him
let pX = -1, pY = -1, pointerOn = false;   // pointer in canvas coordinates

function setup() {
  pixelDensity(1);
  fit();
  noSmooth();
  img = createImage(N, N);
  window.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') pointer(e.clientX, e.clientY); }, { passive: true });
  document.addEventListener('mouseleave', () => { pointerOn = false; onBtn = false; onCard = false; });
  window.addEventListener('blur', () => { pointerOn = false; });
}

function windowResized() { fit(); noSmooth(); }
function fit() {
  const host = document.getElementById('smiley');
  const s = Math.floor(host.clientWidth || Math.min(windowWidth, windowHeight));
  const c = createCanvas(s, s); c.parent(host);
}

const TOUCH_ONLY = window.matchMedia && window.matchMedia('(hover: none)').matches;
function pointer(cx, cy) {
  // cx, cy are page coordinates. He follows you anywhere on the page.
  const nx = (cx / windowWidth) * 2 - 1, ny = (cy / windowHeight) * 2 - 1;
  if (!TOUCH_ONLY) { tYaw = constrain(nx, -1, 1) * 0.75; tPitch = constrain(-ny, -1, 1) * 0.5; lastMove = millis(); }   // on phones scrolling must never turn his head
  gx = cx / windowWidth; gy = cy / windowHeight;
  const r = document.getElementById('smiley').getBoundingClientRect();
  pX = (cx - r.left) * (width / r.width);
  pY = (cy - r.top) * (height / r.height);
  const cd = document.getElementById('reel');
  if (cd) { const c = cd.getBoundingClientRect(); onCard = cx >= c.left && cx <= c.right && cy >= c.top && cy <= c.bottom; }   // anywhere on the reel squeezes him
  const hb = document.getElementById('hint');
  if (hb) { const b = hb.getBoundingClientRect(); onBtn = cx >= b.left && cx <= b.right && cy >= b.top && cy <= b.bottom; }
  pointerOn = true;
}
function mouseMoved(e) { if (TOUCH_ONLY || (e && e.pointerType === "touch")) return; pointer(e.clientX, e.clientY); }
function mouseDragged(e) { if (TOUCH_ONLY || (e && e.pointerType === "touch")) return; pointer(e.clientX, e.clientY); }
let holdUntil = 0;
let parts = [], boomT = -1, boomed = false;
const BLOCK = 3;   // burst chunk size in dither cells (bigger = chunkier)
function smileyExplode() {
  // every lit pixel of the ball becomes a flying chunk
  img.loadPixels();
  parts = [];
  const c = N / 2;
  for (let y = 0; y < N; y += BLOCK) for (let x = 0; x < N; x += BLOCK) {
    if (img.pixels[(y * N + x) * 4] > 127) {
      const dx = x - c, dy = y - c, d = Math.hypot(dx, dy) + 1;
      const sp = 1.2 + Math.random() * 3.2;
      parts.push({ x, y, vx: dx / d * sp + (Math.random() - .5) * 1.2, vy: dy / d * sp + (Math.random() - .5) * 1.2 - 0.6, life: 0.55 + Math.random() * 0.45 });
    }
  }
  boomT = millis(); boomed = true;
}
// where the lit part of the ball sits right now, as fractions of the canvas (for the hand-off into the reel)
function smileyBounds() {
  img.loadPixels();
  let x0 = N, x1 = 0, y0 = N, y1 = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (img.pixels[(y * N + x) * 4] > 127) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return { cx: (x0 + x1 + 1) / 2 / N, cy: (y0 + y1 + 1) / 2 / N, w: (x1 - x0 + 1) / N, h: (y1 - y0 + 1) / N };
}
let tintOffUntil = 0, zoomUntil = 0, infl = 0, blob = 0, sadOn = false;
function smileySad(on) { sadOn = !!on; }   // hard flip to the sad face (frown), used on the crash frames
function smileyInflate(k) { infl = k; window.faceInfl = k; }   // 0..1: he inflates like a balloon (bigger, wider, eyes and smile stretch)
function smileyBlob(k) { blob = k; }   // 0..1: loosens the outline into a soft wobbling blob (no squaring, features stay put)
function smileyZoom(ms) { zoomUntil = millis() + ms; tintOffUntil = 0; }   // click zoom: no hover squeeze or tint, he just goes wide
function smileyEnter(ms) { holdUntil = millis() + ms; tintOffUntil = holdUntil + 400; jellyV += 0.12; }   // squeeze + lose the hover tint on the way into the reel
let mouth = 'smile', mSmirk = 0, mO = 0;   // which mouth he's asked for, and how far into each shape he is (0..1)
function smileyMouth(name) { mouth = name || 'smile'; }   // 'smile' | 'smirk' | 'o'
function smirkAt(u) { const r = Math.max(0, (u + 0.35) / 1.35), l = Math.max(0, (-u - 0.35) / 0.65); return [SMIRK_X + SMIRK_W * u, SMILE_Y - SMIRK_LIFT * r * r - SMIRK_FLAT * l * l]; }
function oAt(u) { return [O_R * Math.sin(Math.PI * u), O_Y + O_R * Math.cos(Math.PI * u)]; }
function smileyReset() { boomed = false; parts = []; q = 0; qV = 0; jelly = 0; jellyV = 0; }
function smileyPress() { jellyV += 0.2; }
function smileySqueeze(ms) { holdUntil = millis() + ms; jellyV += 0.12; }
function keyPressed() { if (key === 's' || key === 'S') saveCanvas('smiley', 'png'); }

function draw() {
  const t = millis();

  // idle: drift around when nobody's moving the mouse
  if (t - lastMove > 2500) {
    tYaw = Math.sin(t / 1900) * 0.45;
    tPitch = Math.sin(t / 1300 + 1) * 0.18;
  }
  const front = (1 - 0.95 * so) * (1 - 0.7 * mO);
  yaw += (tYaw * front - yaw) * 0.09;     // he faces you more when surprised so the 'o' stays visible
  pitch += (tPitch * front * (1 - 0.7 * mSmirk) - pitch) * 0.09;   // looking down at the tabs would sink the smirk into the shading
  {   // where his mouth is on screen (as a fraction of the canvas), so the speech-bubble button can follow it
    const cw = Math.cos(yaw), sw = Math.sin(yaw), cpp = Math.cos(pitch), spp = Math.sin(pitch), z2 = Math.sqrt(1 - SMILE_Y * SMILE_Y);
    const z1 = z2 * cw, Xd = z2 * sw, Yd = SMILE_Y * cpp - z1 * spp, Rf = SPHERE * (1 + 0.58 * infl);
    window.mouthFrac = { yaw: yaw, idle: (t - lastMove > 2500), x: 0.5 + Xd * Rf * (1 + 0.26 * infl), y: 0.5 + Yd * Rf };
  }

  // is the pointer on him?
  const R = width * SPHERE;
  const over = t < zoomUntil ? false : ((pointerOn && Math.hypot(pX - width / 2, pY - height / 2) < R * 1.05) || (pointerOn && (onBtn || onCard)) || t < holdUntil);

  // top-left of the screen -> surprised  :o
  // pointer anywhere up and to the left of him, starting right at his edge -> surprised  :O
  const hx = pX - width / 2, hy = pY - height / 2, hd = Math.hypot(hx, hy), hr = width * SPHERE * 1.05;
  const soT = 0;   // 'O' surprise face disabled (set from the pointer position to bring it back)
  so += (soT - so) * 0.55;      // snaps in a few frames

  gr += (((over || t < zoomUntil) && t > tintOffUntil ? 1 : 0) - gr) * 0.18;

  // the other mouths only show while he's at rest: hovered, clicked, inflating or sad, he always has the smile
  const m = over || t < zoomUntil || infl > 0.001 || sadOn ? 'smile' : mouth;
  mSmirk += ((m === 'smirk' ? 1 : 0) - mSmirk) * MOUTH_SNAP; if (mSmirk < 0.004) mSmirk = 0;
  mO += ((m === 'o' ? 1 : 0) - mO) * MOUTH_SNAP; if (mO < 0.004) mO = 0;

  // squeeze spring: underdamped, so it overshoots and wobbles like jelly
  const target = over ? 1 + 0.05 * Math.sin(t / 130) : 0;
  qV += (target - q) * 0.14 - qV * 0.20;
  q += qV;

  // click bounce + a little breathing
  jellyV += (-jelly * 0.22) - jellyV * 0.12;
  jelly += jellyV;
  const breathe = Math.sin(t / 700) * 0.012;
  const sx = 1 - (jelly + breathe) * 0.9, sy = 1 + jelly + breathe;

  // blink
  if (blinkT < 0 && t > nextBlink) { blinkT = t; }
  if (blinkT >= 0) {
    const k = (t - blinkT) / 160;
    blink = k < 1 ? 1 - 0.88 * Math.sin(k * Math.PI) : 1;
    if (k >= 1) { blinkT = -1; blink = 1; nextBlink = t + 1800 + Math.random() * 3200; }
  }

  if (boomed) {
    clear();
    const k = (t - boomT) / 1000, cell = width / N;
    noStroke(); drawingContext.imageSmoothingEnabled = false;
    for (const p of parts) {
      if (k > p.life) continue;
      // hard pixels: solid white, snapped to the chunk grid, no fade; they just drop out
      const px = Math.round((p.x + p.vx * k * 40) / BLOCK) * BLOCK, py = Math.round((p.y + p.vy * k * 40 + 60 * k * k) / BLOCK) * BLOCK;
      fill(255);
      rect(px * cell, py * cell, cell * BLOCK, cell * BLOCK);
    }
    return;
  }
  render(sx, sy, q, t);
  clear();   // transparent: only the lit pixels draw, so nothing black covers the reel underneath
  image(img, 0, 0, width, height);
}

function render(sx, sy, q, t) {
  // every pixel he can cover is rewritten below and the rest stay clear, so the image is read back only once:
  // reading it back each frame (getImageData) is a slow GPU readback on phones
  if (img.pixels.length !== N * N * 4) img.loadPixels();
  const px = img.pixels, R = N * SPHERE * (1 + 0.58 * infl), c = N / 2;
  const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);

  // ---- face expression for this frame (driven by the squeeze) ----
  const pulse = 0.6;   // eyes hold steady while squeezed (no pulsing)
  const qp = Math.max(q, 0), qi = 0.9 * infl, qc = qp + qi;   // qp pulses the eyes; the inflate (qi) holds them steady
  const eyeR = EYE_R * (1 + 0.14 * qp * pulse + 0.07 * qi + 0.25 * so);
  const eyeHalf = EYE_HALF * (1 + EYE_TALL * (qp * (0.35 + 0.65 * pulse) + qi * 0.95)) * (1 - 0.85 * so);
  const smile = [];
  for (let i = 0; i <= 40; i++) {
    const u = -1 + (2 * i) / 40;                                   // -1..1 along the smile
    let x = u * SMILE_END * (1 + MOUTH_WIDE * (qp + 0.9 * qi)) * (1 - so);          // arc pulls in to the middle...
    let y = (SMILE_Y * (1 + 0.10 * qc) - SMILE_DROP * (1 + MOUTH_DEEP * (qp + 0.5 * qi)) * u * u * (1 - so)) * (1 - so) + 0.44 * so;
    if (sadOn) y = (SMILE_Y - SMILE_DROP * 0.62) + SMILE_DROP * 0.85 * u * u;   // upside-down arc: a frown
    if (mSmirk || mO) {   // the 41 points slide from one shape to the other, so it's always one unbroken line
      const a = smirkAt(u), b = oAt(u), k = 1 - mSmirk - mO;
      x = x * k + a[0] * mSmirk + b[0] * mO; y = y * k + a[1] * mSmirk + b[1] * mO;
    }
    smile.push(x, y);
  }
  const smileR = SMILE_R * (1 - 0.12 * qc) * (1 - so) + 0.21 * so;    // ...while the brush fattens into the O
  const wide = 1 + 0.07 * q + 0.26 * infl, tall = sy * (1 + STRETCH * q);
  const fz = features(eyeR, eyeHalf, smile, smileR);

  // how far out (in sphere units) the outline can reach: 1 for the ball, a touch more when squared off or wobbling.
  // Pixels beyond it are always clear, so they're just zeroed instead of shaded one by one (most of the grid, every frame).
  const wob = infl > 0.001 ? 0.035 * infl : blob > 0.001 ? 0.038 * blob * blob : 0;
  const lim = wob < 0.5 ? 1.001 / (1 - wob) : Infinity;

  for (let y = 0; y < N; y++) {
    const row = y * N * 4;
    // screen position -> unit sphere space, with the hourglass pinch folded in (all of it depends only on the row)
    const Yd = (y + 0.5 - c) / (R * tall);
    if (!(Math.abs(Yd) < lim)) { px.fill(0, row, row + N * 4); continue; }
    const g = (Yd - WAIST_Y) / WAIST_W;
    const w = 1 - PINCH * q * Math.exp(-g * g) + FLARE * q * Yd * Yd;
    const xs = R * sx * wide * Math.max(w, 0.2), half = lim * Math.abs(xs);
    let x0 = 0, x1 = N;
    if (half < N) { x0 = Math.max(0, Math.floor(c - 0.5 - half)); x1 = Math.min(N, Math.ceil(c - 0.5 + half) + 1); }
    px.fill(0, row, row + x0 * 4); px.fill(0, row + x1 * 4, row + N * 4);
    const bay = BAYER[y & 3];

    for (let x = x0; x < x1; x++) {
      const i = row + x * 4;
      let v = 0, feat = false;

      const Xd = (x + 0.5 - c) / xs;
      let r2 = Xd * Xd + Yd * Yd;
      if (infl > 0.001) {   // inflating: the sphere squares off like he is being pushed into a box, with a slow blobby wobble
        const pw = 2 + 0.55 * infl, ax = Math.abs(Xd), ay = Math.abs(Yd);
        let rr = Math.pow(Math.pow(ax, pw) + Math.pow(ay, pw), 1 / pw);
        rr *= 1 + 0.02 * infl * Math.sin(3 * Math.atan2(Yd, Xd) + t / 260) + 0.015 * infl * Math.sin(2 * Math.atan2(Yd, Xd) - t / 340);
        r2 = rr * rr;
      }

      if (blob > 0.001 && infl <= 0.001) {   // blobby: a looser, quicker wobble in the outline, a hint of squareness
        const pw = 2 + 0.15 * blob, ax = Math.abs(Xd), ay = Math.abs(Yd), th = Math.atan2(Yd, Xd);
        let rr = Math.pow(Math.pow(ax, pw) + Math.pow(ay, pw), 1 / pw);
        rr *= 1 + blob * blob * (0.022 * Math.sin(3 * th + 1.3) + 0.016 * Math.sin(2 * th - 0.7));   // a fixed, gentle lumpiness (no waving), only felt near the full stretch
        r2 = rr * rr;
      }

      if (r2 < 1) {
        const Z = Math.sqrt(1 - r2);
        // light stays fixed in the room while he turns. Mostly white, falling to a sparse dither on the shadow side.
        const b = Xd * LIGHT[0] + Yd * LIGHT[1] + Z * LIGHT[2];
        const k = Math.min(1, Math.max(0, (b + 0.72) / 0.95));
        const sphereShade = 0.06 + 0.94 * (k * k * (3 - 2 * k));
        // like the ONG type: solid white across the top, then a long dither fade to almost nothing at the bottom edge
        const uy = Math.min(1, Math.max(0, (Yd + 1) / 2)), vShade = uy < 0.62 ? 1 : Math.max(0.03, 1 - Math.pow((uy - 0.62) / 0.38, 1.2));
        const shade = sphereShade * (0.45 + 0.55 * vShade);   // sphere lighting stays, the ONG-style fade only takes over low down
        v = shade > (bay[x & 3] + 0.5) / 16 ? 255 : 0;

        // into object space (undo pitch, then yaw) to find where the features are
        const y1 = Yd * cp + Z * sp, z1 = -Yd * sp + Z * cp;
        const x2 = Xd * cyw - z1 * syw, z2 = Xd * syw + z1 * cyw;
        if (z2 > 0.04 && isFeature(x2, y1, fz)) { v = 0; feat = true; }   // eyes and mouth stay solid black, the type never shows through them
      }
      const k = v / 255;   // lit pixels tint toward the accent on hover
      px[i] = v + (ACCENT[0] * k - v) * gr; px[i + 1] = v + (ACCENT[1] * k - v) * gr; px[i + 2] = v + (ACCENT[2] * k - v) * gr;
      px[i + 3] = (v > 0 || feat) ? 255 : 0;
    }
  }
  img.updatePixels();
}

// this frame's eyes and smile, plus a box around each, so most of the face skips the exact tests
function features(eyeR, eyeHalf, smile, smileR) {
  const pad = r => Math.abs(r) * 1.001 + 1e-9;   // boxes err on the big side: they only ever skip pixels that can't hit
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let k = 0; k < smile.length; k += 2) { x0 = Math.min(x0, smile[k]); x1 = Math.max(x1, smile[k]); y0 = Math.min(y0, smile[k + 1]); y1 = Math.max(y1, smile[k + 1]); }
  const sr = pad(smileR);
  return { eyeX: EYE_X * (1 + 0.24 * infl), eyeR, eyeLim: pad(eyeR), eyeHalf, smile, rr: smileR * smileR, x0: x0 - sr, x1: x1 + sr, y0: y0 - sr, y1: y1 + sr };
}

function isFeature(x, y, f) {
  // eyes: vertical pills (blink squashes them flat, the squeeze stretches + pulses them)
  const dy = Math.max(0, Math.abs((y - EYE_Y) / blink) - f.eyeHalf);
  if (dy < f.eyeLim) {
    if (Math.abs(x + f.eyeX) < f.eyeLim && Math.hypot(x + f.eyeX, dy) < f.eyeR) return true;
    if (Math.abs(x - f.eyeX) < f.eyeLim && Math.hypot(x - f.eyeX, dy) < f.eyeR) return true;
  }
  // smile: thick arc with round ends
  if (x < f.x0 || x > f.x1 || y < f.y0 || y > f.y1) return false;
  const smile = f.smile, rr = f.rr;
  for (let k = 0; k < smile.length; k += 2) {
    const dx = x - smile[k], dy = y - smile[k + 1];
    if (dx * dx + dy * dy < rr) return true;
  }
  return false;
}

function norm3(x, y, z) { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }
