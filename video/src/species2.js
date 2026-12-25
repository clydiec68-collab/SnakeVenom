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

S.inland = elapid({ sci: 'Oxyuranus microlepidotus', length: 17, headLength: 0.74, r: 0.29, neck: 0.165, rows: 36, roughness: 0.34,
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(3); b.base([[0, '#5d4124'], [0.8, '#77552f'], [1.5, '#a07c48'], [2.2, '#d2b174'], [3.14, '#e0c78e']]); b.along(0.02, 0.22, 'rgba(18,12,10,.92)', 'rgba(18,12,10,0)');
    for (let i = 0; i < 2600; i++) { const u = R(), a = (R() * 2 - 1) * 1.9; b.blob(u, a, 0.045, 0.03, R() < 0.6 ? 'rgba(26,16,9,.55)' : 'rgba(205,160,92,.32)', 0, i); } b.along(0.7, 1, 'rgba(40,24,12,0)', 'rgba(34,20,12,.6)'); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#17110f'; x.fillRect(0, 0, w, h); b.below(t => 2.1, '#4b3b2c', 14); b.below(t => 2.55, '#bfa274', 16); speckle(x, w, h, 700, 4, ['rgba(90,66,44,.22)', 'rgba(0,0,0,.2)'], 2, 7); },
  eye: { iris: ['#120c08', '#23170e', '#2c1d11', '#150d08', '#0a0604'] } });

S.dubois = elapid({ sci: 'Aipysurus duboisii', length: 9, headLength: 0.70, r: 0.25, neck: 0.185, rows: 26, flat: 0.94, relief: 0.5, roughness: 0.5, paddle: { from: 0.86, height: 4.6 }, headShape: { snoutW: 1.12, wide: 1.12, tall: 1.12, eye: [0.31, 0.92] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(8); b.base([[0, '#6d5c4c'], [0.9, '#8a7460'], [1.6, '#cdb08c'], [2.3, '#ead3ae'], [3.14, '#efdcbc']]);
    for (let i = 0, u = 0.09; u < 0.97; u += 0.037, i++) { b.poly([[u - 0.020, 0], [u - 0.004, 1.5 + R() * 0.3], [u + 0.003, 1.75], [u + 0.010, 1.4], [u + 0.021, 0], [u + 0.010, -1.4], [u + 0.003, -1.75], [u - 0.004, -1.5]], 'rgba(46,34,28,.80)'); }
    for (let i = 0; i < 1500; i++) b.blob(R(), (R() * 2 - 1) * 2.2, 0.03, 0.03, R() < 0.5 ? 'rgba(240,214,170,.42)' : 'rgba(44,32,26,.34)', 0, i); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#76604d'; x.fillRect(0, 0, w, h); b.below(t => 1.55, '#d9bf98', 18); speckle(x, w, h, 1500, 4, ['rgba(40,28,22,.35)', 'rgba(238,214,176,.3)'], 3, 9); },
  eye: { r: 0.050, iris: ['#6a4a2a', '#a37a42', '#8a6434', '#4a3018', '#160d07'], pupil: 105 } });

S.mamba = elapid({ sci: 'Dendroaspis polylepis', length: 24, headLength: 0.92, r: 0.26, neck: 0.155, rows: 28, roughness: 0.42, relief: 0.40,
  radius: slender(24, 0.92, 0.26, 0.155), headShape: { snoutW: 0.92, wide: 0.86, tall: 1.12, brow: 0.018, eye: [0.40, 1.08] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(5); b.base([[0, '#57524a'], [1.0, '#676056'], [1.7, '#8d8678'], [2.3, '#beb6a4'], [3.14, '#d0c9b8']]); b.along(0.45, 1, 'rgba(50,44,38,0)', 'rgba(46,40,34,.55)');
    for (let i = 0; i < 900; i++) b.blob(R(), (R() * 2 - 1) * 1.8, 0.04, 0.03, R() < 0.5 ? 'rgba(48,42,36,.32)' : 'rgba(190,182,166,.26)', 0, i); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#6a655f'; x.fillRect(0, 0, w, h); b.below(t => 1.42 + 0.1 * t, '#a5a19c', 26); b.below(t => 2.0, '#cfccc8', 20); b.dot(0.40, 1.08, 0.07, 0.30, 'rgba(24,20,20,.55)', 10); speckle(x, w, h, 500, 4, ['rgba(40,36,34,.14)', 'rgba(230,226,220,.14)'], 2, 7); },
  eye: { r: 0.064, pupil: 128, iris: ['#161210', '#4a433c', '#8b857c', '#3a342e', '#0d0a08'] }, tongue: '#0e0b10' });

S.brown = elapid({ sci: 'Pseudonaja textilis', length: 15, headLength: 0.68, r: 0.23, neck: 0.145, rows: 30, roughness: 0.32, relief: 0.46, headShape: { snoutW: 0.98, wide: 0.88, eye: [0.32, 1.08] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(6); b.base([[0, '#6b4a29'], [0.9, '#7d5933'], [1.5, '#a37f52'], [2.1, '#d3b988'], [3.14, '#e6d5aa']]);
    for (let i = 0; i < 1500; i++) b.blob(R(), (R() * 2 - 1) * 1.9, 0.045, 0.03, R() < 0.55 ? 'rgba(66,36,13,.32)' : 'rgba(226,172,96,.28)', 0, i); for (let i = 0; i < 160; i++) b.blob(R(), (R() < 0.5 ? -1 : 1) * (2.4 + R() * 0.6), 0.05, 0.05, 'rgba(206,112,58,.5)', 0.1, i); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#7f5a35'; x.fillRect(0, 0, w, h); b.below(t => 1.50 + 0.12 * t, '#d9b57a', 18); b.below(t => 2.0, '#ecd6a4', 16); speckle(x, w, h, 600, 4, ['rgba(70,38,14,.16)', 'rgba(240,196,126,.16)'], 2, 7); },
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

// diamond-backed rattlesnakes
const rattler = (o, c) => viper({ rattle: 9, tailAt: 0.90, headMore: { pit: [0.20, 1.24, 0.034] }, ...o,
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(3); b.base([[0, c.back], [1.0, c.side], [2.0, c.low], [2.5, c.belly], [3.14, c.belly]]);
    speckle(x, w, h, 9000, 5, c.specks, 2, 7); const L = this.length; let u = 0.085, i = 0;
    while (u < 0.90) { const r = b.r(u), k = Math.min(1, r / this.r), st = (0.56 * k + 0.10) * c.step / L, hu = st * 0.60, da = c.reach;
      const dia = (f, col) => b.poly([[u - hu * f, 0], [u - hu * 0.45 * f, da * 0.55 * f], [u, da * f], [u + hu * 0.45 * f, da * 0.55 * f], [u + hu * f, 0], [u + hu * 0.45 * f, -da * 0.55 * f], [u, -da * f], [u - hu * 0.45 * f, -da * 0.55 * f]], col);
      dia(1.12, c.rim); dia(0.90, c.dark); dia(0.55, c.mid); dia(0.30, c.core);
      for (const s of [-1, 1]) { b.blob(u + st * 0.5, s * (da + 0.42), 0.13 * k, 0.12 * k, c.spot, 0.2, i); if (R() < 0.8) b.blob(u, s * (da + 0.85), 0.09 * k, 0.09 * k, c.spot, 0.25, i + 3); } u += st; i++; }
    x.fillStyle = c.tail[0]; x.fillRect(b.X(0.905), 0, w * 0.1, h); for (let q = 0; q < 5; q++) { x.fillStyle = c.tail[1]; x.fillRect(b.X(0.910 + q * 0.018), 0, w * 0.010, h); } },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = c.head; x.fillRect(0, 0, w, h); b.below(t => 2.0, c.belly, 14); speckle(x, w, h, 3200, 4, c.specks, 2, 6);
    b.poly([[0.20, 0.80], [0.34, 0.92], [0.48, 1.02], [0.86, 1.56], [0.80, 1.86], [0.52, 1.62], [0.30, 1.40], [0.16, 1.60], [0.12, 1.30]], c.rim, 3); b.poly([[0.23, 0.90], [0.35, 1.00], [0.48, 1.12], [0.80, 1.58], [0.76, 1.76], [0.52, 1.50], [0.33, 1.30], [0.17, 1.52], [0.15, 1.36]], c.mask, 4); b.dot(0.45, 0.35, 0.05, 0.12, c.mask, 9); } });
S.eastdb = rattler({ sci: 'Crotalus adamanteus', length: 15, headLength: 1.12, r: 0.52, neck: 0.25, rows: 54, relief: 0.72, wide: 1.08 },
  { back: '#8d8055', side: '#7d7350', low: '#9d9268', belly: '#d9cda4', rim: '#e2d08e', dark: '#15120d', mid: '#4e452c', core: '#7e7450', spot: 'rgba(34,28,18,.8)', head: '#5f5840', mask: '#1b1712', step: 1.25, reach: 1.15, tail: ['#8a8058', '#1d1912'], specks: ['rgba(30,24,14,.25)', 'rgba(220,206,150,.18)'] });
S.westdb = rattler({ sci: 'Crotalus atrox', length: 13, headLength: 1.02, r: 0.45, neck: 0.225, rows: 54, relief: 0.72, wide: 1.04 },
  { back: '#b39470', side: '#a88a68', low: '#c4aa88', belly: '#e6d6ba', rim: '#efe0c2', dark: '#6e4a2c', mid: '#8a6240', core: '#a27a54', spot: 'rgba(92,62,38,.65)', head: '#9b7a58', mask: '#5e402a', step: 1.2, reach: 1.05, tail: ['#e8e2d4', '#16120f'], specks: ['rgba(58,34,18,.38)', 'rgba(244,226,196,.24)'] });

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

S.mulga = elapid({ sci: 'Pseudechis australis', length: 17, headLength: 0.86, r: 0.38, neck: 0.22, rows: 24, roughness: 0.30, relief: 0.50, headShape: { wide: 1.12, eye: [0.31, 1.06] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(4); b.base([[0, '#7a5230'], [1.0, '#94663c'], [1.6, '#bd9260'], [2.2, '#e2c594'], [3.14, '#eedab0']]); for (let i = 0; i < 2600; i++) b.blob(R(), (R() * 2 - 1) * 2.0, 0.035, 0.04, R() < 0.55 ? 'rgba(62,36,18,.38)' : 'rgba(228,186,124,.36)', 0, i); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#80583a'; x.fillRect(0, 0, w, h); b.below(t => 1.45, '#c29a6c', 18); b.below(t => 2.05, '#ecd5a8', 14); speckle(x, w, h, 700, 4, ['rgba(60,34,18,.18)', 'rgba(236,196,136,.16)'], 2, 7); },
  eye: { r: 0.050, pupil: 112, iris: ['#2c1408', '#8d4a20', '#b06830', '#58280e', '#140a04'] } });

S.monocled = elapid({ sci: 'Naja kaouthia', cell: 0.35, length: 14, headLength: 0.84, r: 0.29, neck: 0.205, rows: 24, roughness: 0.30, hood: cobraHood, headShape: { wide: 1.08, eye: [0.32, 1.02] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(7); b.base([[0, '#5d4b2c'], [1.1, '#6d5936'], [1.7, '#97814f'], [2.2, '#cdbb82'], [3.14, '#dccf9c']]); b.along(0.2, 0.5, 'rgba(30,26,22,0)', 'rgba(36,30,24,.35)');
    for (let i = 0, u = 0.24; u < 0.96; u += 0.032, i++) b.band(u, 0.0045, -1.7, 1.7, 'rgba(196,174,116,.34)', i, 0.35); for (let i = 0; i < 700; i++) b.blob(R(), (R() * 2 - 1) * 1.7, 0.035, 0.025, 'rgba(26,20,12,.32)', 0, i);
    b.blob(0.118, 0, 0.30, 0.215, '#efe6c4', 0.03, 2); b.blob(0.118, 0, 0.215, 0.150, '#1d160d', 0.04, 3); b.blob(0.118, 0, 0.075, 0.050, '#d8c891', 0.05, 4); b.band(0.185, 0.013, 1.95, PI, '#352a1b', 2, 0.1); b.band(0.185, 0.013, -PI, -1.95, '#352a1b', 2, 0.1); b.blob(0.155, 2.25, 0.09, 0.07, '#261c10'); b.blob(0.155, -2.25, 0.09, 0.07, '#261c10'); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#6d5a35'; x.fillRect(0, 0, w, h); b.below(t => 1.42, '#c3b079', 18); b.below(t => 2.05, '#e6daa9', 14); speckle(x, w, h, 500, 4, ['rgba(50,38,18,.16)', 'rgba(236,220,160,.16)'], 2, 7); },
  eye: { r: 0.060, iris: ['#0d0a06', '#33260f', '#4a3718', '#1d1408', '#080502'] } });

S.coastal = elapid({ sci: 'Oxyuranus scutellatus', length: 19, headLength: 0.94, r: 0.29, neck: 0.175, rows: 28, roughness: 0.38, relief: 0.50, headShape: { snoutW: 0.94, wide: 0.92, tall: 1.10, brow: 0.018, eye: [0.35, 1.06] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(9); b.base([[0, '#75482c'], [1.0, '#875a3a'], [1.6, '#a88560'], [2.2, '#e0cda0'], [3.14, '#eedfb6']]); b.along(0.03, 0.16, 'rgba(168,140,108,.7)', 'rgba(168,140,108,0)'); for (let i = 0; i < 1200; i++) b.blob(R(), (R() * 2 - 1) * 1.8, 0.045, 0.035, R() < 0.5 ? 'rgba(56,30,16,.32)' : 'rgba(190,140,96,.28)', 0, i); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#9b8264'; x.fillRect(0, 0, w, h); b.poly([[-0.01, 0], [-0.01, 3.2], [0.10, 3.2], [0.14, 1.4], [0.18, 0]], '#d8bf9c', 26); b.below(t => 1.50, '#cbb391', 20); b.below(t => 2.0, '#ecdcb8', 14); speckle(x, w, h, 700, 4, ['rgba(70,46,28,.14)', 'rgba(244,226,190,.16)'], 2, 7); },
  eye: { r: 0.066, pupil: 116, iris: ['#1c0e07', '#5a321a', '#7d4a28', '#331a0c', '#0e0704'] } });

S.indian = elapid({ sci: 'Naja naja', cell: 0.3, length: 14, headLength: 0.84, r: 0.29, neck: 0.205, rows: 25, roughness: 0.32, relief: 0.50, hood: { ...cobraHood, width: 2.7 }, headShape: { wide: 1.06, eye: [0.32, 1.02] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(7); b.base([[0, '#735430'], [1.0, '#815f37'], [1.7, '#aa8852'], [2.2, '#dcbf84'], [3.14, '#e6cfa0']]); for (let i = 0; i < 1500; i++) b.blob(R(), (R() * 2 - 1) * 1.9, 0.045, 0.03, R() < 0.55 ? 'rgba(48,28,10,.42)' : 'rgba(226,176,92,.34)', 0, i); for (let i = 0, u = 0.26; u < 0.96; u += 0.045, i++) b.band(u, 0.005, -1.8, 1.8, 'rgba(222,190,126,.30)', i, 0.35);
    // the spectacles
    const X = b.X, Y = b.Y; x.lineCap = 'round'; for (const [lw, c] of [[34, '#f2e6c2'], [15, '#1b120a']]) { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); for (const s of [-1, 1]) { x.moveTo(X(0.108), Y(s * 0.62) + 30); x.ellipse(X(0.108), Y(s * 0.62), 30, 34, 0, PI / 2, PI / 2 + 2 * PI); } x.moveTo(X(0.108) + 26, Y(0.62) - 20); x.quadraticCurveTo(X(0.168), Y(0), X(0.108) + 26, Y(-0.62) + 20); x.stroke(); }
    for (const s of [-1, 1]) { b.blob(0.108, s * 0.62, 0.085, 0.055, '#1b120a'); b.blob(0.130, s * 2.28, 0.13, 0.10, '#20160c', 0.05, 3); } b.band(0.18, 0.012, 1.95, PI, '#4a3620', 2, 0.1); b.band(0.18, 0.012, -PI, -1.95, '#4a3620', 2, 0.1); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#8f6840'; x.fillRect(0, 0, w, h); b.below(t => 1.45, '#d5ab74', 18); b.below(t => 2.05, '#ecd5a8', 14); speckle(x, w, h, 600, 4, ['rgba(84,46,16,.16)', 'rgba(246,212,150,.16)'], 2, 7); },
  eye: { r: 0.060, iris: ['#0d0805', '#2e1c0c', '#43290f', '#1b0f06', '#080402'] } });

S.sawscaled = viper({ sci: 'Echis carinatus', length: 5.2, headLength: 0.46, r: 0.165, neck: 0.082, rows: 38, relief: 0.95, headRelief: 0.8, roughness: 0.74, specular: 0.25, wide: 0.92, eyeAt: [0.30, 0.94], scaleSize: 0.040,
  paint(x, w, h) { const b = brush(x, w, h, this), L = this.length, R = rng(3); b.base([[0, '#86613f'], [1.0, '#825c3b'], [1.9, '#a07c56'], [2.4, '#e2cda6'], [3.14, '#ecdcba']]); speckle(x, w, h, 8000, 5, ['rgba(58,30,14,.28)', 'rgba(232,196,146,.22)'], 2, 7); let u = 0.10, i = 0;
    while (u < 0.98) { const k = Math.min(1, b.r(u) / 0.165), st = (0.17 * k + 0.05) / L; b.blob(u, 0, 0.078 * k + 0.015, 0.055 * k, '#4c2a16', 0.2, i); b.blob(u, 0, 0.056 * k + 0.012, 0.036 * k, '#efdcb4', 0.2, i); for (const s of [-1, 1]) { const f = s * (0.62 + 0.0); b.poly([[u - st * 0.5, s * 1.45], [u - st * 0.25, s * 0.85], [u, f], [u + st * 0.25, s * 0.85], [u + st * 0.5, s * 1.45], [u + st * 0.34, s * 1.38], [u, s * 0.86], [u - st * 0.34, s * 1.38]], '#efdcb6'); b.blob(u, s * 1.28, 0.05 * k, 0.045 * k, '#4a2814', 0.2, i + 2); } u += st; i++; } },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#866040'; x.fillRect(0, 0, w, h); b.below(t => 1.86, '#e2cda6', 10); b.poly([[0.42, 0], [0.50, 0.16], [0.62, 0.62], [0.72, 0.56], [0.60, 0.14], [0.86, 0.10], [0.86, 0]], '#efdcb6', 3); b.poly([[0.34, 1.02], [0.80, 1.36], [0.80, 1.62], [0.36, 1.26]], '#4c2a16', 4); speckle(x, w, h, 2200, 4, ['rgba(58,30,14,.3)', 'rgba(236,204,154,.26)'], 2, 5); },
  eye: { r: 0.078, sink: 0.44, slit: 24, iris: ['#a07030', '#dcab56', '#e4bc6a', '#a87432', '#3c220c'] } });

S.krait = elapid({ sci: 'Bungarus caeruleus', cell: 0.2, length: 12, headLength: 0.62, r: 0.22, neck: 0.155, rows: 17, roughness: 0.16, specular: 1, relief: 0.34, ridge: 0.10, headShape: { wide: 0.90, snoutW: 1.05, eye: [0.27, 0.98] },
  paint(x, w, h) { const b = brush(x, w, h, this); b.base([[0, '#15171d'], [1.6, '#191b22'], [2.0, '#3a3a3c'], [2.25, '#eeeadd'], [3.14, '#f4f1e6']]); for (let i = 0, u = 0.16; u < 0.985; u += (i & 1) ? 0.0215 : 0.0125, i++) { b.band(u, 0.0017 + 0.0006 * smooth(0.1, 0.5, u), -2.0, 2.0, 'rgba(236,234,226,.94)', 0, 0.12); for (const s of [-1, 1]) b.blob(u, s * 1.9, 0.055, 0.07, 'rgba(238,236,228,.9)'); } },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#1c1c21'; x.fillRect(0, 0, w, h); b.below(t => 1.62, '#cfc9b6', 9); b.below(t => 2.0, '#f0ecdc', 10); b.dot(0.02, 0, 0.05, 1.2, 'rgba(150,120,104,.35)', 16); },
  eye: { r: 0.046, pupil: 160, iris: ['#08080a', '#121216', '#1a1a20', '#0c0c10', '#050506'] } });

S.terciopelo = viper({ sci: 'Bothrops asper', length: 14, headLength: 1.12, r: 0.40, neck: 0.20, rows: 42, relief: 0.62, wide: 0.98, snoutW: 0.86, headMore: { pit: [0.20, 1.22, 0.036] },
  paint(x, w, h) { const b = brush(x, w, h, this), L = this.length; b.base([[0, '#5f5148'], [1.0, '#6d5d51'], [1.9, '#8a7867'], [2.4, '#d8cbaa'], [3.14, '#e2d8ba']]); speckle(x, w, h, 9000, 5, ['rgba(28,20,16,.24)', 'rgba(206,186,160,.18)'], 2, 6); let u = 0.10, i = 0; while (u < 0.985) { const k = clamp(b.r(u) / 0.4, 0.2, 1), st = (0.60 * k + 0.10) / L, hu = st / 2; for (const s of [-1, 1]) { const o = s > 0 ? 0 : hu * 0.18; b.poly([[u + o - hu * 0.95, s * 1.95], [u + o - hu * 0.12, s * 0.02], [u + o + hu * 0.12, s * 0.02], [u + o + hu * 0.95, s * 1.95]], '#d9c6a6'); b.poly([[u + o - hu * 0.78, s * 1.95], [u + o, s * 0.10], [u + o + hu * 0.78, s * 1.95]], '#2a201b'); b.poly([[u + o - hu * 0.40, s * 1.80], [u + o, s * 0.72], [u + o + hu * 0.40, s * 1.80]], '#66574c'); b.blob(u + o - hu * 0.6, s * 1.92, 0.055 * k, 0.06 * k, '#15100d'); b.blob(u + o + hu * 0.6, s * 1.92, 0.055 * k, 0.06 * k, '#15100d'); } u += st; i++; } },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#54463c'; x.fillRect(0, 0, w, h); b.below(t => 1.72, '#cbb98f', 8); b.poly([[0.34, 0.98], [0.9, 1.50], [0.92, 1.80], [0.70, 1.72], [0.36, 1.22]], '#1d1613', 4); b.poly([[0.34, 0.86], [0.9, 1.38], [0.9, 1.46], [0.34, 0.94]], '#a89472', 3); speckle(x, w, h, 2400, 4, ['rgba(20,14,12,.24)', 'rgba(196,176,146,.16)'], 2, 5); },
  eye: { r: 0.054, iris: ['#8a7a4a', '#c4b274', '#b8a566', '#7c6a3a', '#2c2410'] } });

S.rough = elapid({ sci: 'Tropidechis carinatus', cell: 0.6, length: 8.5, headLength: 0.60, r: 0.20, neck: 0.125, rows: 23, roughness: 0.52, relief: 0.75, headShape: { wide: 1.14, eye: [0.31, 1.04] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(9); b.base([[0, '#7a5f40'], [1.0, '#876b48'], [1.7, '#a88e64'], [2.2, '#cbbd8c'], [3.14, '#d6cb9e']]); for (let i = 0, u = 0.10; u < 0.8; u += 0.026 + R() * 0.006, i++) { const f = 1 - smooth(0.45, 0.8, u); if (i % 3 === 2) b.band(u, 0.0052, -1.3, 1.3, `rgba(34,22,14,${0.80 * f})`, i, 0.5); else { const s = i & 1 ? 1 : -1; b.band(u, 0.0055, s * 0.05, s * 1.45, `rgba(34,22,14,${0.82 * f})`, i, 0.5); b.band(u + 0.012, 0.005, -s * 0.15, -s * 1.35, `rgba(34,22,14,${0.78 * f})`, i + 4, 0.5); } } },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#5c3a28'; x.fillRect(0, 0, w, h); b.poly([[-0.01, 0], [-0.01, 3.2], [0.12, 3.2], [0.18, 1.4], [0.14, 0]], '#96663f', 18); b.below(t => 1.62, '#b5905f', 12); b.below(t => 2.0, '#d6c696', 12); },
  eye: { r: 0.064, pupil: 124, iris: ['#1a0f08', '#4a3018', '#6a4824', '#2c1a0c', '#0c0704'] } });

S.philippine = elapid({ sci: 'Naja philippinensis', length: 11, headLength: 0.76, r: 0.26, neck: 0.185, rows: 23, roughness: 0.32, hood: { ...cobraHood, width: 2.4 }, headShape: { wide: 1.1, eye: [0.32, 1.02] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(7); b.base([[0, '#7c6238'], [1.1, '#8a6f42'], [1.7, '#b0965e'], [2.2, '#dcca92'], [3.14, '#e6d7a6']]); for (let i = 0; i < 1100; i++) b.blob(R(), (R() * 2 - 1) * 1.8, 0.04, 0.03, R() < 0.5 ? 'rgba(52,36,16,.30)' : 'rgba(224,194,130,.28)', 0, i); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#84683c'; x.fillRect(0, 0, w, h); b.below(t => 1.45, '#c6ab70', 18); b.below(t => 2.05, '#e8d9a8', 14); speckle(x, w, h, 500, 4, ['rgba(60,42,18,.16)', 'rgba(240,218,160,.16)'], 2, 7); },
  eye: { r: 0.062, iris: ['#0d0906', '#33220f', '#4a3318', '#1d1208', '#080502'] } });

S.birdsnake = elapid({ sci: 'Thelotornis capensis', length: 12, headLength: 0.80, r: 0.125, neck: 0.075, rows: 19, roughness: 0.55, relief: 0.55, radius: slender(12, 0.8, 0.125, 0.075), tongue: '#e0331c',
  headShape: { wide: 0.80, snoutW: 0.62, tall: 0.92, brow: 0.014, eye: [0.40, 1.02] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(9); b.base([[0, '#8e8173'], [1.0, '#93867a'], [1.8, '#b5aa9c'], [2.4, '#d6cdbf'], [3.14, '#d9d0c4']]); speckle(x, w, h, 12000, 5, ['rgba(40,30,26,.34)', 'rgba(236,226,208,.3)', 'rgba(176,120,92,.24)'], 2, 7); for (let i = 0, u = 0.09; u < 0.97; u += 0.018, i++) { const s = i & 1 ? 1 : -1; b.band(u, 0.0042, s * 0.1, s * 1.5, 'rgba(236,228,212,.55)', i, 0.4); b.band(u + 0.008, 0.0034, s * 0.4, s * 1.9, 'rgba(38,28,26,.55)', i + 2, 0.5); } b.blob(0.095, 1.7, 0.15, 0.09, '#181312'); b.blob(0.095, -1.7, 0.15, 0.09, '#181312'); },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#b3aa84'; x.fillRect(0, 0, w, h); speckle(x, w, h, 2600, 4, ['rgba(26,18,18,.62)', 'rgba(150,96,70,.34)', 'rgba(222,216,180,.3)'], 2, 8); b.below(t => 1.62 + 0.08 * t, '#f0ede4', 4); b.poly([[0.44, 1.10], [0.62, 1.12], [0.9, 1.30], [0.9, 1.62], [0.60, 1.60], [0.44, 1.36]], '#1b1312', 4); for (let i = 0; i < 9; i++) b.dot(0.50 + i * 0.045, 1.28 + (i & 1) * 0.16, 0.014, 0.05, '#cf8a62', 2); },
  eye: { r: 0.066, pupil: 0, key: true, iris: ['#6a6048', '#c9bd94', '#e4dcb6', '#a89a70', '#2a2418'] } });

S.caspian = elapid({ sci: 'Naja oxiana', cell: 0.5, length: 14, headLength: 0.84, r: 0.30, neck: 0.205, rows: 22, roughness: 0.42, relief: 0.50, hood: { ...cobraHood, width: 2.35 }, headShape: { wide: 1.08, eye: [0.32, 1.02] },
  paint(x, w, h) { const b = brush(x, w, h, this), R = rng(7); b.base([[0, '#6b5a42'], [1.1, '#78664c'], [1.7, '#a08d6c'], [2.2, '#d3c49c'], [3.14, '#e0d3b0']]); for (let i = 0; i < 1300; i++) b.blob(R(), (R() * 2 - 1) * 1.8, 0.05, 0.035, R() < 0.5 ? 'rgba(44,34,22,.34)' : 'rgba(208,186,146,.28)', 0, i); for (const [u, k] of [[0.125, 0.014], [0.185, 0.012], [0.235, 0.010]]) { b.band(u, k, 1.9, PI, '#4d3d2a', 2, 0.1); b.band(u, k, -PI, -1.9, '#4d3d2a', 2, 0.1); } },
  paintHead(x, w, h) { const b = headBrush(x, w, h); x.fillStyle = '#6f5c42'; x.fillRect(0, 0, w, h); b.below(t => 1.45, '#b49e78', 18); b.below(t => 2.05, '#e0d2ac', 14); speckle(x, w, h, 500, 4, ['rgba(50,38,22,.16)', 'rgba(232,212,170,.16)'], 2, 7); },
  eye: { r: 0.060, iris: ['#0d0906', '#33240f', '#4a3518', '#1d1308', '#080502'] } });

export const SPEC = S;
