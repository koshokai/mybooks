/*
 * 关卡玩法工具：在 missions.js 的 makeKit 之上，加竞速、护送、打捞、拆除、据守、死守、占领、点灯、首领登场。
 * 每个玩法都会设置 G.way（当前该去哪）和目标栏，失败只有两种：机体倒下，或者任务条件失败（G.failAsset）。
 */
import * as THREE from "three";
import { t as tr } from "./i18n.js";
import * as gear from "./gear.js";
import { NAMES } from "./outpost.js";
import { ST } from "./town.js";
const V = THREE.Vector3, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), hyp = Math.hypot;
/** 竞速路线放大多少：地图变大以后，路标铺到外圈去 */
const WIDE = 1.3;

/** 深渊难度每天轮换两条词缀 */
export const MODS = [
  { id: "iron", name: "铁壁", desc: "敌人的装甲厚三成半" }, { id: "horde", name: "狂潮", desc: "敌人数量多四分之一" }, { id: "guns", name: "重炮", desc: "炮火猛一倍" }, { id: "elite", name: "精锐", desc: "每四个敌人里有一个精英" },
  { id: "glass", name: "过载", desc: "你打得更疼，挨打也更疼" }, { id: "drought", name: "枯潮", desc: "击破敌人只回少量装甲" }, { id: "calamity", name: "天灾", desc: "环境灾害更频繁" }, { id: "ace", name: "王牌", desc: "战斗中途会有一台蚀影来找你" },
];
export const modsOf = (idx) => { const d = Math.floor(Date.now() / 864e5), n = MODS.length, a = (idx * 5 + d * 3) % n, b = (a + 1 + ((idx + d) % (n - 1))) % n; return [MODS[a], MODS[b]]; };

export function extend(K, hud) {
  const G = K.G, pl = G.pl, P = G.props, H = G.haz, dist = (x, z) => hyp(pl.p.x - x, pl.p.z - z), dt = () => G.dt || 0.03;
  let last = ""; const sub = (s) => { if (s === last) return; last = s; const e = document.querySelector("#goal span"); if (e) e.textContent = s; };
  const fail = function* (why) { G.failAsset({ name: "", why }); while (true) yield 0; };
  const g0 = K.goal; K.goal = (a, b) => { last = ""; g0(a, b); };
  /** (x, z) 附近能放下半径 r 的空地 */
  K.spot = (x, z, r = 12) => { const q = new V(), p = new V(), keep = G.world.dyn; for (let i = 0; i < 60; i++) { const a = i * 2.4, d = Math.sqrt(i) * 11; q.set(x + Math.cos(a) * d, 0, z + Math.sin(a) * d); if (hyp(q.x, q.z) > G.R - 24) continue; p.copy(q); if (!G.world.push(p, r, 2)) return q; } G.world.push(q, r, 2); return q; };
  /** 以出发点为中心撒 n 个点，彼此隔开 */
  K.scatter = (n, d0, d1, r = 12, c = [0, 0]) => { const L = [], a0 = R() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 6.283 + rr(-0.25, 0.25), d = rr(d0, d1); L.push(K.spot(c[0] + Math.sin(a) * d, c[1] + Math.cos(a) * d, r)); } return L; };
  K.hazard = (k, r = 1) => { H.set(k, r); }; K.calm = () => H.off(); K.wells = (L) => H.wells(L);
  K.vents = (n = 4, d0 = 60, d1 = 200, c) => { const L = K.scatter(n, d0, d1, 14, c); for (const q of L) P.put("vent", q.x, q.z); H.heatAt(L); return L; };
  K.sub = sub; K.dist = dist;

  /** 从 a 到 b 绕开岩石的路线 */
  K.route = (a, b, r = 12) => {
    const C = 13, RR = Math.min(G.R, Math.max(470, hyp(a[0], a[1]) + 90, hyp(b[0], b[1]) + 90)), N = Math.ceil((RR * 2) / C) + 2, O = (N * C) / 2, id = (i, j) => i * N + j, ci = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + O) / C))), pt = (i, j) => [i * C - O + C / 2, j * C - O + C / 2], keep = G.world.dyn, free = new Int8Array(N * N), q = new V(); G.world.dyn = [];
    const ok = (i, j) => { const k = id(i, j); if (free[k]) return free[k] > 0; const [x, z] = pt(i, j); q.set(x, 0, z); const f = hyp(x, z) < RR - 12 && !G.world.push(q, r, 2); free[k] = f ? 1 : -1; return f; };
    const si = ci(a[0]), sj = ci(a[1]), ti = ci(b[0]), tj = ci(b[1]), g = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), open = [[0, si, sj]]; g[id(si, sj)] = 0; let found = false, guard = 0;
    while (open.length && guard++ < 9000) { let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i; const [, i, j] = open.splice(m, 1)[0]; if (i === ti && j === tj) { found = true; break; } for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) { if (!x && !y) continue; const u = i + x, v = j + y; if (u < 0 || v < 0 || u >= N || v >= N || (!ok(u, v) && !(u === ti && v === tj))) continue; const c = g[id(i, j)] + (x && y ? 1.414 : 1); if (c < g[id(u, v)] - 1e-4) { g[id(u, v)] = c; from[id(u, v)] = id(i, j); open.push([c + hyp(u - ti, v - tj), u, v]); } } }
    let L = [[b[0], b[1]]]; if (found) { let k = id(ti, tj); while (from[k] >= 0) { k = from[k]; L.push(pt(Math.floor(k / N), k % N)); } L.push([a[0], a[1]]); L.reverse(); } else L = [[a[0], a[1]], [b[0], b[1]]];
    const see = (p, s) => { const d = hyp(s[0] - p[0], s[1] - p[1]), n = Math.ceil(d / 6); for (let i = 1; i < n; i++) { q.set(p[0] + ((s[0] - p[0]) * i) / n, 0, p[1] + ((s[1] - p[1]) * i) / n); if (G.world.push(q, r - 2.5, 2)) return false; } return true; };
    const O2 = [L[0]]; let i = 0; while (i < L.length - 1) { let j = L.length - 1; while (j > i + 1 && !see(L[i], L[j])) j--; O2.push(L[j]); i = j; } G.world.dyn = keep; return O2;
  };

  /** 换个地方打：往一处还没去过的废弃设施推进，到了返回它的位置。d0–d1 = 离现在多远 */
  K.pickYard = (o = {}) => {
    const L = (G.outs || []).filter((q) => !q.used), [d0, d1] = o.d || [190, 430], mid = (d0 + d1) / 2, sc = (q) => { const d = dist(q.x, q.z); return Math.abs(d - mid) + (d < d0 || d > d1 ? 500 : 0) - hyp(q.x, q.z) * 0.12; }; L.sort((a, b) => sc(a) - sc(b)); const q = L[0], at = q || { x: pl.p.x * 0.5, z: pl.p.z * 0.5, r: 30, kind: "" }; if (q) q.used = 1;
    const dx = pl.p.x - at.x, dz = pl.p.z - at.z, l = Math.max(1, hyp(dx, dz)), s = K.spot(at.x + (dx / l) * (at.r * 0.7 + 24), at.z + (dz / l) * (at.r * 0.7 + 24), 14); return { x: s.x, z: s.z, cx: at.x, cz: at.z, r: at.r, kind: at.kind }; };
  K.yard = function* (label, note, o = {}) { const y = o.at || K.pickYard(o); K.goal(label, note); G.way = { x: y.x, z: y.z, y: 40, r: o.r || 44, label: NAMES[y.kind] || "目的地" }; while (dist(y.x, y.z) > (o.r || 44)) yield 0; G.way = null; G.sfx("ui", null, 0.6); return y; };
  /** 端窝点：设施旁边趴着一伙杂兵（mix = [[类型, 数量], ...]），走近了它们醒过来。o.on = 到了以后要说要做的；o.next = 打掉一半以后再来一批 */
  K.camp = function* (label, note, mix, o = {}) {
    const y = K.pickYard(o); let k = 0; for (const [t, n] of mix) { K.mob(t, n, { at: [y.cx, y.cz], r: y.r + 11 + 5 * k++, sleep: 1, elite: o.elite }); }
    yield 0.2; yield* K.yard(label, note, { at: y, r: o.near || 60 }); K.rouse(); G.sfx("alarm", null, 0.35); K.goal(o.fight || "清掉这一处", o.tip || "它们醒了"); if (o.on) yield* o.on(y);
    if (o.next) { const n = G.heavy().length; while (G.heavy().length > n / 2) yield 0; o.next(y); yield 1.5; } yield* K.clear(0, o.max || 150);
  };

  /** 推进镇子：从近的那一头进，一个街口一个街口打过去。前面拉着封锁光幕，把这一段的敌人清掉才会落下（跳得过去，但是清完才算数）。
   *  blocks = [[[类型, 数量], ...], ...] 三段：街口、广场、出口；杂兵趴在街边等你走近，蚀刃 / 蚀盾 / 蚀铳从楼顶跳下来。o.on(i) = 打到第几段时说的话 */
  K.street = function* (label, note, blocks, o = {}) {
    const F = G.town; if (!F) return yield* K.camp(label, note, blocks.flat(), o); const s = F.from(pl.p.x, pl.p.z)[0] < 0 ? 1 : -1, at = (X, Z) => { const [x, z] = F.to(X * s, Z); return { x, z }; }, C = [-96, 0, 98], B = [-54, 54, ST.L - 8], yaw = Math.atan2(F.ux * s, F.uz * s), n = Math.min(3, blocks.length), D = B.map((X) => G.gates.add(at(X, 0), yaw, ST.w + 1));
    const ok = new V(), put = (t, X, Z, sl) => { const p = at(X, Z); ok.set(p.x, 0, p.z); G.world.push(ok, 7, 2); return G.spawn(t, ok.x, sl ? 0 : 74, ok.z, Math.atan2(pl.p.x - ok.x, pl.p.z - ok.z), { sleep: sl ? 1 : 0, elite: G.mods.has("elite") && R() < 0.2 }); }, GR = ["yi", "ding", "chui"];
    const lay = (i) => { let k = 0; for (const [t, m] of blocks[i]) if (GR.includes(t)) for (let j = K.lean(t, m); j-- > 0; k++) put(t, C[i] + (i === 1 ? [26, -4, 30, 8][k % 4] : -18 + ((k * 17) % 52)), (k % 2 ? 1 : -1) * (i === 1 ? 25 : 11), 1); };
    lay(0); K.goal(label, note); const g = at(-ST.L - 4, 0); G.way = { x: g.x, z: g.z, y: 40, r: 40, label: F.name }; while (dist(g.x, g.z) > 42 && dist(at(C[0], 0).x, at(C[0], 0).z) > 60) yield 0; G.sfx("ui", null, 0.6); G.toast && hud.toast(`${tr(F.name)}　${tr("沿着街往里推，光幕落下才能过")}`, 3.4);
    for (let i = 0; i < n; i++) {
      const c = at(C[i] + (i === 1 ? -30 : 0), 0); if (i) lay(i); K.goal(o.fight || "往里推", `${tr("街口")} ${i + 1} / ${n}`); G.way = { x: c.x, z: c.z, y: 34, r: 34, label: ["街口", "广场", "出口"][i] }; while (dist(c.x, c.z) > 46 && !G.foes.some((f) => f.on && f.st === "hunt" && dist(f.p.x, f.p.z) < 50)) yield 0; G.way = null; K.rouse(); G.sfx("alarm", null, 0.3); if (o.on) o.on(i);
      let q = 0; for (const [t, m] of blocks[i]) if (!GR.includes(t)) for (let j = Math.max(1, K.lean(t, m)); j-- > 0; q++) { const e = q; G.later(1.4 + e * 1.6, () => G.mode === "play" && put(t, C[i] + (e % 2 ? 20 : -22), e % 2 ? 9 : -9, 0)); K.pend = Math.max(K.pend, G.time + 1.8 + e * 1.6); }
      yield 0.5; yield* K.clear(0, 130); D[i].open(); hud.toast(i < n - 1 ? "光幕落下了，继续往前" : "这条街清干净了", 2); K.heal(i < n - 1 ? 0.14 : 0.2, ""); pl.tide = Math.min(100, pl.tide + 15); yield 0.8;
    }
    G.gates.clear(); G.way = null;
  };

  /** 竞速：限时冲过一串路标，每过一个加时间 */
  K.race = function* (label, pts, o = {}) {
    const L = pts.map(([x, z]) => K.spot(x * WIDE, z * WIDE, 16)), r = o.r || 24, k = (G.easy < 0.8 ? 1.5 : G.easy > 1.2 ? 0.92 : 1.12) * 1.14; let T = (o.T || 34) * k, beep = 0; K.goal(label, "");
    for (let i = 0; i < L.length; i++) { const q = L[i]; G.way = { x: q.x, z: q.z, r, label: `${tr("路标")} ${i + 1} / ${L.length}` }; if (o.at && o.at[i]) o.at[i](q);
      while (dist(q.x, q.z) > r) { T -= dt(); sub(`${tr("剩余")} ${Math.max(0, T).toFixed(0)} ${tr("秒")}　${i} / ${L.length}`); if (T < 10 && (beep -= dt()) < 0) { beep = 1; G.sfx("tick", null, 0.9); } if (T <= 0) { G.way = null; yield* fail(o.why || "没能赶在时限之前"); } yield 0; }
      if (i < L.length - 1) { const a = (o.add || 15) * k; T += a; hud.toast(`+${Math.round(a)} ${tr("秒")}`, 0.9); } G.sfx("relay", null, 0.6); G.fx.ball(new V(q.x, 6, q.z), 4, 40, 0.5, [0.6, 2, 1.8], 0.8, 0.05); pl.tide = Math.min(100, pl.tide + 8); }
    G.way = null; return T;
  };

  /** 护送：运输艇自己沿路线走，你在附近它才肯动 */
  K.escort = function* (name, pts, o = {}) {
    const A = K.spot(pts[0][0], pts[0][1], 13), kind = o.kind || "hauler", as = G.addAsset(A.x, A.z, { name, r: 8, h: 12, hp: o.hp || 5200 }), ship = P.put(kind, A.x, A.z, { p: as.p, yaw: 0 }); G.needAssets = 1; let path = []; { let a = [A.x, A.z]; for (const q of pts.slice(1)) { const s = K.spot(q[0], q[1], 13), R0 = K.route(a, [s.x, s.z], 12); path.push(...R0.slice(1)); a = [s.x, s.z]; } }
    let tot = 0, run = 0, w = 0, idle = 0, said = 0; { let a = [A.x, A.z]; for (const q of path) { tot += hyp(q[0] - a[0], q[1] - a[1]); a = q; } } const sp0 = o.sp || 17, EV = o.at || []; let ev = 0; K.goal(o.label || "护送", "靠近它，它才会往前走；有敌人挡着它会停"); G.way = { x: as.p.x, z: as.p.z, label: name };
    while (path.length) {
      const d = dist(as.p.x, as.p.z), near = d < 135, block = G.foes.some((f) => f.on && !f.dead && !f.light && f.goal === as && hyp(f.p.x - as.p.x, f.p.z - as.p.z) < 62), t = path[0], dx = t[0] - as.p.x, dz = t[1] - as.p.z, l = hyp(dx, dz), hurt = as.al > 0; let sp = near && !block ? sp0 * (hurt ? 0.8 : 1) : 0; w += (sp - w) * Math.min(1, dt() * 1.6); const s = w * dt();
      if (l < Math.max(3, s)) path.shift(); else { as.p.x += (dx / l) * s; as.p.z += (dz / l) * s; run += s; const want = Math.atan2(dx, dz), da = Math.atan2(Math.sin(want - ship.yaw), Math.cos(want - ship.yaw)); ship.yaw += da * Math.min(1, dt() * 2.2); }
      if (w > 4 && R() < dt() * 16) G.fx.spray(as.p, Math.sin(ship.yaw) * -8, Math.cos(ship.yaw) * -8, 0.5); as.px.v.set(Math.sin(ship.yaw) * w, 0, Math.cos(ship.yaw) * w);
      const u = run / Math.max(1, tot), end = path[path.length - 1]; if (ev < EV.length && u >= EV[ev][0]) EV[ev++][1](as); if (near) idle = 0; else if ((idle += dt()) > 5 && !said) { said = 1; K.say("xi", "它停下来等你了。靠近一点，它才会继续走。"); }
      sub(!near ? tr("它在等你") : block ? tr("前面有敌人，它不敢走") : `${tr("已走完")} ${Math.floor(u * 100)}%`); G.way = d > 70 || !end ? { x: as.p.x, z: as.p.z, y: 26, label: name } : { x: end[0], z: end[1], label: o.to || "目的地" }; yield 0;
    }
    G.way = null; G.assets.splice(G.assets.indexOf(as), 1); K.last = ship; return as;
  };

  /** 打捞：n 件散落的东西，飞过去就能捡 */
  K.salvage = function* (label, kind, L, o = {}) {
    const r = o.r || 15, Q = L.map((q, i) => { const s = Array.isArray(q) ? K.spot(q[0], q[1], 9) : q; return { p: P.put(kind, s.x, s.z), x: s.x, z: s.z, label: o.name || "碎片", st: 0, i }; }), n = Q.length; let got = 0; G.marks = Q; K.goal(label, `${tr("已找到")} 0 / ${n}`);
    const rest = [...Q]; while (rest.length) { rest.sort((a, b) => dist(a.x, a.z) - dist(b.x, b.z)); const q = rest[0]; G.way = { x: q.x, z: q.z, y: 34, label: q.label }; const c = q.p.col, u = 0.7 + Math.sin(G.time * 5) * 0.3; for (const e of rest) G.fx.line(new V(e.x, 2, e.z), new V(e.x, 190, e.z), 2.2, 0.4, c[0] * 0.5 * u, c[1] * 0.5 * u, c[2] * 0.5 * u, 0);
      if (dist(q.x, q.z) < r && pl.p.y < 48) { rest.shift(); got++; q.st = 2; q.p.gone(); G.marks = [...rest]; G.sfx("unlock", null, 0.7); G.fx.ball(new V(q.x, 7, q.z), 2, 26, 0.4, c, 0.9, 0.05); pl.hp = Math.min(pl.max, pl.hp + pl.max * 0.08); pl.tide = Math.min(100, pl.tide + 10); K.goal(label, `${tr("已找到")} ${got} / ${n}`); if (o.on) o.on(got, n, q); } yield 0; }
    G.way = null; G.marks = null;
  };

  /** 拆除 / 猎杀：把名单上的目标全部打掉。waves = 期间陆续来的增援 */
  K.raze = function* (label, F, o = {}) {
    const W = o.waves || [], n0 = F.length; let n = n0, t = 0, w = 0; K.goal(label, `${tr("剩余")} ${n}`); G.marks = F.map((f) => ({ x: f.p.x, z: f.p.z, label: f.opt.name || f.name, st: 0, f }));
    while (true) { const A = F.filter((f) => f.on && !f.dead); if (A.length !== n) { n = A.length; K.goal(label, `${tr("剩余")} ${n}`); if (o.on) o.on(n0 - n, n); } if (!n) break; for (const m of G.marks) { m.x = m.f.p.x; m.z = m.f.p.z; } G.marks = G.marks.filter((m) => m.f.on && !m.f.dead); let b = A[0]; for (const f of A) if (f.p.distanceTo(pl.p) < b.p.distanceTo(pl.p)) b = f; G.way = { x: b.p.x, z: b.p.z, y: 40, label: b.opt.name || b.name }; t += dt(); if (w < W.length && t > (o.gap || 9) && G.heavy().length - n < 3) { t = 0; W[w++](); } yield 0; }
    G.way = null; G.marks = null;
  };
  /** 有名有姓的精英，打掉必掉一件装备 */
  K.wanted = (type, name, x, z, o = {}) => { const q = K.spot(x, z, 14), fly = type === "ray" || type === "jelly", f = G.spawn(type, q.x, fly ? 30 : 0, q.z, R() * 6, { elite: true, name, hpK: o.hpK || 1.5, k: ["crab", "limu"].includes(type) ? 1.25 : ["blade", "shield", "gunner"].includes(type) ? 1.14 : 1 }); f.prize = 1; return f; };
  K.prize = (p, min = 1) => { const q = new V(p.x, p.y + 9, p.z); G.heat.coins(q, 6, 10 * (3 + G.loot.lv)); G.loot.drop(q, gear.roll(G.loot.lv, 1.4, min)); };

  /** 据守：放几台设施，按轮进攻。need = 至少保住几台 */
  K.guard = function* (list, o = {}) {
    const A = list.map(([x, z, name]) => { const s = o.fixed ? { x, z } : K.spot(x, z, 13); if (!o.fixed) P.put(o.kind || "gen", s.x, s.z); return G.addAsset(s.x, s.z, { name, r: 9, h: 13, hp: o.hp || 4600 }); }); G.needAssets = o.need || A.length; K.goal(o.label || "守住设施", "哪根光柱变红，就去救哪座");
    for (let i = 0; i < o.waves.length; i++) { const w = o.waves[i]; if (i) { K.heal(0.25); yield 1.2; } hud.toast(`${tr("进攻")} ${i + 1} / ${o.waves.length}`, 1.6); w(A); yield* K.clear(1, o.tmax || 70); }
    K.cool(); yield 0.8; const ok = A.filter((q) => q.hp > 0).length; G.assets.length = 0; return ok;
  };

  /** 死守：撑过 T 秒。every 秒来一波，W 里依次取 */
  K.survive = function* (label, T, W, o = {}) {
    let t = 0, n = 0, nx = o.first ?? 2, beep = 0; K.goal(label, ""); while (t < T) { t += dt(); const left = T - t; sub(`${tr("还要撑")} ${Math.ceil(left)} ${tr("秒")}`); if (left < 6 && (beep -= dt()) < 0) { beep = 1; G.sfx("tick", null, 0.8); } if (t >= nx && n < W.length) { nx = t + (o.every || 14); W[n++](); } yield 0; } G.sfx("relay", null, 0.9);
  };

  /** 占领：站进圈里直到充满。mid = 充到一半时发生的事 */
  K.capture = function* (name, x, z, o = {}) {
    const q = o.fixed ? { x, z } : K.spot(x, z, 15); if (o.kind) P.put(o.kind, q.x, q.z); const s = G.addZone(q.x, q.z, { name, T: o.T || 11 }); let m = 0; G.way = { x: q.x, z: q.z, label: name }; if (o.goal) K.goal(...o.goal); while (!s.done) { if (!m && s.t > s.T * 0.35) { m = 1; o.mid && o.mid(q); } yield 0; } G.way = null; return q;
  };

  /** 开门：站到星门底下，把门打开。门一动，蚀就会来拦 */
  K.relight = function* (no, o = {}) {
    const [x, , z] = K.POI.lamp; G.lamp("off"); K.goal(`${tr("打开")}${tr(no)}`, "站到星门脚下，直到门打开"); yield* K.capture(no, x, z, { fixed: 1, T: o.T || 13, mid: o.mid }); G.lamp("spin"); G.sfx("lamp", null, 1.2); G.shake(0.5); G.fx.ball(new V(x, 42, z), 4, 90, 1.2, [0.7, 1.5, 2.1], 0.9, 0.04); G.big(no, "已打开", 1); pl.tide = Math.min(100, pl.tide + 40); K.heal(0.5, "门开了：装甲修复"); yield 1.6;
  };

  /** 大型头目：放大的精英，有登场镜头和血条；血到 2/3、1/3 时叫人 */
  K.king = function* (type, name, o = {}) {
    const a = G.cam.yaw, q = K.spot(pl.p.x + Math.sin(a) * (o.d || 95), pl.p.z + Math.cos(a) * (o.d || 95), 22), f = G.spawn(type, q.x, type === "crab" ? -14 : 0, q.z, Math.atan2(pl.p.x - q.x, pl.p.z - q.z), { elite: true, name, hpK: o.hpK || 5, k: o.k || 2.1, sig: o.sig }); f.prize = 1; G.rival = f; yield 0; G.kingIntro(f, name, o.sub || ""); yield 0; while (G.mode !== "play") yield 0; G.rival = f; if (o.goal) K.goal(...o.goal); if (o.heat) K.heat(...o.heat); let ph = 0;
    while (f.on && !f.dead) { const k = f.hp / f.max; if (ph < 2 && k < [0.66, 0.33][ph]) { ph++; o.on && o.on(ph, f); } yield 0; } G.rival = null; K.cool(); yield 1.4;
  };
  return K;
}
