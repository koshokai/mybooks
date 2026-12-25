// 缴获武器：精英机残骸里吐出来的归灯号军械。三档品质；神级带一条改变打法的专属特性。纯数据，Node 里也能跑
export const Q = [null, { n: "精良", c: "#7cc8ff", k: 2, lo: 8, hi: 14 }, { n: "稀有", c: "#cf9bff", k: 3, lo: 12, hi: 20 }, { n: "神级", c: "#ffc24a", k: 3, lo: 22, hi: 32 }];
// 四类能缴获的装备：武器、装甲、推进器、反应炉。每类三条属性；k = 掷出来的点数换成实际百分比的系数
export const KIND = { gun: ["武器", ["rate", "dmg", "acc"]], armor: ["装甲", ["hp", "res", "blk"]], thr: ["推进器", ["spd", "dh", "dc"]], core: ["反应炉", ["cool", "hot", "ult"]] };
export const STAT = { rate: ["射速", 1, "疾射"], dmg: ["伤害", 1, "重装"], acc: ["准度", 1, "精密"], hp: ["装甲值", 0.8, "厚壳"], res: ["减伤", 0.4, "偏转"], blk: ["护盾强度", 1, "坚盾"], spd: ["推进速度", 0.4, "疾行"], dh: ["闪避省热", 0.8, "冷焰"], dc: ["闪避间隔缩短", 0.8, "轻身"], cool: ["冷却速度", 0.8, "霜流"], hot: ["散热窗口", 1.5, "宽域"], ult: ["必杀充能", 1, "聚能"] };
export const UNIQ = {
  chain: { gun: "pulse", name: "千夜", d: "命中后电弧跳到附近另一台，造成六成伤害" },
  ramp: { gun: "pulse", name: "不灭", d: "按住不放越打越快，最高再快七成，停手才慢下来" },
  burst: { gun: "rail", name: "归潮", d: "充到八成以上命中时炸开，波及周围一片" },
  home: { gun: "scatter", name: "万灯", d: "弹丸会自己拐向最近的敌人，射程加三成" },
  last: { kind: "armor", name: "守灯", d: "装甲低于三成时，受到的伤害少四成" },
  mend: { kind: "armor", name: "归壳", d: "弹反成功时，修回百分之六的装甲" },
  mete: { kind: "thr", name: "流火", d: "闪避之后两秒内，枪的伤害加两成半" },
  blink: { kind: "thr", name: "无痕", d: "闪避躲开攻击的那一下，热量降十二" },
  hold: { kind: "core", name: "恒星", d: "完美散热带来的加成，多持续两秒半" },
  ember: { kind: "core", name: "余烬", d: "过热之后，停火的时间减半" },
};
export const kindOf = (it) => it.kind || "gun", MKN = ["", "一型", "二型", "三型", "四型", "五型"];
/** 实际数值：点数 × 型号（每高一型多 5%）× 强化（装甲、推进器、反应炉每级多 5%；枪的强化另算） */
export const eff = (it, k, lv = it.lv || 0, mk = it.mk || 1) => (it.s[k] || 0) * STAT[k][1] * (1 + 0.05 * (mk - 1)) * (kindOf(it) === "gun" ? 1 : 1 + 0.05 * lv);
export function make(R, kind, q, mk, gun) {
  const T = Q[q], ks = [...KIND[kind][1]]; while (ks.length > T.k) ks.splice((R() * ks.length) | 0, 1); const s = {}; for (const k of ks) s[k] = Math.round(T.lo + (T.hi - T.lo) * R());
  const it = { id: Math.floor(R() * 1e9).toString(36) + Math.floor(R() * 1e4).toString(36), kind, q, s, mk }; if (kind === "gun") it.gun = gun; if (q === 3) { const L = Object.keys(UNIQ).filter((u) => (kind === "gun" ? UNIQ[u].gun === gun : UNIQ[u].kind === kind)); it.u = L[(R() * L.length) | 0]; } return it;
}
/** 掷一件。luck：王牌和高难度更高；from：从谁身上掉的（盾卫多掉装甲，狙击机多掉枪，干扰机多掉反应炉）；st = { n 掉过几件, pity 多久没出神级, mk 型号 }，会被改写 */
const FROM = { bi: "armor", yuan: "gun", jing: "core" }, any = (R, L) => L[(R() * L.length) | 0], GL = ["pulse", "rail", "scatter"];
export function roll(R, gun, luck, st, from) {
  const r = R(), g = 0.07 * luck, p = 0.3 * luck; let q = r < g ? 3 : r < g + p ? 2 : 1; if (!st.n) q = Math.max(q, 2); if (st.pity >= 11) q = 3; st.n = (st.n || 0) + 1; st.pity = q === 3 ? 0 : (st.pity || 0) + 1;
  const kind = R() < 0.5 && FROM[from] ? FROM[from] : any(R, ["gun", "armor", "thr", "core"]); return make(R, kind, q, st.mk || 1, R() > 0.7 ? any(R, GL) : gun);
}
/** 赏金目标：种类由玩家挑，最低稀有 */
export function bounty(R, kind, gun, luck, st) { const q = st.pity >= 11 || R() < 0.12 * luck ? 3 : 2; st.n = (st.n || 0) + 1; st.pity = q === 3 ? 0 : (st.pity || 0) + 1; return make(R, kind, q, st.mk || 1, gun); }
export const forge3 = (R, L) => { const k = kindOf(L[0]), same = L.every((q) => kindOf(q) === k); return make(R, same ? k : any(R, Object.keys(KIND)), L[0].q + 1, Math.max(...L.map((q) => q.mk || 1)), any(R, GL)); };
export const order = (R, kind, q, mk) => make(R, kind, q, mk, any(R, GL));
/** 战力：一眼看出哪件强 */
export const score = (it) => (it ? Math.round(Object.keys(it.s).reduce((a, k) => a + eff(it, k) / STAT[k][1] * (k === "acc" ? 0.4 : 1), 0) * 4 + (it.u ? 120 : 0) + (kindOf(it) === "gun" ? (it.lv || 0) * 14 : 0)) : 0);
export const nameOf = (it, GUNS) => (it.u ? UNIQ[it.u].name : STAT[Object.keys(it.s).sort((a, b) => it.s[b] - it.s[a])[0]][2]) + " · " + (it.gun ? GUNS[it.gun].name : KIND[it.kind][0]) + (it.lv ? ` +${it.lv}` : "");
export const statOf = (it) => Object.keys(it.s).map((k) => `${STAT[k][0]} +${Math.round(eff(it, k))}%`).join("　");
/** 强化上限跟品质走；拆解退回一半花掉的零件，稀有以上还给潮晶 */
export const GLV = 5, MLV = 3, CAP = [5, 3, 4, 6], gunCost = (lv) => 3 + 2 * lv;
export const scrap = (it) => { let n = 0; for (let i = 0; i < (it.lv || 0); i++) n += gunCost(i); return { p: [0, 1, 3, 6][it.q] + (n >> 1), w: [0, 0, 1, 4][it.q] }; };
/** 机体模块强化：最高 3 级 */
export function modOf(MODS, id, l = 0) { const m = { ...MODS[id] }; if (id === "mirror") { m.parry += 0.12 * l; m.refl += 0.2 * l; } else if (id === "fin") { m.cool += 0.08 * l; m.hp += 0.03 * l; } else { m.dashHeat -= 0.08 * l; m.block += 0.06 * l; } return m; }
/** 身上三件装备合起来的加成（倍率）和特性 */
export function gearOf(L = []) { const v = (k) => L.reduce((a, it) => a + (it ? eff(it, k) : 0), 0) / 100, g = { hp: 1 + v("hp"), res: 1 - v("res"), blk: 1 + v("blk"), spd: 1 + v("spd"), dh: 1 - v("dh"), dc: 1 - v("dc"), cool: 1 + v("cool"), hot: 1 + v("hot"), ult: 1 + v("ult") }; for (const it of L) if (it && it.u) g[it.u] = 1; return g; }
/** 把一件缴获武器叠到制式武器上 */
export function gunOf(GUNS, id, it, lv = 0) {
  const g = { ...GUNS[it ? it.gun : id], id: it ? it.gun : id, q: it ? it.q : 0, u: (it && it.u) || null }, l = it ? it.lv || 0 : lv; g.dmg *= 1 + 0.03 * l; g.heat *= 1 - 0.03 * l; if (!it) return g; const r = 1 + eff(it, "rate") / 100, a = eff(it, "acc") / 100;
  g.cd /= r; if (g.charge) g.charge /= r; g.heat /= r; g.dmg *= 1 + eff(it, "dmg") / 100; g.spread *= Math.max(0, 1 - a * 1.5); g.sp *= 1 + a * 0.6; if (it.u === "home") g.range *= 1.3; return g;
}
/** 导弹三条升级线：n 挂架、d 战斗部、g 导引头。导引头再高也会被诱饵骗走一部分 */
export function podOf(PODS, id, m = {}) {
  const k = { ...PODS[id] }, n = m.n || 0, d = m.d || 0, g = m.g || 0; k.max += id === "swarm" ? n : n >> 1; k.cd *= 1 - 0.05 * n; k.dmg *= 1 + 0.12 * d; k.splash = d >= 3 ? (d >= 5 ? 34 : 24) : 0; k.turn *= 1 + 0.1 * g; k.step *= 1 - 0.1 * g; k.fool = 0.85 - 0.11 * g; k.gd = 1 + 0.1 * g; k.dd = 1 + 0.12 * d; return k;
}
export const MIS = {
  n: { name: "挂架扩容", mx: 4, d: (l, pod) => `${pod === "swarm" ? "每级多锁一个目标" : "每两级多锁一发"}，装填快 5%` },
  d: { name: "战斗部", mx: 5, d: (l) => (l < 2 ? "伤害 +12%；3 级起爆炸会波及旁边的敌人" : l === 2 ? "伤害 +12%，爆炸开始波及旁边的敌人" : l === 4 ? "伤害 +12%，波及范围更大" : "伤害 +12%") },
  g: { name: "导引头", mx: 4, d: () => "转弯更急、锁得更快，被诱饵骗走的更少" },
};
