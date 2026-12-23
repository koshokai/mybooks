// 天球：真实恒星（HYG 星表 8920 颗）、88 星座连线、盖亚数据的银河；星系尺度下换成遥远星系的背景
import * as THREE from 'three';
import { skyStarMaterial, shared } from './shaders.js';
import { loadImage, imageTexture } from './textures.js';

const url = (f) => new URL('../assets/' + f, import.meta.url).href;
export async function loadRealSky(small) {
  const get = (u, f) => fetch(url(u)).then((r) => (r.ok ? r[f]() : null)).catch(() => null);
  const [stars, cons, milky] = await Promise.all([get('stars.bin', 'arrayBuffer'), get('constellations.json', 'json'), loadImage('milky', small)]);
  return { stars, cons, milky };
}
export function bvColor(bv) {
  const T = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)), t = Math.min(40000, Math.max(1500, T)) / 100, cl = (x) => Math.min(1, Math.max(0, x / 255));
  return [cl(t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332)), cl(t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755)), cl(t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04)];
}
export function pointCloud(n, fill, material) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), ph = new Float32Array(n), o = { p: [0, 0, 0], c: [1, 1, 1], s: 1, ph: 0 };
  for (let i = 0; i < n; i++) { fill(o, i); pos.set(o.p, i * 3); col.set(o.c, i * 3); size[i] = o.s; ph[i] = o.ph; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  const p = new THREE.Points(g, material); p.frustumCulled = false; return p;
}
// 场景坐标 → 银道坐标
function toGalactic() {
  const e = 23.4392911 * Math.PI / 180, c = Math.cos(e), s = Math.sin(e);
  const q = new THREE.Matrix3().set(1, 0, 0, 0, -s, -c, 0, c, -s), g = new THREE.Matrix3().set(-0.0548755604, -0.8734370902, -0.4838350155, 0.4941094279, -0.44482963, 0.7469822445, -0.867666149, -0.1980763734, 0.4559837762);
  return g.multiply(q);
}
const back = (o, k) => { o.renderOrder = k; o.frustumCulled = false; if (o.material) { o.material.transparent = false; o.material.depthTest = false; o.material.depthWrite = false; } return o; }; // 天空放进不透明队列最先画，行星才不会被星星盖住

const R = 100;
export function buildSky(real) {
  const sky = new THREE.Group(), near = new THREE.Group(), far = new THREE.Group(); sky.add(near, far);
  let milky = null, starM = null;
  if (real.milky) {
    const t = imageTexture(real.milky); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    milky = back(new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, blending: THREE.NoBlending, uniforms: { uT: { value: t }, uM: { value: toGalactic() }, uK: { value: 1 }, uDim: shared.dim },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D uT; uniform mat3 uM; uniform float uK, uDim; varying vec3 vD; void main(){ vec3 g = uM * normalize(vD); vec2 uv = vec2(.5 - atan(g.y, g.x) / 6.2831853, .5 + asin(clamp(g.z, -1., 1.)) / 3.14159265);
        vec3 c = textureLod(uT, uv, 0.).rgb; float l = dot(c, vec3(.3,.5,.2)); c = mix(vec3(l), c, .66); c = pow(max(c, 0.), vec3(1.18)) * vec3(.80,.86,1.06) / (1. + l * .9); gl_FragColor = vec4(c * uK * uDim * .42 + vec3(.0008,.0012,.0030), 1.); }`,
    })), -20); near.add(milky);
  }
  if (real.stars && real.stars.byteLength > 100) {
    const dv = new DataView(real.stars), n = dv.getUint32(0, true); starM = skyStarMaterial();
    near.add(back(pointCloud(n, (o, i) => {
      const k = 4 + i * 8, d = R * 0.98 / 32767, mag = dv.getUint8(k + 6) / 255 * 8.2 - 1.6, bv = dv.getUint8(k + 7) / 255 * 2.4 - 0.4, x = Math.min(1, Math.max(0, (6.6 - mag) / 8)), c0 = bvColor(bv), g = (c0[0] + c0[1] + c0[2]) / 3, b = 0.42 + 2.7 * Math.pow(x, 1.6);
      o.p = [dv.getInt16(k, true) * d, dv.getInt16(k + 2, true) * d, dv.getInt16(k + 4, true) * d]; o.c = c0.map((v) => Math.max(0, g + (v - g) * 1.5) * b); o.s = 2.1 + 10.5 * Math.pow(x, 1.9); o.ph = (i * 0.618) % 1;
    }, starM), -19));
  }
  // 更暗的背景星
  const faintM = skyStarMaterial(); faintM.uniforms.uTw.value = 0;
  near.add(back(pointCloud(5200, (o) => { const u = Math.random() * 2 - 1, th = Math.random() * 6.2832, r = Math.sqrt(1 - u * u), b = 0.10 + Math.random() * 0.2, w = Math.random(); o.p = [r * Math.cos(th) * R, u * R, r * Math.sin(th) * R]; o.c = [b * (0.85 + w * 0.25), b * 0.95, b * (1.15 - w * 0.3)]; o.s = 1.5 + Math.random() * 1.1; o.ph = Math.random(); }, faintM), -19));

  // 星系尺度的背景：每个点都是一座星系
  const farM = skyStarMaterial(); farM.uniforms.uTw.value = 0;
  far.add(back(pointCloud(4200, (o) => {
    const u = Math.random() * 2 - 1, th = Math.random() * 6.2832, r = Math.sqrt(1 - u * u), b = 0.12 + Math.pow(Math.random(), 4) * 0.9, w = Math.random();
    o.p = [r * Math.cos(th) * R, u * R, r * Math.sin(th) * R]; o.c = w < 0.4 ? [b, b * 0.78, b * 0.52] : w < 0.75 ? [b * 0.7, b * 0.82, b] : [b * 0.95, b * 0.7, b * 0.85]; o.s = 1.6 + Math.pow(Math.random(), 5) * 4.5; o.ph = Math.random();
  }, farM), -19));
  far.visible = false;

  // 星座连线
  let cons = null;
  if (real.cons) {
    const P = [], list = [];
    for (const [ab, zh, L] of real.cons) {
      const nodes = [], segs = [], key = new Map(), c = new THREE.Vector3(), idx = (x, y, z) => { const k = x + ',' + y + ',' + z; if (!key.has(k)) { key.set(k, nodes.length); nodes.push(new THREE.Vector3(x, y, z).normalize()); } return key.get(k); };
      for (let i = 0; i < L.length; i += 6) { const a = idx(L[i], L[i + 1], L[i + 2]), b = idx(L[i + 3], L[i + 4], L[i + 5]); if (a !== b && !segs.some(([p, q]) => (p === a && q === b) || (p === b && q === a))) segs.push([a, b]); }
      const d = new THREE.Vector3();
      for (const [a, b] of segs) { d.copy(nodes[b]).sub(nodes[a]); const k = Math.min(0.3, 0.011 / (d.length() || 1)); P.push(...nodes[a].clone().addScaledVector(d, k).multiplyScalar(R * 0.97).toArray(), ...nodes[b].clone().addScaledVector(d, -k).multiplyScalar(R * 0.97).toArray()); }
      nodes.forEach((n) => c.add(n)); list.push({ ab, zh, nodes, segs, dir: c.normalize() });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    const line = back(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x6f9fe8, opacity: 0, blending: THREE.AdditiveBlending })), -18); line.material.transparent = false; line.visible = false; near.add(line);
    cons = { line, list, by: new Map(list.map((l) => [l.ab, l])) };
  }
  return {
    group: sky, near, far, cons, starM,
    set(kind) { near.visible = kind !== 'far'; far.visible = kind === 'far'; if (milky) milky.material.uniforms.uK.value = kind === 'deep' ? 0.8 : 1; if (starM) starM.uniforms.uOpacity.value = kind === 'deep' ? 0.45 : 1; },
    milkyK(k) { if (milky) milky.material.uniforms.uK.value = k; },
    /** 线条是「加色」画的，透明度用颜色明暗表示 */
    lines(k) { if (!cons) return; cons.line.visible = k > 0.01; cons.line.material.color.setRGB(0.16 * k, 0.32 * k, 0.75 * k); },
    /** 当前天空拍成立方体贴图，给黑洞弯曲用 */
    cube(renderer, size = 768) {
      const s = new THREE.Scene(), parent = sky.parent, p = sky.position.clone(); s.add(sky); sky.position.set(0, 0, 0);
      const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(1, 400, rt); cam.update(renderer, s);
      if (parent) parent.add(sky); sky.position.copy(p); return rt.texture;
    },
  };
}
