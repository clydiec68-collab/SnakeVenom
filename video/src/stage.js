// One page per snake: ?sp=<key>&shot=<n>. Renders text-free clips ("plates") for the film.
import * as THREE from 'three';
import { Snake, spline, smooth, rng } from './snake.js';
import { SPEC } from './species2.js';
import { buildWorld, groundHeight, Lens } from './world.js';
import { SHOTS, HABITAT } from './shots.js';

const END = +new URLSearchParams(location.search).get('secs') || SHOTS[new URLSearchParams(location.search).get('sp')].shots[+(new URLSearchParams(location.search).get('shot') || 0)].secs;
const V = (x, y, z) => new THREE.Vector3(x, y, z), W = 1920, H = 1080, Q = new URLSearchParams(location.search), key = Q.get('sp'), sp = SPEC[key], cfg = SHOTS[key];
const canvas = document.querySelector('canvas'), renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true }); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 200), lens = new Lens(renderer, W, H), snake = new Snake(sp); scene.add(snake.group);
const L = sp.length, hl = sp.headLength, rm = sp.r || 0.43, mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);

// A natural winding line: heading swings like a sine wave along the body.
// Returns points tail -> head; the head ends at the origin, facing +x.
function meander(len, waves, omega, phase, bend = () => 0) {
  const n = Math.round(len / 0.05), p = [V(0, 0, 0)]; let x = 0, z = 0;
  for (let i = 1; i <= n; i++) { const s = i / n, th = (typeof omega === 'function' ? omega(s) : omega) * Math.sin(2 * Math.PI * waves * s + phase) + bend(s); x += Math.cos(th) * len / n; z += Math.sin(th) * len / n; p.push(V(x, 0, z)); }
  return p;
}
const lay = (pts, lift = () => 0) => { const n = pts.length - 1; for (let i = 0; i <= n; i++) { const p = pts[i], u = 1 - i / n; p.y = groundHeight(p.x, p.z) + sp.radius(u) * 0.84 + lift(u * L, p); } return pts; };
const shift = (pts, ax, az, rot) => { const c = Math.cos(rot), s = Math.sin(rot); for (const p of pts) { const x = p.x * c + p.z * s, z = -p.x * s + p.z * c; p.x = x + ax; p.z = z + az; } return pts; };

// threat display: the mouth opens fast, stays open with small movements, then closes
const gapeAt = t => { const g = shot.gape; return g ? smooth(g[0], g[0] + 0.50, t) * (1 - smooth(g[1], g[1] + 0.8, t)) * (0.94 + 0.06 * Math.sin(t * 2.6)) : 0; };
// a cobra comes up off the ground and spreads its hood
const riseAt = t => shot.rise ? smooth(shot.rise[0], shot.rise[1], t) : 1, hoodAt = t => shot.rise ? 0.06 + 0.94 * smooth(shot.rise[0] + 0.35 * (shot.rise[1] - shot.rise[0]), shot.rise[1] + 0.35, t) : 1;

// ---- body poses. Each returns the centreline for time t ----
const POSE = {
  // tight resting coil, neck in an S, head on the outer loops (vipers)
  coil(t, o) {
    const f = o.face ?? 0.75, F = [Math.cos(f), Math.sin(f)], S = [-F[1], F[0]], body = L - (o.free ?? (o.free = hl * 1.5 + rm * 2.6)), TAU = 2 * Math.PI, gap = rm * (sp.flat || 1.1) * (o.gap || 1.3), end = f - Math.PI / 2;
    // whole turns plus the fraction that puts the tail tip where it can be seen
    const frac = (((end - (o.tailAt ?? 2.35)) % TAU + TAU) % TAU) / TAU, room = T => body / (TAU * T) - gap * T / 2;
    if (o.whole == null) { o.whole = 3; while (o.whole > 0 && room(frac + o.whole) < rm * 1.0) o.whole--; } const turns = Math.max(0.7, frac + o.whole), inner = Math.max(rm * 0.95, room(turns));
    const R0 = inner + gap * turns, a0 = end - turns * TAU, pts = [], N = Math.round(turns * 28), look = 0.10 * Math.sin(t * 0.5) + 0.05 * Math.sin(t * 1.13), rise = 0.02 * Math.sin(t * 0.8), top = rm * (o.up || 0.75), climb = 0.6 / turns, pile = rm * 0.95 * Math.max(0, turns - 0.8);
    for (let i = 0; i <= N; i++) { const k = i / N, a = a0 + k * turns * TAU, r = R0 - gap * turns * k + rm * 0.35 * smooth(1 - climb * 0.7, 1, k), x = Math.cos(a) * r, z = Math.sin(a) * r, u = 1 - k * body / L; pts.push(V(x, groundHeight(x, z) + sp.radius(u) * 0.84 + pile * smooth(0.8 / turns, 1, k) + top * smooth(1 - climb, 1, k), z)); }
    if (sp.rattle) for (let i = 0; i < 9; i++) { const k = Math.pow(1 - i / 9, 1.7); pts[i].y += (o.tail || 1.15) * k; pts[i].x *= 1 - 0.06 * k; pts[i].z *= 1 - 0.06 * k; }
    const g = pts[N].y, e = inner + rm * 0.35, sway = look * rm * 1.4, at = (a, b, y) => V(F[0] * a + S[0] * b, g + y, F[1] * a + S[1] * b);
    pts.push(at(rm * 0.95, -e * 0.90, rm * 0.10 + rise), at(rm * 1.75, -e * 0.52 + sway * 0.4, rm * 0.20 + rise), at(rm * 2.35 + hl * 0.35, -e * 0.22 + sway, rm * 0.16 + rise * 1.5), at(rm * 2.35 + hl * 1.15, -e * 0.10 + sway * 2, rm * 0.02 + rise * 2)); const out = spline(pts, 0.035);
    if (!o.fitted) { let len = 0; for (let i = 1; i < out.length; i++) len += out[i].distanceTo(out[i - 1]); o.tries = (o.tries || 0) + 1; o.free += len - L; if (Math.abs(len - L) < 0.02 || o.tries > 12) o.fitted = true; return POSE.coil(t, o); } // make the tail tip land on the first point
    return out;
  },
  // loose winding rest, head low or lifted
  rest(t, o) {
    const sway = 0.20 * Math.sin(t * 0.55) + 0.10 * Math.sin(t * 1.27), up = (o.lift ?? 0.45) + 0.03 * Math.sin(t * 0.9), a = hl * 2.6, b = hl * 0.95;
    const p = meander(L, o.waves || 2.6, s => (o.omega || 1.75) * smooth(1.06, 0.80, s), o.phase ?? 0.6, s => sway * smooth(1 - hl * 2.4 / L, 1 - hl * 0.6 / L, s)); const q = p[Math.round(p.length * 0.8)].clone(); for (const v of p) v.sub(q);
    return lay(shift(p, o.x ?? 0.6, o.z ?? 0.6, o.rot ?? -0.5), d => up * smooth(a, b, d) );
  },
  // travelling: every part of the body follows the same track
  crawl(t, o) {
    if (!POSE.track) { const run = L + 14, p = meander(run, run / (o.wave || L * 0.30), o.omega || 0.95, 0.4); const mid = p[Math.round((L + 4) / run * (p.length - 1))].clone(); for (const v of p) v.sub(mid); shift(p, 0, 0.3, o.rot || 0); for (const v of p) v.y = groundHeight(v.x, v.z); POSE.track = p; POSE.step = run / (p.length - 1); }
    const head = POSE.headAt = L + (o.from ?? 2.6) + t * (o.speed || 0.62);
    return POSE.track.map((p, i) => { const d = Math.max(0, head - i * POSE.step), u = Math.min(1, d / L); return V(p.x, p.y + sp.radius(u) * 0.84 + (o.lift ?? 0.16) * smooth(hl * (o.neck || 2.6), hl * (o.neck ? 1.15 : 0.6), d), p.z); });
  },
  // front third off the ground, hood spread (cobras) or tall and slim (mamba)
  rear(t, o) {
    const gp = gapeAt(t), ht = (o.height || L * 0.21) * mix(0.60, 1, riseAt(t)), sw = 0.16 * Math.sin(t * 0.75) + 0.07 * Math.sin(t * 1.6), bob = 0.05 * Math.sin(t * 0.95), base = L - ht - hl * 1.9, p = meander(base, o.waves || 1.7, s => (o.omega || 1.75) * smooth(1.05, 0.75, s), o.phase ?? 0.6);
    const e = p[p.length - 1].clone(); for (const v of p) v.sub(e); shift(p, 0, 0, o.rot ?? -((o.face ?? 0.2) + 0.7)); const f = o.face ?? 0.2, F = [Math.cos(f), Math.sin(f)], S = [-F[1], F[0]], pts = [];
    if (o.rise) for (let q = Math.floor((base - 0.45) / 0.3); q >= -1; q--) { // points at fixed distances from the lifted part, so nothing shimmers while it rises
      const D = q === Math.floor((base - 0.45) / 0.3) ? base : 0.45 + 0.3 * (q + 1) - 0.0, w = (1 - D / base) * (p.length - 1), a = Math.max(0, Math.min(p.length - 2, Math.floor(w))), v = p[a].clone().lerp(p[a + 1], w - a); v.y = groundHeight(v.x, v.z) + sp.radius(1 - (base - D) / L) * 0.84; pts.push(v); }
    else for (let i = 0; i < p.length - 1; i += 6) { const u = 1 - (i / (p.length - 1) * base) / L; p[i].y = groundHeight(p[i].x, p[i].z) + sp.radius(u) * 0.84; pts.push(p[i]); } if (!o.rise && pts.length && pts[pts.length - 1].length() < 0.35) pts.pop();
    const g = groundHeight(0, 0) + rm, at = (a, b, y) => V(F[0] * a + S[0] * b, g + y, F[1] * a + S[1] * b), k = ht;
    pts.push(at(0.16, 0, 0.02), at(0.62, sw * 0.1, k * 0.15), at(0.72, sw * 0.35, k * 0.40), at(0.42, sw * 0.7, k * 0.68), at(0.22, sw * 0.95, k * 0.90 + bob * 0.5), at(0.36 + hl * 0.12, sw * 1.05, k * 1.05 + bob), at(0.42 + hl * 0.62, sw * 1.12, k * 1.075 + bob + 0.10 * gp), at(0.42 + hl * 1.2, sw * 1.2, k * 1.04 + bob + 0.36 * gp));
    return spline(pts, 0.035);
  },
  // swimming: a wave runs down the body, which grows toward the tail
  swim(t, o) {
    const n = Math.round(L / 0.05), p = [], hx = mix(-1.0, 2.6, t / END), y0 = 1.25 + 0.12 * Math.sin(t * 0.7);
    for (let i = 0; i <= n; i++) { const d = L * (1 - i / n), k = d / L, w = Math.sin(d * 1.75 - t * 4.2) * (0.10 + 0.62 * k); p.push(V(hx - d * 0.90, y0 + 0.10 * Math.sin(d * 0.5 - t) + 0.04 * d * Math.sin(1.2 + 0.2 * t), w)); } return p;
  },
  // along a branch
  branch(t, o) {
    const n = Math.round(L / 0.05), p = [], sway = 0.12 * Math.sin(t * 0.7) + 0.05 * Math.sin(t * 1.7);
    for (let i = 0; i <= n; i++) { const d = L * (1 - i / n), x = 1.4 - d * 0.93, off = smooth(2.6, 0.2, d), b = branchAt(Math.min(x, 0.4)); p.push(V(x, b.y + 0.20 * smooth(-0.2, 0.5, x) * 0 + (branchR + sp.radius(d / L) * 0.8) * (1 - 0.0 * off) + off * off * 0.42, b.z + 0.13 * Math.sin(d * 1.5) * (1 - off) + sway * off * off)); } return p;
  },
};
const branchR = 0.20, branchAt = x => ({ y: 2.1 + 0.10 * Math.sin(x * 0.8) + x * 0.06, z: 0.12 * Math.sin(x * 0.6 + 1) });
if (cfg.shots.some(s => s.pose === 'branch')) {
  const c = new THREE.CatmullRomCurve3(Array.from({ length: 30 }, (_, i) => { const x = -13 + i * 0.75, b = branchAt(x); return V(x, b.y, b.z); })), g = new THREE.TubeGeometry(c, 300, branchR, 22), p = g.attributes.position, q = V(0, 0, 0), R = rng(5);
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#6a5746'; x.fillRect(0, 0, 2048, 256); for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(${R() < 0.6 ? '40,30,22' : '140,122,98'},${R() * 0.22})`; x.fillRect(R() * 2048, R() * 256, 4 + R() * 26, 1 + R() * 2); } for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(150,168,130,${0.15 + R() * 0.3})`; x.beginPath(); x.ellipse(R() * 2048, R() * 256, 6 + R() * 18, 4 + R() * 10, 0, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const b = branchAt(q.x), k = 1 + 0.10 * Math.sin(q.x * 7 + Math.atan2(q.y - b.y, q.z - b.z) * 3) + 0.05 * Math.sin(q.x * 19); p.setXYZ(i, q.x, b.y + (q.y - b.y) * k, b.z + (q.z - b.z) * k); } g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1.5, roughness: 0.95 })); m.castShadow = m.receiveShadow = true; scene.add(m);
}

const near = (list, x, z, r) => { for (const path of list) for (let i = 0; i < path.length; i += 5) { const dx = path[i].x - x, dz = path[i].z - z; if (dx * dx + dz * dz < r * r) return true; } return false; };
const shotNo = +(Q.get('shot') || 0), shot = cfg.shots[shotNo], pose = t => { const pts = POSE[shot.pose](t, shot); return pts; };
if (Q.get('view')) { const [a, b, c, f] = Q.get('view').split(',').map(Number); shot.cam = { head: true, p0: [a, b, c], t0: [0, 0, 0], fov: f || 24, ap: 0.2 }; } // look at the head from anywhere
const hab = HABITAT[shot.hab || cfg.hab], lines = shot.pose === 'swim' || shot.pose === 'branch' ? [] : [pose(0), pose(4)]; if (POSE.track) lines.push(POSE.track.filter((_, i) => i * POSE.step < L + 9));
const clear = (x, z, s) => { if (near(lines, x, z, s * 0.9 + rm * 1.15 + 0.05)) return true; if (s > 0.1 && shot.cam) { const a = shot.cam; return Math.hypot(x - a.p0[0], z - a.p0[2]) < 1.6 + s || (Math.abs(x - a.p0[0] * 0.55) < 0.9 && Math.abs(z - a.p0[2] * 0.55) < 1.0); } return false; };
// while it travels, keep the line between camera and head free of tall grass
const heads = []; if (POSE.track && shot.cam.head) for (let k = 0; k <= 1.0001; k += 0.1) { pose(k * END); const h = POSE.track[Math.min(POSE.track.length - 1, Math.round(POSE.headAt / POSE.step))], a = shot.cam.p0, b = shot.cam.p1 || a; heads.push({ x: h.x, z: h.z, cx: mix(a[0], b[0], k), cz: mix(a[2], b[2], k) }); }
const world = buildWorld(scene, renderer, { shadow: 6, area: 20, noGrass: (x, z) => { if (heads.some(h => { const w = hab.clearing || 0.95; for (let k = 0.12; k < 1.1; k += 0.12) if (Math.hypot(x - h.x - h.cx * k, z - h.z - h.cz * k) < w) return true; return false; })) return true; const a = shot.cam.p0, b = shot.cam.p1 || a; for (const c of [a, b]) for (let k = 0.15; k < 1.1; k += 0.12) if (Math.hypot(x - c[0] * k, z - c[2] * k) < (hab.clearing || 0.95)) return true; return false; }, ...hab, keepClear: clear });
if (hab.water) { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); const R = rng(3), a = new Float32Array(1800); for (let i = 0; i < 600; i++) a.set([(R() - 0.5) * 14, R() * 4, (R() - 0.5) * 10], i * 3); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(a, 3)); const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), size: 0.035, transparent: true, opacity: 0.55, depthWrite: false })); scene.add(pts); world.dust = pts; }

const flick = t => { const R = [0.9, 3.1, 5.4, 7.7, 9.8, 12.2, 14.5]; for (const a0 of R) { const a = a0 + (shot.flickAt || 0), d = 0.85; if (t > a && t < a + d) { const k = (t - a) / d; return { out: smooth(0, 0.16, k) * smooth(1, 0.84, k), wave: k * d * 21, bend: 0.12 * Math.sin(k * 9) }; } } return { out: 0 }; };
const dq = V(0, 0, 0);
window.renderFrame = t => {
  const k = t / END, e = mix(k, ease(k), 0.5), p = pose(t), breath = 0.5 + 0.5 * Math.sin(t * 1.9), still = shot.pose === 'swim' || shot.pose === 'branch';
  snake.pose(p, { breath: breath * (sp.hood ? 0.4 : 1), flick: gapeAt(t) > 0.01 ? { out: 0 } : flick(t), gape: gapeAt(t), slide: shot.rub ? s => 0.15 * Math.sin(t * 4.6 - s * 1.0) * smooth(hl * 1.4, hl * 3, s) * smooth(L, L * 0.86, s) : undefined, hood: shot.gape ? gapeAt(t) : shot.hood ? shot.hood * hoodAt(t) * (0.96 + 0.04 * Math.sin(t * 1.3)) : 0, headAt: shot.pose === 'crawl' ? POSE.headAt : undefined, ground: still ? undefined : groundHeight, shake: Math.sin(t * 190) * (0.7 + 0.3 * Math.sin(t * 3)) });
  if (window.D?.onlyPose) return;
  const h = snake.frames[60].p, C = shot.cam, a = C.p0, b = C.p1 || a, follow = C.follow ?? 0; cam.fov = mix(C.fov, C.fov1 || C.fov, e);
  if (C.head) { cam.position.set(h.x + mix(a[0], b[0], e), h.y + mix(a[1], b[1], e), h.z + mix(a[2], b[2], e)); dq.set(h.x + C.t0[0], h.y + C.t0[1], h.z + C.t0[2]); const g = groundHeight(cam.position.x, cam.position.z) + 0.22; if (cam.position.y < g) cam.position.y = g; }
  else { const q = C.t1 || C.t0, fx = follow * h.x; cam.position.set(mix(a[0], b[0], e) + fx, mix(a[1], b[1], e), mix(a[2], b[2], e)); dq.set(mix(C.t0[0], q[0], e) + fx, mix(C.t0[1], q[1], e), mix(C.t0[2], q[2], e)); }
  if (C.head && shot.pose !== 'crawl' && shot.pose !== 'swim') { const s = window.__h0 || (window.__h0 = h.clone()); cam.position.sub(h).add(s.clone().lerp(h, 0.35)); dq.sub(h).add(s.clone().lerp(h, 0.55)); }
  cam.lookAt(dq); cam.updateProjectionMatrix(); world.contact(snake); world.tick.value = t; if (world.dust) { world.dust.position.set(-t * 0.05, Math.sin(t * 0.3) * 0.1, 0); }
  const c = C.head || follow ? V(h.x, 0, h.z) : V(0, 0, 0.3); world.sun.target.position.copy(c); world.sun.position.set(...hab.sun).normalize().multiplyScalar(20).add(c);
  lens.render(scene, cam, { focus: cam.position.distanceTo(h) - hl * 0.15, aperture: C.ap ?? (C.head ? 0.9 : 0.5), time: t, exposure: hab.exposure || 1.05, fade: 1, shade: 0, sat: hab.sat ?? 0.94 });
};
if (Q.get('dbg')) window.D = { r: renderer, s: scene, l: lens };
window.END = END; window.ready = true;
