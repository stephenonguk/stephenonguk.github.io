// The lofi look, after the opening shot of the reel: a small render blown up into chunky pixels, a fixed palette with
// ordered dithering, and a purple-to-blue glow that hugs the board and flares when it pops.
//
// How it works: p5 draws the scene at a low resolution, then paint() squashes that to the palette on a canvas of its own,
// which the browser scales back up with hard pixels. The physics never knows. ?look=led (or any older look) turns it off.
// Colours, pixel size, glow and the deck art are all in this file.
const LOFI = (() => {
  const Q = new URLSearchParams(location.search), on = !Q.has('look') || Q.get('look') === 'lofi';
  const ACROSS = +Q.get('across') || 300;   // pixels across the short side of the page (the reel is about 200)
  const SS = 2;                             // drawn this many times finer, then averaged down
  const SHARE = 0.115;                      // deck length as a share of the page, in the folio
  const FLOOR_ART = Q.has('graffiti');      // the peeps and stickers on the floor
  const px = () => Math.max(2, Math.round(Math.min(innerWidth, innerHeight) / ACROSS));

  const C = {
    black: '#0c0b0b', white: '#fff3e6', cream: '#f0dccb', sand: '#cfb99d', taupe: '#8a7462',
    yellow: '#f9c800', gold: '#e6a806', ochre: '#b87b12', brown: '#6d4712', umber: '#33210f',
    night: '#151022', plum: '#2a1f4c', purple: '#443776', violet: '#6256a6',
    teal: '#15303f', navy: '#184c78', blue: '#1f6bb0', sky: '#4a86cf', peri: '#8fa6ea',
    pink: '#d4566c', maroon: '#8a2c3c', wine: '#431620',
  };
  // which colours may be stippled together (left to itself it mixes browns into the purples)
  const MIX = [
    ['black', 'umber', 'brown', 'ochre', 'gold', 'yellow', 'white'], ['black', 'umber', 'taupe', 'sand', 'cream', 'white'], ['gold', 'yellow', 'cream', 'sand'],
    ['black', 'wine', 'maroon', 'pink', 'cream'], ['pink', 'gold', 'ochre', 'maroon', 'yellow'],
    ['black', 'night', 'plum', 'purple', 'violet', 'peri'], ['black', 'night', 'teal', 'navy', 'blue', 'sky', 'peri', 'white'], ['plum', 'navy', 'teal'],
  ];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

  // ---------- the palette pass ----------
  // for every colour (32 steps a channel): which two palette colours to stipple together, and how much of the second
  function makeLut() {
    const P = Object.values(C).map(rgb), n = P.length, N = 32, out = new Uint8Array(N * N * N * 4), w = [0.55, 0.8, 0.4];
    const pairs = [], names = Object.keys(C), goes = (a, b) => a === b || MIX.some(m => m.includes(a) && m.includes(b));
    for (let i = 0; i < n; i++) for (let j = i; j < n; j++) {
      if (!goes(names[i], names[j])) continue;
      const v = P[j].map((q, k) => (q - P[i][k]) * w[k]), len = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
      pairs.push([i, j, P[i][0] * w[0], P[i][1] * w[1], P[i][2] * w[2], v[0], v[1], v[2], len]);
    }
    for (let b = 0, o = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++, o += 4) {
      const R = r / 31 * 255 * w[0], G = g / 31 * 255 * w[1], B = b / 31 * 255 * w[2];
      let best = 1e9, bi = 0, bj = 0, bt = 0;
      for (const [i, j, a0, a1, a2, v0, v1, v2, len] of pairs) {
        const d0 = R - a0, d1 = G - a1, d2 = B - a2, t = len ? Math.min(1, Math.max(0, (d0 * v0 + d1 * v1 + d2 * v2) / len)) : 0;
        const e0 = d0 - t * v0, e1 = d1 - t * v1, e2 = d2 - t * v2;
        const e = e0 * e0 + e1 * e1 + e2 * e2 + 0.16 * len * t * (1 - t);   // (far-apart pairs look noisy, so they cost more)
        if (e < best) { best = e; bi = i; bj = j; bt = t; }
      }
      out[o] = bi; out[o + 1] = bj; out[o + 2] = Math.round(bt * 255); out[o + 3] = 255;
    }
    return { lut: out, pal: Uint8Array.from(P.flatMap(p => [...p, 255])), n };
  }
  const FRAG = `
precision highp float;
uniform sampler2D uSrc, uLut, uPal;
uniform vec2 uRes;
uniform float uN;
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  vec3 c = texture2D(uSrc, (cell + 0.5) / uRes).rgb;
  float th = bayer4(cell) + 0.03125;
  vec3 k = clamp(floor(c * 31.0 + th), 0.0, 31.0);                    // (dithered into the table too, so its steps do not band)
  vec4 m = texture2D(uLut, vec2((k.r + k.g * 32.0 + 0.5) / 1024.0, (k.b + 0.5) / 32.0));
  float ix = th < m.b ? m.g : m.r;
  gl_FragColor = vec4(texture2D(uPal, vec2((ix * 255.0 + 0.5) / uN, 0.5)).rgb, 1.0);
}`;
  let cv, gl, uni, src;
  function start() {
    cv = document.createElement('canvas'); cv.id = 'lofi';
    document.body.appendChild(cv);
    gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false });
    const prog = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }'], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
    const tex = (unit, filter) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    };
    const { lut, pal, n } = makeLut();
    tex(1, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1024, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, lut);
    tex(2, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pal);
    src = tex(0, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    uni = k => gl.getUniformLocation(prog, k);
    gl.uniform1i(uni('uSrc'), 0); gl.uniform1i(uni('uLut'), 1); gl.uniform1i(uni('uPal'), 2); gl.uniform1f(uni('uN'), n);
  }
  // the page rounded up to whole pixels, and how finely p5 draws it
  function size() {
    const p = px();
    return { p, w: Math.ceil(innerWidth / p), h: Math.ceil(innerHeight / p), density: SS / p + 1e-6 };
  }
  function paint(canvas) {
    if (!cv) start();
    const { p, w, h } = size();
    if (cv.width !== w || cv.height !== h || cv.dataset.p !== String(p)) {
      cv.width = w; cv.height = h; cv.dataset.p = p;
      cv.style.width = w * p + 'px'; cv.style.height = h * p + 'px';
      document.documentElement.style.setProperty('--px', p + 'px');
      gl.viewport(0, 0, w, h); gl.uniform2f(uni('uRes'), w, h);
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---------- the glow ----------
  // pop: 0 at rest (purple, close in, on black), 1 with the board up in the air (blue, wide). It snaps up and eases back
  let pop = 0, lights = { pop: 0, at: Array(12).fill(0), by: [0, 0, 0] };
  function track(d, L, dt) {
    const up = deck.air || deck.grind ? Math.min(1, 0.35 + d.z / (0.7 * L)) : 0, target = fly ? 0.6 : up;
    pop += (target - pop) * (1 - Math.exp(-dt * (target > pop ? 14 : 3.2)));
    const at = [d.x / L, d.y / L, 0.36 * Math.cos(d.yaw), 0.36 * Math.sin(d.yaw)], by = [1.35 + 1.5 * pop, 0, 0];
    ['kicker', 'rail'].forEach((key, i) => {
      const o = BAG_ON && obst[key], h = key === 'rail' ? railLen(L) / L / 2 - 0.1 : 0.15;
      at.push(...(o ? [o.x, o.y, h * Math.cos(o.yaw), h * Math.sin(o.yaw)] : [0, 0, 0, 0]));
      by[i + 1] = o && !o.hidden ? 0.75 : 0;
    });
    lights = { pop, at, by };
  }

  // ---------- the decks ----------
  // Drawn for the bottom (portrait: w across, h along) and the grip (landscape on the page). wide: which way the face reads
  const TAU = Math.PI * 2;
  const pill = (x, cx, cy, len, thick, a) => { x.lineCap = 'round'; x.lineWidth = thick; x.beginPath(); x.moveTo(cx - Math.sin(a) * len / 2, cy - Math.cos(a) * len / 2); x.lineTo(cx + Math.sin(a) * len / 2, cy + Math.cos(a) * len / 2); x.stroke(); };
  // the reel's smiley, squashed to fit rx by ry (its line keeps one weight, as it does on the end card)
  function face(x, cx, cy, rx, ry, mood = 1, ink = C.black) {
    const t = Math.min(rx, ry) * 0.26;
    x.save(); x.translate(cx, cy); x.strokeStyle = ink; x.lineCap = 'round';
    pill(x, -rx * 0.3, -ry * 0.34, ry * 0.26, t, 0); pill(x, rx * 0.3, -ry * 0.34, ry * 0.26, t, 0);
    x.lineWidth = t; x.beginPath();
    if (mood > 0) x.ellipse(0, ry * 0.08, rx * 0.62, ry * 0.52, 0, 0.12, Math.PI - 0.12);
    else x.ellipse(0, ry * 0.62, rx * 0.42, ry * 0.36, 0, Math.PI + 0.25, TAU - 0.25);
    x.stroke(); x.restore();
  }
  function ball(x, cx, cy, rx, ry, mood = 1) {
    const g = x.createRadialGradient(cx - rx * 0.25, cy - ry * 0.4, 0, cx, cy, Math.max(rx, ry) * 1.15);
    g.addColorStop(0, C.yellow); g.addColorStop(0.55, C.yellow); g.addColorStop(0.82, C.gold); g.addColorStop(1, C.brown);
    x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.fill();
    face(x, cx, cy, rx, ry, mood);
  }
  const fade = (x, w, h, stops) => { const g = x.createLinearGradient(0, 0, 0, h); stops.forEach(([a, c]) => g.addColorStop(a, c)); x.fillStyle = g; x.fillRect(0, 0, w, h); };
  function keys(x, w, h) {   // the laptop's keyboard
    fade(x, w, h, [[0, C.white], [0.4, C.cream], [1, C.sand]]);
    const wide = w > h, rows = wide ? 3 : 8, cols = wide ? 8 : 3, gx = w * (wide ? 0.09 : 0.1), gy = h * (wide ? 0.1 : 0.09), cw = (w - 2 * gx) / cols, ch = (h - 2 * gy) / rows, s = Math.min(cw, ch) * 0.13;
    x.fillStyle = C.black;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { x.fillRect(gx + c * cw + s, gy + r * ch + s, cw - 2 * s, ch - 2 * s); }
  }
  // each: base (the ply's edge and the noses), wheels, and what goes on both sides. w and h: the side as you read it
  const ART = [
    { base: C.yellow, wheel: C.cream, draw(x, w, h) { fade(x, w, h, [[0, C.yellow], [0.5, C.yellow], [1, C.ochre]]); face(x, w / 2, h / 2, w * (w > h ? 0.3 : 0.4), h * (w > h ? 0.46 : 0.3)); } },
    { base: C.maroon, wheel: C.yellow, draw(x, w, h) { fade(x, w, h, [[0, C.pink], [0.45, C.maroon], [1, C.wine]]); const r = Math.min(w, h) * 0.43; ball(x, w / 2, h / 2, r, r, -1); } },
    { base: C.cream, wheel: C.sky, draw: keys },
    { base: C.purple, wheel: C.peri, draw(x, w, h) {
      x.fillStyle = C.plum; x.fillRect(0, 0, w, h);
      const m = Math.min(w, h), g = x.createRadialGradient(0, 0, m * 0.36, 0, 0, m * 1.15);
      g.addColorStop(0, C.peri); g.addColorStop(0.35, C.sky); g.addColorStop(0.65, C.purple); g.addColorStop(1, C.plum);
      x.save(); x.translate(w / 2, h / 2); x.fillStyle = g; x.fillRect(-w / 2, -h / 2, w, h); x.restore();
      ball(x, w / 2, h / 2, m * 0.38, m * 0.38);
    } },
    { base: C.blue, wheel: C.pink, draw(x, w, h) {
      fade(x, w, h, [[0, C.sky], [0.5, C.blue], [1, C.navy]]);
      const wide = w > h, m = Math.min(w, h);             // squashed, like the ones on the end card
      ball(x, w / 2, h / 2, (wide ? 0.95 : 0.36) * m, (wide ? 0.4 : 0.92) * m);
    } },
    { base: C.gold, wheel: [C.pink, C.sky, C.cream, C.violet], draw(x, w, h) {
      const wide = w > h, g = wide ? x.createLinearGradient(0, 0, w, 0) : x.createLinearGradient(0, h, 0, 0);
      [[0.06, C.plum], [0.3, C.maroon], [0.5, C.pink], [0.7, C.gold], [0.92, C.yellow]].forEach(([a, c]) => g.addColorStop(a, c));
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    } },
  ];
  // the board's texture for deck i. turn: how the bottom reads, as makePeepDeck has it (0: stood on end, in the quiver)
  function deckTex(i, boardTex, boardModel, size, turn) {
    const a = ART[i % ART.length], c = makeBlackDeck(boardTex, rgb(a.base)), G = GRAPHIC;
    const x = c.getContext('2d'), k = c.width / 1024;
    const im = x.getImageData(0, 0, c.width, Math.round(288 * k)), d = im.data, lo = rgb(C.taupe), hi = rgb(C.white);
    for (let i = 0; i < d.length; i += 4) {                                               // the trucks: cream plastic, like the laptop, not grey metal
      const v = (d[i] + d[i + 1] + d[i + 2]) / 765;
      if (v > 0.2 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) < 26) for (let q = 0; q < 3; q++) d[i + q] = lo[q] + (hi[q] - lo[q]) * v;
    }
    x.putImageData(im, 0, 0);
    paintWheels(c, boardModel, Array.isArray(a.wheel) ? a.wheel.map(rgb) : rgb(a.wheel));
    const side = (B, along, rot) => {        // a picture 3.2 x 1 (or 1 x 3.2), turned and stretched onto its patch of the texture
      const W = along ? 230 : 736, H = along ? 736 : 230, s = scratch(W, H); a.draw(s.getContext('2d'), W, H);
      x.save(); x.beginPath(); x.rect(B.x * k, B.y * k, B.w * k, B.h * k); x.clip();
      x.translate((B.x + B.w / 2) * k, (B.y + B.h / 2) * k); x.scale(B.w * k / 230, B.h * k / 736); x.rotate(rot);
      x.drawImage(s, -W / 2, -H / 2); x.restore();
    };
    side(G, turn === 0, turn);
    for (const gx of [452, 677]) side({ x: gx, y: 290, w: 226, h: 734 }, false, GRIP_TURN);   // the grip is two pieces in the texture, over and under
    if (size === c.width) return fromCanvas(c);
    const out = scratch(size, Math.round(size * c.height / c.width)), o = out.getContext('2d');
    o.imageSmoothingQuality = 'high'; o.drawImage(c, 0, 0, out.width, out.height);
    return fromCanvas(out);
  }
  const GRIP_TURN = -Math.PI / 2;

  if (on) document.documentElement.classList.add('lofi');
  return { on, px, size, paint, track, glowing: () => lights, deckTex, C, rgb, SHARE, FLOOR_ART };
})();
