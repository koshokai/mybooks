/*
 * 盾鲎 limu：鲎形重盾机（被「蚀」附身的海底打桩/开沟机）
 * 正面的大盾只吃 15% 伤害 —— 绕到侧后打背上的反应炉，或者等它抬盾、冲撞失手后露出破绽。
 * 攻击：尾炮（红线瞄准 → 锁定 → 一发重弹）、震浪（抬盾砸水，跳起来）、冲撞（红色车道预警，横向闪开）
 */
import * as THREE from "three";
import { Foe, register } from "../foes.js";

const V = THREE.Vector3, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, ex = (dt, k) => 1 - Math.exp(-dt * k);
const wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
const t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), Z0 = new V();
const SHIELD = 1, CORE = 2, RS = 210; // 球的下标；尾炮弹速

class Limu extends Foe {
  init() {
    this.w0 = 0; this.weak = 0; this.hi = -1; this.hiT = -1; this.blk = 0; this.sp = rr(8, 11); this.frontT = 0; this.last = ""; this.shots = 0; this.q = 0; this.rec = 0; this.rt = 0; this.aim.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.c = { sh: 0, bp: 0, bz: 0, a: 0.1, b: -0.16, ty: 0 }; this.mz = this.mz || new V(); this.mz.copy(this.p).setY(this.p.y + 5.5);
  }
  /** 核心球和躯干球同时命中时算核心；顺便记下这次打中的是哪个球，damage() 要用 */
  hitSeg(a, b, r = 0) {
    let i = super.hitSeg(a, b, r);
    if (i === 0) { t1.subVectors(b, a); const u = clamp(t2.subVectors(this.w[CORE], a).dot(t1) / Math.max(1e-6, t1.lengthSq()), 0, 1); if (u <= this.ht + 1e-4 && t3.copy(a).addScaledVector(t1, u).distanceTo(this.w[CORE]) < this.spheres[CORE].r + r) i = CORE; }
    this.hi = i; this.hiT = this.t; return i;
  }
  /** 盾甲规则（球上不标 mult / weak，倍率全在这里算，这样和武器种类无关）：正面（±70°、非俯射）打在盾上只算 15%；侧后原样；核心 1.5 倍；露出破绽（weak）时全身 1.5 倍、核心 2.2 倍 */
  damage(d, p, dir, melee) {
    if (!this.on || this.dead) return 0; const G = this.G, i = this.hiT === this.t ? this.hi : -1, open = this.weak > 0.4; this.hi = -1; // i：这一帧 hitSeg 打中的球；-1 = 没经过 hitSeg 的直接伤害（追踪弹、落雷之类）
    let sx, sz, above; const P = G.pl.p;
    if (dir) { sx = -dir.x; sz = -dir.z; above = melee ? P.y > this.p.y + 5 : -dir.y > 0.68 * Math.hypot(dir.x, dir.z, dir.y); } else { sx = P.x - this.p.x; sz = P.z - this.p.z; above = P.y > this.p.y + 5; }
    const front = Math.abs(wrap(Math.atan2(sx, sz) - this.yaw)) < 1.22 && !above;
    let m = 1;
    if (i === CORE) m = open ? 2.2 : 1.5; else if (open) m = 1.5; else if (front && (melee || i === SHIELD)) m = i < 0 ? 0.4 : 0.15;
    if (m < 0.5 && this.blk <= 0) { this.blk = 0.12; const q = p || this.w[SHIELD]; G.fx.spark(q, melee ? 16 : 6, 46, [4.5, 1.6, 0.4], null, 0.5); G.sfx("block", q, 0.8); if (melee) G.sfx("tick", q, 0.9); }
    const r = super.damage(d * m, p, dir, melee); if (m < 0.5) this.fl *= 0.35; return r;
  }
  front(out, k) { return out.set(this.p.x + Math.sin(this.yaw) * k, 0, this.p.z + Math.cos(this.yaw) * k); }
  choose(d, da, py) {
    let c; if (d < 35 && this.frontT > 1 && py < 10) c = this.last === "spike" || R() < 0.7 ? "ram" : "spike"; else if (d < 32) c = this.last === "spike" && d > 18 ? "rail" : "spike"; else c = "rail";
    this.last = c; this.set(c); this.q = 0; this.shots = 0; if (c === "rail") this.G.sfx("charge", this.p, 0.9);
  }
  update(dt) {
    this.base(dt); const G = this.G, P = G.pl, B = this.rig.bones, fx = G.fx, F = G.hard > 1 ? 1.2 : 1, pv = P.v || Z0, c = this.c;
    const dx = P.p.x - this.p.x, dz = P.p.z - this.p.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz), da = wrap(want - this.yaw), T = this.stT * F;
    this.p.y += (0 - this.p.y) * ex(dt, 2); this.cd -= dt * F; this.blk -= dt; this.rec *= Math.exp(-dt * 5); this.frontT = d < 35 && Math.abs(da) < 0.5 ? this.frontT + dt : Math.max(0, this.frontT - dt * 2);
    let sp = 0, turn = 0, gl = 0.6 + Math.sin(this.t * 3) * 0.08, weak = 0, k = 6, sh = Math.sin(this.t * 1.3) * 0.015, bp = 0, bz = 0, a = 0.1 + Math.sin(this.t * 0.9) * 0.05, b = -0.16, ty = Math.sin(this.t * 0.7) * 0.22;
    switch (this.st) {
      case "in": if (this.stT > 1) this.set("walk"); break;
      case "walk": sp = this.sp * F * clamp((d - 15) / 7, 0, 1); turn = 0.9; if (this.cd <= 0 && d < 300 && G.canAttack()) this.choose(d, da, P.p.y - this.p.y); break;
      case "rest": turn = 0.5; if (this.stT > this.rt) this.set("walk"); break;
      case "rail": { // 尾剑翻到背上：红线跟踪 1.0s → 锁定 0.3s → 开火（精英连发两次，第二发 0.3s + 0.3s）
        turn = 0.9; k = 5; this.q += dt * F; const o = this.mz, tr = this.shots ? 0.3 : 1.0, lock = this.q >= tr;
        if (!lock) { const tt = (0.3 / F + o.distanceTo(P.p) / RS) * 0.9; t2.set(P.p.x + pv.x * tt, P.p.y + 9, P.p.z + pv.z * tt).sub(o).normalize(); this.aim.lerp(t2, ex(dt, 14)).normalize(); gl = 0.9 + this.q * 1.8; }
        else if (this.q < tr + 0.3) { if (!this.did) { this.did = 1; G.sfx("lock", this.p, 1); G.sfx("beep", this.p, 1); } gl = 3 + Math.sin(this.t * 60) * 0.6; }
        else { G.enemyShot(o, this.aim, RS, 1.7, 120, [5, 1.3, 0.35]); fx.hit(o, [5, 1.6, 0.5], 2.2); fx.flash(o, [3, 1.2, 0.4], 40, 0.3, 1.2); G.sfx("rail", this.p, 1.1); G.sfx("mortar", this.p, 0.7); G.shake(0.45, this.p); this.rec = 1; this.shots++; this.q = 0; this.did = 0; if (this.shots >= (this.elite ? 2 : 1)) { this.set("rest"); this.rt = 0.7; this.cd = rr(3.2, 5); } }
        if (this.st === "rail" && T > 0.25) { const L = G.world.ray(o, this.aim, 320), w = lock ? 0.7 : 0.3, e = lock ? 5 : 2.2; fx.line(o, t3.copy(o).addScaledVector(this.aim, L), w, w, e, e * 0.1, e * 0.04, 0); fx.emit(o.x, o.y, o.z, 0, 0, 0, 0.06, lock ? 4 : 2, 1, 0, 4, 0.7, 0.2); }
        a = 1.72; b = 1.42 - clamp(Math.asin(clamp(this.aim.y, -1, 1)), -0.2, 0.6); ty = clamp(wrap(Math.atan2(this.aim.x, this.aim.z) - this.yaw), -0.7, 0.7); break; }
      case "spike": { // 抬盾（露出腹面，全身弱点）→ 砸水：近身一圈伤害 + 扩散浪。精英两道浪
        const n = this.elite ? 2 : 1; turn = T < 0.9 ? 0.5 : 0; if (!this.did) { this.did = 1; G.sfx("servo", this.p, 1); fx.marker(this.front(t1, 3.5), 10.5, 0.98 / F); }
        if (T < 0.9) { sh = -0.62 * sm(T / 0.7); bp = -0.1; weak = 1; gl = 0.8 + T * 2.4; k = 10; }
        else { const up = n > 1 && T > 1.1 && T < 1.34; sh = up ? -0.35 : 0.07; bp = 0.05; k = 24; weak = up ? 1 : 0;
          if (this.did === 1 && T > 1.0) { this.did = 2; this.slam(1); } if (n > 1 && this.did === 2 && T > 1.42) { this.did = 3; this.slam(0.7); }
          if (T > (n > 1 ? 2.2 : 1.8)) { this.set("walk"); this.cd = rr(3, 4.6); } }
        break; }
      case "ram": // 压低盾甲后直线冲撞；撞空或撞楼后卡住 1.5s，露出核心
        if (T < 0.85) { turn = T < 0.45 ? 2.2 : 0; sh = 0.09; bz = -1.0 * sm(T / 0.6); bp = 0.04; gl = 1 + T * 3.2; k = 8; if (!this.did) { this.did = 1; G.sfx("horn", this.p, 1); G.sfx("charge", this.p, 1); } this.lane(1 + T * 2); }
        else if (T < 1.75) { sp = 50 * F; sh = 0.09; bp = 0.06; gl = 3; this.lane(1.2 * (1.75 - T)); G.shake(0.12, this.p); if (R() < dt * 40) fx.splash(t1.set(this.p.x + rr(-5, 5), 0, this.p.z + rr(-5, 5)), 0.8);
          this.front(t1, 4.2); if (this.did < 2 && Math.hypot(P.p.x - t1.x, P.p.z - t1.z) < 6.8 && P.p.y < this.p.y + 6.5 && G.hurt(110, this.p, 1.5)) this.did = 2; }
        else this.stuck(0); break;
      case "stuck": weak = 1; sh = -0.22; bp = 0.09; gl = 0.3 + (R() < 0.25 ? 0.9 : 0); k = 7; if (R() < dt * 22) { const q = this.w[CORE]; fx.emit(q.x + rr(-1, 1), q.y + 1, q.z + rr(-1, 1), rr(-2, 2), rr(6, 10), rr(-2, 2), 1.4, 1.2, 4.5, 7, 0.9, 0.82, 0.8, { drag: 1.5 }); } if (this.stT > 1.5) { this.set("walk"); this.cd = rr(2.4, 3.8); this.frontT = 0; } break;
      case "dying": weak = 1; sh = -0.3; gl = 1 + this.stT * 9 + (R() < 0.5 ? 1.5 : 0); k = 5; this.p.x += rr(-1, 1) * dt * 3; this.p.z += rr(-1, 1) * dt * 3; if (R() < dt * 30) fx.spark(this.w[CORE], 5, 30, [5, 2, 0.6]);
        if (this.stT > 0.6) { const q = t1.copy(this.w[CORE]); fx.boom(q, 2.3); fx.boom(t2.copy(this.w[0]).setY(q.y - 1), 1.5); fx.ball(q, 3, 26, 0.45, [2.4, 0.8, 0.25], 0.9); fx.debris(q, 20, 34); G.sfx("boom2", q, 1.1); G.sfx("core", q, 1); G.shake(0.9, q); G.onKill(this); this.gone(); return; } break;
    }
    // 位移：不出地图、不进楼；冲撞中撞到楼就卡住
    this.yaw += clamp(da, -turn * dt, turn * dt); this.p.x += Math.sin(this.yaw) * sp * dt; this.p.z += Math.cos(this.yaw) * sp * dt; const hit = G.world.push(this.p, 6, 3), lim = Math.hypot(this.p.x, this.p.z), Rm = (G.R || 452) - 12; if (lim > Rm) { this.p.x *= Rm / lim; this.p.z *= Rm / lim; }
    if (this.st === "ram" && sp > 20 && (hit || lim > Rm) && T > 0.95) this.stuck(1);
    for (const o of G.foes) if (o !== this && o.on && !o.dead && o.type === this.type) { const ox = this.p.x - o.p.x, oz = this.p.z - o.p.z, od = Math.hypot(ox, oz); if (od < 15 && od > 0.01) { const q = ((15 - od) / od) * Math.min(1, dt * 2.5); this.p.x += ox * q; this.p.z += oz * q; } } // 同类之间别叠在一起
    this.w0 += (sp * 0.5 + (turn ? Math.min(1, Math.abs(da) * 2) * 2.2 : 0)) * dt; if (sp > 1 && R() < dt * (sp > 20 ? 30 : 7)) fx.spray(this.p, Math.sin(this.yaw) * 10, Math.cos(this.yaw) * 10, sp > 20 ? 1.2 : 0.6); if (sp > 1 && fx.ripples && R() < dt * 10) fx.ripples.drop(this.p.x, this.p.z, 3.4, -0.16);
    // 姿势
    const e = ex(dt, k); c.sh += (sh - c.sh) * e; c.bp += (bp - c.bp) * e; c.bz += (bz - c.bz) * e; c.a += (a - c.a) * ex(dt, 5); c.b += (b - c.b) * ex(dt, 5); c.ty += (ty - c.ty) * ex(dt, 6);
    this.g.rotation.y = this.yaw; const rb = B.body.userData.rest; B.body.position.set(rb.x, rb.y + Math.sin(this.w0 * 2) * 0.07, rb.z + c.bz); B.body.rotation.set(c.bp + Math.cos(this.w0 * 2) * 0.012, 0, Math.sin(this.w0) * 0.018);
    B.shield.rotation.x = c.sh; B.tail.rotation.set(c.a, c.ty, 0, "YXZ"); B.tail2.rotation.x = c.b; { const r2 = B.tail2.userData.rest, q = this.rec * 0.9; B.tail2.position.set(r2.x, r2.y - q * Math.sin(c.b), r2.z + q * Math.cos(c.b)); }
    for (const s of ["L", "R"]) { const sx = s === "L" ? 1 : -1; for (let i = 0; i < 3; i++) { const ph = this.w0 + i * 2.1 + (s === "R" ? PI : 0); B[`leg${i}.${s}`].rotation.set(0, Math.cos(ph) * 0.3 * sx, sx * Math.max(0, Math.sin(ph)) * 0.28); } }
    this.weak += (weak - this.weak) * ex(dt, 9); this.rig.setGlow(gl + this.weak * 1.4 * (0.7 + 0.3 * Math.sin(this.t * 14))); this.upd(); B.tail2.localToWorld(this.mz.set(0, 0, -4.7));
  }
  slam(k) { const G = this.G, c = this.front(t1, 3.5); G.fx.splash(c, 2.6 * k); G.fx.boom(t2.copy(c).setY(1.5), k, [1.3, 0.5, 0.2]); G.shake(0.9 * k, c); G.sfx("spike", c, 1); G.sfx("slam", c, 0.9 * k); if (k === 1) G.area(c, 10.5, 90, 6); G.wave(c, 90, 36, 70); }
  stuck(crash) { const G = this.G; this.set("stuck"); G.sfx("steam", this.p, 1); if (crash) { const c = this.front(t1, 6).setY(3); G.fx.spark(c, 30, 50, [4.5, 2, 0.6]); G.fx.debris(c, 6, 20); G.sfx("slam", c, 1); G.shake(0.7, c); } }
  /** 冲撞车道：两条贴水面的红线 + 尽头一道横线 */
  lane(e) { const fx = this.G.fx, s = Math.sin(this.yaw), c = Math.cos(this.yaw), L = 50, y = 1.15; for (const x of [-5.4, 5.4]) fx.line(t1.set(this.p.x + c * x + s * 5, y, this.p.z - s * x + c * 5), t2.set(this.p.x + c * x + s * L, y, this.p.z - s * x + c * L), 0.55, 0.3, e, e * 0.1, e * 0.04, 0); fx.line(t1.set(this.p.x + c * 5.4 + s * L, y, this.p.z - s * 5.4 + c * L), t2.set(this.p.x - c * 5.4 + s * L, y, this.p.z + s * 5.4 + c * L), 0.3, 0.3, e, e * 0.1, e * 0.04, 0); }
  die() { this.hp = 0; this.set("dying"); this.G.sfx("alarm", this.p, 0.7); this.G.sfx("core", this.p, 1); }
}

register("limu", { C: Limu, model: "xlimu", name: "盾鲎", hp: 700, r: 7, kb: 0.03, score: 450, tide: 26, spheres: [
  { b: "body", o: [0, 0.4, 0], r: 3.0 },                    // 躯干（锁定点）
  { b: "shield", o: [0, -1.2, 3.95], r: 5.0 },               // 正面大盾：从前方把躯干整个挡住（15% 的规则在 damage() 里）
  { b: "body", o: [0, 1.9, -1.9], r: 2.0 },                   // 背上的反应炉（弱点）
] });
