// Floppy Brush: press and drag to paint a trail of lo-fi 3D boot discs. Each one
// spins in and settles, with a random Amiga game (titles.js) on its label. Disc and background are from "After School Computer Club".
// R clears. ?preview paints by itself.

const PHONE = window.innerWidth < 700;   // phones get smaller discs, closer together
const DENSE = window.devicePixelRatio || 1;
const PIXEL = PHONE ? Math.round(1.4 * DENSE) / DENSE : 2;   // screen px per lo-fi pixel: bigger = chunkier, and everything grows with it
const DISC = 108;           // disc width in lo-fi pixels: 108 x 2 = 216 px on screen
const SPACING = PHONE ? 40 : 60;         // px of stroke between one disc and the next: smaller = denser
const LIFETIME = 0;         // seconds a disc stays before it pops off (0 = stays for ever)

const FPS = 12;             // the whole picture is held at this rate, so it steps like an Amiga: 60 = smooth
const SPIN_TIME = 1.6;      // seconds a disc takes to spin in
const SPIN_TURNS = 1.25;    // turns it makes on the way: the .25 makes it start edge-on
const SPIN_FRAMES = 32;     // drawings in one full turn: fewer = choppier, more 8-bit
const REST_TURN = 0.3;      // how far a settled disc is turned, radians, so its edge shows
const REST_TILT = -0.14;    // how far it leans back, radians
const THICK = 4;             // thickness in lo-fi pixels: 4 on a 108 wide disc is true to a real 3.5 inch floppy
const LENS = 345;           // camera distance: smaller = stronger perspective
const FRINGE = true;        // green and magenta colour fringe down the sides

const BANDS = 11;           // steps in the diagonal gradient
const STRIPE = 0.2;         // strength of the flickering vertical stripes, 0 to 1
const BEAM = 0.45;          // strength of the pale beam that follows the brush, 0 to 1

const BODY = [16, 24, 240], BODY_LIT = [40, 62, 255], EDGE = [4, 8, 150];
const METAL = [216, 216, 220], PAPER = [255, 255, 255], INK = [0, 0, 0];
const GREEN = [60, 255, 70], PINK = [255, 40, 220];
const SKY = [[255, 255, 255], [226, 250, 255], [200, 222, 255], [146, 192, 250],
  [84, 146, 250], [48, 100, 246], [28, 62, 246], [10, 20, 240]];   // bottom left to top right

// biggest writing that fits wins (letters are in type.js)
const SIZES = [
  { font: TYPE.BIG, high: 22, drop: 26, lines: 2, track: 2 },
  { font: TYPE.SLIM, high: 22, drop: 26, lines: 2, track: 1 },
  { font: TYPE.MID, high: 16, drop: 19, lines: 3, track: 1 },
  { font: TYPE.SMALL, high: 12, drop: 15, lines: 4, track: 1 },
];
const LABEL_X = Math.round(DISC * 0.08) + 5, LABEL_END = DISC - 4, LABEL_W = 78;

const PREVIEW = new URLSearchParams(location.search).has('preview');
const BOX_W = DISC + 40, BOX_H = DISC + 28;   // sprite size, with room for the near edge to swell

let frames = [];       // one drawing per step of the turn; frame 0 is the settled pose
let labels = [];       // every title that fits a label, set in pixels
let bag = [];          // titles still to come before any repeats
let discs = [];        // oldest first, so the newest is drawn on top
let last = null;       // where the last disc of this stroke went
let path = [];         // everywhere the brush has been since the last picture
let pile;              // settled discs, stamped down for good
let sky, beamX = 0.3;

function setup() {
  createCanvas(windowWidth, windowHeight);
  noSmooth();
  frameRate(FPS);
  labels = TITLES.filter(t => BLURBS[t]).map(setTitle).filter(Boolean);   // only games we can say something about
  for (let i = 0; i < SPIN_FRAMES; i++) frames.push(renderDisc(REST_TURN + i / SPIN_FRAMES * TWO_PI));
  makeSky();
  makePile();
}

// ---- the writing ----

const wide = (size, word) => [...word].reduce((n, ch) => n + size.font[ch][0].length + size.track, -size.track);

// where to split a long word: between two consonants if it can, else after a vowel
function breakAt(word, fits) {
  const vowel = k => 'AEIOUY'.includes(word[k]);
  for (const good of [k => word[k - 1] === '-', k => vowel(k - 2) && !vowel(k - 1) && !vowel(k) && !/[CSTPG]H|CK/.test(word.slice(k - 1, k + 1)), k => !vowel(k - 1) && !vowel(k) && vowel(k + 1), k => vowel(k - 1) && !vowel(k)]) {
    for (let k = word.length - 3; k > 2; k--) if (fits(k) && good(k)) return k;
  }
  return 0;
}

// break a title into lines of one size, or null if it will not go
function wrapTitle(title, size, hyphens) {
  const gap = 6, lines = [];
  let line = [], x = 0;
  const queue = title.split(' ');
  while (queue.length) {
    let word = queue.shift();
    if (wide(size, word) > LABEL_W) {
      if (!hyphens) return null;
      const n = breakAt(word, k => wide(size, word.slice(0, k) + '-') <= LABEL_W);
      if (!n) return null;
      queue.unshift(word.slice(n));
      word = word.slice(0, n).replace(/-$/, '') + '-';
    }
    const w = wide(size, word);
    if (line.length && x + w > LABEL_W) { lines.push(line); line = []; x = 0; }
    line.push({ word, x });
    x += w + gap;
  }
  lines.push(line);
  return lines.length <= size.lines ? lines : null;
}

// a title as a list of words, each with its place on the label and its lit pixels
function setTitle(title) {
  let size, lines;
  for (const text of [title, title.split(/:| - /)[0]]) {      // too long? drop the subtitle
    for (const hyphens of [false, true]) {
      for (size of hyphens ? SIZES.slice(2) : SIZES) {
        lines = wrapTitle(text, size, hyphens);
        if (lines) break;
      }
      if (lines) break;
    }
    if (lines) break;
  }
  if (!lines) return null;
  const out = Object.assign([], { title }), top = LABEL_END - (lines.length - 1) * size.drop - size.high;   // sits at the foot of the label
  lines.forEach((line, n) => {
    for (const { word, x } of line) {
      const dots = [];
      let along = 0;
      for (const ch of word) {
        size.font[ch].forEach((row, j) => [...row].forEach((c, i) => { if (c === '1') dots.push([along + i, j]); }));
        along += size.font[ch][0].length + size.track;
      }
      out.push({ x: LABEL_X + x, y: top + n * size.drop, high: size.high, dots });
    }
  });
  return out;
}

function nextLabel() {
  if (!bag.length) bag = shuffle(labels);
  return bag.pop();
}

// put a disc's title on the drawing for this step of its turn
function paintDisc(d, step) {
  const f = frames[step], img = new ImageData(new Uint8ClampedArray(f.pixels), BOX_W, BOX_H);
  const ink = k => { img.data[k * 4] = img.data[k * 4 + 1] = img.data[k * 4 + 2] = 0; };
  if (f.clean) {
    // nearly face-on: whole letters, each line dead straight
    for (const w of d.label) {
      const px = round(f.land(LABEL_X, LABEL_END)[0]) + w.x - LABEL_X;
      const py = round(f.land(DISC / 2, w.y + w.high)[1]) - w.high;
      for (const [i, j] of w.dots) {
        const k = (py + j) * BOX_W + px + i;
        if (f.paper[k]) ink(k);
      }
    }
  } else if (f.warp.length) {
    // mid-spin: the writing turns with the disc
    const lit = new Uint8Array(DISC * DISC);
    for (const w of d.label) for (const [i, j] of w.dots) lit[(w.y + j) * DISC + w.x + i] = 1;
    for (const [k, at] of f.warp) if (lit[at]) ink(k);
  }
  d.art.getContext('2d').putImageData(img, 0, 0);
  d.step = step;
}

// ---- the disc: a real 3D slab, ray-marched once per angle into a tiny image ----

// is there plastic here? x and y run 0 to DISC across the face
function solid(x, y) {
  if (x < 0 || y < 0 || x >= DISC || y >= DISC) return false;
  const c = DISC * 0.07;
  if (x - (DISC - c) > y) return false;                       // clipped top right corner
  if (y < 3 && x > DISC * 0.13 && x < DISC * 0.18) return false;   // nick in the top edge
  const ex = min(x, DISC - x), ey = min(y, DISC - y);
  return ex + ey > 3;
}

// which part of the front or back is at x, y: [region number, colour]
function face(x, y, front) {
  const u = x / DISC, v = y / DISC;
  if (u > 0.29 && u < 0.74 && v < 0.33) {
    if (u > 0.53 && u < 0.69 && v > 0.06 && v < 0.27) return [3, BODY];
    return [2, METAL];
  }
  if (front) {
    const in_ = min(x - DISC * 0.08, DISC * 0.92 - x), down = y - DISC * 0.39;
    if (in_ > 0 && down > 0 && in_ + down > 3) {      // label, its top corners rounded off
      return [4, PAPER];
    }
  } else {
    const r = Math.hypot(u - 0.5, v - 0.66);
    if (r < 0.075) return [6, BODY];
    if (r < 0.18) return [5, METAL];
  }
  if (u > 0.14 && u < 0.86 && v < 0.35) return [7, BODY];
  return [1, BODY];
}

function renderDisc(turn) {
  const cy = Math.cos(turn), sy = Math.sin(turn), cx = Math.cos(REST_TILT), sx = Math.sin(REST_TILT);
  // from the world into the disc's own space
  const inv = (x, y, z) => {
    const y1 = y * cx + z * sx, z1 = -y * sx + z * cx;
    return [x * cy - z1 * sy, y1, x * sy + z1 * cy];
  };
  const clean = cy > 0.9;   // near enough face-on to set the writing in whole letters
  const under = new Int32Array(BOX_W * BOX_H);        // which spot on the face each pixel shows
  const ids = new Int8Array(BOX_W * BOX_H), cols = new Array(BOX_W * BOX_H);
  const o = inv(0, 0, -LENS), reach = DISC * 0.75, half = THICK / 2;
  for (let j = 0; j < BOX_H; j++) {
    for (let i = 0; i < BOX_W; i++) {
      const d = inv(i + 0.5 - BOX_W / 2, j + 0.5 - BOX_H / 2, LENS);
      // walk the ray only while it is between the front and back faces
      const a = (-half - o[2]) / d[2], b = (half - o[2]) / d[2];
      const from = max(min(a, b), 1 - reach / LENS) + 1e-6, to = min(max(a, b), 1 + reach / LENS);
      for (let s = from; s < to; s += 0.15 / LENS) {
        const z = o[2] + d[2] * s;
        const x = o[0] + d[0] * s + DISC / 2, y = o[1] + d[1] * s + DISC / 2;
        if (!solid(x, y)) continue;
        const k = j * BOX_W + i;
        // came in through the front, the back, or the rim?
        const step = Math.abs(d[2]) * 0.15 / LENS + 0.001;
        if (d[2] > 0 && z < -half + step) [ids[k], cols[k]] = face(x, y, true);
        else if (d[2] < 0 && z > half - step) [ids[k], cols[k]] = face(x, y, false);
        else { ids[k] = 8; cols[k] = EDGE; }
        under[k] = floor(y) * DISC + floor(x);
        if (cols[k] === BODY && i % 3 === 0) cols[k] = BODY_LIT;
        break;
      }
    }
  }
  const pixels = new Uint8ClampedArray(BOX_W * BOX_H * 4), paper = new Uint8Array(BOX_W * BOX_H), warp = [];
  const put = (k, c) => { pixels.set([c[0], c[1], c[2], 255], k * 4); };
  const at = (i, j) => (i < 0 || j < 0 || i >= BOX_W || j >= BOX_H) ? 0 : ids[j * BOX_W + i];
  for (let j = 0; j < BOX_H; j++) {
    for (let i = 0; i < BOX_W; i++) {
      const k = j * BOX_W + i, id = ids[k];
      if (!id) {
        if (FRINGE && at(i + 1, j)) put(k, GREEN);
        else if (FRINGE && at(i - 1, j)) put(k, PINK);
        continue;
      }
      const rim = !at(i - 1, j) || !at(i + 1, j) || !at(i, j - 1) || !at(i, j + 1);
      const line = rim || (id !== 8 && (at(i + 1, j) !== id || at(i, j + 1) !== id));
      put(k, line ? INK : cols[k]);
      if (id === 4 && !line) { paper[k] = 1; warp.push([k, under[k]]); }
    }
  }
  // where a point on the front face lands in the image
  const land = (x, y) => {
    const a = x - DISC / 2, b = y - DISC / 2, z1 = -a * sy - half * cy;
    const m = LENS / (LENS + b * sx + z1 * cx);
    return [(a * cy - half * sy) * m + BOX_W / 2, (b * cx - z1 * sx) * m + BOX_H / 2];
  };
  return { pixels, paper, warp, clean, land };
}

// ---- the background: stepped diagonal bands, flickering stripes, a drifting beam ----

function makeSky() {
  sky = createImage(ceil(width / PIXEL), ceil(height / PIXEL));
  sky.loadPixels();
}

const LUT = [];
for (let i = 0; i < 256; i++) {
  const f = i / 255 * (SKY.length - 1), a = Math.min(Math.floor(f), SKY.length - 2);
  LUT.push(SKY[a].map((c, n) => c + (SKY[a + 1][n] - c) * (f - a)));
}

function drawSky(brushX) {
  const tick = frameCount, w = sky.width, h = sky.height, t = tick / FPS;
  beamX += (brushX / width - beamX) * 0.12;
  // how blue each diagonal is, in flat steps that slide back and forth
  const slide = 0.05 * Math.sin(t * 0.5), diag = new Float32Array(w + h + 4);
  for (let i = 0; i < diag.length; i++) {
    const f = (i / (w + h) - 0.2 + slide) / 0.5;
    diag[i] = constrain(Math.floor(f * BANDS) / (BANDS - 1), 0, 1) * 255;
  }
  // how much each column is washed out
  const wash = new Float32Array(w), shift = tick % 3, amp = STRIPE * random(0.7, 1);
  for (let x = 0; x < w; x++) {
    const b = (x / w - beamX) / 0.09;
    wash[x] = 1 - BEAM * Math.exp(-b * b) - ((x + shift) % 3 === 0 ? amp : 0) - random(0.05);
  }
  const p = sky.pixels;
  let k = 0;
  for (let y = 0; y < h; y++) {
    const dash = (y + tick) % 4 === 0 ? 0.92 : 1;
    for (let x = 0; x < w; x++, k += 4) {
      const i = x + h - 1 - y, m = Math.max(wash[x] * dash, 0);
      p[k] = LUT[diag[i + 2] * m | 0][0];        // the channels sit a pixel or two apart,
      p[k + 1] = LUT[diag[i] * m | 0][1];        // so each step gets a tinted edge
      p[k + 2] = LUT[diag[i + 1] * m | 0][2];
      p[k + 3] = 255;
    }
  }
  sky.updatePixels();
  image(sky, 0, 0, sky.width * PIXEL, sky.height * PIXEL);
}

// ---- the brush ----

function draw() {
  const now = millis();
  if (PREVIEW) {
    for (let i = 7; i >= 0; i--) {
      const at = now - i * 1000 / FPS / 8, t = at / 1000 * 1.5;
      path.push({ x: width / 2 + width * 0.36 * sin(t * 1.3), y: height / 2 + height * 0.3 * sin(t * 2.1 + 1), at });
    }
  }
  drawSky(PREVIEW ? path[path.length - 1].x : mouseX);
  if (scene !== 'discs') { drawIntro(now); return; }
  for (const p of path) brushTo(p.x, p.y, p.fresh, p.at);
  path = [];

  if (LIFETIME > 0) {
    while (discs.length && now - discs[0].born > LIFETIME * 1000) discs.shift();
  }
  drawingContext.drawImage(pile, 0, 0, pile.width * PIXEL, pile.height * PIXEL);
  for (const d of discs) {
    const left = 1 - min((now - d.born) / (SPIN_TIME * 1000), 1);
    const turn = left * left * left * SPIN_TURNS;            // fast at first, easing into place
    const step = round(turn * SPIN_FRAMES) % SPIN_FRAMES;
    if (step !== d.step) paintDisc(d, step);
    drawingContext.drawImage(d.art, d.x, d.y, BOX_W * PIXEL, BOX_H * PIXEL);
  }
  // once the oldest have settled they join the pile, so there is no limit to how many you can draw
  while (!LIFETIME && discs.length && now - discs[0].born > SPIN_TIME * 1000) {
    const d = discs.shift();
    pile.getContext('2d').drawImage(d.art, round(d.x / PIXEL), round(d.y / PIXEL));
  }
  drawPops(now);
  drawFind(now);
  drawFace(now);
}

// a see-through sheet the size of the window, keeping whatever was on the last one
function makePile() {
  const old = pile;
  pile = document.createElement('canvas');
  pile.width = max(ceil(width / PIXEL), old ? old.width : 0);
  pile.height = max(ceil(height / PIXEL), old ? old.height : 0);
  if (old) pile.getContext('2d').drawImage(old, 0, 0);
}

// the cursor is followed at full speed between pictures, so quick curves stay curved
let drawing = false;
function mousePressed() {
  if (scene !== 'discs') { pressIntro(); return; }
  if (clickFind(mouseX, mouseY) || clickPop(mouseX, mouseY)) return;
  drawing = true;
  path.push({ x: mouseX, y: mouseY, at: millis(), fresh: true });
  countClick(mouseX, mouseY);
}
function mouseDragged() { if (drawing) path.push({ x: mouseX, y: mouseY, at: millis() }); }
function mouseReleased() { drawing = false; }
// fingers do the same; returning false stops the phone sending each tap a second time as a click
// (except on the search box, which needs the real tap to bring up the keyboard)
function touchStarted(e) { if (e.target === field) return; mousePressed(); return false; }
function touchMoved(e) { if (e.target === field) return; mouseDragged(); return false; }
function touchEnded(e) { if (e.target === field) return; mouseReleased(); return false; }

// lay discs every SPACING px along the line from the last disc to here
function brushTo(x, y, fresh, at) {
  if (fresh || !last) {
    last = { x, y };
    if (fresh) closePops();
    stamp(x, y, at, 0, 0);
    return;
  }
  let gap = dist(last.x, last.y, x, y);
  const dx = x - last.x, dy = y - last.y;
  while (gap >= SPACING) {
    last.x += (x - last.x) * SPACING / gap;
    last.y += (y - last.y) * SPACING / gap;
    stamp(last.x, last.y, at, dx, dy);
    gap -= SPACING;
  }
}

// the label for a searched-for game; the few names too long to fit get cut short
function titleLabel(title) {
  const words = title.split(' ');
  for (let n = words.length; n > 0; n--) { const l = setTitle(words.slice(0, n).join(' ')); if (l) return Object.assign(l, { title }); }
  return Object.assign(setTitle('GAME'), { title });
}

function stamp(x, y, at, dx = 0, dy = 0, title) {
  const art = document.createElement('canvas');
  art.width = BOX_W;
  art.height = BOX_H;
  discs.push({
    art,
    label: title ? titleLabel(title) : nextLabel(),
    note: title && !BLURBS[title] ? NO_BLURB : '',
    step: -1,
    x: round(x / PIXEL - BOX_W / 2) * PIXEL,   // snapped to the lo-fi pixel grid
    y: round(y / PIXEL - BOX_H / 2) * PIXEL,
    born: at,
  });
  openPop(discs[discs.length - 1], dx, dy);
}

function keyPressed() {
  if (document.activeElement === field && field) return;      // typing in the search box
  if (key === 'r' || key === 'R') { discs = []; pops = []; pile = null; makePile(); }
  if (keyCode === ENTER && scene === 'intro') logIn('LOGIN');
}

function windowResized() {
  board = null;
  resizeCanvas(windowWidth, windowHeight);
  noSmooth();
  makeSky();
  makePile();
}
