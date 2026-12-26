/*
 * 武器的样子：三把枪都是单独造型、会动的（枪机后坐、轨道张开、弹筒转动），神级多一圈悬浮晶片；
 * 还有肩炮、发射巢、导弹实体，以及弹道、枪口、命中的光效。全部用代码造型，原创。
 */
import * as THREE from "three";
import { Kit3 } from "../../js/arms.js";
import { outfit, GRIP2, BEND, HOLD, FORM } from "../../js/firepower.js";

const V = THREE.Vector3, Rn = Math.random, rr = (a, b) => a + (b - a) * Rn(), clamp = (x, a, b) => (x < a ? a : x > b ? b : x), ex = (dt, k) => 1 - Math.exp(-dt * k);
const DK = [0.05, 0.055, 0.065], GM = [0.17, 0.185, 0.21], WH = [0.50, 0.545, 0.60], GD = [0.74, 0.47, 0.13], OR = [0.75, 0.26, 0.04], ON = [1, 1, 1], CO = [0.36, 0.17, 0.08];
const G1 = { glow: true, c: 0.12 };

/** 每把枪：still 不动的部分；moving 会动的部分，各有名字；mz 枪口 */
const GUNS = {
  pulse: { mz: [0, 0.42, 13.4], still(k) {
    k.loft([[-4.6, 0.5, 1.0, 0, -0.35], [-3.2, 0.8, 1.5, 0, -0.1], [-1.4, 0.9, 1.3, 0, 0.25]], WH).loft([[-4.8, 0.62, 1.2, 0, -0.38], [-4.4, 0.62, 1.2, 0, -0.36]], DK)
      .loft([[-1.8, 1.05, 1.5, 0, 0.3], [2.2, 1.2, 1.7, 0, 0.42], [4.0, 0.95, 1.35, 0, 0.42]], GM).loft([[-0.35, 0.5, 0.8, 0, -1.1], [0.4, 0.5, 0.8, 0, -0.95]], DK)
      .loft([[1.4, 0.62, 2.0, 0, -1.2], [2.6, 0.62, 1.7, 0.0, -1.1]], WH).loft([[-1.0, 0.5, 0.42, 0, 1.45], [1.6, 0.6, 0.62, 0, 1.55], [2.0, 0.42, 0.42, 0, 1.55]], DK)
      .loft([[4.0, 0.9, 0.5, 0, 1.02], [9.6, 0.62, 0.3, 0, 0.98]], WH, { c: 0.2 }).loft([[4.0, 0.9, 0.5, 0, -0.18], [8.4, 0.62, 0.3, 0, -0.12]], WH, { c: 0.2 })
      .loft([[3.6, 0.5, 0.5, 0, 0.42], [12.2, 0.42, 0.42, 0, 0.42]], DK, { c: 0.4 });
    for (let i = 0; i < 6; i++) k.loft([[4.5 + i * 0.85, 0.98 - i * 0.05, 0.98 - i * 0.05, 0, 0.42], [4.8 + i * 0.85, 0.98 - i * 0.05, 0.98 - i * 0.05, 0, 0.42]], i % 3 ? GM : OR, { c: 0.4 });
    for (const s of [1, -1]) { k.loft([[-1.4, 0.1, 0.55, 0.58 * s, 0.7], [2.0, 0.12, 0.75, 0.64 * s, 0.8], [3.8, 0.08, 0.3, 0.5 * s, 0.7]], WH, { c: 0.15 }).loft([[-1.0, 0.06, 0.12, 0.62 * s, 0.22], [2.1, 0.06, 0.12, 0.68 * s, 0.3]], ON, G1).loft([[1.6, 0.06, 0.8, 0.34 * s, -1.2], [2.3, 0.06, 0.7, 0.34 * s, -1.15]], ON, G1).loft([[11.6, 0.14, 0.5, 0.34 * s, 0.42], [13.4, 0.1, 0.2, 0.42 * s, 0.42]], GM, { c: 0.1 }); }
    for (const s of [1, -1]) k.loft([[11.6, 0.5, 0.14, 0, 0.42 + 0.34 * s], [13.4, 0.2, 0.1, 0, 0.42 + 0.42 * s]], GM, { c: 0.1 });
    k.loft([[1.75, 0.34, 0.26, 0, 1.56], [2.06, 0.34, 0.26, 0, 1.56]], ON, G1).loft([[11.9, 0.3, 0.3, 0, 0.42], [12.3, 0.3, 0.3, 0, 0.42]], ON, { glow: true, c: 0.4 }); },
    move: { slide(k) { k.loft([[-0.8, 0.7, 0.36, 0, 1.16], [3.4, 0.62, 0.34, 0, 1.2]], OR, { c: 0.2 }).loft([[-0.2, 0.74, 0.1, 0, 1.2], [0.1, 0.74, 0.1, 0, 1.2]], DK); } } },
  rail: { mz: [0, 0.42, 17.2], still(k) {
    k.loft([[-5.0, 0.6, 1.3, 0, -0.2], [-3.4, 1.0, 1.8, 0, 0.0], [-1.2, 1.2, 1.7, 0, 0.3]], WH).loft([[-5.3, 0.7, 1.5, 0, -0.22], [-4.9, 0.7, 1.5, 0, -0.22]], DK)
      .loft([[-1.4, 1.35, 1.8, 0, 0.35], [3.6, 1.5, 2.1, 0, 0.42], [4.6, 1.1, 1.6, 0, 0.42]], GM).loft([[-0.35, 0.5, 0.8, 0, -1.15], [0.4, 0.5, 0.8, 0, -1.0]], DK)
      .loft([[-0.4, 0.42, 0.5, 0, 1.6], [2.8, 0.5, 0.7, 0, 1.8], [3.3, 0.36, 0.5, 0, 1.8]], DK).loft([[3.0, 0.36, 0.3, 0, 1.8], [3.36, 0.36, 0.3, 0, 1.8]], ON, G1);
    for (const s of [1, -1]) k.loft([[-1.0, 0.1, 0.8, 0.72 * s, 0.6], [3.2, 0.14, 1.1, 0.8 * s, 0.7], [5.4, 0.06, 0.4, 0.6 * s, 0.7]], WH, { c: 0.15 }).loft([[-0.6, 0.06, 0.14, 0.76 * s, -0.1], [3.4, 0.06, 0.14, 0.82 * s, -0.1]], ON, G1).loft([[0.4, 0.5, 0.5, 0.72 * s, -0.7], [2.8, 0.5, 0.5, 0.72 * s, -0.7]], CO, { c: 0.42 }); },
    move: {
      up(k) { k.loft([[4.2, 0.95, 0.55, 0, 1.12], [11, 0.8, 0.5, 0, 1.12], [17.2, 0.3, 0.2, 0, 0.98]], WH, { c: 0.18 }).loft([[4.2, 0.55, 0.3, 0, 0.8], [16.6, 0.3, 0.2, 0, 0.82]], DK).loft([[5.0, 0.4, 0.1, 0, 0.66], [16.4, 0.2, 0.08, 0, 0.72]], ON, G1).loft([[7.2, 1.0, 0.14, 0, 1.42], [10.6, 0.8, 0.1, 0, 1.4]], OR, { c: 0.1 }); },
      dn(k) { k.loft([[4.2, 0.95, 0.55, 0, -0.28], [11, 0.8, 0.5, 0, -0.28], [15.6, 0.3, 0.2, 0, -0.14]], WH, { c: 0.18 }).loft([[4.2, 0.55, 0.3, 0, 0.04], [15.2, 0.3, 0.2, 0, 0.02]], DK).loft([[5.0, 0.4, 0.1, 0, 0.18], [15.0, 0.2, 0.08, 0, 0.12]], ON, G1); },
      coil(k) { for (let i = 0; i < 5; i++) { const z = 5.6 + i * 2.0, w = 1.5 - i * 0.12; for (const s of [1, -1]) k.loft([[z, 0.2, w * 1.15, w * 0.5 * s, 0.42], [z + 0.55, 0.2, w * 1.15, w * 0.5 * s, 0.42]], i % 2 ? GM : DK).loft([[z + 0.16, 0.26, 0.5, w * 0.5 * s, 0.42], [z + 0.38, 0.26, 0.5, w * 0.5 * s, 0.42]], ON, G1); } } } },
  scatter: { mz: [0, 0.4, 10.4], still(k) {
    k.loft([[-4.2, 0.6, 1.2, 0, -0.3], [-2.8, 1.0, 1.7, 0, -0.05], [-1.0, 1.3, 1.7, 0, 0.3]], WH).loft([[-4.5, 0.7, 1.4, 0, -0.32], [-4.1, 0.7, 1.4, 0, -0.32]], DK)
      .loft([[-1.2, 1.5, 1.8, 0, 0.35], [2.6, 2.1, 2.3, 0, 0.4], [4.4, 1.9, 2.1, 0, 0.4]], GM).loft([[-0.35, 0.5, 0.8, 0, -1.15], [0.4, 0.5, 0.8, 0, -1.0]], DK)
      .loft([[0.8, 1.7, 1.5, 0, -1.3], [3.2, 1.7, 1.5, 0, -1.3]], DK, { c: 0.42 }).loft([[1.2, 1.78, 0.3, 0, -1.3], [2.8, 1.78, 0.3, 0, -1.3]], ON, G1)
      .loft([[-0.6, 0.6, 0.4, 0, 1.55], [2.2, 0.7, 0.5, 0, 1.75]], OR, { c: 0.2 });
    for (const s of [1, -1]) k.loft([[-0.8, 0.12, 0.9, 0.86 * s, 0.6], [3.0, 0.16, 1.3, 1.12 * s, 0.6], [5.6, 0.06, 0.5, 1.02 * s, 0.5]], WH, { c: 0.15 }).loft([[0.0, 0.06, 0.14, 0.98 * s, -0.3], [3.4, 0.06, 0.14, 1.12 * s, -0.3]], ON, G1); },
    move: {
      drum(k) { for (let i = 0; i < 8; i++) { const a = i * 0.7854, x = Math.cos(a) * 0.68, y = Math.sin(a) * 0.68; k.loft([[4.0, 0.44, 0.44, x, y], [9.6, 0.4, 0.4, x, y]], i % 2 ? DK : GM, { c: 0.4 }).loft([[9.5, 0.26, 0.26, x, y], [9.72, 0.26, 0.26, x, y]], ON, { glow: true, c: 0.4 }); } for (const [z, w] of [[5.0, 2.0], [7.0, 1.95], [8.8, 1.95]]) k.loft([[z, w, w], [z + 0.34, w, w]], z === 7 ? OR : WH, { c: 0.42 }); },
      jawU(k) { k.loft([[7.4, 1.5, 0.3, 0, 1.2], [9.4, 1.7, 0.4, 0, 1.35], [11.0, 0.8, 0.14, 0, 1.1]], WH, { c: 0.15 }).loft([[8.0, 0.8, 0.08, 0, 1.38], [10.0, 0.6, 0.08, 0, 1.5]], ON, G1); },
      jawD(k) { k.loft([[7.4, 1.5, 0.3, 0, -1.2], [9.4, 1.7, 0.4, 0, -1.35], [11.0, 0.8, 0.14, 0, -1.1]], WH, { c: 0.15 }); } } },
};
/** 神级的悬浮晶片：四片，绕着枪管 */
const shard = (k, i, z0) => { const a = i * 1.5708 + 0.7854, x = Math.cos(a) * 1.9, y = Math.sin(a) * 1.9; k.loft([[z0, 0.05, 0.05, x, y], [z0 + 1.6, 0.22, 0.6, x, y], [z0 + 4.4, 0.03, 0.04, x * 0.8, y * 0.8]], GD, { c: 0.12 }).loft([[z0 + 0.6, 0.27, 0.16, x, y], [z0 + 3.0, 0.14, 0.08, x * 0.9, y * 0.9]], ON, G1); };

export function createArsenal({ me, root, fx, tier, camera, at, fire }) { // at：这台机体的肩炮、发射巢装在哪（见 cast.js 的 VIS）
  const T = fx.T, low = tier.name === "low", a1 = new V(), a2 = new V(), a3 = new V(), a4 = new V(), u1 = new V(), u2 = new V(), q1 = new THREE.Quaternion(), M = new THREE.Matrix4(), ONE = new V(1, 1, 1);
  const B = me.rig.bones, C0 = [me.rig.glowColor.r, me.rig.glowColor.g, me.rig.glowColor.b];
  const lit = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.38, side: THREE.DoubleSide });
  lit.onBeforeCompile = (sh) => { // 板缝、铆钉、磨损：按物体坐标算，不用贴图
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOb;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOb = position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vOb; float gH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float gN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gH(i), gH(i + vec2(1, 0)), f.x), mix(gH(i + vec2(0, 1)), gH(i + vec2(1, 1)), f.x), f.y); } float gW;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      { vec3 fn = abs(normalize(cross(dFdx(vOb), dFdy(vOb)))); vec2 p = fn.x > max(fn.y, fn.z) ? vOb.zy : fn.y > fn.z ? vOb.zx : vOb.xy, c = vec2(2.3, 1.25), q = p / c, e = floor(q + 0.5), g = abs(q - e) * c, w = fwidth(p) + 0.012; float fade = 1.0 - smoothstep(0.05, 0.2, max(w.x, w.y));
        vec2 on = vec2(step(0.5, gH(vec2(e.x, floor(q.y * 0.5)))), step(0.62, gH(vec2(floor(q.x * 0.5) + 31.0, e.y)))); float s = max((1.0 - smoothstep(0.0, w.x, g.x)) * on.x, (1.0 - smoothstep(0.0, w.y, g.y)) * on.y); gW = gN(vec2(p.x * 1.1, p.y * 13.0)) * 0.4 + gN(p * 2.2 + 7.0) * 0.6;
        diffuseColor.rgb *= (0.80 + 0.34 * gW) * (1.0 - 0.66 * s * fade); }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughness + (gW - 0.5) * 0.4, 0.15, 0.9);");
  };
  const part = (fn, glow) => { const k = new Kit3(); fn(k); const G = k.build([1, 1, 1], 1); for (const m of G.children) { m.material.dispose(); m.material = m.name === "glow" ? glow : lit; m.receiveShadow = false; } return G; };
  // 去掉模型自带的那把枪（只改索引）
  { const g0 = me.rig.mesh.geometry, sk = me.rig.mesh.skeleton.bones, bi = sk.findIndex((b) => b.name === "rifle"); if (bi >= 0) { const I = g0.index.array, K = g0.attributes.skinIndex.array, out = [], g = new THREE.BufferGeometry(); for (const n in g0.attributes) g.setAttribute(n, g0.attributes[n]); for (const q of g0.groups.length ? g0.groups : [{ start: 0, count: I.length, materialIndex: 0 }]) { const s = out.length; for (let t = q.start; t < q.start + q.count; t += 3) if (K[I[t] * 4] !== bi) out.push(I[t], I[t + 1], I[t + 2]); if (g0.groups.length) g.addGroup(s, out.length - s, q.materialIndex); } g.setIndex(new THREE.BufferAttribute(new Uint32Array(out), 1)); g.boundingSphere = g0.boundingSphere; g.userData = g0.userData; me.rig.mesh.geometry = g; } }
  // 默认主武器（双枪 / 重炮 / 加特林）地面和太空共用一份；轨道炮、散华是三台通用的，也改成双手端
  const fid = FORM[me.rig.name]; if (fid) outfit(me.rig, { free: true }); const W = fid ? me.rig.gunset : null, H0 = me.rig.hold, own = () => !!W && !!cur && cur.id === "pulse";
  const guns = {}; let cur = null, key = "", rec = 0, spin = 0, jaw = 0, chg = 0, orbA = 0, orbR = 0, shotT = 9, col = C0.slice();
  const get = (id) => guns[id] || (guns[id] = (() => { const D = GUNS[id], g = new THREE.Group(), glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }), P = {}; g.add(part(D.still, glow)); for (const n in D.move) { P[n] = part(D.move[n], glow); g.add(P[n]); } const orb = part((k) => { for (let i = 0; i < 4; i++) shard(k, i, id === "scatter" ? 4.5 : 6.5); }, glow); orb.position.y = 0.42; orb.children.forEach((m) => (m.position.y = 0)); g.add(orb); if (P.drum) P.drum.position.y = 0.4; g.visible = false; if (W) g.rotation.x = BEND; if (B.rifle) B.rifle.add(g); return { id, D, g, P, orb, glow }; })());
  if (B.rifle) for (const id in GUNS) get(id); // 开局就建好，换枪时不卡

  // —— 肩炮：两侧各一门双管，按住射击时自动跟打 ——
  const wing = [], cb = B.chest, cr = me.rig.rest.chest, wg = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(C0[0] * 3, C0[1] * 3, C0[2] * 3), side: THREE.DoubleSide });
  if (cb && cr) for (const s of [1, -1]) { const g = part((k) => { k.loft([[-2.6, 0.7, 0.8], [-1.2, 1.2, 1.2], [0.8, 1.1, 1.1], [1.4, 0.8, 0.9]], WH).loft([[-1.0, 0.5, 1.4, 0, -0.9], [0.2, 0.5, 1.2, 0, -0.8]], GM).loft([[-0.8, 1.26, 0.12, 0, 0.1], [0.9, 1.16, 0.12, 0, 0.1]], ON, G1); for (const x of [-0.27, 0.27]) k.loft([[1.2, 0.34, 0.34, x, 0], [4.2, 0.26, 0.26, x, 0]], DK, { c: 0.4 }).loft([[4.0, 0.36, 0.36, x, 0], [4.6, 0.36, 0.36, x, 0]], GM, { c: 0.4 }); k.loft([[-1.6, 0.5, 0.16, 0, 0.66], [0.6, 0.4, 0.12, 0, 0.62]], OR, { c: 0.1 }); }, wg); g.position.set(s * at.wing[0] - cr.x, at.wing[1] - cr.y, at.wing[2] - cr.z); cb.add(g); wing.push({ g, z: g.position.z, k: 0, s }); }

  // —— 发射巢：平时收着，齐射时翻出来。六联管，前盖掀起 ——
  const pods = [], pg = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(4, 1.9, 0.5), side: THREE.DoubleSide }); let podK = 0;
  if (cb && cr) for (const s of [1, -1]) for (const [x, y, z, sc] of at.pods) { const g = part((k) => { k.loft([[-1.8, 1.7, 1.3], [-1.2, 2.3, 1.7], [1.3, 2.4, 1.8], [1.6, 2.2, 1.6]], [0.24, 0.255, 0.275], { c: 0.18 }).loft([[1.5, 2.0, 1.4], [1.68, 2.0, 1.4]], DK, { c: 0.1 }).loft([[-0.8, 2.46, 0.24, 0, 0], [0.9, 2.52, 0.24, 0, 0]], OR, { c: 0.1 }).loft([[1.5, 2.3, 0.12, 0, 1.25], [2.5, 2.1, 0.1, 0, 2.0]], [0.24, 0.255, 0.275], { c: 0.1 }); for (const a of [-0.62, 0, 0.62]) for (const b of [-0.34, 0.34]) k.loft([[1.62, 0.46, 0.46, a, b], [1.9, 0.46, 0.46, a, b]], GM, { c: 0.42 }).loft([[1.88, 0.3, 0.3, a, b], [1.94, 0.3, 0.3, a, b]], ON, { glow: true, c: 0.42 }); }, pg); g.position.set(s * x - cr.x, y - cr.y, z - cr.z); g.rotation.set(-0.5, s * 0.35, 0); g.visible = false; g.userData.k = sc; cb.add(g); pods.push(g); }

  // —— 导弹实体 ——
  const MN = 64, mk = new Kit3(); mk.loft([[-1.5, 0.34, 0.34], [-1.2, 0.5, 0.5], [0.9, 0.5, 0.5], [1.9, 0.06, 0.06]], WH, { c: 0.42 }).loft([[0.5, 0.54, 0.54], [0.72, 0.54, 0.54]], OR, { c: 0.42 }); for (let i = 0; i < 4; i++) mk.loft([[-1.6, 0.06, 0.5, 0, 0.42], [-0.6, 0.04, 0.1, 0, 0.28]], GM, { rot: i * 1.5708, c: 0.1 });
  const mis = new THREE.InstancedMesh(mk.build([1, 1, 1], 1).children[0].geometry, lit, MN); mis.frustumCulled = false; mis.count = 0; mis.castShadow = false; root.add(mis);

  const rails = [];
  /** 一道折线电光 */
  function zap(a, b, w, c, amp, n = 6) { a3.copy(a); u2.copy(b).sub(a); const L = u2.length(); for (let i = 1; i <= n; i++) { a4.copy(a).addScaledVector(u2, i / n); if (i < n) { const j = L * amp; a4.x += rr(-j, j); a4.y += rr(-j, j); a4.z += rr(-j, j); } fx.line(a3, a4, w, w, c[0], c[1], c[2], 0); a3.copy(a4); } }
  const side = (d) => { u1.set(0, 1, 0); if (Math.abs(d.y) > 0.9) u1.set(1, 0, 0); u1.cross(d).normalize(); u2.crossVectors(d, u1); };
  const api = {
    peek: false, zap, get podK() { return podK; }, get col() { return col; },
    muzzle: (out, n = 0) => (own() ? W.muzzle(out, n) : B.rifle && cur ? cur.g.localToWorld(out.set(...cur.D.mz)) : out.copy(me.rig.group.position)), get main() { return own() ? W : null; }, W,
    reset() { rails.length = 0; rec = chg = 0; mis.count = 0; },
    /** 每帧：换枪、机件运动、充能电弧、轨道炮余光 */
    update(S, dt, t, dir, shown) {
      const P = S.P, G = S.G, k = G.id + (G.q || 0) + (G.col || ""); if (k !== key) { key = k; if (cur) cur.g.visible = false; cur = get(G.id); cur.g.visible = !own(); if (W) { W.show(own()); me.rig.hold = own() ? H0 : { ...HOLD[fid], mode: "two", main: cur.g, grip: GRIP2[G.id] }; } cur.orb.visible = G.q === 3; const c = G.col || [C0[0] * 4.4, C0[1] * 4.4, C0[2] * 4.4]; col = c.slice(); rec = 1; if (W) { const m = 3 / Math.max(...C0, 0.01); W.tint(G.col || C0.map((q) => q * m)); } }
      if (W) { const st = me.anim.st; W.update(dt, S.P.noise > 0 && G.id === "pulse" && P.over <= 0, st.blade > 0.12 || st.guard > 0.12); fire.tick(dt, own() ? W : null); }
      const hot = clamp((P.heat - 60) / 40, 0, 1), m = cur.P; shotT += dt; rec *= Math.exp(-dt * (G.id === "pulse" ? 22 : 7)); chg += ((P.charge || 0) - chg) * ex(dt, P.charge ? 18 : 9);
      const pu = 0.62 + 0.12 * Math.sin(t * 3) + 0.9 * chg + 0.5 * rec; cur.glow.color.setRGB((col[0] + hot * 2.4) * pu, (col[1] + hot * 0.3) * pu, col[2] * (1 - hot * 0.5) * pu);
      cur.g.position.z = -rec * (G.id === "pulse" ? 0.3 : 1.5); if (m.slide) m.slide.position.z = -rec * 1.3; if (m.up) { const o = 0.42 * chg + 0.25 * rec; m.up.position.y = o; m.dn.position.y = -o; m.coil.position.z = -0.4 * rec; } if (m.drum) { spin += dt * (shotT < 0.6 ? 16 : 0.4); m.drum.rotation.z = spin; jaw += ((shotT < 0.16 ? 1 : 0) - jaw) * ex(dt, shotT < 0.16 ? 40 : 9); m.jawU.position.y = 0.4 + jaw * 0.6; m.jawD.position.y = 0.4 - jaw * 0.6; }
      if (cur.orb.visible) { orbA += dt * (0.7 + 7 * rec + 9 * chg); orbR += (0.22 * rec + 0.3 * chg - orbR) * ex(dt, 12); cur.orb.rotation.z = orbA; cur.orb.scale.set(1 + orbR, 1 + orbR, 1); }
      for (const w of wing) { w.k *= Math.exp(-dt * 20); w.g.position.z = w.z - w.k * 0.8; }
      const tk = (P.ultT > 0 && me.unit === "ting") || api.peek ? 1 : 0; podK += (tk - podK) * ex(dt, tk ? 14 : 7); for (const g of pods) { g.visible = podK > 0.02; if (g.visible) g.scale.setScalar(Math.max(0.001, podK * g.userData.k * (1 + 0.25 * Math.sin(Math.min(1, podK) * 3.14)))); }
      if (shown && P.charge > 0) { const c = col, q = P.charge; api.muzzle(a1); u1.copy(dir); fx.line(a1, a2.copy(a1).addScaledVector(dir, 0.5), 0.5 + 1.5 * q, 0.5 + 1.5 * q, c[0] * q, c[1] * q, c[2] * q);
        if (B.rifle) for (let i = 0; i < 1 + q * 3; i++) { const z = rr(6, 15); zap(B.rifle.localToWorld(a2.set(0, 1.0 + 0.4 * q, z)).clone(), B.rifle.localToWorld(a4.set(0, -0.15 - 0.4 * q, z + rr(-1.5, 1.5))).clone(), 0.09, c, 0.18, 4); }
        if (Rn() < dt * 70 * q) { a3.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(rr(5, 11)); fx.emit(a1.x + a3.x, a1.y + a3.y, a1.z + a3.z, P.v.x - a3.x * 3.2, P.v.y - a3.y * 3.2, P.v.z - a3.z * 3.2, 0.3, 0.5, 0.1, T.SPARK, c[0], c[1], c[2]); }
        if (q >= 1) { fx.line(a1, a2.copy(a1).addScaledVector(dir, 900), 0.12, 0.12, c[0] * 0.2, c[1] * 0.2, c[2] * 0.2, 0); } }
      for (let i = rails.length - 1; i >= 0; i--) { const r = rails[i]; r.t += dt; const f = r.t / 0.55; if (f >= 1) { rails.splice(i, 1); continue; } const k1 = Math.pow(1 - f, 2.2), c = r.c; fx.line(r.a, r.b, 2.6 * k1 * r.k, 3.6 * k1 * r.k, c[0] * k1, c[1] * k1, c[2] * k1, 0); fx.line(r.a, r.b, 0.8 * k1, 1.1 * k1, 9 * k1, 9 * k1, 9 * k1, 0);
        side(r.d); const n = low ? 26 : 44, L = Math.min(r.L, 420), R = 0.9 + 4.2 * Math.sqrt(f); for (let h = 0; h < 2; h++) for (let j = 0; j < n; j++) { const s0 = j / n, s1 = (j + 1) / n, p0 = s0 * 34 + h * 3.1416 + r.t * 7, p1 = s1 * 34 + h * 3.1416 + r.t * 7, w = k1 * (1 - s0 * 0.6); a2.copy(r.a).addScaledVector(r.d, s0 * L).addScaledVector(u1, Math.cos(p0) * R).addScaledVector(u2, Math.sin(p0) * R); a4.copy(r.a).addScaledVector(r.d, s1 * L).addScaledVector(u1, Math.cos(p1) * R).addScaledVector(u2, Math.sin(p1) * R); fx.line(a2, a4, 0.3 * w + 0.04, 0.3 * w + 0.04, c[0] * 0.55 * w, c[1] * 0.55 * w, c[2] * 0.55 * w, 0); } }
    },
    /** 开火那一下 */
    shot(S, e) {
      const P = S.P, c = col, d = e.d; if (own() && e.gun === "pulse") { fire.shot(W, { d, n: e.n, v: P.v, c: S.G.col ? S.G.col.map((q) => q / 3) : null, ghosts: true }); return; }
      rec = Math.min(1.2, rec + (e.gun === "pulse" ? 0.7 : 1)); shotT = 0; api.muzzle(a1); side(d);
      const ray = (n, sp, L, w, hot) => { for (let i = 0; i < n; i++) { const a = Rn() * 6.283, r = sp * Math.sqrt(Rn()); a2.copy(d).addScaledVector(u1, Math.cos(a) * r).addScaledVector(u2, Math.sin(a) * r).normalize(); const v = rr(0.5, 1) * L; fx.emit(a1.x, a1.y, a1.z, P.v.x + a2.x * v, P.v.y + a2.y * v, P.v.z + a2.z * v, rr(0.1, 0.24), w, 0.05, T.SPARK, c[0] * hot, c[1] * hot, c[2] * hot); } };
      if (e.gun === "pulse") { fx.emit(a1.x, a1.y, a1.z, P.v.x, P.v.y, P.v.z, 0.06, rr(2.6, 3.8), 1, T.STAR, c[0], c[1], c[2]); fx.emit(a1.x, a1.y, a1.z, P.v.x + d.x * 30, P.v.y + d.y * 30, P.v.z + d.z * 30, 0.14, 0.6, 2.6, T.RING, c[0] * 0.5, c[1] * 0.5, c[2] * 0.5); ray(low ? 1 : 3, 0.5, 120, 0.3, 1); fx.flash(a1, [c[0] * 0.16, c[1] * 0.16, c[2] * 0.16], 26, 0.09, 0.35); }
      else if (e.gun === "rail") { const far = 900; a2.copy(a1).addScaledVector(d, far); const h = S.W.seg(a1, a2), L = far * Math.min(1, h); rails.push({ a: a1.clone(), b: a1.clone().addScaledVector(d, L), d: d.clone(), L, t: 0, c, k: e.k || 1 }); fx.emit(a1.x, a1.y, a1.z, P.v.x, P.v.y, P.v.z, 0.16, 12, 4, T.STAR, c[0] * 1.4, c[1] * 1.4, c[2] * 1.4); for (let i = 0; i < 4; i++) fx.emit(a1.x + d.x * i * 9, a1.y + d.y * i * 9, a1.z + d.z * i * 9, d.x * 12, d.y * 12, d.z * 12, 0.28 + i * 0.06, 2, 11 - i * 1.6, T.RING, c[0] * 0.6, c[1] * 0.6, c[2] * 0.6, { delay: i * 0.025 }); ray(low ? 8 : 20, 0.45, 220, 0.6, 1); for (let i = 0; i < 5; i++) fx.emit(a1.x, a1.y, a1.z, P.v.x + u1.x * rr(-34, 34), P.v.y + rr(-34, 34), P.v.z + u1.z * rr(-34, 34), 0.7, 1.2, 5, T.MIST, 0.5, 0.7, 0.9); fx.flash(a1, [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5], 70, 0.22, 1.2); if (h <= 1) { a3.copy(a1).addScaledVector(d, L); fx.emit(a3.x, a3.y, a3.z, 0, 0, 0, 0.35, 4, 26, T.RING, c[0], c[1], c[2]); fx.flash(a3, c, 60, 0.3, 1); } }
      else { fx.emit(a1.x, a1.y, a1.z, P.v.x + d.x * 40, P.v.y + d.y * 40, P.v.z + d.z * 40, 0.13, 5, 11, T.GLOW, 3.4, 1.8, 0.7); fx.emit(a1.x, a1.y, a1.z, P.v.x, P.v.y, P.v.z, 0.1, 9, 4, T.STAR, c[0], c[1], c[2]); fx.emit(a1.x + d.x * 5, a1.y + d.y * 5, a1.z + d.z * 5, P.v.x + d.x * 60, P.v.y + d.y * 60, P.v.z + d.z * 60, 0.24, 2, 14, T.RING, c[0] * 0.5, c[1] * 0.5, c[2] * 0.5); ray(low ? 10 : 26, 0.6, 260, 0.45, 1); for (let i = 0; i < 5; i++) fx.emit(a1.x, a1.y, a1.z, P.v.x + d.x * rr(10, 60) + rr(-14, 14), P.v.y + d.y * rr(10, 60) + rr(-14, 14), P.v.z + d.z * rr(10, 60) + rr(-14, 14), 0.8, 1.6, 6, T.SMOKE, 0.32, 0.3, 0.32); fx.flash(a1, [2.4, 1.3, 0.6], 60, 0.16, 1); }
    },
    wingShot(p, P) { let b = null, m = 1e9; for (const w of wing) { w.g.getWorldPosition(a2); const d = a2.distanceTo(p); if (d < m) { m = d; b = w; } } if (b) b.k = 1; if (Rn() < 0.6) fx.emit(p.x + P.F.x * 3, p.y + P.F.y * 3, p.z + P.F.z * 3, P.v.x, P.v.y, P.v.z, 0.05, 1.7, 0.6, T.STAR, 2.4, 3.4, 3.8); },
    /** 飞行中的子弹：亮芯 + 外晕 */
    bolt(s, a, b, dt) {
      if (s.wave) { const k = Math.max(0, 1 - s.t / 0.8); a4.copy(s.v).normalize(); u1.crossVectors(a4, a3.set(0, 1, 0)).normalize(); u2.crossVectors(u1, a4); let px = null; for (let i = -4; i <= 4; i++) { const A = i * 0.27, r = 9; a2.copy(b).addScaledVector(u1, Math.sin(A) * r * s.sd).addScaledVector(u2, Math.sin(A) * r * 0.7).addScaledVector(a4, (Math.cos(A) - 1) * r); if (px) fx.line(px, a2, 0.7 * k + 0.2, 0.7 * k + 0.2, (0.6 + C0[0] * 4) * k, (0.7 + C0[1] * 4) * k, (0.8 + C0[2] * 4) * k); px = a2.clone(); } return; }
      const c = s.col || [0.5 + C0[0] * 3.4, 0.6 + C0[1] * 3.4, 0.7 + C0[2] * 3.4]; if (own() && !s.wing && !s.jet) { fire.bolt(fid, a, b, a4.copy(s.v).normalize(), s.big ? 1.25 : 1, s.col ? s.col.map((q) => q / 3) : null, dt, s.t); return; } if (s.wing) { fx.line(a, b, 0.2, 0.45, c[0] * 0.55, c[1] * 0.55, c[2] * 0.55); return; }
      const w = s.big ? 1.25 : 1; fx.line(a, b, 0.5 * w, 1.7 * w, c[0] * 0.34, c[1] * 0.34, c[2] * 0.34); fx.line(a, b, 0.16 * w, 0.6 * w, c[0] * 1.3, c[1] * 1.3, c[2] * 1.3);
      if (s.big && Rn() < dt * 16) fx.emit(b.x, b.y, b.z, 0, 0, 0, 0.4, 1.0, 0.2, T.STAR, c[0], c[1], c[2]);
    },
    /** 命中：三把枪各不一样 */
    hit(S, e) { const c = col, p = e.p, id = S.G.id; if (own()) { const q = S.G.col ? S.G.col.map((x) => x / 3) : null; a4.copy(S.P.p).sub(p).normalize(); if (fid === "sui") fire.burst(p, e.crit ? 1.15 : 0.8, q); else fire.hit(fid, p, a4, { c: q, big: e.crit }); return; } if (id === "rail") { fx.ball(p, 1.5, e.crit ? 26 : 18, 0.32, [c[0] * 0.35, c[1] * 0.35, c[2] * 0.35], 0.9); fx.emit(p.x, p.y, p.z, 0, 0, 0, 0.32, 4, 34, T.RING, c[0] * 0.8, c[1] * 0.8, c[2] * 0.8); fx.emit(p.x, p.y, p.z, 0, 0, 0, 0.18, 16, 5, T.STAR, c[0] * 1.6, c[1] * 1.6, c[2] * 1.6); for (let i = 0; i < 16 * tier.particles; i++) { a4.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(rr(40, 150)); fx.emit(p.x, p.y, p.z, a4.x, a4.y, a4.z, rr(0.25, 0.6), 0.7, 0.05, T.SPARK, c[0], c[1], c[2]); } }
      else if (id === "pulse" && Rn() < 0.5) fx.emit(p.x, p.y, p.z, 0, 0, 0, 0.2, 1, e.crit ? 10 : 6, T.RING, c[0] * 0.45, c[1] * 0.45, c[2] * 0.45); else if (id === "scatter") fx.emit(p.x, p.y, p.z, rr(-8, 8), rr(-8, 8), rr(-8, 8), 0.35, 1.2, 3.6, T.FIRE, 1.4, 0.5, 0.14); },
    missiles(S, dt) {
      let n = 0; for (const m of S.missiles) { if (m.delay > 0) continue; const far = Math.min(6, Math.max(1, m.p.distanceTo(S.P.p) / 220)), own = m.own === "P", h = (m.h = m.h || []); m.hT = (m.hT || 0) - dt; if (m.hT <= 0) { h.unshift(h.length >= (low ? 11 : 16) ? h.pop().copy(m.p) : m.p.clone()); m.hT = 0.028; } const c = own ? (m.emp ? [1.0, 0.6, 2.4] : m.ult ? [2.6, 1.5, 0.5] : [0.7, 1.7, 2.4]) : [2.6, 0.8, 0.25];
        a1.copy(m.v).normalize(); if (n < MN) mis.setMatrixAt(n++, M.compose(m.p, q1.setFromUnitVectors(a2.set(0, 0, 1), a1), ONE)); a2.copy(m.p).addScaledVector(a1, -1.5); let p = a2; for (let i = 0; i < h.length; i++) { const k = 1 - i / h.length, k2 = k * k; fx.line(h[i], p, (0.7 * k2 + 0.06) * far, 0.75 * k * far, c[0] * k2, c[1] * k2, c[2] * k2, 0); p = h[i]; }
        fx.line(a3.copy(m.p).addScaledVector(a1, -5.5 * rr(0.8, 1.2)), a2.copy(m.p).addScaledVector(a1, -1.5), 0.25 * far, 1.1 * far, 6, 4.8, 3.4); if (Rn() < dt * 22) fx.emit(m.p.x, m.p.y, m.p.z, m.v.x - a1.x * 160 + rr(-14, 14), m.v.y - a1.y * 160 + rr(-14, 14), m.v.z - a1.z * 160 + rr(-14, 14), 0.3, 0.5, 3.2, T.MIST, 0.16, 0.2, 0.28); } // 真空里没有烟团：尾气往后喷，一散就没
      mis.count = n; mis.visible = n > 0; if (n) mis.instanceMatrix.needsUpdate = true;
    },
    /** 换机体时收起自己的导弹实体（另一台会接着画） */
    off() { fire.clear(); rails.length = 0; mis.count = 0; mis.visible = false; },
    warm(on) { for (const g of pods) { g.visible = on; g.scale.setScalar(on ? 1 : 0.001); } mis.visible = on; if (on) mis.count = 1; },
  };
  return api;
}
