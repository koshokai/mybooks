/*
 * 潜蛟 eel：活过来的旧绞吸式疏浚管线（中期首领，全长约 107m）
 * 身体 = 头 + 12 节管段 + 尾，全部骨骼直接挂在 root 上；每帧把它们摆到「头走过的轨迹」上（按弧长取样），
 * 所以只要头的路线顺滑，整条身子就会跟着游、拱、腾空。group 始终在头的位置、不旋转（this.p = 头颈关节）。
 * 弱点：三对发光冷却罐（seg2/5/8 两侧，露出水面时可打，各自一池血，打爆 = 首领掉 10% 并瘫痪 4 秒）、张嘴时的吸口炉心。
 * 招式：巡游侧喷口连射 / 潜水腾跃（红圈停住就闪）/ 远处直线冲撞（红色车道）/ 昂首吐迫击弹，二阶段改成横扫光束 / 二阶段：绕圈收紧 + 甩尾震浪。
 * 用法：G.spawn("eel", x, 任意y, z, yaw, { arena: [cx, cz, r] })，总是从水下出场；set("idle") = 只游不打，set("cruise") = 开打；
 *      过场用 spec.intro（见文件末尾）或自己逐帧调 b.intro(0..1)，结束时调 b.endIntro()。
 */
import * as THREE from "three";
import { Foe, register } from "../foes.js";

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, ex = (dt, k) => 1 - Math.exp(-dt * k);
const wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
const t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), q1 = new Q(), q2 = new Q(), E1 = new THREE.Euler(), M1 = new THREE.Matrix4();
const WY = 0.85, NS = 12, NB = NS + 2, NT = 340, LEN = 120, HID = -6.8; // 水面；管段数；轨迹上的骨骼数（头 + 管段 + 尾）；轨迹取样数；铺轨长度；「全身藏在水下」的深度
const SB = [0]; for (let i = 0; i < NS; i++) SB.push(8 + 6.8 * i); SB.push(89.6); // 每根骨骼在轨迹上落后头多少米
const BN = ["head"]; for (let i = 0; i < NS; i++) BN.push("seg" + i); BN.push("tail");
const TK = [2, 5, 8], iMAW = 1, iPX = 2, iTK = 4, iSG = 10, COL = [4.6, 0.9, 0.25], RED = [3.2, 0.5, 0.14];

class Eel extends Foe {
  constructor(G, type, model, o) {
    super(G, type, model, o); this.spheres = o.spheres.map((s) => ({ ...s })); // 每条自己一份（要动态开关）
    this.tr = new Float32Array(NT * 3); this.bp = BN.map(() => new V()); this.rx = BN.map(() => new V(1, 0, 0)); this.py = new Float32Array(NB); this.rl = new Float32Array(NB);
    this.c = new V(); this.e = new V(); this.e2 = new V(); this.vel = new V(); this.A0 = new V(); this.ff = new V(); this.sd = new V(); this.RT = new V(1, 0, 0); this.wa = new V(); this.wb = new V(); this.lk = new V(); this.mw = new V();
  }
  init() {
    const o = this.opt || {}, A = o.arena || [-210, -300, 110], B = this.rig.bones; this.ax = A[0]; this.az = A[1]; this.aR = A[2]; this.g.rotation.set(0, 0, 0);
    Object.assign(this, { pit: 0, sp: 0, yv: 0, pv: 0, roll: 0, dist: R() * 40, phase: 1, jaw: 0, da: 0, dv: 2, weak: 0, poise: 0, last: "", q: 0, qt: 0, qn: 1, pS: 0, pR: 0, oA: 0, oW: 0, lift: 0, ly: 0, lp: 0, lookK: 0, vt: -1, vi: 0, fcd: 2.5, hid: false, tp: 1, ri: 0, hi: -1, hiT: -1, dirS: R() < 0.5 ? 1 : -1, ph0: R() * 6, ik: -1, dq: 0, di: NB - 1, rep: 0, hit: 0, bal: 0, n: 0, air: 0, told2: 0 });
    this.tank = TK.map(() => 900 * (this.max / this.o.hp)); this.tkOn = [1, 1, 1]; for (const k of TK) for (const s of "LR") B[`tank${k}.${s}`].scale.setScalar(1);
    this.spheres.forEach((s, i) => { s.off = i === iMAW || i === iPX || i === iPX + 1; });
    if (this.p.y > -4) this.p.y = -12; // 总是从水下出场
    const x = this.p.x, y = this.p.y, z = this.p.z, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); this.lay((s, o) => o.set(x - sy * s, y - s * 0.04, z - cy * s)); this.pit = 0.25; this.cd = rr(2.5, 3.5); this.pose(0); this.upd();
  }
  set(s) { super.set(s); this.q = 0; this.qt = 0; this.qn = 1; }
  nq() { this.q++; this.qt = 0; this.qn = 1; }

  // ———— 轨迹：环形缓冲，最新的在 th；at(s) 沿轨迹往回走 s 米（同一帧里 s 只能递增）————
  push(x, y, z) { this.th = (this.th + 1) % NT; const i = this.th * 3; this.tr[i] = x; this.tr[i + 1] = y; this.tr[i + 2] = z; if (this.tn < NT) this.tn++; }
  /** 整条身子重新铺到 fn(s) 给出的曲线上（s = 落后头的米数）。只在全身藏在水下、或镜头切换时用 */
  lay(fn) { this.tn = 0; this.th = -1; for (let s = LEN; s >= 1; s--) { fn(s, t1); this.push(t1.x, t1.y, t1.z); } fn(1, t1); fn(0, this.p); t2.subVectors(this.p, t1); this.yaw = Math.atan2(t2.x, t2.z); this.pit = Math.atan2(t2.y, Math.hypot(t2.x, t2.z)); this.yv = this.pv = 0; this.tp = 1; }
  gp(j, o) { const i = ((((this.th - (j - 1)) % NT) + NT) % NT) * 3; return o.set(this.tr[i], this.tr[i + 1], this.tr[i + 2]); }
  w0() { this.wi = 0; this.ws = 0; this.wa.copy(this.p); this.gp(1, this.wb); this.wl = this.wa.distanceTo(this.wb); }
  at(s, o) { while (s > this.ws + this.wl && this.wi < this.tn - 1) { this.ws += this.wl; this.wi++; this.wa.copy(this.wb); this.gp(this.wi + 1, this.wb); this.wl = this.wa.distanceTo(this.wb); } return o.lerpVectors(this.wa, this.wb, this.wl > 1e-5 ? Math.min(3, (s - this.ws) / this.wl) : 0); }
  /** 轨迹点 + 附加摆动：oA 瘫痪时的甩动，oW 昂首时的晃动，lift 抬尾 */
  pt(s, o) {
    this.at(s, o); const t = this.t;
    if (this.oA > 0.01) { const k = this.oA * (0.35 + 0.65 * Math.min(1, s / 28)); o.addScaledVector(this.RT, k * Math.sin(t * 6.2 - s * 0.085)); o.y += k * 0.35 * Math.sin(t * 4.7 - s * 0.06); }
    if (this.oW > 0.01 && o.y > 2) o.addScaledVector(this.RT, this.oW * Math.sin(t * 1.25 - s * 0.045) * Math.min(1.3, (o.y - 2) / 18));
    if (this.lift && s > 58) { const w = sm((s - 58) / 32); o.y += this.lift * w * w; }
    return o;
  }

  // ———— 头的运动 ————
  /** 朝目标点转向：yr / pr = 偏航、俯仰的最大角速度；lh = 算俯仰用的前视距离 */
  go(dt, tx, ty, tz, sp, yr = 0.85, pr = 1.1, lh = 0) {
    const p = this.p, dx = tx - p.x, dz = tz - p.z, dh = Math.hypot(dx, dz), da = dh > 0.5 ? wrap(Math.atan2(dx, dz) - this.yaw) : 0;
    this.yv += (clamp(da * 2.2, -yr, yr) - this.yv) * ex(dt, 5); this.yaw = wrap(this.yaw + this.yv * dt);
    const wp = clamp(Math.atan2(ty - p.y, lh || Math.max(dh, 6)), -1.35, 1.35); this.pv += (clamp((wp - this.pit) * 3, -pr, pr) - this.pv) * ex(dt, 6); this.pit = clamp(this.pit + this.pv * dt, -1.45, 1.45);
    this.sp += (sp - this.sp) * ex(dt, 1.6);
  }
  /** 绕场心画大 S：目标点在一个半径会呼吸的圆上；身体上下起伏，一截一截露出水面 */
  swim(dt, k, mean = -0.3, amp = 2.7) {
    const p = this.p, dx = p.x - this.ax, dz = p.z - this.az, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz), Rt = this.aR * (0.6 + 0.27 * Math.sin(this.t * 0.33 + this.ph0)), a2 = a + this.dirS * clamp(36 / Math.max(d, 24), 0.3, 1.0);
    this.go(dt, this.ax + Math.sin(a2) * Rt, mean + amp * Math.sin((this.dist + 14) * 0.14), this.az + Math.cos(a2) * Rt, 30 * k, 0.8, 1.1, 14);
  }
  dive(dt, sp) { const p = this.p, out = Math.hypot(p.x - this.ax, p.z - this.az) > this.aR * 0.85; this.go(dt, out ? this.ax : p.x + Math.sin(this.yaw) * 30, -24, out ? this.az : p.z + Math.cos(this.yaw) * 30, sp, 0.45, 1.0, 26); }
  move(dt) {
    const p = this.p, G = this.G;
    if (this.bal) { p.addScaledVector(this.vel, dt); this.sp = this.vel.length(); const h = Math.hypot(this.vel.x, this.vel.z); if (h > 0.5) this.yaw = Math.atan2(this.vel.x, this.vel.z); this.pit = Math.atan2(this.vel.y, h); this.yv = this.pv = 0; }
    else { const cp = Math.cos(this.pit); this.vel.set(Math.sin(this.yaw) * cp, Math.sin(this.pit), Math.cos(this.yaw) * cp).multiplyScalar(this.sp); p.addScaledVector(this.vel, dt); }
    this.v.copy(this.vel); this.dist += this.sp * dt; this.RT.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const L = this.mapL(), l = Math.hypot(p.x, p.z); if (l > L) { p.x *= L / l; p.z *= L / l; }
    if (p.y > -5 && this.sp < 70 && !this.bal) G.world.push(p, 5, 3);
    this.gp(1, t1); if (t1.distanceToSquared(p) > 0.25) this.push(p.x, p.y, p.z);
  }
  mapL() { return Math.min(440, (this.G.R || 470) - 30); }

  /** 把骨骼摆到轨迹上：位置 = 轨迹点，朝向 = 前后各 2.6m 的弦，转弯时向内侧倾 */
  pose(dt) {
    const B = this.rig.bones, p = this.p, P = this.G.pl; this.w0(); let hid = true;
    // 头：朝向直接用 yaw / pit，再叠一点「盯着看」
    this.pt(0, t1); this.bp[0].copy(t1); B.head.position.copy(t1).sub(p); this.roll += (clamp(-this.yv * 0.5, -0.45, 0.45) - this.roll) * ex(dt, 4);
    q1.setFromEuler(E1.set(-this.pit, this.yaw, this.roll, "YXZ"));
    if (dt > 0) { t2.copy(this.lk).sub(t1).applyQuaternion(q2.copy(q1).invert()); const k = this.lookK; this.ly += (clamp(Math.atan2(t2.x, t2.z), -0.32, 0.32) * k - this.ly) * ex(dt, 4); this.lp += (clamp(Math.atan2(t2.y, Math.hypot(t2.x, t2.z)), -0.5, 0.35) * k - this.lp) * ex(dt, 4); }
    B.head.quaternion.copy(q1).multiply(q2.setFromEuler(E1.set(-this.lp, this.ly, 0, "YXZ"))); if (t1.y > HID) hid = false;
    for (let i = 1; i < NB; i++) {
      const s = SB[i], c = this.bp[i], x = this.rx[i]; this.pt(s - 2.6, t1); this.pt(s, c); this.pt(s + 2.6, t2);
      const dy = wrap(Math.atan2(t1.x - c.x, t1.z - c.z) - Math.atan2(c.x - t2.x, c.z - t2.z)); t3.subVectors(t1, t2).normalize(); const h = Math.hypot(t3.x, t3.z);
      if (h > 0.25) x.set(t3.z / h, 0, -t3.x / h); else x.addScaledVector(t3, -x.dot(t3)).normalize(); // 竖直时沿用上一帧的「右」
      this.rl[i] += (clamp(-dy * 5, -0.5, 0.5) * h - this.rl[i]) * (dt > 0 ? ex(dt, 6) : 1); t4.crossVectors(t3, x); t1.copy(x).multiplyScalar(Math.cos(this.rl[i])).addScaledVector(t4, Math.sin(this.rl[i])); t4.crossVectors(t3, t1);
      const b = B[BN[i]]; b.position.copy(c).sub(p); b.quaternion.setFromRotationMatrix(M1.makeBasis(t1, t4, t3)); if (c.y > HID) hid = false;
    }
    this.hid = hid;
  }

  // ———— 受击：记下打中哪个球；罐子有自己的血池 ————
  hitSeg(a, b, r = 0) { const i = super.hitSeg(a, b, r); this.hi = i; this.hiT = this.t; return i; }
  damage(d, p, dir, melee) {
    if (!this.on || this.dead || this.st === "intro") return 0; let i = this.hiT === this.t ? this.hi : -1; this.hi = -1;
    if (i < 0 && p) { let bd = 3; for (let j = 0; j < this.w.length; j++) { if (this.spheres[j].off) continue; const q = p.distanceTo(this.w[j]) - this.spheres[j].r; if (q < bd) { bd = q; i = j; } } }
    const s = this.spheres[i], j = s ? s.tk : null;
    if (j != null && this.tkOn[j]) { this.tank[j] -= d; const r = super.damage(d * 0.5, p, null, melee); if (!this.dead) { if (this.tank[j] <= 0) this.pop(j); this.after(); } return r ? d : 0; } // 打罐子：首领本体只吃一半，罐子的血池吃全额
    const r = super.damage(d, p, null, melee); if (r && !this.dead) { this.poise += d; if (this.poise > this.max * 0.2) { this.poise = 0; this.stag(); this.G.onBreak && this.G.onBreak(this); } this.after(); } return r;
  }
  after() { if (this.phase === 1 && this.hp < this.max * 0.5) { this.phase = 2; this.pR = 1; this.G.onPhase && this.G.onPhase(this); } }
  stag() { if (this.st === "stagger" || this.st === "dying" || this.st === "idle" || this.st === "in") return; if ((this.st === "breach" && this.q > 0) || (this.st === "charge" && this.q < 2)) this.pS = 1; else this.set("stagger"); }
  /** 冷却罐打爆：两侧一起炸，首领掉 10% 最大生命并瘫痪 */
  pop(j) {
    const G = this.G, B = this.rig.bones, k = TK[j]; this.tkOn[j] = 0; this.poise = 0;
    for (const s of "LR") { const b = B[`tank${k}.${s}`], c = b.getWorldPosition(new V()); b.scale.setScalar(0.001); G.fx.boom(c, 1.5, [0.6, 1.3, 1.6]); G.fx.debris(c, 8, 30); G.fx.ball(c, 2, 16, 0.4, [1.6, 0.6, 0.2], 1); for (let i = 0; i < 6; i++) G.fx.emit(c.x, c.y, c.z, rr(-9, 9), rr(6, 16), rr(-9, 9), rr(1, 1.8), 2, rr(5, 8), 7, 0.85, 0.9, 0.95, { drag: 1.4 }); }
    const c = this.bp[k + 1]; G.sfx("boom2", c, 1.1); G.sfx("steam", c, 1); G.shake(1, c); G.slow(0.3, 0.35);
    super.damage(this.max * 0.1, c, null, true); if (this.dead) return; G.dealt && G.dealt(this, Math.round(this.max * 0.1), c, true); this.stag(); G.onBreak && G.onBreak(this);
    if (!this.told2 && G.say) { this.told2 = 1; G.say("xi", "冷却罐炸了！它瘫住了，嘴张着——打嘴里的炉心！"); }
  }
  die() {
    this.hp = 1; this.dead = true; this.set("dying"); this.bal = 0; this.pS = this.pR = 0; const p = this.p;
    if (this.hid) { const x = p.x, z = p.z, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); this.lay((s, o) => o.set(x - sy * s * 0.9, -5 - s * 0.42, z - cy * s * 0.9)); this.pose(0); this.upd(); } // 全身在水下：直接摆到水面下一点，头朝上
    this.G.onBossDown(this);
  }

  // ———— 侧喷口连射：从头到尾一节一节点亮（0.7s 预警）再开火，只有露出水面的管段会打 ————
  volley(dt, every, all) {
    const G = this.G, P = G.pl, B = this.rig.bones;
    if (this.vt < 0) { this.fcd -= dt; if (this.fcd <= 0 && G.canAttack(true) && this.bp[0].distanceTo(P.p) < 210) { this.vt = 0; this.vi = 0; G.sfx("charge", this.p, 0.7); } return; }
    this.vt += dt; const st = all || this.phase === 2 || this.elite ? 1 : 2;
    for (let i = 0; i < NS; i += st) { const ts = this.vt - i * 0.13, c = this.bp[i + 1]; if (ts > 0 && ts < 0.7 && c.y > 0.4 && R() < dt * 22) { this.port(i, t1); G.fx.emit(t1.x, t1.y, t1.z, 0, 0, 0, 0.16, 1 + ts * 4, 0.6, 0, ...COL); } }
    while (this.vi < NS && this.vt >= 0.7 + this.vi * 0.13) { const i = this.vi; this.vi += st; if (this.bp[i + 1].y > 0.4) { const o = this.port(i, new V()); G.enemyShot(o, G.lead(o, 48, 0.6), 48, 1.15, 42, COL); G.fx.hit(o, COL, 0.9); G.sfx("eshot", o, 0.5); } }
    if (this.vi >= NS) { this.vt = -1; this.fcd = every; }
  }
  /** 第 i 节朝着玩家那一侧的喷口（世界坐标） */
  port(i, o) { const b = this.rig.bones["seg" + i], P = this.G.pl.p, s = (P.x - this.bp[i + 1].x) * this.rx[i + 1].x + (P.z - this.bp[i + 1].z) * this.rx[i + 1].z > 0 ? 1 : -1; return b.localToWorld(o.set(s * 2.72, 1.2, i % 2 ? 1.55 : -1.55)); }
  /** 水下翻涌的泡沫圈：k=1 追着玩家，k=2 停住猛翻 */
  spot(dt, k) {
    const G = this.G, fx = G.fx, c = this.c, P = G.pl, r = 12, n = 24; if (k === 1) { c.x += (P.p.x + P.v.x * 0.3 - c.x) * ex(dt, 5); c.z += (P.p.z + P.v.z * 0.3 - c.z) * ex(dt, 5); }
    for (let i = 0; i < n; i += k === 1 ? 2 : 1) { const a = this.t * (k === 1 ? 1.5 : 4) + (i / n) * 6.283, b = a + 6.283 / n; fx.line(t1.set(c.x + Math.cos(a) * r, WY + 0.3, c.z + Math.sin(a) * r), t2.set(c.x + Math.cos(b) * r, WY + 0.3, c.z + Math.sin(b) * r), 0.45, 0.45, ...RED, 0); }
    if (R() < dt * 26 * k) { const a = R() * 6.283, q = Math.sqrt(R()) * r; fx.emit(c.x + Math.cos(a) * q, WY + 0.1, c.z + Math.sin(a) * q, rr(-2, 2), rr(3, 8) * k, rr(-2, 2), rr(0.5, 0.9), 0.5, rr(1.4, 2.4), 3, 1, 1, 1, { grav: 9 }); }
    if (R() < dt * 7 * k) fx.emit(c.x + rr(-5, 5), WY + 0.14, c.z + rr(-5, 5), 0, 0, 0, 0.9, 2, rr(6, 11), 5, 1, 0.95, 0.9);
    if (R() < dt * 9) fx.emit(c.x + rr(-3, 3), WY + 0.3, c.z + rr(-3, 3), 0, 0, 0, 0.35, 10, 15, 0, 1.4 * k, 0.2 * k, 0.05 * k);
    if (fx.ripples && R() < dt * 8 * k) fx.ripples.drop(c.x + rr(-8, 8), c.z + rr(-8, 8), 3, -0.5); if (k === 2) G.shake(0.25, c);
  }
  /** 离玩家 D 远、尽量靠场心、车道上没有楼的出水点 */
  far(D, o) {
    const G = this.G, P = G.pl.p, L = this.mapL() - 15, a0 = R() * 6.283; let b = 1e9;
    for (let i = 0; i < 12; i++) { const a = a0 + (i / 12) * 6.283, x = P.x + Math.sin(a) * D, z = P.z + Math.cos(a) * D; if (Math.hypot(x, z) > L) continue; let s = Math.hypot(x - this.ax, z - this.az) + R() * 30; if (G.world.push(t1.set(x, 0, z), 9, 2)) s += 300; t2.set(-Math.sin(a), 0, -Math.cos(a)); if (G.world.ray(t1.set(x, 3, z), t2, D + 60) < D + 59) s += 150; if (s < b) { b = s; o.set(x, 0, z); } }
    if (b > 1e8) { const l = Math.hypot(P.x, P.z) || 1; o.set(P.x - (P.x / l) * D, 0, P.z - (P.z / l) * D); } return o;
  }
  choose() { const o = ["breach", "charge", "spit"]; if (this.phase === 2) o.push("coil", "charge"); let c = o[Math.floor(R() * o.length)]; if (c === this.last) c = o[Math.floor(R() * o.length)]; this.last = c; this.set(c); this.rep = c === "breach" && (this.elite || (this.phase === 2 && R() < 0.5)) ? 1 : 0; this.vt = -1; }

  update(dt) {
    this.base(dt); this.qt += dt; const G = this.G, P = G.pl, p = this.p, B = this.rig.bones, fx = G.fx, fresh = this.qn; this.qn = 0;
    const F = (this.phase === 2 ? 1.18 : 1) * (this.elite ? 1.08 : 1), passive = this.passive || (this.opt && this.opt.passive), dx = P.p.x - p.x, dz = P.p.z - p.z, d = Math.max(1, Math.hypot(dx, dz));
    let gl = 0.7 + Math.sin(this.t * 2.3) * 0.12, jaw = 0, dv = 2.5, look = 0.6, oA = 0, oW = 0, lift = 0; this.bal = 0; this.cd -= dt; this.lk.set(P.p.x, P.p.y + 10, P.p.z);
    switch (this.st) {
      case "in": this.swim(dt, 0.8); if (this.stT > 2.2) { this.set(passive ? "idle" : "cruise"); this.cd = 2.5; } break;
      case "idle": this.swim(dt, 0.6); break; // 只游不打；set("cruise") 开打
      case "cruise":
        this.swim(dt, F); if (R() < dt * 0.045) this.dirS *= -1; if (passive) break;
        if (this.pS) { this.pS = 0; this.set("stagger"); break; } if (this.pR) { this.pR = 0; this.set("roar"); break; }
        this.volley(dt, this.phase === 2 ? 2.0 : 2.9); if (this.cd <= 0 && this.vt < 0 && G.canAttack(true)) this.choose(); break;
      case "breach": { // 潜水腾跃：圈追人 → 停 0.7s → 头从圈里竖直冲出 → 整条身子划一道虹 → 入水起浪
        look = 0; const c = this.c;
        if (this.q === 0) {
          if (fresh) { c.set(P.p.x, 0, P.p.z); G.warn("潜蛟下潜 —— 泡沫圈一停就冲刺闪开！"); G.sfx("steam", p, 0.8); }
          this.dive(dt, 46); this.spot(dt, 1); if ((this.hid && this.qt > 1.5 / F) || this.qt > 4.2) this.nq();
        } else if (this.q === 1) {
          if (fresh) { // 藏在水下时把身子铺到圈的正下方；腾空方向朝场心
            let hx = this.ax - c.x, hz = this.az - c.z, l = Math.hypot(hx, hz); if (l < 30) { const a = R() * 6.283; hx = Math.sin(a); hz = Math.cos(a); l = 1; } hx /= l; hz /= l; this.hx = hx; this.hz = hz;
            this.lay((s, o) => o.set(c.x - hx * (3.4 + s * 0.1), -36 - s * 0.99, c.z - hz * (3.4 + s * 0.1))); this.vel.set(hx * 5, 52, hz * 5); fx.marker(c, 12, 0.72); this.e.set(c.x + hx * 76, 0, c.z + hz * 76); fx.marker(this.e, 13, 4.5); G.sfx("alarm", null, 0.5); this.air = 0;
          }
          this.bal = 1; this.spot(dt, 2); gl = 2.6; jaw = 0.6; dv = 18;
          if (p.y > -0.5) { this.nq(); this.vel.set(this.hx * 19, 50, this.hz * 19); fx.splash(c, 3.6); for (let i = 0; i < 5; i++) fx.splash(t1.set(c.x + rr(-7, 7), 0, c.z + rr(-7, 7)), rr(1.2, 2.2)); G.shake(1.3, c); G.sfx("serpent", p, 1.3); G.sfx("slam", c, 1); if (Math.hypot(P.p.x - c.x, P.p.z - c.z) < 12.5 && P.p.y < 22 && G.hurt(150, t1.set(c.x, -6, c.z), 0.7)) { P.v.y = 40; P.grounded = false; } }
        } else if (this.q === 2) {
          this.bal = 1; this.vel.y -= 26 * dt; gl = 2.2; jaw = this.vel.y > 0 ? 1 : 0.15; dv = 20; if (R() < dt * 30) { const b = this.bp[1 + Math.floor(R() * 8)]; if (b.y > 4) fx.emit(b.x + rr(-2, 2), b.y - 1, b.z + rr(-2, 2), rr(-2, 2), rr(-10, -4), rr(-2, 2), rr(0.6, 1.1), 0.8, 2.6, 3, 1, 1, 1, { grav: 20 }); } // 身上往下淌水
          if (this.vel.y < 0 && p.y < 0.6) { this.nq(); t1.set(p.x, 0, p.z); fx.splash(t1, 3.4); G.shake(1.1, t1); G.sfx("slam", t1, 1.1); G.wave(t1, 90, 36, 70); G.area(t1, 13, 120, 10); }
        } else {
          this.go(dt, p.x + Math.sin(this.yaw) * 40, -16, p.z + Math.cos(this.yaw) * 40, 38, 0.5, 1.3);
          if (p.y < -9 && this.qt > 0.6) { if (this.rep > 0) { this.rep--; this.q = 0; this.qt = 0; this.qn = 1; } else { this.set("cruise"); this.cd = rr(3.2, 4.6) / F; } }
        } break; }
      case "charge": { // 冲撞：远处出水 → 红色车道 → 直线鱼雷 → 冲过头张嘴喘 2.5s
        look = 0;
        if (this.q === 0) { this.dive(dt, 46); if (this.hid || this.qt > 4.2) this.nq(); }
        else if (this.q === 1) {
          const T1 = 1.9 / F;
          if (fresh) { const s = this.far(150, this.e), ux = (P.p.x - s.x) / 150, uz = (P.p.z - s.z) / 150, sx = s.x, sz = s.z; this.lay((q, o) => o.set(sx - ux * q * 0.985, -8 - q * 0.17, sz - uz * q * 0.985)); this.pit = 0.2; this.sp = 0; this.hit = 0; G.warn("潜蛟冲撞 —— 横向闪开，或者高高跳起！"); G.sfx("drill", p, 1.3); G.sfx("spin", p, 1); }
          const lock = this.qt > T1 - 0.45; if (!lock) { this.cx = P.p.x; this.cz = P.p.z; } this.go(dt, this.cx, 1.7, this.cz, 9, lock ? 0 : 1.6, 0.9, 12); const u = this.qt / T1; dv = 6 + 28 * u; gl = 1 + 2.6 * u; jaw = 0.12; this.lane(u);
          if (p.y > -1 && R() < dt * 40) { B.drill.localToWorld(t1.set(rr(-1, 1), rr(-1, 1), 2.5)); fx.spark(t1, 3, 30, [4.5, 1.8, 0.4]); if (R() < 0.5) fx.spray(t1, 0, 0, 1.2); }
          if (this.qt > T1) { this.nq(); G.sfx("launch", p, 1); G.sfx("whoosh", p, 1); }
        } else if (this.q === 2) {
          const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); this.yv = this.pv = 0; this.pit = clamp((1.7 - p.y) * 0.05, -0.2, 0.2); this.sp += (105 * F - this.sp) * ex(dt, 4.5); dv = 36; gl = 3.4; jaw = 0.12; if (this.qt < 0.35) this.lane(1);
          const al = dx * sy + dz * cy, la = Math.abs(dx * cy - dz * sy); if (!this.hit && la < 6.6 && al > -4 - this.sp * dt && al < 12.5 && P.p.y < 9) { this.hit = 1; G.hurt(170, p, 1.5); }
          for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; fx.emit(p.x + sy * 8 + cy * s * 3, WY + 0.2, p.z + cy * 8 - sy * s * 3, cy * s * rr(8, 16) + sy * 20, rr(8, 18), -sy * s * rr(8, 16) + cy * 20, rr(0.7, 1.2), 1.2, rr(3.5, 5.5), 3, 1, 1, 1, { grav: 28, drag: 0.8 }); } G.shake(0.3, p);
          if ((p.x - this.cx) * sy + (p.z - this.cz) * cy > 70 || this.qt > 3.4 || Math.hypot(p.x - this.ax, p.z - this.az) > this.aR + 130 || Math.hypot(p.x, p.z) > this.mapL() - 12) this.nq();
        } else {
          jaw = 1; look = 0.3; gl = 0.45 + (R() < 0.2 ? 0.8 : 0); dv = 3; this.sp *= Math.exp(-dt * 2.2); this.go(dt, this.ax, 1.0, this.az, 9, 0.45, 0.8, 14);
          if (fresh) G.sfx("steam", p, 1); if (R() < dt * 16) { const m = this.mw; fx.emit(m.x, m.y, m.z, rr(-3, 3), rr(4, 9), rr(-3, 3), 1.4, 1.4, 5, 7, 0.9, 0.82, 0.8, { drag: 1.5 }); }
          if (this.qt > 2.5) { this.set("cruise"); this.cd = rr(2.6, 3.8) / F; }
        } break; }
      case "coil": { // 二阶段：绕着玩家收圈，边绕边向内射击，最后甩尾起浪
        const c = this.c; if (fresh && this.q === 0) { c.set(P.p.x, 0, P.p.z); G.warn("它在收圈 —— 打爆冷却罐，或者跳出去！"); G.sfx("horn", null, 0.7); }
        c.x += (P.p.x - c.x) * ex(dt, 1.3); c.z += (P.p.z - c.z) * ex(dt, 1.3);
        const Rc = this.q ? 38 : lerp(56, 38, sm(this.qt / (6.5 / F))), a = Math.atan2(p.x - c.x, p.z - c.z), rd = Math.hypot(p.x - c.x, p.z - c.z), a2 = a + this.dirS * clamp(30 / Math.max(rd, 20), 0.35, 0.9);
        this.go(dt, c.x + Math.sin(a2) * Rc, 1.0 + Math.sin((this.dist + 14) * 0.14), c.z + Math.cos(a2) * Rc, (this.q ? 8 : 38) * F, 1.25, 1.0, 14); gl = 1.3; const tl = this.bp[NB - 1];
        if (this.q === 0) { this.volley(dt, 1.1, 1); if (this.qt > 7.5 / F) this.nq(); }
        else if (this.q === 1) { if (fresh) { t1.subVectors(this.bp[NB - 2], tl).normalize(); this.e.set(tl.x + t1.x * this.sp, 0, tl.z + t1.z * this.sp); fx.marker(this.e, 15, 1.0); G.sfx("servo", tl, 1); G.warn("甩尾 —— 跳起来！"); } lift = 12 * sm(this.qt / 0.85); if (this.qt > 1.0) this.nq(); }
        else { if (fresh) { this.lift = -1.5; t1.set(tl.x, 0, tl.z); fx.splash(t1, 3.2); fx.boom(t2.set(tl.x, 2, tl.z), 1.2, [1.2, 0.5, 0.2]); G.shake(1.2, t1); G.sfx("slam", t1, 1.2); G.area(t1, 15, 120, 9); G.wave(t1, 110, 42, 80); } lift = -1.5; if (this.qt > 0.9) { this.set("cruise"); this.cd = rr(2.4, 3.4); } }
        break; }
      case "spit": { // 昂首 25m：一阶段吐 5 发迫击弹，二阶段从嘴里横扫一道光束
        look = 1; const o = this.mw;
        if (this.q === 0) { if (fresh) G.sfx("servo", p, 1); this.go(dt, p.x + (dx / d) * 22, 25, p.z + (dz / d) * 22, clamp((25.5 - p.y) * 2.6, 0, 26), 1.3, 1.6, 15); jaw = this.qt > 0.8 ? 1 : 0; gl = 1 + this.qt * 0.6; oW = 0.6; if (p.y > 23.5 || this.qt > 2.6) { this.nq(); this.n = 0; } }
        else if (this.q === 1) {
          jaw = 1; oW = 1; this.sp *= Math.exp(-dt * 4); this.go(dt, P.p.x, 25, P.p.z, 0, 0.4, 0.6, 15);
          if (this.phase === 1) {
            const N = this.elite ? 7 : 5; gl = 1.4 + Math.min(1.6, this.qt * 2.2); if (fresh) G.sfx("charge", p, 1);
            if (this.n < N && this.qt > 0.75 + this.n * 0.27) { this.n++; const T = 1.9; G.mortar(o.clone(), new V(P.p.x + P.v.x * T * 0.5 + rr(-11, 11), 0.8, P.p.z + P.v.z * T * 0.5 + rr(-11, 11)), T, 9, 85); fx.hit(o, COL, 1.5); G.sfx("mortar", p, 0.9); this.lp += 0.12; }
            if (this.qt > 0.75 + N * 0.27 + 0.5) this.nq();
          } else {
            const T0 = 1.0, D = 2.1 / F, e = this.e, e2 = this.e2;
            if (fresh) { const hx = P.p.x - p.x, hz = P.p.z - p.z, l = Math.hypot(hx, hz) || 1, s = this.dirS; e.set(P.p.x - (hz / l) * 48 * s, 1.5, P.p.z + (hx / l) * 48 * s); e2.set(P.p.x + (hz / l) * 48 * s, 1.5, P.p.z - (hx / l) * 48 * s); G.sfx("charge", p, 1.2); G.warn("高能反应 —— 冲刺穿过光束！"); this.did = 0; }
            if (this.qt < T0) { gl = 1 + this.qt * 3; fx.line(o, e, 0.2, 0.3, ...RED, 0); fx.line(e, e2, 0.5, 0.5, 2.4, 0.35, 0.1, 0); this.lk.copy(e); }
            else if (this.qt < T0 + D) { gl = 4; if (!this.did) { this.did = 1; G.sfx("beam", p, 1.2); } t1.lerpVectors(e, e2, (this.qt - T0) / D); this.lk.copy(t1); G.beam(o, t1, 1.7, 9); }
            else this.nq();
          }
        } else { if (this.qt > 0.5) { this.set("cruise"); this.cd = rr(2.6, 3.8) / F; } }
        break; }
      case "stagger": // 瘫痪 4s：在水面乱甩，嘴张着（炉心露出）
        if (fresh) { G.sfx("screech", p, 1); G.sfx("roar", p, 0.8); this.vt = -1; }
        jaw = 1; look = 0; oA = 2.6 * (1 - sm(this.stT - 3)); gl = 0.25 + (R() < 0.25 ? 1.3 : 0); dv = 0.4; this.go(dt, p.x + Math.sin(this.yaw + Math.sin(this.t * 2.2) * 0.9) * 30, 1.3, p.z + Math.cos(this.yaw + Math.sin(this.t * 2.2) * 0.9) * 30, 7, 0.9, 1.4, 12);
        if (R() < dt * 12) fx.spark(this.mw, 5, 26, [4, 2, 0.6]); if (this.stT > 4) { this.set("cruise"); this.cd = 1.2; } break;
      case "roar": // 转阶段：昂首长啸
        look = 1; oW = 0.8; this.go(dt, p.x + (dx / d) * 20, 16, p.z + (dz / d) * 20, clamp((16.5 - p.y) * 3, 0, 24), 1.3, 1.5, 12); if (p.y > 15) this.sp *= Math.exp(-dt * 4);
        if (this.stT > 1.1) { jaw = 1; gl = 3.2; dv = 24; if (!this.did) { this.did = 1; this.howl(); } } if (this.stT > 3.0) { this.set("cruise"); this.cd = 0.8; } break;
      case "dying": { // 交给主程序的终结演出；自己慢慢甩着下沉，从尾到头连环爆
        jaw = 1; look = 0; oA = 1.8; gl = R() < 0.5 ? 0.1 : 2; dv = 0.2; const a = this.yaw + Math.sin(this.t * 1.7) * 0.8; this.go(dt, p.x + Math.sin(a) * 20, lerp(6, -5, sm((this.stT - 6) / 8)), p.z + Math.cos(a) * 20, p.y < 2.5 && this.stT < 6 ? 18 : 2.5, 0.7, 1.6, 8);
        this.dq -= dt; if (this.dq <= 0) { this.dq = 0.3; const c = this.bp[this.di]; this.di = this.di > 0 ? this.di - 1 : NB - 1; if (c.y > -3 && this.g.visible) { fx.boom(t1.set(c.x + rr(-2, 2), c.y + rr(0, 2), c.z + rr(-2, 2)), rr(0.9, 1.4)); G.sfx("boom", c, 0.7); } }
        break; }
      case "intro": this.introStep(dt, fresh); jaw = this.ik > 0.76 ? 1 : 0; dv = this.ik > 0.6 ? 24 : 3; gl = this.ik > 0.76 ? 3 : 1; look = this.q ? 1 : 0; oW = this.q ? 0.7 : 0; break;
    }
    this.jaw += (jaw - this.jaw) * ex(dt, 7); this.dv += (dv - this.dv) * ex(dt, 3); this.da += this.dv * dt; this.oA += (oA - this.oA) * ex(dt, 4); this.oW += (oW - this.oW) * ex(dt, 2); this.lift += (lift - this.lift) * ex(dt, lift < this.lift ? 30 : 6); this.lookK += (look - this.lookK) * ex(dt, 3);
    this.move(dt); this.pose(dt);
    B.jawU.rotation.x = -this.jaw * 0.62 - Math.max(0, Math.sin(this.t * 1.7)) * 0.04; B.jawD.rotation.x = this.jaw * 0.5; B.drill.rotation.z = this.da; B.fluke.rotation.x = Math.sin(this.dist * 0.14 + 2) * 0.3 * Math.min(1, this.sp / 20) - this.lift * 0.04;
    this.wet(dt); this.shove(dt); this.rig.setGlow(gl + (this.jaw > 0.5 ? 0.8 * (0.7 + 0.3 * Math.sin(this.t * 14)) : 0)); this.upd(); this.aid();
  }
  howl() { const G = this.G, p = this.p; G.fx.ball(this.w[0], 6, 60, 0.8, [1.6, 0.5, 0.18], 0.8); G.shake(1, p); G.sfx("serpent", p, 1.3); G.sfx("roar", p, 1); G.wave(t1.set(p.x, 0, p.z), 80, 40, 0); }
  /** 冲撞的红色车道 */
  lane(u) { const fx = this.G.fx, p = this.p, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), k = 0.5 + 0.5 * u + 0.25 * Math.sin(this.t * 30); for (const s of [-1, 1]) fx.line(t1.set(p.x + cy * s * 6.5, WY + 0.4, p.z - sy * s * 6.5), t2.set(p.x + cy * s * 6.5 + sy * 260, WY + 0.4, p.z - sy * s * 6.5 + cy * 260), 0.7, 0.7, RED[0] * k, RED[1] * k, RED[2] * k, 0); fx.line(t1.set(p.x, WY + 0.3, p.z), t2.set(p.x + sy * 260, WY + 0.3, p.z + cy * 260), 6, 6, 0.5 * k, 0.07 * k, 0.02 * k, 0); }

  /** 水花、尾迹、水下的红光：让人看得出它在哪 */
  wet(dt) {
    const G = this.G, fx = G.fx, sp = this.sp, tp = this.tp; this.tp = 0; this.g.updateMatrixWorld(true); this.rig.bones.head.localToWorld(this.mw.set(0, 0, 6.6)); if (!this.g.visible) return;
    for (let i = 0; i < NB; i++) {
      const c = this.bp[i], y = c.y - WY, py = this.py[i]; this.py[i] = y; if (tp) continue;
      if (y * py < 0 && Math.abs(y - py) < 8) { for (let j = 0; j < 5; j++) { const a = R() * 6.283, q = rr(3, 9); fx.emit(c.x + Math.cos(a) * 2, WY + 0.2, c.z + Math.sin(a) * 2, Math.cos(a) * q, rr(8, 18), Math.sin(a) * q, rr(0.6, 1.1), 1, rr(2.6, 4.2), 3, 1, 1, 1, { grav: 28, drag: 0.7 }); } fx.emit(c.x, WY + 0.12, c.z, 0, 0, 0, 1, 3, 12, 5, 1.1, 0.95, 0.9); fx.ripples && fx.ripples.drop(c.x, c.z, 4, -0.8); if (i === 0) G.sfx("land", c, 0.5); }
      if (y > -2.3 && y < 2.6) { if (R() < dt * sp * 0.1) fx.spray(c, this.vel.x, this.vel.z, 0.9); }
      else if (y > -5.6 && y <= -2.3 && i < 9 && R() < dt * sp * 0.05) fx.spray(c, this.vel.x, this.vel.z, 0.6); // 只有背鳍划水
      else if (y < -2.5 && y > -28 && i % 2 === 0 && R() < dt * 8) { const k = clamp(1.15 + y / 28, 0.3, 1); fx.emit(c.x, WY + 0.3, c.z, 0, 0, 0, 0.36, 8, 11.5, 0, 1.3 * k, 0.2 * k, 0.05 * k); }
    }
    if (fx.ripples) for (let j = 0; j < 2; j++) { this.ri = (this.ri + 1) % NB; const c = this.bp[this.ri]; if (Math.abs(c.y - WY) < 3) fx.ripples.drop(c.x, c.z, 3.2, -0.35 * Math.min(1, sp / 30)); }
    const p = this.bp[0]; if (p.y < -2 && p.y > -30 && R() < dt * 14) fx.emit(p.x + rr(-3, 3), WY + 0.1, p.z + rr(-3, 3), rr(-1, 1), rr(3, 6), rr(-1, 1), 0.6, 0.5, 1.8, 3, 1, 1, 1, { grav: 6 });
    for (let j = 0; j < 3; j++) if (!this.tkOn[j]) { const c = this.bp[TK[j] + 1]; if (c.y > 0 && R() < dt * 7) { const s = R() < 0.5 ? 1 : -1; t1.copy(c).addScaledVector(this.rx[TK[j] + 1], s * 2.7); fx.spark(t1, 3, 22, [4, 2, 0.6]); fx.emit(t1.x, t1.y, t1.z, rr(-2, 2), rr(4, 8), rr(-2, 2), 1.3, 1.2, 4, 7, 0.5, 0.48, 0.5, { drag: 1.2 }); } } // 炸掉的罐座冒烟
  }
  /** 身体把玩家轻轻挤开（冲刺可以穿过去） */
  shove(dt) { const G = this.G, P = G.pl; if (this.dead || G.mode !== "play" || P.dash > 0 || this.passive) return; const k = Math.min(1, dt * 14); for (let i = 0; i < NB; i++) { const c = this.bp[i]; if (c.y < -3.5 || P.p.y > c.y + 2.6 || P.p.y + 16 < c.y - 2.6) continue; const dx = P.p.x - c.x, dz = P.p.z - c.z, d = Math.hypot(dx, dz), m = (i ? 2.5 : 3.6) + 3.4; if (d < m && d > 0.01) { P.p.x += (dx / d) * (m - d) * k; P.p.z += (dz / d) * (m - d) * k; } } }
  /** 辅助瞄准：2、3 号球是「代理」，指向离玩家最近、露在水面上的两个罐子；嘴没张开时炉心球关掉 */
  aid() {
    const S = this.spheres, P = this.G.pl.p; let a = -1, b = -1, da = 1e9, db = 1e9;
    for (let j = 0; j < 6; j++) { const i = iTK + j, on = this.tkOn[j >> 1]; S[i].off = !on; if (!on || this.w[i].y < 0.3) continue; const d = this.w[i].distanceToSquared(P); if (d < da) { b = a; db = da; a = i; da = d; } else if (d < db) { b = i; db = d; } }
    [a, b].forEach((i, n) => { const s = S[iPX + n]; if (i < 0) { s.off = true; return; } s.off = false; s.b = S[i].b; s.tk = S[i].tk; this.w[iPX + n].copy(this.w[i]); });
    S[iMAW].off = this.jaw < 0.45; this.weak = (this.jaw > 0.5 || a >= 0) && this.st !== "intro" ? 1 : 0;
  }

  // ———— 出场演出 ————
  /** 过场里逐帧调用，k 从 0 到 1（约 8.4s）：0–0.38 贴着水面拱背游过镜头；之后潜到出场点正下方，昂首出水、张嘴、绞刀转起来、长啸 */
  intro(k) {
    if (this.st !== "intro") { this.set("intro"); this.A0.copy(this.p).setY(0); this.ff.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.sd.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); this.ik = 0; this.did = 0;
      const A = this.A0, f = this.ff, s = this.sd; this.lay((q, o) => o.set(A.x + f.x * 34 + s.x * (-78 - q), -1.5 - q * 0.02, A.z + f.z * 34 + s.z * (-78 - q))); this.sp = 30; }
    this.ik = clamp(k, this.ik, 1);
  }
  introStep(dt, fresh) {
    const G = this.G, A = this.A0, f = this.ff, s = this.sd, p = this.p, k = this.ik;
    if (this.q === 0) { if (k < 0.38) { this.go(dt, A.x + f.x * 34 + s.x * 300, -0.4 + 4.3 * Math.sin((this.dist + 14) * 0.16), A.z + f.z * 34 + s.z * 300, 30, 0.5, 1.2, 12); return; } this.nq(); this.lay((q, o) => { const r = 22, a = Math.min(q / r, 1.5708), b = r * (1 - Math.cos(a)) + Math.max(0, q - 34.56); o.set(A.x - f.x * b, -32 - r * Math.sin(a) - Math.max(0, q - 34.56) * 0.1, A.z - f.z * b); }); this.sp = 20; this.c.copy(A); }
    this.go(dt, A.x + f.x * 18, 24, A.z + f.z * 18, clamp((24.5 - p.y) * 2.4, 0, 24), 1.0, 1.4, 15); if (p.y > 23) this.sp *= Math.exp(-dt * 4);
    if (p.y < 0) { this.c.set(p.x, 0, p.z); this.spot(dt, 2); } else if (!this.air) { this.air = 1; G.fx.splash(this.c, 3.4); G.sfx("slam", p, 1); G.shake(1, p); }
    if (k > 0.78 && !this.did) { this.did = 1; this.howl(); }
  }
  /** 过场结束 / 被跳过：摆成昂首的姿势（没演完也一样），开打 */
  endIntro() {
    if (this.st !== "intro") return; const A = this.A0, f = this.ff;
    if (this.q === 0 || this.p.y < 12) this.lay((q, o) => { const a = Math.min(q / 30, 1.1), r = 26; o.set(A.x + f.x * (18 - r * Math.sin(a) - Math.max(0, q - 33) * 0.95), Math.max(-14, 20 - r * (1 - Math.cos(a)) * 1.9 - Math.max(0, q - 33) * 0.3), A.z + f.z * (18 - r * Math.sin(a) - Math.max(0, q - 33) * 0.95)); });
    this.sp = 0; this.air = 1; this.set(this.passive || (this.opt && this.opt.passive) ? "idle" : "cruise"); this.cd = 2.4; this.fcd = 3;
  }
}

const spheres = [
  { b: "head", o: [0, 0.2, 2.6], r: 3.7 }, // 0 头（主体，瞄准 / 镜头用它）
  { b: "head", o: [0, 0, 6.3], r: 2.7, weak: 1, off: true }, // 1 吸口炉心：张嘴时才能打
  { b: "tank2.L", o: [0, 0, 0], r: 2.3, weak: 1, off: true, tk: 0 }, { b: "tank2.R", o: [0, 0, 0], r: 2.3, weak: 1, off: true, tk: 0 }, // 2、3 辅助瞄准代理（运行时指向最近的两个露出水面的罐子）
];
TK.forEach((k, j) => { for (const s of "LR") spheres.push({ b: `tank${k}.${s}`, o: [0, 0, 0], r: 2.3, weak: 1, tk: j }); }); // 4–9 冷却罐
for (let i = 0; i < NS; i++) spheres.push({ b: "seg" + i, o: [0, 0, 0], r: 2.9, mult: 0.5 }); // 10–21 管段装甲
spheres.push({ b: "tail", o: [0, 0, -0.5], r: 2.6, mult: 0.5 }); // 22 尾

/** 出场过场（主程序 bossIntro 调用）：① 风浪里一道拱背贴着镜头游过 ② 水面翻涌，头破水昂起 ③ 仰拍：张嘴、绞刀飞转、长啸 */
function intro(b, { G, fx, hud, cam, lerp, sm, V }) {
  b.intro(0); const A = b.A0.clone(), f = b.ff.clone(), s = b.sd.clone(), T = 8.4, at = (a, q, y) => [A.x + f.x * a + s.x * q, y, A.z + f.z * a + s.z * q], L = new V(...at(34, -60, 2));
  return {
    shots: [
      { d: 3.2, in: () => { G.sfx("horn", null, 0.7); G.sfx("steam", null, 0.6); }, at: (k, t, dt) => { b.intro(t / T); L.lerp(new V(b.p.x, 2.5, b.p.z), 1 - Math.exp(-(dt || 0.016) * 3)); G.shake(0.1); cam(at(58, lerp(-22, -14, k), 2.4), [L.x, L.y, L.z], 44, 0.04); } },
      { d: 2.8, in: () => { G.sfx("bigstep", null, 1); }, at: (k, t) => { b.intro((3.2 + t) / T); G.shake(0.22); cam(at(lerp(64, 57, k), 24, lerp(3.2, 6.5, k)), [A.x + f.x * 20, lerp(2, 18, sm(k * 1.15)), A.z + f.z * 20], 48, -0.05); } },
      { d: 2.4, in: () => { hud.big(b.name, "SERPENT · 旧时代绞吸疏浚管线"); }, at: (k, t) => { b.intro((6 + t) / T); G.shake(0.14); cam([b.p.x + f.x * lerp(40, 35, k) - s.x * 12, 3.4, b.p.z + f.z * lerp(40, 35, k) - s.z * 12], [b.p.x + f.x * 3, b.p.y - 2.5, b.p.z + f.z * 3], 40, 0.06); } },
    ],
    end: () => { b.endIntro(); G.say && G.say("xi", "是那条旧疏浚管线……它整条活过来了。打它身上发光的冷却罐！"); },
  };
}

register("eel", { C: Eel, name: "潜蛟", hp: 9000, r: 6, kb: 0, score: 4000, tide: 40, big: 1, noPush: true, spheres, intro, tip: "打爆身侧发光的冷却罐让它瘫痪，再打张开的嘴" });
