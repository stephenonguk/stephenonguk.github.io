// Everything around the brush: the After School intro, the pop-ups and the smiley.
// All drawn at the same lo-fi size as the discs.

const POP_WIDE = 150;       // pop-up width in lo-fi pixels
const POP_DELAY = 0.5;      // seconds after a disc starts spinning before its pop-up opens
const POP_LIFE = 5;         // in a long stroke, seconds before older pop-ups drop away (the next click closes them all)
const FACE_FIRST = 20;      // the smiley turns up somewhere in the first 20 clicks
const FACE_REST = 50;       // then stays away for at least this many
const FACE_SIZE = 62;       // his radius in lo-fi pixels

const GREY = [200, 200, 208], GREY_LIT = [214, 214, 222];
const YELLOW = [255, 206, 0], YELLOW_LIT = [255, 216, 44];

// on the Play page, keep clear of the bar along the top and the tabs along the bottom
const EMBEDDED = window.parent !== window;
const CLEAR = EMBEDDED ? { top: PHONE ? 118 : 78, bottom: 80 } : { top: 4, bottom: 4 };

const ramp = (t, a, b) => Math.min(Math.max((t - a) / (b - a), 0), 1);
const easeOut = u => 1 - (1 - u) ** 3;
const mix = (a, b, u) => a + (b - a) * u;
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const pen = c => c.getContext('2d', { willReadFrequently: true });

// draw a lo-fi picture at lo-fi coordinates
function put(art, x, y, w, h) {
  drawingContext.drawImage(art, Math.round(x) * PIXEL, Math.round(y) * PIXEL, (w || art.width) * PIXEL, (h || art.height) * PIXEL);
}

// colour fringe down both sides of anything drawn
function addFringe(d, w, h) {
  if (!FRINGE) return;
  const solid = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k++) solid[k] = d[k * 4 + 3] ? 1 : 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      if (solid[k]) continue;
      if (x < w - 1 && solid[k + 1]) d.set([...GREEN, 255], k * 4);
      else if (x > 0 && solid[k - 1]) d.set([...PINK, 255], k * 4);
    }
  }
}

// ---- pop-ups ----

let pops = [], popSide = 0;

function measure(txt) { return [...txt].reduce((n, ch) => n + (SERIF[ch] || SERIF['?'])[0], 0); }

function writeText(d, w, txt, x, y) {
  for (const ch of txt) {
    const [step, rows] = SERIF[ch] || SERIF['?'];
    rows.split(' ').forEach((row, j) => [...row].forEach((v, i) => {
      const a = parseInt(v, 16) / 15, k = ((y + j) * w + x + i - 1) * 4;
      if (a) for (let n = 0; n < 3; n++) d[k + n] = mix(d[k + n], [20, 18, 40][n], a);
    }));
    x += step;
  }
}

function makePop(txt) {
  const lines = [''];
  for (const word of txt.split(' ')) {
    const line = lines[lines.length - 1], next = line ? line + ' ' + word : word;
    if (line && measure(next) > POP_WIDE - 18) lines.push(word); else lines[lines.length - 1] = next;
  }
  const w = POP_WIDE, bar = 16, h = bar + 7 + lines.length * 15 + 24;
  const art = sheet(w + 2, h), g = pen(art), img = g.createImageData(w + 2, h), d = img.data, W = w + 2;
  const box = (x, y, bw, bh, c) => { for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) d.set([...c, 255], (j * W + i) * 4); };
  const frame = (x, y, bw, bh, c) => { box(x, y, bw, bh, INK); box(x + 1, y + 1, bw - 2, bh - 2, c); };
  frame(1, 0, w, h, PAPER);
  frame(1, 0, w, bar, GREY);
  for (let x = 3; x < w - 1; x += 3) box(x, 1, 1, bar - 2, GREY_LIT);
  frame(5, 2, 12, 12, PAPER);
  writeText(d, W, 'X', 7, 1);
  lines.forEach((line, n) => writeText(d, W, line, 10, bar + 5 + n * 15));
  const say = random() < 0.86 ? 'OK' : random(['OH', '???']), bw = 28, bx = Math.round((w - bw) / 2), by = h - 21;
  box(bx + 1, by + 1, bw, 15, INK);
  frame(bx, by, bw, 15, PAPER);
  writeText(d, W, say, bx + Math.round((bw - measure(say)) / 2) + 1, by);
  addFringe(d, W, h);
  g.putImageData(img, 0, 0);
  return { art, w: W, h, ok: [bx, by, bw, 15], close: [5, 2, 12, 12] };
}

// a pop-up opens beside the stroke, on whichever side has more room, so it stays off the trail
function openPop(disc, dx, dy) {
  const txt = BLURBS[disc.label.title];
  if (!txt) return;
  const p = makePop(txt), W = width / PIXEL, H = height / PIXEL;
  const cx = disc.x / PIXEL + BOX_W / 2, cy = disc.y / PIXEL + BOX_H / 2, long = Math.hypot(dx, dy);
  let nx = 0, ny = 1;
  if (long > 0) { nx = -dy / long; ny = dx / long; } else popSide = 0;
  const room = nx * (W / 2 - cx) + ny * (H / 2 - cy);
  if (long > 0 && (!popSide || room * popSide < -0.15 * H)) popSide = room < 0 ? -1 : 1;   // stay on one side unless it runs out
  const side = popSide || (room < 0 ? -1 : 1);
  nx *= side; ny *= side;
  const away = 0.92 * (Math.abs(nx) * (DISC + p.w) / 2 + Math.abs(ny) * (DISC + p.h) / 2);
  p.x = constrain(cx + nx * away - p.w / 2, 2, Math.max(2, W - p.w - 2));
  p.y = constrain(cy + ny * away - p.h / 2, CLEAR.top / PIXEL, Math.max(CLEAR.top / PIXEL, H - p.h - CLEAR.bottom / PIXEL));
  p.from = [cx, cy];
  p.at = disc.born + POP_DELAY * 1000;
  pops.push(p);
}

function drawPops(now) {
  let newest = null;
  for (const p of pops) if (now >= p.at && !p.fell) newest = p;
  for (const p of pops) {
    if (now < p.at) continue;
    if (!p.shown) p.shown = 0;
    p.shown++;
    if (p.shown < 3) {      // zooms open from its disc as an empty outline
      const u = p.shown / 3, w = Math.round(p.w * u), h = Math.round(p.h * u);
      const x = Math.round(mix(p.from[0], p.x + p.w / 2, u) - w / 2), y = Math.round(mix(p.from[1], p.y + p.h / 2, u) - h / 2);
      drawingContext.fillStyle = '#000';
      for (const [a, b, c, e] of [[x, y, w, 1], [x, y + h, w, 1], [x, y, 1, h], [x + w, y, 1, h + 1]]) drawingContext.fillRect(a * PIXEL, b * PIXEL, c * PIXEL, e * PIXEL);
      continue;
    }
    if (!p.fell && p !== newest && now - p.at > POP_LIFE * 1000) p.fell = now;
    const t = p.fell ? (now - p.fell) / 1000 : 0;
    p.drop = 900 * t * t;
    put(p.art, p.x, p.y + p.drop);
  }
  pops = pops.filter(p => !p.fell || p.y + p.drop < height / PIXEL);
}

// clicking to put down the next disc closes whatever is open
function closePops() {
  const now = millis();
  pops = pops.filter(p => p.shown);
  for (const p of pops) if (!p.fell) p.fell = now;
}

// clicking a pop-up's X or OK drops it
function clickPop(x, y) {
  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i], a = x / PIXEL - p.x, b = y / PIXEL - p.y;
    if (p.fell || !(p.shown > 2) || a < 0 || b < 0 || a > p.w || b > p.h) continue;
    if (![p.ok, p.close].some(([bx, by, bw, bh]) => a >= bx - 2 && b >= by - 2 && a <= bx + bw + 2 && b <= by + bh + 2)) return false;
    p.fell = millis();
    return true;
  }
  return false;
}

// ---- the smiley: just appears, then melts off the bottom ----

let faceBorn = null, faceX = 0, faceY = 0, clicks = 0, faceDue = 1 + Math.floor(Math.random() * FACE_FIRST), faceArt = null;

// [across, half width, starts, how far down it reaches, lets go], in face radii and seconds
const DRIPS = [[-0.02, 0.12, -1, 1.75, 0.6], [0.47, 0.14, -1, 1.4, 0.95], [-0.29, 0.1, 0.1, 1.65, 1.6], [-0.86, 0.12, 0.3, 1.2, 1.4],
  [0.85, 0.14, 0.35, 1.6, 1.5], [-0.6, 0.09, 0.45, 1.05, 1.45], [0.2, 0.1, 0.65, 1.25, 1.55], [-0.02, 0.11, 0.75, 1.45, 1.65]];
const WOBBLE = [[-1, 0], [-0.78, 0.3], [-0.5, 0.52], [-0.2, 0.44], [0.12, 0.6], [0.42, 0.74], [0.68, 0.5], [1, 0]];

function countClick(x, y) {
  clicks++;
  if (clicks < faceDue) return;
  faceDue = clicks + FACE_REST + 1 + Math.floor(Math.random() * FACE_FIRST);
  const r = FACE_SIZE * PIXEL;
  faceX = constrain(x, r * 1.1, Math.max(r * 1.1, width - r * 1.1)) / PIXEL;
  faceY = constrain(y, r * 1.1, Math.max(r * 1.1, height - r * 1.8)) / PIXEL;
  faceBorn = millis();
}

function drawFace(now) {
  if (faceBorn === null) return;
  const t = (now - faceBorn) / 1000, R = FACE_SIZE, W = Math.ceil(R * 2.6), H = Math.ceil(R * 5.2);
  const go = ramp(t, 1.45, 2.3), slide = t > 1.5 ? 420 * (t - 1.5) ** 2 : 0;
  if (faceY - R + slide - 10 > height / PIXEL && t > 2) { faceBorn = null; return; }
  if (!faceArt) faceArt = sheet(W, H);
  const g = pen(faceArt);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W, H);
  g.setTransform(R, 0, 0, R, W / 2, R * 1.15);
  const rx = mix(1, 0.62, go), ry = mix(1, 1.42, go), cy = ry - 1, side = 0.2 * ramp(t, 1.3, 1.9);
  const body = new Path2D();
  body.ellipse(0, cy, rx, ry, 0, 0, 7);
  const goo = new Path2D();
  goo.addPath(body);
  for (const [x, w, start, reach, off] of DRIPS) {
    if (t < start) continue;
    const free = Math.max(0, t - off), end = mix(0.7, reach, easeOut(ramp(t, start, start + 0.7))) + 5 * free * free;
    const top = free ? end - 0.42 : 0.1;
    goo.roundRect(x - w, top, w * 2, end - top, w);
  }
  g.lineJoin = 'round';
  g.fillStyle = g.strokeStyle = '#000';
  g.lineWidth = 0.075;
  if (side) { g.save(); g.translate(-side, 0); g.stroke(body); g.fill(body); g.restore(); g.fillRect(-side, cy - ry, side, 0.03); }
  g.stroke(goo);
  g.fillStyle = '#fc0';
  g.fill(goo);
  // eyes stretch, the smile gives way
  const sag = ramp(t, 0.45, 1.2), pull = easeOut(sag);
  g.fillStyle = '#000';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(s * 0.36 * rx, (-0.36 + 0.06 * pull) * ry + cy, 0.15 * mix(1, 0.85, pull), mix(0.21, 0.36, pull) * ry, s * -0.14, 0, 7);
    g.fill();
    g.fillRect(s * 0.7 * rx - 0.13, 0.02 * ry + cy - 0.05, 0.26, 0.1);
  }
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const s = -1 + i / 20;
    let n = 0;
    while (n < WOBBLE.length - 2 && s > WOBBLE[n + 1][0]) n++;
    const at = i => WOBBLE[Math.min(Math.max(i, 0), WOBBLE.length - 1)][1];
    const u = (s - WOBBLE[n][0]) / (WOBBLE[n + 1][0] - WOBBLE[n][0]);
    const bent = curvePoint(at(n - 1), at(n), at(n + 1), at(n + 2), u);
    const y = mix(0.72 * Math.sqrt(Math.max(0, 1 - s * s)), bent, pull) + 0.02;
    g.lineTo(s * 0.7 * rx, y * ry + cy);
  }
  g.lineWidth = 0.1;
  g.stroke();
  // back to flat lo-fi colours
  const img = g.getImageData(0, 0, W, H), d = img.data;
  for (let k = 0; k < W * H; k++) {
    if (d[k * 4 + 3] < 128) { d[k * 4 + 3] = 0; continue; }
    d.set([...(d[k * 4] < 128 ? INK : (k % W) % 3 ? YELLOW : YELLOW_LIT), 255], k * 4);
  }
  addFringe(d, W, H);
  g.putImageData(img, 0, 0);
  put(faceArt, faceX - W / 2, faceY - R * 1.15 + slide);
}

// ---- the intro: AFTER SCHOOL computer club. Log in or sign up to get to the discs ----

let scene = PREVIEW ? 'discs' : 'intro', introAt = null, leftAt = 0, pressed = '', board = null;
const BUTTONS = { LOGIN: [33, 837, 478, 963], SIGNUP: [435, 837, 875, 963] };
const BLUES = [[120, 205, 250], [86, 170, 250], [60, 130, 248], [40, 92, 246], [26, 60, 240], [16, 34, 225], [10, 20, 200], [6, 12, 170]];

// a shape in one flat colour, with an outline if it has one
function cutOut(shape, k, box, colour, outlined, bold = 0) {
  const pad = 4, w = Math.ceil((box[2] - box[0]) * k) + pad * 2, h = Math.ceil((box[3] - box[1]) * k) + pad * 2;
  const mask = draws => {
    const g = pen(sheet(w, h));
    g.setTransform(k, 0, 0, k, pad - box[0] * k, pad - box[1] * k);
    draws(g);
    return g.getImageData(0, 0, w, h).data;
  };
  const fill = mask(g => { g.fill(shape); if (bold) { g.lineWidth = bold / k; g.stroke(shape); } });
  const line = outlined ? mask(g => { g.lineWidth = 2.2 / k; g.lineJoin = 'round'; g.fill(shape); g.stroke(shape); }) : fill;
  const art = sheet(w, h), g = pen(art), img = g.createImageData(w, h);
  for (let n = 3; n < fill.length; n += 4) {
    if (fill[n] > 127) img.data.set([...colour, 255], n - 3);
    else if (line[n] > 127) img.data.set([...INK, 255], n - 3);
  }
  addFringe(img.data, w, h);
  g.putImageData(img, 0, 0);
  return { art, x: box[0] * k - pad, y: box[1] * k - pad };
}

function makeBoard() {
  const pad = EMBEDDED ? CLEAR : { top: 24, bottom: 24 };
  const side = Math.min(width * 0.94, height - pad.top - pad.bottom) / PIXEL, k = side / 1000;
  const whole = letters => { const p = new Path2D(); for (const [, d] of letters) p.addPath(new Path2D(d)); return p; };
  board = { k, side, x: (width / PIXEL - side) / 2, y: (pad.top + (height - pad.top - pad.bottom - side * PIXEL) / 2) / PIXEL };
  const after = whole(LOGO.AFTER), school = whole(LOGO.SCHOOL), A = [18, 27, 972, 460], B = [34, 312, 981, 640], C = [36, 556, 974, 842];
  board.after = cutOut(after, k, A, INK);
  board.afterEcho = cutOut(after, k, A, PAPER, true);
  board.school = cutOut(school, k, B, PAPER, true);
  board.schoolEcho = BLUES.map(c => cutOut(school, k, B, c, true));
  board.club = LOGO.CLUB.map(([, d]) => cutOut(new Path2D(d), k, C, INK));
  board.clubEcho = LOGO.CLUB.map(([, d]) => cutOut(new Path2D(d), k, C, PAPER, true));
  const beam = new Path2D('M0 565h48v14h-17v212h17v14h-48v-14h17v-212h-17z');
  board.beam = cutOut(beam, k, [0, 565, 48, 805], PAPER, true);
  for (const name in BUTTONS) {
    const b = BUTTONS[name], pill = new Path2D(), txt = whole(LOGO[name]);
    pill.roundRect(b[0], b[1], b[2] - b[0], b[3] - b[1], 63);
    board[name] = [false, true].map(lit => {
      const back = cutOut(pill, k, b, lit ? PAPER : name === 'LOGIN' ? [8, 10, 190] : BODY, true);
      const front = cutOut(txt, k, b, lit ? BODY : PAPER, false, 0.7);
      pen(back.art).drawImage(front.art, 0, 0);
      return back;
    });
    board[name].edge = cutOut(pill, k, b, INK);
  }
}

function overButton() {
  if (!board) return '';
  const x = (mouseX / PIXEL - board.x) / board.k, y = (mouseY / PIXEL - board.y) / board.k;
  for (const name of ['SIGNUP', 'LOGIN']) {
    const b = BUTTONS[name];
    if (x >= b[0] && x <= b[2] && y >= b[1] - 8 && y <= b[3] + 8) return name;
  }
  return '';
}

function drawIntro(now) {
  if (!board) makeBoard();
  if (introAt === null) introAt = now;
  const t = (now - introAt) / 1000, S = board.side;
  const out = scene === 'leaving' ? Math.max(0, (now - leftAt) / 1000 - 0.17) : 0;
  const lay = (s, dx, dy) => put(s.art, board.x + s.x + dx * S, board.y + s.y + dy * S);
  const fall = (lag = 0) => 2.6 * Math.max(0, out - lag) ** 2;

  // AFTER climbs in from the bottom right, trailing white copies
  const afterAt = u => { const e = 1 - easeOut(ramp(u, 0, 0.95)); return [0.62 * e, 1.05 * e - fall()]; };
  for (let n = 8; n > 0; n--) if (t < 1.8 && t - n * 0.075 > 0) lay(board.afterEcho, ...afterAt(t - n * 0.075));
  lay(board.after, ...afterAt(t));

  // SCHOOL swoops up from the bottom left, over the top and down into place, trailing blues
  const schoolAt = u => {
    const v = ramp(u, 0.85, 1.95);
    const y = v < 0.45 ? mix(1, -0.36, easeOut(v / 0.45)) : mix(-0.36, 0, easeOut((v - 0.45) / 0.55));
    return [-0.55 * (1 - easeOut(ramp(v, 0, 0.7))), y];
  };
  if (t > 0.85) {
    for (let n = 8; n > 0; n--) if (t < 2.7 && t - n * 0.065 > 0.85) lay(board.schoolEcho[n - 1], ...schoolAt(t - n * 0.065));
    for (let n = 3; n > 0; n--) if (out) { const o = 2.6 * Math.max(0, out - 0.05 - n * 0.08) ** 2; lay(board.schoolEcho[n * 2 - 1], 0, o); }
    const [x, y] = schoolAt(t);
    lay(board.school, x, y + fall(0.05));
  }

  // the buttons flip open
  const over = scene === 'intro' ? overButton() : pressed;
  [['LOGIN', 1.05], ['SIGNUP', 1.25]].forEach(([name, start]) => {
    if (t < start) return;
    const turn = (1 - easeOut(ramp(t, start, start + 0.9))) * Math.PI * 1.5, open = Math.max(0.06, Math.abs(Math.cos(turn)));
    const s = board[name][over === name ? 1 : 0], h = Math.max(2, Math.round(s.art.height * open));
    const x = board.x + s.x, y = board.y + s.y + (s.art.height - h) / 2 + fall(0.12) * S;
    const thick = Math.round(Math.abs(Math.sin(turn)) * 7);
    if (thick) put(board[name].edge.art, x, y + thick, s.art.width, h);
    put(s.art, x, y, s.art.width, h);
  });

  // computer club gets typed
  const typed = Math.min(Math.floor((t - 2.35) / 0.085) + 1, 13);
  if (t > 2 && typed <= 13) {
    let right = 6;
    LOGO.CLUB.forEach(([edge], i) => {
      const n = i < 8 ? i : i + 1;      // the space takes a beat too
      if (typed <= n) return;
      const age = t - 2.35 - n * 0.085;
      if (age < 0.28) lay(board.clubEcho[i], 0.02 * (1 - age / 0.28) + 0.006, -0.008);
      lay(board.club[i], 0, fall(0.09));
      right = edge;
    });
    if (typed === 9) right += 26;
    if (t < 4 && !out) lay(board.beam, (typed > 0 ? right + 8 : 30) / 1000, 0);
  }

  cursor(over && scene === 'intro' ? HAND : scene === 'intro' ? ARROW : CROSS);
  if (out > 0.85) { scene = 'discs'; board = null; }
}

function pressIntro() {
  if (scene !== 'intro' || introAt === null) return;
  const t = (millis() - introAt) / 1000, name = t > 1.4 ? overButton() : '';
  if (name) logIn(name);
  else if (t < 4) introAt = millis() - 4000;      // impatient: jump to the end
}

function logIn(name) {
  if (t0() < 2) introAt = millis() - 4000;
  pressed = name;
  scene = 'leaving';
  leftAt = millis();
  try { if (window.parent !== window && window.parent.nowDraw) window.parent.nowDraw(); } catch (e) { /* on its own page */ }
}
const t0 = () => (millis() - introAt) / 1000;
