/*
 * 剪鳐 ray —— 被「蚀」附身的旧测绘掠海机。蝠鲼的样子，飞得快，绕着你兜大圈。
 * 俯冲扫射：先飞到 120m 外对正，眼缝变亮 + 尖啸 + 水面上一条红线（0.8s），然后沿红线俯冲，机炮在水面上缝出一排弹着点 —— 横向闪开。
 * 深水炸弹：从头顶飞过，沿航向丢一排曲射弹（红圈）—— 垂直于航向走开。
 * 血量 < 35% 拖黑烟、飞得歪歪扭扭；被击落时打着转栽进水里（近战击杀则当场炸开）。
 */
import * as THREE from "three";
import { Foe, register } from "../foes.js";

const V = THREE.Vector3, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI, ex = (dt, k) => 1 - Math.exp(-dt * k);
const t1 = new V(), t2 = new V(), t3 = new V(), UP = new V(0, 1, 0), Z0 = new V();
const TELE = 0.8, SHOTS = 13, GUN = [1.02, -0.8, 3.95];

class Ray extends Foe {
  init() {
    this.sp = 56; this.H = rr(30, 50); this.R0 = rr(85, 125); this.dirS = R() < 0.5 ? 1 : -1; this.wob = R() * 10; this.vy = 0; this.rate = 0; this.roll = 0; this.pitch = 0; this.pS = 0; this.ty = 0; this.flap = R() * 6; this.wa = 0; this.jaw = 0; this.gl = 0.6;
    this.next = R() < 0.6 ? "strafe" : "bomb"; this.cd = rr(2.2, 4.5); this.shots = 0; this.ft = 0; this.ax = 0; this.az = 1; this.qx = this.qy = this.qz = 0; this.lock = 0; this.smk = 0; this.spin = 0; this.cv = this.cv || new V();
    this.g.scale.setScalar(this.elite ? 1.12 : 1); for (const n in this.rig.bones) this.rig.bones[n].rotation.set(0, 0, 0);
  }
  update(dt) {
    this.base(dt); const G = this.G; if (this.st === "crash") return this.crash(dt);
    const P = G.pl, pv = P.v || Z0, hard = G.hard || 1, hk = 1 + (hard - 1) * 0.6, low = this.hp < this.max * 0.35, dx = P.p.x - this.p.x, dz = P.p.z - this.p.z, d = Math.hypot(dx, dz), toP = Math.atan2(dx, dz), lim = (G.R || 440) - 45;
    let want = this.yaw, spT = 52, hT = this.H + Math.max(0, P.p.y - 10) * 0.6, turn = 0.95, gl = 0.6 + Math.sin(this.t * 3 + this.wob) * 0.08, jaw = 0, wa = 0; this.cd -= dt;
    switch (this.st) {
      case "flee": { // 逃跑的信使：沿路线低飞，边逃边往身后丢炸弹；离远了会慢下来，咬太近会猛冲一段
        const L = this.opt.flee, w = L[this.wi = this.wi || 0]; if (!w) { this.esc = 1; hT = 130; spT = 120; if (this.p.y > 110) { this.gone(); return; } break; } want = Math.atan2(w[0] - this.p.x, w[1] - this.p.z); if (Math.hypot(w[0] - this.p.x, w[1] - this.p.z) < 42) this.wi++;
        this.dash = Math.max(-3.2, (this.dash || 0) - dt); if (d < 34 && this.dash < -3) { this.dash = 1.1; G.sfx("screech", this.p, 0.8); } spT = (d > 150 ? 30 : d > 95 ? 40 : this.dash > 0 ? 84 : 50) * G.pace; turn = 1.7; hT = 16 + Math.sin(this.t * 1.3) * 4; gl = 1.8 + Math.sin(this.t * 9) * 0.8; wa = -0.6;
        G.fx.emit(this.p.x + rr(-1, 1), this.p.y, this.p.z + rr(-1, 1), 0, 0, 0, 0.7, 2.6, 0.4, 0, 0.8, 2.6, 3.4); this.ft -= dt; if (this.ft <= 0 && d < 140) { this.ft = 0.75 / G.aggr; const o = this.rig.bones.body.localToWorld(t1.set(0, -1.1, -0.6)); G.mortar(o, t2.set(P.p.x + pv.x * 0.9 + rr(-9, 9), 0.8, P.p.z + pv.z * 0.9 + rr(-9, 9)), 1.15, 8, 45); G.sfx("mortar", this.p, 0.5); } break; }
      case "in": if (this.opt.flee) { this.set("flee"); this.wi = this.esc = 0; break; } want = toP; spT = 60; if (d < 170) this.set("cruise"); break;
      case "cruise": { // 绕着目标兜圈：瞄着圆周上前方的一点飞
        const a = Math.atan2(-dx, -dz) + this.dirS * 0.6; want = Math.atan2(P.p.x + Math.sin(a) * this.R0 - this.p.x, P.p.z + Math.cos(a) * this.R0 - this.p.z); spT = 50 + 6 * Math.sin(this.t * 0.5 + this.wob);
        if (low) { want += Math.sin(this.t * 2.3 + this.wob) * 0.55 + Math.sin(this.t * 5.1) * 0.22; hT += Math.sin(this.t * 1.9 + this.wob) * 7; }
        if (this.cd <= 0 && G.canAttack()) { const k = this.next; this.next = R() < 0.62 ? "strafe" : "bomb"; this.set(k === "strafe" ? "setup" : "bombrun"); } break; }
      case "setup": want = toP + PI + this.dirS * 0.25; spT = 58; if (d > 138 || Math.hypot(this.p.x, this.p.z) > lim || this.stT > 4) this.set("turn"); break; // 拉开距离
      case "turn": want = toP; turn = 1.35; spT = 46; if (Math.abs(wrap(toP - this.yaw)) < 0.14 && (d > 118 || this.stT > 5)) { this.set("tele"); this.lock = 0; G.sfx("screech", this.p, 1); G.sfx("charge", this.p, 0.45); } else if (this.stT > 8) this.back(2); break;
      case "tele": { // 预警：红线先跟着目标，后 0.3s 锁死
        const T = TELE / hk, k = this.stT / T; if (!this.lock) { this.qx = P.p.x + pv.x * 0.25; this.qz = P.p.z + pv.z * 0.25; this.qy = P.p.y; const l = Math.hypot(this.qx - this.p.x, this.qz - this.p.z) || 1; this.ax = (this.qx - this.p.x) / l; this.az = (this.qz - this.p.z) / l; if (this.stT > T - 0.3) this.lock = 1; }
        want = Math.atan2(this.ax, this.az); turn = 1.6; spT = 54; hT = Math.min(hT, this.qy + 36); gl = 0.7 + k * 3.2; jaw = 1; wa = -0.5 * k; this.aimLine(0.5 + k * 0.9); if (k >= 1) { this.set("dive"); this.shots = 0; this.ft = 0; } break; }
      case "dive": { // 沿红线俯冲，弹着点从目标身前 30m 一路缝到身后
        const al = (this.p.x - this.qx) * this.ax + (this.p.z - this.qz) * this.az; want = Math.atan2(this.qx + this.ax * (al + 45) - this.p.x, this.qz + this.az * (al + 45) - this.p.z); turn = 1.2; spT = 62 * hk; gl = 3.2; wa = -1; jaw = 0.6;
        hT = clamp(this.qy + 23 + (-al - 45) * 0.18, this.qy + 23, hT); if (this.shots < SHOTS) this.aimLine(1.1);
        this.ft -= dt; if (al > -86 && this.ft <= 0 && this.shots < SHOTS) { this.ft = 0.075 / hk; const i = this.shots++, s = i % 2 ? 1 : -1, o = this.rig.bones.body.localToWorld(t1.set(s * GUN[0], GUN[1], GUN[2])), u = -30 + i * 4.5;
          t2.set(this.qx + this.ax * u, this.qy + 0.4, this.qz + this.az * u).sub(o).normalize(); G.enemyShot(o, t2, 130, 1.0, 30, [4.6, 1.0, 0.3]); if (this.elite) for (const a of [-0.11, 0.11]) G.enemyShot(o, t3.copy(t2).applyAxisAngle(UP, a), 130, 1.0, 30, [4.6, 1.6, 0.3]);
          G.fx.emit(o.x, o.y, o.z, 0, 0, 0, 0.07, 2.4, 1, 0, 4.5, 1.4, 0.4); if (i % 2 === 0) G.sfx("eshot", this.p, 0.45); }
        if (al > -12 || this.stT > 4) { this.set("pull"); G.sfx("whoosh", this.p, 0.8); } break; }
      case "pull": spT = 60; hT = this.H + 8; wa = 0.8 * (1 - this.stT / 1.3); turn = 0.3; if (this.stT > 1.3) this.back(rr(2.6, 4.6) / hk); break;
      case "bombrun": { // 深水炸弹：对着目标飞，过顶前沿航向丢一排
        const n = this.elite ? 5 : 3; if (!this.did) { want = Math.atan2(dx + pv.x * 0.7, dz + pv.z * 0.7); turn = 1.25; spT = 55; gl = 0.7 + clamp((130 - d) / 80, 0, 1) * 1.6 + (d < 100 ? Math.max(0, Math.sin(this.t * 22)) * 0.9 : 0);
          if (d < 56 && Math.abs(wrap(toP - this.yaw)) < 0.6) { this.did = 1; this.shots = 0; this.stT = 0; this.ax = Math.sin(this.yaw); this.az = Math.cos(this.yaw); this.qx = P.p.x + pv.x * 0.5; this.qz = P.p.z + pv.z * 0.5; G.sfx("lock", this.p, 0.9); } else if (this.stT > 9) this.back(2); }
        else { gl = 2.6; turn = 0.2; spT = 55; if (this.shots < n && this.stT > this.shots * 0.15) { const i = this.shots++, u = (i - (n - 1) / 2) * 10, o = this.rig.bones.body.localToWorld(t1.set(0, -1.1, -0.6)); G.mortar(o, t2.set(this.qx + this.ax * u, 0.8, this.qz + this.az * u), 1.45, 8, 75); G.sfx("mortar", this.p, 0.6); G.fx.hit(o, [3.5, 1.4, 0.4], 0.7); }
          if (this.shots >= n && this.stT > 1.1) this.back(rr(4.5, 7.5) / hk); } break; }
    }
    if (Math.hypot(this.p.x, this.p.z) > lim && (this.st === "cruise" || this.st === "in")) want = Math.atan2(-this.p.x, -this.p.z);
    // 转向 → 压坡度；高度跟随（前方有楼就提前拉高）
    this.sp += (spT - this.sp) * ex(dt, 1.6); this.rate += (clamp(wrap(want - this.yaw) * 2.4, -turn, turn) - this.rate) * ex(dt, 5); this.yaw = wrap(this.yaw + this.rate * dt); const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), w = G.world;
    const top = Math.max(w.floor(this.p.x, this.p.z, 999, 9), w.floor(this.p.x + sy * this.sp * 0.7, this.p.z + cy * this.sp * 0.7, 999, 9), w.floor(this.p.x + sy * this.sp * 1.5, this.p.z + cy * this.sp * 1.5, 999, 9)); if (top > 1) hT = Math.max(hT, top + 11);
    this.vy += (clamp((hT - this.p.y) * 1.5, -26, 30) - this.vy) * ex(dt, 2.6); this.v.set(sy * this.sp, this.vy, cy * this.sp); this.p.addScaledVector(this.v, dt); if (w.push(this.p, 6, this.p.y - 2)) this.vy = Math.max(this.vy, 16);
    const l = Math.hypot(this.p.x, this.p.z), lm = (G.R || 440) - 8; if (l > lm) { this.p.x *= lm / l; this.p.z *= lm / l; } if (this.p.y < 12) this.p.y = 12;
    this.roll += (clamp(-this.rate * 0.82, -1.0, 1.0) + (low ? Math.sin(this.t * 7 + this.wob) * 0.14 : 0) - this.roll) * ex(dt, 3.5); this.pitch += (-Math.atan2(this.vy, this.sp) - this.pitch) * ex(dt, 4); this.g.rotation.set(this.pitch, this.yaw, this.roll, "YXZ");
    if (low) { this.smk -= dt; if (this.smk <= 0) { this.smk = 0.05; const c = this.w[0]; G.fx.emit(c.x + rr(-1, 1), c.y + 0.5, c.z + rr(-1, 1), rr(-2, 2), rr(1, 4), rr(-2, 2), rr(1.2, 2), 1.4, rr(4, 6), 7, 0.2, 0.18, 0.18, { drag: 0.8 }); if (R() < 0.12) G.fx.spark(c, 4, 22, [4, 1.8, 0.5]); } }
    this.pose(dt, wa, jaw, gl); this.upd();
  }
  /** 回到巡航 */
  back(cd) { this.set("cruise"); this.cd = cd; this.dirS = R() < 0.5 ? 1 : -1; this.R0 = rr(85, 125); this.H = rr(30, 50); }
  /** 水面上的瞄准红线（每帧画） */
  aimLine(k) { const G = this.G, y = this.qy + (G.fx.water ?? 0.85) + 0.25, al = (this.p.x - this.qx) * this.ax + (this.p.z - this.qz) * this.az, a = Math.max(al, -140), f = 0.8 + 0.2 * Math.sin(this.t * 40);
    t1.set(this.qx + this.ax * a, y, this.qz + this.az * a); t2.set(this.qx + this.ax * 34, y, this.qz + this.az * 34); G.fx.line(t1, t2, 1.2, 0.5, 2.6 * k * f, 0.22 * k * f, 0.08 * k * f, 0); G.fx.line(t1, t2, 3.6, 2.2, 0.5 * k, 0.04 * k, 0.015 * k, 0); }
  /** 骨骼：翼扑动、尾巴滞后、下颌 */
  pose(dt, wa, jaw, gl) {
    const B = this.rig.bones, e = ex(dt, 5); this.wa += (wa - this.wa) * e; this.jaw += (jaw - this.jaw) * ex(dt, 9); this.gl += (gl - this.gl) * ex(dt, 12); this.flap += dt * (2.6 + this.sp * 0.02 + Math.abs(this.wa) * 2);
    const f1 = Math.sin(this.flap) * 0.09 + this.wa * 0.16 + 0.03, f2 = Math.sin(this.flap - 1.0) * 0.15 + this.wa * 0.26 - 0.04, bk = this.roll * 0.12;
    B["wing.L"].rotation.z = f1 + bk; B["wing.R"].rotation.z = -f1 + bk; B["tip.L"].rotation.z = f2 + bk; B["tip.R"].rotation.z = -f2 + bk; B.jaw.rotation.x = this.jaw * 0.5;
    this.ty += (clamp(-this.rate * 0.42, -0.5, 0.5) - this.ty) * ex(dt, 3); this.pS += (this.pitch - this.pS) * ex(dt, 2.2); const tp = clamp((this.pS - this.pitch) * 0.7, -0.4, 0.4), s = this.t * 3.4 + this.wob;
    B.tail.rotation.set(tp * 0.5 + Math.sin(s * 0.7) * 0.03, this.ty * 0.6 + Math.sin(s) * 0.04, 0); B.tail2.rotation.set(tp * 0.8 + Math.sin(s * 0.7 - 0.8) * 0.05, this.ty * 0.9 + Math.sin(s - 0.9) * 0.08, 0); B.tail3.rotation.set(tp + Math.sin(s * 0.7 - 1.6) * 0.07, this.ty * 1.1 + Math.sin(s - 1.8) * 0.12, 0);
    this.rig.setGlow(this.gl);
  }
  die(melee) {
    const G = this.G, c = this.w[0]; G.onKill(this); if (melee || this.p.y < 8) return this.blow(c, 1.5, false);
    this.set("crash"); this.cv.copy(this.v); this.cv.y = Math.max(this.cv.y, 6); this.spin = (R() < 0.5 ? 1 : -1) * rr(5, 8); G.fx.boom(c, 0.85); G.fx.debris(c, 5, 22); G.sfx("boom", c, 0.8); G.sfx("screech", c, 0.7); G.shake(0.3, c);
  }
  /** 击落：打着转栽下去，撞水或撞楼就炸 */
  crash(dt) {
    const G = this.G, v = this.cv, w = G.world; v.y -= 30 * dt; v.x *= Math.exp(-dt * 0.45); v.z *= Math.exp(-dt * 0.45); this.p.addScaledVector(v, dt); this.roll += this.spin * dt; this.yaw += this.spin * 0.22 * dt; this.pitch += (0.75 - this.pitch) * ex(dt, 1.4); this.g.rotation.set(this.pitch, this.yaw, this.roll, "YXZ");
    this.pose(dt, 0.6, 1, R() < 0.5 ? 0.1 : 2.4); this.upd(); const c = this.w[0]; this.smk -= dt; if (this.smk <= 0) { this.smk = 0.035; G.fx.emit(c.x, c.y, c.z, rr(-2, 2), rr(2, 5), rr(-2, 2), rr(1.2, 2), 1.6, rr(4.5, 7), 7, 0.16, 0.14, 0.14, { drag: 0.8 }); G.fx.emit(c.x, c.y, c.z, v.x * 0.3, v.y * 0.3, v.z * 0.3, 0.35, 2.6, 0.6, 1, 1.6, 0.5, 0.12, { drag: 2 }); }
    const wy = G.fx.water ?? 0.85, wet = this.p.y < wy + 1.2; if (wet || w.floor(this.p.x, this.p.z, this.p.y + 4, 3) > this.p.y - 1.5 || w.push(t1.copy(this.p), 4, this.p.y) || this.stT > 7) { if (wet) c.y = wy + 1.5; this.blow(c, 1.6, wet); }
  }
  blow(c, k, wet) { const G = this.G; G.fx.boom(c, k); if (wet) G.fx.splash(t1.set(c.x, 0, c.z), 2.6); G.fx.debris(c, 12, 28); G.sfx("boom2", c, 1); G.shake(0.6, c); this.gone(); }
}

register("ray", { C: Ray, model: "xray", name: "剪鳐", hp: 150, r: 5, kb: 0.3, score: 160, tide: 12, noPush: true, spheres: [{ o: [0, 0.1, -0.3], r: 3.0 }, { b: "wing.L", o: [1.7, 0, -0.4], r: 2.0 }, { b: "wing.R", o: [-1.7, 0, -0.4], r: 2.0 }] });
