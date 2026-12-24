import * as THREE from 'three';
import { Snake, spline, smooth } from './snake.js';
import { daboia } from './species.js';
import { buildWorld, groundHeight, Lens } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), W = 1920, H = 1080;
const canvas = document.querySelector('canvas'), renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true }); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 200), lens = new Lens(renderer, W, H);
const snake = new Snake(daboia); scene.add(snake.group);

// shot 1 and 2: a resting coil with the neck in an S, head on the outer loop
function coil(t) {
  const pts = [], turns = 1.62, N = 44, look = 0.10 * Math.sin(t * 0.5) + 0.05 * Math.sin(t * 1.13), rise = 0.02 * Math.sin(t * 0.8);
  for (let i = 0; i <= N; i++) { const k = i / N, a = 0.35 + k * turns * 2 * Math.PI, r = 1.92 - 1.02 * k, x = Math.cos(a) * r * 1.08, z = Math.sin(a) * r, u = 1 - k * 0.80, rb = daboia.radius(Math.min(1, u)); pts.push(V(x, groundHeight(x, z) + rb * 0.84 + 0.10 * smooth(0.62, 1, k), z)); }
  const e = pts[pts.length - 1], q = V(Math.cos(0.35 + turns * 6.2832 + 1.5708), 0, Math.sin(0.35 + turns * 6.2832 + 1.5708));
  pts.push(V(e.x + q.x * 0.55, e.y + 0.26, e.z + q.z * 0.55));
  const g = groundHeight(0.6, 1.4);
  pts.push(V(0.10, g + 1.00 + rise, -0.05), V(-0.25, g + 1.16 + rise, 0.55), V(0.02 + look * 0.2, g + 1.17 + rise, 1.05), V(0.36 + look * 0.6, g + 1.13 + rise * 1.5, 1.50), V(0.72 + look * 1.3, g + 1.08 + rise * 2, 1.92));
  return spline(pts, 0.035);
}
// shot 3: moving through open ground; every part of the body follows the same track
const track = (() => { const p = []; for (let i = 0; i <= 120; i++) { const s = i / 120, x = -13 + s * 26, z = 0.72 * Math.sin(x * 1.42) * (1 - 0.15 * Math.sin(x * 0.5)) + 0.25 * Math.sin(x * 0.37); p.push(V(x, 0, z)); } const q = spline(p, 0.035); for (const v of q) v.y = groundHeight(v.x, v.z); return q; })();
const trackLen = track.reduce((s, p, i) => i ? s + p.distanceTo(track[i - 1]) : 0, 0);
function crawl(headAt) {
  const L = daboia.length, step = trackLen / (track.length - 1);
  return track.map((p, i) => { const d = headAt - i * step, u = Math.min(1, Math.max(0, d / L)), lift = 0.13 * smooth(0.13, 0.0, u); return V(p.x, p.y + daboia.radius(u) * 0.84 + lift, p.z); });
}

const near = (path, x, z, r) => { for (let i = 0; i < path.length; i += 4) if (Math.hypot(path[i].x - x, path[i].z - z) < r) return true; return false; };
const c0 = coil(0);
const world = buildWorld(scene, renderer, { seed: 4, sun: [-0.72, 0.42, 0.62], sunColor: '#ffd4a0', sunPower: 4.4, env: 0.55, fill: 0.35, bounce: '#7a5a38', sky: ['#5f86ad', '#a9bcc4', '#f0cd9c', '#6b5a3c'], soil: [[92, 74, 54], [158, 130, 96], [178, 166, 146]], stones: [170, 900], stoneCols: ['#9c8c78', '#857a6c', '#aea08c', '#756b60', '#8f7b66'], grass: 15000, noGrass: (x, z) => z > 1.3 && Math.abs(x) < 15, grassCols: ['#c2a96a', '#a8924f', '#d3bd80', '#8a8448'], keepClear: (x, z, s) => s > 0.07 && (near(c0, x, z, s + 0.42) || near(track, x, z, s + 0.42) || (z > 1.2 && Math.abs(x) < 3 && s > 0.12)) });

const mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), dq = new THREE.Vector3();
// tongue flicks: [start, length in seconds]
const flick = (t, list) => { for (const [a, d] of list) if (t > a && t < a + d) { const k = (t - a) / d; return { out: smooth(0, 0.16, k) * smooth(1, 0.84, k), wave: k * d * 21, bend: 0.12 * Math.sin(k * 9) }; } return { out: 0 }; };
const FLICKS = [[1.6, 0.8], [4.3, 0.7], [6.6, 0.7], [8.5, 0.9], [10.5, 0.8], [13.0, 0.7], [15.2, 0.8], [17.6, 0.8], [19.9, 0.9]];
export const CUTS = [7.8, 11.85], END = 22.4;

window.renderFrame = (t, only) => {
  const shot = only ?? (t < CUTS[0] ? 0 : t < CUTS[1] ? 1 : 2), breath = 0.5 + 0.5 * Math.sin(t * 1.9), f = flick(t, FLICKS); let o;
  if (shot < 2) {
    snake.pose(coil(t), { breath, flick: f, ground: groundHeight }); const h = snake.frames[30].p;
    if (shot === 0) { const k = ease(t / CUTS[0]); cam.fov = 30; cam.position.set(mix(5.4, 3.6, k), mix(2.3, 1.75, k), mix(6.6, 5.6, k)); dq.set(mix(-1.0, -0.95, k), mix(0.45, 0.66, k), mix(0.2, 0.7, k)); o = { focus: cam.position.distanceTo(h), aperture: 0.55, shade: 1 }; }
    else { const k = (t - CUTS[0]) / (CUTS[1] - CUTS[0]); cam.fov = 19; cam.position.set(mix(4.3, 3.9, k), mix(1.62, 1.72, k), mix(3.3, 4.2, k)); dq.set(h.x - 0.22, h.y + 0.02, h.z - 0.10); o = { focus: cam.position.distanceTo(h) - 0.12, aperture: 1.15, shade: 0 }; }
  } else {
    const k = (t - CUTS[1]) / (END - CUTS[1]), at = 13.6 + k * 7.2; snake.pose(crawl(at), { headAt: at, breath: breath * 0.4, flick: f, ground: groundHeight }); const h = snake.frames[60].p;
    cam.fov = 28; cam.position.set(mix(h.x + 4.2, h.x + 3.1, k), mix(1.15, 1.5, k), mix(4.6, 5.4, k)); dq.set(h.x - mix(0.9, 1.3, k), 0.32, h.z * 0.5); o = { focus: cam.position.distanceTo(h), aperture: 0.6, shade: 0 };
  }
  cam.lookAt(dq); cam.updateProjectionMatrix(); world.contact(snake);
  const c = shot < 2 ? V(0, 0, 0.3) : V(snake.frames[200].p.x, 0, 0); world.sun.target.position.copy(c); world.sun.position.set(-0.72, 0.42, 0.62).normalize().multiplyScalar(20).add(c);
  const dip = Math.min(1, t / 0.8, (END - t) / 0.9);
  lens.render(scene, cam, { ...o, time: t, exposure: 1.05, fade: only != null ? 1 : Math.max(0, dip) });
  window.overlay?.(t); return shot;
};
window.look = (px, py, pz, tx, ty, tz, fov, ap = 0) => { cam.fov = fov; cam.position.set(px, py, pz); cam.lookAt(tx, ty, tz); cam.updateProjectionMatrix(); lens.render(scene, cam, { focus: cam.position.distanceTo(V(tx, ty, tz)), aperture: ap }); const h = snake.frames[30].p; return [h.x, h.y, h.z]; };
window.END = END; window.ready = true;
