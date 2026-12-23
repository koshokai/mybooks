// 太阳系里的模型：太阳、行星、卫星、小天体、彗星、探测器
import * as THREE from 'three';
import { shared, planetMaterial, atmosphereMaterial, ringMaterial, starMaterial, coronaMaterial, glowMaterial, dustMaterial, BILL, SNOISE } from './shaders.js';
import { bakeWorld, bakeTitan, ringTexture, imageTexture, alphaFromGray } from './textures.js';
import { pointCloud } from './sky.js';

const D = Math.PI / 180;
export const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
export const gauss = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * Math.random()); };
export const billboard = (mat, size) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.scale.setScalar(size); m.frustumCulled = false; return m; };

/** 太阳 / 恒星 */
export function star({ r = 10, hot, mid, cool, gain, tint = '#ff8a30', corona = 1, scale, spots, core = 0.19, seg = 64 }) {
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg * 0.6 | 0), starMaterial({ hot, mid, cool, gain, scale, spots })); g.add(m);
  const c = billboard(coronaMaterial(core, tint, corona), r * 2 / core); c.renderOrder = 2; g.add(c);
  return { group: g, body: m, corona: c, update: (dt) => { m.rotation.y += dt * 0.02; } };
}
export function sun(r) {
  const s = star({ r, hot: '#ffe8b8', mid: '#ffb45c', cool: '#e8772a', gain: 0.92, seg: 96 });
  return s;
}

const P = { // 贴图行星：倾角、转速、起伏、大气
  mercury: { tilt: 0, spin: 0.01, relief: 3.2, detail: 1 }, venus: { tilt: 177.4, spin: 0.006, relief: 1.4, atmo: '#f3e2bd', k: 0.6, H: 0.012 },
  earth: { tilt: 23.4, spin: 0.018, relief: 0.8, atmo: '#7fb2ee', k: 0.9, H: 0.016 }, mars: { tilt: 25.2, spin: 0.018, relief: 2.2, detail: 0.8, atmo: '#d9b79a', k: 0.28, H: 0.010 },
  jupiter: { tilt: 3.1, spin: 0.035, flow: 0.05, atmo: '#e9dcc8', k: 0.2, H: 0.010 }, saturn: { tilt: 26.7, spin: 0.033, flow: 0.03, atmo: '#e9dcbb', k: 0.22, H: 0.010 },
  uranus: { tilt: 97.8, spin: 0.02, atmo: '#cfe9ea', k: 0.3, H: 0.012 }, neptune: { tilt: 28.3, spin: 0.022, flow: 0.03, atmo: '#a9c4e6', k: 0.3, H: 0.012 },
  moon: { tilt: 1.5, spin: 0, relief: 3.4, detail: 1 }, io: { spin: 0, relief: 1.2 }, europa: { spin: 0, relief: 1.4, detail: 0.25 }, ganymede: { spin: 0, relief: 1.8, detail: 0.5 }, callisto: { spin: 0, relief: 1.8, detail: 0.8 }, triton: { spin: 0, relief: 1.4, detail: 0.3 },
};
/** 起始经度：先看到最有名的一面 */
const FACE = { earth: 118, moon: 0, mars: -65, jupiter: -47 };
export function planet(ctx, id, r, toSun) {
  const o = P[id], g = new THREE.Group(), tilt = new THREE.Group(); tilt.rotation.z = (o.tilt || 0) * D; g.add(tilt);
  const im = ctx.img[id], map = ctx.tex(id, im); let ring = null;
  if (id === 'saturn' || id === 'uranus') ring = { tex: ringTexture(id), inner: r * (id === 'saturn' ? 1.24 : 1.6), outer: r * (id === 'saturn' ? 2.27 : 2.05) };
  const mat = planetMaterial({ map, relief: o.relief, detail: o.detail, atmo: o.atmo, atmoK: o.k || 0, flow: o.flow, ring, veil: id === 'venus', tone: id === 'neptune' ? [0.76, 1.03, 1.0] : null, sat: { mars: 0.74, neptune: 0.42, uranus: 0.8, triton: 0.3, io: 0.9, jupiter: 0.95, moon: 0.6 }[id], gain: { venus: 0.82, earth: 1.38, mercury: 1.0, moon: 1.2, mars: 1.0, jupiter: 0.72, saturn: 0.74, uranus: 0.60, neptune: 1.15, io: 0.8, europa: 0.62, ganymede: 0.78, callisto: 1.15, triton: 0.72 }[id],
    night: id === 'earth' && ctx.img.earth_night ? ctx.tex('earth_night', ctx.img.earth_night) : null, clouds: id === 'earth' && ctx.img.clouds ? (ctx.cloudTex ||= alphaFromGray(ctx.img.clouds)) : null });
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, r > 15 ? 128 : 96, r > 15 ? 80 : 64), mat); tilt.add(m);
  if (o.atmo) { const a = new THREE.Mesh(new THREE.SphereGeometry(r * 1.09, 64, 40), atmosphereMaterial(o.atmo, o.k * 1.25, r, o.H)); a.renderOrder = 3; g.add(a); }
  if (toSun) { const d = toSun.clone().applyQuaternion(tilt.quaternion.clone().invert()); m.rotation.y = Math.atan2(-d.z, d.x) - (FACE[id] ?? 0) * D + 0.5; }
  let update = (dt) => { m.rotation.y += dt * o.spin * (o.tilt > 90 ? -1 : 1); };
  if (ring) {
    const rm = new THREE.Mesh(new THREE.RingGeometry(ring.inner, ring.outer, 200, 1), ringMaterial(ring.tex, r, ring.inner, ring.outer, id === 'uranus' ? 0.6 : 1)); rm.rotation.x = -Math.PI / 2; rm.renderOrder = 4; tilt.add(rm);
    mat.uniforms.uRingN.value.set(0, 1, 0).applyQuaternion(tilt.quaternion);
    if (id === 'saturn') { const ice = ringIce(ring.inner, ring.outer); tilt.add(ice.mesh); const u0 = update; update = (dt, t, cam) => { u0(dt); ice.update(cam); }; }
  }
  return { group: g, body: m, tilt, update };
}
/** 土星环里的冰块：只在镜头附近铺一片，跟着镜头循环 */
function ringIce(inner, outer) {
  const n = 420, geo = rockGeo(1), mat = rockMat('#fff6e6', { roughness: 0.75, emissive: '#1c1a17' }), mesh = new THREE.InstancedMesh(geo, mat, n), rd = rng(31), S = 26; mesh.frustumCulled = false; mesh.visible = false;
  const seed = Array.from({ length: n }, () => [rd() * S, (rd() - 0.5) * 1.6, rd() * S, 0.05 + Math.pow(rd(), 5) * 0.5, rd() * 6]), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Vector3(), inv = new THREE.Matrix4();
  return { mesh, update(cam) {
    inv.copy(mesh.parent.matrixWorld).invert(); c.copy(cam.position).applyMatrix4(inv); const rr = Math.hypot(c.x, c.z), on = Math.abs(c.y) < 16 && rr > inner - 14 && rr < outer + 14; mesh.visible = on; if (!on) return;
    for (let i = 0; i < n; i++) { const a = seed[i]; p.set(a[0] + Math.floor((c.x - a[0]) / S + 0.5) * S, a[1], a[2] + Math.floor((c.z - a[2]) / S + 0.5) * S); const r = Math.hypot(p.x, p.z), d = Math.hypot(p.x - c.x, p.z - c.z), k = r > inner && r < outer ? a[3] * Math.min(1, Math.max(0, (S * 0.5 - d) / 4)) : 0; q.setFromEuler(e.set(a[4], a[4] * 2, 0)); mesh.setMatrixAt(i, m.compose(p, q, s.setScalar(k))); }
    mesh.instanceMatrix.needsUpdate = true;
  } };
}

/** 不规则岩石 */
export function rockGeometry(r = 1, seed = 1, rough = 0.35, det = 2) {
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, rd = rng(seed * 991 + 7), w = Array.from({ length: 9 }, () => [rd() * 2 - 1, rd() * 2 - 1, rd() * 2 - 1, 1.4 + rd() * 3.2, rd() * 6]), v = new THREE.Vector3(), sq = [1 - rd() * 0.35, 1 - rd() * 0.4, 1];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let h = 1; for (const a of w) h += Math.sin((v.x * a[0] + v.y * a[1] + v.z * a[2]) * a[3] * 2 + a[4]) * rough / 4.5; p.setXYZ(i, v.x * h * r * sq[0], v.y * h * r * sq[1], v.z * h * r * sq[2]); }
  g.computeVertexNormals(); return g;
}
const W = { // 显卡画出来的世界：种类、两种底色、形状
  phobos: { kind: 1, seed: 1, a: '#4e463f', b: '#7a6f64', shape: (v) => 1 + v.x * v.x * 0.16 - v.y * v.y * 0.14 - Math.exp(-Math.pow(Math.acos(Math.min(1, (v.x * 0.9 + v.y * 0.1 + v.z * 0.35) / 0.971)) / 0.32, 2)) * 0.16, gain: 1.7 },
  deimos: { kind: 2, seed: 4, a: '#6e6254', b: '#94866f', shape: (v) => 1 + v.x * v.x * 0.18 - v.z * v.z * 0.12 + Math.sin(v.y * 5 + v.x * 3) * 0.04, gain: 1.6 },
  mimas: { kind: 4, seed: 2, a: '#9a9a9c', b: '#dcdcdc', gain: 0.8 }, enceladus: { kind: 3, seed: 3, a: '#dce6ee', b: '#ffffff', gain: 0.62 }, iapetus: { kind: 5, seed: 5, a: '#a89c8a', b: '#efe6d6' },
  miranda: { kind: 6, seed: 6, a: '#77787a', b: '#c4c4c2' }, titania: { kind: 7, seed: 7, a: '#7c726a', b: '#bcb0a4' }, charon: { kind: 8, seed: 8, a: '#6e6a68', b: '#aaa4a0' }, pluto: { kind: 9, seed: 9, a: '#9a7f66', b: '#cbb59a', atmo: '#8fb0d8', k: 0.22, H: 0.02 },
  ceres: { kind: 10, seed: 10, a: '#3c3a38', b: '#6c6864', gain: 1.5 }, vesta: { kind: 11, seed: 11, a: '#7a726a', b: '#c4bab0', shape: (v) => 1 - Math.max(0, -v.y - 0.55) * 0.5 + v.x * v.x * 0.05 },
  eris: { kind: 12, seed: 12, a: '#d0d0cc', b: '#ffffff', gain: 0.6 }, haumea: { kind: 13, seed: 13, a: '#c4c6c8', b: '#f4f4f2', gain: 0.62, shape: (v) => 1.0, scale: [1.45, 0.78, 0.98], spin: 0.35 }, makemake: { kind: 12, seed: 14, a: '#8f7360', b: '#cdb59c' }, sedna: { kind: 12, seed: 15, a: '#6e4636', b: '#a0705a' },
  bennu: { kind: 0, seed: 16, a: '#2c2c2e', b: '#66645f', shape: (v) => (1 - Math.abs(v.y) * 0.20 + Math.exp(-v.y * v.y * 40) * 0.05 + Math.sin(v.x * 11 + v.z * 9) * 0.012), spin: 0.12, gain: 2, boulders: 1 },
  halley: { kind: 0, seed: 17, a: '#221f1c', b: '#54493e', shape: (v) => 1 + v.x * v.x * 0.55 + Math.sin(v.z * 5 + v.y * 4) * 0.06, spin: 0.08, gain: 2.2 }, oumuamua: { kind: 0, seed: 18, a: '#5a4034', b: '#8a6a58', scale: [2.7, 0.5, 0.45], spin: 0.2, tumble: 1, gain: 1.6 },
  c67p: { kind: 0, seed: 19, a: '#2c2a28', b: '#625a50', lobes: [[-0.62, 0.05, 0, 0.80, 0.62], [0.66, 0.18, 0.05, 0.58, 0.5]], spin: 0.05, gain: 2.1 }, arrokoth: { kind: 12, seed: 20, a: '#6b4534', b: '#9c6e55', lobes: [[-0.52, 0, 0, 0.78, 0.36], [0.72, 0, 0, 0.56, 0.42]], spin: 0.04, gain: 1.5 },
};
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
/** 椭球瓣：从两瓣相接处向外射线的最远交点 */
function lobeR(v, [x, y, z, R, ry]) { const sx = R, sy = ry, sz = R * 0.9, dx = v.x / sx, dy = v.y / sy, dz = v.z / sz, ox = -x / sx, oy = -y / sy, oz = -z / sz, a = dx * dx + dy * dy + dz * dz, b = ox * dx + oy * dy + oz * dz, c = ox * ox + oy * oy + oz * oz - 1, h = b * b - a * c; return h < 0 ? 0.16 : Math.max(0.16, (-b + Math.sqrt(h)) / a); }
export function world(ctx, id, r) {
  const o = W[id], g = new THREE.Group(), t = id === 'titan' ? null : bakeWorld({ ...o, w: ctx.small ? 512 : 1024 });
  const geo = new THREE.SphereGeometry(1, 96, 64), p = geo.attributes.position, v = new THREE.Vector3();
  if (o.shape || o.lobes) { for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = o.lobes ? smax(lobeR(v, o.lobes[0]), lobeR(v, o.lobes[1]), 0.22) : o.shape(v); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } geo.computeVertexNormals(); const nr = geo.attributes.normal; for (let j = 0; j <= 64; j++) { const a = j * 97, b = a + 96; v.fromBufferAttribute(nr, a).add(new THREE.Vector3().fromBufferAttribute(nr, b)).normalize(); nr.setXYZ(a, v.x, v.y, v.z); nr.setXYZ(b, v.x, v.y, v.z); } }
  geo.scale(...(o.scale || [1, 1, 1]).map((k) => k * r));
  const m = new THREE.Mesh(geo, planetMaterial({ map: t.map, grad: t.grad, relief: o.relief || 0.62, detail: 0.5, gain: (o.gain || 1) * 0.95, atmo: o.atmo, atmoK: o.k || 0 })); g.add(m);
  if (o.atmo) g.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.1, 48, 32), atmosphereMaterial(o.atmo, o.k, r, o.H)));
  if (o.boulders) { const n = 90, im = new THREE.InstancedMesh(rockGeo(2), rockMat('#77736c'), n), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(); for (let i = 0; i < n; i++) { v.set(gauss(), gauss(), gauss()).normalize(); const k = o.shape(v) * r; im.setMatrixAt(i, mx.compose(v.multiplyScalar(k), q.random(), s.setScalar(r * (0.02 + Math.pow(Math.random(), 4) * 0.055)))); } m.add(im); }
  if (id === 'haumea') { const rm = new THREE.Mesh(new THREE.RingGeometry(r * 2.1, r * 2.24, 96), new THREE.MeshBasicMaterial({ color: '#8a93a0', transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })); rm.rotation.x = -Math.PI / 2; g.add(rm); }
  let plume = null; if (id === 'enceladus') { plume = pointCloud(900, (q) => { const a = Math.random(), w = (Math.random() - 0.5) * 0.5, h = Math.pow(Math.random(), 1.7); q.p = [((a * 4 | 0) - 1.5) * 0.15 * r + w * h * r * 1.6, -r * (0.96 + h * 1.25), gauss() * 0.12 * r * (1 + h * 3)]; const f = 0.035 * (1 - h); q.c = [f * 0.92, f, f * 1.06]; q.s = r * (0.16 + h * 0.4); }, dustMaterial({ max: 90, soft: 2 })); g.add(plume); }
  g.rotation.z = id === 'enceladus' ? 0.25 : 0.1;
  return { group: g, body: m, update: (dt) => { m.rotation.y += dt * (o.spin || 0); if (o.tumble) m.rotation.z += dt * 0.13; } };
}
export function titan(ctx, r) {
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(r, 80, 56), planetMaterial({ map: bakeTitan(), gain: 0.66, atmo: '#d9a35c', atmoK: 0.45 })); g.add(m);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.14, 56, 36), atmosphereMaterial('#8593c8', 0.22, r * 1.035, 0.010)), new THREE.Mesh(new THREE.SphereGeometry(r * 1.12, 56, 36), atmosphereMaterial('#d99a4e', 0.6, r, 0.03)));
  return { group: g, body: m };
}

/** 彗星：彗核 + 彗发 + 两条尾巴（尘埃尾弯、离子尾直指太阳反方向） */
export function comet(ctx, id, r, pos, len = 60) {
  const w = world(ctx, id, r), g = w.group, away = pos.clone().normalize(), side = new THREE.Vector3(-away.z, 0.2, away.x).normalize();
  g.rotation.set(0, 0, 0); g.add(billboard(glowMaterial('#cfe0d8', 0.075, 4), r * 26));
  const tail = pointCloud(3200, (o) => { const t = Math.pow(Math.random(), 1.4), ion = Math.random() < 0.4, w2 = r * (ion ? 0.35 + t * 1.6 : 0.5 + t * 7), L = t * len * (ion ? 1.25 : 1), b = ion ? 0 : t * t * len * 0.35; const a = gauss() * w2, c = gauss() * w2 * (ion ? 1 : 0.35); o.p = [away.x * L + side.x * (b + a), away.y * L + side.y * (b + a) + c, away.z * L + side.z * (b + a)]; const f = (1 - t) * (1 - t) * (ion ? 0.014 : 0.017) * Math.min(1, t * 9 + 0.25); o.c = ion ? [f * 0.75, f * 0.95, f * 1.35] : [f * 1.15, f * 1.05, f * 0.9]; o.s = r * (ion ? 2.4 : 3.4) * (0.8 + t * 5); }, dustMaterial({ max: 220, soft: 2.2 }));
  g.add(tail); return w;
}

/* ---------- 探测器：用统一的零件拼。包覆膜、铝件、电池片都按真实飞行器的材料来 ---------- */
let M = null, ROCK = null;
/** 载入扫描岩石（三块，共用一张贴图） */
export async function loadParts(load) {
  const [foil, metal, rk, rn, buf] = await Promise.all([load('foil_n'), load('metal_r'), load('rocks'), load('rocks_n'), fetch(new URL('../assets/rocks.bin', import.meta.url)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)]);
  if (buf && rk) { const h = new Uint32Array(buf, 0, 8), geos = []; let at = 32; for (let k = 0; k < h[0]; k++) { const n = h[1 + k * 2], m = h[2 + k * 2], v = new Int16Array(buf, at, n * 8), u = new Uint16Array(buf, at, n * 8), g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); at += n * 16; const ix = new Uint16Array(buf.slice(at, at + m * 2)); at += m * 2; if (at % 4) at += 2; for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { P[i * 3 + j] = v[i * 8 + j] / 32767; N[i * 3 + j] = v[i * 8 + 3 + j] / 32767; } U[i * 2] = u[i * 8 + 6] / 65535; U[i * 2 + 1] = u[i * 8 + 7] / 65535; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); geos.push(g); }
    const map = new THREE.Texture(rk), nm = rn ? new THREE.Texture(rn) : null; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true; if (nm) nm.needsUpdate = true; ROCK = { geos, map, nm }; }
  return { foil, metal };
}
export const rockGeo = (k) => (ROCK ? ROCK.geos[k % 3] : rockGeometry(1, k + 1, 0.4, 3));
export const rockMat = (color = '#ffffff', o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.96, metalness: 0, ...(ROCK ? { map: ROCK.map, normalMap: ROCK.nm, normalScale: new THREE.Vector2(1.6, 1.6) } : {}), ...o });
function cellTexture() { // 三结电池片：切角、细栅线、每片颜色略有差别
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), rd = rng(41); g.fillStyle = '#3b3a38'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { const X = x * 64, Y = y * 128, l = 5 + rd() * 5, h = 222 + rd() * 26; g.fillStyle = `hsl(${h},${38 + rd() * 20}%,${l}%)`; g.beginPath(); g.moveTo(X + 10, Y + 2); g.lineTo(X + 54, Y + 2); g.lineTo(X + 62, Y + 10); g.lineTo(X + 62, Y + 126); g.lineTo(X + 2, Y + 126); g.lineTo(X + 2, Y + 10); g.fill(); g.fillStyle = 'rgba(170,178,196,.20)'; for (let i = 0; i < 14; i++) g.fillRect(X + 5 + i * 4.1, Y + 5, 0.7, 118); g.fillStyle = 'rgba(200,204,212,.55)'; g.fillRect(X + 3, Y + 120, 58, 3); g.fillRect(X + 12, Y + 126, 8, 4); g.fillRect(X + 44, Y + 126, 8, 4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
export function craftMaterials(env, im) {
  if (M) return M;
  const tex = (i) => { if (!i) return null; const t = new THREE.Texture(i); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; }, foil = tex(im && im.foil), wear = tex(im && im.metal), N = (k) => (foil ? { normalMap: foil, normalScale: new THREE.Vector2(k, k) } : {}), R = wear ? { roughnessMap: wear } : {};
  const std = (o) => new THREE.MeshStandardMaterial({ envMap: env, ...o });
  M = { white: std({ color: '#d4d1c9', roughness: 0.72, metalness: 0, ...N(0.28), envMapIntensity: 0.8 }), dish: std({ color: '#d9d7d0', roughness: 0.6, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.8 }), dark: std({ color: '#24262b', roughness: 0.8, metalness: 0.65, ...R }), metal: std({ color: '#b4b8be', roughness: 0.62, metalness: 1, ...R }),
    gold: std({ color: '#c78b3a', roughness: 0.30, metalness: 1, ...N(1.15), envMapIntensity: 1.25 }), silver: std({ color: '#c4c8cd', roughness: 0.28, metalness: 1, ...N(1.1), envMapIntensity: 1.1 }), black: std({ color: '#17181b', roughness: 0.42, metalness: 0.25, ...N(0.9), envMapIntensity: 1.2 }),
    mirror: std({ color: '#e2ab48', roughness: 0.09, metalness: 1, envMapIntensity: 1.3 }), solar: std({ map: cellTexture(), roughness: 0.34, metalness: 0.15, envMapIntensity: 0.9 }), back: std({ color: '#2a2622', roughness: 0.75, metalness: 0.1, ...R }), film: std({ color: '#b9a9b4', roughness: 0.26, metalness: 0.95, side: THREE.DoubleSide, ...N(0.55), envMapIntensity: 1.1 }), glass: std({ color: '#07090d', roughness: 0.06, metalness: 0.1, envMapIntensity: 1.6 }) };
  M.scaled = new Set([M.white, M.gold, M.silver, M.black, M.metal, M.dark, M.film]); return M;
}
/** 贴图按实际大小铺：每个三角面取朝向最正的平面投影 */
function boxUV(geo, s = 2.2) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(), p = g.attributes.position, uv = new Float32Array(p.count * 2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c); const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z), k = x > y && x > z ? 0 : y > z ? 1 : 2; for (let j = i; j < i + 3; j++) { const X = p.getX(j), Y = p.getY(j), Z = p.getZ(j); uv[j * 2] = (k === 0 ? Z : X) * s; uv[j * 2 + 1] = (k === 1 ? Z : Y) * s; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
/** 同材质的零件焊成一个网格，减少绘制次数 */
export function weld(g) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), by = new Map(), m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v = new THREE.Vector3(), out = [];
  g.traverse((o) => { if (o.isMesh && !o.userData.keep) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); } });
  for (const [mat, L] of by) { const P = [], N = [], U = []; for (const o of L) { const q = M.scaled.has(mat) || o.material.userData.scaled ? boxUV(o.geometry, o.userData.uv || 2.2) : o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; m4.multiplyMatrices(inv, o.matrixWorld); n3.getNormalMatrix(m4); const flip = m4.determinant() < 0, p = q.attributes.position, n = q.attributes.normal, u = q.attributes.uv; for (let i = 0; i < p.count; i++) { const j = flip ? i - i % 3 + [0, 2, 1][i % 3] : i; v.fromBufferAttribute(p, j).applyMatrix4(m4); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, j).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); U.push(u.getX(j), u.getY(j)); } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); const m = new THREE.Mesh(q, mat); m.castShadow = m.receiveShadow = true; out.push(m); for (const o of L) o.parent.remove(o); }
  g.add(...out); return g;
}
export const add = (g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
export const cyl = (a, b, h, s = 28, open) => new THREE.CylinderGeometry(a, b, h, s, 1, !!open), box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
/** 包覆多层隔热膜的箱体：棱角被布料撑圆，表面微微鼓起 */
export function mli(w, h, d, seed = 1, puff = 0.02) {
  const g = new THREE.BoxGeometry(w, h, d, 10, 10, 10), p = g.attributes.position, n = g.attributes.normal, r = Math.min(w, h, d) * 0.09, c = new THREE.Vector3(), v = new THREE.Vector3(), H = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(Math.max(-H[0], Math.min(H[0], v.x)), Math.max(-H[1], Math.min(H[1], v.y)), Math.max(-H[2], Math.min(H[2], v.z))); v.sub(c).normalize(); const f = (Math.sin(c.x * 17 / w + seed) + Math.sin(c.y * 13 / h + seed * 2.1) + Math.sin(c.z * 15 / d + seed * 3.7) + Math.sin((c.x + c.y * 1.3 + c.z * 0.7) * 23)) * 0.25 * puff * Math.min(w, h, d) * 1.6; p.setXYZ(i, c.x + v.x * (r + f), c.y + v.y * (r + f), c.z + v.z * (r + f)); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
export const dish = (r, d = 0.3) => { const p = []; for (let i = 0; i <= 18; i++) { const t = i / 18; p.push(new THREE.Vector2(Math.max(0.001, t * r), t * t * r * d)); } p.push(new THREE.Vector2(r * 1.012, r * d - r * 0.012)); for (let i = 18; i >= 0; i--) { const t = i / 18; p.push(new THREE.Vector2(Math.max(0.001, t * r), t * t * r * d - r * 0.035)); } return new THREE.LatheGeometry(p, 56); };
/** 两点之间的杆 */
export function rod(g, a, b, r, mat) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), m = add(g, cyl(r, r, L, 7), mat || M.metal); m.position.copy(A).lerp(B, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return m; }
/** 三棱桁架杆 */
export function truss(g, a, b, w, bays, r = 0.004, mat) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), k = new THREE.Group(), L = A.distanceTo(B); k.position.copy(A); k.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); g.add(k); const P = (i, y) => [Math.cos(i * 2.0944) * w, y, Math.sin(i * 2.0944) * w];
  for (let i = 0; i < 3; i++) { rod(k, P(i, 0), P(i, L), r, mat); for (let j = 0; j < bays; j++) { const y0 = j / bays * L, y1 = (j + 1) / bays * L; rod(k, P(i, y0), P(i + 1, y1), r * 0.65, mat); rod(k, P(i, y1), P(i + 1, y1), r * 0.65, mat); } } return k;
}
/** 天线：反射面、背肋、副反射面和支杆 */
export function antenna(g, r, d, x, y, z, rx = 0, ry = 0, rz = 0, mat) {
  const k = new THREE.Group(); k.position.set(x, y, z); k.rotation.set(rx, ry, rz); g.add(k); add(k, dish(r, d), mat || M.dish); const f = r * d + r * 0.42; add(k, cyl(r * 0.13, r * 0.09, r * 0.05), M.metal, 0, f, 0); add(k, cyl(r * 0.05, r * 0.10, r * 0.22), M.metal, 0, r * 0.09, 0); for (let i = 0; i < 3; i++) { const a = i * 2.0944 + 0.4; rod(k, [Math.sin(a) * r * 0.72, r * d * 0.55, Math.cos(a) * r * 0.72], [Math.sin(a) * r * 0.10, f, Math.cos(a) * r * 0.10], r * 0.012); }
  add(k, new THREE.TorusGeometry(r * 0.55, r * 0.018, 6, 40), M.metal, 0, r * d * 0.28 - r * 0.045, 0, Math.PI / 2); add(k, cyl(r * 0.2, r * 0.26, r * 0.16), M.metal, 0, -r * 0.09, 0); return k;
}
/** 太阳翼：基板、电池片、边框和铰链。cells 朝 +y */
export function panel(g, w, h, x, y, z, rot = 0, n = 1) {
  const k = new THREE.Group(); k.position.set(x, y, z); k.rotation.x = rot; g.add(k); const pw = w / n;
  for (let i = 0; i < n; i++) { const X = (i - (n - 1) / 2) * pw, q = new THREE.Group(); q.position.x = X; q.rotation.z = ((i * 37 % 5) - 2) * 0.006; k.add(q); add(q, box(pw * 0.97, 0.014, h), M.back); const geo = new THREE.PlaneGeometry(pw * 0.95, h * 0.975), uv = geo.attributes.uv, m = 1.5; for (let j = 0; j < 4; j++) uv.setXY(j, Math.round(pw * m * 8) / 8 * uv.getX(j) + (i * 3 % 8) / 8, Math.round(h * m * 4) / 4 * uv.getY(j)); add(q, geo, M.solar, 0, 0.0082, 0, -Math.PI / 2); for (const s of [-1, 1]) if (i < n - 1) add(q, cyl(0.011, 0.011, 0.05, 10), M.metal, pw / 2, 0, s * h * 0.3, Math.PI / 2); }
  return k;
}
export function nozzle(g, r, x, y, z, rx = 0, ry = 0, rz = 0) { const p = []; for (let i = 0; i <= 12; i++) { const t = i / 12; p.push(new THREE.Vector2(r * (0.28 + 0.72 * Math.pow(t, 0.62)), -t * r * 1.9)); } for (let i = 12; i >= 0; i--) { const t = i / 12; p.push(new THREE.Vector2(r * (0.24 + 0.71 * Math.pow(t, 0.62)), -t * r * 1.9)); } const k = new THREE.Group(); k.position.set(x, y, z); k.rotation.set(rx, ry, rz); g.add(k); add(k, new THREE.LatheGeometry(p, 28), M.dark); add(k, cyl(r * 0.34, r * 0.4, r * 0.8, 16), M.metal, 0, r * 0.35, 0); return k; }
const PI = Math.PI, H = PI / 2;
const CRAFT = {
  tiangong(g) { // T 字：天和居中，问天、梦天在两侧
    const module = (l, r, ax) => { const k = new THREE.Group(); add(k, cyl(r, r, l * 0.62, 40), M.white, 0, -l * 0.10, 0); add(k, cyl(r * 0.72, r * 0.72, l * 0.26, 36), M.white, 0, l * 0.36, 0); add(k, cyl(r * 0.72, r, l * 0.05, 36), M.metal, 0, l * 0.235, 0); add(k, cyl(r * 0.45, r * 0.72, l * 0.06, 32), M.metal, 0, l * 0.52, 0); add(k, cyl(r, r * 0.86, l * 0.05, 36), M.metal, 0, -l * 0.435, 0); add(k, cyl(r * 0.8, r * 0.8, l * 0.05, 32), M.dark, 0, -l * 0.485, 0);
      for (const y of [-0.38, -0.22, -0.06, 0.1, 0.2]) add(k, new THREE.TorusGeometry(r * 1.004, r * 0.018, 6, 44), M.metal, 0, l * y, 0, H); for (let i = 0; i < 4; i++) { const a = i * H + 0.5; rod(k, [Math.cos(a) * r * 1.05, -l * 0.36, Math.sin(a) * r * 1.05], [Math.cos(a) * r * 1.05, l * 0.18, Math.sin(a) * r * 1.05], r * 0.022); } for (let i = 0; i < 5; i++) { const a = i * 1.9 + 1; add(k, box(r * 0.3, l * 0.05, r * 0.12), i % 2 ? M.silver : M.dark, Math.cos(a) * r * 1.02, l * (-0.3 + i * 0.11), Math.sin(a) * r * 1.02, 0, -a + H, 0); } k.rotation.set(ax === 'z' ? H : 0, 0, ax === 'x' ? H : 0); return k; };
    const core = module(1.8, 0.21, 'z'); core.rotation.x = -H; core.position.z = 0.05; g.add(core); const a = module(1.7, 0.21, 'x'), b = module(1.7, 0.21, 'x'); a.position.set(-1.08, 0, -1.05); b.rotation.z = -H; b.position.set(1.08, 0, -1.05); a.rotation.z = H; a.scale.y = -1; b.scale.y = -1; g.add(a, b); add(g, new THREE.SphereGeometry(0.235, 32, 20), M.white, 0, 0, -1.05);
    for (const s of [-1, 1]) { const w = panel(g, 2.7, 0.44, s * 1.88, 0, -1.05, 0, 9); w.rotation.set(0, H, 0); w.position.y = 0.02; panel(g, 1.15, 0.36, s * 0.86, 0, 0.55, 0.25, 4); rod(g, [s * 0.2, 0, 0.55], [s * 0.32, 0, 0.55], 0.02); }
    const c = module(0.95, 0.155, 'z'); c.rotation.x = -H; c.position.z = 1.45; g.add(c); for (const s of [-1, 1]) panel(g, 0.72, 0.2, s * 0.54, 0, 1.6, 0.3, 3); const s2 = module(0.8, 0.14, 'z'); s2.rotation.x = H; s2.position.z = -1.62; g.add(s2); for (const s of [-1, 1]) panel(g, 0.62, 0.17, s * 0.48, 0, -1.78, 0.3, 3); rod(g, [0.12, 0.2, -0.5], [0.45, 0.42, -0.1], 0.025, M.white); rod(g, [0.45, 0.42, -0.1], [0.32, 0.24, 0.35], 0.022, M.white);
  },
  jwst(g) {
    const pt = (k) => { const s = new THREE.Shape(); s.moveTo(-1.55 * k, 0); s.lineTo(-0.55 * k, 0.78 * k); s.lineTo(0.75 * k, 0.72 * k); s.lineTo(1.65 * k, 0); s.lineTo(0.75 * k, -0.72 * k); s.lineTo(-0.55 * k, -0.78 * k); return s; };
    for (let i = 0; i < 5; i++) add(g, new THREE.ShapeGeometry(pt(1 - i * 0.035)), M.film, 0, -0.18 - i * 0.045, 0, -H).userData.uv = 0.8; for (const [x, z] of [[-1.55, 0], [-0.55, 0.78], [0.75, 0.72], [1.65, 0], [0.75, -0.72], [-0.55, -0.78]]) rod(g, [x * 0.2, -0.48, z * 0.2], [x * 1.01, -0.26, z * 1.01], 0.012);
    const mir = new THREE.Group(), hx = cyl(0.158, 0.158, 0.03, 6); for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) { const s = -q - r; if (Math.abs(s) > 2 || (q === 0 && r === 0)) continue; const x = q * 0.242, y = (r + q / 2) * 0.28, m = add(mir, hx, M.mirror, x, y, (x * x + y * y) * 0.14, H); m.rotation.set(H, 0, 0); m.rotateY(PI / 6); m.rotateX(-y * 0.26 + ((q * 7 + r * 3) % 3) * 0.006); m.rotateZ(x * 0.26); }
    add(mir, cyl(0.10, 0.13, 0.26, 20), M.dark, 0, 0, 0.08, H); add(mir, cyl(0.075, 0.06, 0.04, 24), M.mirror, 0, 0, 1.0, H); add(mir, cyl(0.08, 0.08, 0.05, 24), M.dark, 0, 0, 1.045, H); for (const a of [0, 2.35, 3.93]) rod(mir, [Math.sin(a) * 0.66, Math.cos(a) * 0.66, 0.02], [Math.sin(a) * 0.06, Math.cos(a) * 0.06, 1.02], 0.011, M.dark);
    for (let i = 0; i < 5; i++) rod(mir, [-0.5 + i * 0.25, -0.62, -0.1], [0.5 - i * 0.25, 0.62, -0.1], 0.012, M.dark); add(mir, mli(0.7, 0.62, 0.3, 3), M.black, 0, -0.05, -0.28); mir.position.y = 0.62; g.add(mir); rod(g, [0, -0.2, -0.1], [0, 0.1, -0.15], 0.07, M.dark); add(g, mli(0.52, 0.24, 0.5, 2), M.silver, 0, -0.56, 0); panel(g, 1.15, 0.42, 1.0, -0.62, 0, 0, 5).rotation.set(PI, 0, -0.35); antenna(g, 0.13, 0.3, -0.2, -0.74, 0.1, PI);
  },
  parker(g) { add(g, cyl(0.62, 0.66, 0.11, 48), M.dish, 0, 0.75, 0); add(g, cyl(0.655, 0.60, 0.05, 48), M.dark, 0, 0.67, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; rod(g, [Math.cos(a) * 0.5, 0.65, Math.sin(a) * 0.5], [Math.cos(a + 0.5) * 0.24, 0.30, Math.sin(a + 0.5) * 0.24], 0.013); rod(g, [Math.cos(a) * 0.5, 0.65, Math.sin(a) * 0.5], [Math.cos(a - 0.5) * 0.24, 0.30, Math.sin(a - 0.5) * 0.24], 0.013); add(g, box(0.2, 0.26, 0.012), M.dark, Math.cos(a) * 0.33, 0.47, Math.sin(a) * 0.33, 0, -a + H, 0).rotateX(0.28); }
    add(g, cyl(0.25, 0.25, 0.72, 6), M.silver, 0, -0.06, 0); add(g, cyl(0.255, 0.255, 0.05, 6), M.metal, 0, 0.28, 0); add(g, cyl(0.2, 0.17, 0.08, 24), M.metal, 0, -0.46, 0); for (const s of [-1, 1]) { const p = panel(g, 0.62, 0.24, s * 0.5, 0.10, 0, 0, 2); p.rotation.set(0, 0, -s * 0.75); rod(g, [s * 0.2, 0.2, 0], [s * 0.32, 0.22, 0], 0.02); rod(g, [s * 0.35, 0.62, 0.25], [s * 1.25, 0.95, 0.75], 0.008); rod(g, [s * 0.35, 0.62, -0.25], [s * 1.25, 0.95, -0.75], 0.008); } antenna(g, 0.2, 0.28, 0, -0.1, 0.3, H); truss(g, [0, -0.5, 0], [0, -1.7, 0], 0.03, 12, 0.004); add(g, box(0.08, 0.06, 0.06), M.black, 0, -1.2, 0); add(g, mli(0.16, 0.2, 0.12, 4), M.black, 0.22, -0.2, 0.14); },
  tianwen1(g) { add(g, mli(0.72, 0.62, 0.72, 5), M.gold); for (const s of [-1, 1]) add(g, box(0.02, 0.5, 0.5), M.dish, s * 0.375, 0, 0); add(g, cyl(0.42, 0.42, 0.08, 40), M.metal, 0, -0.34, 0); antenna(g, 0.6, 0.27, 0, 0.44, 0.14, -0.3, 0, 0); for (const s of [-1, 1]) { panel(g, 1.65, 0.62, s * 1.32, 0, 0, 0.35, 4); rod(g, [s * 0.36, 0, 0.12], [s * 0.5, 0, 0], 0.016); rod(g, [s * 0.36, 0, -0.12], [s * 0.5, 0, 0], 0.016); } add(g, new THREE.ConeGeometry(0.40, 0.30, 44), M.white, 0, -0.70, 0, PI); add(g, cyl(0.40, 0.36, 0.16, 44), M.white, 0, -0.47, 0); add(g, cyl(0.045, 0.05, 0.16, 20), M.black, 0.2, 0.16, 0.42, H); add(g, cyl(0.03, 0.035, 0.12, 20), M.black, 0.06, 0.18, 0.41, H); rod(g, [-0.3, 0.3, -0.36], [-0.9, 0.9, -0.9], 0.008); for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) nozzle(g, 0.035, x * 0.33, -0.3, z * 0.33); },
  juno(g) { add(g, cyl(0.42, 0.42, 0.40, 6), M.gold); add(g, cyl(0.43, 0.43, 0.03, 6), M.metal, 0, 0.21, 0); add(g, cyl(0.43, 0.43, 0.03, 6), M.metal, 0, -0.21, 0); add(g, mli(0.42, 0.22, 0.42, 6), M.silver, 0, 0.32, 0); antenna(g, 0.42, 0.22, 0, 0.48, 0, 0, 0, 0, M.dish); nozzle(g, 0.07, 0, -0.26, 0); for (let i = 0; i < 6; i++) { const a = i * 1.0472 + 0.5; add(g, i % 2 ? box(0.3, 0.26, 0.05) : box(0.24, 0.2, 0.08), i % 2 ? M.dish : M.black, Math.cos(a) * 0.39, 0, Math.sin(a) * 0.39, 0, -a + H, 0); }
    for (let i = 0; i < 3; i++) { const a = new THREE.Group(); a.rotation.y = i * 2.0944; panel(a, i ? 2.2 : 1.7, 0.5, i ? 1.62 : 1.37, 0, 0, 0, i ? 4 : 3); rod(a, [0.4, 0, 0.12], [0.52, 0, 0.2], 0.014); rod(a, [0.4, 0, -0.12], [0.52, 0, -0.2], 0.014); if (!i) { truss(a, [2.24, 0, 0], [2.75, 0, 0], 0.05, 4, 0.006); add(a, box(0.10, 0.08, 0.14), M.black, 2.5, 0.02, 0); } g.add(a); } g.scale.setScalar(0.85); },
  newhorizons(g) { const s = new THREE.Shape(); s.moveTo(-0.62, -0.40); s.lineTo(0.62, -0.40); s.lineTo(0.26, 0.42); s.lineTo(-0.26, 0.42); add(g, new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }), M.gold, 0, -0.1, 0, H); antenna(g, 0.74, 0.24, 0, 0.0, 0.05); add(g, cyl(0.13, 0.13, 0.72, 24), M.dark, 0, -0.28, 1.0, H); for (let i = 0; i < 8; i++) add(g, box(0.20, 0.012, 0.62), M.dark, Math.cos(i * 0.785) * 0.18, -0.28 + Math.sin(i * 0.785) * 0.18, 1.0, 0, 0, i * 0.785); rod(g, [0, -0.28, 0.45], [0, -0.28, 0.66], 0.09, M.metal); add(g, cyl(0.10, 0.10, 0.22, 28), M.black, 0.42, -0.3, -0.42, H); add(g, cyl(0.055, 0.055, 0.16, 20), M.metal, -0.42, -0.28, -0.40, H); add(g, mli(0.2, 0.16, 0.2, 9), M.black, -0.5, -0.12, 0.2); for (const x of [-1, 1]) nozzle(g, 0.022, x * 0.55, -0.48, 0.32); },
  voyager(g) { add(g, cyl(0.44, 0.44, 0.24, 10), M.black); add(g, cyl(0.445, 0.445, 0.02, 10), M.metal, 0, 0.12, 0); add(g, cyl(0.445, 0.445, 0.02, 10), M.metal, 0, -0.12, 0); for (let i = 0; i < 10; i++) { const a = i * 0.6283 + 0.314; if (i % 3 !== 1) add(g, box(0.2, 0.17, 0.014), i % 3 ? M.dish : M.metal, Math.sin(a) * 0.425, 0, Math.cos(a) * 0.425, 0, a, 0); } for (let i = 0; i < 6; i++) { const a = i * 1.047; rod(g, [Math.sin(a) * 0.4, 0.12, Math.cos(a) * 0.4], [Math.sin(a + 0.3) * 0.5, 0.26, Math.cos(a + 0.3) * 0.5], 0.012); }
    antenna(g, 0.92, 0.25, 0, 0.2, 0); add(g, cyl(0.10, 0.10, 0.012, 48), M.mirror, 0.14, 0, 0.452, H); add(g, new THREE.SphereGeometry(0.17, 24, 16), M.black, 0, -0.14, 0);
    truss(g, [-0.42, -0.06, 0], [-1.05, -0.06, 0], 0.06, 4, 0.008); for (let i = 0; i < 3; i++) { add(g, cyl(0.10, 0.10, 0.28, 20), M.dark, -1.22 - i * 0.33, -0.06, 0, 0, 0, H); for (let j = 0; j < 6; j++) add(g, box(0.24, 0.07, 0.008), M.dark, -1.22 - i * 0.33, -0.06 + Math.sin(j * 1.047) * 0.13, Math.cos(j * 1.047) * 0.13, -j * 1.047 + H, 0, 0); }
    truss(g, [0.42, -0.06, 0], [1.5, -0.02, 0], 0.07, 7, 0.008); add(g, mli(0.30, 0.26, 0.26, 4), M.black, 1.62, 0, 0); add(g, cyl(0.085, 0.085, 0.34, 24), M.white, 1.70, 0.12, 0.16, H); add(g, cyl(0.055, 0.055, 0.26, 24), M.dark, 1.70, -0.1, 0.18, H); add(g, cyl(0.13, 0.05, 0.12, 24), M.mirror, 1.48, 0.12, 0.2, H); add(g, mli(0.16, 0.14, 0.14, 7), M.silver, 1.0, 0.06, 0.06);
    truss(g, [0.12, -0.1, -0.4], [0.75, -0.2, -4.0], 0.045, 34, 0.004); for (const s of [-1, 1]) rod(g, [s * 0.2, -0.12, 0.38], [s * 2.0, -1.7, 1.2], 0.006); },
  relay(g) { // 观测浮标：六单元立方星的样子
    add(g, box(0.62, 0.62, 0.9), M.metal); for (const [x, y, rx, rz] of [[0, 0.315, 0, 0], [0, -0.315, PI, 0], [0.315, 0, 0, -H], [-0.315, 0, 0, H]]) { const p = panel(g, 0.56, 0.84, x, y, 0, rx, 1); p.rotation.set(rx, 0, rz); } for (const s of [-1, 1]) { panel(g, 1.7, 0.86, s * 1.22, 0.30, 0, 0, 3); rod(g, [s * 0.3, 0.29, -0.3], [s * 0.4, 0.3, -0.3], 0.02); } add(g, cyl(0.17, 0.17, 0.12, 36), M.black, 0.08, 0.06, 0.5, H); add(g, cyl(0.13, 0.13, 0.02, 36), M.glass, 0.08, 0.06, 0.55, H); add(g, cyl(0.05, 0.05, 0.05, 20), M.dark, -0.2, -0.18, 0.47, H); for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) rod(g, [x * 0.3, y * 0.3, -0.45], [x * 0.62, y * 0.62, -1.1], 0.008); add(g, mli(0.5, 0.5, 0.08, 3), M.gold, 0, 0, -0.47);
  },
};
export function craft(ctx, kind, size = 1) {
  const g = new THREE.Group(), k = new THREE.Group(); CRAFT[kind](k); const s = k.scale.x; k.scale.setScalar(1); weld(k); k.scale.setScalar(s * size); g.add(k); k.rotation.y = 0.7;
  return { group: g, body: k, craft: 1, update: (dt) => { k.rotation.y += dt * 0.035; } };
}

/** 环状星点带（小行星带、柯伊伯带） */
export function belt(n, rIn, rOut, thick, col, size) {
  return pointCloud(n, (o) => { const t = Math.random(), r = rIn + (rOut - rIn) * (0.5 + 0.5 * Math.sin((t - 0.5) * Math.PI)), a = Math.random() * 6.2832, f = 0.3 + Math.random() * 0.6; o.p = [Math.cos(a) * r, gauss() * thick, Math.sin(a) * r]; o.c = col.map((v) => v * f); o.s = size * (0.5 + Math.pow(Math.random(), 4) * 2.5); }, dustMaterial({ max: 5, min: 0.7, soft: 0.5, near: [6, 60] }));
}
/** 飞船身边的碎石：靠近时才出现，跟着镜头循环；返回可碰撞的石头 */
export function rockField(ctx, inside, n = 90, S = 150, color = '#b9aca0') {
  const grp = new THREE.Group(), rd = rng(55), mats = rockMat(color), kinds = [0, 1, 2].map((k) => { const m = new THREE.InstancedMesh(rockGeo(k), mats, n / 3); m.frustumCulled = false; grp.add(m); return m; });
  const it = Array.from({ length: n }, (_, i) => ({ s: [rd() * S, (rd() - 0.5) * S * 0.42, rd() * S], r: 0.4 + Math.pow(rd(), 3) * 4.2, a: rd() * 6, w: (rd() - 0.5) * 0.4, p: new THREE.Vector3(), k: 0, m: kinds[i % 3], i: i / 3 | 0 })), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(); let on = false;
  return { group: grp, rocks: it, get on() { return on; }, update(dt, t, cam) {
    const c = cam.position; on = inside(c); grp.visible = on; if (!on) return;
    for (const o of it) { o.p.set(o.s[0] + Math.floor((c.x - o.s[0]) / S + 0.5) * S, o.s[1], o.s[2] + Math.floor((c.z - o.s[2]) / S + 0.5) * S); const d = Math.hypot(o.p.x - c.x, o.p.z - c.z); o.k = Math.min(1, Math.max(0, (S * 0.5 - d) / 14)); q.setFromEuler(e.set(o.a + t * o.w, o.a * 2 + t * o.w * 0.7, 0)); o.m.setMatrixAt(o.i, mx.compose(o.p, q, sc.setScalar(o.r * o.k + 1e-4))); }
    for (const m of kinds) m.instanceMatrix.needsUpdate = true;
  } };
}
/** 观测点：停着一颗小型中继星，像真的立方星 */
export function beacon(color, r = 6) { const c = craft(null, 'relay', r * 0.34); c.group.userData.color = color; return c; }
/** 跃迁门（设想）：桁架圆环，舱段、散热板和太阳翼 */
export function gate(color = '#8fb4ff', r = 16) {
  const g = new THREE.Group(), k = new THREE.Group(), n = 30, P = (i, R, z) => { const a = i / n * 6.2832; return [Math.cos(a) * R, Math.sin(a) * R, z]; }; const w = r * 0.07;
  for (let i = 0; i < n; i++) { for (const [R, z] of [[r, -w], [r, w], [r * 1.10, 0]]) rod(k, P(i, R, z), P(i + 1, R, z), r * 0.007); rod(k, P(i, r, -w), P(i, r, w), r * 0.005); rod(k, P(i, r, w), P(i, r * 1.10, 0), r * 0.005); rod(k, P(i, r, -w), P(i, r * 1.10, 0), r * 0.005); rod(k, P(i, r, -w), P(i + 1, r * 1.10, 0), r * 0.004); rod(k, P(i, r * 1.10, 0), P(i + 1, r, w), r * 0.004); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 + 0.26, q = new THREE.Group(); q.rotation.z = a; k.add(q); add(q, mli(r * 0.13, r * 0.26, r * 0.20, i + 1), i % 2 ? M.white : M.gold, r * 1.05, 0, 0).userData.uv = 0.35; add(q, cyl(r * 0.045, r * 0.045, r * 0.34, 28), M.metal, r * 1.04, 0, r * 0.13, 0, 0, 0).userData.uv = 0.5; const s = panel(q, r * 0.62, r * 0.22, r * 1.46, 0, 0, 0, 5); s.rotation.set(H, 0, 0); }
  weld(k); g.add(k); const lamps = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 + 0.26, l = billboard(glowMaterial('#fff1d8', 0.5, 7), r * 0.16); l.position.set(Math.cos(a) * r * 0.965, Math.sin(a) * r * 0.965, w * 1.4); g.add(l); lamps.push(l.material.uniforms.uK); }
  const pm = new THREE.ShaderMaterial({ uniforms: { uTime: shared.time, uC: { value: new THREE.Color(color) }, uK: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform float uTime, uK; uniform vec3 uC; ${SNOISE} void main(){ vec2 c = (vUv - .5) * 2.; float r = length(c), a = atan(c.y, c.x); float n = snoise(vec3(cos(a) * 1.3, sin(a) * 1.3, r * 2. - uTime * .2)) * .5 + .5; float e = smoothstep(1., .9, r); gl_FragColor = vec4(mix(vec3(.5,.55,.62), uC, .25) * (smoothstep(.55, 1., r) * .10 + n * .025) * uK, e * (.55 - .35 * smoothstep(.2, 1., r))); }` });
  g.add(new THREE.Mesh(new THREE.CircleGeometry(r * 0.96, 64), pm)); return { group: g, body: g, portal: pm, update: (dt, t) => { lamps.forEach((u, i) => { u.value = Math.sin(t * 1.6 - i * 1.047) > 0.7 ? 0.9 : 0.18; }); } };
}
void imageTexture; void BILL;
