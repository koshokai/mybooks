// 冷水甲壳动物：红帝王蟹、松叶蟹（灰眼雪蟹）、美洲螯龙虾。按真实解剖逐节建模，步态、举螯、触角、蜕壳都在着色器里动
import * as THREE from "three";
import { Geo, U, rng, noise3, fbm3, col, clamp, lerp, smooth } from "./gfx.js";
import { sea, tube } from "./corals.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z), L3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * clamp(t, 0, 1)), PI = Math.PI;
const _d = V(), _s = V(), _n = V(), UP = V(0, 1, 0);
/** 带髋关节信息的几何体。aL = (步态相位, 左右, 离髋远近, 类型)：0 身体 1 步足 2 螯 3 眼 5 触角 6 腹部 */
class Rig {
  constructor(seed) { this.g = new Geo(); this.H = []; this.L = []; this.R = rng(seed); this.seed = seed; }
  part(tag, hip, len, f) { const g = this.g, s0 = g.n; f(g); for (let i = s0; i < g.n; i++) { const x = g.P[i * 3] - hip[0], y = g.P[i * 3 + 1] - hip[1], z = g.P[i * 3 + 2] - hip[2]; this.H.push(...hip); this.L.push(tag[0], tag[1], clamp(Math.hypot(x, y, z) / len, 0, 1), tag[2]); } }
  /** 一节肢体：两头圆、中间略收，横截面可压扁。c(u, 上下, 噪声) */
  bone(A, B, ra, rb, c, { bend = 0, fw = 1, fh = 1, nu = 10, nv = 14, waist = 0.1, point = 0, B: ab = 0, side = null } = {}) {
    const a = V(...A), b = V(...B); _d.copy(b).sub(a); const len = _d.length(); _d.normalize(); const s = side ? V(...side) : V().crossVectors(_d, UP).normalize(), n = V().crossVectors(s, _d).normalize(), d = _d.clone(), sd = this.seed;
    this.g.grid(nu, nv, (u, v) => { const an = v * PI * 2, q = point ? Math.pow(1 - u, point) * Math.sqrt(Math.min(1, u * 9 + 0.12)) : Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * u - 1), 9)), 0.5), r = Math.max(0.0006, lerp(ra, rb, u) * q * (1 - waist * Math.sin(PI * u))), co = Math.cos(an), si = Math.sin(an), bb = bend * Math.sin(PI * u * (point ? 0.5 : 1)) * (point ? 1 : 1);
      const p = [0, 1, 2].map((i) => a.getComponent(i) + d.getComponent(i) * len * u + s.getComponent(i) * co * r * fw + n.getComponent(i) * (si * r * fh + bb)); const ns = noise3(p[0] * 26, p[1] * 26, p[2] * 26, sd); const w = 1 + ns * 0.07; return { p: p.map((x, i) => x + (s.getComponent(i) * co * r * fw + n.getComponent(i) * si * r * fh) * (w - 1)), c: c(u, s.y * co + n.y * si, ns), B: ab }; });
    return { a, d, s, n, len, at: (u, an, r) => { const co = Math.cos(an), si = Math.sin(an), bb = bend * Math.sin(PI * u); return a.clone().addScaledVector(d, len * u).addScaledVector(s, co * r * fw).addScaledVector(n, si * r * fh + bb); }, dir: (an) => V().addScaledVector(s, Math.cos(an)).addScaledVector(n, Math.sin(an)) };
  }
  /** 圆锥刺 */
  spine(p, dir, l, r, c0, c1, sides = 6) { const e = p.clone().addScaledVector(dir, l), m = p.clone().addScaledVector(dir, l * 0.45); tube(this.g, [p.clone().addScaledVector(dir, -r * 0.6), m, e], (s) => Math.max(0.0008, r * (1 - s * 0.96)), (s) => L3(c0, c1, smooth(0.3, 1, s)), { sides, cap: false }); }
  build() { const g = this.g.build(); g.setAttribute("aH", new THREE.Float32BufferAttribute(this.H, 3)); g.setAttribute("aL", new THREE.Float32BufferAttribute(this.L, 4)); return g; }
}
const G = {};

/* ---------------- 红帝王蟹 Paralithodes camtschaticus：三对看得见的步足，全身是刺，右螯较大 ---------------- */
function kingGeo() {
  const R = new Rig(5), r = R.R, red = col("#6e1d1c"), deep = col("#3a0f14"), pur = col("#4a1c2c"), pale = col("#c79a72"), tip = col("#d9b48c"), dark = col("#1b0d0a"), mem = col("#8a5238");
  const O = [0, 0.33, 0], out = (a) => { const f = Math.max(0, Math.cos(a)); return [Math.cos(a) * (0.27 + 0.03 * f) - 0.02, Math.sin(a) * 0.315 * (1 - 0.30 * Math.pow(f, 1.4)) * (1 + 0.05 * Math.cos(a * 2 + 2.2 * 0))]; };
  const top = (x, z) => { const g1 = Math.exp(-(((x - 0.07) / 0.09) ** 2) - (z / 0.10) ** 2), br = Math.exp(-(((x + 0.09) / 0.11) ** 2) - ((Math.abs(z) - 0.16) / 0.085) ** 2), ca = Math.exp(-(((x + 0.14) / 0.07) ** 2) - (z / 0.07) ** 2), gr = Math.exp(-(((x + 0.02 + 0.25 * z * z) / 0.022) ** 2)); return 0.045 * g1 + 0.05 * br + 0.035 * ca - 0.022 * gr; };
  const surf = (u, a) => { const [ox, oz] = out(a), x = ox * u, z = oz * u; return [x, O[1] + 0.135 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.8)), 0.6) + top(x, z) * (1 - Math.pow(u, 6)), z]; };
  R.part([0, 0, 0], O, 1, (g) => {
    g.grid(46, 84, (q, v) => { const a = v * PI * 2, w = q * 2; if (w <= 1) { const p = surf(w, a), n = fbm3(p[0] * 9, p[1] * 9, p[2] * 9, 3, 5), k = noise3(p[0] * 40, p[1] * 40, p[2] * 40, 9); p[1] += 0.006 * k; return { p, c: L3(L3(L3(red, deep, 0.5 + n * 1.3), pur, smooth(0.0, 0.5, noise3(p[0] * 6, 3, p[2] * 6, 4))), pale, smooth(0.9, 1.0, w) * 0.35 + smooth(0.35, 0.6, k) * 0.12) }; } const u = 2 - w, [ox, oz] = out(a); return { p: [ox * u, O[1] - 0.085 * Math.pow(Math.max(0, 1 - Math.pow(u, 3)), 0.5), oz * u], c: L3(red, pale, smooth(1, 0.8, u)) }; });
    for (let i = 0; i < 78; i++) { const u = Math.sqrt((i + 3) / 82) * 0.97, a = i * 2.39996, p = surf(u, a), l = (0.026 + r() * 0.022) * (0.8 + 0.5 * u); if (Math.cos(a) > 0.95 && u > 0.8) continue; const d = V(p[0] * 1.6 * u, 0.8 - u * 0.45, p[2] * 1.6 * u).normalize(); R.spine(V(...p), d, l, 0.0125, L3(red, deep, r()), tip); }
    for (let i = 0; i < 30; i++) { const a = (i / 30) * PI * 2 + 0.1; if (Math.abs(Math.cos(a) - 1) < 0.03) continue; const [x, z] = out(a); R.spine(V(x, O[1] - 0.005, z), V(Math.cos(a), 0.25, Math.sin(a)).normalize(), 0.045 + r() * 0.02, 0.013, red, tip); }
    R.spine(V(0.265, O[1] + 0.03, 0), V(1, 0.28, 0).normalize(), 0.10, 0.02, red, tip, 8); for (const s of [1, -1]) R.spine(V(0.255, O[1] + 0.05, s * 0.03), V(0.8, 0.7, s * 0.3).normalize(), 0.055, 0.012, red, tip);
    R.bone([-0.24, O[1] - 0.02, 0], [-0.02, O[1] - 0.085, 0], 0.12, 0.15, (u, s) => L3(pale, red, 0.3 + s * 0.3), { fh: 0.35 }); // 折在身下的腹部
  });
  const lc = (k) => (u, s, n) => L3(L3(L3(red, deep, 0.35 + n), pur, k), pale, smooth(-0.15, -0.85, s) * 0.85);
  const legs = [[0.62, 1.0], [0.02, 1.06], [-0.6, 0.98]];
  for (const sd of [1, -1]) {
    legs.forEach(([a, k], i) => { const dx = Math.sin(a), dz = Math.cos(a) * sd, hip = [0.13 * dx + 0.02 - i * 0.03 * 0, 0.29, 0.19 * dz + 0.02 * sd], J = [[0, 0], [0.10, 0.015], [0.47, 0.27], [0.585, 0.27], [0.90, 0.035], [1.07, -0.285]].map(([q, y]) => [hip[0] + dx * q * k, hip[1] + y, hip[2] + dz * q * k]);
      R.part([(i * 0.67 + (sd > 0 ? 0 : 1)) * PI, sd, 1], hip, 1.05, () => { const S = [[0, 1, 0.052, 0.05, {}], [1, 2, 0.05, 0.045, { bend: 0.03, waist: 0.02 }], [2, 3, 0.047, 0.043, {}], [3, 4, 0.043, 0.03, { bend: 0.012, waist: 0.04 }]];
        for (const [p, q, ra, rb, o] of S) { const b = R.bone(J[p], J[q], ra, rb, lc(0.2 + i * 0.1), { fw: 0.86, ...o }); const n = Math.round(b.len * 34); for (let h = 0; h < n; h++) { const u = 0.1 + 0.84 * ((h + 0.5) / n), an = [1.25, 2.1, 0.35, 2.9, 1.65][h % 5], rr = lerp(ra, rb, u) * 0.9; R.spine(b.at(u, an, rr), b.dir(an).addScaledVector(b.d, 0.45).normalize(), (0.028 + r() * 0.024) * (1 - u * 0.25), 0.0095, red, tip, 5); } if (p) R.bone(J[p].map((v, x) => v - (J[q][x] - v) * 0.02), J[p].map((v, x) => v + (J[q][x] - v) * 0.05), ra * 0.86, ra * 0.86, () => mem, { nu: 4, nv: 10 }); }
        const e = J[4], f = J[5]; R.bone(e, f, 0.027, 0.014, (u, s, n) => L3(L3(red, pale, 0.25 + n * 0.4), dark, smooth(0.72, 0.95, u)), { point: 0.75, bend: 0.03, nu: 14 }); }); });
    claw(R, sd, { hip: [0.17, 0.28, sd * 0.10], arm: [[0.30, 0.30, sd * 0.24], [0.385, 0.29, sd * 0.255]], ra: 0.05, palm: sd > 0 ? 0.17 : 0.15, pw: sd > 0 ? 0.062 : 0.046, ph: sd > 0 ? 0.082 : 0.058, fing: sd > 0 ? 0.15 : 0.15, dir: [0.9, -0.12, -sd * 0.42], c: (u, s, n) => L3(L3(red, deep, 0.4 + n), pale, smooth(0.0, -0.8, s) * 0.8), tip: dark, spines: 14, sc: [red, tip] });
    eye(R, [0.262, O[1] + 0.012, sd * 0.036], [0.30, O[1] + 0.022, sd * 0.045], 0.0125, pale);
    whip(R, [[0.255, O[1] - 0.01, sd * 0.06], [0.36, O[1] + 0.05, sd * 0.13], [0.46, O[1] + 0.06, sd * 0.25]], 0.006, red, sd, 0.3);
  }
  return R.build();
}
/** 螯足：臂节 + 掌部 + 固定指 + 可动指（vB = 1 会张合） */
function claw(R, sd, o) {
  const J = [o.hip, ...o.arm]; R.part([0, sd, 2], o.hip, 0.75, () => {
    for (let i = 0; i < J.length - 1; i++) { const b = R.bone(J[i], J[i + 1], o.ra * (0.82 + i * 0.12), o.ra * (1 + i * 0.08), o.c, { waist: 0.05 }); if (o.spines) for (let h = 0; h < 5; h++) R.spine(b.at(0.2 + h * 0.15, 1.1 + (h % 3) * 0.5, o.ra * 0.9), b.dir(1.1 + (h % 3) * 0.5), 0.03, 0.009, ...o.sc, 5); }
    const d = V(...o.dir).normalize(), w = J[J.length - 1], at = (q) => [w[0] + d.x * q, w[1] + d.y * q, w[2] + d.z * q], flat = o.flat, sdv = V().crossVectors(d, UP).normalize(), nn = V().crossVectors(sdv, d).normalize();
    // 蟹的可动指在上方；螯龙虾的螯平放，可动指在内侧
    const mv = flat ? sdv.clone().multiplyScalar(sdv.z * sd > 0 ? -1 : 1) : nn, side = flat ? nn : sdv, P0 = at(-0.01), P1 = at(o.palm), S = side.toArray(), big = flat ? o.pw : o.ph, thin = flat ? o.ph : o.pw;
    const b = R.bone(P0, P1, 1, 1, o.c, { fw: thin, fh: big, side: S, nu: 18, nv: 20, waist: -0.12 }); if (o.spines) for (let h = 0; h < o.spines; h++) { const an = 0.5 + 2.1 * ((h * 0.618) % 1), u = 0.12 + 0.8 * (h / o.spines); R.spine(b.at(u, an, 0.96), b.dir(an).multiply(V(1, 1, 1)).normalize(), 0.026, 0.009, ...o.sc, 5); }
    const off = (k) => [P1[0] + mv.x * big * k - d.x * big * 0.35, P1[1] + mv.y * big * k - d.y * big * 0.35, P1[2] + mv.z * big * k - d.z * big * 0.35], ends = (k, l) => [P1[0] + mv.x * big * k + d.x * l, P1[1] + mv.y * big * k + d.y * l, P1[2] + mv.z * big * k + d.z * l];
    const fc = (u, s, n) => L3(o.c(0.5, s, n), o.tip, smooth(0.62, 0.95, u)); const sg = V().crossVectors(side, d).dot(mv) > 0 ? 1 : -1;
    R.bone(off(-0.42), ends(-0.22, o.fing), big * 0.56, big * 0.34, fc, { point: 0.55, bend: -sg * big * 0.22, side: S, fw: 0.72, nu: 16 });
    R.bone(off(0.46), ends(0.12, o.fing * 0.98), big * 0.46, big * 0.28, fc, { point: 0.55, bend: sg * big * 0.34, side: S, fw: 0.72, nu: 16, B: 1 });
    const tn = o.teeth || 5; for (let i = 0; i < tn; i++) { const u = 0.16 + 0.6 * (i / tn), p = V(...off(-0.42)).lerp(V(...ends(-0.22, o.fing)), u).addScaledVector(mv, big * 0.40 * (1 - u * 0.75)); R.spine(p, mv, big * (o.molar ? 0.2 : 0.12), big * (o.molar ? 0.16 : 0.07), o.c(0.5, -1, 0), [0.75, 0.68, 0.55], 6); }
  });
}
function eye(R, a, b, r, c) { R.part([a[2] > 0 ? 1 : -1, a[2] > 0 ? 1 : -1, 3], a, 0.2, (g) => { R.bone(a, b, r * 0.7, r * 0.8, () => c, { nu: 5, nv: 8 }); g.grid(10, 12, (u, v) => { const t = u * PI, an = v * PI * 2; return { p: [b[0] + Math.sin(t) * Math.cos(an) * r, b[1] + Math.cos(t) * r, b[2] + Math.sin(t) * Math.sin(an) * r], c: [0.012, 0.012, 0.014] }; }); }); }
function whip(R, pts, r, c, sd, len, n = 40, c2 = c) { const cv = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))); R.part([sd * 1.7, sd, 5], pts[0], len, (g) => tube(g, cv.getPoints(n), (s) => Math.max(0.0011, r * (1 - s * 0.8)), (s) => L3(c, c2, 0.5 + 0.5 * Math.sin(s * n * 1.7)), { sides: 6 })); }

/* ---------------- 松叶蟹（灰眼雪蟹）Chionoecetes opilio：扁平光滑的背甲，四对细长步足 ---------------- */
function snowGeo() {
  const R = new Rig(11), r = R.R, tan = col("#8a5c3e"), red = col("#8f4a30"), brn = col("#5a3c28"), pale = col("#d9bd98"), cream = col("#e6d3b4"), dark = col("#33201a");
  const O = [0, 0.27, 0], out = (a) => { const f = Math.max(0, Math.cos(a)), b = Math.max(0, -Math.cos(a)); return [Math.cos(a) * 0.245 * (1 + 0.05 * f), Math.sin(a) * 0.262 * (1 - 0.34 * Math.pow(f, 1.2)) * (1 + 0.04 * b)]; };
  const top = (x, z) => { const m = Math.exp(-(((x - 0.05) / 0.07) ** 2) - (z / 0.08) ** 2), br = Math.exp(-(((x + 0.06) / 0.1) ** 2) - ((Math.abs(z) - 0.13) / 0.075) ** 2), ca = Math.exp(-(((x + 0.12) / 0.055) ** 2) - (z / 0.05) ** 2), gr = Math.exp(-(((Math.abs(z) - 0.062 - 0.25 * Math.max(0, -x)) / 0.014) ** 2)) * smooth(0.12, 0.02, Math.abs(x + 0.05)); return 0.022 * m + 0.026 * br + 0.02 * ca - 0.014 * gr; };
  const surf = (u, a) => { const [ox, oz] = out(a), x = ox * u, z = oz * u; return [x, O[1] + 0.062 * Math.pow(Math.max(0, 1 - Math.pow(u, 3.4)), 0.55) + top(x, z) * (1 - Math.pow(u, 6)), z]; };
  R.part([0, 0, 0], O, 1, (g) => {
    g.grid(46, 84, (q, v) => { const a = v * PI * 2, w = q * 2; if (w <= 1) { const p = surf(w, a), n = fbm3(p[0] * 10, 1, p[2] * 10, 3, 7), k = noise3(p[0] * 52, 2, p[2] * 52, 3); p[1] += 0.0035 * Math.max(0, k); return { p, c: L3(L3(L3(tan, red, 0.45 + n * 1.2), brn, smooth(0.1, 0.5, noise3(p[0] * 7, 5, p[2] * 7, 2)) * 0.7), pale, smooth(0.3, 0.55, k) * 0.35 + smooth(0.93, 1, w) * 0.4) }; } const u = 2 - w, [ox, oz] = out(a); return { p: [ox * u, O[1] - 0.07 * Math.pow(Math.max(0, 1 - Math.pow(u, 3)), 0.5), oz * u], c: L3(tan, cream, smooth(1, 0.9, u)) }; });
    for (let i = 0; i < 60; i++) { const u = 0.35 + 0.6 * ((i * 0.618) % 1), a = i * 2.39996, p = surf(u, a); R.spine(V(...p), V(p[0], 0.6, p[2]).normalize(), 0.008 + r() * 0.006, 0.0075, tan, pale, 5); }
    for (let i = 0; i < 34; i++) { const a = 0.5 + (i / 34) * (PI * 2 - 1), [x, z] = out(a); R.spine(V(x, O[1], z), V(Math.cos(a), 0.15, Math.sin(a)).normalize(), 0.012 + (Math.cos(a) > 0.2 ? 0.012 : 0), 0.0075, tan, pale, 5); }
    for (const s of [1, -1]) R.bone([0.24, O[1] + 0.012, s * 0.02], [0.30, O[1] + 0.014, s * 0.034], 0.018, 0.008, () => tan, { fh: 0.45, point: 0.5, nu: 8 }); // 额前一对扁角
    R.bone([-0.21, O[1] - 0.03, 0], [0.05, O[1] - 0.073, 0], 0.05, 0.03, () => cream, { fh: 0.3 });
  });
  const lc = (u, s, n) => L3(L3(L3(tan, red, 0.5 + n), brn, smooth(0.25, 0.6, n) * 0.5), cream, smooth(0.15, -0.6, s) * 0.92);
  const legs = [[0.66, 0.96], [0.2, 1.05], [-0.24, 1.0], [-0.72, 0.7]];
  for (const sd of [1, -1]) {
    legs.forEach(([a, k], i) => { const dx = Math.sin(a), dz = Math.cos(a) * sd, hip = [0.15 * dx + 0.0, 0.235, 0.17 * dz + 0.025 * sd], J = [[0, 0], [0.075, 0.005], [0.50, 0.215 * (0.55 + 0.45 * k)], [0.60, 0.205 * (0.55 + 0.45 * k)], [0.90, 0.0], [1.08, -0.235]].map(([q, y]) => [hip[0] + dx * q * k, hip[1] + y, hip[2] + dz * q * k]);
      R.part([(i * 0.5 + (sd > 0 ? 0 : 0.5)) * PI * 1.1, sd, 1], hip, 1.05, () => { for (const [p, q, ra, rb, o] of [[0, 1, 0.033, 0.034, {}], [1, 2, 0.034, 0.029, { fw: 0.55, fh: 1.12, bend: 0.018, waist: 0.0, nu: 14 }], [2, 3, 0.029, 0.026, { fw: 0.62 }], [3, 4, 0.026, 0.017, { fw: 0.6, bend: 0.008, waist: 0.02 }]]) { const b = R.bone(J[p], J[q], ra * (0.7 + 0.3 * k), rb * (0.7 + 0.3 * k), lc, { fw: 0.8, ...o }); if (p === 1) for (let h = 0; h < 14; h++) { const u = 0.08 + h * 0.063; R.spine(b.at(u, 1.57 + (h % 2 ? 0.35 : -0.35), ra * 0.94), b.dir(1.57 + (h % 2 ? 0.5 : -0.5)), 0.0075, 0.005, red, pale, 4); } if (p) R.bone(J[p].map((v, x) => v - (J[q][x] - v) * 0.02), J[p].map((v, x) => v + (J[q][x] - v) * 0.04), ra * 0.74, ra * 0.74, () => L3(cream, tan, 0.45), { nu: 4, nv: 8, fw: 0.7 }); }
        R.bone(J[4], J[5], 0.0155, 0.009, (u, s, n) => L3(L3(tan, red, 0.4 + n), dark, smooth(0.8, 0.97, u)), { point: 0.8, bend: 0.018, fw: 0.7, nu: 12 }); }); });
    claw(R, sd, { hip: [0.16, 0.235, sd * 0.085], arm: [[0.27, 0.255, sd * 0.235], [0.33, 0.245, sd * 0.25]], ra: 0.026, palm: 0.115, pw: 0.024, ph: 0.036, fing: 0.115, dir: [0.8, -0.28, -sd * 0.55], c: (u, s, n) => L3(L3(tan, red, 0.5 + n), cream, smooth(0.35, -0.5, s) * 0.95), tip: col("#c9b498"), teeth: 7 });
    eye(R, [0.225, O[1] + 0.006, sd * 0.055], [0.252, O[1] + 0.02, sd * 0.07], 0.0125, pale);
    whip(R, [[0.24, O[1] - 0.012, sd * 0.045], [0.30, O[1] + 0.0, sd * 0.06], [0.36, O[1] + 0.02, sd * 0.09]], 0.003, tan, sd, 0.2, 14);
  }
  return R.build();
}

/* ---------------- 美洲螯龙虾 Homarus americanus：一大一小两只螯，长触角，六节腹部和尾扇 ---------------- */
function lobGeo() {
  const R = new Rig(23), oli = col("#2c3a30"), blk = col("#0e1310"), org = col("#a4501f"), blu = col("#24404a"), rust = col("#6a3218"), pale = col("#b9835a"), ant = col("#8c2c18");
  const skin = (p, s, n, k = 0) => { const m = fbm3(p[0] * 11, p[1] * 11, p[2] * 11, 3, 4), f = noise3(p[0] * 55, p[1] * 55, p[2] * 55, 8); return L3(L3(L3(L3(oli, blu, smooth(-0.1, 0.4, noise3(p[0] * 5, p[1] * 5, p[2] * 5, 6)) * 0.7), blk, smooth(0.0, 0.32, m) * 0.85), rust, smooth(0.28, 0.55, f) * 0.5 + k), org, smooth(-0.15, -0.75, s) * 0.9); };
  const Y = 0.15;
  R.part([0, 0, 0], [0, Y, 0], 1, (g) => {
    g.grid(46, 44, (u, v) => { const a = v * PI * 2, si = Math.sin(a), co = Math.cos(a), w = 0.094 * Math.min(1, Math.pow(Math.max(u, 0.0005) / 0.4, 0.5)) * (1 - 0.06 * smooth(0.85, 1, u)) * (u > 0.995 ? 0.9 : 1), ug = 0.56 - 0.16 * Math.max(0, -si * 0.5 + 0.5) + 0.05 * Math.abs(co), gr = 1 - 0.075 * Math.exp(-(((u - ug) / 0.016) ** 2)) * smooth(-0.6, 0.1, si); const x = 0.345 - 0.365 * u, p = [x, Y + si * w * (si > 0 ? 1.08 : 0.82) * gr + 0.012 * (1 - u) * (si > 0 ? 1 : 0), co * w * gr]; const k = noise3(p[0] * 60, p[1] * 60, p[2] * 60, 2); p[1] += k * 0.0012; return { p, c: skin(p, si, k) }; });
    R.spine(V(0.30, Y + 0.052, 0), V(1, 0.10, 0).normalize(), 0.13, 0.019, oli, org, 8); for (const s of [1, -1]) for (let i = 0; i < 3; i++) R.spine(V(0.325 + i * 0.028, Y + 0.056, s * (0.014 - i * 0.003)), V(0.8, 0.3, s * 0.8).normalize(), 0.018, 0.005, rust, org, 5);
    for (const s of [1, -1]) R.bone([0.29, Y - 0.02, s * 0.036], [0.36, Y - 0.005, s * 0.05], 0.022, 0.018, (u, q, n) => L3(oli, org, 0.4 + n), { nu: 8 });
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) R.bone([0.27 - i * 0.02, Y - 0.05, s * (0.012 + i * 0.012)], [0.33 - i * 0.012, Y - 0.085, s * (0.02 + i * 0.012)], 0.011, 0.005, () => org, { nu: 6, nv: 8 }); // 颚足
  });
  // 腹部：六节背板像瓦片一样叠着，每节两侧有下垂的尖片
  R.part([0, 0, 6], [-0.01, Y, 0], 0.62, (g) => {
    for (let i = 0; i < 6; i++) { const x0 = 0.005 - i * 0.056, rr = 0.086 * (1 - i * 0.055), yc = Y - 0.004 - 0.0035 * i * i * 0.5; g.grid(12, 34, (u, v) => { const a = -0.36 + v * (PI + 0.72), si = Math.sin(a), co = Math.cos(a), q = rr * (0.93 + 0.085 * smooth(0.0, 0.35, u) - 0.012 * smooth(0.85, 1, u)), ed = smooth(0.15, -0.3, si), x = x0 - u * 0.07 - ed * 0.012 * u, p = [x, yc + si * q * (si > 0 ? 0.98 : 1.15) - ed * 0.024 * Math.sin(PI * clamp(u * 0.9 + 0.1, 0, 1)), co * q * (1 + ed * 0.05)], k = noise3(p[0] * 60, p[1] * 60, p[2] * 60, 3); return { p, c: L3(skin(p, si + 0.35, k), org, smooth(0.86, 1, u) * 0.45 + ed * 0.35) }; }); }
    R.bone([0.0, Y - 0.028, 0], [-0.33, Y - 0.04, 0], 0.062, 0.045, () => pale, { fh: 0.55, waist: 0 });
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) R.bone([-0.04 - i * 0.056, Y - 0.05, s * 0.04], [-0.075 - i * 0.056, Y - 0.098, s * 0.05], 0.014, 0.008, () => org, { fw: 0.4, nu: 6, nv: 8 }); // 泳足
    const fan = (ang, l, w, y, s) => g.grid(16, 18, (u, v) => { const e = (v - 0.5) * 2, prof = Math.pow(Math.sin(PI * clamp(0.1 + u * 0.72, 0, 1)), 0.7) * (u > 0.97 ? 0.92 : 1), a = PI + ang, lx = u * l * (1 - 0.12 * e * e * u), lz = e * w * prof, rib = 0.004 * Math.cos(e * 9) * (1 - u) + 0.005 * (1 - e * e), p = [-0.335 + Math.cos(a) * lx - Math.sin(a) * lz * 1, y + rib - 0.03 * u * u - Math.abs(ang) * 0.012, Math.sin(a) * lx * -1 * 1 + Math.cos(a) * lz * -1], k = noise3(p[0] * 50, p[1] * 50, p[2] * 50, 5); void s; return { p, c: L3(L3(skin(p, 0.5, k), rust, 0.25), pale, smooth(0.9, 1, u) * 0.75 + smooth(0.88, 1, Math.abs(e)) * 0.25) }; });
    fan(0, 0.135, 0.04, Y - 0.028); for (const s of [1, -1]) { fan(s * 0.36, 0.15, 0.042, Y - 0.036); fan(s * 0.78, 0.15, 0.046, Y - 0.044); }
  });
  for (const sd of [1, -1]) {
    [[0.20, 0.55, 1.0], [0.145, 0.18, 1.04], [0.09, -0.22, 1.0], [0.035, -0.62, 0.92]].forEach(([hx, a, k], i) => { const dx = Math.sin(a), dz = Math.cos(a) * sd, hip = [hx, 0.105, sd * 0.05], J = [[0, 0], [0.045, 0.0], [0.155, 0.075], [0.205, 0.07], [0.30, -0.03], [0.355, -0.1]].map(([q, y]) => [hip[0] + dx * q * k, hip[1] + y, hip[2] + dz * q * k]); const c = (u, s, n) => L3(L3(oli, blu, 0.4 + n), org, smooth(0.2, -0.5, s) * 0.7 + smooth(0.85, 1, u) * 0.5);
      R.part([(i * 0.5 + (sd > 0 ? 0 : 0.6)) * PI, sd, 1], hip, 0.36, () => { [[0, 1, 0.0165, 0.015], [1, 2, 0.0145, 0.0125], [2, 3, 0.0125, 0.0115], [3, 4, 0.0112, 0.0085]].forEach(([p, q, ra, rb]) => R.bone(J[p], J[q], ra, rb, c, { nv: 10, nu: 8, fw: 0.85 })); R.bone(J[4], J[5], 0.0085, 0.004, (u) => L3(org, blk, smooth(0.75, 1, u)), { point: 0.7, nv: 8 }); if (i < 2) R.bone([J[4][0], J[4][1] - 0.004, J[4][2]], [J[5][0] + 0.012, J[5][1] + 0.006, J[5][2]], 0.006, 0.003, () => org, { point: 0.7, nv: 7 }); }); });
    const cr = sd > 0, cc = (u, s, n) => L3(L3(L3(oli, blk, 0.35 + n * 1.6), rust, smooth(0.1, 0.5, noise3(u * 7, s * 2, n * 3, 4)) * 0.45), org, smooth(-0.1, -0.7, s) * 0.92);
    claw(R, sd, { hip: [0.26, 0.105, sd * 0.045], arm: [[0.335, 0.135, sd * 0.115], [0.40, 0.14, sd * 0.155]], ra: 0.031, palm: cr ? 0.19 : 0.185, pw: cr ? 0.078 : 0.056, ph: cr ? 0.047 : 0.036, fing: cr ? 0.145 : 0.185, dir: [0.985, -0.14, sd * 0.12], flat: true, molar: cr, teeth: cr ? 5 : 11, c: cc, tip: org, spines: 0 });
    R.part([0, sd, 2], [0.26, 0.105, sd * 0.045], 0.75, () => { for (let i = 0; i < 5; i++) R.spine(V(0.37 + i * 0.045, 0.165 + (i === 0 ? 0 : 0.012), sd * (0.125 - i * 0.004)), V(0.3, 0.8, -sd * 0.5).normalize(), 0.02, 0.007, oli, org, 5); });
    eye(R, [0.315, Y + 0.035, sd * 0.026], [0.342, Y + 0.046, sd * 0.038], 0.0115, org);
    R.part([sd * 1.7, sd, 0], [0.34, Y, sd * 0.045], 1, () => { R.bone([0.345, Y + 0.0, sd * 0.05], [0.40, Y + 0.018, sd * 0.066], 0.0135, 0.0105, () => ant, { nu: 6, nv: 10 }); });
    whip(R, [[0.395, Y + 0.016, sd * 0.065], [0.52, Y + 0.10, sd * 0.13], [0.68, Y + 0.24, sd * 0.27], [0.78, Y + 0.37, sd * 0.48], [0.76, Y + 0.45, sd * 0.72]], 0.0066, ant, sd, 0.95, 90, org);
    for (const j of [0, 1]) whip(R, [[0.35, Y + 0.022, sd * 0.02], [0.42, Y + 0.07 + j * 0.02, sd * (0.03 + j * 0.02)], [0.50, Y + 0.10 + j * 0.05, sd * (0.05 + j * 0.05)]], 0.0036, ant, sd * (1.3 + j), 0.2, 22, org);
  }
  return R.build();
}
export const COLD = {
  king: { geo: kingGeo, size: 0.70, rad: 0.72, side: 0.95, speed: 0.13, gait: 26, rough: 0.55, name: "红帝王蟹", poly: 46 },
  snow: { geo: snowGeo, size: 0.60, rad: 0.62, side: 1.5, speed: 0.16, gait: 30, rough: 0.5, name: "松叶蟹", poly: 58 },
  lobster: { geo: lobGeo, size: 1.02, rad: 0.46, side: 0, speed: 0.15, gait: 44, rough: 0.42, name: "美洲螯龙虾", poly: 62 },
};
export const coldGeo = (sp) => (G[sp] ||= COLD[sp].geo());
export function coldMat(sp) {
  const C = COLD[sp], u = { uWalk: { value: 0 }, uGait: { value: 0 }, uNip: { value: 0 }, uRaise: { value: 0 }, uSoft: { value: 0 }, uShed: { value: 0 }, uSeam: { value: 0 }, uSide: { value: C.side ? 1 : 0 }, uCurl: { value: 0 }, uPh: { value: Math.random() * 9 }, uOpen: { value: sp === "lobster" ? 1 : 0 } };
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: C.rough, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.5, side: THREE.DoubleSide }); sea(m, { key: "cold" }); const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => { base(sh); Object.assign(sh.uniforms, u); sh.vertexShader = "attribute vec3 aH; attribute vec4 aL; uniform float uWalk, uGait, uNip, uRaise, uSide, uCurl, uPh, uOpen; varying vec3 vRest;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vRest = position; { vec3 q = transformed - aH; float ty = aL.w, tm = uTime + uPh;
        if (ty > 0.5 && ty < 1.5) { float ph = uGait + aL.x, s0 = sin(ph), li = max(0.0, cos(ph)) * 0.13 * uWalk * aL.z; float sw = s0 * 0.24 * uWalk * (1.0 - uSide * 0.7) + 0.02 * sin(tm * 0.6 + aL.x); float c = cos(sw), s = sin(sw); q = vec3(q.x * c + q.z * s, q.y + li, -q.x * s + q.z * c); q.xz *= 1.0 + 0.13 * s0 * uWalk * uSide * aL.z * aL.y; }
        else if (ty > 1.5 && ty < 2.5) { float op = (0.05 + 0.04 * sin(tm * 0.7 + aL.y) + uNip * 0.22 * (0.5 + 0.5 * sin(tm * 7.0 + aL.y * 2.0)) + uRaise * 0.32) * smoothstep(0.45, 0.95, aL.z) * vB * length(q) * 0.6; q += vec3(0.0, op * (1.0 - uOpen), -aL.y * op * uOpen); float w = sin(tm * 0.8 + aL.y * 1.5) * 0.04 + uRaise * 0.62 + uNip * 0.16 * sin(tm * 4.0 + aL.y * 3.0); float c = cos(w), s = sin(w); q.xy = vec2(q.x * c - q.y * s, q.x * s + q.y * c); float y2 = aL.y * (uRaise * 0.32 - uNip * 0.3); c = cos(y2); s = sin(y2); q.xz = vec2(q.x * c - q.z * s, q.x * s + q.z * c); }
        else if (ty > 2.5 && ty < 3.5) { q.xz += vec2(sin(tm * 0.7 + aL.x), cos(tm * 0.9 + aL.x)) * 0.1 * q.y; }
        else if (ty > 4.5 && ty < 5.5) { float k = aL.z * aL.z; q += vec3(-0.10 * uRaise, sin(tm * 1.3 + aL.x * 3.0) + 0.4 * sin(tm * 3.1 + aL.x), cos(tm * 1.0 + aL.x * 2.0)) * 0.13 * k * vec3(1.0, 1.0, 1.0); }
        else if (ty > 5.5) { float w = (uCurl + 0.05 * sin(tm * 0.6)) * aL.z; float c = cos(w), s = sin(w); q.xy = vec2(q.x * c - q.y * s, q.x * s + q.y * c); }
        transformed = aH + q; }`);
    sh.fragmentShader = "uniform float uSoft, uShed, uSeam; varying vec3 vRest;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      { vec3 q = vRest * ${C.poly.toFixed(1)}; float f3 = fb3(q * 0.9), f1 = fb3(q * 0.16 + 4.0); diffuseColor.rgb *= 0.58 + 0.84 * f3; float l = dot(diffuseColor.rgb, vec3(0.333)); // 表面颗粒、旧甲上的磨损和附着物
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.26, 0.19) * (0.5 + f3), smoothstep(0.58, 0.76, f1 + (f3 - 0.5) * 0.35) * 0.22 * (1.0 - uSoft)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + vec3(0.12, 0.075, 0.06), uSoft * 0.75); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l * 1.4 + 0.05) * vec3(1.05, 0.9, 0.74), uShed * 0.7);
        if (uSeam > 0.5) { float e = ${sp === "lobster" ? "abs(vRest.x + 0.004) * step(0.12, vRest.y) * step(abs(vRest.z), 0.09) + step(vRest.y, 0.12) + step(0.09, abs(vRest.z))" : "abs(length(vRest.xz * vec2(1.0, 0.86)) - 0.225) + step(-0.10, vRest.x) + step(vRest.y, 0.27)"}; float k = smoothstep(0.022, 0.012, e + 0.006 * (f3 - 0.5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.70, 0.56), k); } }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { vec3 gq = vRest * ${(C.poly * 1.5).toFixed(1)}; float fw = length(fwidth(gq)); vec3 gv = (viewMatrix * vec4(ngrad(gq) + 0.5 * ngrad(gq * 2.6), 0.0)).xyz * 0.38 * clamp(1.6 - fw, 0.0, 1.0) * (1.0 - uSoft * 0.5); normal = normalize(normal - (gv - dot(gv, normal) * normal)); }`); };
  m.customProgramCacheKey = () => "sea-cold-" + sp; return { m, u };
}
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _t = V();
const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class ColdCrab {
  constructor(d, hall) {
    this.d = d; this.hall = hall; this.c = COLD[d.sp]; this.size = this.c.size * (d.k || 1); this.g = new THREE.Group(); const { m, u } = coldMat(d.sp); this.u = u; this.body = new THREE.Mesh(coldGeo(d.sp), m); this.body.castShadow = this.body.receiveShadow = true; this.body.scale.setScalar(this.size); this.g.add(this.body); hall.scene.add(this.g);
    this.pos = V(0, 0, 0); this.yaw = Math.random() * 6.28; this.sg = Math.random() < 0.5 ? 1 : -1; this.mode = "rest"; this.mT = 1 + Math.random() * 6; this.goal = V(); this.sp = 0; this.full = 0; this.raise = 0; this.nip = 0; this.pen = 0; u.uSoft.value = d.soft ? 0.8 : 0; this.first = 1;
  }
  get r() { return this.c.rad * this.size; }
  goto(p, cb, fast) { this.goal.copy(p); this.mode = "walk"; this.mT = 25; this.cb = cb; this.fast = fast; const a = Math.atan2(-(p.z - this.pos.z), p.x - this.pos.x); if (this.c.side) this.sg = Math.abs(ang(a - this.c.side - this.yaw)) < Math.abs(ang(a + this.c.side - this.yaw)) ? 1 : -1; }
  update(dt, t) {
    const H = this.hall, p = this.pos, B = H.roam(this); this.mT -= dt; let want = 0, ma = this.yaw + this.c.side * this.sg;
    if (this.mode === "walk") { const dx = this.goal.x - p.x, dz = this.goal.z - p.z, d = Math.hypot(dx, dz); if (d < 0.08 || this.mT < 0) { this.mode = "rest"; this.mT = 5 + Math.random() * 12; const c = this.cb; this.cb = null; c && c(); } else { ma = Math.atan2(-dz, dx); const da = ang(ma - this.c.side * this.sg - this.yaw), tr = this.fast ? 1.5 : 0.7; this.yaw += clamp(da, -tr * dt, tr * dt); want = this.c.speed * (this.fast ? 2.1 : 1) * clamp(1.15 - Math.abs(da), 0.05, 1) * clamp(d * 4, 0.3, 1); } }
    else if (this.mode === "face") { const da = ang(this.fa - this.yaw); this.yaw += clamp(da, -1.1 * dt, 1.1 * dt); }
    else if (this.mode === "rest" && this.mT < 0) { if (Math.random() < 0.6) { for (let i = 0; i < 12; i++) { _t.set(lerp(B[0], B[1], Math.random()), 0, lerp(B[2], B[3], Math.random())); if (H.free(_t.x, _t.z, this)) break; } this.goto(_t); } else this.mT = 4 + Math.random() * 6; }
    this.sp = lerp(this.sp, want, 1 - Math.exp(-dt * 4)); p.x += Math.cos(ma) * this.sp * dt; p.z -= Math.sin(ma) * this.sp * dt;
    if (this.mode !== "hold") { for (const o of H.list) if (o !== this) { const dx = p.x - o.pos.x, dz = p.z - o.pos.z, d = Math.hypot(dx, dz), r = (this.r + o.r + (o.pen || 0)) * (this.mode === "face" || this.fast ? 0.72 : 1); if (d < r && d > 1e-3) { const k = (r - d) * Math.min(1, dt * 1.6); p.x += (dx / d) * k; p.z += (dz / d) * k; } } p.x = clamp(p.x, B[0], B[1]); p.z = clamp(p.z, B[2], B[3]); }
    this.pose(dt);
  }
  pose(dt) { const H = this.hall, p = this.pos, u = this.u; u.uGait.value += dt * (this.sp * this.c.gait / this.size) * 0.62; u.uWalk.value = lerp(u.uWalk.value, clamp(this.sp * 14, 0, 1), 1 - Math.exp(-dt * 6)); this.nip = Math.max(0, this.nip - dt * 0.35); u.uNip.value = lerp(u.uNip.value, Math.min(1, this.nip), 1 - Math.exp(-dt * 5)); u.uRaise.value = lerp(u.uRaise.value, this.raise, 1 - Math.exp(-dt * 3));
    const e = 0.3 * this.c.rad + 0.1, y = (H.ground(p.x + e, p.z) + H.ground(p.x - e, p.z) + H.ground(p.x, p.z + e) + H.ground(p.x, p.z - e) + H.ground(p.x, p.z) * 2) / 6, hx = H.ground(p.x + e, p.z) - H.ground(p.x - e, p.z), hz = H.ground(p.x, p.z + e) - H.ground(p.x, p.z - e), k = this.first ? 1 : 1 - Math.exp(-dt * 4); p.y = lerp(p.y, y, k); _n.set(-hx / (2 * e), 1, -hz / (2 * e)).normalize(); _q1.setFromUnitVectors(UP, _n); _q2.setFromAxisAngle(UP, this.yaw); this.g.quaternion.slerp(_q1.multiply(_q2), this.first ? 1 : 1 - Math.exp(-dt * 7)); this.first = 0; this.g.position.copy(p); this.g.position.y += 0.008 + 0.01 * Math.sin(u.uGait.value * 2) * u.uWalk.value * this.size; }
  dispose() { this.g.removeFromParent(); this.body.material.dispose(); }
}
export function coldMesh(sp) { const { m } = coldMat(sp), g = new THREE.Group(), b = new THREE.Mesh(coldGeo(sp), m); b.castShadow = b.receiveShadow = true; g.add(b); return g; }
