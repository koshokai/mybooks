/*
 * 蚀兵 —— 灯站自己的守卫机。四十年前归灯号留在每座灯下的，现在被蚀穿走了。拿刀的你，终于有了拿刀的对手。
 * 蚀刃 blade  ：拖着拆船刀冲过来。举刀（刀口发红 + 地上红线，0.65s）→ 突进一刀 → 收刀时露出破绽。远处开枪它会横刀挡掉一半；
 *               它突进的时候你也在挥刀 = 拼刀：谁也不受伤，它被弹开、失衡。砍完一刀你还在跟前就接着追一刀；你跑远了或者飞起来，它起跳扑过来。
 * 蚀盾 shield ：举着大盾慢慢压过来，正面的枪只剩四分之一。绕后、砍、或者把盾打碎。攻击：顶盾冲撞。
 * 蚀铳 gunner ：远远跟着你，红线瞄准 → 三连发。你靠近它就往后跳，追上去一刀就倒。
 * 近战的会一路追着你：跑得比你推进还快一点，楼和石头挡着就绕路（guide.js）。同一时间最多 一 / 二 / 三 台（按难度）在出手，没轮到的贴在外圈等。
 */
import * as THREE from "three";
import { Foe, register } from "../foes.js";
import { createRig } from "../lan.js";
import { createAnimator } from "../anim.js";
import { Kit3, kit, strip, sword } from "../arms.js";

const V = THREE.Vector3, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ex = (dt, k) => 1 - Math.exp(-dt * k);
const wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
const t1 = new V(), t2 = new V(), t3 = new V(), HOT = [4.8, 0.9, 0.4];
export const MINE = new Set(["blade", "shield", "gunner"]);

/** 旧守卫机的漆：熏黑的铁灰，锈橙的警示色，红眼 */
export const PAINT = {
  blade: { id: "tb", A: 0x24262a, A2: 0x7a2c14, B: 0x0b0b0d, C: 0x9a7a3a, G: 0xff2a18, metal: 0 },
  shield: { id: "ts", A: 0x33302a, A2: 0x5a1f14, B: 0x0c0b0b, C: 0x8a6a34, G: 0xff3a16, metal: 0 },
  gunner: { id: "tg", A: 0x2b2d35, A2: 0x6b2430, B: 0x0b0b0e, C: 0x75797f, G: 0xff2430, metal: 0 },
};
export const KIT = {
  blade: { run: 46, cap: 62, near: 12, far: 24, wind: 0.62, dash: 0.27, reach: 58, dmg: 54, kb: 0.9, moves: ["slash1", "slash2"], block: 0.5, tough: 0.42, rec: 0.95, leap: [54, 128, 10], lane: 4.5 },
  shield: { run: 31, cap: 46, near: 15, far: 30, wind: 0.85, dash: 0.5, reach: 66, dmg: 74, kb: 1.5, moves: ["slash1", "slash2"], block: 0.25, tough: 0.5, rec: 1.35, lane: 8 },
  gunner: { run: 30, near: 84, far: 150, wind: 0.95, dmg: 26, block: 1, tough: 0.3, rec: 0.7, sp: 235 },
};
/** 塔盾：半人高的厚钢板，中间一道发红的观察缝。背面朝 −Z，原点在握把 */
let SHIELD = null;
const tower = () => {
  if (!SHIELD) { const D = [0.06, 0.064, 0.074], M = [0.17, 0.165, 0.16], O = [0.36, 0.12, 0.045], k = new Kit3(); k.loft([[-6.8, 3.2, 0.5, 0, 0.5], [-5.2, 6.4, 0.8, 0, 0.15], [-1.2, 7.4, 0.95, 0, 0], [5.6, 6.6, 0.85, 0, 0.1], [7.6, 3.4, 0.5, 0, 0.45]], M, { axis: "y", c: 0.1 }); for (const q of [1, -1]) k.loft([[-5.0, 0.9, 1.3, 2.75 * q, -0.05], [-1.2, 1.0, 1.5, 3.2 * q, -0.1], [5.4, 0.9, 1.3, 2.85 * q, 0]], D, { axis: "y", c: 0.2 }); for (const [y, h, c] of [[-4.6, 0.5, O], [4.1, 1.0, O], [1.4, 0.5, D]]) k.loft([[y, 5.6, 1.25], [y + h, 5.6, 1.25]], c, { axis: "y", c: 0.1 }); k.loft([[-2.5, 3.9, 1.5], [-1.5, 3.9, 1.5]], D, { axis: "y", c: 0.15 }).loft([[-2.2, 3.1, 1.66], [-1.85, 3.1, 1.66]], [1, 1, 1], { axis: "y", glow: true, c: 0.1 }); SHIELD = k; }
  return kit(SHIELD, [1.5, 0.28, 0.1]);
};

export class Trooper extends Foe {
  constructor(G, type, model, o) {
    const rig = createRig(model, { physical: false, dirt: 1, wearK: 1.6, glow: 3.4 }); rig.setPaint(PAINT[type]); super(G, type, model, o, rig); G.scene.add(this.g); this.K = KIT[type]; this.an = createAnimator(rig); if (type === "blade") for (const n in rig.bones) if (/^wing/.test(n)) rig.bones[n].scale.setScalar(0.001); /* 没有翅膀：会飞的那台是王牌 */ if (type === "blade" || type === "shield") { strip(rig, true, true); const o = (this.arm = type === "blade" ? sword() : tower()); (type === "blade" ? rig.bones.blade : this.g).add(o); this.edge = o.children.find((m) => m.name === "glow"); this.eC = this.edge.material.color.clone(); }
    this.S = { vx: 0, vz: 0, vy: 0, grounded: true, boost: false, aim: false, aimDir: new V(0, 0, 1), twist: 0, pitch: 0, power: 1, moveRate: 1 }; this.lo = new V();
  }
  init() { // 从天上砸下来
    this.st = "in"; if (this.p.y < 40) this.p.y = 95; this.v.set(0, -30, 0); this.gr = false; this.weak = 0; this.bal = 0; this.wear = 0; this.broke = false; this.side = R() < 0.5 ? 1 : -1; this.cd = rr(0.6, 1.6); this.blk = 0; this.hop = 0; this.stuck = 0; this.away = 0; this.n = 0; this.combo = 0; this.jc = rr(0.5, 2); this.nd = [0, 1]; this.lb = null; this.an.reset(); this.an.st.power = 1; if (this.arm) this.arm.visible = true; if (this.elite) this.g.scale.setScalar(this.k = 1.14); this.rig.setGlow(1); this.g.visible = true;
  }
  upd() { const k = this.k; this.w[0].set(this.p.x, this.p.y + 10 * k, this.p.z); this.w[1].set(this.p.x, this.p.y + 15.6 * k, this.p.z); this.w[2].set(this.p.x, this.p.y + 4.5 * k, this.p.z); }
  go(s) { this.st = s; this.stT = 0; this.did = 0; }
  get duel() { return true; } /* 会近身对砍的敌人：锁定和挥刀都优先找它 */
  open() { return this.st === "rec" || this.st === "stag" || this.st === "dash"; }
  stagger(t = 1.5) { if (this.tb > 0) t = Math.max(t, this.tb); /* 破防还没结束，别的踉跄不许把它缩短 */ this.bal = 0; this.wear = 0; this.stagT = t; this.go("stag"); this.an.stop(); this.an.hurt(1.7, 0, 1); this.G.fx.ball(this.w[0], 2, 16, 0.3, [2, 1.3, 0.6], 0.85); this.G.sfx("break", this.p, 0.8); }
  damage(d, p, dir, melee) {
    if (!this.on || this.dead) return 0; const G = this.G, K = this.K; if (this.st === "in") d *= 0.3;
    if (dir && !melee && !this.broke && K.block < 1 && !this.open() && this.st !== "in" && -(dir.x * Math.sin(this.yaw) + dir.z * Math.cos(this.yaw)) > 0.25) { // 正面挡枪：挡得多了会破防；重炮一发就能震开
      const heavy = d >= 110; this.wear += d * (heavy ? 1.6 : 1); d *= heavy ? Math.max(0.6, K.block) : K.block; if (this.blk < 0.35) { G.fx.spark(p || this.w[0], 7, 44, [4.5, 1.8, 0.5], null, 0.5); G.sfx("block", this.p, 0.5); } this.blk = 0.55;
      if (this.wear > this.max * (this.type === "shield" ? 0.95 : 0.7)) { const r = super.damage(d, p, null, false); if (!this.dead) this.shatter(); return r; }
    }
    if (melee && this.type === "shield" && !this.broke && !this.open()) { this.wear += d * 1.7; d *= 0.6; this.blk = 0.4; }
    const r = super.damage(d, p, dir, melee); this.fl *= 0.8; if (this.dead) return r; if (this.type === "shield" && this.wear > this.max * 0.95 && !this.broke) { this.shatter(); return r; }
    this.bal += melee ? d * 1.35 : d * 0.5; if (this.bal > this.max * K.tough && this.st !== "stag" && this.st !== "in") this.stagger(melee ? 1.5 : 1.1); return r;
  }
  shatter() { if (this.type === "shield") { this.broke = true; this.arm.getWorldPosition(t1); this.G.fx.debris(t1.clone(), 14, 34); this.G.fx.boom(t1, 0.7); this.arm.visible = false; this.G.sfx("boom", this.p, 0.6); } this.stagger(this.type === "shield" ? 2.2 : 1.3); }
  /** 同时出手的不超过一台；炮火猛时两台 */
  turnOk() { const G = this.G; let n = 0; for (const f of G.foes) if (f !== this && f.on && !f.dead && MINE.has(f.type) && f.type !== "gunner" && (f.st === "wind" || f.st === "dash" || f.st === "leap")) n++; return n < this.caps(1); }
  /** 同时允许几台出手：按难度，前三关少一台 */
  caps(k) { const G = this.G; return Math.max(1, k + (G.lvD ?? 1) - (G.chap <= 3 ? 1 : 0)); }
  /** 追人的速度：你跑得越快它越快，有上限；瞬闪还是甩得掉 */
  pace(base, d) { const P = this.G.pl, K = this.K; return P.asset ? base : d > 200 ? Math.max(base * 1.3, K.cap || 0) : Math.min(K.cap || base, Math.max(base, Math.hypot(P.v.x, P.v.z) * 1.08 + 6)); }
  /** 该不该扑：离得远、或者你悬在半空够不着 */
  canLeap(d, dy, gr) { const L = this.K.leap; return !!L && !this.G.pl.asset && this.gr && this.jc <= 0 && dy < 60 && d < L[1] && (d > L[0] + gr || dy > 15); }
  /** 起跳扑斩：蹲下蓄力（刀亮）→ 算好落点、画红圈 → 跳过去砸下。红圈画好就不再改 */
  leap(dt, ux, uz, d) {
    const G = this.G, P = G.pl, K = this.K, fx = G.fx, an = this.an, W = 0.44, T = 0.66, r = K.leap[2] * (this.type === "chui" ? this.k : 1); let ac = 9, gl = 2 + this.stT * 4;
    if (this.did < 2) { if (!this.did) { this.did = 1; an.play(this.type === "chui" ? "wave" : "slash2"); G.sfx("charge", this.p, 0.8); G.threat(this.p); } if (an.st.move) an.st.mt = Math.min(an.st.mt, 0.16); if (this.stT >= W) { this.did = 2; this.hitP = 0; const l = Math.min(1, 40 / (Math.hypot(P.v.x, P.v.z) || 1)); this.tx = P.p.x + P.v.x * l * T * 0.72; this.tz = P.p.z + P.v.z * l * T * 0.72; const X = this.tx - this.p.x, Z = this.tz - this.p.z, D = Math.hypot(X, Z) || 1, go = Math.max(0, D - 7); this.lx = X / D; this.lz = Z / D; const y1 = P.p.y > 9 ? P.p.y : 0; this.v.set((this.lx * go) / T, (y1 - this.p.y) / T + 26 * T, (this.lz * go) / T); this.gr = false; fx.marker(t1.set(this.tx, 0, this.tz), r, T + 0.06); G.sfx("jump", this.p, 0.9); if (fx.splash) fx.splash(this.p, 1.4); } return [0, 0, ac, Math.atan2(ux, uz), gl]; }
    ac = 0; gl = 4; const face = Math.atan2(this.lx, this.lz), u = this.stT - W; if (this.did === 2) { if (an.st.move && u < T - 0.16) an.st.mt = Math.min(an.st.mt, 0.17); if (this.type !== "chui" && !this.ram()) this.blade(1);
      const near = Math.hypot(P.p.x - this.p.x, P.p.y - this.p.y, P.p.z - this.p.z); if (!this.hitP && u > 0.3 && near < 11) { this.hitP = 1; if (this.clashed()) return null; if (G.slashed(K.dmg, this.w[0], K.kb)) { fx.hit(t1.set(P.p.x, P.p.y + 9, P.p.z), [5, 1.6, 0.6], 2); G.sfx("cleave", P.p, 0.8); } else if (G.parried) { G.parried = false; this.stagger(2); return null; } }
      if ((this.gr && u > 0.12) || u > 1.5) { this.did = 3; this.v.set(0, 0, 0); t1.set(this.p.x + this.lx * 5, 0, this.p.z + this.lz * 5); fx.splash(t1, 2); fx.ball(t2.copy(t1).setY(2), 2, r * 1.2, 0.28, [1.6, 0.6, 0.25], 0.7, 0.05); fx.arc(this.p, 9, face, -1.35, 15, 0.3, 0.1, HOT); G.shake(0.6, t1); G.sfx("slam", t1, 0.8); if (!this.hitP) { this.hitP = 1; G.area(t1, r, K.dmg, 9); } } return [0, 0, this.did === 3 ? 12 : 0, face, gl]; }
    if (this.stT > W + T + 0.24) { this.jc = rr(3, 5.5); const on = this.type !== "chui" && d < 40 && this.chain(1); if (on) this.again(1); else { this.combo = 0; this.go("rec"); } } return [0, 0, 12, face, 1];
  }
  /** 出刀前算一点提前量：直着跑躲不掉，要闪、要拐弯 */
  aimAt(d, left) { const P = this.G.pl, K = this.K, s = Math.hypot(P.v.x, P.v.z), q = P.asset || s < 1 ? 0 : (Math.min(s, 46) / s) * (K.wind * left * 0.8 + 0.12), X = P.p.x + P.v.x * q - this.p.x, Z = P.p.z + P.v.z * q - this.p.z, l = Math.hypot(X, Z) || 1; this.lx = X / l; this.lz = Z / l; this.ld = l; this.ly = P.p.y; }
  /** 拼刀：你也正在挥刀，把它弹开 */
  clashed() { const G = this.G, P = G.pl, fx = G.fx; if (P.asset || !G.slashing || !G.slashing()) return false; t1.set((P.p.x + this.p.x) / 2, P.p.y + 10, (P.p.z + this.p.z) / 2); fx.hit(t1, [6, 4, 2], 2.4); fx.spark(t1, 28, 76, [5, 3, 1.2]); G.sfx("parry", null, 1); G.slow(0.12, 0.18); G.shake(0.5); this.kx -= (this.lx || 0) * 60; this.kz -= (this.lz || 0) * 60; P.inv = Math.max(P.inv || 0, 0.45); G.clash = (G.clash || 0) + 1; G.unslash(); G.tac && G.tac.clash(this); this.stagger(1.6); return true; }
  /** 一套最多几刀 */
  chain(n) { const lv = this.G.lvD ?? 1; return n < 1 + lv + (this.elite ? 1 : 0) - (this.G.chap <= 3 ? 1 : 0); }
  /** 接着追下一刀：预警短一点，但一定有 */
  again(n) { this.go("wind"); this.combo = n; this.did = 1; if (!this.ram()) this.an.play(this.K.moves ? this.K.moves[this.n++ % 2] : this.n++ % 2 ? "slash1" : "slash2"); this.stT = this.K.wind * 0.34; this.G.sfx("charge", this.p, 0.5); if (!this.G.pl.asset) this.G.threat(this.p); }
  update(dt) {
    this.base(dt); const G = this.G, P = G.pl, K = this.K, S = this.S, an = this.an, w = G.world, fx = G.fx, me = !P.asset, gr = P.asset ? P.asset.r : 0, dx = P.p.x - this.p.x, dz = P.p.z - this.p.z, d = Math.hypot(dx, dz) || 1, dy = P.p.y - this.p.y, ux = dx / d, uz = dz / d, F = 0.85 + 0.15 * G.aggr, gun = this.type === "gunner";
    let tx = 0, tz = 0, ac = 4, face = Math.atan2(ux, uz), boost = false, aim = false, gl = 1; this.blk -= dt; this.hop -= dt; this.jc -= dt; this.wear = Math.max(0, this.wear - this.max * 0.05 * dt); this.bal = Math.max(0, this.bal - this.max * 0.06 * dt); this.cd -= dt * F; this.weak += ((this.open() && this.st !== "dash" ? 1 : 0) - this.weak) * ex(dt, 12);
    switch (this.st) {
      case "in": gl = 1.6; if (this.gr) { if (this.stT > 0.75) this.go("hunt"); } else { this.stT = 0; if (R() < dt * 50) fx.emit(this.p.x, this.p.y + 6, this.p.z, rr(-3, 3), 26, rr(-3, 3), 0.4, 2.6, 7, 4, 2.4, 0.7, 0.2); } break;
      case "hunt": {
        const fly = P.jet && me, lost = me && (dy > 34 || fly); this.away = lost ? this.away + dt : 0; const hold = gun || this.turnOk() ? 0 : 11 /* 没轮到：贴在外圈 */, run = d > K.far + gr + hold; boost = run || (gun && d < K.near); const r = run ? 1 : d < K.near + gr + hold ? (gun ? -1 : -0.35) : gun ? 0.12 : 0.4, s = this.side * (run ? 0.1 : gun ? 0.8 : 0.7); if (R() < dt * 0.4) this.side *= -1; let vm = K.run * (0.85 + 0.15 * G.pace) * (run && d > 120 ? 1.5 : 1), nx = ux, nz = uz; if (run) { if (!gun) vm = this.pace(vm, d); if (G.guide) { G.guide.chase(this, this.nd); nx = this.nd[0]; nz = this.nd[1]; face = Math.atan2(nx, nz); } } tx = (nx * r - nz * s) * vm; tz = (nz * r + nx * s) * vm; aim = gun && d < 210;
        for (const f of G.foes) if (f !== this && f.on && !f.dead && MINE.has(f.type)) { const ax = this.p.x - f.p.x, az = this.p.z - f.p.z, l = Math.hypot(ax, az); if (l < 20 && l > 0.01) { tx += (ax / l) * (20 - l) * 2; tz += (az / l) * (20 - l) * 2; } } /* 彼此让开，别叠在一起 */
        if (G.mode !== "play") break;
        if (gun) { if (d < 40 && this.jc <= 0 && this.gr) { this.jc = 3.4; this.v.set(-ux * 52 - uz * 14 * this.side, 24, -uz * 52 + ux * 14 * this.side); this.gr = false; G.sfx("dash", this.p, 0.6); } else if (this.cd <= 0 && d < 215 && G.canAttack()) this.go("aim"); }
        else if (this.cd <= 0 && G.canAttack() && this.turnOk()) { if (!fly && !this.ram() && this.canLeap(d, dy, gr)) this.go("leap"); else if (d < K.reach + gr && dy < 34 && !fly) { this.go("wind"); } else if (this.away > 2.6 && d < 190 && !this.broke) { this.away = 0; this.go("throw"); } } break; }
      case "wind": { // 举刀：刀口越来越亮，地上一条红线
        const k = Math.min(1, (this.stT * F) / K.wind); ac = 7; if (!me || d > 30) { tx = ux * 16; tz = uz * 16; } /* 举着刀还在往前压 */ if (!this.did) { this.did = 1; this.combo = 0; if (!this.ram()) an.play(K.moves[this.n++ % K.moves.length]); G.sfx("charge", this.p, 0.8); if (me) G.threat(this.p); } if (an.st.move) an.st.mt = Math.min(an.st.mt, 0.17 * k); gl = 1 + k * 3; if (k < 0.72) this.aimAt(d, 1 - k); else face = Math.atan2(this.lx, this.lz); const L = Math.min(d + 14, K.reach + 10); fx.line(t1.set(this.p.x, 1.7, this.p.z), t2.set(this.p.x + this.lx * L, 1.7, this.p.z + this.lz * L), K.lane, K.lane, 0.5 + 0.8 * k, 0.08, 0.04, 0); if (!this.ram()) this.blade(0.4 + k * 0.8); if (R() < 0.4) fx.emit(this.w[0].x + rr(-5, 5), this.w[0].y + rr(-4, 4), this.w[0].z + rr(-5, 5), 0, 0, 0, 0.18, 1.4, 0.3, 6, 4, 1.2, 0.4);
        if (k >= 1) { this.go("dash"); this.hitP = 0; if (me && !this.ld) this.ld = d; this.reach = Math.min(Math.max(14, Math.max(d, this.ld || 0) - gr + 8), K.reach); G.sfx(this.ram() ? "dash" : "slash", this.p, 0.9); this.arc = 0; } break; }
      case "leap": { const q = this.leap(dt, ux, uz, d); if (!q) return this.fin(dt, 0, 0, 5, face, false, false, 2); [tx, tz, ac, face, gl] = q; boost = this.did === 2; break; }
      case "dash": { face = Math.atan2(this.lx, this.lz); boost = true; gl = 4; const u = this.stT; if (u < K.dash) { const v = this.reach / K.dash; this.v.x = this.lx * v; this.v.z = this.lz * v; if (this.ly > this.p.y + 5) { this.v.y = clamp((this.ly - this.p.y) / 0.2, 0, 90); this.gr = false; } ac = 0; } else ac = 10; if (!this.ram()) this.blade(1); if (u > K.dash * 0.5 && !this.arc && !this.ram()) { this.arc = 1; fx.arc(this.p, 10, face, [0.22, -1.35][this.n % 2], 15, 0.32, 0.1, HOT); }
        const near = Math.hypot(P.p.x - this.p.x, P.p.z - this.p.z);
        if (!this.hitP && u < K.dash + 0.12 && near < 11 + gr && Math.abs(P.p.y - this.p.y) < 14) { this.hitP = 1;
          if (me && G.slashing && G.slashing()) { t1.set((P.p.x + this.p.x) / 2, P.p.y + 10, (P.p.z + this.p.z) / 2); fx.hit(t1, [6, 4, 2], 2.6); fx.spark(t1, 34, 80, [5, 3, 1.2]); fx.flash(t1, [3, 2, 1], 50, 0.25, 1.4); G.sfx("parry", null, 1); G.slow(0.12, 0.22); G.shake(0.6); this.kx -= this.lx * 60; this.kz -= this.lz * 60; P.inv = Math.max(P.inv || 0, 0.5); G.hud.toast("拼刀 · 把它弹开了", 1.2); G.clash = (G.clash || 0) + 1; G.unslash(); G.tac && G.tac.clash(this); this.stagger(1.7); return this.fin(dt, 0, 0, 5, face, false, false, 2); }
          if (G.slashed(K.dmg, this.w[0], K.kb)) { fx.hit(t1.set(P.p.x, P.p.y + 9, P.p.z), [5, 1.6, 0.6], 2); G.sfx("cleave", P.p, 0.8); } else if (G.parried) { G.parried = false; this.stagger(2.2); return this.fin(dt, 0, 0, 5, face, false, false, 1); } }
        if (u > K.dash + 0.3) { if (this.type === "blade" && me && d < 46 && this.chain(++this.combo)) this.again(this.combo); else { this.go("rec"); if (this.type === "shield") this.v.multiplyScalar(0.2); } } break; }
      case "rec": gl = 0.35; ac = 8; if (this.stT > K.rec) { this.go("hunt"); this.cd = this.type === "gunner" ? rr(1.7, 3) : rr(0.6, 1.5); } break; // 收刀：破绽
      case "stag": gl = R() < 0.3 ? 1.5 : 0.15; ac = 6; if (R() < dt * 22) fx.spark(this.w[0], 4, 28, [5, 2, 0.6]); if (this.stT > this.stagT) { this.go("hunt"); this.cd = rr(0.5, 1.2); } break;
      case "throw": gl = 2.5; ac = 6; if (!this.did && this.stT > 0.5) { this.did = 1; an.play("slash1"); an.st.mt = 0.16; t1.copy(this.w[0]); const L = G.lead(t1, 96, 0.7); for (const a of [-0.16, 0, 0.16]) G.enemyShot(t1, t2.copy(L).applyAxisAngle(t3.set(0, 1, 0), a), 96, 2.0, 34, HOT); G.sfx("slash", this.p, 0.7); } else if (!this.did) this.blade(this.stT * 2); if (this.stT > 1.1) { this.go("hunt"); this.cd = rr(1.6, 2.8); } break;
      case "aim": { // 红线跟着你，最后 0.25 秒锁死
        aim = true; ac = 5; const T = K.wind / F, o = this.muz(t3), lock = this.stT > T - 0.25; if (!this.did) { this.did = 1; G.sfx("lock", this.p, 0.7); } if (!lock) this.lo.copy(G.lead(o, K.sp, 0.8)); gl = lock ? 4 : 2; if (this.stT < T) { const L = w.ray(o, this.lo, 260), c = lock ? 5 : 2; fx.line(o, t2.copy(o).addScaledVector(this.lo, L), lock ? 0.55 : 0.25, lock ? 0.55 : 0.25, c, c * 0.1, c * 0.05, 0); } else if (this.did < 4 && this.stT > T + (this.did - 1) * 0.11) { this.did++; t2.copy(this.lo); t2.x += rr(-1, 1) * 0.01; t2.z += rr(-1, 1) * 0.01; G.enemyShot(o, t2.normalize(), K.sp, 0.95, K.dmg, [5, 0.6, 0.5]); fx.hit(o, HOT, 1); an.recoil(1.5); G.sfx("eshot", this.p, 0.8); } if (this.stT > T + 0.6) { this.go("hunt"); this.cd = rr(2, 3.4); } break; }
      case "die": gl = R() < 0.4 ? 2 : 0; ac = 6; if (R() < dt * 34) fx.spark(this.w[0], 5, 30, [5, 2, 0.6]); if (this.stT > 0.62) return this.pop(); break;
    }
    this.fin(dt, tx, tz, ac, face, boost, aim, gl);
  }
  /** 盾还在：顶着盾撞；盾碎了就只剩爪子 */
  ram() { return this.type === "shield" && !this.broke; }
  /** 走、落地、摆姿势 */
  fin(dt, tx, tz, ac, face, boost, aim, gl) {
    const G = this.G, w = G.world, fx = G.fx, S = this.S, an = this.an, P = G.pl; if (ac) { this.v.x += (tx - this.v.x) * ex(dt, this.gr ? ac : 1.2); this.v.z += (tz - this.v.z) * ex(dt, this.gr ? ac : 1.2); } if (!this.gr) { this.v.y -= (this.st === "in" ? 60 : 52) * dt; this.v.y = Math.max(this.v.y, -120); }
    this.p.addScaledVector(this.v, dt); const hit = w.push(this.p, 4.4, this.p.y); if (hit && this.st === "dash") { this.v.x *= 0.3; this.v.z *= 0.3; } if (this.st === "hunt") { this.stuck = hit ? this.stuck + dt : Math.max(0, this.stuck - dt * 0.5); if (this.stuck > 0.45 && this.gr) { this.stuck = 0; this.v.y = 46; this.gr = false; this.side *= -1; G.sfx("jump", this.p, 0.6); } }
    const fl = w.floor(this.p.x, this.p.z, this.p.y, 0.5); if (this.p.y <= fl) { if (!this.gr) { const hard = this.st === "in"; if (this.v.y < -14) { an.land(clamp(-this.v.y / 60, 0.2, 1)); if (fl < 0.5) fx.splash(this.p, hard ? 2.6 : 1.3); if (hard) { fx.ball(t1.set(this.p.x, 1.5, this.p.z), 2, 22, 0.35, [1.6, 0.7, 0.3], 0.7, 0.05); G.shake(0.5, this.p); } G.sfx(hard ? "slam" : "land", this.p, hard ? 0.8 : 0.5); } } this.p.y = fl; this.v.y = 0; this.gr = true; } else if (this.p.y > fl + 0.6) this.gr = false;
    const lim = Math.hypot(this.p.x, this.p.z), m = (G.R || 440) - 8; if (lim > m) { this.p.x *= m / lim; this.p.z *= m / lim; }
    this.yaw += wrap(face - this.yaw) * ex(dt, this.st === "stag" || this.st === "die" ? 0.5 : 8); const b = this.yaw, sb = Math.sin(b), cb = Math.cos(b), mv = an.st.move; S.vz = this.v.x * sb + this.v.z * cb; S.vx = this.v.x * cb - this.v.z * sb; S.vy = this.v.y; S.grounded = this.gr; S.boost = boost && this.gr; S.aim = aim && !mv; if (S.aim) { t1.set(P.p.x, P.p.y + 9, P.p.z).sub(this.w[0]).normalize(); S.aimDir.copy(this.st === "aim" ? this.lo : t1); S.pitch = Math.asin(clamp(S.aimDir.y, -0.9, 0.9)); } else S.pitch = 0;
    const down = this.st === "leap" && this.did < 2 ? 0.5 * Math.min(1, this.stT / 0.3) : this.st === "stag" ? 0.6 : this.st === "die" ? 1 : this.st === "rec" ? 0.25 : 0; S.blade = this.type !== "gunner" && !this.K.gun && !this.ram() && (this.st === "wind" || this.st === "dash" || this.st === "leap" || this.st === "throw" || (!!mv && mv !== "land")); S.guard = (this.ram() ? this.st !== "in" : this.blk > 0) && !S.blade && !down; S.down = down; S.crouch = down; this.g.rotation.set(0, b, 0); this.g.updateMatrixWorld(true); an.update(dt, S); this.hold(); this.g.updateMatrixWorld(true); if (this.arm && this.type === "shield" && !this.broke) { this.rig.bones["hand.L"].getWorldPosition(t1); this.g.worldToLocal(t1); const k = 1 - down * 0.8; this.arm.position.set(t1.x - 2.2 * k, t1.y - 1.6, t1.z + 1.7 + 1.5 * k); this.arm.rotation.set(-0.08 + down * 0.5, 0.12 + (1 - k) * 0.8, down * 0.35); this.arm.updateMatrixWorld(true); }
    if (boost && this.gr && R() < dt * 26) fx.spray(t1.set(this.p.x, 0.5, this.p.z), -this.v.x * 0.6, -this.v.z * 0.6, 0.9); if (boost || !this.gr) { const s = R() < 0.5 ? "L" : "R", B = this.rig.bones["wing." + s] || this.rig.bones.chest; B.getWorldPosition(t1); t2.copy(t1).addScaledVector(t3.set(-sb, -0.5, -cb), 5 + R() * 3); fx.line(t1, t2, 1.1, 0.1, 3.6, 1.0, 0.3); }
    if (this.edge) this.edge.material.color.copy(this.eC).multiplyScalar(0.35 + gl * 0.5); this.rig.setGlow(gl); this.upd();
  }
  /** 刀一直拎在手上；杂兵按型号只留一件家伙 */
  hold() { const B = this.rig.bones, h = this.K.held; if (this.type === "blade") B.blade.scale.setScalar(1); else if (h !== undefined) { B.blade.scale.setScalar(h ? 1 : 0.001); B.rifle.scale.setScalar(this.K.gun ? 1 : 0.001); } }
  muz(o) { const r = this.rig, m = (r.ext && r.ext.muzzle) || [0, 0.3, 9]; return r.bones.rifle.localToWorld(o.set(m[0], m[1], m[2])); }
  /** 刀口的光和拖影 */
  blade(k) { const claw = this.type === "shield", B = this.rig.bones[claw ? "hand.L" : "blade"]; B.localToWorld(t1.set(0, -1.2, claw ? 0 : 1.1)); B.localToWorld(t2.set(0, claw ? -4.5 : -9.6, claw ? 0 : 1.1)); this.G.fx.line(t1, t2, 0.5 + 0.5 * k, 0.4 + 0.5 * k, 4.6 * k, 0.9 * k, 0.3 * k); if (this.lb && (this.st === "dash" || this.st === "leap")) this.G.fx.line(this.lb, t2, 1.4, 2.4, 2.4, 0.5, 0.2); this.lb = (this.lb || new V()).copy(t2); }
  die() { const G = this.G; G.onKill(this); if (G.target === this) G.target = null; this.an.stop(); this.an.hurt(2, 0, 1); G.fx.hit(this.w[0], [5, 2, 0.7], 2); G.sfx("break", this.p, 0.7); this.v.multiplyScalar(0.3); this.go("die"); }
  pop() { const G = this.G, c = this.w[0].clone(); G.fx.boom(c, 1.6); G.fx.debris(c, 16, 34); G.sfx("boom2", c, 0.8); G.shake(0.5, c); if (this.gr) G.fx.splash(this.p, 1.6); this.gone(); }
}
const BODY = [{ o: [0, 10, 0], r: 4.6, weak: 1 }, { o: [0, 15.6, 0], r: 3, mult: 1.3 }, { o: [0, 4.5, 0], r: 3.8 }];
register("blade", { C: Trooper, model: "xace", name: "蚀刃", hp: 430, r: 5, kb: 0.05, score: 320, tide: 16, body: [3, 17], spheres: BODY });
register("shield", { C: Trooper, model: "xbi2", name: "蚀盾", hp: 640, r: 6, kb: 0.02, score: 420, tide: 20, body: [4, 17], spheres: BODY.map((s) => ({ ...s, r: s.r * 1.15 })) });
register("gunner", { C: Trooper, model: "xyuan", name: "蚀铳", hp: 300, r: 5, kb: 0.05, score: 340, tide: 16, body: [3, 17], spheres: BODY });
