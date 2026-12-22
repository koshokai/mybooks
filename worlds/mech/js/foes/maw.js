/*
 * 归墟 MAW —— 最终首领：长穿了报废环形挖泥平台的外星母体。原地不动，四条吊臂 + 中央主塔上的“蚀眼”。
 * 一阶段（100–65%）眼睑闭合：砸击 / 横扫 / 炮击 / 抛射海胆雷，每三招之后睁眼放「凝视」光束（此时与之后 3 秒眼球可打）
 * 二阶段（65–30%）环冠起转：旋臂弹幕「环火」、双掌「交叉光束」，旧招加速
 * 三阶段（<30%）信标点火：桅杆 14 秒充能，期间打掉 12% 血量即可打断并击晕 5 秒；否则全图脉冲 220（躲在掩体后可免）
 * 打掉任意一条臂的发射口（各 1200）：那条臂瘫掉，眼睑被迫张开 6 秒。
 * opt.dormant：沉睡展示（无 AI、无判定）；wake() 唤醒；intro(t)/collapse(t) 给过场用；pin(on) 被灯塔光柱钉住。
 */
import * as THREE from "three";
import { Foe, register, SPECS } from "../foes.js";

const V = THREE.Vector3, PI = Math.PI, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
const UP = new V(0, 1, 0), t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
const HOT = [4.6, 0.9, 0.25], EMB = [3.4, 1.3, 0.35], YAWMAX = 1.45, ARM_HP = 1200;
const DORM = { F: [0, 0.16, 0.2, 0.42, -0.2], B: [0, 0.16, 0.22, 0.8, 0] }, RAISE = { F: [0, -0.3, -0.75, -0.95, 1], B: [0, -0.25, -0.6, -0.3, 0] };

class Maw extends Foe {
  constructor(G, type, model, o) { super(G, type, model, o); this.build(); }
  /** 只做一次：分骨骼发光、四条臂的运动学参数 */
  build() {
    const rig = this.rig, B = rig.bones, rest = rig.rest, bones = rig.mesh.skeleton.bones, ix = (n) => bones.indexOf(B[n]);
    this.spheres = this.o.spheres.map((s) => ({ ...s })); rig.mesh.castShadow = false; rig.mesh.frustumCulled = true; rig.mesh.boundingSphere = new THREE.Sphere(new V(0, 32, 0), 86);
    const gl = (this.gl = new Float32Array(64).fill(1)), mg = rig.mats.G;
    mg.onBeforeCompile = (sh) => {
      sh.uniforms.uBG = { value: gl };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uBG[64]; varying float vBG;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBG = uBG[int(skinIndex.x + 0.5)];");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vBG;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = diffuseColor.rgb * vBG + vec3(0.5, 0.36, 0.2) * max(vBG - 2.2, 0.0);");
    };
    mg.customProgramCacheKey = () => "maw-glow"; rig.setGlow(1); if (rig.mats.V) { rig.mats.V.color.setHex(0x0d0a12); rig.mats.V.roughness = 0.1; }
    this.gi = { base: ["base", "rootA.L", "rootA.R", "rootB.L", "rootB.R"].map(ix), spire: [ix("spire")], mast: [ix("mast")], ring: [ix("ring")], core: [ix("core")], iris: [ix("iris")], lids: ["lidU", "lidS.L", "lidS.R", "lidD"].map(ix) };
    this.lidB = ["lidU", "lidS.L", "lidS.R", "lidD"].map((n) => B[n]); this.lid = [0, 0, 0, 0]; this.lidV = [0, 0, 0, 0]; this.pm = new V(); this.eyeW = new V(); this.eyeD = new V(0, 0, 1); this.hit = new V(); this.ctr = new V();
    this.arms = [["F", "L"], ["F", "R"], ["B", "L"], ["B", "R"]].map(([f, s], i) => {
      const n = (k) => `arm${f}${k}.${s}`, j1 = rest[n(1)], j2 = rest[n(2)], j3 = rest[n(3)], front = f === "F", tipN = (front ? "palmF." : "muzB.") + s, tip = rest[tipN], aim = rest[(front ? "aimF." : "aimB.") + s];
      const rho = new V(j1.x, 0, j1.z).normalize(), ax = new V().crossVectors(rho, UP).normalize(), ang = (a, b) => Math.atan2(b.y - a.y, (b.x - a.x) * rho.x + (b.z - a.z) * rho.z), d3 = aim.clone().sub(tip).normalize();
      const fg = front ? ["fgA", "fgB", "fgC"].map((m) => { const b = B[`${m}.${s}`], p = rest[b.name], e = p.clone().sub(j3); e.addScaledVector(d3, -e.dot(d3)).normalize(); return { b, ax: new V().crossVectors(d3, e).normalize() }; }) : [];
      const sph = this.spheres[2 + i]; sph.b = tipN; sph.o = front ? [0, 0, 0] : d3.clone().multiplyScalar(-5).toArray();
      return { i, front, sx: s === "L" ? 1 : -1, key: f, b: [B[n(1)], B[n(2)], B[n(3)]], hang: B[`hang${f}.${s}`], tipB: B[tipN], aimB: B[(front ? "aimF." : "aimB.") + s], j1, rho, ax, az: Math.atan2(rho.x, rho.z), al: [ang(j1, j2), ang(j2, j3), ang(tip, aim)], L1: j1.distanceTo(j2), L2: j2.distanceTo(j3), fg, sph,
        gv: [ix(n(1)), ix(n(2)), ix(`hang${f}.${s}`)], ge: [ix(n(3)), ...fg.map((q) => bones.indexOf(q.b))], cur: [0, 0, 0, 0, 0], vel: [0, 0, 0, 0, 0], tgt: [0, 0, 0, 0, 0], w: 2, z: 0.8, g: 0, gT: 0, hs: [0, 0, 0, 0], tip: new V(), dir: new V(0, -1, 0), hp: ARM_HP, alive: true, wet: 0 };
    });
  }
  init() {
    const o = this.opt || {}, hard = this.G.hard || 1; this.pb = 0; this.pd = 100; this.phase = 1; this.dormant = !!o.dormant; this.head = 0; this.headV = 0; this.eye = [0, 0]; this.sac = [0, 0]; this.sacT = 0; this.open = 0; this.weak = 0; this.expose = 0; this.ringA = 0; this.ringW = 0.05; this.irisA = 0; this.seq = 0; this.last = ""; this.rf = 0; this.rfCd = 6; this.rfA = 0; this.rfT = 0; this.rfDir = 1;
    this.bc = -1; this.bcD = 0; this.bcRest = 0; this.bcPulse = 0; this.bcBeep = 0; this.pinned = false; this.ink = 0; this.ck = 0; this.coreG = 0.2; this.mastG = 0.1; this.ringG = 0.3; this.rock = [0, 0, 0, 0, 0, 0]; this.tw = [0, 0, 0, 0]; this.A = null; this.told = 0; this.posed = false; this.laser = 0; this.swCd = 0; this.sfxQ = 0; this.fall = 0;
    for (let i = 0; i < 4; i++) { this.lid[i] = this.lidV[i] = 0; }
    this.arms.forEach((a) => { a.hp = ARM_HP * hard * (o.hpK || 1); a.alive = true; a.sph.off = this.dormant; a.g = 0; a.wet = 0; this.pose(a, this.dormant ? DORM[a.key] : null); for (let k = 0; k < 5; k++) { a.cur[k] = a.tgt[k]; a.vel[k] = 0; } a.hs.fill(0); });
    this.spheres.forEach((s) => { if (!s.anchor && s.arm === undefined) s.off = this.dormant; }); this.passive = this.dormant;
    const B = this.rig.bones; for (const n of ["base", "spire", "mast", "ring", "core", "iris"]) { B[n].rotation.set(0, 0, 0); B[n].position.copy(B[n].userData.rest); B[n].scale.setScalar(1); }
    this.set(this.dormant ? "dormant" : "idle"); this.cd = 2.6; this.applyArms(0); this.applyHead(0, 0); this.glow(0.1, 0.12, 0.15, 0.05, 0.1, 0.3); this.upd(); this.after();
  }
  /** 沉睡展示 → 开战 */
  wake() { if (!this.on) return; this.dormant = false; this.passive = false; this.arms.forEach((a) => (a.sph.off = !a.alive)); this.spheres.forEach((s) => { if (!s.anchor && s.arm === undefined) s.off = false; }); this.set("idle"); this.cd = 2.2; this.seq = 0; }
  /** 觉醒过场：t 从 0 到 1（外部每帧调用） */
  intro(t) { if (this.st !== "intro") { this.dormant = false; this.set("intro"); this.sfxQ = 0; } this.ink = clamp(t, 0, 1); }
  /** 终幕坍塌：t 从 0 到 1 */
  collapse(t) { if (this.st !== "collapse") { this.dormant = false; this.dead = true; this.set("collapse"); this.sfxQ = 0; this.bc = -1; this.rf = 0; this.laser = 0; this.spheres.forEach((s) => (s.off = true)); } this.ck = clamp(t, 0, 1); }
  /** 灯塔光柱钉住：挣扎、停止攻击、眼球完全暴露 */
  pin(on) { if (!this.on || this.dead || this.dormant) return; this.pinned = !!on; if (on) { this.set("pinned"); this.bc = -1; this.rf = 0; this.laser = 0; this.G.sfx("screech", this.p, 1); } else if (this.st === "pinned") { this.set("idle"); this.cd = 1.6; this.bcRest = 3; } }
  F() { return Math.min(1.3, (this.phase === 1 ? 1 : this.phase === 2 ? 1.18 : 1.25) * (this.G.hard > 1 ? 1.15 : 1)); }
  done(cd) { this.set("idle"); this.cd = cd; this.seq++; this.A = null; this.laser = 0; }
  toW(x, y, z, out) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(this.p.x + x * c + z * s, this.p.y + y, this.p.z - x * s + z * c); }

  // ———— 吊臂 ————
  /** 目标姿势：o = 相对静止姿势的偏移 [偏航, 一节, 二节, 三节, 张爪]；o 为空 = 清醒待机（呼吸、盯人） */
  pose(a, o, w = 2.2, z = 0.82) {
    const T = a.tgt, al = a.al;
    if (o) { T[0] = o[0]; T[1] = al[0] + o[1]; T[2] = al[1] + o[2]; T[3] = al[2] + o[3]; T[4] = o[4]; }
    else { const s = this.t * 0.5 + a.i * 1.7; T[0] = clamp(wrap(this.pb - a.az), -1.1, 1.1) * (a.front ? 0.42 : 0.22) + Math.sin(s * 0.7) * 0.05; T[1] = al[0] - 0.08 + Math.sin(s) * 0.035; T[2] = al[1] - 0.12 + Math.sin(s * 1.3 + 1) * 0.05; T[3] = al[2] + (a.front ? 0.5 : 0.12) + Math.sin(s * 0.9 + 2) * 0.07; T[4] = a.front ? 0.3 + Math.sin(s * 1.7) * 0.12 : 0; }
    a.w = w; a.z = z;
  }
  abs(a, yaw, b1, b2, b3, grip, w, z = 0.8) { const T = a.tgt; T[0] = yaw; T[1] = b1; T[2] = b2; T[3] = b3; T[4] = grip; a.w = w; a.z = z; }
  /** 瘫掉的臂：向外垮进水里，慢慢晃 */
  limp(a) { this.abs(a, a.cur[0] * 0.98 + Math.sin(this.t * 0.4 + a.i) * 0.002, 0.6 + Math.sin(this.t * 0.7 + a.i) * 0.03, -0.92, -1.75 + Math.sin(this.t * 0.9 + a.i * 2) * 0.06, 0.6, 2.3, 0.32); a.gT = 0; }
  /** 两节反解：腕关节放到（距基座水平 r，高出基座 y） */
  ik(a, r, y) { const L1 = a.L1, L2 = a.L2, d0 = Math.hypot(r, y) || 1, D = clamp(d0, Math.abs(L1 - L2) + 2, L1 + L2 - 0.6), k = D / d0, b1 = Math.atan2(y, r) + Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)); this.kb1 = b1; this.kb2 = Math.atan2(y * k - L1 * Math.sin(b1), r * k - L1 * Math.cos(b1)); }
  /** 模型坐标里的一点相对臂基座：偏航（已限幅）与水平距离 */
  aimAt(a, mx, mz) { const dx = mx - a.j1.x, dz = mz - a.j1.z; this.ay0 = wrap(Math.atan2(dx, dz) - a.az); this.ay = clamp(this.ay0, -YAWMAX, YAWMAX); this.ad = Math.hypot(dx, dz); }
  /** 臂基座出发、偏航 yaw、水平距离 d 的地面点（世界坐标） */
  ground(a, yaw, d, out) { const b = a.az + yaw; return this.toW(a.j1.x + Math.sin(b) * d, 1, a.j1.z + Math.cos(b) * d, out); }
  applyArms(dt) {
    for (const a of this.arms) {
      const c = a.cur, v = a.vel, T = a.tgt, n = dt > 0 ? Math.max(1, Math.ceil(dt * a.w / 0.35)) : 0, h = dt / (n || 1);
      for (let s = 0; s < n; s++) for (let k = 0; k < 5; k++) { v[k] += (a.w * a.w * (T[k] - c[k]) - 2 * a.z * a.w * v[k]) * h; c[k] += v[k] * h; }
      const th1 = c[1] - a.al[0], th2 = c[2] - a.al[1], th3 = c[3] - a.al[2];
      q1.setFromAxisAngle(UP, c[0]); q2.setFromAxisAngle(a.ax, th1); a.b[0].quaternion.copy(q1).multiply(q2); a.b[1].quaternion.setFromAxisAngle(a.ax, th2 - th1); a.b[2].quaternion.setFromAxisAngle(a.ax, th3 - th2);
      for (const f of a.fg) f.b.quaternion.setFromAxisAngle(f.ax, c[4] * 0.5);
      // 吊索：保持铅垂 + 滞后摆动
      const H = a.hs; if (dt > 0) { H[1] += (-H[0] * 7 - H[1] * 0.9 - (v[1] + v[2]) * 5) * dt; H[0] = clamp(H[0] + H[1] * dt, -1.1, 1.1); H[3] += (-H[2] * 7 - H[3] * 0.9 - v[0] * 6) * dt; H[2] = clamp(H[2] + H[3] * dt, -1.1, 1.1); }
      q3.copy(a.b[0].quaternion).multiply(a.b[1].quaternion).invert(); q2.setFromAxisAngle(a.ax, H[0]); q1.setFromAxisAngle(a.rho, H[2]); a.hang.quaternion.copy(q3).multiply(q1).multiply(q2);
      a.g += (a.gT - a.g) * (dt > 0 ? 1 - Math.exp(-dt * 6) : 1);
    }
  }
  /** 主塔转向 / 眼球 / 眼睑 / 环冠 */
  applyHead(dt, open, rip = 0) {
    const B = this.rig.bones, t = this.t; B.spire.rotation.set(Math.sin(t * 0.6) * 0.008 + this.rock[4], this.head, Math.sin(t * 0.47 + 1) * 0.006);
    B.core.rotation.set(-this.eye[1], this.eye[0], 0, "YXZ"); this.irisA += dt * (0.25 + this.coreG * 0.3); B.iris.rotation.z = this.irisA; B.iris.scale.setScalar(1 + Math.sin(t * 2.3) * 0.025 + Math.max(0, this.coreG - 2) * 0.03);
    for (let i = 0; i < 4; i++) { const w = 10 - i * 1.3, tg = open * (1 + rip * (i === 3 ? 0.5 : 0.25)); if (dt > 0) { this.lidV[i] += (w * w * (tg - this.lid[i]) - 2 * 0.5 * w * this.lidV[i]) * dt; this.lid[i] += this.lidV[i] * dt; } else this.lid[i] = tg; }
    const L = this.lid, lb = this.lidB, j = rip ? Math.sin(t * 31) * 0.04 * rip : 0; lb[0].rotation.x = -L[0] * 1.02 + j; lb[3].rotation.x = L[3] * 0.98 - j; lb[1].rotation.y = L[1] * 1.0 + j; lb[2].rotation.y = -L[2] * 1.0 + j;
    lb[0].position.y = lb[0].userData.rest.y + L[0] * 0.5; lb[3].position.y = lb[3].userData.rest.y - L[3] * (0.5 + rip * 1.6); lb[1].position.x = lb[1].userData.rest.x + L[1] * 0.5; lb[2].position.x = lb[2].userData.rest.x - L[2] * 0.5;
    this.ringA += this.ringW * dt; B.ring.rotation.set(Math.sin(t * 0.9) * 0.02, this.ringA, Math.cos(t * 0.7) * 0.02); B.ring.position.y = B.ring.userData.rest.y + Math.sin(t * 1.2) * 0.25 - this.fall * 16;
  }
  glow(base, spire, lids, mast, ring, core) { const g = this.gl, I = this.gi, f = 0.92 + 0.08 * Math.sin(this.t * 17); for (const i of I.base) g[i] = base; g[I.spire[0]] = spire; g[I.mast[0]] = mast; g[I.ring[0]] = ring; g[I.core[0]] = core; g[I.iris[0]] = core * f; for (const i of I.lids) g[i] = lids; for (const a of this.arms) { const v = a.alive ? 0.35 + a.g * 0.55 : 0.03, e = a.alive ? 0.45 + a.g : R() < 0.04 ? 0.6 : 0.02; for (const i of a.gv) g[i] = v * (0.8 + spire * 0.4); for (const i of a.ge) g[i] = e; } }
  /** upd() 之后：臂端位置、近战锚点（game.js 的突进对准 w[1]）、自动瞄准只看前四个球 → 把离玩家最近的两条活臂排进 2、3 */
  after() {
    for (const a of this.arms) { a.tip.setFromMatrixPosition(a.tipB.matrixWorld); a.dir.setFromMatrixPosition(a.aimB.matrixWorld).sub(a.tip).normalize(); }
    this.eyeW.setFromMatrixPosition(this.rig.bones.core.matrixWorld); this.eyeD.set(0, 0, 1).transformDirection(this.rig.bones.core.matrixWorld);
    const P = this.G.pl.p, S = this.spheres; let best = null, bd = 1e9; for (const a of this.arms) { a.pd = a.alive ? Math.hypot(a.tip.x - P.x, a.tip.z - P.z) : 1e9; if (a.pd < bd) { bd = a.pd; best = a; } }
    const order = this.arms.slice().sort((x, y) => x.pd - y.pd); for (let k = 0; k < 4; k++) S[2 + k] = order[k].sph; for (let k = 0; k < 4; k++) { const s = S[2 + k]; s.b ? this.rig.bones[s.b].localToWorld(this.w[2 + k].set(...s.o)) : 0; }
    const tgt = this.weak > 0.4 || !best ? this.w[0] : best.tip, push = tgt === this.w[0] ? 6 : 10; t1.set(tgt.x - P.x, 0, tgt.z - P.z); const l = t1.length() || 1; this.w[1].copy(tgt).addScaledVector(t1, push / l);
  }

  damage(d, p, dir, melee) {
    if (!this.on || this.dead || this.dormant || this.st === "intro" || this.st === "collapse") return 0;
    let k = 0; if (p) { let bd = 1e9; for (let i = 0; i < this.w.length; i++) { const s = this.spheres[i]; if (s.off) continue; const q = this.w[i].distanceTo(p) - s.r; if (q < bd) { bd = q; k = i; } } }
    const s = this.spheres[k]; if (s.core && this.weak <= 0.4) d *= this.arms.some((a) => a.alive) ? 0.25 : 0.6; // 眼睑闭着：先打手臂；手臂全断后护不住了
    d = Math.max(1, d); this.hp -= d; this.fl = melee ? 0.9 : 0.35; if (this.bc >= 0) this.bcD += d;
    if (s.arm !== undefined) { const a = this.arms[s.arm]; a.hp -= d; a.vel[3] += (R() - 0.5) * 0.6; if (a.hp <= 0 && a.alive) this.breakArm(a); }
    if (this.hp <= 0) { this.hp = 1; this.dead = true; this.set("dying"); this.bc = -1; this.rf = 0; this.laser = 0; this.G.onBossDown(this); return d; }
    const r = this.hp / this.max; if (this.phase === 1 && r < 0.65) this.toPhase(2); else if (this.phase === 2 && r < 0.3) this.toPhase(3);
    if (this.bc >= 0 && this.bcD > this.max * 0.12 && this.st !== "roar") this.interrupt();
    return d;
  }
  toPhase(n) { this.phase = n; this.set("roar"); this.rf = 0; this.laser = 0; this.A = null; this.bc = -1; this.G.onPhase && this.G.onPhase(this); }
  breakArm(a) {
    const G = this.G, c = a.tip.clone(); a.alive = false; a.sph.off = true; a.hp = 0; this.expose = 6; G.fx.boom(c, 3.2); G.fx.debris(c, 30, 46); G.fx.ball(c, 3, 30, 0.5, EMB, 0.9); G.sfx("boom2", c, 1.2); G.sfx("break", null, 0.8); G.shake(1.1, c); G.slow(0.3, 0.4); a.vel[1] -= 1.2; a.vel[2] -= 2.2; this.kick(a, 0.05);
    for (let i = 1; i < 4; i++) G.later(i * 0.22, () => { if (this.on) G.fx.boom(t1.copy(a.tip).add(t2.set(rr(-5, 5), rr(-3, 6), rr(-5, 5))).clone(), 1.5); });
    if (this.A === a || (this.st === "barrage" && !a.front) || (this.st === "cross" && a.front)) this.done(1.4);
    if (!(this.told & 1)) { this.told |= 1; G.say("xi", "一条臂的发射口炸了！它的眼睑撑不住了——趁现在打那只眼睛！"); }
  }
  /** 冲击让整座平台晃一下：朝臂的方向 */
  kick(a, k) { this.rock[1] += a.rho.z * k; this.rock[3] -= a.rho.x * k; this.rock[5] -= k * 1.2; }
  interrupt() { const G = this.G, m = t1.setFromMatrixPosition(this.rig.bones.mast.matrixWorld).clone(); m.y += 8; this.bc = -1; this.bcRest = 6.5; this.set("stun"); G.fx.boom(m, 3.4, [1.6, 0.9, 0.4]); G.fx.ball(m, 4, 60, 0.6, EMB, 0.9); G.fx.debris(m, 24, 40); G.sfx("boom2", m, 1.2); G.shake(1.2); G.onBreak && G.onBreak(this); G.warn("信标被打断 —— 全力输出！"); }

  // ———— 选招 ————
  choose() {
    const G = this.G, fr = this.arms.filter((a) => a.alive && a.front), bk = this.arms.filter((a) => a.alive && !a.front), o = [], P = this.pm;
    for (const a of fr) { this.aimAt(a, P.x, P.z); if (Math.abs(this.ay0) > 1.55) continue; if (this.ad < 82) o.push(["slam", a]); if (this.ad < 52 && this.ad > 22 && !(this.bc >= 0)) o.push(["sweep", a]); }
    if (this.bc >= 0) { // 信标充能期间：只砸（没有前臂就炮击），再加核心的脉冲环，最多两重威胁
      const c = o.length ? o[Math.floor(R() * o.length)] : bk.length ? ["barrage"] : null; if (!c) { this.cd = 1.5; return; } this.A = c[1] || null; this.last = c[0]; return this.set(c[0]);
    }
    if (this.phase < 3 && this.seq >= 3) { this.seq = 0; this.last = "gaze"; return this.set("gaze"); }
    if (bk.length) o.push(["barrage"]); if (this.swCd <= 0) o.push(["swarm"]);
    if (this.phase >= 2 && fr.length && Math.abs(this.pb) < 1.9 && this.pd > 44 && this.rf <= 0) o.push(["cross"], ["cross"]);
    if (!o.length) { this.seq = 3; this.cd = 1; return; }
    let c = o[Math.floor(R() * o.length)]; for (let i = 0; i < 4 && c[0] === this.last; i++) c = o[Math.floor(R() * o.length)];
    this.last = c[0]; this.A = c[1] || null; this.set(c[0]); if (c[0] === "swarm") this.swCd = 14;
    if (this.phase >= 2 && this.rf <= 0 && this.rfCd <= 0 && c[0] !== "cross" && c[0] !== "swarm") { this.rf = 7.6; this.rfCd = 15; this.rfT = 0; this.rfA = this.pb + 0.6; this.rfDir = R() < 0.5 ? 1 : -1; G.warn("环火 —— 从旋臂的缝隙里穿过去"); G.sfx("spin", this.p, 1); }
  }

  update(dt) {
    if (this.dormant) return this.sleep(dt);
    this.base(dt); const G = this.G, P = G.pl, B = this.rig.bones, F = this.F(), t = this.t, T = this.stT * F, st = this.st;
    { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), dx = P.p.x - this.p.x, dz = P.p.z - this.p.z; this.pm.set(dx * c - dz * s, P.p.y, dx * s + dz * c); this.pd = Math.hypot(dx, dz); this.pb = Math.atan2(this.pm.x, this.pm.z); }
    let headT = this.pb, headR = 0.34 * F, open = this.phase === 3 || this.expose > 0 ? 1 : 0, rip = 0, coreG = 0.9 + Math.sin(t * 2.1) * 0.15, ringT = [0.1, 0.55, 1.5][this.phase - 1], veins = 0.75 + Math.sin(t * 1.3) * 0.12, mastG = 0.25, ringG = 0.5, lidG = 1.3 + Math.sin(t * 1.6) * 0.35, eyeK = 12, look = null, act = true;
    for (const a of this.arms) { this.pose(a, null); a.gT = 0.25; }
    this.cd -= dt * F; this.swCd -= dt; this.rfCd -= dt; if (this.expose > 0) this.expose -= dt;
    switch (st) {
      case "idle": if (this.cd <= 0 && G.canAttack(true)) this.choose(); break;
      case "slam": { // 巨爪砸击：红圈 + 冲击环
        const a = this.A, W = 1.15;
        if (!this.did) { this.did = 1; this.aimAt(a, this.pm.x + P.v.x * 0.25 * Math.cos(this.yaw) - P.v.z * 0.25 * Math.sin(this.yaw), this.pm.z + P.v.x * 0.25 * Math.sin(this.yaw) + P.v.z * 0.25 * Math.cos(this.yaw)); this.sy = this.ay; this.sd = clamp(this.ad, 15, 49); this.ground(a, this.sy, this.sd, this.hit); G.fx.marker(this.hit, 18, W / F + 0.14); G.sfx("servo", this.hit, 1); G.sfx("alarm", this.hit, 0.5); }
        if (T < W) { this.ik(a, this.sd * 0.7, 35); this.abs(a, this.sy, this.kb1, this.kb2, -1.1, 0.9, 3.6, 0.85); a.gT = 0.6 + 2.6 * T / W; }
        else if (T < W + 0.8) { this.ik(a, this.sd, 14.5); this.abs(a, this.sy, this.kb1, this.kb2, -PI / 2, 0.1, 17, 0.55); a.gT = 2.5;
          if (this.did === 1 && T > W + 0.14) { this.did = 2; const h = this.hit; G.fx.splash(h, 4.2); G.fx.boom(t1.set(h.x, 3, h.z), 1.7, [1.2, 0.5, 0.2]); G.fx.ball(t1, 3, 26, 0.35, EMB, 0.7); G.shake(1.4, h); G.sfx("slam", h, 1.3); G.area(h, 18, 150, 9); G.wave(h, 110, 36, 70); this.kick(a, 0.06); } }
        else { a.w = 1.7; a.gT = 0.4; if (T > W + 1.75) this.done(rr(1.4, 2.2)); }
        break; }
      case "sweep": { // 拖爪横扫：红色弧线，跳过去或退出弧带
        const a = this.A, W = 1.05, D = 1.15;
        if (!this.did) { this.did = 1; this.aimAt(a, this.pm.x, this.pm.z); const dir = R() < 0.5 ? 1 : -1; this.sd = clamp(this.ad, 28, 47); this.y0 = clamp(this.ay - dir * 0.95, -YAWMAX, YAWMAX); this.y1 = clamp(this.ay + dir * 0.95, -YAWMAX, YAWMAX); G.sfx("servo", a.tip, 1); G.sfx("spin", a.tip, 0.8); G.warn("巨爪横扫 —— 跳起来！"); }
        const u = sm((T - W) / D), yn = lerp(this.y0, this.y1, u);
        if (T < W + D) for (let k = 0; k < 10; k++) { const ya = lerp(yn, this.y1, k / 10), yb = lerp(yn, this.y1, (k + 1) / 10), fl = 0.6 + 0.4 * Math.sin(t * 22); for (const off of [-7, 7]) G.fx.line(this.ground(a, ya, this.sd + off, t1), this.ground(a, yb, this.sd + off, t2), 0.9, 0.9, 2.6 * fl, 0.22 * fl, 0.05, 0); if (k % 3 === 0) G.fx.line(this.ground(a, ya, this.sd - 7, t1), this.ground(a, ya, this.sd + 7, t2), 0.5, 0.5, 1.6 * fl, 0.14 * fl, 0.03, 0); }
        if (T < W) { this.ik(a, this.sd - 16, 13 + 9 * (1 - T / W)); this.abs(a, this.y0 - Math.sign(this.y1 - this.y0) * 0.12 * sm(T / W), this.kb1, this.kb2, -0.7, 1, 3.8, 0.85); a.gT = 0.6 + 2.2 * T / W; }
        else if (T < W + D) { this.ik(a, this.sd - 16, 7); this.abs(a, yn, this.kb1, this.kb2, -0.7, 1, 14, 0.8); a.gT = 2.4; if (this.did === 1) { this.did = 2; G.sfx("whoosh", a.tip, 1.2); }
          const c = t3.copy(a.tip).addScaledVector(a.dir, 15.4); c.y = 1; if (R() < 0.8) { G.fx.splash(c, 1.6); G.fx.spray(c, a.dir.x * 14, a.dir.z * 14, 1.4); } G.shake(0.22, c);
          if (this.did === 2 && Math.hypot(P.p.x - c.x, P.p.z - c.z) < 9.5 && P.p.y < 3.5) { if (G.hurt(140, c, 1.3)) this.did = 3; } }
        else { a.w = 1.8; a.gT = 0.4; if (T > W + D + 0.9) this.done(rr(1.3, 2)); }
        break; }
      case "barrage": { // 后臂臼炮：八发曲射，各自画红圈
        const bk = this.arms.filter((a) => a.alive && !a.front), W = 0.95, n = 8, iv = 0.24; if (!bk.length) { this.done(1); break; }
        if (!this.did) { this.did = 1; G.sfx("servo", this.p, 1); G.sfx("lock", null, 0.6); }
        for (const a of bk) { this.aimAt(a, this.pm.x, this.pm.z); this.abs(a, this.ay * 0.8, a.al[0] - 0.12, a.al[1] - 0.42, 1.0, 0, 4.2, 0.6); a.gT = T < W ? 0.5 + 2.4 * T / W : 2.2; }
        if (T > W + (this.did - 1) * iv && this.did <= n) { const k = this.did - 1, a = bk[k % bk.length], o = a.tip.clone(), Tf = 2.3, an = k * 2.4 + t, rad = k ? 13 + (k % 3) * 8 : 0, q = new V(P.p.x + P.v.x * Tf * 0.5 + Math.cos(an) * rad, 0.8, P.p.z + P.v.z * Tf * 0.5 + Math.sin(an) * rad);
          G.mortar(o, q, Tf, 9, 95); G.fx.hit(o, HOT, 2.2); G.fx.emit(o.x, o.y, o.z, a.dir.x * 12, a.dir.y * 12, a.dir.z * 12, 1.4, 3, 9, 7, 0.7, 0.62, 0.58, { drag: 1.5 }); G.sfx("mortar", o, 1); a.vel[3] -= 2.6; a.vel[2] += 0.9; this.did++; }
        if (this.did > n && T > W + n * iv + 0.9) this.done(rr(1.6, 2.4));
        break; }
      case "swarm": { // 环冠抛射海胆雷（没有这种敌人就放追踪弹）
        const W = 0.95, n = clamp(4 + (this.phase > 1 ? 1 : 0) + (G.hard > 1 ? 1 : 0), 4, 6); ringT = 3.2; ringG = 0.6 + 2.6 * Math.min(1, T / W);
        if (!this.did) { this.did = 1; G.sfx("alien", this.p, 1); G.sfx("servo", this.p, 0.8); G.warn("环冠在抛射 —— 打掉它们"); }
        if (T > W + (this.did - 1) * 0.2 && this.did <= n) { const k = this.did - 1, a = (k * 3 + 1) * PI / 4 + PI / 8, o = B.ring.localToWorld(new V(Math.sin(a) * 13.5, 0.4, Math.cos(a) * 13.5)), Tf = 2.3, an = (k / n) * 6.283 + t, q = t1.set(P.p.x + Math.cos(an) * 26, 0, P.p.z + Math.sin(an) * 26);
          const ur = SPECS.urchin && G.foes.filter((f) => f.on && !f.dead && f.type === "urchin").length < 8, v = new V((q.x - o.x) / Tf, ur ? (q.y - o.y) / Tf + 0.5 * 30 * Tf : rr(16, 26), (q.z - o.z) / Tf);
          if (ur) G.spawn("urchin", o.x, o.y, o.z, Math.atan2(v.x, v.z), { vel: v, to: q.clone() }); else G.missile(o.clone(), v.multiplyScalar(0.55).setY(rr(16, 26))); G.fx.hit(o, HOT, 1.8); G.sfx("launch", o, 0.7); this.did++; }
        if (this.did > n && T > W + n * 0.2 + 0.7) this.done(rr(1.8, 2.6));
        break; }
      case "gaze": { // 蚀之凝视：先慢慢咬住，再横扫。躲到掩体后，或者在光束扫到脚下时跳过去
        const W = 1.4, D1 = 0.9, D2 = 1.9; open = 1; headR = 0.62; eyeK = 9; lidG = 1.6;
        if (!this.did) { this.did = 1; this.ga = this.pb; this.gd = clamp(this.pd + 8, 46, 150); this.gs = R() < 0.5 ? 1 : -1; G.sfx("charge", null, 1); G.sfx("core", this.eyeW, 1); G.warn("蚀之凝视 —— 躲到掩体后，或者跳过光束"); if (!(this.told & 2)) { this.told |= 2; G.say("xi", "它睁眼了！光束过去之后那只眼睛还会露几秒，那是输出窗口。"); } }
        const gdT = clamp(this.pd + 8, 46, 150); this.gd += clamp(gdT - this.gd, -26 * dt, 26 * dt);
        if (T < W) { const off = sm((T - (W - 0.5)) / 0.5) * 0.42 * this.gs; this.ga += wrap(this.pb - off - this.ga) * (1 - Math.exp(-dt * 5)); coreG = 1.2 + 3.2 * T / W; }
        else if (T < W + D1) { this.ga += clamp(wrap(this.pb - this.ga), -0.17 * dt * F, 0.17 * dt * F); coreG = 4.6; if (this.did === 1) { this.did = 2; this.gs = Math.sign(wrap(this.pb - this.ga)) || this.gs; G.sfx("beam", null, 1); G.sfx("roar", this.eyeW, 0.6); } }
        else if (T < W + D1 + D2) { this.ga += this.gs * 0.74 * dt * F; coreG = 4.6; }
        else { this.laser = 0; this.expose = 3; this.done(rr(1.6, 2.2)); this.seq = 0; break; }
        look = t4.set(Math.sin(this.ga) * this.gd, 1, Math.cos(this.ga) * this.gd); headT = this.ga;
        { const o = this.eyeW, d = this.eyeD, L = d.y < -0.03 ? Math.min(320, (o.y - 1) / -d.y) : 320, e = t1.copy(o).addScaledVector(d, L), s0 = t2.copy(o).addScaledVector(d, 9.6);
          if (T < W) { const f = 0.5 + 0.5 * Math.sin(t * 40); G.fx.line(s0, e, 0.25, 0.5, 2.4 * f, 0.3 * f, 0.08, 0); if (R() < 0.5) G.fx.emit(s0.x + rr(-6, 6), s0.y + rr(-6, 6), s0.z + rr(-6, 6), (s0.x - o.x) * 0.2, 0, (s0.z - o.z) * 0.2, 0.3, 1.6, 0.2, 0, 4, 1, 0.3); }
          else { this.laser = 1; G.beam(s0, e, 2.4, 9); G.fx.line(s0, e, 5.5, 7.5, 0.5, 0.07, 0.02, 0); G.shake(0.12); if (R() < 0.5 && L < 319) { G.fx.splash(t3.set(e.x, 0, e.z), 1.2); G.fx.emit(e.x, 2, e.z, rr(-3, 3), 9, rr(-3, 3), 1.6, 3, 9, 7, 0.9, 0.86, 0.82, { drag: 1.2 }); } } }
        break; }
      case "cross": { // 交叉光束：两只前爪的掌心光束从两侧剪过来，在交点处跳起 / 闪过其中一道
        const fr = this.arms.filter((a) => a.alive && a.front), W = 1.25, D = 3.3; if (!fr.length) { this.done(1); break; }
        if (!this.did) { this.did = 1; this.cb = this.pb; this.gd = clamp(this.pd + 6, 50, 140); G.sfx("charge", null, 1); G.warn("交叉光束 —— 在交点跳起来"); }
        const gdT = clamp(this.pd + 6, 50, 140); this.gd += clamp(gdT - this.gd, -18 * dt, 18 * dt); const u = clamp((T - W) / D, 0, 1); if (T >= W && this.did === 1) { this.did = 2; G.sfx("beam", null, 1); }
        for (const a of fr) { const b = this.cb + a.sx * (1.0 - 1.75 * u), mx = Math.sin(b) * this.gd, mz = Math.cos(b) * this.gd, e = this.toW(mx, 1, mz, t1); this.aimAt(a, mx, mz); this.ik(a, 20, 30);
          const j = t2.setFromMatrixPosition(a.b[2].matrixWorld), b3 = Math.atan2(e.y - j.y, Math.hypot(e.x - j.x, e.z - j.z)); this.abs(a, this.ay, this.kb1, this.kb2, b3, 0.85, 5, 0.8); a.gT = T < W ? 0.6 + 2.6 * T / W : 3;
          const s0 = t3.copy(a.tip).addScaledVector(a.dir, 1.2); if (T < W) { const f = 0.5 + 0.5 * Math.sin(t * 40 + a.i); G.fx.line(s0, e, 0.2, 0.4, 2.2 * f, 0.3 * f, 0.08, 0); } else if (T < W + D) { this.laser = 1; G.beam(s0, e, 1.9, 9); if (R() < 0.4) G.fx.splash(t4.set(e.x, 0, e.z), 1); } }
        if (T > W + D) this.laser = 0; if (T > W + D + 0.6) this.done(rr(1.6, 2.2));
        break; }
      case "roar": { // 阶段转换：咆哮 + 冲击环
        open = 1; rip = 0.15; coreG = 3.4 + Math.sin(t * 30) * 0.8; ringT = 4; ringG = 2.4; veins = 1.6; lidG = 2.2; mastG = this.phase === 3 ? 2 : 0.6; headR = 0.2;
        for (const a of this.arms) { this.pose(a, RAISE[a.key], 5, 0.6); a.tgt[0] = Math.sin(t * 9 + a.i) * 0.05; a.gT = 2; }
        if (this.stT > 0.35 && !this.did) { this.did = 1; G.fx.ball(this.eyeW, 8, 90, 0.9, [1.6, 0.5, 0.18], 0.8); G.shake(1.3); G.sfx("roar", null, 1.2); G.sfx("horn", null, 1); G.wave(this.toW(0, 0, 0, t1), 150, 46, 60); G.slow(0.4, 0.5); this.rock[5] -= 0.12; }
        if (this.stT > 2.3) { this.set("idle"); this.cd = 0.9; this.seq = 0; if (this.phase === 3) this.bcRest = 0.6; }
        break; }
      case "stun": // 信标被打断：瘫 5 秒
        open = 1; rip = 0.1; coreG = R() < 0.25 ? 2.2 : 0.5; ringT = 0.05; ringG = 0.15; veins = 0.25; lidG = 0.3; headR = 0; mastG = R() < 0.2 ? 1.5 : 0.05; eyeK = 2; look = t4.set(Math.sin(this.head) * 40, -20, Math.cos(this.head) * 40);
        for (const a of this.arms) { this.pose(a, [a.cur[0], 0.1, -0.5, 0.55, 0.6], 2.4, 0.4); a.gT = 0; }
        if (R() < dt * 9) G.fx.spark(t1.copy(this.eyeW).add(t2.set(rr(-9, 9), rr(-6, 14), rr(-9, 9))), 8, 30, [4, 2, 0.6]);
        if (this.stT > 5) { this.set("idle"); this.cd = 1; }
        break;
      case "pinned": // 被灯塔光柱钉住：挣扎
        open = 1; rip = 0.3; coreG = 1.6 + Math.sin(t * 23) * 1.2; ringT = Math.sin(t * 3) * 2; ringG = 1 + Math.sin(t * 19); veins = 1 + Math.sin(t * 13) * 0.5; lidG = 1.5; headT = this.head + Math.sin(t * 4.3) * 0.5; headR = 1.2; eyeK = 20; look = t4.set(Math.sin(this.head + Math.sin(t * 7) * 0.6) * 60, 34 + Math.sin(t * 5.3) * 30, Math.cos(this.head + Math.sin(t * 7) * 0.6) * 60); mastG = 0.2;
        for (const a of this.arms) { const s = t * 2.6 + a.i * 2.1; this.pose(a, [Math.sin(s * 1.3) * 0.5, -0.2 + Math.sin(s) * 0.22, -0.5 + Math.sin(s * 1.7 + 1) * 0.4, Math.sin(s * 2.3) * 0.7, 0.5 + Math.sin(s * 3) * 0.5], 5.5, 0.5); a.gT = 1 + Math.sin(s * 5); }
        if (R() < dt * 5) G.fx.spark(t1.copy(this.eyeW).add(t2.set(rr(-10, 10), rr(-8, 16), rr(-10, 10))), 8, 34, [4, 2.4, 0.8]); this.rock[1] += Math.sin(t * 11) * dt * 0.5; G.shake(0.08, this.p);
        break;
      case "dying": // 眼睑被扯开、眼球闪烁、四臂抽搐、连环爆炸；之后交给终幕过场
        open = 1; rip = 1; coreG = R() < 0.45 ? 0.1 : 3.5; ringT = 0.4 + Math.sin(t * 5) * 2; ringG = R() < 0.5 ? 0.1 : 1.5; veins = R() < 0.3 ? 0.1 : 1.2; lidG = R() < 0.5 ? 0.2 : 2; mastG = R() < 0.3 ? 2 : 0.1; headT = this.head + Math.sin(t * 5.1) * 0.3; headR = 0.9; eyeK = 25; look = t4.set(Math.sin(this.head + Math.sin(t * 9) * 0.7) * 50, 34 + Math.sin(t * 7.7) * 40, Math.cos(this.head + Math.sin(t * 9) * 0.7) * 50);
        for (const a of this.arms) { const s = Math.floor(t * 3.2 + a.i * 0.37), h = (k) => Math.sin(s * (12.9898 + k * 7.1) + a.i * 3.3) ; this.pose(a, [h(1) * 0.5, -0.15 + h(2) * 0.25, -0.4 + h(3) * 0.45, h(4) * 0.8, 0.5 + h(5) * 0.5], 9, 0.45); a.gT = R() < 0.5 ? 0 : 2; }
        if (R() < dt * 4.5) { const c = t1.copy(this.w[R() < 0.5 ? 0 : 6]).add(t2.set(rr(-12, 12), rr(-12, 14), rr(-12, 12))).clone(); G.fx.boom(c, rr(1.2, 2.4)); G.sfx("boom", c, 0.9); G.shake(0.4, c); }
        if (R() < dt * 3) { const a = this.arms[Math.floor(R() * 4)]; G.fx.boom(a.tip.clone(), 1.4); G.fx.spark(a.tip, 12, 40, [4, 2, 0.6]); }
        break;
      case "intro": { // 觉醒：四臂依次展开扬起 → 眼睑裂缝 → 蚀眼点燃
        const k = this.ink; act = false; headT = 0; headR = 0; open = k < 0.42 ? 0 : k < 0.6 ? 0.16 : 1; rip = 0; coreG = k < 0.42 ? 0.12 : k < 0.6 ? 0.3 + 6 * (k - 0.42) : 1.6 + 4 * Math.exp(-(k - 0.6) * 22); lidG = 0.3 + 2 * sm((k - 0.3) / 0.3); veins = 0.2 + 0.9 * sm(k / 0.6); ringT = 0.05 + 2.5 * sm((k - 0.45) / 0.4); ringG = 0.2 + 1.6 * sm((k - 0.5) / 0.3); mastG = k > 0.8 ? (Math.sin(t * 30) > 0 ? 1.4 : 0.2) : 0.05; eyeK = 6; look = k > 0.62 ? null : t4.set(0, 30, 80);
        for (const a of this.arms) { const u = sm((k - 0.04 - 0.06 * a.i) / 0.42), v = sm((k - 0.74) / 0.26), d = DORM[a.key], r = RAISE[a.key]; this.pose(a, null); const I = a.tgt.slice(); this.pose(a, [0, 1, 2, 3, 4].map((j) => lerp(d[j], r[j], u)), 6, 0.7); for (let j = 0; j < 5; j++) a.tgt[j] = lerp(a.tgt[j], I[j], v); a.gT = u * 1.2; }
        if (k > 0.03 && this.sfxQ < 1) { this.sfxQ = 1; G.sfx("horn", null, 1.2); G.sfx("bigstep", null, 1); } if (k > 0.42 && this.sfxQ < 2) { this.sfxQ = 2; G.sfx("door", null, 1); G.sfx("steam", null, 0.8); }
        if (k > 0.6 && this.sfxQ < 3) { this.sfxQ = 3; G.sfx("alien", null, 1.2); G.sfx("roar", null, 1); G.fx.ball(this.eyeW, 6, 70, 0.8, [1.6, 0.5, 0.18], 0.8); G.shake(1); }
        if (k > 0.02 && k < 0.62) { G.shake(0.12, this.p); if (R() < dt * 14) { const a = R() * 6.283, r = rr(26, 46); G.fx.splash(this.toW(Math.sin(a) * r, 0, Math.cos(a) * r, t1), rr(1, 2.2)); } }
        break; }
      case "collapse": { // 终幕：眼球熄灭 → 四臂依次垮下 → 环冠坠落 → 桅杆折倒 → 整体下沉
        const k = this.ck, ord = [0, 2, 1, 3]; act = false; headR = 0; open = 1; rip = 0.6 + 0.6 * sm(k / 0.3); coreG = k < 0.16 ? (R() < 0.5 ? 0.1 : 2.5 * (1 - k / 0.16)) : 0.015; lidG = 0.4 * (1 - sm(k / 0.3)); veins = 0.5 * (1 - sm(k / 0.5)); ringT = 0.4 * (1 - sm(k / 0.4)); ringG = 0.5 * (1 - sm(k / 0.35)); mastG = k < 0.5 && R() < 0.2 ? 1 : 0.02; eyeK = 1.5; look = t4.set(Math.sin(this.head) * 30, -40, Math.cos(this.head) * 30);
        this.arms.forEach((a, i) => { const t0 = 0.1 + 0.13 * ord[i]; if (k > t0) { this.limp(a); a.w = 2.6; if (!a.wet && a.tip.y < 6) { a.wet = 1; G.fx.splash(t1.set(a.tip.x, 0, a.tip.z), 4); G.sfx("slam", a.tip, 1); G.shake(0.8, a.tip); this.kick(a, 0.05); } } else { this.pose(a, [0, -0.05, -0.25, 0.3, 0.6], 2, 0.5); } a.gT = 0; });
        this.fall = sm((k - 0.42) / 0.2) ** 2; const m = sm((k - 0.58) / 0.22); B.mast.rotation.set(-m * m * 1.9, 0, m * 0.5); if (m > 0.9 && this.sfxQ < 1) { this.sfxQ = 1; G.sfx("slam", null, 1); G.shake(0.9); }
        const sag = sm((k - 0.3) / 0.7); this.rock[4] = sag * 0.2; B.base.position.y = B.base.userData.rest.y - sag * 3.2; B.base.rotation.z = sag * 0.07; B.base.rotation.x = sag * 0.03;
        break; }
    }
    for (const a of this.arms) if (!a.alive && st !== "collapse") this.limp(a);
    // 三阶段：信标充能（与招式并行）
    if (this.phase === 3 && act && st !== "roar" && st !== "stun" && st !== "pinned" && st !== "dying") {
      if (this.bc < 0) { this.bcRest -= dt; if (this.bcRest <= 0) { this.bc = 0; this.bcD = 0; this.bcPulse = 1.2; this.bcBeep = 0; G.warn("信标充能 —— 打断它！"); G.sfx("alarm", null, 1); G.sfx("charge", null, 1); } }
      else { const N = 14, k = this.bc / N, top = t1.setFromMatrixPosition(B.mast.matrixWorld).clone(); top.y += 17; this.bc += dt; mastG = 0.8 + 4.5 * k + Math.sin(t * (10 + 30 * k)) * 0.5; veins = 0.7 + k;
        G.fx.line(top, t2.copy(top).setY(top.y + 320), 1.5 + 7 * k, 0.6 + 3 * k, 2.6 * (0.4 + k), 0.6 * (0.4 + k), 0.2, 0); if (R() < dt * (6 + 30 * k)) { const a = R() * 6.283, r = rr(10, 30); G.fx.emit(top.x + Math.cos(a) * r, top.y - rr(0, 16), top.z + Math.sin(a) * r, -Math.cos(a) * r * 1.4, 6, -Math.sin(a) * r * 1.4, 0.7, 1.2, 0.3, 0, 4, 1.2, 0.4); }
        this.bcBeep -= dt; if (this.bcBeep <= 0) { this.bcBeep = lerp(1.1, 0.22, k); G.sfx("beep", null, 0.5 + 0.5 * k); G.fx.ball(top, 2, 10 + 16 * k, 0.3, EMB, 0.5); }
        this.bcPulse -= dt; if (this.bcPulse <= 0 && this.bc < N - 0.6) { this.bcPulse = 2.2; G.wave(this.toW(0, 0, 0, t2), 160, 42, 80); G.fx.ball(this.eyeW, 6, 30, 0.4, EMB, 0.6); G.sfx("core", this.eyeW, 0.9); coreG = 4; }
        if (this.bc > N - 4 && !(this.told & 4)) { this.told |= 4; G.warn("信标即将点燃 —— 躲到掩体后！"); }
        if (this.bc >= N) { this.bc = -1; this.bcRest = 7; this.told &= ~4; G.fx.ball(top, 10, 420, 1.1, [2.4, 1.2, 0.5], 0.9); G.fx.flash && G.fx.flash(top, [3, 1.6, 0.8], 400, 0.6, 2); G.shake(1.6); G.sfx("boom2", null, 1.3); G.sfx("burst", null, 1); G.wave(this.toW(0, 0, 0, t2), 200, 70, 0);
          const c = t2.set(P.p.x, P.p.y + 10, P.p.z), d = t3.copy(c).sub(top), L = d.length(); d.divideScalar(L); if (G.world.ray(top, d, L) > L - 4) G.hurt(220, top, 1.4); else G.say && !(this.told & 8) && (this.told |= 8, G.say("xi", "挡住了！信标脉冲穿不过实心的楼。")); } }
    }
    // 二阶段：环火（旋臂弹幕，与一招臂技并行）
    if (this.rf > 0 && act) { this.rf -= dt; ringT = 3.4; ringG = 2.6; const S = G.hard > 1 ? 3 : this.phase === 3 ? 3 : 2 + (this.hp < this.max * 0.48 ? 1 : 0), iv = G.hard > 1 ? 0.44 : 0.5;
      if (this.rf < 6.5) { if (Math.abs(this.rf - 3.2) < dt * 0.6) this.rfDir *= -1; this.rfA += this.rfDir * 0.36 * dt; this.rfT -= dt;
        if (this.rfT <= 0) { this.rfT = iv; for (let s = 0; s < S; s++) { const b = this.rfA + (s * 6.283) / S, o = this.toW(Math.sin(b) * 46, 9.5, Math.cos(b) * 46, t1), d = t2.set(o.x - this.p.x, 0, o.z - this.p.z).normalize(); G.enemyShot(o, d, 28, 1.5, 50, HOT);
          const rb = b - this.yaw * 0 - this.head - this.ringA, n = Math.round((rb - PI / 8) / (PI / 4)) * (PI / 4) + PI / 8, nd = B.ring.localToWorld(t3.set(Math.sin(n) * 13.6, -0.4, Math.cos(n) * 13.6)); G.fx.line(nd, o, 0.5, 1.6, 4.2, 1.0, 0.3, 0); G.fx.hit(o, HOT, 1.1); } G.sfx("eshot", this.p, 0.5); } } }
    // 主塔 / 眼球 / 眼睑 / 环冠
    { const d = wrap(headT - this.head); this.headV += (d * 5 - this.headV * 4.2) * dt; this.headV = clamp(this.headV, -headR, headR); this.head = wrap(this.head + this.headV * dt);
      this.sacT -= dt; if (this.sacT <= 0) { this.sacT = rr(0.4, 1.5); const big = R() < 0.14; this.sac[0] = rr(-1, 1) * (big ? 0.4 : 0.07); this.sac[1] = rr(-1, 1) * (big ? 0.2 : 0.05); }
      const ch = Math.cos(this.head), sh = Math.sin(this.head), ex = sh * 6, ez = ch * 6, lx = (look ? look.x : this.pm.x) - ex, ly = (look ? look.y : this.pm.y + 10) - 34, lz = (look ? look.z : this.pm.z) - ez, dx = lx * ch - lz * sh, dz = lx * sh + lz * ch;
      const ty = clamp(Math.atan2(dx, dz) + (look ? 0 : this.sac[0]), -0.78, 0.78), tp = clamp(Math.atan2(ly, Math.hypot(dx, dz)) + (look ? 0 : this.sac[1]), -0.95, 0.55), e = 1 - Math.exp(-dt * eyeK); this.eye[0] += (ty - this.eye[0]) * e; this.eye[1] += (tp - this.eye[1]) * e;
      this.ringW += (ringT - this.ringW) * (1 - Math.exp(-dt * 1.6)); this.open += (open - this.open) * (1 - Math.exp(-dt * 10)); this.weak += ((open > 0.5 ? 1 : 0) - this.weak) * (1 - Math.exp(-dt * 7));
      this.coreG += (coreG - this.coreG) * (1 - Math.exp(-dt * 12)); this.mastG += (mastG - this.mastG) * (1 - Math.exp(-dt * 8)); this.ringG += (ringG - this.ringG) * (1 - Math.exp(-dt * 6)); }
    // 平台摇晃（冲击后的回弹）、根缆抽动
    { const k = this.rock; for (let i = 0; i < 6; i += 2) { k[i + 1] += (-k[i] * 14 - k[i + 1] * 2.2) * dt; k[i] += k[i + 1] * dt; }
      if (st !== "collapse") { B.base.rotation.set(k[0] + Math.sin(t * 0.31) * 0.004, 0, k[2] + Math.sin(t * 0.43 + 2) * 0.004); B.base.position.y = B.base.userData.rest.y + Math.sin(t * 0.5) * 0.12 + k[4] * 18; }
      const w = this.tw; if (R() < dt * 0.9) w[Math.floor(R() * 4)] = 1; for (let i = 0; i < 4; i++) { w[i] *= Math.exp(-dt * 5); const b = B[["rootA.L", "rootA.R", "rootB.L", "rootB.R"][i]]; b.rotation.set(Math.sin(t * 1.1 + i * 2) * 0.012 + w[i] * 0.05 * Math.sin(t * 28), Math.sin(t * 0.8 + i) * 0.02 + w[i] * 0.04 * Math.cos(t * 23), 0); }
      if (st !== "collapse") B.mast.rotation.set(Math.sin(t * 0.9) * 0.01 + (this.bc >= 0 ? Math.sin(t * 40) * 0.006 * (this.bc / 14) : 0), 0, Math.sin(t * 0.7 + 1) * 0.012); }
    this.applyArms(dt); this.applyHead(dt, this.open, rip);
    this.glow(veins * 0.8, veins, lidG * (0.6 + this.open * 0.8), this.mastG, this.ringG, this.coreG); this.upd(); this.after();
  }
  /** 沉睡展示：只有呼吸的微光和几乎不动的环冠 */
  sleep(dt) { this.t += dt; const k = 0.5 + 0.5 * Math.sin(this.t * 1.05), B = this.rig.bones; this.ringA += 0.04 * dt; B.ring.rotation.y = this.ringA; this.glow(0.18 + 0.14 * k, 0.22 + 0.35 * k, 0.25 + 1.3 * k * k, 0.05, 0.2 + 0.15 * k, 0.1); if (!this.posed) { this.posed = true; this.upd(); this.after(); } }
  die() { this.hp = 1; this.dead = true; this.set("dying"); this.G.onBossDown(this); }
}

register("maw", {
  C: Maw, name: "归墟", hp: 16000, r: 18, kb: 0, score: 8000, tide: 40, big: 1, body: [22, 60],
  spheres: [
    { b: "core", o: [0, 0, 1.5], r: 9.8, weak: 1, core: 1 },     // 0 蚀眼（眼睑闭合时只进一成伤害）
    { o: [0, 34, 0], r: 1, off: true, anchor: 1 },                // 1 近战突进的锚点（不参与判定，位置每帧更新）
    { b: "palmF.L", o: [0, 0, 0], r: 5, arm: 0 }, { b: "palmF.R", o: [0, 0, 0], r: 5, arm: 1 }, { b: "muzB.L", o: [0, 0, 0], r: 5, arm: 2 }, { b: "muzB.R", o: [0, 0, 0], r: 5, arm: 3 }, // 2–5 四条臂的发射口（顺序每帧按离玩家远近重排）
    { b: "spire", o: [0, 11, 3], r: 6.5, mult: 0.2 },             // 6 主塔
  ],
  tip: "眼睑闭着时先拆吊臂；它睁眼放光之后，蚀眼才吃伤害",
  /** 登场过场（main.js bossIntro 的钩子）：沉在水面上的平台醒过来。pt(前, 侧, 高) 以首领朝向为准 */
  intro(b, { G, hud, cam, pt, lerp, sm }) {
    b.intro(0); const x = b.p.x, z = b.p.z;
    return {
      shots: [
        { d: 3.2, at: (k) => { b.intro(k * 0.34); G.shake(0.08 + 0.14 * k); cam(pt(lerp(190, 166, k), -72, 7), [x, 30, z], 46, 0.03); } },
        { d: 3.0, at: (k) => { b.intro(0.34 + k * 0.34); G.shake(0.12); cam(pt(lerp(60, 47, sm(k)), lerp(17, 10, k), lerp(23, 29, k)), [x, 35, z], 50, -0.04); } },
        { d: 2.8, in: () => hud.big("归墟", "MAW · 坠星母体"), at: (k) => { b.intro(0.68 + k * 0.32); G.shake(0.22 * (1 - k)); cam(pt(lerp(120, 104, k), 36, 5), [x, 37, z], 54, 0.05); } },
      ],
      end: () => { b.wake(); G.say("xi", "它把整座挖泥平台都长穿了……眼睑闭着打不动，先拆吊臂！"); },
    };
  },
  /** 可选的收场镜头（同样的 shots 格式，驱动 collapse）：main.js 想用的话 play(O.shots, O.end, O.end) */
  outro(b, { G, cam, pt, lerp, sm }) {
    const x = b.p.x, z = b.p.z;
    return {
      shots: [
        { d: 2.6, at: (k) => { b.collapse(k * 0.3); G.shake(0.3); cam(pt(lerp(96, 104, k), -40, 9), [x, 36, z], 52, 0.04); } },
        { d: 3.2, at: (k) => { b.collapse(0.3 + k * 0.45); G.shake(0.4 * (1 - k)); cam(pt(lerp(64, 70, k), 22, lerp(40, 30, k)), [x, lerp(34, 26, k), z], 56, -0.05); } },
        { d: 3.0, at: (k) => { b.collapse(0.75 + k * 0.25); G.shake(0.15 * (1 - k)); cam(pt(lerp(150, 170, sm(k)), 60, 14), [x, 20, z], 46); } },
      ],
      end: () => b.collapse(1),
    };
  },
});
