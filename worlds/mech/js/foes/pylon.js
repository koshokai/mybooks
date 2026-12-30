/*
 * 缚潮塔 pylon：被「蚀」寄生的旧信号塔，固定不动的狙击炮台 / 可破坏目标
 * 平时三片花瓣合拢（只吃 25% 伤害）。循环：张开 → 红线跟踪 1.3s → 定住 0.35s → 沿定住的线照射 0.9s → 散热 2.2s（透镜裸露 = 弱点）→ 合拢。
 * 每第三轮（或者你贴到塔脚 10m 内）改为从塔基放出一圈扩散浪（跳）。精英：照射后再追加一道 25° 的贴地横扫（跳）。
 * opt.shielded = true 时完全无敌（外面转着一圈光环），任务脚本把 f.opt.shielded 设回 false 即可解除。
 */
import * as THREE from "three";
import { Foe, register } from "../foes.js";

const V = THREE.Vector3, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, ex = (dt, k) => 1 - Math.exp(-dt * k);
const wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
const t1 = new V(), t2 = new V(), t3 = new V();
const AX = [90, 210, 330].map((a) => new V(-Math.sin((a * PI) / 180), Math.cos((a * PI) / 180), 0)); // 三片花瓣的铰轴（眼骨骼局部）
const LENS = 1, RANGE = 230, SWEEP = (25 * PI) / 180;

class Pylon extends Foe {
  init() {
    const B = this.rig.bones; this.weak = 0; this.open = 0; this.n = 0; this.hy = 0; this.ep = 0.1; this.blk = 0; this.b2 = 0; this.y0 = this.p.y; this.shd = !!this.opt.shielded; this.cd = rr(1, 2.4);
    this.lo = this.lo || new V(); this.aimP = this.aimP || new V(); this.dir = this.dir || new V(); this.dir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.lo.copy(this.p).setY(this.p.y + 17.8);
    B.root.quaternion.identity(); for (let i = 0; i < 3; i++) { B["petal" + i].scale.setScalar(1); B["petal" + i].quaternion.identity(); } B.head.rotation.set(0, 0, 0); B.eye.rotation.set(0.1, 0, 0); this.set("idle");
  }
  damage(d, p, dir, melee) {
    if (!this.on || this.dead) return 0; const G = this.G, sh = this.opt.shielded, shut = this.open < 0.5;
    if ((sh || shut) && this.blk <= 0) { this.blk = 0.12; const q = p || this.w[0]; G.fx.spark(q, sh ? 12 : 5, 40, sh ? [3, 0.6, 2.2] : [4.5, 1.6, 0.4], null, 0.5); G.sfx("block", q, 0.8); if (sh) G.sfx("tick", q, 0.7); }
    if (sh) return 0;
    return super.damage(shut ? d * 0.25 : d, p, null, melee);
  }
  /** 沿 dir 的射线打到水面（或 330m）的长度 */
  reach(dir) { return dir.y < -0.02 ? Math.min(330, (this.lo.y - 0.9) / -dir.y) : 330; }
  line(w, e) { const G = this.G, o = this.lo, L = Math.min(this.reach(this.dir), G.world.ray(o, this.dir, 330)); G.fx.line(o, t3.copy(o).addScaledVector(this.dir, L), w, w, e, e * 0.1, e * 0.04, 0); G.fx.emit(o.x, o.y, o.z, 0, 0, 0, 0.06, 2 + e * 0.6, 1, 0, 4, 0.7, 0.2); }
  beam() { const o = this.lo; this.G.beam(o, t3.copy(o).addScaledVector(this.dir, this.reach(this.dir)), 1.6, 0); }
  /** 横扫用：方位角 a、水平距离 r 处贴水面的点 → this.dir */
  low(a, r) { this.dir.set(this.p.x + Math.sin(a) * r, 1.5, this.p.z + Math.cos(a) * r).sub(this.lo).normalize(); }
  update(dt) {
    this.base(dt); const G = this.G, P = G.pl, B = this.rig.bones, fx = G.fx, F = G.hard > 1 ? 1.2 : 1, T = this.stT * F, o = this.lo;
    const dx = P.p.x - this.p.x, dz = P.p.z - this.p.z, d = Math.hypot(dx, dz); this.cd -= dt; this.blk -= dt;
    let gl = 0.55 + Math.sin(this.t * 2.2) * 0.12, open = 0, weak = 0, hyT = Math.sin(this.t * 0.33) * 1.3, epT = 0.1, rate = 0.45, face = false;
    const track = (k) => this.aimP.lerp(t2.set(P.p.x, P.p.y + 6, P.p.z), ex(dt, k)), aimAt = () => this.dir.copy(this.aimP).sub(o).normalize();
    if (this.st !== "fall") this.p.y = this.y0;
    switch (this.st) {
      case "idle": if (this.cd <= 0 && d < RANGE && G.canAttack()) { this.n++; if (this.n % 3 === 0 || d < 10) this.set("pulse"); else { this.set("open"); this.b2 = 0; G.sfx("servo", this.p, 1); this.aimP.set(P.p.x, P.p.y + 6, P.p.z); } } break;
      case "open": open = 1; face = true; track(10); aimAt(); rate = 3; gl = 0.9; if (T > 0.7) { this.set("track"); G.sfx("charge", this.p, 1); } break;
      case "track": open = 1; face = true; track(10); aimAt(); rate = 4; gl = 1 + T * 1.3; this.line(0.3, 2.2); if (T > 1.3) { this.set("lock"); G.sfx("lock", this.p, 1); G.sfx("beep", this.p, 1); } break;
      case "lock": open = 1; face = true; rate = 4; gl = 3.2 + Math.sin(this.t * 60) * 0.6; this.line(0.7, 5); if (T > 0.35) { this.set("fire"); G.sfx("beam", this.p, 1.2); G.sfx("eshot", this.p, 0.8); } break;
      case "fire": open = 1; face = true; rate = 4; gl = 4.2; this.beam(); G.shake(0.1, o); if (T > 0.9) { if (this.elite && !this.b2) { this.b2 = 1; this.set("aim2"); this.sw = R() < 0.5 ? 1 : -1; G.sfx("charge", this.p, 1); } else this.cool(); } break;
      case "aim2": { // 精英：追加一道 25° 贴地横扫。先 0.3s 重新对准，再亮出起止两条红线
        open = 1; face = true; rate = 4; gl = 1.5 + T * 3; if (T < 0.3) { track(12); this.sa = Math.atan2(this.aimP.x - this.p.x, this.aimP.z - this.p.z); this.sr = Math.max(24, Math.hypot(this.aimP.x - this.p.x, this.aimP.z - this.p.z)); }
        this.low(this.sa + this.sw * SWEEP * 0.5, this.sr); this.line(0.3, 1.6); this.low(this.sa - this.sw * SWEEP * 0.5, this.sr); this.line(0.6, 2 + T * 4);
        if (T > 0.7) { this.set("fire2"); G.sfx("beam", this.p, 1.2); } break; }
      case "fire2": open = 1; face = true; rate = 5; gl = 4.2; this.low(this.sa + this.sw * SWEEP * (T / 0.9 - 0.5), this.sr); this.beam(); G.shake(0.1, o); if (T > 0.9) this.cool(); break;
      case "cool": open = 1; weak = 1; gl = 0.35; hyT = this.hy; epT = 0.3; if (R() < dt * 24) fx.emit(o.x + rr(-0.6, 0.6), o.y + rr(-0.6, 0.6), o.z + rr(-0.6, 0.6), this.dir.x * 5 + rr(-2, 2), rr(4, 8), this.dir.z * 5 + rr(-2, 2), 1.5, 1.2, 4.5, 7, 0.9, 0.82, 0.8, { drag: 1.5 }); if (this.stT > 2.2) { this.set("close"); G.sfx("servo", this.p, 0.8); } break;
      case "close": hyT = this.hy; if (T > 0.6) { this.set("idle"); this.cd = rr(1.2, 2.2) / F; } break;
      case "pulse": // 塔基扩散浪：天线环蓄光 1s + 塔基红圈
        if (!this.did) { this.did = 1; fx.marker(t1.set(this.p.x, 0, this.p.z), 10, 1.0 / F); G.sfx("charge", this.p, 1.1); }
        if (T < 1) { gl = 1 + T * 3.4; for (let i = 0; i < 3; i++) { const a = this.t * 5 + (i * PI * 2) / 3, r = 9 * (1 - T) + 2.4; fx.line(t1.set(this.p.x + Math.sin(a) * r, this.y0 + 1.2 + T * 3, this.p.z + Math.cos(a) * r), t2.set(this.p.x + Math.sin(a + 0.7) * r, this.y0 + 1.2 + T * 3, this.p.z + Math.cos(a + 0.7) * r), 0.4, 0.4, 3.2, 0.5, 0.12, 0); } }
        else if (this.did === 1) { this.did = 2; t1.set(this.p.x, 0, this.p.z); G.wave(t1, 130, 38, 70); fx.splash(t1, 3); fx.ball(t2.set(this.p.x, 3, this.p.z), 3, 20, 0.4, [1.8, 0.6, 0.2], 0.8); G.sfx("spike", this.p, 1.1); G.sfx("slam", this.p, 0.8); G.shake(0.7, this.p); }
        if (T > 2) { this.set("idle"); this.cd = rr(1.4, 2.4) / F; } break;
      case "fall": { // 倒塌：1.6s 倒向 fa，然后沉下去
        const u = this.stT / 1.6, a = 1.36 * Math.min(1, u * u), fl = this.fa - this.yaw; B.root.quaternion.setFromAxisAngle(t1.set(Math.cos(fl), 0, -Math.sin(fl)), a); this.p.y = this.y0 - 6.5 * sm((this.stT - 1.3) / 1.1); gl = this.stT < 1 && R() < 0.3 ? 1.6 : 0;
        if (R() < dt * 16) fx.spark(this.w[2 + Math.floor(R() * 3)], 6, 28, [4.5, 2, 0.6]);
        if (u >= 1 && !this.did) { this.did = 1; const s = Math.sin(this.fa), c = Math.cos(this.fa); for (const k of [8, 14, 19]) fx.splash(t1.set(this.p.x + s * k, 0, this.p.z + c * k), k > 15 ? 3 : 2); t1.set(this.p.x + s * 17, 2.5, this.p.z + c * 17); fx.boom(t1, 1.7); fx.debris(t1, 14, 30); G.sfx("slam", t1, 1.2); G.sfx("boom", t1, 1); G.shake(1, t1); }
        if (this.stT > 2.5) { this.gone(); return; } break; }
    }
    // 外层护罩：两圈反向转的虚线光环
    const sh = !!this.opt.shielded; if (sh && this.st !== "fall") for (let j = 0; j < 2; j++) { const r = 8.2 - j * 1.6, y = this.y0 + 5 + j * 10 + Math.sin(this.t * 1.3 + j * 2) * 0.8, a0 = this.t * (j ? -0.9 : 0.7); for (let i = 0; i < 8; i++) { const a = a0 + (i * PI) / 4; fx.line(t1.set(this.p.x + Math.sin(a) * r, y, this.p.z + Math.cos(a) * r), t2.set(this.p.x + Math.sin(a + 0.5) * r, y, this.p.z + Math.cos(a + 0.5) * r), 0.8, 0.8, 3.2, 0.6, 2.3, 0); } }
    if (this.shd && !sh) { t1.copy(this.p).setY(this.y0 + 11); fx.ball(t1, 8, 16, 0.5, [2.4, 0.5, 1.7], 0.9); fx.spark(t1, 30, 50, [3, 0.6, 2.2]); G.sfx("break", t1, 1); } this.shd = sh;
    // 炮塔头跟随
    if (face) { hyT = wrap(Math.atan2(this.dir.x, this.dir.z) - this.yaw); epT = clamp(Math.asin(clamp(-this.dir.y, -1, 1)), -0.6, 0.85); }
    this.hy += clamp(wrap(hyT - this.hy), -rate * dt, rate * dt); this.ep += (epT - this.ep) * ex(dt, 7); this.open += (open - this.open) * ex(dt, open ? 6 : 5); this.weak += (weak - this.weak) * ex(dt, 8);
    if (this.st !== "fall") { B.head.rotation.y = this.hy; B.eye.rotation.x = this.ep; for (let i = 0; i < 3; i++) B["petal" + i].quaternion.setFromAxisAngle(AX[i], this.open * 1.22 + (this.st === "cool" ? Math.sin(this.t * 3 + i) * 0.03 : 0)); }
    this.g.rotation.y = this.yaw; this.rig.setGlow(gl + this.weak * 1.3 * (0.7 + 0.3 * Math.sin(this.t * 14))); this.upd(); B.eye.localToWorld(o.set(0, 0, 2.2));
  }
  cool() { this.set("cool"); this.G.sfx("steam", this.p, 1); }
  die() {
    const G = this.G, B = this.rig.bones, c = t1.copy(this.w[LENS]), P = G.pl.p; this.hp = 0; this.set("fall"); this.weak = 0; this.fa = Math.atan2(this.p.x - P.x, this.p.z - P.z) + rr(-0.6, 0.6);
    G.fx.boom(c, 1.7); G.fx.spark(c, 34, 60, [5, 2, 0.6]); G.fx.debris(c, 16, 36); for (let i = 0; i < 3; i++) B["petal" + i].scale.setScalar(0.001); G.sfx("boom2", c, 1.1); G.sfx("break", c, 1); G.shake(0.9, c); G.onKill(this);
  }
}

register("pylon", { C: Pylon, model: "xpylon", name: "缚潮塔", hp: 900, r: 5, kb: 0, score: 500, tide: 20, body: [5, 22], spheres: [
  { b: "head", o: [0, 2.6, 0.5], r: 3.3 },               // 炮塔头（锁定点）
  { b: "eye", o: [0, 0, 2.3], r: 2.0, weak: 1 },          // 透镜：散热时是弱点
  { o: [0, 11.5, 0], r: 2.6 }, { o: [0, 7, 0], r: 2.9 }, { o: [0, 2.8, 0], r: 3.4 }, // 立柱 / 锚腿根部
] });
