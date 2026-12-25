// A procedural, animated snake: one lofted skin (head + body), overlapping
// scales, painted pattern, wet eyes and a flicking forked tongue.
// Units: 1 = 10 cm. Angle around the body: 0 = spine, +-PI = belly.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const gauss = (x, s) => Math.exp(-(x * x) / (2 * s * s));

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Smooth interpolation through [x, y] keys (monotone cubic, so no overshoot)
export function curve(keys) {
  const n = keys.length, X = keys.map(k => k[0]), Y = keys.map(k => k[1]);
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return x => {
    if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1];
    let i = 0; while (x > X[i + 1]) i++;
    const h = X[i + 1] - X[i], t = (x - X[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * Y[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// ---------- tiling scale relief, baked once ----------
let tileCache;
function scaleTile() {
  if (tileCache) return tileCache;
  const N = 256, z = new Float32Array(N * N), info = new Uint8Array(N * N * 4), nrm = new Uint8Array(N * N * 4);
  const HL = 1.32, HW = 0.68;
  const field = (a, b) => {
    let best = -9, ca = 0, cb = 0;
    for (let i = -2; i <= 3; i++) for (let j = -1; j <= 3; j++) {
      if ((i + j) & 1) continue;
      const x = a - i, y = b - j; if (x < -1.05 || x > HL) continue;
      const w = HW * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / (x > 0 ? HL : 1.5), 2.6)), 0.62);
      if (Math.abs(y) >= w) continue;
      const q = y / w;
      const h = 0.34 * x + 0.30 * Math.pow(1 - q * q, 0.6) + 0.10 * Math.exp(-(y * y) / 0.016) * smooth(-1, -0.2, x) - 0.16 * smooth(0.8, HL, x);
      if (h > best) { best = h; ca = i; cb = j; }
    }
    if (best < -8) best = -0.42;
    return [best, ca - a, cb - b];
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const [h, da, db] = field((i + 0.5) / N * 2, (j + 0.5) / N * 2), k = j * N + i;
    z[k] = h;
    info[k * 4] = clamp(da / 4 + 0.5) * 255; info[k * 4 + 1] = clamp(db / 4 + 0.5) * 255;
    info[k * 4 + 2] = clamp(h * 0.5 + 0.5) * 255; info[k * 4 + 3] = 255;
  }
  const at = (i, j) => z[((j + N) % N) * N + ((i + N) % N)], px = 2 / N;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const gx = clamp((at(i + 1, j) - at(i - 1, j)) / (2 * px), -3.2, 3.2), gy = clamp((at(i, j + 1) - at(i, j - 1)) / (2 * px), -3.2, 3.2);
    let occ = 0; for (let a = 0; a < 16; a++) { const r = 5 + (a & 1) * 7, t = a / 16 * TAU; occ += Math.max(0, at(i + Math.round(Math.cos(t) * r), j + Math.round(Math.sin(t) * r)) - at(i, j)); }
    const k = (j * N + i) * 4;
    nrm[k] = (gx / 6.4 + 0.5) * 255; nrm[k + 1] = (gy / 6.4 + 0.5) * 255; nrm[k + 2] = clamp(1 - occ / 16 * 2.6) * 255; nrm[k + 3] = 255;
  }
  const mk = (d, mip) => { const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = mip ? THREE.LinearFilter : THREE.NearestFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter; t.generateMipmaps = mip; if (mip) t.anisotropy = 4; t.needsUpdate = true; return t; };
  return (tileCache = { nrm: mk(nrm, true), info: mk(info, false) });
}

// ---------- head relief: a weighted cell pattern of small scales or big plates ----------
// `seeds` = [t, angle, weight] ; t runs snout (0) to neck (1)
function headRelief(spec, point) {
  const W = 1024, H = 1024, H0 = new Float32Array(W * H), h = spec.head, hl = spec.headLength, cell = 0.05;
  const xyz = (t, a) => { const [x, y] = point(t, a); return [x / hl, y / hl, t]; };
  const S = h.seeds(xyz).map(s => [...xyz(s[0], s[1]), s[2] || 0]), grid = new Map(), key = (a, b, c) => ((a + 64) * 128 + b + 64) * 128 + c + 8, q = v => Math.floor(v / cell);
  S.forEach((s, i) => { const k = key(q(s[0]), q(s[1]), q(s[2])); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  const reach = h.reach || 2;
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
    const [x, y, z] = xyz((i + 0.5) / W, ((j + 0.5) / H * 2 - 1) * Math.PI), a = q(x), b = q(y), c = q(z);
    let d1 = 99, d2 = 99;
    if (h.plate) for (const s of S) { const d = Math.hypot(x - s[0], y - s[1], (z - s[2]) * 0.8) - s[3]; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    else for (let u = -reach; u <= reach; u++) for (let v = -reach; v <= reach; v++) for (let w = -reach; w <= reach; w++) {
      const list = grid.get(key(a + u, b + v, c + w)); if (!list) continue;
      for (const k of list) { const s = S[k], d = Math.hypot(x - s[0], y - s[1], (z - s[2]) * 0.8) - s[3]; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    }
    H0[j * W + i] = smooth(0, h.plate ? 0.013 : 0.015, d2 - d1);
  }
  // the mouth line and the nostril are cut into the same relief
  const out = new Uint8Array(W * H * 4);
  for (let i = 0; i < W; i++) {
    const t = (i + 0.5) / W, m = h.mouth(t), on = smooth(h.mouthEnd, h.mouthEnd - 0.05, t);
    for (let j = 0; j < H; j++) {
      const th = ((j + 0.5) / H * 2 - 1) * Math.PI, k = j * W + i, a = Math.abs(th);
      const cut = gauss(a - m, 0.022) * on, lip = gauss(Math.abs(a - m) - 0.09, 0.045) * on;
      const nd = Math.hypot((t - h.nostril[0]) * 3.1, (a - h.nostril[1]) * 0.55) / h.nostril[2];
      let pit = 1 - smooth(0.75, 1.15, nd); if (h.pit) pit = Math.max(pit, 1 - smooth(0.7, 1.2, Math.hypot((t - h.pit[0]) * 3.1, (a - h.pit[1]) * 0.55) / h.pit[2]));
      H0[k] = H0[k] * (1 - cut) + lip * 0.55 - cut * 1.5 - pit * 1.5;
      out[k * 4 + 2] = clamp(1 - cut * 0.92 - pit * 0.9) * 255;
      out[k * 4 + 3] = 255;
    }
  }
  const at = (i, j) => H0[((j + H) % H) * W + clamp(i, 0, W - 1)];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = (j * W + i) * 4, gx = (at(i + 1, j) - at(i - 1, j)) / 2, gy = (at(i, j + 1) - at(i, j - 1)) / 2;
    out[k] = clamp(gx / 0.6 + 0.5) * 255; out[k + 1] = clamp(gy / 0.6 + 0.5) * 255;
    out[k + 2] *= 0.72 + 0.28 * clamp(at(i, j));
  }
  const tex = new THREE.DataTexture(out, W, H); tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

const HEAD_RINGS = 132, SEG = 96, UP = 27, LIP = 0.010; // UP: columns from the crown down to the upper lip, on snakes that can open the mouth

export class Snake {
  constructor(spec) {
    this.spec = spec; this.group = new THREE.Group();
    const BODY = spec.bodyRings || 620, R = this.R = HEAD_RINGS + BODY, L = spec.length, hl = spec.headLength;
    // rest-shape arrays
    this.s = new Float32Array(R + 1);           // distance from the snout tip
    for (let i = 0; i <= R; i++) this.s[i] = i <= HEAD_RINGS ? hl * Math.pow(i / HEAD_RINGS, 1.55) : hl + (L - hl) * Math.pow((i - HEAD_RINGS) / BODY, 1.0);
    this.rad = new Float32Array(R + 1); this.phase = new Float32Array(R + 1);
    for (let i = 0; i <= R; i++) { this.rad[i] = Math.max(0.004, spec.radius(this.s[i] / L)); }
    for (let i = 1; i <= R; i++) this.phase[i] = this.phase[i - 1] + (this.s[i] - this.s[i - 1]) / (0.86 * TAU * Math.max(0.05, (this.rad[i] + this.rad[i - 1]) / 2) / spec.rows);
    const V = (R + 1) * (SEG + 1);
    this.pos = new Float32Array(V * 3); this.nor = new Float32Array(V * 3); this.tan = new Float32Array(V * 4); this.data = new Float32Array(V * 4); this.met = new Float32Array(V * 2);
    this.buildHeadShape();
    let k = 0;
    for (let i = 0; i <= R; i++) for (let j = 0; j <= SEG; j++, k++) {
      const v = i <= HEAD_RINGS ? this.angle(i, j) / Math.PI : j / SEG * 2 - 1;
      this.data.set([this.s[i] / L, v, this.phase[i], i <= HEAD_RINGS ? this.s[i] / hl : 1 + (this.s[i] - hl) / hl], k * 4);
    }
    const idx = new Uint32Array(R * SEG * 6), slit = (i, j) => spec.gape && this.s[i + 1] <= spec.head.mouthEnd * hl && (j === SEG / 2 + UP || j === SEG / 2 - UP - 1); k = 0;
    for (let i = 0; i < R; i++) for (let j = 0; j < SEG; j++) { if (slit(i, j)) continue; const a = i * (SEG + 1) + j, b = a + SEG + 1; idx.set([a, b, a + 1, b, b + 1, a + 1], k); k += 6; }
    const g = this.geo = new THREE.BufferGeometry();
    const dyn = (n, a, s) => { const b = new THREE.BufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); };
    dyn('position', this.pos, 3); dyn('normal', this.nor, 3); dyn('aTan', this.tan, 4); dyn('aMet', this.met, 2);
    g.setAttribute('aData', new THREE.BufferAttribute(this.data, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.skin = new THREE.Mesh(g, this.material()); this.skin.castShadow = this.skin.receiveShadow = true; this.skin.frustumCulled = false;
    this.group.add(this.skin);
    this.buildEyes(); this.buildTongue(); if (spec.rattle) this.buildRattle(); if (spec.gape) this.buildMouth();
    this.frames = Array.from({ length: R + 1 }, () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), n: new THREE.Vector3(), b: new THREE.Vector3() }));
  }

  // the angle round the body of column j on ring i. A snake that can gape has two columns that follow its lips
  angle(i, j) {
    const c = j - SEG / 2, even = c / (SEG / 2) * Math.PI, h = this.spec.head, t = this.s[i] / this.spec.headLength; if (!this.spec.gape || t >= 1) return even;
    const a = Math.abs(c), m = h.mouth(Math.min(t, h.mouthEnd)), warp = a <= UP ? (m - LIP) * a / UP : m + LIP + (Math.PI - m - LIP) * (a - UP - 1) / (SEG / 2 - UP - 1);
    return Math.sign(c) * (warp + (Math.abs(even) - warp) * smooth(h.mouthEnd + 0.05, 0.98, t));
  }

  // cross-section offsets (side, up) for every head vertex, in rest pose
  buildHeadShape() {
    const h = this.spec.head, hl = this.spec.headLength, neck = this.rad[HEAD_RINGS];
    this.hx = new Float32Array((HEAD_RINGS + 1) * (SEG + 1)); this.hy = new Float32Array(this.hx.length);
    const at = this.headPoint = (t, th) => {
      const cap = Math.sqrt(1 - Math.pow(1 - Math.min(t / h.snout, 1), 2.2)), join = smooth(0.86, 1, t);
      const w = h.width(t) * hl * cap, up = h.top(t) * hl * cap, dn = h.bottom(t) * hl * cap;
      const e = h.square(t), sn = Math.sin(th), cs = Math.cos(th);
      let x = Math.sign(sn) * Math.pow(Math.abs(sn), e) * w, y = Math.sign(cs) * Math.pow(Math.abs(cs), e) * (cs > 0 ? up : dn);
      const a = Math.abs(th), [et, ea] = h.eye;
      let bump = h.brow * gauss(t - et - 0.01, 0.085) * gauss(a - ea + 0.36, 0.15) - h.socket * gauss(t - et, 0.052) * gauss(a - ea, 0.2);
      bump += h.lip * gauss(a - h.mouth(t) + 0.12, 0.12) * smooth(0.02, 0.12, t) * smooth(h.mouthEnd + 0.05, h.mouthEnd - 0.1, t);
      bump -= h.lip * 0.8 * gauss(a - h.mouth(t), 0.035) * smooth(h.mouthEnd, h.mouthEnd - 0.06, t);
      if (h.horn) bump += h.horn * gauss(t - 0.075, 0.020) * gauss(a - 0.42, 0.17);   // small nose horns
      const q = Math.hypot(x, y) || 1; x += x / q * bump * hl; y += y / q * bump * hl;
      return [x + (Math.sin(th) * neck - x) * join, y + (Math.cos(th) * neck - y) * join];
    };
    let k = 0;
    for (let i = 0; i <= HEAD_RINGS; i++) for (let j = 0; j <= SEG; j++, k++) { const [x, y] = at(this.s[i] / hl, this.angle(i, j)); this.hx[k] = x; this.hy[k] = y; }
  }

  material() {
    const sp = this.spec, tile = scaleTile();
    const cv = document.createElement('canvas'); cv.width = 4096; cv.height = 1024; sp.paint(cv.getContext('2d'), cv.width, cv.height, this);
    const pat = new THREE.CanvasTexture(cv); pat.colorSpace = THREE.SRGBColorSpace; pat.wrapT = THREE.RepeatWrapping; pat.anisotropy = 4; pat.flipY = false;
    const hc = document.createElement('canvas'); hc.width = hc.height = 1024; sp.paintHead(hc.getContext('2d'), 1024, 1024, this);
    const hpat = new THREE.CanvasTexture(hc); hpat.colorSpace = THREE.SRGBColorSpace; hpat.wrapT = THREE.RepeatWrapping; hpat.anisotropy = 4; hpat.flipY = false;
    const m = new THREE.MeshPhysicalMaterial({ roughness: sp.roughness ?? 0.5, metalness: 0, envMapIntensity: 1, specularIntensity: sp.specular ?? 0.7 });
    const U = { uPat: { value: pat }, uHead: { value: hpat }, uHRel: { value: headRelief(sp, this.headPoint) }, uTile: { value: tile.nrm }, uInfo: { value: tile.info }, uRows: { value: sp.rows }, uRelief: { value: sp.relief ?? 0.55 }, uHeadRelief: { value: sp.headRelief ?? 1 }, uCell: { value: sp.cell ?? 0.86 }, uTip: { value: sp.tip ?? 0 }, uLen: { value: sp.length }, uHL: { value: sp.headLength } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTan, aData; attribute vec2 aMet; varying vec4 vD; varying vec3 vT, vB; varying vec2 vM; varying float vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvD = aData; vM = aMet; vW = aTan.w; vT = normalize(normalMatrix * aTan.xyz); vB = normalize(cross(normalize(normalMatrix * normal), vT));');
      s.fragmentShader = s.fragmentShader.replace('void main() {', `
        varying vec4 vD; varying vec3 vT, vB; varying vec2 vM; varying float vW;
        uniform sampler2D uPat, uHead, uHRel, uTile, uInfo; uniform float uRows, uRelief, uHeadRelief, uLen, uHL, uCell, uTip;
        vec3 gN; float gAO, gRough;
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void skin(out vec3 col){
          float th = vD.y * PI; vec2 q = vec2(vD.z, vD.y * 0.5 * uRows);
          float hw = 1.0 - smoothstep(0.80, 1.06, vD.w);
          vec2 fw = fwidth(q); float lod = 1.0 - smoothstep(0.35, 1.1, max(fw.x, fw.y));
          vec3 c = vec3(0.0); vec2 g = vec2(0.0); float ao = 1.0; gRough = 0.0;
          if (hw < 1.0) {
            vec4 tl = texture2D(uTile, q * 0.5), inf = texture2D(uInfo, q * 0.5);
            vec2 off = (inf.xy - 0.5) * 4.0, cell = floor(q + off + 0.5);
            float perU = vM.x;                       // pattern u per unit of scale phase
            vec2 at = vec2(vD.x + off.x * perU, (vD.y + off.y * 2.0 / uRows) * 0.5 + 0.5);
            vec2 here = vec2(vD.x, vD.y * 0.5 + 0.5);
            vec2 dx = dFdx(here), dy = dFdy(here);
            c = mix(textureGrad(uPat, here, dx, dy).rgb, textureGrad(uPat, mix(here, at, uCell), dx, dy).rgb, lod);
            float r = h21(cell + 0.5);
            c *= mix(1.0, 0.86 + 0.26 * r, lod);
            c *= mix(1.0, 0.80 + 0.45 * inf.z, lod);
            float belly = smoothstep(2.28, 2.42, abs(th));
            c *= 1.0 + uTip * lod * (1.0 - belly) * (smoothstep(0.25, 1.0, -off.x) - 0.35);
            g = (tl.xy - 0.5) * 6.4 * uRelief; ao = tl.z;
            float sc = fract(q.x * 0.5); g = mix(g, vec2(-0.5 * smoothstep(0.86, 1.0, sc) + 0.08, 0.0), belly); ao = mix(ao, 1.0 - 0.45 * smoothstep(0.9, 1.0, sc), belly);
            gRough = (r - 0.5) * 0.12;
          }
          if (hw > 0.0) {
            vec2 hu = vec2(clamp(vD.w, 0.0, 1.0), vD.y * 0.5 + 0.5);
            vec4 rl = texture2D(uHRel, hu); vec3 hc = texture2D(uHead, hu).rgb;
            vec2 hg = (rl.xy - 0.5) * 0.6 * 1024.0 * vec2(1.0 / max(0.2, vW), 1.0 / max(0.04, vM.y * 6.2832)) * 0.0075 * uHeadRelief;
            c = mix(c, hc, hw); g = mix(g, hg, hw); ao = mix(ao, rl.z, hw);
          }
          gAO = mix(1.0, ao, 0.9); col = c * mix(0.45, 1.0, ao);
          vec3 N0 = normalize(vNormal); gN = normalize(N0 - normalize(vT) * g.x - normalize(vB) * g.y);
        }
        void main() {`)
        .replace('#include <map_fragment>', 'vec3 skinCol; skin(skinCol); diffuseColor.rgb *= skinCol;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gRough + (1.0 - gAO) * 0.5, 0.08, 1.0);')
        .replace('#include <normal_fragment_maps>', 'normal = gN;')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO * gAO;');
    };
    return m;
  }

  buildEyes() {
    const e = this.spec.eye, r = e.r * this.spec.headLength, c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), rand = rng(7);
    x.fillStyle = '#0b0705'; x.fillRect(0, 0, 512, 512);
    const g = x.createRadialGradient(256, 256, 20, 256, 256, 190); e.iris.forEach((k, i) => g.addColorStop(i / (e.iris.length - 1), k)); x.fillStyle = g; x.beginPath(); x.arc(256, 256, 192, 0, TAU); x.fill();
    for (let i = 0; i < 1500; i++) { const a = rand() * TAU, r0 = 40 + rand() * 90, r1 = r0 + 20 + rand() * 60; x.strokeStyle = rand() < 0.5 ? `rgba(40,18,4,${0.10 + rand() * 0.25})` : `rgba(255,225,160,${0.05 + rand() * 0.2})`; x.lineWidth = 0.6 + rand() * 1.8; x.beginPath(); x.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0); x.lineTo(256 + Math.cos(a + 0.05) * Math.min(r1, 190), 256 + Math.sin(a + 0.05) * Math.min(r1, 190)); x.stroke(); }
    x.lineWidth = 16; x.strokeStyle = 'rgba(15,7,3,.75)'; x.beginPath(); x.arc(256, 256, 188, 0, TAU); x.stroke();
    x.fillStyle = '#030202'; x.beginPath(); if (e.slit) { x.moveTo(256, 92); x.quadraticCurveTo(256 + e.slit * 2, 256, 256, 420); x.quadraticCurveTo(256 - e.slit * 2, 256, 256, 92); } else if (e.key) { x.ellipse(236, 256, 96, 44, 0, 0, TAU); x.moveTo(396, 256); x.ellipse(330, 256, 70, 20, 0, 0, TAU); } else x.arc(256, 256, e.pupil || 100, 0, TAU); x.fill();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.3 });
    // a dome whose uv is a flat projection, so the iris sits square on the eye
    const geo = new THREE.SphereGeometry(r, 48, 32), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / r * 0.5, 0.5 + p.getY(i) / r * 0.5);
    this.eyes = [-1, 1].map(side => { const m = new THREE.Mesh(geo, mat); m.castShadow = false; m.receiveShadow = true; m.userData.side = side; this.group.add(m); return m; });
  }

  buildTongue() {
    const T = this.TN = 34, K = 8; this.tpos = new Float32Array(2 * (T + 1) * K * 3);
    const idx = []; for (let f = 0; f < 2; f++) for (let i = 0; i < T; i++) for (let j = 0; j < K; j++) { const o = f * (T + 1) * K, a = o + i * K + j, b = o + i * K + (j + 1) % K; idx.push(a, b, a + K, a + K, b, b + K); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.tpos, 3)); g.setIndex(idx);
    this.tongue = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: this.spec.tongue || '#1a0f10', roughness: 0.42, envMapIntensity: 0.35, side: THREE.DoubleSide })); this.tongue.castShadow = true; this.tongue.frustumCulled = false; this.group.add(this.tongue);
  }

  // `path` = centreline from tail to head as Vector3[]; the snout sits at its end
  // (or at arc length `headAt`). opts: breath 0..1, flick {out, wave}
  pose(path, opts = {}) {
    const n = path.length, L = this.spec.length, S = this.spec, cum = this.cum && this.cum.length === n ? this.cum : (this.cum = new Float32Array(n));
    for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + path[i].distanceTo(path[i - 1]);
    const head = opts.headAt ?? cum[n - 1], F = this.frames, R = this.R;
    let c = n - 2;
    for (let i = 0; i <= R; i++) {
      const at = clamp(head - this.s[i] + (opts.slide ? opts.slide(this.s[i]) : 0), 0, cum[n - 1]); while (c > 0 && cum[c] > at) c--;
      F[i].p.lerpVectors(path[c], path[c + 1], clamp((at - cum[c]) / Math.max(1e-6, cum[c + 1] - cum[c])));
    }
    if (S.skull) { // a rigid skull: straight from the snout to the jaw corner, easing into the neck behind it
      let j = 0; while (this.s[j] < S.headLength * 0.80) j++;
      const a = F[0].p.clone(), d = F[j].p.clone().sub(a).normalize();
      for (let i = 0; i < R && this.s[i] < S.headLength * 1.05; i++) { const w = smooth(1.05, 0.70, this.s[i] / S.headLength); F[i].p.lerp(d.clone().multiplyScalar(this.s[i]).add(a), w); }
    }
    for (let i = 0; i <= R; i++) F[i].t.subVectors(F[Math.max(0, i - 2)].p, F[Math.min(R, i + 2)].p).normalize(); // points to the snout
    const up = new THREE.Vector3(), prev = new THREE.Vector3(0, 1, 0);
    for (let i = R; i >= 0; i--) {   // tail to head: keep the back upward, but let it roll through steep lifts
      const f = F[i]; prev.addScaledVector(f.t, -prev.dot(f.t)).normalize();
      up.set(0, 1, 0).addScaledVector(f.t, -f.t.y); const w = up.length();
      if (w > 0.5) { up.divideScalar(w); if (up.dot(prev) > 0) prev.lerp(up, 0.25 * smooth(0.5, 0.95, w)).normalize(); }
      f.n.copy(prev).addScaledVector(f.t, -prev.dot(f.t)).normalize(); f.b.crossVectors(f.t, f.n); prev.copy(f.n);
    }
    const phi = S.gape ? (opts.gape || 0) * S.gape : 0, J = phi ? this.jaw : null; this.phi = phi;
    const P = this.pos, W = SEG + 1, br = opts.breath || 0, ground = opts.ground; let k = 0;
    for (let i = 0; i <= R; i++) {
      const f = F[i], u = this.s[i] / L, onHead = i <= HEAD_RINGS;
      const hd = S.hood, spread = hd ? (opts.hood ?? 0) * Math.pow(smooth(hd.from, hd.peak, u) * smooth(hd.to, hd.peak + (hd.to - hd.peak) * 0.25, u), 0.8) : 0;
      const tl = S.paddle ? smooth(S.paddle.from, S.paddle.from + 0.05, u) : 0;
      const swell = 1 + 0.075 * br * smooth(0.10, 0.22, u) * smooth(0.62, 0.42, u);
      for (let j = 0; j <= SEG; j++, k++) {
        let x, y, z = 0;
        if (onHead) { x = this.hx[k]; y = this.hy[k]; if (J && Math.abs(j - SEG / 2) > UP) { const a = J.s - this.s[i], w = phi * smooth(-0.34 * S.headLength, 0.02 * S.headLength, a), dy = y - J.y; z = a * Math.cos(w) + dy * Math.sin(w) - a; y = J.y + dy * Math.cos(w) - a * Math.sin(w); } } else {
          const th = (j / SEG * 2 - 1) * Math.PI, r = this.rad[i];
          const j0 = smooth(S.headLength, S.headLength * 1.7, this.s[i]); x = Math.sin(th) * r * (1 + ((S.flat || 1.06) - 1) * j0) * swell; y = Math.cos(th) * r * (1 - (Math.cos(th) > 0 ? 0.04 : 0.14) * j0) * swell;
          if (S.ridge) y += r * S.ridge * gauss(th, 0.3);
          if (spread) { const e = Math.abs(Math.sin(th)); x *= 1 + spread * (hd.width - 1); y = y * (1 - 0.45 * spread) - spread * r * hd.cup * e * e; }
          if (tl) { x *= 1 - 0.72 * tl; y *= 1 + (S.paddle.height - 1) * tl; }
        }
        let px = f.p.x + f.b.x * x + f.n.x * y + f.t.x * z, py = f.p.y + f.b.y * x + f.n.y * y + f.t.y * z, pz = f.p.z + f.b.z * x + f.n.z * y + f.t.z * z;
        if (ground) { const g = ground(px, pz) - 0.01; if (py < g + 0.05) { const d = g + 0.05 - py; py = g + 0.05 * Math.exp(-d / 0.05); px += f.b.x * Math.sign(x) * Math.min(d, 0.12) * 0.35; pz += f.b.z * Math.sign(x) * Math.min(d, 0.12) * 0.35; } }
        P[k * 3] = px; P[k * 3 + 1] = py; P[k * 3 + 2] = pz;
      }
    }
    // normals, tangents and texture metrics from the posed surface
    const N = this.nor, T = this.tan, M = this.met; k = 0;
    for (let i = 0; i <= R; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(R, i + 1), dph = Math.max(1e-5, this.phase[i1] - this.phase[i0]), perU = (this.s[i1] - this.s[i0]) / L / dph;
      for (let j = 0; j <= SEG; j++, k++) {
        let jl = j === 0 ? SEG - 1 : j - 1, jr = j === SEG ? 1 : j + 1;
        if (S.gape && this.s[i] < S.head.mouthEnd * S.headLength) { const c = j - SEG / 2; if (c === UP || c === -UP - 1) jr = j; if (c === UP + 1 || c === -UP) jl = j; } // the two lips are separate edges
        const a = (i0 * W + j) * 3, b = (i1 * W + j) * 3, l = (i * W + jl) * 3, r = (i * W + jr) * 3;
        const tx = P[b] - P[a], ty = P[b + 1] - P[a + 1], tz = P[b + 2] - P[a + 2], sx = P[r] - P[l], sy = P[r + 1] - P[l + 1], sz = P[r + 2] - P[l + 2];
        let nx = sz * ty - sy * tz, ny = sx * tz - sz * tx, nz = sy * tx - sx * ty; const q = Math.hypot(nx, ny, nz);
        if (q > 1e-10) { nx /= q; ny /= q; nz /= q; } else { nx = F[i].t.x; ny = F[i].t.y; nz = F[i].t.z; }
        const tl = Math.hypot(tx, ty, tz) || 1; N[k * 3] = nx; N[k * 3 + 1] = ny; N[k * 3 + 2] = nz;
        T[k * 4] = tx / tl; T[k * 4 + 1] = ty / tl; T[k * 4 + 2] = tz / tl; T[k * 4 + 3] = i <= HEAD_RINGS ? tl / Math.max(1e-6, (this.s[i1] - this.s[i0]) / this.spec.headLength) : 1; M[k * 2] = perU; M[k * 2 + 1] = Math.hypot(this.hx[k] || 0, this.hy[k] || 0) || this.rad[i];
      }
    }
    const f0 = F[2]; for (let j = 0; j <= SEG; j++) { N[j * 3] = f0.t.x; N[j * 3 + 1] = f0.t.y; N[j * 3 + 2] = f0.t.z; }
    for (const a of ['position', 'normal', 'aTan', 'aMet']) this.geo.attributes[a].needsUpdate = true;
    this.placeEyes(opts); this.placeTongue(opts.flick || { out: 0 }); if (this.rattle) this.placeRattle(opts.shake || 0); if (this.mouth) this.placeMouth();
  }

  // ---- the inside of the mouth: palate, floor, cheeks, short front fangs, windpipe ----
  buildMouth() {
    const S = this.spec, hl = S.headLength, end = S.head.mouthEnd, W = SEG + 1, rings = []; for (let i = 1; this.s[i] <= end * hl; i += i < 40 ? 3 : 2) rings.push(i); let last = 0; while (this.s[last + 1] <= end * hl) last++; if (rings[rings.length - 1] !== last) rings.push(last);
    this.jaw = { s: (end + 0.015) * hl, y: this.headPoint(end, S.head.mouth(end))[1] };
    const Q = 56, T = 8, n = rings.length + T, C = 10, K = 12, count = 2 * n * (Q + 1) + 2 * (C + 1) * (K + 1), idx = [], col = new Float32Array(count * 3), M = this.mouth = { rings, Q, T, n, C, K, pos: new Float32Array(count * 3) };
    const c0 = new THREE.Color(S.mouthEdge || '#5a5654'), c1 = new THREE.Color(S.mouthInside || '#1c1b20'), c2 = new THREE.Color('#030304'), c = new THREE.Color(); let k = 0;
    for (let f = 0; f < 2; f++) for (let a = 0; a < n; a++) for (let b = 0; b <= Q; b++, k++) { const q = Math.abs(b / Q * 2 - 1), rim = smooth(0.95, 1, q); c.copy(c1).lerp(c0, rim * 0.7).multiplyScalar(0.90 + 0.20 * Math.sin(b * 1.9 + a * 0.6) * Math.sin(a * 1.3)).lerp(c2, smooth(rings.length * 0.72, n - 3, a) * 0.92); col.set([c.r, c.g, c.b], k * 3); if (a < n - 1 && b < Q) { const o = k, d = k + Q + 1; idx.push(o, d, o + 1, d, d + 1, o + 1); } }
    for (let f = 0; f < 2; f++) for (let a = 0; a <= C; a++) for (let b = 0; b <= K; b++, k++) { c.copy(c1).lerp(c0, 0.25); col.set([c.r, c.g, c.b], k * 3); if (a < C && b < K) { const o = k, d = k + K + 1; idx.push(o, d, o + 1, d, d + 1, o + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(M.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    M.mesh = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.60, specularIntensity: 0.45, clearcoat: 0.22, clearcoatRoughness: 0.34, envMapIntensity: 0.28, side: THREE.DoubleSide })); M.mesh.frustumCulled = false; M.mesh.receiveShadow = true; this.group.add(M.mesh);
    const prof = []; for (let i = 0; i <= 10; i++) prof.push(new THREE.Vector2(hl * 0.0095 * Math.pow(1 - i / 10, 0.75) + 0.0003, i / 10 * hl * 0.060)); const fang = new THREE.LatheGeometry(prof, 14), sheath = new THREE.SphereGeometry(hl * 0.024, 18, 12); sheath.scale(0.80, 0.95, 1.9);
    const ivory = new THREE.MeshPhysicalMaterial({ color: '#e9e0cc', roughness: 0.25, clearcoat: 0.8, side: THREE.DoubleSide }), flesh = new THREE.MeshPhysicalMaterial({ color: S.mouthInside || '#17171d', roughness: 0.6, clearcoat: 0.2, envMapIntensity: 0.28 });
    M.fangs = [-1, 1].map(side => { const g = new THREE.Group(); g.add(new THREE.Mesh(fang, ivory), new THREE.Mesh(sheath, flesh)); g.userData.side = side; this.group.add(g); return g; });
    const tube = new THREE.CylinderGeometry(hl * 0.022, hl * 0.036, hl * 0.17, 18, 1, true); M.pipe = new THREE.Group(); const hole = new THREE.Mesh(new THREE.CircleGeometry(hl * 0.019, 18), new THREE.MeshBasicMaterial({ color: '#020203' })); hole.position.y = hl * 0.0855; hole.rotation.x = -Math.PI / 2; const rim = new THREE.Mesh(new THREE.TorusGeometry(hl * 0.0215, hl * 0.0055, 8, 20), new THREE.MeshPhysicalMaterial({ color: '#3a3338', roughness: 0.6, clearcoat: 0.2, envMapIntensity: 0.3 })); rim.position.y = hl * 0.085; rim.rotation.x = Math.PI / 2; M.pipe.add(new THREE.Mesh(tube, flesh), hole, rim); this.group.add(M.pipe);
  }

  placeMouth() {
    const M = this.mouth, S = this.spec, hl = S.headLength, W = SEG + 1, P = this.pos, O = M.pos, H = SEG / 2, phi = this.phi, { rings, Q, T, n, C, K } = M, at = (i, j, v) => v.fromArray(P, (i * W + j) * 3), A = new THREE.Vector3(), B = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(), dn = new THREE.Vector3(), fw = new THREE.Vector3(); let k = 0;
    const put = () => { O[k++] = v.x; O[k++] = v.y; O[k++] = v.z; }, last = rings[rings.length - 1], F = this.frames, fe = F[last];
    dn.copy(fe.n).multiplyScalar(-Math.cos(phi)).addScaledVector(fe.t, -Math.sin(phi)); fw.copy(fe.t).multiplyScalar(Math.cos(phi)).addScaledVector(fe.n, -Math.sin(phi)); up.copy(fe.n);
    const throat = fe.p.clone().addScaledVector(fe.t, -0.20 * hl).addScaledVector(fe.n, this.jaw.y * 0.9);
    for (let f = 0; f < 2; f++) for (let a = 0; a < n; a++) {
      const i = rings[Math.min(a, rings.length - 1)], back = a < rings.length ? 0 : (a - rings.length + 1) / T, c = f ? UP + 1 : UP, t = this.s[i] / hl; at(i, H - c, A); at(i, H + c, B);
      const room = f ? Math.abs(this.hy[i * W + SEG] - this.hy[i * W + H + c]) : Math.abs(this.hy[i * W + H] - this.hy[i * W + H + c]);
      for (let b = 0; b <= Q; b++) { const q = b / Q * 2 - 1, w = Math.abs(q), on = smooth(0.03, 0.16, t), gum = Math.exp(-Math.pow((w - 0.86) / 0.055, 2)), pleat = 0.018 * Math.sin(w * 46) * (1 - smooth(0.62, 0.75, w));
        // lip, gum ridge, then the hollow of the mouth with soft lengthwise pleats
        const cup = (1 - smooth(0.46, 0.84, w)) * (f ? 0.46 : 0.62) - 0.15 * gum + pleat - (f ? 0.10 * Math.exp(-q * q / 0.03) * smooth(0.12, 0.3, t) : 0.07 * Math.exp(-q * q / 0.010) + 0.10 * Math.exp(-Math.pow((w - 0.44) / 0.09, 2)));
        v.lerpVectors(A, B, b / Q).addScaledVector(f ? dn : up, room * cup * on); if (back) v.lerp(throat, Math.pow(back, 1.2)); put(); }
    }
    // stretched skin in the corner of the mouth
    const near = tt => { let i = 1; while (this.s[i + 1] <= tt * hl) i++; return Math.min(i, last); };
    for (let f = 0; f < 2; f++) { const sd = f ? 1 : -1; for (let a = 0; a <= C; a++) for (let b = 0; b <= K; b++) { const c = b / K, i = near(S.head.mouthEnd - 0.26 * a / C * (0.22 + 0.78 * Math.pow(Math.abs(2 * c - 1), 1.6))); at(i, H + sd * UP, A); at(i, H + sd * (UP + 1), B); v.lerpVectors(A, B, c).addScaledVector(fe.b, -sd * hl * 0.05 * Math.sin(Math.PI * c) * Math.min(1, phi)); put(); } }
    M.mesh.geometry.attributes.position.needsUpdate = true; M.mesh.geometry.computeVertexNormals();
    const open = phi > 0.06, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), m4 = new THREE.Matrix4(); M.pipe.visible = open; const fi = near(0.115), pi = near(0.30);
    for (const g of M.fangs) { g.visible = open; const sd = g.userData.side; at(fi, H - UP, A); at(fi, H + UP, B); v.lerpVectors(A, B, 0.5 + sd * 0.30).addScaledVector(fe.n, hl * 0.020); g.position.copy(v); Y.copy(fe.n).negate().addScaledVector(fe.t, -0.28).normalize(); X.copy(fe.b); Z.crossVectors(X, Y); g.quaternion.setFromRotationMatrix(m4.makeBasis(X, Y, Z)); }
    at(pi, H - UP - 1, A); at(pi, H + UP + 1, B); v.lerpVectors(A, B, 0.5).addScaledVector(dn, hl * 0.052); M.pipe.position.copy(v); Y.copy(fw); X.copy(fe.b); Z.crossVectors(X, Y); M.pipe.quaternion.setFromRotationMatrix(m4.makeBasis(X, Y, Z));
  }

  ringAt(t) { const s = t * this.spec.headLength; let i = 0; while (i < HEAD_RINGS && this.s[i] < s) i++; return this.frames[i]; }

  placeEyes(opts) {
    const e = this.spec.eye, [t, a] = this.spec.head.eye, f = this.ringAt(t), hl = this.spec.headLength, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
    for (const m of this.eyes) {
      const sd = m.userData.side, [x, y] = this.headPoint(t, a * sd);
      Z.copy(f.b).multiplyScalar(sd * 0.94).addScaledVector(f.n, 0.22).addScaledVector(f.t, e.fwd ?? 0.26).normalize();
      Y.copy(f.n).addScaledVector(Z, -f.n.dot(Z)).normalize(); X.crossVectors(Y, Z);
      M.makeBasis(X, Y, Z); m.quaternion.setFromRotationMatrix(M);
      m.position.copy(f.p).addScaledVector(f.b, x).addScaledVector(f.n, y).addScaledVector(Z, -e.sink * e.r * hl);
    }
  }

  // a stack of loose, interlocking horn segments on the tail tip
  buildRattle() {
    const n = this.spec.rattle, prof = []; for (let i = 0; i < n; i++) { const r = 0.115 * (1 - 0.35 * i / n), z = i * 0.082; prof.push(new THREE.Vector2(r * 0.72, z), new THREE.Vector2(r, z + 0.018), new THREE.Vector2(r * 0.97, z + 0.034), new THREE.Vector2(r * 0.80, z + 0.046), new THREE.Vector2(r * 0.88, z + 0.060), new THREE.Vector2(r * 0.66, z + 0.080)); } prof.push(new THREE.Vector2(0.001, n * 0.082 + 0.02));
    const g = new THREE.LatheGeometry(prof, 28); g.scale(1, 1, 0.62); this.rattle = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: '#b59a6c', roughness: 0.48, envMapIntensity: 0.7 })); this.rattle.castShadow = this.rattle.receiveShadow = true; this.rattle.frustumCulled = false; this.group.add(this.rattle);
  }

  placeRattle(shake) {
    const f = this.frames[this.R - 3], Y = f.t.clone().negate().addScaledVector(f.b, shake * 0.28).normalize(), Z = f.b.clone().addScaledVector(Y, -f.b.dot(Y)).normalize(), X = new THREE.Vector3().crossVectors(Y, Z);
    this.rattle.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Z, Y, X)); this.rattle.position.copy(f.p).addScaledVector(Y, -0.03);
  }

  placeTongue({ out = 0, wave = 0, bend = 0 }) {
    this.tongue.visible = out > 0.02; if (!this.tongue.visible) return;
    const f = this.frames[1], hl = this.spec.headLength, len = hl * 0.80 * out, T = this.TN, P = this.tpos, y0 = this.headPoint(0.03, this.spec.head.mouth(0.03))[1];
    const c = new THREE.Vector3(), prev = new THREE.Vector3(), d = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(); let k = 0;
    for (let q = 0; q < 2; q++) for (let i = 0; i <= T; i++) {
      const at = w => { const fork = smooth(0.55, 1, w) * out, lift = Math.sin(wave) * 0.42 * w * w + 0.10 * w * w * w; return c.copy(f.p).addScaledVector(f.t, -hl * 0.06 + len * w * (1 - 0.16 * Math.abs(Math.sin(wave)) * w)).addScaledVector(f.n, y0 + len * lift).addScaledVector(f.b, (q ? 1 : -1) * len * 0.20 * fork * fork + bend * len * w * w); };
      const w = i / T; prev.copy(at(Math.max(0, w - 0.02))); d.copy(at(Math.min(1, w + 0.02))).sub(prev).normalize(); at(w);
      A.crossVectors(d, f.n).normalize(); B.crossVectors(A, d); const r = hl * 0.014 * (1 - 0.86 * smooth(0.5, 1, w));
      for (let j = 0; j < 8; j++) { const t = j / 8 * TAU, ca = Math.cos(t) * r * 1.3, sb = Math.sin(t) * r * 0.75; P[k++] = c.x + A.x * ca + B.x * sb; P[k++] = c.y + A.y * ca + B.y * sb; P[k++] = c.z + A.z * ca + B.z * sb; }
    }
    this.tongue.geometry.attributes.position.needsUpdate = true; this.tongue.geometry.computeVertexNormals();
  }
}

// A smooth curve through control points, resampled evenly
export function spline(pts, step = 0.04) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); c.arcLengthDivisions = pts.length * 24;
  return c.getSpacedPoints(Math.ceil(c.getLength() / step));
}
