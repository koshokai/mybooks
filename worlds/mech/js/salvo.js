/*
 * 追踪导弹：按住瞄准 → 视野拉近、依次锁定 → 松手齐射
 * 有射程（燃料）、有转弯极限：太远飞不到，太灵活的能躲开。数量 / 追踪 / 射程 / 威力 / 装填全部能改装
 */
import * as THREE from "three";
import { WATER_Y } from "./level.js";
const V = THREE.Vector3, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ex = (dt, k) => 1 - Math.exp(-dt * k);
const a1 = new V(), a2 = new V(), a3 = new V(), UP = new V(0, 1, 0);

export function createSalvo(G, { fx, hud, input, snd, trail }) {
  const pl = G.pl, cam = G.cam, L = []; let t = 0, nt = 0;
  const range = () => G.U.ms.range * (pl.jet ? 1.35 : 1), eye = (o) => o.set(pl.p.x, pl.p.y + 10, pl.p.z);
  const S = {
    list: L, locks: [], aim: false, fired: 0, range,
    reset() { L.length = S.locks.length = 0; t = 0; S.aim = false; pl.mis = G.U.ms.n; pl.misT = 0; G.zoom = 0; },
    /** 下一个该锁谁：在射程和视野里、没被挡、已锁数量少的优先 */
    pick() { let b = null, bs = 1e9; eye(a3); for (const f of G.alive()) { a1.copy(f.w[0]).sub(a3); const d = a1.length(); if (d > range() + f.r) continue; a1.divideScalar(d); a2.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)); const an = a1.angleTo(a2); if (an > (pl.jet ? 0.62 : 0.52)) continue; let n = 0; for (const q of S.locks) if (q.f === f) n++; if (n >= (f.light ? 1 : f.big ? 99 : f.rank ? 5 : 3)) continue; const s = n * 0.34 + an + (f.light ? 0.25 : 0) + d / 1500 - (f === G.target ? 0.2 : 0); if (s >= bs || G.world.ray(a3, a1, d) < d - f.r - 4) continue; bs = s; b = f; } return b; },
    update(dt, ctl) {
      const m = G.U.ms; if (pl.mis < m.n) { pl.misT -= dt * (pl.awake > 0 ? 1.6 : 1); if (pl.misT <= 0) { pl.mis++; pl.misT = m.cd; } }
      const h = ctl && input.held("mis") && pl.mis > 0 && !pl.ult; if (ctl && input.pressed("mis") && pl.mis <= 0) { G.sfx("empty", null, 0.5); hud.toast("导弹装填中", 0.8); }
      if (h) { t += dt; S.aim = t > 0.16; if (S.aim) { for (let i = S.locks.length - 1; i >= 0; i--) { const f = S.locks[i].f; if (!f.on || f.dead || f.passive || f.w[0].distanceTo(pl.p) > range() * 1.12) S.locks.splice(i, 1); } nt -= dt; if (nt <= 0 && S.locks.length < pl.mis) { const f = S.pick(); if (f) { S.locks.push({ f, i: S.locks.length, t: G.time }); nt = 0.085; G.sfx("lock", null, 0.45); if (S.locks.length === pl.mis) G.sfx("tick", null, 0.9); } } } }
      else if (t > 0) { if (ctl) { if (S.locks.length) S.fire(S.locks.map((q) => q.f)); else { let T = G.target; if (!T || !T.on || T.dead) T = S.pick(); if (T && T.on && !T.dead && T.w[0].distanceTo(eye(a3)) < range()) S.fire(T.light || pl.mis < 2 ? [T] : [T, T]); else { hud.toast(T ? "目标不在射程内" : "没有锁定目标", 0.9); G.sfx("empty", null, 0.4); } } } S.locks.length = 0; t = 0; S.aim = false; }
      G.zoom = (G.zoom || 0) + ((S.aim ? 1 : 0) - (G.zoom || 0)) * ex(dt, 8); if (S.aim) pl.aimT = Math.max(pl.aimT, 0.2); S.fly(dt);
    },
    fire(T) { const n = T.length; pl.mis -= n; if (pl.misT <= 0) pl.misT = G.U.ms.cd; S.fired += n; G.sfx(snd("missiles", "missile"), null, 0.9); G.S && G.flap && G.flap(1); T.forEach((f, i) => G.later(i * 0.05, () => { if (G.mode === "play") S.launch(f, i, n); })); },
    launch(f, i, n) {
      const s = i % 2 ? 1 : -1, p = new V(), v = new V(), J = G.J; if (pl.jet) { a2.crossVectors(UP, J.dir).normalize(); p.set(pl.p.x, pl.p.y + 8, pl.p.z).addScaledVector(a2, s * (4 + (i >> 1) * 0.8)); v.copy(pl.v).addScaledVector(a2, s * rr(14, 34)); v.y -= rr(4, 16); } else { G.wing(s, p.set(s * (1 + (i >> 1) * 0.4), 0.3, -0.6)); v.set(s * rr(16, 44), rr(24, 48), -rr(0, 16)).applyAxisAngle(UP, pl.body).add(pl.v); }
      const m = G.U.ms; L.push({ p, v, T: f, t: 0, life: range() / 330 + 2.5, dmg: m.dmg, turn: m.turn, tr: [], sd: R() * 6 }); fx.emit(p.x, p.y, p.z, 0, 0, 0, 0.14, 4, 1, 6, ...G.pc(3)); for (let k = 0; k < 3; k++) fx.emit(p.x, p.y, p.z, -v.x * 0.2 + rr(-6, 6), -v.y * 0.2, -v.z * 0.2 + rr(-6, 6), 0.8, 1.2, 5, 7, 0.8, 0.78, 0.76, { drag: 2 });
    },
    fly(dt) {
      for (let i = L.length - 1; i >= 0; i--) { const s = L[i]; s.t += dt; const T = s.T && s.T.on && !s.T.dead ? s.T : null; a3.copy(s.p); let end = false, hit = null; const dead = s.t > s.life;
        if (T && !dead) T.inc = G.time; if (T && !dead && s.t > 0.2 && !s.lost) { a1.copy(T.w[0]); const d = a1.distanceTo(s.p), far = (s.far ??= d > 190); a1.addScaledVector(T.v, Math.min(far ? 1.4 : 0.7, d / Math.max(260, s.v.length()))); if (far) a1.y += clamp((d - 240) * 0.45, 0, 150); a1.sub(s.p).normalize(); if (far) G.over(s, a1, d, dt); /* 远射：先爬高越过楼顶，再俯冲下去 */ a2.copy(s.v).normalize(); const an = a2.angleTo(a1); if (an > 1e-3) { const ax = new V().crossVectors(a2, a1).normalize(); a2.applyAxisAngle(ax, Math.min(an, s.turn * dt * (d < (far ? 260 : 170) ? 3.6 : s.t < 0.7 ? 2.6 : 1))); } const v0 = s.v.length(), top = far ? 540 : 245; /* 目标在前面就一直加速，不在快打中时刹车；要掉头时才减速 */ s.v.copy(a2).multiplyScalar(an > 0.55 && v0 > 110 ? Math.max(110, v0 - 500 * dt) : Math.max(v0, Math.min(far || d > 110 ? top : 150, v0 + 330 * dt))); a1.set(Math.sin(s.t * 13 + s.sd), Math.cos(s.t * 11 + s.sd), Math.sin(s.t * 9 + s.sd * 2)).multiplyScalar(9 * dt); s.p.add(a1); } else if (dead) s.v.y -= 40 * dt; else if (s.t > 0.2) s.v.setLength(Math.max(s.v.length(), Math.min(245, s.v.length() + 200 * dt)));
        s.p.addScaledVector(s.v, dt); a2.copy(s.v).normalize(); for (const f of G.alive()) { const h = f.hitSeg(a3, s.p, 2.2); if (h >= 0) { hit = f; const sp = f.spheres[h], wk = sp.weak && f.weak > 0.4; a1.copy(a3).lerp(s.p, f.ht); s.p.copy(a1); const D = s.dmg * (sp.weak ? (wk ? 2 : 0.9) : sp.mult || 1); G.dealt(f, f.damage(D, a1.clone(), a2.clone()), a1, true); G.X.mis(f, D); if (!s.mini && G.note) { G.note("mis"); if (f.type === "rival" && f.jet) G.note("jet"); } break; } }
        const D = a3.distanceTo(s.p); if (!hit && (s.p.y < WATER_Y || G.world.ray(a3, a2, D + 0.2) < D)) end = true; if (s.t > s.life + 0.6) end = true; if (hit) end = true;
        if (end) { L.splice(i, 1); fx.boom(s.p, (hit ? 1.05 : 0.7) * clamp(s.p.distanceTo(pl.p) / 400, 1, 2), G.pc(1.1)); if (hit && !s.mini) fx.clang(s.p, a2.negate(), 1.1); G.sfx("boom", s.p, 0.7); G.shake(hit ? 0.42 : 0.3, s.p); if (hit) { G.blast(s.p, 7, s.dmg * 0.35, hit); if (G.U.ms.emp && !s.mini) G.emp(hit); if (G.U.uq.has("pod") && !s.mini) { const N = G.alive().filter((f) => f !== hit && f.w[0].distanceTo(s.p) < 120).slice(0, 2); for (let k = 0; k < 2; k++) L.push({ p: s.p.clone(), v: new V(rr(-1, 1), rr(0.4, 1), rr(-1, 1)).multiplyScalar(70), T: N[k] || (hit.on && !hit.dead ? hit : null), t: 0, life: 1.4, dmg: s.dmg * 0.4, turn: 6, tr: [], sd: R() * 6, mini: 1 }); } } continue; }
        const c = G.pc(2.2); trail(s, 0.8 * clamp(s.p.distanceTo(pl.p) / 160, 1, 6), c, 11); fx.line(s.p, a1.copy(s.p).addScaledVector(s.v, 0.014), 0.9, 0.7, 4, 3.4, 2.4); if (R() < dt * 34) fx.emit(s.p.x, s.p.y, s.p.z, 0, 0, 0, 1.1, 0.8, 3, 7, 0.8, 0.76, 0.74); }
    },
  };
  return S;
}
