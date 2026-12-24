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

export function buildWorld(scene, renderer, opt) {
  const R = rng(opt.seed || 4);
  // sky dome: also the light source for reflections
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(opt.sky[0]) }, mid: { value: new THREE.Color(opt.sky[1]) }, low: { value: new THREE.Color(opt.sky[2]) }, land: { value: new THREE.Color(opt.sky[3]) }, sun: { value: new THREE.Vector3(...opt.sun).normalize() }, glow: { value: new THREE.Color(opt.sunColor) } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, land, sun, glow; void main(){ vec3 n = normalize(d); float h = n.y; float a = atan(n.x, n.z);
      vec3 c = mix(low, mid, smoothstep(0.0, 0.22, h)); c = mix(c, top, smoothstep(0.15, 0.8, h));
      float s = max(dot(n, sun), 0.0); c += glow * (pow(s, 6.0) * 0.35 + pow(s, 60.0) * 0.9 + pow(s, 900.0) * 14.0);
      float ridge = 0.035 + 0.014 * sin(a * 5.0) + 0.012 * sin(a * 13.0 + 1.0) + 0.008 * sin(a * 41.0) + 0.006 * sin(a * 97.0);
      c = mix(mix(land, low, 0.35), c, smoothstep(ridge - 0.012, ridge + 0.02, h));  gl_FragColor = vec4(c, 1.0); }` }));
  const envScene = new THREE.Scene(); envScene.add(sky.clone()); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(envScene, 0.02).texture; scene.environmentIntensity = opt.env ?? 0.8; scene.add(sky);
  scene.fog = new THREE.Fog(new THREE.Color(opt.sky[2]).lerp(new THREE.Color(opt.sky[3]), 0.35), 14, 60);

  const sun = new THREE.DirectionalLight(opt.sunColor, opt.sunPower); sun.position.set(...opt.sun).normalize().multiplyScalar(20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const q = opt.shadow || 4.2; Object.assign(sun.shadow.camera, { left: -q, right: q, top: q, bottom: -q, near: 5, far: 36 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 2.2; scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(opt.sky[1], opt.bounce, opt.fill ?? 0.5));

  const g = new THREE.PlaneGeometry(70, 70, 300, 300); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
  // pack vertices near the middle, where the camera is
  for (let i = 0; i < p.count; i++) { let x = p.getX(i) / 35, z = p.getZ(i) / 35; x = Math.sign(x) * Math.pow(Math.abs(x), 1.9) * 35; z = Math.sign(z) * Math.pow(Math.abs(z), 1.9) * 35; p.setXYZ(i, x, groundHeight(x, z) + (noise(x * 5, z * 5) - 0.5) * 0.035, z); g.attributes.uv.setXY(i, x / 70 + 0.5, z / 70 + 0.5); }
  const mc = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), v = 0.62 + 0.75 * fbm(x * 0.9 + 20, z * 0.9 + 20, 4) + 0.35 * (fbm(x * 0.2 + 3, z * 0.2, 2) - 0.4); mc.set([v * 1.03, v, v * 0.95], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(mc, 3));
  g.computeVertexNormals(); const [col, bmp] = soilTextures(opt.soil, opt.sun);
  // contact shadow: the snake's outline, drawn from above and blurred each frame
  const cc = document.createElement('canvas'); cc.width = cc.height = 512; const cx = cc.getContext('2d'), contact = new THREE.CanvasTexture(cc), area = 14; contact.flipY = false;
  const gm = new THREE.MeshLambertMaterial({ map: col, vertexColors: true });
  gm.onBeforeCompile = s => { s.uniforms.uC = { value: contact }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW0;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW0 = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uC; varying vec3 vW0;').replace('#include <aomap_fragment>', `vec2 cu = vW0.xz / ${area.toFixed(1)} + 0.5; float ca = 1.0 - 0.88 * texture2D(uC, cu).r * step(abs(cu.x - 0.5), 0.499) * step(abs(cu.y - 0.5), 0.499); reflectedLight.indirectDiffuse *= ca; reflectedLight.indirectSpecular *= ca; reflectedLight.directDiffuse *= mix(1.0, ca, 0.45);`); };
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
  return { sun, sky, contact(snake) {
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
    const v = 'varying vec2 uv_; void main(){ uv_ = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', U = { tC: { value: this.rt.texture }, tD: { value: this.rt.depthTexture }, tB: { value: this.half.texture }, near: { value: 0.1 }, far: { value: 100 }, focus: { value: 5 }, ap: { value: 0.03 }, px: { value: new THREE.Vector2(1 / w, 1 / h) }, time: { value: 0 }, expo: { value: 1 }, fade: { value: 1 }, shade: { value: 0 } }; this.u = U;
    const lib = `varying vec2 uv_; uniform sampler2D tC, tD, tB; uniform float near, far, focus, ap, time, expo, fade, shade; uniform vec2 px;
      float dist(vec2 u){ float z = texture2D(tD, u).x; return near * far / (far - z * (far - near)); }
      float coc(float d){ return clamp(ap * (d - focus) / d, -1.0, 1.0) * 26.0; }`;
    this.blur = new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, depthTest: false, depthWrite: false, fragmentShader: lib + `
      void main(){ float c0 = coc(dist(uv_)); vec3 s = min(texture2D(tC, uv_).rgb, vec3(12.0)); float w = 1.0, best = abs(c0), rot = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
        for (int i = 1; i < 44; i++) { float f = float(i), r = sqrt(f / 44.0) * 26.0, a = f * 2.39996 + rot; vec2 u = uv_ + vec2(cos(a), sin(a)) * r * px; float c = coc(dist(u)); float reach = c > c0 ? min(abs(c), abs(c0) + 1.5) : abs(c); float k = smoothstep(r - 2.0, r + 1.0, reach); s += min(texture2D(tC, u).rgb, vec3(12.0)) * k; w += k; if (c < c0) best = max(best, k * abs(c)); }
        gl_FragColor = vec4(s / w, best); }` });
    this.out = new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, depthTest: false, depthWrite: false, fragmentShader: lib + `
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      float n(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
      void main(){ vec4 b = vec4(0.0); float spread = 1.6 + 0.17 * texture2D(tB, uv_).a; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) b += texture2D(tB, uv_ + vec2(float(i), float(j)) * px * spread) * (i == 0 ? 2.0 : 1.0) * (j == 0 ? 2.0 : 1.0); b /= 16.0; vec3 c = mix(texture2D(tC, uv_).rgb, b.rgb, smoothstep(0.8, 2.6, b.a)) * expo;
        vec2 q = uv_ - 0.5; c *= 1.0 - 0.55 * smoothstep(0.25, 0.85, length(q * vec2(1.0, 0.8)));
        c *= 1.0 - shade * smoothstep(0.62, 0.0, uv_.x) * 0.72;
        c = aces(c * 0.86); c = pow(c, vec3(1.0 / 2.2)); float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, 1.08);
        c += (n(gl_FragCoord.xy) - 0.5) * 0.022; gl_FragColor = vec4(c * fade, 1.0); }` });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.out); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
  }
  render(scene, cam, { focus, aperture, time = 0, exposure = 1, fade = 1, shade = 0 }) {
    const u = this.u; u.near.value = cam.near; u.far.value = cam.far; u.focus.value = focus; u.ap.value = aperture; u.time.value = (time * 7.13) % 5; u.expo.value = exposure; u.fade.value = fade; u.shade.value = shade;
    const r = this.r; r.setRenderTarget(this.rt); r.render(scene, cam); this.quad.material = this.blur; r.setRenderTarget(this.half); r.render(this.qs, this.qc); this.quad.material = this.out; r.setRenderTarget(null); r.render(this.qs, this.qc);
  }
}
