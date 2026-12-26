/* 照片鱼：形体和皮肤都来自真鱼的侧面照片（CC0，出处见 assets/fish/CREDITS.md）。
   photo-data.js 是烘焙好的数据：st 身体放样表、fv/fi 鳍的顶点 [x, y, 摆动] 和三角形、uv 照片框、eye 眼睛、pec 胸鳍。
   数据里 x 从吻端 0 到尾尖 1；这里换成全馆统一的约定：头朝 +x，全长 1，x 从 0.5 到 -0.5，背朝上，贴图坐标按侧面直接投影 */
import * as THREE from "three";
import { PF } from "./photo-data.js";
import { body } from "./fauna.js";
import { pre } from "./real.js";

export const isPhoto = (id) => !!PF[id];
export const prePhoto = (ids) => pre(...ids.filter(isPhoto).map((i) => "fish/" + i));
/** 眼睛、嘴、鳃这些地方给别的代码用：照片坐标 → 局部坐标 */
export function spot(id, x, y) { const p = PF[id]; return [0.5 - x, y - mid(p)]; }
const mid = (p) => (p.cy ??= p.st[Math.floor(p.st.length * 0.45)][1]);
/** q 精细度：1 近看；0.5 几十上百条的鱼群（鳍的轮廓粗一些）；0.3 上千条的沙丁鱼（只有身体和鳍） */
export function photoGeo(id, q = 1) {
  const p = PF[id], cy = mid(p), V = [], N = [], T = [], A = [], B = [], C = [], I = [], [u0, v0, u1, v1] = p.uv; const uv = (x, y) => T.push((0.5 - x - u0) / (u1 - u0), (y + cy - v1) / (v0 - v1));
  // 身体：一圈一圈的椭圆
  const b = body(p.st.map((r) => [r[0], r[1] - cy, r[2], r[3], r[4], r[5]]), p.bl, { pw: 1.25 }), far = q < 0.4, mid_ = q < 0.7, nu = far ? 7 : mid_ ? 14 : Math.round(34 * q), nv = far ? 6 : mid_ ? 8 : Math.round(11 * q) * 2, fv = mid_ ? p.lv : p.fv, fi = mid_ ? p.li : p.fi, P = []; for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) P.push(...b.pos(i / nu, j / nv)); const J = []; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * nv + j, c = i * nv + ((j + 1) % nv); J.push(a, c, a + nv, c, c + nv, a + nv); }
  const g0 = new THREE.BufferGeometry(); g0.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g0.setIndex(J); g0.computeVertexNormals(); const n0 = g0.attributes.normal; let s = 0; for (let i = 0; i < n0.count; i++) s += n0.getZ(i) * Math.sign(P[i * 3 + 2] || 0); const f = s < 0 ? -1 : 1; /* 朝外 */
  for (let i = 0; i < n0.count; i++) { V.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); N.push(n0.getX(i) * f, n0.getY(i) * f, n0.getZ(i) * f); uv(P[i * 3], P[i * 3 + 1]); A.push(0); B.push(0); } for (let i = 0; i < J.length; i += 3) f > 0 ? I.push(J[i], J[i + 1], J[i + 2]) : I.push(J[i], J[i + 2], J[i + 1]);
  // 背鳍、臀鳍、尾鳍、腹鳍：照片轮廓里身体以外的部分，一张薄片
  let o = V.length / 3; for (let i = 0; i < fv.length; i += 3) { const x = 0.5 - fv[i], y = fv[i + 1] - cy; V.push(x, y, 0); N.push(0, 0, 1); uv(x, y); A.push(fv[i + 2]); B.push(2); } for (const i of fi) I.push(o + i);
  // 胸鳍：左右各一片，从身体上张开一点
  if (p.pec && !far) for (const sd of [1, -1]) { o = V.length / 3; const [rx, ry] = p.pec.r, k = b.st(Math.min(1, rx / p.bl)), w = k[3]; for (let i = 0; i < p.pec.v.length; i += 2) { const px = p.pec.v[i], py = p.pec.v[i + 1], d = Math.hypot(px - rx, py - ry), x = 0.5 - px, y = py - cy; V.push(x, y, sd * (w * 0.96 + p.pec.o * d + 0.002)); N.push(0, 0, sd); p.pec.u ? uv(0.5 - p.pec.u[0] - (px - rx) * p.pec.u[2], p.pec.u[1] + (py - ry) * p.pec.u[2] - cy) : uv(x, y); A.push(Math.min(1, d / 0.16)); B.push(1); const c = p.pec.c ? p.pec.c[i / 2] : 1; C[o + i / 2] = c; } for (const i of p.pec.i) I.push(o + i); }
  // 眼睛：鼓出来一点的半球，湿亮
  if (p.eye && q > 0.7) { const [ex, ey, r] = p.eye, x = 0.5 - ex, y = ey - cy, k = b.st(ex / p.bl), h = Math.min(0.97, Math.abs((y - k[0]) / (y > k[0] ? k[1] : k[2]))), w = k[3] * Math.sqrt(1 - h * h); for (const sd of [1, -1]) { o = V.length / 3; const R = 4, M = 12; V.push(x, y, sd * (w + r * 0.42)); N.push(0.1, 0.1, sd); uv(x, y); A.push(0); B.push(4); for (let i = 1; i <= R; i++) for (let j = 0; j < M; j++) { const th = (i / R) * 1.5708, a = (j / M) * 6.28319, c = Math.cos(a) * Math.sin(th), e = Math.sin(a) * Math.sin(th); V.push(x + c * r, y + e * r, sd * (w - r * 0.12 + Math.cos(th) * r * 0.54)); N.push(c, e, sd * Math.max(0.2, Math.cos(th))); uv(x + c * r, y + e * r); A.push(0); B.push(4); } for (let j = 0; j < M; j++) I.push(o, o + 1 + j, o + 1 + ((j + 1) % M)); for (let i = 1; i < R; i++) for (let j = 0; j < M; j++) { const a = o + 1 + (i - 1) * M + j, c = o + 1 + (i - 1) * M + ((j + 1) % M); I.push(a, a + M, c, c, a + M, c + M); } } }
  const g = new THREE.BufferGeometry(), n = V.length / 3; g.setAttribute("position", new THREE.Float32BufferAttribute(V, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(T, 2)); g.setAttribute("aA", new THREE.Float32BufferAttribute(A, 1)); g.setAttribute("aB", new THREE.Float32BufferAttribute(B, 1)); g.setAttribute("color", new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => C[(i / 3) | 0] ?? 1), 3)); g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1)); g.computeBoundingSphere(); g0.dispose(); return g;
}
