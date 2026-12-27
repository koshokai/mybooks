// 寄居蟹、海星、海胆、螺壳：潮池里的小动物
import * as THREE from "three";
import { Geo, U, rng, noise3, fbm3, col, clamp, lerp, smooth } from "./gfx.js";
import { sea, tube } from "./corals.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z), L3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/* ---------------- 螺壳：对数螺线放样 ---------------- */
export const SHELLS = [
  { id: "turban", n: "蝾螺壳", turns: 4.2, w: 2.05, tr: 1.25, ap: 0.98, rib: 9, ra: 0.035, c: ["#4c4a30", "#a39470", "#5c3a28"] },
  { id: "moon", n: "玉螺壳", turns: 3.6, w: 2.7, tr: 0.62, ap: 1.08, rib: 0, ra: 0, c: ["#94714e", "#cdb898", "#5f4636"] },
  { id: "whelk", n: "蛾螺壳", turns: 5.2, w: 1.75, tr: 1.9, ap: 0.9, rib: 13, ra: 0.05, c: ["#988068", "#c6b69c", "#7a4c36"] },
  { id: "top", n: "马蹄螺壳", turns: 5, w: 1.7, tr: 1.5, ap: 0.86, rib: 0, ra: 0, c: ["#a89c90", "#cfc4b2", "#7e4644"] },
];
const shellCache = {};
export function shellGeo(i) {
  if (shellCache[i]) return shellCache[i]; const S = SHELLS[i], g = new Geo(), N = 420, M = 56, [c0, c1, c2] = S.c.map(col), k = Math.log(S.w) / (Math.PI * 2);
  const tot = S.turns * Math.PI * 2, rMax = 1; const at = (th) => rMax * Math.exp(k * (th - tot));
  g.grid(N, M, (u, v) => { const th = u * tot, R = at(th), a = v * Math.PI * 2, rr = R * 0.5 * S.ap, rib = S.rib ? 1 + S.ra * Math.pow(0.5 + 0.5 * Math.cos(th * S.rib), 3) * 2 : 1, sp = 1 + 0.018 * Math.cos(a * 11); const lip = u > 0.97 ? 1 + (u - 0.97) * 4 : 1;
    const q = R * 0.5 + Math.cos(a) * rr * rib * sp * lip * 0.98, y = -S.tr * R + Math.sin(a) * rr * rib * sp * lip * (S.id === "whelk" ? 1.25 : 1); const n = fbm3(Math.cos(th) * q * 5, y * 5, Math.sin(th) * q * 5, 3, i * 9 + 2); let c = L3(c0, c1, smooth(-0.35, 0.5, Math.sin(a * 5 + n * 3) * 0.5 + n)); const st = smooth(0.35, 0.75, Math.sin(th * (S.rib || 7) + n * 4 + a)); c = L3(c, c2, st * 0.55); c = L3(c, [0.03, 0.02, 0.02], smooth(0.965, 1, u) * smooth(0.2, 0.9, -Math.cos(a)) * 0.6); return { p: [Math.cos(th) * q, y + S.tr * 0.72, Math.sin(th) * q], c }; });
  const n0 = g.n; { const R = at(tot), rr = R * 0.5 * S.ap, cx = R * 0.5, cy = -S.tr * R + S.tr * 0.72; const m = g.v(Math.cos(tot - 0.5) * cx * 0.9, cy, Math.sin(tot - 0.5) * cx * 0.9, [0.015, 0.01, 0.012]); for (let j = 0; j <= M; j++) { const a = (j / M) * 6.2832, q = cx + Math.cos(a) * rr; g.v(Math.cos(tot) * q, cy + Math.sin(a) * rr * (S.id === "whelk" ? 1.25 : 1), Math.sin(tot) * q, L3(c1, [0.3, 0.16, 0.12], 0.5)); } for (let j = 0; j < M; j++) g.t(m, m + 1 + j, m + 2 + j); void n0; }
  const geo = g.build(); return (shellCache[i] = geo);
}
let shellMat = null; export const SHELLM = () => (shellMat ||= sea(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.68, clearcoat: 0.12, clearcoatRoughness: 0.4, side: THREE.DoubleSide, envMapIntensity: 0.4 }), { key: "shell", wear: 2.6 }));
export function makeShell(type, size) { const g = new THREE.Group(), m = new THREE.Mesh(shellGeo(type), SHELLM()); m.scale.setScalar(size * 0.36); m.castShadow = m.receiveShadow = true; m.rotation.set(1.15, 0.2, -0.75); g.add(m); g.userData = { type, size, mesh: m }; return g; }

/* ---------------- 寄居蟹身体 ---------------- */
// 每个顶点：aH = 髋关节位置，aL = (步态相位, 左右, 沿肢体 0–1, 类型 0 身体 / 1 步足 / 2 螯 / 3 触角眼柄)
function limb(g, H, L, hip, joints, r, c, tag, o = {}) { const s0 = g.n, pts = joints.map((p) => V(...p)); const fine = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 4; k++) fine.push(pts[i].clone().lerp(pts[i + 1], k / 4)); fine.push(pts[pts.length - 1]); const J = pts.length - 1;
  tube(g, fine, (s) => { const q = s * J, f = q - Math.floor(q); return r(s) * (1 - 0.24 * Math.exp(-Math.pow(Math.min(f, 1 - f) * 7, 2)) * (s > 0.04 && s < 0.96 ? 1 : 0)); }, (s, k) => c(s, k), { sides: o.sides || 12 }); if (o.hair) for (let i = 0; i < o.hair; i++) { const s = 0.12 + 0.84 * ((i * 0.618) % 1), q = s * (fine.length - 1), a = fine[Math.floor(q)], b = fine[Math.min(fine.length - 1, Math.floor(q) + 1)], p = a.clone().lerp(b, q % 1), an = i * 2.4, rr = r(s) * 0.85, d = V(Math.cos(an) * 0.5, Math.sin(an), Math.cos(an * 1.7) * 0.6).normalize(), l = 0.018 + 0.022 * ((i * 0.37) % 1); tube(g, [p.clone().addScaledVector(d, rr), p.clone().addScaledVector(d, rr + l).add(V(0.008, -0.004, 0))], (e) => 0.0022 * (1 - e * 0.8), () => [0.16, 0.10, 0.06], { sides: 3, cap: false }); } for (let i = s0; i < g.n; i++) { H.push(...hip); const p = g.P, x = p[i * 3] - hip[0], z = p[i * 3 + 2] - hip[2]; L.push(tag[0], tag[1], clamp(Math.hypot(x, z) / 0.7, 0, 1), tag[2]); } }
let crabG = null;
export function crabGeo() {
  if (crabG) return crabG; const g = new Geo(), H = [], L = [], red = col("#8f3b22"), deep = col("#4c1c13"), pale = col("#c49a78"), dark = col("#120e0c"), blue = col("#4c5a6c");
  const mark = (s0, tag, hip = [0, 0, 0]) => { for (let i = s0; i < g.n; i++) { H.push(...hip); L.push(tag[0], tag[1], 0, tag[2]); } };
  // 头胸甲
  let s0 = g.n; g.grid(26, 22, (u, v) => { const t = u, a = v * 6.2832, w = 0.17 * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * t)), 0.62), h = w * 0.72; const n = noise3(t * 9, Math.cos(a) * 3, Math.sin(a) * 3, 4); return { p: [0.26 - t * 0.46, 0.17 + Math.sin(a) * h + 0.03 * Math.sin(t * 3), Math.cos(a) * w], c: L3(L3(red, pale, smooth(0.1, 0.6, n) * 0.5), deep, smooth(0.2, -0.7, Math.sin(a)) * 0.7) }; }); mark(s0, [0, 0, 0]);
  // 柔软的腹部（平时藏在壳里）
  s0 = g.n; { const pts = []; for (let i = 0; i <= 14; i++) { const s = i / 14; pts.push(V(-0.18 - 0.34 * s + 0.08 * s * s, 0.2 + 0.12 * Math.sin(s * 3.1), 0.2 * s * s)); } tube(g, pts, (s) => 0.125 * (1 - s * 0.66), (s) => L3(col("#b98672"), col("#8c5a5c"), s + 0.1 * Math.sin(s * 40)), { sides: 12 }); } mark(s0, [0, 0, 4]);
  for (const sd of [1, -1]) {
    // 步足两对
    for (let i = 0; i < 2; i++) { const hip = [0.1 - i * 0.13, 0.13, sd * 0.12], a = i ? -0.55 : 0.4, dx = Math.sin(a), dz = Math.cos(a) * sd; const j = [[0, 0, 0], [0.16, 0.11, 0], [0.34, 0.1, 0], [0.5, -0.05, 0], [0.62, -0.145, 0]].map(([r, y]) => [hip[0] + dx * r + (i ? -0.03 : 0.05) * r, hip[1] + y, hip[2] + dz * r]); limb(g, H, L, hip, j, (s) => 0.04 * (1 - s * 0.72) + 0.004, (s) => (s > 0.9 ? dark : L3(L3(red, deep, smooth(0.0, 0.3, s) * 0.3), pale, 0.7 * Math.pow(0.5 + 0.5 * Math.cos(s * 25), 5))), [(i + (sd > 0 ? 0 : 1)) * Math.PI, sd, 1], { hair: 90 }); }
    // 螯足：左边更大
    const K = sd > 0 ? 1.25 : 0.92, hip = [0.22, 0.13, sd * 0.09]; limb(g, H, L, hip, [[0.22, 0.13, sd * 0.09], [0.32, 0.17, sd * 0.2], [0.45, 0.13, sd * 0.19]], (s) => 0.042 * K * (0.85 + 0.35 * s), () => red, [0, sd, 2], { hair: 30 });
    s0 = g.n; const cx = 0.45, cy = 0.13, cz = sd * 0.185; for (const [fl, b] of [[1, 0], [0, 1]]) g.grid(16, 14, (u, v) => { const a = v * 6.2832, len = (b ? 0.17 : 0.3) * K, prof = b ? 0.034 * Math.pow(1 - u, 0.6) + 0.004 : (u < 0.55 ? 0.068 * Math.sin(0.55 + u * 2.6) : 0.068 * Math.sin(0.55 + 0.55 * 2.6) * Math.pow(1 - (u - 0.55) / 0.45, 0.65)) + 0.003; const w = prof * K; const n = noise3(u * 14, Math.cos(a) * 4, Math.sin(a) * 4, 8); const x0 = b ? cx + 0.13 * K : cx - 0.01, y0 = b ? cy + 0.045 * K - u * 0.02 : cy - 0.012 - smooth(0.5, 1, u) * 0.012; void fl; return { p: [x0 + u * len, y0 + Math.sin(a) * w * (1 + 0.1 * n), cz + Math.cos(a) * w * 0.72 - sd * u * u * 0.05], c: L3(L3(red, pale, smooth(0.15, 0.5, n) * 0.7), dark, smooth(b ? 0.6 : 0.78, 0.95, u)) , B: b }; }); mark(s0, [0, sd, 2], hip);
    // 眼柄与触角
    limb(g, H, L, [0.24, 0.2, sd * 0.05], [[0.24, 0.2, sd * 0.05], [0.29, 0.29, sd * 0.07], [0.31, 0.35, sd * 0.075]], () => 0.013, () => pale, [sd, sd, 3], { sides: 7 }); s0 = g.n; g.grid(10, 12, (u, v) => { const t = u * Math.PI, a = v * 6.2832, r = 0.03; return { p: [0.316 + Math.sin(t) * Math.cos(a) * r, 0.368 + Math.cos(t) * r, sd * 0.078 + Math.sin(t) * Math.sin(a) * r], c: u < 0.3 && Math.cos(a) > 0.3 ? [0.05, 0.06, 0.07] : dark }; }); mark(s0, [sd, sd, 3], [0.24, 0.2, sd * 0.05]);
    limb(g, H, L, [0.25, 0.18, sd * 0.03], [[0.25, 0.18, sd * 0.03], [0.42, 0.33, sd * 0.13], [0.62, 0.4, sd * 0.26], [0.85, 0.36, sd * 0.42]], (s) => 0.008 * (1 - s * 0.8), (s) => L3(red, blue, 0.3 + 0.4 * Math.sin(s * 30)), [sd * 1.7, sd, 5], { sides: 5 });
  }
  const geo = g.build(); geo.setAttribute("aH", new THREE.Float32BufferAttribute(H, 3)); geo.setAttribute("aL", new THREE.Float32BufferAttribute(L, 4)); return (crabG = geo);
}
function crabMat() {
  const u = { uWalk: { value: 0 }, uGait: { value: 0 }, uTuck: { value: 0 }, uNip: { value: 0 }, uBare: { value: 0 } }, m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, clearcoat: 0.22, clearcoatRoughness: 0.35, envMapIntensity: 0.45 });
  sea(m, { key: "crab", poly: 62 }); const base = m.onBeforeCompile; m.onBeforeCompile = (sh) => { base(sh); Object.assign(sh.uniforms, u); sh.vertexShader = "attribute vec3 aH; attribute vec4 aL; uniform float uWalk, uGait, uTuck, uNip, uBare;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      { vec3 q = transformed - aH; float ty = aL.w;
        if (ty > 0.5 && ty < 1.5) { float ph = uGait + aL.x; float sw = sin(ph) * 0.32 * uWalk; float li = max(0.0, cos(ph)) * 0.16 * uWalk * aL.z; float c = cos(sw), s = sin(sw); q = vec3(q.x * c + q.z * s, q.y + li, -q.x * s + q.z * c); }
        else if (ty > 1.5 && ty < 2.5) { float w = sin(uTime * 1.3 + aL.y * 1.5) * 0.08 + uNip * 0.35 * sin(uTime * 9.0 + aL.y); float c = cos(w), s = sin(w); q.xy = vec2(q.x * c - q.y * s, q.x * s + q.y * c); if (vB > 0.5) q.y += (0.03 + 0.05 * uNip * (0.5 + 0.5 * sin(uTime * 14.0))) * smoothstep(0.2, 0.42, q.x); }
        else if (ty > 2.5 && ty < 3.5) { q.xz += vec2(sin(uTime * 0.9 + aL.x * 2.0), cos(uTime * 1.1 + aL.x)) * 0.14 * q.y; }
        else if (ty > 4.5) { q += vec3(0.0, sin(uTime * 2.1 + aL.x * 3.0), cos(uTime * 1.6 + aL.x * 2.0)) * 0.16 * aL.z * aL.z; }
        transformed = aH + q; if (ty > 3.5 && ty < 4.5) transformed = mix(vec3(-0.12, 0.2, 0.0), transformed, uBare); else { vec3 T = vec3(-0.1, 0.2, 0.0); transformed = mix(transformed, T + (transformed - T) * vec3(0.32, 0.4, 0.4), uTuck); } }`); }; m.customProgramCacheKey = () => "sea-crab3"; return { m, u };
}
export class Hermit {
  constructor(d, scene, hall) {
    this.d = d; this.hall = hall; this.g = new THREE.Group(); const { m, u } = crabMat(); this.u = u; this.body = new THREE.Mesh(crabGeo(), m); this.body.castShadow = true; this.g.add(this.body); scene.add(this.g); this.size = d.size; this.setShell(d.shell, d.shellSize);
    this.pos = new THREE.Vector3(lerp(-1.4, 1.4, Math.random()), 0, lerp(0.6, 1.9, Math.random())); this.yaw = Math.random() * 6; this.mode = "rest"; this.mT = Math.random() * 3; this.goal = V(0, 0, 1); this.tuck = 0; this.sp = 0; this.body.scale.setScalar(this.size); this.face = 0;
  }
  setShell(t, s) { if (this.shell) this.shell.removeFromParent(); this.shell = makeShell(t, s); this.shell.position.set(-0.2 * this.size, 0.24 * this.size + s * 0.06, 0); this.g.add(this.shell); this.d.shell = t; this.d.shellSize = s; }
  get tight() { return this.d.shellSize < this.size * 0.86; }
  goto(p, cb, fast) { this.goal.copy(p); this.mode = "walk"; this.mT = 20; this.cb = cb; this.fast = fast; }
  update(dt, t) {
    const H = this.hall, p = this.pos; this.mT -= dt; let want = 0, tk = 0;
    if (this.mode === "swap") return this.swap(dt, t);
    if (this.scare > 0) { this.scare -= dt; tk = 1; }
    else if (this.mode === "walk") { const dx = this.goal.x - p.x, dz = this.goal.z - p.z, d = Math.hypot(dx, dz); if (d < 0.1 || this.mT < 0) { this.mode = "rest"; this.mT = 2 + Math.random() * 4; const c = this.cb; this.cb = null; c && c(); } else { let a = Math.atan2(-dz, dx) - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); this.yaw += clamp(a, -2.2 * dt, 2.2 * dt); want = (this.fast ? 0.55 + clamp(d - 0.5, 0, 4) * 0.5 : 0.26) * clamp(1.2 - Math.abs(a), 0.1, 1) * clamp(d * 3, 0.3, 1); } }
    else if (this.mT < 0) { if (Math.random() < 0.72) this.goto(V(lerp(H.B.x0 + 0.6, H.B.x1 - 0.6, Math.random()), 0, lerp(0.3, 2.0, Math.random()))); else this.mT = 2; }
    this.sp = lerp(this.sp, want, 1 - Math.exp(-dt * 6)); p.x += Math.cos(this.yaw) * this.sp * dt; p.z -= Math.sin(this.yaw) * this.sp * dt; p.x = clamp(p.x, H.B.x0 + 0.4, H.B.x1 - 0.4); p.z = clamp(p.z, -0.6, 2.15);
    for (const o of H.urch || []) { const dx = p.x - o.position.x, dz = p.z - o.position.z, d = Math.hypot(dx, dz), r = this.size * 0.55 + 0.3; if (d < r && d > 1e-3) { p.x += (dx / d) * (r - d) * dt * 4; p.z += (dz / d) * (r - d) * dt * 4; } }
    for (const o of H.crabs) if (o !== this) { const dx = p.x - o.pos.x, dz = p.z - o.pos.z, d = Math.hypot(dx, dz), r = (this.size + o.size) * 0.42; if (d < r && d > 1e-3) { p.x += (dx / d) * (r - d) * dt * 3; p.z += (dz / d) * (r - d) * dt * 3; } }
    this.pose(dt, tk);
  }
  pose(dt, tk) { const H = this.hall, p = this.pos, u = this.u; this.tuck = lerp(this.tuck, tk, 1 - Math.exp(-dt * (tk ? 14 : 2))); u.uTuck.value = this.tuck; u.uGait.value += dt * (4 + this.sp * 34); u.uWalk.value = lerp(u.uWalk.value, clamp(this.sp * 6, 0, 1), 1 - Math.exp(-dt * 8)); u.uNip.value = Math.max(0, u.uNip.value - dt * 0.6);
    const e = 0.18, y = H.ground(p.x, p.z), hx = H.ground(p.x + e, p.z) - H.ground(p.x - e, p.z), hz = H.ground(p.x, p.z + e) - H.ground(p.x, p.z - e); p.y = lerp(p.y, y, 1 - Math.exp(-dt * 12)); _n.set(-hx / (2 * e) * 0.7, 1, -hz / (2 * e) * 0.7).normalize(); q1.setFromUnitVectors(_u, _n); q2.setFromAxisAngle(_u, this.yaw); this.g.quaternion.slerp(q1.multiply(q2), 1 - Math.exp(-dt * 10)); this.g.position.copy(p); this.g.position.y += 0.012 + Math.abs(Math.sin(u.uGait.value)) * 0.012 * u.uWalk.value - this.tuck * 0.05 * this.size; }
  /** 换壳：靠近 → 用螯摸一摸 → 抽出身子 → 倒退钻进新壳 */
  tryShell(sh, done) { this.goto(_t.copy(sh.pos).add(V(-Math.cos(this.yaw) * 0.2, 0, 0.2)), () => { this.mode = "swap"; this.sT = 0; this.nsh = sh; this.done = done; }, true); }
  swap(dt) { this.sT += dt; const s = this.sT, n = this.nsh; const a = Math.atan2(-(n.pos.z - this.pos.z), n.pos.x - this.pos.x); let da = Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw)); this.sp = 0;
    const r = n.size / this.size, fit = r >= 0.92 && r <= 1.2; if (s < 1.6) { this.yaw += clamp(da, -3 * dt, 3 * dt); this.u.uNip.value = 1; } else if (!fit) { this.mode = "rest"; this.mT = 1; this.done(false, r < 0.92 ? "small" : "big"); return; }
    else if (s < 2.5) { const k = smooth(1.6, 2.4, s); this.u.uBare.value = k; if (!this.off) { this.off = 1; const w = V(); this.shell.getWorldPosition(w); this.oldShell = { type: this.d.shell, size: this.d.shellSize, pos: V(w.x, 0, w.z) }; this.hall.scene.attach(this.shell); } this.pos.x += (n.pos.x - this.pos.x) * dt * 3; this.pos.z += (n.pos.z - this.pos.z) * dt * 3; }
    else if (s < 3.2) { this.yaw += dt * 4.2; this.u.uBare.value = 1 - smooth(2.7, 3.2, s); }
    else { const old = this.shell; this.shell = null; old.removeFromParent(); n.mesh.removeFromParent(); this.setShell(n.type, n.size); this.off = 0; this.u.uBare.value = 0; this.mode = "rest"; this.mT = 1.5; this.done(true, "", this.oldShell); return; } this.pose(dt, 0); }
  dispose() { this.g.removeFromParent(); this.body.material.dispose(); }
}
const _n = V(), _u = V(0, 1, 0), _t = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();

/* ---------------- 海星与海胆 ---------------- */
export function starGeo(seed, c0h, c1h, arms = 5) {
  const g = new Geo(), R = rng(seed), c0 = col(c0h), c1 = col(c1h), len = Array.from({ length: arms }, () => 0.92 + R() * 0.14); const NA = arms * 24, NR = 26;
  const rad = (a) => { const q = ((a / 6.2832) * arms + 100) % 1, d = Math.abs(q - 0.5) * 2, k = Math.floor(((a / 6.2832) * arms + arms * 100)) % arms; return lerp(0.24, len[k], Math.pow(Math.max(0, 1 - d), 1.55)); };
  g.grid(NR, NA, (u, v) => { const a = v * 6.2832, r = rad(a) * u, q = ((a / 6.2832) * arms + 100) % 1, ang = (q - 0.5) * (6.2832 / arms), along = r * Math.cos(ang), ac = r * Math.sin(ang), wd = 0.2 * (1 - along * 0.72) + 0.035, ed = clamp(1 - Math.pow(ac / wd, 2), 0, 1); const bump = Math.pow(Math.max(0, noise3(Math.cos(a) * r * 17, Math.sin(a) * r * 17, 0, seed)), 1.2) * 0.05 * Math.sqrt(ed); const y = 0.02 + Math.sqrt(ed) * 0.15 * (1 - along * 0.62) * (u >= 1 ? 0 : 1) + bump * 0.7; return { p: [Math.cos(a) * r, u >= 0.999 ? 0 : y, Math.sin(a) * r], c: L3(L3(c0, c1, smooth(0.008, 0.028, bump)), c0.map((x) => x * 0.55), smooth(0.35, 0.0, ed) * 0.6) }; });
  return g.build();
}
export function urchin(seed, h1 = "#5a2a7a") {
  const g = new Geo(), c = col(h1), t = col("#54405a"), R = rng(seed); g.grid(14, 22, (u, v) => { const a = v * 6.2832, th = u * Math.PI; return { p: [Math.sin(th) * Math.cos(a) * 0.3, 0.2 + Math.cos(th) * 0.22, Math.sin(th) * Math.sin(a) * 0.3], c: c.map((q) => q * 0.4) }; });
  for (let i = 0; i < 240; i++) { const y = 1 - (i + 0.5) / 240 * 1.7, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, d = V(Math.cos(a) * r, y, Math.sin(a) * r), L = 0.24 + R() * 0.12; tube(g, [V(d.x * 0.28, 0.2 + d.y * 0.2, d.z * 0.28), V(d.x * (0.28 + L * 0.5), 0.2 + d.y * (0.2 + L * 0.5), d.z * (0.28 + L * 0.5)), V(d.x * (0.28 + L), 0.2 + d.y * (0.2 + L), d.z * (0.28 + L))], (s) => 0.014 * (1 - s * 0.85), (s) => L3(c, t, s * 0.8), { sides: 4, A: (s) => s * 0.22, cap: false }); } return g.build();
}
void U;
