// 白鲸：一整条连续的身子，尾巴上下摆，脖子能弯
import * as THREE from "three";
import { sea } from "./corals.js";

const A = new URL("../assets/polar/", import.meta.url).href, TL = new THREE.TextureLoader();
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
    const m = sea(new THREE.MeshPhysicalMaterial({ map: bt, color: 0xe9eef0, vertexColors: true, roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.4 }), { key: "beluga", poly: 0, wear: 0 }), b = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => { b(s, r); Object.assign(s.uniforms, this.u); s.vertexShader = "attribute vec2 aF; uniform float uPh, uTurn, uNod, uJaw;\n" + s.vertexShader.replace("transformed += sw * aA * 0.09 * uSway;", "float k = clamp((1.0 - position.x) / 3.3, 0.0, 1.05), w = uPh - k * 2.4, am = 0.015 + 0.42 * pow(k, 2.3); transformed.y += sin(w) * am * (1.0 - aF.x); transformed.x += cos(w) * am * 0.5 * position.y; transformed.z += uTurn * (k * k * 1.5 + 0.35 * pow(max(0.0, position.x - 0.9), 2.0)); float hd = max(0.0, position.x - 1.05); transformed.y += uNod * hd * hd; transformed.y -= uJaw * aF.y * 0.13 * max(0.0, position.x - 1.55); float fr = max(0.0, abs(position.z) - 0.30) * aF.x; transformed.y += fr * (0.35 * sin(uPh * 0.5 + 0.8) + 0.12); transformed.x += fr * 0.16 * cos(uPh * 0.5);"); }; m.customProgramCacheKey = () => "sea-beluga1";
    this.obj = new THREE.Group(); this.mesh = new THREE.Mesh(bg, m); this.obj.add(this.mesh); const em = new THREE.MeshPhysicalMaterial({ color: 0x0b0908, roughness: 0.12, clearcoat: 1, envMapIntensity: 1.4 }); for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.021, 16, 12), em); e.position.set(1.625, 0.02, s * 0.222); this.mesh.add(e); } this.obj.scale.setScalar(size); this.mesh.frustumCulled = false; scene.add(this.obj); this.pos = V(id ? 1.8 : -1.6, id ? 4.1 : 2.7, id ? -2.4 : -0.6); this.yaw = id ? Math.PI : 0; this.pitch = 0; this.roll = 0; this.v = 0.5; this.to = V(1, 3, -1); this.hold = 0;
  }
  /** 吻端的世界坐标 */
  nose(out = V()) { return out.set(1.93 * this.size, -0.03 * this.size, 0).applyEuler(_e.set(this.roll, this.yaw, this.pitch, "YZX")).add(this.pos); }
  /** 小的贴着大的游：始终在妈妈身侧，靠观众这一边；妈妈掉头时从肚子底下换过去 */
  beside(M, dt) {
    const S = M.size, zs = Math.cos(M.yaw); if (this.sd == null) this.sd = this.sw = zs >= 0 ? 1 : -1; if (zs * this.sw < -0.45) this.sw = -this.sw; this.sd += Math.max(-dt * 0.8, Math.min(dt * 0.8, this.sw - this.sd));
    const lat = this.sd * 0.98 * S, up = (-0.16 - 0.95 * (1 - this.sd * this.sd)) * S, fw = (0.34 + 0.06 * Math.sin(this.u.uPh.value * 0.23)) * S, c = Math.cos(M.yaw), n = Math.sin(M.yaw), cp = Math.cos(M.pitch), sp = Math.sin(M.pitch);
    _q.set(M.pos.x + c * cp * fw + n * lat, M.pos.y + sp * fw + up + 0.03 * S * Math.sin(this.u.uPh.value * 0.31), M.pos.z - n * cp * fw + c * lat); if (this.far0 == null) { this.pos.copy(_q); this.yaw = M.yaw; this.far0 = 1; }
    const k = Math.min(1, dt * 3.2), d = Math.atan2(Math.sin(M.yaw - this.yaw), Math.cos(M.yaw - this.yaw)); this.pos.lerp(_q, k); this.yaw += d * Math.min(1, dt * 3); this.pitch += (M.pitch - this.pitch) * Math.min(1, dt * 2.5); this.roll += (M.roll - this.roll) * Math.min(1, dt * 2); this.u.uTurn.value += (-d * 0.6 - this.u.uTurn.value) * Math.min(1, dt * 2.5); this.v = M.v; this.u.uPh.value += dt * (2.1 + M.v * 3.6); this.u.uNod.value += (0.08 * Math.sin(this.u.uPh.value * 0.17) - this.u.uNod.value) * Math.min(1, dt * 2);
    this.obj.position.copy(this.pos); this.obj.rotation.set(this.roll, this.yaw, this.pitch, "YZX");
  }
  update(dt, near = 0) { // 朝 to 游；near：吻端离目标多远就停
    const n = this.nose(_q), dx = this.to.x - n.x, dy = this.to.y - n.y, dz = this.to.z - n.z, L = Math.hypot(dx, dy, dz) || 1; const fx = this.to.x - this.pos.x, fz = this.to.z - this.pos.z, want = Math.atan2(-fz, fx); let d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); const tr = Math.max(-1, Math.min(1, d * 1.4)) * 1.15; this.yaw += tr * dt; this.u.uTurn.value += (-tr * 0.42 - this.u.uTurn.value) * Math.min(1, dt * 2.5); this.roll += (-tr * 0.22 - this.roll) * Math.min(1, dt * 2);
    const al = Math.max(0.12, Math.cos(d)), sp = 0.62; this.v += (sp * al - this.v) * Math.min(1, dt * 1.6); const pt = Math.max(-0.5, Math.min(0.5, Math.atan2(dy, Math.hypot(dx, dz) + 0.5))) * (L > 0.2 ? 1 : 0.3); this.pitch += (pt - this.pitch) * Math.min(1, dt * 1.8); _q.set(Math.cos(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.sin(this.yaw) * Math.cos(this.pitch)); if (near) { // 白鲸能倒着游、侧着挪：把嘴尖慢慢凑过去，不用绕大圈
      const m = Math.max(0, L - near), v = Math.min(1.25, m * 1.7), k = this.ap = (this.ap || 0) + (v - (this.ap || 0)) * Math.min(1, dt * 2.4); this.pos.x += (dx / L) * k * dt; this.pos.y += (dy / L) * k * dt; this.pos.z += (dz / L) * k * dt; this.v = Math.max(0.15, k * 0.8); } else { this.ap = 0; this.pos.addScaledVector(_q, this.v * dt); } this.u.uPh.value += dt * (1.5 + this.v * 2.4); this.u.uNod.value += (0.10 * Math.sin(performance.now() / 1700 + this.id * 2) - this.u.uNod.value) * Math.min(1, dt * 2); this.u.uJaw.value += ((this.bite > 0 ? 1 : 0) - this.u.uJaw.value) * Math.min(1, dt * 9); this.bite = Math.max(0, (this.bite || 0) - dt); this.obj.position.copy(this.pos); this.obj.rotation.set(this.roll, this.yaw, this.pitch, "YZX"); return L;
  }
}
