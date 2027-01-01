/*
 * 与你同级的对手
 * 蚀影 rival：蚀照着潮汐机关的三台机体长出来的复制品。会推进追击、侧闪、连射、放导弹、连斩，也会变成飞机追你
 *   opt.learn（第几次见到它）：2 = 你一闪它就把刀停住；3 = 封住你常闪的那一边；4 = 连击数照你的来，被砍中以后学你闪避反击。习惯记在 tale.js
 * 蚀翼 wing：敌方战机。咬你的尾巴、机炮扫射、发导弹；被你咬住会急转脱离；你在地上时它们俯冲扫射
 */
import * as THREE from "three";
import { Foe, register } from "./foes.js";
import { createRig } from "./lan.js";
import { createAnimator, MOVES } from "./anim.js";
import { EYE } from "./heat.js";
import { habit } from "./tale.js";
import { foldWings } from "../space/js/wings.js";
import { JetBody, Trail, face } from "./jet.js";

const V = THREE.Vector3, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, ex = (dt, k) => 1 - Math.exp(-dt * k);
const wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
const t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), UP = new V(0, 1, 0), X1 = new V(1, 0, 0), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), tp = [new V(), new V()];
/** 蚀化涂装：黑甲、暗红骨、血橙光 */
/** 蚀影用哪套模型：王牌机、重盾机、狙击机（和太空是同一批） */
export const SHADE = { lan: "xace", sui: "xbi2", ting: "xyuan" };
export const ECLIPSE = [{ id: "ec1", A: 0x17181d, A2: 0x3a0d0c, B: 0x0b0b0e, C: 0x7a1c12, G: 0xff2414, metal: 0 }, { id: "ec2", A: 0x3c1210, A2: 0x15161b, B: 0x0a0a0d, C: 0xb0893c, G: 0xff4a1c, metal: 0 }, { id: "ec3", A: 0x24202c, A2: 0x55504c, B: 0x0d0c12, C: 0x8c1230, G: 0xff2a16, metal: 0 }, { id: "ec4", A: 0xb9c2c9, A2: 0x3a4654, B: 0x14181e, C: 0x5f7fa0, G: 0x58c8ff, metal: 0 }];
const HOT = [4.8, 0.9, 0.4], DRONE = { id: "x11", G: 0xff3a1e, T: 0x5a4a4c };

/** 共用的飞行：朝 want 方向转，受转弯率限制 */
function fly(f, want, sp, turn, dt) { const a = f.dir.angleTo(want); if (a > 1e-3) { t4.crossVectors(f.dir, want); if (t4.lengthSq() < 1e-8) t4.copy(UP); f.dir.applyAxisAngle(t4.normalize(), Math.min(a, turn * dt)); } const l = f.dir.x * want.z - f.dir.z * want.x; f.roll += (clamp(-l * 3.4 - 0, -1.35, 1.35) * (a > 0.05 ? 1 : 0.2) - f.roll) * ex(dt, 4); f.sp += (sp - f.sp) * ex(dt, 1.8); f.v.copy(f.dir).multiplyScalar(f.sp); }
/** 不撞楼、不下水 */
function avoid(f, want, G) { const y = f.p.y; if (y < 24) want.y = Math.max(want.y, (24 - y) / 18); if (y > 600) want.y = Math.min(want.y, 0); if (y < 90 && G.world.ray(t4.copy(f.p).setY(y + (f.cy || 0)), f.dir, 75) < 75) want.y += 1.4; return want.normalize(); }
/** 空战思路：咬尾 → 开火 → 拉开 → 再咬；返回想去的方向 */
function dogfight(f, dt, o) {
  const G = f.G, P = G.pl; t1.set(P.p.x, P.p.y + 9, P.p.z); t2.copy(f.w[0]); const d = t1.distanceTo(t2), to = t3.copy(t1).sub(t2).normalize(), al = f.dir.dot(to), behind = P.jet && G.J.dir.dot(to) < -0.75 && d < 230; f.air = (f.air || 0) - dt; let sp = o.sp, turn = o.turn, want = f.want; f.gun = false;
  if (f.mode === "break") { if (f.air <= 0) f.mode = "hunt"; else { sp *= 1.12; turn *= 1.25; want.copy(f.brk); } }
  else if (f.mode === "extend") { if (f.air <= 0 || d > 330) f.mode = "hunt"; else want.copy(f.brk); }
  else { // hunt
    want.copy(t1).addScaledVector(P.v, clamp(d / 300, 0, 0.9)).sub(t2).normalize(); if (P.jet) sp = clamp(o.sp * 0.9 + (d - 90) * 0.35, o.sp * 0.7, o.sp * 1.5);
    if (behind && f.air < -0.6 && R() < dt * 1.6) { f.mode = "break"; f.air = rr(1.1, 2); f.brk.set(-want.z * (R() < 0.5 ? 1 : -1), rr(-0.4, 0.8), want.x * (R() < 0.5 ? 1 : -1)).add(t4.copy(f.dir).multiplyScalar(0.4)).normalize(); }
    else if (d < (P.jet ? 34 : 62) || (!P.jet && f.p.y < P.p.y + 20 && d < 90)) { f.mode = "extend"; f.air = rr(1.6, 2.8); f.brk.copy(f.dir).setY(0).applyAxisAngle(UP, rr(-0.7, 0.7)).setY(rr(0.35, 0.7)).normalize(); }
    f.gun = al > 0.965 && d < 250 && d > 30;
  }
  avoid(f, want, G); fly(f, want, sp * (0.75 + 0.25 * G.pace), turn, dt); f.dist = d; f.al = al; return d;
}
/** 来袭导弹：放热焰弹，有几率甩掉 */
function flare(f, dt, p) { f.flT = (f.flT || 0) - dt; if (f.inc && f.G.time - f.inc < 0.1 && f.flT <= 0) { for (const m of f.G.salvo.list) if (m.T === f && !m.lost && m.p.distanceTo(f.w[0]) < 85) { f.flT = 4.5; if (R() > p) return; for (const n of f.G.salvo.list) if (n.T === f && R() < 0.75) n.lost = 1; for (let i = 0; i < 9; i++) f.G.fx.emit(f.w[0].x, f.w[0].y, f.w[0].z, f.v.x * 0.4 + rr(-26, 26), f.v.y * 0.4 + rr(-24, 6), f.v.z * 0.4 + rr(-26, 26), 1.3, 2.2, 0.4, 6, 5, 3.6, 1.6, { grav: 12, drag: 1 }); f.G.sfx("steam", f.w[0], 0.5); if (f.onFlare) f.onFlare(); return; } } }

// ———————————————— 蚀翼 ————————————————
class Wing extends Foe {
  constructor(G, type, model, o) { const b = new JetBody(G.scene, model, { id: "x6", G: 0xff4a1c }, { noz: [[1.52, 0.3, -8.1, 0.6, 7]] }); super(G, type, null, o, { shared: b.rig ? b.rig.shared : { uFlash: { value: 0 }, uScan: { value: 0 } }, group: b.g, mesh: {}, bones: b.B, setGlow: (k) => b.rig && b.rig.setGlow(k) }); this.b = b; this.dir = new V(0, 0, 1); this.want = new V(0, 0, 1); this.brk = new V(0, 0, 1); this.tr = new Trail(16); }
  init() { this.sp = 90; this.roll = 0; this.mode = "hunt"; this.air = 0; this.burst = 0; this.gt = 0; this.dir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.cd = rr(0.6, 2); this.mt = rr(3, 8); this.tr.clear(); this.st = "fly"; this.spin = 0; this.b.g.scale.setScalar(this.elite ? 1.15 : 0.92); }
  update(dt) {
    this.t += dt; this.stT += dt; this.fl = Math.max(0, this.fl - dt * 5); this.rig.shared.uFlash.value = Math.min(0.42, this.fl); const G = this.G, P = G.pl;
    if (this.st === "fall") { this.v.y -= 38 * dt; this.p.addScaledVector(this.v, dt); this.spin += dt * 7; t1.copy(this.v).normalize(); face(this.g.quaternion, t1, this.spin); G.fx.emit(this.p.x, this.p.y, this.p.z, rr(-3, 3), 3, rr(-3, 3), 1.6, 2.4, 8, 7, 0.16, 0.14, 0.14); if (R() < 0.5) G.fx.emit(this.p.x, this.p.y, this.p.z, 0, 0, 0, 0.4, 3, 5, 1, 1.4, 0.5, 0.14); this.upd(); if (this.p.y < 1.5 || this.stT > 3.4 || G.world.push(this.p, 3, this.p.y)) this.pop(); return; }
    const d = dogfight(this, dt, { sp: 104, turn: 1.15 }); this.p.addScaledVector(this.v, dt); if (G.world.push(this.p, 4, this.p.y)) { this.dir.y = Math.max(this.dir.y, 0.5); this.dir.normalize(); } face(this.g.quaternion, this.dir, this.roll); this.upd(); flare(this, dt, 0.35);
    // 机炮：对准了就打一串
    this.cd -= dt * G.aggr; if (this.gun && this.cd <= 0 && G.mode === "play") { this.burst = this.elite ? 9 : 6; this.cd = rr(1.6, 2.8); G.sfx("eshot", this.p, 0.7); }
    if (this.burst > 0) { this.gt -= dt; if (this.gt <= 0) { this.gt = 0.075; this.burst--; const s = this.burst % 2 ? 1 : -1; this.g.localToWorld(t1.set(s * 2.4, -0.4, 10)); t2.copy(G.lead(t1, 190, 0.85)); if (t2.dot(this.dir) < 0.8) t2.copy(this.dir); t2.x += rr(-1, 1) * 0.02; t2.y += rr(-1, 1) * 0.02; G.enemyShot(t1, t2.normalize(), 190, 0.9, 16, HOT); G.fx.hit(t1, HOT, 0.5); } }
    this.mt -= dt * G.aggr; if (this.mt <= 0 && G.mode === "play" && d > 90 && d < 330 && this.al > 0.8) { this.mt = rr(7, 12); const n = this.elite ? 3 : 1; for (let i = 0; i < n; i++) G.missile(this.g.localToWorld(new V(i % 2 ? 4 : -4, -1.5, 0)), t1.copy(this.dir).multiplyScalar(this.sp + 30).clone(), { sp: 168, turn: 1.15, dmg: 40, life: 4.6 }); G.sfx("missile", this.p, 0.8); }
    if (EYE.p) this.g.scale.setScalar(clamp((EYE.p.distanceTo(this.p) - 10) / 12, 0.001, 1)); // 贴到镜头上就缩掉，不挡画面
    if (this.hp < this.max * 0.5 && R() < dt * 26) { this.g.localToWorld(t1.set(1.9, 1.6, -4)); G.fx.emit(t1.x, t1.y, t1.z, this.v.x * 0.3, 3, this.v.z * 0.3, 1.1, 1.8, 6, 7, 0.13, 0.12, 0.12); if (R() < 0.3) G.fx.emit(t1.x, t1.y, t1.z, this.v.x * 0.5, 1, this.v.z * 0.5, 0.25, 1.6, 2.5, 1, 1.6, 0.6, 0.16); } /* 打掉一半就拖着黑烟飞 */ this.rig.setGlow(1.2 + (this.burst > 0 ? 1.5 : 0)); this.b.flame(G.fx, 0.9, [1.5, 0.5, 0.18]); if (d < 700) { this.b.tips(tp, 10); this.tr.push(dt, tp); this.tr.draw(G.fx, tp, [0.42, 0.3, 0.26], 0.45); }
  }
  die() { const G = this.G; G.fx.boom(this.w[0], 1.1); G.fx.debris(this.w[0], 6, 30); G.sfx("boom", this.w[0], 0.9); G.onKill(this); if (G.mode === "play" && R() < 0.6) { this.st = "fall"; this.stT = 0; this.v.multiplyScalar(0.8); } else this.gone(); }
  pop() { const G = this.G; G.fx.boom(this.p, 1.4); G.fx.debris(this.p, 8, 34); if (this.p.y < 4) G.fx.splash(this.p, 2.2); G.sfx("boom2", this.p, 0.6); this.gone(); }
}
register("wing", { C: Wing, model: "xwing", free: true, name: "蚀翼", hp: 170, r: 7, kb: 0, score: 260, tide: 5, noPush: true, spheres: [{ o: [0, 0, 0], r: 6 }, { o: [0, 0, 7], r: 3.4 }, { o: [6, 0, -3], r: 3.6 }, { o: [-6, 0, -3], r: 3.6 }] });

// ———————————————— 蚀影 ————————————————
/** 后面带 2 的 = 黑色的澜 / 燧 / 霆：用的就是玩家那三台机体的模型，涂成黑的。one = 第一次的一号机：旧白漆、蓝光 */
const OWN = { lan2: 0, sui2: 1, ting2: 2, one: 3 }, kitOf = (id) => (id === "one" ? "lan" : id.replace("2", ""));
const KIT = {
  lan: { m: "xace", name: "蚀影 · 澜", pt: 0, cd: 0.15, n: 6, dmg: 24, sp: 170, r: 1.0, col: HOT, keep: [34, 62], speed: 1, jet: "xjet" },
  sui: { m: "xbi2", name: "蚀影 · 燧", pt: 1, cd: 0.5, n: 3, dmg: 52, sp: 130, r: 2.0, col: [5, 1.8, 0.4], keep: [48, 80], speed: 0.86, jet: "xjet", hp: 1.35 },
  ting: { m: "xyuan", name: "蚀影 · 霆", pt: 2, cd: 0.075, n: 11, dmg: 14, sp: 200, r: 0.75, col: [4.8, 0.5, 1.2], keep: [26, 50], speed: 1.22, jet: "xjet", hp: 0.8 },
};
Object.assign(KIT, { lan2: { ...KIT.lan, m: "xluan2", name: "黑色的澜" }, sui2: { ...KIT.sui, m: "xsui2", name: "黑色的燧" }, ting2: { ...KIT.ting, m: "xye", name: "黑色的霆" }, one: { ...KIT.lan, m: "xluan2", name: "第一次的沈知潮", pt: 3, col: [0.9, 2.4, 4.6] } });
class Rival extends Foe {
  constructor(G, type, models, o) { super(G, type, null, o, { shared: { uFlash: { value: 0 }, uScan: { value: 0 }, uRimDir: { value: new V() }, uRimCol: { value: new THREE.Color() } }, group: new THREE.Group(), mesh: {}, bones: {}, setGlow() {} }); G.scene.add(this.g); this.kits = {}; this.dir = new V(0, 0, 1); this.want = new V(); this.brk = new V(0, 0, 1); this.tr = new Trail(18); this.rank = 2; this.S = { vx: 0, vz: 0, vy: 0, grounded: true, boost: false, aim: false, aimDir: new V(0, 0, 1), twist: 0, pitch: 0, power: 1, moveRate: 1 }; this.air0 = 0; }
  /** 换上某台机体的外形 */
  dress(id) { const G = this.G, M = G.models; if (!M[KIT[id].m]) { const b = kitOf(id); id = M[KIT[b].m] ? b : Object.keys(KIT).find((k) => M[KIT[k].m]) || "lan"; } for (const k in this.kits) { const o = this.kits[k]; if (k !== id) { o.r.group.visible = false; o.b.g.visible = false; } } let q = this.kits[id]; if (!q) { const r = createRig(M[KIT[id].m], { physical: false, dirt: 0.9, wearK: 1.3, glow: 3.6 }); r.setPaint(ECLIPSE[KIT[id].pt]); this.g.add(r.group); const jm = M[KIT[id].jet], b = new JetBody(G.scene, jm || null, DRONE, { noz: [[1.6, 0, -9.3, 0.62, 8]] }); const a = createAnimator(r); if (KIT[id].m === "xluan2") { const up = a.update; a.update = (dt, S) => { up(dt, S); foldWings(r, 1); }; } q = this.kits[id] = { r, a, b }; r.group.visible = false; } if (this.q && this.q !== q) { this.q.r.group.visible = false; this.q.b.g.visible = false; } this.q = q; this.K = KIT[id]; this.id = kitOf(id); this.an = q.a; this.rig.bones = q.r.bones; this.rig.shared = q.r.shared; q.r.group.visible = true; q.a.reset(); q.a.st.power = 1; }
  spawn(x, y, z, yaw, opt = {}) { this.dress(opt.kit || "lan"); super.spawn(x, y, z, yaw, { ...opt, hpK: (opt.hpK || 1) * (this.K.hp || 1) }); this.name = opt.name || this.K.name; this.lv = opt.learn || 0; this.pd = this.fe = 0; this.pDash = this.pHit = -9; this.pn = 0; return this; }
  init() { this.st = "hunt"; this.jet = false; this.jk = 0; this.gr = this.p.y < 1; this.side = R() < 0.5 ? 1 : -1; this.dash = 0; this.dc = 1.5; this.cd = 1.6; this.mt = rr(4, 7); this.sc = 2; this.bal = 0; this.roll = 0; this.sp = 90; this.mode = "hunt"; this.air = 0; this.body = this.yaw; this.did = 0; this.jt = 0; this.combo = 0; this.arc = 0; this.q.b.g.visible = false; this.g.rotation.set(0, 0, 0); this.inc = 0; }
  upd() { this.w[0].set(this.p.x, this.p.y + 10, this.p.z); this.w[1].set(this.p.x, this.p.y + (this.jet ? 9 : 15.6), this.p.z); this.w[2].set(this.p.x, this.p.y + (this.jet ? 9 : 4.5), this.p.z); if (this.jet) { this.w[1].addScaledVector(this.dir, 6); this.w[2].addScaledVector(this.dir, -6); } }
  damage(d, p, dir, melee) {
    if (this.st === "in") return 0; if (this.dash > 0 && !melee) d *= 0.3; const r = super.damage(d, p, dir, melee); this.lastHit = this.t; if (this.dead) return r; this.bal += melee ? d * 1.3 : d; if (melee) { if (this.t - this.pHit > 0.12) this.pn++; this.pHit = this.t; if (this.t - this.pDash < 1.1 && !this.pCnt) { this.pCnt = 1; habit.counter(); } if (this.lv >= 4 && habit.countering && this.st === "hunt" && this.dc <= 0.5 && !this.jet) { this.evade(false); this.sc = 0.24; this.quick = 1; } } this.pz = (this.pz || 0) + (melee ? 1 : 0.12);
    if (this.bal > this.max * 0.2 && this.st !== "stag" && this.st !== "slash") { this.bal = 0; if (this.jet) { this.toMech(); } this.go("stag"); this.an.stop(); this.an.hurt(1.6, 0, 1); this.G.fx.ball(this.w[0], 2, 18, 0.3, [2, 1.2, 0.5], 0.9); this.G.sfx("break", this.p, 0.8); hudOf(this.G).toast("失衡 · 趁现在", 1); } else if (melee && R() < 0.5 * Math.min(1, this.G.aggr / 1.4) && this.dc <= 0.4 && !this.jet) this.evade(true); return r;
  }
  /** 看着你打：往哪边闪、闪完多久还手、一套打几下 */
  watch(ux, uz) { const P = this.G.pl, on = P.dash > 0 ? 1 : 0; if (on && !this.pd) { const s = P.v.x * uz - P.v.z * ux /* 你面朝它时的右手边是 (uz, -ux) */, l = Math.hypot(P.v.x, P.v.z) || 1; this.pDash = this.t; this.pCnt = 0; habit.dodge(Math.abs(s) / l > 0.35 ? (s < 0 ? -1 : 1) : 0); } this.fr = on && !this.pd; this.pd = on; if (this.pn && this.t - this.pHit > 1.3) { habit.combo(this.pn); this.pn = 0; } }
  /** 开打前把用得到的几副外形都摆出来编译一遍 */
  ready(L) { for (const k of L) this.dress(k); for (const k in this.kits) this.kits[k].r.group.visible = true; }
  go(s) { this.st = s; this.stT = 0; this.did = 0; }
  evade(back) { if (this.jet) return; const P = this.G.pl, a = Math.atan2(P.p.x - this.p.x, P.p.z - this.p.z) + (back ? PI + rr(-0.7, 0.7) : (this.side = -this.side) * (PI / 2)); this.dash = 0.28; this.dc = rr(0.9, 1.7) / this.G.aggr; this.dx = Math.sin(a); this.dz = Math.cos(a); this.G.sfx("dash", this.p, 0.7); this.G.fx.emit(this.p.x, this.p.y + 9, this.p.z, 0, 0, 0, 0.3, 3, 15, 4, 2.6, 0.7, 0.3); if (this.gr) this.G.fx.splash(this.p, 0.9); }
  toJet() { this.jet = true; this.jt = 0; this.dir.set(Math.sin(this.body), 0.5, Math.cos(this.body)).normalize(); this.sp = 80; this.mode = "hunt"; this.gr = false; this.an.stop(); this.G.sfx("launch", this.p, 0.8); this.G.fx.ball(this.w[0], 3, 22, 0.35, [2, 0.6, 0.3], 0.8, 0.06); this.tr.clear(); this.go("hunt"); }
  toMech() { this.jet = false; this.jt = 0; this.v.multiplyScalar(0.4); this.body = Math.atan2(this.dir.x, this.dir.z); this.G.fx.ball(this.w[0], 3, 18, 0.3, [2, 0.6, 0.3], 0.8, 0.06); this.G.sfx("dash", this.p, 0.8); this.go("hunt"); this.cd = 0.4; }
  update(dt) {
    this.t += dt; this.stT += dt; this.jt += dt; this.fl = Math.max(0, this.fl - dt * 5); this.q.r.shared.uFlash.value = Math.min(0.36, this.fl); if (this.q.b.rig) this.q.b.rig.shared.uFlash.value = Math.min(0.36, this.fl); this.dc -= dt; this.bal = Math.max(0, this.bal - this.max * 0.03 * dt); const G = this.G, P = G.pl; if (this.st === "yield") return this.rest(dt); t1.set(P.p.x - this.p.x, 0, P.p.z - this.p.z); const d = t1.length(), D = Math.hypot(d, P.p.y - this.p.y);
    if (G.mode === "play" && this.st !== "in" && this.st !== "stag" && this.st !== "slash" && this.jt > 3.2) { if (!this.jet && ((P.jet && this.jt > 1.5) || D > 210 || (R() < dt * 0.05 && this.jt > 9))) this.toJet(); else if (this.jet && !P.jet && this.jt > 5 && D < 130) this.toMech(); }
    if (this.jet) this.airborne(dt, D); else this.ground(dt, d, D); this.pose(dt); this.upd(); if (!this.jet) flare(this, dt, 0.4); else flare(this, dt, 0.6);
    const lim = Math.hypot(this.p.x, this.p.z), m = P.jet || P.far ? 2150 : G.R; if (lim > m) { this.p.x *= m / lim; this.p.z *= m / lim; }
  }
  onFlare() { if (!this.jet) this.evade(false); }
  airborne(dt, D) {
    const G = this.G; dogfight(this, dt, { sp: 124 * this.K.speed, turn: 1.75 }); this.p.addScaledVector(this.v, dt); this.p.y = Math.max(1, this.p.y); if (G.world.push(this.p, 5, this.p.y + 5)) { this.dir.y = Math.max(this.dir.y, 0.5); this.dir.normalize(); }
    this.cd -= dt * G.aggr; if (this.gun && this.cd <= 0 && G.mode === "play") { this.bn = 10; this.cd = rr(1.4, 2.4); } if (this.bn > 0) { this.gt = (this.gt || 0) - dt; if (this.gt <= 0) { this.gt = 0.07; this.bn--; t1.copy(this.w[0]).addScaledVector(this.dir, 12); t2.copy(G.lead(t1, 210, 0.9)); if (t2.dot(this.dir) < 0.8) t2.copy(this.dir); G.enemyShot(t1, t2, 210, 0.95, 17, this.K.col); if (this.bn % 2) G.sfx("eshot", this.p, 0.5); } } this.mis(dt, D);
  }
  mis(dt, D) { const G = this.G; this.mt -= dt * G.aggr; if (this.mt > 0 || D < 40 || D > 380 || G.mode !== "play") return; this.mt = rr(7, 11); const n = this.elite ? 6 : 4; G.sfx("missile", this.p, 1); for (let i = 0; i < n; i++) G.later(i * 0.09, () => { if (!this.on || this.dead) return; const s = i % 2 ? 1 : -1, o = this.w[0].clone(); o.y += 3; const v = this.jet ? this.v.clone().add(t1.set(rr(-20, 20), rr(-6, 12), rr(-20, 20))) : new V(s * rr(18, 40), rr(26, 44), -10).applyAxisAngle(UP, this.body); G.missile(o, v, { sp: this.jet ? 170 : 104, turn: this.jet ? 1.3 : 1.9, dmg: 34, life: 5 }); }); }
  ground(dt, d, D) {
    const G = this.G, P = G.pl, S = this.S, K = this.K, an = this.an, w = G.world, ux = (P.p.x - this.p.x) / Math.max(1, d), uz = (P.p.z - this.p.z) / Math.max(1, d), dy = P.p.y - this.p.y; let tx = 0, tz = 0, ac = 3.2, face_ = Math.atan2(ux, uz), boost = false, hov = false, aim = false; const mv = an.st.move;
    this.cd -= dt * G.aggr; this.sc -= dt * G.aggr; this.watch(ux, uz);
    if (this.st === "stag") { if (this.stT > (this.stagT || 1.9)) { this.stagT = 0; this.go("hunt"); } if (R() < dt * 26) G.fx.spark(this.w[0], 4, 30, [5, 2, 0.6]); }
    else if (this.st === "slash") { // 亮刀 → 冲 → 斩，最多三连
      const W0 = this.lv === 1 && this.combo === 2 ? 0.66 : 0.46; /* 第一次见面：第三刀慢半拍，和你一样 */ if (this.stT < W0) { if (this.lv === 2 || this.lv > 3) if (this.fr && !this.fe && this.stT > 0.06) { this.fe = 1; this.stT = -0.18; G.sfx("servo", this.p, 0.9); G.threat(this.p); hudOf(G).word && hudOf(G).word(this.w[0], "停刀", "fe"); } if (!this.did) { this.did = 1; G.sfx("charge", this.p, 0.8); G.threat(this.p); } ac = 5; this.fxBlade(dt); const k = clamp(this.stT / W0, 0, 1); t1.copy(this.w[0]); G.fx.flash(t1, [2.4 * k, 0.6 * k, 0.2], 26, 0.06, 0.7); if (R() < 0.5) G.fx.emit(t1.x + rr(-5, 5), t1.y + rr(-4, 4), t1.z + rr(-5, 5), 0, 0, 0, 0.18, 1.6, 0.3, 6, 4, 1.4, 0.5); this.lx = P.p.x + P.v.x * 0.2 - this.p.x; this.lz = P.p.z + P.v.z * 0.2 - this.p.z; this.ly = P.p.y; if (this.lv >= 3 && habit.side && d < 75) { const s = habit.side * 10 * clamp(this.stT / 0.2, 0, 1); this.lx += uz * s; this.lz -= ux * s; /* 刀偏向你常闪的那边，地上的线也偏过去 */ } }
      else { if (this.did === 1) { this.did = 2; const l = Math.hypot(this.lx, this.lz) || 1; this.lx /= l; this.lz /= l; this.reach = Math.min(l + 12, 95); an.play(["slash1", "slash2", "slash3"][this.combo % 3]); G.sfx("slash", this.p, 0.9); this.arc = 0; this.hitP = 0; } const u = this.stT - W0; face_ = Math.atan2(this.lx, this.lz); if (u < 0.3) { const v = this.reach / 0.3; this.v.x = this.lx * v; this.v.z = this.lz * v; this.v.y = clamp((this.ly - this.p.y) / 0.25, -90, 90); this.gr = false; ac = 0; boost = true; } else ac = 9;
        if (u > 0.12 && !this.arc) { this.arc = 1; G.fx.arc(this.p, 10, face_, [0.22, -1.35, -0.16][this.combo % 3], this.id === "sui" ? 17 : 15, 0.32, 0.1, [4.8, 1, 0.4]); } if (u < 0.42 && !this.hitP && Math.hypot(P.p.x - this.p.x, P.p.z - this.p.z) < (this.lv >= 3 && habit.side ? 13 : 11) && Math.abs(P.p.y - this.p.y) < 14) { this.hitP = 1; if (G.hurt((this.id === "sui" ? 86 : 62), this.w[0], 1)) { G.fx.hit(t1.set(P.p.x, P.p.y + 10, P.p.z), [5, 1.6, 0.6], 2.2); G.sfx("cleave", P.p, 0.9); G.slow(0.12, 0.08); } else if (G.parried) { G.parried = false; this.bal = this.max; this.go("stag"); an.stop(); an.hurt(1.8, 0, 1); return; } }
        if (u > 0.62) { this.combo++; if (this.combo < (this.lv >= 4 ? habit.hits : this.elite ? 4 : 3) && D < 70 && !P.jet) { this.go("slash"); this.stT = 0.16; } else { this.combo = 0; this.fe = 0; this.sc = rr(2.6, 4.4); this.go("hunt"); habit.save(); } } }
    } else if (this.st === "in") ac = 6; else { // 追、绕、打
      const [k0, k1] = K.keep, run = d > k1 + 26; boost = run || d < k0 - 8 || this.boostT > 0; this.boostT = (this.boostT || 0) - dt; const r = d > k1 ? 1 : d < k0 ? -0.8 : 0.1 * Math.sin(this.t); if (R() < dt * 0.5) this.side *= -1; const s = this.side * (run ? 0.35 : 0.95), vm = (boost ? 56 : 30) * K.speed * (0.8 + 0.2 * G.pace) * (P.boost && run ? 1.25 : 1); tx = (ux * r - uz * s) * vm; tz = (uz * r + ux * s) * vm; hov = dy > 7 || (this.hopT > 0 && this.p.y < 34); this.hopT = (this.hopT || 0) - dt; if (this.gr && (R() < dt * 0.35 || dy > 9)) { this.v.y = 24; this.gr = false; this.hopT = rr(0.4, 1.4); G.sfx("jump", this.p, 0.7); } aim = D < 240;
      if (this.dc <= 0 && G.mode === "play") { if (this.t - (this.lastHit || -9) < 0.25 && R() < 0.75) this.evade(false); else if (P.dash > 0 && d < 50 && R() < 0.3) this.evade(false); else this.dc = 0.12; }
      if (G.mode === "play") { this.mis(dt, D); if (this.sc <= 0 && D < 82 && !P.jet && Math.abs(dy) < 40 && G.canAttack(true)) { this.combo = 0; this.fe = 0; this.go("slash"); if (this.quick) { this.quick = 0; this.stT = 0.16; } } else if (this.cd <= 0 && D < 230 && !this.bn) { this.bn = K.n; this.gt = 0.18; this.cd = rr(1.3, 2.3); } }
    }
    if (this.bn > 0 && this.st === "hunt") { aim = true; this.gt -= dt; if (this.gt <= 0) { this.gt = K.cd; this.bn--; const o = this.muz(new V()); const L = G.lead(o, K.sp, this.bn % 2 ? 0.9 : 0.4); L.x += rr(-1, 1) * 0.015; L.y += rr(-1, 1) * 0.012; G.enemyShot(o, L.normalize(), K.sp, K.r, K.dmg, K.col); G.fx.hit(o, K.col, 0.7); an.recoil(K.dmg > 40 ? 2.4 : 0.8); G.sfx(K.dmg > 40 ? "mortar" : "eshot", this.p, 0.55); } } else if (this.bn < 0) this.bn = 0;
    if (this.dash > 0) { this.dash -= dt; this.v.x = this.dx * 96; this.v.z = this.dz * 96; ac = 0; boost = true; }
    if (ac) { this.v.x += (tx - this.v.x) * ex(dt, ac); this.v.z += (tz - this.v.z) * ex(dt, ac); } if (!this.gr) { if (hov) this.v.y += (18 - this.v.y) * ex(dt, 3); else if (!(this.st === "slash" && this.stT > 0.46 && this.stT < 0.76)) this.v.y -= 44 * dt; this.v.y = Math.max(this.v.y, -80); }
    this.p.addScaledVector(this.v, dt); this.p.x += this.kx * dt; this.p.z += this.kz * dt; this.kx *= Math.exp(-dt * 6); this.kz *= Math.exp(-dt * 6); if (w.push(this.p, 4.2, this.p.y) && this.gr && this.st === "hunt") { this.side *= -1; this.v.y = 30; this.gr = false; this.hopT = 1.3; } const fl = w.floor(this.p.x, this.p.z, this.p.y, 0.5); if (this.p.y <= fl) { if (!this.gr && this.v.y < -14) { an.land(clamp(-this.v.y / 45, 0.15, 1)); if (fl < 0.5) G.fx.splash(this.p, 1.4); G.sfx("land", this.p, 0.6); } this.p.y = fl; this.v.y = 0; this.gr = true; } else if (this.p.y > fl + 0.6) this.gr = false;
    this.body += wrap(face_ - this.body) * ex(dt, 9); const b = this.body, sb = Math.sin(b), cb = Math.cos(b), sp = Math.hypot(this.v.x, this.v.z); S.vz = this.v.x * sb + this.v.z * cb; S.vx = this.v.x * cb - this.v.z * sb; S.vy = this.v.y; S.grounded = this.gr; S.boost = boost && this.gr; S.aim = aim && !mv; S.aimDir.copy(G.lead(this.w[0], 200, 0.5)); S.pitch = S.aim ? Math.asin(clamp(S.aimDir.y, -0.9, 0.9)) : 0; S.blade = this.st === "slash" || (!!mv && mv !== "land"); S.down = this.st === "stag" ? 0.55 : 0; S.crouch = this.st === "stag" ? 0.8 : 0;
    this.yaw = b; if (boost || hov || this.dash > 0) { const s = R() < 0.5 ? "L" : "R", B = this.q.r.bones["wing." + s]; if (B) { B.getWorldPosition(t1); t2.copy(t1).addScaledVector(t3.set(-sb, -0.5, -cb), 7 + R() * 3); G.fx.line(t1, t2, 1.3, 0.1, 4, 1.1, 0.35); G.fx.line(t1, t2, 2.8, 0.2, 0.9, 0.2, 0.08); } if (this.gr && R() < dt * 40) G.fx.spray(t1.set(this.p.x, 0.5, this.p.z), -this.v.x, -this.v.z, 1); }
    if (this.st === "slash") this.fxBlade(dt);
  }
  muz(o) { const r = this.q.r; return r.bones.rifle.localToWorld(o.set(...((r.ext && r.ext.muzzle) || [0, 0.28, 6.2]))); }
  fxBlade() { const r = this.q.r, bl = r.bones.blade, e = (r.ext && r.ext.blade && r.ext.blade[1]) || -6.2; bl.localToWorld(t1.set(0, 0, 0)); bl.localToWorld(t2.set(0, e, 0)); this.G.fx.line(t1, t2, 1.1, 0.8, 4.6, 1.2, 0.5); if (this.lb) { this.G.fx.line(this.lb, t2, 1.6, 2.6, 2.6, 0.6, 0.25); } this.lb = (this.lb || new V()).copy(t2); }
  pose(dt) {
    this.jk = clamp(this.jk + (this.jet ? dt : -dt * 1.4) / 0.5, 0, 1); const r = this.q.r.group, b = this.q.b, k = this.jk; if (k < 0.55) { r.visible = true; const u = sm(k / 0.55), s = lerp(1, 0.6, u); Q2.setFromAxisAngle(UP, this.body).multiply(Q1.setFromAxisAngle(X1, u * 1.45)); r.quaternion.copy(Q2); r.scale.setScalar(s); t2.set(0, 9 * s, 0).applyQuaternion(Q2); r.position.set(0, 9, 0).sub(t2); this.g.updateMatrixWorld(true); this.an.update(dt, this.S); this.g.updateMatrixWorld(true); } else r.visible = false;
    b.g.visible = k > 0.3; if (b.g.visible) { const e = clamp((k - 0.3) / 0.7, 0, 1); b.g.scale.setScalar(lerp(0.45, 1, sm(e * 1.4))); b.g.position.set(this.p.x, this.p.y + 9, this.p.z); face(b.g.quaternion, this.dir, this.roll); b.g.updateMatrixWorld(true); b.flame(this.G.fx, 1.2, [1.6, 0.45, 0.15]); b.tips(tp); this.tr.push(dt, tp); this.tr.draw(this.G.fx, tp, [0.6, 0.26, 0.2], 0.5); }
  }
  /** 自己人和「第一次的沈知潮」：打赢就停手，落地单膝跪下，不炸 */
  yieldTo() { const G = this.G, c = this.w[0]; G.onKill(this); G.fx.ball(c, 3, 26, 0.5, [0.7, 1.4, 2], 0.8, 0.05); G.sfx("break", c, 0.7); G.slow(0.25, 0.7); if (this.jet) this.toMech(); this.an.stop(); this.an.hurt(1.2, 0, 1); this.v.set(0, 0, 0); this.kx = this.kz = 0; this.go("yield"); if (G.rival === this) G.rival = null; }
  rest(dt) { const P = this.G.pl; this.v.y -= 60 * dt; this.p.y = Math.max(0, this.p.y + this.v.y * dt); const w = Math.atan2(P.p.x - this.p.x, P.p.z - this.p.z), far = Math.hypot(P.p.x - this.p.x, P.p.z - this.p.z), go = far > 34 ? Math.min(46, (far - 30) * 1.6) : 0; this.p.x += Math.sin(w) * go * dt; this.p.z += Math.cos(w) * go * dt; /* 离得远就自己靠过来，别隔着半个战场说话 */ const d = Math.atan2(Math.sin(w - this.body), Math.cos(w - this.body)); this.body += d * Math.min(1, dt * 1.5); Object.assign(this.S, { crouch: go > 6 ? 0 : 1, aim: 0, boost: go > 6 ? 1 : 0, fire: 0, speed: go, vz: go, vx: 0 }); this.pose(dt); this.upd(); }
  die() { if (this.opt.ally) return this.yieldTo(); const G = this.G, c = this.w[0].clone(); G.onKill(this); G.fx.boom(c, 2.4); G.fx.debris(c, 26, 46); G.fx.ball(c, 4, 60, 0.6, [2, 0.9, 0.4], 0.9, 0.05); G.sfx("boom2", c, 1.2); G.sfx("break", c, 0.9); G.shake(1.2, c); G.slow(0.18, 0.8); if (this.gr) G.fx.splash(this.p, 3); if (G.rival === this) G.rival = null; this.gone(); }
  gone() { super.gone(); if (this.q) this.q.b.g.visible = false; if (this.G.rival === this) this.G.rival = null; }
}
const hudOf = (G) => G.hud;
register("rival", { C: Rival, model: "xace", free: true, name: "蚀影", hp: 2875, r: 6, kb: 0.12, score: 1800, tide: 30, body: [3, 17], spheres: [{ o: [0, 10, 0], r: 5 }, { o: [0, 15.6, 0], r: 3.2, mult: 1.3 }, { o: [0, 4.5, 0], r: 4 }] });
export const RIVAL_JET = KIT;
