/* 教习场（場内コース）：S字、クランク、方向変換、縦列駐車、坂道。尺寸照警察厅「場内試験課題設定基準」：窄路 3.5m、S 字半径 7.5m（3/8 圆）、隅切り 2m、方向変換奥行 5m、縦列 7.5×2.2m */
import * as THREE from "three";
import { KERB, LOT, HILL, height } from "./map.js";
import { courseMarks } from "./ground.js";
const Y = KERB + 0.012, H = 0.1, PI = Math.PI;
const S0 = { x: 92, z: 88.2, R: 7.5 }; // S 字：从北口进，先右后左
/** S 字中心线（off：往右偏） */
export function sLine(off = 0, ext = 0) { const P = [], a = (3 * PI) / 4, R = S0.R; P.push([S0.x - off, 83.5 - ext]); const c1 = [S0.x - R, S0.z], c2 = [S0.x - 2 * R * (1 - Math.cos(a)) + R, S0.z + 2 * R * Math.sin(a)];
  for (let i = 0; i <= 18; i++) { const t = (a * i) / 18; P.push([c1[0] + Math.cos(t) * (R - off), c1[1] + Math.sin(t) * (R - off)]); } for (let i = 1; i <= 18; i++) { const t = a - (a * i) / 18; P.push([c2[0] - Math.cos(t) * (R + off), c2[1] - Math.sin(t) * (R + off)]); } P.push([c2[0] - R - off, 104.5 + ext]); return P; }
const SX = sLine(0).at(-1)[0]; // S 字南口 x
export const BAY = { x: 85, z: 131, w: 3.5, d: 5 }, PAR = { x: 140, z0: 125, z1: 132.5, d: 2.2 }, CRK = { x: 150, z: 94, L: 15 };
const roundP = (pts) => { const O = [], n = pts.length; pts.forEach((p, i) => { const r = p[2]; if (!r) { O.push([p[0], p[1]]); return; } const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v); u[0] /= lu; u[1] /= lu; v[0] /= lv; v[1] /= lv; const ang = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))), t = Math.min(r / Math.tan(ang / 2), lu / 2, lv / 2); const p0 = [p[0] + u[0] * t, p[1] + u[1] * t], p1 = [p[0] + v[0] * t, p[1] + v[1] * t]; for (let k = 0; k <= 8; k++) { const q = k / 8, w = 1 - q, c = Math.cos(ang / 2) / (1 + Math.cos(ang / 2)) * 0 + 1; O.push([w * w * p0[0] + 2 * w * q * p[0] * c + q * q * p1[0], w * w * p0[1] + 2 * w * q * p[1] * c + q * q * p1[1]]); } }); return O; };
const SR = sLine(1.75), SL = sLine(-1.75), tip = (L, a = 2, b = 2) => L.map((p, i) => (i === 0 ? [...p, a] : i === L.length - 1 ? [...p, b] : p));
const C = CRK, cr = [[C.x - 1.75, 83.5, 2], [C.x - 1.75, C.z + 1.75, 0.3], [C.x + C.L - 1.75, C.z + 1.75, 1], [C.x + C.L - 1.75, 104.5, 2]], cl = [[C.x + 1.75, 83.5, 2], [C.x + 1.75, C.z - 1.75, 1], [C.x + C.L + 1.75, C.z - 1.75, 0.3], [C.x + C.L + 1.75, 104.5, 2]];
export const ISLES = [
  [[53.5, 83.5, 5], ...tip(SR), [53.5, 104.5, 5]],
  [[SL[0][0], 83.5, 2], ...cr, [SL.at(-1)[0], 104.5, 2], ...tip(SL).slice(1, -1).reverse()],
  [cl[0], [196.5, 83.5, 5], [196.5, 104.5, 5], cl[3], cl[2], cl[1]],
  [[53.5, 111.5, 5], [83.25, 111.5, 2], [83.25, 146.5, 2], [53.5, 146.5, 5]],
  [[86.75, 111.5, 2], [138.25, 111.5, 2], [138.25, 146.5, 2], [86.75, 146.5, 2], [86.75, BAY.z + 1.75, 2], [86.75 + BAY.d, BAY.z + 1.75, 0.2], [86.75 + BAY.d, BAY.z - 1.75, 0.2], [86.75, BAY.z - 1.75, 2]],
  [[141.75, 111.5, 2], [196.5, 111.5, 5], [196.5, 146.5, 5], [141.75, 146.5, 2], [141.75, PAR.z1, 0.15], [141.75 + PAR.d, PAR.z1, 0.1], [141.75 + PAR.d, PAR.z0, 0.1], [141.75, PAR.z0, 0.15]],
  [[53.5, 153.5, 5], [196.5, 153.5, 5], [196.5, 246.5, 5], [53.5, 246.5, 5]],
].map(roundP);
/** 点在不在某个岛上（脱輪 判定） */
export function onIsle(x, z) { if (x < LOT.x0 || x > LOT.x1 || z < LOT.z0 || z > LOT.z1) return false; for (const P of ISLES) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; if (c) return true; } return false; }
courseMarks.push(({ quad, WHITE, YELLOW }) => {
  const seg = (x0, z0, x1, z1, w = 0.12, col = WHITE) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), nx = (-dz / l) * w / 2, nz = (dx / l) * w / 2, n = Math.max(1, Math.ceil(l / (Math.abs(x0 - 200) < 5 ? 1.5 : 60))); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, X = (t) => x0 + dx * t, Z = (t) => z0 + dz * t, y = (x, z) => height(x, z) + 0.026; const A = [X(a) + nx, Z(a) + nz], B = [X(a) - nx, Z(a) - nz], C2 = [X(b) - nx, Z(b) - nz], D = [X(b) + nx, Z(b) + nz]; quad([...A, y(...A)], [...B, y(...B)], [...C2, y(...C2)], [...D, y(...D)], col); } };
  const dash = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0); for (let s = 0; s < l; s += 6) { const a = s / l, b = Math.min(1, (s + 3) / l); seg(x0 + (x1 - x0) * a, z0 + (z1 - z0) * a, x0 + (x1 - x0) * b, z0 + (z1 - z0) * b); } };
  for (const z of [80, 108, 150]) dash(56, z, 194, z); dash(38, 250, 194, 250); dash(50, 84, 50, 244); dash(200, 84, 200, 168); dash(200, 212, 200, 244); seg(200, 170, 200, 210, 0.14, YELLOW);
  seg(46.5, 76.5, 203.5, 76.5); seg(203.5, 76.5, 203.5, 253.5); seg(203.5, 253.5, 34, 253.5); seg(46.5, 76.5, 46.5, 246.5); seg(46.5, 246.5, 34, 246.5); // 外周
  seg(197, 168.5, 199.9, 168.5, 0.45); seg(200.1, 211.5, 203.2, 211.5, 0.45); // 坡前
  for (const [z, x0] of [[186, 200.1]]) seg(x0, z, 203.3, z, 0.3); seg(196.8, 194, 199.9, 194, 0.3); // 坡上停车的目标线
  // 発着点
  for (const z of [198, 206.4]) seg(46.7, z, 49, z, 0.12); });
export function buildCourse(M) {
  const G = new THREE.Group(); G.name = "course"; const land = M.landM.clone(); land.onBeforeCompile = M.landM.onBeforeCompile; land.customProgramCacheKey = M.landM.customProgramCacheKey; land.color.set(0xbcdc9c);
  const kp = [], ki = [];
  for (const L of ISLES) { const s = new THREE.Shape(L.map((p) => new THREE.Vector2(p[0], -p[1]))), g = new THREE.ShapeGeometry(s); g.rotateX(-PI / 2); const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { P.setY(i, Y + H); U.setXY(i, P.getX(i), -P.getZ(i)); } const m = new THREE.Mesh(g, land); m.receiveShadow = true; G.add(m);
    const n = L.length, b = kp.length / 3; for (let i = 0; i <= n; i++) { const p = L[i % n], a = L[(i + n - 1) % n], c = L[(i + 1) % n], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l; kp.push(p[0], Y - 0.01, p[1], p[0], Y + H + 0.004, p[1], p[0] + nx * 0.14, Y + H + 0.004, p[1] + nz * 0.14); if (i < n) { const o = b + i * 3; ki.push(o, o + 1, o + 3, o + 1, o + 4, o + 3, o + 1, o + 2, o + 4, o + 2, o + 5, o + 4); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(kp, 3)); g.setIndex(ki); g.computeVertexNormals(); const km = M.kerbM.clone(); km.color.set(0xd6d4cd); const m = new THREE.Mesh(g, km); m.receiveShadow = true; G.add(m);
  /* 红白杆：S 字口、クランク角、两个车位角 */
  const c = document.createElement("canvas"); c.width = 8; c.height = 64; const x = c.getContext("2d"); for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? "#f4f4f0" : "#d8362a"; x.fillRect(0, i * 16, 8, 16); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const poles = [[86.75 + 0.35, BAY.z - 3.5], [86.75 + 0.35, BAY.z + 3.5], [86.75 + BAY.d + 0.25, BAY.z - 1.6], [86.75 + BAY.d + 0.25, BAY.z + 1.6], [83, BAY.z - 5], [83, BAY.z], [83, BAY.z + 5], [142, PAR.z0 - 0.3], [142, PAR.z1 + 0.3], [141.75 + PAR.d + 0.25, PAR.z0 + 0.4], [141.75 + PAR.d + 0.25, PAR.z1 - 0.4], [138, PAR.z0], [138, PAR.z1], [C.x - 2, C.z + 2], [C.x + 5, C.z + 2.05], [C.x + 2.15, C.z - 2.15], [C.x + C.L - 2.15, C.z + 2.15], [C.x + C.L + 2, C.z - 2], [C.x + 10, C.z - 2.05], [C.x - 2.05, C.z - 4], [C.x + C.L + 2.05, C.z + 4]];
  const pg = new THREE.CylinderGeometry(0.035, 0.035, 1.6, 10); pg.translate(0, 0.8, 0); const im = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), poles.length), M4 = new THREE.Matrix4(); poles.forEach((p, i) => im.setMatrixAt(i, M4.makeTranslation(p[0], Y + H, p[1]))); im.castShadow = true; im.frustumCulled = false; G.add(im); G.userData.poles = poles; return G;
}
/* ---------- 教习场里的行车线（后轴中心） ---------- */
const arcP = (cx, cz, R, a0, a1, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * R, cz + Math.sin(a) * R]; });
const LN = 1.7; // 场内车道中心离中线
/** 90° 转弯：从 (x,z) 朝 h 走，拐到新朝向 h2，圆弧半径 R；返回弧上的点，(x,z) 是两条直线的交点 */
export const bend = (x, z, h, h2, R) => { const s = Math.sign(Math.sin(h2 - h)), a = [x - Math.sin(h) * R, z + Math.cos(h) * R], c = [a[0] + Math.cos(h) * s * R, a[1] + Math.sin(h) * s * R], t0 = Math.atan2(a[1] - c[1], a[0] - c[0]); return arcP(c[0], c[1], R, t0, t0 + (s * PI) / 2, 12); };
const Nn = 0, Ee = PI / 2, Ss = PI, Ww = -PI / 2;
export const COURSE = {
  /** 発着点（西边路，朝北，靠左）→ 北边路 → S 字 → 108 路往东 */
  toS: () => ({ pts: [[48.3 - 0.35, 204], [48.3 - 0.35, 196], [48.3, 186], ...bend(48.3, 78.3, Nn, Ee, 7), ...bend(S0.x, 78.3, Ee, Ss, 6)] }),
  s: () => ({ pts: sLine(0) }),
  sOut: () => ({ pts: [...bend(SX, 106.3 + 3.4, Ss, Ww, 5.4)] }), // 左侧通行：从南口出来左转 = 往东
};
export { S0, SX, bend as _b };
