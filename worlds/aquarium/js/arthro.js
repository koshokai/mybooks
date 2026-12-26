/* 甲壳、螺壳、腿、触手这些部件的做法。坐标同 fauna.js：头朝 +x，全长为 1，y 朝上，成对的部件只做 +z 这一边 */
import { curve, whip } from "./fauna.js";
import { clamp, lerp, smooth } from "./gfx.js";
const sm = (e, x) => Math.sin(1.5708 * clamp(x / e, 0, 1));
/** 盾形的甲：T = [离中线 q, 前缘 x, 后缘 x, 高, 底面高, 抬高]，W 半宽；e(q, w) 是从前到后的隆起；mod 再加细部 */
export function shield(id, T, W, { top = 1, main, B = 0, j = null, e = null, mod = null, nu = 26, nv = 34, pw = 1.25 } = {}) {
  const f = curve(T), E = e || ((q, w) => Math.pow(Math.max(0, Math.sin(3.14159 * w)), 0.7)); return { id, nu, nv, pair: 1, B, main, wrap: 1, j, half: 0, out: [0, top ? 1 : -1, 0], A: () => 0, f, pos(u, v) { const q = 1 - Math.pow(1 - u, pw), [le, te, hu, hd, y] = f(q), w = 0.5 - 0.5 * Math.cos(v * 3.14159), k = E(q, w), p = [lerp(le, te, w), y + (top ? hu : hd) * k, q * W]; return mod ? mod(p, q, w) : p; } };
}
/** 甲面上某处的高度（给眼睛、刺找位置） */
export const onShield = (S, x, z, W) => { const q = z / W, u = 1 - Math.pow(1 - q, 0.8); let b = null; for (let i = 0; i <= 60; i++) { const p = S.pos(u, i / 60); if (!b || Math.abs(p[0] - x) < Math.abs(b[0] - x)) b = p; } return b; };
/** 平旋的壳：R0 口部外缘半径，g 每转一圈缩小到几分之几，n 几圈，ov 盖住里圈多少，wd 宽高比，a0 壳口外缘的方位（壳从这里顺时针往后卷，外缘在下面）；rib(θ) 肋；c 壳心 */
export function coil(id, { c = [0, 0], R0, g, n, ov, wd, a0 = 0, rib = null, nu = 90, nv = 22, sq = 2, taper = 0.04 } = {}) {
  const k = Math.log(1 / g) / 6.283185; return { id, nu, nv, loop: 1, B: 0, A: () => 0, sOf: (u) => u, pos(u, v) { const th = u * n * 6.283185, Ro = R0 * Math.exp(-k * th), Ri = Ro * g * (1 - ov), rc = (Ro + Ri) / 2, h = ((Ro - Ri) / 2) * (1 + (rib ? rib(th, u) : 0)) * (u > 1 - taper ? Math.sqrt(Math.max(0, (1 - u) / taper)) : 1), a = v * 6.283185 - 1.570796, C = Math.cos(a), S = Math.sin(a), e2 = 2 / sq, y = Math.sign(S) * Math.pow(Math.abs(S), e2) * h, z = Math.sign(C) * Math.pow(Math.abs(C), e2) * h * wd * (1 - 0.18 * S), r = rc + y, an = a0 - th; return [c[0] + Math.cos(an) * r, c[1] + Math.sin(an) * r, z]; } };
}
/** 触手、触角：从 p 出发，方向 d，长 l，垂 sag；kind 6 会自己慢慢摆 */
export function feeler(id, key, p, d, l, r, { sag = 0, curl = 0, ph = 0, pair = 0, nu = 10, nv = 5, B = 6, side = 0, alt = 2.1 } = {}) {
  const P = []; for (let i = 0; i <= 6; i++) { const t = i / 6; P.push([p[0] + d[0] * l * t, p[1] + d[1] * l * t - sag * t * t + curl * t * t * t, p[2] + d[2] * l * t + side * t * t]); } const w = whip(id, P, (s) => r * (1 - 0.8 * s) + r * 0.05, { nu, nv, pair, B, cell: 1, A: (u) => u }); w.key = key; w.j = { p, ph, alt }; return w;
}
/** 步足：髋、几个关节、脚尖。R = 每个点的粗细 */
export function leg(id, key, P, R, { ph = 0, alt = Math.PI, nu = 14, nv = 6, B = 5, cell = 1, hip = P[0] } = {}) {
  const f = curve(R.map((r, i) => [i / (R.length - 1), r])), Q = []; /* 折线的关节处稍微收紧，看得出一节一节 */ for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 3; k++) { const t = k / 3; Q.push(P[i].map((v, m) => v + (P[i + 1][m] - v) * t)); } Q.push(P[P.length - 1]); const w = whip(id, Q, (s) => f(s)[0], { nu, nv, pair: 1, B, cell, A: () => 0 }); w.key = key; w.j = { p: hip, ph, alt }; return w;
}
/** 小尖刺 */
export const spike = (id, key, p, d, l, r, { pair = 0, B = 0, j = null, nu = 5, nv = 5 } = {}) => { const w = whip(id, [p, p.map((v, i) => v + d[i] * l * 0.5), p.map((v, i) => v + d[i] * l)], (s) => r * (1 - s) + r * 0.04, { nu, nv, pair, B, cell: 1, A: () => 0 }); w.key = key; w.j = j; return w; };
/** 整颗的眼珠（长在柄上），画法和 eye 一样 */
export const ball = (p, r, { nrm = [0, 0, 1], sq = 1, B = 9, j = null, nu = 10, nv = 14 } = {}) => { const l = Math.hypot(...nrm), n = nrm.map((v) => v / l), t0 = [n[2], 0, -n[0]], tl = Math.hypot(...t0) || 1, t = t0.map((v) => v / tl), b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]]; return { id: "eye", nu, nv, pair: 1, B, j, cell: 1, loop: 1, A: () => 0, pos(u, v) { const th = u * 3.0, a = v * 6.283185, q = Math.sin(th) * r, h = Math.cos(th) * r * sq, c = Math.cos(a) * q, s = Math.sin(a) * q; return [0, 1, 2].map((k) => p[k] + t[k] * c + b[k] * s + n[k] * h); } }; };
/** 给一批部件写上同一个关节（跟着腹部一起折的刺、桨） */
export const joint = (L, p, B) => { for (const q of L) { q.j = q.j || { p, ph: 0 }; if (B !== undefined) q.B = B; } return L; };
export { sm, clamp, lerp, smooth };
