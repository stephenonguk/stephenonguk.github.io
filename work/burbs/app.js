// Burbs generator: Oak Valley. Every part is drawn on the same 1800 x 1800 canvas, so a house is just its parts stacked in order.
// parts.json lists each slot from back to front; a layer is [tint, sheet, x, y, w, h, drawn-at-x, drawn-at-y].
// The version with all eight neighbourhoods and the part choices is kept in page-all-neighbourhoods/.
{
const HOOD = 'oak-valley', s = t => t.split(' ').map(c => '#' + c);

// ---- colours ----
// Oak Valley's own, from "House Colours" and "Low Trim Colours" in Oak Valley Design.psd
const HOUSE = s('ebe5d7 662f6f 8db8ee efcf6c e36f61 011822 204ba5 206d45 f6a8eb'), TRIM = s('ebe5d7 5b2f62 8db8ee efcf6c e36f61 393c3e 507eb8 206d45 f6a4eb');
const GREENS = s('96ba96 649164 548d2a afd840');                                     // from Nord Bank and Hermosa Island
const PAINTS = s('2a808d 69c3db f29676 ab81cf d9ad44 8d4b39 dba1a1 b03030 f7f4c9 d4a773');   // teal, turquoise, peach, lilac, mustard, brick, dusty pink, barn red, lemon, sand: from the other neighbourhoods
const COLOURS = {base:[...HOUSE, ...GREENS, ...PAINTS], roof:s('a63d27 662f6f 011822 204ba5 206d45 e36f61'), trim:TRIM, door:[...HOUSE, ...PAINTS], curtain:HOUSE};

// ---- the fall: every layer drops by itself, one just behind the other, at 24 frames a second ----
const FPS = 24, GAP = 1, NEXT = 1;   // the small delay before each layer, and between houses when there are twelve, in frames
const DROP = [[.88, .95, 1.08], [.70, .94, 1.10], [.48, .93, 1.11], [.24, .93, 1.11]];   // on the way down: [height (1 = up out of sight), width, height]
const EASE = [0, 100, 0, 70, 25];    // how soft each key of the bounce is, as After Effects influence: lands, top of the bounce, lands, top of the little bounce, rests
const LONG = [5, 4, 4, 3], HIGH = [.115, .035], SQUASH = [.22, .07];   // frames between those keys; how high each bounce goes (1 = a whole house); how flat it squashes when it lands
function eased(a, b, x) {   // the curve between two keys with those influences
  if (x <= 0) return 0; if (x >= 1) return 1; const p = a / 100, q = 1 - b / 100; let lo = 0, hi = 1, u = x;
  for (let n = 0; n < 30; n++) { u = (lo + hi) / 2; if (3 * (1 - u) * (1 - u) * u * p + 3 * (1 - u) * u * u * q + u * u * u < x) lo = u; else hi = u; }
  return u * u * (3 - 2 * u);
}
const LAND = [[0, 1 + SQUASH[0] * .6, 1 - SQUASH[0]]];   // it stays squashed for one extra frame, so the hit reads
for (const s of [0, 1, 2, 3]) for (let i = 0; i < LONG[s]; i++) { const e = eased(EASE[s], EASE[s + 1], i / LONG[s]), n = s >> 1, up = s % 2 === 0, q = up ? SQUASH[n] * (1 - e) : 0; LAND.push([HIGH[n] * (up ? e : 1 - e), 1 + q * .6, 1 - q]); }
const LAST = DROP.length + LAND.length;
const ORDER = ['tile', 'base', 'roof', 'win', 'door', 'rwin', 'extra', 'path', 'front-2', 'front-1', 'fence'];   // the roof right behind the walls, so they hit and bounce together

const $ = i => document.getElementById(i), one = $('one'), many = $('many'), stage = $('stage'), tmp = document.createElement('canvas'), t2 = tmp.getContext('2d');
const small = Math.min(screen.width, screen.height) < 600;   // phones: three-quarter size art, to go easy on memory
let wait, was = '', D, num = 1, house, sheets, k = 1, dozen = false, run = 0;

const rng = seed => { let a = 2166136261; for (const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 16777619); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const optsFor = (slot, parts) => Array.isArray(slot.opts) ? slot.opts : slot.opts[(parts[slot.needs] || '').slice(0, slot.needs === 'roof' ? 2 : 1).replace(/^0(?=\d$)/, '0')] || [];
const far = (a, b) => { const v = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = v(a), y = v(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };

// Side yards with a driveway need a "-drive" fence, and the others mustn't have one
const DRIVES = ['01', '02', '12', '31', '32', '40'];
function make(n) {
  const r = rng(HOOD + n), p = {}, pick = a => a[Math.floor(r() * a.length)], col = {};
  for (const slot of D.slots) { const o = optsFor(slot, p); p[slot.id] = o.length && r() < slot.chance ? pick(o).n : null; }
  const drive = DRIVES.includes(p['front-1']);
  if (p.fence && p.fence.includes('drive') !== drive) p.fence = drive ? p.fence + '-drive' : p.fence.replace('-drive', '');
  if (p.fence === '02-drive' || (p.fence === '02' && ['13', '24'].includes(p['front-2']))) p.fence = null;   // no driveway version of 02, and it hides those two
  for (const t of ['base', 'roof', 'trim', 'door', 'curtain']) { const list = COLOURS[t], ok = t === 'base' ? list : list.filter(c => far(col.base, c) > 70); col[t] = pick(ok.length ? ok : list); }   // nothing too close to the walls
  return {parts:p, col};
}
const layersOf = (slot, ho) => (optsFor(slot, ho.parts).find(x => x.n === ho.parts[slot.id]) || {l:[]}).l;
function paint(g, layers, ho) {
  g.imageSmoothingQuality = 'high';
  for (const [tint, q, sx, sy, w, h, dx, dy] of layers) {
    const X = sx * k, Y = sy * k, w2 = w * k, h2 = h * k;
    if (tint && ho.col[tint]) { tmp.width = Math.ceil(w2); tmp.height = Math.ceil(h2); t2.drawImage(sheets[q], X, Y, w2, h2, 0, 0, w2, h2); t2.globalCompositeOperation = 'source-in'; t2.fillStyle = ho.col[tint]; t2.fillRect(0, 0, tmp.width, tmp.height); t2.globalCompositeOperation = 'source-over'; g.drawImage(tmp, 0, 0, w2, h2, dx, dy, w, h); }
    else g.drawImage(sheets[q], X, Y, w2, h2, dx, dy, w, h);
  }
}
const unit = dpr => Number.isInteger(dpr) ? dpr : 1, up = (v, u) => Math.ceil(v / u) * u;   // sizes and positions in whole page pixels: some browsers round halves
function draw(cv, ho, scale, u = 1) {
  const [x0, y0, x1, y1] = D.box, g = cv.getContext('2d');
  cv.width = up((x1 - x0) * scale, u); cv.height = up((y1 - y0) * scale, u); g.scale(scale, scale); g.translate(-x0, -y0);
  for (const slot of D.slots) paint(g, layersOf(slot, ho), ho);
}
// The same house as separate layers, each cropped to whole pixels so it lands exactly where the finished drawing has it
function pieces(burb) {
  const {ho, scale, dpr} = burb, [x0, y0] = D.box, u = unit(dpr), down = v => Math.floor(v / u) * u;
  return D.slots.flatMap(slot => {
    const L = layersOf(slot, ho); if (!L.length) return [];
    const a = down((Math.min(...L.map(l => l[6])) - x0) * scale - 1), b = down((Math.min(...L.map(l => l[7])) - y0) * scale - 1);
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.className = 'piece'; c.width = up((Math.max(...L.map(l => l[6] + l[4])) - x0) * scale + 1, u) - a; c.height = up((Math.max(...L.map(l => l[7] + l[5])) - y0) * scale + 1, u) - b;
    g.setTransform(scale, 0, 0, scale, -x0 * scale - a, -y0 * scale - b); paint(g, L, ho);
    Object.assign(c.style, {left:a / dpr + 'px', top:b / dpr + 'px', width:c.width / dpr + 'px', height:c.height / dpr + 'px', visibility:'hidden'}); c.at = ORDER.indexOf(slot.id); return [c];
  });
}

// ---- on screen ----
const fit = (w, h) => { const [x0, y0, x1, y1] = D.box, z = Math.min(w / (x1 - x0), h / (y1 - y0)); return [(x1 - x0) * z, (y1 - y0) * z, z]; };
let burbs = [];   // what's on screen: {el, flat, ho, scale, dpr, h}
function burb(el, ho, f, dpr) { const flat = document.createElement('canvas'), scale = f[2] * dpr; draw(flat, ho, scale, unit(dpr)); el.style.width = flat.style.width = flat.width / dpr + 'px'; el.style.height = flat.style.height = flat.height / dpr + 'px'; el.replaceChildren(flat); return {el, flat, ho, scale, dpr, h:flat.height / dpr}; }
function picture() {
  const dpr = Math.min(devicePixelRatio || 1, 3); if (stage.clientWidth < 20 || stage.clientHeight < 20 || !house) return;
  one.hidden = dozen; many.hidden = !dozen; document.body.classList.toggle('dozen', dozen); $('twelve').setAttribute('aria-pressed', dozen); $('build').lastChild.textContent = dozen ? 'Another 12' : 'Build another';
  run++; clearTimeout(wait); (dozen ? one : many).replaceChildren(); was = stage.clientWidth + 'x' + stage.clientHeight;   // switching views moves the edges a little: that isn't a resize
  if (!dozen) { const f = fit(stage.clientWidth, stage.clientHeight); burbs = [burb(one, house, f, dpr)]; snap(); return; }
  const w2 = stage.clientWidth, h2 = stage.clientHeight; let best = [0, 0, 0], cols = 1; for (let c = 1; c <= 12; c++) { const f = fit(w2 / c, h2 / Math.ceil(12 / c)); if (f[0] > best[0]) { best = f; cols = c; } }
  many.style.gridTemplateColumns = 'repeat(' + cols + ', auto)';
  burbs = []; many.replaceChildren(...Array.from({length:12}, (_, i) => { const n = 1 + (num - 1 + i * 811) % 9999, b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Open this house'); b.onclick = () => { dozen = false; build(n); }; burbs.push(burb(b, make(n), best, dpr)); return b; })); snap();
}
function pose(c, f, up, h) {   // one layer on one drawing of its fall
  c.style.visibility = f < 0 ? 'hidden' : 'visible'; if (f < 0) return;
  const falling = f < DROP.length, [y, sx, sy] = falling ? DROP[f] : LAND[f - DROP.length] || [0, 1, 1];
  c.style.transform = y || sx !== 1 || sy !== 1 ? `translateY(${(-y * (falling ? up : h)).toFixed(1)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})` : '';
}
function snap() {   // sit on whole screen pixels, so nothing shifts when the loose layers become the finished drawing
  for (const {el} of burbs) el.style.left = el.style.top = '';
  const at = burbs.map(b => b.el.getBoundingClientRect()); burbs.forEach(({el, dpr}, i) => { const q = dpr / unit(dpr), f = v => Math.round(v * q) / q - v + 'px'; el.style.left = f(at[i].left); el.style.top = f(at[i].top); });
}
const settle = b => { b.el.replaceChildren(b.flat); b.flat.style.visibility = ''; b.p = null; };
function lift() {   // swap each finished drawing for its loose layers, waiting above the window
  for (const [i, b] of burbs.entries()) { b.p = pieces(b); [...b.p].sort((x, y) => x.at - y.at).forEach((c, n) => { c.start = n * GAP; }); b.wait = i * NEXT; b.end = b.wait + (b.p.length - 1) * GAP + LAST; b.flat.style.visibility = 'hidden'; b.el.append(...b.p); for (const c of b.p) c.up = c.getBoundingClientRect().bottom + 10; }
}
function show(f) { for (const b of burbs) if (b.p) { if (f >= b.end) settle(b); else for (const c of b.p) pose(c, f - b.wait - c.start, c.up, b.h); } }
function fall() {
  const mine = ++run; if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  lift(); let t0 = 0, last = -1;
  const step = now => { if (mine !== run) return; if (!t0) t0 = now; const f = Math.floor((now - t0) * FPS / 1000); if (f !== last) show(last = f); if (burbs.some(b => b.p)) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
// In the slideshow the page loads a slide early, so the first house waits up in the sky until its slide arrives
const onScreen = () => { try { return parent === window || !frameElement.closest('[inert]'); } catch (e) { return true; } };
let due = false; const hold = () => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { lift(); show(-1); } };
self.loop = () => { if (due) { due = false; const mine = run; setTimeout(() => { if (mine === run && !document.body.classList.contains('off')) fall(); else due = mine === run; }, 450); } document.body.classList.remove('off'); };   // slides.js calls this as the slide comes in
const rest = self.noLoop; self.noLoop = () => { document.body.classList.add('off'); if (rest) rest(); };
function build(n) { due = false; num = n; house = make(n); picture(); if (onScreen()) fall(); else { due = true; hold(); } }
const rand = () => 1 + Math.floor(Math.random() * 9999);
$('build').onclick = one.onclick = () => sheets && build(rand());
$('twelve').onclick = () => { if (!sheets) return; dozen = !dozen; picture(); fall(); };
new ResizeObserver(() => { const now = stage.clientWidth + 'x' + stage.clientHeight; if (now === was) return; was = now; clearTimeout(wait); wait = setTimeout(() => { if (!house || many.contains(document.activeElement)) return; picture(); if (due) hold(); }, 80); }).observe(stage);

// Unpack the art completely before anything is drawn from it. Older browsers without AVIF get the WebP instead.
async function art() {
  const get = async (f, end, type) => createImageBitmap(new Blob([await unlock('art/' + f + end + '.bin')], {type}));
  try { k = small ? .75 : 1; return await Promise.all(D.pages.map(f => get(f, small ? 's' : '', 'image/avif'))); } catch (e) { if (e.message === 'missing' || e instanceof TypeError) throw e; }
  k = .75; return Promise.all(D.pages.map(f => get(f, 'w', 'image/webp')));
}
$('bar').hidden = stage.hidden = false; $('build').lastChild.textContent = 'Loading…';
(async () => {
  D = JSON.parse(new TextDecoder().decode(await unlock('parts.bin')))[HOOD];
  let b = [1e4, 1e4, 0, 0]; for (const sl of D.slots) for (const o of Array.isArray(sl.opts) ? sl.opts : Object.values(sl.opts).flat()) for (const l of o.l) b = [Math.min(b[0], l[6]), Math.min(b[1], l[7]), Math.max(b[2], l[6] + l[4]), Math.max(b[3], l[7] + l[5])];
  D.box = [b[0] - 10, b[1] - 10, b[2] + 10, b[3] + 10];
  sheets = await art(); build(rand());
})().catch(() => { $('build').lastChild.textContent = 'Didn’t load. Refresh to try again'; });
self.burbs = {make, draw, build, COLOURS, FPS, LAND, LAST, get D() { return D; }, get now() { return {num, house, dozen, k, falling:burbs.some(b => b.p)}; }, still(f) { run++; if (!burbs[0].p) lift(); show(f); }};
}
