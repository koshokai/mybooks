/*
 * 飞行形态：0.5 秒变形成飞机，朝镜头方向飞，没有能量限制
 * JetBody：一架飞机的外形（主角、蚀影、蚀翼共用），fold 0 = 收拢 1 = 展开；createJet：主角的飞行手感与镜头
 */
import * as THREE from "three";
import { createRig } from "./lan.js";
import { bodyGeo, glowGeo } from "./heat.js";
import { WATER_Y } from "./level.js";

const V = THREE.Vector3, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, ex = (dt, k) => 1 - Math.exp(-dt * k);
const wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
const a1 = new V(), a2 = new V(), a3 = new V(), a4 = new V(), UP = new V(0, 1, 0), X1 = new V(1, 0, 0), Z1 = new V(0, 0, 1), O0 = new V(), M = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
/** 收拢时各骨骼的角度（度，左侧；右侧自动镜像），展开 = 0；nose = [后缩, 纵向缩放] */
export const FOLD = {
  jlan: { "wing.L": [0, 50, 0], "tip.L": [0, 0, 168], "fin.L": [0, 0, 60], "canard.L": [0, 55, 0], nose: [-3.4, 0.55] },
  jsui: { "wing.L": [0, 38, 0], "tip.L": [0, 0, 168], "fin.L": [0, 0, 82], "canard.L": [0, 50, 0], nose: [-2.4, 0.6] },
  jting: { "wing.L": [0, 122, 0], "fin.L": [0, 0, 48], "canard.L": [0, 60, 0], nose: [-3.6, 0.5] },
  jshi: { "wing.L": [0, 55, 0], "tip.L": [0, 0, 140], "fin.L": [0, 0, 50], "canard.L": [0, 45, 0], nose: [-2, 0.75] },
};
export const FAR = 2200, CEIL = 620;

/** 朝向：前方 d，侧倾 roll */
export const face = (q, d, roll) => { M.lookAt(d, O0, UP); q.setFromRotationMatrix(M); return q.multiply(Q1.setFromAxisAngle(Z1, roll)); };

export class JetBody {
  constructor(scene, model, paint, opt = {}) {
    this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.k = 1; this.noz = [];
    if (model) { this.rig = createRig(model, { physical: !!opt.physical, glow: 3.2, dirt: opt.dirt ?? 0.35, wearK: opt.wear ?? 1 }); if (paint) this.rig.setPaint(paint); this.g.add(this.rig.group); this.B = this.rig.bones; this.glow = this.rig.glowColor; }
    else { const s = 4.2, b = new THREE.Mesh(bodyGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.5 })), l = new THREE.Mesh(glowGeo(), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.4, 0.5), fog: false })); b.scale.setScalar(s); l.scale.setScalar(s); b.castShadow = true; this.g.add(b, l); this.B = {}; this.glow = new THREE.Color(1, 0.5, 0.2); }
    const F = FOLD[opt.kind] || FOLD.jlan, D = PI / 180; this.fb = []; for (const n in F) if (n !== "nose") for (const s of ["L", "R"]) { const b = this.B[n.slice(0, -1) + s]; if (b) this.fb.push([b, F[n].map((x) => x * D), s === "R" ? -1 : 1]); }
    if (this.B.nose) this.nf = [this.B.nose, this.B.nose.position.z, ...F.nose]; const X = (this.rig && this.rig.ext) || {}; for (const [, p, , r, L] of X.noz || []) for (const s of p[0] ? [1, -1] : [1]) this.noz.push([new V(p[0] * s, p[1], p[2]), r, L]); this.muz = X.muzzle || [1.7, 0, 12];
  }
  setPaint(p) { this.rig && this.rig.setPaint(p); }
  fold(k) { if (this.k === k) return; this.k = k; const u = 1 - k; for (const [b, r, s] of this.fb) b.rotation.set(r[0] * u, r[1] * u * s, r[2] * u * s); if (this.nf) { const [b, z, d, k] = this.nf; b.position.z = z + d * u; b.scale.z = 1 + (k - 1) * u; } }
  /** 尾焰：每个喷口一道 */
  flame(fx, k, col) { if (this.noz.length) { a2.set(0, 0, -1).transformDirection(this.g.matrixWorld); for (const [p, r, L] of this.noz) { this.g.localToWorld(a1.copy(p)); const l = (L * 0.9 + rr(0, 2)) * k; a3.copy(a1).addScaledVector(a2, l); fx.line(a1, a3, r * 1.7, 0.1, col[0] * 1.9 + 0.3, col[1] * 1.9 + 0.3, col[2] * 1.9 + 0.3); a3.copy(a1).addScaledVector(a2, l * 1.7); fx.line(a1, a3, r * 3.2, 0.2, col[0] * 0.4, col[1] * 0.4, col[2] * 0.4); } return; } const b = this.B["noz.L"] ? ["noz.L", "noz.R"] : null; for (let i = 0; i < 2; i++) { if (b) this.B[b[i]].getWorldPosition(a1); else this.g.localToWorld(a1.set(i ? 2 : -2, 0, -10)); a2.set(0, 0, -1).transformDirection(this.g.matrixWorld); const L = (9 + rr(0, 3)) * k; a3.copy(a1).addScaledVector(a2, L); fx.line(a1, a3, 1.5, 0.1, col[0] * 2.4, col[1] * 2.4, col[2] * 2.4); a3.copy(a1).addScaledVector(a2, L * 1.9); fx.line(a1, a3, 3.4, 0.2, col[0] * 0.5, col[1] * 0.5, col[2] * 0.5); } }
  /** 翼尖拉烟 */
  tips(out, span = 11) { const L = this.B["tip.L"], r = this.B["tip.R"]; if (L) { L.localToWorld(out[0].set(3.2, 0, -1.5)); r.localToWorld(out[1].set(-3.2, 0, -1.5)); } else { this.g.localToWorld(out[0].set(span, -1, -6)); this.g.localToWorld(out[1].set(-span, -1, -6)); } return out; }
}
/** 翼尖凝结尾迹：一串世界坐标 */
export class Trail { constructor(n = 22) { this.n = n; this.a = [[], []]; this.t = 0; } clear() { this.a[0].length = this.a[1].length = 0; } push(dt, tips) { this.t += dt; if (this.t > 0.045) { this.t = 0; for (let i = 0; i < 2; i++) { this.a[i].unshift(tips[i].clone()); if (this.a[i].length > this.n) this.a[i].length = this.n; } } } draw(fx, tips, c, w = 0.5) { for (let i = 0; i < 2; i++) { let p = tips[i]; const L = this.a[i]; for (let j = 0; j < L.length; j += 2) { const k = 1 - j / this.n; fx.line(p, L[j], w * (1.4 - k * 0.6), w * (1.5 - k * 0.6), c[0] * k, c[1] * k, c[2] * k, 0); p = L[j]; } } } }

export function createJet(G, { fx, hud, input, fin, snd }) {
  const pl = G.pl, cam = G.cam, bodies = {}, tr = new Trail(24), tp = [new V(), new V()]; let body = null;
  const D = 0.5; // 变形时长
  const J = {
    on: false, k: 0, sp: 95, roll: 0, spin: 0, spinT: 0, spinCd: 0, dir: new V(0, 0, 1), ref: null, gunT: 0, side: 1, dive: null, diveT: 0, hitCd: 0, flights: 0, far: 0,
    get body() { return body; },
    /** 换机体或换涂装时调用 */
    use(id, model, paint, physical) { const kind = "j" + id; if (body) body.g.visible = false; body = bodies[id]; if (!body || (model && !body.rig)) { if (body) body.g.parent.remove(body.g); body = bodies[id] = new JetBody(G.scene, model, paint, { physical, kind }); } else if (paint) body.setPaint(paint); },
    toggle() { J.on ? J.leave() : J.enter(); },
    enter() {
      if (J.on || pl.dead || !body || pl.ult > 0) return; const mv = G.animMove(); if (mv === "tide" || mv === "iai") return; J.on = true; pl.jet = true; J.flights++; pl.guard = pl.chg = 0; pl.boost = false; G.animStop(); J.dir.set(Math.sin(cam.yaw), Math.max(0.42, Math.sin(cam.pitch)), Math.cos(cam.yaw)).normalize(); J.sp = Math.max(70, Math.hypot(pl.v.x, pl.v.z)); J.roll = 0; J.dive = null; pl.grounded = false; pl.inv = Math.max(pl.inv, 0.6); cam.pitch = Math.max(cam.pitch, 0.3); tr.clear();
      G.sfx(snd("servo", "dash"), null, 1); G.sfx("launch", null, 0.55); G.shake(0.6); cam.kick = 1.2; a1.copy(pl.p).setY(pl.p.y + 9); fx.ball(a1, 3, 24, 0.35, G.pc(1.1), 0.8, 0.06); fx.spark(a1, 22, 60, G.pc(3)); if (pl.p.y < 12) fx.splash(pl.p, 2.2);
    },
    /** 变回机甲；keep = 保留多少速度 */
    leave(keep = 0.6) { if (!J.on) return; J.on = false; pl.jet = false; J.dive = null; pl.grounded = false; pl.v.copy(J.dir).multiplyScalar(Math.min(80, J.sp) * keep); pl.body = Math.atan2(J.dir.x, J.dir.z); pl.inv = Math.max(pl.inv, 0.5); cam.pitch = clamp(cam.pitch, -0.6, 0.5); G.sfx(snd("servo", "dash"), null, 1); a1.copy(pl.p).setY(pl.p.y + 9); fx.ball(a1, 3, 20, 0.3, G.pc(1.1), 0.8, 0.06); fx.spark(a1, 16, 50, G.pc(3)); pl.far = Math.hypot(pl.p.x, pl.p.z) > G.R; },
    off() { J.on = false; pl.jet = false; J.k = 0; J.dive = null; pl.far = false; if (body) body.g.visible = false; const r = J.ref; if (r) { r.group.visible = true; r.group.scale.setScalar(1); r.group.rotation.set(0, pl.body, 0); } tr.clear(); },
    /** 外形过渡：k 0 = 机甲 1 = 飞机。机甲前倾收拢，同时飞机从折叠状态展开 */
    pose(dt) {
      J.k = clamp(J.k + (J.on ? dt : -dt * 1.4) / D, 0, 1); const r = J.ref, k = J.k; if (!body || !r) return; if (k <= 0) { if (body.g.visible) { body.g.visible = false; r.group.scale.setScalar(1); r.group.visible = true; } return; }
      const c = a1.set(pl.p.x, pl.p.y + 9, pl.p.z), u = sm(k / 0.55), s = lerp(1, 0.6, u); r.group.visible = k < 0.55; if (r.group.visible) { Q2.setFromAxisAngle(UP, pl.body).multiply(Q1.setFromAxisAngle(X1, u * 1.45)); r.group.quaternion.copy(Q2); r.group.scale.setScalar(s); a2.set(0, 9 * s, 0).applyQuaternion(Q2); r.group.position.copy(c).sub(a2); r.group.updateMatrixWorld(true); }
      body.g.visible = k > 0.3; const e = clamp((k - 0.3) / 0.7, 0, 1), o = 1 + Math.sin(e * PI) * 0.12; body.fold(sm(e)); body.g.scale.setScalar(lerp(0.45, 1, sm(e * 1.4)) * o); body.g.position.copy(c); face(body.g.quaternion, J.dir, J.roll + J.spin); body.g.updateMatrixWorld(true);
      if (k < 1 && R() < 0.8) fx.spark(c, 2, 40, G.pc(3));
    },
    /** 飞行一帧；返回 true 表示已接管移动 */
    step(dt, ctl) {
      if (!J.on) { J.pose(dt); return false; } const I = input, U = G.U, w = G.world, mx = ctl ? I.mx : 0, my = ctl ? I.my : 0, T = G.target; J.spinCd -= dt; J.hitCd -= dt; pl.guard = 0; pl.boost = ctl && I.held("boost"); const brake = ctl && I.held("guard");
      cam.yaw = wrap(cam.yaw - mx * 1.55 * dt * (brake ? 1.4 : 1)); cam.pitch = clamp(cam.pitch + my * 1.05 * dt, -1.15, 1.15);
      // 俯冲斩：锁住目标冲过去，到跟前变回机甲出刀
      if (J.dive) { const f = J.dive; J.diveT += dt; a1.copy(f.w[0]).sub(a2.set(pl.p.x, pl.p.y + 9, pl.p.z)); const d = a1.length(); if (!f.on || f.dead || J.diveT > 2.6) J.dive = null; else { a1.normalize(); J.dir.lerp(a1, ex(dt, 9)).normalize(); J.sp += (250 - J.sp) * ex(dt, 4); cam.yaw += wrap(Math.atan2(J.dir.x, J.dir.z) - cam.yaw) * ex(dt, 7); cam.pitch += (Math.asin(J.dir.y) - cam.pitch) * ex(dt, 7); pl.inv = Math.max(pl.inv, 0.15); if (d < f.r + 26) { J.leave(0.9); pl.queue = 0.4; pl.combo = 2; pl.comboT = 1; pl.buff = 1.6; J.pose(dt); return false; } } }
      const aw = pl.awake > 0; a1.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)); // 想去的方向
      const lim = Math.hypot(pl.p.x, pl.p.z); if (lim > FAR) { const b = Math.atan2(-pl.p.x, -pl.p.z); cam.yaw += wrap(b - cam.yaw) * ex(dt, 1.6); if (!J.farT) { J.farT = 1; hud.toast("前面是风暴墙，自动返航"); } } else if (lim < FAR - 120) J.farT = 0; J.far = Math.max(J.far, lim);
      if (pl.p.y > CEIL && a1.y > 0) { a1.y *= clamp(1 - (pl.p.y - CEIL) / 60, -0.2, 1); a1.normalize(); }
      if (!J.dive) { const an = J.dir.angleTo(a1); if (an > 1e-3) { a2.crossVectors(J.dir, a1); if (a2.lengthSq() < 1e-8) a2.copy(UP); a2.normalize(); J.dir.applyAxisAngle(a2, Math.min(an, an * ex(dt, brake ? 6 : 4.2), (brake ? 3.4 : pl.boost ? 1.9 : 2.6) * dt)); } const vt = (brake ? 52 : pl.boost ? 178 : 100) * U.jetK * lerp(1, U.speed, 0.6) * (aw ? 1.12 : 1); J.sp += (vt - J.sp) * ex(dt, vt > J.sp ? 1.9 : 2.4); J.sp -= J.dir.y * 14 * dt; }
      const ye = wrap(Math.atan2(a1.x, a1.z) - Math.atan2(J.dir.x, J.dir.z)); J.roll += (clamp(-ye * 3.2 - mx * 0.35, -1.3, 1.3) - J.roll) * ex(dt, 5);
      // 滚转：短暂无敌，甩掉导弹
      if (ctl && I.pressed("jump") && J.spinCd <= 0) { J.spinT = 0.55; J.spinCd = 0.95; J.spinS = mx > 0.1 ? -1 : mx < -0.1 ? 1 : R() < 0.5 ? 1 : -1; pl.inv = Math.max(pl.inv, 0.5); pl.dash = 0.26; G.sfx("dash", null, 0.9); G.shed && G.shed(110); } let lat = 0; if (J.spinT > 0) { J.spinT -= dt; const u = 1 - J.spinT / 0.55; J.spin = J.spinS * sm(u) * 2 * PI; lat = Math.sin(u * PI) * 74; if (J.spinT <= 0) J.spin = 0; }
      a2.crossVectors(UP, J.dir).normalize(); pl.v.copy(J.dir).multiplyScalar(J.sp).addScaledVector(a2, lat * (J.spinS || 1) * -1);
      // 前面有楼：没在主动转向时自动拉起
      a3.set(pl.p.x, pl.p.y + 9, pl.p.z); if (ctl && w.ray(a3, J.dir, J.sp * 0.6) < J.sp * 0.6) { cam.pitch = Math.min(1, cam.pitch + dt * 1.7); J.dir.y += dt * 1.1; J.dir.normalize(); }
      pl.p.addScaledVector(pl.v, dt); if (w.push(pl.p, 5, pl.p.y + 5, 4)) { if (J.hitCd <= 0) { J.hitCd = 0.7; pl.inv = 0; G.hurt(22, a1.copy(pl.p).addScaledVector(J.dir, 8), 0); fx.spark(a3, 26, 60, [5, 3, 1]); G.sfx("clamp", null, 0.9); G.shake(0.8); } J.dir.y = Math.max(J.dir.y, 0.55); J.dir.normalize(); cam.pitch = Math.max(cam.pitch, 0.4); J.sp *= 1 - dt * 3; }
      const fl = w.floor(pl.p.x, pl.p.z, pl.p.y + 4, 3), lo = fl + (fl < 0.5 ? -3 : 1); if (pl.p.y < lo) { pl.p.y = lo; J.dir.y = Math.max(J.dir.y, 0.02); J.dir.normalize(); cam.pitch = Math.max(cam.pitch, -0.02); } pl.grounded = false;
      if (pl.p.y < 9 && fl < 0.5) { if (R() < dt * 70) { a3.copy(pl.p).setY(0.3).addScaledVector(J.dir, -6); fx.spray(a3, -pl.v.x * 0.35, -pl.v.z * 0.35, 1.6); } fx.ripples && fx.ripples.drop(pl.p.x, pl.p.z, 4, -0.4); }
      pl.body = Math.atan2(J.dir.x, J.dir.z); const c = a4.set(pl.p.x, pl.p.y + 9, pl.p.z); pl.look.copy(J.dir);
      // 机头机炮
      J.gunT -= dt; if (ctl && (I.held("fire") || I.held("atk")) && J.k > 0.85) { if (J.gunT <= 0) { const b = U.base.gun, dps = ((b.dmg * (b.splash ? 1.3 : 1)) / b.cd) * U.gunK * U.jetK * 0.95; J.gunT = 0.085 / U.asK * (aw ? 0.75 : 1); J.side *= -1; a2.crossVectors(UP, J.dir).normalize(); { const m = body.muz; body.g.localToWorld(a3.set(m[0] ? Math.abs(m[0]) * J.side : J.side * 0.5, m[1], m[2])); } a1.copy(J.dir); if (T && T.on) { a2.copy(T.w[0]).addScaledVector(T.v, T.w[0].distanceTo(a3) / 620).sub(a3).normalize(); if (a2.dot(J.dir) > (I.touch ? 0.9 : 0.95)) a1.copy(a2); } a1.x += rr(-1, 1) * 0.004; a1.y += rr(-1, 1) * 0.004; a1.normalize(); G.shot(a3, a1, { sp: 620, w: 0.95, len: 13, home: 10, recoil: 0.2 }, dps * 0.085); fx.flash(a3, G.pc(1.2), 14, 0.06, 0.4); fx.emit(a3.x, a3.y, a3.z, pl.v.x, pl.v.y, pl.v.z, 0.07, 2.6, 1, 6, ...G.pc(3)); if (J.side > 0) G.sfx(snd("smg", "shot"), null, 0.42); cam.shake = Math.max(cam.shake, 0.07); } }
      if (ctl && I.pressed("melee") && !J.dive) { const f = T && T.on && T.w[0].distanceTo(c) < 260 ? T : null; if (f) { J.dive = f; J.diveT = 0; G.sfx("launch", null, 0.8); hud.toast("俯冲斩", 0.8); } else J.leave(); }
      if (ctl && (I.pressed("tide") && pl.tide >= 100 || (I.pressed("skill") && G.U.skill.id !== "missiles" && G.has("skill")))) { J.leave(); J.pose(dt); return false; }
      if (J.pose(dt), body) { const b = pl.boost ? 1 : 0; body.flame(fx, 0.7 + b * 0.9 + (J.dive ? 0.8 : 0), G.pc(1)); body.tips(tp); if (J.k > 0.9) { tr.push(dt, tp); tr.draw(fx, tp, [0.42, 0.5, 0.6], 0.36); } if (body.rig) { body.rig.shared.uFlash.value = J.ref.shared.uFlash.value; } }
      return true;
    },
    camera(dt, C, assist) {
      const port = C.aspect < 1, T = G.target, c = a4.set(pl.p.x, pl.p.y + 9, pl.p.z); cam.yaw = wrap(cam.yaw - input.lx * 0.9); cam.pitch = clamp(cam.pitch - input.ly * 0.9, -1.15, 1.15); input.lx = input.ly = 0;
      const st = Math.abs(input.mx) + Math.abs(input.my) > 0.2; if (assist && T && T.on && input.idle > 0.3) { a1.copy(T.w[0]).addScaledVector(T.v, 0.25).sub(c); const d = a1.length(); a1.normalize(); const ya = wrap(Math.atan2(a1.x, a1.z) - cam.yaw), pa = Math.asin(a1.y) - cam.pitch; if (Math.abs(ya) < 0.9 && d > 45) { const k = ex(dt, st ? 0.5 : 2.2); cam.yaw += ya * k; cam.pitch += pa * k; } }
      const b = clamp((J.sp - 90) / 90, 0, 1); a1.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)); cam.kick *= Math.exp(-dt * 5); const z = G.zoom || 0, dist = (port ? 44 : 36) + b * 9 + cam.kick * 4 - z * 10; cam.dist += (dist - cam.dist) * ex(dt, 3.4); const f0 = lerp((port ? 70 : 58) + b * 22 + Math.max(0, cam.kick) * 6, port ? 46 : 34, z); cam.fov += (f0 - cam.fov) * ex(dt, 6);
      cam.fp_ = (cam.fp_ || 0) + ((cam.fp ? 1 : 0) - (cam.fp_ || 0)) * ex(dt, 9); a2.copy(a1).lerp(J.dir, 0.35).normalize(); a3.copy(c).addScaledVector(a2, -cam.dist); a3.y += 7 + z * 3; cam.jp = cam.jp || a3.clone(); C.position.copy(a3); if (cam.fp_ > 0.02) { a2.copy(c).addScaledVector(J.dir, 9); a2.y += 2; C.position.lerp(a2, sm(cam.fp_)); } C.position.y = Math.max(C.position.y, WATER_Y + 1.8);
      cam.roll += (J.roll * (cam.fp ? 0.9 : 0.32) - cam.roll) * ex(dt, 4); a2.copy(C.position).add(a1); C.up.set(0, 1, 0); C.lookAt(a2); C.rotateZ(cam.roll); C.fov = cam.fov; cam.tp = null; cam.d2 = undefined; if (pl.boost) cam.shake = Math.max(cam.shake, 0.09); G.applyShake(dt, C); C.updateProjectionMatrix();
    },
  };
  return J;
}
