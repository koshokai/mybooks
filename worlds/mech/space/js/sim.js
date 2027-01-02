/*
 * 星际样板关 · 战斗内核（不碰画面、不碰界面，可以在命令行里让机器人成百上千局地打）
 *
 * 设计要点
 * - 自动瞄准一直都在：准星大致对着谁，枪口和镜头就跟着谁。玩家不用一个个点，要判断的是：先打谁、打哪里、什么时候闪、挡、散热、绕背。
 * - 硬目标（壁 / 远星 / 静噪 / 蚀影）正面有装甲：没露出破绽时，正面命中只有很少的伤害。破绽来自绕背、打坏部位、弹反、躲开大招、逼它过热。
 * - 热量管一切：开火、导弹、推进、挥刀都积热。烧满就停火三秒；在热区里主动散热会立刻冷却，还有几秒加成。敌人守同样的规矩。
 */
import { ACT, HARD } from "./acts.js";
import { kit } from "./kit.js"; import { createTraits } from "../../js/boss.js";
import { plan, share, facing as faceTo, slide, SLIDE, LEN as ULEN, MAXT } from "../../js/ultra.js";
import { Vector3 as V } from "three";
import { createWorld, SITES, rng } from "./world.js";
import { SP, valid } from "./cast.js";

export const DIFF = {
  easy: { hp: 0.75, name: "巡航", dmg: 0.55, react: 1.45, tok: 1, fire: 0.75 },
  normal: { hp: 1.2, name: "标准", dmg: 1.25, react: 0.9, tok: 3, fire: 1.2 },
  hard: { hp: 1.5, name: "深渊", dmg: 1.65, react: 0.7, tok: 4, fire: 1.5 },
};
export const GUNS = {
  pulse: { name: "脉冲步枪", desc: "射速稳定，什么距离都能用", cd: 0.15, dmg: 13, sp: 820, heat: 2.1, spread: 0.004, n: 1, pen: 0 },
};
/** 默认主武器跟着机体走：射速和单发差很多，每秒伤害、积热一样 */
const MAIN = {
  lan: { name: "双枪「汐」", desc: "两把一起开火，一秒十四发，光弹连成两道线", cd: 0.072, dmg: 6.7, heat: 1.0, sp: 840, spread: 0.004, r: 0.9 },
  sui: { name: "重炮「震」", desc: "连射重炮，一秒五发，落点一路炸过去", cd: 0.2, dmg: 18.6, heat: 2.8, sp: 780, spread: 0.002, r: 1.7 },
  ting: { name: "超级加特林「掣」", desc: "八管转轮，一秒十四发，弹幕一直压着打", cd: 0.07, dmg: 6.1, heat: 0.98, sp: 860, spread: 0.008, r: 1.0 },
};
const MZ = { lan: [[-6.3, 4.9, 17], [6.3, 4.9, 17]], sui: [[-6, 2.9, 14], [-6, 2.9, 14]], ting: [[-5.8, 2.8, 14], [-5.8, 2.8, 14]] };
export function fitMain(unit) { Object.assign(GUNS.pulse, MAIN[unit] || MAIN.lan); }
export const PODS = {
  swarm: { name: "蜂群导弹", desc: "最多同时锁八个目标，清杂兵用", max: 8, step: 0.11, dmg: 30, heat: 2.2, cd: 5, turn: 3.0, sp: 250, r: 13, range: 2500 },
  pierce: { name: "穿甲弹", desc: "两发重弹，专打一个部位。锁定慢，怕诱饵", max: 2, step: 0.55, dmg: 150, heat: 9, cd: 6.5, turn: 1.9, sp: 300, r: 9, single: 1, pen: 0.6, range: 4000 },
  emp: { name: "电磁网", desc: "几乎没有伤害，但会让目标猛烈积热，还能打断干扰", max: 3, step: 0.4, dmg: 14, heat: 6, cd: 8, turn: 2.6, sp: 260, r: 22, emp: 46, range: 2800 },
};
export const MODS = {
  mirror: { name: "镜面护盾", desc: "弹反的时机放宽一半，弹回去的伤害更高", parry: 1.5, refl: 1.6 },
  fin: { name: "散热鳍", desc: "冷却快三成；装甲薄一成半", cool: 1.3, hp: 0.85 },
  vector: { name: "矢量喷口", desc: "闪避能连用两次，更省热；护盾挡下的伤害变少", dash: 2, dashHeat: 0.6, block: 0.75 },
};
export { DEX } from "../../js/dex.js"; import { DEX } from "../../js/dex.js"; /* 图鉴的文字和主页共用一份 */

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
const UP = new V(0, 1, 0), RAD = Math.PI / 180;
const a1 = new V(), a2 = new V(), a3 = new V(), a4 = new V(), a5 = new V(), b1 = new V(), b2 = new V(), b3 = new V();

/** 朝向 → 三根轴。x 是机体左侧（和模型一致），z 朝前 */
export function axes(o) { const cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), sy = Math.sin(o.yaw), cy = Math.cos(o.yaw); o.F.set(sy * cp, sp, cy * cp); o.X.set(cy, 0, -sy); o.U.crossVectors(o.F, o.X); return o; }
const local = (o, x, y, z, out) => out.copy(o.p).addScaledVector(o.X, x).addScaledVector(o.U, y).addScaledVector(o.F, z);
const segPt = (a, b, c, r) => { // 线段打球：返回 0..1，没打到 2
  b1.copy(b).sub(a); b2.copy(a).sub(c); const A = b1.lengthSq(), B = b2.dot(b1), C = b2.lengthSq() - r * r; if (C <= 0) return 0; if (A < 1e-9 || B > 0) return 2; const D = B * B - A * C; if (D < 0) return 2; const t = (-B - Math.sqrt(D)) / A; return t > 1 ? 2 : t; };

/** 部位都在机体坐标里（原点 = 腰部，机体高约 20） */
const MECH = [{ y: 1.8, r: 4.4 }, { y: -5, r: 3.8 }, { y: 7, r: 2.2 }];
const FOES = {
  drone: { hp: 34, r: 6, sp: 168, acc: 260, small: 1, turn: 3.2 },
  tower: { hp: 430, r: 11, sp: 0, acc: 0, turn: 1.4, fix: 1, cool: 0, body: [{ y: 0, r: 9 }, { y: 13, r: 6 }, { y: -13, r: 6 }], front: 0.34, parts: [] },
  heart: { hp: 4200, r: 30, sp: 0, acc: 0, turn: 1, fix: 1, cool: 0, body: [{ y: 0, r: 28 }], front: 0.22, parts: [] },
  rift: { fix: 1, hp: 760, r: 14, sp: 0, acc: 0, turn: 0, cool: 0, body: [{ y: 0, r: 14 }], front: 0.4, parts: [] },
  mote: { hp: 22, r: 5, sp: 120, acc: 150, small: 1, turn: 3 },
  wing: { hp: 60, r: 7, sp: 175, acc: 170, small: 1, turn: 2.2 },
  bi: { hp: 640, r: 8, sp: 62, acc: 70, turn: 0.62, cool: 13, body: MECH, front: 0.3, parts: [{ id: "thr", name: "喷口", at: [0, 4, -4.4], r: 3.9, hp: 110 }, { id: "gun", name: "盾牌", at: [0, 0, 9], r: 0, hp: 300 }, { id: "core", name: "核心", at: [0, 4, 3], r: 2.9, hp: 1e9 }] },
  duan: { hp: 440, r: 8, sp: 96, acc: 130, turn: 2, cool: 12, body: MECH, front: 0.45, blade: 1, parts: [{ id: "thr", name: "喷口", at: [0, 4, -4.4], r: 3.6, hp: 90 }, { id: "gun", name: "刀", at: [-3.6, 0, 6], r: 3.2, hp: 150 }, { id: "core", name: "核心", at: [0, 3, 3], r: 2.7, hp: 1e9 }] },
  yuan: { hp: 430, r: 8, sp: 78, acc: 90, turn: 1.5, cool: 16, body: MECH, front: 0.26, parts: [{ id: "thr", name: "喷口", at: [0, 4, -4.4], r: 3.6, hp: 80 }, { id: "gun", name: "长炮", at: [-3.4, 1, 10], r: 3.6, hp: 140 }, { id: "core", name: "核心", at: [0, 3, 3], r: 2.7, hp: 1e9 }] },
  jing: { hp: 320, r: 8, sp: 88, acc: 100, turn: 2, cool: 16, body: [{ y: 0, r: 5 }], front: 0.5, parts: [{ id: "thr", name: "喷口", at: [0, -5, -1], r: 3.2, hp: 60 }, { id: "gun", name: "天线环", at: [0, 7, 0], r: 4.6, hp: 80 }, { id: "core", name: "核心", at: [0, 0, 3.5], r: 2.6, hp: 1e9 }] },
  ace: { blade: 1, hp: 1900, r: 8, sp: 120, acc: 190, turn: 3.2, cool: 11, body: MECH, front: 0.32, parts: [{ id: "thr", name: "喷口", at: [0, 4, -4.4], r: 3.6, hp: 340 }, { id: "gun", name: "持枪臂", at: [-3.6, 1, 5], r: 3, hp: 300 }, { id: "core", name: "核心", at: [0, 3, 3], r: 2.7, hp: 1e9 }] },
};

export function createSim(opt = {}) {
  const o = { seed: 7, diff: "normal", gun: "pulse", pod: "swarm", mod: "mirror", auto: 2, scanned: {}, ...opt };
  fitMain(o.unit); const W = createWorld(o.seed), R = rng(o.seed * 7919 + 13), rr = (a, b) => a + (b - a) * R(), D = DIFF[o.diff], LT = o.loot || null; let Z = o.kit || kit(true), K = Z.pods(PODS), M = Z.mods(MODS), G = Z.gun(GUNS.pulse); /* Z：身上这套装备，见 kit.js */
  const ax = () => ({ F: new V(0, 0, 1), X: new V(1, 0, 0), U: new V(0, 1, 0) });
  o.unit = valid(o.unit); const U = SP[o.unit], UM = U.mel; /* 这台机体的手感，见 cast.js */ let Y = Z.body(); const maxOf = () => Math.round(1000 * U.hp * (M.hp || 1) * Y.hp), max = maxOf(); // Y：装甲、推进器、潮心核的加成
  const P = { ...ax(), p: new V(), v: new V(), yaw: 0, pitch: 0, hp: max, max, heat: 0, over: 0, overTry: 0, vent: 0, ventCd: 0, buff: 0, idle: 9, dashT: 0, dashCd: 0, dashN: M.dash || 1, inv: 0, guardT: 9, guard: false, parryCd: 0, fireCd: 0, charge: 0, misHold: 0, marks: [], misCd: 0, mel: null, melCd: 0, combo: 0, tgt: null, part: "auto", lock: 0, lost: 0, scan: 0, scanT: null, drift: false, zoom: false, stun: 0, boost: false, exec: null, jam: 0, warn: 0, dead: false, cam: new V(), aimP: new V(), lead: new V(), hasLead: false, shotN: 0 };
  const S = { o, unit: o.unit, W, P, D, t: 0, ev: [], foes: [], shots: [], missiles: [], flares: [], beams: [], wrecks: [], drops: [], haz: [], calm: [], recs: [], recN: o.recs || 0, site: SITES[0], stage: -1, tok: new Set(), slow: 0, god: false,
    stat: { shots: 0, hits: 0, parts: 0, parry: 0, vent: 0, over: 0, dodge: 0, exec: 0, dmg: 0, kills: 0, scans: 0, time: 0 }, scanned: { ...o.scanned }, fresh: {} };
  /** 首领专属的特性：规则在 ../../js/boss.js，和地面同一份 */
  const X = createTraits({
    hp: () => (P.dead ? 0 : P.hp / P.max), heal: (k) => { if (!P.dead) P.hp = Math.min(P.max, P.hp + P.max * k); },
    burn: (f, d) => { if (f.hp > 0 && !(f.inv > 0)) { ev("burn", { f, p: f.p.clone() }); damage(f, d, null, null, { kind: "burn", pen: 0.6 }); } },
    flock: (n) => { const L = S.foes.filter((f) => !(f.inv > 0) && !f.dead && f.p.distanceTo(P.p) < 1400).sort((a, b) => a.p.distanceToSquared(P.p) - b.p.distanceToSquared(P.p)).slice(0, n); if (!L.length) return; for (let i = 0; i < n; i++) launch("P", local(P, i % 2 ? 5 : -5, 6, -3, new V()), new V().copy(P.X).multiplyScalar(i % 2 ? 1 : -1).addScaledVector(P.U, 1 + (i >> 1) * 0.4).normalize(), 240, L[i % L.length], { dmg: 40 * Z.dmg, turn: 4.2, r: 11, life: 7, delay: i * 0.07 }); ev("missiles", { n }); },
    cue: (id) => ev("sig", { id }),
    /** 流派套装 4 / 6 件的出手：和地面同一套规则，数值按太空的尺度 */
    kit: (k, f) => {
      const near = (r) => S.foes.filter((q) => !(q.inv > 0) && !q.dead && q.p.distanceTo(P.p) - q.r < r), hurt = (q, d, kind) => damage(q, d, null, null, { kind, pen: 0.6, p: q.p });
      if (k === "shock") { ev("blast", { p: P.p.clone() }); for (const q of near(150)) hurt(q, 120 * Z.dmg, "kit"); } else if (k === "snipe") { if (f && f.hp > 0 && !(f.inv > 0)) { ev("chain", { a: f.p.clone().addScaledVector(P.U, 160), b: f.p.clone() }); ev("pop", { p: f.p.clone() }); hurt(f, 110 * Z.gunK, "kit"); } }
      else if (k === "edge") { for (const q of near(230)) { if (new V().copy(q.p).sub(P.p).normalize().dot(P.F) < 0.7) continue; ev("chain", { a: P.p.clone(), b: q.p.clone() }); hurt(q, 130 * Z.mel, "kit"); } }
      else for (const q of near(200).sort((a, b) => a.p.distanceToSquared(P.p) - b.p.distanceToSquared(P.p)).slice(0, 3)) { ev("chain", { a: q.p.clone().addScaledVector(P.X, 14), b: q.p.clone().addScaledVector(P.X, -14) }); hurt(q, 34 * Z.mel, "kit"); }
    },
  });
  const ev = (t, d = {}) => { d.t = t; if (S.ev.length < 400) S.ev.push(d); return d; };
  X.set(Z.sg); const alive = () => S.foes;
  const elite = (f) => !f.T.small;

  // ———————————————— 热量（敌我同一套） ————————————————
  function addHeat(h) { if (P.buff > 2.2) return; P.heat += h * U.hot * (P.buff > 0 ? 0.6 : 1); P.idle = 0; if (P.heat >= 100 && P.over <= 0) { P.heat = 100; P.over = S.OV; P.overTry = 1; P.guard = false; P.marks.length = 0; P.charge = 0; S.stat.over++; ev("over"); } }
  const HOT = [68, 94]; S.HOT = HOT; const tuneY = () => { HOT[0] = 94 - 26 * Math.min(1.7, Y.hot); S.OV = 3.2; }; tuneY();
  /** 散热：热区里按 = 完美散热；过热后还有一次抢救机会（指针扫过亮区时按） */
  /** 散热：任何时候按都有回应。还差一秒左右就先记着，到点自动散 */
  function ventIn(I) { if (P.over > 0) P.ventQ = 0; if (I.vent) vent(); else if (P.ventQ && P.ventCd <= 0) { P.ventQ = 0; if (P.heat >= 18) vent(); } }
  function vent() {
    if (P.over > 0) { if (!P.overTry) { ev("ventNo", { k: "over", left: P.over }); return; } P.overTry = 0; const u = 1 - P.over / S.OV; if (u > 0.34 && u < 0.52) { P.over = 0; P.heat = 25; ev("save"); S.stat.vent++; } else { P.over = Math.min(S.OV, P.over + 0.7); ev("ventBad", { late: u > 0.5 }); } return; }
    if (P.ventCd > 0) { if (P.ventCd < 1.1) P.ventQ = 1; else ev("ventNo", { k: "cd", left: P.ventCd }); return; } P.ventQ = 0; if (P.heat >= HOT[0] && P.heat <= HOT[1]) { P.heat = 6; P.buff = 4; P.ventCd = P.ventM = 1.2; S.stat.vent++; ev("vent", { good: 1 }); return; }
    if (P.heat < 18) { ev("ventNo", { k: "cold" }); return; } P.vent = 0.75; P.ventCd = P.ventM = 2.2; ev("vent", { good: 0 });
  }

  // ———————————————— 受伤 ————————————————
  /** kind: bolt 子弹 / mis 导弹 / beam 狙击 / melee 近战 / burn 热浪 */
  function hurt(d, from, kind, src) {
    if (P.dead || P.exec) return "miss"; if (P.dashT > 0 || P.inv > 0) { if (P.dashT > 0) { S.stat.dodge++; X.dodge(); ev("dodge", { kind }); } return "dodge"; }
    if (P.still > 2 && kind !== "burn") d *= 1 + Math.min(1.2, (P.still - 2) * 0.4); // 停着不动：被集火，越久越疼
    a5.copy(from).sub(P.p).normalize(); const face = a5.dot(P.F);
    if (P.guard && kind !== "burn" && face > -0.25) {
      const pw = 0.24 * (M.parry || 1) * (kind === "melee" ? 1.25 : 1); if (P.guardT < pw && !P.guardUsed) { S.stat.parry++; X.parry(); P.heat = Math.max(0, P.heat - 18); P.inv = 0.3; ev("parry", { p: P.p.clone().addScaledVector(a5, 8), kind, src }); S.slow = Math.max(S.slow, kind === "bolt" ? 0.12 : 0.35); return "parry"; }
      if (kind !== "beam") { d *= 0.28 / ((M.block || 1) * Y.blk); addHeat(d * 0.22 + 4); ev("block", { p: P.p.clone().addScaledVector(a5, 7) }); } else d *= 0.7;
    }
    d *= D.dmg * (S.aid || 1) * U.res * Y.res; if (P.over > 0) d *= 1.15; if (P.jet) d *= 1.4; if (S.god) d = 0; d = X.hit(d, P.max); P.hp -= d; P.hitT = S.t; S.stat.dmg += d; if (P.scan > 0) P.scan = P.scanT && !P.scanT.parts && !P.scanT.poi ? Math.max(0.01, P.scan - 0.3) : 0; /* 修装甲时挨打只退一截，不清零 */ ev("hurt", { d, from: from.clone(), kind }); if (d > 90) { P.stun = 0.28; P.mel = null; }
    if (P.hp <= 0 && Y.last && !S.lastUsed) { S.lastUsed = 1; P.hp = P.max * 0.3; P.inv = 1.6; S.slow = Math.max(S.slow, 0.5); ev("last", { p: P.p.clone() }); } // 不沉：保住一口气，一次出击一次
    if (P.hp <= 0) { P.hp = 0; P.dead = true; ev("dead", { by: src ? src.kind : kind }); } return "hit";
  }

  // ———————————————— 敌人：生成、命中、伤害 ————————————————
  let uid = 0; const goldDone = {};
  /** 从一公里多外高速冲进战场：远程导弹能先打一轮。航线上有石头就换个角度，都不通就还在原地出现；从裂口里出来的不走这条 */
  const FAR = { mote: 1, wing: 1, bi: 1, duan: 1, yuan: 1, jing: 1 };
  function farIn(f, x) {
    if (!FAR[f.kind] || x.flee || x.here || o.farIn === 0 || S.foes.some((q) => q.kind === "rift" && q.p.distanceTo(f.p) < 90)) return; a1.copy(f.p).sub(P.p); if (a1.length() < 150) return; a1.normalize();
    for (let k = 0; k < 6; k++) { a2.copy(a1); a2.x += rr(-1, 1) * 0.12 * k; a2.y += rr(-0.4, 1) * 0.1 * (k + 0.5); a2.z += rr(-1, 1) * 0.12 * k; a3.copy(f.p).addScaledVector(a2.normalize(), rr(1000, 1400)); if (W.seg(f.p, a3, f.r + 8) <= 1) continue; f.to = f.p.clone(); f.p.copy(a3); f.toT = 0; f.v.copy(a2).multiplyScalar(-500); return; }
  }
  function enter(f, dt) { f.toT += dt; a1.copy(f.to).sub(f.p); const d = a1.length(); if (d < 45 || f.toT > 7) { f.to = null; f.v.multiplyScalar(0.5); return; } turnTo(f, f.to, 5, dt); f.v.lerp(a1.multiplyScalar(clamp(d * 1.5, 130, 520) / d), Math.min(1, dt * 4)); moveFoe(f, dt); }
  function spawn(kind, p, x = {}) {
    const T = FOES[kind], f = { ...ax(), id: ++uid, kind, T, p: p.clone(), v: new V(), yaw: 0, pitch: 0, hp: T.hp, max: T.hp, r: T.r, heat: 0, idle: 9, open: 0, stag: 0, st: "in", t: 0, cd: rr(1, 2), born: S.t, goal: p.clone(), gT: 0, jam: 0, warn: 0, flareCd: 0, flash: 0, los: false, losT: rr(0, 0.15), seed: rr(0, 100), aim: new V(0, 0, 1), look: P.p.clone(), dash: 0, react: 0, front: 0, ...x };
    f.parts = (T.parts || []).map((q) => ({ ...q, max: q.hp, off: false })); for (const q of f.parts) f[q.id] = q; { const k = D.hp * (f.T.small ? 1 + 0.12 * (HARD - 1) : kind === "rift" || kind === "tower" || kind === "heart" ? 1 : (kind === "ace" ? 2.9 : 1.5) + 0.12 * (HARD - 1)) * (f.T.small || kind === "rift" || kind === "tower" || kind === "heart" ? Z.foe : Z.elite); f.hp *= k; f.max *= k; for (const q of f.parts) if (q.hp < 1e8) { q.hp *= k; q.max *= k; } f.skCd = rr(3.5, 6); f.volT = rr(4, 9); f.caT = rr(2, 4); f.jcT = rr(8, 11); }
    if (LT && SK[kind] && !f.T.fix && !goldDone[S.stage] && !S.foes.some((q) => q.gold)) { f.gold = 1; if (kind !== "ace") { f.hp *= 1.3; f.max *= 1.3; } f.skCd *= 0.7; ev("gold", { f }); }
    a1.copy(P.p).sub(p); f.yaw = Math.atan2(a1.x, a1.z); axes(f); farIn(f, x); S.foes.push(f); ev("spawn", { f }); return f;
  }
  /** 装甲是不是敞着：散热、失衡、开火后 */
  const isOpen = (f) => f.open > 0 || f.stag > 0;
  const shieldUp = (f) => f.kind === "bi" && !f.gun.off && !isOpen(f);
  /** 线段打敌人：返回 { t, part }，part = null 表示打在机身上，"shield" 是盾面，"blade" 是格挡 */
  const HIT = { t: 2, part: null };
  function hitFoe(f, a, b, pad) {
    HIT.t = 2; HIT.part = null; const cr = f.T.small ? f.r : 17; if (segPt(a, b, f.p, cr + pad) > 1) return HIT;
    if (f.T.small) { HIT.t = segPt(a, b, f.p, f.r + pad); return HIT; }
    if (shieldUp(f)) { a4.copy(a).sub(f.p); a5.copy(b).sub(f.p); const za = a4.dot(f.F) - 9, zb = a5.dot(f.F) - 9; if (za > 0 && zb <= 0) { const u = za / (za - zb); a4.lerp(a5, u); const x = a4.dot(f.X), y = a4.dot(f.U); if (Math.abs(x) < 8.5 + pad && Math.abs(y) < 12.5 + pad) { HIT.t = u; HIT.part = "shield"; return HIT; } } }
    if (f.st === "deflect") { a4.copy(b).sub(a).normalize(); if (a4.dot(f.F) < -0.35) { const t = segPt(a, b, f.p, 11 + pad); if (t <= 1) { HIT.t = t; HIT.part = "blade"; return HIT; } } }
    for (const q of f.parts) { if (q.off || !q.r) continue; const t = segPt(a, b, local(f, ...q.at, a4), q.r + pad); if (t < HIT.t) { HIT.t = t; HIT.part = q; } }
    for (const q of f.T.body) { const t = segPt(a, b, local(f, 0, q.y, 0, a4), q.r + pad); if (t < HIT.t - 1e-4) { HIT.t = t; HIT.part = null; } }
    return HIT;
  }
  /** dir：伤害来的方向（飞行方向）。pen：穿甲比例 */
  function damage(f, d, part, dir, { pen = 0, melee = 0, kind = "gun", p, q = 0 } = {}) {
    if (f.hp <= 0) return 0; if (f.flee && kind !== "bomb" && kind !== "ult" && (kind === "ally" || P.p.distanceTo(f.p) > 240)) { if (kind !== "ally") ev("dmg", { f, n: 0, p: (p || f.p).clone(), shield: 1, weak: 1, far: 1 }); return 0; } if (kind !== "ally") d *= X.out() * (P.buff > 0 ? 1.25 : 1); let cr = 0; if ((kind === "gun" || melee) && Z.crit > 0 && R() < Z.crit) { d *= 1.6; cr = 1; } const op = isOpen(f), back = dir ? dir.dot(f.F) > 0.25 : false; f.flash = 1; let crit = 0, k = 1;
    if (f.T.small) k = 1;
    else {
      const arm = op || back ? 1 : lerp(f.T.front, 1, Math.max(pen, S.scanned[f.kind] ? 0.12 : 0)); // 正面装甲：扫描过的目标能找到接缝
      if (part && part.id) { k = part.id === "core" ? (op ? 2.0 : 0.8 * arm) : 0.65 * (op ? 1.2 : 1) * (part.id === "thr" ? 1 : lerp(arm, 1, 0.6)); crit = part.id === "core" && op ? 1 : 0; if (part.hp < 1e8) { part.hp -= d * (op ? 1.2 : 1) * (part.id === "thr" ? 1 : lerp(arm, 1, 0.5)); if (part.hp <= 0 && !part.off) breakPart(f, part); } if (part.id === "thr" && back) k *= 1.25; }
      else k = 0.75 * arm * (op ? 1.35 : 1) * (back ? 1.3 : 1);
      if (f.brk > 0) k *= 1.6; if (kind !== "ally" && (crit || back)) k *= X.weak(); /* 晶雾狙击：打中要害 */
      if (melee) { k *= back ? 1.5 : 1; if (S.cast && S.cast.f === f) S.cast.cut = 9; } else if (kind === "mis" && S.cast && S.cast.f === f) S.cast.cut++;
    }
    const n = d * k; f.hp -= n; if (f.floor && f.hp <= f.floor) { f.hp = f.floor; if (!f.yield) { f.yield = 1; f.inv = 1e9; ev("yield", { f }); } } ev("dmg", { f, n, p: (p || f.p).clone(), crit: crit || cr || back && !f.T.small || kind === "ult" ? 1 : 0, weak: k < 0.45 && kind !== "ult" ? 1 : 0, part: part && part.id, kind, q }); if (f.hp <= 0) kill(f); else if (f.kind === "ace" && f.phase !== 2 && f.hp < f.max * 0.5) phase2(f); return n;
  }
  function breakPart(f, q) {
    q.off = true; q.hp = 0; f.stag = Math.max(f.stag, f.kind === "ace" ? 2.4 : 2.0); f.st = "hit"; f.t = 0; f.front = 0; S.tok.delete(f); S.stat.parts++; if (P.tgt === f && P.part === q.id) P.part = "auto"; ev("break", { f, q, p: local(f, ...q.at, new V()) }); S.slow = Math.max(S.slow, 0.22); S.fresh["break:" + f.kind + ":" + q.id] = 1;
  }
  function kill(f, how) { f.hp = 0; f.dead = true; const i = S.foes.indexOf(f); if (i >= 0) S.foes.splice(i, 1); S.tok.delete(f); S.stat.kills++; if (how !== "fled") X.kill(); if (how !== "fled" && how !== "siege" && !(P.ultT > 0)) { const u0 = P.ult || 0; P.ult = Math.min(100, u0 + (f.T.small ? 6 : 24) * Y.ult); if (u0 < 100 && P.ult >= 100) ev("ultReady", {}); } if (Y.chain && how !== "fled" && (S.chainN = (S.chainN || 0) + 1) % 25 === 0) { P.misCd = 0; P.hp = Math.min(P.max, P.hp + P.max * 0.1); ev("res", { p: P.p.clone() }); } if (P.tgt === f) { P.tgt = null; P.lock = 0; } P.marks = P.marks.filter((m) => m !== f); ev("kill", { f, how }); if (o.sig && how !== "fled" && (f.kind === "ace" || f.kind === "heart") && !S.foes.some((q) => q.kind === "ace")) { const it = o.sig(S.stage); if (it) { S.drops.push({ p: f.p.clone(), v: f.v.clone().multiplyScalar(0.1).addScaledVector(UP, 24), it, t: 0 }); ev("drop", { it, p: f.p.clone() }); } } if (f.kind === "rift") { S.slow = Math.max(S.slow, 0.6); P.heat = Math.max(0, P.heat - 40); for (const q of [...S.foes]) if (q.T.small && !q.flee && q.p.distanceTo(f.p) < 170) damage(q, 60, null, null, { kind: "bomb" }); ev("riftEnd", { p: f.p.clone() }); } else if (elite(f)) { S.wrecks.push((f.wreck = { p: f.p.clone(), v: f.v.clone().multiplyScalar(0.15), kind: f.kind, t: 0, k: 0 })); if (LT && how !== "fled" && (f.gold || f.kind === "ace" || !S.dropN || R() < 0.6)) { const lk = (f.kind === "ace" ? 2 : 1) * (o.diff === "hard" ? 1.8 : o.diff === "easy" ? 0.8 : 1); if (f.gold) goldDone[S.stage] = 1; for (let i = 0, n = f.kind === "ace" ? 2 : 1; i < n; i++) { const it = LT(lk, f.gold || (f.kind === "ace" && !i) ? 1 : 0); S.dropN = (S.dropN || 0) + 1; S.drops.push({ p: f.p.clone(), v: f.v.clone().multiplyScalar(0.1).addScaledVector(UP, 14).addScaledVector(P.X, i * 20), it, t: 0 }); ev("drop", { it, p: f.p.clone() }); } } P.heat = Math.max(0, P.heat - 25); S.slow = Math.max(S.slow, 0.5); } }
  function stagger(f, t) { if (f.T.fix) return; if (f.T.small) { damage(f, 60, null, null); return; } f.stag = Math.max(f.stag, t); f.st = "hit"; f.t = 0; f.front = 0; f.charge = 0; S.tok.delete(f); ev("stagger", { f }); }
  function foeHeat(f, h) { if (f.T.fix) return; f.heat += h; f.idle = 0; if (f.heat >= 100 && f.open <= 0) { f.heat = 100; f.open = f.kind === "ace" ? 3.1 : 3.0; f.st = "vent"; f.t = 0; S.tok.delete(f); ev("foeOver", { f }); } }
  function phase2(f) { f.phase = 2; f.st = "hit"; f.t = 0; f.stag = 0; f.open = 0; f.heat = 0; f.quiet = 2.6; f.inv = 2.6; S.tok.delete(f); ev("phase2", { f }); }

  // ———————————————— 弹药 ————————————————
  const shoot = (own, p, dir, sp, dmg, x = {}) => { if (own === "P" && !x.bomb) sp += P.v.dot(dir); else if (x.ally && x.ally.v) sp += x.ally.v.dot(dir); /* 子弹带上开枪者沿枪口方向的速度 */ const s = { own, p: p.clone(), q: p.clone(), v: dir.clone().multiplyScalar(sp), dmg, t: 0, life: 1.8, r: 0.9, ...x }; S.shots.push(s); return s; };
  function launch(own, p, dir, sp, tgt, x = {}) { const m = { own, p: p.clone(), q: p.clone(), v: dir.clone().multiplyScalar(sp * 0.45), sp, tgt, t: 0, life: 6, turn: 2.4, dmg: 30, r: 10, hp: 1, seed: rr(0, 9), ...x }; if (own === "P") m.v.add(P.v); S.missiles.push(m); return m; }
  function flare(f) { for (let i = 0; i < 6; i++) S.flares.push({ p: f.p.clone(), v: new V(rr(-1, 1), rr(-0.4, 1), rr(-1, 1)).normalize().multiplyScalar(rr(30, 62)).addScaledVector(f.v, 0.4), t: 0 }); f.flareCd = f.kind === "jing" ? 6 : 10; ev("flare", { p: f.p.clone() }); for (const m of S.missiles) if (m.own === "P" && m.tgt && m.tgt.p && (m.tgt === f || m.tgt.p.distanceTo(f.p) < 130) && m.p.distanceTo(m.tgt.p) > 55 && R() < K.fool) m.tgt = S.flares[S.flares.length - 1 - ((R() * 6) | 0)]; }
  /** 追踪。先取原来的速度再转向（曾经写反，导弹一转向就只剩每秒十几米，停在半空）。
   *  我方的转大弯时先减速、越飞转得越紧，不会绕着目标打圈；目标先死了就换附近的敌人 */
  /** 我方导弹的推力：真空里没有阻力，目标在前面就一直加速到最高速，撞上为止；只有目标跑到侧面、身后，要掉头时才减速 */
  function thrust(m, sp, an, dt) { const top = m.sp * 2.6, a = m.sp * 1.1 * dt; return an > 0.6 ? (sp > m.sp * 0.6 ? Math.max(m.sp * 0.6, sp - a * 2.4) : sp + a) : Math.max(sp, Math.min(top, sp + a)); }
  /** 爆炸和目标之间有没有石头挡着（炸点贴着的那块石头不算） */
  const shelter = (p, q) => { const h = W.seg(q, p); return h < 1 && (1 - h) * q.distanceTo(p) > 14; };
  /** 远射的导弹自己绕石头：想走的方向（a1）前面有石头挡着，就往擦边的那一侧偏 */
  function dodgeRock(m, L) {
    a2.copy(m.p).addScaledVector(a1, L); const pad = 24; for (const q of W.query(Math.min(m.p.x, a2.x) - pad, Math.min(m.p.y, a2.y) - pad, Math.min(m.p.z, a2.z) - pad, Math.max(m.p.x, a2.x) + pad, Math.max(m.p.y, a2.y) + pad, Math.max(m.p.z, a2.z) + pad)) {
      a3.copy(q.c).sub(m.p); const t = a3.dot(a1); if (t <= 0 || t > L + q.r) continue; a4.copy(a1).multiplyScalar(t).sub(a3); const l = a4.length(), need = q.r + 16; if (l < need) a1.addScaledVector(a4.multiplyScalar(1 / Math.max(l, 0.1)), (need - l + 8) / Math.max(t, 45)).normalize();
    }
  }
  function steerMissile(m, dt) {
    const own = m.own === "P"; m.t += dt; if (own && m.tgt && m.tgt.dead && m.tgt.T) { let b = null, bd = 500; for (const f of S.foes) { if (f.dead || f.inv > 0 || jammedAt(f.p)) continue; const d = f.p.distanceTo(m.p); if (d < bd) { bd = d; b = f; } } m.tgt = b; m.part = null; if (b) m.life = Math.max(m.life, Math.min(8, m.t + 2.5)); }
    if (m.t > 0.28 && m.tgt && !m.tgt.dead) { const T = m.tgt; a1.copy(T.p); if (m.part && T.parts) { const q = T[m.part]; if (q && !q.off && q.r) local(T, ...q.at, a1); } const d = a1.distanceTo(m.p), tt = own ? Math.min(2, d / Math.max(m.sp, m.v.length())) : Math.min(1.2, d / m.sp), far = own && (m.far ??= d > 450);
      if (T.v) a1.addScaledVector(T.v, tt * 0.8); a1.sub(m.p).normalize(); if (far && d > 130) dodgeRock(m, Math.min(d - 60, 60 + m.v.length() * 0.5));
      if (own && jammedAt(m.p)) m.tgt = null; else { const sp = m.v.length(); a2.copy(m.v).normalize(); const an = Math.acos(clamp(a2.dot(a1), -1, 1)), k = m.turn * dt * clamp(m.t * 1.6, 0.3, 1) * (own ? (1 + Math.min(1, m.t * 0.35)) * Math.min(1, m.sp * 1.7 / sp) : 1); if (an > 1e-3) { a2.lerp(a1, Math.min(1, k / an)).normalize(); } m.v.copy(a2).multiplyScalar(own ? thrust(m, sp, an, dt) : lerp(sp, m.sp, Math.min(1, dt * 2.6))); } }
    else if (!own) m.v.setLength(lerp(m.v.length(), m.sp, Math.min(1, dt * 2)));
    m.q.copy(m.p); m.p.addScaledVector(m.v, dt);
  }
  const jammedAt = (p) => { for (const f of S.foes) if (f.kind === "jing" && f.jam && f.p.distanceTo(p) < f.jam) return f; return null; };

  // ———————————————— 玩家：锁定与瞄准 ————————————————
  const CAM = (out, z) => (P.jet ? out.copy(P.p).addScaledVector(P.U, 17 * U.cam).addScaledVector(P.F, -52 * U.cam) : out.copy(P.p).addScaledVector(P.U, z ? 13 : 12.5 * U.cam).addScaledVector(P.X, z ? -6 : -5 * U.cam).addScaledVector(P.F, z ? 6 : -42 * U.cam)); S.camPos = CAM;
  function intercept(from, tp, tv, sp, out) { a1.copy(tp).sub(from); const A = tv.lengthSq() - sp * sp, B = 2 * a1.dot(tv), C = a1.lengthSq(); let t; const Q = B * B - 4 * A * C; if (Q < 0 || Math.abs(A) < 1e-3) t = Math.sqrt(C) / sp; else { const s = Math.sqrt(Q), t1 = (-B - s) / (2 * A), t2 = (-B + s) / (2 * A); t = Math.min(t1 > 0 ? t1 : 9, t2 > 0 ? t2 : 9); if (t > 8) t = Math.sqrt(C) / sp; } return out.copy(tp).addScaledVector(tv, t); }
  /** 自动选部位：核心敞开打核心；看得见背后打喷口；否则打武器 */
  function pickPart(f) {
    if (!f.parts.length) return null; if (P.part !== "auto") { const q = f[P.part]; if (q && !q.off) return q; }
    a1.copy(P.p).sub(f.p).normalize(); const front = a1.dot(f.F); if (isOpen(f)) return front > -0.1 ? f.core : f.thr.off ? f.core : f.thr; if (front < 0.15 && !f.thr.off) return f.thr; if (!f.gun.off && f.gun.r) return f.gun; return f.core;
  }
  const partPos = (f, q, out) => (q && f.parts.length ? local(f, ...q.at, out) : out.copy(f.p)); S.partPos = partPos; S.pickPart = pickPart;
  function targeting(dt, I) {
    axes(P); CAM(P.cam, P.zoom); const jf = jammedAt(P.p); P.jam = jf ? 1 : 0;
    const score = (f, cone) => { a1.copy(f.p).sub(P.cam); const d = a1.length(); if (d > 2600) return 1e9; if (f.yield) return 1e9; const seal = f.sealed ? 60 : 0; const an = Math.acos(clamp(a1.divideScalar(d).dot(P.F), -1, 1)); if (an > cone) return 1e9; let s = an * 60 + d * 0.035 + seal; if (!f.los) s += 26; if (f === P.tgt) s -= 7; if (elite(f)) s -= isOpen(f) ? 14 : 3; return s; };
    if (I.next) { const L = S.foes.filter((f) => f !== P.tgt && score(f, 1.3) < 1e8).sort((x, y) => (x === P.prev) - (y === P.prev) || score(x, 1.3) - score(y, 1.3)); if (L[0]) { P.prev = P.tgt; P.tgt = L[0]; P.manual = 6; P.part = "auto"; ev("target", { f: L[0] }); } }
    P.manual = Math.max(0, (P.manual || 0) - dt);
    // 自动：准星附近的最佳目标。手动点过的目标会咬住一阵
    const keep = P.tgt && !P.tgt.dead && score(P.tgt, P.manual ? 1.9 : o.auto ? 0.85 : 0.6) < 1e8; if (!keep) P.tgt = null;
    if (!P.manual || !P.tgt) { let b = P.tgt, bs = P.tgt ? score(P.tgt, 2) - (elite(P.tgt) ? 10 : 0) : 1e8; for (const f of S.foes) { const s = score(f, o.auto === 2 ? 0.7 : 0.35); if (s < bs) { bs = s; b = f; } } if (b !== P.tgt) { P.tgt = b; P.lock = 0; P.part = "auto"; } }
    P.hasLead = false; const T = P.tgt; if (T) {
      if (!T.los) P.lost += dt; else P.lost = 0; P.lock = clamp(P.lock + (jf || P.lost > 0.6 ? -dt * 4 : dt * 3.2), 0, 1); P.q = pickPart(T); partPos(T, P.q, a3); P.tp = (P.tp || new V()).copy(a3); intercept(muzzle(b3), a3, T.v, (P.jet ? 900 : G.sp) + P.v.dot(P.F), P.lead); P.hasLead = P.lock >= 1; P.dist = T.p.distanceTo(P.p);
    } else { P.lock = 0; P.q = null; }
  }
  const mzs = MZ[o.unit] || MZ.lan, muzzle = (out) => local(P, ...mzs[P.shotN % 2], out); /* 子弹从看得见的那个枪口出去 */
  function fireDir(out) {
    muzzle(b3); const T = P.tgt; let d = 700; if (T) d = a2.copy(T.p).sub(P.cam).dot(P.F); d = Math.max(60, d); a1.copy(P.cam).addScaledVector(P.F, d); if (!T) { const h = W.seg(P.cam, a2.copy(P.cam).addScaledVector(P.F, 700)); if (h <= 1) a1.lerpVectors(P.cam, a2, h); }
    out.copy(a1).sub(b3).normalize(); if (P.hasLead) { a2.copy(P.lead).sub(b3).normalize(); const an = Math.acos(clamp(a2.dot(out), -1, 1)); const cone = [0.012, 0.09, 0.42][o.auto]; if (an < cone) out.copy(a2); } return out;
  }
  function shootGun(k = 1) {
    fireDir(b2); const g = G, d = a4.copy(b2); muzzle(b3); for (let i = 0; i < g.n; i++) { a5.copy(d); if (g.spread) { a5.x += rr(-1, 1) * g.spread; a5.y += rr(-1, 1) * g.spread; a5.z += rr(-1, 1) * g.spread; a5.normalize(); } shoot("P", b3, a5, g.sp * (g.n > 1 ? rr(0.9, 1.08) : 1), g.dmg * k, { pen: g.pen, life: 1.7, r: g.r || 0.9, u: g.u, thru: g.thru, boom: g.boom, col: g.col, big: g.q === 3 }); }
    const sk = X.shot(g.cd); if (sk) { const D = ((g.dmg * g.n) / g.cd) * sk * k; shoot("P", b3, d, g.sp * 0.8, D, { pen: Math.max(0.15, g.pen), life: 1.8, r: 2.6, boom: 0.5, forge: 1 }); ev("forge", { p: b3.clone() }); } P.shotN++; S.stat.shots += g.n; P.fireCd = Math.min(0, P.fireCd) + g.cd; addHeat(g.heat); P.noise = (P.noise || 0) + 1; ev("shot", { p: b3.clone(), d: d.clone(), gun: G.id, k, n: P.shotN - 1 });
  }

  // ———————————————— 潮涌（必杀）————————————————
  /* 站定不动，三秒一套：蓄力 → 释放 → 一起倒下。演出和节奏在 ../../js/ultra.js，地面和太空同一份；这里只管朝哪边、打谁、打多少 */
  let UL = null;
  function ultStart() {
    const id = share[o.unit] ? o.unit : "lan", O = P.p.clone(), dist = (f) => f.p.distanceTo(O), az = (f) => Math.atan2(f.p.x - O.x, f.p.z - O.z), el = (f) => Math.atan2(f.p.y - O.y, Math.hypot(f.p.x - O.x, f.p.z - O.z)), L = S.foes.filter((f) => !(f.inv > 3) && dist(f) < 1100); if (!L.length) return ev("ultNo", {});
    const m0 = L.includes(P.tgt) && !(P.tgt.T.small && L.some((f) => !f.T.small && dist(f) < 700)) ? P.tgt : null, wt = (f) => f === m0 ? 6 : (f.T.small ? 0.25 : 1) * clamp(1.35 - dist(f) / 900, 0.3, 1.2), lim = id === "sui" ? 0.92 : id === "lan" ? 1 : 9; let yaw = wrap(P.yaw + faceTo(L.map((f) => ({ a: wrap(az(f) - P.yaw), w: wt(f) })))); const off = (f) => Math.abs(wrap(az(f) - yaw));
    if (!L.some((f) => off(f) < 0.9)) yaw = az(m0 || L.reduce((a, b) => (dist(b) < dist(a) ? b : a)));
    const hop = { a: P.p.clone(), v: P.v.clone(), b: null }; { /* 大家伙贴在脸上：顺势往后滑开 */ let back = 0; for (const f of L) if (!f.T.small && off(f) < 1.1) back = Math.max(back, Math.min(150, Math.max(46, f.r * 2.6)) - dist(f)); a1.copy(P.v).multiplyScalar(0.15); a1.x -= Math.sin(yaw) * back; a1.z -= Math.cos(yaw) * back; const d = a1.length(); a2.copy(P.p).addScaledVector(a1, 1 + 10 / Math.max(d, 1)); const h = d > 0.5 ? S.W.seg(P.p, a2, 5) : 0; O.addScaledVector(a1, h > 1 ? 1 : Math.max(0, (h * (d + 10) - 10) / Math.max(d, 1))); hop.b = O.clone(); if (back > 8) ev("dash", { d: new V(-Math.sin(yaw), 0, -Math.cos(yaw)) }); if (m0 && off(m0) < 1.1) yaw = wrap(yaw + wrap(az(m0) - yaw) * 0.6); }
    let e = 0, w = 0; for (const f of L) if (off(f) < 0.9) { const k = wt(f); e += el(f) * k; w += k; } const pitch = clamp(e / (w || 1), -0.8, 0.8), sy = Math.sin(yaw), cy = Math.cos(yaw), cp = Math.cos(pitch), F = new V(sy * cp, Math.sin(pitch), cy * cp), rx = new V(cy, 0, -sy), fr = { O, F, R: rx.clone().negate(), U: new V().crossVectors(F, rx) };
    let A = L.filter((f) => off(f) < lim && (id === "ting" || Math.abs(el(f) - pitch) < 0.8)); if (!A.length) A = [m0 || L[0]]; A.sort((x, y) => (y === m0) - (x === m0) || !!x.T.small - !!y.T.small || dist(x) - dist(y)); A = A.slice(0, MAXT); const n = Math.max(1, A.reduce((s, f) => s + (f.T.small ? 0.35 : 1), 0));
    const Q = A.map((f, i) => { const last = f.p.clone(); return { f, r: Math.min(f.r, 16), D: share[id](n, i === 0) * 0.45 * K.dd * X.ult(), w: 0, owe: 0, sum: 0, get: (out) => { if (!f.dead) last.copy(f.p); return out.copy(last); } }; }), ps = plan(id, fr, A.map((f) => f.p.clone()));
    if (S.cast) castEnd(false); if (P.jet) { P.jet = false; P.morph = 0.25; ev("form", { jet: false }); } UL = { Q, ps, hop, k: 0, end: 0, wipe: 0, yaw, pitch }; Object.assign(P, { ult: 0, ultT: ULEN, mel: null, guard: false, charge: 0, boost: false, zoom: false, misHold: 0, marks: [], bombAim: 0, dashT: 0, stun: 0, inv: Math.max(P.inv, 0.5) }); ev("ult", { id, fr, A: Q, ps });
  }
  /** 收尾之前打不死：会致死的那部分留到最后一下，大家一起倒；数字也只在最后跳一个总数 */
  function ultHit(q, w, end) { const f = q.f; if (f.dead) return; const d = q.D * w + (end ? q.owe : 0); q.w += w; if (f.inv > 0) { if (!end) q.owe += d; return; } if (!end && d * 2.2 >= f.hp - 1) { q.owe += d; return; } q.sum += damage(f, d, null, null, { kind: "ult", pen: 0.7, q: 1 }); }
  function ultStep(dt) {
    const q = UL; if (!q) { P.ultT = 0; return moveP(dt); } P.ultT = Math.max(0, P.ultT - dt); const t = ULEN - P.ultT, k = 1 - Math.exp(-dt * 11); P.inv = Math.max(P.inv, 0.3); P.yaw = wrap(P.yaw + wrap(q.yaw - P.yaw) * k); P.pitch += (q.pitch - P.pitch) * k; axes(P); P.v.set(0, 0, 0); if (q.hop) { const u = Math.min(1, t / SLIDE); slide(q.hop.a, q.hop.v, q.hop.b, u, P.p); if (u >= 1) q.hop = null; } P.still = 0; P.idle = 0.5;
    if (t > 0.4) { for (let i = S.shots.length - 1; i >= 0; i--) if (S.shots[i].own === "F" && S.shots[i].p.distanceTo(P.p) < 230) S.shots.splice(i, 1); if (!q.wipe) { q.wipe = 1; for (const m of S.missiles) if (m.own !== "P" && m.own !== "A" && m.p.distanceTo(P.p) < 320) m.hp = 0; } } // 气浪把飞过来的子弹和导弹清掉
    const H = q.ps.hits; while (q.k < H.length && H[q.k].t <= t) { const h = H[q.k++]; ultHit(q.Q[h.i], h.w, false); } if (!q.end && t >= q.ps.fin) { q.end = 1; S.slow = Math.max(S.slow, 0.22); const m = q.Q[0], p = m.get(new V()); let all = 0; for (const x of q.Q) { ultHit(x, 1 - x.w, true); all += x.sum; } for (const f of S.foes) if (f.T.small && !f.dead && f.p.distanceTo(P.p) < 220 && !q.Q.some((x) => x.f === f)) damage(f, f.max * 2, null, null, { kind: "ult", pen: 1, q: 1 }); /* 余波：身边的小虫扫光 */ if (all) ev("dmg", { f: m.f, n: all, p, crit: 1, kind: "ult" }); }
    if (P.ultT <= 0) { UL = null; P.inv = Math.max(P.inv, 0.6); P.heat = Math.max(0, P.heat - 40); if (X.refill()) P.misCd = 0; ev("ultEnd", {}); } moveP(dt);
  }

  // ———————————————— 玩家每帧 ————————————————
  function player(dt, I) {
    for (const k of ["vent", "ventCd", "dashCd", "dashT", "inv", "parryCd", "misCd", "melCd", "stun", "warn", "buff"]) if (P[k] > 0) P[k] = Math.max(0, P[k] - dt); P.fireCd = Math.max(-dt, P.fireCd - dt); P.idle += dt; P.guardT += dt; if (Z.reg > 0 && !P.dead && P.hp < P.max && S.t - (P.hitT || 0) > 4) P.hp = Math.min(P.max, P.hp + P.max * Z.reg * 0.01 * dt); P.noise = Math.max(0, (P.noise || 0) - dt * 2.5);
    if (P.over > 0) { P.over -= dt; if (P.over <= 0) { P.over = 0; P.heat = 30; ev("cooled"); } } else if (P.vent > 0) P.heat = Math.max(0, P.heat - 56 * U.cool * dt); else if (P.idle > 0.45) P.heat = Math.max(0, P.heat - 15 * U.cool * (M.cool || 1) * Y.cool * dt * (P.idle > 1.6 ? 1.6 : 1));
    if (I.ult && (P.ult || 0) >= 100) P.ultQ = 1.4; else if (P.ultQ > 0 && !P.exec) P.ultQ -= dt; /* 处决、过热的时候按了也记着，一空下来就放 */
    if (P.exec) return execStep(dt);
    if (P.ultQ > 0 && (P.ult || 0) >= 100 && !(P.ultT > 0) && P.over <= 0 && S.foes.length) { P.ultQ = 0; ultStart(); } if (P.ultT > 0) return ultStep(dt);
    P.morph = Math.max(0, (P.morph || 0) - dt); P.bombCd = Math.max(0, (P.bombCd || 0) - dt); P.rollT = Math.max(0, (P.rollT || 0) - dt); if (P.bombN < S.bombMax) { P.bombT -= dt; if (P.bombT <= 0) { P.bombN++; P.bombT = 11; ev("bombUp", {}); } }
    if (I.form && P.morph <= 0 && P.stun <= 0 && !P.mel && (P.jet || P.over <= 0)) { P.jet = !P.jet; P.jetT = 0; P.morph = 0.4; P.guard = false; P.charge = 0; P.misHold = 0; P.marks = []; P.zoom = false; if (P.jet) { const s = Math.max(P.v.dot(P.F), 120); P.v.copy(P.F).multiplyScalar(s); } ev("form", { jet: P.jet }); }
    if (I.flick) { P.fk = I.flick; P.fkT = 0.25; } else P.fkT = Math.max(0, (P.fkT || 0) - dt); const fk = P.fkT > 0 && P.dashCd <= 0 && P.over <= 0 && (P.jet || (P.dashN > 0 && P.stun <= 0)) ? P.fk : null; if (fk) P.fkT = 0; I = { ...I, flick: fk }; // 冷却差一点时划的，先记着
    if (P.jet) return jetStep(dt, I);
    // 视角：手动输入 + 自动跟随目标
    const zm = P.zoom ? 0.55 : 1; P.yaw = wrap(P.yaw - I.yaw * zm); P.pitch = clamp(P.pitch - I.pitch * zm, -1.35, 1.35); P.zoom = !!I.aim; P.drift = !!I.drift;
    if (o.auto && P.tgt && (P.lock > 0.3 || P.jam) && !(P.lost > 1.2)) { a1.copy(P.tp || P.tgt.p).sub(P.cam); const yw = Math.atan2(a1.x, a1.z), pt = Math.atan2(a1.y, Math.hypot(a1.x, a1.z)), k = P.jam ? 0 : (o.auto === 2 ? (I.fire || P.misHold ? 4.2 : 2.4) : 0.9) * U.trn * (Math.abs(I.yaw) + Math.abs(I.pitch) > 0.012 ? 0.15  : 1); const cap = 2.6 * U.trn * dt; P.yaw = wrap(P.yaw + clamp(wrap(yw - P.yaw) * Math.min(1, k * dt), -cap, cap)); P.pitch += clamp((pt - P.pitch) * Math.min(1, k * dt), -cap, cap); }
    axes(P);
    // —— 飞行：有惯性。漂移键 = 只转身、不改航向 ——
    const free = P.stun <= 0, wx = I.mx, wz = I.my, wy = I.mz || 0; a1.set(0, 0, 0); if (free) a1.addScaledVector(P.X, -wx).addScaledVector(P.F, wz).addScaledVector(UP, wy); const m = a1.length(); if (m > 1) a1.divideScalar(m);
    P.boost = !!I.boost && P.over <= 0 && m > 0.1 && free; if (P.boost) addHeat(4.2 * dt * (P.dashT > 0 ? 0 : 1));
    if ((I.dash || I.flick) && P.over <= 0 && free && P.dashN > 0 && P.dashCd <= 0) { P.dashN--; P.dashCd = 0.32 * Y.dc * U.dc; P.dashT = 0.26; S.lastDash = S.t; if (Y.trail) { splash(P.p, 52, 80 * Z.dmg); ev("pop", { p: P.p.clone() }); } P.reN = 0.85 * Y.dc * U.dc; if (I.flick) a1.copy(P.X).multiplyScalar(-I.flick[0]).addScaledVector(P.U, I.flick[1]); else if (m < 0.1) a1.copy(P.F).negate(); P.dd = a1.clone().normalize(); P.v.copy(P.dd).multiplyScalar(300); addHeat(11 * (M.dashHeat || 1) * Y.dh); P.mel = null; ev("dash", { d: P.dd }); }
    if (P.dashN < (M.dash || 1)) { P.reN -= dt; if (P.reN <= 0) { P.dashN = M.dash || 1; } }
    if (P.dashT <= 0 && !P.mel) { const top = (P.boost ? 185 * Y.spd : P.guard ? 55 : P.over > 0 ? 60 : 92) * U.spd, acc = (P.boost ? 330 : 200) * U.acc; if (P.drift) P.v.addScaledVector(a1, acc * 0.5 * dt); else { a2.copy(a1).multiplyScalar(top).sub(P.v); const l = a2.length(), k = (m > 0.1 ? acc : 95 * U.acc) * dt; P.v.add(a2.multiplyScalar(Math.min(1, k / (l || 1)))); } const s = P.v.length(); if (s > 210 * Y.spd * U.spd) P.v.multiplyScalar(Math.exp(-dt * 3)); }
    // —— 护盾 ——
    if (I.guardP && P.over <= 0 && free && !P.mel) { P.guard = true; S.lastGuard = S.t; P.guardUsed = P.parryCd > 0; P.guardT = 0; P.parryCd = 0.75; ev("guard"); } if (!I.guard || P.over > 0) P.guard = false;
    ventIn(I);
    // —— 枪 ——（散热时照样能打）
    const can = P.over <= 0 && free && !P.mel && !P.guard;
    if (can && I.fire && P.fireCd <= 0) shootGun();
    if (can && I.fire) { P.wingCd = (P.wingCd || 0) - dt; if (P.wingCd <= 0) { P.wingCd = S.wingLv >= 3 ? 0.085 : 0.1; fireDir(b2); muzzle(b3); a4.copy(b3).addScaledVector(b2, Math.max(120, a1.distanceTo(b3))); for (let i = 0, n = S.wingLv >= 5 ? 2 : 1; i < n; i++) { P.wingN = (P.wingN || 0) + 1; const sd = P.wingN % 2 ? 1 : -1; local(P, sd * (n > 1 && i ? 5.6 : 4.2), n > 1 && i ? 3.6 : 5.6, 1.5, b3); a5.copy(a4).sub(b3).normalize(); shoot("P", b3, a5, 900, (3 + S.wingLv) * Z.dmg, { life: 1.2, r: 0.7, wing: 1 }); ev("wshot", { p: b3.clone() }); } addHeat(0.22); } } // 翼炮：按住射击时两翼自动跟着打，零件可以升级
    // —— 导弹：按住，准星圈里的目标会一个个锁上；放开发射 ——
    const J = P.jam; if (can && I.mis && P.misCd <= 0) { if (!P.misHold) { P.misHold = 0.001; P.markT = 0.12; P.marks.length = 0; } P.misHold += dt; P.markT -= dt; const cone = P.zoom ? 0.2 : o.auto === 2 ? 0.46 : 0.3; const inR = (f) => { a1.copy(f.p).sub(P.cam); const d = a1.length(); return f.los && d < K.range && a1.dot(P.F) / d > Math.cos(cone) && !jammedAt(f.p); };
      P.marks = P.marks.filter((f) => !f.dead && f.p.distanceTo(P.p) < K.range * 1.1); if (P.markT <= 0 && P.marks.length < K.max && !J) { let b = null, bs = 1e9; for (const f of S.foes) { if (!inR(f)) continue; const n = P.marks.filter((q) => q === f).length; if (f.T.small && n) continue; a1.copy(f.p).sub(P.cam).normalize(); const s = Math.acos(clamp(a1.dot(P.F), -1, 1)) * 40 + n * 14 - (f === P.tgt ? 12 : 0); if (K.single && P.tgt && f !== P.tgt) continue; if (s < bs) { bs = s; b = f; } } if (b) { P.marks.push(b); P.markT = K.step; b.warn = Math.max(b.warn, 0.01); ev("mark", { f: b, n: P.marks.length }); } else P.markT = 0.05; } }
    else if (P.misHold) { if (can && P.marks.length) { const n = P.marks.length; P.marks.forEach((f, i) => { a1.copy(P.X).multiplyScalar(i % 2 ? 1 : -1).addScaledVector(P.U, 0.9 + (i % 3) * 0.35).addScaledVector(P.F, 0.4).normalize(); launch("P", local(P, i % 2 ? 4 : -4, 6, -3, b1), a1, K.sp, f, { dmg: K.dmg, turn: K.turn, r: K.r, emp: K.emp, pen: K.pen || 0, part: f === P.tgt && P.q ? P.q.id : null, delay: i * 0.03, life: K.range / (K.sp * 2) + 3 }); }); addHeat(K.heat * n); P.misCd = K.cd; ev("missiles", { n }); } else if (can) ev("noMark", { jam: J }); P.misHold = 0; P.marks = []; }
    if (!I.mis && P.misHold && !can) { P.misHold = 0; P.marks = []; }
    melee(dt, I, can);
    scan(dt, I);
    moveP(dt);
  }
  /** 飞机形态：一直向前飞，转向跟着视角。快、散热快、能滚转甩掉锁定；但装甲折起来了，挨打更疼，也不能格挡和近战 */
  function jetStep(dt, I) {
    P.yaw = wrap(P.yaw - I.yaw * 0.85); P.drift = false; P.guard = false; const jx = I.push ? 0 : I.mx, age = (P.jetT = Math.min(1, (P.jetT || 0) + dt * 1.6)), jy = I.push ? 0 : I.my * age /* 刚变形时手上多半还推着前进，别一下子仰上去 */, st = Math.abs(jx) + Math.abs(jy) > 0.12, tk = I.guard ? 1.35 : 1;
    P.yaw = wrap(P.yaw - jx * (0.7 + 0.3 * Math.abs(jx)) * 1.4 * U.trn * tk * dt); P.pitch = clamp(P.pitch - I.pitch * 0.85 + jy * (0.7 + 0.3 * Math.abs(jy)) * 1.05 * U.trn * tk * dt, -1.35, 1.35); /* 摇杆就是操纵杆：左右转向，上推抬头、下拉低头，和地面上一样 */
    if (o.auto && P.tgt && P.lock > 0.3 && !P.jam && I.fire) { a1.copy(P.tp || P.tgt.p).sub(P.cam); const yw = Math.atan2(a1.x, a1.z), pt = Math.atan2(a1.y, Math.hypot(a1.x, a1.z)), k = (o.auto === 2 ? 3 : 0.9) * (st ? 0 : Math.abs(I.yaw) + Math.abs(I.pitch) > 0.012 ? 0.15 : 1), cap = 1.8 * U.trn * dt; P.yaw = wrap(P.yaw + clamp(wrap(yw - P.yaw) * Math.min(1, k * dt), -cap, cap)); P.pitch += clamp((pt - P.pitch) * Math.min(1, k * dt), -cap, cap); }
    axes(P); const hot = P.over > 0; P.boost = !!I.boost && !hot; if (P.boost) addHeat(9 * dt); if (!hot) P.heat = Math.max(0, P.heat - (P.fireCd > 0 ? 6 : 21) * U.cool * dt);
    const top = (hot ? 150 : P.boost ? 390 * Y.spd : I.guard ? 150 : 255) * U.jet; a1.copy(P.F).multiplyScalar(top).addScaledVector(P.X, -jx * 16).addScaledVector(UP, (I.mz || 0) * 42).sub(P.v); if (P.rollT <= 0.25) P.v.addScaledVector(a1, Math.min(1, dt * (P.boost ? 2.2 : 3.2) * U.trn));
    // 滚转：一小段无敌，朝你飞来的导弹全部丢失目标
    if ((I.dash || I.flick) && !hot && P.dashCd <= 0) { const rx = I.flick ? I.flick[0] : I.mx; P.dashCd = I.flick ? 0.8 : 1.1; P.rollT = 0.5; S.lastDash = S.t; P.inv = Math.max(P.inv, 0.45); P.rollS = rx > 0.2 ? -1 : rx < -0.2 ? 1 : (P.rollS || 1) * -1; if (I.flick) P.v.addScaledVector(P.X, -rx * 170).addScaledVector(P.U, I.flick[1] * 130); else P.v.addScaledVector(P.X, P.rollS * 170); addHeat(7); let n = 0; for (const m of S.missiles) if (m.own !== "P" && m.tgt === P) { m.tgt = null; n++; } if (n) S.stat.dodge += n; ev("roll", { s: P.rollS, n }); }
    // 机炮：两门，射速高，指哪打哪
    if (I.fire && P.fireCd <= 0 && !hot && P.morph <= 0) { fireDir(b2); P.shotN++; local(P, P.shotN % 2 ? 4.2 : -4.2, -0.5, 9, b3); shoot("P", b3, b2, 900, 15 * S.jetGun, { life: 1.1, r: 1.1, jet: 1 }); S.stat.shots++; P.fireCd = 0.075; addHeat(1.75); P.noise = (P.noise || 0) + 1; ev("shot", { p: b3.clone(), d: b2.clone(), gun: "jet", k: 1 }); }
    // 重型弹：按住看落点，放开投出。直线飞，碰到东西或飞到落点就炸一大片，盾也挡不住
    if (I.mis && !hot) { P.bombAim = Math.min(1, (P.bombAim || 0) + dt * 3); } else if (P.bombAim > 0) { if (P.bombAim > 0.25 && P.bombN > 0 && P.bombCd <= 0 && !hot) { P.bombN--; P.bombCd = 0.8; if (P.bombT <= 0 || P.bombN === S.bombMax - 1) P.bombT = 11; bombPoint(b1); a2.copy(b1).sub(P.p); const d = a2.length(); a2.divideScalar(d || 1); local(P, 0, -2.5, 4, b3); const sp = 430 + P.v.dot(a2) * 0.5; shoot("P", b3, a2, sp, 0, { bomb: 1, life: Math.min(3, d / sp), r: 3 }); addHeat(8); ev("bomb", { p: b3.clone() }); } else if (P.bombN <= 0) ev("noBomb", {}); P.bombAim = 0; }
    if (I.melee && P.morph <= 0 && !hot) { P.jet = false; P.morph = 0.25; ev("form", { jet: false, strike: 1 }); P.ram = clamp(P.v.length() / 255, 1, 1.5) * 1.5; P.melCd = 0; melee(dt, I, true); P.ram = P.mel ? P.ram : 0; return moveP(dt); }
    ventIn(I); scan(dt, I); moveP(dt);
  }
  /** 重型弹的落点：有锁定就是目标的提前量位置，否则是准星前方 */
  function bombPoint(out) { const T = P.tgt; if (T && P.lock >= 1 && !P.jam) { const d = T.p.distanceTo(P.p); return out.copy(P.tp || T.p).addScaledVector(T.v, d / 520); } const h = W.seg(P.cam, a1.copy(P.cam).addScaledVector(P.F, 520)); return out.lerpVectors(P.cam, a1, Math.min(1, h)); } S.bombPoint = bombPoint;
  /** 不带冲击的小范围溅射：重炮落点、残焰 */
  function splash(p, R0, d, skip) { for (const f of [...S.foes]) { if (f === skip || f.inv > 0 || f.p.distanceTo(p) - f.r > R0 || shelter(p, f.p)) continue; damage(f, d, null, a2.copy(f.p).sub(p).normalize(), { kind: "bomb", pen: 0.2, p: f.p }); } }
  function blast(p, R0 = 62, dmg = 340, quiet = 0) { for (const f of [...S.foes]) { if (f.inv > 0) continue; const d = f.p.distanceTo(p) - f.r; if (d > R0 || shelter(p, f.p)) continue; const k = clamp(1.15 - d / R0, 0.3, 1); a2.copy(f.p).sub(p).normalize(); if (f.T.small) damage(f, dmg * k, null, a2, { kind: "bomb" }); else { if (f.gun && !f.gun.off && shieldUp(f)) { f.gun.hp -= dmg * 0.9 * k; if (f.gun.hp <= 0) breakPart(f, f.gun); } damage(f, dmg * k, null, a2, { pen: 0.8, kind: "bomb" }); if (!f.dead) { foeHeat(f, 30 * k); f.v.addScaledVector(a2, 60 * k); } } } if (!quiet) ev("blast", { p: p.clone(), r: R0 }); }
  /** 身体不是一个球：头、脚、背包、机翼各有一个小球一起顶，翅膀和腿就不会插进石头。[左右, 上下, 前后, 半径] */
  const BMAN = [[0, 8, 0, 5], [0, -8, 0, 4.5], [0, 2, -8, 5]], BJET = [[11.5, 0, -6, 4.5], [-11.5, 0, -6, 4.5], [0, 0, 9, 4.5], [0, 0, -7, 5]], bp = new V(), bq = new V();
  function bodyPush(e, L) { const rl = L === BJET ? clamp(-e.v.dot(e.X) * 0.006, -0.9, 0.9) : 0, cr = Math.cos(rl), sr = Math.sin(rl); for (const [x, y, z, r] of L) { bp.copy(e.p).addScaledVector(e.X, x * cr - y * sr).addScaledVector(e.U, x * sr + y * cr).addScaledVector(e.F, z); bq.copy(bp); if (W.push(bp, r) > 0) { bq.subVectors(bp, bq); e.p.add(bq); const l = bq.length(); if (l > 1e-4) { bq.divideScalar(l); const vn = e.v.dot(bq); if (vn < 0) e.v.addScaledVector(bq, -vn * 1.05); } } } }
  function moveP(dt) {
    if (S.foes.length && !S.travel && P.v.lengthSq() < 45 * 45) { P.still = (P.still || 0) + dt; if (P.still > 2 && !(P.stillW > S.t)) { P.stillW = S.t + 9; ev("pinned", {}); } } else P.still = Math.max(0, (P.still || 0) - dt * 3);
    P.p.addScaledVector(P.v, dt); bodyPush(P, P.jet ? BJET : BMAN); const deep = W.push(P.p, 8.5); if (deep > 0) { for (let i = 0; i < 3 && W.push(P.p, 8.5) > 0.05; i++); const vn = P.v.dot(W.outN); if (vn < 0) { P.v.addScaledVector(W.outN, -vn * 1.25); if (-vn > 45) ev("bump", { k: Math.min(1, -vn / 200), p: P.p.clone().addScaledVector(W.outN, -8) }); } }
    for (const f of S.foes) { if (f.T.small) continue; a1.copy(P.p).sub(f.p); const l = a1.length(); if (l < 15 && l > 0.01 && !(P.mel && P.mel.t < 0.3)) { a1.divideScalar(l); P.p.addScaledVector(a1, 15 - l); const vn = P.v.dot(a1); if (vn < 0) P.v.addScaledVector(a1, -vn); } }
    P.speed = P.v.length(); a1.copy(P.p).sub(S.site.p); const far = a1.length() - S.site.r; P.out = far > 20 ? far : 0; /* 刚擦边不提示 */ if (far > 0 && !S.travel) { P.v.addScaledVector(a1.normalize(), -Math.min(45 + far * 1.6, 260) * dt); }
  }
  // ———— 近战：朝目标突进一刀；对破绽中的残血硬目标 = 处决 ————
  const canExec = (f) => f && elite(f) && !f.T.fix && !f.floor && (f.stag > 0 || f.open > 0) && f.hp < f.max * 0.34 && f.p.distanceTo(P.p) < 130 && f.los; S.canExec = canExec;
  function melee(dt, I, can) {
    if (I.melee && can && P.melCd <= 0) { const T = P.tgt; if (canExec(T)) { P.exec = { f: T, t: 0, from: P.p.clone(), hit: 0 }; T.stag = 9; T.st = "hit"; P.v.set(0, 0, 0); P.inv = 3; S.stat.exec++; ev("exec", { f: T }); return; }
      const d = T ? T.p.distanceTo(P.p) : 999; P.combo = P.comboT > S.t ? (P.combo + 1) % 3 : 0; P.comboT = S.t + 1.5; P.mel = { t: 0, f: d < 190 && T.los ? T : null, hit: false, dir: P.F.clone(), n: P.combo, dur: (P.combo === 2 ? 0.62 : 0.46) * UM.dur }; P.melCd = ((P.combo === 2 ? 0.95 : 0.5) * UM.cd) / Math.sqrt(Z.as); addHeat((9 + P.combo * 3) * UM.heat); ev("slash", { n: P.combo }); }
    const E = P.mel; if (!E) return; E.t += dt; const f = E.f; if (f && !f.dead && E.t < 0.18 + UM.at) { a1.copy(f.p).sub(P.p); const d = a1.length(); E.dir.copy(a1.divideScalar(d || 1)); P.yaw = wrap(P.yaw + wrap(Math.atan2(E.dir.x, E.dir.z) - P.yaw) * Math.min(1, dt * 14)); P.pitch += (Math.asin(clamp(E.dir.y, -1, 1)) - P.pitch) * Math.min(1, dt * 14); axes(P); P.v.copy(E.dir).multiplyScalar(clamp((d - 11) / 0.13, 20, 430)); } else P.v.multiplyScalar(Math.exp(-dt * 5));
    if (Y.wave && !E.wave && E.t > UM.at) { E.wave = 1; shoot("P", local(P, 0, 0, 7, new V()), E.dir, 460, 46 * UM.dmg * Z.mel, { pen: 0.4, life: 0.8, r: 6, thru: 1, wave: 1, sd: E.n % 2 ? 1 : -1 }); } // 回响：每一刀甩出一道剑气
    if (!E.hit && E.t > UM.at) for (const q of S.foes) { a1.copy(q.p).sub(P.p); const d = a1.length(); if (d > 15 + UM.reach + q.r || a1.dot(E.dir) < 0) continue; E.hit = true; a1.divideScalar(d || 1);
      if (q.st === "lunge" && q.kind === "duan" && !q.gun.off && a1.dot(q.F) < -0.3) return lockBlade(q);
      if (q.st === "deflect" && a1.dot(q.F) < -0.3) { P.stun = 0.5; P.mel = null; P.v.copy(a1).multiplyScalar(-150); addHeat(12); ev("clash", { p: a2.copy(P.p).add(q.p).multiplyScalar(0.5).clone() }); q.t = 0; return; }
      const base = [70, 78, 130][E.n] * UM.dmg * Z.mel * (P.ram || 1) * X.blade(); P.ram = 0; if (shieldUp(q) && a1.dot(q.F) < 0) { q.gun.hp -= base * 1.5; q.flash = 1; ev("dmg", { f: q, n: 0, p: local(q, 0, 0, 9, new V()), shield: 1, weak: 1 }); foeHeat(q, 16); if (q.gun.hp <= 0) breakPart(q, q.gun); } else damage(q, base, isOpen(q) ? q.core || null : a1.dot(q.F) > 0.25 && q.thr && !q.thr.off ? q.thr : null, a1, { melee: 1, kind: "melee" }); S.slow = Math.max(S.slow, 0.07); ev("cut", { p: q.p.clone(), n: E.n, d: a1.clone() }); if (elite(q)) break; }
    if (P.mel && E.t > E.dur) P.mel = null;
  }
  function execStep(dt) { const E = P.exec, f = E.f; E.t += dt; P.inv = 0.4; f.v.multiplyScalar(0.9); a1.copy(f.p).sub(E.from).normalize(); if (E.t < 0.42) { P.p.lerpVectors(E.from, a2.copy(f.p).addScaledVector(a1, -12), 1 - Math.pow(1 - E.t / 0.42, 3)); } else P.p.copy(f.p).addScaledVector(a1, -12 + 34 * Math.min(1, Math.pow(Math.max(0, E.t - 0.62) / 0.2, 0.6))); P.yaw = Math.atan2(a1.x, a1.z); P.pitch = Math.asin(clamp(a1.y, -1, 1)); axes(P); W.push(P.p, 8.5); if (!E.hit && E.t > 0.72) { E.hit = 1; ev("execHit", { f, p: f.p.clone() }); } if (E.t > 1.25) { P.exec = null; P.v.copy(a1).multiplyScalar(60); P.hp = Math.min(P.max, P.hp + 120); P.heat = 0; P.inv = 0.6; kill(f, "exec"); } }
  // ———— 扫描：按住看清一个目标；也用来读取残骸 ————
  function scan(dt, I) {
    if (!I.scan) { P.scan = 0; P.scanT = null; return; } let T = P.scanT && !P.scanT.dead ? P.scanT : null; if (!T) { let b = 1e9; for (const w of [...S.wrecks.filter((q) => !q.k), ...(S.poi && !S.poi.k ? [S.poi] : []), ...S.recs.filter((q) => !q.k), ...S.foes.filter((f) => !S.scanned[f.kind])]) { a1.copy(w.p).sub(P.cam); const d = a1.length(), an = Math.acos(clamp(a1.dot(P.F) / d, -1, 1)), wk = !w.parts && !w.poi && w.p.distanceTo(P.p) < 90; /* 贴近的残骸不用对准：镜头正跟着敌人也能修 */ if (an > 0.45 || d > (w.parts ? 700 : 150)) { if (!wk) continue; } const s = an * 100 * (wk ? 0.3 : 1) + d * 0.1 - (w === P.tgt ? 30 : 0) - (w.poi ? 60 : 0) - (wk && P.hp < P.max * 0.6 ? 70 : 0); if (s < b) { b = s; T = w; } } P.scanT = T; P.scan = 0; if (T) ev("scan", { T }); }
    if (!T) return; P.scan += dt / (T.parts ? 1.4 : 1.1); if (P.scan >= 1) { P.scan = 0; P.scanT = null; if (T.parts) { S.scanned[T.kind] = 1; S.fresh["scan:" + T.kind] = 1; S.stat.scans++; ev("scanned", { kind: T.kind }); } else if (T.poi) { T.k = 1; ev("poi", { T }); } else { T.k = 1; P.hp = Math.min(P.max, P.hp + 220); S.fresh["scan:" + T.kind] = 1; S.scanned[T.kind] = 1; ev("salvage", { T }); } }
  }

  /** 掉落物：先飘一会儿，再自己飞过来，不用专门去捡 */
  function loot(dt) { for (let i = S.drops.length - 1; i >= 0; i--) { const d = S.drops[i]; d.t += dt; a1.copy(P.p).sub(d.p); const l = a1.length(); if (d.t > 1.4 && (l < 420 || d.t > 7)) d.v.lerp(a1.multiplyScalar((160 + d.t * 60 + P.v.length()) / (l || 1)), Math.min(1, dt * 4)); else d.v.multiplyScalar(Math.exp(-dt * 0.8)); d.p.addScaledVector(d.v, dt); if (d.t > 0.8 && a1.copy(P.p).sub(d.p).length() < 16 || d.t > 16) { S.drops.splice(i, 1); ev("loot", { it: d.it, p: d.p.clone() }); } } }

  // ———————————————— 弹药结算 ————————————————
  function ordnance(dt) {
    for (let i = S.shots.length - 1; i >= 0; i--) { const s = S.shots[i]; s.t += dt; s.q.copy(s.p); if (s.u === "home" && s.own === "P") { let b = null, m = 0.75; for (const f of S.foes) { a1.copy(f.p).sub(s.p); const l = a1.length(); if (l > 380) continue; const c = a1.dot(s.v) / (l * s.v.length() || 1); if (c > m) { m = c; b = f; } } if (b) { const sp = s.v.length(); a1.copy(b.p).sub(s.p).normalize(); s.v.divideScalar(sp).lerp(a1, Math.min(1, dt * 7)).normalize().multiplyScalar(sp); } } s.p.addScaledVector(s.v, dt); let end = s.t > s.life; const w = s.own === "A" && s.t < 0.12 ? 2 : W.seg(s.q, s.p); let best = w, bf = null, bp = null;
      if (s.own === "A") { for (const f of S.foes) { if (f.inv > 0) continue; const h = hitFoe(f, s.q, s.p, s.r + 1.5); if (h.t < best) { best = h.t; bf = f; bp = h.part; } } if (bf) { a1.lerpVectors(s.q, s.p, best); a2.copy(s.v).normalize(); if (bp === "shield" || bp === "blade") ev("dmg", { f: bf, n: 0, p: a1.clone(), shield: 1, weak: 1, kind: "ally" }); else damage(bf, s.dmg, null, a2, { kind: "ally", p: a1 }); end = true; } }
      else if (s.own === "P" && s.bomb) { for (const f of S.foes) { if (f.inv > 0) continue; const h = hitFoe(f, s.q, s.p, 7); if (h.t <= 1) { end = true; break; } } if (end || s.t >= s.life - 0.02) { blast(s.p); end = true; } }
      else if (s.own === "P") { for (const f of S.foes) { if (f.inv > 0 || s.hl && s.hl.includes(f)) continue; const h = hitFoe(f, s.q, s.p, s.r); if (h.t < best) { best = h.t; bf = f; bp = h.part; } }
        if (bf) { a1.lerpVectors(s.q, s.p, best); a2.copy(s.v).normalize(); S.stat.hits++;
          if (bp === "shield") { const pen = s.pen || 0; bf.gun.hp -= s.dmg * (0.12 + pen); bf.flash = 1; ev("dmg", { f: bf, n: 0, p: a1.clone(), shield: 1, weak: 1 }); if (bf.gun.hp <= 0) breakPart(bf, bf.gun); end = true; }
          else if (bp === "blade") { ev("deflect", { p: a1.clone() }); if (s.wave) end = true; else { foeHeat(bf, 0.6); s.own = "F"; s.src = bf; s.dmg = 26; s.t = 0; a3.copy(P.p).addScaledVector(P.v, 0.15).sub(a1); a3.x += rr(-9, 9); a3.y += rr(-9, 9); a3.z += rr(-9, 9); s.p.copy(a1); s.v.copy(a3.normalize()).multiplyScalar(420); s.refl = 1; S.reflN = (S.reflN || 0) + 1; continue; } }
          else { const hp = a3.copy(a1).clone(); damage(bf, s.dmg * (s.wave ? 1 : X.gun(bf)), bp, a2, { pen: s.pen, p: a1 }); if (s.boom) { splash(hp, 34, s.dmg * s.boom, bf); ev("pop", { p: hp, s: 1 }); } if (s.thru) { (s.hl ||= []).push(bf); s.dmg *= 0.75; } else end = true; } } } // 贯穿：打穿了继续飞，每穿一台弱一点
      else { const t = segPt(s.q, s.p, P.p, U.r); if (t < best) { a1.lerpVectors(s.q, s.p, t); const r = hurt(s.dmg, a2.copy(s.q), "bolt", s.src); if (r === "parry") { s.own = "P"; s.t = 0; s.dmg = Math.max(60, s.dmg * 2) * (M.refl || 1); s.pen = 0.6; a3.copy(s.src && !s.src.dead ? s.src.p : a2.copy(P.p).addScaledVector(P.F, 200)).sub(P.p).normalize(); s.p.copy(P.p).addScaledVector(a3, 9); s.v.copy(a3).multiplyScalar(800); s.r = 3; continue; } if (r !== "dodge" && r !== "miss") end = true; } }
      if (!bf && w <= 1) { a1.lerpVectors(s.q, s.p, w); ev("spark", { p: a1.clone(), n: W.hitN.clone(), own: s.own }); end = true; } if (end) S.shots.splice(i, 1); }
    for (let i = S.missiles.length - 1; i >= 0; i--) { const m = S.missiles[i]; if (m.delay > 0) { m.delay -= dt; continue; } steerMissile(m, dt); let end = m.t > m.life || m.hp <= 0, boom = end; if (W.seg(m.q, m.p) <= 1) { end = boom = true; m.p.lerpVectors(m.q, m.p, 0.5); }
      if (m.own === "P") { for (const f of S.foes) { if (f.inv > 0) continue; const h = hitFoe(f, m.q, m.p, f.T.small ? 5 : 2); if (h.t > 1) continue; a2.copy(m.v).normalize(); if (h.part === "shield") { f.gun.hp -= m.dmg * (0.35 + (m.pen || 0)); ev("dmg", { f, n: 0, p: m.p.clone(), shield: 1, weak: 1 }); if (f.gun.hp <= 0) breakPart(f, f.gun); } else if (h.part === "blade") { ev("deflect", { p: m.p.clone() }); foeHeat(f, 6); } else { damage(f, m.dmg, h.part, a2, { pen: Math.max(0.2, m.pen || 0), kind: "mis", p: m.p }); X.mis(f, m.dmg); if (!m.mini) ev("mhit", { f }); } if (K.split && !m.mini) { const N = S.foes.filter((q) => q !== f && q.p.distanceTo(m.p) < 260).slice(0, 2); for (let k = 0; k < 2; k++) if (N[k] || !f.dead) launch("P", m.p, a1.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), 240, N[k] || f, { dmg: m.dmg * 0.4, turn: 5, r: 11, life: 3, mini: 1 }); } if (m.emp && !f.dead) { if (f.T.small) damage(f, 40, null, null); else { foeHeat(f, m.emp); if (f.kind === "jing") f.jamOff = 7; ev("emp", { p: f.p.clone() }); } } end = boom = true; break; }
        if (!end && m.tgt && !m.tgt.parts && m.tgt.t > 2.2) m.tgt = null; }
      else if (segPt(m.q, m.p, P.p, U.r + 1.5) <= 1) { const r = hurt(m.dmg, a2.copy(m.q), "mis", m.src); if (r === "parry") { m.own = "P"; m.tgt = m.src; m.t = 0; m.life = 5; m.dmg = 90 * (M.refl || 1); m.pen = 0.6; m.turn = 4; m.v.copy(P.F).multiplyScalar(260); continue; } if (r === "dodge") { m.tgt = null; continue; } end = boom = true; }
      if (m.own === "F") for (const s of S.shots) if (s.own === "P" && s.p.distanceTo(m.p) < 9) { end = boom = true; s.t = 9; break; }
      if (end) { if (boom && m.own === "P" && K.splash) for (const f of [...S.foes]) { if (f.inv > 0 || f.p.distanceTo(m.p) - f.r > K.splash || shelter(m.p, f.p)) continue; damage(f, m.dmg * 0.35, null, a2.copy(f.p).sub(m.p).normalize(), { kind: "mis", p: f.p }); } if (boom) ev("pop", { p: m.p.clone(), emp: m.emp }); S.missiles.splice(i, 1); } }
    for (let i = S.flares.length - 1; i >= 0; i--) { const f = S.flares[i]; f.t += dt; f.p.addScaledVector(f.v, dt); if (f.t > 2.6) { f.dead = true; S.flares.splice(i, 1); } }
  }

  // ———————————————— 敌人 ————————————————
  const token = (f) => { if (S.tok.has(f)) return true; if (S.tok.size >= D.tok) return false; S.tok.add(f); return true; };
  function turnTo(f, p, rate, dt) { a1.copy(p).sub(f.p); const yw = Math.atan2(a1.x, a1.z), pt = Math.atan2(a1.y, Math.hypot(a1.x, a1.z)), m = rate * dt, dy = wrap(yw - f.yaw); f.yaw = wrap(f.yaw + clamp(dy, -m, m)); f.pitch += clamp(clamp(pt, -0.9, 0.9) - f.pitch, -m, m); axes(f); return Math.abs(dy) + Math.abs(pt - f.pitch); }
  const facing = (f) => a1.copy(P.p).sub(f.p).normalize().dot(f.F);
  /** 飞向目标点：带惯性、会绕开石头 */
  function fly(f, dt, top = f.T.sp, stop = 20) {
    if (f.dash > 0) { f.dash -= dt; } else { a1.copy(f.goal).sub(f.p); const d = a1.length(); a1.multiplyScalar(d > stop ? 1 / d : d / (stop * stop)); a2.copy(a1); const L = W.query(f.p.x - 50, f.p.y - 50, f.p.z - 50, f.p.x + 50, f.p.y + 50, f.p.z + 50); for (const q of L) { a3.copy(f.p).sub(q.c); const g = a3.length() - q.r; if (g < 46) a2.addScaledVector(a3.normalize(), (1 - Math.max(0, g) / 46) * 1.4); } if (a2.lengthSq() > 1) a2.normalize(); a2.multiplyScalar(top * (f.thr && f.thr.off ? 0.55 : 1)).sub(f.v); const l = a2.length(); f.v.addScaledVector(a2, Math.min(1, (f.T.acc * dt) / (l || 1))); }
  }
  function moveFoe(f, dt) { f.p.addScaledVector(f.v, dt); if (f.siege && S.base && f.p.distanceTo(S.base.p) < 420) { W.push(f.p, f.r, 0); return; } if (!f.T.small && !f.T.fix && f.kind !== "rift") bodyPush(f, BMAN); if (W.push(f.p, f.r) > 0) { const vn = f.v.dot(W.outN); if (vn < 0) f.v.addScaledVector(W.outN, -vn * 1.2); f.gT = 0; f.bumped = 1; } a1.copy(f.p).sub(S.site.p); const l = a1.length(); if (l > S.site.r + 60) f.v.addScaledVector(a1.divideScalar(l), -140 * dt); }
  /** 这台敌机现在盯着谁：被友军引走的盯友军，否则盯玩家 */
  const tg = (f) => (f.at && !f.at.gone ? f.at : P);
  const bolt = (f, o3, sp, dmg, err, x, T = P) => { local(f, ...o3, b3); if (T !== P && R() < 0.4) S.allyHurt && S.allyHurt(T, dmg, f); intercept(b3, T.p, a4.copy(T.v).multiplyScalar(clamp(1.05 - 0.35 * D.react, 0, 1)), sp, b2); b2.sub(b3).normalize(); b2.x += rr(-err, err); b2.y += rr(-err, err); b2.z += rr(-err, err); shoot("F", b3, b2.normalize(), sp, dmg, { src: f, life: 2.4, r: 1.2, ...x }); ev("eshot", { f, p: b3.clone(), d: b2.clone() }); };
  const sideGoal = (f, d, k = 1) => { a1.copy(f.p).sub(P.p); const l = a1.length() || 1; a1.divideScalar(l); a2.crossVectors(a1, UP).normalize().multiplyScalar(f.side || (f.side = R() < 0.5 ? 1 : -1)); f.goal.copy(P.p).addScaledVector(a1, d).addScaledVector(a2, 90 * k); f.goal.y = P.p.y + Math.sin(f.seed + S.t * 0.5) * 60; };

  /** 拼刀：两把刀撞在一起，都不受伤，它被震开 */
  function lockBlade(f) { P.mel && (P.mel.hit = true); P.inv = Math.max(P.inv, 0.45); a1.copy(P.p).sub(f.p); const l = a1.length() || 1; a1.divideScalar(l); f.v.copy(a1).multiplyScalar(-110); P.v.copy(a1).multiplyScalar(45); S.stat.parry++; S.slow = Math.max(S.slow, 0.3); ev("lockBlade", { f, p: a2.copy(P.p).add(f.p).multiplyScalar(0.5).clone() }); stagger(f, 2.8); }
  const hail = () => { let n = 0; for (const m of S.missiles) if (m.own !== "P") n++; return n; };
  /** 人形强敌肩上都挂着两枚导弹：场上已经有四枚就先不放，免得糊成一片 */
  const volley = (f, dt) => { if (D.fire < 1 || f.kind === "ace" || f.T.fix || !f.T.parts || f.T.small) return; f.volT -= dt; if (f.volT > 0 || !f.los || f.quiet > 0 || tg(f) !== P || !FREE[f.st] || f.p.distanceTo(P.p) > 620 || hail() > 3) return; f.volT = rr(8, 12) / D.fire; for (let i = 0; i < 2; i++) launch("F", local(f, i ? 4 : -4, 6, -2, b1), a1.copy(f.X).multiplyScalar(i ? 1 : -1).addScaledVector(f.U, 0.8).normalize(), 165, P, { dmg: 52, turn: 1.5, src: f, delay: i * 0.16 }); ev("emis", { f }); ev("tele", { f, kind: "mis" }); };
  /** 王牌的重炮：一发打掉三分之一装甲。红线跟着你走，停住就要开火——躲到石头后面、横着闪，或者举盾弹回去 */
  const MAINGUN = 0.27, cannon = (f, dt, re) => { const T = 1.3 * re, L = 0.42; f.v.multiplyScalar(Math.exp(-dt * 2.4)); f.front = Math.min(1, f.t / (T + L));
    if (f.t < T) { f.locked = 0; a1.copy(P.p).addScaledVector(P.v, 0.12).sub(f.p).normalize(); f.aim.lerp(a1, Math.min(1, dt * 7)).normalize(); if (!f.los) { f.blind += dt; if (f.blind > 1) { f.st = "fly"; f.cd = 0.8; f.front = 0; f.caT = 3; S.tok.delete(f); return; } } else f.blind = 0; } else if (!f.locked) { f.locked = 1; f.aim.copy(P.p).addScaledVector(P.v, 0.36).sub(f.p).normalize(); ev("aimLock", { f }); }
    turnTo(f, a5.copy(f.p).addScaledVector(f.aim, 100), 5, dt); if (P.warn < 0.2) P.warn = 0.2; P.warnF = f; if (f.t <= T + L) return;
    local(f, -3.6, 1, 8, b3); a2.copy(b3).addScaledVector(f.aim, 1300); const w = W.seg(b3, a2); a3.lerpVectors(b3, a2, Math.min(1, w)); const h = segPt(b3, a3, P.p, U.r + 2); ev("snipe", { a: b3.clone(), b: a3.clone(), rock: w <= 1 }); f.front = 0; const r = h <= 1 ? hurt(P.max * MAINGUN, f.p, "beam", f) : "miss"; if (r !== "hit") ev("railOut", { f }); if (h <= 1) { if (r === "parry") { stagger(f, 3); damage(f, 120, f.gun.off ? null : f.gun, null, { pen: 1 }); f.nc = 0; } }
    if (f.stag > 0) { f.caT = 7; return; } foeHeat(f, 20); if (f.st !== "charge") { f.caT = 6; return; } f.v.addScaledVector(f.aim, -70); f.nc--; f.t = f.nc > 0 ? T * 0.45 : 0; f.blind = 0; f.locked = 0; if (f.nc > 0) return; f.st = "fly"; f.cd = rr(0.9, 1.5) / D.fire; f.caT = rr(7, 10) / D.fire; S.tok.delete(f); };
  /** 变成飞机：拉开、掉头、对冲扫射，掠过去的时候撒导弹 */
  const wingForm = (f, dt) => { f.jt -= dt; const d = f.p.distanceTo(P.p); if (f.jt <= 0 || f.thr.off) { f.st = "fly"; f.t = 0; f.cd = 0.6; f.jcT = rr(11, 16) / D.fire; f.v.multiplyScalar(0.45); ev("fform", { f, jet: 0 }); return; }
    f.jaT -= dt; if (f.ja) { if (f.jaT <= 0 || d > 430) f.ja = 0; } else { f.goal.copy(P.p).addScaledVector(P.X, 26 * (f.side || 1)); if (d < 95) { f.ja = 1; f.jaT = 1.5; f.side = -(f.side || 1); f.goal.copy(f.p).addScaledVector(f.v, 2.2); f.goal.y += rr(-90, 130); if (hail() < 5) { for (let i = 0; i < (f.phase === 2 ? 4 : 3); i++) launch("F", local(f, i % 2 ? 4 : -4, 2, -4, b1), a1.copy(f.X).multiplyScalar(i % 2 ? 1 : -1).addScaledVector(f.U, 0.5).normalize(), 170, P, { dmg: 56, turn: 1.6, src: f, delay: i * 0.13 }); ev("emis", { f }); } } }
    const K0 = f.T.acc; a1.copy(f.goal).sub(f.p).normalize().multiplyScalar(f.ja ? 260 : 215); a2.copy(f.p).addScaledVector(f.v, 0.8); if (W.seg(f.p, a2, 12) <= 1) { a1.addScaledVector(UP, 190); } f.v.addScaledVector(a1.sub(f.v), Math.min(1, dt * K0 / 90)); turnTo(f, a5.copy(f.p).add(f.v), 4.5, dt); f.jb = (f.jb || 0) - dt;
    if (!f.ja && f.los && d < 440 && d > 70 && f.jb <= 0 && !f.gun.off && facing(f) > 0.9) { f.jb = 0.15; f.jn = (f.jn || 0) + 1; bolt(f, [f.jn % 2 ? 3 : -3, 0, 9], 470, 26, 0.016); } };
  const AI = {
    // 蚀隙：不会动。合拢 5 秒 → 张开 3 秒（最脆，同时涌出一股）。有守护目标时，涌出来的一部分直扑目标
    rift(f, dt) { f.v.multiplyScalar(Math.exp(-dt * 3)); f.pitch = 0; a1.copy(P.p).sub(f.p); f.yaw = Math.atan2(a1.x, a1.z); axes(f); f.t += dt; f.front = clamp(f.t / 5, 0, 1); if (f.t < 5 * D.react) return; f.t = 0; f.front = 0; f.open = 3; f.nb = (f.nb || 0) + 1; ev("riftOpen", { f });
      const n = Math.min(f.pour || 3, 13 - S.foes.length); for (let i = 0; i < n; i++) { const q = spawn(f.nb % 3 === 0 && i === 0 ? "wing" : "mote", a2.copy(f.p).add(a3.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(12)), S.base && i < (S.base.ship ? 2 : 1) && !(f.nb % 3 === 0 && i === 0) ? { siege: 1 } : {}); q.v.copy(a3).normalize().multiplyScalar(120); } },
    /** 蜂：一群。绕着玩家转，轮流俯冲打几发 */
    mote(f, dt) { if (f.siege && S.base) { // 冲舰：不理你，直扑长明号，撞上就炸掉一块舰体
        f.t += dt; const b = S.base; a1.copy(b.p); a1.x += Math.sin(f.seed) * 60; a1.y += 20 + Math.cos(f.seed * 1.7) * 30; f.goal.copy(a1); turnTo(f, f.goal, 2.5, dt); if (f.p.distanceTo(b.p) < 420) f.v.lerp(a2.copy(f.goal).sub(f.p).setLength(f.T.sp * 0.7), 1 - Math.exp(-3 * dt)); else fly(f, dt, f.T.sp * 0.62, 0); if (b.sh > 0 && S.inShield && S.inShield(f.p)) { b.sh = Math.max(0, b.sh - 25); b.shT = 9; ev("shield", { p: f.p.clone(), k: b.sh / b.shMax }); kill(f, "siege"); if (b.sh <= 0) ev("shieldDown", {}); return; }
        if (f.p.distanceTo(f.goal) < (b.ship ? 40 : 80)) { b.hp = Math.max(0, b.hp - (b.ship ? 12 : 6)); b.shT = 9; ev("breach", { p: f.p.clone(), hp: b.hp }); kill(f, "siege"); if (b.hp <= 0 && !P.dead) { P.dead = true; ev("dead", { by: "base" }); } } return; }
      const n = f.T.sp, T = tg(f), los = T === P ? f.los : true; f.t += dt; if (f.st === "in") { f.st = "orbit"; f.orb = rr(0, 6.28); f.oh = rr(-0.6, 0.6); f.od = rr(110, 190); }
      f.orb += dt * (0.55 + 0.25 * Math.sin(f.seed)); if (f.st === "orbit") { f.goal.set(T.p.x + Math.cos(f.orb) * f.od, T.p.y + f.oh * f.od, T.p.z + Math.sin(f.orb) * f.od); f.cd -= dt * D.fire; if (f.cd <= 0 && los && f.p.distanceTo(T.p) < 330) { let bz = 0; for (const q of S.foes) if (q.kind === "mote" && q.st === "dive" && tg(q) === T) bz++; if (bz < 1 + D.tok) { f.st = "dive"; f.t = 0; f.nb = 0; } else f.cd = rr(0.4, 1); } }
      else { f.goal.copy(T.p); if (f.t > 0.7 + f.nb * 0.2 && f.nb < 3) { f.nb++; bolt(f, [0, 0, 4], 300, 13, 0.03, undefined, T); } if (f.t > 1.6 || f.p.distanceTo(T.p) < 45) { f.st = "orbit"; f.cd = rr(2.6, 5); f.orb = Math.atan2(f.p.z - T.p.z, f.p.x - T.p.x) + rr(0.6, 1.4); } }
      fly(f, dt, f.st === "dive" ? n * 1.15 : n, 25); turnTo(f, f.st === "dive" ? T.p : a5.copy(f.p).addScaledVector(f.v, 1), f.T.turn, dt); },
    /** 夜鹭：会学雨燕的横滚，被你咬住时甩一下 */
    drone(f, dt) { f.jk = (f.jk || rr(0.6, 2)) - dt; if (!f.siege && f.jk <= 0 && P.tgt === f && P.noise > 0 && f.dash <= 0) { f.jk = rr(1.6, 3) * D.react; f.v.addScaledVector(f.X, (R() < 0.5 ? 1 : -1) * 190).addScaledVector(UP, rr(-60, 60)); f.dash = 0.3; ev("fdash", { f }); } AI.mote(f, dt); },
    /** 收光塔：转过来 → 蓄力 1.4 秒（看得见）→ 六连射 → 散热 */
    tower(f, dt) { f.v.set(0, 0, 0); if (f.home) f.p.copy(f.home); else f.home = f.p.clone(); f.t += dt; f.cd -= dt; if (f.st === "in") { f.st = "move"; f.cd = rr(1, 3); } const d = f.p.distanceTo(P.p);
      if (f.st === "move") { f.front = 0; turnTo(f, P.p, 1.4, dt); if (f.cd <= 0 && f.los && d < 560 && f.quiet <= 0 && S.foes.filter((q) => q.kind === "tower" && q !== f && q.st === "aim").length < D.tok) { f.st = "aim"; f.t = 0; ev("tele", { f, kind: "mis" }); } }
      else if (f.st === "aim") { turnTo(f, P.p, 1.1, dt); f.front = clamp(f.t / (1.4 * D.react), 0, 1); if (f.front >= 1) { f.st = "fire"; f.t = 0; f.nb = 0; } }
      else { f.front = 0; if (f.nb < 6) { if (f.t > f.nb * 0.13) { f.nb++; bolt(f, [0, 0, 13], 340, 20, 0.022); } } else if (f.t > 1) { f.st = "move"; f.cd = rr(1.6, 2.8) / D.fire; f.open = 3; ev("foeOver", { f }); } } },
    /** 灯芯：合拢时一圈圈放光弹、点名炮击；张开四秒是唯一的机会。还有收光塔在就无敌 */
    heart(f, dt) { f.v.set(0, 0, 0); if (f.home) f.p.copy(f.home); else f.home = f.p.clone(); turnTo(f, P.p, 1, dt); if (S.foes.some((q) => q.kind === "tower")) { f.inv = Math.max(f.inv || 0, 0.3); f.sealed = 1; } else if (f.sealed) { f.sealed = 0; f.t = 5; } if (f.quiet > 0) return; const ph = f.hp < f.max * 0.5 ? 2 : 1; if (ph === 2 && f.phase !== 2) { f.phase = 2; ev("heart2", { f }); } f.t += dt; const T0 = ph === 2 ? 6 : 7; f.front = clamp(f.t / T0, 0, 1);
      f.cd -= dt; if (f.cd <= 0 && f.t < T0 - 0.8 && P.p.distanceTo(f.p) < 700) { f.cd = (ph === 2 ? 0.85 : 1.1) / D.fire; f.nb = (f.nb || 0) + 1; const n = ph === 2 ? 8 : 6; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + f.nb * 0.4, w = 0.2 + 0.1 * (f.nb % 3); a4.copy(P.p).sub(f.p).normalize(); a5.copy(a4).addScaledVector(f.X, Math.cos(a) * w).addScaledVector(f.U, Math.sin(a) * w).normalize(); b3.copy(f.p).addScaledVector(a5, 34); shoot("F", b3, a5, 230, 18, { src: f, life: 3.4, r: 1.8 }); } if (f.nb % 2) bolt(f, [0, 0, 34], 330, 24, 0.01); else ev("eshot", { f, p: f.p.clone(), d: f.F.clone() }); }
      f.hz = (f.hz || 3) - dt; if (f.hz <= 0) { f.hz = (ph === 2 ? 2.4 : 3.6) / D.fire; hazard(a4.copy(P.p).addScaledVector(P.v, 0.8), 1.6 * D.react, 54, 85); }
      if (f.t >= T0) { f.t = 0; f.front = 0; f.cd = 0.8; if (!f.sealed) { f.open = 4.2; ev("heartOpen", { f }); } } },
    /** 蚀翼：直线俯冲扫射 → 拉开 → 掉头 */
    wing(f, dt) { if (f.flee) { // 信使：不打架，只逃。离得远时会左右乱晃，子弹追不上；贴近了才打得中
        f.t += dt; f.flee -= dt; a1.copy(f.p).sub(P.p); const d = a1.length() || 1; a1.divideScalar(d); a2.copy(f.p).sub(S.site.p); const e = a2.length() / S.site.r; if (e > 0.72) { a3.crossVectors(a2, UP).normalize(); if (a3.dot(f.F) < 0) a3.negate(); a2.normalize(); a1.multiplyScalar(0.5).addScaledVector(a3, 1.2).addScaledVector(a2, -(e - 0.72) * 5); }
        a1.addScaledVector(f.X, Math.sin(f.t * 2.9 + f.seed) * 0.75).addScaledVector(UP, Math.cos(f.t * 2.1 + f.seed) * 0.4).normalize(); f.goal.copy(f.p).addScaledVector(a1, 200); turnTo(f, f.goal, 3, dt); fly(f, dt, 232); if (f.flee <= 0) { f.flee = 0; f.fledOut = 1; ev("fled", { f, p: f.p.clone() }); kill(f, "fled"); } return; }
      f.t += dt; const T = tg(f), los = T === P ? f.los : true, d = f.p.distanceTo(T.p); if (f.st === "in" || f.st === "far") { if (f.st === "in" || f.gT <= 0) { a1.set(rr(-1, 1), rr(-0.4, 0.4), rr(-1, 1)).normalize(); f.goal.copy(T.p).addScaledVector(a1, 330); f.gT = 3.2; f.st = "far"; f.t = 0; } f.gT -= dt; if ((f.p.distanceTo(f.goal) < 70 || f.t > 2.6) && los && d > 150) { f.st = "run"; f.t = 0; f.nb = 0; } } else { f.goal.copy(T.p).addScaledVector(T.v, 0.4); if (a1.copy(T.p).sub(f.p).normalize().dot(f.F) > 0.94 && d < 340 && d > 60 && f.t > 0.5 + f.nb * 0.13 && f.nb < 6) { f.nb++; bolt(f, [f.nb % 2 ? 3 : -3, 0, 6], 380, 20, 0.018, undefined, T); } if (d < 60 || f.t > 4) { f.st = "far"; f.gT = 0; } }
      const wantT = Math.atan2(f.goal.x - f.p.x, f.goal.z - f.p.z), off = Math.abs(wrap(wantT - f.yaw)); turnTo(f, f.goal, f.T.turn, dt); a2.copy(f.F).multiplyScalar(f.T.sp * (off > 1 ? 0.5 : 1)).sub(f.v); f.v.addScaledVector(a2, Math.min(1, dt * 2.6)); const L = W.query(f.p.x - 40, f.p.y - 40, f.p.z - 40, f.p.x + 40, f.p.y + 40, f.p.z + 40); for (const q of L) { a3.copy(f.p).sub(q.c); const g = a3.length() - q.r; if (g < 45) f.v.addScaledVector(a3.normalize(), (45 - Math.max(0, g)) * 9 * dt); } },
    /** 壁：替同伴挡枪；转身慢；冲撞落空会过热 */
    bi(f, dt) {
      f.t += dt; f.cd -= dt; const T = tg(f), d = f.p.distanceTo(T.p), fcT = () => a1.copy(T.p).sub(f.p).normalize().dot(f.F), sn = S.foes.find((q) => q.kind === "yuan"), jn = S.foes.find((q) => q.kind === "jing"), ward = sn && sn.st === "charge" ? sn : jn || sn;
      if (f.st === "in") { f.st = "walk"; f.t = 0; }
      if (f.st === "walk") { if (ward && T === P) { a1.copy(P.p).sub(ward.p); const l = a1.length(); f.goal.copy(ward.p).addScaledVector(a1.divideScalar(l || 1), Math.min(l * 0.42, 130)); } else if (T !== P) { a1.copy(f.p).sub(T.p).normalize(); f.goal.copy(T.p).addScaledVector(a1, 105); } else sideGoal(f, 95, 0.4); fly(f, dt); turnTo(f, T.p, f.T.turn / Math.sqrt(D.react), dt);
        if (f.cd <= 0 && (f.los || T !== P) && f.quiet <= 0) { const fc = fcT(); if (d < 200 && fc > 0.86 && !f.thr.off && token(f)) { f.st = "rushT"; f.t = 0; ev("tele", { f, kind: "rush" }); } else if (d < 420 && fc > 0.8 && token(f)) { f.st = "burst"; f.t = 0; f.nb = 0; } } }
      else if (f.st === "burst") { fly(f, dt, f.T.sp * 0.4); turnTo(f, T.p, f.T.turn, dt); if (f.t > 0.35 + f.nb * 0.26 && f.nb < 4) { f.nb++; bolt(f, [4.5, 4, 10], 270, 52, 0.02, { big: 1 }, T); foeHeat(f, 7); } if (f.st === "burst" && f.t > 1.6) { f.st = "walk"; f.cd = rr(1.8, 2.8) / D.fire; S.tok.delete(f); } }
      else if (f.st === "rushT") { f.v.multiplyScalar(Math.exp(-dt * 4)); turnTo(f, T.p, f.T.turn * 1.5, dt); f.front = Math.min(1, f.t / (0.85 * Math.sqrt(D.react))); if (f.front >= 1) { f.st = "rush"; f.t = 0; f.hitP = 0; f.rd = a1.copy(T.p).addScaledVector(T.v, 0.18).sub(f.p).normalize().clone(); f.yaw = Math.atan2(f.rd.x, f.rd.z); f.pitch = Math.asin(clamp(f.rd.y, -1, 1)); axes(f); ev("rush", { f }); } }
      else if (f.st === "rush") { f.front = 0; f.v.copy(f.rd).multiplyScalar(270); const dP = f.p.distanceTo(P.p); if (T !== P && !f.hitP && d < 19) { f.hitP = 1; S.allyHurt && S.allyHurt(T, 130, f); T.v.addScaledVector(f.rd, 150); f.rebound = 1; } if (!f.hitP && dP < 19) { f.hitP = 1; const r = hurt(230, f.p, "melee", f); if (r === "parry") { stagger(f, 3.2); f.v.copy(f.rd).multiplyScalar(-60); return; } if (r === "hit" || r === "block") { P.v.addScaledVector(f.rd, r === "hit" ? 235 : 150); f.rebound = 1; } if (r === "dodge") f.hitP = 0; } if (f.t > 0.95 || f.bumped || f.rebound) { const c = f.bumped; if (f.rebound) { f.v.multiplyScalar(-0.45); f.rebound = 0; } f.bumped = 0; S.tok.delete(f); f.v.multiplyScalar(0.3); f.st = "walk"; f.cd = 2.6; foeHeat(f, c ? 100 : 62); if (c) ev("crash", { p: f.p.clone() }); } } },
    /** 断锋：绕着你转 → 停住、举刀 → 直冲一刀。砍空了会失衡；弹反或拼刀能把它震开。刀打坏了就只能撞 */
    duan(f, dt) {
      f.t += dt; f.cd -= dt; const T = tg(f), d = f.p.distanceTo(T.p); if (f.st === "in") { f.st = "move"; f.cd = 1.2; }
      if (f.st === "move") { if (T === P) sideGoal(f, 125, 0.9); else { a1.copy(f.p).sub(T.p).normalize(); f.goal.copy(T.p).addScaledVector(a1, 110); } f.sideT = (f.sideT || 0) - dt; if (f.sideT <= 0) { f.sideT = rr(2, 3.6); f.side *= -1; } fly(f, dt); turnTo(f, T.p, f.T.turn, dt); if (f.cd <= 0 && (f.los || T !== P) && f.quiet <= 0 && d < 265 && token(f)) { f.st = "lungeT"; f.t = 0; f.nl = LATE && R() < 0.45 ? 2 : 1; f.wait = 0.92 * D.react; ev("tele", { f, kind: "lunge" }); } }
      else if (f.st === "lungeT") { f.v.multiplyScalar(Math.exp(-dt * 5)); turnTo(f, T.p, 5, dt); f.front = Math.min(1, f.t / f.wait); if (f.t >= f.wait) { f.st = "lunge"; f.t = 0; f.hitP = 0; f.front = 0; f.rd = a1.copy(T.p).addScaledVector(T.v, 0.12).sub(f.p).normalize().clone(); ev("lunge", { f }); } }
      else if (f.st === "lunge") { a1.copy(T.p).sub(f.p).normalize(); if (f.rd.dot(a1) > 0.2) f.rd.lerp(a1, Math.min(1, dt * 1.7)).normalize(); f.v.copy(f.rd).multiplyScalar(f.thr.off ? 210 : 305); f.yaw = Math.atan2(f.rd.x, f.rd.z); f.pitch = Math.asin(clamp(f.rd.y, -1, 1)); axes(f);
        if (!f.hitP && d < 21) { if (T !== P) { f.hitP = 1; S.allyHurt && S.allyHurt(T, 90, f); } else if (P.mel && !P.mel.hit && !f.gun.off) return lockBlade(f); else { const r = hurt(f.gun.off ? 80 : 165, f.p, "melee", f); if (r === "parry") { f.v.copy(f.rd).multiplyScalar(-90); stagger(f, 3); return; } if (r !== "dodge" && r !== "miss") f.hitP = 1; if (r === "hit") P.v.addScaledVector(f.rd, 150); } }
        if (f.t > 0.88 || (f.hitP && f.t > 0.12) || f.bumped) { f.bumped = 0; f.nl--; f.v.multiplyScalar(0.35); if (f.nl > 0) { f.st = "lungeT"; f.t = 0; f.wait = 0.6 * D.react; ev("tele", { f, kind: "lunge" }); } else { S.tok.delete(f); f.st = "move"; f.t = 0; f.cd = rr(1.9, 3) / D.fire; if (!f.hitP) { stagger(f, 1.7); f.cd = 1.2; ev("whiff", { f }); } } } } },
    /** 远星：找能看见你的位置 → 瞄准 → 停线 → 开火 → 炮管散热 → 换地方 */
    yuan(f, dt) {
      f.t += dt; f.cd -= dt; const d = f.p.distanceTo(P.p); if (f.st === "in") { f.st = "move"; f.gT = 0; }
      if (f.st === "move") { f.gT -= dt; if (f.gT <= 0) { let b = -1e9; for (let i = 0; i < 12; i++) { a1.set(rr(-1, 1), rr(-0.35, 0.35), rr(-1, 1)).normalize(); a2.copy(P.p).addScaledVector(a1, rr(260, 470)); if (a2.distanceTo(S.site.p) > S.site.r || W.push(a3.copy(a2), 14) > 0) continue; const s = (W.los(a2, P.p) ? 60 : 0) - a2.distanceTo(f.p) * 0.12 - Math.abs(a2.distanceTo(P.p) - 370) * 0.1; if (s > b) { b = s; f.goal.copy(a2); } } f.gT = 6; } fly(f, dt); turnTo(f, f.v.lengthSq() > 900 && d > 200 ? a5.copy(f.p).add(f.v) : P.p, f.T.turn, dt);
        if (f.gun.off) { if (f.cd <= 0 && f.los && d < 380 && facing(f) > 0.8 && token(f)) { for (let i = 0; i < 2; i++) bolt(f, [3.4, 1, 6], 320, 34, 0.03); foeHeat(f, 14); f.cd = 1.3 / D.fire; S.tok.delete(f); } else if (f.los) turnTo(f, P.p, f.T.turn, dt); if (d < 180) f.gT = Math.min(f.gT, 0.5); }
        else if (f.cd <= 0 && f.los && d > 110 && f.quiet <= 0 && (f.p.distanceTo(f.goal) < 60 || f.t > 3) && token(f)) { f.st = "charge"; f.t = 0; f.aim.copy(P.p).sub(f.p).normalize(); f.blind = 0; ev("tele", { f, kind: "snipe" }); } else if (d < 120 && f.dash <= 0 && !f.thr.off && f.cd2 !== 1) { f.cd2 = 1; a1.copy(f.p).sub(P.p).normalize(); f.v.copy(a1).multiplyScalar(230); f.dash = 0.5; f.gT = 0; ev("fdash", { f }); } if (d > 200) f.cd2 = 0; }
      else if (f.st === "charge") { const T = 2.0 * D.react, L = 0.5; f.v.multiplyScalar(Math.exp(-dt * 3)); f.front = Math.min(1, f.t / (T + L)); if (f.t < T) { a1.copy(P.p).addScaledVector(P.v, 0.12).sub(f.p).normalize(); f.aim.lerp(a1, Math.min(1, dt * 5)).normalize(); f.locked = 0; if (!f.los) { f.blind += dt; if (f.blind > 1.1) { f.st = "move"; f.cd = 0.6; f.gT = 0; f.front = 0; S.tok.delete(f); return; } } else f.blind = 0; } else if (!f.locked) { f.locked = 1; f.aim.copy(P.p).addScaledVector(P.v, 0.42).sub(f.p).normalize(); ev("aimLock", { f }); }
        turnTo(f, a5.copy(f.p).addScaledVector(f.aim, 100), 4, dt); if (P.warn < 0.2) P.warn = 0.2; P.warnF = f;
        if (f.t > T + L) { local(f, -3.4, 1, 16, b3); a2.copy(b3).addScaledVector(f.aim, 1300); const w = W.seg(b3, a2); const e = Math.min(1, w); a3.lerpVectors(b3, a2, e); const h = segPt(b3, a3, P.p, U.r + 2); ev("snipe", { a: b3.clone(), b: a3.clone(), rock: w <= 1 }); const r = h <= 1 ? hurt(330, f.p, "beam", f) : "miss"; if (r !== "hit") ev("railOut", { f }); if (h <= 1) { if (r === "parry") { stagger(f, 3); damage(f, 80, f.gun.off ? null : f.gun, null, { pen: 1 }); } } S.tok.delete(f); f.front = 0; if (f.stag <= 0) { f.st = "vent"; f.open = 2.6; f.heat = 100; f.t = 0; f.cd = 2.2 / D.fire; f.gT = 0; } } } },
    /** 静噪：躲在同伴后面，让你锁不上；还会放热浪 */
    jing(f, dt) {
      f.t += dt; f.cd -= dt; f.jamOff = Math.max(0, (f.jamOff || 0) - dt); if (f.st === "in") { f.st = "move"; f.cd = 6; } const d = f.p.distanceTo(P.p); f.jam = f.gun.off || f.jamOff > 0 || isOpen(f) ? 0 : 230;
      if (f.st === "move") { const al = S.foes.filter((q) => q !== f && elite(q)); if (al.length) { a1.set(0, 0, 0); for (const q of al) a1.add(q.p); a1.divideScalar(al.length); a2.copy(a1).sub(P.p).normalize(); f.goal.copy(a1).addScaledVector(a2, 70); f.goal.y += Math.sin(S.t * 0.7 + f.seed) * 40; } else sideGoal(f, 260, 1.2); fly(f, dt); turnTo(f, P.p, f.T.turn, dt);
        if (f.cd <= 0 && d < 260 && f.los && !f.gun.off && f.quiet <= 0) { f.st = "pulse"; f.t = 0; ev("tele", { f, kind: "pulse" }); } else if (f.cd <= 0) f.cd = 0.5; }
      else if (f.st === "pulse") { f.v.multiplyScalar(Math.exp(-dt * 2)); f.front = f.t / (1.3 * D.react); if (f.front >= 1) { f.front = 0; f.st = "move"; f.cd = rr(8, 11) / D.fire; ev("pulse", { p: f.p.clone(), r: 250 }); foeHeat(f, 45); if (d < 250 && W.los(f.p, P.p) && P.dashT <= 0) { hurt(40, f.p, "burn", f); addHeat(38); } } }
      if (f.flareCd <= 0 && !f.gun.off) for (const m of S.missiles) if (m.own === "P" && m.tgt && m.tgt.parts && m.p.distanceTo(m.tgt.p) < 190 && m.tgt.p.distanceTo(f.p) < 300) { flare(m.tgt); f.flareCd = 6 * D.react; break; } },
    /** 蚀影：会闪、会挡、会突进，也会过热 */
    ace(f, dt) {
      f.t += dt; f.cd -= dt; f.dodgeCd = (f.dodgeCd || 0) - dt; f.defCd = (f.defCd || 0) - dt; const d = f.p.distanceTo(P.p), p2 = f.phase === 2, re = D.react * (p2 ? 0.85 : 1); if (f.st === "in") { f.st = "fly"; f.cd = 1.5; } if (f.quiet <= 0) { f.caT -= dt; if (f.st !== "jet") f.jcT -= dt; } if (f.st === "jet") return wingForm(f, dt); if (f.st === "charge") return cannon(f, dt, re);
      const busy = f.st !== "fly" && f.st !== "burst";
      if (!busy && f.quiet <= 0) { // 连续的正面子弹 → 架刀挡回去；喷口还在就先闪
        let inc = 0; for (const s of S.shots) if (s.own === "P") { a1.copy(f.p).sub(s.p); const l = a1.length(); if (l > 230) continue; a2.copy(s.v).normalize(); const al = a1.dot(a2); if (al > 0 && Math.sqrt(Math.max(0, l * l - al * al)) < 11) { inc++; } } let mi = 0; for (const m of S.missiles) if (m.own === "P" && m.tgt === f && m.p.distanceTo(f.p) < 120) mi++;
        f.press = Math.max(0, (f.press || 0) + inc * dt * 3.4 - dt * 0.9); const fr = facing(f) > 0.2;
        if (mi && f.flareCd <= 0) flare(f); else if (((inc && f.press > 0.35) || mi) && f.dodgeCd <= 0 && !f.thr.off && f.heat < 84) { a1.copy(P.p).sub(f.p).normalize(); a2.crossVectors(a1, UP).normalize().multiplyScalar(R() < 0.5 ? 1 : -1).addScaledVector(UP, rr(-0.6, 0.6)).normalize(); if (!W.los(f.p, a3.copy(f.p).addScaledVector(a2, 90))) a2.negate(); f.v.copy(a2).multiplyScalar(255); f.dash = 0.32; f.dodgeCd = rr(0.75, 1.25) * re; foeHeat(f, p2 ? 11 : 13); ev("fdash", { f }); if (f.st === "vent") return; }
        else if (f.press > 1.1 && f.defCd <= 0 && fr && P.dist < 420) { f.st = "deflect"; f.t = 0; f.press = 0; S.tok.delete(f); ev("tele", { f, kind: "deflect" }); return; } }
      if (f.st === "fly") {
        const far = p2 && f.heat > 72; if (far && f.thr.off === false) { sideGoal(f, 330, 1.5); } else sideGoal(f, f.gun.off ? 70 : 170, 1); f.sideT = (f.sideT || 0) - dt; if (f.sideT <= 0) { f.sideT = rr(1.4, 3); f.side *= -1; } fly(f, dt, f.T.sp * (p2 ? 1.12 : 1)); turnTo(f, P.p, f.T.turn, dt);
        if (f.jcT <= 0 && f.quiet <= 0 && !f.thr.off && !S.cast) { f.st = "jet"; f.t = 0; f.jt = p2 ? 7 : 5.5; f.ja = 1; f.jaT = 1.1; f.side = f.side || 1; f.goal.copy(f.p).addScaledVector(a1.copy(f.p).sub(P.p).normalize(), 320).addScaledVector(f.X, 120 * f.side); S.tok.delete(f); ev("fform", { f, jet: 1 }); } else if (f.cd <= 0 && f.los && f.quiet <= 0 && f.caT <= 0 && !f.gun.off && d > 60 && !S.foes.some((q) => q !== f && q.st === "charge") && token(f)) { f.st = "charge"; f.t = 0; f.blind = 0; f.locked = 0; f.nc = D.fire >= 1 && p2 ? 2 : 1; f.aim.copy(f.F); ev("tele", { f, kind: "snipe" }); } else if (f.cd <= 0 && f.los && f.quiet <= 0) { const k = R(); if ((d < 240 && k < 0.5) || (f.gun.off && d < 330)) { f.st = "lungeT"; f.t = 0; f.nl = p2 && R() < 0.55 ? 2 : 1; f.wait = (p2 ? rr(0.42, 0.95) : 0.62) * re; ev("tele", { f, kind: "lunge" }); } else if (!f.gun.off && k < 0.82) { f.st = "burst"; f.t = 0; f.nb = 0; } else if (!f.gun.off || p2) { f.st = "mis"; f.t = 0; f.nb = 0; ev("tele", { f, kind: "mis" }); } } }
      else if (f.st === "burst") { fly(f, dt, f.T.sp * 0.8); turnTo(f, P.p, f.T.turn, dt); if (f.t > 0.3 * re + f.nb * 0.12 && f.nb < (p2 ? 6 : 4)) { f.nb++; bolt(f, [-3.6, 1, 8], 430, 50, 0.012); foeHeat(f, 3.4); } if (f.st === "burst" && f.t > 1.15) { f.st = "fly"; f.cd = rr(0.7, 1.4) / D.fire; } }
      else if (f.st === "mis") { f.v.multiplyScalar(Math.exp(-dt * 2)); turnTo(f, P.p, f.T.turn, dt); if (f.t > 0.5 * re && f.nb < 4) { f.nb++; a1.copy(f.X).multiplyScalar(f.nb % 2 ? 1 : -1).addScaledVector(f.U, 0.8).normalize(); launch("F", local(f, f.nb % 2 ? 4 : -4, 6, -2, b1), a1, 165, P, { dmg: 62, turn: 1.55, src: f, delay: f.nb * 0.09 }); if (f.nb === 1) ev("emis", { f }); } if (f.t > 1) { foeHeat(f, 18); if (f.st === "mis") { f.st = "fly"; f.cd = rr(1.2, 2) / D.fire; } } }
      else if (f.st === "deflect") { f.v.multiplyScalar(Math.exp(-dt * 3)); turnTo(f, P.p, f.T.turn * 0.8, dt); if (f.t > 1.7) { foeHeat(f, 16); f.defCd = rr(4, 6); if (f.st === "deflect") { f.st = "fly"; f.cd = 0.3; } } }
      else if (f.st === "lungeT") { f.v.multiplyScalar(Math.exp(-dt * 5)); turnTo(f, P.p, 6, dt); f.front = Math.min(1, f.t / f.wait); if (f.t >= f.wait) { f.st = "lunge"; f.t = 0; f.hitP = 0; f.front = 0; f.rd = a1.copy(P.p).addScaledVector(P.v, 0.12).sub(f.p).normalize().clone(); ev("lunge", { f }); } }
      else if (f.st === "lunge") { a1.copy(P.p).sub(f.p).normalize(); f.rd.lerp(a1, Math.min(1, dt * 2.4)).normalize(); f.v.copy(f.rd).multiplyScalar(330); f.yaw = Math.atan2(f.rd.x, f.rd.z); f.pitch = Math.asin(clamp(f.rd.y, -1, 1)); axes(f);
        if (!f.hitP && d < 21) { const r = hurt(210, f.p, "melee", f); f.hitP = 1; if (r === "parry") { f.v.copy(f.rd).multiplyScalar(-90); foeHeat(f, 30); stagger(f, 2.8); return; } if (r === "hit") P.v.addScaledVector(f.rd, 170); if (r === "dodge") f.missed = 1; }
        if (f.t > 0.75 || (f.hitP && f.t > 0.12) || f.bumped) { f.bumped = 0; f.nl--; f.v.multiplyScalar(0.35); foeHeat(f, 24); if (f.st !== "lunge") return; if (f.nl > 0) { f.st = "lungeT"; f.t = 0; f.wait = rr(0.34, 0.6) * re; ev("tele", { f, kind: "lunge" }); } else { f.st = "fly"; f.cd = rr(1.1, 1.9) / D.fire; } } } },
  };
  /** 点名炮击：先画圈，时间到了圈里全炸 */
  const hazard = (p, T = 1.6, r = 55, dmg = 130) => { if (S.haz.length > 7) return; const h = { p: p.clone(), T, t: 0, r, dmg }; S.haz.push(h); ev("haz", { h }); };
  function hazards(dt) { for (let i = S.haz.length - 1; i >= 0; i--) { const h = S.haz[i]; h.t += dt; if (h.t < h.T) continue; S.haz.splice(i, 1); ev("hazHit", { p: h.p, r: h.r }); if (P.p.distanceTo(h.p) < h.r && h.dmg && !shelter(h.p, P.p)) hurt(h.dmg, h.p, "burn", null); } }
  /** 平静下来：不再是敌人，转身慢慢飞走。only = 只让小型的停 */
  S.settle = (only) => { for (const f of [...S.foes]) { if (f.kind === "heart" || f.kind === "tower" || (only && !f.T.small)) continue; S.foes.splice(S.foes.indexOf(f), 1); S.tok.delete(f); f.calmT = 0; f.st = "move"; f.front = 0; f.siege = 0; if (P.tgt === f) { P.tgt = null; P.lock = 0; } S.calm.push(f); } P.marks = P.marks.filter((m) => S.foes.includes(m)); S.shots = S.shots.filter((s) => s.own !== "F"); S.missiles = S.missiles.filter((m) => m.own === "P"); S.haz.length = 0; ev("settle", {}); };
  function calm(dt) { for (let i = S.calm.length - 1; i >= 0; i--) { const f = S.calm[i]; f.calmT += dt; if (f.calmT > 14) { S.calm.splice(i, 1); continue; } f.flash = 0; f.open = f.stag = 0; a4.set(Math.sin(f.seed || 1) * 0.5, 0.25, 1).multiplyScalar(900).add(f.p); turnTo(f, a4, 1.2, dt); f.v.lerp(a2.copy(f.F).multiplyScalar(20 + f.calmT * 12), 1 - Math.exp(-1.5 * dt)); f.p.addScaledVector(f.v, dt); W.push(f.p, f.r); } }
  // ———————————————— 高端技能：一串看颜色出招的拍子 ————————————————
  /** dash 红·闪；parry 金·弹；cut 蓝·斩（近战打中，或三发导弹）；far 紫·离开圈子。全对 = 破招，敌人瘫痪五秒 */
  // 每种强敌两套招：第一套从头用到尾，第二套从第三幕起穿插进来
  const LATE = HARD > 2, SK = {
    bi: { dmg: 170, b: (f) => (LATE && f.skN % 2 === 0 ? ["连环撞", ["parry", "dash", "parry"]] : ["崩岳", ["far", "parry"]]) }, yuan: { dmg: 150, b: (f) => (LATE && f.skN % 2 === 0 ? ["变线狙击", ["dash", "parry", "dash"]] : ["三连点名", ["dash", "dash", "dash"]]) }, jing: { dmg: 120, b: (f) => (LATE && f.skN % 2 === 0 ? ["回声", ["parry", "cut"]] : ["超频", ["cut"]]) },
    duan: { dmg: 140, b: (f) => (LATE && f.skN % 2 === 0 ? ["回身断流", ["parry", "dash", "cut"]] : ["断流", ["parry", "cut"]]) },
    ace: { dmg: 150, b: (f) => ["零号追命", Array.from({ length: f.phase === 2 ? 4 : 3 }, () => (R() < 0.5 ? "dash" : "parry"))] }, heart: { dmg: 150, b: () => ["吞光", ["dash", "parry", "dash", "parry"]] },
  }, FREE = { walk: 1, move: 1, fly: 1 }, ez = o.touch ? 1.25 : 1; S.lastDash = S.lastGuard = -9; S.skGap = 5; S.cast = null; S.stagger = stagger; S.kill = kill;
  const beatT = (k, i) => ({ far: 2.7, cut: 5, dash: i ? 1.05 : 1.5, parry: i ? 1.05 : 1.5 }[k] * ez * (0.55 + 0.45 * D.react) * (HARD > 3 && k !== "far" && k !== "cut" ? 0.92 : 1));
  function castTry(f, dt) {
    if (S.cast) return false; f.skCd -= dt; const d = f.p.distanceTo(P.p); if (f.skCd > 0 || S.skGap > 0 || f.quiet > 0 || !f.los || tg(f) !== P || d > 460 || f.sealed || !(FREE[f.st] || f.kind === "heart" && f.t < 3) || P.over > 0 || P.ultT > 0 || (f.kind === "jing" && f.gun.off)) return false;
    if (f.kind === "bi" && d > 220) return false; f.skN = (f.skN || 0) + 1; const [name, L] = SK[f.kind].b(f); S.cast = { f, name, L, i: -1, ok: [], perf: 0, t: 0, T: 0, k: "", cut: 0 }; S.tok.delete(f); f.front = 0; ev("cast", { f, name: S.cast.name }); S.stat.casts = (S.stat.casts || 0) + 1; next(); return true;
  }
  function next() { const c = S.cast; c.i++; if (c.i >= c.L.length) return castEnd(c.ok.every(Boolean)); let k = c.L[c.i]; if (P.jet && k !== "far") k = "dash"; c.k = c.L[c.i] = k; c.t = c.i ? 0 : -0.35; c.T = beatT(k, c.i); c.cut = 0; if (k === "far") { c.r = 165; S.haz.push({ p: c.f.p.clone(), T: c.T, t: 0, r: c.r, dmg: 0 }); ev("haz", { h: S.haz[S.haz.length - 1] }); c.p = c.f.p.clone(); } ev("beat", { k, i: c.i }); }
  function castEnd(win) { const c = S.cast; if (!c) return; const f = c.f; S.cast = null; S.skGap = rr(3.5, 5) / D.fire; f.skCd = rr(8, 11) / D.fire; f.cd = Math.max(f.cd, 0.8); if (win) { const nT = c.L.filter((k) => k === "dash" || k === "parry").length, full = nT > 1 && c.perf >= nT && c.ok.length === c.L.length, W5 = full ? 7 : 5; f.open = Math.max(f.open, W5); f.brk = W5; f.heat = 100; f.st = "hit"; f.t = 0; f.front = 0; S.tok.delete(f); P.heat = Math.max(0, P.heat - 40); P.ult = Math.min(100, (P.ult || 0) + (full ? 45 : 20)); S.stat.brk = (S.stat.brk || 0) + 1; S.slow = Math.max(S.slow, 0.45); ev("castWin", { f, p: f.p.clone(), full }); } else ev("castEnd", { f }); }
  function castStep(f, dt) {
    const c = S.cast; c.t += dt; const k = c.k, d = f.p.distanceTo(P.p), left = c.T - c.t; f.front = 0; turnTo(f, P.p, 5, dt);
    if (P.dead) { S.cast = null; return; }
    if (f.T.blade && k === "parry" && left < 0.32) { a1.copy(P.p).sub(f.p); const l = a1.length(); f.v.copy(a1).multiplyScalar(Math.max(0, l - 20) / l / Math.max(0.05, left)).clampLength(0, 900); } else if (f.T.fix) f.v.set(0, 0, 0); else f.v.multiplyScalar(Math.exp(-dt * 3));
    if (k === "cut") { addHeat(6 * dt); if (c.cut >= 3) return hitBeat(1); } if (left > 0) return; const win = 0.42 * ez;
    hitBeat(k === "dash" ? S.t - S.lastDash < win : k === "parry" ? S.t - S.lastGuard < win && S.lastGuard > S.lastDash : k === "far" ? P.p.distanceTo(c.p) > c.r : 0);
  }
  function hitBeat(ok) {
    const c = S.cast, f = c.f, k = c.k, sD = S.t - S.lastDash, sG = S.t - S.lastGuard, perf = ok && (k === "dash" ? sD : k === "parry" ? sG : 9) < 0.2 * ez; c.ok.push(!!ok); if (perf) { c.perf++; S.stat.perf = (S.stat.perf || 0) + 1; P.heat = Math.max(0, P.heat - 8); P.ult = Math.min(100, (P.ult || 0) + 4); }
    const why = ok ? "" : k === "far" ? "没飞出圈" : k === "cut" ? "没打断" : P.over > 0 ? "过热，按不动" : k === "dash" ? (sD < c.t ? "闪早了" : sG < 0.7 ? "这一下要闪，不是弹" : "没来得及闪") : sD < sG && sD < 0.7 ? "这一下要弹，不是闪" : sG < c.t ? "弹早了" : "没来得及弹"; if (k === "dash" || (k === "parry" && !f.T.blade)) { local(f, 0, 3, f.r + 4, b3); a4.copy(P.p).sub(b3).normalize(); if (ok && k === "dash") a4.addScaledVector(P.X, 0.05).normalize(); ev("snipe", { a: b3.clone(), b: b3.clone().addScaledVector(a4, ok && k === "parry" ? b3.distanceTo(P.p) : 1200), rock: false }); }
    if (ok) { if (k === "dash" || k === "parry") { P.inv = Math.max(P.inv, 0.3); P.dashN = M.dash || 1; P.parryCd = 0; } if (k === "parry") { P.heat = Math.max(0, P.heat - 12); S.stat.parry++; ev("parry", { p: P.p.clone().addScaledVector(a5.copy(f.p).sub(P.p).normalize(), 8), kind: "melee" }); } else if (k === "dash") S.stat.dodge++; ev("beatOk", { k, perf }); }
    else { P.dashT = 0; P.inv = 0; const r = hurt(SK[f.kind].dmg * (k === "cut" ? 1.3 : 1), f.p, k === "parry" ? "melee" : "burn", f); if (k === "cut") addHeat(40); if (r === "hit") P.v.addScaledVector(a5.copy(P.p).sub(f.p).normalize(), 120); ev("beatBad", { k, why }); } if (S.cast === c && !P.dead) next();
  }
  function foes(dt) {
    if (P.ultT > 0) dt *= 0.12; // 大招压住全场：几乎定住
    S.skGap = Math.max(0, S.skGap - dt); if (S.cast && (S.cast.f.dead || !S.foes.includes(S.cast.f) || S.travel)) S.cast = null;
    for (const f of [...S.foes]) { if (f.dead) continue; f.losT -= dt; if (f.losT <= 0) { f.losT = 0.12; f.los = W.los(f.p, P.p); } for (const k of ["flareCd", "flash", "quiet", "inv", "warn"]) f[k] = Math.max(0, (f[k] || 0) - dt * (k === "flash" ? 9 : 1)); f.idle += dt; if (f.quiet > 0) f.hush = 1;
      f.brk = Math.max(0, (f.brk || 0) - dt); if (S.cast && S.cast.f === f && (f.stag > 0 || f.open > 0)) castEnd(true);
      if (P.exec && P.exec.f === f) { if (S.cast && S.cast.f === f) S.cast = null; moveFoe(f, dt); continue; }
      if (f.stag > 0) { f.stag -= dt; f.front = 0; f.v.multiplyScalar(Math.exp(-dt * 1.6)); f.pitch += dt * 0.15; axes(f); if (f.stag <= 0) { f.st = f.kind === "bi" ? "walk" : f.kind === "ace" ? "fly" : "move"; f.t = 0; f.cd = Math.max(f.cd, 0.7); f.gT = 0; f.heat = Math.min(f.heat, 40); } moveFoe(f, dt); continue; }
      if (f.open > 0) { f.open -= dt; f.front = 0; f.v.multiplyScalar(Math.exp(-dt * 1.4)); if (f.open <= 0) { f.heat = 12; f.st = f.kind === "bi" ? "walk" : f.kind === "ace" ? "fly" : "move"; f.t = 0; f.cd = Math.max(f.cd, 0.6); if (f.kind === "rift") f.heat = 0; } else f.heat = Math.max(12, f.heat - 28 * dt); moveFoe(f, dt); continue; }
      if (f.to) { enter(f, dt); continue; }
      if (f.T.cool && f.idle > 0.6) f.heat = Math.max(0, f.heat - f.T.cool * dt);
      if (S.cast && S.cast.f === f) { castStep(f, dt); if (!f.dead) moveFoe(f, dt); continue; } if (SK[f.kind] && castTry(f, dt)) continue;
      volley(f, dt); AI[f.kind](f, dt); if (!f.dead) moveFoe(f, dt); }
    // 敌人之间保持距离
    for (let i = 0; i < S.foes.length; i++) for (let j = i + 1; j < S.foes.length; j++) { const a = S.foes[i], b = S.foes[j]; a1.copy(a.p).sub(b.p); const l = a1.length(), m = (a.r + b.r) * 1.5; if (l < m && l > 0.01) { a1.multiplyScalar((m - l) / l / 2); a.p.add(a1); b.p.sub(a1); } }
  }

  // ———————————————— 主循环 ————————————————
  const NO = { mx: 0, my: 0, mz: 0, yaw: 0, pitch: 0 };
  /** 机体之间不许穿过去：人形机之间留 15，小机之间留 9；处决和挥刀时贴得近一点 */
  const s1 = new V(); function apart() { if (P.exec) return; for (const f of S.foes) { const R = f.T.small ? 9 : P.mel ? 12 : 15; s1.copy(P.p).sub(f.p); const d = s1.length(); if (d < R && d > 0.01) { s1.divideScalar(d); P.p.addScaledVector(s1, (R - d) * (f.T.small ? 0.1 : 0.45)); f.p.addScaledVector(s1, -(R - d) * (f.T.small ? 0.9 : 0.55)); const k = P.v.dot(s1); if (k < 0) P.v.addScaledVector(s1, -k); } } const L = S.foes; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], R = (a.T.small ? 5 : 8) + (b.T.small ? 5 : 8); s1.copy(a.p).sub(b.p); const d = s1.length(); if (d < R && d > 0.01) { s1.multiplyScalar((R - d) * 0.5 / d); a.p.add(s1); b.p.sub(s1); } } }
  Object.assign(S, {
    bodyPush: (e) => bodyPush(e, BMAN), spawn, damage, hazard, stagger, kill, hurt, addHeat, alive, isOpen, shieldUp, muzzle, jammedAt, elite, emit: ev, rr, R, launch, splash, local, foeHeat, breakPart, token, G, K, M, X, script: null, allies: [], bombMax: 2 + Z.bay, jetGun: (1 + 0.15 * Z.bayGun) * Z.dmg, wingLv: Z.wing, blast, shoot, turnTo, axes, ax, tg, intercept, extra: null,
    clearOrd() { S.shots.length = S.missiles.length = S.flares.length = S.haz.length = 0; S.tok.clear(); },
    /** 半路换了装备：当前装甲按比例保留 */
    refit(q) { Z = q; X.set(q.sg); K = S.K = Z.pods(PODS); M = S.M = Z.mods(MODS); G = S.G = Z.gun(GUNS.pulse); Y = Z.body(); const k = P.hp / P.max; P.max = maxOf(); P.hp = P.max * k; tuneY(); S.wingLv = Z.wing; S.bombMax = 2 + Z.bay; S.jetGun = (1 + 0.15 * Z.bayGun) * Z.dmg; }, get Z() { return Z; },
    takeDrops() { return S.drops.splice(0).map((d) => d.it); },
    /** 出生在一段战场的边上，面向中心 */
    place(i) { const s = SITES[i]; S.site = s; P.ultT = 0; P.p.copy(s.p).add(a1.set(0, 0, -s.r * 0.62)); P.v.set(0, 0, 60); P.yaw = 0; P.pitch = 0; axes(P); CAM(P.cam); },
    revive(hp) { S.cast = null; S.skGap = 5; X.reset(); P.jet0 = false; Object.assign(P, { dead: false, ultT: 0, hp: Math.min(P.max, hp), heat: 0, over: 0, vent: 0, buff: 0, stun: 0, mel: null, exec: null, misHold: 0, marks: [], misCd: 0, charge: 0, tgt: null, lock: 0, inv: 1.5, guard: false, dashN: M.dash || 1, part: "auto", jet: false, morph: 0, bombAim: 0, bombN: S.bombMax, bombT: 11, rollT: 0, ram: 0 }); },
    step(dt, I = NO) {
      if (S.slow > 0) S.slow = Math.max(0, S.slow - dt); S.t += dt; if (P.dead) { ordnance(dt); return; } S.stat.time += dt;
      if (I.part && P.tgt && P.tgt.parts.length) { if (typeof I.part === "string") P.part = P.part === I.part ? "auto" : I.part; else { const L = ["auto", ...P.tgt.parts.filter((q) => !q.off && (q.r || q.id === "core")).map((q) => q.id)]; P.part = L[(L.indexOf(P.part) + I.part + L.length) % L.length]; } ev("part", { part: P.part }); }
      targeting(dt, I); player(dt, I); if (P.jet !== P.jet0) { if (P.jet0 !== undefined) X.form(); P.jet0 = P.jet; } X.step(dt); foes(dt); calm(dt); hazards(dt); S.extra && S.extra(dt); apart(); ordnance(dt); for (const w of S.wrecks) { w.t += dt; w.p.addScaledVector(w.v, dt); if (w.v.lengthSq() > 0.2) W.push(w.p, 9); w.v.multiplyScalar(Math.exp(-dt * 0.4)); } S.script && S.script(dt, I); loot(dt);
    },
  });
  return S;
}
