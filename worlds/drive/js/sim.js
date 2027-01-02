/*
 * 车的运动。玩家的输入：方向盘角 wheel（弧度，右为正）、油门 gas、刹车 brk。
 * 「方向盘帮忙」开着时：线路由程序找，但什么时候打、往哪边打，必须玩家自己来；没打就不会转。
 * 锁：lock.L / lock.R 为真时，不许离开车道。真正转不动的只有 hard.L / hard.R：正要往那边动、确认还没做完。
 * 其余时候方向盘随时能转，在车道里跟着手走，松手自己回正。
 */
import { CAR, along, project, wrap, height, HILL } from "./map.js";
export const RATIO = 15, MAXW = 9.3; // 转向比、方向盘最多一圈半
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), mixv = (a, b, t) => a + (b - a) * t, PI = Math.PI;
export class Sim {
  constructor() { this.reset({ x: 0, z: 0, h: 0 }); }
  reset(p, o = {}) { Object.assign(this, { x: p.x, z: p.z, h: p.h, v: 0, a: 0, w: 0, uw: 0, gas: 0, brk: 0, inGas: 0, inBrk: 0, gear: "P", hb: true, belt: false, ig: false, door: false, win: false, light: false, sig: 0, haz: false, sigT: 0, hold: true, rpm: 0, odo: 18204.6, moved: 0, s: 0, tr: 0, eng: 0, moving: 0, E: 0, lock: { L: false, R: false, go: false }, hard: { L: false, R: false }, auto: 0, soft: false, stopT: 0, dip: 0, roll: 0, ay: 0, turned: 0, stage: 0, lend: 0 }, o); this.R = o.R || null; if (this.R) this.R._i = 0; }
  drivingState() { Object.assign(this, { gear: "D", hb: false, belt: true, ig: true, hold: true, rpm: 800 }); }
  /** 现在往 side（-1 左 / 1 右）打方向盘了没有 */
  steering(side, th = 0.14) { return this.uw * side > th; }
  step(dt, o) {
    const S = this, kmh = S.v * 3.6; S.sigT = S.sig ? S.sigT + dt : 0;
    /* ---- 踏板 ---- */
    if (Math.abs(S.v) < 0.03 && S.inBrk > 0.05) S.hold = true; let g = S.inGas, b = S.inBrk; if (S.cap && S.v > S.cap && b < 0.3) { g = 0; b = 0.3; } if (S.auto > 0) { S.auto -= dt; g = 0; b = Math.max(b, 0.75); if (Math.abs(S.v) < 0.03 && !S.soft) S.hold = true; } else S.soft = false;
    if (S.hold) { if (g > 0.03 && !S.lock.go) S.hold = false; else { b = Math.max(b, 0.5); g = 0; } } if (S.lock.go && Math.abs(S.v) < 0.05) { b = Math.max(b, 0.6); if (g > 0.03) { S.blocked = "go"; g = 0; } }
    S.gas += cl(g - S.gas, -dt * 6, dt * 2.6); S.brk += cl(b - S.brk, -dt * 7, dt * 4.5);
    /* ---- 前后方向 ---- */
    const dir = S.gear === "D" ? 1 : S.gear === "R" ? -1 : 0, hc = height(S.x, S.z), hf = height(S.x + Math.sin(S.h) * CAR.base, S.z - Math.cos(S.h) * CAR.base), slope = (hf - hc) / CAR.base; S.slope = slope; let a = 0;
    if (S.ig && dir) { const sp = S.v * dir; a += dir * (S.gas * 3.1 * (1 - Math.max(0, sp) / 48) + (sp < 1.95 && S.brk < 0.08 ? 0.75 * (1 - Math.max(0, sp) / 1.95) : 0)); }
    a -= 9.8 * Math.sin(Math.atan(slope)); const sg = Math.sign(S.v); const res = 0.09 + 0.0028 * S.v * S.v * 0.3 + (S.gas < 0.03 && Math.abs(S.v) > 2.2 ? 0.55 : 0), br = S.brk * S.brk * 8.4 * 0.6 + S.brk * 8.4 * 0.4 + (S.hb ? 4.5 : 0) + (S.gear === "P" ? 9 : 0);
    const stat = br + 0.09; if (Math.abs(S.v) < 0.02 && Math.abs(a) <= stat) { S.v = 0; S.a = 0; } else { const v0 = S.v; S.v += a * dt; const f = (res + br) * dt; if (Math.abs(S.v) <= f && Math.abs(a) <= stat) S.v = 0; else S.v -= Math.sign(S.v || sg) * Math.min(f, Math.abs(S.v)); S.a = (S.v - v0) / dt; }
    S.stopT = Math.abs(S.v) < 0.03 ? S.stopT + dt : 0; S.rpm = S.ig ? 760 + (S.gear === "P" || S.gear === "N" ? S.gas * 3600 : S.gas * 1700 + Math.abs(S.v) * 42) : 0;
    /* ---- 方向盘 ---- */
    let W = S.uw; const R = S.R; S.locked = 0; if (R) { const C = R.cusp; if (S.stage + 2 < C.length && C[S.stage + 1] - S.s < 1.5 && Math.abs(S.v) < 0.05 && (S.gear === "R") === !!along(R, C[S.stage + 1] + 0.3).rev && S.gear !== "P") { S.stage++; S.s = C[S.stage]; } const p = project(R, S.x, S.z, S.s, 5, 10, C[S.stage], C[S.stage + 1]); S.pr = p; S.s = p.s; W = this.guide(dt, o, p); }
    W = cl(W, -MAXW, MAXW); S.w += cl(W - S.w, -dt * 10.5, dt * 10.5); const d = S.w / RATIO, ds = S.v * dt; S.h += (ds * Math.tan(d)) / CAR.base; S.x += Math.sin(S.h) * ds; S.z -= Math.cos(S.h) * ds; S.odo += Math.abs(ds) / 1000; S.moved += Math.abs(ds); S.ay = (S.v * S.v * Math.tan(d)) / CAR.base;
    S.dip += ((cl(S.a, -7, 4) * -0.0042) - S.dip) * Math.min(1, dt * 5); S.roll += (S.ay * 0.004 - S.roll) * Math.min(1, dt * 4);
    /* 转完弯方向盘回正，转向灯自己弹回来（和真车一样）；变道打得少，不会弹，要自己关 */
    if (S.sig) { if (S.w * S.sig > 1.6) S.turned = S.sig; else if (S.turned === S.sig && S.w * S.sig < 0.35) { S.sig = 0; S.turned = 0; S.cancel = true; } } else S.turned = 0;
  }
  /** 车道里的余量：方向盘最多能多打多少（弧度），换算成横向大约 30 厘米（不用帮忙时 50 厘米）；停着时随便转 */
  slack(Ld, sd, ex = 0) { const S = this, v = Math.abs(S.v), room = cl(1 - Math.max(0, ex * sd) / 0.45, 0, 1); if (sd < 0 ? S.hard.L : S.hard.R) return 0.1; return mixv(2.4, Math.min(0.9, (S.free ? 42 : 24) / (Ld * Ld)) * room, cl(v / 0.9, 0, 1)); }
  guide(dt, o, p) {
    this.free = !o.assist; const S = this, R = S.R, v = Math.abs(S.v), rev = p.rev, T = o.turn, C = o.chg; // T：正在进入的弯；C：变道窗口
    const inT = T && !rev && S.s > T.s - Math.max(2.2, v * 0.55) && S.s < T.s + T.len + 0.6, side = T ? T.side : 0;
    /* 横向目标：tr = 离车道中心多少（右正） */
    const goal = C ? C.dl : o.pull ?? null; const man = !o.assist && !rev && !inT; if (man) { const was = S.tr; const nt = p.o + (p.sh || 0); if (!(nt < was ? S.lock.L : S.lock.R)) S.tr = nt; S.moving = 0; /* 锁着的那一侧：记住原来的位置，偏了会被拉回来 */ if (goal !== null) for (const sd of [-1, 1]) if (S.steering(sd, 0.2)) { if (sd < 0 ? S.lock.L : S.lock.R) { S.blocked = sd < 0 ? "L" : "R"; S.locked = sd; } else if ((S.tr - was) * sd > 0) S.moving = sd; } } else if (goal !== null && !inT) { const sd = Math.sign(goal - S.tr), rem = Math.abs(goal - S.tr); if (rem > 0.03) { const lk = sd < 0 ? S.lock.L : S.lock.R; if (S.steering(sd)) { if (lk) { S.blocked = sd < 0 ? "L" : "R"; S.locked = sd; } else S.moving = sd; } if (S.moving === sd && !lk) { const r = Math.min(1.25, v * 0.13) * cl(rem / 0.7, 0.28, 1) * cl((S.mvT = (S.mvT || 0) + dt) / 0.8, 0.15, 1); S.tr += sd * Math.min(rem, r * dt); } } else { S.moving = 0; S.mvT = 0; } } else if (goal === null) { S.moving = 0; S.mvT = 0; }
    if (goal === null || inT) for (const sd of [-1, 1]) if (S.steering(sd, 0.3) && (sd < 0 ? S.hard.L : S.hard.R)) { S.blocked = sd < 0 ? "L" : "R"; S.locked = sd; }
    if (o.crossed && man) S.tr = p.o + (p.sh || 0); else if (o.crossed) { S.tr -= o.crossed; if (Math.abs(S.tr) < 0.3) S.tr = 0; }
    const Ld = rev ? 2.1 : cl(v * 0.85, 2.7, 13); let q = along(R, S.s + Ld); if (!rev && q.rev) q = beyond(R, S.s, p, Ld); // 走到要倒车的地方：瞄准直线延长线
    if (rev && !q.rev) q = beyond(R, S.s, p, Ld);
    const jumpAhead = C && S.s < C.end && S.s + Ld > C.end ? C.dl : 0; let off = S.tr - (q.sh || 0) - jumpAhead; if (T && S.s + Ld > T.s && !T.lot) { if (S.s < T.s) S.E = S.tr - (T.sh || 0); off = S.E * (1 - cl((S.s + Ld - T.s) / Math.max(T.len, 1), 0, 1)); if (S.s > T.s + T.len) S.tr = 0; }
    const tx = q.x + Math.cos(q.h) * off, tz = q.z + Math.sin(q.h) * off, th = Math.atan2(tx - S.x, -(tz - S.z)), dd = Math.max(1, Math.hypot(tx - S.x, tz - S.z)); let al = wrap(th - S.h); let d; if (rev) { al = wrap(th - S.h - PI); d = Math.atan((-2 * CAR.base * Math.sin(al)) / dd); } else d = Math.atan((2 * CAR.base * Math.sin(al)) / dd);
    const Wp = cl(d * RATIO, -MAXW, MAXW); S.wp = Wp;
    if (inT || (T && T.free)) { // 弯里：没有锁 + 玩家自己往那边打，才转
      const lk = side < 0 ? S.lock.L : S.lock.R, on = S.steering(side, 0.35) && !lk; if (S.eng > 0.3 && S.s > T.s - 0.8) T.eg = 1; /* 已经转进去了：手离开方向盘也接着转完，不会半路失效 */ S.eng = cl(S.eng + (on ? 3.4 : S.steering(-side, 0.2) ? (T.eg && v < 0.3 ? 0 : -4) : T.eg ? 1.6 : -0.9) * dt, 0, 1); if (!o.assist) return lk ? cl(S.uw, side < 0 ? 0 : -MAXW, side < 0 ? MAXW : 0) : S.uw; return T.free && Math.abs(Wp) < 0.9 && !S.eng ? Wp * 0.5 : Wp * S.eng; }
    if (rev || (p.slow && o.assist)) { const u = Math.abs(S.uw) > 0.25; S.lend = Math.max(0, (S.lend || 0) - dt); S.eng = cl(S.eng + (S.lend || (u && Math.sign(S.uw) === Math.sign(Wp)) ? 3.4 : -1.1) * dt, 0, 1); if (!o.assist) return S.lock.rev ? 0 : S.uw; return Math.abs(Wp) < 0.5 ? Wp : S.lock.rev ? 0 : Wp * S.eng; }
    S.eng = Math.max(0, S.eng - dt * 1.2); if (!o.assist) { const e = p.o + (p.sh || 0) - (goal === null ? 0 : S.tr), Lk = S.lock.L ? Wp - this.slack(Ld, -1, e) - 0.1 : -MAXW, Rk = S.lock.R ? Wp + this.slack(Ld, 1, e) + 0.1 : MAXW; const u = cl(S.uw, Lk, Rk); if (S.uw === 0 && v > 1) return Wp * 0.85; return u; } const sd = Math.sign(S.uw); return sd ? Wp + sd * Math.min(Math.abs(S.uw) * mixv(1, 0.6, cl(v / 2, 0, 1)), this.slack(Ld, sd, goal === null ? 0 : S.tr)) : Wp; }
}
function beyond(R, s, p, Ld) { const P = R.P; let i = p.i; while (i < P.length - 1 && P[i + 1].rev === !!p.rev) i++; const a = P[i], h = P[Math.max(0, i)].h, d = s + Ld - a.s, k = p.rev ? -1 : 1; return { x: a.x + Math.sin(h) * d * k, z: a.z - Math.cos(h) * d * k, h, rev: p.rev, sh: 0 }; }
/** 车的几个角（世界坐标），用来判断碰到什么 */
export function corners(S) { const f = [Math.sin(S.h), -Math.cos(S.h)], r = [Math.cos(S.h), Math.sin(S.h)], P = (a, b) => [S.x + f[0] * a + r[0] * b, S.z + f[1] * a + r[1] * b], w = CAR.W / 2; return { fl: P(CAR.front, -w), fr: P(CAR.front, w), rl: P(-CAR.rear, -w), rr: P(-CAR.rear, w), wfl: P(CAR.base, -w + 0.1), wfr: P(CAR.base, w - 0.1), wrl: P(0, -w + 0.1), wrr: P(0, w - 0.1) }; }
