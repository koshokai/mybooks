/*
 * 战场热度：飞鳞机群 + 炮击 + 掉落 + 连破
 * 飞鳞 gnat：巴掌大的蚀化无人机，成群行动。你跑它追，你停它围，排成一线从你身上穿过去；一枪或一刀一架，推进时能直接撞碎。
 * 导演：set(数量, 炮火) 之后自动补机群、排炮击；cool() 让剩下的失控坠海。
 * 设计上：击破 = 金币和装甲，所以越往前打越能动；每一种攻击都有预警，靠移动就能躲开。
 */
import * as THREE from "three";
import { Foe, register } from "./foes.js";
import { createRig } from "./lan.js";
export const EYE = { p: null }; // 镜头位置：贴到镜头上的小怪缩掉，不挡画面

const V = THREE.Vector3, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ex = (dt, k) => 1 - Math.exp(-dt * k);
const UP = new V(0, 1, 0), t1 = new V(), t2 = new V(), t3 = new V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = new V(), Z0 = new THREE.Matrix4().makeScale(0, 0, 0), C0 = new THREE.Color();
const CAP = 48, RED = [4.8, 0.7, 0.5];

/** 机身：六棱梭形 + 后掠双翼 + 上下尾鳍，顶点色分出锈色装甲、深色骨架、亮边 */
export function bodyGeo() {
  const P = [], C = [], tri = (a, b, c, k) => { for (const v of [a, b, c]) { P.push(...v); C.push(...k); } }, quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
  const rust = [0.34, 0.095, 0.04], rust2 = [0.5, 0.17, 0.06], dark = [0.035, 0.04, 0.05], edge = [0.55, 0.52, 0.48];
  const ring = [[2.9, 0.05, 0.05], [1.7, 0.46, 0.34], [0.2, 0.78, 0.56], [-1.3, 0.55, 0.44], [-2.2, 0.3, 0.26]], n = 6, pt = (i, j) => { const [z, x, y] = ring[i], a = ((j % n) / n) * 2 * PI + PI / 6; return [Math.cos(a) * x, Math.sin(a) * y, z]; };
  for (let i = 0; i < ring.length - 1; i++) for (let j = 0; j < n; j++) quad(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), i === 0 ? edge : j < 3 ? (i === 1 ? rust2 : rust) : dark);
  for (const s of [1, -1]) { // 双翼：前缘一条亮边
    const a = [0.5 * s, 0.1, 0.9], b = [3.0 * s, -0.25, -1.5], c = [2.7 * s, -0.25, -2.5], d = [0.45 * s, 0.05, -1.2], u = (v, h) => [v[0], v[1] + h, v[2]]; const W = (q, k) => (s > 0 ? q : q.slice().reverse()); quad(...W([u(a, 0.12), u(d, 0.12), u(c, 0.03), u(b, 0.03)]), rust2); quad(...W([u(a, -0.12), u(b, -0.03), u(c, -0.03), u(d, -0.12)]), dark); quad(...W([u(a, 0.12), u(b, 0.03), u(b, -0.03), u(a, -0.12)]), edge); quad(...W([u(b, 0.03), u(c, 0.03), u(c, -0.03), u(b, -0.03)]), edge);
    const e = [0.9 * s, 0.1, 1.2], f = [1.15 * s, -0.5, 2.5], g = [0.65 * s, -0.25, 1.3]; tri(...W([e, f, g]), edge); tri(...W([e, g, f]), dark); // 下颚
  }
  for (const s of [1, -1]) { const a = [0, 0.4 * s, -0.3], b = [0, 1.5 * s, -2.3], c = [0, 0.25 * s, -1.9]; tri(a, b, c, rust); tri(a, c, b, dark); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
/** 发光：独眼 + 尾喷 */
export function glowGeo() { const P = [], oct = (x, y, z, a, b, c) => { const v = [[a, 0, 0], [-a, 0, 0], [0, b, 0], [0, -b, 0], [0, 0, c], [0, 0, -c]].map((q) => [q[0] + x, q[1] + y, q[2] + z]); for (const [i, j, k] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) P.push(...v[i], ...v[j], ...v[k]); }; oct(0, 0.3, 1.5, 0.24, 0.16, 0.5); oct(0, 0, -2.5, 0.26, 0.22, 1.1); oct(0.62, 0.02, -0.1, 0.1, 0.1, 0.8); oct(-0.62, 0.02, -0.1, 0.1, 0.1, 0.8); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); return g; }

/** 新机身（assets/lan/xgnat）用的发光件：独眼 + 三个喷口，一架一个亮度，要扑过来时先亮 */
const glowGeo2 = () => { const P = []; for (const [x, y, z, r, l] of [[0, 0.02, 2.88, 0.27, 0.12], [0, 0.06, -2.62, 0.26, 0.7], [1.52, -0.3, -1.68, 0.25, 0.62], [-1.52, -0.3, -1.68, 0.25, 0.62]]) for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI, b = ((i + 1) / 8) * 2 * PI, u = [x + Math.cos(a) * r, y + Math.sin(a) * r, z], v = [x + Math.cos(b) * r, y + Math.sin(b) * r, z]; P.push(...u, ...v, x, y, z + l, ...v, ...u, x, y, z - l); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); return g; };
let inst = null;
function makeInst(scene, model) {
  let rig = null; if (model) { rig = createRig(model, { physical: false, glow: 3 }); rig.setPaint({ id: "xg", G: 0xff3e18 }); }
  const b = rig ? new THREE.InstancedMesh(model.geo, rig.mesh.material, CAP) : new THREE.InstancedMesh(bodyGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.5 }), CAP), g = new THREE.InstancedMesh(rig ? glowGeo2() : glowGeo(), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), CAP);
  for (const m of [b, g]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = false; for (let i = 0; i < CAP; i++) m.setMatrixAt(i, Z0); scene.add(m); } for (let i = 0; i < CAP; i++) g.setColorAt(i, C0.setRGB(3, 0.6, 0.3)); inst = { b, g, n: 0, rig };
}

/** 先用备用外形建过的：真模型一到，整群一起换掉（编号不变，正在飞的也跟着换） */
function upInst(G) { const o = inst, md = G.models && G.models.xgnat; if (!o || o.rig || !md) return; for (const m of [o.b, o.g]) { G.scene.remove(m); m.dispose(); } makeInst(G.scene, md); inst.n = o.n; inst.dirty = true; }

export class Gnat extends Foe {
  constructor(G, type, model, o) {
    const g = new THREE.Object3D(); super(G, type, null, o, { shared: { uFlash: { value: 0 }, uScan: { value: 0 } }, group: g, mesh: {}, bones: {}, setGlow() {} }); if (!inst) makeInst(G.scene, model || (G.models && G.models.xgnat)); this.i = inst.n++; this.light = true; this.roll = 0; this.pv = new V(); this.dir = new V(); this.gl = 0.5;
  }
  init() { this.st = "chase"; this.seed = R() * 10; this.gl = 0.5; this.pack = this.opt.pack; this.slot = this.opt.slot || 0; this.wait = 0; this.spin = 0; }
  update(dt) {
    this.t += dt; this.stT += dt; this.fl = Math.max(0, this.fl - dt * 5); const G = this.G, P = G.pl, K = this.pack, p = this.p, v = this.v, i = this.slot; let k = 2.7, vm = 66 * G.pace, gl = 0.55, hit = false;
    p.x += this.kx * dt; p.z += this.kz * dt; this.kx *= Math.exp(-dt * 6); this.kz *= Math.exp(-dt * 6);
    if (this.st === "fall") { v.y -= 46 * dt; v.x *= 1 - dt * 0.6; v.z *= 1 - dt * 0.6; p.addScaledVector(v, dt); this.spin += dt * 9; this.gl = R() < 0.3 ? 0.8 : 0.05; if (R() < dt * 24) G.fx.emit(p.x, p.y, p.z, 0, 2, 0, 0.8, 0.7, 2.4, 7, 0.25, 0.22, 0.22); if (p.y < 1.2 || this.stT > 4 || G.world.push(p, 2, p.y)) { G.fx.boom(p, 0.5); G.heat.snd("boom", p, 0.4); this.gone(); return; } this.draw(dt); return; }
    const sv = Math.hypot(P.v.x, P.v.z);
    if (this.st === "chase") { // 你跑：咬在身后；你停：散开成环绕着飞
      const A = K.a + i * 0.62, run = clamp((sv - 18) / 20, 0, 1), rad = 27 + (i % 3) * 7, ox = Math.sin(A) * rad, oz = Math.cos(A) * rad, bx = sv > 1 ? -P.v.x / sv : 0, bz = sv > 1 ? -P.v.z / sv : 0, w = ((i % 5) - 2) * 6.5, back = 19 + Math.floor(i / 5) * 8;
      t1.set(P.p.x + ox + (bx * back - bz * w - ox) * run, P.p.y + 9 + (i % 4) * 4 + Math.sin(this.t * 2.3 + this.seed) * 3, P.p.z + oz + (bz * back + bx * w - oz) * run); const d = t1.distanceTo(p); vm = (d > 90 ? 92 : 58 + Math.min(20, d * 0.4)) * G.pace * (P.jet ? 1.35 : 1); if (K.fire > 0) { gl = 0.8 + (1 - K.fire) * 3.4; }
    } else if (this.st === "line") { t1.copy(K.org).addScaledVector(K.side, ((i % 7) - 3) * 5.2); t1.y += (i % 2) * 3 + 2; k = 5; vm = 118 * G.pace; gl = 1 + this.stT * 3; }
    else if (this.st === "swirl") { const u = this.stT, A = K.a * 1 + u * 2.5 * K.s + i * (6.283 / Math.max(1, K.n0)), rad = 25 - u * 2.2; t1.set(P.p.x + Math.sin(A) * rad, P.p.y + 3 + ((i * 7) % 19), P.p.z + Math.cos(A) * rad); k = 7; vm = 110 * G.pace; gl = 0.8 + u * 1.2; }
    if (this.st === "dive") { // 锁死方向直线穿过去：碰到人伤人，碰到楼自己撞碎
      if (this.stT < this.wait) { v.multiplyScalar(Math.exp(-dt * 6)); gl = 3.2; if (this.stT > this.wait - 0.16 && !this.lock) { this.lock = 1; this.dir.set(P.p.x + P.v.x * 0.16, P.p.y + 8, P.p.z + P.v.z * 0.16).sub(p).normalize(); } } else { if (!this.lock) { this.lock = 1; this.dir.copy(t1.set(P.p.x, P.p.y + 8, P.p.z).sub(p).normalize()); } v.copy(this.dir).multiplyScalar(128 * G.pace); gl = 4; hit = true; if (R() < 0.7) G.fx.line(t2.copy(p).addScaledVector(this.dir, -9), p, 0.1, 1.1, 3.2, 0.5, 0.3, 0); if (this.stT > this.wait + 0.95) this.set("chase"); }
    } else { t2.copy(t1).sub(p).multiplyScalar(2.4); if (t2.length() > vm) t2.setLength(vm); v.lerp(t2, ex(dt, k)); }
    p.addScaledVector(v, dt); if (p.y < 2.5) { p.y = 2.5; v.y = Math.abs(v.y) * 0.3; if (hit) this.stT = 9; }
    if (G.world.push(p, 2.2, p.y)) { if (hit && this.lock) { G.fx.boom(p, 0.8); G.fx.debris(p, 4, 24, 0.55); G.heat.snd("boom", p, 0.5); this.gone(); return; } v.y += 60 * dt; }
    if (hit && G.mode === "play") { t2.set(P.p.x, clamp(p.y, P.p.y + 2, P.p.y + 16), P.p.z); if (t2.distanceTo(p) < 5.4 && !this.did) { this.did = 1; const h = G.hurt(20, p, 0.12); if (h) { G.fx.hit(p, RED, 1.2); this.damage(999, p, null, false); return; } } }
    // 推进中的机体能把正面的直接撞碎
    if (G.mode === "play" && sv > 36 && (P.boost || P.dash > 0)) { t2.set(P.p.x, clamp(p.y, P.p.y + 2, P.p.y + 17), P.p.z); if (t2.distanceTo(p) < 7.4 && (P.dash > 0 || (p.x - P.p.x) * P.v.x + (p.z - P.p.z) * P.v.z > 0)) { G.shake(0.25, p); G.fx.hit(p, G.pc(1.6), 1.4); G.dealt(this, this.damage(60, p, null, true), p, false); if (!this.on || this.dead) return; } }
    this.gl += (gl - this.gl) * ex(dt, 14); this.draw(dt);
  }
  draw(dt) {
    const v = this.v, l = Math.hypot(v.x, v.z); if (l > 3 || Math.abs(v.y) > 3) t3.copy(v).normalize(); else t3.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.yaw = Math.atan2(t3.x, t3.z); const la = this.pv.x * v.z - this.pv.z * v.x; this.roll += (clamp((la / Math.max(60, l * l)) * 9, -1.2, 1.2) - this.roll) * ex(dt, 6); this.pv.copy(v);
    M.lookAt(t3, S1.set(0, 0, 0), UP); Q.setFromRotationMatrix(M); Q.multiply(t4.setFromAxisAngle(ZA, this.roll + this.spin)); const s = 1.25 * this.o.sc * Math.min(1, Math.max(0.0001, (EYE.p ? EYE.p.distanceTo(this.p) - 5 : 9) / 7)); M.compose(this.p, Q, S1.set(s, s, s)); inst.b.setMatrixAt(this.i, M); inst.g.setMatrixAt(this.i, M); const f = this.gl; inst.g.setColorAt(this.i, C0.setRGB(2.6 * f + this.fl * 4, 0.55 * f + this.fl * 3, 0.28 * f + this.fl * 3)); inst.dirty = true; this.w[0].copy(this.p); if (inst.rig && this.st !== "fall" && s > 1 && this.t > 0.2) { const L = (2.6 + Math.min(5, l * 0.05)) * rr(0.8, 1.2); t2.copy(this.p).addScaledVector(t3, -3.6); t1.copy(t2).addScaledVector(t3, -L); this.G.fx.line(t2, t1, 0.75, 0.1, 1.9 + f, 0.6 + f * 0.2, 0.2, 0); }
  }
  upd() { this.w[0].copy(this.p); }
  gone() { this.on = false; if (inst) { inst.b.setMatrixAt(this.i, Z0); inst.g.setMatrixAt(this.i, Z0); inst.dirty = true; } }
  die() { const G = this.G; G.fx.boom(this.p, 0.55, [1.6, 0.42, 0.12]); G.fx.debris(this.p, 3, 26, 0.55); G.heat.snd("boom", this.p, 0.5); G.onKill(this); this.gone(); }
}
const t4 = new THREE.Quaternion(), ZA = new V(0, 0, 1);
register("gnat", { C: Gnat, model: "xgnat", free: true, name: "飞鳞", hp: 24, r: 3, kb: 0.5, score: 40, tide: 0.7, noPush: true, sc: 1, spheres: [{ o: [0, 0, 0], r: 3.1 }] });

export function createHeat(G, { fx, hud, low }) {
  const packs = [], orbs = [], q = []; let want = 0, guns = 0, spT = 0, gunT = 0, warT = 0, lastS = {}, stT = 0;
  const cap = low ? 26 : 40, gnats = () => G.foes.filter((f) => f.on && !f.dead && f.light);
  const H = {
    kills: 0, get on() { return want > 0 || guns > 0; }, count: () => gnats().length,
    snd(n, p, k) { if (G.time - (lastS[n] || -1) > 0.06) { lastS[n] = G.time; G.sfx(n, p, k); } },
    /** 数量按难度放大；guns = 每秒炮击强度（1 ≈ 五秒一轮） */
    set(n, g = 0) { want = n > 0 ? Math.min(7, 4 + Math.round(n * 0.2 * G.mass)) : 0; guns = g * G.gunK * (G.tac.on ? 0.55 : 0.8); spT = Math.min(spT, 0.2); gunT = Math.min(Math.max(gunT, 1.2), 2.5); },
    /** 放一群：from = sea 海里窜出 / back 从背后 / sky 从天上 / front 正面 */
    /** 每一群都有一台指挥机，飞鳞全靠它牵着：打掉它，整群一起掉下来。同时最多两群 */
    pack(n, from) {
      const P = G.pl; if (packs.filter((k) => k.cmd).length > 1) return; n = Math.min(7, Math.max(4, Math.round(n * 0.6))); n = Math.min(n, cap - gnats().length); if (n < 1) return; from = P.p.y > 45 ? "air" : from || ["sea", "back", "sky", "sea"][Math.floor(R() * 4)]; const a = from === "back" ? G.cam.yaw + PI + rr(-0.6, 0.6) : from === "front" ? G.cam.yaw + rr(-0.5, 0.5) : G.cam.yaw + rr(-1.4, 1.4), d = from === "back" ? 95 : 125, o = new V(P.p.x + Math.sin(a) * d, 0, P.p.z + Math.cos(a) * d), l = Math.hypot(o.x, o.z); if (from === "air") o.addScaledVector(P.v, 1.2); else if (l > G.R - 10 && !P.far) o.multiplyScalar((G.R - 10) / l); const up = from === "sky" || from === "air"; if (!up) G.world.push(o, 10, 2);
      const K = { a: a + PI, s: R() < 0.5 ? 1 : -1, n0: n, L: [], cd: rr(1.6, 2.6), fire: 0, org: new V(), side: new V(), last: "" }; packs.push(K); { const ty = G.models.xjelly || !G.models.xwing ? "jelly" : "wing", c = (K.cmd = G.spawn(ty, o.x, up ? 90 : 4, o.z, a + PI, { elite: true, hpK: 0.8 })); c.cmd = K; c.name = "指挥机"; c.prio = 1; if (ty === "jelly") c.R0 = rr(44, 58); } if (!up) { fx.splash(o, 2); H.snd("screech", o, 0.5); } if (from === "back") hud.threat && hud.threat(P.p, o);
      for (let i = 0; i < n; i++) q.push([G.time + i * 0.06, () => { const y = from === "air" ? Math.max(20, P.p.y + rr(-25, 45)) : from === "sky" ? 95 + R() * 20 : 1.5, f = G.spawn("gnat", o.x + rr(-6, 6), y, o.z + rr(-6, 6), a + PI, { pack: K, slot: i }); f.v.set(-Math.sin(a) * 40 + rr(-14, 14), up ? -20 : rr(26, 48), -Math.cos(a) * 40 + rr(-14, 14)); K.L.push(f); if (!up) fx.splash(f.p, 0.7); }]);
    },
    // ———— 炮击 ————
    salvo(kind) {
      const P = G.pl, dmg = 44, r = 8.5, sh = (x, z, t, T = 1.25, y = 0.8) => q.push([G.time + t, () => shell(typeof x === "function" ? x() : [x, z], T, r, dmg)]); const sp = Math.hypot(P.v.x, P.v.z), fx_ = sp > 6 ? P.v.x / sp : Math.sin(P.body), fz_ = sp > 6 ? P.v.z / sp : Math.cos(P.body);
      if (P.p.y > 14) kind = "flak"; kind = kind || ["walk", "walk", "ring", "wall"][Math.floor(R() * 4)];
      if (kind === "walk") for (let i = 0; i < 8; i++) sh(() => [P.p.x + P.v.x * 0.42 + rr(-5, 5), P.p.z + P.v.z * 0.42 + rr(-5, 5)], 0, i * 0.2); // 追着脚后跟打：一直跑就追不上
      else if (kind === "ring") { const cx = P.p.x + P.v.x * 0.5, cz = P.p.z + P.v.z * 0.5, a0 = R() * 6; for (let i = 0; i < 7; i++) { const a = a0 + (i / 8) * 6.283; sh(cx + Math.sin(a) * 23, cz + Math.cos(a) * 23, i * 0.035, 1.2); } sh(cx, cz, 0.45, 1.35); } // 缺一个口，冲出去
      else if (kind === "wall") { const gap = Math.floor(rr(1, 6)); for (let i = 0; i < 8; i++) if (i !== gap) { const u = (i - 3.5) * 13; sh(P.p.x + fx_ * 48 - fz_ * u, P.p.z + fz_ * 48 + fx_ * u, i * 0.03, 1.2); } } // 前路一道水墙，留一个缺口
      else for (let i = 0; i < 5; i++) q.push([G.time + i * 0.17, () => { const c = new V(P.p.x + P.v.x * 0.5 + rr(-7, 7), P.p.y + 8 + P.v.y * 0.2 + rr(-5, 5), P.p.z + P.v.z * 0.5 + rr(-7, 7)); fx.emit(c.x, c.y, c.z, 0, 0, 0, 0.85, 26, 3, 5, 3.4, 0.7, 0.3); fx.emit(c.x, c.y, c.z, 0, 0, 0, 0.85, 1, 6, 6, 4, 1, 0.4); q.push([G.time + 0.85, () => { fx.boom(c, 1.0, [1.2, 0.5, 0.2]); H.snd("boom", c, 0.8); G.shake(0.4, c); if (Math.hypot(P.p.x - c.x, P.p.z - c.z) < 11 && Math.abs(P.p.y + 8 - c.y) < 13) G.hurt(34, c, 0.4); }]); }]);
    },
    /** 指挥机倒了：它牵着的那一群全部失控 */
    headless(c) { const K = c.cmd; c.cmd = null; if (!K) return; K.cmd = null; H.heads++; const L = K.L.filter((f) => f.on && !f.dead && f.st !== "fall"); L.forEach((f, i) => q.push([G.time + 0.08 + i * 0.06, () => { if (f.on && !f.dead) { fx.hit(f.p, RED, 0.8); f.set("fall"); H.drop(f.p, 1, 0.006); } }])); if (L.length) { hud.toast("指挥机倒了 · 整群失控", 1.6); G.sfx("screech", c.w[0], 0.7); } if (spT < 16) spT = 16; },
    heads: 0,
    /** 收工：剩下的失控坠海 */
    cool() { want = guns = 0; for (const K of packs) if (K.cmd && K.cmd.on && !K.cmd.dead) { const c = K.cmd; K.cmd = c.cmd = null; c.damage(9999, c.w[0].clone()); } let i = 0; for (const f of gnats()) { const f0 = f; q.push([G.time + 0.1 + i++ * 0.05, () => { if (f0.on && !f0.dead) { f0.set("fall"); f0.passive = false; } }]); } },
    clear() { want = guns = 0; packs.length = orbs.length = q.length = 0; G.streak = 0; stT = 0; },
    /** 击破修复：光点飞回机体；coins = 金币光点 */
    drop(p, n, hp, g = 0) { for (let i = 0; i < n; i++) { if (orbs.length > 44) { gain(hp, g); continue; } orbs.push({ p: p.clone(), v: new V(rr(-1, 1), rr(0.2, 1), rr(-1, 1)).multiplyScalar(g ? 42 : 30), t: -R() * (g ? 0.35 : 0.15), hp, g }); } },
    coins(p, n, g) { H.drop(p, n, 0, g); },
    kill(f) {
      if (f.cmd) H.headless(f);
      H.kills += f.light ? 1 : 0; G.streak = (G.streak || 0) + 1; G.maxStreak = Math.max(G.maxStreak || 0, G.streak); stT = 3.6; if (f.light) H.drop(f.w[0], 1, 0.006 * (G.healK ?? 1)); else H.drop(f.w[0], f.big ? 0 : 4, 0.013 * (G.healK < 1 ? 0.6 : 1)); if (G.U.uq.has("core") && G.streak % 25 === 0) { G.pl.mis = G.U.ms.n; G.pl.hp = Math.min(G.pl.max, G.pl.hp + G.pl.max * 0.1); hud.toast("共鸣 · 导弹全满", 1); }
      const m = { 10: "怒涛", 25: "狂澜", 50: "灭顶", 100: "潮神" }[G.streak]; if (m) { G.pl.tide = Math.min(100, G.pl.tide + 8); G.sfx("parry", null, 0.6); } hud.streak && hud.streak(G.streak, m);
    },
    update(dt) {
      for (let i = q.length - 1; i >= 0; i--) if (G.time >= q[i][0]) { const f = q[i][1]; q.splice(i, 1); if (G.mode === "play") f(); }
      upInst(G); if (inst && inst.dirty) { inst.dirty = false; inst.b.instanceMatrix.needsUpdate = inst.g.instanceMatrix.needsUpdate = true; inst.g.instanceColor.needsUpdate = true; }
      const P = G.pl; for (let i = orbs.length - 1; i >= 0; i--) { const o = orbs[i]; o.t += dt; t1.set(P.p.x, P.p.y + 10, P.p.z).sub(o.p); const d = t1.length(); t1.multiplyScalar((60 + o.t * 260) / Math.max(1, d)); o.v.lerp(t1, ex(dt, 2 + o.t * 14)); t2.copy(o.p); o.p.addScaledVector(o.v, dt); const c = o.g ? GOLD : G.pc(2.6); if (P.jet) o.p.addScaledVector(P.v, dt * Math.min(1, o.t)); fx.line(t2.addScaledVector(o.v, -0.03), o.p, 0.15, o.g ? 0.9 : 0.75, c[0], c[1], c[2], 0); if (d < 6 || o.t > 1.6) { orbs.splice(i, 1); gain(o.hp, o.g); } }
      if (G.mode !== "play" || P.dead) return; if (stT > 0 && (stT -= dt) <= 0) { G.streak = 0; hud.streak && hud.streak(0); }
      // 补充机群
      spT -= dt; if (want > 0 && spT <= 0) { if (gnats().length + q.length < 2 && !packs.some((k) => k.cmd)) { H.pack(want / 0.6); spT = 16 / G.aggr; } else spT = 0.5; }
      for (const K of packs) { const c = K.cmd; if (!c) continue; if (!c.on || c.dead) { K.cmd = null; continue; } for (const f of K.L) if (f.st !== "fall") fx.line(c.w[0], f.p, 0.16, 0.05, 1.5, 0.3, 0.12, 0); } /* 牵引线：一眼看出谁在指挥 */
      // 每群轮流出招
      let busy = 0; for (const K of packs) if (K.st) busy++;
      for (let i = packs.length - 1; i >= 0; i--) {
        const K = packs[i]; K.L = K.L.filter((f) => f.on && !f.dead && f.pack === K && f.st !== "fall"); K.age = (K.age || 0) + dt; if (!K.L.length) { if (K.age > 2) packs.splice(i, 1); continue; } K.a += dt * 0.85 * K.s;
        if (K.st === "fire") { K.fire -= dt * 1.7; if (K.fire <= 0) { K.fire = 0; K.st = null; K.cd = rr(1.5, 2.6); K.L.forEach((f, j) => q.push([G.time + j * 0.075, () => { if (!f.on || f.dead) return; const o = f.p.clone(); G.enemyShot(o, G.lead(o, 88, j % 3 === 2 ? 0.95 : 0.45), 88, 0.75, 13, [4.8, 0.8, 0.9]); fx.hit(o, RED, 0.5); H.snd("eshot", o, 0.4); }])); } continue; }
        if (K.st === "line") { K.t += dt; t1.set(P.p.x, 1.1, P.p.z); t2.copy(K.org).setY(1.1); t3.copy(t1).sub(t2).normalize(); const k = Math.min(1, K.t / 0.8); fx.line(t2, t1.addScaledVector(t3, 40), 5 * k, 5 * k, 0.9 * k, 0.1 * k, 0.06 * k, 0); fx.line(t2, t1, 0.8, 0.8, 2.6 * k, 0.3 * k, 0.15 * k, 0); if (K.t > 0.85) dive(K); continue; }
        if (K.st === "swirl") { K.t += dt; if (K.t > 2.5 / Math.sqrt(G.aggr)) dive(K, 0.12); continue; }
        if (K.st === "dive") { K.t -= dt; if (K.t <= 0) { K.st = null; K.cd = rr(1.6, 2.8); } continue; }
        K.cd -= dt * G.aggr; if (K.cd > 0 || busy >= (G.aggr > 1.7 ? 3 : 2)) continue; if (K.L[0].p.distanceTo(P.p) > 95) { K.cd = 0.3; continue; } busy++;
        const c = K.L.length >= 5 ? ["fire", "line", "swirl", "line"] : ["fire", "line"]; let s = c[Math.floor(R() * c.length)]; if (s === K.last) s = c[Math.floor(R() * c.length)]; K.last = K.st = s; K.t = 0;
        if (s === "fire") { K.fire = 1; H.snd("charge", K.L[0].p, 0.35); } else if (s === "swirl") { K.n0 = K.L.length; K.L.forEach((f, j) => { f.slot = j; f.set("swirl"); }); H.snd("screech", K.L[0].p, 0.7); }
        else { const a = Math.atan2(K.L[0].p.x - P.p.x, K.L[0].p.z - P.p.z); K.org.set(P.p.x + Math.sin(a) * 58, P.p.y + 11, P.p.z + Math.cos(a) * 58); K.side.set(Math.cos(a), 0, -Math.sin(a)); K.L.forEach((f, j) => { f.slot = j; f.set("line"); }); H.snd("screech", K.org, 0.8); hud.threat && hud.threat(P.p, K.org); }
      }
      // 炮击
      if (guns > 0) { gunT -= dt; if (gunT <= 0) { gunT = rr(3.6, 5.6) / guns; H.salvo(); } }
      if (H.on) { warT -= dt; if (warT <= 0) { warT = rr(0.35, 1.3) / (0.6 + guns); const a = R() * 6.28, d = rr(120, 260), x = P.p.x + Math.sin(a) * d, z = P.p.z + Math.cos(a) * d; if (Math.hypot(x, z) < G.R + 60) { t1.set(x, 1, z); if (R() < 0.6) { fx.boom(t1, rr(1.2, 2)); H.snd("boom", t1, 0.8); } else fx.line(t2.set(x, 4, z), t3.set(x + rr(-60, 60), 150, z + rr(-60, 60)), 0.4, 1.6, 3.4, 1.1, 0.3); } } } // 远处的战火
    },
  };
  const GOLD = [4.4, 2.9, 0.7], gain = (hp, g) => { const P = G.pl; if (g) { G.loot.coin(g); H.snd("tick", null, 0.4); } if (P.dead || !hp) return; P.hp = Math.min(P.max, P.hp + P.max * hp * (G.mods.has("drought") ? 0.35 : 1)); };
  const dive = (K, gap = 0.07) => { K.st = "dive"; K.t = 1.0 + K.L.length * gap; K.L.forEach((f, j) => { f.set("dive"); f.did = 0; f.lock = 0; f.wait = 0.1 + j * gap; }); H.snd("whoosh", K.L[0].p, 0.9); };
  const shell = ([x, z], T, r, dmg) => { const l = Math.hypot(x, z); if (l > G.R + 10) return; const a = Math.atan2(x, z + 400), o = new V(x * 0.35 + rr(-60, 60), 70, z - 260 + rr(-30, 30)); G.mortar(o, new V(x, 0.8, z), T, r, dmg, true); H.snd("mortar", null, 0.3); };
  return H;
}
