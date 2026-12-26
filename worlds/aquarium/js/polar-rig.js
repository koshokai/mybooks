// 极地动物的实时骨架：读模型 → 骨骼与弹簧 → 四肢反解 → 毛发外壳。所有动作都是连续算出来的，没有一格一格的图
import * as THREE from "three";
import { polar } from "./polar-land.js";

const A = new URL("../assets/polar/", import.meta.url).href, TL = new THREE.TextureLoader(), cache = {};
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), R = (a, b) => a + Math.random() * (b - a);
const tx = (n, srgb) => TL.loadAsync(A + n + ".webp").then((t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = true; return t; });

/** 载入一种动物：网格、贴图、骨骼表。同一种只载一次 */
export function model(name, { normal = false } = {}) {
  return (cache[name] ||= Promise.all([fetch(A + name + ".bin").then((r) => { if (!r.ok) throw new Error(name + " " + r.status); return r.arrayBuffer(); }), tx(name + "-c", true), normal ? tx(name + "-n") : null]).then(([b, map, nmap]) => {
    const hl = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))); let o = 4 + hl; const pad = (x) => x + ((4 - (x % 4)) % 4), rd = (T, n) => { const a = new T(b, o, n); o += pad(n * T.BYTES_PER_ELEMENT); return a; };
    const n = H.n, P = rd(Int16Array, n * 3), UV = rd(Uint16Array, n * 2), I = rd(Uint16Array, H.i), N = rd(Int8Array, n * 3), T = rd(Int8Array, n * 3), SI = rd(Uint8Array, n * 4), SW = rd(Uint8Array, n * 4), F = rd(Uint8Array, n * 2);
    const p = new Float32Array(n * 3), nn = new Float32Array(n * 3), tt = new Float32Array(n * 3), uv = new Float32Array(n * 2); for (let i = 0; i < n * 3; i++) { p[i] = (P[i] / 32767) * H.s; nn[i] = N[i] / 127; tt[i] = T[i] / 127; } for (let i = 0; i < n * 2; i++) uv[i] = UV[i] / 65535;
    const g = new THREE.BufferGeometry(), at = (k, a, s, z) => g.setAttribute(k, new THREE.BufferAttribute(a, s, z)); at("position", p, 3); at("normal", nn, 3); at("uv", uv, 2); at("aT", tt, 3); at("skinIndex", new Uint8Array(SI), 4); at("skinWeight", new Uint8Array(SW), 4, true); at("aF", new Uint8Array(F), 2, true); g.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1));
    return { name, H, g, map, nmap, shells: {} };
  }));
}
/** 毛发外壳：把同一张皮往外推 N 层，合成一个网格，画质不够时少画几层 */
function shellGeo(M, N) {
  return (M.shells[N] ||= (() => {
    const g0 = M.g, n = g0.attributes.position.count, ix = g0.index.array, F = g0.attributes.aF.array, keep = []; for (let i = 0; i < ix.length; i += 3) if (F[ix[i] * 2] + F[ix[i + 1] * 2] + F[ix[i + 2] * 2] > 12) keep.push(ix[i], ix[i + 1], ix[i + 2]);
    const g = new THREE.BufferGeometry(); for (const k of ["position", "normal", "uv", "aT", "skinIndex", "skinWeight", "aF"]) { const a = g0.attributes[k], z = new a.array.constructor(a.array.length * N); for (let l = 0; l < N; l++) z.set(a.array, l * a.array.length); g.setAttribute(k, new THREE.BufferAttribute(z, a.itemSize, a.normalized)); }
    const h = new Float32Array(n * N); for (let l = 0; l < N; l++) h.fill((l + 1) / N, l * n, (l + 1) * n); g.setAttribute("aH", new THREE.BufferAttribute(h, 1)); const I = new Uint32Array(keep.length * N); for (let l = 0; l < N; l++) for (let i = 0; i < keep.length; i++) I[l * keep.length + i] = keep[i] + l * n; g.setIndex(new THREE.BufferAttribute(I, 1)); g.userData.per = keep.length; g.userData.N = N; return g;
  })());
}
let hairT = null;
function hairTex() { // 每个像素一根毛的长短；绿通道是一簇一簇的疏密
  if (hairT) return hairT; const S = 256, d = new Uint8Array(S * S * 4), L = new Float32Array(64 * 64).map(() => Math.random()), v = (x, y) => { const s = 0.25, X = x * s, Y = y * s, i = Math.floor(X), j = Math.floor(Y), u = X - i, w = Y - j, g = (a, b) => L[(((b % 64) + 64) % 64) * 64 + (((a % 64) + 64) % 64)], q = u * u * (3 - 2 * u), r = w * w * (3 - 2 * w); return lerp(lerp(g(i, j), g(i + 1, j), q), lerp(g(i, j + 1), g(i + 1, j + 1), q), r); };
  for (let i = 0; i < S * S; i++) { const x = i % S, y = (i / S) | 0; d[i * 4] = 255 * Math.pow(Math.random(), 0.75); d[i * 4 + 1] = 255 * (v(x, y) * 0.65 + v(x * 2 + 7, y * 2 + 3) * 0.35); d[i * 4 + 2] = Math.random() * 255; d[i * 4 + 3] = 255; }
  hairT = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); hairT.wrapS = hairT.wrapT = THREE.RepeatWrapping; hairT.magFilter = THREE.LinearFilter; hairT.minFilter = THREE.LinearMipmapLinearFilter; hairT.generateMipmaps = true; hairT.anisotropy = 4; hairT.needsUpdate = true; return hairT;
}

const eyeG = new THREE.SphereGeometry(1, 24, 16), lidG = new THREE.SphereGeometry(1.1, 24, 10, 0, 6.2832, 0, 1.45);
const _a = V(), _b = V(), _c = V(), _d = V(), _x = V(), _m = new THREE.Matrix4(), _q = Q(), _q2 = Q(), _q3 = Q(), AX = V(1, 0, 0), AY = V(0, 1, 0), AZ = V(0, 0, -1), TAU = 6.283185;
/** 滚（绕前后轴）、俯（低头为正）、偏（向左为正）→ 四元数 */
export const rpy = (q, r, p, y) => { q.setFromAxisAngle(AY, y); if (p) q.multiply(_q3.setFromAxisAngle(AZ, p)); if (r) q.multiply(_q3.setFromAxisAngle(AX, r)); return q; };

export class Rig {
  constructor(M, scene, o = {}) {
    this.M = M; const H = M.H; this.s = o.scale || 1; this.g = new THREE.Group(); this.g.scale.setScalar(this.s); scene.add(this.g); this.names = H.bones.map((b) => b[0]); this.ix = Object.fromEntries(this.names.map((n, i) => [n, i])); this.par = H.bones.map((b) => b[1]); this.rest = H.bones.map((b) => V(...b[2])); this.off = this.rest.map((r, i) => (this.par[i] < 0 ? r.clone() : r.clone().sub(this.rest[this.par[i]])));
    this.B = H.bones.map((b, i) => { const q = new THREE.Bone(); q.name = b[0]; q.position.copy(this.off[i]); return q; }); this.B.forEach((b, i) => (this.par[i] < 0 ? this.g : this.B[this.par[i]]).add(b)); this.g.updateMatrixWorld(true); const inv = this.rest.map((r) => new THREE.Matrix4().makeTranslation(-r.x, -r.y, -r.z)); this.sk = new THREE.Skeleton(this.B, inv);
    const n = this.B.length; this.T = new Float32Array(n * 3); this.C = new Float32Array(n * 3); this.W = new Float32Array(n * 3); this.O = new Float32Array(n * 3); this.K = new Float32Array(n).fill(6); this.bq = this.B.map(Q); this.bp = this.B.map(() => V()); this.lq = this.B.map(Q); this.bs = this.B.map(() => 1); this.free = new Uint8Array(n); this.soft = new Float32Array(n);
    this.rt = V(); this.rc = V(); this.rw = V(); this.ro = V(); this.rk = 5; /* 躯干位置：目标、当前、速度、附加 */
    this.u = { uWind: { value: V() }, uWet: { value: 0 }, uLen: { value: H.fur * (o.fur ?? 1) }, uTint: { value: new THREE.Color(o.tint || "#ffffff") } };
    const mt = polar(new THREE.MeshPhysicalMaterial({ map: M.map, normalMap: M.nmap || null, normalScale: new THREE.Vector2(o.bump ?? 1, o.bump ?? 1), roughness: o.rough ?? 0.7, clearcoat: o.coat || 0, clearcoatRoughness: 0.35, envMapIntensity: o.env ?? 0.5, sheen: o.sheen || 0, sheenRoughness: 0.5, sheenColor: new THREE.Color(o.sheenC || "#ffffff") }), { key: "skin", ao: true, wrap: o.fur0 ? 0.25 : 0.08, body: true, u: this.u });
    this.skin = new THREE.SkinnedMesh(M.g, mt); this.skin.bind(this.sk, _m.identity()); this.skin.frustumCulled = false; this.skin.castShadow = this.skin.receiveShadow = true; this.g.add(this.skin);
    if (H.fur && o.layers) { const g = shellGeo(M, o.layers), m = polar(new THREE.MeshLambertMaterial({ map: M.map, transparent: false, alphaToCoverage: true }), { key: "fur", ao: true, fur: hairTex(), dens: o.dens || 26, body: true, u: this.u }); this.fur = new THREE.SkinnedMesh(g, m); this.fur.bind(this.sk, _m.identity()); this.fur.frustumCulled = false; this.fur.receiveShadow = true; this.fur.renderOrder = 1; this.g.add(this.fur); this.layers = o.layers; }
    // 眼睛、眼皮、爪、长牙、胡须
    const em = polar(new THREE.MeshPhysicalMaterial({ color: H.eyecol, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.30 }), { key: "eye" }), lm = polar(new THREE.MeshStandardMaterial({ color: o.lid || "#1a1512", roughness: 0.6 }), { key: "lid" }); this.lids = [];
    for (const [p, r1, b] of H.eyes) { const r = r1 * (o.eyeK || 1); const e = new THREE.Mesh(eyeG, em); e.scale.setScalar(r); e.position.set(...p).sub(this.rest[b]); e.position.z -= Math.sign(p[2]) * r * (o.eyeIn || 0); this.B[b].add(e); const l = new THREE.Mesh(lidG, lm); l.scale.setScalar(r); l.scale.z *= 0.86; l.position.copy(e.position); l.userData.s = Math.sign(p[2]); this.B[b].add(l); this.lids.push(l); }
    const rods = (L, m, cap) => { const by = {}; for (const q of L) (by[q.b] ||= []).push(q); for (const b in by) { const ps = [], ns = [], id = []; for (const { pts, r0, r1 } of by[b]) { const K = pts.length > 2 ? 10 : cap ? 3 : 4, S = cap ? 8 : 4, cu = pts.length > 2 ? new THREE.QuadraticBezierCurve3(...pts) : new THREE.LineCurve3(...pts), b0 = ps.length / 3; for (let i = 0; i <= K; i++) { const t = i / K, c = cu.getPoint(t), d = cu.getTangent(t), u = _a.set(0, 1, 0).cross(d); if (u.lengthSq() < 1e-4) u.set(0, 0, 1); u.normalize(); const w = _b.copy(d).cross(u), rr = lerp(r0, r1, t ** 1.5); for (let k = 0; k < S; k++) { const a = (k / S) * TAU, nx = u.x * Math.cos(a) + w.x * Math.sin(a), ny = u.y * Math.cos(a) + w.y * Math.sin(a), nz = u.z * Math.cos(a) + w.z * Math.sin(a); ps.push(c.x + nx * rr, c.y + ny * rr, c.z + nz * rr); ns.push(nx, ny, nz); if (i < K) { const q0 = b0 + i * S + k, q1 = b0 + i * S + ((k + 1) % S); id.push(q0, q0 + S, q1, q1, q0 + S, q1 + S); } } } } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(ns, 3)); g.setIndex(id); const q = new THREE.Mesh(g, m); q.castShadow = cap; this.B[b].add(q); } };
    const rel = (p, b) => V(...p).sub(this.rest[b]); if (H.claws.length) rods(H.claws.map(([a, c, r, b]) => ({ b, pts: [rel(a, b), rel(c, b)], r0: r, r1: r * 0.15 })), polar(new THREE.MeshStandardMaterial({ color: "#1c1613", roughness: 0.35, side: 2 }), { key: "claw" }), true);
    if (H.tusks.length) rods(H.tusks.map(([a, m, c, r, b]) => ({ b, pts: [rel(a, b), rel(m, b), rel(c, b)], r0: r, r1: r * 0.42 })), polar(new THREE.MeshPhysicalMaterial({ color: "#e9dcc0", roughness: 0.32, clearcoat: 0.4, side: 2 }), { key: "tusk" }), true);
    if (H.whisk.length) rods(H.whisk.map(([a, c, b]) => ({ b, pts: [rel(a, b), rel(c, b)], r0: H.wr, r1: H.wr * 0.3 })), polar(new THREE.MeshStandardMaterial({ color: H.wcol, roughness: 0.4, side: 2 }), { key: "whisk" }), false);
    this.blinkT = R(1, 4); this.lid = 0; this.shut = 0;
  }
  dispose() { this.g.removeFromParent(); this.sk.dispose(); this.g.traverse((o) => { if (o.material) o.material.dispose(); }); }
  /** 定一个姿势：{ 骨: [滚, 俯, 偏] }，没写的骨头回到自然位置；k 是柔劲（越大越快） */
  pose(P = {}, k = 5) { this.T.fill(0); for (const n in P) { const i = this.ix[n]; if (i == null) continue; const v = P[n]; this.T[i * 3] = v[0]; this.T[i * 3 + 1] = v[1]; this.T[i * 3 + 2] = v[2]; } this.K.fill(k); return this; }
  set(n, r, p, y, k) { const i = this.ix[n]; this.T[i * 3] = r; this.T[i * 3 + 1] = p; this.T[i * 3 + 2] = y; if (k) this.K[i] = k; }
  /** 这一帧额外加上去的摆动（走路的起伏、呼吸），不经过弹簧 */
  add(n, r, p, y) { const i = this.ix[n] * 3; if (i !== i) return; this.O[i] += r; this.O[i + 1] += p; this.O[i + 2] += y; }
  /** 弹簧走一步，再从躯干往外算每根骨头的朝向 */
  spring(dt) {
    const N = Math.max(1, Math.ceil(dt / 0.017)), h = dt / N; for (let s = 0; s < N; s++) { for (let i = 0; i < this.T.length; i++) { const w = this.K[(i / 3) | 0]; this.W[i] += ((this.T[i] - this.C[i]) * w * w - 2 * w * this.W[i]) * h; this.C[i] += this.W[i] * h; } const w = this.rk; for (const k of ["x", "y", "z"]) { this.rw[k] += ((this.rt[k] - this.rc[k]) * w * w - 2 * w * this.rw[k]) * h; this.rc[k] += this.rw[k] * h; } }
    if (this.shut > 0) this.lid = Math.min(1, this.lid + dt * 2.2); else { this.blinkT -= dt; if (this.blinkT < 0) { this.blinkT = R(2, 7); this.bl = 0.24; } if (this.bl > 0) { this.bl -= dt; this.lid = Math.sin(clamp(1 - this.bl / 0.24, 0, 1) * Math.PI); } else this.lid = Math.max(0, this.lid - dt * 3); } for (const l of this.lids) { l.visible = this.lid > 0.03; l.rotation.set(l.userData.s * lerp(-1.5, 0.1, this.lid) * 1, 0, 0); l.rotation.x = l.userData.s * lerp(-0.6, 1.25, this.lid); }
  }
  fk() { // 躯干与头：位置、朝向（都在 g 的坐标里）
    for (let i = 0; i < this.B.length; i++) { const p = this.par[i], q = this.lq[i]; if (!this.free[i]) rpy(q, this.C[i * 3] + this.O[i * 3], this.C[i * 3 + 1] + this.O[i * 3 + 1], this.C[i * 3 + 2] + this.O[i * 3 + 2]); if (p < 0) { this.bq[i].copy(q); this.bp[i].copy(this.off[i]).add(this.rc).add(this.ro); } else { this.bq[i].copy(this.bq[p]).multiply(q); this.bp[i].copy(this.off[i]).multiplyScalar(this.bs[p]).applyQuaternion(this.bq[p]).add(this.bp[p]); } }
  }
  /** 脚要去 t，腿还差多长才够得着（够得着就是 0） */
  short(a, b, c, t) { const ia = this.ix[a], pa = this.par[ia]; _a.copy(this.off[ia]).applyQuaternion(this.bq[pa]).add(this.bp[pa]); return Math.max(0, _a.distanceTo(t) - (this.off[this.ix[b]].length() + this.off[this.ix[c]].length()) * 0.985); }
  /** 抬脚时别抬到大腿根上去：腿至少留出 k 倍腿长，不然膝盖会翻过来 */
  under(a, b, c, t, k = 0.5) { const ia = this.ix[a], pa = this.par[ia]; _a.copy(this.off[ia]).applyQuaternion(this.bq[pa]).add(this.bp[pa]); const l = (this.off[this.ix[b]].length() + (c ? this.off[this.ix[c]].length() : 0)) * k; if (t.y > _a.y - l) t.y = _a.y - l; return t; }
  /** 两节腿反解：a、b、c 三根骨头，t 是脚踝要去的地方（g 坐标），fp 脚掌俯仰，fy 朝向 */
  limb(a, b, c, t, fp = 0, fy = 0, fr = 0) {
    const ia = this.ix[a], ib = this.ix[b], ic = this.ix[c], pa = this.par[ia], bs = this.bs[ia]; const S = _a.copy(this.off[ia]).multiplyScalar(this.bs[pa]).applyQuaternion(this.bq[pa]).add(this.bp[pa]); const u1 = _x.copy(this.off[ib]), u2 = this.off[ic], l1 = u1.length() * bs, l2 = u2.length() * bs; const d = _b.copy(t).sub(S); let D = d.length(); D = clamp(D, Math.abs(l1 - l2) * 1.02, (l1 + l2) * 0.9985); d.normalize();
    const n = _c.copy(AZ).applyQuaternion(this.bq[pa]); n.addScaledVector(d, -n.dot(d)).normalize(); const k = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), side = Math.sign(u1.x * u2.y - u1.y * u2.x) || 1; /* 自然站姿时膝肘往哪边弯，就还往哪边弯 */
    const d1 = _d.copy(d).applyAxisAngle(n, side * k), Q1 = frame(_q, u1, d1, n), knee = _x.copy(d1).multiplyScalar(l1).add(S); this.lq[ia].copy(_q2.copy(this.bq[pa]).invert()).multiply(Q1); this.bq[ia].copy(Q1); this.bp[ia].copy(S);
    const d2 = _d.copy(S).addScaledVector(d, D).sub(knee).normalize(), Q2 = frame(_q, _a.copy(u2), d2, n); this.lq[ib].copy(_q2.copy(this.bq[ia]).invert()).multiply(Q2); this.bq[ib].copy(Q2); this.bp[ib].copy(knee); rpy(_q, fr, fp, fy); this.lq[ic].copy(_q2.copy(this.bq[ib]).invert()).multiply(_q); this.bq[ic].copy(_q); this.bp[ic].copy(_x.copy(d2).multiplyScalar(l2).add(knee)); this.free[ia] = this.free[ib] = this.free[ic] = 1;
  }
  /** 一节短腿（企鹅）：腿朝着脚伸过去，脚就落在 t */
  leg1(a, c, t, fp = 0, k = 1) { const ia = this.ix[a], ic = this.ix[c], pa = this.par[ia]; if (k < 1) { t.lerpVectors(this.bp[ic], t, k); this.fq ||= Q(); this.fq.copy(this.bq[ic]); } const S = _a.copy(this.off[ia]).applyQuaternion(this.bq[pa]).add(this.bp[pa]), d = _b.copy(t).sub(S), n = _c.copy(AZ).applyQuaternion(this.bq[pa]), l = d.length(); if (l < 1e-4) return; const L0 = this.off[ic].length(), hx = Math.hypot(d.x, d.z), hm = L0 * 0.9; if (hx > hm) { d.x *= hm / hx; d.z *= hm / hx; } if (d.y > -L0 * 0.55) d.y = -L0 * 0.55; t.copy(S).add(d); d.normalize(); n.addScaledVector(d, -n.dot(d)).normalize(); const Q1 = frame(_q, this.off[ic], d, n); this.bq[ia].copy(Q1); this.bp[ia].copy(S); this.lq[ia].copy(_q2.copy(this.bq[pa]).invert()).multiply(Q1); (this.mv ||= {})[ic] ||= V(); this.move[ic] = this.mv[ic].copy(t).sub(S).applyQuaternion(_q2.copy(this.bq[ia]).invert()); rpy(_q, 0, fp, 0); if (k < 1) _q.copy(this.fq.slerp(_q, k)); this.lq[ic].copy(_q2.copy(this.bq[ia]).invert()).multiply(_q); this.bq[ic].copy(_q); this.bp[ic].copy(t); this.free[ia] = this.free[ic] = 1; }
  /** 写回骨骼 */
  apply() { for (let i = 0; i < this.B.length; i++) { const b = this.B[i]; const sf = this.soft[i]; if (sf > 0) { b.quaternion.rotateTowards(this.lq[i], sf); this.soft[i] = 0; } else b.quaternion.copy(this.lq[i]); if (this.par[i] < 0) b.position.copy(this.bp[i]); else if (this.move) b.position.copy(this.move[i] || this.off[i]); b.scale.setScalar(this.bs[i]); } this.O.fill(0); this.ro.set(0, 0, 0); }
  /** 骨头上的一点在世界里的位置 */
  at(n, x = 0, y = 0, z = 0, out = V()) { const b = this.B[this.ix[n]]; b.updateWorldMatrix(true, false); return b.localToWorld(out.set(x, y, z)); }
}
const _f = new THREE.Matrix4(), _g2 = new THREE.Matrix4(), _h = V(), _i = V(), _j = V(), _q4 = Q();
/** 把「静止时朝 u、转轴朝左」的骨头转成「朝 d、转轴朝 n」 */
function frame(out, u, d, n) { const y0 = _h.copy(u).normalize(), z0 = _i.copy(AZ).addScaledVector(y0, -AZ.dot(y0)).normalize(), x0 = _j.crossVectors(y0, z0); _f.makeBasis(x0, y0, z0); const x1 = _h.crossVectors(d, n); _g2.makeBasis(x1, d, n); _q4.setFromRotationMatrix(_f).invert(); return out.setFromRotationMatrix(_g2).multiply(_q4); }
