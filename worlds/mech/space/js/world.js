/*
 * 星际样板关 · 战场（碎环：环带行星外侧的小行星带 + 一座废弃船坞）
 * 只有数学，没有画面：岩石是 26 个切面围成的凸体，船坞是有朝向的长方体，两种都用同一套切面算法。画面（scene.js）按同一份数据摆模型，所以看到的就是撞得到的。
 */
import { Vector3 as V, Quaternion as Q, Euler } from "three";
import { L as LAY } from "./acts.js";

export function rng(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** 三种扫描岩石的外形：26 个方向的切面距离（由模型量出来，略收一点，让弹着点落在石面上） */
const DIRS = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) DIRS.push(new V(x, y, z).normalize());
const ROCK_D = [[0.672, 0.849, 0.881, 0.636, 0.878, 0.809, 0.588, 0.619, 0.537, 0.696, 0.456, 0.642, 0.675, 0.675, 0.695, 0.456, 0.519, 0.9, 0.81, 0.655, 0.94, 0.878, 0.598, 0.702, 0.511, 0.415], [0.64, 0.792, 0.895, 0.667, 0.748, 0.842, 0.461, 0.556, 0.718, 0.818, 0.479, 0.847, 0.799, 0.799, 0.415, 0.479, 0.781, 0.906, 0.804, 0.691, 0.915, 0.748, 0.566, 0.647, 0.504, 0.57], [0.743, 0.864, 0.939, 0.584, 0.854, 0.831, 0.431, 0.497, 0.465, 0.677, 0.53, 0.751, 0.651, 0.651, 0.584, 0.53, 0.284, 0.848, 0.897, 0.764, 0.789, 0.854, 0.672, 0.754, 0.705, 0.574]];

/**
 * 从看得见的模型上切出碰撞体：互不相连的零件各算各的，大零件再切成小格，每格量 26 个方向的外形。
 * cell 是格子大小（模型自己的单位），给数组就是直接指定三个方向切几份；core 给实心的大块用，把中轴也包进去，里面不留空
 */
export function carve(geo, cell, core = false) {
  const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, at = (i) => (I ? I.getX(i) : i), id = new Map(), up = [], w = new Int32Array(P.count);
  for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) * 500) + "," + Math.round(P.getY(i) * 500) + "," + Math.round(P.getZ(i) * 500); let j = id.get(k); if (j === undefined) { j = up.length; up.push(j); id.set(k, j); } w[i] = j; }
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < n; i += 3) { const a = root(w[at(i)]); up[root(w[at(i + 1)])] = a; up[root(w[at(i + 2)])] = root(a); }
  const part = new Map(); for (let i = 0; i < n; i += 3) { const r = root(w[at(i)]); (part.get(r) || part.set(r, []).get(r)).push(i); }
  const out = [], v = new V(), v2 = new V(); for (const T of part.values()) {
    const lo = new V(1e9, 1e9, 1e9), hi = new V(-1e9, -1e9, -1e9); for (const i of T) for (let k = 0; k < 3; k++) { v.fromBufferAttribute(P, at(i + k)); lo.min(v); hi.max(v); }
    const sz = v2.copy(hi).sub(lo).toArray(), N = Array.isArray(cell) ? cell : sz.map((x) => Math.max(1, Math.ceil(x / cell - 0.2))), L = lo.toArray(), bin = new Map(); for (const i of T) { let k = 0; for (let a = 0; a < 3; a++) { const m = (P.getComponent(at(i), a) + P.getComponent(at(i + 1), a) + P.getComponent(at(i + 2), a)) / 3; k = k * 64 + Math.min(N[a] - 1, Math.floor(((m - L[a]) / (sz[a] || 1)) * N[a])); } (bin.get(k) || bin.set(k, []).get(k)).push(i); }
    for (const B of bin.values()) { const p = [], a = new V(1e9, 1e9, 1e9), b = new V(-1e9, -1e9, -1e9), S = new Set(); for (const i of B) for (let k = 0; k < 3; k++) { const j = at(i + k); if (S.has(w[j])) continue; S.add(w[j]); const q = new V().fromBufferAttribute(P, j); p.push(q); a.min(q); b.max(q); } if (core) { p.push(new V(0, a.y, 0), new V(0, b.y, 0)); a.min(p[p.length - 1]).min(p[p.length - 2]); b.max(p[p.length - 1]).max(p[p.length - 2]); }
      const o = a.clone().add(b).multiplyScalar(0.5); let rad = 0; for (const q of p) rad = Math.max(rad, q.sub(o).length()); out.push({ o, rad, size: b.sub(a), sup: DIRS.map((d) => { let m = -1e9; for (const q of p) { const t = q.dot(d); if (t > m) m = t; } return m; }) }); } }
  return out;
}
/** 把切好的外形摆到世界里（位置 c、朝向 q、缩放 s）；最长边不到 min 的小零件不算 */
export const place = (L, c, q, s, min = 3) => L.filter((e) => Math.max(e.size.x * s.x, e.size.y * s.y, e.size.z * s.z) >= min).map((e) => ({ c: e.o.clone().multiply(s).applyQuaternion(q).add(c), q: q.clone(), s: s.clone(), sup: e.sup, r: e.rad * Math.max(s.x, s.y, s.z), kind: 2 }));

/** 四段战场的中心与半径 */
export const SITES = LAY ? LAY.sites : [
  { p: new V(0, 0, 0), r: 420 },
  { p: new V(80, 10, 1050), r: 560 },
  { p: new V(760, 90, 2050), r: 600 },
  { p: new V(-120, 40, 3100), r: 520 },
];

/** 长明号：停在第一段战场后方，舰首朝 +Z。boxes 是它自己坐标里的碰撞盒（由模型量出），cat 是弹射轨的起点和终点 */
export const CARRIER = { p: new V(0, -46, -640), far: new V(330, -120, -800), boxes: [{c:[-51.0,-1.5,63.0],h:[25.0,1.7,103.0]},{c:[-51.0,-1.5,-99.0],h:[25.0,1.7,59.0]},{c:[-4.0,-1.5,-82.0],h:[22.0,1.7,76.0]},{c:[41.0,-1.5,64.0],h:[23.0,1.7,102.0]},{c:[52.5,-1.5,-98.0],h:[34.5,1.7,60.0]},{c:[74.5,-1.5,5.0],h:[12.5,1.7,43.0]},{c:[-4.0,-1.4,57.0],h:[22.0,1.6,4.4]},{c:[-49.0,-20.0,-20.0],h:[18.6,17.6,130.0]},{c:[41.0,-20.0,-20.0],h:[18.6,17.6,130.0]},{c:[-49.0,-14.0,131.0],h:[9.5,11.5,21.0]},{c:[41.0,-14.0,131.0],h:[9.5,11.5,21.0]},{c:[70.0,-8.5,-26.0],h:[13.5,6.0,118.0]},{c:[-4.0,-19.0,-110.0],h:[24.0,16.0,48.0]},{c:[-4.0,-31.5,4.0],h:[24.0,4.2,66.0]},{c:[-49.0,-20.0,-160.0],h:[14.5,14.5,17.0]},{c:[41.0,-20.0,-160.0],h:[14.5,14.5,17.0]},{c:[-4.0,-18.0,-160.0],h:[19.5,9.5,9.5]},{c:[5.0,8.2,-45.5],h:[14.6,8.4,27.5]},{c:[5.0,25.0,-44.0],h:[13.0,8.6,18.0]},{c:[5.0,50.0,-44.0],h:[2.6,17.0,3.0]},{c:[5.0,5.8,-14.0],h:[6.0,5.8,7.0]},{c:[-17.5,3.8,-28.0],h:[5.4,3.8,5.4]},{c:[29.5,4.0,-34.0],h:[6.0,4.0,6.0]},{c:[28.6,7.0,-52.0],h:[6.0,7.0,6.0]},{c:[-29.4,8.8,23.8],h:[1.5,9.6,27.6],e:[0,0,0.4887]},{c:[22.2,5.9,23.8],h:[1.5,7.2,27.6],e:[0,0,-0.7854]},{c:[-69.6,13.0,65.0],h:[3.2,13.2,4.6]},{c:[-28.4,13.0,65.0],h:[3.2,13.2,4.6]},{c:[20.4,13.0,65.0],h:[3.2,13.2,4.6]},{c:[61.6,13.0,65.0],h:[3.2,13.2,4.6]},{c:[-49.0,3.2,51.4],h:[18.6,0.7,4.9],e:[0.6632,0,0]},{c:[41.0,3.2,51.4],h:[18.6,0.7,4.9],e:[0.6632,0,0]}], cat: [[-39, 0.3, 71], [-39, 1.4, 173]],
  /** 船腹、舰首尖、舰桥桅杆、弹射道吊架：画面那边补登记的，不参与碎石布局 */
  more: [[[-20, -16, 0], [6, 9, 59]], [[15, -16, 0], [3, 9, 59]], [[-46.5, -3.5, 168], [13, 3.5, 7]], [[41, -3.5, 168], [13, 3.5, 7]], [[-69, -14, 120], [7, 6, 19]], [[24.5, -14, 126], [4, 6, 13]], 
    [[5, 28, -42], [17, 6, 10]], [[5, 26.5, -41], [23, 2.5, 5]], [[5, 28, -67], [10, 7, 5]], [[5, 36, -50], [8, 4, 16]], [[5, 43, -62], [4, 8, 3]], [[5, 47, -44], [6, 2, 6]], [[-2.5, 50, -42], [2, 12, 5]], [[12.5, 50, -42], [2, 12, 5]], [[-6.5, 51, -45], [2, 8, 2]], [[16.5, 51, -45], [2, 8, 2]], [[-9, 42, -35], [1, 6, 1]], [[19, 42, -35], [1, 6, 1]], [[68, -9, -153], [9, 5, 9]], [[60, -13, 122], [4, 5.5, 10]], [[-32.5, -14, 122], [4, 6, 10]], [[68.5, -3.5, 100], [4, 3.5, 6]], [[-4, -38, -94], [14, 3, 30]],
    [[41, 5, 59], [4, 6, 3]], [[41, 11, 60], [1, 10, 2]], [[40, 7, 60], [8, 2, 2]], [[40, 16, 60], [8, 1, 2]], [[27, 9, 62], [1, 2, 2]], [[27, 17, 62], [1, 2, 2]], [[55, 9, 62], [1, 2, 2]], [[55, 17, 62], [1, 2, 2]], [[34, 7, 62], [2, 2, 2]], [[34, 17, 62], [2, 2, 2]], [[48, 7, 62], [2, 2, 2]], [[48, 17, 62], [2, 2, 2]], [[41, -29, 117], [8, 4, 13]], [[41, -36, 118], [5, 3, 11]], [[41, -32, 135], [3.5, 5, 7]], [[-49, 5, 59], [4, 6, 3]], [[-49, 11, 60], [1, 10, 2]], [[-50, 7, 60], [8, 2, 2]], [[-50, 16, 60], [8, 1, 2]], [[-63, 9, 62], [1, 2, 2]], [[-63, 17, 62], [1, 2, 2]], [[-35, 9, 62], [1, 2, 2]], [[-35, 17, 62], [1, 2, 2]], [[-56, 7, 62], [2, 2, 2]], [[-56, 17, 62], [2, 2, 2]], [[-42, 7, 62], [2, 2, 2]], [[-42, 17, 62], [2, 2, 2]], [[-49, -29, 117], [8, 4, 13]], [[-49, -36, 118], [5, 3, 11]], [[-49, -32, 135], [3.5, 5, 7]]].map(([c, h]) => ({ c, h })) };
/** 灯台港与潮门：远景，不参与碰撞 */
export const PORT = LAY ? LAY.port : new V(-900, 260, -4200), GATE = new V(600, 900, -7600);

const t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), q1 = new Q();

export function createWorld(seed = 7) {
  const R = rng(seed), rr = (a, b) => a + (b - a) * R(), rocks = [], boxes = [], clear = [];
  /** 切面：法线 + 距离，都在物体自己的坐标里（没有旋转，已含缩放） */
  const shape = (o, N, D) => { o.n = N; o.d = D; return o; };
  const addRock = (p, s, k = (R() * 3) | 0) => {
    const q = new Q().setFromEuler(new Euler(rr(0, 6.28), rr(0, 6.28), rr(0, 6.28))), sc = new V(s * rr(0.85, 1.15), s * rr(0.85, 1.2), s * rr(0.85, 1.15)), N = [], D = [];
    DIRS.forEach((d, i) => { const n = new V(d.x / sc.x, d.y / sc.y, d.z / sc.z), l = n.length(); N.push(n.divideScalar(l)); D.push(ROCK_D[k][i] / l); });
    const o = shape({ kind: 0, k, c: p.clone(), s: sc, q, qi: q.clone().invert(), r: Math.max(sc.x, sc.y, sc.z) }, N, D); rocks.push(o); return o;
  };
  const free = (p, r, gap = 16) => { for (const c of clear) if (c.p.distanceTo(p) < c.r + r) return false; for (const o of rocks) if (o.c.distanceTo(p) < o.r + r + gap) return false; for (const b of boxes) if (b.c.distanceTo(p) < b.r + r + gap) return false; return true; };
  const AX = [new V(1, 0, 0), new V(-1, 0, 0), new V(0, 1, 0), new V(0, -1, 0), new V(0, 0, 1), new V(0, 0, -1)];
  const box = (c, h, e = [0, 0, 0], m = 0) => { const q = new Q().setFromEuler(new Euler(...e)), H = new V(...h); boxes.push(shape({ kind: 1, c: new V(...c), h: H, q, qi: q.clone().invert(), r: H.length(), m }, AX, [H.x, H.x, H.y, H.y, H.z, H.z])); };

  // —— 船坞：四道方形门框 + 四根纵梁 + 一艘拦腰折断的货舰 + 漂散的货柜 ——
  if (LAY) LAY.build({ box, rr, hulls: CARRIER.boxes });
  if (!LAY) { const [X, Y, Z] = SITES[1].p.toArray(), W = 92, T = 7;
    for (let i = 0; i < 4; i++) { const z = Z - 150 + i * 100, tw = i === 3 ? 0.14 : 0; box([X, Y + W, z], [W + T, T, T], [0, 0, tw], 1); box([X, Y - W, z], [W + T, T, T], [0, 0, tw], 1); box([X + W, Y, z], [T, W - T, T], [0, 0, tw], 1); if (i !== 2) box([X - W, Y, z], [T, W - T, T], [0, 0, tw], 1); }
    for (const [a, b] of [[1, 1], [1, -1], [-1, -1]]) box([X + W * a, Y + W * b, Z - 5], [4, 4, 158], [0, 0, 0], 1);
    box([X - W, Y + W, Z - 85], [4, 4, 72], [0, 0, 0], 1);
    // 货舰前半：三段船体，逐段收窄；后半断开，歪在一边
    box([X - 8, Y - 14, Z - 96], [23, 17, 40], [0.05, 0.1, 0.04], 2); box([X - 13, Y - 11, Z - 148], [16, 12, 16], [0.05, 0.1, 0.04], 2); box([X - 5, Y + 9, Z - 88], [10, 7, 15], [0.05, 0.1, 0.04], 2);
    box([X + 34, Y + 24, Z + 62], [24, 18, 44], [-0.22, -0.5, 0.35], 2); box([X + 60, Y + 38, Z + 22], [9, 9, 12], [-0.22, -0.5, 0.35], 2);
    box([X + 16, Y + 11, Z + 108], [15, 13, 10], [-0.22, -0.5, 0.35], 1);
    for (let i = 0; i < 16; i++) { const p = [X + rr(-240, 240), Y + rr(-120, 120), Z + rr(-240, 260)]; const v = t1.set(...p); if (Math.abs(p[0] - X) < W + 26 && Math.abs(p[1] - Y) < W + 26) continue; if (free(v, 14, 12)) box(p, [5, 5, 14], [rr(0, 6), rr(0, 6), rr(0, 6)], 3); }
  }
  // —— 决斗场中央的断塔：王牌机这一段的主要掩体 ——
  if (!LAY) { const [X, Y, Z] = SITES[3].p.toArray(); box([X, Y, Z], [15, 74, 15], [0.18, 0.4, 0.26], 2); box([X + 24, Y + 46, Z - 6], [30, 5, 7], [0.18, 0.4, 0.26], 1); box([X - 20, Y - 40, Z + 5], [26, 6, 9], [0.18, 0.4, 0.26], 1); box([X - 95, Y - 26, Z + 88], [12, 34, 12], [0.7, 0.2, -0.5], 2); box([X + 105, Y + 18, Z - 92], [11, 38, 11], [-0.4, 0.6, 0.8], 2); }

  // —— 长明号 ——
  for (const b of CARRIER.boxes) { const c = new V(...b.c).add(CARRIER.p); box(c.toArray(), b.h, b.e || [0, 0, 0], 4); } clear.push({ p: CARRIER.p.clone(), r: 290 }, { p: CARRIER.p.clone().add(new V(0, 30, 330)), r: 150 });
  // 出生点、信标点周围留空
  for (const s of SITES) clear.push({ p: s.p.clone().add(new V(0, 0, -s.r * 0.62)), r: 60 });
  // 每段战场：几块能躲整台机甲的大石头 + 一些中等的
  const DENS = LAY ? LAY.dens : [[5, 14], [7, 18], [13, 30], [8, 16]];
  SITES.forEach((s, i) => { const [big, mid] = DENS[i]; for (let n = 0, g = 0; n < big + mid && g < 1500; g++) { const L = n < big, r = L ? rr(30, 62) : rr(9, 24), a = rr(0, 6.283), d = Math.sqrt(R()) * s.r * 0.92, p = new V(s.p.x + Math.cos(a) * d, s.p.y + rr(-1, 1) * s.r * 0.3, s.p.z + Math.sin(a) * d); if (!free(p, r)) continue; addRock(p, r); n++; } });
  // 战场外圈与两段之间：更大的石头，围出环带的感觉
  for (let i = 0, g = 0; i < 90 && g < 4000; g++) { const u = R() * (SITES.length - 1), j = Math.min(SITES.length - 2, u | 0), a = SITES[j], b = SITES[j + 1], r = R() < 0.3 ? rr(70, 150) : rr(22, 60); const p = a.p.clone().lerp(b.p, u - j), an = rr(0, 6.283), d = rr(540, 1100); p.x += Math.cos(an) * d; p.y += Math.sin(an) * d * 0.55; p.z += rr(-120, 120); let ok = true; for (const s of SITES) if (s.p.distanceTo(p) < s.r + r + 10) ok = false; if (!ok || !free(p, r)) continue; addRock(p, r); i++; }

  const cols = [...rocks, ...boxes];
  // 空间网格：查询时只看附近的
  const CS = 160, grid = new Map(), key = (x, y, z) => x * 73856093 ^ y * 19349663 ^ z * 83492791;
  const put = (o, i) => { o.i = i; const f = (v) => Math.floor(v / CS); for (let x = f(o.c.x - o.r); x <= f(o.c.x + o.r); x++) for (let y = f(o.c.y - o.r); y <= f(o.c.y + o.r); y++) for (let z = f(o.c.z - o.r); z <= f(o.c.z + o.r); z++) { const k = key(x, y, z); (grid.get(k) || grid.set(k, []).get(k)).push(o); } }; cols.forEach(put);
  /** 画面那边后长出来的东西（晶体、沉船）也登记进来：{ c, q, h } 是长方体，{ c, q, s, sup } 是按外形量出来的凸体 */
  const add = (L) => { for (const e of L) { if (e.b) { cols.push(e.b); put(e.b, cols.length - 1); continue; } const b = (e.b = { c: e.c, q: e.q, qi: e.q.clone().invert(), extra: 1 }); if (e.h) { b.kind = 1; b.h = e.h; b.r = e.h.length(); shape(b, AX, [e.h.x, e.h.x, e.h.y, e.h.y, e.h.z, e.h.z]); } else { b.kind = e.kind || 0; b.r = e.r; const N = [], D = []; DIRS.forEach((d, i) => { const n = new V(d.x / e.s.x, d.y / e.s.y, d.z / e.s.z), l = n.length(); N.push(n.divideScalar(l)); D.push(e.sup[i] / l); }); shape(b, N, D); } cols.push(b); put(b, cols.length - 1); } const n = new Int32Array(cols.length); n.set(stamp); stamp = n; };
  let stamp = new Int32Array(cols.length); let st = 0; const near = [];
  function query(ax, ay, az, bx, by, bz) { near.length = 0; st++; const f = (v) => Math.floor(v / CS); for (let x = f(ax); x <= f(bx); x++) for (let y = f(ay); y <= f(by); y++) for (let z = f(az); z <= f(bz); z++) { const L = grid.get(key(x, y, z)); if (L) for (const o of L) if (stamp[o.i] !== st) { stamp[o.i] = st; near.push(o); } } return near; }

  /** 线段打到哪个东西：返回 0..1 的位置，没有则 2。n 接收法线 */
  const hitN = new V(); let hitO = null;
  function seg(a, b, pad = 0) {
    let best = 2; hitO = null; const len = a.distanceTo(b); if (len > 220) { // 长射线分段走网格
      const n = Math.ceil(len / 160); t3.copy(a); for (let i = 1; i <= n; i++) { t4.lerpVectors(a, b, i / n); const h = seg1(t3, t4, pad); if (h <= 1) return (i - 1 + h) / n; t3.copy(t4); } return 2; }
    best = seg1(a, b, pad); return best;
  }
  const s1 = new V(), s2 = new V(), sd = new V();
  function seg1(a, b, pad) {
    const L = query(Math.min(a.x, b.x) - pad, Math.min(a.y, b.y) - pad, Math.min(a.z, b.z) - pad, Math.max(a.x, b.x) + pad, Math.max(a.y, b.y) + pad, Math.max(a.z, b.z) + pad); let best = 2;
    for (const o of L) {
      s1.copy(a).sub(o.c); s2.copy(b).sub(o.c); sd.copy(s2).sub(s1); const dd = sd.lengthSq() || 1e-9; let u = -s1.dot(sd) / dd; u = u < 0 ? 0 : u > 1 ? 1 : u; if (t1.copy(s1).addScaledVector(sd, u).lengthSq() > (o.r + pad) * (o.r + pad)) continue;
      s1.applyQuaternion(o.qi); s2.applyQuaternion(o.qi); sd.copy(s2).sub(s1); let t0 = 0, tE = 1, f = -1, ok = true;
      for (let i = 0; i < o.n.length; i++) { const n = o.n[i], e = o.d[i] + pad - n.dot(s1), v = n.dot(sd); if (Math.abs(v) < 1e-9) { if (e < 0) { ok = false; break; } continue; } const t = e / v; if (v < 0) { if (t > t0) { t0 = t; f = i; } } else if (t < tE) tE = t; if (t0 > tE) { ok = false; break; } }
      if (!ok || t0 >= best) continue; best = t0; hitO = o; if (f < 0) hitN.copy(sd).normalize().negate(); else hitN.copy(o.n[f]); hitN.applyQuaternion(o.q);
    }
    return best;
  }
  /** 把半径 r 的球从实物里推出来；outN 是法线，返回压入深度（0 = 没碰到） */
  const outN = new V();
  function push(p, r, only = -1) {
    let deep = 0; const L = query(p.x - r, p.y - r, p.z - r, p.x + r, p.y + r, p.z + r).slice();
    for (const o of L) {
      if (only >= 0 && o.kind !== only) continue; s1.copy(p).sub(o.c); if (s1.lengthSq() > (o.r + r) * (o.r + r)) continue; s1.applyQuaternion(o.qi); let m = -1e9, f = 0;
      for (let i = 0; i < o.n.length; i++) { const v = o.n[i].dot(s1) - o.d[i]; if (v > m) { m = v; f = i; if (m >= r) break; } } if (m >= r) continue;
      if (o.kind === 1 && m > 0) { s2.set(s1.x - Math.max(-o.h.x, Math.min(o.h.x, s1.x)), s1.y - Math.max(-o.h.y, Math.min(o.h.y, s1.y)), s1.z - Math.max(-o.h.z, Math.min(o.h.z, s1.z))); const l = s2.length(); if (l >= r) continue; outN.copy(s2).divideScalar(l || 1); m = l; } else outN.copy(o.n[f]); // 长方体的棱角按圆角算
      outN.applyQuaternion(o.q); p.addScaledVector(outN, r - m + 0.01); deep = Math.max(deep, r - m);
    }
    return deep;
  }
  return { rocks, boxes, cols, add, seg, push, query, hitN, outN, los: (a, b) => seg(a, b, 0) > 1, get hitO() { return hitO; } };
}
