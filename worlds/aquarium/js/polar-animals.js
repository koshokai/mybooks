// 极地动物：雪地上的（预先渲染的动作图集，按近大远小摆在实景照片里）和水里的（白鲸，实时模型）
import * as THREE from "three";
import { sea } from "./corals.js";

const A = new URL("../assets/polar/", import.meta.url).href, TL = new THREE.TextureLoader(), cache = {};
export let META = null;
export const preMeta = () => (META ? Promise.resolve(META) : fetch(A + "meta.json").then((r) => r.json()).then((j) => (META = j)));
/** 贴图里存的就是屏幕上看到的颜色，合成时不再换算 */
export function img(n) { return (cache[n] ||= TL.loadAsync(A + n + ".webp").then((t) => { t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; return t; })); }
export function drop(n) { const p = cache[n]; if (p) { delete cache[n]; p.then((t) => t.dispose()); } }

/* ---------------- 雪地画面：背景照片 + 动物，先画到一张画布上 ---------------- */
const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const quad = new THREE.PlaneGeometry(1, 1);
export const PW = 1700, PH = 1156;
export function plateMat(map, mask) {
  return new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { m: { value: map }, k: { value: mask || null }, on: { value: mask ? 1 : 0 }, t: { value: 0 } }, vertexShader: VS, fragmentShader: `uniform sampler2D m, k; uniform float on, t; varying vec2 vUv;
    void main(){ vec2 u = vUv; float w = 0.0; if (on > 0.5) { w = texture2D(k, u).r; float d = 0.35 + 1.4 * (1.0 - u.y); vec2 q = vec2(u.x * 46.0, u.y * 120.0) / d; u += w * d * 0.0016 * vec2(sin(q.y * 1.7 + t * 1.3) + sin(q.x + q.y * 0.6 - t * 0.9), 0.8 * sin(q.x * 1.3 - t * 1.1 + q.y)); }
      vec3 c = texture2D(m, u).rgb; if (on > 0.5) c += w * 0.05 * max(0.0, sin(vUv.x * 210.0 + t * 1.7) * sin(vUv.y * 390.0 - t * 2.3)) * c.b; gl_FragColor = vec4(c, 1.0); }` });
}
function sprMat() {
  return new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { m: { value: null }, g: { value: new THREE.Vector2(1, 1) }, f: { value: new THREE.Vector3() }, a: { value: 1 }, lit: { value: 1 } }, vertexShader: VS, fragmentShader: `uniform sampler2D m; uniform vec2 g; uniform vec3 f; uniform float a, lit; varying vec2 vUv;
    vec4 fr(float i){ vec2 c = vec2(mod(i, g.x), floor(i / g.x + 0.001)); vec2 u = (c + vec2(clamp(vUv.x, 0.003, 0.997), clamp(1.0 - vUv.y, 0.004, 0.996))) / g; vec4 t = texture2D(m, vec2(u.x, 1.0 - u.y)); t.rgb *= t.a; return t; }
    void main(){ vec4 c = mix(fr(f.x), fr(f.y), f.z); c.rgb *= lit; gl_FragColor = c * a; }` });
}
export class Prop { // 单张图：冰块、小鱼
  constructor(scene, map, w, h) { const m = (this.m = new THREE.Mesh(quad, sprMat())); m.material.uniforms.m.value = map; this.w = w; this.h = h; scene.add(m); }
  put(x, y, s, rot = 0, a = 1) { const m = this.m; m.position.set(x, -y, 0); m.scale.set(this.w * s, this.h * s, 1); m.rotation.z = rot; m.material.uniforms.a.value = a; m.renderOrder = 10 + y; }
  off() { this.m.removeFromParent(); this.m.material.dispose(); }
}
/** 每个动作怎么播：in 走到哪一帧，loop 在哪几帧之间来回，hold 停多久，之后倒放回到站姿 */
const PLAY = { bear: { look: { a: 5, l: [5, 5], hold: 1.8, fps: 4.5 }, eat: { a: 11, l: [11, 15], hold: 4, fps: 12 } }, penguin: { look: { cyc: 1, fps: 3.5 }, preen: { a: 5, l: [5, 10], hold: 4.4, fps: 5.5 }, eat: { a: 7, l: [8, 16], hold: 1.5, fps: 14 } }, seal: { look: { a: 5, l: [5, 5], hold: 3.2, fps: 4.5 }, banana: { a: 5, l: [5, 10], hold: 4.5, fps: 5 }, eat: { a: 5, l: [5, 16], hold: 1.8, fps: 13 } } };
const WALK = { bear: { T: 1.45, v: 0.656 }, penguin: { T: 0.86, v: 0.13 } };
export class Actor {
  constructor(scene, kind, x, y, o = {}) {
    this.kind = kind; this.M = META[kind]; this.x = x; this.y = y; this.dir = o.dir || 1; this.rot = o.rot || 0; this.size = o.size || 1; this.fix = o.s; this.g = new THREE.Group(); scene.add(this.g); this.q = [0, 1].map(() => { const m = new THREE.Mesh(quad, sprMat()); m.visible = false; this.g.add(m); return m; }); this.clip = "look"; this.fr = 0; this.f2 = 0; this.mx = 0; this.st = "rest"; this.t = 0; this.wait = Math.random() * 2; this.fade = 1; this.prev = null; this.ph = Math.random() * 6; this.lit = o.lit || 1; this.done = null;
  }
  async load() { this.tx = {}; await Promise.all(Object.keys(this.M.clips).map(async (c) => { try { this.tx[c] = await img(this.kind + "-" + c); } catch {} })); if (!this.tx[this.clip]) this.clip = Object.keys(this.tx)[0]; return this; }
  /** 脚下位置决定大小：离地平线越远越大 */
  get s() { return (this.fix || (this.y - this.M.hy) / (this.M.y0 - this.M.hy)) * this.size; }
  play(c, done, hold) { if (!this.tx || !this.tx[c] || this.clip === c && this.st === "play") { done && done(); return; } this.swap(c); this.st = "play"; this.t = 0; this.stage = 0; this.done = done || null; this.hold = hold; }
  swap(c) { if (!this.tx || !this.tx[c]) return; if (this.clip !== c) { this.prev = { c: this.clip, f: this.fr, g: this.f2, m: this.mx }; this.fade = 0; } this.clip = c; }
  go(x, y, done) { if (!this.tx || !this.tx.walk) { done && done(); return; } this.to = { x, y }; this.dir = x >= this.x ? 1 : -1; this.swap("walk"); this.st = "walk"; this.done = done || null; }
  rest() { this.swap("look"); this.st = "rest"; this.fr = this.f2 = 0; this.mx = 0; this.wait = 1.5 + Math.random() * 3; }
  end() { const d = this.done; this.done = null; this.rest(); d && d(); }
  /** 身上某点的画面坐标：f 向前、u 向上，单位米 */
  at(f, u) { const k = this.M.k * this.s, c = Math.cos(this.rot), n = Math.sin(this.rot), X = f * this.dir * k, Y = u * k; return { x: this.x + X * c - Y * n, y: this.y - (X * n + Y * c) }; }
  hit(px, py) { const c = this.M.clips[this.clip], k = this.M.k * this.s, dx = (px - this.x) * this.dir / k, dy = (this.y - py) / k; return dx > c.ox + c.w * 0.08 && dx < c.ox + c.w * 0.95 && dy > -0.1 && dy < c.oy + c.h; }
  update(dt) {
    this.t += dt; this.fade = Math.min(1, this.fade + dt * 6); const P = PLAY[this.kind][this.clip];
    if (this.st === "walk") { const w = WALK[this.kind], n = this.M.clips.walk.n; this.ph = (this.ph + dt / w.T) % 1; const f = this.ph * n; this.fr = Math.floor(f) % n; this.f2 = (this.fr + 1) % n; this.mx = f - Math.floor(f); const st = (w.v / w.T) * this.M.k * this.s * dt, dx = this.to.x - this.x, dy = this.to.y - this.y, L = Math.hypot(dx, dy * 2.2); if (L <= st * 1.5) { this.end(); } else { this.x += (dx / L) * st; this.y += (dy / L) * st; } }
    else if (this.st === "play") { const f = this.t * P.fps; let v;
      if (P.cyc) { v = f; if (v >= this.M.clips[this.clip].n) { this.end(); v = 0; } }
      else if (this.stage === 0) { const u = Math.min(1, f / P.a); v = P.a * u * u * (3 - 2 * u); if (u >= 1) { this.stage = 1; this.t = 0; } }
      else if (this.stage === 1) { const [a, b] = P.l; v = b > a ? a + ((f * 0.8) % (b - a)) : a; if (this.t > (this.hold || P.hold) && (b === a || v - a < 1)) { this.stage = 2; this.t = 0; } }
      else { const u = Math.min(1, f / P.a); v = P.a * (1 - u * u * (3 - 2 * u)); if (u >= 1) { this.end(); v = 0; } }
      const n = this.M.clips[this.clip].n; v = Math.min(n - 1, Math.max(0, v)); if (this.st === "play") { this.fr = Math.floor(v); this.f2 = Math.min(n - 1, this.fr + 1); this.mx = v - this.fr; } }
    this.draw(0, this.clip, this.fr, this.f2, this.mx, 1); if (this.prev && this.fade < 1) this.draw(1, this.prev.c, this.prev.f, this.prev.g, this.prev.m, 1 - this.fade); else this.q[1].visible = false;
    this.g.position.set(this.x, -this.y, 0); this.g.rotation.z = this.rot; for (const q of this.q) q.renderOrder = 10 + this.y;
  }
  draw(i, clip, f, g, m, a) { const q = this.q[i], c = this.M.clips[clip], k = this.M.k * this.s, u = q.material.uniforms, br = 1 + 0.005 * Math.sin(performance.now() / 900 + this.ph * 6); q.visible = !!this.tx; if (!this.tx) return; u.m.value = this.tx[clip]; u.g.value.set(c.cols, c.rows); u.f.value.set(f, g, m); u.a.value = a; u.lit.value = this.lit; q.position.set(this.dir * (c.ox + c.w / 2) * k, (c.oy + (c.h * br) / 2) * k, 0); q.scale.set(this.dir * c.w * k, c.h * br * k, 1); }
  get looking() { return this.st === "play" && this.clip === "look" && this.stage === 1; }
}

/* ---------------- 白鲸 ---------------- */
let bg = null, bt = null;
export function preBeluga() {
  return Promise.all([bg || fetch(A + "beluga.bin").then((r) => r.arrayBuffer()).then((b) => { const hl = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))); let o = 4 + hl; const pad = (x) => x + ((4 - (x % 4)) % 4), P = new Int16Array(b, o, H.n * 3); o += pad(H.n * 6); const UV = new Uint16Array(b, o, H.n * 2); o += pad(H.n * 4); const I = new Uint16Array(b, o, H.i); o += pad(H.i * 2); const N = new Int8Array(b, o, H.n * 3); o += pad(H.n * 3); const F = new Uint8Array(b, o, H.n * 2);
    const n = H.n, p = new Float32Array(n * 3), nn = new Float32Array(n * 3), uv = new Float32Array(n * 2), f = new Float32Array(n * 2), c = new Float32Array(n * 4).fill(1), z = new Float32Array(n); for (let i = 0; i < n * 3; i++) { p[i] = (P[i] / 32767) * H.s; nn[i] = N[i] / 127; } for (let i = 0; i < n * 2; i++) { uv[i] = UV[i] / 65535; f[i] = F[i] / 255; } const g = new THREE.BufferGeometry(), at = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s)); at("position", p, 3); at("normal", nn, 3); at("uv", uv, 2); at("color", c, 4); at("aF", f, 2); at("aA", z, 1); at("aB", z, 1); g.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); bg = g; }),
  bt || TL.loadAsync(A + "beluga-c.webp").then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; bt = t; })]);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z), _q = V(), _e = new THREE.Euler();
export class Beluga {
  constructor(scene, size = 0.55, id = 0) {
    this.size = size; this.id = id; this.u = { uPh: { value: id * 2.1 }, uTurn: { value: 0 }, uNod: { value: 0 }, uJaw: { value: 0 } };
    const m = sea(new THREE.MeshPhysicalMaterial({ map: bt, color: 0xa9b4b8, vertexColors: true, roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.4 }), { key: "beluga", poly: 0, wear: 0 }), b = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => { b(s, r); Object.assign(s.uniforms, this.u); s.vertexShader = "attribute vec2 aF; uniform float uPh, uTurn, uNod, uJaw;\n" + s.vertexShader.replace("transformed += sw * aA * 0.09 * uSway;", "float k = clamp((1.0 - position.x) / 3.3, 0.0, 1.05), w = uPh - k * 2.4, am = 0.015 + 0.42 * pow(k, 2.3); transformed.y += sin(w) * am * (1.0 - aF.x); transformed.x += cos(w) * am * 0.5 * position.y; transformed.z += uTurn * (k * k * 1.5 + 0.35 * pow(max(0.0, position.x - 0.9), 2.0)); float hd = max(0.0, position.x - 1.05); transformed.y += uNod * hd * hd; transformed.y -= uJaw * aF.y * 0.13 * max(0.0, position.x - 1.55); float fr = max(0.0, abs(position.z) - 0.30) * aF.x; transformed.y += fr * (0.35 * sin(uPh * 0.5 + 0.8) + 0.12); transformed.x += fr * 0.16 * cos(uPh * 0.5);"); }; m.customProgramCacheKey = () => "sea-beluga1";
    this.obj = new THREE.Group(); this.mesh = new THREE.Mesh(bg, m); this.obj.add(this.mesh); const em = new THREE.MeshPhysicalMaterial({ color: 0x0b0908, roughness: 0.12, clearcoat: 1, envMapIntensity: 1.4 }); for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.021, 16, 12), em); e.position.set(1.625, 0.02, s * 0.222); this.mesh.add(e); } this.obj.scale.setScalar(size); this.mesh.frustumCulled = false; scene.add(this.obj); this.pos = V(id ? 1.8 : -1.6, id ? 4.1 : 2.7, id ? -2.4 : -0.6); this.yaw = id ? Math.PI : 0; this.pitch = 0; this.roll = 0; this.v = 0.5; this.to = V(1, 3, -1); this.hold = 0;
  }
  /** 吻端的世界坐标 */
  nose(out = V()) { return out.set(1.93 * this.size, -0.03 * this.size, 0).applyEuler(_e.set(this.roll, this.yaw, this.pitch, "YZX")).add(this.pos); }
  update(dt, near = 0) { // 朝 to 游；near：吻端离目标多远就停
    const n = this.nose(_q), dx = this.to.x - n.x, dy = this.to.y - n.y, dz = this.to.z - n.z, L = Math.hypot(dx, dy, dz) || 1; const fx = this.to.x - this.pos.x, fz = this.to.z - this.pos.z, want = Math.atan2(-fz, fx); let d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); const tr = Math.max(-1, Math.min(1, d * 1.4)) * 1.15; this.yaw += tr * dt; this.u.uTurn.value += (-tr * 0.42 - this.u.uTurn.value) * Math.min(1, dt * 2.5); this.roll += (-tr * 0.22 - this.roll) * Math.min(1, dt * 2);
    const al = Math.max(0.12, Math.cos(d)), sp = 0.62; this.v += (sp * al - this.v) * Math.min(1, dt * 1.6); const pt = Math.max(-0.5, Math.min(0.5, Math.atan2(dy, Math.hypot(dx, dz) + 0.5))) * (L > 0.2 ? 1 : 0.3); this.pitch += (pt - this.pitch) * Math.min(1, dt * 1.8); _q.set(Math.cos(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.sin(this.yaw) * Math.cos(this.pitch)); if (near) { // 白鲸能倒着游、侧着挪：把嘴尖慢慢凑过去，不用绕大圈
      const m = Math.max(0, L - near), v = Math.min(1.25, m * 1.7), k = this.ap = (this.ap || 0) + (v - (this.ap || 0)) * Math.min(1, dt * 2.4); this.pos.x += (dx / L) * k * dt; this.pos.y += (dy / L) * k * dt; this.pos.z += (dz / L) * k * dt; this.v = Math.max(0.15, k * 0.8); } else { this.ap = 0; this.pos.addScaledVector(_q, this.v * dt); } this.u.uPh.value += dt * (1.5 + this.v * 2.4); this.u.uNod.value += (0.10 * Math.sin(performance.now() / 1700 + this.id * 2) - this.u.uNod.value) * Math.min(1, dt * 2); this.u.uJaw.value += ((this.bite > 0 ? 1 : 0) - this.u.uJaw.value) * Math.min(1, dt * 9); this.bite = Math.max(0, (this.bite || 0) - dt); this.obj.position.copy(this.pos); this.obj.rotation.set(this.roll, this.yaw, this.pitch, "YZX"); return L;
  }
}
