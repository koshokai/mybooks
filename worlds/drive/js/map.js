/*
 * 练习镇的路网。单位：米。x 向东，z 向南；朝向 h：0 = 正北，顺时针为正（东 = π/2）。左侧通行。
 *   A  中央通り   片側 2 车线，南北，50km/h
 *   R  環状通り   片側 1 车线，绕一圈（四个弯道），40km/h；西侧和 B 有铁道口
 *   B  さくら通り 片側 1 车线，东西，40km/h
 *   E、F 生活道路 没有中央线，30km/h（2026 年 9 月起的法定速度），出口「止まれ」
 *   K  教习场出入口（要横穿人行道）
 */
export const LW = 3.25, KERB = 0.15, PI = Math.PI;
export const CAR = { L: 4.2, W: 1.69, base: 2.55, rear: 0.78, front: 3.42, track: 1.47 }; // 以后轴中心为原点：车头在前 front，车尾在后 rear
const line = (x, z, h, L) => ({ t: "l", x, z, h, L }), arc = (x, z, h, R) => ({ t: "a", x, z, h, R, L: R * PI / 2 });
const mk = (id, name, o, pieces) => { let s = 0; for (const p of pieces) { p.s0 = s; s += p.L; } return { id, name, L: s, pieces, ...o }; };
const N = -300, S = 500, W = -400, Ea = 260, CR = 45;
export const BOX = { N, S, W, E: Ea, CR };
export const roads = {
  A: mk("A", { ja: "中央通り", zh: "中央大道", en: "Chuo Ave." }, { lanes: 2, half: LW * 2 + 0.6, limit: 50, center: "solid", walk: 3.5 }, [line(0, S, 0, S - N)]),
  R: mk("R", { ja: "環状通り", zh: "环状路", en: "Ring Rd." }, { lanes: 1, half: LW + 0.9, limit: 40, center: "ring", walk: 2.6, loop: true }, [
    line(W + CR, N, PI / 2, Ea - W - CR * 2), arc(Ea - CR, N, PI / 2, CR), line(Ea, N + CR, PI, S - N - CR * 2), arc(Ea, S - CR, PI, CR),
    line(Ea - CR, S, PI * 1.5, Ea - W - CR * 2), arc(W + CR, S, PI * 1.5, CR), line(W, S - CR, 0, S - N - CR * 2), arc(W, N + CR, 0, CR)]),
  B: mk("B", { ja: "さくら通り", zh: "樱花路", en: "Sakura St." }, { lanes: 1, half: LW + 0.9, limit: 40, center: "yellow", walk: 2.6 }, [line(W, 0, PI / 2, Ea - W)]),
  E: mk("E", { ja: "生活道路", zh: "生活道路", en: "Back street" }, { lanes: 0, half: 2.9, limit: 30, center: "none", walk: 0 }, [line(-200, 0, 0, -N)]),
  F: mk("F", { ja: "生活道路", zh: "生活道路", en: "Back street" }, { lanes: 0, half: 2.9, limit: 30, center: "none", walk: 0 }, [line(-200, -150, PI / 2, 200)]),
  K: mk("K", { ja: "教習所 出入口", zh: "教习场出入口", en: "School gate" }, { lanes: 0, half: 4, limit: 10, center: "none", walk: 0, inner: true }, [line(0, 250, PI / 2, 40)]),
};
/** 路上一点：s 沿路，o 横向（面向 s 增大的方向，右为正） */
export function at(r, s, o = 0) {
  if (typeof r === "string") r = roads[r]; if (r.loop) s = ((s % r.L) + r.L) % r.L;
  let p = r.pieces[0]; for (const q of r.pieces) if (s >= q.s0 - 1e-6) p = q; const u = s - p.s0; let x, z, h = p.h, k = 0;
  if (p.t === "l") { x = p.x + Math.sin(h) * u; z = p.z - Math.cos(h) * u; } else { const a = u / p.R, cx = p.x + Math.cos(h) * p.R, cz = p.z + Math.sin(h) * p.R; h += a; x = cx - Math.cos(h) * p.R; z = cz - Math.sin(h) * p.R; k = 1 / p.R; }
  return { x: x + Math.cos(h) * o, z: z + Math.sin(h) * o, h, k };
}
/** 点落在哪条路：返回 { r, s, o, d } 里离得最近的 */
export function locate(x, z, only) {
  let best = null;
  for (const id in roads) { const r = roads[id]; if (only && only !== id) continue;
    for (const p of r.pieces) { let u, o; if (p.t === "l") { const dx = x - p.x, dz = z - p.z, sh = Math.sin(p.h), ch = Math.cos(p.h); u = dx * sh - dz * ch; o = dx * ch + dz * sh; if (u < -9 || u > p.L + 9) continue; }
      else { const cx = p.x + Math.cos(p.h) * p.R, cz = p.z + Math.sin(p.h) * p.R, dx = x - cx, dz = z - cz, rr = Math.hypot(dx, dz); let a = Math.atan2(-dz, -dx) - p.h; a = ((a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; if (a < -0.02 || a > PI / 2 + 0.02) continue; u = a * p.R; o = p.R - rr; }
      const d = Math.max(0, Math.abs(o) - r.half) + Math.max(0, -u, u - p.L); if (!best || d < best.d - 1e-6 || (d === best.d && Math.abs(o) / r.half < Math.abs(best.o) / best.r.half)) best = { r, s: p.s0 + u, o, d, p }; } }
  return best;
}
export const sOf = (id, x, z) => locate(x, z, id).s;
/** 车道中心的横向位置。dir：+1 顺着 s，-1 反着；lane：0 = 最左 */
export function laneO(r, dir, lane = 0) { if (typeof r === "string") r = roads[r]; const m = r.lanes ? (r.lanes - lane - 0.5) * LW : r.id === "K" ? 1.9 : 0.95; return -dir * m; }

/* ---------- 路口 ---------- arms：从路口中心往外的一条腿。side：+1 往 s 增大的方向出去；ctl：sig 信号 / stop 止まれ / pri 优先 / gate 出入口 */
const J = (id, x, z, arms, o = {}) => ({ id, x, z, arms: arms.map(([r, side, ctl]) => ({ r, side, ctl, s: 0 })), ...o });
export const junctions = [
  J("J1", 0, 0, [["A", 1, "sig"], ["A", -1, "sig"], ["B", 1, "sig"], ["B", -1, "sig"]], { sig: true, name: { ja: "中央一丁目", zh: "中央一丁目", en: "Chuo 1" }, off: 0, rc: 8 }),
  J("J2", 0, N, [["A", -1, "sig"], ["R", 1, "sig"], ["R", -1, "sig"]], { sig: true, name: { ja: "北町", zh: "北町", en: "Kitamachi" }, off: 9, rc: 8 }),
  J("J3", 0, S, [["A", 1, "sig"], ["R", 1, "sig"], ["R", -1, "sig"]], { sig: true, name: { ja: "南町", zh: "南町", en: "Minamimachi" }, off: 17, rc: 8 }),
  J("J4", W, 0, [["B", 1, "stop"], ["R", 1, "pri"], ["R", -1, "pri"]], { rc: 6 }),
  J("J5", Ea, 0, [["B", -1, "stop"], ["R", 1, "pri"], ["R", -1, "pri"]], { rc: 6 }),
  J("J6", -200, 0, [["E", 1, "stop"], ["B", 1, "pri"], ["B", -1, "pri"]], { rc: 4 }),
  J("J7", -200, N, [["E", -1, "stop"], ["R", 1, "pri"], ["R", -1, "pri"]], { rc: 4 }),
  J("J8", -200, -150, [["F", 1, "stop"], ["E", 1, "pri"], ["E", -1, "pri"]], { rc: 3, blind: true }),
  J("J9", 0, -150, [["F", -1, "stop"], ["A", 1, "pri"], ["A", -1, "pri"]], { rc: 4, leftOnly: true }),
  J("J10", 0, 250, [["K", 1, "gate"], ["A", 1, "pri"], ["A", -1, "pri"]], { rc: 2, gate: true }),
];
export const jById = Object.fromEntries(junctions.map((j) => [j.id, j]));
const G2 = { N: 0 };
for (const j of junctions) for (const a of j.arms) {
  const r = roads[a.r]; a.s = sOf(a.r, j.x, j.z);
  const cross = Math.max(...j.arms.filter((b) => b.r !== a.r).map((b) => roads[b.r].half)); // 横着的那条路有多宽
  a.edge = cross + (j.gate ? 0 : j.rc); // 从中心到路口边（隅切り 结束的地方）
  a.xw = j.sig ? [cross + 3.2, cross + 7.2] : a.ctl === "stop" && a.r !== "F" ? [cross + 1.6, cross + 4.6] : null; // 横断步道
  a.stop = j.sig ? cross + 9.2 : a.ctl === "stop" ? (a.xw ? cross + 6.2 : cross + 1.2) : a.ctl === "gate" ? cross + 4.2 : 0; // 停止线（靠路口的那一边）离中心多远
  a.clear = Math.max(a.edge, a.stop ? a.stop + 0.45 : 0);
}
/* 信号灯：一圈 52 秒。g1 = A 方向，g2 = 横向 */
export const CYC = 52;
export function sigOf(j, group, t) { const u = (((t + j.off) % CYC) + CYC) % CYC, v = group === 1 ? u : (u + CYC - 27) % CYC, G = group === 1 ? 22 : 20; return v < G ? "g" : v < G + 3 ? "y" : "r"; }
export const sigLeft = (j, group, t) => { const u = (((t + j.off) % CYC) + CYC) % CYC, v = group === 1 ? u : (u + CYC - 27) % CYC, G = group === 1 ? 22 : 20; return v < G ? G - v : v < G + 3 ? G + 3 - v : CYC - v; };
export const armSig = (j, a, t) => (j.sig ? sigOf(j, a.r === "A" ? 1 : 2, t) : null);
/* ---------- 铁道口、路段中间的横断步道 ---------- */
export const RAIL = -300, RW = 3.2; // 轨道中心 x、踏切半宽
export const rails = [{ r: "R", s: sOf("R", RAIL, N) }, { r: "B", s: sOf("B", RAIL, 0) }, { r: "R", s: sOf("R", RAIL, S) }].map((q, i) => ({ id: "X" + i, ...q, stop: RW + 1.8 }));
export const zebras = [{ r: "R", s: sOf("R", Ea, 250) }, { r: "B", s: sOf("B", 130, 0) }, { r: "R", s: sOf("R", -200, S) }, { r: "R", s: sOf("R", W, 250) }].map((q, i) => ({ id: "Z" + i, ...q, half: 2, stop: 4 }));

/* ---------- 地形高低：路面 0，街区 0.15，教习场的坡 ---------- */
export const LOT = { x0: 34, x1: 236, z0: 60, z1: 320 }; // 教习场
export const HILL = { x0: 196.5, x1: 203.5, z: 190, up: 16, top: 8, h: 1.45 }; // 坡道：沿南北，长 up 上坡 + 顶 + 下坡
const sm = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
export function height(x, z) {
  if (x > 7.1 && x < 260 - 4.15 && z > 4.15 && z < 495.8) { // 东南街区
    if (x < 14 && Math.abs(z - 250) < 5.2) return KERB * sm((x - 7.1) / 1.6);
    let y = KERB; if (x > HILL.x0 && x < HILL.x1) { const d = Math.abs(z - HILL.z); y += HILL.h * sm((HILL.up + HILL.top / 2 - d) / HILL.up); } return y; }
  return 0;
}

/* ---------- 路线：一段一段的腿 → 一条后轴要走的线 ----------
 * leg = { r, d, l, a, b }：在路 r 上，方向 d（±1），第 l 车道，从 s=a 到 s=b。相邻两段同一条路 = 换车道；不同的路 = 转弯。
 * 也可以是 { pts:[[x,z],…], rev } 直接给点（教习场里用）。 */
export function buildRoute(legs) {
  const P = [], ev = []; let s = 0; const push = (x, z, rev, sh = 0, jump, slow) => { const q = P[P.length - 1]; if (q) { const d = Math.hypot(x - q.x, z - q.z); if (d < 0.02) return; s += jump ? 0.05 : d; } P.push({ x, z, s, rev: !!rev, sh, slow }); };
  const same = (r, a, b) => { let d = Math.abs(a - b); if (roads[r].loop) { d %= roads[r].L; d = Math.min(d, roads[r].L - d); } return d < 1; };
  const jOf = (l1, l2) => junctions.find((j) => j.arms.some((a) => a.r === l1.r) && j.arms.some((a) => a.r === l2.r) && same(l1.r, j.arms.find((a) => a.r === l1.r).s, l1.b) && same(l2.r, j.arms.find((a) => a.r === l2.r).s, l2.a));
  const turnOf = (l1, l2) => { const h1 = at(l1.r, l1.b).h + (l1.d < 0 ? PI : 0), h2 = at(l2.r, l2.a).h + (l2.d < 0 ? PI : 0); return Math.sin(h2 - h1) > 0 ? 1 : -1; }; // +1 右
  legs.forEach((g, i) => {
    if (g.pts) { let p0 = s; g.pts.forEach(([x, z], i2) => { push(x, z, g.rev, 0, false, g.slow); if (!i2) p0 = s; }); if (g.ev) for (const e of g.ev) ev.push({ ...e, s: p0 + (e.at || 0) }); return; }
    const r = roads[g.r], prev = legs[i - 1], next = legs[i + 1]; let o = laneO(r, g.d, g.l || 0) + (g.o || 0) * -g.d, a = g.a, b = g.b;
    const tin = prev && prev.r && prev.r !== g.r ? turnOf(prev, g) : 0, tout = next && next.r && next.r !== g.r ? turnOf(g, next) : 0, chg = next && next.r === g.r;
    // 转弯前靠边：左转贴左（离边 0.75m），右转贴中央（离中线 0.3m）
    const shift = tout < 0 ? -(r.lanes ? r.half - Math.abs(o) - 0.75 - CAR.W / 2 : 0.45) : tout > 0 ? (r.lanes ? LW / 2 - CAR.W / 2 - 0.3 : 0.1) : 0; // 面向行驶方向，左负右正
    const L = Math.abs(b - a), J1 = tout ? jOf(g, next) : null, J0 = tin ? jOf(prev, g) : null, seg = []; const n = Math.max(2, Math.ceil(L));
    for (let k = 0; k <= n; k++) { const u = (L * k) / n, ss = a + g.d * u; let oo = o * g.d, sh = 0; if (tout && r.id !== "K") sh = shift * sm((u - (L - 62)) / 24); oo += sh; if (g.pull) oo -= g.pull.d * sm((u - (L - g.pull.L)) / (g.pull.L * 0.6)); if (g.out) oo -= g.out.d * (1 - sm(u / g.out.L)); const q = at(r, ss, oo * g.d); seg.push({ x: q.x, z: q.z, u, sh }); }
    // 两头给转弯弧留出位置
    if (tin) { const T = cut(prev, g, J0, tin); while (seg.length && seg[0].u < T.b) seg.shift(); }
    if (tout) { const T = cut(g, next, J1, tout); while (seg.length && seg[seg.length - 1].u > L - T.a) seg.pop(); }
    const last = P[P.length - 1];
    if (last && seg.length && tin) { // 接上：三次曲线，两端方向对齐
      const h1 = headingEnd(P), h2 = at(r, a + g.d * seg[0].u).h + (g.d < 0 ? PI : 0), q = seg[0], D = Math.hypot(q.x - last.x, q.z - last.z), kk = tin ? 0.391 * D * 1.0 : D * 0.42; const s0 = s;
      const c1 = [last.x + Math.sin(h1) * kk, last.z - Math.cos(h1) * kk], c2 = [q.x - Math.sin(h2) * kk, q.z + Math.cos(h2) * kk], m = Math.ceil(D / 0.8);
      for (let k = 1; k < m; k++) { const t = k / m, w = 1 - t; push(w * w * w * last.x + 3 * w * w * t * c1[0] + 3 * w * t * t * c2[0] + t * t * t * q.x, w * w * w * last.z + 3 * w * w * t * c1[1] + 3 * w * t * t * c2[1] + t * t * t * q.z); }
      ev.push({ k: "turn", side: tin, j: J0, s: s0, len: s - s0, from: prev, to: g, sh: P[P.length - m] ? prev.sh1 || 0 : 0, d: prev.d });
    }
    g.sh1 = r.id === "K" ? 0 : shift; const jump = prev && prev.r === g.r; if (jump) { const dl = (laneO(r, g.d, g.l || 0) - laneO(r, prev.d, prev.l || 0)) * g.d; ev.push({ k: "chg", side: Math.sign(dl), dl, s: s - (prev.win || Math.min(110, Math.abs(prev.b - prev.a) - 20)), end: s, r: g.r }); }
    const base = s, u0 = seg.length ? seg[0].u : 0; seg.forEach((q, i2) => push(q.x, q.z, false, q.sh, jump && !i2)); const where = (u) => base + (u - u0); g.where = where; g.u0 = u0;
    // 这一段路上会遇到的东西：信号、止まれ、踏切、横断步道、限速
    const rel = (ss) => (r.loop ? ((((ss - a) * g.d) % r.L) + r.L) % r.L : (ss - a) * g.d);
    for (const j of junctions) for (const m of j.arms) if (m.r === g.r && m.ctl !== "pri" && m.side === -g.d) { const u = rel(m.s) - m.stop; if (u > u0 - 3 && u < L + 1) ev.push({ k: m.ctl === "sig" ? "sig" : m.ctl, j, arm: m, s: where(u), turn: Math.abs(rel(m.s) - L) < 1 ? tout : 0 }); }
    for (const j of junctions) for (const m of j.arms) if (m.r === g.r && m.ctl === "pri" && m.side === -g.d) { const u = rel(m.s); if (u > u0 && u < L - 1) ev.push({ k: "pass", j, s: where(u) }); }
    for (const x of rails) if (x.r === g.r) { const u = rel(x.s) - x.stop; if (u > u0 && u < L) ev.push({ k: "rail", x, s: where(u) }); }
    for (const x of zebras) if (x.r === g.r) { const u = rel(x.s) - x.stop; if (u > u0 && u < L) ev.push({ k: "zebra", x, s: where(u) }); }
    if (r.loop) for (const p of r.pieces) if (p.t === "a") { const u = rel(g.d > 0 ? p.s0 : p.s0 + p.L); if (u > u0 && u < L) ev.push({ k: "curve", side: g.d, s: where(u), len: p.L }); }
    if (i === 0 || (prev && prev.r !== g.r)) ev.push({ k: "road", r: g.r, s: base });
  });
  function cut(l1, l2, j, side) { const r1 = roads[l1.r], r2 = roads[l2.r], o1 = Math.abs(laneO(r1, l1.d, l1.l || 0)), o2 = Math.abs(laneO(r2, l2.d, l2.l || 0));
    if (side < 0) { const e = (j.gate ? 4.5 : j.rc + 2.2); return { a: r2.half + e - (r2.half - o2) * 0.2, b: r1.half + e - 0.4 }; } // 左转：小回り
    return { a: Math.max(2.2, o2 + 4.6), b: Math.max(4, o1 + 5.2) }; } // 右转：从中心的内侧
  ev.sort((a, b) => a.s - b.s); smooth(P); const cusp = [0]; for (let i = 1; i < P.length; i++) if (P[i].rev !== P[i - 1].rev && i > 1) cusp.push(P[i - 1].s); cusp.push(s); return { P, ev, L: s, cusp };
}
const headingEnd = (P) => { const a = P[P.length - 1], b = P[Math.max(0, P.length - 3)]; return Math.atan2(a.x - b.x, -(a.z - b.z)); };
function smooth(P) { P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let q = a, w = b; if (a.rev !== p.rev) q = p; if (b.rev !== p.rev && i < P.length - 1) w = p; if (q === w) { q = a; w = b; } if (q !== p && p.s - q.s < 0.06) q = p; if (w !== p && w.s - p.s < 0.06) w = p; p.h = Math.atan2(w.x - q.x, -(w.z - q.z)) + (p.rev ? PI : 0); }); }
/** 路线上离 s0 附近最近的点 */
export function project(R, x, z, s0, back = 6, fwd = 14, lo = -1, hi = 1e9) { let best = null; const P = R.P; let i = Math.min(R._i || 0, P.length - 1); while (i > 0 && P[i].s > s0 - back) i--; while (i < P.length - 2 && P[i + 1].s < s0 - back) i++; R._i = i;
  for (; i < P.length - 1 && P[i].s < s0 + fwd; i++) { const a = P[i], b = P[i + 1]; if (b.s - a.s < 0.06 || a.s < lo - 0.01 || b.s > hi + 0.01) continue; const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1e-9, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / L2)), px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz); if (!best || d < best.d) { const h = Math.atan2(dx, -dz); best = { d, s: a.s + (b.s - a.s) * t, o: (x - px) * Math.cos(h) + (z - pz) * Math.sin(h), h: h + (b.rev ? PI : 0), rev: b.rev, slow: b.slow, i, sh: a.sh + (b.sh - a.sh) * t }; } }
  return best || { d: 0, s: s0, o: 0, h: 0 }; }
export function along(R, s) { const P = R.P; if (s <= 0) return { ...P[0] }; let lo = 0, hi = P.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].s <= s) lo = m; else hi = m; } const a = P[lo], b = P[hi], t = Math.min(1, (s - a.s) / (b.s - a.s || 1)); let dh = b.h - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, h: a.h + dh * t, rev: b.rev, s, sh: a.sh + (b.sh - a.sh) * t }; }
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
