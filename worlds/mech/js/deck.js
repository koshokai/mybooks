/*
 * 长明号的机库甲板：每次出击前都在这里。和太空战场是同一艘船，同一套颜色——暗色钢板、冷白灯带、琥珀色警示、青蓝色弹射轨。
 * 全部代码造型。灯光在载入时按顶点算好（灯带逐段采样，大件会挡光），着色器只补钢板细节和灯带在钢上的倒影；五次绘制。
 * 坐标：原点是机体站位，+Z 朝舱门；厅 x ±30，y 0..34，z -35..47，门洞 x ±15.5，y 0..27。
 */
import * as THREE from "three";
import { tex, SKY_GLSL, FOG_GLSL } from "./level.js";
import { Kit3 } from "./arms.js";
const PI = Math.PI;
// 颜色第四位是种类：0 钢 1 冷白灯 2 琥珀灯 3 弹射轨 4 警示斜纹 5 地板 6 不反光（人、软管） 7 喷字 8 屏幕
const ST = [0.105, 0.116, 0.136, 0], SD = [0.050, 0.057, 0.070, 0], SB = [0.022, 0.025, 0.031, 0], SW = [0.225, 0.240, 0.260, 0], AM = [0.34, 0.150, 0.026, 0], LW = [1, 1, 1, 1], LA = [1, 1, 1, 2], RL = [1, 1, 1, 3], HZ = [1, 1, 1, 4], FL = [0.058, 0.064, 0.074, 5], OUT = [0.060, 0.066, 0.078, 5];

class Hull extends Kit3 {
  constructor() { super(); this.K = []; this.U = []; }
  tri(a, b, c, k, glow, uv) { if (glow) k = LW; this.P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { this.C.push(k[0], k[1], k[2]); this.K.push(k[3] || 0); } this.U.push(...(uv || [0, 0, 0, 0, 0, 0])); }
  /** 放样：st = [t, 宽, 高, dx, dy]，axis x / y / z（y 朝下为正，和 Kit3 一样）。面的里外按侧面朝向统一翻正 */
  loft(st, k, { axis = "z", c = 0.28, o = [0, 0, 0] } = {}) {
    const at = (t, u, v) => (axis === "z" ? [u + o[0], v + o[1], t + o[2]] : axis === "y" ? [u + o[0], -t + o[1], v + o[2]] : [t + o[0], v + o[1], u + o[2]]);
    const R = st.map(([t, w, h, dx = 0, dy = 0]) => { const x = w / 2, y = h / 2, q = Math.min(x, y) * 2 * c; return [[x, y - q], [x - q, y], [-x + q, y], [-x, y - q], [-x, -y + q], [-x + q, -y], [x - q, -y], [x, -y + q]].map(([a, b]) => at(t, a + dx, b + dy)); }), M = st.map(([t, , , dx = 0, dy = 0]) => at(t, dx, dy)), F = []; let v = 0; const f3 = (a, b, d) => F.push([a, b, d]);
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < 8; j++) { const a = R[i][j], b = R[i][(j + 1) % 8], d = R[i + 1][(j + 1) % 8], e = R[i + 1][j], n = nrm([...a, ...b, ...d], 0), m = [0, 1, 2].map((q) => (a[q] + d[q]) / 2 - (M[i][q] + M[i + 1][q]) / 2); v += n[0] * m[0] + n[1] * m[1] + n[2] * m[2] || 0; f3(a, b, d); f3(a, d, e); }
    const r0 = R[0], r1 = R[R.length - 1]; for (let j = 1; j < 7; j++) { f3(r0[0], r0[j + 1], r0[j]); f3(r1[0], r1[j], r1[j + 1]); } for (const [a, b, d] of F) v < 0 ? this.tri(a, d, b, k) : this.tri(a, b, d, k); return this;
  }
  /** 平面细分成格子，灯光才能一格一格过渡。o 原点，u v 两条边，法线 = u × v */
  sheet(o, u, v, k, step = 3, uv = 0) { const L = (a) => Math.hypot(...a), nu = Math.max(1, Math.ceil(L(u) / step)), nv = Math.max(1, Math.ceil(L(v) / step)), p = (i, j) => [0, 1, 2].map((q) => o[q] + (u[q] * i) / nu + (v[q] * j) / nv), t = (i, j) => [i / nu, j / nv]; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { this.tri(p(i, j), p(i + 1, j), p(i + 1, j + 1), k, false, uv && [...t(i, j), ...t(i + 1, j), ...t(i + 1, j + 1)]); this.tri(p(i, j), p(i + 1, j + 1), p(i, j + 1), k, false, uv && [...t(i, j), ...t(i + 1, j + 1), ...t(i, j + 1)]); } return this; }
  /** 长方体（棱角分明，不倒角）：中心 + 尺寸 */
  bx(x, y, z, w, h, d, k, step = 4) { const a = w / 2, b = h / 2, c = d / 2; return this.sheet([x + a, y - b, z + c], [0, 0, -d], [0, h, 0], k, step).sheet([x - a, y - b, z - c], [0, 0, d], [0, h, 0], k, step).sheet([x - a, y + b, z + c], [w, 0, 0], [0, 0, -d], k, step).sheet([x - a, y - b, z - c], [w, 0, 0], [0, 0, d], k, step).sheet([x - a, y - b, z + c], [w, 0, 0], [0, h, 0], k, step).sheet([x + a, y - b, z - c], [-w, 0, 0], [0, h, 0], k, step); }
}
const nrm = (P, i) => { const ux = P[i + 3] - P[i], uy = P[i + 4] - P[i + 1], uz = P[i + 5] - P[i + 2], vx = P[i + 6] - P[i], vy = P[i + 7] - P[i + 1], vz = P[i + 8] - P[i + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

/** 喷字：船名、机位号、箭头。画在一张画布上，按格子取 */
function stencil(an) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d"), F = '"Noto Sans SC","PingFang SC","Microsoft YaHei","WenQuanYi Zen Hei",sans-serif'; g.fillStyle = "#000"; g.fillRect(0, 0, 1024, 512); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "900 208px " + F; g.fillText("长 明", 256, 132); g.font = "800 40px " + F; g.fillText("夜航队 · 第一机库", 256, 236); // 左上 512×256
  g.font = "900 230px " + F; g.fillText("01", 768, 138); // 右上
  g.font = "800 72px " + F; g.fillText("弹射区 · 禁止停留", 384, 320); g.font = "800 44px " + F; g.fillText("NO STANDING · CATAPULT", 384, 382); // 左下 768×128（y 256..416）
  g.save(); g.translate(896, 340); for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(-70, 40 - i * 60); g.lineTo(0, -20 - i * 60); g.lineTo(70, 40 - i * 60); g.lineTo(70, 66 - i * 60); g.lineTo(0, 8 - i * 60); g.lineTo(-70, 66 - i * 60); g.fill(); } g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = an; return t;
}
const UVR = { name: [0, 0.5, 0.5, 1], num: [0.5, 0.5, 1, 1], warn: [0, 0.19, 0.75, 0.5], arrow: [0.77, 0.16, 0.98, 0.5] };

/** 顶灯带：[x, z0, z1]，都在 y = 30.6 */
const TOP = 30.6, STRIPS = []; for (const x of [-21, -7, 7, 21]) for (let i = 0; i < 6; i++) STRIPS.push([x, -31 + i * 13, -31 + i * 13 + 9.4]);

function build() {
  const H = new Hull(), O = []; /* O：挡光的大件 [x0,x1,y0,y1,z0,z1] */ const box = (x0, x1, y0, y1, z0, z1) => O.push([x0, x1, y0, y1, z0, z1]);
  // 地板、墙、顶
  H.sheet([-30, 0, 47], [60, 0, 0], [0, 0, -82], FL, 2.4); H.sheet([-30, 34, -35], [60, 0, 0], [0, 0, 82], SB, 10);
  H.sheet([-30, 0, -35], [60, 0, 0], [0, 34, 0], SD, 2.8); for (const s of [-1, 1]) H.sheet([30 * s, 0, s < 0 ? 47 : -35], [0, 0, s < 0 ? -82 : 82], [0, 34, 0], SD, 2.8);
  for (const s of [-1, 1]) H.sheet(s < 0 ? [-15.5, 0, 47] : [30, 0, 47], [-14.5, 0, 0], [0, 34, 0], SD, 3); H.sheet([15.5, 27, 47], [-31, 0, 0], [0, 7, 0], SD, 3);
  // 舷侧肋骨：每十米一道，下宽上窄朝里弯，托着顶梁
  for (let i = 0; i < 9; i++) { const z = -33 + i * 9.75; for (const s of [-1, 1]) { H.loft([[0, 2.4, 1.9, s * 29.2, z], [-3, 2.0, 1.7, s * 29.3, z], [-20, 2.0, 1.6, s * 29.3, z], [-27, 3.4, 1.6, s * 28.0, z], [-31, 5.0, 1.6, s * 25.6, z], [-34, 7.4, 1.6, s * 24.0, z]], ST, { axis: "y", c: 0.12 }); H.loft([[0, 3.0, 2.6, s * 29.2, z], [-1.6, 2.7, 2.2, s * 29.2, z]], SB, { axis: "y", c: 0.1 }); H.loft([[-7, 0.24, 0.5, s * 28.1, z], [-18, 0.24, 0.5, s * 28.1, z]], LW, { axis: "y", c: 0.1 }); } H.bx(0, 32.6, z, 48, 1.9, 1.3, ST, 5); }
  // 顶灯带、纵梁、管线
  for (const [x, a, b] of STRIPS) { H.bx(x, TOP + 0.62, (a + b) / 2, 1.9, 0.9, b - a + 0.8, SB, 9); H.bx(x, TOP, (a + b) / 2, 1.15, 0.22, b - a, LW, 9); }
  for (const x of [-14, 0, 14]) H.bx(x, 31.6, 6, 0.9, 1.6, 82, SD, 8); for (const [x, y, r] of [[-26.4, 24.6, 0.8], [-25.0, 25.9, 0.5], [26.4, 24.6, 0.8], [25.0, 25.9, 0.5]]) H.loft([[-34.6, r * 2, r * 2, x, y], [46.6, r * 2, r * 2, x, y]], SD, { c: 0.29 });
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) H.loft([[-32 + i * 10.6, 2.1, 2.1, s * 26.4, 24.6], [-31.4 + i * 10.6, 2.1, 2.1, s * 26.4, 24.6]], i % 4 ? ST : AM, { c: 0.29 });
  // 舷侧整备廊：两侧各一层格栅走道，栏杆、灯槽、支腿
  for (const s of [-1, 1]) { const y = 13.6, x = s * 25.2; H.bx(x, y, 3, 6.6, 0.55, 74, SD, 4); H.bx(s * 21.95, y - 0.05, 3, 0.2, 0.42, 74, HZ, 8); H.bx(x + s * 0.2, y - 0.42, 3, 0.7, 0.16, 70, LW, 9); box(x - 3.3, x + 3.3, y - 0.3, y + 0.3, -34, 40); for (const h of [1.1, 2.1]) H.loft([[-33.8, 0.13, 0.13, s * 22.05, y + h], [39.8, 0.13, 0.13, s * 22.05, y + h]], SW); for (let i = 0; i < 17; i++) H.loft([[-y, 0.15, 0.15, s * 22.05, -33.6 + i * 4.58], [-y - 2.1, 0.12, 0.12, s * 22.05, -33.6 + i * 4.58]], SW, { axis: "y" }); for (let i = 0; i < 5; i++) H.loft([[-13.4, 1.0, 1.0, s * 22.8, -28 + i * 15], [-7.6, 0.8, 0.8, s * 28.8, -28 + i * 15]], ST, { axis: "y", c: 0.15 }); }
  // 舷侧货位：导弹架、弹药箱、燃料罐（左右错开，不对称）
  const rack = (x, z, n, s) => { H.bx(x, 0.5, z, 5.6, 1, n * 2.3 + 1.4, SB, 4); for (const q of [-1, 1]) H.bx(x + q * 2.4, 3.4, z - (n * 2.3) / 2 - 0.2, 0.5, 5.8, 0.6, ST).bx(x + q * 2.4, 3.4, z + (n * 2.3) / 2 + 0.2, 0.5, 5.8, 0.6, ST); for (let r = 0; r < 2; r++) { H.bx(x, 1.5 + r * 2.7, z, 5.2, 0.3, n * 2.3 + 0.8, ST, 4); for (let i = 0; i < n; i++) { const zz = z - (n * 2.3) / 2 + 1.15 + i * 2.3, yy = 2.55 + r * 2.7; H.loft([[-2.8, 1.1, 1.1], [-2.4, 1.55, 1.55], [1.5, 1.55, 1.55], [2.6, 0.7, 0.7], [3.0, 0.12, 0.12]].map(([t, w, h]) => [t * s, w, h]), SW, { axis: "x", o: [x, yy, zz] }); H.loft([[1.52, 1.5, 1.5], [1.9, 1.32, 1.32]].map(([t, w, h]) => [t * s, w, h]), AM, { axis: "x", o: [x, yy, zz] }); } } box(x - 2.8, x + 2.8, 0, 6.4, z - n * 1.15 - 0.7, z + n * 1.15 + 0.7); };
  const crate = (x, y, z, w, h, d, k) => { H.loft([[z - d / 2, w * 0.94, h * 0.94, x, y + h / 2], [z - d / 2 + 0.3, w, h, x, y + h / 2], [z + d / 2 - 0.3, w, h, x, y + h / 2], [z + d / 2, w * 0.94, h * 0.94, x, y + h / 2]], k, { c: 0.1 }); for (const q of [-0.3, 0.3]) H.bx(x, y + h / 2, z + d * q, w + 0.14, h + 0.14, 0.4, SB, 9); H.bx(x, y + h * 0.72, z + d / 2 + 0.04, w * 0.3, 0.2, 0.08, LA, 9); box(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2); };
  const tank = (x, z, r, h, k) => { H.loft([[0, r * 1.7, r * 1.7, x, z], [-0.6, r * 2, r * 2, x, z], [-h + 0.8, r * 2, r * 2, x, z], [-h, r * 1.2, r * 1.2, x, z]], k, { axis: "y", c: 0.29 }); for (const y of [h * 0.25, h * 0.75]) H.loft([[-y, r * 2.1, r * 2.1, x, z], [-y - 0.4, r * 2.1, r * 2.1, x, z]], SB, { axis: "y", c: 0.29 }); H.loft([[-h * 0.5, r * 2.04, r * 2.04, x, z], [-h * 0.5 - 0.7, r * 2.04, r * 2.04, x, z]], AM, { axis: "y", c: 0.29 }); box(x - r, x + r, 0, h, z - r, z + r); };
  rack(-24.6, -22, 5, 1); rack(-24.6, 13, 4, 1); rack(24.6, 3, 5, -1); crate(-24.4, 0, -3.4, 5, 3.6, 6.4, SD); crate(-24.0, 3.6, -3.0, 4, 2.6, 4.6, ST); crate(-23.6, 0, 27, 5.4, 4.2, 7, ST); crate(24.2, 0, -14.4, 5, 4, 7, ST); crate(24.6, 4, -14.8, 4, 2.8, 5, SD); crate(23.6, 0, 24, 5.6, 3.4, 8, SD); tank(-22.6, -31, 2.2, 9, SW); tank(-17.2, -31.4, 2.2, 9, SW); tank(22.2, -31, 2.6, 10.5, ST); tank(16.0, -31.6, 1.8, 7.6, SW); tank(26.4, 34, 2, 8, SW);
  // 舰尾大舱壁：六边形的厚门、两道竖灯、船名
  H.loft([[-34.9, 30, 25, 0, 13.5], [-33.6, 30, 25, 0, 13.5], [-33.0, 27.4, 22.4, 0, 13.5]], ST, { c: 0.2 }); H.loft([[-33.4, 25.4, 20.4, 0, 13.5], [-32.8, 24.8, 19.8, 0, 13.5]], SD, { c: 0.2 }); for (const s of [-1, 1]) { H.bx(s * 9.2, 13.5, -32.5, 0.5, 14.6, 0.3, LW, 9); for (const y of [7, 13.5, 20]) H.loft([[-33.2, 3.2, 1.8, s * 13.2, y], [-31.9, 2.6, 1.3, s * 13.2, y]], SB, { c: 0.2 }); } H.bx(0, 13.5, -32.75, 0.24, 19.6, 0.2, SB, 9); for (const y of [4.6, 22.4]) H.bx(0, y, -32.6, 15.6, 0.7, 0.3, ST, 9); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) H.bx(s * (1.6 + i * 1.2), 4.6, -32.42, 0.5, 0.18, 0.1, LA, 9);
  const decal = (r, o, u, v, k = [0.62, 0.66, 0.70, 7]) => { const [a, b, c, d] = UVR[r], s = H.U.length; H.sheet(o, u, v, k, 6, 1); for (let i = s; i < H.U.length; i += 2) { H.U[i] = a + (c - a) * H.U[i]; H.U[i + 1] = b + (d - b) * H.U[i + 1]; } };
  decal("name", [-8, 9.6, -32.62], [16, 0, 0], [0, 8, 0]); decal("num", [-29.86, 15.8, 10.6], [0, 0, -13], [0, 6.5, 0], [0.55, 0.30, 0.07, 7]); decal("num", [29.86, 15.8, -2.6], [0, 0, 13], [0, 6.5, 0], [0.55, 0.30, 0.07, 7]);
  // 弹射轨：从机体脚下一直通到舱外，两条青蓝灯，中间是滑槽；外缘一圈警示斜纹
  for (const s of [-1, 1]) { H.bx(s * 5.6, 0.10, 30, 0.9, 0.16, 42, SB, 6).bx(s * 5.6, 0.2, 30, 0.34, 0.08, 41, RL, 3); H.bx(s * 7.6, 0.07, 30.5, 0.42, 0.06, 32, HZ, 8); } H.bx(0, 0.06, 32, 1.5, 0.06, 30, SB, 6);
  decal("warn", [-22, 0.05, 41], [0, 0, -17.6], [6.6, 0, 0], [0.62, 0.40, 0.10, 7]); decal("warn", [22, 0.05, 23.4], [0, 0, 17.6], [-6.6, 0, 0], [0.62, 0.40, 0.10, 7]); for (const z of [16, 26, 36]) decal("arrow", [2.4, 0.10, z], [-4.8, 0, 0], [0, 0, 5], [0.62, 0.40, 0.10, 7]);
  // 机位转台：三圈，灯嵌在缝里
  H.loft([[0, 25, 25, 0, 0], [-0.10, 25, 25, 0, 0], [-0.17, 24.4, 24.4, 0, 0]], FL, { axis: "y", c: 0.29 }); H.ring(0.14, 12.5, 0.34, AM, { glow: false, n: 56 }); H.ring(0.15, 11.7, 0.12, SW, { glow: false, n: 56 }); H.ring(0.16, 9.2, 0.16, SB, { glow: false, n: 48 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI + 0.13; H.bx(Math.cos(a) * 10.6, 0.17, Math.sin(a) * 10.6, 0.8, 0.14, 0.8, i % 3 ? LA : LW, 9); } for (const s of [-1, 1]) for (const z of [-0.4, 0.4]) H.bx(s * 2.6, 0.16, z * 6, 2.6, 0.08, 0.5, AM, 9);
  // 顶上的吊运机：两根桥梁加吊钩，暗色，只有边缘一条警示
  for (const z of [-20, 21]) { H.bx(0, 28.6, z, 50, 1.5, 1.6, ST, 5).bx(0, 28.6, z + 1.0, 50, 1.5, 0.5, SD, 6).bx(0, 27.75, z, 50, 0.2, 1.7, SB, 9); const x = z < 0 ? -11 : 13; H.bx(x, 27.2, z, 3.6, 1.9, 3.2, SD); for (const q of [-0.6, 0.6]) H.loft([[-26.4, 0.14, 0.14, x + q, z], [-21.6, 0.14, 0.14, x + q, z]], SB, { axis: "y" }); H.loft([[-21.8, 1.9, 1.0, x, z], [-20.4, 1.5, 0.9, x, z], [-19.6, 0.5, 0.5, x, z]], AM, { axis: "y", c: 0.2 }); box(-25, 25, 27.8, 29.4, z - 1, z + 1); }
  // 控制室：右侧廊道上一间斜窗小室，屏幕亮着；左侧墙上两块状态屏
  H.loft([[-30, 7, 6.4, 25.6, 17.4], [-20, 7, 6.4, 25.6, 17.4]], ST, { c: 0.14 }); H.sheet([22.0, 15.6, -29.2], [0, 0, 8.4], [0, 3.2, 0], [0.4, 0.9, 1.1, 8], 9, 1); box(22, 29, 14, 20.6, -30, -20); H.bx(-29.5, 19.4, -8, 0.6, 5.4, 9, SB, 9); H.sheet([-29.15, 17.2, -3.9], [0, 0, -8.2], [0, 4.4, 0], [0.4, 0.9, 1.1, 8], 9, 1);
  // 机务：给个大小
  const man = (x, z, a, k, y = 0) => { const c = Math.cos(a), s = Math.sin(a), q = (u, v) => [x + u * c - v * s, z + u * s + v * c]; for (const f of [-0.16, 0.16]) { const [u, v] = q(f, 0); H.loft([[-y, 0.26, 0.3, u, v], [-y - 0.95, 0.26, 0.28, u, v]], [0.05, 0.055, 0.065, 6], { axis: "y" }); } H.loft([[-y - 0.92, 0.52, 0.32, x, z], [-y - 1.25, 0.56, 0.36, x, z], [-y - 1.55, 0.62, 0.34, x, z], [-y - 1.62, 0.3, 0.26, x, z]], k, { axis: "y" }); for (const f of [-0.4, 0.4]) { const [u, v] = q(f, 0.05); H.loft([[-y - 0.85, 0.16, 0.18, u, v], [-y - 1.55, 0.19, 0.2, u, v]], k, { axis: "y" }); } H.loft([[-y - 1.64, 0.26, 0.28, x, z], [-y - 1.95, 0.27, 0.3, x, z], [-y - 2.0, 0.16, 0.18, x, z]], [0.55, 0.57, 0.58, 6], { axis: "y" }); };
  const V1 = [0.62, 0.24, 0.04, 6], V2 = [0.16, 0.19, 0.24, 6]; man(-10.6, 17.5, 0.4, V1); man(-9.3, 18.2, -0.5, V2); man(15.5, 13, 1.8, V1); man(-19.5, -12, 0.9, V2); man(12.5, -18, 0.2, V1); man(-23.2, 21, 1.4, V1, 13.88); man(23.4, -6, 1.6, V2, 13.88);
  H.loft([[19.5, 2.3, 1.1, -13.5, 0.85], [23.5, 2.3, 1.1, -13.5, 0.85]], AM, { c: 0.16 }).loft([[20.4, 2.0, 1.4, -13.5, 1.9], [21.6, 1.7, 1.1, -13.5, 1.9]], SD, { c: 0.2 }); for (const x of [-14.7, -12.3]) for (const z of [20.3, 22.7]) H.loft([[-0.0, 0.5, 1.0, x, z], [-0.95, 0.5, 1.0, x, z]], SB, { axis: "y", c: 0.28 }); // 牵引车
  // 舱门外：飞行甲板伸进太空，边灯一盏一盏排到尽头
  const D = 176; H.sheet([-24, -0.02, D], [48, 0, 0], [0, 0, 47 - D], OUT, 7); H.sheet([24, -9, D], [-48, 0, 0], [0, 9, 0], SD, 9); for (const s of [-1, 1]) { H.sheet(s < 0 ? [-24, -9, 47] : [24, -9, D], [0, 0, s < 0 ? D - 47 : 47 - D], [0, 9, 0], SD, 9); H.bx(s * 5.6, 0.12, (47 + D) / 2, 0.34, 0.1, D - 48, RL, 4); H.bx(s * 7.6, 0.03, (47 + D) / 2, 0.42, 0.06, D - 50, HZ, 9); for (let z = 54; z < D; z += 10) H.bx(s * 23.2, 0.35, z, 0.5, 0.7, 0.5, LA, 9); H.loft([[47, 7, 26, s * 20.4, 13], [58, 4, 9, s * 21.4, 4.5]], ST, { c: 0.1 }); } H.bx(0, 0.05, D - 1, 47, 0.1, 1.2, HZ, 9);
  // 门框
  for (const s of [-1, 1]) { H.loft([[0, 2.4, 3.2, s * 16.6, 45.6], [-27.6, 2.4, 3.2, s * 16.6, 45.6]], ST, { axis: "y", c: 0.1 }); H.bx(s * 15.35, 13, 44.6, 0.2, 24, 0.5, LA, 9); H.bx(s * 16.6, 1.6, 43.94, 2.2, 3.2, 0.16, HZ, 9); } H.loft([[-17.8, 3.2, 2.8, 0, 0], [17.8, 3.2, 2.8, 0, 0]], ST, { axis: "x", o: [0, 28.2, 45.4], c: 0.1 }); H.bx(0, 26.75, 44.6, 30, 0.2, 0.5, LW, 9);

  /** 舱门：左右各一扇，厚钢板压着三道横梁，合拢处是锯齿 */
  const door = (s) => { const k = new Hull(); for (let i = 0; i < 4; i++) { const y0 = i * 6.8, e = i % 2 ? 0.6 : -0.6, x0 = s > 0 ? e : -16.2, x1 = s > 0 ? 16.2 : e; k.loft([[45.5, x1 - x0, 6.7, (x0 + x1) / 2, y0 + 3.4], [46.7, x1 - x0, 6.7, (x0 + x1) / 2, y0 + 3.4]], i % 2 ? SD : ST, { c: 0.015 }); k.bx(s * 9, y0 + 3.4, 45.36, 12.6, 4.4, 0.4, i % 2 ? ST : SD, 4); k.loft([[45.4, 1.5, 1.5, s * 3.1, y0 + 3.4], [45.0, 1.1, 1.1, s * 3.1, y0 + 3.4]], SB, { c: 0.29 }); k.bx(s * 3.1, y0 + 3.4, 44.96, 0.4, 0.4, 0.1, LA, 9); } k.bx(s * 8.6, 0.8, 45.1, 15, 1.5, 0.5, HZ, 9).bx(s * 8.6, 13.6, 45.1, 15, 0.7, 0.4, ST, 9); return k; };
  /** 固定臂：机体两侧的整备塔，夹爪扣着肩和腰，出击时整座滑开 */
  const arm = (s) => { const k = new Hull(), x = s * 11.4; k.loft([[0, 5.4, 7.6, x, -2.4], [-1.2, 5.0, 7.2, x, -2.4]], SB, { axis: "y", c: 0.12 }); for (const z of [-5.2, 0.4]) k.loft([[-1, 1.5, 1.5, x + s * 1.2, z], [-24, 1.1, 1.1, x + s * 0.9, z]], ST, { axis: "y", c: 0.16 }); for (let i = 0; i < 5; i++) { const y = 3 + i * 4.8; k.bx(x + s * 1.1, y, -2.4, 0.9, 0.7, 5.4, SD); k.loft([[-y, 0.5, 0.5, x + s * 1.1, -5.0], [-y - 4.4, 0.5, 0.5, x + s * 1.0, 0.2]], SD, { axis: "y" }); } k.bx(x + s * 1.95, 12, -2.4, 0.2, 19, 0.6, LW, 9);
    for (const [y, L] of [[16.8, 5.0], [9.4, 4.0]]) { k.loft([[0, 1.5, 2.0], [L * 0.5, 1.2, 1.7], [L, 0.8, 1.2]].map(([t, w, h]) => [t * -s, w, h, 0, 0]), ST, { axis: "x", o: [x + s * 0.4, y, -2.2], c: 0.2 }); k.loft([[0, 0.7, 0.7], [L * 0.86, 0.5, 0.5]].map(([t, w, h]) => [t * -s, w, h, 0, 0]), SW, { axis: "x", o: [x, y - 1.2, -2.2] }); const e = x + s * 0.4 - s * L; for (const q of [-1, 1]) k.loft([[0, 0.7, 1.0, 0, 0], [1.5, 0.4, 0.6, q * 0.5, 0]].map(([t, w, h, a, b]) => [t * -s, w, h, a, b]), AM, { axis: "x", o: [e, y, -2.2 + q * 1.1], c: 0.2 }); k.bx(e + s * 0.5, y + 0.9, -2.2, 0.5, 0.24, 0.9, LA, 9); }
    k.bx(x, 12.2, 2.4, 4.4, 0.35, 5, SD); k.bx(x - s * 2.1, 12.2, 2.4, 0.16, 0.34, 5, HZ, 9); k.bx(x, 11.95, 2.4, 0.5, 0.12, 4.4, LW, 9); for (const h of [1, 2]) k.loft([[-0.1, 0.12, 0.12, x - s * 2.1, 12.4 + h], [4.9, 0.12, 0.12, x - s * 2.1, 12.4 + h]], SW); k.loft([[-24, 3.4, 7.4, x + s * 0.6, -2.4], [-25.2, 2.6, 6.6, x + s * 0.6, -2.4]], SD, { axis: "y", c: 0.12 }); k.bx(x - s * 1.2, 24.6, -2.4, 0.3, 0.3, 5.4, LA, 9); return k; };
  return { parts: { hall: H, armL: arm(1), armR: arm(-1), doorL: door(1), doorR: door(-1) }, O };
}

/** 逐顶点灯光。xyz 是灯照在这里的亮度（冷白 + 近处琥珀灯），同一位置同一朝向只算一次 */
function bake(k, O) {
  const n = k.P.length / 3, P = k.P, N = new Float32Array(n * 3), L = new Float32Array(n * 3), memo = new Map(), S = []; for (const [x, a, b] of STRIPS) S.push([x, TOP - 0.3, a + (b - a) * 0.25, 1], [x, TOP - 0.3, a + (b - a) * 0.75, 1]);
  /* 线段碰不碰得到挡光的大件；三轴拆开写，这里每次载入要跑几十万遍 */
  const hit = (x, y, z, dx, dy, dz) => { const ix = 1 / (dx || 1e-6), iy = 1 / dy, iz = 1 / (dz || 1e-6); for (let i = 0; i < O.length; i++) { const b = O[i]; let u = (b[0] - x) * ix, v = (b[1] - x) * ix, t0 = u < v ? u : v, t1 = u < v ? v : u; u = (b[2] - y) * iy; v = (b[3] - y) * iy; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 >= t1) continue; u = (b[4] - z) * iz; v = (b[5] - z) * iz; t0 = Math.max(t0, u < v ? u : v, 0.02); t1 = Math.min(t1, u < v ? v : u, 0.96); if (t0 < t1) return true; } return false; };
  for (let i = 0; i < n; i += 3) { const m = nrm(P, i * 3); for (let j = 0; j < 3; j++) { const q = (i + j) * 3, x = P[q] + m[0] * 0.06, y = P[q + 1] + m[1] * 0.06, z = P[q + 2] + m[2] * 0.06; N.set(m, q); const key = ((((Math.round(P[q] * 8) + 300) * 512 + Math.round(P[q + 1] * 8) + 80) * 2048 + Math.round(P[q + 2] * 8) + 300) * 9 + Math.round(m[0] * 4) + 4) * 81 + (Math.round(m[1] * 4) + 4) * 9 + Math.round(m[2] * 4) + 4; let v = memo.get(key);
    if (!v) { let e = 0; const out = z > 49; if (!out) for (const [a, b, c, w] of S) { const dx = a - x, dy = b - y, dz = c - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), nl = (m[0] * dx + m[1] * dy + m[2] * dz) / d; if (nl <= 0.01 || dy < 0.01) continue; const t = (w * nl * Math.pow(dy / d, 1.6) * 1.25) / (d2 * 0.0045 + 0.6); if (t < 0.012 || hit(x, y, z, dx, dy, dz)) continue; e += t; } const up = 0.5 + 0.5 * m[1], corner = Math.min(1, 0.45 + Math.min(Math.max(0, y) / 7, 1) * 0.35 + Math.min((30 - Math.abs(x)) / 9, 1) * 0.2), amb = out ? 0.10 : (0.075 + 0.055 * up) * corner; const dA = Math.hypot(x, z), am = out ? 0 : Math.exp(-((dA - 11) ** 2) / 34) * Math.exp(-Math.max(0, y) * 0.16) * 0.26 * (m[1] > 0.5 ? 0.6 : 1); e = e * 0.36 + amb; v = [e * 0.93 + am, e + am * 0.46, e * 1.10 + am * 0.10]; memo.set(key, v); }
    L.set(v, q); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(k.C), 3)); g.setAttribute("lit", new THREE.BufferAttribute(L, 3)); g.setAttribute("kind", new THREE.BufferAttribute(new Float32Array(k.K), 1)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(k.U), 2)); return g;
}

const VS = `#include <common>
#include <shadowmap_pars_vertex>
attribute vec3 tint, lit; attribute float kind; varying vec3 vC, vL, vN, vP; varying float vK; varying vec2 vU;
void main(){ vec3 transformedNormal = normalMatrix * normal; vec4 worldPosition = modelMatrix * vec4(position, 1.0); vC = tint; vL = lit; vK = kind; vU = uv; vN = normal; vP = worldPosition.xyz; gl_Position = projectionMatrix * viewMatrix * worldPosition;
#include <shadowmap_vertex>
}`;
const fs = () => `#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec3 vC, vL, vN, vP; varying float vK; varying vec2 vU; uniform sampler2D tMap, tNor, tPan, tDec; uniform float uLamp, uDoor, uTime; uniform vec3 uGlowC; uniform vec4 uGlowP;
${SKY_GLSL}${FOG_GLSL}
/* 顶灯带在钢板上的倒影：反射光线打到顶棚，离哪条灯带多远就有多亮，越远越糊 */
float strips(vec3 p, vec3 r, float b){ if (r.y < 0.04 || p.z > 47.0) return 0.0; float t = (${TOP.toFixed(1)} - p.y) / r.y; vec3 h = p + r * t; if (h.z > 44.0 || h.z < -34.0) return 0.0; float w = 0.5 + b * t * 0.16, x = abs(abs(h.x) - 14.0) - 7.0, z = mod(h.z + 31.0, 13.0); float k = smoothstep(w + 0.6, w * 0.3, abs(x)); k *= smoothstep(-w, w * 0.6, z) * smoothstep(9.4 + w, 9.4 - w * 0.6, z); return k / (1.0 + b * t * 0.05); }
void main(){
  float k = floor(vK + 0.5);
  if (k > 0.5 && k < 1.5) { gl_FragColor = vec4(vec3(2.5, 3.1, 3.6) * (0.10 + 0.90 * uLamp), 1.0); return; }
  if (k > 1.5 && k < 2.5) { gl_FragColor = vec4(vec3(5.2, 2.0, 0.42), 1.0); return; }
  if (k > 2.5 && k < 3.5) { float r = smoothstep(0.55, 1.0, fract(vP.z * 0.045 - uTime * 0.9)); gl_FragColor = vec4(vec3(0.35, 1.9, 3.0) * (0.75 + r * 1.6) + vec3(0.6) * r, 1.0); return; }
  if (k > 7.5) { vec2 g = vU * vec2(26.0, 11.0), f = fract(g); float h = fract(sin(dot(floor(g), vec2(12.9, 78.2))) * 43758.5), on = step(0.42, h) * step(f.y, 0.62) * step(f.x, 0.86), ln = smoothstep(0.03, 0.0, abs(vU.y - 0.5 - 0.22 * sin(vU.x * 14.0 + uTime * 0.8) * sin(vU.x * 5.0))); gl_FragColor = vec4(vC * (0.10 + on * 0.55 * step(vU.x, 0.36) + ln * 1.8 * step(0.4, vU.x) + 0.16 * step(0.96, f.y)) * 1.4, 1.0); return; }
  vec3 N = normalize(vN), V = normalize(uCam - vP), al = vC; vec3 an = abs(N); vec2 u = an.y > 0.7 ? vP.xz : an.x > 0.7 ? vP.zy : vP.xy; bool fl = k > 4.5 && k < 5.5, mt = k < 5.5;
  float wear = texture2D(tMap, u * 0.043).g, pan = texture2D(tPan, u * 0.052 + 0.31).g, rough = 0.34;
  if (k > 6.5) { float a = texture2D(tDec, vU).r * smoothstep(0.30, 0.55, wear + 0.05); if (a < 0.4) discard; }
  if (k > 3.5 && k < 4.5) { float s = smoothstep(0.46, 0.50, abs(fract((u.x + u.y) * 0.36) - 0.5) * 2.0); al = mix(vec3(0.022, 0.024, 0.028), vec3(0.36, 0.165, 0.028), s); al = mix(al, vec3(0.07, 0.074, 0.084), smoothstep(0.66, 0.80, pan) * 0.8); }
  if (mt) { /* 钢板：接缝、铆钉、磨亮的边 */ vec2 c = fl ? vec2(4.6, 4.6) : vec2(5.0, 3.4), g = u / c, f = fract(g), e = min(f, 1.0 - f) * c; float id = fract(sin(dot(floor(g), vec2(12.9898, 78.233)) + 3.7) * 43758.5453), m = min(e.x, e.y), d = length(uCam - vP), nr = smoothstep(120.0, 24.0, d); al *= 0.74 + 0.40 * id + (wear - 0.62) * 1.1; vec2 q = abs(e - 0.42); float rv = smoothstep(0.17, 0.11, length(vec2(min(q.x, abs(mod(e.x + 0.42, 0.84) - 0.42) + step(0.30, abs(e.y - 0.42)) * 9.0), min(q.y, abs(mod(e.y + 0.42, 0.84) - 0.42) + step(0.30, abs(e.x - 0.42)) * 9.0)))); 
    float gap = smoothstep(0.09, 0.03, m), lip = smoothstep(0.24, 0.10, m) * (1.0 - gap); al = mix(al, vec3(0.012), gap * 0.9 * nr); al += vec3(0.10, 0.11, 0.12) * (lip * 0.7 + rv * 0.6) * smoothstep(0.55, 0.8, wear) * nr; vec3 nt = texture2D(tNor, u * 0.09).rgb - 0.5; vec3 T = an.y > 0.7 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(-N.z, 0.0, N.x) + vec3(1e-4, 0.0, 0.0)), B = cross(N, T); N = normalize(N + (T * nt.r + B * nt.g) * 0.5 + (T * sign(0.5 - f.x) * step(e.x, e.y) + B * sign(0.5 - f.y) * step(e.y, e.x)) * lip * 0.22); rough = clamp(0.62 - (wear - 0.45) * 1.1 + id * 0.12, 0.16, 0.85); }
  float dyn = getShadowMask(); vec3 L = vL * mix(0.20, 1.0, uLamp); L *= mix(1.0, dyn, fl || an.y > 0.7 ? 0.62 : 0.25);
  { /* 门开了，外面的星光从 +Z 照进来 */ float z = clamp((vP.z + 36.0) / 84.0, 0.0, 1.0); L += vec3(0.42, 0.55, 0.72) * uDoor * (z * z) * (max(N.z, 0.0) * 0.9 + (fl ? 0.55 : 0.15)) * exp(-pow(abs(vP.x / 22.0), 2.0)); if (vP.z > 48.0) L += vec3(0.62, 0.72, 0.90) * max(dot(N, normalize(vec3(0.5, 0.62, 0.45))), 0.0) * 0.9; }
  { /* 弹射轨把两侧钢板照成青蓝色 */ float x = abs(abs(vP.x) - 5.6), zz = smoothstep(7.0, 12.0, vP.z); L += vec3(0.05, 0.36, 0.60) * zz * exp(-x * 0.75) * exp(-max(vP.y, 0.0) * 0.7) * (fl ? 1.0 : 0.5); }
  vec3 c = al * L * 1.75; vec3 R = reflect(-V, N); float fr = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
  if (mt) { float s = strips(vP, R, rough); c += vec3(0.86, 1.0, 1.14) * s * mix(0.24, 1.35, uLamp) * (al * 1.5 + 0.02 + fr * 0.40) * (1.0 - rough * 0.75); float hv = max(-R.y, 0.0); c += al * vec3(0.20, 0.23, 0.28) * hv * hv * uLamp; }
  { vec3 q = uGlowP.xyz - vP; float d2 = dot(q, q); c += al * uGlowC * max(dot(N, normalize(q)), 0.0) * exp(-d2 / (uGlowP.w * uGlowP.w)); }
  gl_FragColor = vec4(c, 1.0); }`;

export async function loadHangar(W, tier, T) {
  const A = { repeat: true, aniso: tier.aniso }, [floor, pan, nor] = await Promise.all([tex("assets/level/floor.webp", { ...A, srgb: true }, T), tex("assets/level/panel.webp", { ...A, srgb: true }, T), tex("assets/tex/metal_plate_02_nor.jpg", A, T)]);
  const uDoor = { value: 0 }, uLamp = { value: 1 }, H = { cols: [], uDoor, uLamp, parts: {}, floor: null }, { parts, O } = build(), group = new THREE.Group();
  const m = new THREE.ShaderMaterial({ lights: true, vertexShader: VS, fragmentShader: fs(), uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...W, tMap: { value: floor }, tPan: { value: pan }, tNor: { value: nor }, tDec: { value: stencil(tier.aniso) }, uLamp, uDoor } });
  for (const p in parts) { const me = new THREE.Mesh(bake(parts[p], O), m); me.frustumCulled = false; me.receiveShadow = true; me.name = p; H.parts[p] = me; group.add(me); }
  return Object.assign(H, { group, mats: { FLOOR: m } });
}
