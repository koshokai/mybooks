/*
 * 星际样板关 · 援军（跑在战斗内核里）
 * 雨燕：夜航队的战斗机，成对掠袭小型敌机，也会把蜂群从你身边引开。
 * 燧：岳燃的重装机。专门顶在盾卫正面，让它把背露给你；自己也会受伤，撑不住就退回长明号。
 * 长明号：远处的母舰，用舰炮替你清蜂群。
 * role 是在队里干的活（sui 顶盾 / ting 突击），kind 是实际来的机体：玩家自己开着燧或霆时，那个位置由沈知潮的「澜」顶上。
 */
import { Vector3 as V } from "three";
import { standIn } from "./cast.js";
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const ALLY = { jet: { name: "雨燕", hp: 150, sp: 215, r: 6 }, sui: { name: "燧 · 岳燃", hp: 1500, sp: 105, r: 9 }, ting: { name: "霆 · 白霁", hp: 1000, sp: 150, r: 8 }, lan: { name: "澜 · 沈知潮", hp: 1250, sp: 125, r: 8 } };

export function createAllies(S) {
  const { P, W } = S, rr = S.rr, e = S.emit, a1 = new V(), a2 = new V(), a3 = new V(), a4 = new V(); let uid = 0, assignT = 0, ship = null;
  const A = { list: S.allies, ship: null };
  A.add = (role, p, x = {}) => { const kind = standIn(S.unit, role), T = ALLY[kind], a = { ...S.ax(), id: ++uid, ally: 1, kind, role, T, p: p.clone(), v: new V(), yaw: 0, pitch: 0, hp: T.hp, max: T.hp, r: T.r, st: "in", t: 0, cd: rr(0.5, 1.5), goal: p.clone(), tgt: null, gone: false, out: false, seed: rr(0, 9), nb: 0, flash: 0, ...x }; S.axes(a); S.allies.push(a); e("ally", { a, k: "in" }); return a; };
  A.clear = () => { S.allies.length = 0; for (const f of S.foes) f.at = null; A.ship = null; A.strike.q.length = 0; A.strike.cd = Math.min(A.strike.cd, 8); };
  /** 母舰火力：p 是舰的位置，每隔几秒朝小型敌机打一轮 */
  A.carrier = (p, on = true) => { A.ship = on ? { p: p.clone(), cd: 2, n: 0 } : null; };
  S.allyHurt = (a, d, src) => { if (a.gone || a.out) return; if (a.sos > 0) d *= 0.45; a.hp -= d * (a.role === "sui" ? 0.6 : 1); a.flash = 1; if (a.hp <= 0) { a.hp = 0; a.out = true; a.st = "out"; a.t = 0; for (const f of S.foes) if (f.at === a) f.at = null; e("ally", { a, k: "down", src }); } else if (a.role === "sui" && a.hp < a.max * 0.35 && !a.warned) { a.warned = 1; a.sos = 16; a.cov = 0; e("ally", { a, k: "low" }); e("sos", { a }); } };
  const avoid = (a, dt, k = 9) => { const L = W.query(a.p.x - 45, a.p.y - 45, a.p.z - 45, a.p.x + 45, a.p.y + 45, a.p.z + 45); for (const q of L) { a3.copy(a.p).sub(q.c); const g = a3.length() - q.r; if (g < 48) a.v.addScaledVector(a3.normalize(), (48 - Math.max(0, g)) * k * dt); } };
  const move = (a, dt) => { a.p.addScaledVector(a.v, dt); if (a.kind !== "jet") S.bodyPush(a); if (W.push(a.p, a.r) > 0) { const vn = a.v.dot(W.outN); if (vn < 0) a.v.addScaledVector(W.outN, -vn * 1.3); } };
  // —— 长明号自己的本事：防护罩（挡四次撞击，九秒没再挨打就开始恢复）和六座近防机炮 ——
  const GUNS = [[63.8, -6, 108, 1], [-71.8, -6, 103, 3], [-71.8, -6, -122, 5], [89.3, -5.5, -112, 6], [-17.5, 5, -28, 10], [28.6, 11, -52, 12]].map(([x, y, z, i]) => ({ l: new V(x, y, z), i, t: 0, rest: rr(0, 1.5), f: null, p: new V(), n: 0 })), SH = new V(132, 74, 228), c1 = new V();
  A.guns = GUNS; A.shR = SH; let sy = 0, cy = 1;
  const toShip = (p, o) => { o.copy(p).sub(S.base.p); const x = o.x * cy - o.z * sy, z = o.x * sy + o.z * cy; return o.set(x, o.y + 22, z); };
  S.inShield = (p) => { if (!S.base || !S.base.ship) return false; toShip(p, c1).divide(SH); return c1.lengthSq() < 1; };
  const guard = (dt) => {
    const b = S.base; if (!b || !b.ship) return; if (b.sh == null) { b.sh = b.shMax = 100; b.shT = 0; b.down = 0; b.yaw = Math.atan2(S.site.p.x - b.p.x, S.site.p.z - b.p.z); } sy = Math.sin(b.yaw); cy = Math.cos(b.yaw);
    b.shT = Math.max(0, b.shT - dt); if (b.sh <= 0) b.down = 1; if (b.shT <= 0 && b.sh < b.shMax) { b.sh = Math.min(b.shMax, b.sh + 9 * dt); if (b.down && b.sh >= 25) { b.down = 0; e("shieldUp", {}); } }
    for (const g of GUNS) {
      g.p.set(b.p.x + g.l.x * cy + g.l.z * sy, b.p.y - 30 + g.l.y, b.p.z - g.l.x * sy + g.l.z * cy); if (g.rest > 0) { g.rest -= dt; g.f = null; continue; }
      if (!g.f || g.f.dead || g.f.p.distanceTo(g.p) > 430) { g.f = null; let m = 420; for (const f of S.foes) { if (!f.T.small || f.flee) continue; const d = f.p.distanceTo(g.p) - (f.siege ? 90 : 0); if (d < m) { m = d; g.f = f; } } if (!g.f) { g.rest = 0.25; continue; } }
      g.t += dt; g.n -= dt; if (g.n <= 0) { g.n = 0.085; const f = g.f, d = f.p.distanceTo(g.p); a1.copy(f.p).addScaledVector(f.v, d / 900); const er = 3 + d * 0.022; a1.x += rr(-er, er); a1.y += rr(-er, er); a1.z += rr(-er, er); e("ciws", { g, from: g.p.clone(), to: a1.clone() }); if (S.R() < 0.3 - d * 0.00035) S.damage(f, 3.2, null, null, { kind: "ally", p: a1 }); }
      if (g.t > 2.4) { g.t = 0; g.rest = rr(1.1, 1.9); }
    }
  };
  /** 呼叫舰炮：p 一带，一秒半后落下九发 */
  A.strike = { cd: 0, max: 36, q: [] };
  A.call = (p, from) => { A.strike.cd = A.strike.max; A.strike.from = from.clone(); for (let i = 0; i < 9; i++) A.strike.q.push({ t: 1.5 + i * 0.16, p: p.clone().add(new V(rr(-1, 1), rr(-0.7, 0.7), rr(-1, 1)).multiplyScalar(i ? 52 : 6)) }); e("strike", { p: p.clone() }); };
  const small = () => S.foes.filter((f) => f.T.small && !f.flee), big = () => S.foes.filter((f) => !f.T.small);

  function jet(a, dt) {
    a.t += dt; a.cd -= dt; if (!a.tgt || a.tgt.dead) { const L = small(); let b = 1e9; a.tgt = null; for (const f of L) { const d = f.p.distanceTo(a.p) + (f.at === a ? -150 : 0) + (S.allies.some((q) => q !== a && q.tgt === f) ? 200 : 0); if (d < b) { b = d; a.tgt = f; } } if (!a.tgt) { const L2 = big(); a.tgt = L2[0] || null; } }
    const T = a.tgt; if (a.st === "in") { a.st = "run"; a.t = 0; }
    if (!T) { // 没有目标：跟在玩家斜后方编队
      a.goal.copy(P.p).addScaledVector(P.X, (a.id % 2 ? 1 : -1) * (70 + 30 * (a.id % 3))).addScaledVector(P.F, -40).addScaledVector(P.U, 26); a.st = "run"; }
    else if (a.st === "run") { a.goal.copy(T.p).addScaledVector(T.v, 0.3); const d = a.p.distanceTo(T.p), fc = a1.copy(T.p).sub(a.p).normalize().dot(a.F); if (fc > 0.95 && d < 330 && d > 50 && a.cd <= 0) { a.cd = 0.11; a.nb++; S.intercept(a.p, T.p, T.v, 520, a2); a2.sub(a.p).normalize(); a2.x += rr(-0.02, 0.02); a2.y += rr(-0.02, 0.02); a2.z += rr(-0.02, 0.02); a3.copy(a.p).addScaledVector(a.F, 7).addScaledVector(a.X, a.nb % 2 ? 2.4 : -2.4); S.shoot("A", a3, a2.normalize(), 520, T.T.small ? 9 : 6, { life: 1.1, r: 1.4, ally: a }); e("ashot", { a, p: a3.clone() }); } if (d < 55 || a.t > 4.5) { a.st = "far"; a.t = 0; a1.set(rr(-1, 1), rr(-0.35, 0.5), rr(-1, 1)).normalize(); a.goal.copy(T.p).addScaledVector(a1, 300); a.nb = 0; } }
    else { if (a.p.distanceTo(a.goal) < 80 || a.t > 2.4) { a.st = "run"; a.t = 0; a.tgt = R2() < 0.5 ? null : a.tgt; } }
    const gd = a.p.distanceTo(a.goal), off = S.turnTo(a, a.goal, 1.9, dt); a2.copy(a.F).multiplyScalar(a.T.sp * (off > 1.2 ? 0.62 : !T && gd < 120 ? clamp(gd / 120, 0.45, 1) : 1)); if (!T) a2.lerp(P.v, clamp(1 - gd / 160, 0, 0.8)); a2.sub(a.v); a.v.addScaledVector(a2, Math.min(1, dt * 2.8)); avoid(a, dt); move(a, dt);
  }
  const R2 = () => S.R();
  function sui(a, dt) {
    a.t += dt; a.cd -= dt; const L = big(); let T = a.tgt && !a.tgt.dead ? a.tgt : null; if (!T || a.t > 6) { T = L.find((f) => f.kind === "bi") || L.find((f) => f.kind === "yuan" && f.p.distanceTo(a.p) < 600) || L.find((f) => f.kind !== "ace") || L[0] || null; if (T !== a.tgt) { a.tgt = T; if (T) e("ally", { a, k: "engage", f: T }); } a.t = 0; }
    if (hammer(a, dt, T)) return;
    if (!T) { a.goal.copy(P.p).addScaledVector(P.X, -60).addScaledVector(P.F, -50); for (const f of S.foes) if (f.at === a && !f.T.small) f.at = null; }
    else { // 站到敌人的另一侧：它面朝燧，背就对着你
      a1.copy(T.p).sub(P.p); a1.y *= 0.4; const l = a1.length() || 1; a1.divideScalar(l); a.goal.copy(T.p).addScaledVector(a1, T.kind === "ace" ? 190 : 135).addScaledVector(a2.crossVectors(a1, a3.set(0, 1, 0)).normalize(), Math.sin(S.t * 0.5 + a.seed) * 40);
      if (T.kind === "bi") { const cyc = (S.t + a.seed) % 13; const hold = cyc < 9; if (hold && T.at !== a) { T.at = a; e("ally", { a, k: "taunt", f: T }); } else if (!hold && T.at === a) { T.at = null; e("ally", { a, k: "loose", f: T }); } }
      // 顶在正面是要挨打的：撑不住就会求援
      a.hitT = (a.hitT || 2) - dt; if (a.hitT <= 0) { a.hitT = 2.4; if (a.p.distanceTo(T.p) < 260 && !T.open && !(T.stag > 0)) { S.allyHurt(a, T.kind === "ace" ? 90 : 170, T); e("ahit", { a, p: a.p.clone() }); } }
      const d = a.p.distanceTo(T.p), fc = a1.copy(T.p).sub(a.p).normalize().dot(a.F); if (a.cd <= 0 && d < 430 && fc > 0.9 && W.los(a.p, T.p)) { a.nb++; S.intercept(a.p, T.p, T.v, 380, a2); a2.sub(a.p).normalize(); a2.x += rr(-0.015, 0.015); a2.y += rr(-0.015, 0.015); a3.copy(a.p).addScaledVector(a.F, 9).addScaledVector(a.X, a.nb % 2 ? 4 : -4).addScaledVector(a.U, 5); S.shoot("A", a3, a2.normalize(), 380, 30, { life: 1.5, r: 1.6, big: 1, ally: a }); e("ashot", { a, p: a3.clone(), big: 1 }); a.cd = a.nb % 3 ? 0.22 : 1.5; } }
    S.turnTo(a, T ? T.p : a4.copy(a.p).addScaledVector(P.F, 100), 1.7, dt); a1.copy(a.goal).sub(a.p); const gd = a1.length(); a1.multiplyScalar(gd > 25 ? 1 / gd : gd / 625).multiplyScalar(T ? a.T.sp : Math.max(a.T.sp, P.v.length() * 1.05)).sub(a.v); a.v.addScaledVector(a1, Math.min(1, dt * 1.6)); avoid(a, dt, 5); move(a, dt);
  }
  /** 燧的重锤：每十来秒提着锤子冲到跟前，抡一下，砸完退回原位。ham：提锤，sw：离砸中还有多久 */
  function hammer(a, dt, T) {
    a.hc = (a.hc ?? 2.5) - dt; a.sw = a.sw || 0;
    if (!a.ham) { if (a.hc > 0 || !T || a.sos > 0 || a.p.distanceTo(T.p) > 260 || !W.los(a.p, T.p)) return false; a.ham = 1; a.ht = 0; a.sw = 0; }
    a.ht += dt; const stop = () => { a.ham = 0; a.sw = 0; a.hc = rr(8, 11); a.cd = 0.8; };
    if (!T || (!a.sw && a.ht > 3)) { stop(); return false; }
    const d = a.p.distanceTo(T.p), reach = 11 + T.r; a1.copy(T.p).sub(a.p).divideScalar(d || 1);
    if (!a.sw && !a.hit && d < reach + 22) { a.sw = 0.34; e("aslash", { a, p: T.p.clone(), n: 0, ham: 1 }); }
    else if (a.sw > 0 && (a.sw -= dt) <= 0) { a.sw = 0; a.hit = 0.5; if (d < reach + 34) { a3.copy(a.p).addScaledVector(a1, Math.max(0, d - T.r - 6)); S.shoot("A", a3, a1, 260, 150, { life: 0.2, r: 8, big: 1, ally: a }); e("ahammer", { a, f: T, p: a.p.clone().addScaledVector(a1, Math.max(4, d - T.r * 0.6)) }); } }
    else if (a.hit > 0 && (a.hit -= dt) <= 0) { a.hit = 0; stop(); return true; }
    S.turnTo(a, T.p, 4, dt); a2.copy(a1).multiplyScalar(d > reach ? Math.min(235, 60 + (d - reach) * 5) : -20).addScaledVector(T.v, 0.8).sub(a.v); a.v.addScaledVector(a2, Math.min(1, dt * 3.4)); avoid(a, dt, 5); move(a, dt); return true;
  }
  // 霆：近战突击。盯小型机和落单的大机，冲过去一刀，再拉开
  function ting(a, dt) {
    a.t += dt; a.cd -= dt; a.sl = Math.max(0, (a.sl || 0) - dt); let T = a.tgt && !a.tgt.dead ? a.tgt : null;
    if (!T || a.t > 7) { let b = 1e9; T = null; for (const f of S.foes) { if (f.flee || f.kind === "bi") continue; const d = f.p.distanceTo(a.p) + (f.kind === "wing" ? -200 : f.kind === "ace" ? 500 : f.T.small ? 0 : 150) + (f.p.distanceTo(P.p) < 260 ? -120 : 0); if (d < b) { b = d; T = f; } } a.tgt = T; a.t = 0; if (T && !T.T.small) e("ally", { a, k: "engage", f: T }); }
    if (!T) { a.goal.copy(P.p).addScaledVector(P.X, 70).addScaledVector(P.F, -40).addScaledVector(P.U, 20); a.st = "run"; }
    else if (a.st !== "far") { a.goal.copy(T.p).addScaledVector(T.v, 0.25); const d = a.p.distanceTo(T.p); if (d < 20 + T.r && a.cd <= 0) { a.cd = 1.25; a.sl = 0.45; a.nb++; a1.copy(T.p).sub(a.p).normalize(); S.shoot("A", a2.copy(a.p).addScaledVector(a1, 2), a1, 260, T.T.small ? 70 : 85, { life: 0.16, r: 7, big: 1, ally: a }); e("aslash", { a, p: T.p.clone(), n: a.nb }); if (!T.T.small || a.nb % 2 === 0) { a.st = "far"; a.t = 0; a3.set(rr(-1, 1), rr(-0.3, 0.6), rr(-1, 1)).normalize(); a.goal.copy(T.p).addScaledVector(a3, T.T.small ? 90 : 170); } } }
    else if (a.p.distanceTo(a.goal) < 50 || a.t > 1.6) { a.st = "run"; a.t = 0; }
    const rush = T && a.st !== "far"; S.turnTo(a, a.goal, 3.2, dt); a1.copy(a.goal).sub(a.p); const gd = a1.length() || 1; a1.multiplyScalar(1 / gd).multiplyScalar(T ? (rush ? 250 : 190) : Math.max(a.T.sp, P.v.length() * 1.05) * clamp(gd / 80, 0.3, 1)).sub(a.v); a.v.addScaledVector(a1, Math.min(1, dt * 3)); avoid(a, dt, 5); move(a, dt);
  }
  S.extra = (dt) => {
    for (let i = S.allies.length - 1; i >= 0; i--) { const a = S.allies[i]; a.flash = Math.max(0, a.flash - dt * 6);
      if (a.out) { a.t += dt; const b = A.home || a4.set(0, 0, -3000); a1.copy(b).sub(a.p).normalize(); S.turnTo(a, a2.copy(a.p).addScaledVector(a1, 100), 1.5, dt); a2.copy(a.F).multiplyScalar(a.kind === "jet" ? 150 : 120).sub(a.v); a.v.addScaledVector(a2, Math.min(1, dt)); a.p.addScaledVector(a.v, dt); W.push(a.p, a.r); if (a.t > 9 || a.p.distanceTo(P.p) > 1500) { a.gone = true; S.allies.splice(i, 1); } continue; }
      (a.kind === "jet" ? jet : a.role === "ting" ? ting : sui)(a, dt); }
    // 求援：十六秒内赶到他身边掩护两秒，或者打掉他正在顶的那台
    for (const a of S.allies) { if (!(a.sos > 0) || a.out) continue; a.sos -= dt; if (a.p.distanceTo(P.p) < 150) a.cov = (a.cov || 0) + dt; if (a.cov > 2 || (a.sosT && a.sosT.dead && a.sosT.hp <= 0)) { a.sos = 0; a.hp = Math.min(a.max, a.hp + a.max * 0.5); a.warned = 0; S.stat.saves = (S.stat.saves || 0) + 1; const u0 = P.ult || 0; P.ult = Math.min(100, u0 + 35); if (u0 < 100 && P.ult >= 100) e("ultReady", {}); e("ally", { a, k: "saved" }); } else if (!a.sosT) a.sosT = a.tgt; if (a.sos <= 0) a.sosT = null; }
    // 引走一部分小型敌机：留给玩家的不少于三台
    assignT -= dt; if (assignT <= 0) { assignT = 0.8; const L = small(), mine = L.filter((f) => !f.at || f.at.gone || f.at.out); for (const f of L) if (f.at && (f.at.gone || f.at.out)) f.at = null; let free = mine.length - 3; for (const a of S.allies) { if (a.out || free <= 0) continue; const cap = a.kind === "jet" ? 2 : 3, has = L.filter((f) => f.at === a).length; if (has >= cap) continue; let b = 520, bf = null; for (const f of mine) { if (f.at) continue; const d = f.p.distanceTo(a.p); if (d < b && f.st !== "dive" && f.st !== "run") { b = d; bf = f; } } if (bf) { bf.at = a; free--; } } }
    guard(dt); A.strike.cd = Math.max(0, A.strike.cd - dt); for (let i = A.strike.q.length - 1; i >= 0; i--) { const q = A.strike.q[i]; q.t -= dt; if (q.t <= 0) { A.strike.q.splice(i, 1); e("flak", { from: A.strike.from, p: q.p.clone(), big: 1 }); S.blast(q.p, 44, 95, 1); } }
    // 母舰炮火
    const sh = A.ship; if (sh) { sh.cd -= dt; if (sh.cd <= 0) { const L = small().filter((f) => f.p.distanceTo(P.p) > 60); if (L.length) { const f = L[Math.floor(S.R() * L.length)]; sh.cd = 0.9; sh.n++; a1.copy(f.p).addScaledVector(f.v, 0.5); e("flak", { from: sh.p.clone(), p: a1.clone(), f }); S.damage(f, 26, null, null, { kind: "ally", p: a1 }); if (sh.n % 6 === 0) sh.cd = 3.2; } else sh.cd = 1; } }
  };
  return A;
}
