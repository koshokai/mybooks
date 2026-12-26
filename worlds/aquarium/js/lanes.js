/* 大洋厅的航道。每只大动物都有自己的一条闭合路线，路线外面包着一层「走廊」，大小按它的翼展、背鳍、摆尾算足。
   走廊之间、走廊和礁石、沙地、玻璃之间都留着空，所以不管谁先谁后、朝哪边游，都不会穿过别的东西。
   参数由 checkLanes 验证过；要改路线，先改这里再跑一遍检查。
   路线：[中心 x, 中心 z, 半长 a, 半宽 b, 平面转角, 高度 y, 起伏, 起伏相位, 方圆度]；竖屏和横屏各一套 */
export const BODY = { // 走廊的尺寸：[横向半宽, 往上, 往下]，都含鳍、摆尾和队形的偏移
  whale: [2.15, 1.65, 1.0], manta: [1.95, 1.1, 1.1], hammer: [1.0, 0.95, 0.75], greyreef: [0.85, 0.8, 0.65], sandtiger: [0.62, 0.6, 0.45], zebra: [0.6, 0.45, 0.35], grouper: [0.5, 0.65, 0.62], wrasse: [0.48, 0.65, 0.6], mola: [0.6, 1.5, 1.5], tuna: [1.15, 0.85, 0.8], mahi: [0.8, 0.65, 0.6], eagleray: [1.65, 0.95, 0.95], turtle: [1.25, 0.65, 0.65],
};
export const PORT = {
  whale: [0.11, -18.03, 8.66, 6.16, 0.01, 4.82, 0.42, 0.39, 2.28], manta: [0.73, -4.73, 4, 1.98, -0.16, 5.99, 0.41, 1.56, 2.25], hammer: [0.16, -15.75, 7.35, 4.82, 0.09, 8.93, 0.64, 0.22, 2.16], greyreef: [-0.19, -16.56, 6.48, 3.97, -0.15, 0.62, 0.37, 2.6, 2.38], sandtiger: [-0.16, -9.02, 3.19, 1.85, 0.09, 1.21, 0.14, 1.59, 2.21], zebra: [-0.31, -9.55, 4.34, 1.97, -0.08, -1.13, 0.09, 0.51, 2.15], grouper: [-0.52, -4.99, 0.91, 0.93, 0.41, -0.35, 0.26, -1.6, 2.01], wrasse: [0.38, -4.49, 1.08, 0.91, 0.07, 1.89, 0.21, 1.32, 2.1], mola: [0.4, -15.6, 2.6, 1.7, 0.3, 9.2, 0.4, 0, 2], tuna: [0.07, -15.85, 9.76, 8.06, -0.09, 9.92, 0.46, 0.57, 2.35], mahi: [0.16, -8.71, 5.82, 1.85, 0.01, 8.2, 0.45, 0.14, 2.37], eagleray: [-0.16, -10.83, 5.75, 2.56, -0.03, 2.96, 0.32, 0.36, 2.16], turtle: [-0.19, -1.74, 1.75, 1.14, 0, 3.06, 0.57, 3.15, 2.05],
};
export const LAND = {
  whale: [0.52, -20.29, 18.18, 7.63, -0.02, 5.19, 0.37, 0.79, 2.64], manta: [-0.2, -5.18, 12.9, 2.2, 0.02, 5.18, 0.23, -0.22, 2.74], hammer: [0.21, -16.73, 11.47, 5.21, 0.03, 8.3, 0.6, 0.12, 2.29], greyreef: [0.85, -17.1, 13.49, 3.97, -0.12, 0.62, 0.51, 2.96, 2.43], sandtiger: [-2.08, -9.75, 6.67, 2.18, -0.07, 1.2, 0.2, 0.96, 2.38], zebra: [1.51, -8.09, 5.94, 2.14, -0.06, -0.5, 0.13, -0.16, 2.28], grouper: [-4.02, -4.42, 2.3, 1.5, 0.19, 1.12, 0.12, -0.36, 2.03], wrasse: [4.1, -5.15, 2.43, 1.4, 0.12, 1.47, 0.32, 1.79, 2.01], mola: [-3.25, -17.2, 3.32, 1.69, 0.1, 7.12, 0.35, 0.32, 2], tuna: [-0.02, -17.39, 17.57, 9.59, -0.11, 9.22, 0.49, 0.59, 2.59], mahi: [0.82, -8.42, 11.22, 1.67, -0.05, 7.66, 0.33, 0.36, 2.61], eagleray: [0.29, -12.48, 10.43, 2.01, 0, 3.11, 0.22, 0.7, 2.7], turtle: [0.8, -1.6, 4.03, 1.73, -0.05, 3.09, 0.29, 0.99, 2.05],
};
const TAU = Math.PI * 2, N = 256;
export class Lane {
  constructor(p) {
    const [cx, cz, a, b, rot, y, ay, ph, n] = p, M = 1536, X = new Float64Array(M + 1), Y = new Float64Array(M + 1), Z = new Float64Array(M + 1), D = new Float64Array(M + 1), c = Math.cos(rot), s = Math.sin(rot), e = 2 / n;
    for (let i = 0; i <= M; i++) { const t = (i / M) * TAU, ct = Math.cos(t), st = Math.sin(t), u = Math.sign(ct) * Math.pow(Math.abs(ct), e) * a, w = Math.sign(st) * Math.pow(Math.abs(st), e) * b; X[i] = cx + u * c + w * s; Z[i] = cz - u * s + w * c; Y[i] = y + ay * Math.sin(t + ph); if (i) D[i] = D[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1], Z[i] - Z[i - 1]); }
    this.cx = cx; this.cz = cz; this.len = D[M]; this.P = new Float32Array((N + 1) * 3); this.T = new Float32Array((N + 1) * 3); this.K = new Float32Array(N + 1); let j = 0; const Q = [];
    for (let i = 0; i <= N; i++) { const d = (i / N) * this.len; while (j < M - 1 && D[j + 1] < d) j++; const f = (d - D[j]) / Math.max(1e-9, D[j + 1] - D[j]); Q.push([X[j] + (X[j + 1] - X[j]) * f, Y[j] + (Y[j + 1] - Y[j]) * f, Z[j] + (Z[j + 1] - Z[j]) * f]); }
    /* 略微磨圆，再求切线和曲率 */
    const w = (i) => ((i % N) + N) % N; let R = Q; for (let k = 0; k < 10; k++) R = R.map((_, i) => [0, 1, 2].map((m) => R[w(i)][m] * 0.5 + (R[w(i - 1)][m] + R[w(i + 1)][m]) * 0.25)); const h = this.len / N;
    for (let i = 0; i <= N; i++) { const A = R[w(i - 1)], B = R[w(i)], C = R[w(i + 1)], tx = C[0] - A[0], ty = C[1] - A[1], tz = C[2] - A[2], l = Math.hypot(tx, ty, tz) || 1; this.P.set(B, i * 3); this.T[i * 3] = tx / l; this.T[i * 3 + 1] = ty / l; this.T[i * 3 + 2] = tz / l; this.K[i] = (tx * (C[2] - 2 * B[2] + A[2]) - tz * (C[0] - 2 * B[0] + A[0])) / (Math.pow(Math.max(1e-6, Math.hypot(tx, tz) / 2), 2) * l); } void h;
  }
  /** s 处的位置、切线、曲率；d = -1 倒着走 */
  at(s, d, o) { let q = (s / this.len) % 1; if (q < 0) q += 1; q *= N; const i = Math.floor(q), f = q - i, a = i * 3, P = this.P, T = this.T; o.x = P[a] + (P[a + 3] - P[a]) * f; o.y = P[a + 1] + (P[a + 4] - P[a + 1]) * f; o.z = P[a + 2] + (P[a + 5] - P[a + 2]) * f; const tx = (T[a] + (T[a + 3] - T[a]) * f) * d, ty = (T[a + 1] + (T[a + 4] - T[a + 1]) * f) * d, tz = (T[a + 2] + (T[a + 5] - T[a + 2]) * f) * d, l = Math.hypot(tx, tz) || 1; o.tx = tx / l; o.tz = tz / l; o.ty = ty / l; o.k = (this.K[i] + (this.K[i + 1] - this.K[i]) * f) * d; return o; }
  /** 离 (x, z) 最近的一点（按平面算） */
  near(x, z) { let b = 0, bd = 1e9; for (let i = 0; i < N; i++) { const d = (this.P[i * 3] - x) ** 2 + (this.P[i * 3 + 2] - z) ** 2; if (d < bd) { bd = d; b = i; } } return (b / N) * this.len; }
}
/** 两条走廊之间还空着多少（负数就是会碰到）；障碍用球表示 [x, y, z, r]；ground(x, z) 是沙面高度 */
export function checkLanes(T, { balls = [], ground = null, glass = 2.6, step = 2 } = {}) {
  const ids = Object.keys(T), L = ids.map((i) => new Lane(T[i])), out = []; const gap = (dh, dv, rh, rv) => { const q = Math.hypot(dh / rh, dv / rv); return (q - 1) * Math.min(rh, rv); };
  for (let i = 0; i < ids.length; i++) { const A = BODY[ids[i]], a = L[i], ca = (A[1] - A[2]) / 2, va = (A[1] + A[2]) / 2;
    for (let j = i + 1; j < ids.length; j++) { const B = BODY[ids[j]], b = L[j], cb = (B[1] - B[2]) / 2, vb = (B[1] + B[2]) / 2; let m = 1e9; for (let p = 0; p < N; p += step) for (let q = 0; q < N; q += step) { const g = gap(Math.hypot(a.P[p * 3] - b.P[q * 3], a.P[p * 3 + 2] - b.P[q * 3 + 2]), a.P[p * 3 + 1] + ca - b.P[q * 3 + 1] - cb, A[0] + B[0], va + vb); if (g < m) m = g; } out.push([ids[i], ids[j], m]); }
    let mb = 1e9, mg = 1e9, mz = 1e9; for (let p = 0; p < N; p += step) { const x = a.P[p * 3], y = a.P[p * 3 + 1] + ca, z = a.P[p * 3 + 2]; for (const [bx, by, bz, r] of balls) mb = Math.min(mb, gap(Math.hypot(x - bx, z - bz), y - by, A[0] + r, va + r)); if (ground) for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) mg = Math.min(mg, y - va - ground(x + dx * A[0], z + dz * A[0])); mz = Math.min(mz, glass - z - A[0]); }
    out.push([ids[i], "礁石", mb], [ids[i], "沙地", mg], [ids[i], "玻璃", mz]); }
  return out;
}
