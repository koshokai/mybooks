/* 星际样板关 · 把内核里的东西画出来：机体、尾焰、弹道、爆炸、残骸、镜头 */
import * as THREE from "three";
import { createRig, PAINTS } from "../../js/lan.js";
import { createAnimator } from "../../js/anim.js";
import { createFX } from "../../js/fx.js";
import { Kit3 } from "../../js/arms.js";

const V = THREE.Vector3, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ex = (dt, k) => 1 - Math.exp(-dt * k), Rn = Math.random, rr = (a, b) => a + (b - a) * Rn();
const PAINT = { // 蚀的涂装：同族的暗红，三台各有侧重
  ace: { id: "e1", A: 0x1b1c22, A2: 0x4a1210, B: 0x0b0b0e, C: 0xa3281a, G: 0xff3a1e, metal: 0 }, bi: { id: "e2", A: 0x4a4038, A2: 0x1d1c20, B: 0x0d0c0e, C: 0xb0893c, G: 0xff8a2a, metal: 0 },
  yuan: { id: "e3", A: 0x2a2f3a, A2: 0x6a6660, B: 0x0d0e14, C: 0x8c1230, G: 0xff2a5c, metal: 0 }, cour: { id: "e5", A: 0xb9c2c8, A2: 0x3a4650, B: 0x15181c, C: 0x7fd0e0, G: 0x8fe8ff, metal: 0 }, small: { id: "e4", A: 0x3a322e, A2: 0x6b241a, B: 0x141216, C: 0xc06a2c, G: 0xff5a1e, metal: 0 },
};
const HIP = 10.5;

export function createView({ scene, camera, tier, models, sun, fin }) {
  let S = null, P = null; const W = { uGlowP: { value: new THREE.Vector4() }, uGlowC: { value: new THREE.Color() } }, light = new THREE.PointLight(0xffffff, 0, 130, 1.5); scene.add(light);
  const fx = createFX(scene, W, tier.particles), T = fx.T, root = new THREE.Group(); scene.add(root); fx.light = light; fx.onWater = false; fx.water = -1e6;
  const a1 = new V(), a2 = new V(), a3 = new V(), a4 = new V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0), ONE = new V(1, 1, 1);
  const mk = (m, paint, glow = 3.6) => { const r = createRig(m, { physical: tier.physical, glow }); r.setPaint(paint); r.shared.uRimCol.value.setRGB(0.55, 0.72, 0.95); r.group.visible = false; root.add(r.group); return { rig: r, anim: createAnimator(r), roll: 0 }; };
  const setRim = (r) => { a1.set(-0.6, 0.35, -0.4).transformDirection(camera.matrixWorldInverse); r.shared.uRimDir.value.copy(a1); };

  // ———————————————— 机体 ————————————————
  const LUAN = { id: "luan", A: 0x1d6a52, A2: 0xd9d3c0, B: 0x242b2d, C: 0xb4914f, G: 0x4ff2e0, metal: 0 };
  const me = mk(models.luan, LUAN, 3.2); const pj = createRig(models.jlan, { physical: false, glow: 3.6 }); pj.setPaint(LUAN); pj.group.visible = false; root.add(pj.group); let jm = 0, jroll = 0, jbank = 0; me.rig.group.visible = true; me.rig.mesh.castShadow = true; fx.plumeCol.value.copy(me.rig.glowColor); fx.bladeCol.value.copy(me.rig.glowColor);
  const NZ = []; for (const s of ["L", "R"]) { const x = s === "L" ? 1 : -1, E = me.rig.ext && me.rig.ext.noz; const add = (b, w) => { const e = E && E.find((q) => q[0] === b); if (!e) return; const n = b === "chest" ? b : b + "." + s, rs = me.rig.rest[n], d = new V(e[2][0] * x, e[2][1], e[2][2]).normalize(); NZ.push({ b: me.rig.bones[n], m: new THREE.Matrix4().compose(new V(e[1][0] * x - rs.x, e[1][1] - rs.y, e[1][2] - rs.z), new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d), ONE), r: e[3], l: e[4], w, k: 0, x }); }; add("chest", [1, 0.8]); add("wing", [1.2, 0.3]); add("calf", [0.9, 1.1]); add("skirtS", [0.5, 0.9]); add("pauldron", [0, 0]); }
  const foeRig = {}, dress = {
    bi(o) { const k = new Kit3(), DK = [0.05, 0.052, 0.06], GM = [0.2, 0.19, 0.18], BR = [0.42, 0.29, 0.12], ON = [1, 1, 1]; // 塔盾：中脊凸起、上宽下尖、四道发光槽
      k.loft([[-13, 6, 1.2, 0, 0], [-9, 15, 1.8, 0, 0.2], [4, 17, 2.0, 0, 0.35], [10, 15, 1.8, 0, 0.2], [12.5, 9, 1.2, 0, 0]], GM, { axis: "y", c: 0.2 }).loft([[-12, 2.6, 2.0, 0, 0.9], [6, 3.4, 2.6, 0, 1.2], [13.4, 1.0, 1.0, 0, 0.6]], BR, { axis: "y", c: 0.3 }).loft([[-6, 5, 1.6, 0, -1.2], [5, 5, 1.6, 0, -1.2]], DK, { axis: "y" });
      for (const s of [1, -1]) { k.loft([[-8, 0.5, 0.6, 6.4 * s, 0.9], [9, 0.5, 0.6, 6.0 * s, 1.0]], ON, { axis: "y", glow: true, c: 0.1 }).loft([[-10.5, 1.4, 1.2, 7.2 * s, 0.5], [8, 1.8, 1.4, 8.2 * s, 0.6], [11.5, 0.8, 0.8, 6.6 * s, 0.4]], BR, { axis: "y", c: 0.2 }).loft([[-4.5, 2.6, 0.5, 3.4 * s, 1.05], [-3.8, 2.6, 0.5, 3.4 * s, 1.05]], ON, { axis: "y", glow: true, c: 0.1 }); }
      const g = k.build([2.2, 0.75, 0.18], 2.6); g.position.set(0, HIP, 9); o.rig.group.add(g); o.shield = g; },
    yuan(o) { const k = new Kit3(), DK = [0.045, 0.05, 0.06], GM = [0.17, 0.18, 0.2], RD = [0.34, 0.05, 0.09], ON = [1, 1, 1];
      k.loft([[-5, 0.9, 1.6, 0, 0.2], [-1, 1.2, 2.0, 0, 0.4], [5, 1.3, 1.9, 0, 0.5], [7, 0.9, 1.2, 0, 0.6]], GM).loft([[-0.4, 0.5, 0.8, 0, -1.1], [0.4, 0.5, 0.8, 0, -1]], DK).loft([[1, 0.8, 1.5, 0, -1.0], [3, 0.8, 1.3, 0, -0.9]], RD).loft([[6, 0.62, 0.62, 0, 0.62], [21, 0.5, 0.5, 0, 0.62]], DK).loft([[19.5, 1.1, 1.1, 0, 0.62], [22.5, 0.9, 0.9, 0, 0.62]], GM); for (const s of [1, -1]) k.loft([[6, 0.24, 0.7, 0.62 * s, 0.62], [18, 0.16, 0.4, 0.5 * s, 0.62]], RD).loft([[7, 0.1, 0.2, 0.82 * s, 0.62], [17, 0.08, 0.14, 0.64 * s, 0.62]], ON, { glow: true, c: 0.1 }); k.loft([[-1.5, 0.7, 0.7, 0, 2.0], [3.2, 0.8, 0.8, 0, 2.0]], DK).loft([[3.2, 0.6, 0.6, 0, 2.0], [3.3, 0.6, 0.6, 0, 2.0]], ON, { glow: true });
      const g = k.build([2.4, 0.25, 0.5], 2.4), B = o.rig.bones; B.rifle.scale.setScalar(0.001); g.position.copy(B.rifle.position); B["hand.R"].add(g); o.gun = g; },
  };
  /** 静噪：没有人形，一颗带眼的棱核，顶着一对交叉转动的天线环，拖着电缆 */
  function jammer() {
    const G = new THREE.Group(), k = new Kit3(), DK = [0.03, 0.03, 0.04], GM = [0.07, 0.07, 0.085], VI = [0.16, 0.06, 0.05], ON = [1, 1, 1];
    k.loft([[-6.5, 0.6, 0.6], [-4, 5, 5], [0, 8.4, 8], [3.2, 6.4, 6], [5, 2.4, 2.4]], GM, { axis: "y", c: 0.3 }).loft([[-1.6, 9.2, 8.8], [1.0, 9.4, 9]], DK, { axis: "y", c: 0.3 }).loft([[3.4, 3.4, 3.4], [4.9, 2.2, 2.2]], DK, { c: 0.4 }).loft([[4.5, 1.8, 1.8], [5.1, 1.5, 1.5]], ON, { glow: true, c: 0.45 });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, x = Math.cos(a), z = Math.sin(a); k.loft([[-1, 1.4, 1.4, x * 4.6, z * 4.6], [5, 1.0, 1.0, x * 6.4, z * 6.4], [13, 0.2, 0.2, x * 4.2, z * 4.2]], VI, { axis: "y", c: 0.3 }).loft([[1.5, 0.3, 0.3, x * 6.3, z * 6.3], [6.5, 0.26, 0.26, x * 6.9, z * 6.9]], ON, { axis: "y", glow: true }); }
    for (const [a, h, l, t] of [[0.5, 5, 9, 0.5], [2.3, 3, 12, -0.3], [3.6, 6.5, 7, 0.9], [4.9, 1, 10, 0.2], [5.7, 4, 6, -0.7]]) { const x = Math.cos(a), z = Math.sin(a); k.loft([[h, 1.5, 1.5, x * 6.5, z * 6.5], [h + l * 0.45 + t * 2, 1.0, 1.0, x * (7.5 + l * 0.5), z * (7.5 + l * 0.5)], [h + l * 0.6 + t * 5, 0.12, 0.12, x * (8 + l), z * (8 + l)]], VI, { axis: "y", c: 0.25 }); }
    const body = k.build([1.9, 0.6, 0.35], 2.4); G.add(body); const ant = new THREE.Group(); ant.position.y = 7; for (const [r, t] of [[7.4, 0], [5.6, 1]]) { const q = new Kit3(); q.ring(0, r, 0.7, GM, { glow: false, n: 40 }).ring(0, r - 0.72, 0.16, ON, { n: 40 }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; q.box(Math.cos(a) * r, 0, Math.sin(a) * r, 1.1, 1.3, 1.1, VI); } const m = q.build([1.7, 0.5, 2.4], 2.6); m.rotation.x = t ? 1.1 : 0.25; ant.add(m); } G.add(ant); G.visible = false; root.add(G); G.traverse((m) => { m.frustumCulled = false; });
    return { G, ant, body, glow: G };
  }
  const swarm = {}; for (const [kind, sc, n, mn] of [["mote", 0.62, 26, "emote"], ["wing", 1.05, 6, "ewing"], ["cour", 1.15, 3, "ewing"]]) { const md = models[mn] || models.jshi, own = !!models[mn]; const r = createRig(md, { physical: false, glow: kind === "cour" ? 5 : 4 }); r.setPaint(PAINT[own ? mn + (kind === "cour" ? "C" : "") : kind === "cour" ? "cour" : "small"] || PAINT.small); const m = new THREE.InstancedMesh(md.geo, r.mesh.material, n); m.frustumCulled = false; m.count = 0; m.castShadow = false; root.add(m); swarm[kind] = { m, sc: own ? 1 : sc, r }; }
  const jam = jammer();
  // —— 援军：雨燕（战斗机，整队一次画完）和岳燃的「燧」 ——
  const GUARD = { id: "g1", A: 0xd9d6c8, A2: 0x1f6b55, B: 0x20262c, C: 0xc39a4e, G: 0x5ff2e0, metal: 0 }, RAN = { id: "g2", A: 0xa8351f, A2: 0xd8d2c2, B: 0x1d2026, C: 0xd9a03a, G: 0xffb347, metal: 0 };
  const jr = createRig(models.jlan, { physical: false, glow: 3.6 }); jr.setPaint(GUARD); const jets = new THREE.InstancedMesh(models.jlan.geo, jr.mesh.material, 8); jets.frustumCulled = false; jets.count = 0; root.add(jets);
  let ranRig = null; const ranOf = () => { if (!ranRig) { ranRig = mk(models.sui, RAN, 3.6); } return ranRig; };
  function drawAlly(a, dt, t) {
    const sp = a.v.length();
    if (a.kind === "jet") { if (jets.count >= 8) return; a.bank = (a.bank || 0) + (clamp(-a.v.dot(a.X) * 0.012, -1.2, 1.2) - (a.bank || 0)) * ex(dt, 4); basis(a.F, a.X, a.U, q1); q1.multiply(q2.setFromAxisAngle(a1.set(0, 0, 1), a.bank)); jets.setMatrixAt(jets.count++, M.compose(a.p, q1, a2.set(0.8, 0.8, 0.8))); for (const s of [1, -1]) { a1.copy(a.p).addScaledVector(a.F, -6.5).addScaledVector(a.X, s * 1.4); a2.copy(a1).addScaledVector(a.F, -(4 + sp * 0.05) * rr(0.8, 1.2)); fx.line(a1, a2, 1.1, 0.1, 0.5, 1.9, 2.4, 0); } if (a.out && Rn() < dt * 18) fx.emit(a.p.x, a.p.y, a.p.z, a.v.x * 0.4, a.v.y * 0.4, a.v.z * 0.4, 1.4, 1.4, 6, T.SMOKE, 0.16, 0.15, 0.15); return; }
    const o = ranOf(); o.rig.group.visible = true; const tg = a.tgt && !a.tgt.dead ? a.tgt : null; const ad = (a.aimD = a.aimD || new V()); if (tg) ad.copy(tg.p).sub(a.p).normalize(); else ad.copy(a.F);
    pose(o, a, dt, { aim: tg && !a.out ? 1 : 0, aimDir: ad, spread: a.out ? 1.2 : 0.5, dive: !tg && sp > 120 ? 1 : 0 }); const th = clamp(sp / 110, 0.2, 1.5), c = o.rig.glowColor, col = [c.r * 3, c.g * 3, c.b * 3]; for (const s of [1, -1]) { jet(o, "chest", 1.42 * s, -0.7, -2.45, th, col, 1); jet(o, "calf." + (s > 0 ? "L" : "R"), 0, -2.4, -0.4, th * 0.6, col, 0.7); }
    o.rig.shared.uFlash.value = a.flash > 0.5 ? 0.3 : 0; o.rig.setGlow(a.out ? 0.25 : 0.9); if (a.out && Rn() < dt * 14) { a1.copy(a.p).addScaledVector(a.F, -4); spark(a1, 3, 24, [4, 2, 0.8]); fx.emit(a1.x, a1.y, a1.z, a.v.x * 0.5, a.v.y * 0.5, a.v.z * 0.5, 1.3, 1.5, 6, T.SMOKE, 0.14, 0.13, 0.13); }
  }
  function rigOf(f) { if (f.vis) return f.vis; if (f.T.small) return null; if (f.kind === "jing") { const o = { jam: 1, rig: { group: jam.G, setGlow() {} }, roll: 0 }; jam.ant.visible = true; jam.G.scale.setScalar(1); return (f.vis = o); }
    let o = foeRig[f.kind]; if (!o) { o = foeRig[f.kind] = mk(models[{ bi: "ebi", yuan: "eyuan", ace: "eace" }[f.kind]] || models[{ bi: "sui", yuan: "ting", ace: "lan" }[f.kind]], (models[{ bi: "ebi", yuan: "eyuan", ace: "eace" }[f.kind]] && PAINT["e" + f.kind]) || PAINT[f.kind], 4.4); dress[f.kind] && dress[f.kind](o); } o.anim.reset(); o.rig.setGlow(1); for (const s of ["L", "R"]) o.rig.bones["wing." + s].scale.setScalar(1); if (f.kind === "ace") o.rig.bones.rifle.scale.setScalar(1); if (o.shield) { o.shield.visible = true; o.shield.position.set(0, HIP, 9); o.shield.rotation.set(0, 0, 0); } if (o.gun) o.gun.visible = true; o.rig.group.visible = true; return (f.vis = o); }

  // ———————————————— 爆炸与碎片（没有重力，火团往外散） ————————————————
  const DN = tier.name === "low" ? 60 : 150, dG = new THREE.BoxGeometry(2, 0.3, 1.4), deb = new THREE.InstancedMesh(dG, new THREE.MeshStandardMaterial({ color: 0x3a3634, metalness: 0.7, roughness: 0.5 }), DN); deb.frustumCulled = false; root.add(deb); const D = [], dq = new THREE.Quaternion(), de = new THREE.Euler(); for (let i = 0; i < DN; i++) { D.push({ on: 0, p: new V(), v: new V(), r: new V(), a: new V(), s: 1, t: 0 }); deb.setMatrixAt(i, Z); } let dc = 0;
  const debris = (p, n, sp, sz = 1, v0) => { for (let i = 0; i < n; i++) { const d = D[dc]; dc = (dc + 1) % DN; d.on = 1; d.t = 0; d.p.copy(p); d.v.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(sp * rr(0.3, 1.2)); if (v0) d.v.addScaledVector(v0, 0.5); d.a.set(rr(-6, 6), rr(-6, 6), rr(-6, 6)); d.s = sz * rr(0.4, 1.5); } };
  const spark = (p, n, sp, col, dir, s = 0.5) => { for (let i = 0; i < n * tier.particles; i++) { a4.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); if (dir) a4.addScaledVector(dir, 1.3).normalize(); const q = sp * rr(0.3, 1.3); fx.emit(p.x, p.y, p.z, a4.x * q, a4.y * q, a4.z * q, rr(0.25, 0.9), s * rr(0.6, 1.4), 0.04, T.SPARK, ...col, { drag: 1.6 }); } };
  function boom(p, k = 1, { fire = 1, col = [1.5, 0.45, 0.12], v } = {}) {
    fx.emit(p.x, p.y, p.z, 0, 0, 0, 0.16, 7 * k, 14 * k, T.GLOW, 9, 8, 6.5); fx.emit(p.x, p.y, p.z, 0, 0, 0, 0.45, 16 * k, 30 * k, T.STAR, 4, 2.8, 1.8); fx.emit(p.x, p.y, p.z, 0, 0, 0, 0.55, 3 * k, 34 * k, T.RING, 1.6, 1.2, 0.9);
    for (let i = 0; i < (8 * fire * tier.particles + 2) * Math.min(1.6, k); i++) { a4.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); const q = rr(4, 26) * k; fx.emit(p.x + a4.x * k * 2, p.y + a4.y * k * 2, p.z + a4.z * k * 2, a4.x * q + (v ? v.x * 0.4 : 0), a4.y * q + (v ? v.y * 0.4 : 0), a4.z * q + (v ? v.z * 0.4 : 0), rr(0.5, 1.25) * (0.7 + k * 0.25), rr(1.8, 3.2) * k, rr(4.5, 8) * k, T.FIRE, ...col, { drag: 2.6, delay: rr(0, 0.08) }); }
    spark(p, 22 * k, 90 * Math.sqrt(k), [4.5, 2.2, 0.8], null, 0.7 * Math.sqrt(k)); fx.flash(p, [2.6, 1.5, 0.8], 60 * k, 0.45, k);
  }

  // ———————————————— 更新 ————————————————
  const beams = [], cuts = [], later = []; let shake = 0, fov = 58, roll = 0, camP = new V(), camInit = 0, kick = 0, near = 0; const camQ = new THREE.Quaternion();
  const basis = (F, X, U, out) => out.setFromRotationMatrix(M.makeBasis(X, U, F));
  /** 一台人形机体：把速度换算成身体坐标交给动作系统 */
  const AS = { vx: 0, vy: 0, vz: 0, grounded: false, boost: false, aim: 0, spread: 0, blade: 0, aimDir: null, pitch: 0, twist: 0, guard: 0, dive: 0, crouch: 0 };
  function pose(o, e, dt, s) { const X = e.X, F = e.F, U = e.U; const vx = e.v.dot(X), vz = e.v.dot(F), vy = e.v.dot(U); basis(F, X, U, q1); o.roll += (clamp(-vx * 0.0035, -0.5, 0.5) - o.roll) * ex(dt, 4); q1.multiply(q2.setFromAxisAngle(a1.set(0, 0, 1), o.roll)); o.rig.group.quaternion.copy(q1); a1.set(0, HIP, 0).applyQuaternion(q1); o.rig.group.position.copy(e.p).sub(a1); Object.assign(AS, { vx: vx * 0.25, vy: clamp(vy * 0.2, -14, 14), vz: vz * 0.22, aim: 0, spread: 0.4, blade: 0, aimDir: null, guard: 0, dive: 0, boost: false }, s); o.anim.update(dt, AS); o.rig.group.updateMatrixWorld(true); setRim(o.rig); }
  const jet = (o, b, x, y, z, k, col, w = 1) => { const n = o.rig.bones[b]; if (!n) return; n.localToWorld(a1.set(x, y, z)); a2.copy(a1); const g = o.rig.group; a3.set(0, -0.55, -1).applyQuaternion(g.quaternion).normalize(); const nr = clamp((camera.position.distanceTo(a1) - 14) / 60, 0.06, 1); a2.addScaledVector(a3, Math.min(17, 4 + 8 * k) * rr(0.85, 1.12)); fx.line(a1, a2, 0.85 * w * (0.45 + 0.5 * Math.min(k, 1.4)), 0.08, col[0] * k * 0.6 * nr, col[1] * k * 0.6 * nr, col[2] * k * 0.6 * nr, 0); };

  function drawFoe(f, dt, t) {
    if (f.T.small) { const s = swarm[f.flee ? "cour" : f.kind]; if (s.m.count >= s.m.instanceMatrix.count) return; f.bank = (f.bank || 0) + (clamp(-f.v.dot(f.X) * 0.012, -1.1, 1.1) - (f.bank || 0)) * ex(dt, 5); basis(f.F, f.X, f.U, q1); q1.multiply(q2.setFromAxisAngle(a1.set(0, 0, 1), f.bank)); s.m.setMatrixAt(s.m.count++, M.compose(f.p, q1, a2.set(s.sc, s.sc, s.sc))); a1.copy(f.p).addScaledVector(f.F, -8 * s.sc); a2.copy(a1).addScaledVector(f.F, -(5 + f.v.length() * 0.07) * s.sc * rr(0.8, 1.2)); fx.line(a1, a2, 1.3 * s.sc, 0.1, 2.2, 0.75, 0.22, 0); if (f.st === "dive" || f.st === "run") { a1.copy(f.p).addScaledVector(f.F, 8 * s.sc); fx.line(a1, a2.copy(a1).addScaledVector(f.F, 1), 1.2, 0.2, 3, 0.8, 0.2); } return; }
    const o = rigOf(f), op = f.open > 0 || f.stag > 0; o.rig.group.visible = true;
    if (o.jam) { basis(f.F, f.X, f.U, q1); jam.G.quaternion.copy(q1); jam.G.position.copy(f.p); jam.ant.visible = !f.gun.off; const w = f.jam ? 2.2 + f.front * 14 : 0.2; jam.ant.children[0].rotation.y += dt * w; jam.ant.children[1].rotation.y -= dt * w * 1.4; if (f.st === "pulse") { const k = f.front; fx.line(a1.copy(f.p).addScaledVector(f.U, 7), a2.copy(a1).addScaledVector(f.U, 0.5), 5 + 9 * k, 5 + 9 * k, 1.2 * k, 0.4 * k, 1.9 * k); } a1.copy(f.p).addScaledVector(f.U, -6.5); fx.line(a1, a2.copy(a1).addScaledVector(f.U, -7 * rr(0.8, 1.2)), 1.2, 0.1, 1.0, 0.4, 1.7, 0); if (f.gun.off && Rn() < dt * 14) spark(a1.copy(f.p).addScaledVector(f.U, 6), 4, 30, [2, 0.8, 3]); }
    else {
      const mv = f.st === "lunge" || f.st === "rush", aim = !op && (f.kind === "yuan" ? (f.st === "charge" || f.los) : f.kind === "ace" ? !f.gun.off && (f.st === "burst" || f.st === "fly" || f.st === "mis") : 0); a4.copy(f.kind === "yuan" && f.st === "charge" ? f.aim : a3.copy(P.p).sub(f.p).normalize()); const ad = (f.aimD = f.aimD || new V()).copy(a4);
      if (f.kind === "ace") { if (f.st === "lungeT" && f.lastSt !== "lungeT") o.anim.play("slash1"); if (f.st === "lungeT" && o.anim.st.move) o.anim.st.mt = Math.min(o.anim.st.mt, 0.19); if (f.st === "lunge" && f.lastSt !== "lunge") { o.anim.play(f.nl > 1 ? "slash1" : "slash2"); o.anim.st.mt = 0.12; } if (f.lastSt === "lungeT" && f.st !== "lunge" && f.st !== "lungeT") o.anim.stop(); } f.lastSt = f.st;
      pose(o, f, dt, { aim: aim ? 1 : 0, aimDir: ad, blade: f.kind === "ace" && (f.st === "lungeT" || mv || f.st === "deflect" || f.gun.off) ? 1 : 0, guard: f.st === "deflect" || (f.kind === "bi" && !op) ? 1 : 0, spread: op ? 1.2 : 0.35 + (mv ? 0.6 : 0), down: 0, dive: mv ? 1 : 0, moveRate: f.st === "lunge" ? 1.1 : 1 });
      const c = o.rig.glowColor, th = f.thr.off ? 0 : clamp(f.v.length() / 110, 0.15, 1.6) * (f.dash > 0 ? 1.8 : 1) * (mv ? 1.7 : 1), col = [c.r * 3, c.g * 3, c.b * 3]; if (th) { for (const s of [1, -1]) { jet(o, "chest", 1.42 * s, -0.7, -2.45, th, col, 1); jet(o, "wing." + (s > 0 ? "L" : "R"), 0.4 * s, 0, -1, th * 0.9, col, 0.8); jet(o, "calf." + (s > 0 ? "L" : "R"), 0, -2.4, -0.4, th * 0.6, col, 0.7); } }
      o.rig.setGlow(op ? (Math.sin(t * 34) > 0 ? 1.3 : 0.15) : 0.75 + 0.35 * f.front + (f.phase === 2 ? 0.4 : 0));
      if (o.shield) { const dn = op ? 1 : 0; f.sh = (f.sh || 0) + (dn - (f.sh || 0)) * ex(dt, 6); o.shield.visible = !f.gun.off; o.shield.position.set(7 * f.sh, HIP - 5 * f.sh, 9 - 3 * f.sh); o.shield.rotation.set(0.5 * f.sh, 0.7 * f.sh, 0.4 * f.sh); if (f.st === "rushT") { a1.copy(f.p).addScaledVector(f.F, 11); fx.line(a1, a2.copy(a1).addScaledVector(f.F, 0.5), 6 + 10 * f.front, 6 + 10 * f.front, 2.4 * f.front, 1.0 * f.front, 0.2); } }
      if (f.st === "deflect" || f.st === "lungeT") { const B = o.rig.bones.blade; B.localToWorld(a1.set(0, 0, 0)); B.localToWorld(a2.set(0, -6.2, 0)); fx.line(a1, a2, 0.9, 0.7, 5, 1.2, 0.5); if (f.st === "deflect" && Rn() < dt * 40) fx.emit(f.p.x + f.F.x * 8 + rr(-6, 6), f.p.y + rr(-7, 7), f.p.z + f.F.z * 8 + rr(-6, 6), 0, 0, 0, 0.22, 0.6, 4, T.STAR, 3.4, 0.9, 0.4); }
      else if (mv && f.kind === "ace") { const B = o.rig.bones.blade; B.localToWorld(a1.set(0, 0, 0)); B.localToWorld(a2.set(0, -6.2, 0)); fx.line(a1, a2, 1.2, 0.9, 6, 1.4, 0.5); }
      if (f.thr.off && Rn() < dt * 16) { a1.copy(f.p).addScaledVector(f.F, -4).addScaledVector(f.U, 4); spark(a1, 3, 26, [4, 1.8, 0.6]); fx.emit(a1.x, a1.y, a1.z, f.v.x * 0.5, f.v.y * 0.5, f.v.z * 0.5, 1.2, 1.4, 5, T.SMOKE, 0.12, 0.11, 0.12, { drag: 1 }); }
      if (f.kind !== "bi" && f.gun.off && Rn() < dt * 9) { a1.copy(f.p).addScaledVector(f.X, -3.4).addScaledVector(f.F, 2); spark(a1, 3, 22, [4, 1.8, 0.6]); }
      o.rig.shared.uFlash.value = f.flash > 0.4 ? 0.35 : 0;
    }
    if (op && Rn() < dt * 26) { a1.copy(f.p).addScaledVector(f.F, 2).addScaledVector(f.U, rr(-3, 7)); a2.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); fx.emit(a1.x, a1.y, a1.z, a2.x * 16 + f.v.x, a2.y * 16 + f.v.y, a2.z * 16 + f.v.z, 0.7, 1, 4.6, T.MIST, 1.2, 1.1, 1.1, { drag: 2 }); }
    if (f.st === "charge") { const L = f.locked, B = o.gun; B.localToWorld(a1.set(0, 0.62, 22.5)); a2.copy(a1).addScaledVector(f.aim, 1300); const h = S.W.seg(a1, a2); if (h <= 1) a2.lerpVectors(a1, a2, h); const k = L ? 1 : 0.35 + 0.4 * f.front; fx.line(a1, a2, L ? 0.75 : 0.28, L ? 0.75 : 0.28, 5 * k, 0.5 * k, 0.9 * k, 0); fx.line(a1, a3.copy(a1).addScaledVector(f.aim, 0.5), 1 + 5 * f.front, 1 + 5 * f.front, 3 * k, 0.5 * k, 1 * k); }
  }

  function drawJet(dt, t) {
    jbank += (clamp(-P.v.dot(P.X) * 0.006, -0.9, 0.9) - jbank) * ex(dt, 5); jroll = P.rollT > 0 ? (1 - P.rollT / 0.5) * 6.283 * (P.rollS || 1) : 0; basis(P.F, P.X, P.U, q1); q1.multiply(q2.setFromAxisAngle(a1.set(0, 0, 1), jbank + jroll)); pj.group.quaternion.copy(q1); pj.group.position.copy(P.p); const k = clamp((jm - 0.5) * 2, 0.05, 1); pj.group.scale.setScalar(1.25 * k);
    const sp = P.v.length(), c = pj.glowColor, w = P.boost ? 2.2 : 1.3; for (const s of [1, -1]) { a1.set(s * 2.2, 0.2, -10.5).applyQuaternion(q1).add(P.p); a2.copy(a1).addScaledVector(P.F, -(7 + sp * (P.boost ? 0.12 : 0.06)) * rr(0.85, 1.15)); fx.line(a1, a2, w, 0.15, c.r * 2 + 0.6, c.g * 2 + 1.2, c.b * 2 + 1.4, 0); a1.set(s * 11, 0, -4).applyQuaternion(q1).add(P.p); if (sp > 200) fx.line(a1, a2.copy(a1).addScaledVector(P.v, -0.07), 0.25, 0.02, 0.5, 0.8, 0.9, 0); }
    for (let i = 0; i < 14; i++) fx.setPlume(i, M, 0, 0, 0); fx.bladeOn = false; pj.setGlow(P.over > 0 ? 0.2 : P.boost ? 1.6 : 1); near = 0;
  }
  function drawPlayer(dt, t) {
    jm += ((P.jet ? 1 : 0) - jm) * ex(dt, 11); if (Math.abs(jm - (P.jet ? 1 : 0)) < 0.01) jm = P.jet ? 1 : 0; const isJ = jm >= 0.5; pj.group.visible = isJ; me.rig.group.visible = !isJ; if (isJ) return drawJet(dt, t); me.rig.group.scale.setScalar(clamp(1 - jm * 1.5, 0.25, 1));
    const o = me, st = o.anim.st, E = P.exec, slash = P.mel || E, bo = P.boost && !P.mel; const aim = !slash && !P.guard && P.over <= 0 ? 1 : 0; const dir = (P.vd = P.vd || new V()); if (P.hasLead) dir.copy(P.lead).sub(P.p).normalize(); else dir.copy(P.F); // 自动跟枪时枪口指着目标
    pose(o, P, dt, { aim: aim && (P.noise > 0 || P.charge > 0 || !bo) ? 1 : 0, aimDir: dir, blade: slash ? 1 : 0, guard: P.guard ? 1 : 0, spread: P.over > 0 || P.vent > 0 ? 1.3 : bo ? 0.9 : 0.35, dive: bo && P.noise <= 0 && !P.charge ? 1 : 0, moveRate: 1.15 });
    let push = P.over > 0 ? 0.12 : P.dashT > 0 ? 1.5 : P.boost ? 1.2 : clamp(P.speed / 110, 0.18, 0.72); NZ.forEach((n, i) => { const k = n.w[0] ? push * n.w[0] : P.dashT > 0 && P.dd ? clamp(-n.x * P.dd.dot(P.X), 0, 1) * 1.3 : 0; n.k += (k - n.k) * ex(dt, k > n.k ? 26 : 9); if (n.k > 0.03 && i < 14) { M.multiplyMatrices(n.b.matrixWorld, n.m); fx.setPlume(i, M, n.r * 1.25, n.l * (0.5 + 0.9 * n.k), n.k); } else if (i < 14) fx.setPlume(i, M, 0, 0, 0); });
    const B = o.rig.bones.blade; fx.bladeOn = !!slash; if (slash) { B.localToWorld(a1.set(0, -0.6, 0)); B.localToWorld(a2.set(0, -6.4, 0)); fx.bladePush(a1, a2, P.p); fx.line(a1, a2, 0.95, 0.6, 1.4, 4.0, 5.2); }
    if (P.charge > 0) { muzzle(a1); const k = P.charge; fx.line(a1, a2.copy(a1).addScaledVector(dir, 0.6), 0.8 + 3.4 * k, 0.8 + 3.4 * k, 1.2 * k, 3.2 * k, 4.6 * k); if (k >= 1) { a2.copy(a1).addScaledVector(dir, 900); fx.line(a1, a2, 0.14, 0.14, 0.5, 1.4, 1.9, 0); } }
    if (P.over > 0 || P.vent > 0) for (let i = 0; i < 2; i++) if (Rn() < dt * 50) { const s = Rn() < 0.5 ? 1 : -1; a1.copy(P.p).addScaledVector(P.X, 4 * s).addScaledVector(P.U, rr(1, 6)); fx.emit(a1.x, a1.y, a1.z, P.v.x * 0.7 + P.X.x * s * 32, P.v.y * 0.7 + rr(4, 14), P.v.z * 0.7 + P.X.z * s * 32, 0.6, 0.9, 5, T.MIST, 1.3, 1.25, 1.25, { drag: 2.4 }); }
    if (P.guard) { const k = P.guardT < 0.24 ? 1 : 0.35; a1.copy(P.p).addScaledVector(P.F, 9); fx.line(a1, a2.copy(a1).addScaledVector(P.F, 0.4), 11, 11, 0.25 * k, 0.75 * k, 1.0 * k); if (Rn() < dt * 30) fx.emit(a1.x, a1.y, a1.z, P.v.x, P.v.y, P.v.z, 0.25, 8, 11, T.RING, 0.4, 1.2, 1.6); }
    o.rig.setGlow(P.over > 0 ? (Math.sin(t * 30) > 0 ? 0.6 : 0.05) : P.buff > 0 ? 1.9 : 0.8 + P.heat * 0.004); near = 0;
  }
  const muzzle = (out) => me.rig.bones.rifle.localToWorld(out.set(...((me.rig.ext && me.rig.ext.muzzle) || [0, 0.3, 8.5])));

  function drawOrd(dt) {
    const gc = me.rig.glowColor; for (const s of S.shots) { const L = s.rail ? 60 : s.own === "P" ? 15 : s.big ? 9 : 10; a1.copy(s.v).normalize(); a2.copy(s.p).addScaledVector(a1, -Math.min(L, s.t * s.v.length() + 1)); if (s.rail) fx.line(a2, s.p, 0.5, 2.4, 2.4, 5.4, 7); else if (s.bomb) { fx.line(a2, s.p, 2.4, 1.2, 5, 3, 1, 0); fx.emit(s.p.x, s.p.y, s.p.z, 0, 0, 0, 0.5, 2.5, 7, T.SMOKE, 0.5, 0.4, 0.3); } else if (s.own === "A") fx.line(a2, s.p, s.big ? 0.8 : 0.4, s.big ? 1.4 : 0.8, s.big ? 4.5 : 1.2, s.big ? 2.6 : 3.4, s.big ? 1.0 : 3.0); else if (s.own === "P") fx.line(a2, s.p, 0.35, 0.8, 0.5 + gc.r * 3.4, 0.6 + gc.g * 3.4, 0.7 + gc.b * 3.4); else fx.line(a2, s.p, s.big ? 1.4 : 0.6, s.big ? 2.2 : 1.15, 5, s.refl ? 3 : 1.5, s.refl ? 1.4 : 0.35); }
    for (const m of S.missiles) { if (m.delay > 0) continue; const h = (m.h = m.h || []); m.hT = (m.hT || 0) - dt; if (m.hT <= 0) { h.unshift(m.p.clone()); if (h.length > 13) h.pop(); m.hT = 0.028; } const P1 = m.own === "P", c = P1 ? (m.emp ? [1.0, 0.6, 2.4] : [0.7, 1.7, 2.4]) : [2.6, 0.8, 0.25]; let p = m.p; for (let i = 0; i < h.length; i++) { const k = 1 - i / h.length; fx.line(h[i], p, 0.75 * k * k + 0.08, 0.8 * k, c[0] * k * k, c[1] * k * k, c[2] * k * k, 0); p = h[i]; } a1.copy(m.v).normalize(); fx.line(m.p, a2.copy(m.p).addScaledVector(a1, 2.6), 0.9, 0.5, 5, 4.6, 4.0); if (Rn() < dt * 16) fx.emit(m.p.x, m.p.y, m.p.z, 0, 0, 0, 0.7, 0.6, 2.6, T.SMOKE, 0.3, 0.3, 0.34); }
    for (const f of S.flares) { const k = 1 - f.t / 2.6; fx.line(f.p, a1.copy(f.p).addScaledVector(f.v, 0.05), 2.4 * k + 0.3, 1.2 * k, 7 * k, 4.6 * k, 2 * k); if (Rn() < dt * 20) fx.emit(f.p.x, f.p.y, f.p.z, 0, 0, 0, 0.8, 0.8, 3, T.SMOKE, 0.5, 0.45, 0.4); }
    for (let i = beams.length - 1; i >= 0; i--) { const b = beams[i]; b.t += dt; const k = 1 - b.t / b.d; if (k <= 0) { beams.splice(i, 1); continue; } fx.line(b.a, b.b, b.w * k, b.w * k, b.c[0] * k, b.c[1] * k, b.c[2] * k, 0); fx.line(b.a, b.b, b.w * 0.35 * k, b.w * 0.35 * k, 9 * k, 7 * k, 7 * k, 0); }
    for (let i = D.length - 1; i >= 0; i--) { const d = D[i]; if (!d.on) continue; d.t += dt; d.v.multiplyScalar(Math.exp(-dt * 0.35)); d.p.addScaledVector(d.v, dt); d.r.addScaledVector(d.a, dt); const s = d.s * clamp((7 - d.t) * 0.7, 0, 1); if (s <= 0) { d.on = 0; deb.setMatrixAt(i, Z); continue; } deb.setMatrixAt(i, M2.compose(d.p, dq.setFromEuler(de.set(d.r.x, d.r.y, d.r.z)), a1.set(s, s, s))); } deb.instanceMatrix.needsUpdate = true;
  }
  function drawWrecks(dt, t) { for (const w of S.wrecks) { const o = w.vis; if (!o) continue; o.spin = (o.spin || 0) + dt; o.rig.group.quaternion.multiply(q1.setFromAxisAngle(a1.set(0.5, 0.3, 0.8).normalize(), dt * 0.22)); a1.set(0, o.jam ? 0 : HIP, 0).applyQuaternion(o.rig.group.quaternion); o.rig.group.position.copy(w.p).sub(a1); if (Rn() < dt * (w.t < 6 ? 7 : 1.5)) { a1.copy(w.p).add(a2.set(rr(-4, 4), rr(-6, 6), rr(-4, 4))); spark(a1, 3, 20, [4, 2, 0.8]); fx.emit(a1.x, a1.y, a1.z, 0, 0, 0, 1.6, 1.5, 6, T.SMOKE, 0.1, 0.1, 0.11); } } }

  /** 镜头：方向和准星完全一致；位置带一点滞后；碰到石头就收近 */
  function cam(dt, raw, extra) {
    const E = P.exec; if (E) { const f = E.f, k = clamp(E.t / 1.25, 0, 1); a1.copy(P.F); a2.crossVectors(a1, a3.set(0, 1, 0)).normalize(); const an = lerp(-0.4, 1.5, k); a3.copy(f.p).addScaledVector(a2, Math.cos(an) * 44).addScaledVector(a1, -Math.sin(an) * 34 + 6).addScaledVector(P.U, 5 - 8 * k); if (S.W.push(a3, 4) > 0) a3.addScaledVector(P.U, 6); camP.lerp(a3, ex(raw, E.t < 0.2 ? 9 : 14)); camera.position.copy(camP); a1.lerpVectors(P.p, f.p, 0.6); M.lookAt(camera.position, a1, P.U); camQ.setFromRotationMatrix(M); camera.quaternion.slerp(camQ, ex(raw, 16)); fov += (46 - fov) * ex(raw, 8); }
    else {
      S.camPos(a1, P.zoom); const lagV = a2.copy(P.v).multiplyScalar(P.boost || P.dashT > 0 ? -0.055 : -0.03); a1.add(lagV); if (!camInit) { camP.copy(a1); camInit = 1; } a3.copy(a1).sub(P.p); camP.sub(P.prevP || P.p).add(P.p); camP.lerp(a1, ex(raw, 13)); (P.prevP = P.prevP || new V()).copy(P.p);
      a2.copy(P.p).addScaledVector(P.U, 6); a3.copy(camP); const h = S.W.seg(a2, a3, 2.6); if (h <= 1) a3.lerpVectors(a2, a3, Math.max(0.16, h * 0.96)); camera.position.copy(a3);
      a1.copy(P.F).negate(); a2.copy(P.X).negate(); M.makeBasis(a2, P.U, a1); camera.quaternion.setFromRotationMatrix(M); roll += (clamp(P.v.dot(P.X) * 0.00055, -0.085, 0.085) - roll) * ex(raw, 3.5); camera.quaternion.multiply(q1.setFromAxisAngle(a1.set(0, 0, 1), roll));
      const tf = P.jet ? (P.boost ? 80 : 68) : P.zoom ? 34 : 58 + (P.dashT > 0 ? 12 : P.boost ? 8 : 0); fov += (tf - fov) * ex(raw, P.dashT > 0 ? 16 : 8);
    }
    if (extra) extra(camera, raw);
    shake *= Math.exp(-raw * 7); if (shake > 0.004) { camera.rotateX(rr(-1, 1) * shake * 0.02); camera.rotateY(rr(-1, 1) * shake * 0.02); camera.position.add(a1.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(shake * 0.5)); }
    camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); me.rig.group.visible = E || camera.position.distanceTo(P.p) > 13;
  }

  const api = {
    bind(sim) { S = sim; P = sim.P; },
    fx, me, light, boom, spark, get shake() { return shake; }, addShake(k) { shake = Math.min(2.2, shake + k); }, muzzle, jam, foeRig,
    reset() { if (ranRig) { ranRig.rig.group.visible = false; ranRig.anim.reset(); } for (const k in foeRig) foeRig[k].rig.group.visible = false; jam.G.visible = false; for (const w of S.wrecks) w.vis = null; later.length = 0; beams.length = 0; camInit = 0; P.prevP = null; me.anim.reset(); fx.bladeClear(); for (const d of D) d.on = 0; for (let i = 0; i < DN; i++) deb.setMatrixAt(i, Z); },
    /** 内核事件 → 特效（声音和界面在 main.js） */
    on(e) {
      const g = me.rig.glowColor; switch (e.t) {
        case "form": boom(P.p, 0.5, { fire: 0 }); fx.flash(P.p, [0.4, 1, 0.9], 30, 0.2, 0.5); if (e.strike) shake += 0.3; break; case "roll": for (let i = 0; i < 10; i++) fx.emit(P.p.x, P.p.y, P.p.z, P.v.x * 0.6 + rr(-30, 30), P.v.y * 0.6 + rr(-30, 30), P.v.z * 0.6 + rr(-30, 30), 0.5, 1.2, 5, T.MIST, 0.6, 1.3, 1.3, { drag: 2 }); break;
        case "blast": boom(e.p, 2.6, { fire: 1 }); fx.flash(e.p, [1.6, 1.1, 0.5], 220, 0.4, 3); for (let i = 0; i < 3; i++) fx.emit(e.p.x, e.p.y, e.p.z, 0, 0, 0, 0.5 + i * 0.12, 10, 60 + i * 26, T.RING, 2.2, 1.5, 0.7); shake += clamp(1.4 - e.p.distanceTo(P.p) / 300, 0.2, 1.2); break;
        case "shot": if (e.gun === "jet") { fx.emit(e.p.x, e.p.y, e.p.z, P.v.x, P.v.y, P.v.z, 0.06, 2.2, 1, T.STAR, 2, 4, 4); break; } muzzle(a1); fx.emit(a1.x, a1.y, a1.z, P.v.x, P.v.y, P.v.z, 0.07, e.gun === "pulse" ? 2.4 : 6, 1, T.STAR, 1 + g.r * 4, 1 + g.g * 4, 1 + g.b * 4); fx.flash(a1, [g.r * 0.7 + 0.2, g.g * 0.7 + 0.2, g.b * 0.7 + 0.2], 26, 0.1, e.gun === "pulse" ? 0.35 : 1); me.anim.recoil(e.gun === "pulse" ? 0.8 : 2.4); if (e.gun !== "pulse") shake += e.gun === "rail" ? 0.5 * e.k : 0.22; break;
        case "eshot": fx.emit(e.p.x, e.p.y, e.p.z, 0, 0, 0, 0.09, 3.2, 1, T.STAR, 5, 1.6, 0.5); break;
        case "dmg": if (e.kind !== "melee" || e.shield) fx.emit(e.p.x, e.p.y, e.p.z, 0, 0, 0, 0.1, e.crit ? 5 : e.weak ? 1.4 : 2.6, 1, T.STAR, e.weak ? 2 : 3, e.weak ? 1.6 : 2.6, e.weak ? 1.2 : 1.6); spark(e.p, e.crit ? 10 : e.weak ? 3 : 5, e.weak ? 60 : 44, e.weak ? [3, 2.6, 2] : [4.4, 2.2, 0.8], null, 0.4); break;
        case "spark": spark(e.p, 4, 34, [3, 2.2, 1.4], e.n, 0.35); fx.emit(e.p.x, e.p.y, e.p.z, e.n.x * 6, e.n.y * 6, e.n.z * 6, 0.9, 0.8, 4, T.SMOKE, 0.4, 0.37, 0.34, { drag: 2 }); break;
        case "deflect": fx.emit(e.p.x, e.p.y, e.p.z, 0, 0, 0, 0.14, 4.4, 1, T.STAR, 5, 1.8, 0.8); spark(e.p, 5, 70, [5, 2, 0.8], null, 0.4); break;
        case "pop": boom(e.p, e.emp ? 0.7 : 0.55, { fire: 0.5, col: e.emp ? [0.7, 0.3, 1.6] : undefined }); break;
        case "break": boom(e.p, 1.15); debris(e.p, 14, 46, 1.2, e.f.v); shake += 0.6; if (e.f.vis) { const B = e.f.vis.rig.bones; if (B && e.q.id === "thr") for (const s of ["L", "R"]) B["wing." + s].scale.setScalar(0.001); if (B && e.f.kind === "ace" && e.q.id === "gun") B.rifle.scale.setScalar(0.001); if (e.f.vis.gun && e.q.id === "gun") e.f.vis.gun.visible = false; } break;
        case "kill": { const f = e.f; if (f.T.small) { boom(f.p, f.kind === "wing" ? 1.0 : 0.75, { fire: 0.7, v: f.v }); debris(f.p, 4, 40, 0.7, f.v); break; } boom(f.p, 1.9, { v: f.v }); debris(f.p, 26, 52, 1.6, f.v); shake += 1.1; fin.uRadial.value = 0.9; const w = S.wrecks[S.wrecks.length - 1]; if (w && f.vis) { w.vis = f.vis; f.vis.rig.setGlow(0.0); } for (let i = 1; i < 4; i++) later.push({ t: i * 0.22, fn: () => boom(a1.copy(f.p).add(a2.set(rr(-6, 6), rr(-7, 7), rr(-6, 6))).clone(), 0.9) }); break; }
        case "ashot": fx.emit(e.p.x, e.p.y, e.p.z, 0, 0, 0, 0.07, e.big ? 4 : 2, 1, T.STAR, e.big ? 5 : 1.5, 3, e.big ? 1.2 : 3.4); break;
        case "flak": { a1.copy(e.from).sub(e.p); const L = a1.length(); a1.divideScalar(L || 1); const from = e.p.clone().addScaledVector(a1, Math.min(L, 1400)); beams.push({ a: from, b: e.p.clone(), t: 0, d: 0.22, w: 1.3, c: [5, 3.4, 1.6] }); boom(e.p, 0.6, { fire: 0.5 }); break; }
        case "snipe": beams.push({ a: e.a, b: e.b, t: 0, d: 0.42, w: 4.2, c: [6, 0.9, 1.5] }); boom(e.b, 1.1, { fire: 0.6 }); fx.flash(e.a, [3, 0.6, 0.9], 60, 0.4, 1.4); shake += 0.5; break;
        case "parry": fx.emit(e.p.x, e.p.y, e.p.z, 0, 0, 0, 0.35, 10, 26, T.STAR, 3, 6, 7); fx.emit(e.p.x, e.p.y, e.p.z, 0, 0, 0, 0.45, 3, 30, T.RING, 1.4, 3.4, 4.4); spark(e.p, 26, 110, [2, 4, 5], null, 0.6); shake += 0.5; fin.uImpact.value = e.kind === "bolt" ? 0 : 1; break;
        case "clash": fx.emit(e.p.x, e.p.y, e.p.z, 0, 0, 0, 0.3, 9, 20, T.STAR, 7, 4, 2); spark(e.p, 24, 90, [5, 3, 1.2]); shake += 0.7; break;
        case "block": fx.emit(e.p.x, e.p.y, e.p.z, 0, 0, 0, 0.2, 5, 9, T.RING, 0.8, 2, 2.6); break;
        case "dash": { a1.copy(P.p); for (let i = 0; i < 6; i++) fx.emit(a1.x + rr(-3, 3), a1.y + rr(-5, 5), a1.z + rr(-3, 3), -e.d.x * rr(20, 60), -e.d.y * rr(20, 60), -e.d.z * rr(20, 60), 0.4, 1.2, 4, T.MIST, 0.7, 1.4, 1.9, { drag: 2 }); shake += 0.14; break; }
        case "fdash": { const f = e.f; for (let i = 0; i < 5; i++) fx.emit(f.p.x + rr(-3, 3), f.p.y + rr(-5, 5), f.p.z + rr(-3, 3), 0, 0, 0, 0.45, 2, 6, T.MIST, 2, 0.6, 0.35); break; }
        case "slash": me.anim.play(["slash1", "slash2", "slash3"][e.n]); break;
        case "cut": { const c = [0.8 + g.r * 2, 0.8 + g.g * 3, 0.8 + g.b * 3]; fx.emit(e.p.x, e.p.y, e.p.z, 0, 0, 0, 0.22, 9, 18, T.STAR, ...c.map((x) => x * 1.6)); spark(e.p, 24, 90, [4.5, 2.6, 1], e.d, 0.6); shake += e.n === 2 ? 0.8 : 0.45; fin.uRadial.value = Math.max(fin.uRadial.value, 0.5); break; }
        case "exec": me.anim.play("iai"); me.anim.st.mt = 0; shake += 0.3; break;
        case "execHit": fin.uImpact.value = 1.2; shake += 1.4; me.anim.play("slash2"); me.anim.st.mt = 0.2; a1.copy(P.F); a2.crossVectors(a1, a3.set(0, 1, 0)).normalize().addScaledVector(P.U, 0.6).normalize(); beams.push({ a: e.p.clone().addScaledVector(a2, -90), b: e.p.clone().addScaledVector(a2, 90), t: 0, d: 0.5, w: 2.4, c: [2, 5, 6.4] }); spark(e.p, 40, 130, [2.4, 4.4, 5], null, 0.7); break;
        case "pulse": fx.ball(e.p, 10, e.r, 0.6, [0.9, 0.3, 1.5], 0.8); fx.emit(e.p.x, e.p.y, e.p.z, 0, 0, 0, 0.6, 10, 60, T.STAR, 1.6, 0.5, 2.6); break;
        case "emp": fx.ball(e.p, 3, 34, 0.4, [0.8, 0.5, 2], 0.9); break;
        case "vent": if (e.good) { fx.emit(P.p.x, P.p.y + 2, P.p.z, P.v.x, P.v.y, P.v.z, 0.3, 4, 15, T.RING, 0.5, 1.7, 2.2); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; fx.emit(P.p.x, P.p.y + 3, P.p.z, P.v.x + Math.cos(a) * 50, P.v.y + rr(-8, 14), P.v.z + Math.sin(a) * 50, 0.6, 1.0, 4.4, T.MIST, 0.6, 1.0, 1.2, { drag: 2.2 }); } } break;
        case "crash": boom(e.p, 0.9, { fire: 0.4 }); debris(e.p, 10, 34); shake += 0.4; break;
        case "hurt": shake += clamp(e.d / 160, 0.12, 1.2); a1.copy(P.p); if (e.d > 60) boom(a1, 0.5, { fire: 0.4 }); else spark(a1, 8, 40, [4, 2, 0.8]); me.anim.hurt(clamp(e.d / 100, 0.3, 1.4), 0, 1); fin.uCA.value = clamp(0.2 + e.d / 130, 0, 1.3); fin.uHurt.value = clamp(0.3 + e.d / 300, 0, 1); break;
        case "bump": shake += 0.3 * e.k; spark(e.p, 8, 30, [3, 2.2, 1.4]); break;
        case "phase2": { const p = e.f.p; fx.ball(p, 4, 70, 0.8, [1.6, 0.3, 0.2], 1); boom(p, 1.4); fin.uImpact.value = 1; shake += 1; for (let i = 0; i < 40; i++) { a4.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); fx.emit(p.x, p.y, p.z, a4.x * 70, a4.y * 70, a4.z * 70, 1, 1.4, 5, T.SMOKE, 0.5, 0.08, 0.05, { drag: 1.6 }); } break; }
      }
    },
    update(dt, raw, t, extra) {
      fx.lineReset(); for (const k in swarm) swarm[k].m.count = 0; for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) { later[i].fn(); later.splice(i, 1); }
      cam(dt, raw, extra); drawPlayer(dt, t); for (const f of S.foes) drawFoe(f, dt, t); jets.count = 0; if (ranRig) ranRig.rig.group.visible = false; for (const a of S.allies) drawAlly(a, dt, t); jets.visible = jets.count > 0; jets.instanceMatrix.needsUpdate = true; drawWrecks(dt, t); drawOrd(dt); for (const k in swarm) { swarm[k].m.visible = swarm[k].m.count > 0; swarm[k].m.instanceMatrix.needsUpdate = true; }
      sun.target.position.copy(P.p); sun.position.copy(P.p).addScaledVector(api.sunDir, 90); fx.update(dt, t);
    }, sunDir: new V(0, 1, 0),
  };
  return api;
}
