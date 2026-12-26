/* 鱼群：每条鱼的位置都在顶点着色器里按时间算出来，CPU 每帧只写几个量，几千条也只是一次绘制。
   五种游法共用一份着色器程序（uM 区分）：
     0 巡游  沿一条闭合的椭圆路线排成长队   1 龙卷  绕着竖轴一圈圈转成一座塔   2 鱼球  上下翻滚的大球
     3 悬停  一小群一小群浮在珊瑚上方       4 随行  跟在一个会动的点旁边
   大动物是一截截「让开区」（头粗尾细的胶囊，uA/uB）：离轴 d 的鱼被推到 sqrt(d² + R²)，所以怎么算都不会落进它身体里；
   尾端拖在它身后，鱼群的缺口会慢慢才合上。JS 里有一份同样的公式（at），给点选和检查用。 */
import * as THREE from "three";
import { U, CAUST } from "./gfx.js";
import { SWIM, build } from "./fauna.js";
import { SMALL, cellOf } from "./fauna-shapes.js";
import { tex } from "./real.js";
import { isPhoto, photoGeo } from "./photofish.js";

export const NCAP = 8; const caps = () => Array.from({ length: NCAP }, () => new THREE.Vector4(0, -99, 0, 0.01));
/* 全馆的鱼群共用的光照与水色 */
export const FU = { uTime: U.uTime, uFog: { value: new THREE.Color("#0f66b2") }, uNF: { value: new THREE.Vector2(10, 50) }, uSky: { value: new THREE.Color("#b4e6ff") }, uGnd: { value: new THREE.Color("#5a9cc8") }, uSunC: { value: new THREE.Color("#f6fcff") }, uMap: { value: null } };
const VS = /* glsl */ `attribute vec4 aI, aJ; attribute vec3 color; attribute float aA, aB; uniform float uTime, uT, uSz, uWv; uniform int uM; uniform vec4 uC, uR, uE, uW; uniform vec4 uA[${NCAP}], uB[${NCAP}]; uniform int uNc; varying vec2 vU; varying vec3 vN2, vV2, vW; varying float vD, vF; varying vec2 vAB; varying float vR;
  ${SWIM}
  vec3 push(vec3 p){ for (int k = 0; k < ${NCAP * 2}; k++) { if (k >= uNc * 2) break; int i = k < uNc ? k : k - uNc; vec3 a = uA[i].xyz, e = uB[i].xyz - a, q = p - a; float h = clamp(dot(q, e) / max(dot(e, e), 1e-4), 0.0, 1.0), r = mix(uA[i].w, uB[i].w, h) + uSz * 0.36; vec3 d = q - e * h; float l = length(d); d = l > 1e-3 ? d / l : vec3(0.0, 1.0, 0.0); float s = sqrt(l * l + r * r) - l; p += d * (k < uNc ? s * (1.0 - smoothstep(r, 5.0 * r + 0.02, l)) : max(r - l, 0.0)); } return p; } /* 第二遍只管硬性不许进：躲开这只时别撞进那只 */
  vec3 P(float t){ vec3 p; float w = 6.2832;
    if (uM == 0) { float th = uW.x * t + aJ.x / uR.x + uW.y + 0.05 * sin(t * (0.3 + 0.3 * aI.x) + aI.y * w); float c = cos(th), s = sin(th); vec2 g = vec2(c * uR.x, s * uR.y); vec2 n = normalize(vec2(c * uR.y, s * uR.x) + 1e-5); vec2 o = n * aJ.z; g += o; float cr = cos(uW.z), sr = sin(uW.z); p = vec3(uC.x + g.x * cr + g.y * sr, uC.y + uR.z * sin(th * uE.x + uE.y) + aJ.y, uC.z - g.x * sr + g.y * cr); p += vec3(sin(t * 0.41 + aI.x * w), 0.7 * sin(t * 0.53 + aI.y * w), sin(t * 0.37 + aI.z * w)) * uE.z; }
    else if (uM == 1) { float y = aJ.y + 0.35 * sin(t * 0.21 + aI.x * w), r = uR.x * (0.82 + 0.3 * sin(y * uE.x + t * 0.17)) + aJ.z, a = aI.x * w + uW.x * t * (1.25 - 0.3 * aI.z) + y * 0.22; p = uC.xyz + vec3(cos(a) * r + uE.y * sin(y * 0.45 + t * 0.19), y, sin(a) * r + uE.y * cos(y * 0.4 + t * 0.15)); }
    else if (uM == 2) { float m = sqrt(aI.z), ps = aI.y * w + t * (0.10 + 0.05 * aI.w), rr = uR.x * (0.46 + 0.52 * m * cos(ps)), y = uR.y * m * sin(ps), a = aI.x * w + uW.x * t * (1.4 - 0.55 * rr / uR.x); rr *= 1.0 + uE.x * sin(2.0 * a + t * 0.23 + y * 0.6) + 0.10 * sin(3.0 * a - t * 0.31); vec3 q = vec3(cos(a) * rr, y * (1.0 + 0.22 * sin(a + t * 0.19)), sin(a) * rr); float s = uE.y; q.x = q.x * (1.0 + s) + y * 0.35 * sin(t * 0.11); q.z *= 1.0 - 0.25 * s; q.y = q.y * (1.0 - 0.3 * s) + s * 0.9 * sin(q.x * 0.55 + t * 0.4); q += vec3(sin(t * 0.7 + aI.w * w), sin(t * 0.9 + aI.x * 17.0), cos(t * 0.8 + aI.y * 11.0)) * 0.07; float cr = cos(uW.z), sr = sin(uW.z); p = uC.xyz + vec3(q.x * cr + q.z * sr, q.y, q.z * cr - q.x * sr); }
    else if (uM == 3) { float k = uE.w; vec3 q = vec3(sin(t * (0.23 + 0.2 * aI.x) + aI.y * w) + 0.35 * sin(t * (0.9 + 0.5 * aI.z) + aI.x * w), 0.55 * sin(t * (0.37 + 0.25 * aI.z) + aI.w * w), 0.8 * cos(t * (0.19 + 0.2 * aI.w) + aI.x * w)) * uE.z; p = vec3(aJ.x, aJ.y * k + (1.0 - k) * (aJ.w + 0.12 * aI.y), aJ.z) + q * mix(0.35, 1.0, k); p.x += uE.x * sin(t * 0.33 + p.z * 0.5); return p; }
    else { p = vec3(sin(t * 0.47 + aI.x * w), 0.7 * sin(t * 0.61 + aI.y * w), sin(t * 0.39 + aI.z * w)) * uE.z; vec3 f = uR.xyz; vec3 s = vec3(-f.z, 0.0, f.x); p += uC.xyz + f * aJ.x + vec3(0.0, aJ.y, 0.0) + s * aJ.z; return p; }
    return push(p); }
  void main(){ float t = uT; vec3 p0 = P(t), f; if (uM == 3) { float a = uW.z + 0.75 * sin(t * (0.21 + 0.15 * aI.z) + aI.y * 6.2832) + (aI.w > 0.72 ? 3.0 : 0.0); f = vec3(cos(a), 0.22 * sin(t * 0.5 + aI.x * 6.2832), sin(a)); } else if (uM == 4) { f = uR.xyz + vec3(0.12 * cos(t * 0.47 + aI.x * 6.2832), 0.1 * cos(t * 0.61 + aI.y * 6.2832), 0.12 * cos(t * 0.39 + aI.z * 6.2832)); } else f = P(t + 0.05) - p0;
    float fl = length(f); f = fl > 1e-5 ? f / fl : vec3(1.0, 0.0, 0.0); f.y = clamp(f.y, -0.75, 0.75); f = normalize(f); vec3 s = normalize(vec3(-f.z, 0.0, f.x) + vec3(0.0, 0.0, 1e-4)), u = cross(s, f);
    /* 一阵一阵的银光：波从鱼群里传过去，经过的鱼侧一下身 */
    float wv = sin(dot(p0, vec3(0.9, 0.7, 0.5)) - t * 1.9 + aI.x * 0.9), ro = uE.w > 1.5 ? 0.85 * smoothstep(0.72, 1.0, wv) : 0.0; ro += 0.14 * sin(t * 0.9 + aI.z * 20.0); float cr = cos(ro), sr = sin(ro); vec3 s2 = s * cr + u * sr, u2 = u * cr - s * sr; vF = ro;
    vec3 q = position, n = normal; float z = uSz * (0.86 + 0.28 * aI.w); swim(q, n, vec4(t * uWv * (0.9 + 0.2 * aI.y) + aI.x * 40.0, 0.0, 0.9 + 0.2 * aI.z, 0.6), aA, aB);
    vW = p0 + (f * q.x + u2 * q.y + s2 * q.z) * z; vAB = vec2(aA, aB); vR = color.r; vec4 mv = viewMatrix * vec4(vW, 1.0); vN2 = mat3(viewMatrix) * (f * n.x + u2 * n.y + s2 * n.z); vV2 = -mv.xyz; vU = uv; vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
const FS = /* glsl */ `uniform sampler2D uMap; uniform vec3 uFog, uSky, uGnd, uSunC; uniform vec2 uNF; uniform float uMet, uPh, uTime; varying vec2 vU; varying vec3 vN2, vV2, vW; varying float vD, vF, vR; varying vec2 vAB; ${CAUST}
  void main(){ vec3 c = texture2D(uMap, vU).rgb, v = normalize(vV2 + vec3(0.0, 0.0, 1e-4)), n = normalize(vN2 + vec3(0.0, 0.0, 1e-4)); float fin = step(0.5, vAB.y) * step(vAB.y, 3.5), eye = step(3.5, vAB.y);
    if (uPh > 0.5) { /* 照片鱼：鳞片的明暗当作起伏，光打上去一片片地闪 */ vec2 ax = dFdx(vU), ay = dFdy(vU); vec3 L3 = vec3(0.3, 0.55, 0.15); float h0 = dot(c, L3); vec2 dh = vec2(dot(texture2D(uMap, vU + ax).rgb, L3), dot(texture2D(uMap, vU + ay).rgb, L3)) - h0; vec3 sx = dFdx(-vV2), sy = dFdy(-vV2), r1 = cross(sy, n), r2 = cross(n, sx); float dt = dot(sx, r1); vec3 gr = sign(dt) * (dh.x * r1 + dh.y * r2); float bk = 0.012 * (1.0 - fin) * (1.0 - eye); n = normalize(abs(dt) * n - gr * bk * clamp(1.4 - 260.0 * length(ax), 0.0, 1.0) + vec3(0.0, 0.0, 1e-9)); }
    float nv = dot(n, v); if (nv < -0.4) n = -n; else if (nv < 0.0) n = normalize(n - v * nv * 1.05); vec3 up = normalize((viewMatrix * vec4(0.12, 0.97, 0.2, 0.0)).xyz); float h = dot(n, up);
    vec3 o, l = mix(uGnd, uSky, 0.5 + 0.5 * h) * 0.62 + uSunC * (max(h, 0.0) * 1.05 + 0.18 * max(dot(n, v), 0.0)); float ph = max(dot(reflect(-v, n), up), 0.0), sp = pow(ph, 14.0) + 0.35 * pow(max(dot(n, v), 0.0), 8.0) * max(vF, 0.0);
    if (uPh > 0.5) { nv = max(dot(n, v), 0.0); float cs = aqCaust(vW.xz * 0.55 + vW.y * vec2(0.21, 0.13), uTime); l = mix(uGnd, uSky, 0.5 + 0.5 * h) * 0.72 + uSunC * (max(h, 0.0) * (0.55 + 0.75 * cs) + 0.24 * nv + 0.2 * fin); float fr = pow(1.0 - nv, 3.0) * (1.0 - fin);
      c *= vR; o = c * l; o += (0.12 + 0.88 * c) * uSunC * (sp * uMet * 1.1 + 0.16 * pow(ph, 30.0) * (1.0 - fin) + 0.9 * eye * pow(ph, 60.0)) + uSky * fr * 0.14 * (0.4 + uMet); /* 鳍是薄膜，透出后面的水 */ o = mix(o, mix(uFog, uSky, 0.12) * 0.9, fin * (0.1 + 0.3 * vAB.x)); }
    else o = c * l * (1.0 + 0.3 * uMet) + (0.3 + c) * uSunC * sp * uMet * 1.25;
    float w = max(vD - uNF.x, 0.0) / max(uNF.y - uNF.x, 0.1); o *= exp(-w * vec3(1.5, 0.42, 0.3)); gl_FragColor = vec4(mix(o, uFog, 1.0 - exp(-pow(w * 1.55 + 1e-5, 1.25))), 1.0); }`;
const G = {};
const geoS = (id, q) => (G[id + q] ||= isPhoto(id) ? photoGeo(id, q) : build(SMALL[id].parts(), { q, ua: SMALL[id].ua || cellOf(id) }));
const TAU = 6.2832, sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), sst = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export class School {
  /** o：n 条数，m 游法，met 银亮程度，place(i, R) → aJ 四个数 */
  constructor(scene, id, { n, m, met = 0.35, size = 0, wv = 9, place = null, seed = 1, q: qa = 1 }) {
    const S = SMALL[id], b = geoS(id, qa), g = new THREE.InstancedBufferGeometry(); g.index = b.index; for (const k of ["position", "normal", "uv", "color", "aA", "aB"]) g.setAttribute(k, b.attributes[k]); let q = seed * 7919 + 13; const R = () => { q = (Math.imul(q, 1103515245) + 12345) & 0x7fffffff; return q / 0x7fffffff; }; this.R = R; this.max = n; this.I = new Float32Array(n * 4); this.J = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) this.I[i] = R(); g.setAttribute("aI", new THREE.InstancedBufferAttribute(this.I, 4)); g.setAttribute("aJ", (this.jt = new THREE.InstancedBufferAttribute(this.J, 4))); g.instanceCount = n; this.id = id; this.m = m; this.g = g; this.size = size || S.size; this.t = 0; this.A = caps(); this.E = caps(); this.sc = new Float32Array(NCAP); this.ix = new Int16Array(NCAP); this.mid = { x: 0, y: 0, z: 0, r: 3 };
    const u = (this.u = { ...FU, uA: { value: this.A }, uB: { value: this.E }, uNc: { value: 0 }, uT: { value: 0 }, uM: { value: m }, uSz: { value: this.size }, uWv: { value: wv }, uMet: { value: met }, uPh: { value: isPhoto(id) ? 1 : 0 }, tCaus: U.tCaus, uC: { value: new THREE.Vector4() }, uR: { value: new THREE.Vector4(1, 1, 0, 0) }, uE: { value: new THREE.Vector4() }, uW: { value: new THREE.Vector4() }, uSw: { value: new THREE.Vector4(...S.sw) }, uFl: { value: new THREE.Vector4(...S.fl) } }); u.uMap = { value: tex(isPhoto(id) ? "fish/" + id : S.map || "ocean/small") };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS })); this.mesh.frustumCulled = false; scene.add(this.mesh); if (place) this.place(place);
  }
  place(f) { for (let i = 0; i < this.max; i++) { const j = f(i, this.R, this.max); for (let k = 0; k < 4; k++) this.J[i * 4 + k] = j[k] || 0; } this.jt.needsUpdate = true; }
  count(k) { this.g.instanceCount = Math.max(1, Math.round(this.max * k)); }
  /** sp 可以随时变快变慢：时间自己累加，不会跳 */
  tick(dt, sp = 1) { this.t += dt * sp; this.u.uT.value = this.t; }
  /** 从所有大动物里挑出离这群鱼最近的几只，写进让开区 */
  shy(L) { const c = this.mid, K = this.sc, X = this.ix; K.fill(1e9); X.fill(-1); for (let i = 0; i < L.length; i++) { const { a, b } = L[i], ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z, h = sat(((c.x - a.x) * ex + (c.y - a.y) * ey + (c.z - a.z) * ez) / Math.max(1e-4, ex * ex + ey * ey + ez * ez)), d = Math.hypot(c.x - a.x - ex * h, c.y - a.y - ey * h, c.z - a.z - ez * h) - c.r - 5 * a.w; let k = NCAP - 1; if (d >= K[k]) continue; while (k > 0 && K[k - 1] > d) { K[k] = K[k - 1]; X[k] = X[k - 1]; k--; } K[k] = d; X[k] = i; }
    let n = 0; for (let k = 0; k < NCAP; k++) { if (X[k] < 0 || K[k] > 0) { this.A[k].set(0, -99, 0, 0.01); this.E[k].set(0, -99, 1, 0.01); } else { this.A[k].copy(L[X[k]].a); this.E[k].copy(L[X[k]].b); n = k + 1; } } this.u.uNc.value = n; }
  /** 第 i 条鱼此刻在哪（和着色器里的 P 一样） */
  at(i, o, t = this.t, avoid = true) {
    const I = this.I, J = this.J, a = I[i * 4], b = I[i * 4 + 1], c = I[i * 4 + 2], d = I[i * 4 + 3], jx = J[i * 4], jy = J[i * 4 + 1], jz = J[i * 4 + 2], jw = J[i * 4 + 3], u = this.u, C = u.uC.value, R = u.uR.value, E = u.uE.value, W = u.uW.value, S = Math.sin, K = Math.cos; let x, y, z;
    if (this.m === 0) { const th = W.x * t + jx / R.x + W.y + 0.05 * S(t * (0.3 + 0.3 * a) + b * TAU), cc = K(th), s = S(th); let nx = cc * R.y, nz = s * R.x; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const gx = cc * R.x + nx * jz, gz = s * R.y + nz * jz, cr = K(W.z), sr = S(W.z); x = C.x + gx * cr + gz * sr + S(t * 0.41 + a * TAU) * E.z; y = C.y + R.z * S(th * E.x + E.y) + jy + 0.7 * S(t * 0.53 + b * TAU) * E.z; z = C.z - gx * sr + gz * cr + S(t * 0.37 + c * TAU) * E.z; }
    else if (this.m === 1) { y = jy + 0.35 * S(t * 0.21 + a * TAU); const r = R.x * (0.82 + 0.3 * S(y * E.x + t * 0.17)) + jz, an = a * TAU + W.x * t * (1.25 - 0.3 * c) + y * 0.22; x = C.x + K(an) * r + E.y * S(y * 0.45 + t * 0.19); z = C.z + S(an) * r + E.y * K(y * 0.4 + t * 0.15); y += C.y; }
    else if (this.m === 2) { const m = Math.sqrt(c), ps = b * TAU + t * (0.1 + 0.05 * d); let rr = R.x * (0.46 + 0.52 * m * K(ps)); y = R.y * m * S(ps); const an = a * TAU + W.x * t * (1.4 - (0.55 * rr) / R.x); rr *= 1 + E.x * S(2 * an + t * 0.23 + y * 0.6) + 0.1 * S(3 * an - t * 0.31); let qx = K(an) * rr, qy = y * (1 + 0.22 * S(an + t * 0.19)), qz = S(an) * rr; const s = E.y; qx = qx * (1 + s) + y * 0.35 * S(t * 0.11); qz *= 1 - 0.25 * s; qy = qy * (1 - 0.3 * s) + s * 0.9 * S(qx * 0.55 + t * 0.4); qx += S(t * 0.7 + d * TAU) * 0.07; qy += S(t * 0.9 + a * 17) * 0.07; qz += K(t * 0.8 + b * 11) * 0.07; const cr = K(W.z), sr = S(W.z); x = C.x + qx * cr + qz * sr; y = C.y + qy; z = C.z + qz * cr - qx * sr; }
    else if (this.m === 3) { const k = E.w, f = (0.35 + 0.65 * k) * E.z; x = jx + (S(t * (0.23 + 0.2 * a) + b * TAU) + 0.35 * S(t * (0.9 + 0.5 * c) + a * TAU)) * f; y = jy * k + (1 - k) * (jw + 0.12 * b) + 0.55 * S(t * (0.37 + 0.25 * c) + d * TAU) * f; z = jz + 0.8 * K(t * (0.19 + 0.2 * d) + a * TAU) * f; x += E.x * S(t * 0.33 + z * 0.5); o.x = x; o.y = y; o.z = z; return o; }
    else { x = C.x + R.x * jx - R.z * jz + S(t * 0.47 + a * TAU) * E.z; y = C.y + R.y * jx + jy + 0.7 * S(t * 0.61 + b * TAU) * E.z; z = C.z + R.z * jx + R.x * jz + S(t * 0.39 + c * TAU) * E.z; o.x = x; o.y = y; o.z = z; return o; }
    if (avoid) for (let k = 0, n = u.uNc.value; k < n * 2; k++) { const i = k < n ? k : k - n, A = this.A[i], B = this.E[i], ex = B.x - A.x, ey = B.y - A.y, ez = B.z - A.z, h = sat(((x - A.x) * ex + (y - A.y) * ey + (z - A.z) * ez) / Math.max(ex * ex + ey * ey + ez * ez, 1e-4)), r = A.w + (B.w - A.w) * h + this.size * 0.36; let dx = x - A.x - ex * h, dy = y - A.y - ey * h, dz = z - A.z - ez * h; const l = Math.hypot(dx, dy, dz); if (l > 1e-3) { dx /= l; dy /= l; dz /= l; } else { dx = 0; dy = 1; dz = 0; } const s = k < n ? (Math.sqrt(l * l + r * r) - l) * (1 - sst(r, 5 * r + 0.02, l)) : Math.max(r - l, 0); x += dx * s; y += dy * s; z += dz * s; }
    o.x = x; o.y = y; o.z = z; return o;
  }
}
