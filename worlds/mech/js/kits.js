/*
 * 流派套装：稀有以上的装备都带一个流派，凑 2 / 4 / 6 件各有一种加成。哪颗星球多掉哪一套是固定的。
 * 2 件只加数值（gear.js 的 sum 里算）；4 件、6 件改变打法，计时和触发在 boss.js 的 createTraits 里，地面和太空共用。
 * 首领专属不分流派：算进件数最多的那一套。
 */
export const KITS = {
  tide: { id: "tide", n: "深海突击", s: "靠极限闪避打人", ch: [1, 5], col: "#62d8ff", rgb: [0.5, 2.2, 3.4], a: { blade: 10, as: 4 }, d: ["光剑伤害 +10%，释放速度 +4%", "趁浪：极限闪避以后，四秒内伤害 +18%", "潮汐断界：极限闪避以后，下一刀放出一道高能斩；潮涌放完，裂痕留在原地继续切六秒"] },
  forge: { id: "forge", n: "熔炉重装", s: "挨的打，都还回去", ch: [2, 3], col: "#ff8d4f", rgb: [4, 1.5, 0.4], a: { hp: 10, def: 4 }, d: ["装甲 +10%，受伤减免 +4%", "反击炉：挨的打攒成能量，攒满就放出一圈冲击波", "熔毁：冲击波连敌人的护壳一起震掉四分之一；弹开攻击，能量直接加三成"] },
  mist: { id: "mist", n: "晶雾狙击", s: "专打弱点，一直打中", ch: [4, 6], col: "#c9a2ff", rgb: [2.2, 1.4, 3.6], a: { crit: 8 }, d: ["暴击率 +8%", "看穿：打中弱点，伤害 +20%", "落点：枪连续命中十四次，从天上落下一发精准打击"] },
};
export const KIDS = Object.keys(KITS), STEP = [2, 4, 6];
/** 这一章多掉哪一套；归墟、航路、回声、无尽三套都掉 */
export const kitOf = (ch) => KIDS.find((k) => KITS[k].ch.includes(ch)) || "";
/** 血条旁的小标记 */
export const KCHIP = { k_wave: { tr: "趁浪", col: KITS.tide.col }, k_edge: { tr: "断界", col: KITS.tide.col }, k_rift: { tr: "裂痕", col: KITS.tide.col }, k_store: { tr: "反击炉", col: KITS.forge.col }, k_lock: { tr: "落点", col: KITS.mist.col } };
