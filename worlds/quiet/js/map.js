/* 静区 —— 盐镜天文台：地图、碰撞、射线、寻路。坐标单位是米，x 向东，z 向南，y 向上。
 * 整张图是一米一格的高低地面（默认全是实心墙，用 carve 挖出能走的地方），再摆上盒子（箱子、货柜、屋顶）。
 */
export const W = 98, D = 90, WALL = 99, STEP = 0.46;
const N = W * D, idx = (x, z) => z * W + x;
/** 每格：h0 地面高度；斜坡另记方向。wall = 1 是实心墙 */
export const wall = new Uint8Array(N).fill(1), base = new Float32Array(N), slope = new Int8Array(N), rise = new Float32Array(N), floorMat = new Uint8Array(N), wallMat = new Uint8Array(N), wallH = new Float32Array(N).fill(6);
export const FM = { salt: 0, conc: 1, plate: 2 }, WM = { white: 0, plas: 1, layer: 2, iron: 3, rust: 4 };
const each = (x0, z0, x1, z1, f) => { for (let z = Math.max(0, z0); z < Math.min(D, z1); z++) for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) f(idx(x, z), x, z); };
const carve = (x0, z0, x1, z1, h = 0, m = FM.salt) => each(x0, z0, x1, z1, (i) => { wall[i] = 0; base[i] = h; slope[i] = 0; floorMat[i] = m; });
/** 斜坡：dir 是往哪边升高（1 东 2 西 3 南 4 北） */
const ramp = (x0, z0, x1, z1, dir, a, b, m = FM.conc) => { const n = dir < 3 ? x1 - x0 : z1 - z0, k = (b - a) / n; each(x0, z0, x1, z1, (i, x, z) => { const u = dir === 1 ? x - x0 : dir === 2 ? x1 - 1 - x : dir === 3 ? z - z0 : z1 - 1 - z; wall[i] = 0; base[i] = a + k * u; slope[i] = dir; rise[i] = k; floorMat[i] = m; }); };
const skin = (x0, z0, x1, z1, mat, h) => each(x0, z0, x1, z1, (i) => { wallMat[i] = mat; if (h) wallH[i] = h; });
const solid = (x0, z0, x1, z1) => each(x0, z0, x1, z1, (i) => { wall[i] = 1; });

/* ---------- 挖地图 ---------- */
// 墙面分区：先铺大块，再细改
skin(0, 0, W, D, WM.white, 6); skin(0, 0, 40, 40, WM.plas, 7); skin(0, 40, 42, D, WM.layer, 6.4); skin(40, 20, 62, 78, WM.layer, 5.6); skin(62, 0, W, 44, WM.white, 8); skin(74, 44, W, 72, WM.iron, 6.6); skin(56, 44, 76, 62, WM.rust, 6);
// 回声队出发区（南）
carve(36, 77, 64, 88); carve(20, 79, 36, 84); carve(64, 79, 76, 84);
// 西院“沙仓”
carve(6, 66, 22, 86); solid(6, 66, 9, 70); solid(18, 66, 22, 69);
// 电缆廊（有顶）
carve(9, 48, 14, 66, 0, FM.conc); carve(9, 43, 21, 48, 0, FM.conc); carve(16, 34, 21, 43, 0, FM.conc);
// 乙点：接收机房
carve(4, 9, 31, 34, 0, FM.conc); solid(4, 9, 7, 13); solid(27, 30, 31, 34); ramp(20, 15, 23, 19, 2, 0, 1, FM.plate); carve(9, 13, 20, 22, 1, FM.plate);
// 守方出发区（北）
carve(38, 3, 60, 16); carve(31, 10, 38, 14, 0, FM.conc);
// 中路：上广场、轨道壕沟、站台
carve(40, 16, 45, 22); carve(38, 22, 58, 35); ramp(44, 35, 52, 41, 4, -1.4, 0); carve(44, 41, 52, 60, -1.4, FM.conc); ramp(44, 60, 52, 66, 3, -1.4, 0); carve(44, 66, 52, 77);
carve(39, 44, 44, 66, 0, FM.conc); carve(39, 66, 44, 71);
// 中路 → 乙点
carve(31, 24, 38, 29, 0, FM.conc);
// 检修道：站台 → 电缆廊
carve(21, 44, 39, 47, 0, FM.conc);
// 泵房：壕沟 → 东院
ramp(52, 50, 58, 54, 1, -1.4, 0); carve(58, 47, 75, 58, 0, FM.conc);
// 东院和盐坡
carve(75, 60, 93, 86); carve(76, 79, 80, 84); ramp(82, 46, 93, 60, 4, 0, 2.4, FM.salt); carve(82, 34, 93, 46, 2.4); carve(75, 54, 78, 60); solid(75, 60, 78, 63);
carve(75, 63, 80, 66);
// 甲点：大碟平台
carve(67, 11, 93, 34, 2.4, FM.conc); solid(67, 11, 71, 14); ramp(59, 27, 67, 31, 1, 0, 2.4); ramp(59, 10, 67, 14, 1, 0, 2.4); carve(67, 10, 72, 15, 2.4, FM.conc); carve(58, 27, 59, 31);
// 维修梯：泵房 → 甲点
ramp(67, 36, 71, 47, 4, 0, 2.4, FM.plate); carve(67, 34, 71, 36, 2.4, FM.conc);

/* ---------- 盒子 ---------- */
/** 盒子：[x0,y0,z0,x1,y1,z1, 材质, soft]；soft = 子弹能穿（木箱、薄铁皮），数值是穿过去损失多少力道 */
export const boxes = [];
const gnd = (x, z) => { const i = idx(Math.floor(x), Math.floor(z)); return wall[i] ? 0 : base[i]; };
const box = (x, z, w, d, h, mat, soft = 0, y = null, o = {}) => { const g = y ?? gnd(x, z); const b = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: g, y1: g + h, mat, soft, ...o }; boxes.push(b); return b; };
const crate = (x, z, s = 1.3, y = null) => box(x, z, s, s, s, "wood", 0.45, y);
const cont = (x, z, w, d, mat = "rust", h = 2.5) => box(x, z, w, d, h, mat, 0, null, { ribs: 1 });
const roof = (x0, z0, x1, z1, y, mat = "iron") => boxes.push({ x0, x1, z0, z1, y0: y, y1: y + 0.25, mat, soft: 0, roof: 1 });
const sand = (x, z, w, d, h = 1.05) => box(x, z, w, d, h, "conc", 0);
// 出发区
crate(40, 80); crate(41.4, 80.3); crate(40.6, 80.1, 1, 1.3); cont(59.5, 84.8, 6, 2.5, "green"); sand(50, 78.2, 4, 0.8); crate(62.6, 78.2, 1.2);
cont(55.5, 4.6, 6, 2.5, "rust"); crate(40, 5); crate(41.4, 5.1, 1); sand(49, 14, 4, 0.8);
// 西院
cont(14, 75, 2.5, 6, "rust"); crate(19.6, 72.4, 1.4); crate(8.2, 82.5, 1.4); crate(8.1, 81, 1.1); crate(20.4, 77.6, 1.2);
// 电缆廊
crate(9.9, 57.2, 1.4); crate(13.2, 52.2, 1.2); crate(20.2, 41.6, 1.2); roof(9, 48, 14, 66, 3.1); roof(9, 43, 21, 48, 3.1); roof(16, 34, 21, 43, 3.1); roof(21, 44, 39, 47, 2.9);
// 乙点：机柜是半人高到一人高的掩体
for (const [x, z, w, d, h] of [[12.5, 17.5, 1, 4, 2.1], [25.5, 21, 1, 5, 2.1], [8.2, 26, 4.5, 1, 2.1], [17, 28.5, 1, 3.4, 2.1], [23, 11.2, 4, 1, 2.1]]) box(x, z, w, d, h, "green", 0.6, null, { rack: 1 });
crate(18.6, 21, 1.3); crate(28.8, 26.2, 1.3); crate(28.9, 24.9, 1); crate(6, 32.6, 1.4); crate(13.8, 30.8, 1.3); crate(29.6, 14.9, 1.3); sand(24, 29.4, 3.4, 0.8);
// 屋顶只盖一半，中间留天窗
roof(4, 9, 31, 13.5, 6.6); roof(4, 9, 9, 34, 6.6); roof(25, 9, 31, 34, 6.6); roof(4, 28.5, 31, 34, 6.6);
// 中路
cont(48, 28.5, 3, 5.4, "green", 2.9); crate(39.1, 33.9, 1.4); crate(57, 23.2, 1.4); crate(56.8, 24.6, 1); sand(42, 30, 0.8, 4); crate(45, 47, 1.2); crate(51, 57.5, 1.3); crate(51.2, 44.4, 1.2); crate(40.2, 58.6, 1.3); sand(41.5, 50.5, 3, 0.8); box(46.4, 53, 2, 4.4, 1.35, "plate", 0, null, { cart: 1 });
crate(50.9, 70.4, 1.4); crate(50.8, 71.9, 1.1); crate(40.2, 69.9, 1.3);
// 泵房
box(63.5, 51, 2.2, 2.2, 2.2, "plate", 0, null, { tank: 1 }); crate(72.5, 56.9, 1.3); crate(59.1, 57.1, 1.3); box(69, 53.2, 3, 1.1, 1.2, "green", 0.6); roof(58, 47, 75, 58, 4.2); roof(67, 40, 71, 47, 4.2); roof(75, 54, 78, 60, 3.4);
// 东院与盐坡
cont(86, 74, 2.5, 6, "rust"); cont(80.5, 69.4, 5, 2.4, "green"); crate(91.9, 64.5, 1.4); crate(91.8, 66, 1.1); crate(91.4, 83.6, 1.4); crate(77, 84.9, 1.2); crate(83.1, 61.2, 1.3, 0); crate(92.1, 44, 1.4); sand(85.2, 39.5, 3.4, 0.8);
// 甲点：大碟底座居中，四周掩体
box(81, 21.5, 5, 5, 1.15, "conc", 0, null, { dish: 1 }); crate(74, 29.5, 1.4); crate(75.4, 29.6, 1.1); crate(91.9, 30, 1.4); crate(91.8, 28.5, 1.2); crate(73.2, 17.2, 1.3); cont(88.2, 13.9, 6, 2.5, "rust"); sand(76.5, 24.5, 0.8, 3.6); sand(85, 29, 4, 0.8); crate(90.5, 20.5, 1.3); crate(68, 24.5, 1.3); crate(68.1, 23.1, 1.1);

/* ---------- 查询 ---------- */
const bucket = Array.from({ length: N }, () => null);
boxes.forEach((b, i) => { b.i = i; for (let z = Math.floor(b.z0); z <= Math.floor(b.z1 - 1e-6); z++) for (let x = Math.floor(b.x0); x <= Math.floor(b.x1 - 1e-6); x++) if (x >= 0 && z >= 0 && x < W && z < D) (bucket[idx(x, z)] ||= []).push(b); });
export const isWall = (x, z) => { const a = Math.floor(x), b = Math.floor(z); return a < 0 || b < 0 || a >= W || b >= D || !!wall[idx(a, b)]; };
/** 地面高度（不算箱子） */
export function ground(x, z) { const a = Math.floor(x), b = Math.floor(z); if (a < 0 || b < 0 || a >= W || b >= D) return WALL; const i = idx(a, b); if (wall[i]) return WALL; const s = slope[i]; if (!s) return base[i]; const u = s === 1 ? x - a : s === 2 ? a + 1 - x : s === 3 ? z - b : b + 1 - z; return base[i] + rise[i] * u; }
/** 站在 (x,z)、脚在 y 附近时，脚下能踩到的最高处；撞墙或撞箱子返回 WALL */
export function footing(x, z, y, r, tall) { let g = -WALL; for (let i = 0; i < 9; i++) { const px = x + ((i % 3) - 1) * r, pz = z + (((i / 3) | 0) - 1) * r, h = ground(px, pz); if (h > y + STEP) return WALL; if (h > g) g = h; }
  const x0 = x - r, x1 = x + r, z0 = z - r, z1 = z + r; for (let c = Math.floor(z0); c <= Math.floor(z1); c++) for (let a = Math.floor(x0); a <= Math.floor(x1); a++) { const B = bucket[idx(a, c)]; if (B) for (const b of B) { if (b.x1 <= x0 || b.x0 >= x1 || b.z1 <= z0 || b.z0 >= z1) continue; if (b.y1 <= y + STEP) { if (b.y1 > g) g = b.y1; } else if (b.y0 < y + tall) return WALL; } } return g; }
/** 头顶最低的东西（起跳、起身时用） */
export function ceiling(x, z, y, r) { let c = WALL; for (let q = Math.floor(z - r); q <= Math.floor(z + r); q++) for (let a = Math.floor(x - r); a <= Math.floor(x + r); a++) { const B = a >= 0 && q >= 0 && a < W && q < D && bucket[idx(a, q)]; if (B) for (const b of B) if (b.x1 > x - r && b.x0 < x + r && b.z1 > z - r && b.z0 < z + r && b.y0 >= y && b.y0 < c) c = b.y0; } return c; }

/** 射线。返回 {t, nx, ny, nz, mat, soft, box}，没碰到返回 null。skip：这次不算的盒子 */
const hitR = { t: 0, nx: 0, ny: 0, nz: 0, mat: "", soft: 0, box: null }; let stamp = 0; const seen = new Int32Array(boxes.length);
export function ray(ox, oy, oz, dx, dy, dz, max, skip) {
  let x = Math.floor(ox), z = Math.floor(oz); const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = dx ? Math.abs(1 / dx) : 1e9, iz = dz ? Math.abs(1 / dz) : 1e9; let tx = dx ? (dx > 0 ? x + 1 - ox : ox - x) * ix : 1e9, tz = dz ? (dz > 0 ? z + 1 - oz : oz - z) * iz : 1e9, t = 0, ax = -1, best = max, out = null; stamp++;
  const put = (T, nx, ny, nz, mat, soft, b) => { best = T; out = hitR; hitR.t = T; hitR.nx = nx; hitR.ny = ny; hitR.nz = nz; hitR.mat = mat; hitR.soft = soft; hitR.box = b; };
  for (let g = 0; g < 260 && t < best; g++) { if (x < 0 || z < 0 || x >= W || z >= D) break; const i = idx(x, z), y = oy + dy * t;
    if (wall[i]) { if (y < wallH[i] + 0.01) { put(t, ax === 0 ? -sx : 0, 0, ax === 1 ? -sz : 0, "wall", 0, null); break; } }
    else { const te = Math.min(tx, tz, best), s = slope[i], h = (T) => { if (!s) return base[i]; const px = ox + dx * T - x, pz = oz + dz * T - z; return base[i] + rise[i] * (s === 1 ? px : s === 2 ? 1 - px : s === 3 ? pz : 1 - pz); }; const h0 = h(t); if (y < h0 - 0.002) { if (t > 0) { put(t, ax === 0 ? -sx : 0, 0, ax === 1 ? -sz : 0, "floor", 0, null); break; } } else { const y1 = oy + dy * te, h1 = h(te); if (y1 < h1) { const a = y - h0, b = h1 - y1, T = t + ((te - t) * a) / Math.max(1e-9, a + b); if (T < best) put(T, 0, 1, 0, floorMat[i] === 2 ? "plate" : floorMat[i] ? "conc" : "salt", 0, null); } } }
    const B = bucket[i]; if (B) for (const b of B) { if (seen[b.i] === stamp) continue; seen[b.i] = stamp; if (skip && skip.includes(b)) continue; let n = 0, f = best, na = 0, ns = 0; const ax3 = [ox, oy, oz], d3 = [dx, dy, dz], lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1]; let ok = true; for (let k = 0; k < 3; k++) { const q = d3[k]; if (Math.abs(q) < 1e-9) { if (ax3[k] < lo[k] || ax3[k] > hi[k]) { ok = false; break; } continue; } let a = (lo[k] - ax3[k]) / q, c = (hi[k] - ax3[k]) / q, sg = -1; if (a > c) { const w = a; a = c; c = w; sg = 1; } if (a > n) { n = a; na = k; ns = sg; } if (c < f) f = c; if (n > f) { ok = false; break; } } if (ok && ns && n < best) put(n, na === 0 ? ns : 0, na === 1 ? ns : 0, na === 2 ? ns : 0, b.mat, b.soft, b); }
    if (tx < tz) { t = tx; tx += ix; x += sx; ax = 0; } else { t = tz; tz += iz; z += sz; ax = 1; } }
  return out; }
/** 两点之间看不看得见 */
export function clear(ax, ay, az, bx, by, bz) { const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz); return d < 0.01 || !ray(ax, ay, az, dx / d, dy / d, dz / d, d - 0.02); }

/* ---------- 寻路 ---------- */
export const nav = new Float32Array(N).fill(WALL), edge = new Uint8Array(N);
for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const i = idx(x, z); if (wall[i]) continue; const cx = x + 0.5, cz = z + 0.5, g = ground(cx, cz), f = footing(cx, cz, g + 0.05, 0.36, 1.8); if (f < WALL && f < g + 0.3) nav[i] = g; }
for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) { const i = idx(x, z); if (nav[i] >= WALL) continue; let n = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const h = nav[idx(x + a, z + b)]; if (h >= WALL || Math.abs(h - nav[i]) > 0.7) n++; } edge[i] = Math.min(3, n); }
const G = new Float32Array(N), F = new Float32Array(N), from = new Int32Array(N), mark = new Int32Array(N), closed = new Int32Array(N); let run = 0; const heap = new Int32Array(N * 4);
export const cellOf = (x, z) => { let a = Math.floor(x), b = Math.floor(z), best = -1, bd = 1e9; for (let r = 0; r < 5 && best < 0; r++) for (let q = b - r; q <= b + r; q++) for (let p = a - r; p <= a + r; p++) { if (p < 0 || q < 0 || p >= W || q >= D || nav[idx(p, q)] >= WALL) continue; const d = (p + 0.5 - x) ** 2 + (q + 0.5 - z) ** 2; if (d < bd) { bd = d; best = idx(p, q); } } return best; };
const stepOK = (i, j) => { const a = nav[i], b = nav[j]; return b < WALL && b - a < STEP + 0.02 && a - b < 2.6; };
/** 路线：[[x,z],…]。heat：额外代价（让队员分开走、绕开危险处） */
export function path(ax, az, bx, bz, heat) { const s = cellOf(ax, az), e = cellOf(bx, bz); if (s < 0 || e < 0) return null; if (s === e) return [[bx, bz]]; run++; const ex = e % W, ez = (e / W) | 0; let n = 0; const H = (i) => { const dx = Math.abs((i % W) - ex), dz = Math.abs(((i / W) | 0) - ez); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
  const push = (i) => { let c = n++; while (c) { const p = (c - 1) >> 1; if (F[heap[p]] <= F[i]) break; heap[c] = heap[p]; c = p; } heap[c] = i; }, pop = () => { const r = heap[0], l = heap[--n]; let c = 0; for (;;) { let k = c * 2 + 1; if (k >= n) break; if (k + 1 < n && F[heap[k + 1]] < F[heap[k]]) k++; if (F[heap[k]] >= F[l]) break; heap[c] = heap[k]; c = k; } heap[c] = l; return r; };
  G[s] = 0; F[s] = H(s); mark[s] = run; from[s] = -1; push(s); let ok = false, guard = 0; while (n && guard++ < N * 3) { const i = pop(); if (closed[i] === run) continue; closed[i] = run; if (i === e) { ok = true; break; } const x = i % W, z = (i / W) | 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { if (!a && !b) continue; const j = idx(x + a, z + b); if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D || closed[j] === run || !stepOK(i, j)) continue; if (a && b && (!stepOK(i, idx(x + a, z)) || !stepOK(i, idx(x, z + b)))) continue; const g = G[i] + (a && b ? 1.414 : 1) * (1 + edge[j] * 0.35) + (heat ? heat[j] : 0) + (nav[i] - nav[j] > 0.7 ? 2 : 0); if (mark[j] !== run || g < G[j]) { G[j] = g; F[j] = g + H(j); mark[j] = run; from[j] = i; if (n < heap.length - 1) push(j); } } }
  if (!ok) return null; const P = []; for (let i = e; i >= 0; i = from[i]) P.push(i); P.reverse(); /* 拉直 */ const out = []; let a = 0; while (a < P.length - 1) { let b = Math.min(P.length - 1, a + 14); while (b > a + 1 && !straight(P[a], P[b])) b--; out.push([(P[b] % W) + 0.5, ((P[b] / W) | 0) + 0.5]); a = b; } out[out.length - 1] = [bx, bz]; if (nav[idx(Math.floor(bx), Math.floor(bz))] >= WALL) out[out.length - 1] = [ex + 0.5, ez + 0.5]; return out; }
function straight(i, j) { const ax = (i % W) + 0.5, az = ((i / W) | 0) + 0.5, bx = (j % W) + 0.5, bz = ((j / W) | 0) + 0.5, d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d * 3), px = -(bz - az) / d * 0.3, pz = (bx - ax) / d * 0.3; for (const s of [-1, 0, 1]) { let h = nav[i]; for (let k = 1; k <= n; k++) { const q = idx(Math.floor(ax + ((bx - ax) * k) / n + px * s), Math.floor(az + ((bz - az) * k) / n + pz * s)), g = nav[q]; if (g >= WALL || g - h > STEP || h - g > 0.7) return false; h = g; } } return true; }

/* ---------- 战术数据 ---------- */
export const ZONE = { A: { x0: 76, x1: 87, z0: 15.5, z1: 28, c: [81, 25.6] }, B: { x0: 9, x1: 20, z0: 13, z1: 22, c: [15.5, 18] } };
export const inZone = (k, x, z) => { const q = ZONE[k]; return x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1; };
export const SPAWN = { echo: [[46, 83], [49, 84.5], [52, 83], [55, 82.5], [44, 86], [50, 86.5], [54, 86]], hush: [[44, 8], [47, 6.5], [50, 8], [53, 9], [46, 10.5], [50, 5], [52, 12]] };
export const BUY = { echo: { x0: 36, x1: 64, z0: 77, z1: 88 }, hush: { x0: 38, x1: 60, z0: 3, z1: 16 } };
/** 进点路线（途经点） */
export const ROUTES = { A: [[[84, 72], [88, 58], [88, 42]], [[48, 70], [55, 52], [66, 52], [69, 42]], [[48, 70], [48, 50], [54, 31], [62, 29]]], B: [[[14, 82], [18, 74], [11.5, 62], [18, 38]], [[48, 70], [41.5, 62], [30, 45.5], [18, 38]], [[48, 70], [48, 50], [42, 32.5], [34, 26.5]]] };
/** 各处入口：防守方盯着的地方 */
export const CHOKE = { A: [[87.5, 46], [69, 37.5], [61, 29], [61, 12]], B: [[18.5, 37], [33, 26.5], [33, 12]], M: [[48, 43], [41.5, 46]] };
const AREA = { A: [67, 11, 93, 36], B: [4, 9, 31, 34], M: [38, 22, 58, 35] };
/** 在 (tx,tz) 周围挑能看见它、又靠着掩体的位置：[[x,z,看向x,看向z],…]，彼此隔开 */
export function spots(list, area, min, max, want, gap = 4.5) { const C = []; for (let z = area[1]; z < area[3]; z++) for (let x = area[0]; x < area[2]; x++) { const i = idx(x, z); if (x < 0 || z < 0 || x >= W || z >= D || nav[i] >= WALL) continue; list.forEach((t, k) => { const d = Math.hypot(t[0] - x - 0.5, t[1] - z - 0.5); if (d < min || d > max) return; const e = nav[i] + 1.6, ty = ground(t[0], t[1]) + 1.3; if (!clear(x + 0.5, e, z + 0.5, t[0], ty, t[1])) return; /* 迈一步就能躲开 = 好位置 */ let c = 0; const px = -(t[1] - z - 0.5) / d, pz = (t[0] - x - 0.5) / d; for (const s of [-1.3, 1.3]) if (!clear(x + 0.5 + px * s, e, z + 0.5 + pz * s, t[0], ty, t[1])) c++; C.push({ x: x + 0.5, z: z + 0.5, k, t, s: c * 3 + edge[i] * 0.4 - Math.abs(d - (min + max) / 2) * 0.08 }); }); }
  C.sort((a, b) => b.s - a.s); const out = [], used = {}; for (let r = 0; r < 3 && out.length < want; r++) for (const c of C) { if (out.length >= want) break; if ((used[c.k] || 0) > r) continue; if (out.some((o) => Math.hypot(o[0] - c.x, o[1] - c.z) < gap)) continue; used[c.k] = (used[c.k] || 0) + 1; out.push([c.x, c.z, c.t[0], c.t[1]]); } return out; }
export const HOLD = { A: spots(CHOKE.A.slice(0, 3), AREA.A, 8, 27, 6), B: spots(CHOKE.B.slice(0, 2), AREA.B, 8, 26, 6), M: spots(CHOKE.M, AREA.M, 8, 24, 4) };
