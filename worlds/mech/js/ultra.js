/*
 * 潮涌（必杀）的演出：地面和太空共用一份。
 * 规矩：镜头钉在一个地方不动；机体站定只做一个动作；蓄力 → 释放 → 一下收尾，三段分明；
 * 敌人被压住、最后一起倒下；全程只在收尾震一次。三台各一套，轮廓一眼分得开：
 *   澜 = 圆（身后的光枪列阵，成对射出，最后天降巨枪）
 *   燧 = 横（一道炮光从左扫到右，扫过的一整条线一起炸开）
 *   霆 = 竖（站桩转管炮 + 两排导弹升空，停一拍，同时砸在每个目标上，电弧把它们连起来）
 */
import * as THREE from "three";

const V = THREE.Vector3, Rn = Math.random, rr = (a, b) => a + (b - a) * Rn(), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k;
export const LEN = 3.0, FIN = { lan: 2.34, sui: 2.38, ting: 2.36 }, MAXT = 12;
const NL = 24, LT = (j) => 1.3 + (j >> 1) * 0.05, LF = 0.26, S0 = 0.85, S1 = 2.05, ease = (s) => 0.55 * s + 0.45 * s * s * (3 - 2 * s), GUN = [0.62, 1.62], COL = { lan: [0.5, 2.3, 3.4], sui: [3.4, 0.86, 0.14], ting: [3.6, 1.9, 0.5] };

/** 什么时候打到谁。fr = { O, F, R, U }（胸口、前、右、上），P = 每个目标的位置，第一个是主目标。
 *  w 是这一下占该目标总伤害的比例，剩下的全在收尾那一下。 */
export function plan(id, fr, P) {
  const n = P.length, hits = [], d = new V(), S = { id, hits, fin: FIN[id], a0: -0.4, a1: 0.4, pts: [] };
  if (id === "lan") { const c = Array(n).fill(0), x = P.map((p) => d.copy(p).sub(fr.O).dot(fr.R)), o = P.map((_, i) => i).sort((a, b) => x[b] - x[a]), RH = o.slice(0, Math.ceil(n / 2)), LH = o.slice(Math.floor(n / 2)).reverse(); S.to = []; for (let j = 0; j < NL && n; j++) { const H = j % 2 ? RH : LH; c[(S.to[j] = H[(j >> 1) % H.length])]++; } for (let j = 0; j < NL && n; j++) hits.push({ t: LT(j) + LF, i: S.to[j], w: 0.5 / c[S.to[j]] }); }
  else if (id === "ting") { if (n) for (let k = 0; k < 10; k++) hits.push({ t: GUN[0] + 0.1 + k * 0.095, i: 0, w: 0.05 }); }
  else {
    const Q = P.map((p, i) => { d.copy(p).sub(fr.O); const x = d.dot(fr.R), z = d.dot(fr.F), y = d.dot(fr.U); return { i, a: Math.atan2(x, z), e: Math.atan2(y, Math.hypot(x, z)), D: Math.hypot(x, z) }; }).sort((a, b) => a.a - b.a);
    if (Q.length) { S.a0 = clamp(Q[0].a - 0.16, -0.95, 0.9); S.a1 = clamp(Q[Q.length - 1].a + 0.16, -0.9, 0.95); const m = (S.a0 + S.a1) / 2, h = Math.max(0.5, (S.a1 - S.a0) / 2); S.a0 = m - h; S.a1 = m + h; }
    S.pts = Q; for (const q of Q) { const u = clamp((q.a - S.a0) / (S.a1 - S.a0)); let a = 0, b = 1; for (let k = 0; k < 18; k++) { const c = (a + b) / 2; if (ease(c) < u) a = c; else b = c; } const t = S0 + a * (S1 - S0); for (let k = 0; k < 4; k++) hits.push({ t: t - 0.045 + k * 0.03, i: q.i, w: 0.125 }); }
  }
  hits.sort((a, b) => a.t - b.t); return S;
}
/** 每个目标一共吃多少。m = 主目标（首领、正锁着的那个）：旁边有多少杂兵，它都吃得到大头 */
export const share = { lan: (n, m) => (m ? 1020 + 700 / n : 170 + 1150 / n), sui: (n, m) => (m ? 960 + 700 / n : 400 + 950 / n), ting: (n, m) => (m ? 1000 + 700 / n : 230 + 1050 / n) };

export function createUltra({ fx, low = false }) {
  const T = fx.T, a1 = new V(), a2 = new V(), a3 = new V(), a4 = new V(), d1 = new V(), d2 = new V(), o1 = new V(), X = { on: false, t: 9, dim: 0, id: "", aim: new V(0, 0, 1), aiming: false }, zero = new V();
  let O, F, R, U, A, S, gy, far = 200, pt = 0, ends = [], scar = [], miss = [], shots = 0, col = COL.lan;
  const at = (t) => pt < t && X.t >= t, L = (a, b, wa, wb, k, cap = 1, c = col) => fx.line(a, b, wa, wb, c[0] * k, c[1] * k, c[2] * k, cap), dot = (p, w, k, c = col) => fx.line(p, a4.copy(p).addScaledVector(R, 0.02), w, w, c[0] * k, c[1] * k, c[2] * k, 1), pos = (i, out) => A[i].get(out), em = (p, v, life, s0, s1, t, k, c = col, o) => fx.emit(p.x, p.y, p.z, v.x, v.y, v.z, life, s0, s1, t, c[0] * k, c[1] * k, c[2] * k, o);
  const kd = (p) => clamp(p.distanceTo(O) / 165, 1, 3.4); /* 远处的目标：特效跟着放大，画面上看着一样大 */
  const floor = (p) => (gy ? gy(p.x, p.z) + 0.6 : p.y);
  const circle = (c, u, v, r, k, w, n, from = 0, to = 1, rot = 0, c0 = col) => { for (let i = 0; i < n; i++) { const p = i / n, q = (i + 1) / n; if (q <= from || p >= to) continue; const A0 = Math.max(p, from) * 6.2832 + rot, B0 = Math.min(q, to) * 6.2832 + rot; a1.copy(c).addScaledVector(u, Math.sin(A0) * r).addScaledVector(v, Math.cos(A0) * r); a2.copy(c).addScaledVector(u, Math.sin(B0) * r).addScaledVector(v, Math.cos(B0) * r); L(a1, a2, w, w, k, 0, c0); } };
  const gather = (p, r, k) => { for (let i = 0; i < 2; i++) { d1.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(r); a3.copy(p).add(d1); em(a3, d1.multiplyScalar(-4.6), 0.2, 1.3, 0.2, T.GLOW, 0.9 * k); } };
  const pillar = (p, h, w, k) => { a1.copy(p).addScaledVector(U, gy ? -4 : -h * 0.5); a2.copy(p).addScaledVector(U, h); L(a1, a2, w, w * 0.8, k, 0); L(a1, a2, w * 2.6, w * 2, k * 0.22, 0); };
  const ringOut = (p, r, k, life = 0.55) => em(p, zero, life, r * 0.12, r, T.RING, k);
  const zig = (a, b, w, k, amp, c = col) => { const n = clamp(Math.round(a.distanceTo(b) / 14), 3, 9); a1.copy(a); for (let i = 1; i <= n; i++) { a2.lerpVectors(a, b, i / n); if (i < n) a2.add(a3.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(amp)); L(a1, a2, w, w, k, 1, c); a1.copy(a2); } };

  // ———— 澜 · 潮汐枪阵 ————
  const spear = (p, d, k, len = 11, w = 1) => { a1.copy(p).addScaledVector(d, -len * 0.62); a2.copy(p).addScaledVector(d, len * 0.12); a3.copy(p).addScaledVector(d, len * 0.38); L(a1, a2, 0.12 * w, 0.42 * w, 1.5 * k); L(a2, a3, 0.95 * w, 0.06 * w, 2.2 * k, 0); L(a1, a3, 1.5 * w, 1.1 * w, 0.22 * k); };
  const seat = (j, out) => { const s = j % 2 ? 1 : -1, an = ((j >> 1) + 0.5) / (NL / 2) * 3.0; return out.copy(O).addScaledVector(F, -7).addScaledVector(U, 7).addScaledVector(R, s * Math.sin(an) * 19).addScaledVector(U, Math.cos(an) * 16); };
  function lan(t, dt, H) {
    if (at(0.02)) H.sfx("charge"); if (t < 0.6) gather(O, 15, 0.4 + t);
    if (at(0.6)) { ringOut(O, 34, 0.9); H.sfx("open"); }
    const g = sm((t - 0.56) / 0.5), fd = 1 - sm((t - 1.85) / 0.35); if (g > 0 && fd > 0) { o1.copy(O).addScaledVector(F, -7).addScaledVector(U, 7); d1.copy(R).multiplyScalar(1.19); for (const s of [1, -1]) circle(o1, d2.copy(d1).multiplyScalar(s), U, 16, 0.5 * fd, 0.28, low ? 26 : 40, 0, 0.5 * g); }
    for (let j = 0; j < NL; j++) { const b = 0.62 + (j >> 1) * 0.045; if (t < b) break; const i = S.to ? S.to[j] || 0 : j % A.length, p = seat(j, o1), k = clamp((t - b) / 0.14), t0 = LT(j), v = (t - t0) / LF; if (pt < b) em(p, zero, 0.22, 4.4, 0.6, T.STAR, 0.8);
      if (v < 1) { pos(i, d2); d1.copy(d2).sub(p).normalize().lerp(F, 1 - sm((t - 1.05) / 0.2)).normalize(); if (v < 0) { p.addScaledVector(d1, -3 * sm((t - 1.12) / 0.14)); spear(p, d1, k * (1 + 0.6 * sm((t - 1.1) / 0.2))); } else { if (pt < t0) { H.sfx("shoot", p); em(p, zero, 0.16, 3.6, 1, T.STAR, 1); } const w = v * v * 0.6 + v * 0.4; a4.lerpVectors(p, d2, w); const q = d2.copy(a4); L(p, q, 0.12, 0.8, 0.9, 0); spear(q, d1, 1.5, 16, 1.25); } }
      else { if (!ends[j]) { ends[j] = pos(i, new V()); { const z = kd(ends[j]); fx.hit(ends[j], [1.2, 3.4, 4.6], 1.5 * z); ringOut(ends[j], 9 * z, 0.7, 0.28); } H.sfx("prick", ends[j]); } const f = 1 - (t - t0 - LF) / 0.3; if (f > 0) L(p, ends[j], 0.1, 0.5 * f, 0.9 * f, 0); } }
    // 巨枪
    pos(0, o1); const f = S.fin; if (t > 1.8 && t < f) { const k = sm((t - 1.8) / 0.25); a4.copy(o1); if (gy) a4.y = floor(o1); const c = a4.clone(); { const z = kd(c); circle(c, R, gy ? F : U, (15 - 6 * k) * z, 0.9 * k, 0.5 * z, 28); } a1.copy(o1).addScaledVector(U, 240); L(a1, o1, 0.15, 0.4 * k, 0.8 * k, 0); }
    if (at(f - 0.24)) H.sfx("fall"); if (t > f - 0.24 && t < f) { const v = (t - f + 0.24) / 0.24, z = kd(o1), h = 250 * z * (1 - v * v); a1.copy(o1).addScaledVector(U, h + 110 * z); a2.copy(o1).addScaledVector(U, h + 26 * z); a3.copy(o1).addScaledVector(U, h); L(a1, a2, 1.2 * z, 4.2 * z, 1.6, 0); L(a2, a3, 7 * z, 0.4, 2.2, 0); L(a1, a3, 9 * z, 6 * z, 0.3, 0); }
    if (at(f)) { ends.fin = o1.clone(); big(o1, H, 1.7); for (let i = 1; i < A.length; i++) { pos(i, a4); (ends.o ||= []).push(a4.clone()); { const z = kd(a4); fx.hit(a4, [1.2, 3.4, 4.6], 2.2 * z); ringOut(a4, 16 * z, 0.9, 0.4); } } }
    if (t >= f && ends.fin) { const x = clamp((t - f) / 0.6), k = (1 - x) * (1 - x); { const z = kd(ends.fin); pillar(ends.fin, 260 * z, (9 * k + 0.1) * z, 2.0 * k); } for (const p of ends.o || []) { const z = kd(p); pillar(p, 90 * z, (2.6 * k + 0.05) * z, 1.5 * k); } }
  }
  function big(p, H, k) { const z = kd(p); fx.boom(p, k * z, [col[0] * 0.5, col[1] * 0.5, col[2] * 0.5]); fx.ball(p, 4 * z, 44 * z, 0.45, [col[0] * 0.5, col[1] * 0.5, col[2] * 0.5], 0.9, 0.06); ringOut(p, 60 * z, 1.1, 0.6); fx.flash(p, [col[0] * 0.7, col[1] * 0.7, col[2] * 0.7], 200 * z, 0.5, 2); H.sfx("boom", p); H.fin(p); }

  // ———— 燧 · 燎原 ————
  /* 扫过的方向上该瞄多高、多远：按角度就近加权平均，目标忽远忽近时也是一条顺滑的弧，不挨个去追；贴在头顶脚下的小虫不许把炮口带到天上去 */
  const curve = (a, k) => { const Q = S.pts; if (!Q.length) return k === "e" ? -0.06 : 120; let v = 0, w = 0; for (const q of Q) { const x = (a - q.a) / (k === "D" ? 0.4 : 0.26), g = Math.exp(-0.5 * x * x) * clamp(q.D / 90, 0.05, 1) + 1e-9; v += (k === "e" ? clamp(q.e, gy ? -0.2 : -0.5, gy ? 0.3 : 0.5) : q[k]) * g; w += g; } return v / w; };
  const ray = (a, e, out) => out.copy(F).multiplyScalar(Math.cos(a) * Math.cos(e)).addScaledVector(R, Math.sin(a) * Math.cos(e)).addScaledVector(U, Math.sin(e));
  function sui(t, dt, H) {
    const s = clamp((t - S0) / (S1 - S0)), a = lerp(S.a0, S.a1, ease(s)); X.elv += (curve(a, "e") - X.elv) * (1 - Math.exp(-dt * 14)); if (t < 0.4) X.elv = curve(S.a0, "e"); ray(a, X.elv, X.aim); X.aiming = t < S.fin + 0.2; H.muzzle(o1); const d = X.aim;
    if (at(0.02)) H.sfx("charge"); if (t < S0) { const k = sm(t / S0); gather(o1, 13, 0.5 + k); dot(o1, 0.6 + 5.4 * k * k, 1.1); dot(o1, 0.3 + 2.4 * k * k, 2.4); a2.copy(o1).addScaledVector(d, 420); L(o1, a2, 0.12, 0.3, 0.7 * k, 0); fx.flash(o1, col, 30 + 30 * k, 0.08, 0.7 * k); }
    if (at(S0)) { H.sfx("beam"); H.shake(0.3); ringOut(o1, 26, 1, 0.4); }
    if (t >= S0 && t < S1 + 0.12) { const op = Math.min(1, (t - S0) / 0.07) * clamp((S1 + 0.12 - t) / 0.12), pu = (1 + 0.07 * Math.sin(t * 70)) * op; let Ln = Math.max(460, far * 1.2), z = Ln / 460; if (gy && d.y < -0.004) Ln = Math.min(Ln, (o1.y - gy(o1.x, o1.z)) / -d.y); a2.copy(o1).addScaledVector(d, Ln); const e = d2.copy(a2); L(o1, e, 3 * pu, 7 * z * pu, 1, 0, [5, 4.4, 3.2]); L(o1, e, 6.4 * pu, 16 * z * pu, 0.8, 0); L(o1, e, 13 * pu, 34 * z * pu, 0.13, 0); dot(o1, 6.5 * pu, 1.4); fx.flash(o1, col, 80, 0.08, 1.3);
      if (Rn() < dt * 12) em(o1, d1.copy(d).multiplyScalar(60), 0.3, 3, 13, T.RING, 0.7); for (let i = 0; i < 2; i++) { a3.copy(o1).addScaledVector(d, rr(4, 150)); em(a3, d1.copy(d).multiplyScalar(90), 0.25, 1.3, 0.3, T.GLOW, 0.8); } if (gy && Ln < 459) em(e, d1.set(rr(-14, 14), rr(18, 40), rr(-14, 14)), 0.5, 2.6, 7, T.FIRE, 0.4);
      const g = 0.075; while (scar.a <= a) { const D0 = clamp(curve(scar.a, "D"), 40, gy ? 380 : 1100), D = (scar.D = scar.D ? clamp(D0, scar.D * 0.93, scar.D * 1.07) : D0), p = ray(scar.a, curve(scar.a, "e"), new V()).multiplyScalar(D / Math.max(0.5, Math.cos(curve(scar.a, "e")))).add(O); if (gy) p.y = floor(p); scar.push(p); scar.a += g; fx.molten && fx.molten(p, 5, 40, null, 0.5); } }
    if (at(S1)) H.sfx("cool"); if (t > S1 && t < S1 + 0.8 && Rn() < dt * 30) em(o1, d1.set(rr(-3, 3), rr(5, 10), rr(-3, 3)), 0.9, 1.2, 5, T.SMOKE, 0.1, [2, 2, 2]);
    // 烧红的一条线 → 整条一起炸
    const f = S.fin - 0.14, n = scar.length; if (n > 1 && t < f + 0.5) { const k = t < f ? 0.7 + 0.9 * sm((t - S1) / 0.25) : 1.6 * (1 - (t - f) / 0.5); for (let i = 1; i < n; i++) { L(scar[i - 1], scar[i], 1.5 * kd(scar[i - 1]), 1.5 * kd(scar[i]), k * rr(0.75, 1)); } }
    if (t >= f && n) { const st = low ? 2 : 1; for (let i = 0; i < n; i += st) { const b = f + (i / n) * 0.24, p = scar[i], z = kd(p); if (pt < b && t >= b) { (i / st) % 2 ? em(p, zero, 0.5, 6 * z, 20 * z, T.STAR, 0.8) : fx.boom(p, 1.15 * z); if (i === (n >> 1)) { big(p, H, 1.5); } else if (i % 3 === 0) H.sfx("erupt", p); } const x = (t - b) / 0.62; if (x > 0 && x < 1) { const h = 58 * z * (1 - (1 - x) ** 3), w = 5.2 * z * (1 - x) ** 1.4; a1.copy(p).addScaledVector(U, gy ? 0 : -h * 0.6); a2.copy(p).addScaledVector(U, h); L(a1, a2, w, w * 0.35, 1.7 * (1 - x), 0); L(a1, a2, w * 2.4, w, 0.25 * (1 - x), 0); if (Rn() < dt * 22) em(p, d1.copy(U).multiplyScalar(rr(26, 60)).addScaledVector(R, rr(-7, 7)), 0.8, 3, 9, T.FIRE, 0.42); } } }
    if (at(S.fin) && n < 2) { pos(0, o1); big(o1, H, 1.5); }
  }

  // ———— 霆 · 千雷 ————
  const mpos = (m, v, out) => { const k = v * v; return out.copy(m.o).addScaledVector(U, 14 * v + 165 * k).addScaledVector(R, m.s * (3 * v + m.w * Math.sin(Math.min(1, v * 1.15) * 1.5708))).addScaledVector(F, -9 * v + 26 * k); };
  function ting(t, dt, H) {
    const n = A.length, f = S.fin; pos(0, d2); X.aim.copy(d2).sub(O).normalize(); if (X.aim.dot(F) < 0.3) X.aim.copy(F); X.aiming = t < f + 0.1; if (at(0.02)) H.sfx("spin");
    // 标记
    const wh = sm((t - 1.62) / 0.2); if (t < f) for (let i = 0; i < n; i++) { const b = 0.1 + i * 0.05, k = sm((t - b) / 0.22); if (k <= 0) continue; if (pt < b) H.sfx("mark"); pos(i, o1); const D = a4.copy(o1).sub(O).addScaledVector(F, 40).length(), r = D * 0.042 * (1.9 - 0.9 * k) * (1 - 0.24 * wh); const c = [lerp(3.4, 4.4, wh), lerp(1.3, 4, wh), lerp(0.2, 3, wh)], w = D * 0.0024; for (let q = 0; q < 4; q++) circle(o1, R, U, r, 0.8 * k, w, 24, 0, 0.17, q * 1.5708 + t * 0.9 + 0.26, c); if (wh > 0) dot(o1, w * 2.4 * wh, wh, c); }
    // 转管炮
    if (t > GUN[0] && t < GUN[1]) { H.muzzle(o1); shots -= dt; while (shots <= 0) { shots += 0.05; H.shot(X.aim); } const D = Math.max(190, o1.distanceTo(d2) + 60); a4.copy(o1).addScaledVector(X.aim, D); const e = d1.copy(a4); for (let i = 0; i < 7; i++) { const u = (t * 3.4 + i / 7) % 1, l = 44 / D; a1.lerpVectors(o1, e, u).addScaledVector(R, Math.sin(i * 7.1) * 1.3 * u).addScaledVector(U, Math.cos(i * 5.3) * 1.3 * u); a2.lerpVectors(o1, e, Math.min(1, u + l)).addScaledVector(R, Math.sin(i * 7.1) * 1.3 * u).addScaledVector(U, Math.cos(i * 5.3) * 1.3 * u); L(a1, a2, 0.4, 1.7, 1.6); } L(o1, e, 1.2, 4.2, 0.34, 0); dot(o1, 3.2 + Math.sin(t * 90) * 0.8, 1.1); if (Rn() < dt * 24) { fx.molten && fx.molten(d2, 6, 60, d1.copy(X.aim).negate(), 0.6); em(d2, zero, 0.1, 5, 2, T.STAR, 1); } fx.flash(o1, col, 46, 0.06, 1); }
    if (at(GUN[0])) H.sfx("gun"); if (at(GUN[1])) H.sfx("gunEnd"); if (t > GUN[1] && t < f && Rn() < dt * 34) { H.muzzle(o1); em(o1, d1.set(rr(-2, 2), rr(6, 12), rr(-2, 2)), 0.9, 1, 5, T.SMOKE, 0.12, [2, 2, 2]); }
    // 两排导弹升空
    const N = low ? 14 : 24; while (miss.length < N && t >= 0.5 + miss.length * (0.84 / N)) { const j = miss.length, s = j % 2 ? 1 : -1, m = { o: H.back(s, new V()), s, w: 3 + (j >> 1) * (low ? 5 : 2.9), t: 0.5 + j * (0.84 / N) }; miss.push(m); em(m.o, d1.copy(U).multiplyScalar(-12), 0.35, 2, 7, T.SMOKE, 0.2, [2, 2, 2]); em(m.o, zero, 0.09, 4, 1.4, T.STAR, 1); if (j % 2 === 0) H.sfx("launch"); }
    for (const m of miss) { const v = (t - m.t) / 0.72; if (v <= 0 || v > 1.25) continue; const k = clamp((1.25 - v) / 0.35); mpos(m, Math.min(v, 1.2), o1); for (let i = 1; i <= 5; i++) { const q = v - i * 0.07; if (q < 0) break; mpos(m, q, a4); const e = 1 - (i - 1) / 5; a1.copy(o1); a2.copy(a4); L(a1, a2, 0.85 * e, 0.55 * e, 0.95 * e * k, 0, i < 3 ? [4.4, 2.6, 1] : [1.6, 0.9, 0.5]); o1.copy(a2); } mpos(m, v, o1); dot(o1, 0.9, 2 * k, [4, 3, 1.6]); if (Rn() < dt * (low ? 8 : 16)) em(o1, zero, 0.8, 0.9, 3.4, T.SMOKE, 0.13, [2, 1.9, 1.8]); }
    // 停一拍，然后一起砸下来
    if (at(1.72)) H.sfx("beat"); const T0 = f - 0.34, per = clamp(Math.round((low ? 14 : 24) / Math.max(1, n)), 1, 5); if (at(T0)) H.sfx("fall"); if (t > T0 && t < f) { const v = (t - T0) / 0.34; for (let i = 0; i < n; i++) { pos(i, o1); const z = kd(o1), h = 210 * z * (1 - v * v); for (let q = 0; q < per; q++) { const an = q * 2.4 + i, r = (q ? 2.2 + 3.4 * (1 - v) : 0) * z; a1.copy(o1).addScaledVector(R, Math.cos(an) * r).addScaledVector(F, Math.sin(an) * r).addScaledVector(U, h + q * 7 * (1 - v)); a2.copy(a1).addScaledVector(U, (46 * v + 10) * z); L(a2, a1, 0.15, (q ? 0.9 : 1.7) * z, 1.5, 0); } } }
    if (at(f)) { ends = A.map((_, i) => pos(i, new V())); ends.forEach((p, i) => { if (i) { const z = kd(p); i < 4 ? fx.boom(p, 0.85 * z) : fx.hit(p, [3, 1.8, 0.6], 1.6 * z); if (i < 6) ringOut(p, 15 * z, 0.45, 0.4); H.sfx("erupt", p); } }); big(ends[0], H, 1.8); }
    if (t >= f && t < f + 0.52 && ends.length) { const x = (t - f) / 0.52, k = (1 - x) * (Rn() < 0.25 ? 0.45 : 1), c = [3.4, 3, 2.2], z0 = kd(ends[0]); a4.copy(ends[0]).addScaledVector(U, 230 * z0); zig(a4.clone(), ends[0], 2.8 * k * z0, 0.9 * k, 7 * z0, c); for (let i = 1; i < ends.length; i++) { if (i % 2 === (Math.floor(t * 40) & 1) || ends.length < 5) zig(ends[i - 1], ends[i], 0.8 * k * z0, 0.8 * k, 4.5 * z0, c); if (i < 6) { const z = kd(ends[i]); a4.copy(ends[i]).addScaledVector(U, 150 * z); zig(a4.clone(), ends[i], 1.0 * k * z, 0.6 * k, 5 * z, c); } } }
  }

  Object.assign(X, {
    /** fr = { O, F, R, U }，A = [{ get(out), r }]，ps = plan() 的结果，floor(x, z) = 地面高度（太空没有） */
    start(o) { ({ O, F, R, U } = o.fr); A = o.A; S = o.ps; gy = o.floor || null; X.id = o.id; col = COL[o.id]; far = 60; for (const q of A) far = Math.max(far, q.get(a1).distanceTo(O)); X.on = true; X.t = pt = 0; ends = []; scar = []; scar.a = S.a0 + 0.05; miss = []; shots = 0; X.elv = 0; X.aim.copy(F); X.aiming = false; },
    /** t = 开始后多少秒（游戏内的时间） */
    step(t, dt, H) { if (!X.on) return; pt = X.t; X.t = t; if (dt > 0) { const k = 0.55 * X.dim; if (k > 0.02) { a1.copy(O).addScaledVector(F, -16).addScaledVector(U, 12).addScaledVector(R, 10); fx.flash(a1, [0.5 + col[0] * 0.3, 0.5 + col[1] * 0.3, 0.5 + col[2] * 0.3], 60, 0.06, k); } } if (dt > 0) (X.id === "lan" ? lan : X.id === "sui" ? sui : ting)(t, dt, H); X.dim = sm(t / 0.35) * (t < S.fin ? 1 : clamp(1.15 - (t - S.fin) / 0.6)); if (t >= LEN) X.stop(); },
    stop() { X.on = false; X.dim = 0; X.aiming = false; },
    /** 开场预热时用：什么都不画 */
    get fin() { return S ? S.fin : 0; },
  }); return X;
}

/** 镜头位置：在身后偏一侧、略高，挑一个没被石头挡住、看得见最多目标的角度。ray(p, d, L) = 打到石头的距离 */
/** 起手先滑到位：带着原来的速度平滑停下；大家伙贴在脸上就顺势往后退开。u 0→1 */
export const SLIDE = 0.42, slide = (a, v, b, u, o) => { const w = 1 - u, h1 = u * w * w * SLIDE, h0 = w * w * (1 + 2 * u), h2 = 1 - h0; return o.set(a.x * h0 + v.x * h1 + b.x * h2, a.y * h0 + v.y * h1 + b.y * h2, a.z * h0 + v.z * h1 + b.z * h2); };
export function stage(fr, P, ray, { id = "ting", port = false } = {}) {
  let [side, back] = { lan: [9, 41], sui: [30, 34], ting: [17, 39] }[id]; /* 澜居中看圆阵，燧靠侧面看横扫，霆偏一点看弹道 */
  let b = null; const p = new V(), d = new V(), q = new V(), l = new V(); if (port) back *= 1.16; const far = P.length ? clamp(P.reduce((s, x) => s + x.distanceTo(fr.O), 0) / P.length, 70, 200) : 110;
  const wt = P.map((_, i) => (i ? 1 : 2.5)), W = wt.reduce((a, c) => a + c, 0); /* 主目标最要紧 */
  for (const wd of [1, 1.6, 2.4]) for (const s of [1, -1]) for (const [h, bk] of [[9, 1], [17, 1], [27, 0.92], [9, 0.72], [20, 0.62]]) {
    p.copy(fr.O).addScaledVector(fr.R, s * wd * (port ? side * 0.35 : side)).addScaledVector(fr.F, -back * bk).addScaledVector(fr.U, h); let sc = (s > 0 ? 0.6 : 0) - (wd - 1) * (id === "lan" ? 0.9 : 2) - (1 - bk) * 3 - Math.abs(h - 13) * 0.05;
    if (ray) { d.copy(p).sub(fr.O); const L = d.length(); d.divideScalar(L); const r = ray(fr.O, d, L + 2); if (r < L + 1.5) sc -= 5 + (L - r) * 0.12; for (let i = 0; i < P.length; i++) { const x = P[i]; d.copy(x).sub(p); const m = d.length(); d.divideScalar(m); if (d.dot(fr.F) > 0.6 && ray(p, d, m - 5) >= m - 6) sc += (5 * wt[i]) / W; q.copy(fr.O).sub(p).normalize(); if (q.dot(d) > 0.975) sc -= (5 * wt[i]) / W; /* 被自己的机体挡住了 */ } }
    if (!b || sc > b.sc) b = { sc, p: p.clone(), h };
  }
  l.copy(fr.O).addScaledVector(fr.F, far * 0.62).addScaledVector(fr.U, 3 + (port ? 4 : 0)); q.copy(l).sub(b.p).normalize(); return { p: b.p, d: q.clone(), fov: port ? 66 : 56 };
}

/** 往哪边放：尽量朝着人最多的方向，但不为了多打一两个就大转身。L = [{ a: 相对当前朝向的角度, w }] */
export function facing(L, wide = 0.7) {
  let b = 0, bs = -1e9; for (const c of [0, ...L.map((x) => x.a)]) { let s = -Math.abs(c) * 0.9; for (const x of L) { let d = Math.abs(x.a - c); if (d > Math.PI) d = 6.2832 - d; if (d < wide) s += x.w * (1 - 0.35 * d / wide); } if (s > bs) { bs = s; b = c; } } return b;
}
