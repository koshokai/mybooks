/* 战前准备：这一关会遇到什么、各自怕哪一台、三台机体各带哪一种战法 */
import { EL, SHELL, weakOf } from "./tactics.js";
import { LAND } from "./dex.js";
/** 每台机体二选一，出击前随时能换；跟专属技能一起解锁 */
export const PLANS = {
  lan: [{ n: "散潮", d: "导弹分给每个敌人，清场快" }, { n: "聚潮", d: "八枚全咬住一台，护壳掉得更快" }],
  sui: [{ n: "焦土", d: "榴弹落地留下一片火，烧三秒" }, { n: "重弹", d: "只打三发，砸在同一点，护壳掉得更快" }],
  ting: [{ n: "落雷", d: "瞬步落地，雷再跳到旁边两台" }, { n: "快换", d: "换人等得更短，连携窗口更长" }],
};
const KEY = "wx.mech.plan"; export const loadPlan = () => { let p = {}; try { p = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {} return { lan: p.lan ? 1 : 0, sui: p.sui ? 1 : 0, ting: p.ting ? 1 : 0 }; };
export const savePlan = (p) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} };
const ORD = ["maw", "eel", "boss", "rival", "limu", "shield", "chui", "crab", "gunner", "blade"];
/** 情报：带护壳的敌人，最难的排前面，最多五条 */
export function intel(c) {
  if (!c) return []; const seen = new Set(), L = []; for (const k of c.foes) { const [type, kit0] = k.split("."), own = /2$|^one$/.test(kit0 || ""), kit = kit0 === "one" ? "lan" : kit0 && kit0.replace("2", ""); if (!SHELL[type] || !LAND[type] || seen.has(k)) continue; seen.add(k); const a = weakOf(type, kit || (type === "rival" ? "lan" : null), 0); L.push({ type, name: own ? (kit0 === "one" ? "第一次的沈知潮" : "黑色的" + { lan: "澜", sui: "燧", ting: "霆" }[kit]) : LAND[type].name + (type === "rival" ? " · " + { lan: "澜", sui: "燧", ting: "霆" }[kit || "lan"] : ""), a, u: EL[a].u, tip: LAND[type].tip, turn: type === "boss" || type === "eel" || type === "maw" }); }
  return L.sort((a, b) => ORD.indexOf(a.type) - ORD.indexOf(b.type)).slice(0, 5);
}
