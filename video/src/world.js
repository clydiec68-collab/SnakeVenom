// Habitat: ground, stones, grass, sky light, and the camera's depth-of-field pass.
import * as THREE from 'three';
import { rng, smooth } from './snake.js';

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const fbm = (x, y, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 7; y = y * 2.03 + 3; a *= 0.5; } return s; };

export const groundHeight = (x, z) => { const d = Math.hypot(x, z); return (fbm(x * 0.35 + 9, z * 0.35, 3) - 0.45) * 0.30 + smooth(6, 26, d) * (fbm(x * 0.12, z * 0.12 + 5, 3)) * 1.6; };

function soilTextures(cols, sun) {
  const N = 1024, a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = a.height = b.width = b.height = N;
  const A = a.getContext('2d'), B = b.getContext('2d'), ia = A.createImageData(N, N), ib = B.createImageData(N, N), H = new Float32Array(N * N), R = rng(21);
  const wrap = (x, y, f, o) => { const u = x / N, v = y / N, p = (i, j) => fbm((u + i) * f, (v + j) * f, o), s = smooth(0.85, 1, u), t = smooth(0.85, 1, v); return (p(0, 0) * (1 - s) + p(-1, 0) * s) * (1 - t) + (p(0, -1) * (1 - s) + p(-1, -1) * s) * t; };
  const grit = new Float32Array(N * N);
  for (let k = 0; k < 15000; k++) { const x = R() * N, y = R() * N, r = 1.2 + Math.pow(R(), 5) * 9, h = 0.3 + R() * 0.7; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = (i * i + j * j) / (r * r); if (d < 1) { const q = (((Math.floor(y + j) + N) % N) * N) + ((Math.floor(x + i) + N) % N); grit[q] = Math.max(grit[q], Math.sqrt(1 - d) * h * Math.min(1, r / 5 + 0.25)); } } }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x, n = wrap(x, y, 9, 5), m = wrap(x + 300, y, 40, 3), h = n * 0.55 + m * 0.25 + grit[k] * 0.55, c = Math.min(1, Math.max(0, n * 1.25 - 0.1 + (m - 0.45) * 0.7)), g = grit[k]; H[k] = h;
    for (let q = 0; q < 3; q++) ia.data[k * 4 + q] = (cols[0][q] * (1 - c) + cols[1][q] * c) * (0.72 + 0.4 * h) * (1 - g * 0.35) + cols[2][q] * g * 0.38;
    ia.data[k * 4 + 3] = ib.data[k * 4 + 3] = 255; ib.data[k * 4] = ib.data[k * 4 + 1] = ib.data[k * 4 + 2] = Math.min(255, h * 200);
  }
  // the sun never moves within a scene, so the fine relief is lit once, here
  const sl = Math.hypot(sun[0], sun[2]), sx = sun[0] / sl, sz = sun[2] / sl, hh = (x, y) => H[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4, d = (hh(x + 1, y) - hh(x - 1, y)) * sx + (hh(x, y + 1) - hh(x, y - 1)) * sz, f = Math.min(1.75, Math.max(0.42, 1 - d * 2.3)); for (let q = 0; q < 3; q++) ia.data[k + q] = Math.min(255, ia.data[k + q] * f); }
  A.putImageData(ia, 0, 0); B.putImageData(ib, 0, 0);
  return [a, b].map((c, i) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(24, 24); t.anisotropy = 4; if (!i) t.colorSpace = THREE.SRGBColorSpace; return t; });
}

// moving light through surface waves
const CAUSTIC = `float caustic(vec2 p, float t){ p *= 1.5; vec2 w = p + 0.35 * vec2(sin(p.y * 1.7 + t), cos(p.x * 1.9 - t * 0.8)); float a = abs(sin(w.x * 2.1 + sin(w.y * 1.3 + t * 0.5) * 1.4)), b = abs(sin(w.y * 2.3 + sin(w.x * 1.5 - t * 0.6) * 1.4)); return 0.62 + 1.7 * pow(1.0 - min(a, b), 7.0); }`;

export function buildWorld(scene, renderer, opt) {
  const R = rng(opt.seed || 4);
  // sky dome: also the light source for reflections
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(opt.sky[0]) }, mid: { value: new THREE.Color(opt.sky[1]) }, low: { value: new THREE.Color(opt.sky[2]) }, land: { value: new THREE.Color(opt.sky[3]) }, sun: { value: new THREE.Vector3(...opt.sun).normalize() }, glow: { value: new THREE.Color(opt.sunColor) } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, land, sun, glow; void main(){ vec3 n = normalize(d); float h = n.y; float a = atan(n.x, n.z);
      vec3 c = mix(low, mid, smoothstep(0.0, 0.22, h)); c = mix(c, top, smoothstep(0.15, 0.8, h));
      float s = max(dot(n, sun), 0.0); c += glow * (pow(s, 6.0) * 0.35 + pow(s, 60.0) * 0.9 + pow(s, 900.0) * 14.0);
      float ridge = 0.030 + 0.012 * sin(a * 5.0) + 0.009 * sin(a * 12.3 + 1.0) + 0.004 * sin(a * 31.7 + 2.0 * sin(a * 7.0)) + 0.003 * sin(a * 83.0 + 3.0 * sin(a * 11.0));
      c = mix(mix(land, low, 0.35), c, smoothstep(ridge - 0.012, ridge + 0.02, h));  gl_FragColor = vec4(c, 1.0); }` }));
  const envScene = new THREE.Scene(); envScene.add(sky.clone()); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(envScene, 0.02).texture; scene.environmentIntensity = opt.env ?? 0.8; sky.renderOrder = 9; sky.material.transparent = false; scene.add(sky);
  scene.fog = new THREE.Fog(opt.water ? opt.water : new THREE.Color(opt.sky[2]).lerp(new THREE.Color(opt.sky[3]), 0.35), ...(opt.fog || [14, 60]));

  const sun = new THREE.DirectionalLight(opt.sunColor, opt.sunPower); sun.position.set(...opt.sun).normalize().multiplyScalar(20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const q = opt.shadow || 4.2; Object.assign(sun.shadow.camera, { left: -q, right: q, top: q, bottom: -q, near: 5, far: 36 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 2.2; scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(opt.sky[1], opt.bounce, opt.fill ?? 0.5));

  const g = new THREE.PlaneGeometry(70, 70, 300, 300); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
  // pack vertices near the middle, where the camera is
  for (let i = 0; i < p.count; i++) { let x = p.getX(i) / 35, z = p.getZ(i) / 35; x = Math.sign(x) * Math.pow(Math.abs(x), 1.9) * 35; z = Math.sign(z) * Math.pow(Math.abs(z), 1.9) * 35; p.setXYZ(i, x, groundHeight(x, z) + (noise(x * 5, z * 5) - 0.5) * 0.035, z); g.attributes.uv.setXY(i, x / 70 + 0.5, z / 70 + 0.5); }
  const mc = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), v = 0.62 + 0.75 * fbm(x * 0.9 + 20, z * 0.9 + 20, 4) + 0.35 * (fbm(x * 0.2 + 3, z * 0.2, 2) - 0.4); mc.set([v * 1.03, v, v * 0.95], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(mc, 3));
  g.computeVertexNormals(); const [col, bmp] = soilTextures(opt.soil, opt.sun);
  // contact shadow: the snake's outline, drawn from above and blurred each frame
  const cc = document.createElement('canvas'); cc.width = cc.height = 512; const cx = cc.getContext('2d'), contact = new THREE.CanvasTexture(cc), area = opt.area || 14, tick = { value: 0 }; contact.flipY = false;
  const gm = new THREE.MeshLambertMaterial({ map: col, vertexColors: true });
  gm.onBeforeCompile = s => { s.uniforms.uC = { value: contact }; s.uniforms.uT = tick; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW0;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW0 = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uC; uniform float uT; varying vec3 vW0; ${CAUSTIC}`).replace('#include <aomap_fragment>', `vec2 cu = vW0.xz / ${area.toFixed(1)} + 0.5; float ca = 1.0 - 0.88 * texture2D(uC, cu).r * step(abs(cu.x - 0.5), 0.499) * step(abs(cu.y - 0.5), 0.499); reflectedLight.indirectDiffuse *= ca; reflectedLight.indirectSpecular *= ca; reflectedLight.directDiffuse *= mix(1.0, ca, 0.45) ${opt.water ? '* caustic(vW0.xz, uT)' : ''};`); };
  const ground = new THREE.Mesh(g, gm); ground.receiveShadow = true; scene.add(ground);

  // stones
  const stoneMat = new THREE.MeshLambertMaterial();
  stoneMat.onBeforeCompile = s => { s.uniforms.uS = { value: col }; s.uniforms.uSB = { value: bmp }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sc = length(instanceMatrix[0].xyz); vO = position * sc + instanceMatrix[3].xyz; vON = normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uS, uSB; varying vec3 vO, vON; float tri(sampler2D t, float k){ vec3 w = pow(abs(normalize(vON)), vec3(4.0)); w /= w.x + w.y + w.z; return texture2D(t, vO.yz * k).g * w.x + texture2D(t, vO.xz * k).g * w.y + texture2D(t, vO.xy * k).g * w.z; }`).replace('#include <color_fragment>', '#include <color_fragment>\n float sg = tri(uSB, 0.55), sf = tri(uSB, 1.9); diffuseColor.rgb *= 0.35 + 0.75 * sg + 0.45 * sf;').replace('#include <normal_fragment_maps>', 'float hh = sg * 0.028 + sf * 0.006; vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float dt = dot(dpx, r1); vec3 sgv = sign(dt) * (dFdx(hh) * r1 + dFdy(hh) * r2); normal = normalize(abs(dt) * normal - 0.7 * sgv);'); };
  const keep = opt.keepClear || (() => false), dummy = new THREE.Object3D(), tint = new THREE.Color();
  for (let v = 0; v < 6; v++) {
    const ig = new THREE.IcosahedronGeometry(1, v < 2 ? 5 : 1), ip = ig.attributes.position, d = new THREE.Vector3(), cuts = Array.from({ length: 11 }, () => [new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), 0.62 + R() * 0.3]);
    for (let i = 0; i < ip.count; i++) { d.fromBufferAttribute(ip, i).normalize(); let r = 1; for (const [n, c] of cuts) { const k = d.dot(n); if (k > c) r = Math.min(r, c / k); } r *= 0.94 + 0.10 * fbm(d.x * 3 + 5 + v, d.y * 3 + d.z * 2.3 + 5, 4) + 0.03 * noise(d.x * 14 + 40, d.z * 14 + d.y * 9 + 40); ip.setXYZ(i, d.x * r, d.y * r * 0.72, d.z * r * 0.85); }
    ig.deleteAttribute('normal'); ig.deleteAttribute('uv'); const merged = weld(ig); merged.computeVertexNormals();
    const n = opt.stones[v < 2 ? 0 : 1], m = new THREE.InstancedMesh(merged, stoneMat, n); let c = 0;
    for (let k = 0; k < n * 4 && c < n; k++) {
      const a = R() * 6.283, rr = Math.pow(R(), 0.72) * 15, x = Math.cos(a) * rr, z = Math.sin(a) * rr, s = v < 2 ? 0.12 + Math.pow(R(), 3) * 0.34 : 0.025 + Math.pow(R(), 2.5) * 0.095; if (keep(x, z, s)) continue;
      dummy.position.set(x, groundHeight(x, z) + s * 0.16, z); dummy.rotation.set(R() * 0.6, R() * 6.28, R() * 0.6); dummy.scale.set(s, s * (0.6 + R() * 0.5), s * (0.7 + R() * 0.6)); dummy.updateMatrix(); m.setMatrixAt(c, dummy.matrix);
      tint.set(opt.stoneCols[Math.floor(R() * opt.stoneCols.length)]).multiplyScalar(0.65 + R() * 0.55); m.setColorAt(c++, tint);
    }
    m.count = c; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  }
  // dry grass: bent, tapering blades in tufts
  if (opt.grass) {
    const bl = new THREE.PlaneGeometry(1, 1, 2, 7), bp = bl.attributes.position; for (let i = 0; i < bp.count; i++) { const y = bp.getY(i) + 0.5, x = bp.getX(i) * (1 - y * y) * 0.0095; bp.setXYZ(i, x, y * (1 - 0.18 * y), 0.42 * y * y + Math.abs(x) * 0.4); } bl.computeVertexNormals();
    const m = new THREE.InstancedMesh(bl, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), opt.grass); let c = 0;
    while (c < opt.grass) { const a = R() * 6.283, rr = 2 + Math.pow(R(), 0.8) * 17, tx = Math.cos(a) * rr, tz = Math.sin(a) * rr, n = 6 + Math.floor(R() * 26), big = 0.35 + R() * 1.0 + (rr > 7 ? 0.6 : 0); if (keep(tx, tz, 0.35) || (opt.noGrass && opt.noGrass(tx, tz))) continue;
      for (let k = 0; k < n && c < opt.grass; k++) { const x = tx + (R() - 0.5) * 0.25, z = tz + (R() - 0.5) * 0.25; dummy.position.set(x, groundHeight(x, z) - 0.02, z); dummy.rotation.set((R() - 0.3) * 0.5, R() * 6.28, (R() - 0.5) * 0.4); const h = big * (0.5 + R() * 0.7); dummy.scale.set(0.8 + R() * 0.9, h, h * (0.6 + R())); dummy.updateMatrix(); m.setMatrixAt(c, dummy.matrix); tint.set(opt.grassCols[Math.floor(R() * opt.grassCols.length)]).multiplyScalar(0.7 + R() * 0.5); m.setColorAt(c++, tint); } }
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  }
  const leafShape = (w, bend, n = 10) => { const l = new THREE.PlaneGeometry(1, 1, 4, n), lp = l.attributes.position; for (let i = 0; i < lp.count; i++) { const v = lp.getY(i) + 0.5, u = lp.getX(i) * 2, k = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.8)), 0.8); lp.setXYZ(i, u * k * w * 0.5, bend * (v * (1 - v) * 4) * 0.25 + Math.abs(u) * k * w * 0.16, v - (bend > 1 ? 0.25 * v * v : 0)); } l.computeVertexNormals(); return l; };
  const veined = (green) => { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#c9c9c9'; x.fillRect(0, 0, 128, 256); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '40,30,20' : '255,255,255'},${R() * 0.12})`; x.beginPath(); x.arc(R() * 128, R() * 256, 1 + R() * (green ? 2 : 6), 0, 7); x.fill(); } x.strokeStyle = green ? 'rgba(255,255,235,.75)' : 'rgba(50,30,15,.6)'; x.lineWidth = 3; x.beginPath(); x.moveTo(64, 0); x.lineTo(64, 256); x.stroke(); x.lineWidth = 1.3; for (let i = 0; i < 11; i++) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(64, i * 24); x.quadraticCurveTo(64 + s * 30, i * 24 - 12, 64 + s * 62, i * 24 - 40); x.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  if (opt.leaves) {
    const m = new THREE.InstancedMesh(leafShape(0.5, 0.7), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: veined(false) }), opt.leaves); let c = 0;
    for (let k = 0; k < opt.leaves * 3 && c < opt.leaves; k++) { const a = R() * 6.283, rr = Math.pow(R(), 0.62) * 14, x = Math.cos(a) * rr, z = Math.sin(a) * rr, s = (opt.leafSize || 0.7) * (0.4 + R() * 0.8); if (keep(x, z, 0.09) || keep(x, z, s * 0.4 + 0.08)) continue; dummy.position.set(x, groundHeight(x, z) + 0.012 + R() * 0.05, z); dummy.rotation.set((R() - 0.5) * 0.5, R() * 6.28, (R() - 0.5) * 0.5); dummy.scale.set(s, s, s); dummy.updateMatrix(); m.setMatrixAt(c, dummy.matrix); tint.set(opt.leafCols[Math.floor(R() * opt.leafCols.length)]).multiplyScalar(0.55 + R() * 0.7); m.setColorAt(c++, tint); }
    m.count = c; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  }
  if (opt.plants) {
    const m = new THREE.InstancedMesh(leafShape(0.42, 1.6), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: veined(true) }), opt.plants * 9); let c = 0;
    for (let k = 0; k < opt.plants * 6 && c < opt.plants * 9 - 9; k++) { const a = R() * 6.283, rr = 2.4 + Math.pow(R(), 0.7) * 13, x = Math.cos(a) * rr, z = Math.sin(a) * rr, s = 0.5 + R() * 1.1; if (keep(x, z, s * 0.8 + 0.2) || (opt.noGrass && opt.noGrass(x, z))) continue; const n = 5 + Math.floor(R() * 4); for (let i = 0; i < n; i++) { dummy.position.set(x, groundHeight(x, z), z); dummy.rotation.set(0, 0, 0); dummy.rotation.order = 'YXZ'; dummy.rotation.y = i / n * 6.283 + R() * 0.6; dummy.rotation.x = -(0.35 + R() * 0.75); const q = s * (0.6 + R() * 0.5); dummy.scale.set(q, q, q); dummy.updateMatrix(); m.setMatrixAt(c, dummy.matrix); tint.set(opt.plantCols[Math.floor(R() * opt.plantCols.length)]).multiplyScalar(0.6 + R() * 0.6); m.setColorAt(c++, tint); } dummy.rotation.order = 'XYZ'; }
    m.count = c; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  }
  if (opt.trunks) { const tg = new THREE.CylinderGeometry(0.8, 1.15, 44, 14, 10), tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) { const y = tp.getY(i), a = Math.atan2(tp.getZ(i), tp.getX(i)), k = 1 + 0.10 * Math.sin(a * 5 + y * 0.3) + 0.5 * Math.exp(-(y + 22) * 0.9) * (0.6 + 0.4 * Math.sin(a * 4)); tp.setX(i, tp.getX(i) * k); tp.setZ(i, tp.getZ(i) * k); } tg.computeVertexNormals();
    const m = new THREE.InstancedMesh(tg, new THREE.MeshLambertMaterial({ map: col }), opt.trunks); for (let k = 0; k < opt.trunks; k++) { const a = opt.trunkArc[0] + R() * (opt.trunkArc[1] - opt.trunkArc[0]), rr = 8 + R() * 24, s = 0.35 + R() * 0.75; dummy.position.set(Math.cos(a) * rr, 21, Math.sin(a) * rr); dummy.rotation.set((R() - 0.5) * 0.08, R() * 6, (R() - 0.5) * 0.08); dummy.scale.set(s, 1, s); dummy.updateMatrix(); m.setMatrixAt(k, dummy.matrix); m.setColorAt(k, tint.set('#7a7058').multiplyScalar(0.5 + R() * 0.6)); } m.frustumCulled = false; scene.add(m); }
  return { sun, sky, tick, contact(snake) {
    cx.filter = 'none'; cx.fillStyle = '#000'; cx.fillRect(0, 0, 512, 512); cx.filter = 'blur(5px)'; cx.lineCap = 'round';
    const F = snake.frames, k = 512 / area;
    for (let i = 4; i < F.length - 6; i += 6) { const a = F[i].p, b = F[i + 6].p, r = snake.rad[i], gap = a.y - r - groundHeight(a.x, a.z), v = Math.round(255 * Math.max(0, 1 - gap * 1.6)); if (!v) continue; cx.strokeStyle = `rgb(${v},${v},${v})`; cx.globalCompositeOperation = 'lighten'; cx.lineWidth = r * 2.25 * k; cx.beginPath(); cx.moveTo((a.x / area + 0.5) * 512, (a.z / area + 0.5) * 512); cx.lineTo((b.x / area + 0.5) * 512, (b.z / area + 0.5) * 512); cx.stroke(); }
    cx.globalCompositeOperation = 'source-over'; contact.needsUpdate = true;
  } };
}

function weld(g) { const p = g.attributes.position, map = new Map(), pos = [], idx = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e4)).join(); if (!map.has(k)) { map.set(k, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(map.get(k)); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); return o; }

export class Lens {
  constructor(renderer, w, h, samples = 4) {
    this.r = renderer; this.w = w; this.h = h;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    this.half = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: THREE.HalfFloatType });
    const v = 'varying vec2 uv_; void main(){ uv_ = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', U = { tC: { value: this.rt.texture }, tD: { value: this.rt.depthTexture }, tB: { value: this.half.texture }, near: { value: 0.1 }, far: { value: 100 }, focus: { value: 5 }, ap: { value: 0.03 }, px: { value: new THREE.Vector2(1 / w, 1 / h) }, time: { value: 0 }, expo: { value: 1 }, fade: { value: 1 }, shade: { value: 0 }, sat: { value: 1.08 } }; this.u = U;
    const lib = `varying vec2 uv_; uniform sampler2D tC, tD, tB; uniform float near, far, focus, ap, time, expo, fade, shade, sat; uniform vec2 px;
      float dist(vec2 u){ float z = texture2D(tD, u).x; return near * far / (far - z * (far - near)); }
      float coc(float d){ return clamp(ap * (d - focus) / d, -1.0, 1.0) * 26.0; }
      bool ok(vec3 c){ return c.r >= 0.0 && c.r < 1e4 && c.g >= 0.0 && c.g < 1e4 && c.b >= 0.0 && c.b < 1e4; } // a broken pixel must not spread
      float b2(vec2 p){ return p.x < 0.5 ? (p.y < 0.5 ? 0.0 : 3.0) : (p.y < 0.5 ? 2.0 : 1.0); }
      float bayer(vec2 p){ return (4.0 * b2(mod(p, 2.0)) + b2(floor(p / 2.0))) / 16.0; }`;
    this.blur = new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, depthTest: false, depthWrite: false, fragmentShader: lib + `
      void main(){ float c0 = coc(dist(uv_)); vec3 s = texture2D(tC, uv_).rgb; float w = 1.0; if (ok(s)) s = min(s, vec3(12.0)); else { s = vec3(0.0); w = 1e-4; } float best = abs(c0), rot = bayer(mod(floor(gl_FragCoord.xy), 4.0)) * 6.2832;
        for (int i = 1; i < 32; i++) { float f = float(i), r = sqrt(f / 32.0) * 26.0, a = f * 2.39996 + rot; vec2 u = uv_ + vec2(cos(a), sin(a)) * r * px; float c = coc(dist(u)); float reach = c > c0 ? min(abs(c), abs(c0) + 1.5) : abs(c); float k = smoothstep(r - 2.0, r + 1.0, reach); vec3 q = texture2D(tC, u).rgb; if (!ok(q)) k = 0.0; else s += min(q, vec3(12.0)) * k; w += k; if (c < c0) best = max(best, k * abs(c)); }
        gl_FragColor = vec4(s / w, best); }` });
    this.out = new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, depthTest: false, depthWrite: false, fragmentShader: lib + `
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      float n(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
      void main(){ vec4 b = vec4(0.0); for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) b += texture2D(tB, uv_ + (vec2(float(i), float(j)) - 1.5) * 2.0 * px); b /= 16.0; vec3 raw = texture2D(tC, uv_).rgb; vec3 c = (ok(raw) ? mix(raw, b.rgb, smoothstep(0.8, 2.6, b.a)) : b.rgb) * expo;
        vec2 q = uv_ - 0.5; c *= 1.0 - 0.55 * smoothstep(0.25, 0.85, length(q * vec2(1.0, 0.8)));
        c *= 1.0 - shade * smoothstep(0.62, 0.0, uv_.x) * 0.72;
        c = aces(c * 0.86); c = pow(c, vec3(1.0 / 2.2)); float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, sat);
        c += (n(gl_FragCoord.xy) - 0.5) * 0.022; gl_FragColor = vec4(c * fade, 1.0); }` });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.out); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
  }
  render(scene, cam, { focus, aperture, time = 0, exposure = 1, fade = 1, shade = 0, sat = 1.08 }) {
    const u = this.u; u.near.value = cam.near; u.far.value = cam.far; u.focus.value = focus; u.ap.value = aperture; u.time.value = (time * 7.13) % 5; u.expo.value = exposure; u.fade.value = fade; u.shade.value = shade; u.sat.value = sat;
    const r = this.r; r.setRenderTarget(this.rt); r.render(scene, cam); this.quad.material = this.blur; r.setRenderTarget(this.half); r.render(this.qs, this.qc); this.quad.material = this.out; r.setRenderTarget(null); r.render(this.qs, this.qc);
  }
}
