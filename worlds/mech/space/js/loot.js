// 缴获武器：精英机残骸里吐出来的归灯号军械。三档品质；神级带一条改变打法的专属特性。纯数据，Node 里也能跑
export const Q = [null, { n: "精良", c: "#7cc8ff", k: 2, lo: 8, hi: 14 }, { n: "稀有", c: "#cf9bff", k: 3, lo: 12, hi: 20 }, { n: "神级", c: "#ffc24a", k: 3, lo: 22, hi: 32 }];
const PRE = { rate: "疾射", dmg: "重装", acc: "精密" }, STAT = { rate: "射速", dmg: "伤害", acc: "准度" };
export const UNIQ = {
  chain: { gun: "pulse", name: "千夜", d: "命中后电弧跳到附近另一台，造成六成伤害" },
  ramp: { gun: "pulse", name: "不灭", d: "按住不放越打越快，最高再快七成，停手才慢下来" },
  burst: { gun: "rail", name: "归潮", d: "充到八成以上命中时炸开，波及周围一片" },
  home: { gun: "scatter", name: "万灯", d: "弹丸会自己拐向最近的敌人，射程加三成" },
};
/** 掷一件。luck：王牌和高难度更高；st = { n 掉过几件, pity 多久没出神级 }，会被改写 */
export function roll(R, gun, luck, st) {
  const r = R(), g = 0.07 * luck, p = 0.3 * luck; let q = r < g ? 3 : r < g + p ? 2 : 1; if (!st.n) q = Math.max(q, 2); if (st.pity >= 11) q = 3; st.n = (st.n || 0) + 1; st.pity = q === 3 ? 0 : (st.pity || 0) + 1;
  if (R() > 0.7) gun = ["pulse", "rail", "scatter"][(R() * 3) | 0]; const T = Q[q], ks = ["rate", "dmg", "acc"]; while (ks.length > T.k) ks.splice((R() * ks.length) | 0, 1); const s = {}; for (const k of ks) s[k] = Math.round(T.lo + (T.hi - T.lo) * R());
  const it = { id: Math.floor(R() * 1e9).toString(36) + st.n, gun, q, s }; if (q === 3) { const L = Object.keys(UNIQ).filter((u) => UNIQ[u].gun === gun); it.u = L[(R() * L.length) | 0]; } return it;
}
export const score = (it) => (it ? (it.s.rate || 0) + (it.s.dmg || 0) + (it.s.acc || 0) * 0.4 + (it.u ? 30 : 0) : 0);
export const nameOf = (it, GUNS) => (it.u ? UNIQ[it.u].name : PRE[Object.keys(it.s).sort((a, b) => it.s[b] - it.s[a])[0]]) + " · " + GUNS[it.gun].name;
export const statOf = (it) => Object.entries(it.s).map(([k, v]) => `${STAT[k]} +${v}%`).join("　");
export const scrap = (it) => [0, 1, 3, 6][it.q];
/** 把一件缴获武器叠到制式武器上 */
export function gunOf(GUNS, id, it) {
  const g = { ...GUNS[it ? it.gun : id], id: it ? it.gun : id, q: it ? it.q : 0, u: (it && it.u) || null }; if (!it) return g; const r = 1 + (it.s.rate || 0) / 100, a = (it.s.acc || 0) / 100;
  g.cd /= r; if (g.charge) g.charge /= r; g.heat /= r; g.dmg *= 1 + (it.s.dmg || 0) / 100; g.spread *= 1 - a * 1.5; g.sp *= 1 + a * 0.6; if (it.u === "home") g.range *= 1.3; return g;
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
