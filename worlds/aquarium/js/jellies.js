// 海水水母：海月水母、太平洋海荨麻、珍珠水母（澳洲斑点）、倒立水母。
// 伞体是有厚度的旋转面，辐管、花纹、生殖腺在着色器里画；口腕与触手按“过去一小段时间里伞的轨迹”拖在身后。
import * as THREE from "three";
import { U, clamp, lerp } from "./gfx.js";

export const JELLY = {
  moon: { R: 0.5, h: 0.25, am: 0.53, amp: 0.2, rate: 2.3, size: 1.05, tint: "#e6edf2", tint2: "#c3d2e0", gon: "#d9b9cf", arms: 4, armL: 0.6, armW: 0.085, ruff: 0.05, tent: 150, tentL: [0.09, 0.25], tw: 0.0018, pat: 0, armC: "#eee9ec", tentC: "#dfe6ea", thrust: 0.5 },
  nettle: { R: 0.46, h: 0.44, am: 0.58, amp: 0.24, rate: 1.9, size: 1.0, tint: "#d99a55", tint2: "#a5491c", gon: "#dcb48a", arms: 4, armL: 2.6, armW: 0.13, ruff: 0.085, tent: 24, tentL: [2.0, 3.2], tw: 0.0075, pat: 1, armC: "#efdcc4", tentC: "#8a2f18", thrust: 0.62 },
  spotted: { R: 0.48, h: 0.42, am: 0.55, amp: 0.26, rate: 3.0, size: 0.95, tint: "#a9b8c0", tint2: "#6f86a0", gon: "#d8dee0", arms: 8, armL: 0.75, armW: 0.15, ruff: 0.09, tent: 8, tentL: [0.9, 1.5], tw: 0.01, pat: 2, armC: "#c4ccd0", tentC: "#a2b0bc", thrust: 0.75 },
  cassio: { R: 0.5, h: 0.12, am: 0.5, amp: 0.16, rate: 2.0, size: 0.95, tint: "#d8c9a4", tint2: "#7f8f5a", gon: "#8a9c84", arms: 8, armL: 0.42, armW: 0.16, ruff: 0.11, tent: 0, tentL: [0, 0], tw: 0, pat: 3, armC: "#93a489", tentC: "#fff", thrust: 0, bottom: true },
};
const cache = {};
function geoOf(id, far = 0) {
  const key = id + (far ? "-far" : ""); if (cache[key]) return cache[key];
  const c = JELLY[id], P = [], N = [], J = [], O = [], I = []; let n = 0;
  const v = (p, nn, j, o) => { P.push(...p); N.push(...nn); J.push(...j); O.push(...(o || [0, 0, 0])); return n++; };
  const NU = far ? 48 : 72, NR = far ? 14 : 26, TN = far ? Math.round(c.tent * 0.5) : c.tent, am = c.am * Math.PI;
  const prof = (s, k) => { const a = s * am; return [c.R * Math.sin(a) / Math.sin(Math.min(am, Math.PI / 2)) * k, c.h * (Math.cos(a) - Math.cos(am))]; };
  for (const inner of [0, 1]) { // 外伞与内伞：两层之间是胶质，边缘自然变厚变亮
    const s0 = n;
    for (let j = 0; j <= NR; j++) { const s = j / NR, k = inner ? 0.955 - 0.02 * (1 - s) : 1; let [r, y] = prof(s, k); if (inner) y = y * 0.72 - 0.0; const [r2, y2] = prof(Math.min(1, s + 0.01), k), [r1, y1] = prof(Math.max(0, s - 0.01), k);
      const tr = r2 - r1, ty = (y2 - y1) * (inner ? 0.72 : 1), l = Math.hypot(tr, ty) || 1;
      for (let i = 0; i <= NU; i++) { const th = (i / NU) * Math.PI * 2, lap = 1 + (id === "moon" ? 0.02 : 0.035) * Math.cos(th * (id === "moon" ? 8 : 16)) * Math.pow(s, 6), co = Math.cos(th), si = Math.sin(th); const q = inner ? -1 : 1; v([co * r * lap, y - 0.012 * Math.cos(th * 16) * Math.pow(s, 8), si * r * lap], [(-ty / l) * co * q, (tr / l) * q, (-ty / l) * si * q], [s, inner, th, 0]); } }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NU; i++) { const a = s0 + j * (NU + 1) + i, b = a + NU + 1; I.push(a, b, b + 1, a, b + 1, a + 1); }
  }
  // 生殖腺：四枚马蹄形，开口朝向中心
  if (id === "moon") for (let g = 0; g < 4; g++) { const th = g * Math.PI / 2 + Math.PI / 4, R0 = c.R * 0.31, rr = c.R * 0.17, y0 = c.h * 0.62, s0 = n, S = far ? 26 : 72, K = far ? 5 : 8;
    for (let i = 0; i <= S; i++) { const a = th + (i / S - 0.5) * Math.PI * 1.55, f = i / S, w = c.R * 0.042 * (0.55 + 0.45 * Math.pow(Math.sin(f * Math.PI), 0.6)) * (1 + (far ? 0 : 0.09 * Math.sin(f * 61 + g) + 0.07 * Math.sin(f * 27 + g * 2))); /* 边上是细细的褶，不是一节一节的 */ const cx = Math.cos(th) * R0 + Math.cos(a) * rr, cz = Math.sin(th) * R0 + Math.sin(a) * rr;
      for (let k = 0; k <= K; k++) { const b = (k / K) * Math.PI * 2, dx = Math.cos(a) * Math.cos(b), dz = Math.sin(a) * Math.cos(b), dy = Math.sin(b); v([cx + dx * w, y0 - Math.hypot(cx, cz) * 0.25 + dy * w * 0.8, cz + dz * w], [dx, dy, dz], [i / S, 2, th, 0]); } }
    for (let i = 0; i < S; i++) for (let k = 0; k < K; k++) { const a = s0 + i * (K + 1) + k, b = a + K + 1; I.push(a, b, b + 1, a, b + 1, a + 1); } }
  // 口腕：带荷叶边的长带
  const A = c.arms, NS = id === "nettle" ? (far ? 90 : 150) : far ? 36 : 96, AC = far ? 6 : id === "nettle" ? 10 : 12;
  for (let g = 0; g < A; g++) { const th = (g / A) * Math.PI * 2 + 0.2, dx = Math.cos(th), dz = Math.sin(th), br = c.R * (A > 4 ? 0.26 : 0.1), s0 = n, L = c.armL * (0.86 + 0.14 * ((g * 7) % 3));
    for (let i = 0; i <= NS; i++) { const s = i / NS, w = c.armW * (A > 4 ? Math.sin(Math.PI * Math.min(1, s * 0.9 + 0.12)) : Math.pow(1 - s, 0.55) * (0.45 + 0.55 * Math.min(1, s * 5)));
      for (let k = 0; k <= AC; k++) { const q = (k / AC) * 2 - 1, ed = q * q, ru = c.ruff * ed * (1 - s * 0.55) * Math.min(1, s * 6), ph = s * L * (id === "nettle" ? 17 : 26) + Math.sin(s * L * 6 + g) * 1.2 + g * 2.1 + (q > 0 ? 1.7 : 0);
        const ox = -dz * q * w + dx * ru * Math.sin(ph), oz = dx * q * w + dz * ru * Math.sin(ph), oy = ru * 0.5 * Math.cos(ph * 1.3); const nl = Math.hypot(1, Math.cos(ph)); v([dx * br, c.h * 0.3, dz * br], [dx / nl - dz * Math.cos(ph) * q / nl, 0.25, dz / nl + dx * Math.cos(ph) * q / nl], [s, 3, th, L], [ox + dx * s * (A > 4 ? 0.16 : 0.03), oy, oz + dz * s * (A > 4 ? 0.16 : 0.03)]); } }
    for (let i = 0; i < NS; i++) for (let k = 0; k < AC; k++) { const a = s0 + i * (AC + 1) + k, b = a + AC + 1; I.push(a, b, b + 1, a, b + 1, a + 1); } }
  // 伞缘触手：面向镜头的细带
  const TS = id === "moon" ? 6 : 26;
  for (let g = 0; g < TN; g++) { const th = (g / TN) * Math.PI * 2 + (id === "nettle" ? ((g % 3) - 1) * 0.05 : 0), h = Math.abs(Math.sin(g * 12.9898) * 43758.5453) % 1, L = lerp(c.tentL[0], c.tentL[1], h), s0 = n, rr = c.R * (id === "spotted" ? 0.3 : 0.985);
    for (let i = 0; i <= TS; i++) for (const sd of [-1, 1]) v([Math.cos(th) * rr, id === "spotted" ? c.h * 0.05 : 0, Math.sin(th) * rr], [Math.cos(th), 0, Math.sin(th)], [i / TS, 4, th, L], [sd, h, 0]);
    for (let i = 0; i < TS; i++) { const a = s0 + i * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("aJ", new THREE.Float32BufferAttribute(J, 4)); g.setAttribute("aO", new THREE.Float32BufferAttribute(O, 3)); g.setIndex(I);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -1, 0), 4); return (cache[key] = g);
}
const VS = /* glsl */ `attribute vec4 aJ; attribute vec3 aO; uniform float uTime, uPulse, uAmp, uTw, uPx; uniform vec3 uTr[9]; varying vec3 vN, vV, vP; varying vec4 vJ; varying float vC;
vec3 trail(float s){ float x = clamp(s, 0.0, 0.999) * 8.0; int i = int(floor(x)); float f = x - float(i); vec3 a = vec3(0.0), b = vec3(0.0), z = vec3(0.0); 
  for (int k = 0; k < 9; k++) { if (k == i) a = uTr[k]; if (k == i + 1) b = uTr[k]; } return mix(a, b, f); }
void main(){ vec3 p = position; float s = aJ.x, k = aJ.y, th = aJ.z; vec3 nn = normal;
  float c = pow(0.5 + 0.5 * sin(uPulse - (k < 1.5 ? s : 1.0) * 0.9), 1.5);
  if (k < 1.5) { p.xz *= 1.0 - uAmp * c * pow(s, 1.5); p.y += uAmp * 0.34 * c * (1.0 - s * 1.7); p.y += 0.01 * sin(th * 5.0 + uTime) * s * s * s; nn = normalize(nn + vec3(normal.x, 0.0, normal.z) * c * uAmp * s); }
  else if (k < 2.5) { p.y += uAmp * 0.2 * c; p.xz *= 1.0 - uAmp * 0.3 * c; }
  else if (k < 3.5) { vec3 tr = trail(s); vec3 o = aO; float w = uTime * 1.1 + th * 2.0 - s * 6.0; o.x += sin(w) * 0.05 * s * aJ.w; o.z += cos(w * 0.8) * 0.05 * s * aJ.w; o.xz *= 1.0 + 0.1 * sin(uPulse - s * 5.0);
    p = vec3(p.x, p.y + uAmp * 0.2 * c, p.z) + tr * aJ.w + o; }
  else { float rs = 1.0 - uAmp * c; p.xz *= rs; p.y -= uAmp * 0.24 * c; p.xz *= 1.0 - 0.25 * s; vec3 tr = trail(s) * aJ.w; float w = uTime * 1.3 + th * 5.0 - s * 7.0; vec3 wv = vec3(sin(w), 0.0, cos(w * 0.9 + 1.0)) * 0.045 * s * aJ.w; p += tr + wv; }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  if (k > 3.5) { vec4 m2 = modelViewMatrix * vec4(p + (trail(min(s + 0.08, 0.99)) - trail(s - 0.04) + vec3(0.0, -0.004, 0.0)), 1.0); vec2 d = normalize((m2.xy - mv.xy) + vec2(1e-5, -1e-5)); float w = max(uTw * (1.0 - s * 0.6), uPx * -mv.z * 0.6); mv.xy += vec2(-d.y, d.x) * aO.x * w; }
  vJ = aJ; vP = p; vC = c; vN = normalize(normalMatrix * nn); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const FS = /* glsl */ `uniform vec3 uTint, uTint2, uGon, uArm, uTen, uL, uBk, uFog; uniform float uFk, uPat, uFull, uTime, uPulse, uHealth, uFlash; varying vec3 vN, vV, vP; varying vec4 vJ; varying float vC;
float h1(float n){ return fract(sin(n) * 43758.5453); }
void main(){ float s = vJ.x, k = vJ.y, th = vJ.z; vec3 n = normalize(vN), v = normalize(vV); if (dot(n, v) < 0.0) n = -n; float nv = clamp(dot(n, v), 0.0, 1.0), fr = pow(1.0 - nv, 1.6);
  vec3 up = normalize((viewMatrix * vec4(0.15, 1.0, 0.25, 0.0)).xyz); float ndl = 0.5 + 0.5 * dot(n, up); float spec = pow(max(dot(reflect(-up, n), v), 0.0), 40.0);
  vec3 c; float a;
  if (k < 1.5) { float inn = step(0.5, k);
    float br = abs(fract(th * 16.0 / 6.28318 + 0.06 * sin(s * 22.0 + floor(th * 16.0 / 6.28318) * 3.0) * smoothstep(0.35, 1.0, s)) - 0.5) * 2.0; float can = smoothstep(0.80, 0.97, br) * smoothstep(0.28, 0.6, s) + smoothstep(0.82, 0.97, abs(fract(th * 48.0 / 6.28318) - 0.5) * 2.0) * smoothstep(0.62, 0.95, s) * 0.6;
    float rim = smoothstep(0.93, 1.0, s);
    c = mix(uTint, uTint2, clamp(fr * 0.55 + s * 0.3, 0.0, 1.0)); a = 0.06 + fr * 0.55 + rim * 0.16;
    if (uPat < 0.5) { a = 0.13 + 0.40 * pow(1.0 - nv, 2.0) + rim * 0.06 + can * 0.04 * (1.0 - uFk); c += can * 0.05; c = mix(c, uTint, 0.4); }
    else if (uPat < 1.5) { float rd = smoothstep(0.55, 0.0, abs(fract(th * 16.0 / 6.28318) - 0.5) * 2.0 - 0.25 * s) * smoothstep(0.12, 0.35, s) * (1.0 - smoothstep(0.86, 0.99, s)); c = mix(uTint, uTint2 * 0.8, rd * 0.75 + s * 0.2); a = 0.3 + fr * 0.55 + rd * 0.25 + rim * 0.2; }
    else if (uPat < 2.5) { vec2 g = vec2(th * 14.0 / 6.28318 * 2.0, s * 11.0); g.x += floor(g.y) * 0.5; vec2 id = floor(g); float hh = h1(id.x * 17.3 + id.y * 91.7); vec2 q = fract(g) - 0.5 + (vec2(hh, fract(hh * 7.0)) - 0.5) * 0.4; q.x *= max(s, 0.2) * 1.6; float sp = smoothstep(0.24, 0.12, length(q) * (0.8 + hh * 0.6)) * smoothstep(0.08, 0.2, s); c = mix(uTint2, vec3(1.0), sp); a = 0.24 + fr * 0.5 + sp * 0.55; }
    else { float rd = 0.5 + 0.5 * cos(th * 16.0); c = mix(uTint, uTint2, rd * 0.6); a = 0.5 + fr * 0.3 + rd * 0.1; }
    if (inn > 0.5) { a *= 0.55; c *= 0.85; }
    float gut = smoothstep(0.42, 0.1, s) * uFull; c = mix(c, vec3(0.78, 0.42, 0.2), gut * 0.75); a += gut * 0.25;
    float tx = h1(floor(th * 60.0) + floor(s * 60.0) * 57.0); c *= 0.94 + 0.1 * tx; a *= 0.9 + 0.16 * sin(th * 7.0 + s * 9.0) * sin(s * 13.0 + th * 3.0);
  a *= mix(1.0, smoothstep(0.0, 0.30, nv), uPat < 0.5 ? 0.85 : 0.45);
  } else if (k < 2.5) { c = mix(uGon, vec3(0.8, 0.46, 0.26), uFull * 0.75); a = (0.40 + 0.22 * sin(s * 40.0 + th) * 0.4) * smoothstep(0.0, 0.55, nv); }
  else if (k < 3.5) { float ed = abs(fract(s * 9.0) - 0.5); c = mix(uArm, uTint2, s * 0.35); a = (uPat < 0.5 ? 0.20 + fr * 0.26 : 0.34 + fr * 0.4) * (1.0 - s * 0.55); if (uPat > 1.5) { float d = smoothstep(0.3, 0.1, ed) * 0.35; c = mix(c, vec3(1.0), d); a += 0.12; } c = mix(c, vec3(0.8, 0.46, 0.24), uFull * smoothstep(0.35, 0.0, s) * 0.6); }
  else { c = uTen; a = (uPat < 0.5 ? 0.20 : 0.7) * (1.0 - s * 0.65); ndl = 0.8; }
  c = mix(vec3(dot(c, vec3(0.33))) * vec3(0.86, 0.95, 0.92), c, 0.35 + 0.65 * uHealth); a *= 0.7 + 0.3 * uHealth;
  vec3 lit = c * (uL * (0.35 + 0.95 * ndl) + uBk * (0.12 + 0.42 * fr)); lit += uL * spec * (uPat < 0.5 ? 0.16 : 0.35) * step(k, 1.5) + vec3(1.0, 0.9, 0.6) * uFlash * (0.15 + fr);
  lit = mix(lit, uFog, uFk * 0.85); a *= 1.0 - uFk * 0.5; a = clamp(a, 0.0, 0.96); gl_FragColor = vec4(lit * a, a * 0.82); }`;

const up = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), qi = new THREE.Quaternion(), q1 = new THREE.Quaternion();
export function jellyMat(id) {
  const c = JELLY[id], C = (h) => ({ value: new THREE.Color(h) });
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VS, fragmentShader: FS,
    uniforms: { uTime: U.uTime, uPulse: { value: 0 }, uAmp: { value: c.amp }, uTw: { value: c.tw }, uPx: { value: 0.0008 }, uTr: { value: Array.from({ length: 9 }, (_, i) => new THREE.Vector3(0, -i / 8, 0)) }, uTint: C(c.tint), uTint2: C(c.tint2), uGon: C(c.gon), uArm: C(c.armC), uTen: C(c.tentC), uL: C("#ffffff"), uBk: C("#4060ff"), uFog: C("#143a68"), uFk: { value: 0 }, uPat: { value: c.pat }, uFull: { value: 0 }, uHealth: { value: 1 }, uFlash: { value: 0 } } });
}
export function jellyMesh(id, far = 0) { const m = new THREE.Mesh(geoOf(id, far), jellyMat(id)); m.renderOrder = 5; return m; }

const HN = 26, HDT = 0.09; // 轨迹采样
export class SeaJelly {
  constructor(d, scene, bounds) {
    this.d = d; this.id = d.sp; this.c = JELLY[d.sp]; this.B = bounds;
    this.far = !!d.far; this.mesh = jellyMesh(d.sp, d.far); this.u = this.mesh.material.uniforms; scene.add(this.mesh);
    this.size = this.c.size * (d.k || 1); const r = Math.random; this.mesh.scale.set(this.size, this.size * lerp(0.78, 1.14, r()), this.size); // 每只的厚薄、节奏、力度都不一样
    this.rk = lerp(0.72, 1.12, r()) / Math.sqrt(clamp(this.size, 0.45, 1.4)); this.ak = lerp(0.65, 1.3, r()); this.glide = 0; if (d.sp === "moon") { this.u.uGon.value.lerp(new THREE.Color(r() < 0.5 ? "#c98fb4" : "#d8cfd6"), r() * 0.8); }
    const Z = bounds.z || [-2.6, 1.2]; this.Z = Z; this.pos = new THREE.Vector3(lerp(bounds.x0 + 0.6, bounds.x1 - 0.6, r()), lerp(bounds.y0 + 1.4, bounds.y1 - 0.8, r()), lerp(Z[0], Z[1], r()));
    this.vel = new THREE.Vector3(); this.axis = new THREE.Vector3((r() - 0.5) * 2.4, r() * 1.5 - 0.35, (r() - 0.5) * 2).normalize(); this.goal = this.axis.clone(); this.gT = 0;
    this.ph = r() * 6; this.seed = r() * 50; this.full = d.full ?? 0; this.hist = []; this.hT = 0; this.bubble = 0; this.flash = 0; this.health = 1;
    if (this.c.bottom) { this.pos.y = bounds.y0 + 0.28; this.axis.set(0.06 * (r() - 0.5), -1, 0.1).normalize(); }
    for (let i = 0; i < HN; i++) this.hist.push({ p: this.pos.clone(), a: this.axis.clone() });
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.material.dispose(); }
  /** flow：0–1 的水流强度 */
  update(dt, t, flow, C) {
    const c = this.c, B = this.B, p = this.pos, st = 0.4 + 0.6 * this.health;
    this.glide = lerp(this.glide, Math.sin(t * 0.23 * this.rk + this.seed * 3) > 0.55 ? 1 : 0, dt * 0.8); this.ph += dt * c.rate * this.rk * (0.85 + 0.3 * Math.sin(t * 0.2 + this.seed)) * st * (1 - this.glide * 0.75); const co = Math.cos(this.ph - 0.6), pw = Math.max(0, co) * Math.max(0, Math.sin(this.ph) + 0.3);
    if (c.bottom) { p.y = lerp(p.y, B.y0 + 0.3, 1 - Math.exp(-dt)); }
    else {
      this.gT -= dt; if (this.gT <= 0) { this.gT = 4 + Math.random() * 6; this.goal.set((Math.random() - 0.5) * 2.4, Math.random() * 1.6 - 0.35, (Math.random() - 0.5) * 2).normalize(); }
      const cx = (B.x0 + B.x1) / 2, cy = (B.y0 + B.y1) / 2, hx = (B.x1 - B.x0) / 2, hy = (B.y1 - B.y0) / 2, nx = (p.x - cx) / hx, ny = (p.y - cy) / hy, rr = Math.hypot(nx, ny);
      // 环流：水沿着缸壁缓缓转圈，托住水母不下沉
      const f = flow * 0.95; const ux = -ny * f * hx * 0.22, uy = nx * f * hy * 0.17;
      const over = Math.max(0, flow - 0.62) / 0.38, under = Math.max(0, 0.38 - flow) / 0.38;
      this.goal.x -= clamp(nx, -1, 1) * dt * 0.5; this.goal.y -= clamp(ny - 0.15, -1, 1) * dt * 0.45; this.goal.z -= clamp((p.z - (this.Z[0] + this.Z[1]) / 2) / (this.Z[1] - this.Z[0]) * 2, -1, 1) * dt * 0.5;
      v1.copy(this.goal).normalize(); this.axis.lerp(v1, 1 - Math.exp(-dt * 0.35)).normalize();
      this.vel.addScaledVector(this.axis, pw * c.thrust * dt * st * (1 - under * 0.55)); this.vel.y -= (0.055 + under * 0.13) * dt; this.vel.multiplyScalar(Math.exp(-dt * 0.9));
      const spin = 1 + over * 3.2; /* 水流太急：各自被甩到自己那一圈上打转，有的靠里有的靠外，中间不会空 */ const pull = over * 1.1 * (0.2 + 0.62 * ((this.seed * 0.618) % 1) - rr) / Math.max(rr, 0.08); /* 水流太弱：慢慢沉下去，各沉各的地方，不往一个角上挤 */ const own = (((this.seed * 0.377) % 1) * 1.6 - 0.8 - nx) * hx * under * 0.3; p.x += (this.vel.x + ux * spin * (1 - Math.min(1, under * 1.4)) + own + nx * hx * pull * 0.5) * dt; p.y += (this.vel.y + uy * spin + ny * hy * pull * 0.5) * dt; p.z += this.vel.z * dt;
      if (this.mates) for (const o of this.mates) if (o !== this && !o.c.bottom) { v2.copy(p).sub(o.pos); const d = v2.length(), rr2 = (this.size + o.size) * 0.62; if (d < rr2 && d > 1e-3) p.addScaledVector(v2, (rr2 - d) / d * dt * 0.55); }
      const m = this.size * 0.42, lo = B.y0 + m * 0.7 + (under > 0.2 ? 0 : 0.5), hi = B.y1 - m; if (p.y < lo) { p.y = lerp(p.y, lo, 1 - Math.exp(-dt * 2)); this.vel.y = Math.max(0, this.vel.y); this.goal.y = 1; } if (p.y > hi) { p.y = lerp(p.y, hi, 1 - Math.exp(-dt * 2)); this.vel.y = Math.min(0, this.vel.y); this.goal.y = -0.3; }
      if (p.x < B.x0 + m) { p.x = lerp(p.x, B.x0 + m, 1 - Math.exp(-dt * 2)); this.goal.x = 0.8; } if (p.x > B.x1 - m) { p.x = lerp(p.x, B.x1 - m, 1 - Math.exp(-dt * 2)); this.goal.x = -0.8; } p.z = clamp(p.z, this.Z[0], this.Z[1]);
    }
    // 轨迹
    this.hT += dt; while (this.hT > HDT) { this.hT -= HDT; const o = this.hist.pop(); o.p.copy(p); o.a.copy(this.axis); this.hist.unshift(o); }
    const mesh = this.mesh; mesh.position.copy(p); q1.setFromUnitVectors(up, this.axis); mesh.quaternion.copy(q1); if (c.bottom) mesh.rotateY(this.seed); qi.copy(mesh.quaternion).invert();
    const L = 1; for (let k = 0; k < 9; k++) { const hi2 = this.hist[Math.min(HN - 1, k * 3)], q = this.u.uTr.value[k]; v1.copy(hi2.p).sub(p).multiplyScalar(0.55 / this.size); { const l = v1.length(), mx = (k / 8) * (this.id === "nettle" ? 0.9 : 0.6) + 1e-4; if (l > mx) v1.multiplyScalar(mx / l); } v2.copy(hi2.a).multiplyScalar(-(k / 8) * L); if (c.bottom) v2.multiplyScalar(1); else v2.y -= 0.12 * (k / 8); q.copy(v1.add(v2)).applyQuaternion(qi); }
    const u = this.u; u.uPulse.value = this.ph; u.uAmp.value = c.amp * this.ak * (1 - this.glide * 0.6); if (C.f) u.uFog.value.copy(C.f); u.uFk.value = clamp((0.4 - p.z) / 8.5, 0, 1); u.uL.value.copy(C.l); if (this.id === "moon") u.uL.value.lerp(C.b, 0.34); u.uBk.value.copy(C.b); u.uFull.value = lerp(u.uFull.value, clamp(this.full, 0, 1), dt * 2); this.flash = Math.max(0, this.flash - dt * 1.4); u.uFlash.value = this.flash; u.uHealth.value = lerp(u.uHealth.value, this.health, dt);
  }
}
