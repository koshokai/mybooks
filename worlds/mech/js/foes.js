/*
 * 失控的旧时代清淤机械
 * 哨母 jelly：绕着你飞，蓄光后三连发；锈蟹 crab：炮塔曲射（红圈预警）、近身钳击；掘海者 boss：四条腿的移动矿山
 * 所有攻击都有看得见的预警，躲得开。
 */
import * as THREE from "three";
import { createRig } from "./lan.js";

const V = THREE.Vector3, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
const t1 = new V(), t2 = new V(), t3 = new V();

export class Foe {
  constructor(G, type, model, o, rig) {
    this.G = G; this.type = type; this.rig = rig || createRig(model, { physical: false, dirt: 0.6, wearK: 0.8, glow: 3.4 }); this.o = o; this.g = this.rig.group; this.g.visible = false; this.p = this.g.position; this.v = new V(); this.on = false; this.spheres = o.spheres; if (!rig) G.scene.add(this.g); this.rig.mesh.receiveShadow = false;
    this.w = o.spheres.map(() => new V()); this.name = o.name; this.r = o.r; this.aim = new V(); this.big = !!o.big;
  }
  spawn(x, y, z, yaw = 0, opt = {}) { this.on = true; this.dead = false; this.opt = opt; this.elite = !!opt.elite; this.hp = this.max = this.o.hp * (this.G.hard || 1) * (this.G.foeK || 1) * (opt.hpK || 1) * (this.elite ? 1.8 : 1); this.p.set(x, y, z); this.v.set(0, 0, 0); this.yaw = yaw; this.g.rotation.set(0, yaw, 0); this.g.visible = true; this.k = opt.k || 1; this.g.scale.setScalar(this.k); this.t = 0; this.st = "in"; this.stT = 0; this.cd = rr(1.5, 3.5); this.fl = 0; this.kx = 0; this.kz = 0; this.poise = 0; this.rig.shared.uFlash.value = 0; this.rig.shared.uScan.value = 999; this.init && this.init(); return this; }
  set(s) { this.st = s; this.stT = 0; this.did = 0; }
  center(out = new V()) { return out.copy(this.w[0]); }
  upd() { this.g.updateMatrixWorld(true); this.spheres.forEach((s, i) => (s.b ? this.rig.bones[s.b].localToWorld(this.w[i].set(...s.o)) : this.g.localToWorld(this.w[i].set(...s.o)))); }
  /** 返回被打中的球（下标）或 -1 */
  hitSeg(a, b, r = 0) { let best = -1, bt = 2; t1.subVectors(b, a); const l2 = Math.max(1e-6, t1.lengthSq()); for (let i = 0; i < this.w.length; i++) { const s = this.spheres[i]; if (s.off) continue; const t = clamp(t2.subVectors(this.w[i], a).dot(t1) / l2, 0, 1); if (t3.copy(a).addScaledVector(t1, t).distanceTo(this.w[i]) < s.r * this.k + r && t < bt) { bt = t; best = i; } } this.ht = bt; return best; }
  damage(d, p, dir, melee) {
    if (!this.on || this.dead) return 0; const G = this.G; if (d < 5000) { d *= G.dmgK * G.dealK * G.X.out(); if (R() < G.crit + (G.pl.awake > 0 && G.U.id === "ting" ? 0.25 : 0)) { d *= 1.8; this.crit = 1; } } this.hp -= d; this.fl = melee ? 0.9 : 0.35; if (dir) { this.kx += dir.x * d * this.o.kb; this.kz += dir.z * d * this.o.kb; }
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.die(melee); } return d;
  }
  base(dt) { this.t += dt; this.stT += dt; this.cd -= dt * ((this.G.aggr || 1) - 1); this.fl = Math.max(0, this.fl - dt * 5); this.rig.shared.uFlash.value = Math.min(this.big ? 0.16 : 0.42, this.fl); this.p.x += this.kx * dt; this.p.z += this.kz * dt; this.kx *= Math.exp(-dt * 6); this.kz *= Math.exp(-dt * 6); }
  gone() { this.on = false; this.g.visible = false; }
}

class Jelly extends Foe {
  init() { this.a = R() * 6.28; this.R0 = rr(36, 60); this.H = rr(11, 24); this.dirS = R() < 0.5 ? 1 : -1; this.shots = 0; this.sp = rr(0.24, 0.46); }
  update(dt) {
    this.base(dt); const G = this.G, P = G.pl, B = this.rig.bones; this.a += this.dirS * this.sp * dt;
    const tx = P.p.x + Math.cos(this.a) * this.R0, tz = P.p.z + Math.sin(this.a) * this.R0, ty = Math.max(12, P.p.y * 0.7) + this.H + Math.sin(this.t * 1.1 + this.a) * 2.5;
    const top = G.world.floor(this.p.x, this.p.z, 999, 7); const ay = top < 34 && this.p.y < top + 7 ? top + 12 : ty; /* 矮房子从上面过，高楼绕着走 */
    const k = this.st === "in" ? 0.8 : 1.3; t1.set((tx - this.p.x) * k, (ay - this.p.y) * 1.4, (tz - this.p.z) * k); const m = this.st === "in" ? 66 : 44; if (t1.length() > m) t1.setLength(m); this.v.lerp(t1, 1 - Math.exp(-dt * 1.8)); this.p.addScaledVector(this.v, dt); if (G.world.push(this.p, 5, this.p.y - 3, 6) && R() < dt * 2) this.dirS *= -1; if (this.p.distanceTo(P.p) < 100 && this.st === "in") this.set("fly");
    this.yaw = Math.atan2(P.p.x - this.p.x, P.p.z - this.p.z); const lv = t2.copy(this.v).applyAxisAngle(t3.set(0, 1, 0), -this.yaw); this.g.rotation.set(clamp(lv.z * 0.018, -0.4, 0.4), this.yaw, clamp(-lv.x * 0.02, -0.45, 0.45), "YXZ"); B.body.scale.y = 1 + Math.sin(this.t * 3.2) * 0.03;
    let gl = 0.55 + Math.sin(this.t * 4) * 0.1; this.cd -= dt;
    if (this.st === "fly" && this.cd <= 0 && G.canAttack()) { this.set("charge"); G.sfx("charge", this.p, 0.5); }
    if (this.st === "charge") { gl = 0.6 + this.stT * 2.6; if (this.stT > 0.8) { this.set("fire"); this.shots = 0; } }
    if (this.st === "fire") { gl = 2.4; if (this.stT > this.shots * 0.2) { this.shots++; const o = this.w[0].clone(); o.y -= 1; const L = G.lead(o, 74, 0.75), fan = this.elite || G.aggr > 1.3 ? [-0.13, 0, 0.13] : this.shots % 2 ? [0] : [-0.1, 0.1]; for (const a of fan) G.enemyShot(o, a ? L.clone().applyAxisAngle(t3.set(0, 1, 0), a) : L, 74, 1.1, 34, [4.6, 0.8, 0.25]); G.sfx("eshot", this.p, 0.5); } if (this.shots >= 4) { this.set("fly"); this.cd = rr(2.0, 3.6); this.R0 = rr(32, 60); if (R() < 0.5) this.dirS *= -1; } }
    this.rig.setGlow(gl); if (R() < dt * 14) G.fx.emit(this.p.x + rr(-1, 1), this.p.y - 1.5, this.p.z + rr(-1, 1), 0, -7, 0, 0.5, 0.5, 1.4, 0, 1.4, 0.45, 0.15); this.upd();
  }
  die(m) { const G = this.G, c = this.w[0]; G.fx.boom(c, m ? 1.25 : 1.1); G.fx.debris(c, 9, 24); G.sfx("boom", c, 0.8); G.shake(0.35, c); G.onKill(this); this.gone(); }
}

class Crab extends Foe {
  init() { this.w0 = 0; this.shots = 0; this.tyaw = 0; this.g.position.y = -4; }
  update(dt) {
    this.base(dt); const kk = this.k || 1, G = this.G, P = G.pl, B = this.rig.bones, dx = P.p.x - this.p.x, dz = P.p.z - this.p.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz); this.p.y += (0 - this.p.y) * (1 - Math.exp(-dt * 2));
    let sp = 0; this.cd -= dt; let gl = 0.6;
    if (this.st === "in" && this.stT > 1.0) this.set("walk");
    if (this.st === "walk") {
      sp = d > 60 ? 34 : d < 30 * kk ? (d < 24 * kk ? 0 : 12) : 13; const da = wrap(want - this.yaw); this.yaw += clamp(da, -1.6 * dt, 1.6 * dt);
      if (this.cd <= 0 && G.canAttack()) { if (d < 27 * kk && P.p.y < 8 * kk) { this.set("claw"); G.fx.marker(t1.set(P.p.x, 0, P.p.z), 9 * kk, 0.85); this.tx = P.p.x; this.tz = P.p.z; G.sfx("servo", this.p, 0.8); } else if (d > 34 * kk && d < 130 && R() < 0.5) { this.set("rush"); G.sfx("spin", this.p, 0.8); G.threat(this.p); } else if (d < 170) { this.set("mortar"); this.shots = 0; } else this.cd = 1; }
    }
    let arm = 0, pinch = Math.sin(this.t * 2) * 0.08 + 0.1, dip = 0;
    if (this.st === "claw") { const k = this.stT / 0.85; arm = k < 1 ? -0.85 * sm(k) : 0.55; pinch = k < 1 ? 0.55 : 0; gl = 1.8; dip = k < 1 ? 0.8 * sm(k) : -0.6; if (k >= 1 && !this.did) { this.did = 1; this.kx += Math.sin(this.yaw) * 60; this.kz += Math.cos(this.yaw) * 60; t1.set(this.tx, 0, this.tz); G.fx.splash(t1, 1.7); G.shake(0.7, t1); G.sfx("slam", t1, 1); G.area(t1, 10 * kk, 95, 8 * kk); } if (this.stT > 1.5) { this.set("walk"); this.cd = rr(1.6, 2.6); } }
    if (this.st === "rush") { // 冲锋：压低身子蓄 0.6 秒，然后贴着水面撞过来
      if (this.stT < 0.6) { this.yaw += clamp(wrap(want - this.yaw), -3 * dt, 3 * dt); dip = 1.1; arm = -0.6; gl = 1 + this.stT * 5; const e = t2.set(this.p.x + Math.sin(this.yaw) * 95, 1.7, this.p.z + Math.cos(this.yaw) * 95); G.fx.line(t1.set(this.p.x, 1.7, this.p.z), e, 7 * kk, 7 * kk, 0.8, 0.12, 0.05, 0); } else { sp = 74; dip = 0.7; arm = -0.75; pinch = 0.5; gl = 3; this.yaw += clamp(wrap(want - this.yaw), -0.35 * dt, 0.35 * dt); if (R() < dt * 50) G.fx.splash(t1.set(this.p.x + rr(-4, 4), 0, this.p.z + rr(-4, 4)), 0.8); if (!this.did && d < 12 * kk && P.p.y < 9 * kk) { this.did = 1; G.hurt(80, this.p, 1.2); } if (this.stT > 1.75 || (d < 9 && this.did)) { this.set("walk"); this.cd = rr(1, 2); } } }
    if (this.st === "mortar") { gl = 1.3; if (this.stT > 0.45 + this.shots * 0.22) { this.shots++; this.did = 0.22; const o = this.rig.bones.turret.localToWorld(new V(0, 1.4, 4.0)); const T = 1.5, q = new V(P.p.x + P.v.x * T * (this.shots % 2 ? 0.75 : 0.35) + rr(-7, 7), 0.8, P.p.z + P.v.z * T * (this.shots % 2 ? 0.75 : 0.35) + rr(-7, 7)); G.mortar(o, q, T, 8.5, 60); G.fx.hit(o, [3.5, 1.4, 0.4], 1.1); G.sfx("mortar", this.p, 0.8); if (this.shots >= 5) { this.set("walk"); this.cd = rr(2.2, 3.8); } } }
    this.p.x += Math.sin(this.yaw) * sp * dt; this.p.z += Math.cos(this.yaw) * sp * dt; G.world.push(this.p, 6 * Math.min(1.7, kk), 4); this.w0 += sp * dt * 0.62 + (this.st === "walk" ? Math.abs(wrap(want - this.yaw)) * dt * 2 : 0);
    if (sp > 1 && R() < dt * 9) G.fx.spray(this.p, Math.sin(this.yaw) * 10, Math.cos(this.yaw) * 10, 0.7); if (sp > 1 && G.fx.ripples && R() < dt * 10) G.fx.ripples.drop(this.p.x, this.p.z, 3, -0.16);
    this.g.rotation.y = this.yaw; B.body.position.y = B.body.userData.rest.y + Math.sin(this.w0 * 2) * 0.16 - dip; B.body.rotation.set(Math.cos(this.w0 * 2) * 0.02 + dip * 0.12, 0, Math.sin(this.w0) * 0.025);
    for (const s of ["L", "R"]) { const sx = s === "L" ? 1 : -1; for (let i = 0; i < 3; i++) { const ph = this.w0 + i * PI + (s === "R" ? PI : 0) + i * 0.4, up = Math.max(0, Math.sin(ph)); B[`legA${i}.${s}`].rotation.set(0, Math.cos(ph) * 0.28 * sx, sx * up * 0.32); B[`legB${i}.${s}`].rotation.z = -sx * up * 0.25; } B[`arm.${s}`].rotation.set(arm, 0, 0); B[`claw.${s}`].rotation.set(-arm * 0.5, 0, 0); B[`pinch.${s}`].rotation.set(0, 0, sx * pinch); }
    this.tyaw += clamp(wrap(want - this.yaw - this.tyaw), -1.6 * dt, 1.6 * dt); this.did = this.st === "mortar" ? Math.max(0, this.did - dt) : this.did; B.turret.rotation.y = this.tyaw; B.turret.position.z = B.turret.userData.rest.z - (this.st === "mortar" ? this.did * 2.2 : 0); this.rig.setGlow(gl); this.upd();
  }
  die(m) { const G = this.G, c = this.w[0].clone(); G.fx.boom(c, 1.7); G.later(0.16, () => G.fx.boom(c.clone().add(t1.set(rr(-3, 3), 2, rr(-3, 3))), 1.2)); G.fx.debris(c, 16, 30); G.sfx("boom2", c, 1); G.shake(0.7, c); G.onKill(this); this.gone(); }
}

class Boss extends Foe {
  init() { this.w0 = 0; this.phase = 1; this.wheel = 0; this.wv = 0.4; this.arm = { r1: [0, 0, 0], r2: [0, 0, 0], l1: [0, 0, 0], l2: [0, 0, 0] }; this.body = [0, 0, 0, 0]; this.last = ""; this.poise = 0; this.laser = 0; this.steam = 0; this.weak = 0; this.set("idle"); }
  pose(o, dt, k) { const e = 1 - Math.exp(-dt * k); for (const n in this.arm) { const a = this.arm[n], b = o[n] || [0, 0, 0]; for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * e; } const b = o.body || [0, 0, 0, 0]; for (let i = 0; i < 4; i++) this.body[i] += (b[i] - this.body[i]) * e; }
  damage(d, p, dir, melee) { const r = super.damage(d, p, null, melee); if (r && !this.dead) { this.poise += d; if (this.poise > this.max * 0.24 && this.st !== "down" && this.st !== "idle") { this.poise = 0; this.set("down"); this.G.onBreak(this); } if (this.phase === 1 && this.hp < this.max * 0.5) { this.phase = 2; this.set("roar"); this.G.onPhase(this); } } return r; }
  update(dt) {
    this.base(dt); const G = this.G, P = G.pl, B = this.rig.bones, dx = P.p.x - this.p.x, dz = P.p.z - this.p.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), da = wrap(want - this.yaw), F = this.phase === 2 ? 1.28 : 1; let sp = 0, turn = 0, tw = 0.6, gl = 0.75, weak = 0, k = 5, ps = { r1: [0.05 + Math.sin(this.t * 0.9) * 0.03, 0, 0], l1: [0.02 + Math.sin(this.t * 0.8 + 1) * 0.03, 0, 0], body: [0, 0, 0, Math.sin(this.t * 1.1) * 0.12] };
    const T = this.stT * F; this.cd -= dt * F;
    switch (this.st) {
      case "idle": break;
      case "stalk": sp = d > 52 ? 10 * F : d < 34 ? -4 : 2.5; turn = 0.62 * F; if (this.cd <= 0 && G.canAttack(true)) this.choose(d, Math.abs(da)); break;
      case "sweep": // 斗轮横扫
        if (T < 1.05) { ps.r1 = [0.1, -1.05, -0.25]; ps.r2 = [0, -0.55, 0]; ps.body = [0.05, -0.55, 0, -0.8]; tw = 9; gl = 1.6; turn = 0.5; k = 4; if (!this.did) { this.did = 1; G.sfx("spin", this.p, 1); G.warn("斗轮横扫 —— 跳起来！"); } }
        else if (T < 1.62) { ps.r1 = [0.38, 0.95, 0.1]; ps.r2 = [0.1, 0.5, 0]; ps.body = [0.12, 0.85, 0, -1.6]; tw = 14; k = 13; if (this.did === 1 && T > 1.14) { this.did = 2; G.sfx("whoosh", this.p, 1); }
          if (this.did === 2 && T > 1.2) { const a = Math.abs(wrap(want - this.yaw)); if (d < 40 && a < 1.5 && P.p.y < 11) { this.did = 3; G.hurt(150, this.p, 1); } const c = B.wheel.localToWorld(t2.set(0, -3, 0)); if (R() < 0.7) { G.fx.splash(t3.set(c.x, 0, c.z), 0.9); G.fx.spark(c, 8, 40, [4.5, 1.8, 0.4]); } G.shake(0.25, this.p); } }
        else { ps.r1 = [0.38, 0.95, 0.1]; ps.body = [0.12, 0.6, 0, -1]; tw = 4; k = 3; if (T > 2.0) this.vent(); } break;
      case "slam": { // 巨钳砸水：红圈 + 扩散浪
        if (!this.did) { this.did = 1; this.tx = P.p.x + P.v.x * 0.3; this.tz = P.p.z + P.v.z * 0.3; G.fx.marker(t1.set(this.tx, 0, this.tz), 15, 1.15 / F); G.sfx("servo", this.p, 1); }
        if (T < 1.15) { ps.l1 = [-1.25, -0.25, 0.1]; ps.l2 = [-0.35, 0, 0]; ps.body = [-0.12, 0.35, 0, 0.6]; turn = 0.9; gl = 1.5; k = 4.5; } else { ps.l1 = [0.62, -0.25, 0]; ps.l2 = [0.35, 0, 0]; ps.body = [0.28, -0.15, 0, -2.2]; k = 15; if (this.did === 1 && T > 1.24) { this.did = 2; t1.set(this.tx, 0, this.tz); G.fx.splash(t1, 3.2); G.fx.boom(t2.set(this.tx, 2, this.tz), 1.3, [1.2, 0.5, 0.2]); G.shake(1.2, t1); G.sfx("slam", t1, 1.2); G.area(t1, 15, 140, 9); G.wave(t1, 95, 34, 70); } }
        if (T > 2.1) this.vent(); break; }
      case "missile": ps.body = [0.22, 0, 0, -0.6]; gl = 1.4; turn = 0.3; { const n = this.phase === 2 ? 16 : 11; if (!this.did) { G.sfx("servo", this.p, 1); G.warn("导弹来袭 —— 按住推进甩开它"); } if (T > 0.7 + this.did * 0.085 && this.did < n) { const s = this.did % 2 ? 1 : -1, o = B.upper.localToWorld(t2.set(s * rr(2.4, 4.6), 8.4, -2.6)); G.missile(o.clone(), t3.set(s * rr(4, 16), rr(30, 44), rr(-14, 8)).applyAxisAngle(t1.set(0, 1, 0), this.yaw).clone()); this.did++; G.sfx("missile", this.p, 0.6); } if (!this.did) this.did = 0.0001; if (this.did >= n && T > 0.7 + n * 0.085 + 0.7) this.vent(); } break;
      case "charge": if (T < 1.1) { ps.body = [0.2, 0, 0, -1.4]; ps.r1 = [-0.3, 0.45, 0.2]; turn = 1.3; tw = 10; gl = 1.8; if (!this.did) { this.did = 1; G.sfx("spin", this.p, 1); G.warn("它要冲过来了 —— 横向闪开！"); } } else if (T < 2.7) { sp = 58; ps.body = [0.3, 0, 0, -1.0]; ps.r1 = [0.15, 0.45, 0.2]; tw = 14; turn = 0.22; G.shake(0.16, this.p); if (R() < dt * 40) G.fx.splash(t1.set(this.p.x + rr(-9, 9), 0, this.p.z + rr(-9, 9)), 1.1); if (this.did === 1 && d < 17 && P.p.y < 18) { this.did = 2; G.hurt(170, this.p, 1.6); } } else { ps.body = [0.1, 0, 0, -1]; if (T > 3.2) this.vent(); } break;
      case "laser": { // 双眼激光横扫，可以躲在楼后面或跳过去
        const T0 = 1.35, D = 1.9; if (!this.did) { this.did = 1; G.sfx("charge", this.p, 1.2); this.ls = R() < 0.5 ? 1 : -1; G.warn("高能反应 —— 躲到石头后面，或者跳过去"); } ps.body = [0.1, 0, 0, 0.4]; if (T < T0) { gl = 1 + T * 3; turn = 1.2; this.la = this.yaw - this.ls * 0.75; } else if (T < T0 + D) { gl = 4; const u = (T - T0) / D, a = this.la + this.ls * 1.5 * u; this.laser = 1; const o = B.upper.localToWorld(new V(0, 4.0, 6.6)); const e = new V(o.x + Math.sin(a) * 260, 2.2, o.z + Math.cos(a) * 260); G.beam(o, e, 1.7, 9); ps.body = [0.1, wrap(a - this.yaw) * 0.8, 0, 0.4]; } else { this.laser = 0; this.vent(); } break; }
      case "vent": weak = 1; ps.body = [0.10, 0, 0, -1.5]; ps.r1 = [0.3, 0, 0]; ps.l1 = [0.25, 0, 0]; gl = 0.45; turn = 0.2; this.steam += dt; if (this.steam > 0.05) { this.steam = 0; const s = R() < 0.5 ? 1 : -1, o = B.upper.localToWorld(t2.set(s * 7, 3.8, -0.9)); G.fx.emit(o.x, o.y, o.z, s * Math.cos(this.yaw) * 9, 9, -s * Math.sin(this.yaw) * 9, 1.6, 1.4, 5.5, 7, 0.9, 0.82, 0.8, { drag: 1.5 }); } if (T > (this.phase === 2 ? 2.2 : 2.8)) { this.set("stalk"); this.cd = rr(0.9, 1.8); } break;
      case "down": weak = 1; ps.body = [0.34, 0.15, 0.12, -4.4]; ps.r1 = [0.55, 0, 0]; ps.l1 = [0.5, 0, 0]; gl = 0.25 + (R() < 0.2 ? 0.8 : 0); tw = 0.1; k = 6; if (this.stT < 0.1) G.shake(0.6, this.p); if (R() < dt * 16) G.fx.spark(B.upper.localToWorld(t2.set(rr(-6, 6), rr(0, 7), rr(-2, 5))), 6, 26, [4, 2, 0.6]); if (this.stT > 5.2) { this.set("stalk"); this.cd = 0.8; } break;
      case "roar": ps.body = [-0.22, Math.sin(this.stT * 30) * 0.03, 0, 1.4]; ps.r1 = [-0.7, -0.6, 0]; ps.l1 = [-0.7, 0.6, 0]; gl = 3; tw = 16; if (this.stT > 0.25 && !this.did) { this.did = 1; G.fx.ball(this.w[0], 6, 56, 0.8, [1.6, 0.5, 0.18], 0.8); G.shake(1, this.p); G.sfx("roar", this.p, 1.2); G.wave(t1.copy(this.p), 80, 40, 0); } if (this.stT > 2.0) { this.set("stalk"); this.cd = 0.4; } break;
      case "dying": weak = 1; gl = R() < 0.5 ? 0.1 : 2; ps.body = [0.3 + this.stT * 0.05, 0, 0.1, -3 - this.stT * 1.4]; ps.r1 = [0.6, 0, 0]; ps.l1 = [0.6, 0, 0]; tw = 0; k = 3; break;
    }
    if (this.st !== "laser") this.laser = 0;
    this.yaw += clamp(da, -turn * dt, turn * dt); this.p.x += Math.sin(this.yaw) * sp * dt; this.p.z += Math.cos(this.yaw) * sp * dt; const lim = Math.hypot(this.p.x, this.p.z); if (lim > 300) { this.p.x *= 300 / lim; this.p.z *= 300 / lim; } G.world.push(this.p, 13, 4);
    const ow = this.w0; this.w0 += (Math.abs(sp) * 0.085 + turn * Math.min(1, Math.abs(da) * 2) * 0.9) * dt; if (Math.floor(ow / PI) !== Math.floor(this.w0 / PI)) { G.sfx("bigstep", this.p, 0.8); G.shake(0.32, this.p); for (const q of [[10.6, 6.6], [-10.6, 6.6], [10.6, -6.8], [-10.6, -6.8]]) if (R() < 0.5) G.fx.splash(this.g.localToWorld(t1.set(q[0], 0, q[1])), 0.8); }
    this.pose(ps, dt, k); this.wv += (tw - this.wv) * (1 - Math.exp(-dt * 3)); this.wheel += this.wv * dt; this.g.rotation.y = this.yaw; const b = this.body, A = this.arm;
    B.body.position.y = B.body.userData.rest.y + b[3] + Math.sin(this.w0 * 2) * 0.35; B.body.rotation.set(b[0] * 0.35, 0, b[2] + Math.sin(this.w0) * 0.02); B.upper.rotation.set(b[0] * 0.65, b[1], 0); B.armR1.rotation.set(...A.r1); B.armR2.rotation.set(...A.r2); B.armL1.rotation.set(...A.l1); B.armL2.rotation.set(...A.l2); B.wheel.rotation.x = this.wheel; const cl = this.st === "slam" && T < 1.15 ? 0.45 : 0.12; B.clawU.rotation.x = -cl; B.clawD.rotation.x = cl;
    for (const s of ["L", "R"]) { const sx = s === "L" ? 1 : -1; for (let i = 0; i < 2; i++) { const ph = this.w0 + (i ? PI : 0) + (s === "R" ? PI : 0), up = Math.max(0, Math.sin(ph)) * Math.min(1, Math.abs(sp) / 6 + 0.35); B[`legA${i}.${s}`].rotation.set(0, Math.cos(ph) * 0.14 * sx, sx * (up * 0.16 - b[3] * 0.055)); B[`legB${i}.${s}`].rotation.z = sx * (-up * 0.06 + b[3] * 0.03); B[`legC${i}.${s}`].rotation.z = sx * (-up * 0.10 + b[3] * 0.025); } }
    this.weak += (weak - this.weak) * (1 - Math.exp(-dt * 8)); this.rig.setGlow(gl + this.weak * 1.6 * (0.7 + 0.3 * Math.sin(this.t * 14))); this.upd();
  }
  vent() { this.set("vent"); this.G.sfx("steam", this.p, 1); if (!this.told) { this.told = 1; this.G.say("xi", "它在散热！两侧的炉子亮起来了，打那里，伤害加倍。"); } }
  choose(d, a) { const o = []; if (d < 46) o.push("sweep", "slam"); else o.push("missile", "slam", "charge"); if (d > 70) o.push("missile", "charge"); if (this.phase === 2) o.push("laser", d > 40 ? "laser" : "sweep"); let c = o[Math.floor(R() * o.length)]; if (c === this.last) c = o[Math.floor(R() * o.length)]; this.last = c; this.set(c); }
  die() { this.hp = 1; this.dead = true; this.set("dying"); this.G.onBossDown(this); }
}

export const SPECS = {
  jelly: { C: Jelly, model: "xjelly", name: "哨母", hp: 90, r: 3, kb: 0.4, score: 100, spheres: [{ o: [0, 0.2, 0], r: 3.4 }] },
  crab: { C: Crab, model: "xcrab", name: "锈蟹", hp: 400, r: 6, kb: 0.05, score: 300, tide: 22, spheres: [{ b: "body", o: [0, 1.2, 0], r: 4.4 }, { b: "turret", o: [0, 1.0, 0.6], r: 2.4, mult: 1.5 }] },
  boss: { C: Boss, name: "掘海者", hp: 6400, r: 13, kb: 0, score: 3000, big: 1, body: [9, 24], tide: 40, spheres: [{ b: "upper", o: [0, 3.2, 0], r: 6.2 }, { b: "body", o: [0, -0.5, 0], r: 5.6 }, { b: "upper", o: [7.0, 3.8, -0.9], r: 2.5, weak: 1 }, { b: "upper", o: [-7.0, 3.8, -0.9], r: 2.5, weak: 1 }, { b: "wheel", o: [0, 0, 0], r: 4.6, mult: 0.35 }, { b: "clawU", o: [0, 0, 2], r: 3.0, mult: 0.35 }] },
};
/** 新敌人在自己的模块里调用 register("类型", { C: 类, name, hp, r, kb, score, spheres, model?, big?, body?: [半径, 高], tide? }) */
export const register = (type, spec) => { SPECS[type] = spec; };
export const makeFoe = (G, type, model) => new SPECS[type].C(G, type, model, SPECS[type]);
