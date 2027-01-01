/*
 * 首领专属装备：每个首领守着一件自己的，别处不掉。六个部位各两件，地面七座灯站一件一座，归灯号五幕一件一幕。
 * 特性都是被动的，不加按键。规则和计时全在这里，地面（game.js）和太空（sim.js）用同一份，只是各自接上自己的修复、点火、放导弹。
 * v：觉醒一、二、三级的数值；aff：固定的两条副词条；ft：地面上是哪种敌人倒下才掉
 */
import { KCHIP } from "./kits.js";
export const SIG = {
  anchor: { s: "armor", at: "g5", ft: "crab", foe: "巨锚", name: "锚壳", tr: "压舱", d: "一次挨到超过一成二装甲的重击时，只受剩下的伤害：减免 {v}%。八秒一次", v: [40, 50, 60], aff: ["def", "reg"], col: "#7fe3d6", rgb: [0.5, 2.6, 2.3] },
  mirror: { s: "drive", at: "g10", ft: "rival", foe: "蚀影", name: "倒影", tr: "借势", d: "贴着攻击躲开以后，四秒内伤害 +{v}%", v: [18, 24, 30], aff: ["crit", "as"], col: "#b9c6ff", rgb: [1.5, 1.8, 3.4] },
  drill: { s: "gun", at: "g15", ft: "boss", foe: "掘星者", name: "钻星", tr: "凿穿", d: "枪一直咬住同一台，伤害越来越高，四秒到顶 +{v}%。换目标或停火三秒就清零", v: [30, 40, 50], aff: ["crit", "dmg"], col: "#ffb060", rgb: [3.6, 1.7, 0.4] },
  ember: { s: "pod", at: "g20", ft: "rival", foe: "蚀影 · 燧", name: "雾燧", tr: "余火", d: "导弹打中就点着目标，四秒里再烧掉这一发伤害的 {v}%", v: [40, 55, 70], aff: ["mR", "dmg"], col: "#ff9a5c", rgb: [4, 1.5, 0.3] },
  fang: { s: "blade", at: "g25", ft: "eel", foe: "潜蛟", name: "蛟牙", tr: "噬合", d: "每砍中一刀，修复 {v}% 装甲", v: [1, 1.4, 1.8], aff: ["hp", "crit"], col: "#6ff0c4", rgb: [0.4, 3, 2.1] },
  regrow: { s: "core", at: "g30", ft: "boss", foe: "再生的掘星者", name: "再生炉", tr: "复燃", d: "装甲低于四成时自己往回长，每秒 {v}%，长到四成为止", v: [1.2, 1.6, 2], aff: ["hp", "def"], col: "#b6e874", rgb: [1.5, 2.9, 0.7] },
  sun: { s: "core", at: "g35", ft: "maw", foe: "归墟", name: "黑日", tr: "坍缩", d: "潮涌的威力 +{v}%，放完立刻装满导弹", v: [25, 35, 45], aff: ["tide", "crit"], col: "#ff8fb0", rgb: [3.6, 0.9, 1.6] },
  zero: { s: "blade", at: "s1.3", foe: "蚀影", name: "蚀影残刃", tr: "回斩", d: "弹开攻击以后，六秒内的下一刀伤害 +{v}%", v: [80, 120, 160], aff: ["dmg", "crit"], col: "#d6a4ff", rgb: [2.6, 1.1, 3.6] },
  gate: { s: "armor", at: "s2.2", foe: "看门的蚀影", name: "守门人", tr: "借力", d: "用护盾弹开攻击时，修复 {v}% 装甲。两秒一次", v: [4, 5.5, 7], aff: ["def", "tide"], col: "#ffe08a", rgb: [3.2, 2.4, 0.8] },
  flock: { s: "pod", at: "s3.2", foe: "黑船的王牌", name: "四十架", tr: "归巢", d: "每击破 {v} 台，自己飞出四枚导弹去追最近的敌人", v: [10, 8, 7], aff: ["mT", "as"], col: "#9fe0ff", rgb: [0.9, 2.4, 3.4] },
  shift: { s: "drive", at: "s4.2", foe: "重铸场的蚀影", name: "心跳", tr: "换形", d: "每次变形以后，六秒内伤害 +{v}%。变成飞机、变回人形都算", v: [15, 20, 25], aff: ["def", "dmg"], col: "#ffc2d6", rgb: [3.3, 1.5, 2.1] },
  forge: { s: "gun", at: "s5.1", foe: "炉芯", name: "炉心", tr: "聚火", d: "不停开火，每三秒多打出一发炉火炮弹，炸开一片：相当于三秒火力的 {v}%", v: [24, 32, 40], aff: ["dmg", "as"], col: "#ffd27a", rgb: [4.2, 2.5, 0.7] },
};
for (const k in SIG) SIG[k].id = k;
/** 哪一关守着哪一件；首领专属按部位分 */
export const SIGAT = Object.fromEntries(Object.values(SIG).map((q) => [q.at, q.id])), sigsOf = (s) => Object.values(SIG).filter((q) => q.s === s);
export const WAKE = 3, LVN = ["", "Ⅰ", "Ⅱ", "Ⅲ"];
/** 特性说明，填上这一级的数值 */
export const sigText = (id, w = 1, t = (s) => s) => t(SIG[id].d).replace("{v}", SIG[id].v[Math.max(1, Math.min(WAKE, w)) - 1]);

/** 血条旁的小标记：哪个特性正在起作用、还剩多少。只在变了的时候动页面 */
export function chips(el, L, t = (s) => s) {
  if (!el) return; const k = L.map((q) => q[0]).join(); if (el._k !== k) { el._k = k; el.innerHTML = L.map(([id]) => { const q = SIG[id] || KCHIP[id]; return `<i style="--c:${q.col}">${t(q.tr)}</i>`; }).join(""); el._v = []; }
  L.forEach(([, v], i) => { const q = Math.round(v * 20) / 20; if (el._v[i] !== q) { el._v[i] = q; el.children[i].style.setProperty("--k", q); } });
}

/** 特性的计时和倍率。h：{ hp() 装甲比例, heal(比例), burn(敌人, 伤害), flock(枚数), cue(id) 提示光, kit(哪一招, 敌人) 套装 4 / 6 件的出手 } */
export function createTraits(h) {
  let L = {}; const Z = () => ({ mirror: 0, shift: 0, anchor: 0, gate: 0, zero: 0, cut: 0, bite: 0, n: 0, fire: 0, idle: 9, heat: 0, dT: 9, dF: null, burn: [], wave: 0, edge: 0, rift: 0, tick: 0, store: 0, n14: 0, gap: 9, snap: 0 }); let st = Z(); const v = (x) => SIG[x].v[L[x] - 1];
  const T = {
    /** m：{ 专属编号: 觉醒等级 }，换装备时重新给 */
    set(m) { L = m || {}; for (const k of ["mirror", "shift", "zero"]) if (!L[k]) st[k] = 0; if (!L.drill) st.heat = 0; if (!L.forge) st.fire = 0; if (!(L.k_tide >= 6)) st.edge = st.rift = 0; if (!L.k_tide) st.wave = 0; if (!L.k_forge) st.store = 0; if (!(L.k_mist >= 6)) st.n14 = 0; }, reset() { st = Z(); }, on: (x) => L[x] || 0,
    /** 所有伤害的倍率 */
    out: () => 1 + (st.mirror > 0 ? v("mirror") / 100 : 0) + (st.shift > 0 ? v("shift") / 100 : 0) + (st.wave > 0 ? 0.18 : 0),
    dodge() { if (L.k_tide >= 4) { st.wave = 4; if (L.k_tide >= 6) st.edge = 6; } if (!L.mirror) return; if (!(st.mirror > 0.5)) h.cue("mirror"); st.mirror = 4; }, form() { if (!L.shift) return; st.shift = 6; h.cue("shift"); },
    parry() { if (L.k_forge >= 6) T.store(0.3); if (L.zero) { st.zero = 6; h.cue("zero"); } if (L.gate && st.gate <= 0) { st.gate = 2; h.heal(v("gate") / 100); h.cue("gate"); } },
    /** 挨打：重击减免 */
    hit(d, max) { if (L.k_forge >= 4 && max > 0) T.store((d / max) * 3.2); if (!L.anchor || st.anchor > 0 || d < max * 0.12) return d; st.anchor = 8; h.cue("anchor"); return d * (1 - v("anchor") / 100); },
    /** 反击炉：攒满放出冲击波 */
    store(k) { if (!(L.k_forge >= 4) || !(k > 0)) return; st.store += k; if (st.store < 1) return; st.store = 0; h.kit("shock", null, L.k_forge >= 6); },
    /** 打中弱点 */
    weak: () => (L.k_mist >= 4 ? 1.2 : 1),
    /** 子弹打中 f：咬住同一台越打越疼；旁边的被扫到不算换目标 */
    gun(f) { if (L.k_mist >= 6 && f && st.snap <= 0) { st.snap = 0.1; st.gap = 0; if (++st.n14 >= 14) { st.n14 = 0; h.kit("snipe", f); } } if (!L.drill) return 1; if (st.dF !== f) { if (st.dF && st.dT < 0.8 && !st.dF.dead) return 1; st.dF = f; st.heat = 0; st.dT = 0; return 1; } st.heat = Math.min(1, st.heat + Math.min(st.dT, 0.5) / 4); st.dT = 0; return 1 + (st.heat * v("drill")) / 100; },
    /** 开了一枪，间隔 cd 秒：攒够三秒返回 1，这一枪带上炉火炮弹 */
    shot(cd) { if (!L.forge) return 0; if (st.idle > 1.2 + cd) st.fire = 0; st.idle = 0; st.fire += cd; if (st.fire < 3) return 0; st.fire = 0; return (3 * v("forge")) / 100; },
    /** 刀砍中：返回倍率（同一刀扫到的都算） */
    blade() { if (st.edge > 0) { st.edge = 0; h.kit("edge"); } if (L.fang && st.bite <= 0) { st.bite = 0.3; h.heal(v("fang") / 100); } if (st.zero > 0) { st.zero = 0; st.cut = 0.25; h.cue("zero"); } return st.cut > 0 ? 1 + v("zero") / 100 : 1; },
    mis(f, d) { if (!L.ember || !f || f.dead) return; let q = st.burn.find((x) => x.f === f); if (!q) st.burn.push((q = { f, n: 0, t: 0, w: 0.5 })); q.n += (d * v("ember")) / 100; q.t = 4; },
    kill() { if (L.flock && ++st.n >= v("flock")) { st.n = 0; h.flock(4); } }, ult: () => (L.sun ? 1 + v("sun") / 100 : 1), refill: () => { if (L.k_tide >= 6) { st.rift = 6; st.tick = 0.3; } return !!L.sun; },
    step(dt) {
      for (const k of ["mirror", "shift", "anchor", "gate", "zero", "cut", "bite", "wave", "edge", "rift", "snap"]) if (st[k] > 0) st[k] -= dt; st.dT += dt; st.idle += dt; if ((st.gap += dt) > 1.6) st.n14 = 0; if (st.rift > 0 && (st.tick -= dt) <= 0) { st.tick = 0.6; h.kit("rift"); } if (st.heat && st.dT > 3.2) { st.heat = 0; st.dF = null; }
      if (L.regrow) { const k = h.hp(); if (k > 0 && k < 0.4) h.heal(Math.min(0.4 - k, (v("regrow") / 100) * dt)); }
      for (let i = st.burn.length - 1; i >= 0; i--) { const q = st.burn[i]; if (q.f.dead || q.f.on === false || q.t <= 0 || q.n < 0.5) { st.burn.splice(i, 1); continue; } q.t -= dt; if ((q.w -= dt) > 0) continue; q.w += 0.5; const d = q.n / Math.max(1, Math.round(q.t / 0.5) + 1); q.n -= d; h.burn(q.f, d); }
    },
    /** 正在起作用的：[编号, 还剩几成]，给血条下面的小标记用 */
    live() { const A = []; if (st.mirror > 0) A.push(["mirror", st.mirror / 4]); if (st.shift > 0) A.push(["shift", st.shift / 6]); if (st.zero > 0) A.push(["zero", st.zero / 6]); if (st.heat > 0.05) A.push(["drill", st.heat]); if (L.forge && st.fire > 0.3 && st.idle < 1.2) A.push(["forge", st.fire / 3]); if (L.anchor && st.anchor <= 0) A.push(["anchor", 1]); if (L.regrow && h.hp() > 0 && h.hp() < 0.395) A.push(["regrow", 1]); if (L.flock && st.n) A.push(["flock", st.n / v("flock")]); if (st.wave > 0) A.push(["k_wave", st.wave / 4]); if (st.edge > 0) A.push(["k_edge", st.edge / 6]); if (st.rift > 0) A.push(["k_rift", st.rift / 6]); if (st.store > 0.04) A.push(["k_store", st.store]); if (st.n14 > 1) A.push(["k_lock", st.n14 / 14]); return A; }, get st() { return st; },
  };
  return T;
}
