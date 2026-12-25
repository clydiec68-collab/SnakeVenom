// Per-species shape, colour and pattern. Matched by eye to the photos in dist/photos.
import { curve, rng, smooth } from './snake.js';
const PI = Math.PI;

export const speckle = (x, w, h, n, seed, cols, r0, r1) => { const R = rng(seed); for (let i = 0; i < n; i++) { x.fillStyle = cols[Math.floor(R() * cols.length)]; x.beginPath(); x.ellipse(R() * w, R() * h, r0 + R() * r1, (r0 + R() * r1) * 0.8, R() * 3, 0, 7); x.fill(); } };

// small, irregular scales (vipers) plus rows of lip scales along the mouth
export const viperSeeds = (mouth, mouthEnd, eye, size = 0.034) => xyz => {
  const R = rng(11), out = [], lips = [], step = 0.054;
  let last = null; for (let t = 0.012; t < mouthEnd + 0.04; t += 0.002) { const p = xyz(t, mouth(t)); if (last && Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) < step) continue; last = p; lips.push(t); }
  const girth = t => Math.max(0.05, Math.hypot(...xyz(t, 1.6).slice(0, 2)));
  for (const t of lips) for (const s of [-1, 1]) out.push([t, s * (mouth(t) - 0.036 / girth(t)), 0.012], [t, s * (mouth(t) + 0.036 / girth(t)), 0.012]);
  out.push([0.004, 0.5, 0.016], [0.004, 2.9, 0.012]);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; for (const s of [-1, 1]) out.push([eye[0] + Math.cos(a) * 0.088, s * (eye[1] + Math.sin(a) * 0.36), 0]); }
  for (const s of [-1, 1]) for (const d of [-0.03, 0.03]) out.push([eye[0] + d, s * (eye[1] - 0.50), 0.014]);
  const pts = out.map(o => xyz(o[0], o[1]));
  for (let k = 0; k < 60000; k++) {
    const t = Math.pow(R(), 1.25), a = (R() * 2 - 1) * PI, p = xyz(t, a), ab = Math.abs(a);
    if (Math.hypot((t - eye[0]) / 0.075, (ab - eye[1]) / 0.33) < 1) continue;
    const gap = size * (0.72 + 0.5 * t); let ok = true;
    for (let i = pts.length - 1; i >= 0; i--) { const q = pts[i]; if (Math.hypot(q[0] - p[0], q[1] - p[1], (q[2] - p[2]) * 0.8) < gap) { ok = false; break; } }
    if (ok) { pts.push(p); out.push([t, a, 0]); }
  }
  return out;
};

const daboiaMouth = curve([[0, 1.72], [0.1, 1.86], [0.3, 1.98], [0.55, 1.94], [0.72, 1.80], [1, 1.8]]);
const daboiaEye = [0.315, 1.02];

export const daboia = {
  sci: 'Daboia russelii', skull: true, cell: 0.55, tip: 0.35, length: 11.6, headLength: 0.98, rows: 58, flat: 1.12, roughness: 0.56, specular: 0.55, relief: 0.5, headRelief: 0.62,
  radius: curve([[0, 0.17], [0.075, 0.185], [0.11, 0.20], [0.18, 0.30], [0.30, 0.40], [0.50, 0.43], [0.68, 0.38], [0.80, 0.27], [0.86, 0.165], [0.93, 0.095], [1, 0.012]]),
  head: {
    width: curve([[0, 0.135], [0.08, 0.165], [0.2, 0.205], [0.32, 0.235], [0.5, 0.30], [0.68, 0.345], [0.8, 0.325], [0.92, 0.235], [1, 0.19]]),
    top: curve([[0, 0.105], [0.08, 0.145], [0.2, 0.185], [0.32, 0.215], [0.5, 0.215], [0.7, 0.215], [0.86, 0.20], [1, 0.19]]),
    bottom: curve([[0, 0.115], [0.08, 0.13], [0.25, 0.145], [0.5, 0.175], [0.7, 0.19], [0.86, 0.19], [1, 0.19]]),
    square: curve([[0, 0.80], [0.15, 0.68], [0.35, 0.72], [0.7, 0.86], [1, 1]]),
    snout: 0.10, eye: daboiaEye, brow: 0.030, socket: 0.020, lip: 0.016, mouth: daboiaMouth, mouthEnd: 0.74, nostril: [0.10, 1.12, 0.062], seeds: viperSeeds(daboiaMouth, 0.74, daboiaEye),
  },
  eye: { r: 0.068, sink: 0.56, slit: 30, iris: ['#7a4a16', '#d79a3a', '#e8bd62', '#9c6424', '#3a2009'] },
  tongue: '#22131a',
  paint(x, w, h, snake) {
    const L = this.length, r = u => Math.max(0.05, this.radius(u)), X = u => u * w, Y = a => (a / PI * 0.5 + 0.5) * h, R = rng(3);
    const g = x.createLinearGradient(0, 0, 0, h);
    [[0, '#d6c8aa'], [0.12, '#cdb893'], [0.20, '#9b7d5c'], [0.34, '#856547'], [0.5, '#785b41'], [0.66, '#856547'], [0.80, '#9b7d5c'], [0.88, '#cdb893'], [1, '#d6c8aa']].forEach(k => g.addColorStop(...k));
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    speckle(x, w, h, 9000, 5, ['rgba(70,42,20,.16)', 'rgba(225,190,130,.14)', 'rgba(120,80,44,.18)'], 2, 7);
    // one oval: hair-thin white rim, narrow black ring, grey-brown centre. rx, ry are in body units
    const oval = (u, a, rx, ry, o = {}) => {
      const px = rx / L * w, py = ry / (2 * PI * r(u)) * h, qx = w / L, qy = h / (2 * PI * r(u)), blob = (g, c, m = 1) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i <= 48; i++) { const t = i / 48 * 2 * PI, wob = 1 + 0.025 * Math.sin(3 * t + u * 90) + 0.018 * Math.sin(5 * t + a * 9 + u * 40), cs = Math.cos(t), sn = Math.sin(t), pt = 1 + (o.point || 0) * Math.pow(Math.abs(cs), 6); x[i ? 'lineTo' : 'moveTo'](X(u) + cs * (px * m * pt * wob + g * qx), Y(a) + sn * (py * m * wob + g * qy)); } x.fill(); };
      blob(0.019, 'rgba(222,210,186,.85)'); blob(0, '#120b07'); blob(-0.034, '#5b4a38'); blob(-0.034, '#6b5945', 0.72);
    };
    let u = 0.088, i = 0;
    while (u < 0.985) {
      const k = Math.min(1, r(u) / 0.40), step = (0.42 * k + 0.09) / L;
      oval(u, 0, 0.170 * k + 0.02, 0.105 * k + 0.012, { point: 0.18 });
      for (const s of [-1, 1]) {
        oval(u + step * 0.5, s * 1.22, 0.118 * k + 0.018, 0.140 * k + 0.012);
        if (r(u) > 0.2 && R() < 0.55) { x.fillStyle = 'rgba(30,17,9,.62)'; x.beginPath(); x.ellipse(X(u + step * R()), Y(s * (2.02 + R() * 0.16)), 6 + R() * 6, 9 + R() * 12, 0, 0, 7); x.fill(); }
      }
      u += step; i++;
    }
    for (let k = 0; k < 420; k++) { x.fillStyle = 'rgba(48,30,18,.5)'; const s = R() < 0.5 ? -1 : 1; x.beginPath(); x.ellipse(R() * w, Y(s * (2.4 + R() * 0.7)), 5 + R() * 6, 6 + R() * 8, 0, 0, 7); x.fill(); }
  },
  paintHead(x, w, h) {
    const X = t => t * w, Y = a => (a / PI * 0.5 + 0.5) * h, me = this.head.mouth;
    x.fillStyle = '#765a43'; x.fillRect(0, 0, w, h);
    for (const s of [-1, 1]) {
      const poly = (pts, c, blur = 0) => { x.filter = blur ? `blur(${blur}px)` : 'none'; x.fillStyle = c; x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(s * p[1]))); x.closePath(); x.fill(); x.filter = 'none'; };
      const lip = []; for (let t = 0; t <= 0.86; t += 0.03) lip.push([t, me(t) - 0.40 + 0.18 * t]); lip.push([0.92, 2.2], [1, 2.4], [1, 3.2], [0, 3.2]);
      poly(lip, '#d8c3a0', 5);
      // dark patch at the back of the crown, and the stripe behind the eye
      poly([[0.47, 0.30], [0.60, 0.16], [0.80, 0.22], [1.0, 0.46], [1.0, 0.80], [0.82, 0.74], [0.62, 0.62]], '#e6d3ae', 3);
      poly([[0.495, 0.33], [0.61, 0.21], [0.79, 0.27], [1.0, 0.50], [1.0, 0.75], [0.82, 0.69], [0.64, 0.56]], '#1c100a', 2);
      poly([[0.54, 0.36], [0.62, 0.28], [0.78, 0.34], [0.96, 0.52], [0.96, 0.69], [0.82, 0.62], [0.66, 0.50]], '#5e3a20', 3);
      poly([[0.31, 0.98], [0.46, 1.02], [0.66, 1.14], [0.86, 1.34], [0.90, 1.62], [0.74, 1.60], [0.54, 1.40], [0.34, 1.32]], '#e2cca4', 3);
      poly([[0.32, 1.02], [0.46, 1.08], [0.66, 1.20], [0.84, 1.40], [0.86, 1.56], [0.74, 1.52], [0.55, 1.34], [0.34, 1.26]], '#3b2212', 3);
      // the pale V that meets on the snout
      x.strokeStyle = '#ead9b6'; x.lineWidth = 15; x.lineCap = 'round'; x.filter = 'blur(2px)'; x.beginPath(); x.moveTo(X(0.05), Y(s * 0.18)); x.bezierCurveTo(X(0.15), Y(s * 0.50), X(0.25), Y(s * 0.62), X(0.46), Y(s * 0.74)); x.lineTo(X(0.66), Y(s * 0.98)); x.stroke();
      x.fillStyle = '#4b2c18'; for (const [t, d] of [[0.10, 0.17], [0.20, 0.2], [0.30, 0.2], [0.41, 0.18], [0.52, 0.2], [0.63, 0.18]]) { x.beginPath(); x.ellipse(X(t), Y(s * (me(t) - d)), 13, 20, 0.3 * s, 0, 7); x.fill(); x.beginPath(); x.ellipse(X(t + 0.03), Y(s * (me(t) + d + 0.05)), 11, 17, 0, 0, 7); x.fill(); }
      x.filter = 'none';
    }
    for (const s of [-1, 1]) { x.filter = 'blur(6px)'; x.strokeStyle = 'rgba(28,15,8,.8)'; x.lineWidth = 13; x.beginPath(); x.ellipse(X(this.head.eye[0]), Y(s * this.head.eye[1]), 66, 44, 0, 0, 7); x.stroke(); }
    x.filter = 'blur(3px)'; x.fillStyle = '#6a4326'; x.beginPath(); x.ellipse(X(0.30), Y(0), 90, 48, 0, 0, 7); x.fill(); x.filter = 'none';
    speckle(x, w, h, 2600, 9, ['rgba(60,34,16,.20)', 'rgba(240,214,164,.14)', 'rgba(110,70,38,.2)'], 1.5, 4);
  },
};
