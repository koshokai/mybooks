/*
 * 三台机体的主武器：造型、持法、开火效果。地面和太空共用这一份。全部用代码造型，原创。
 *   澜 —— 双枪。一手一把光束短枪，两边一起喷；蓝白光弹连成两道线，命中炸开一圈电光
 *   燧 —— 连射重炮。双手端着，一秒五发；炮口长火舌、炮管后坐、熔渣跟着飞、落点一路炸过去
 *   霆 —— 超级加特林。双手端着八管转轮，弹链从背后的弹鼓喂进来；曳光成流、弹壳横飞、枪管烧红
 */
import * as THREE from "three";
import { Kit3, kit, wield, lootGun } from "./arms.js";

const V = THREE.Vector3, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ex = (dt, k) => 1 - Math.exp(-dt * k);
const DK = [0.045, 0.05, 0.06], GM = [0.17, 0.185, 0.21], WH = [0.50, 0.545, 0.60], GD = [0.62, 0.36, 0.07], RD = [0.33, 0.05, 0.035], BL = [0.07, 0.13, 0.24], OL = [0.19, 0.195, 0.135], OD = [0.10, 0.105, 0.075], BR = [0.62, 0.42, 0.14], ON = [1, 1, 1];
const G1 = { glow: true, c: 0.12 }, RO = { c: 0.42 };

// ———————————————— 造型（朝 +Z，原点在右手握把，+X 是机体的左边） ————————————————
/** 澜 · 双枪「汐」：没有枪托，一手一把。s = 1 左手，-1 右手，侧甲朝外 */
function carbine(k, s) {
  k.loft([[-2.5, 0.8, 1.0, 0, 0.72], [-1.9, 1.15, 1.6, 0, 0.72], [2.6, 1.3, 1.85, 0, 0.82], [3.9, 1.1, 1.5, 0, 0.82]], GM).loft([[-0.42, 0.56, 1.2, 0, -0.35], [0.42, 0.56, 1.2, 0, -0.25]], DK).loft([[-2.7, 0.7, 0.8, 0, 0.74], [-2.4, 0.95, 1.2, 0, 0.74]], DK)
    .loft([[-1.6, 1.0, 0.5, 0, 1.72], [2.4, 1.15, 0.62, 0, 1.9], [4.6, 0.7, 0.4, 0, 1.78]], WH, { c: 0.2 }).loft([[1.3, 0.72, 1.9, 0, -0.75], [2.7, 0.72, 1.6, 0, -0.6]], WH, { c: 0.2 }).loft([[1.6, 0.8, 0.3, 0, -0.9], [2.4, 0.8, 0.3, 0, -0.85]], ON, G1)
    .loft([[3.6, 1.0, 0.56, 0, 1.36], [9.6, 0.66, 0.34, 0, 1.28]], WH, { c: 0.2 }).loft([[3.6, 1.0, 0.56, 0, 0.26], [8.2, 0.66, 0.34, 0, 0.34]], BL, { c: 0.2 }).loft([[3.4, 0.56, 0.56, 0, 0.82], [10.4, 0.5, 0.5, 0, 0.82]], DK, RO);
  for (let i = 0; i < 5; i++) k.loft([[4.3 + i * 0.95, 1.02 - i * 0.05, 1.02 - i * 0.05, 0, 0.82], [4.65 + i * 0.95, 1.02 - i * 0.05, 1.02 - i * 0.05, 0, 0.82]], i === 1 ? GD : GM, RO);
  for (const q of [1, -1]) k.loft([[9.6, 0.16, 0.62, 0.42 * q, 0.82], [11.6, 0.1, 0.2, 0.5 * q, 0.82]], GM, { c: 0.1 }).loft([[9.6, 0.62, 0.16, 0, 0.82 + 0.42 * q], [11.6, 0.2, 0.1, 0, 0.82 + 0.5 * q]], GM, { c: 0.1 }).loft([[-1.2, 0.08, 0.16, 0.66 * q, 0.5], [2.4, 0.08, 0.16, 0.7 * q, 0.6]], ON, G1);
  k.loft([[-1.9, 0.2, 1.5, 0.74 * s, 0.95], [1.6, 0.3, 2.3, 0.9 * s, 1.15], [5.4, 0.1, 0.7, 0.66 * s, 1.2]], WH, { c: 0.16 }).loft([[0.2, 0.34, 0.5, 0.92 * s, 1.3], [1.5, 0.36, 0.5, 0.94 * s, 1.34]], GD, { c: 0.1 }).loft([[-1.2, 0.34, 0.12, 0.9 * s, 0.7], [1.6, 0.36, 0.12, 0.96 * s, 0.75]], ON, G1)
    .loft([[4.2, 0.2, 0.8, 0, -0.35], [7.6, 0.14, 0.62, 0, -0.42], [10.0, 0.03, 0.06, 0, -0.15]], GM, { c: 0.1 }).loft([[4.6, 0.05, 0.1, 0, -0.8], [7.6, 0.05, 0.1, 0, -0.78], [9.9, 0.02, 0.05, 0, -0.18]], ON, G1).loft([[10.2, 0.36, 0.36, 0, 0.82], [10.8, 0.36, 0.36, 0, 0.82]], ON, { glow: true, c: 0.4 });
}
/** 燧 · 重炮「震」 */
const CA = 1.9, cannon = {
  still(k) {
    k.loft([[-5.4, 1.9, 2.2, 0, CA], [-4.6, 2.9, 3.1, 0, CA], [-0.8, 3.2, 3.5, 0, CA], [2.8, 3.0, 3.2, 0, CA], [3.6, 2.4, 2.6, 0, CA]], GM, { c: 0.24 }).loft([[-5.7, 1.5, 1.7, 0, CA], [-5.3, 2.2, 2.4, 0, CA]], DK).loft([[-0.5, 0.66, 1.4, 0, -0.35], [0.5, 0.66, 1.4, 0, -0.2]], DK)
      .loft([[-4.2, 1.7, 0.7, 0, CA + 1.8], [1.8, 1.9, 0.9, 0, CA + 1.95], [3.4, 1.2, 0.5, 0, CA + 1.7]], RD, { c: 0.2 }).loft([[-3.0, 0.4, 0.5, 0, CA + 2.6], [1.0, 0.4, 0.5, 0, CA + 2.8]], DK).loft([[-3.0, 0.4, 0.9, 0, CA + 2.3], [-2.5, 0.4, 0.9, 0, CA + 2.3]], DK).loft([[0.5, 0.4, 0.9, 0, CA + 2.4], [1.0, 0.4, 0.9, 0, CA + 2.4]], DK)
      .loft([[3.2, 2.4, 0.8, 0, CA - 1.3], [8.6, 1.7, 0.6, 0, CA - 1.15]], RD, { c: 0.2 }).loft([[3.2, 1.4, 1.4, 0, CA], [7.0, 2.1, 2.1, 0, CA], [7.6, 2.1, 2.1, 0, CA]], DK, RO).loft([[5.9, 3.6, 0.7, 2.2, CA - 1.2], [6.9, 3.6, 0.7, 2.2, CA - 1.2]], GM).loft([[6.1, 0.6, 2.4, 3.8, 1.2], [6.8, 0.6, 2.4, 3.8, 1.2]], DK);
    for (const q of [1, -1]) { k.loft([[-4.0, 0.24, 1.9, 1.6 * q, CA + 0.2], [1.4, 0.34, 2.5, 1.74 * q, CA + 0.25], [3.0, 0.2, 1.3, 1.5 * q, CA + 0.2]], RD, { c: 0.16 }).loft([[-3.4, 0.1, 0.24, 1.72 * q, CA - 1.05], [1.6, 0.1, 0.24, 1.8 * q, CA - 1.05]], ON, G1); for (let i = 0; i < 4; i++) k.loft([[-2.8 + i * 0.8, 0.1, 1.1, 1.78 * q, CA + 0.35], [-2.5 + i * 0.8, 0.1, 1.1, 1.8 * q, CA + 0.35]], ON, G1); }
  },
  slide(k) { // 会后坐的炮管 + 制退器
    k.loft([[2.6, 1.7, 1.7, 0, CA], [8.0, 1.6, 1.6, 0, CA], [13.0, 1.45, 1.45, 0, CA]], GM, RO); for (let i = 0; i < 4; i++) k.loft([[8.2 + i * 1.0, 2.0 - i * 0.04, 2.0 - i * 0.04, 0, CA], [8.7 + i * 1.0, 2.0 - i * 0.04, 2.0 - i * 0.04, 0, CA]], DK, RO);
    k.loft([[12.4, 1.9, 1.9, 0, CA], [13.0, 2.9, 2.5, 0, CA], [15.4, 3.2, 2.7, 0, CA], [16.0, 2.5, 2.1, 0, CA]], DK, { c: 0.3 }).loft([[15.9, 1.5, 1.5, 0, CA], [16.06, 1.5, 1.5, 0, CA]], [0.004, 0.004, 0.004], RO); for (const q of [1, -1]) for (let i = 0; i < 3; i++) k.loft([[13.2 + i * 0.75, 0.12, 1.5, 1.52 * q, CA], [13.6 + i * 0.75, 0.12, 1.5, 1.6 * q, CA]], ON, G1); k.loft([[12.6, 2.0, 0.2, 0, CA + 1.24], [15.0, 2.2, 0.2, 0, CA + 1.38]], RD, { c: 0.1 });
  },
  drum(k) { // 弹鼓：六发，一发转一格
    k.loft([[-1.3, 2.3, 2.3], [-1.0, 2.8, 2.8], [1.0, 2.8, 2.8], [1.3, 2.3, 2.3]], DK, RO); for (let i = 0; i < 6; i++) { const a = i * 1.0472; k.loft([[-1.42, 0.62, 0.62, Math.cos(a) * 0.86, Math.sin(a) * 0.86], [1.42, 0.62, 0.62, Math.cos(a) * 0.86, Math.sin(a) * 0.86]], BR, RO); }
  },
};
/** 霆 · 超级加特林「掣」 */
const GA = 2.0, gat = {
  still(k) {
    k.loft([[-4.2, 1.7, 1.9, 0, GA], [-3.5, 2.7, 2.9, 0, GA], [1.2, 3.0, 3.2, 0, GA], [2.4, 2.7, 2.9, 0, GA], [2.9, 2.2, 2.4, 0, GA]], OL, { c: 0.24 }).loft([[-4.7, 1.3, 1.5, 0, GA], [-4.1, 2.0, 2.2, 0, GA]], DK).loft([[-0.5, 0.64, 1.5, 0, -0.35], [0.5, 0.64, 1.5, 0, -0.2]], DK)
      .loft([[-3.4, 1.3, 1.3, 0, GA + 2.0], [0.6, 1.4, 1.4, 0, GA + 2.0], [1.1, 1.0, 1.0, 0, GA + 2.0]], DK, RO).loft([[1.0, 0.5, 0.5, 0, GA + 2.0], [2.6, 0.5, 0.5, 0, GA + 1.7]], GM, RO);
    for (let i = 0; i < 5; i++) k.loft([[-3.0 + i * 0.7, 1.62, 1.62, 0, GA + 2.0], [-2.7 + i * 0.7, 1.62, 1.62, 0, GA + 2.0]], GM, RO);
    for (const q of [1, -1]) { k.loft([[-2.9, 0.24, 1.7, 1.46 * q, GA], [1.2, 0.34, 2.3, 1.62 * q, GA + 0.05], [2.6, 0.2, 1.3, 1.36 * q, GA]], OD, { c: 0.16 }); for (let i = 0; i < 3; i++) k.loft([[-1.9 + i * 0.9, 0.1, 1.5, 1.66 * q, GA], [-1.5 + i * 0.9, 0.1, 1.5, 1.7 * q, GA]], i % 2 ? DK : BR, { c: 0.1 }); }
    k.loft([[-1.6, 1.5, 1.6, -1.9, GA - 1.1], [0.9, 1.5, 1.6, -1.9, GA - 1.1]], DK).loft([[-1.2, 0.1, 0.16, -2.66, GA - 0.55], [0.5, 0.1, 0.16, -2.66, GA - 0.55]], ON, G1).loft([[-1.0, 0.5, 0.9, -1.9, GA + 0.5], [0.4, 0.5, 0.9, -1.9, GA + 0.5]], DK)
      .loft([[4.5, 3.8, 0.6, 1.8, GA - 1.75], [5.6, 3.8, 0.6, 1.8, GA - 1.75]], GM).loft([[4.7, 0.56, 2.3, 3.6, 1.35], [5.4, 0.56, 2.3, 3.6, 1.35]], DK).loft([[4.6, 0.9, 0.3, 3.6, 2.6], [5.5, 0.9, 0.3, 3.6, 2.6]], BR).loft([[2.5, 0.42, 0.42, 0, GA + 1.72], [12.4, 0.36, 0.36, 0, GA + 1.6]], DK, RO).loft([[2.5, 0.9, 0.42, 0, GA - 1.72], [12.4, 0.7, 0.36, 0, GA - 1.6]], OD, RO).loft([[11.6, 0.5, 3.5, 0, GA], [12.3, 0.5, 3.5, 0, GA]], DK, { c: 0.1 });
    k.ring(GA, 1.75, 0.6, GM, { glow: false, axis: "z", z: 11.95, n: 16 });
  },
  rot(k) { // 八管转轮
    for (let i = 0; i < 8; i++) { const a = i * 0.7854, x = Math.cos(a) * 0.98, y = Math.sin(a) * 0.98; k.loft([[2.4, 0.5, 0.5, x, y], [13.4, 0.46, 0.46, x, y]], i % 2 ? DK : GM, { c: 0.4 }).loft([[12.8, 0.64, 0.64, x, y], [13.6, 0.64, 0.64, x, y]], GM, { c: 0.4 }).loft([[13.58, 0.36, 0.36, x, y], [13.64, 0.36, 0.36, x, y]], [0.004, 0.004, 0.004], { c: 0.4 }); }
    k.loft([[2.4, 1.0, 1.0], [12.6, 0.8, 0.8]], DK, RO); for (const z of [4.4, 7.0, 9.6]) k.loft([[z, 2.7, 2.7], [z + 0.42, 2.7, 2.7]], z === 7.0 ? BR : GM, RO);
  },
  heat(k) { for (let i = 0; i < 8; i++) { const a = i * 0.7854, x = Math.cos(a) * 0.98, y = Math.sin(a) * 0.98; k.loft([[7.6, 0.02, 0.02, x, y], [10.2, 0.54, 0.54, x, y], [13.62, 0.68, 0.68, x, y]], ON, { glow: true, c: 0.4 }); } },
};
/** 太空里的轨道炮、霰射炮也是双手端：左手扶在这里 */
export const GRIP2 = { rail: [0.75, -0.9, 3.4], scatter: [1.0, -1.7, 2.6], pulse: [0.6, -0.9, 3.4] };

export const FORM = { xluan2: "lan", xsui2: "sui", xye: "ting" };
/** 怎么端：r 右手握把在胸口坐标里的位置；yaw 侧身的角度；ready 不瞄准时枪口朝哪 */
const HOLD = {
  lan: { mode: "two", r: [-2.0, 11.9, 3.2], yaw: 0.62, ready: [0.5, -0.42, 0.76], k: 1 },
  sui: { mode: "two", r: [-5.3, 11.5, 3.6], yaw: 0.95, ready: [0.42, -0.34, 0.84], k: 1 },
  ting: { mode: "two", r: [-4.2, 11.3, 3.9], yaw: 0.76, ready: [0.45, -0.34, 0.83], k: 1 },
};
export const BEND = 1.05; // 手腕：手指朝前下方握住握把，枪身在手里转回来
const mesh = (fn, col, a) => { const k = new Kit3(); fn(k, a); return kit(k, col); };

/** 一套主武器：把枪挂到手上，告诉动作系统怎么端 */
export function outfit(rig, { blade = null, gun = null, free = false } = {}) {
  const id = FORM[rig.name]; if (!id) return wield(rig, blade, gun); const arm = wield(rig, blade, gun, true), B = rig.bones, D = arm.gun, c = rig.glowColor, m = 3 / Math.max(c.r, c.g, c.b, 0.01);
  let W = rig.gunset; if (!W) { W = rig.gunset = build(rig, id); }
  const tint = D ? D.col.map((q) => q * 2.2) : [c.r * m, c.g * m, c.b * m]; W.tint(tint); if (!free) W.loot(gun); rig.arm = Object.assign(arm, { muzzle: W.muzzle, id }); return arm;
}
function build(rig, id) {
  const B = rig.bones, H = HOLD[id], glows = [], P = {}, root = new THREE.Group(), left = new THREE.Group(), a1 = new V(), a2 = new V(), a3 = new V(), a4 = new V(), q1 = new THREE.Quaternion(), M = new THREE.Matrix4(), S1 = new V(1, 1, 1);
  root.rotation.x = left.rotation.x = BEND; B.rifle.add(root); const reg = (g) => { g.traverse((o) => { if (o.name === "glow") glows.push(o.material); }); return g; };
  const main = new THREE.Group(); root.add(main); let lootR = null, lootL = null, lootD = null, lk = "", belt = null; const st = { rec: 0, recL: 0, w: 0, a: 0, drum: 0, dw: 0, hot: 0, n: 0, fire: 0, T: 9 };
  if (id === "lan") { B["hand.L"].add(left); left.position.set(0.02, -0.95, 0.3); P.R = reg(mesh(carbine, ON, -1)); P.L = reg(mesh(carbine, ON, 1)); main.add(P.R); left.add(P.L); }
  else { const G = id === "sui" ? cannon : gat; main.add(reg(mesh(G.still, ON))); if (G.slide) { P.slide = reg(mesh(G.slide, ON)); main.add(P.slide); } if (G.drum) { P.drum = reg(mesh(G.drum, ON)); P.drum.position.set(0, -0.35, 4.5); main.add(P.drum); }
    if (G.rot) { P.rot = new THREE.Group(); P.rot.position.y = GA; P.rot.add(mesh(G.rot, ON)); const k = new Kit3(); G.heat(k); P.heat = k.build(ON, 1); const hm = P.heat.children[0].material; hm.blending = THREE.AdditiveBlending; hm.transparent = true; hm.depthWrite = false; P.rot.add(P.heat); main.add(P.rot); } }
  if (id === "ting") { // 背后的弹鼓 + 活动弹链
    const cr = rig.rest.chest, dr = mesh((k) => { k.loft([[-1.9, 2.6, 2.6], [-1.6, 3.4, 3.4], [1.6, 3.4, 3.4], [1.9, 2.6, 2.6]], OL, RO).loft([[-2.0, 1.4, 1.4], [2.0, 1.4, 1.4]], DK, RO); for (const z of [-1.0, 0.5]) k.loft([[z, 3.56, 3.56], [z + 0.5, 3.56, 3.56]], z < 0 ? BR : OD, RO); }, ON); dr.position.set(-2.9 - cr.x, 11.3 - cr.y, -4.4 - cr.z); B.chest.add(dr); P.can = dr;
    const lk1 = new Kit3(); lk1.loft([[-0.62, 0.3, 0.3], [0.3, 0.3, 0.3], [0.72, 0.06, 0.06]], BR, RO).loft([[-0.36, 0.44, 0.44], [0.1, 0.44, 0.44]], DK, { c: 0.2 }); const lm = kit(lk1, ON).children[0]; belt = new THREE.InstancedMesh(lm.geometry, lm.material, 22); belt.frustumCulled = false; belt.castShadow = true; rig.group.add(belt); P.belt = belt;
  }
  const mz = id === "sui" ? [[0, CA, 16.3]] : id === "ting" ? [[0, GA, 13.9]] : [[0, 0.82, 11.6]];
  const W = {
    id, P, st, root, left, main, mz, alt: null,
    /** 发光色：缴获武器装上去，三台都跟着它的颜色 */
    tint(c) { for (const g of glows) g.color.setRGB(...c); W.col = c; },
    /** 缴获的枪：澜一手一把；燧和霆把它并联在自己的主炮侧面 */
    loot(it) { const D = it && lootGun(it), key = D ? it.r + "." + (it.v || 0) : ""; if (key === lk) return; lk = key; lootD = D || null; for (const o of [lootR, lootL]) if (o && o.parent) o.parent.remove(o); lootR = lootL = null; W.lmz = null; if (id === "lan") P.R.visible = P.L.visible = !key; if (!key) return;
      if (id === "lan") { lootR = D.make(); lootL = D.make(); lootL.scale.x = -1; main.add(lootR); left.add(lootL); W.lmz = D.mz; } else { lootR = D.make(); lootR.scale.setScalar(0.62); lootR.position.set(id === "ting" ? -2.5 : -2.55, id === "ting" ? 2.6 : 2.9, 2.2); main.add(lootR); } },
    /** 太空里换成别的枪时，把这一套收起来 */
    show(on) { main.visible = left.visible = on; if (belt) { belt.visible = on; } W.on = on; }, on: true,
    /** 枪口的位置；澜左右轮流 */
    muzzle(o, n = 0) { if (W.alt) return W.alt(o); const L = id === "lan" && n % 2, g = L ? left : main, q = W.lmz ? W.lmz[(n >> 1) % W.lmz.length] : mz[0]; o.set(L && W.lmz ? -q[0] : q[0], q[1], q[2]); if (P.slide) o.z += P.slide.position.z; return g.localToWorld(o); },
    /** 抛壳口 */
    port(o) { return main.localToWorld(id === "ting" ? o.set(-2.4, GA + 0.7, -0.3) : o.set(-1.9, CA + 0.6, -1.8)); },
    fire(n = 0, k = 1) { st.n = n; st.T = 0; st.hot = Math.min(1, st.hot + 0.028 * k); if (id === "lan" && n % 2) st.recL = 1; else st.rec = 1; if (id === "sui") st.drum += 1.0472; },
    /** 每帧：转管、后坐、枪管发红、弹链 */
    update(dt, hold = false, busy = false) {
      if (id === "lan") { const p = busy ? B["skirtS.L"] : B["hand.L"]; if (left.parent !== p) { p.add(left); if (busy) { left.position.set(1.0, -1.2, -0.6); left.rotation.set(1.9, 0, 0); } else { left.position.set(0.02, -0.95, 0.3); left.rotation.set(BEND, 0, 0); } } }
      st.T += dt; st.rec *= Math.exp(-dt * (id === "sui" ? 5.5 : 20)); st.recL *= Math.exp(-dt * 20); st.hot *= Math.exp(-dt * (st.T < 0.3 ? 0.05 : 0.7)); if (P.slide) P.slide.position.z = -2.3 * st.rec; if (P.drum) { st.dw += (st.drum - st.dw) * ex(dt, 9); P.drum.rotation.z = st.dw; }
      if (id === "lan") { P.R.position.z = -0.55 * st.rec; P.L.position.z = -0.55 * st.recL; if (lootR) { lootR.position.z = -0.4 * st.rec; lootL.position.z = -0.4 * st.recL; } }
      if (lootR && lootD && lootD.spin) { st.lw = (st.lw || 0) + ((hold || st.T < 0.25 ? lootD.spin : lootD.idle || 0) - (st.lw || 0)) * ex(dt, 5); for (const o of [lootR, lootL]) { const r = o && (o.userData.rot ||= o.getObjectByName("rot")); if (r) r.rotation.z += st.lw * dt; } }
      if (P.rot) { const on = hold || st.T < 0.25; st.w += ((on ? 34 : 0) - st.w) * ex(dt, on ? 9 : 1.6); st.a += st.w * dt; P.rot.rotation.z = st.a; const h = st.hot * st.hot; P.heat.visible = h > 0.01; P.heat.children[0].material.color.setRGB(1.25 * h, 0.20 * h * h + 0.05 * h, 0.02 * h); main.position.set(st.T < 0.12 ? rr(-0.05, 0.05) : 0, st.T < 0.12 ? rr(-0.05, 0.05) : 0, -0.18 * st.rec); }
      if (belt && belt.visible && rig.group.visible) { const G = rig.group; G.updateWorldMatrix(false, false); M.copy(G.matrixWorld).invert(); P.can.updateWorldMatrix(true, false); main.updateWorldMatrix(true, false); a1.set(-1.5, -0.3, 0.6); P.can.localToWorld(a1).applyMatrix4(M); a4.set(-2.6, GA - 1.1, -0.6); main.localToWorld(a4).applyMatrix4(M); a2.copy(a1).add(a3.set(-2.4, -2.6, 0.6)); a3.copy(a4).add(q3.set(-1.6, -3.0, -0.6)); const n = belt.count, off = (st.a * 0.05) % 1;
        for (let i = 0; i < n; i++) { const u = Math.min(1, (i + off) / (n - 1)), v = 1 - u; q3.set(0, 0, 0).addScaledVector(a1, v * v * v).addScaledVector(a2, 3 * v * v * u).addScaledVector(a3, 3 * v * u * u).addScaledVector(a4, u * u * u); q4.set(0, 0, 0).addScaledVector(q5.copy(a2).sub(a1), 3 * v * v).addScaledVector(q5.copy(a3).sub(a2), 6 * v * u).addScaledVector(q5.copy(a4).sub(a3), 3 * u * u).normalize(); q5.set(0, 0, 1).addScaledVector(q4, -q4.z); if (q5.lengthSq() < 0.02) q5.set(1, 0, 0); q5.normalize(); /* 子弹横在链子上，弹头朝前 */ belt.setMatrixAt(i, M2.compose(q3, q1.setFromUnitVectors(ZZ, q5), S1)); } belt.instanceMatrix.needsUpdate = true; }
    },
  };
  rig.hold = id === "lan" ? { mode: "dual", left, main, alt: H } : { ...H, main, grip: id === "sui" ? [3.8, 1.2, 6.45] : [3.6, 1.35, 5.05] }; return W;
}
const q3 = new V(), q4 = new V(), q5 = new V(), ZZ = new V(0, 0, 1), M2 = new THREE.Matrix4();
export { HOLD };

// ———————————————— 开火、弹道、命中：三台各一套 ————————————————
const PLS = [0.16, 0.85, 1.9]; /* 澜的等离子火团 */
const WARM = { lan: [0.55, 2.5, 3.6], sui: [3.4, 0.82, 0.12], ting: [3.6, 1.45, 0.2] };
/** air：有空气有地面（地面关）；floor(x,z) 地面高度；ray(p,d,L) 打到石头的距离 */
export function createFire({ fx, scene, low = false, air = true, floor = null, ray = null }) {
  const SO = { ad: -1 }; const T = fx.T, p0 = new V(), p1 = new V(), p2 = new V(), u1 = new V(), u2 = new V(), d0 = new V(), O = {}, pk = low ? 0.6 : 1, chance = (n) => Math.floor(n * pk + R());
  const col = (id, c) => { const w = WARM[id]; return c ? [w[0] * 0.35 + c[0] * 1.9, w[1] * 0.35 + c[1] * 1.9, w[2] * 0.35 + c[2] * 1.9] : w; };
  const side = (d) => { u1.set(0, 1, 0); if (Math.abs(d.y) > 0.92) u1.set(1, 0, 0); u1.cross(d).normalize(); u2.crossVectors(d, u1); };
  const put = (p, d, s, e, a, b, life, s0, s1, t, c, k, o) => fx.emit(p.x, p.y, p.z, O.x + d.x * s + u1.x * a + u2.x * b, O.y + d.y * s + u1.y * a + u2.y * b, O.z + d.z * s + u1.z * a + u2.z * b, life, s0, s1, t, c[0] * k, c[1] * k, c[2] * k, o);
  // —— 弹壳 ——
  const CN = low ? 26 : 60, cg = new THREE.CylinderGeometry(0.5, 0.56, 2.7, 7); cg.rotateX(Math.PI / 2); const cm = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0xd9a546, metalness: 0.75, roughness: 0.3, emissive: 0x5a3408, emissiveIntensity: 0.9 }), CN), cs = []; cm.frustumCulled = false; cm.castShadow = false; cm.visible = false; scene.add(cm); let ci = 0; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Eu = new THREE.Euler(), Z0 = new THREE.Matrix4().makeScale(0, 0, 0), Sc = new V();
  for (let i = 0; i < CN; i++) { cs.push({ on: false, p: new V(), v: new V(), a: new V(), r: new V(), s: 1, t: 0, y: 0 }); cm.setMatrixAt(i, Z0); }
  const casing = (p, d, s, sp) => { const c = cs[ci]; ci = (ci + 1) % CN; c.on = true; c.t = 0; c.s = s; c.p.copy(p); side(d); c.v.set(O.x, O.y, O.z).addScaledVector(u1, -sp * rr(0.7, 1.25)).addScaledVector(u2, sp * rr(0.35, 0.8)).addScaledVector(d, -sp * rr(-0.1, 0.12)); c.a.set(rr(-16, 16), rr(-16, 16), rr(-16, 16)); c.r.set(R() * 6, R() * 6, R() * 6); c.y = floor ? floor(p.x, p.z) : -1e9; };
  // —— 电弧、影弹、炮口火舌 ——
  const zs = [], gs = [], tg = []; const zap = (a, b, w, c, amp, n = 5) => { p1.copy(a); d0.copy(b).sub(a); const L = d0.length(); for (let i = 1; i <= n; i++) { p2.copy(a).addScaledVector(d0, i / n); if (i < n) { const j = L * amp; p2.x += rr(-j, j); p2.y += rr(-j, j); p2.z += rr(-j, j); } fx.line(p1, p2, w, w, c[0], c[1], c[2], 0); p1.copy(p2); } };
  const arc = (p, r, c, life = 0.1, base = null) => { if (zs.length > 22) return; const a = base ? base.clone() : p.clone(), b = p.clone(); b.x += rr(-r, r); b.y += rr(-r, r); b.z += rr(-r, r); zs.push({ a, b, c, t: life, T: life }); };
  let smoke = 0;
  const tongue = (W, d, n, t, L, w, c) => { tg.push({ W, d: d.clone(), n, t, L, w, c }); if (tg.length > 6) tg.shift(); };
  /** 影弹：只为了好看的光流，不算伤害。sp 散开多少，len 拖多长，w 多粗 */
  const streak = (p, d, m, sp, C, id, len, w) => { for (let i = m; i--; ) { if (gs.length > (low ? 14 : 34)) break; p1.copy(d).addScaledVector(u1, rr(-1, 1) * sp).addScaledVector(u2, rr(-1, 1) * sp * 0.7).normalize(); let L = 330, h = 0; if (ray) { const t = ray(p, p1, L); if (t < L) { L = t; h = 1; } } if (floor && p1.y < -0.004) { const t = (floor(p.x + p1.x * 60, p.z + p1.z * 60) - p.y) / p1.y; if (t > 0 && t < L) { L = t; h = 2; } } gs.push({ p: p.clone(), d: p1.clone(), L, h, x: -rr(0, 16), C, id, len, w }); } };
  const F = {
    col, casing,
    /** 开火那一下。W：这台机体的武器；d 方向；n 第几发；v 机体自己的速度；c 缴获武器的颜色 */
    shot(W, { d, n = 0, v = null, c = null, k = 1, ghosts = true }) {
      const id = W.id, C = col(id, c); O.x = v ? v.x : 0; O.y = v ? v.y : 0; O.z = v ? v.z : 0; W.fire(n, k); const p = W.muzzle(p0, n); side(d);
      if (id === "lan") { // 光束短枪：一颗四角星、一个往前跑的光环、两道电弧
        put(p, d, 0, 0, 0, 0, 0.08, rr(13, 19), 5, T.STAR, C, rr(0.85, 1.1), SO); put(p, d, 12, 0, 0, 0, 0.08, 4, 6.4, T.GLOW, C, 1, SO); for (let i = chance(2.4); i--; ) put(p, d, rr(24, 140), 0, rr(-17, 17), rr(-15, 18), rr(0.11, 0.2), rr(2.0, 3.2), rr(4.4, 7), T.FIRE, PLS, 1); if (n % 3 === 0) { put(p, d, 50, 0, 0, 0, 0.2, 1.4, 11, T.RING, C, 0.6, SO); put(p, d, 150, 0, 0, 0, 0.24, 0.8, 6.5, T.RING, C, 0.6, SO); } for (let i = chance(4); i--; ) put(p, d, rr(70, 230), 0, rr(-62, 62), rr(-50, 66), rr(0.12, 0.32), 0.62, 0.05, T.SPARK, C, 1, SO);
        arc(p1.copy(p).addScaledVector(d, -1.5), 3.6, C, 0.08, p); fx.flash(p, [C[0] * 0.4, C[1] * 0.4, C[2] * 0.4], 42, 0.09, 0.5);
        tongue(W, d, n, 0.06, rr(12, 21), rr(2, 3.1), C); if (ghosts) { streak(p, d, low ? 1 : 2, 0.045, C, "lan", 30, 1.2); if (W.on !== false) { const q = W.muzzle(p2, n + 1); put(q, d, 0, 0, 0, 0, 0.07, rr(11, 16), 4, T.STAR, C, 0.95, SO); put(q, d, 12, 0, 0, 0, 0.07, 3.4, 5.4, T.GLOW, C, 0.95, SO); tongue(W, d, n + 1, 0.05, rr(10, 18), rr(1.7, 2.7), C); streak(q.clone(), d, 1, 0.045, C, "lan", 30, 1.2); } }
      } else if (id === "sui") { // 重炮：一大口火往前喷，两侧制退器横着喷，烟留在原地
        const z = air ? 1 : 0.6; /* 太空里准星就在炮口旁边，收小一点不挡视线 */ put(p, d, 0, 0, 0, 0, 0.13, 30 * z, 10, T.STAR, WARM.sui, 1.1, SO); put(p, d, 14, 0, 0, 0, 0.11, 8 * z, 13 * z, T.GLOW, [3.4, 1.9, 0.7], 0.9, SO); for (let i = chance(12 * k); i--; ) { const s = rr(14, 170); put(p, d, s, 0, rr(-20, 20), rr(-18, 22), rr(0.26, 0.5), rr(2.6, 4.2), rr(6.5, 10.5), T.FIRE, [1.6, 0.5, 0.12], 1, { drag: 3.2 }); }
        for (const q of [1, -1]) for (let i = chance(4 * k); i--; ) { p1.copy(p).addScaledVector(d, -1.6); put(p1, d, rr(-14, 6), 0, q * rr(46, 105), rr(-6, 10), rr(0.18, 0.34), 1.6, rr(4.4, 7.2), T.FIRE, [1.6, 0.55, 0.14], 1, { drag: 4 }); }
        put(p, d, 34, 0, 0, 0, 0.3 * z, 4 * z, 24 * z, T.RING, [3.2, 1.7, 0.6], 0.8 * z, SO); put(p, d, 95, 0, 0, 0, 0.36, 2, 14, T.RING, [3.2, 1.4, 0.4], 0.6, { ad: -1, delay: 0.03 }); for (let i = chance(18 * k); i--; ) put(p, d, rr(60, 240), 0, rr(-52, 52), rr(-40, 58), rr(0.2, 0.6), rr(0.4, 0.8), 0.05, T.SPARK, [4.6, 2.0, 0.55], 1, { grav: air ? 40 : 0, drag: 1.4, ad: -1 });
        for (let i = chance((air ? 7 : 4) * k); i--; ) put(p, d, rr(4, 34), 0, rr(-20, 20), rr(-6, 18), rr(0.7, air ? 1.7 : 1.0), rr(1.8, 3), rr(6, 11), T.SMOKE, [0.42, 0.39, 0.38], 1, { drag: 2.2, grav: air ? -4 : 0, delay: 0.09 }); if (air && floor && p.y - floor(p.x, p.z) < 26) { p1.set(p.x - d.x * 9, floor(p.x, p.z), p.z - d.z * 9); fx.dust(p1, 1.7, d); fx.emit(p1.x, p1.y + 0.3, p1.z, 0, 0, 0, 0.5, 4, 26, T.FLAT, 1.0, 0.8, 0.6); }
        fx.flash(p, [2.8, 1.35, 0.45], 74, 0.16, 1.1); tongue(W, d, n, 0.1, rr(17, 28) * z, rr(3.4, 5) * z, null); if (ghosts) streak(p, d, low ? 1 : 3, 0.085, WARM.sui, "sui", 18, 1.35); casing(W.port(p1).clone(), d, 0.85, 17);
      } else { // 超级加特林：炮口一直咬着一团火，弹壳往外泼
        put(p, d, 0, 0, 0, 0, 0.065, rr(12, 19), 5, T.STAR, WARM.ting, rr(0.75, 1.05), SO); put(p, d, 14, 0, 0, 0, 0.06, 3.6, 5.6, T.GLOW, [3.6, 1.7, 0.35], 0.9, SO); for (let i = chance(2.5); i--; ) put(p, d, rr(20, 130), 0, rr(-16, 16), rr(-15, 17), rr(0.10, 0.19), rr(2.0, 3.2), rr(4.6, 7.4), T.FIRE, [1.8, 0.7, 0.16], 1); for (let i = chance(2.6); i--; ) put(p, d, rr(70, 220), 0, rr(-70, 70), rr(-55, 75), rr(0.10, 0.32), rr(0.34, 0.6), 0.05, T.SPARK, [4.6, 2.4, 0.7], 1, { grav: air ? 30 : 0, drag: 1, ad: -1 });
        if (n % 4 === 0) { put(p, d, 26, 0, 0, 0, 0.14, 2, 10, T.RING, WARM.ting, 0.42, SO); put(p, d, rr(4, 20), 0, rr(-9, 9), rr(0, 12), rr(0.6, 1.1), 1.4, rr(4.4, 6.6), T.SMOKE, [0.5, 0.46, 0.42], 1, { drag: 2, grav: air ? -5 : 0, delay: 0.08 }); }
        tongue(W, d, n, 0.05, rr(10, 19), rr(1.8, 3.0), null); fx.flash(p, [1.7, 1.0, 0.36], 44, 0.07, 0.55); if (!low || n % 2) casing(W.port(p1).clone(), d, 0.36, 22);
        if (ghosts) streak(p, d, low ? 1 : 2, 0.07, C, "ting", 20, 0.7);
      }
      return p;
    },
    /** 飞行中的弹：a 尾 → b 头。返回 true 表示画过了 */
    bolt(id, a, b, d, w, c, dt, t = 1) {
      const C = col(id, c); if (id === "lan") { p1.copy(b).addScaledVector(d, -Math.min(27, t * 350 + 2)); fx.line(p1, b, 0.1, 1.5 * w, C[0] * 0.55, C[1] * 0.55, C[2] * 0.55, 2); fx.line(p1.copy(b).addScaledVector(d, -Math.min(15, t * 350 + 1)), b, 0.1, 0.5 * w, C[0] * 1.2 + 1.2, C[1] * 1.2 + 1.2, C[2] * 1.2 + 1.2); return; }
      if (id === "sui") { p1.copy(b).addScaledVector(d, -Math.min(22, t * 290 + 2)); fx.line(p1, b, 0.3, 2.7, C[0] * 0.6, C[1] * 0.6, C[2] * 0.6, 2); fx.line(p1.copy(b).addScaledVector(d, -4.2), b, 0.7, 1.15, C[0] * 1.3 + 0.8, C[1] * 1.3 + 0.8, C[2] * 1.3 + 0.5); if (R() < dt * (low ? 40 : 85)) fx.emit(b.x - d.x * 3, b.y - d.y * 3, b.z - d.z * 3, d.x * 26 + rr(-3, 3), d.y * 26 + rr(-3, 3), d.z * 26 + rr(-3, 3), rr(0.35, 0.8), rr(0.9, 1.5), rr(2.4, 3.8), T.SMOKE, 0.44, 0.4, 0.38, { drag: 2 }); if (R() < dt * 60) fx.emit(b.x, b.y, b.z, d.x * 60 + rr(-9, 9), d.y * 60 + rr(-9, 9), d.z * 60 + rr(-9, 9), 0.3, 0.42, 0.04, T.SPARK, 4, 1.7, 0.5); return; }
      p1.copy(b).addScaledVector(d, -Math.min(24, t * 360 + 2)); fx.line(p1, b, 0.08, 0.95 * w, C[0] * 0.5, C[1] * 0.5, C[2] * 0.5, 2); fx.line(p1.copy(b).addScaledVector(d, -Math.min(13, t * 360 + 1)), b, 0.1, 0.36, C[0] * 1.25 + 0.5, C[1] * 1.25 + 0.5, C[2] * 1.25 + 0.3);
    },
    /** 打中：nx 朝外的方向 */
    hit(id, p, nx, { c = null, big = 0, rock = false } = {}) {
      const C = col(id, c), k = big ? 1.6 : 1; O.x = O.y = O.z = 0; side(nx);
      if (id === "lan") { put(p, nx, 0, 0, 0, 0, 0.1, rr(7, 10) * k, 2.4, T.STAR, C, 0.95, SO); put(p, nx, 0, 0, 0, 0, 0.12, 2.2, 4.6 * k, T.GLOW, C, 0.95, SO); if (!rock) put(p, nx, rr(3, 16), 0, rr(-7, 7), rr(-5, 9), rr(0.12, 0.22), 1.2, rr(2.8, 4.4) * k, T.FIRE, PLS, 1); if (R() < 0.45) put(p, nx, 4, 0, 0, 0, 0.26, 1.4, 9 * k, T.RING, C, 0.6, SO); for (let i = rock ? 0 : big ? 4 : low ? 1 : 2; i--; ) arc(p, 6 * k, C, 0.14); for (let i = chance(6 * k); i--; ) put(p, nx, rr(14, 70), 0, rr(-44, 44), rr(-30, 50), rr(0.16, 0.4), 0.5, 0.05, T.SPARK, C, 1, SO); return; }
      if (id === "ting") { put(p, nx, 0, 0, 0, 0, 0.07, rr(4, 6.5) * k, 1.5, T.STAR, WARM.ting, 0.85, SO); if (!rock) put(p, nx, rr(2, 14), 0, rr(-6, 6), rr(-4, 8), rr(0.1, 0.2), 0.8, rr(1.8, 2.8) * k, T.FIRE, [1.8, 0.7, 0.16], 1); for (let i = chance((rock ? 3 : 7) * k); i--; ) put(p, nx, rr(24, 110), 0, rr(-60, 60), rr(-34, 72), rr(0.14, 0.5), rr(0.34, 0.62), 0.05, T.SPARK, [4.8, 2.1, 0.5], 1, { grav: air ? 46 : 0, drag: 1.2, ad: -1 }); if (R() < (rock ? 0.8 : 0.35)) put(p, nx, rr(3, 9), 0, rr(-4, 4), rr(0, 6), rr(0.5, 1), 0.7, rr(2.2, 3.6), T.SMOKE, rock && air && fx.land ? fx.land.map((x) => x * 0.6) : [0.4, 0.37, 0.35], 1, { grav: air ? 4 : 0, drag: 1.6 }); if (R() < 0.08 * k) fx.debris(p, 1, 22, 0.24); return; }
      put(p, nx, 0, 0, 0, 0, 0.12, 6 * k, 2, T.STAR, C, 1); for (let i = chance(10); i--; ) put(p, nx, rr(20, 90), 0, rr(-50, 50), rr(-30, 60), rr(0.2, 0.6), 0.5, 0.04, T.SPARK, [4.6, 1.9, 0.5], 1, { grav: air ? 50 : 0, drag: 1 });
    },
    /** 燧的炮弹炸开：一团火、一圈冲击波、掀起来的碎块和土 */
    burst(p, k = 1, c = null) {
      fx.boom(p, 1.05 * k, c ? col("sui", c).map((x) => x * 0.4) : [1.5, 0.45, 0.12]); fx.emit(p.x, p.y, p.z, 0, 0, 0, 0.32, 3, 26 * k, T.RING, 2.6, 1.3, 0.5); fx.ball(p, 1.5, 13 * k, 0.24, [1.5, 0.7, 0.25], 0.7); fx.debris(p, (low ? 3 : 6) * k, 38, 0.5); fx.molten && fx.molten(p, 18 * k, 90, null, 0.55);
      if (air && floor) { const y = floor(p.x, p.z); if (p.y - y < 9) { p1.set(p.x, y, p.z); fx.dust(p1, 1.9 * k); fx.emit(p.x, y + 0.4, p.z, 0, 0, 0, 0.55, 3, 22 * k, T.FLAT, 1.6, 1.0, 0.6); for (let i = chance(5); i--; ) fx.emit(p.x + rr(-3, 3), y + 1, p.z + rr(-3, 3), rr(-7, 7), rr(26, 52), rr(-7, 7), rr(0.7, 1.2), 1.4, rr(4, 7), T.SMOKE, 0.5, 0.44, 0.4, { grav: 46, drag: 0.8 }); } }
    },
    /** 每帧：影弹、电弧、火舌、弹壳；停火后枪管冒烟 */
    tick(dt, W = null) {
      for (let i = gs.length - 1; i >= 0; i--) { const g = gs[i]; g.x += 430 * dt; if (g.x >= g.L) { p1.copy(g.p).addScaledVector(g.d, g.L); if (g.h) { p2.copy(g.d).negate(); if (g.h === 2) p2.set(g.d.x * 0.3, 1, g.d.z * 0.3).normalize(); F.hit(g.id, p1, p2, { rock: true }); if (g.h === 2 && air) { const c = fx.land || [0.9, 0.95, 1]; for (let j = low ? 1 : 2; j--; ) fx.emit(p1.x + rr(-0.6, 0.6), p1.y + 0.4, p1.z + rr(-0.6, 0.6), rr(-3, 3), rr(16, 34), rr(-3, 3), rr(0.5, 0.95), 0.8, rr(2.6, 4.2), T.SMOKE, c[0] * 0.6, c[1] * 0.6, c[2] * 0.6, { grav: 38, drag: 0.8 }); } } gs.splice(i, 1); continue; } if (g.x < 2) continue; p1.copy(g.p).addScaledVector(g.d, Math.max(0, g.x - g.len)); p2.copy(g.p).addScaledVector(g.d, g.x); fx.line(p1, p2, 0.06, g.w, g.C[0] * 0.42, g.C[1] * 0.42, g.C[2] * 0.42, 2); fx.line(p1.lerp(p2, 0.5), p2, 0.05, g.w * 0.34, g.C[0] * 0.9, g.C[1] * 0.9, g.C[2] * 0.9, 0); }
      for (let i = zs.length - 1; i >= 0; i--) { const z = zs[i]; z.t -= dt; if (z.t <= 0) { zs.splice(i, 1); continue; } const k = z.t / z.T; zap(z.a, z.b, 0.15 * k + 0.05, [z.c[0] * k, z.c[1] * k, z.c[2] * k], 0.24); }
      for (let i = tg.length - 1; i >= 0; i--) { const g = tg[i]; g.t -= dt; if (g.t <= 0) { tg.splice(i, 1); continue; } g.W.muzzle(p1, g.n); p2.copy(p1).addScaledVector(g.d, g.L); const c = g.c; if (c) { fx.line(p2, p1, 0.1, g.w, c[0] * 0.8, c[1] * 0.8, c[2] * 0.8, 2); fx.line(p1, p2.lerp(p1, 0.45), g.w * 0.5, 0.1, c[0] + 1.4, c[1] + 1, c[2] + 0.8, 0); } else { fx.line(p2, p1, 0.1, g.w, 3.2, 1.5, 0.35, 2); fx.line(p1, p2.lerp(p1, 0.45), g.w * 0.5, 0.1, 4, 3.2, 1.6, 0); } }
      if (W && W.id !== "lan" && W.on && W.st.T > 0.08 && W.st.T < 1.8) { smoke += dt * (W.id === "sui" ? 9 : 15 * W.st.hot) * (1.8 - W.st.T); if (smoke > 1) { smoke = 0; W.muzzle(p1, 0); fx.emit(p1.x + rr(-0.6, 0.6), p1.y + rr(-0.6, 0.6), p1.z + rr(-0.6, 0.6), rr(-2, 2), air ? rr(5, 10) : rr(-3, 3), rr(-2, 2), rr(0.7, 1.4), 0.6, rr(2.2, 3.4), T.SMOKE, 0.5, 0.47, 0.45, { drag: 1 }); } }
      let any = false; for (let i = 0; i < CN; i++) { const c = cs[i]; if (!c.on) continue; any = true; c.t += dt; if (c.t > (air ? 1.9 : 1.2)) { c.on = false; cm.setMatrixAt(i, Z0); continue; } if (air) c.v.y -= 52 * dt; c.p.addScaledVector(c.v, dt); if (c.p.y < c.y + 0.4 && c.v.y < 0) { c.p.y = c.y + 0.4; c.v.y *= -0.36; c.v.x *= 0.6; c.v.z *= 0.6; c.a.multiplyScalar(0.55); } c.r.addScaledVector(c.a, dt); const s = c.s * Math.min(1, ((air ? 1.9 : 1.2) - c.t) * 4); cm.setMatrixAt(i, M.compose(c.p, Q.setFromEuler(Eu.set(c.r.x, c.r.y, c.r.z)), Sc.set(s, s, s))); }
      cm.visible = any; if (any) cm.instanceMatrix.needsUpdate = true;
    },
    clear() { gs.length = zs.length = tg.length = 0; for (let i = 0; i < CN; i++) { cs[i].on = false; cm.setMatrixAt(i, Z0); } cm.instanceMatrix.needsUpdate = true; cm.visible = false; }, mesh: cm,
  };
  return F;
}
