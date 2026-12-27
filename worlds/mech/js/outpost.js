/*
 * 废弃设施：铺在整张地图上的栈桥、管线、采集平台、储罐、信号塔、货箱、挡浪墙……
 * 四十年前修灯站的人留下来的。每一处都有实体碰撞（能躲、能站上去），旁边放着一只补给箱。
 * 造型全部是代码；坐标以设施中心为原点，放到地图上时整体转一个角度。
 */
const PI = Math.PI, C1 = [0.2, 0.19, 0.185], C2 = [0.11, 0.115, 0.125], RU = [0.27, 0.12, 0.06], WH = [0.42, 0.42, 0.4], DK = [0.05, 0.055, 0.06], OR = [0.44, 0.19, 0.05], BL = [0.07, 0.13, 0.17], OL = [0.17, 0.18, 0.11], LA = [1.7, 0.72, 0.18], CY = [0.4, 1.2, 1.4];
/** 能转角度的长方体；c 给了就顺手登记碰撞（悬空的给 lo） */
const bx = (k, x, y, z, w, h, d, col, o = {}) => {
  const r = o.r || 0, s = Math.sin(r), e = Math.cos(r), sl = o.sl || 0, tp = o.tp ?? 1, P = (a, b, q) => { const u = a * w * 0.5 * (b > 0 ? tp : 1), v = q * d * 0.5 * (b > 0 ? tp : 1); return [x + u * e + v * s, y + b * h * 0.5 + sl * a * 0.5, z - u * s + v * e]; }, V = []; for (const b of [-1, 1]) for (const [a, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) V.push(P(a, b, q));
  for (const [a, b, c, f] of [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2], [7, 4, 0, 3]]) { k.tri(V[a], V[b], V[c], col, o.glow); k.tri(V[a], V[c], V[f], col, o.glow); }
};
const Y = (k, st, col, x = 0, z = 0, c = 0.4) => k.loft(st.map(([y, w, d, a = 0, b = 0]) => [-y, w, d ?? w, x + a, z + b]), col, { axis: "y", c });
/** 沿 X 的圆管 */
const tube = (k, x0, x1, y, z, r, col, y1 = y, n = 9) => { for (let i = 0; i < n; i++) { const A = (i / n) * 2 * PI, B = ((i + 1) / n) * 2 * PI, p = (x, a, h) => [x, h + Math.sin(a) * r, z + Math.cos(a) * r]; k.tri(p(x0, A, y), p(x1, A, y1), p(x1, B, y1), col); k.tri(p(x0, A, y), p(x1, B, y1), p(x0, B, y), col); } };
/** 桁架腿：四根斜杆收成一束 */
const truss = (k, x, z, h, w, col) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) Y(k, [[-2, 1.3, 1.3, a * w, b * w], [h, 1, 1, a * w * 0.45, b * w * 0.45]], col, x, z); for (let y = 5; y < h - 2; y += 8) { const q = w * (1 - 0.55 * (y / h)); for (const s of [-1, 1]) { bx(k, x, y, z + s * q, q * 2, 0.7, 0.7, col); bx(k, x + s * q, y, z, 0.7, 0.7, q * 2, col); } } };

export const KINDS = {
  /** 栈桥：桥面高 9 米，一头有坡道能走上去，中间断了一截 */
  pier: { r: 76, slim: 1, mk(k, c) {
    const H = 8, seg = [[-36, -4], [14, 52]]; for (const [a, b] of seg) { const L = b - a, m = (a + b) / 2; bx(k, m, H - 0.7, 0, L, 1.4, 14, C1); for (const s of [-1, 1]) { bx(k, m, H + 0.5, s * 6.7, L, 1, 0.8, WH); bx(k, m, H - 2, s * 4.6, L, 1.4, 1, RU); } c(m, 0, L / 2, 7, 0, H + 0.7, H - 1.6); for (let x = a + 5; x < b; x += 14) for (const s of [-1, 1]) { Y(k, [[-3, 2.6], [H - 1.4, 2]], C2, x, s * 5.4); Y(k, [[0.4, 3.4], [2, 3.2]], RU, x, s * 5.4); c(x, s * 5.4, 1.2, 1.2, 0, H - 1); } }
    for (let i = 0; i < 7; i++) c(-38.5 - i * 5, 0, 2.5, 6.4, 0, H - 1.1 * (i + 1) + 0.7); const X = -71; for (const f of [0, 1]) { const y = f ? -1.7 : -0.3, q = [[-36, H + (f ? -1.4 : 0), -7], [-36, H + (f ? -1.4 : 0), 7], [X, y, 7], [X, y, -7]], col = f ? C2 : C1; k.tri(q[0], q[1], q[2], col); k.tri(q[0], q[2], q[3], col); } for (const z of [-7, 7]) { k.tri([-36, H, z], [X, -0.3, z], [-36, H - 1.4, z], C2); k.tri([X, -0.3, z], [X, -1.7, z], [-36, H - 1.4, z], C2); } for (let i = 1; i < 8; i++) { const u = i / 8, x = -36 + (X + 36) * u; bx(k, x, (H + 0.3) * (1 - u) - 0.2, 0, 0.7, 0.3, 13, i % 2 ? OR : C2); }
    bx(k, 5, 1.8, 2, 15, 1.4, 12, C1, { r: 0.2, sl: -5 }); c(5, 2, 7.6, 6, 0.2, 4.6); bx(k, 33, H + 4.4, 0, 10, 8.8, 9, WH, { tp: 0.92 }); bx(k, 33, H + 5.4, 4.5, 5, 2, 0.3, CY, { glow: true }); c(33, 0, 5, 4.5, 0, H + 9.4, H); Y(k, [[H, 4], [H + 30, 2.6]], OR, 46, 0); c(46, 0, 1.8, 1.8, 0, H + 30, H); bx(k, 39, H + 29, 0, 34, 1.8, 1.8, OR); bx(k, 55, H + 28, 0, 5, 4, 5, C2); bx(k, 25, H + 21, 0, 0.4, 15, 0.4, DK); bx(k, 46, H + 31.6, 0, 1.4, 1.4, 1.4, LA, { glow: true });
  } },
  /** 输送管线：架在半空的两根大管，中段塌下来 */
  pipe: { r: 100, slim: 1, mk(k, c) {
    const y = 25, r = 3; for (const [a, b] of [[-98, -28], [20, 96]]) { for (const z of [-3.8, 3.8]) { tube(k, a, b, y, z, r, z > 0 ? WH : C1); for (let x = a + 7; x < b; x += 14) tube(k, x - 0.7, x + 0.7, y, z, r * 1.14, (x - a) % 28 > 13 ? OR : C2); } c((a + b) / 2, 0, (b - a) / 2, 6.8, 0, y + r + 0.7, y - r); for (let x = a + 8; x < b; x += 26) { for (const s of [-1, 1]) { Y(k, [[-3, 3, 3, 0, s * 5], [y - r, 2]], C2, x, s * 5.4); c(x, s * 7.6, 1.5, 3, 0, y - r); } bx(k, x, y - r - 0.7, 0, 3.4, 1.6, 17, RU); bx(k, x, y - r - 3.4, 0, 1.2, 1.2, 13, RU); } }
    tube(k, -28, 6, y, -3.8, r, C1, 0.4); tube(k, -28, -8, y, 3.8, r, WH, 13); tube(k, 4, 17, 1.6, 7, r, WH, 1.4); c(-17, -3.8, 6, 3, 0, 21, 8); c(-16, 3.8, 9, 3, 0, 23, 7.9); c(-4, -3.8, 9, 3.2, 0, 11.7); c(10.5, 7, 6.5, 3, 0, 5); Y(k, [[-2, 11], [y - 8, 10], [y - 4, 7]], C2, 98, 0); c(98, 0, 5, 5, 0, y - 4); bx(k, 98, 12, 5.3, 2.6, 1.4, 0.4, LA, { glow: true });
  } },
  /** 采集平台：四条腿架起一块甲板，下面能躲，上面能站 */
  plat: { r: 40, mk(k, c) {
    const H = 26; for (const [x, z] of [[-17, -14], [17, -14], [17, 14], [-17, 14]]) { Y(k, [[-3, 9], [4, 6], [H - 3, 4.6]], C1, x, z); Y(k, [[6, 6.4], [7.4, 6.2]], OR, x, z); c(x, z, 2.6, 2.6, 0, H - 3); } for (const s of [-1, 1]) { bx(k, 0, 20, s * 14, 31, 1, 1, RU, { sl: s * 5 }); bx(k, s * 17, 21, 0, 1, 1, 25, RU); }
    bx(k, 0, H - 1.5, 0, 46, 3, 40, C2); bx(k, 0, H + 0.2, 0, 42, 0.5, 36, C1); c(0, 0, 23, 20, 0, H + 0.7, H - 3); for (let i = 0; i < 10; i++) bx(k, -20 + (i % 5) * 10, H + 1, i < 5 ? 19 : -19, 1.4, 1.4, 1.4, i % 3 ? OR : LA, { glow: i % 3 === 0 });
    Y(k, [[H, 13], [H + 11, 13], [H + 14, 7]], WH, -11, -7); c(-11, -7, 6, 6, 0, H + 14, H); Y(k, [[H + 4, 13.4], [H + 5.4, 13.4]], OR, -11, -7); bx(k, 12, H + 4, 9, 14, 8, 10, WH, { tp: 0.94 }); c(12, 9, 7, 5, 0, H + 8.7, H); bx(k, 12, H + 5.4, 14.1, 9, 1.8, 0.3, CY, { glow: true }); truss(k, 8, -8, H + 34, 5, RU); Y(k, [[H + 30, 1.2], [H + 44, 0.5]], WH, 8, -8); bx(k, 8, H + 44.6, -8, 1.3, 1.3, 1.3, LA, { glow: true });
    tube(k, 23, 40, H - 1, 0, 1.6, C2, 1); Y(k, [[-2, 6], [3, 5]], C2, 40, 0); c(40, 0, 3, 3, 0, 3.7); c(32, 0, 9, 1.8, 0, H - 4); c(8, -8, 5.6, 5.6, 0, H - 3);
  } },
  /** 储罐场：高矮不一，有一只倒了 */
  tanks: { r: 42, mk(k, c) {
    for (const [x, z, r, h, col] of [[-20, -14, 11, 22, WH], [6, -20, 9, 16, C1], [-14, 15, 9.5, 27, WH], [28, -8, 8, 13, OL]]) { Y(k, [[-3, r * 2.1], [1.2, r * 2.1], [1.3, r * 2], [h, r * 2], [h + r * 0.32, r * 1.3], [h + r * 0.4, r * 0.5]], col, x, z, 0.36); for (const f of [0.34, 0.72]) Y(k, [[h * f, r * 2.06], [h * f + 1, r * 2.06]], f > 0.5 ? OR : C2, x, z, 0.36); c(x, z, r * 0.84, r * 0.84, 0, h + 2); c(x, z, r * 0.6, r, 0, h); c(x, z, r, r * 0.6, 0, h); bx(k, x + r + 0.5, h * 0.5, z, 1, h, 1.6, DK); }
    const X = 14, Z = 16; tube(k, X - 13, X + 13, 6.4, Z, 8, RU, 7.4, 12); for (const x of [-8, 0, 8]) tube(k, X + x - 0.6, X + x + 0.6, 6.8, Z, 8.3, C2, 6.9, 12); for (const [x, y] of [[-13, 6.4], [13, 7.4]]) for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI, b = ((i + 1) / 12) * 2 * PI; k.tri([X + x, y, Z], [X + x, y + Math.sin(a) * 8, Z + Math.cos(a) * 8], [X + x, y + Math.sin(b) * 8, Z + Math.cos(b) * 8], C2); } c(X, Z, 13, 6.4, 0, 14.6);
    tube(k, -9, 20, 4, -14, 1.2, OR); tube(k, -4, 26, 7.5, -3, 1, C2); c(5.5, -14, 14.5, 1.4, 0, 5.9); c(11, -3, 15, 1.2, 0, 9.2); for (const x of [2, 20]) Y(k, [[-2, 1.6], [7, 1.4]], C2, x, -3);
  } },
  /** 信号塔：歪了，底下一间机房 */
  mast: { r: 26, mk(k, c) {
    const h = 74, t = 0.07; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) Y(k, [[-3, 1.7, 1.7, a * 6, b * 6], [h, 0.9, 0.9, a * 1.4 + h * t, b * 1.4]], WH); for (let y = 7; y < h; y += 8.5) { const q = 6 - 4.6 * (y / h), x = y * t; for (const s of [-1, 1]) { bx(k, x, y, s * q, q * 2, 0.7, 0.6, RU); bx(k, x + s * q, y, 0, 0.6, 0.7, q * 2, RU); bx(k, x, y + 4, s * q * 0.94, q * 1.9, 0.5, 0.4, C2, { sl: s * 7 }); } } c(0.6, 0, 6, 6, 0, 18); c(2.4, 0, 4.4, 4.4, 0, 46);
    bx(k, h * t, h + 1, 0, 7, 2, 7, C2); bx(k, h * t, h + 4, 0, 1.5, 4, 1.5, LA, { glow: true }); for (const [y, s, a] of [[52, 1, 0], [40, -1, 1]]) { const x0 = y * t, n = 12; for (let i = 0; i < n; i++) { const A = (i / n) * 2 * PI, B = ((i + 1) / n) * 2 * PI, P = (q, r, d) => a ? [x0 + Math.cos(q) * r, y + Math.sin(q) * r, s * d] : [x0 + s * d, y + Math.sin(q) * r, Math.cos(q) * r]; k.tri(P(A, 0.4, 3.4), P(A, 5.4, 6), P(B, 5.4, 6), WH); k.tri(P(A, 0.4, 3.4), P(B, 5.4, 6), P(B, 0.4, 3.4), WH); } }
    bx(k, -15, 5, 5, 14, 12, 11, C1, { tp: 0.95 }); bx(k, -15, 11.4, 5, 15, 1.2, 12, OR); bx(k, -15, 6, 10.4, 8, 2, 0.4, CY, { glow: true }); c(-15, 5, 7, 5.5, 0, 12.4); bx(k, -13, 14, 3, 4, 4, 4, C2);
  } },
  /** 货箱堆：叠着、歪着、滑到一边 */
  crates: { r: 36, mk(k, c) {
    const S = [[-14, -6, 0, 0], [-14, -6, 1, 0.06], [-13, 7, 0, 0.1], [-13, 6.6, 1, 0.03], [-14, 0, 2, -0.1], [10, -12, 0, 1.45], [18, -11, 0, 1.6], [13, -12, 1, 1.5], [14, 12, 0, 0.5], [25, 4, 0, -0.8], [-2, 24, 0, 0.9], [-29, 12, 0, 1.2]], cs = [RU, BL, OL, C1, OR, WH];
    S.forEach(([x, z, f, r], i) => { const y = f * 7.4, col = cs[(i * 5) % 6], s = Math.sin(r), e = Math.cos(r); bx(k, x, y + 3.6, z, 17, 7.2, 7, col, { r }); for (let j = -2; j <= 2; j++) { const u = j * 3.4; bx(k, x + u * e, y + 3.6, z - u * s, 0.5, 7.5, 7.4, C2, { r }); } bx(k, x + 8.6 * e, y + 3.6, z - 8.6 * s, 0.4, 6.4, 6, DK, { r }); c(x, z, 8.5, 3.5, r, y + 7.9, f ? y : undefined); }); bx(k, 18, 9.2, -11, 1.2, 1.2, 1.2, LA, { glow: true });
  } },
  /** 挡浪墙：一排立着的厚板，有的倒了 */
  wall: { r: 60, slim: 1, mk(k, c) {
    for (let i = 0; i < 8; i++) { const x = -52 + i * 15, z = Math.sin(i * 0.9) * 5, d = i === 2 || i === 5, r = Math.sin(i * 2.3) * 0.16; if (d) { bx(k, x, 2, z + 7, 13, 4, 16, C1, { r }); c(x, z + 7, 6.5, 8, r, 4.7); continue; } const h = 15 + (i * 7) % 6; bx(k, x, h / 2 - 1.5, z, 13, h + 3, 4.4, C1, { r, tp: 0.9 }); bx(k, x, h * 0.72, z + 0.2, 13.1 * 0.94, 1.4, 4.6, i % 3 ? OR : C2, { r }); bx(k, x, 1, z, 14.5, 4, 8, C2, { r, tp: 0.86 }); c(x, z, 6.4, 2.4, r, h + 0.7); c(x, z, 7, 4, r, 3.6); }
    bx(k, -52, 17.4, 0, 1.3, 1.3, 1.3, LA, { glow: true }); bx(k, 53, 20, -1, 1.3, 1.3, 1.3, LA, { glow: true });
  } },
  /** 居住舱：两个圆顶，中间一条走廊 */
  dome: { r: 40, mk(k, c) {
    for (const [x, r] of [[-16, 17], [22, 11]]) { const n = 14, m = 5; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const P = (a, b) => { const A = (a / n) * 2 * PI, B = (b / m) * PI * 0.5; return [x + Math.cos(A) * Math.cos(B) * r, 3 + Math.sin(B) * r * 0.86, Math.sin(A) * Math.cos(B) * r]; }; if (x < 0 && i > 1 && i < 4 && j > 1) continue; const col = j === 1 ? OR : (i * 7 + j * 3) % 11 === 0 ? C1 : [0.33, 0.33, 0.32]; k.tri(P(i, j), P(i + 1, j + 1), P(i + 1, j), col); k.tri(P(i, j), P(i, j + 1), P(i + 1, j + 1), col); } Y(k, [[-3, r * 2.2], [3.4, r * 2.14]], C2, x, 0, 0.3); for (let i = 0; i < 7; i++) { const A = i * 0.9; bx(k, x + Math.cos(A) * r * 1.0, 5, Math.sin(A) * r * 1.0, 1.6, 1.6, 1.6, i % 3 ? CY : LA, { glow: true }); } c(x, 0, r * 0.95, r * 0.7, 0, r * 0.62); c(x, 0, r * 0.7, r * 0.95, 0, r * 0.62); c(x, 0, r * 0.62, r * 0.62, 0, r * 0.95); }
    tube(k, -2, 13, 5, 0, 4.6, C1); c(5, 0, 8, 4.4, 0, 10); Y(k, [[-2, 3], [26, 1.2]], WH, 4, -14); c(4, -14, 1.4, 1.4, 0, 26); bx(k, 4, 26, -14, 6, 3, 1, OR);
  } },
  /** 定日镜：一片歪歪斜斜的大镜板 */
  mirrors: { r: 58, mk(k, c) {
    for (let i = 0; i < 9; i++) { const x = ((i % 3) - 1) * 34 + ((i * 13) % 7) - 3, z = (Math.floor(i / 3) - 1) * 32 + ((i * 17) % 9) - 4, dn = i === 4 || i === 6, h = dn ? 4 : 13; Y(k, [[-3, 4], [h - 1, 2.4]], C2, x, z); const w = 11, a = dn ? 1.35 : 0.75, q = (u, v, o) => [x + u * w, h + v * w * 0.72 * Math.cos(a) + o * Math.sin(a), z - v * w * 0.72 * Math.sin(a) + o * Math.cos(a)]; for (const o of [0, 0.9]) { k.tri(q(-1, -1, o), q(1, -1, o), q(1, 1, o), o ? [0.2, 0.24, 0.3] : C2); k.tri(q(-1, -1, o), q(1, 1, o), q(-1, 1, o), o ? [0.2, 0.24, 0.3] : C2); } for (const v of [-1, 0, 1]) { const A = q(-1, v, 1), B = q(1, v, 1); bx(k, (A[0] + B[0]) / 2, A[1], A[2], w * 2, 0.6, 0.6, i % 2 ? WH : OR); } for (const u of [-1, 0, 1]) { const A = q(u, -1, 1), B = q(u, 1, 1); k.tri(A, B, [A[0] + 0.6, A[1], A[2]], WH); k.tri(B, [B[0] + 0.6, B[1], B[2]], [A[0] + 0.6, A[1], A[2]], WH); } c(x, z, w * 0.96, dn ? 7 : 4.6, 0, dn ? 6.4 : 18); }
  } },
  /** 龙门吊：跨在半空的大梁，吊着一只箱子 */
  gantry: { r: 46, mk(k, c) {
    const H = 44; for (const s of [-1, 1]) { for (const z of [-1, 1]) { Y(k, [[-3, 4.4, 4.4, 0, z * 13], [H, 3, 3, 0, z * 4]], OR, s * 32, 0); c(s * 32, z * 11.5, 2.2, 2.6, 0, 16); c(s * 32, z * 8, 2.2, 3, 0, 34); } bx(k, s * 32, 14, 0, 2.4, 2, 20, C2); bx(k, s * 32, 1.6, 0, 7, 4, 33, C2); c(s * 32, 0, 3.4, 16, 0, 4.3); for (let y = 20; y < H; y += 9) bx(k, s * 32, y, 0, 1.4, 1.2, 25 - y * 0.38, RU); }
    for (const z of [-4, 4]) { bx(k, 0, H + 1, z, 84, 4, 2, OR); for (let x = -38; x < 40; x += 8) bx(k, x + 4, H + 1, z * 0.5, 0.8, 1, 7, C2); } c(0, 0, 42, 5, 0, H + 4, H - 1.4); bx(k, 10, H + 4.4, 0, 11, 5, 11, WH, { tp: 0.9 }); for (const s of [-1, 1]) bx(k, 10 + s * 3, 37, 0, 0.4, 13, 0.4, DK); bx(k, 10, 27, 0, 17, 7, 7, BL); for (let j = -2; j <= 2; j++) bx(k, 10 + j * 3.4, 27, 0, 0.5, 7.4, 7.4, C2); c(10, 0, 8.5, 3.5, 0, 31.4, 23.4); bx(k, -40, H + 4, 0, 1.4, 1.4, 1.4, LA, { glow: true }); bx(k, 40, H + 4, 0, 1.4, 1.4, 1.4, LA, { glow: true });
  } },
  /** 半截圆环：插在地里的跃迁门残段 */
  ring: { r: 50, slim: 1, mk(k, c) {
    const R = 44, n = 22; for (let i = 0; i < n; i++) { if (i > 13 && i < 17) continue; const a = -0.12 + (i / n) * (PI + 0.24), b = -0.12 + ((i + 1) / n) * (PI + 0.24), P = (A, r, z) => [Math.cos(A) * r, Math.sin(A) * r - 2, z], q = [[R, -5], [R, 5], [R - 9, 5], [R - 9, -5]]; for (let j = 0; j < 4; j++) { const [r0, z0] = q[j], [r1, z1] = q[(j + 1) % 4], p = P(a, r0, z0), s = P(a, r1, z1), t = P(b, r1, z1), v = P(b, r0, z0), col = i % 7 === 2 ? OR : i % 3 ? C1 : [0.27, 0.26, 0.25]; k.tri(p, s, t, col); k.tri(p, t, v, col); } const A = (a + b) / 2, g = P(A, R - 9.6, 0); if (i % 3 === 0) bx(k, g[0], g[1], 0, 2.4, 2.4, 7, i % 2 ? LA : CY, { glow: true }); const h = Math.sin(A) * R, x = Math.cos(A) * (R - 4.5), hw = 5 + Math.abs(Math.sin(A)) * 2; c(x, 0, hw, 5, 0, h + 1, h > 32 ? h - 12 : undefined); }
    bx(k, -6, 2.2, 15, 17, 6, 11, C1, { r: 0.5, sl: 4 }); c(-6, 15, 8, 5, 0.5, 5); bx(k, 36, 0, 0, 24, 7, 22, C2, { tp: 0.8 }); c(38, 0, 10, 10, 0, 4.2); bx(k, -38, 0, 0, 24, 7, 22, C2, { tp: 0.8 }); c(-38, 0, 10, 10, 0, 4.2);
  } },
};
/** 每颗星球放哪些：前面的放在里圈，后面的铺到外圈 */
const SET = {
  sea: ["pier", "tanks", "wall", "plat", "crates", "pipe", "mast", "gantry", "pier", "wall", "tanks", "plat", "crates", "pipe", "mast"],
  dunes: ["mirrors", "crates", "tanks", "pipe", "mast", "mirrors", "wall", "ring", "gantry", "tanks", "crates", "pipe", "dome", "mirrors"],
  lava: ["tanks", "wall", "gantry", "pipe", "crates", "plat", "mast", "tanks", "wall", "pipe", "gantry", "crates", "plat"],
  crystal: ["mast", "dome", "crates", "wall", "pier", "mast", "dome", "pipe", "ring", "tanks", "wall", "mast", "crates"],
  ice: ["dome", "crates", "plat", "wall", "mast", "tanks", "dome", "pipe", "pier", "gantry", "wall", "crates", "dome"],
  wreck: ["crates", "gantry", "ring", "wall", "tanks", "mast", "crates", "gantry", "ring", "pipe", "crates", "wall"],
  rift: ["ring", "wall", "crates", "mast", "pipe", "ring", "wall", "tanks", "ring", "crates", "mast"],
};
/** 屏幕上叫什么 */
export const NAMES = { pier: "旧栈桥", pipe: "输送管线", plat: "采集平台", tanks: "储罐场", mast: "信号塔", crates: "货场", wall: "挡浪墙", dome: "居住舱", mirrors: "镜场", gantry: "吊装场", ring: "断环" };
export const IN = 455, OUT = 880;
/** 给每处设施找位置：里圈五处，其余铺满外圈；彼此隔开，不压任务用的空地。ok(x, z, r, gap) 由 planet.js 给 */
export function planOut(id, rr, ok) {
  const L = [], S = SET[id] || SET.sea; S.forEach((kind, i) => { const K = KINDS[kind], inner = i < 5, r = K.slim ? K.r * 0.72 : K.r; for (let t = 0; t < 400; t++) { const a = inner ? (i / 5) * 6.283 + rr(-0.6, 0.6) : ((i - 5) / (S.length - 5)) * 6.283 + rr(-0.35, 0.35), d = inner ? rr(180, IN - r) : rr(IN + 40, OUT - r * 0.7), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!ok(x, z, r, 10)) continue; L.push({ kind, x, z, r, rot: K.slim ? Math.atan2(Math.cos(a), Math.sin(a)) + rr(-0.4, 0.4) : rr(0, 6.28) }); return; } }); return L;
}
/** 把一处设施并进总网格，返回碰撞盒 */
export function buildOut(q, K, Kit) {
  const t = new Kit(), C = [], s = Math.sin(q.rot), e = Math.cos(q.rot); KINDS[q.kind].mk(t, (x, z, hx, hz, r, h, lo) => C.push([q.x + x * e + z * s, q.z - x * s + z * e, hx, hz, (r || 0) + q.rot, h, ...(lo === undefined ? [] : [lo])]));
  for (const [A, B] of [[t.P, K.P], [t.g, K.g]]) for (let i = 0; i < A.length; i += 3) B.push(q.x + A[i] * e + A[i + 2] * s, A[i + 1], q.z - A[i] * s + A[i + 2] * e); for (const v of t.C) K.C.push(v); for (const v of t.gc) K.gc.push(v); return C;
}
