// The other film species. Two templates (slender elapid, heavy viper) plus the
// colours, bands and blotches that tell each snake apart, matched to the photos.
import { curve, rng, smooth } from './snake.js';
import { daboia, speckle, viperSeeds } from './species.js';
const PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ---------- painting helpers (u = 0 snout .. 1 tail, a = angle, 0 spine .. PI belly) ----------
const brush = (x, w, h, sp) => {
  const L = sp.length, r = u => Math.max(0.04, sp.radius(u)), X = u => u * w, Y = a => (a / PI * 0.5 + 0.5) * h;
  return {
    X, Y, r, L,
    // colours by angle, mirrored left and right
    base(stops) { const g = x.createLinearGradient(0, 0, 0, h); for (const [a, c] of stops) { g.addColorStop(0.5 - a / PI * 0.5, c); g.addColorStop(0.5 + a / PI * 0.5, c); } x.fillStyle = g; x.fillRect(0, 0, w, h); },
    along(u0, u1, c0, c1) { const g = x.createLinearGradient(X(u0), 0, X(u1), 0); g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; x.fillRect(X(Math.min(u0, u1)), 0, X(Math.abs(u1 - u0)), h); },
    blob(u, a, ru, ra, c, wob = 0.08, seed = 1, pw = 1) { const px = ru / L * w, py = ra / (2 * PI * r(u)) * h; x.fillStyle = c; x.beginPath(); for (let i = 0; i <= 44; i++) { const t = i / 44 * 2 * PI, k = 1 + wob * Math.sin(3 * t + seed * 2.1) + wob * 0.6 * Math.sin(5 * t + seed * 4.7), cs = Math.cos(t), sn = Math.sin(t); x[i ? 'lineTo' : 'moveTo'](X(u) + Math.sign(cs) * Math.pow(Math.abs(cs), pw) * px * k, Y(a) + Math.sign(sn) * Math.pow(Math.abs(sn), pw) * py * k); } x.fill(); },
    poly(pts, c) { x.fillStyle = c; x.beginPath(); pts.forEach(([u, a], i) => x[i ? 'lineTo' : 'moveTo'](X(u), Y(a))); x.closePath(); x.fill(); },
    band(u, half, a0, a1, c, seed = 1, wob = 0.25) { const n = 14, l = [], q = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, d = 1 + wob * Math.sin(i * 1.9 + seed * 3) + wob * 0.6 * Math.sin(i * 3.7 + seed); l.push([u - half * d, a]); q.unshift([u + half * d, a]); } this.poly([...l, ...q], c); },
  };
};
const headBrush = (x, w, h) => { const X = t => t * w, Y = a => (a / PI * 0.5 + 0.5) * h; return { X, Y,
  poly(pts, c, blur = 0) { for (const s of [-1, 1]) { x.filter = blur ? `blur(${blur}px)` : 'none'; x.fillStyle = c; x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(s * p[1]))); x.closePath(); x.fill(); } x.filter = 'none'; },
  dot(t, a, rt, ra, c, blur = 0) { x.filter = blur ? `blur(${blur}px)` : 'none'; x.fillStyle = c; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(X(t), Y(s * a), rt * w, ra / (2 * PI) * h, 0, 0, 7); x.fill(); } x.filter = 'none'; },
  below(line, c, blur = 6) { const p = []; for (let t = 0; t <= 1.001; t += 0.05) p.push([t, line(t)]); this.poly([...p, [1.02, 3.2], [-0.02, 3.2], [-0.02, line(0)]], c, blur); } }; };

// ---------- elapids: big symmetrical head plates, round pupils ----------
const plates = (mouth, eye) => () => {
  const out = [[0.004, 0, 0.012], [0.02, 1.35, 0.0]], pair = (t, a, w = 0) => out.push([t, a, w], [t, -a, w]);
  pair(0.085, 0.44); pair(0.185, 0.46, 0.012); out.push([0.355, 0, 0.022]); pair(0.35, 0.74, 0.016); pair(0.575, 0.36, 0.060);
  pair(0.10, 1.12, 0.004); pair(0.225, 1.10, 0); pair(eye[0], eye[1], 0.022); pair(0.425, 0.98, -0.004); pair(0.435, 1.32, -0.004);
  pair(0.54, 1.02, 0.014); pair(0.555, 1.38, 0.010); pair(0.68, 0.95, 0.010); pair(0.69, 1.28, 0.010);
  for (const t of [0.05, 0.13, 0.215, 0.305, 0.405, 0.515, 0.635]) { pair(t, mouth(t) - 0.24, t > 0.4 ? 0.014 : 0.004); pair(t + 0.02, mouth(t) + 0.24, t > 0.4 ? 0.010 : 0); }
  pair(0.17, 2.78, 0.012); pair(0.33, 2.80, 0.014); pair(0.33, 2.42, 0); pair(0.47, 2.45, 0.004); pair(0.47, 2.86, 0.006);
  for (let k = 0; k < 9; k++) { const t = 0.60 + k * 0.05; for (let j = 0; j < 13; j++) { const a = (j + (k & 1) * 0.5) * 0.25; if (a > PI || (t < 0.76 && a < 1.0) || (a < 1.9 && t < 0.755)) continue; if (a === 0) out.push([t, 0, -0.004]); else pair(t, a, -0.004); } }
  return out;
};
const M = curve([[0, 1.70], [0.1, 1.86], [0.3, 1.94], [0.55, 1.88], [0.72, 1.74], [1, 1.74]]);
const elapidHead = (o = {}) => { const nk = o.neck || 0.19, wide = o.wide || 1, long = o.snoutW || 1, tall = o.tall || 1, eye = o.eye || [0.33, 1.10]; return {
  width: curve([[0, 0.105 * long], [0.08, 0.128 * long], [0.2, 0.152 * long], [0.34, 0.180], [0.52, 0.212 * wide], [0.70, Math.max(0.222 * wide, nk * 0.96)], [0.86, Math.max(0.200, nk * 0.98)], [1, nk]]),
  top: curve([[0, 0.080 * tall], [0.08, 0.112 * tall], [0.2, 0.142 * tall], [0.36, 0.168 * tall], [0.55, 0.172 * tall], [0.8, Math.max(0.172, nk * 0.9)], [1, nk]]),
  bottom: curve([[0, 0.070], [0.08, 0.088], [0.25, 0.105], [0.5, 0.125], [0.75, Math.max(0.145, nk * 0.8)], [1, nk]]),
  square: curve([[0, 0.82], [0.15, 0.70], [0.4, 0.70], [0.7, 0.84], [1, 1]]),
  snout: 0.11, eye, brow: o.brow ?? 0.012, socket: 0.012, lip: 0.007, mouth: M, mouthEnd: 0.62, nostril: [0.085, 1.10, 0.036], plate: true, seeds: plates(M, eye) }; };
const slender = (L, hl, r, neck, o = {}) => { const u = hl / L; return curve([[0, neck], [u, neck], [u + 0.045, neck + (r - neck) * 0.26], [0.24, r * 0.92], [0.5, r], [0.70, r * 0.88], [0.84, r * 0.56], [0.93, r * 0.30], [1, 0.012]].map(k => [k[0], k[1] * (o.k || 1)])); };
function elapid(o) {
  const hl = o.headLength, sp = { rows: 34, flat: 1.03, roughness: 0.36, specular: 0.8, relief: 0.42, headRelief: 0.5, tongue: '#1d1116', bodyRings: 700, ...o };
  sp.neck = o.neck || 0.2 * hl; sp.radius = o.radius || slender(o.length, hl, o.r, sp.neck); sp.head = { ...elapidHead({ neck: sp.neck / hl, ...(o.headShape || {}) }), ...(o.headMore || {}) };
  sp.eye = { r: 0.062, sink: 0.50, pupil: 118, iris: ['#2a1c10', '#6b4a24', '#8d6a3a', '#3a2412', '#120b06'], ...(o.eye || {}) }; return sp;
}

// ---------- vipers: many small scales, heavy body, slit pupils ----------
const vm = curve([[0, 1.74], [0.1, 1.88], [0.3, 1.98], [0.55, 1.94], [0.72, 1.80], [1, 1.8]]);
function viper(o) {
  const hl = o.headLength, n = (o.neck || 0.2 * hl) / hl, w = o.wide || 1, eye = o.eyeAt || [0.33, 0.98], hs = o.hs || 1;
  const sp = { rows: 50, flat: 1.12, roughness: 0.6, specular: 0.45, relief: 0.55, headRelief: 0.62, tongue: '#22131a', ...o };
  const u = hl / o.length, r = o.r; sp.neck = n * hl;
  sp.radius = curve([[0, sp.neck], [u, sp.neck], [u + 0.03, sp.neck * 1.08], [0.20, r * 0.76], [0.32, r * 0.95], [0.50, r], [0.68, r * 0.88], [0.80, r * 0.62], [o.tailAt || 0.87, r * 0.38], [0.94, r * 0.24], [1, o.rattle ? 0.09 : 0.012]]);
  sp.head = { width: curve([[0, 0.125 * (o.snoutW || 1)], [0.08, 0.158 * (o.snoutW || 1)], [0.2, 0.200], [0.32, 0.235 * w], [0.5, 0.300 * w], [0.68, 0.345 * w], [0.8, 0.320 * w], [0.92, 0.24], [1, n]]),
    top: curve([[0, 0.100 * hs], [0.08, 0.135 * hs], [0.2, 0.165 * hs], [0.32, 0.188 * hs], [0.5, 0.186 * hs], [0.7, 0.188 * hs], [0.86, 0.19], [1, n]]),
    bottom: curve([[0, 0.105], [0.08, 0.120], [0.25, 0.135], [0.5, 0.165], [0.7, 0.18], [0.86, 0.185], [1, n]]),
    square: curve([[0, 0.78], [0.15, 0.62], [0.35, 0.66], [0.7, 0.84], [1, 1]]), snout: 0.10, eye, brow: 0.036, socket: 0.020, lip: 0.014, mouth: vm, mouthEnd: 0.74, nostril: [0.085, 1.10, 0.036], seeds: viperSeeds(vm, 0.74, eye, o.scaleSize || 0.034), ...(o.headMore || {}) };
  sp.eye = { r: 0.058, sink: 0.52, slit: 26, iris: ['#7a5a26', '#b8924a', '#caa862', '#7c5a2a', '#2c1c0c'], ...(o.eye || {}) }; return sp;
}

// ================= species =================
const S = {}; S.russells = daboia;

S.inland = elapid({ sci: 'Oxyuranus microlepidotus', skull: true, cell: 0.9, tip: 0.55, length: 17, headLength: 0.74, r: 0.29, neck: 0.165, rows: 34, roughness: 0.30, relief: 0.50,
  // smooth dark brown, each scale edged in gold-brown, fading to a glossy black head
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(3); b.base([[0, '#46321f'], [0.9, '#4f3924'], [1.5, '#664b2e'], [2.1, '#8d6d42'], [2.45, '#c2a065'], [3.14, '#d2b377']]);
    for (let i = 0; i < 5200; i++) { const a = (R() * 2 - 1) * 2.1; b.blob(R(), a, 0.030, 0.024, R() < 0.60 ? `rgba(28,18,12,${0.14 + R() * 0.24})` : `rgba(172,128,74,${0.10 + R() * 0.20})`, 0, i); }
    b.along(0.03, 0.26, 'rgba(17,12,11,.95)', 'rgba(17,12,11,0)'); b.along(0.62, 1, 'rgba(34,23,15,0)', 'rgba(30,20,14,.6)'); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#15100f'; x.fillRect(0, 0, w, h); b.below(t => 2.1, '#3a2c22', 14); b.below(t => 2.55, '#a98d60', 16); speckle(x, w, h, 700, 4, ['rgba(84,62,44,.20)', 'rgba(0,0,0,.2)'], 2, 7); },
  eye: { iris: ['#120c08', '#23170e', '#2c1d11', '#150d08', '#0a0604'] } });

S.dubois = elapid({ sci: 'Aipysurus duboisii', length: 9, headLength: 0.70, r: 0.25, neck: 0.185, rows: 26, flat: 0.94, relief: 0.5, roughness: 0.5, paddle: { from: 0.86, height: 4.6 }, headShape: { snoutW: 1.12, wide: 1.12, tall: 1.12, eye: [0.31, 0.92] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(8); b.base([[0, '#6d5c4c'], [0.9, '#8a7460'], [1.6, '#cdb08c'], [2.3, '#ead3ae'], [3.14, '#efdcbc']]);
    for (let i = 0, u = 0.09; u < 0.97; u += 0.037, i++) { b.poly([[u - 0.020, 0], [u - 0.004, 1.5 + R() * 0.3], [u + 0.003, 1.75], [u + 0.010, 1.4], [u + 0.021, 0], [u + 0.010, -1.4], [u + 0.003, -1.75], [u - 0.004, -1.5]], 'rgba(46,34,28,.80)'); }
    for (let i = 0; i < 1500; i++) b.blob(R(), (R() * 2 - 1) * 2.2, 0.03, 0.03, R() < 0.5 ? 'rgba(240,214,170,.42)' : 'rgba(44,32,26,.34)', 0, i); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#76604d'; x.fillRect(0, 0, w, h); b.below(t => 1.55, '#d9bf98', 18); speckle(x, w, h, 1500, 4, ['rgba(40,28,22,.35)', 'rgba(238,214,176,.3)'], 3, 9); },
  eye: { r: 0.050, iris: ['#6a4a2a', '#a37a42', '#8a6434', '#4a3018', '#160d07'], pupil: 105 } });

S.mamba = elapid({ sci: 'Dendroaspis polylepis', skull: true, gape: 1.0, hood: { from: 0.040, peak: 0.075, to: 0.15, width: 1.45, cup: 0.20 }, cell: 0.35, tip: 0.18, length: 24, headLength: 0.92, r: 0.26, neck: 0.155, rows: 28, roughness: 0.42, relief: 0.40,
  radius: slender(24, 0.92, 0.26, 0.155), headShape: { snoutW: 0.92, wide: 0.86, tall: 1.12, brow: 0.018, eye: [0.40, 1.06] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(5); b.base([[0, '#383734'], [1.0, '#41403d'], [1.6, '#585653'], [2.1, '#827f7c'], [2.5, '#a8a4a1'], [3.14, '#b9b4b0']]); b.along(0.030, 0.095, 'rgba(120,117,115,.42)', 'rgba(120,117,115,0)'); b.along(0.45, 1, 'rgba(34,33,34,0)', 'rgba(32,31,32,.50)');
    for (let i = 0; i < 1400; i++) b.blob(R(), (R() * 2 - 1) * 1.8, 0.035, 0.026, R() < 0.5 ? 'rgba(24,24,28,.22)' : 'rgba(132,132,142,.14)', 0, i); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#454341'; x.fillRect(0, 0, w, h); b.poly([[0.80, 0], [1.02, 0], [1.02, 1.5], [0.80, 1.5]], '#55524f', 40); b.below(t => 1.30 + 0.42 * t, '#6e6b69', 38); b.below(t => 1.66 + 0.40 * t, '#969290', 28); b.below(t => 2.15 + 0.2 * t, '#b3aeab', 20); b.dot(0.40, 1.06, 0.08, 0.32, 'rgba(18,18,22,.55)', 12); b.dot(0.02, 0.9, 0.05, 0.9, 'rgba(176,174,182,.40)', 18); speckle(x, w, h, 500, 4, ['rgba(26,26,30,.14)', 'rgba(200,200,210,.10)'], 2, 7); },
  eye: { r: 0.070, sink: 0.62, pupil: 136, iris: ['#08080a', '#1c1b1e', '#3a393e', '#151417', '#050506'] }, tongue: '#0a080b' });

S.brown = elapid({ sci: 'Pseudonaja textilis', skull: true, cell: 0.9, tip: -0.25, length: 15, headLength: 0.68, r: 0.23, neck: 0.145, rows: 30, roughness: 0.32, relief: 0.46, headShape: { snoutW: 0.98, wide: 0.88, eye: [0.32, 1.08] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(6); b.base([[0, '#5d3d1f'], [0.9, '#6e4a27'], [1.5, '#957041'], [2.1, '#cdb27c'], [3.14, '#e2d1a4']]);
    for (let i = 0; i < 1500; i++) b.blob(R(), (R() * 2 - 1) * 1.9, 0.045, 0.03, R() < 0.55 ? 'rgba(50,28,11,.18)' : 'rgba(204,150,82,.16)', 0, i); for (let i = 0; i < 160; i++) b.blob(R(), (R() < 0.5 ? -1 : 1) * (2.4 + R() * 0.6), 0.030, 0.030, 'rgba(178,104,62,.34)', 0.1, i); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#6c4a2a'; x.fillRect(0, 0, w, h); b.below(t => 1.50 + 0.12 * t, '#c39f68', 18); b.below(t => 2.0, '#ecd6a4', 16); speckle(x, w, h, 600, 4, ['rgba(70,38,14,.16)', 'rgba(240,196,126,.16)'], 2, 7); },
  eye: { r: 0.060, pupil: 112, iris: ['#2a1206', '#a04a14', '#d47424', '#6a2c0c', '#160a04'] } });

const cobraHood = { from: 0.045, peak: 0.10, to: 0.215, width: 2.55, cup: 0.35 };
S.forest = elapid({ sci: 'Naja melanoleuca', cell: 0.5, length: 18, headLength: 0.88, r: 0.33, neck: 0.215, rows: 24, roughness: 0.20, specular: 1, relief: 0.40, hood: { ...cobraHood, width: 2.2 }, headShape: { wide: 1.08, eye: [0.32, 1.02] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(2); b.base([[0, '#0d1110'], [1.6, '#131817'], [2.2, '#1a201e'], [3.14, '#1e2422']]);
    for (const [u, k] of [[0.075, 0.016], [0.135, 0.020]]) b.band(u, k, 2.0, PI, '#e8dca6', 3, 0.05), b.band(u, k, -PI, -2.0, '#e8dca6', 3, 0.05); b.poly([[0.03, 2.1], [0.062, 2.1], [0.062, PI], [0.03, PI]], '#eadfae'); b.poly([[0.03, -2.1], [0.062, -2.1], [0.062, -PI], [0.03, -PI]], '#eadfae');
    for (let i = 0, u = 0.05; u < 0.13; u += 0.011, i++) for (const s of [-1, 1]) b.band(u, 0.0024, s * 1.25, s * 2.3, 'rgba(226,218,160,.75)', i, 0.3);
    for (let i = 0; i < 260; i++) b.blob(0.05 + R() * 0.5, (R() * 2 - 1) * 1.9, 0.03, 0.02, 'rgba(210,206,160,.30)', 0, i); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#3d3a24'; x.fillRect(0, 0, w, h); b.poly([[0.45, 0], [0.62, 0.9], [1, 1.2], [1, 0]], '#12140f', 22); b.below(t => 1.28, '#cfc48c', 12); b.below(t => 2.3, '#e9deb0', 10);
    for (const s of [-1, 1]) for (const t of [0.13, 0.215, 0.305, 0.405, 0.515, 0.635, 0.76]) { x.strokeStyle = '#0c0d0a'; x.lineWidth = 15; x.lineCap = 'round'; x.beginPath(); x.moveTo(b.X(t + 0.045), b.Y(s * 1.32)); x.lineTo(b.X(t + 0.055), b.Y(s * 2.02)); x.stroke(); } },
  eye: { r: 0.060, iris: ['#0d0a07', '#2c2415', '#3a301c', '#191309', '#080604'] } });

// diamond-backed rattlesnakes: every diamond has a one-scale pale rim, a dark ring and a brown, dusted centre
const rattler = (o, c) => viper({ skull: true, rattle: 9, tailAt: 0.90, ...o, headMore: { pit: [0.20, 1.24, 0.034], ...(o.headMore || {}) },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(3), L = this.length; b.base([[0, c.back], [1.0, c.side], [2.0, c.low], [2.5, c.belly], [3.14, c.belly]]);
    const dust = (n, a0, a1, cols, k = 1) => { for (let i = 0; i < n; i++) { const a = (R() < 0.5 ? -1 : 1) * (a0 + R() * (a1 - a0)); b.blob(R(), a, 0.028 * k, 0.022 * k, cols[Math.floor(R() * cols.length)], 0.1, i); } };
    dust(6500, 0, 2.35, c.scales); let u = 0.082, i = 0; const D = c.reach;
    while (u < 0.90) { const r = b.r(u), k = Math.min(1, r / this.r), st = (0.50 * k + 0.12) * c.step / L, hu = st * 0.5, shape = (f, grow) => { const H = hu * f + grow / L, A = D * f + grow / r, p = []; const n = 9; for (const [su, sa] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) for (let q = 0; q < n; q++) { const v = q / n, t = su * sa > 0 ? 1 - v : v, d = 1 - Math.pow(t, 1.12); p.push([u + su * H * d * (1 + 0.05 * Math.sin(i * 3 + q)), sa * A * Math.pow(t, 0.92)]); } return p; };
      const ring = shape(1, 0); b.poly(ring, c.dark); b.poly(shape(0.60, 0), c.mid); b.poly(shape(0.34, 0), c.core);
      for (let q = 0; q < 34 * k; q++) { const t = R() * 2 * PI, m = Math.sqrt(R()) * 0.58; b.blob(u + Math.cos(t) * hu * m, Math.sin(t) * D * m, 0.034, 0.026, R() < 0.55 ? c.fleck : c.pale, 0.1, q); }
      for (let q = 0; q < ring.length; q++) { const [pu, pa] = ring[q], [nu, na] = ring[(q + 1) % ring.length]; for (let m = 0; m < 3; m++) { if (R() > c.rimKeep) continue; const v = m / 3; b.blob(pu + (nu - pu) * v, pa + (na - pa) * v, c.rimW, c.rimW * 0.8, c.rim, 0.12, q + m); } }
      for (const s of [-1, 1]) { // flank blotches: below each gap, and a smaller row under each diamond
        b.blob(u + st * 0.02, s * (D + 0.52), 0.11 * k, 0.085 * k, c.spot, 0.25, i); b.blob(u + st * 0.5, s * (D + 0.30), 0.06 * k, 0.05 * k, c.spot, 0.3, i + 4); b.blob(u + st * 0.5, s * (D + 0.86), 0.08 * k, 0.06 * k, c.spot, 0.3, i + 7);
        for (let q = 0; q < 5; q++) b.blob(u + st * R(), s * (D + 0.25 + R() * 0.8), 0.038, 0.028, c.rim, 0.1, q); }
      u += st; i++; }
    dust(2600, 0, 2.4, c.dustOver, 0.9);
    x.fillStyle = c.tail[0]; x.fillRect(b.X(0.905), 0, w * 0.1, h); for (let q = 0; q < 5; q++) { x.fillStyle = c.tail[1]; x.fillRect(b.X(0.910 + q * 0.018), 0, w * 0.010, h); } },
  paintHead(x, w, h) { const b = headBrush(x, w, h), R = rng(8); x.fillStyle = c.head; x.fillRect(0, 0, w, h); b.below(t => 2.02, c.belly, 14); speckle(x, w, h, 5200, 4, c.headSpecks, 1.5, 5);
    if (c.brow) b.poly([[0.13, 0], [0.13, 0.75], [0.22, 0.98], [0.34, 0.86], [0.27, 0.42], [0.24, 0]], c.brow, 9);          // dark band across the front of the crown
    b.poly([[0.29, 0.92], [0.42, 0.90], [0.62, 1.02], [0.90, 1.34], [0.90, 1.48], [0.62, 1.20], [0.42, 1.06], [0.30, 1.06]], c.stripe, 3); b.poly([[0.31, 1.06], [0.42, 1.08], [0.62, 1.22], [0.90, 1.50], [0.86, 1.84], [0.62, 1.76], [0.36, 1.50]], c.mask, 4);
    b.poly([[0.235, 1.18], [0.275, 1.22], [0.44, 1.76], [0.40, 1.86], [0.24, 1.42]], c.stripe, 3); b.poly([[0.05, 1.05], [0.20, 1.12], [0.21, 1.46], [0.30, 1.82], [0.08, 1.74]], c.mask, 6);
    for (const t of [0.05, 0.11, 0.17, 0.24]) b.dot(t, 1.74, 0.010, 0.13, c.lip, 5); for (let i = 0; i < 26; i++) b.dot(0.3 + R() * 0.6, R() * 0.8, 0.008 + R() * 0.008, 0.03 + R() * 0.03, c.fleck, 2); } });
S.eastdb = rattler({ sci: 'Crotalus adamanteus', tip: 0.35, length: 15, headLength: 1.12, r: 0.52, neck: 0.25, rows: 58, relief: 0.85, roughness: 0.62, wide: 1.10,
  eye: { iris: ['#3d3018', '#6e5a32', '#7c683c', '#4a3a1e', '#17110a'] } },
  { back: '#4d4336', side: '#594e3e', low: '#746851', belly: '#c6b890', rim: '#bfae80', rimKeep: 0.90, rimW: 0.031, dark: '#0f0c0a', mid: '#352c22', core: '#4f4334', pale: 'rgba(118,100,74,.75)', fleck: 'rgba(18,14,11,.8)', spot: 'rgba(20,16,12,.86)', head: '#5e5040', brow: 'rgba(16,12,10,.88)', mask: '#18130f', stripe: '#b3a278', lip: 'rgba(150,134,98,.75)', step: 1.02, reach: 1.22, tail: ['#6e6350', '#1a1511'],
    scales: ['rgba(26,20,14,.42)', 'rgba(40,32,22,.35)', 'rgba(164,146,104,.42)', 'rgba(120,104,76,.40)'], dustOver: ['rgba(18,14,10,.22)', 'rgba(170,150,108,.16)'], headSpecks: ['rgba(22,16,12,.42)', 'rgba(140,120,94,.30)', 'rgba(94,78,60,.3)'] });
S.westdb = rattler({ sci: 'Crotalus atrox', tip: 0.45, length: 13, headLength: 1.02, r: 0.45, neck: 0.225, rows: 58, relief: 0.85, roughness: 0.70, wide: 1.08,
  eye: { iris: ['#4a3822', '#84683f', '#97794c', '#5a452a', '#1c140b'] } },
  { back: '#836a50', side: '#8a7156', low: '#a48c6e', belly: '#d9c8aa', rim: 'rgba(214,198,172,.85)', rimKeep: 0.50, rimW: 0.027, dark: '#4f3826', mid: '#69503a', core: '#7a6048', pale: 'rgba(172,142,106,.7)', fleck: 'rgba(66,42,25,.8)', spot: 'rgba(84,58,37,.62)', head: '#8c7052', brow: 'rgba(96,70,48,.45)', mask: '#66492f', stripe: '#ab9070', lip: 'rgba(171,144,112,.6)', step: 1.12, reach: 1.15, tail: ['#e2dccd', '#16120f'],
    scales: ['rgba(74,48,29,.42)', 'rgba(98,68,42,.34)', 'rgba(204,178,142,.38)', 'rgba(176,146,110,.36)'], dustOver: ['rgba(62,40,24,.30)', 'rgba(222,200,166,.20)'], headSpecks: ['rgba(66,44,28,.36)', 'rgba(196,168,132,.28)', 'rgba(118,90,64,.28)'] });

S.gaboon = viper({ sci: 'Bitis gabonica', skull: true, cell: 0.5, length: 14, headLength: 1.5, r: 0.66, neck: 0.27, rows: 58, flat: 1.30, relief: 0.72, roughness: 0.80, specular: 0.22, eyeAt: [0.25, 1.00], scaleSize: 0.024,
  // a broad, flat, leaf-shaped head on a thin neck, with two small horns on the snout
  headMore: { brow: 0.020, lip: 0.010, horn: 0.062,
    width: curve([[0, 0.110], [0.08, 0.142], [0.2, 0.190], [0.32, 0.252], [0.5, 0.362], [0.66, 0.440], [0.76, 0.444], [0.86, 0.372], [0.94, 0.262], [1, 0.18]]),
    top: curve([[0, 0.080], [0.08, 0.112], [0.2, 0.142], [0.32, 0.150], [0.5, 0.146], [0.7, 0.150], [0.86, 0.160], [1, 0.18]]),
    bottom: curve([[0, 0.085], [0.08, 0.100], [0.25, 0.115], [0.5, 0.135], [0.7, 0.150], [0.86, 0.165], [1, 0.18]]) },
  paint(x, w, h) { const b = brush(x, w, h, this), L = this.length, DARK = '#2b1c15', K = '#17100d';
    b.base([[0, '#4a3428'], [0.6, '#7d5d48'], [1.4, '#a07a5f'], [2.2, '#b89a78'], [2.5, '#cdb48c'], [3.14, '#d6c096']]);
    const steps = []; for (let u = 0.112; u < 0.99;) { const k = clamp(b.r(u) / 0.66, 0.2, 1), st = (0.16 + 0.92 * k) / L; steps.push([u, st, k]); u += st; }
    const both = (u, st, pts, c) => { for (const s of [-1, 1]) { const q = u * 97 + s * 5, wide = 1 + 0.07 * Math.sin(q * 1.7); b.poly(pts.map(([d, a], i) => [u + st * (d * wide + 0.018 * Math.sin(q + i * 2.3)), s * (a + 0.035 * Math.sin(q * 1.3 + i * 1.9))]), c); } };
    for (const [u, st] of steps) { const g = u + st / 2; // brown shapes with a cream bar, between the triangles
      both(g, st, [[-0.20, 0.40], [0.20, 0.40], [0.37, 0.95], [0.40, 1.45], [0.24, 2.36], [-0.24, 2.36], [-0.40, 1.45], [-0.37, 0.95]], '#59402f');
      both(g, st, [[-0.17, 0.46], [0.17, 0.46], [0.335, 0.97], [0.36, 1.43], [0.21, 2.34], [-0.21, 2.34], [-0.36, 1.43], [-0.335, 0.97]], '#94705a');
      both(g, st, [[-0.10, 0.52], [0.10, 0.52], [0.125, 1.0], [0.20, 1.6], [0.19, 2.40], [-0.19, 2.40], [-0.20, 1.6], [-0.125, 1.0]], 'rgba(190,158,116,.75)');
      both(g, st, [[-0.055, 0.60], [0.055, 0.60], [0.085, 1.0], [0.145, 1.6], [0.14, 2.40], [-0.14, 2.40], [-0.145, 1.6], [-0.085, 1.0]], '#cdb287'); }
    for (const [u, st, k] of steps) {
      both(u, st, [[-0.40, 0.36], [0.40, 0.36], [0.25, 0.80], [0.10, 0.98], [-0.10, 0.98], [-0.25, 0.80]], DARK);
      both(u, st, [[-0.27, 0.46], [0.27, 0.46], [0.17, 0.74], [-0.17, 0.74]], '#5c4b42');
      both(u, st, [[-0.09, 0.86], [0.09, 0.86], [0.30, 1.40], [0.20, 1.50], [0, 1.16], [-0.20, 1.50], [-0.30, 1.40]], '#c4bcae');
      both(u, st, [[-0.05, 1.06], [0.05, 1.06], [0.30, 1.50], [0.45, 2.30], [-0.45, 2.30], [-0.30, 1.50]], K);
      both(u, st, [[-0.03, 1.40], [0.03, 1.40], [0.19, 1.66], [0.31, 2.34], [-0.31, 2.34], [-0.19, 1.66]], '#75656a'); }
    // the back: one dark band that swells and narrows, carrying long cream blocks
    for (const [u, st] of steps) {
      b.poly([[u - st * 0.52, 0.22], [u - st * 0.38, 0.40], [u + st * 0.38, 0.40], [u + st * 0.52, 0.22], [u + st * 0.52, -0.22], [u + st * 0.38, -0.40], [u - st * 0.38, -0.40], [u - st * 0.52, -0.22]], DARK);
      b.poly([[u - st * 0.60, 0.13], [u - st * 0.42, 0.05], [u - st * 0.42, -0.05], [u - st * 0.60, -0.13]], '#74543f');
      b.poly([[u - st * 0.37, 0.215], [u, 0.185], [u + st * 0.37, 0.215], [u + st * 0.33, 0], [u + st * 0.37, -0.215], [u, -0.185], [u - st * 0.37, -0.215], [u - st * 0.33, 0]], '#d9c9a4'); }
    const R = rng(6); // single darker and paler scales, thickest on the flanks
    for (let i = 0; i < 9000; i++) { const a = (R() * 2 - 1) * 2.5; if (Math.abs(a) < 0.24 && R() < 0.8) continue; b.blob(R(), a, 0.030 + R() * 0.02, 0.024 + R() * 0.012, R() < 0.62 ? `rgba(34,22,16,${0.12 + R() * 0.26})` : `rgba(226,208,178,${0.08 + R() * 0.16})`, 0, i); } for (let i = 0; i < 260; i++) b.blob(R(), (R() < 0.5 ? -1 : 1) * (2.45 + R() * 0.6), 0.05, 0.05, 'rgba(70,52,44,.45)', 0.1, i); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#b09873'; x.fillRect(0, 0, w, h);
    b.poly([[0.0, 0.3], [0.0, 2.0], [0.22, 2.0], [0.24, 0.8], [0.12, 0.3]], 'rgba(186,152,92,.45)', 22); b.below(t => 2.12, '#cdbb98', 12);
    b.poly([[0.12, 0], [0.12, 0.018], [0.5, 0.020], [0.86, 0.040], [1.01, 0.10], [1.01, 0]], '#4d3526', 2);           // midrib of the leaf
    b.poly([[0.86, 0.34], [0.93, 0.26], [1.01, 0.36], [1.01, 0.95], [0.92, 0.85]], '#4a3425', 3);                     // corners of the crown
    b.poly([[0.23, 0.94], [0.45, 1.00], [0.70, 1.17], [0.90, 1.38], [0.93, 1.75], [0.90, 2.12], [0.55, 2.16], [0.30, 1.98], [0.21, 1.98]], '#dccca8', 3);
    b.poly([[0.255, 1.02], [0.46, 1.10], [0.70, 1.27], [0.885, 1.46], [0.90, 1.80], [0.87, 2.05], [0.60, 2.08]], '#35221a', 2);
    b.poly([[0.225, 1.15], [0.262, 1.15], [0.36, 2.02], [0.20, 2.02]], '#4a3122', 2);
    for (const s of [-1, 1]) { x.filter = 'blur(5px)'; x.strokeStyle = 'rgba(36,22,14,.75)'; x.lineWidth = 12; x.beginPath(); x.ellipse(b.X(0.25), b.Y(s * 1.0), 46, 40, 0, 0, 7); x.stroke(); x.filter = 'none'; }
    speckle(x, w, h, 5200, 4, ['rgba(96,68,44,.26)', 'rgba(255,244,220,.14)', 'rgba(128,94,62,.22)'], 1.5, 5); },
  eye: { r: 0.047, sink: 0.50, slit: 22, fwd: 0.55, iris: ['#8f7a6c', '#cdbcab', '#b7a08e', '#6d574a', '#1e1510'] } });

S.mulga = elapid({ sci: 'Pseudechis australis', skull: true, cell: 0.9, tip: -0.35, length: 17, headLength: 0.86, r: 0.38, neck: 0.22, rows: 24, roughness: 0.30, relief: 0.50, headShape: { wide: 1.12, eye: [0.31, 1.06] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(4); b.base([[0, '#5f4228'], [1.0, '#6f4f31'], [1.6, '#957349'], [2.1, '#cdb181'], [3.14, '#e2cf9f']]); for (let i = 0; i < 3200; i++) b.blob(R(), (R() * 2 - 1) * 2.0, 0.030, 0.030, R() < 0.55 ? 'rgba(46,28,14,.15)' : 'rgba(196,154,100,.13)', 0, i); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#674a30'; x.fillRect(0, 0, w, h); b.below(t => 1.45, '#94724c', 20); b.below(t => 2.05, '#d6bf92', 14); speckle(x, w, h, 700, 4, ['rgba(50,30,16,.16)', 'rgba(210,172,120,.12)'], 2, 7); },
  eye: { r: 0.050, pupil: 112, iris: ['#2c1408', '#8d4a20', '#b06830', '#58280e', '#140a04'] } });

S.monocled = elapid({ sci: 'Naja kaouthia', cell: 0.35, skull: true, tip: -0.2, length: 14, headLength: 0.84, r: 0.29, neck: 0.205, rows: 24, roughness: 0.30, hood: cobraHood, headShape: { wide: 1.08, eye: [0.32, 1.02] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(7); b.base([[0, '#54432a'], [1.1, '#665234'], [1.7, '#94794a'], [2.2, '#cfb87c'], [3.14, '#dfcd98']]); b.along(0.2, 0.5, 'rgba(30,26,22,0)', 'rgba(36,30,24,.35)');
    for (let i = 0, u = 0.24; u < 0.96; u += 0.032, i++) b.band(u, 0.0045, -1.7, 1.7, 'rgba(196,174,116,.34)', i, 0.35); for (let i = 0; i < 700; i++) b.blob(R(), (R() * 2 - 1) * 1.7, 0.035, 0.025, 'rgba(26,20,12,.32)', 0, i);
    b.blob(0.118, 0, 0.235, 0.170, '#d9cba0', 0.03, 2); b.blob(0.118, 0, 0.180, 0.128, '#2a2015', 0.04, 3); b.blob(0.118, 0, 0.075, 0.052, '#a8926080', 0.05, 4);
    x.filter = 'blur(4px)'; for (const [u, k, c] of [[0.185, 0.011, 'rgba(66,62,60,.80)'], [0.212, 0.004, 'rgba(86,80,72,.45)']]) { b.band(u, k, 1.95, 3.5, c, 2, 0.05); b.band(u, k, -1.95, -3.5, c, 2, 0.05); } for (const q of [-1, 1]) b.blob(0.155, q * 2.25, 0.060, 0.048, 'rgba(44,33,20,.85)'); x.filter = 'none'; },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#6d5a35'; x.fillRect(0, 0, w, h); b.below(t => 1.42, '#c3b079', 18); b.below(t => 2.05, '#e6daa9', 14); speckle(x, w, h, 500, 4, ['rgba(50,38,18,.16)', 'rgba(236,220,160,.16)'], 2, 7); },
  eye: { r: 0.060, iris: ['#0d0a06', '#33260f', '#4a3718', '#1d1408', '#080502'] } });

S.coastal = elapid({ sci: 'Oxyuranus scutellatus', skull: true, cell: 0.9, tip: 0.45, length: 19, headLength: 0.94, r: 0.29, neck: 0.175, rows: 28, roughness: 0.34, relief: 0.60, headShape: { snoutW: 0.94, wide: 0.92, tall: 1.10, brow: 0.022, eye: [0.35, 1.06] },
  // plain rich brown, greyer along the lower side, with a pale tan-grey head
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(9); b.base([[0, '#523c28'], [0.9, '#5e4731'], [1.5, '#7a6349'], [2.0, '#a39074'], [2.4, '#d0c09a'], [3.14, '#ddcfa9']]);
    for (let i = 0; i < 3600; i++) b.blob(R(), (R() * 2 - 1) * 2.1, 0.036, 0.028, R() < 0.5 ? `rgba(34,22,13,${0.10 + R() * 0.18})` : `rgba(158,124,88,${0.08 + R() * 0.16})`, 0, i); b.along(0.035, 0.12, 'rgba(118,102,80,.85)', 'rgba(118,102,80,0)'); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#83725a'; x.fillRect(0, 0, w, h); b.poly([[-0.01, 0], [-0.01, 3.2], [0.08, 3.2], [0.12, 1.4], [0.15, 0]], '#bda384', 28); b.below(t => 1.45, '#a39479', 22); b.below(t => 1.95, '#cfc1a0', 14); speckle(x, w, h, 900, 4, ['rgba(52,40,28,.16)', 'rgba(214,200,170,.14)'], 2, 7); },
  eye: { r: 0.066, pupil: 124, iris: ['#1a0f08', '#4a3019', '#664424', '#2a180c', '#0c0704'] } });

S.indian = elapid({ sci: 'Naja naja', cell: 0.3, skull: true, tip: -0.45, length: 14, headLength: 0.84, r: 0.29, neck: 0.205, rows: 25, roughness: 0.32, relief: 0.50, hood: { ...cobraHood, width: 2.7 }, headShape: { wide: 1.06, eye: [0.32, 1.02] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(7); b.base([[0, '#6a4522'], [1.0, '#7c5229'], [1.7, '#a87a40'], [2.2, '#d3ae78'], [3.14, '#dcc096']]); for (let i = 0; i < 1500; i++) b.blob(R(), (R() * 2 - 1) * 1.9, 0.045, 0.03, R() < 0.55 ? 'rgba(44,26,10,.22)' : 'rgba(214,156,78,.20)', 0, i); for (let i = 0, u = 0.26; u < 0.96; u += 0.045, i++) b.band(u, 0.005, -1.8, 1.8, 'rgba(222,190,126,.30)', i, 0.35);
    // the spectacles
    const X = b.X, Y = b.Y; x.lineCap = 'round'; for (const [lw, c] of [[27, '#dcc698'], [13, '#241810']]) { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); for (const s of [-1, 1]) { x.moveTo(X(0.108), Y(s * 0.62) + 30); x.ellipse(X(0.108), Y(s * 0.62), 30, 34, 0, PI / 2, PI / 2 + 2 * PI); } x.moveTo(X(0.108) + 26, Y(0.62) - 20); x.quadraticCurveTo(X(0.168), Y(0), X(0.108) + 26, Y(-0.62) + 20); x.stroke(); }
    for (const s of [-1, 1]) { b.blob(0.108, s * 0.62, 0.085, 0.055, '#1b120a'); } x.filter = 'blur(4px)'; for (const s of [-1, 1]) b.blob(0.128, s * 2.28, 0.085, 0.065, 'rgba(38,25,14,.88)', 0.05, 3); for (const [u, k, c] of [[0.182, 0.011, 'rgba(92,76,68,.72)'], [0.214, 0.005, 'rgba(104,88,78,.45)']]) { b.band(u, k, 1.95, 3.5, c, 2, 0.05); b.band(u, k, -1.95, -3.5, c, 2, 0.05); } x.filter = 'none'; },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#8f6840'; x.fillRect(0, 0, w, h); b.below(t => 1.45, '#d5ab74', 18); b.below(t => 2.05, '#ecd5a8', 14); speckle(x, w, h, 600, 4, ['rgba(84,46,16,.16)', 'rgba(246,212,150,.16)'], 2, 7); },
  eye: { r: 0.060, iris: ['#0d0805', '#2e1c0c', '#43290f', '#1b0f06', '#080402'] } });

S.sawscaled = viper({ sci: 'Echis carinatus', skull: true, tip: 0.5, length: 5.2, headLength: 0.46, r: 0.165, neck: 0.082, rows: 50, relief: 1.05, headRelief: 0.8, roughness: 0.70, specular: 0.3, wide: 0.92, eyeAt: [0.30, 0.94], scaleSize: 0.030,
  // russet brown, streaked along the keels; broken cream marks with dark smudges beside them
  paint(x, w, h) { const b = brush(x, w, h, this), L = this.length, R = rng(3); b.base([[0, '#64482f'], [1.0, '#5e432c'], [1.7, '#745940'], [2.2, '#a48a68'], [2.5, '#cdb995'], [3.14, '#dccbab']]);
    const streak = (u, a, n, su, sa, col, len = 0.034) => { for (let i = 0; i < n; i++) b.blob(u + (R() + R() - 1) * su / L, a + (R() + R() - 1) * sa, len * (0.6 + R() * 0.8), 0.0065, typeof col === 'function' ? col() : col, 0.05, i); };
    for (let i = 0; i < 5200; i++) b.blob(R(), (R() * 2 - 1) * 2.2, 0.030, 0.007, R() < 0.55 ? `rgba(44,23,11,${0.16 + R() * 0.3})` : `rgba(178,142,102,${0.12 + R() * 0.26})`, 0, i);
    const cream = () => `rgba(${200 + R() * 20 | 0},${176 + R() * 18 | 0},${138 + R() * 18 | 0},${0.45 + R() * 0.45})`, dark = () => `rgba(42,21,11,${0.55 + R() * 0.4})`; let u = 0.10, i = 0;
    while (u < 0.98) { const k = Math.min(1, b.r(u) / 0.165), st = (0.165 * k + 0.05) / L, off = (i & 1 ? 1 : -1) * 0.10;
      streak(u + 0.045 * k / L, off + 0.38, 15, 0.055 * k, 0.26, dark); streak(u - 0.045 * k / L, off - 0.38, 15, 0.055 * k, 0.26, dark); streak(u, off, 20, 0.036 * k, 0.46, cream);
      for (const s of [-1, 1]) { streak(u + st * 0.5, s * 1.18, 13, 0.050 * k, 0.24, dark); for (let q = -4; q <= 4; q++) { const d = q / 4; if (R() < 0.66) streak(u + st * 0.46 * d, s * (0.88 + 0.55 * d * d), 2, 0.018 * k, 0.09, cream); } streak(u + st * 0.5, s * 1.80, 6, 0.06 * k, 0.30, cream); }
      u += st; i++; } },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#654a34'; x.fillRect(0, 0, w, h); b.below(t => 1.90, '#cdb995', 10); speckle(x, w, h, 2600, 4, ['rgba(44,23,11,.32)', 'rgba(186,152,112,.26)'], 2, 5);
    b.poly([[0.40, 0], [0.46, 0.20], [0.60, 0.70], [0.76, 0.98], [0.86, 0.88], [0.70, 0.52], [0.62, 0.12], [0.92, 0.10], [0.92, 0]], '#38241a', 4); b.poly([[0.43, 0], [0.49, 0.14], [0.62, 0.62], [0.74, 0.86], [0.80, 0.80], [0.67, 0.50], [0.58, 0.07], [0.90, 0.05], [0.90, 0]], '#d9b98a', 3); // the pale arrow on the crown
    b.poly([[0.34, 1.02], [0.80, 1.36], [0.80, 1.62], [0.36, 1.26]], '#38241a', 4); b.poly([[0.36, 0.90], [0.82, 1.22], [0.82, 1.32], [0.36, 1.00]], '#d2b080', 3); for (const [t, a] of [[0.12, 1.62], [0.22, 1.66], [0.34, 1.70], [0.46, 1.72]]) b.dot(t, a, 0.016, 0.10, '#432c1e', 3); },
  eye: { r: 0.074, sink: 0.52, slit: 30, fwd: 0.50, iris: ['#5e3a16', '#94652c', '#9c6e34', '#5f3b18', '#1f1106'] } });

S.krait = elapid({ sci: 'Bungarus caeruleus', skull: true, cell: 0.12, length: 12, headLength: 0.62, r: 0.22, neck: 0.155, rows: 17, roughness: 0.18, specular: 1, relief: 0.38, ridge: 0.10, headShape: { wide: 0.90, snoutW: 1.05, eye: [0.27, 0.98] },
  // glossy blue-black; thin white bands in pairs, only dots near the neck, clearer toward the tail
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(5); b.base([[0, '#17181d'], [1.5, '#1c1c21'], [1.95, '#2f2c2c'], [2.2, '#d9d2b8'], [3.14, '#efead8']]);
    for (let i = 0, u = 0.17; u < 0.985; u += (i & 1) ? 0.0275 : 0.0098, i++) { const f = smooth(0.17, 0.36, u), c = `rgba(226,224,216,${0.55 + 0.35 * f})`;
      if (u < 0.29) { for (let a = -1.7; a <= 1.7; a += 0.34) if (R() < 0.35 + 0.5 * f) b.blob(u, a + (R() - 0.5) * 0.1, 0.012, 0.018, c, 0.1, i); } else b.band(u, 0.00055 + 0.00045 * f, -1.95, 1.95, c, i, 0.10);
      for (const s of [-1, 1]) b.poly([[u - 0.0011, s * 1.5], [u + 0.0011, s * 1.5], [u + 0.0030, s * 2.12], [u - 0.0030, s * 2.12]], `rgba(228,224,210,${0.35 + 0.45 * f})`); } },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#1e1c20'; x.fillRect(0, 0, w, h); b.below(t => 1.66, '#a2957c', 10); b.below(t => 2.0, '#e6dfc6', 10); b.dot(0.02, 0, 0.05, 1.2, 'rgba(150,116,108,.45)', 16); },
  eye: { r: 0.046, pupil: 160, iris: ['#08080a', '#121216', '#1a1a20', '#0c0c10', '#050506'] } });

S.terciopelo = viper({ sci: 'Bothrops asper', skull: true, cell: 0.5, tip: 0.30, length: 14, headLength: 1.12, r: 0.40, neck: 0.20, rows: 56, relief: 0.80, roughness: 0.70, wide: 1.04, snoutW: 0.80, headMore: { pit: [0.20, 1.22, 0.036] },
  // muted pinkish grey-brown; soft dark triangles with a one-scale pale edge and black smudges
  paint(x, w, h) { const b = brush(x, w, h, this), L = this.length, R = rng(3), wob = (u, a) => a + 0.05 * Math.sin(u * 900 + a * 7); b.base([[0, '#5e4d47'], [1.0, '#68554f'], [1.9, '#7a665e'], [2.4, '#b3a592'], [3.14, '#c6baa6']]);
    for (let i = 0; i < 6000; i++) b.blob(R(), (R() * 2 - 1) * 2.3, 0.030, 0.022, R() < 0.55 ? `rgba(36,27,24,${0.12 + R() * 0.24})` : `rgba(186,152,136,${0.10 + R() * 0.20})`, 0.1, i);
    let u = 0.10, i = 0; while (u < 0.985) { const k = clamp(b.r(u) / 0.4, 0.2, 1), st = (0.56 * k + 0.10) / L, hu = st / 2, e = 0.021 / L;
      for (const s of [-1, 1]) { const o = u + (s > 0 ? 0 : hu * 0.30), tri = (g, top, low, c) => { const p = [], n = 8; for (let q = 0; q <= n; q++) { const v = q / n; p.push([o - (hu * (0.10 + 0.66 * v) + g) , s * wob(o + v, low + (top - low) * (1 - v))]); } for (let q = n; q >= 0; q--) { const v = q / n; p.push([o + (hu * (0.10 + 0.66 * v) + g), s * wob(o - v, low + (top - low) * (1 - v))]); } b.poly(p, c); };
        tri(e, 0.04, 2.02, 'rgba(188,164,152,.80)'); tri(0, 0.08, 2.02, '#2f2624'); tri(-hu * 0.25, 0.80, 2.02, '#5b4c47');
        b.blob(o - hu * 0.40, s * 1.30, 0.050 * k, 0.060 * k, 'rgba(15,11,10,.9)', 0.3, i); b.blob(o + hu * 0.40, s * 1.30, 0.050 * k, 0.060 * k, 'rgba(15,11,10,.9)', 0.3, i + 2); b.blob(o, s * 0.34, 0.055 * k, 0.050 * k, 'rgba(24,17,15,.75)', 0.3, i + 5); b.blob(o + hu, s * 2.0, 0.050 * k, 0.045 * k, 'rgba(24,17,15,.7)', 0.3, i + 7); b.blob(o + hu, s * 0.95, 0.040 * k, 0.034 * k, 'rgba(40,29,25,.45)', 0.3, i + 9); }
      u += st; i++; }
    for (let q = 0; q < 2600; q++) b.blob(R(), (R() * 2 - 1) * 2.2, 0.028, 0.020, R() < 0.5 ? 'rgba(26,19,17,.24)' : 'rgba(196,172,156,.18)', 0.1, q); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#594841'; x.fillRect(0, 0, w, h); b.below(t => 1.50, '#75635b', 14); b.below(t => 1.95, '#b8a994', 12); speckle(x, w, h, 5200, 4, ['rgba(28,20,18,.28)', 'rgba(196,166,150,.20)', 'rgba(104,78,68,.25)'], 1.5, 5); b.poly([[0.34, 1.02], [0.62, 1.16], [0.92, 1.44], [0.92, 1.72], [0.70, 1.58], [0.36, 1.24]], '#2a1f1c', 5); b.poly([[0.34, 0.92], [0.62, 1.06], [0.92, 1.34], [0.92, 1.42], [0.62, 1.14], [0.34, 1.00]], 'rgba(176,152,136,.8)', 4); },
  eye: { r: 0.056, sink: 0.48, slit: 18, fwd: 0.40, iris: ['#7d776c', '#a8a294', '#9a9385', '#645d52', '#211c18'] } });

S.rough = elapid({ sci: 'Tropidechis carinatus', skull: true, cell: 0.85, tip: 0.35, length: 8.5, headLength: 0.60, r: 0.20, neck: 0.125, rows: 25, roughness: 0.40, relief: 0.75, headShape: { wide: 1.14, eye: [0.31, 1.04] },
  // brown above, cream along the lower side, with small broken black blotches in rows
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(9); b.base([[0, '#4f3726'], [0.8, '#5e432e'], [1.35, '#765840'], [1.75, '#a58a68'], [2.2, '#cbbd98'], [3.14, '#d6cba8']]);
    for (let i = 0; i < 2600; i++) b.blob(R(), (R() * 2 - 1) * 1.9, 0.032, 0.026, R() < 0.55 ? `rgba(34,21,13,${0.10 + R() * 0.22})` : `rgba(178,140,96,${0.08 + R() * 0.18})`, 0, i);
    for (let i = 0, u = 0.085; u < 0.86; u += 0.0245 + R() * 0.006, i++) { const f = 1 - 0.8 * smooth(0.5, 0.86, u), c = `rgba(14,9,8,${0.95 * f})`; for (const s of [-1, 1]) { const j = i + (s > 0 ? 0.5 : 0), row = Math.floor(j) & 1 ? 0.42 : 1.12, a = s * (row + (R() - 0.5) * 0.22), q = u + (s > 0 ? 0.005 : 0) + (R() - 0.5) * 0.004;
      b.blob(q, a, 0.058 + R() * 0.026, 0.046 + R() * 0.016, c, 0.35, i + s, 0.8); if (R() < 0.45) b.blob(q + 0.0055, a + s * 0.20, 0.050 + R() * 0.02, 0.040, c, 0.35, i + 5); if (R() < 0.15) b.blob(q - 0.005, a - s * 0.24, 0.045, 0.036, c, 0.3, i + 9); } }
    b.along(0.05, 0.13, 'rgba(58,36,28,.85)', 'rgba(58,36,28,0)'); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#40302a'; x.fillRect(0, 0, w, h); b.poly([[-0.01, 0], [-0.01, 3.2], [0.10, 3.2], [0.14, 1.4], [0.09, 0]], '#5f4335', 20); b.below(t => 1.30 + 0.25 * t, '#7a573e', 16); b.below(t => 1.72, '#a97c54', 8); b.below(t => 2.0, '#d6c8a0', 10); speckle(x, w, h, 900, 4, ['rgba(26,14,10,.22)', 'rgba(150,104,76,.16)'], 2, 6); },
  eye: { r: 0.064, pupil: 128, iris: ['#160d08', '#3c2614', '#573a1e', '#24150b', '#0c0704'] } });

S.philippine = elapid({ sci: 'Naja philippinensis', length: 11, headLength: 0.76, r: 0.26, neck: 0.185, rows: 23, roughness: 0.32, hood: { ...cobraHood, width: 2.4 }, headShape: { wide: 1.1, eye: [0.32, 1.02] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(7); b.base([[0, '#7c6238'], [1.1, '#8a6f42'], [1.7, '#b0965e'], [2.2, '#dcca92'], [3.14, '#e6d7a6']]); for (let i = 0; i < 1100; i++) b.blob(R(), (R() * 2 - 1) * 1.8, 0.04, 0.03, R() < 0.5 ? 'rgba(52,36,16,.30)' : 'rgba(224,194,130,.28)', 0, i); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#84683c'; x.fillRect(0, 0, w, h); b.below(t => 1.45, '#c6ab70', 18); b.below(t => 2.05, '#e8d9a8', 14); speckle(x, w, h, 500, 4, ['rgba(60,42,18,.16)', 'rgba(240,218,160,.16)'], 2, 7); },
  eye: { r: 0.062, iris: ['#0d0906', '#33220f', '#4a3318', '#1d1208', '#080502'] } });

S.birdsnake = elapid({ sci: 'Thelotornis capensis', skull: true, length: 12, headLength: 0.84, r: 0.125, neck: 0.078, rows: 19, roughness: 0.50, relief: 0.55, radius: slender(12, 0.84, 0.125, 0.078), tongue: '#e0331c',
  // a long, lance-shaped head that narrows to a point
  headMore: { snout: 0.060, brow: 0.018, eye: [0.37, 1.04], nostril: [0.075, 1.16, 0.024], mouthEnd: 0.66,
    width: curve([[0, 0.034], [0.06, 0.050], [0.18, 0.080], [0.34, 0.118], [0.50, 0.150], [0.66, 0.164], [0.78, 0.150], [0.90, 0.112], [1, 0.093]]),
    top: curve([[0, 0.030], [0.06, 0.046], [0.18, 0.074], [0.32, 0.110], [0.46, 0.126], [0.66, 0.122], [0.85, 0.104], [1, 0.093]]),
    bottom: curve([[0, 0.026], [0.06, 0.036], [0.25, 0.056], [0.5, 0.074], [0.75, 0.084], [1, 0.093]]) },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(9); b.base([[0, '#86705f'], [0.9, '#8f7867'], [1.5, '#ab998a'], [2.0, '#d5cbbe'], [3.14, '#e6e0d6']]);
    for (let i = 0; i < 9500; i++) { const a = (R() * 2 - 1) * PI, low = Math.abs(a) > 1.8, q = R(); if (low && R() < 0.72) continue; b.blob(R(), a, 0.020 + R() * 0.022, 0.008 + R() * 0.008, q < 0.50 ? `rgba(24,17,15,${0.35 + R() * 0.4})` : q < 0.78 ? `rgba(186,122,90,${0.25 + R() * 0.35})` : `rgba(226,214,196,${0.25 + R() * 0.35})`, 0.1, i); }
    for (let i = 0, u = 0.12; u < 0.97; u += 0.021, i++) { const s = i & 1 ? 1 : -1; b.band(u, 0.0034, s * 0.1, s * 1.5, 'rgba(228,218,200,.48)', i, 0.5); b.band(u + 0.009, 0.0030, s * 0.4, s * 1.7, 'rgba(26,18,16,.50)', i + 2, 0.6); }
    for (const s of [-1, 1]) for (let i = 0; i < 90; i++) { const u = 0.066 + R() * 0.045; b.blob(u, s * (0.9 + R() * 0.75), 0.022, 0.014, R() < 0.62 ? 'rgba(20,14,13,.85)' : 'rgba(202,132,98,.85)', 0.1, i); } },
  paintHead(x, w, h) { const b = headBrush(x, w, h), R = rng(12), K = '#1a1311'; x.fillStyle = '#a8a487'; x.fillRect(0, 0, w, h);
    b.poly([[0.46, 0], [0.42, 0.55], [0.46, 1.20], [1.01, 1.55], [1.01, 0]], K, 3);                                       // dark ground at the back of the crown
    for (const [t, a, rt, ra] of [[0.515, 0.20, 0.050, 0.17], [0.535, 0.66, 0.045, 0.19], [0.625, 0.30, 0.050, 0.22], [0.660, 0.78, 0.040, 0.19], [0.735, 0.20, 0.045, 0.15], [0.760, 0.62, 0.038, 0.19], [0.845, 0.32, 0.036, 0.15], [0.880, 0.72, 0.030, 0.15], [0.94, 0.20, 0.030, 0.14]]) b.dot(t, a, rt, ra, '#b0ad90', 1.5);
    for (let i = 0; i < 1500; i++) { const t = Math.pow(R(), 0.9) * 0.62, a = R() * 1.45; b.dot(t, a, 0.0025 + R() * 0.0055, 0.014 + R() * 0.03, R() < 0.66 ? 'rgba(22,15,14,.82)' : 'rgba(178,120,92,.55)'); }
    b.poly([[0.10, 1.18], [0.32, 1.24], [0.33, 1.44], [0.12, 1.42]], K, 3); b.poly([[0.40, 1.02], [0.62, 1.02], [1.01, 1.12], [1.01, 1.86], [0.72, 1.70], [0.41, 1.40]], K, 2);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 13; i++) { const t = 0.435 + i * 0.046 + (r & 1) * 0.022, a = 1.10 + r * 0.16 + 0.16 * (t - 0.42); if (t < 0.55 && r > 1 || t > 1) continue; b.dot(t, a, 0.0155, 0.058, '#c98663', 1); b.dot(t + 0.003, a, 0.0045, 0.018, 'rgba(30,18,15,.9)', 0.5); }
    b.below(t => 1.46 + 0.42 * smooth(0.42, 1.0, t), '#d9d19a', 2); b.below(t => 1.56 + 0.40 * smooth(0.42, 1.0, t), '#f1efe8', 3);  // white lip, yellow along its top edge
    for (let i = 0; i < 260; i++) b.dot(R(), 2.0 + R() * 1.1, 0.003 + R() * 0.005, 0.02 + R() * 0.03, 'rgba(40,30,28,.55)'); for (let i = 0; i < 26; i++) b.dot(R() * 0.6, 1.62 + R() * 0.3, 0.004, 0.025, 'rgba(24,17,16,.8)'); },
  eye: { r: 0.070, sink: 0.46, pupil: 0, key: true, iris: ['#8f8872', '#dcd6bf', '#efebda', '#b9b196', '#2a2418'] } });

S.caspian = elapid({ sci: 'Naja oxiana', skull: true, cell: 0.35, tip: 0.30, length: 14, headLength: 0.84, r: 0.30, neck: 0.205, rows: 24, roughness: 0.42, relief: 0.60, hood: { ...cobraHood, width: 2.35 }, headShape: { wide: 1.08, eye: [0.32, 1.02] },
  // plain olive-brown; cream throat with a few soft grey-tan bands
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(7); b.base([[0, '#57493a'], [1.1, '#645443'], [1.7, '#8a775c'], [2.1, '#c9b78c'], [3.14, '#d9caa0']]); b.along(0.26, 0.6, 'rgba(188,180,166,0)', 'rgba(188,180,166,.12)');
    for (let i = 0; i < 2600; i++) b.blob(R(), (R() * 2 - 1) * 1.8, 0.042, 0.030, R() < 0.5 ? 'rgba(36,28,20,.26)' : 'rgba(180,158,124,.20)', 0, i);
    x.filter = 'blur(5px)'; for (const [u, k, c] of [[0.076, 0.010, 'rgba(112,82,54,.50)'], [0.132, 0.0085, 'rgba(98,84,68,.66)'], [0.166, 0.0045, 'rgba(112,98,80,.45)'], [0.205, 0.0060, 'rgba(112,98,80,.38)']]) { b.band(u, k, 1.85, 3.5, c, 2, 0.05); b.band(u, k, -1.85, -3.5, c, 2, 0.05); } x.filter = 'none'; },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#5d4d3b'; x.fillRect(0, 0, w, h); b.below(t => 1.45, '#9a8566', 18); b.below(t => 2.05, '#cdbb92', 14); speckle(x, w, h, 700, 4, ['rgba(42,32,22,.18)', 'rgba(214,196,158,.14)'], 2, 7); },
  eye: { r: 0.060, iris: ['#0d0906', '#33240f', '#4a3518', '#1d1308', '#080502'] } });

export const SPEC = S;
