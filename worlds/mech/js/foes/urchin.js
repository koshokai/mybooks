/*
 * 刺胆 urchin —— 被「蚀」附身的旧港口水雷。半沉在水里滚过来，成群出现。
 * 离目标 16m 以内就上弦：尖刺弹出、独眼睁开、滴滴声越来越急、红圈标出爆炸范围（0.9s），滚到红圈中心引爆（半径 11，80 伤害，只炸 9m 以下）。
 * 对策：冲刺离开红圈 / 跳起悬停 / 先开枪打掉。上弦后被打爆会提前炸，并且波及周围的敌人（120）—— 一串连锁。自己走完倒计时的爆炸不波及同伴。
 * 没上弦的被打掉 / 被连锁引爆的，不伤玩家（没有预警的爆炸不算数）。精英：更快，死时放出一圈 6 发慢速弹。
 * 首领可以把它抛出来：G.spawn("urchin", x, y, z, 0, { vel: new THREE.Vector3(...) })，落水后开始滚。
 */
import * as THREE from "three";
import { Foe, register } from "../foes.js";

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ex = (dt, k) => 1 - Math.exp(-dt * k);
const t1 = new V(), t2 = new V(), q1 = new Q(), FWD = new V(0, 0, 1), Z0 = new V();
const ARM_D = 16, ARM_T = 0.9, BLAST = 11, RAD = 1.6;

class Urchin extends Foe {
  init() {
    const B = this.rig.bones, G = this.G, hk = 1 + ((G.hard || 1) - 1) * 0.6; this.sp = rr(22, 28) * (this.elite ? 1.25 : 1) * hk; this.wv = R() * 6.28; this.wf = rr(0.9, 1.5); this.ext = 0; this.lid = 0.15; this.vy = 0; this.near = 0; this.bf = 0; this.bt = 0; this.chain = 0; this.fuse = -1; this.hot = false; this.tx = this.tz = 0; this.c = this.c || new V();
    this.g.rotation.set(0, 0, 0); this.g.scale.setScalar(this.elite ? 1.18 : 1); B.body.quaternion.setFromAxisAngle(t1.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), R() * 6.28);
    if (this.opt && this.opt.vel) { this.v.copy(this.opt.vel); this.set("fly"); } else this.set("roll");
  }
  /** 水面 / 屋顶高度（球心） */
  ground() { const G = this.G, fl = G.world.floor(this.p.x, this.p.z, this.p.y - RAD - 1, 0); return fl > 0.5 ? fl + RAD : (G.fx.water ?? 0.85) + 0.25 + Math.sin(this.t * 1.7 + this.wv) * 0.22; }
  spinBy(vx, vz, dt, k = 1) { const s = Math.hypot(vx, vz); if (s > 0.05) this.rig.bones.body.quaternion.premultiply(q1.setFromAxisAngle(t1.set(vz / s, 0, -vx / s), (s * dt * k) / RAD)); }
  update(dt) {
    this.base(dt); const G = this.G, B = this.rig.bones; if (this.fuse >= 0) { this.fuse -= dt; this.rig.setGlow(4); if (this.fuse <= 0) return this.blast(); this.upd(); return; }
    const P = G.pl, pv = P.v || Z0, w = G.world, q = this.goal, gr = q && q.p && Math.abs(q.p.x - P.p.x) + Math.abs(q.p.z - P.p.z) < 1 ? q.r || 0 : 0; // 目标是要守的建筑时，按它的外缘算距离
    let dx = P.p.x - this.p.x, dz = P.p.z - this.p.z; const d = Math.hypot(dx, dz) || 1, gy = this.ground(); let gl = 0.55 + Math.sin(this.t * 2.4 + this.wv) * 0.12, ext = 0, lid = 0.15; this.bf *= Math.exp(-dt * 11);
    if (this.st === "fly") { // 被抛出来：弹道飞行，落水后开始滚
      this.v.y -= 30 * dt; this.p.addScaledVector(this.v, dt); this.spinBy(this.v.x, this.v.z, dt, 0.5); ext = 0.5; gl = 1.2; if (w.push(this.p, 2.6, this.p.y - 1)) { this.v.x *= 0.2; this.v.z *= 0.2; }
      if (this.p.y <= gy && this.v.y < 0) { this.p.y = gy; if (gy < 3) { G.fx.splash(t1.set(this.p.x, 0, this.p.z), 1.4); G.sfx("land", this.p, 0.7); } this.v.x *= 0.35; this.v.z *= 0.35; this.v.y = 0; this.vy = 0; this.set("roll"); }
    } else {
      const arm = this.st === "arm"; let tvx, tvz;
      if (arm) { // 上弦：滚向红圈中心，到点就炸
        const T = ARM_T, k = this.stT / T, ax = this.tx - this.p.x, az = this.tz - this.p.z, l = Math.hypot(ax, az), s = Math.min(this.sp * 0.7, l / Math.max(0.05, T - this.stT - 0.12)); tvx = l > 0.3 ? (ax / l) * s : 0; tvz = l > 0.3 ? (az / l) * s : 0; ext = 1; lid = 1;
        this.bt -= dt; if (this.bt <= 0) { this.bt = 0.3 * (1 - k) + 0.07; this.bf = 1; G.sfx("beep", this.p, 0.7); } gl = 0.9 + k * 1.3 + this.bf * 2.4;
        B.body.quaternion.slerp(q1.setFromUnitVectors(FWD, t1.set(dx / d, 0.3, dz / d).normalize()), ex(dt, 10)); // 独眼转过来盯着你
        if (this.stT >= T) { this.dead = true; this.hot = true; if (G.target === this) G.target = null; return this.blast(true); }
      } else {
        const a = Math.atan2(dx, dz) + Math.sin(this.t * this.wf + this.wv) * 0.55 * clamp((d - 14) / 30, 0, 1); tvx = Math.sin(a) * this.sp; tvz = Math.cos(a) * this.sp;
        for (const f of G.foes) if (f !== this && f.on && !f.dead && f.type === this.type) { const ex_ = this.p.x - f.p.x, ez = this.p.z - f.p.z, l = Math.hypot(ex_, ez); if (l < 8.5 && l > 0.01) { tvx += (ex_ / l) * (8.5 - l) * 5; tvz += (ez / l) * (8.5 - l) * 5; } } // 彼此留点间距
        const reach = ARM_D + gr, flat = this.p.y < gy + 0.6; if (d < reach && P.p.y < 12 && flat) { this.near += dt; if (this.near > 1 || G.canAttack()) { this.set("arm"); this.bt = 0; const stop = gr + 4, go = Math.min(Math.max(0, d - stop), this.sp * 0.7 * (ARM_T - 0.15)); this.tx = this.p.x + (dx / d) * go; this.tz = this.p.z + (dz / d) * go; G.fx.marker(t1.set(this.tx, 0, this.tz), BLAST, ARM_T); G.sfx("servo", this.p, 0.5); } } else this.near = 0;
      }
      this.v.x += (tvx - this.v.x) * ex(dt, arm ? 6 : 2.2); this.v.z += (tvz - this.v.z) * ex(dt, arm ? 6 : 2.2); this.p.x += this.v.x * dt; this.p.z += this.v.z * dt; if (!arm) this.spinBy(this.v.x, this.v.z, dt, 0.7);
      if (this.p.y > gy + 0.3) { this.vy -= 30 * dt; this.p.y += this.vy * dt; if (this.p.y <= gy) { this.p.y = gy; if (this.vy < -8 && gy < 3) G.fx.splash(t1.set(this.p.x, 0, this.p.z), 1.1); this.vy = 0; } } else { this.vy = 0; this.p.y += (gy - this.p.y) * ex(dt, 4); }
      w.push(this.p, 2.8, this.p.y - 1.4); const sp = Math.hypot(this.v.x, this.v.z);
      if (sp > 6 && this.p.y < 3) { if (R() < dt * 7) G.fx.spray(this.p, this.v.x * 0.6, this.v.z * 0.6, 0.55); if (G.fx.ripples && R() < dt * 7) G.fx.ripples.drop(this.p.x, this.p.z, 2.2, -0.12); }
    }
    const l = Math.hypot(this.p.x, this.p.z), lm = (G.R || 440) - 6; if (l > lm) { this.p.x *= lm / l; this.p.z *= lm / l; }
    this.ext += (ext - this.ext) * ex(dt, 14); this.lid += (lid - this.lid) * ex(dt, 12); B.spikes.scale.setScalar(0.68 + 0.32 * this.ext + this.bf * 0.04); B.lidU.rotation.x = -this.lid * 1.2; B.lidD.rotation.x = this.lid * 1.2; this.rig.setGlow(gl); this.upd();
  }
  die(melee) {
    const G = this.G; G.onKill(this); if (this.st === "arm") this.hot = true;
    if (this.chain) { this.fuse = 0.09 + R() * 0.1; return; } // 被别的爆炸波及：稍等一下再炸，连成一串
    if (this.hot) return this.blast(); this.pop();
  }
  /** 没上弦就被打掉：小爆一下，不伤人 */
  pop() { const G = this.G, c = this.c.copy(this.p); c.y += 1; this.gone(); G.fx.boom(c, 0.8); G.fx.debris(c, 5, 20); G.sfx("boom", c, 0.6); G.shake(0.2, c); this.ring(c); }
  /** 引爆。只有上过弦（红圈亮过）的才伤玩家 / 建筑；被打爆、被连锁引爆的会波及周围的敌人，自己走完倒计时的不会（self）—— 否则一群会自己炸光 */
  blast(self) {
    const G = this.G, c = this.c.copy(this.p); c.y = Math.max(c.y, 1.5); this.gone(); this.fuse = -1;
    G.fx.boom(c, 1.5); if (c.y < 4) G.fx.splash(t1.set(c.x, 0, c.z), 2); G.fx.debris(c, 8, 26); G.sfx("boom", c, 1); G.shake(0.6, c); if (this.hot) G.area(c, BLAST, 80, 9);
    if (!self) for (const f of G.foes) if (f.on && !f.dead && f !== this && f.w[0].distanceTo(c) < BLAST + f.r * 0.5) { if (f.type === this.type) f.chain = 1; t2.copy(f.w[0]).sub(c).setY(0).normalize(); f.damage(120, f.w[0], t2, false); }
    this.ring(c);
  }
  /** 精英的遗物：一圈 6 发慢速弹 */
  ring(c) { if (!this.elite) return; const G = this.G, a0 = R() * 6.28; t1.set(c.x, Math.max(c.y, 2) + 1.5, c.z); for (let i = 0; i < 6; i++) G.enemyShot(t1, t2.set(Math.sin(a0 + i * PI / 3), 0, Math.cos(a0 + i * PI / 3)), 24, 1.0, 40, [4.6, 0.9, 0.25]); }
}

register("urchin", { C: Urchin, model: "xurchin", name: "刺胆", hp: 45, r: 2.6, kb: 0.5, score: 60, tide: 6, spheres: [{ o: [0, 0, 0], r: 2.3 }] });
