/* 海洋动物的共用造型工具：身体放样、鳍、皮肤图集的排布、骨架式的摆动。
   形体表在 fauna-shapes.js（运行时用），皮肤画法在 fauna-skin.js（只在烘焙贴图时用，运行时不载入）。
   约定：头朝 +x，全长为 1（x 从 0.5 到 -0.5），y 朝上，左右是 z。鳍的摆动权重写在 aA，种类写在 aB：
     0 身体  1 成对的胸鳍腹鳍（上下扇）  2 背鳍臀鳍尾鳍（左右摆）  3 鳐类的翼  4 眼睛（湿亮）
   带关节的部件（虾蟹鲎）另有 j = { p 关节点, ph 相位, alt 左右相位差 }，写进 aJ，摆法见 crew.js */
import * as THREE from "three";
import { Geo, clamp, lerp } from "./gfx.js";

/* ---------------- 曲线 ---------------- */
/** 按第 0 列插值的表：单调、无过冲的三次插值，返回其余各列 */
export function curve(T) {
  const n = T.length, m = T[0].length, D = [];
  for (let k = 1; k < m; k++) { const d = [], s = []; for (let i = 0; i < n - 1; i++) d.push((T[i + 1][k] - T[i][k]) / Math.max(1e-6, T[i + 1][0] - T[i][0])); for (let i = 0; i < n; i++) s.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (3 * (T[i + 1][0] - T[i - 1][0])) / ((2 * (T[i + 1][0] - T[i][0]) + (T[i][0] - T[i - 1][0])) / d[i - 1] + ((T[i + 1][0] - T[i][0]) + 2 * (T[i][0] - T[i - 1][0])) / d[i])); D.push(s); }
  return (x) => { let i = 0; while (i < n - 2 && x > T[i + 1][0]) i++; const a = T[i], b = T[i + 1], h = Math.max(1e-6, b[0] - a[0]), t = clamp((x - a[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t, o = []; for (let k = 1; k < m; k++) o.push((2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * D[k - 1][i] + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * h * D[k - 1][i + 1]); return o; };
}
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const tipU = (u) => 1 - Math.pow(1 - u, 1.7); // 鳍尖处取样更密，轮廓才圆

/* ---------------- 部件 ----------------
   每个部件：{ id, nu, nv, pos(u,v) → [x,y,z], A(u,v), B, pair, loop, cell }。loop 表示 v 方向首尾相接 */
/** 身体：st = [s, 中线高, 背高, 腹高, 半宽, 方度]，s 从吻端 0 到尾柄 1；x = 0.5 - s * bl */
export function body(st, bl, { nu = 64, nv = 28, pw = 1.35, x0 = 0.5, mod = null } = {}) {
  const f = curve(st); return { id: "body", nu, nv, loop: 1, st: f, bl, x0, sOf: (u) => Math.pow(u, pw), uOf: (s) => Math.pow(Math.max(0, s), 1 / pw), B: 0, A: () => 0,
    pos(u, v) { const s = Math.pow(u, pw), [cy, hu, hd, w, n] = f(s); if (u <= 0 || u >= 1) return [x0 - s * bl, cy, 0]; const a = v * 6.283185 - 1.570796, c = Math.cos(a), si = Math.sin(a), e = 2 / n, q = [x0 - s * bl, cy + Math.sign(si) * Math.pow(Math.abs(si), e) * (si > 0 ? hu : hd), Math.sign(c) * Math.pow(Math.abs(c), e) * w]; return mod ? mod(q, s, a) : q; } };
}
/** 硬鳍：root 根部，dir 展向，h 展长，T = [u, 前缘 x, 后缘 x]（相对根部），th 厚度；bow 让鳍尖向下（向后）弯 */
export function blade(id, root, dir, h, T, th, { pair = 0, B = pair ? 1 : 2, nu = 16, nv = 16, bow = 0, cell = 1, A = null, up = null } = {}) {
  const f = curve(T), d = norm(dir), n = up ? norm(up) : norm(cross([-1, 0, 0], d)); return { id, nu, nv, pair, B, cell, wrap: 1, A: A || ((u) => u * u),
    pos(u, v) { const s = tipU(u), [le, te] = f(s), a = v * 6.283185, w = 0.5 - 0.5 * Math.cos(a), x = lerp(le, te, w), k = Math.sin(a) * th * (1 - s * 0.8) * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(w, 0.62))), 0.85), b = bow * Math.pow(s, 1.4); return [root[0] + d[0] * s * h + x, root[1] + d[1] * s * h + n[1] * (k - b), root[2] + d[2] * s * h + n[2] * (k - b)]; } };
}
/** 沿着背或腹长出来的膜鳍：s0–s1 是根部在身体上的范围，T = [t, 高]，lean 是鳍条向后倒的程度；up = 1 背，-1 腹 */
export function ridge(id, bd, s0, s1, T, { up = 1, lean = 0.5, nu = 40, nv = 8, cell = 2, sink = 0.12, B = 2, flex = 1, cut = 0 } = {}) {
  const f = curve(T); return { id, nu, nv, B, cell, sheet: 1, A: (u, v) => v * v * flex,
    pos(u, v) { const s = lerp(s0, s1, u), [cy, hu, hd] = bd.st(s), h = f(u)[0], y0 = up > 0 ? cy + hu * (1 - sink) : cy - hd * (1 - sink); const L = lean * h * v; return [bd.x0 - s * bd.bl - L + cut * h * v * v, y0 + up * (h * v + (up > 0 ? hu : hd) * sink * v), 0]; } };
}
/** 尾鳍（膜）：T = [k, 前缘 x, 后缘 x]，k 从 -1（下尖）到 1（上尖），H 是半高 [上, 下] */
export function tailfin(id, root, H, T, { nu = 32, nv = 10, cell = 2, flex = 1 } = {}) {
  const f = curve(T); return { id, nu, nv, B: 2, cell, sheet: 1, A: (u, v) => v * v * flex,
    pos(u, v) { const k = u * 2 - 1, [le, te] = f(k); return [root[0] + lerp(le, te, v), root[1] + k * (k > 0 ? H[0] : H[1]), 0]; } };
}
/** 成对的膜鳍（硬骨鱼的胸鳍、腹鳍）：像一把扇子，从根部向后下方张开；a0–a1 是鳍条角度（0 朝后，正朝上），R(t) 是鳍条长 */
export function fan(id, root, base, a0, a1, T, { out = 0.5, nu = 18, nv = 8, cell = 1, flex = 1 } = {}) {
  const f = curve(T); return { id, nu, nv, pair: 1, B: 1, cell, sheet: 1, A: (u, v) => v * v * flex,
    pos(u, v) { const a = lerp(a0, a1, u), r = f(u)[0] * v, z = out * r * (1 - 0.35 * v); return [root[0] - Math.cos(a) * r * Math.sqrt(Math.max(0.05, 1 - out * out)), root[1] + (u - 0.5) * base + Math.sin(a) * r, root[2] + z]; } };
}
/** 鳐类的体盘：q 是离中线的比例 0–1；T = [q, 前缘 x, 后缘 x, 上厚, 下厚, 抬高]，W 是半宽。上下两面各一张图 */
export function disc(T, W, { nu = 40, nv = 26, B = 3, peak = 0.62 } = {}) {
  const f = curve(T), mk = (id, top, main) => ({ id, nu, nv, pair: 1, B, main, wrap: 1, out: [0, top ? 1 : -1, 0], A: (u) => u, pos(u, v) { const q = 1 - Math.pow(1 - u, 1.25), [le, te, hu, hd, y] = f(q), w = 0.5 - 0.5 * Math.cos(v * 3.14159), e = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(w, peak))), 0.8); return [lerp(le, te, w), y + (top ? hu : -hd) * e, q * W]; } });
  return [mk("top", 1, [0, 0, 0.5, 0.64]), mk("bot", 0, [0.5, 0, 1, 0.64])];
}
/** 眼睛：嵌进头里的半球；look 稍微朝前 */
export function eye(p, r, { sq = 0.55, nrm = [0.12, 0.1, 1], cell = 1 } = {}) {
  const n = norm(nrm), t = norm(cross([0, 1, 0], n)), b = cross(n, t); return { id: "eye", nu: 6, nv: 14, pair: 1, B: 4, cell, loop: 1, A: () => 0, pos(u, v) { const th = u * 1.571, ph = v * 6.283185, q = Math.sin(th) * r, h = Math.cos(th) * r * sq, c = Math.cos(ph) * q, s = Math.sin(ph) * q; return [p[0] + t[0] * c + b[0] * s + n[0] * h, p[1] + t[1] * c + b[1] * s + n[1] * h, p[2] + t[2] * c + b[2] * s + n[2] * h]; } };
}
/** 贴在身体表面上的眼睛：给 x、y，自己算出 z */
export function eyeOn(b, x, y, r, o = {}) { const s = (b.x0 - x) / b.bl, [cy, hu, hd, w, n] = b.st(s), k = Math.min(0.98, Math.abs((y - cy) / (y > cy ? hu : hd))), z = w * Math.pow(Math.max(0, 1 - Math.pow(k, n)), 1 / n); return eye([x, y, z - r * (o.sink ?? 0.18)], r, o); }
/** 管子（尾鞭、触须、头鳍）：P 是折线点，r(s) 半径 */
export function whip(id, P, r, { nu = 14, nv = 8, pair = 0, B = 2, cell = 1, A = (u) => u * u, flat = 1, ref = null } = {}) {
  const f = curve(P.map((p, i) => [i / (P.length - 1), ...p])); return { id, nu, nv, pair, B, cell, loop: 1, A, pos(u, v) { const p = f(u), q = f(Math.min(1, u + 0.02)), o = f(Math.max(0, u - 0.02)), d = norm([q[0] - o[0], q[1] - o[1], q[2] - o[2]]), a = norm(cross(d, ref || (Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]))), b = cross(a, d), R = r(u), an = v * 6.283185, c = Math.cos(an) * R, s = Math.sin(an) * R * flat; return [p[0] + a[0] * c + b[0] * s, p[1] + a[1] * c + b[1] * s, p[2] + a[2] * c + b[2] * s]; } };
}

/* ---------------- 图集：身体占上面 64%，鳍和眼睛在下面 16 个格子里 ---------------- */
const PADX = 0.006, BODY_H = 0.64;
/** key 相同的部件（一排腿、一把触手）合用一格 */
export function pack(parts) { let c = 0; const K = {}; for (const p of parts) { if (p.rect) continue; if (p.key && K[p.key]) { p.rect = K[p.key].rect; continue; } if (p.key) K[p.key] = p; if (p.id === "body" || p.main) { p.rect = p.main || [0, 0, 1, BODY_H]; continue; } const w = Math.min(p.cell || 1, 8); if ((c % 8) + w > 8) c += 8 - (c % 8); const r = Math.floor(c / 8), x = c % 8, H = (1 - BODY_H) / 2; p.rect = [x / 8, BODY_H + r * H, (x + w) / 8, BODY_H + (r + 1) * H]; c += w; } return parts; }
/** 部件参数 (u,v) → 贴图坐标。身体左右两边共用一侧的图：w 从腹 0 到背 1 */
export function uvOf(p, u, v) { const [x0, y0, x1, y1] = p.rect, w = p.half || p.id === "body" ? (v < 0.5 ? v * 2 : 2 - v * 2) : v; const pd = PADX; return [lerp(x0, x1, pd + u * (1 - 2 * pd)), 1 - lerp(y0, y1, pd + (1 - w) * (1 - 2 * pd))]; }

/** 合成几何体。q 是精细度（1 近看，0.5 鱼群）；ua 把图集再缩进大图的一格：[x, y, 宽, 高] */
export function build(parts, { q = 1, ua = null } = {}) {
  pack(parts); const g = new Geo(), W = [1, 1, 1], J = parts.some((p) => p.j) ? [] : null;
  for (const p of parts) for (const sd of p.pair ? [1, -1] : [1]) {
    const nu = Math.max(2, Math.round(p.nu * (p.id === "body" ? q : Math.min(1, q * 1.1)))), nv = Math.max(p.loop || p.wrap ? 4 : 1, Math.round(p.nv * q)), s0 = g.n, cols = p.id === "body" || p.half ? nv : nv + 1;
    for (let i = 0; i <= nu; i++) for (let j = 0; j < cols; j++) { const u = i / nu, v = j / nv, P = p.pos(u, v), t = uvOf(p, u, v), a = p.A ? p.A(u, v) : 0; g.v(P[0], P[1], P[2] * sd, W, 1, a, p.B || 0, ua ? ua[0] + t[0] * ua[2] : t[0], ua ? 1 - (ua[1] + (1 - t[1]) * ua[3]) : t[1]); if (J) { const j = p.j; j ? J.push(j.p[0], j.p[1], j.p[2] * sd, (j.ph || 0) + (sd < 0 ? j.alt ?? Math.PI : 0)) : J.push(0, 0, 0, 0); } }
    // 判断朝向：让法线朝外
    const uc = p.uc ?? 0.5, um = p.pos(uc, 0.25), um2 = p.pos(uc + 0.02, 0.25), vm = p.pos(uc, 0.27), n = cross([um2[0] - um[0], um2[1] - um[1], um2[2] - um[2]], [vm[0] - um[0], vm[1] - um[1], vm[2] - um[2]]), op = p.pos(uc, 0.75), out = p.out ? p.out : p.sheet ? (p.pair ? [0, 0, 1] : [0, 0, 1]) : [um[0] - op[0], um[1] - op[1], um[2] - op[2]], fl = (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) !== sd < 0;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = s0 + i * cols + j, b = a + cols, a2 = s0 + i * cols + ((j + 1) % cols), b2 = a2 + cols; if (fl) g.q(a, a2, b2, b); else g.q(a, b, b2, a2); }
  }
  const o = g.build(); if (J) o.setAttribute("aJ", new THREE.Float32BufferAttribute(J, 4)); weld(o); return o;
}
/** 位置重合的顶点共用一条法线，接缝就看不出来 */
function weld(g) { const P = g.attributes.position, N = g.attributes.normal, B = g.attributes.aB, M = new Map(); for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) * 2e4) + "," + Math.round(P.getY(i) * 2e4) + "," + Math.round(P.getZ(i) * 2e4) + "," + B.getX(i); const e = M.get(k); if (e) { e.n[0] += N.getX(i); e.n[1] += N.getY(i); e.n[2] += N.getZ(i); e.i.push(i); } else M.set(k, { n: [N.getX(i), N.getY(i), N.getZ(i)], i: [i] }); } for (const e of M.values()) if (e.i.length > 1) { const l = Math.hypot(...e.n); if (l > 0.3) for (const i of e.i) N.setXYZ(i, e.n[0] / l, e.n[1] / l, e.n[2] / l); } }

/* ---------------- 摆动：着色器和 JS 里是同一套公式（JS 版用来测间隙、点选、找嘴和鳃的位置） ----------------
   uSw = [吻端幅度, 一次项, 二次项, 波数]，uFl = [胸鳍扇动, 背臀尾鳍摆动, 翼幅（-1 表示身体上下摆，鲸豚用）, 翼的相位差（没有翼的鱼：左右胸鳍错开多少）]，aSw = [相位, 弯身, 幅度, 胸鳍相位比（鲸豚：侧向弯身）] */
export const SWIM = /* glsl */ `
  uniform vec4 uSw, uFl;
  void swim(inout vec3 p, inout vec3 n, vec4 s, float A, float B){
    float k = clamp(0.5 - p.x, 0.0, 1.25), az = abs(p.z), sg = p.z < 0.0 ? -1.0 : 1.0, k3 = k - 0.32;
    if (B > 0.5 && B < 1.5) { float f = sin(s.x * (uFl.z < -0.5 ? 0.5 : s.w) - A * 0.9 + (uFl.z == 0.0 ? sg * uFl.w : 0.0)); p.y += f * A * uFl.x; p.x -= abs(f) * A * uFl.x * 0.35; }
    else if (B > 1.5 && B < 2.5) p.z += sin(s.x - k * uSw.w - A * 1.1) * A * uFl.y;
    if (uFl.z > 0.0) { float w = az * az * 1.6 / (0.35 + az), u = uFl.z * s.z, f = s.x - az * uFl.w + p.x * 1.1, d = cos(f) * u * w; p.y += sin(f) * u * w - sin(s.x) * u * 0.045; p.z *= 1.0 - 0.10 * az * abs(sin(f)); n = normalize(n + vec3(-d * 1.1 * n.y, 0.0, d * uFl.w * sg * n.y)); }
    bool vt = uFl.z < -0.5; if (vt) { p = vec3(p.x, -p.z, p.y); n = vec3(n.x, -n.z, n.y); }
    float q = s.x - uSw.w * k, a = uSw.x + uSw.y * k + uSw.z * k * k, D = a * sin(q) * s.z + s.y * (k - 0.32) * (k - 0.32), d = ((uSw.y + 2.0 * uSw.z * k) * sin(q) - a * uSw.w * cos(q)) * s.z + 2.0 * s.y * (k - 0.32), r = 1.0 / sqrt(1.0 + d * d);
    p = vec3(p.x + p.z * d * r, p.y, D + p.z * r); n = vec3(n.x * r + n.z * d * r, n.y, n.z * r - n.x * d * r);
    if (vt) { p = vec3(p.x, p.z, -p.y); n = vec3(n.x, n.z, -n.y); float e = 2.0 * s.w * k3, h = 1.0 / sqrt(1.0 + e * e); p = vec3(p.x + p.z * e * h, p.y, s.w * k3 * k3 + p.z * h); n = vec3(n.x * h + n.z * e * h, n.y, n.z * h - n.x * e * h); }
  }`;
export function swimJS(o, x, y, z, S, F, ph, bend, amp, fr, A, B) {
  const k = clamp(0.5 - x, 0, 1.25), az = Math.abs(z);
  if (B === 1) { const f = Math.sin(ph * (F[2] < -0.5 ? 0.5 : fr) - A * 0.9 + (F[2] === 0 ? Math.sign(z) * F[3] : 0)); y += f * A * F[0]; x -= Math.abs(f) * A * F[0] * 0.35; } else if (B === 2) z += Math.sin(ph - k * S[3] - A * 1.1) * A * F[1];
  if (F[2] > 0) { const w = (az * az * 1.6) / (0.35 + az), f = ph - az * F[3] + x * 1.1; y += (Math.sin(f) * w - Math.sin(ph) * 0.045) * F[2] * amp; z *= 1 - 0.1 * az * Math.abs(Math.sin(f)); }
  const vt = F[2] < -0.5; if (vt) { const t = y; y = -z; z = t; }
  const q = ph - S[3] * k, a = S[0] + S[1] * k + S[2] * k * k, D = a * Math.sin(q) * amp + bend * (k - 0.32) ** 2, d = ((S[1] + 2 * S[2] * k) * Math.sin(q) - a * S[3] * Math.cos(q)) * amp + 2 * bend * (k - 0.32), r = 1 / Math.sqrt(1 + d * d);
  o[0] = x + z * d * r; o[1] = y; o[2] = D + z * r; if (vt) { const t = o[1]; o[1] = o[2]; const e = 2 * fr * (k - 0.32), h = 1 / Math.sqrt(1 + e * e), Z = -t; o[0] += Z * e * h; o[2] = fr * (k - 0.32) ** 2 + Z * h; } return o;
}
