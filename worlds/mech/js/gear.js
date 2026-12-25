/*
 * 金币、改装、装备（全部靠打怪获得，没有任何付费内容）
 * 金币：击破敌人掉落；改装 = 永久升级；装备 = 六个部位的随机掉落，品质 普通 → 稀有 → 传奇 → 史诗
 * 背包有容量：满了会自动分解，分解得零件和碎片，零件能换碎片，碎片能按部位锻造传奇 / 史诗；掉落有保底
 * derive(u)：把改装和装备的加成乘进机体数值，战斗代码只认这一份
 */
import { look, shape } from "./arms.js";
const KEY = "wx.mech.gear", R = Math.random, rr = (a, b) => a + (b - a) * R();
const fresh = () => ({ gold: 0, up: {}, eq: {}, bag: [], id: 1, found: 0, parts: 0, sl: 0, se: 0, cap: 24, pl: 0, pe: 0, auto: 0 });
let S = fresh(); try { S = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

export const RAR = [{ id: "n", name: "普通", col: "#c9d3d8", rgb: [1.6, 1.8, 1.9] }, { id: "r", name: "稀有", col: "#4fb4ff", rgb: [0.6, 1.8, 4.2] }, { id: "l", name: "传奇", col: "#ffab2e", rgb: [4.4, 2.1, 0.4] }, { id: "e", name: "史诗", col: "#e05cff", rgb: [3.6, 0.8, 4.6] }];
/** 词条：k 单位（百分比），fmt 显示 */
export const AFF = {
  dmg: ["全部伤害", 4], gun: ["枪械伤害", 6], blade: ["光剑伤害", 8], as: ["释放速度", 4], spd: ["移动速度", 3], hp: ["装甲", 6], def: ["受伤减免", 2.4], reg: ["每秒自动修复", 0.14], crit: ["暴击率", 2.6], mD: ["导弹威力", 9], mT: ["导弹追踪", 9], mR: ["导弹射程", 7], gold: ["金币获得", 8], tide: ["潮涌积攒", 6],
};
export const SLOTS = [
  { id: "blade", name: "光剑", main: ["blade", "as"], names: ["练习潮刃", "青汐", "断浪", "归墟"], uniq: ["回响", "每一刀都会甩出一道剑气"] },
  { id: "gun", name: "枪芯", main: ["gun"], names: ["标准枪芯", "汐鸣", "贯月", "白夜"], uniq: ["贯穿", "子弹打穿目标，继续飞向后面的敌人"] },
  { id: "armor", name: "装甲", main: ["hp"], names: ["船板甲", "礁甲", "玄潮重铠", "不沉"], uniq: ["不沉", "装甲归零时保住一口气，修复三成（每次出击一次）"] },
  { id: "drive", name: "推进器", main: ["spd"], names: ["旧船引擎", "疾潮", "追风", "天边"], uniq: ["残焰", "瞬闪的起点会爆炸"] },
  { id: "pod", name: "导弹架", main: ["mD"], names: ["四联发射架", "鱼群", "群鲨", "满天星"], uniq: ["分裂", "导弹命中后再分出两枚小弹"] },
  { id: "core", name: "潮心核", main: ["dmg"], names: ["修补核心", "暖潮", "赤潮", "潮神之心"], uniq: ["共鸣", "每连破 25 台，立刻装满导弹并修复一成装甲"] },
];
export const slot = (id) => SLOTS.find((s) => s.id === id);

/** 改装项目：每级效果、起步价 */
export const UPG = [
  { id: "mN", g: "导弹", name: "挂架扩容", desc: "同时锁定数 +1", max: 8, cost: 160 }, { id: "mT", g: "导弹", name: "追踪算法", desc: "导弹转弯更狠 +14%", max: 8, cost: 120 }, { id: "mR", g: "导弹", name: "长程燃料", desc: "锁定与飞行距离 +12%", max: 8, cost: 120 }, { id: "mD", g: "导弹", name: "高爆战斗部", desc: "导弹威力 +14%", max: 8, cost: 140 }, { id: "mC", g: "导弹", name: "快速装填", desc: "导弹补充 +15%", max: 8, cost: 130 },
  { id: "hp", g: "机体", name: "复合装甲", desc: "装甲 +8%", max: 10, cost: 120 }, { id: "def", g: "机体", name: "抗爆涂层", desc: "受到的伤害 −3%", max: 8, cost: 150 }, { id: "reg", g: "机体", name: "耐久回路", desc: "脱战后每秒修复 +0.4%", max: 8, cost: 130 }, { id: "spd", g: "机体", name: "矢量推进", desc: "移动速度 +3%", max: 8, cost: 130 },
  { id: "gun", g: "武器", name: "枪管强化", desc: "枪械伤害 +8%", max: 10, cost: 120 }, { id: "blade", g: "武器", name: "刃口聚焦", desc: "光剑伤害 +8%", max: 10, cost: 120 }, { id: "as", g: "武器", name: "神经同步", desc: "释放速度 +3%", max: 8, cost: 170 }, { id: "jet", g: "武器", name: "飞翼机炮", desc: "飞行形态火力与速度 +6%", max: 8, cost: 150 },
];
export const upCost = (u) => Math.round((u.cost * 1.42 ** (S.up[u.id] || 0)) / 5) * 5, upLv = (id) => S.up[id] || 0;
export const gold = () => S.gold, addGold = (n) => { S.gold += Math.max(0, Math.round(n)); save(); }, bag = () => S.bag, equipped = (sl) => S.eq[sl] || null;
export function buy(id) { const u = UPG.find((x) => x.id === id), c = upCost(u); if (upLv(id) >= u.max || S.gold < c) return false; S.gold -= c; S.up[id] = upLv(id) + 1; save(); return true; }

/** 掷一件装备。lv = 装备等级（章节、难度越高越大），luck 抬高品质，min 保底品质 */
export function roll(lv, luck = 1, min = 0) {
  const q = R() / luck; let r = q < RATE[3] ? 3 : q < RATE[3] + RATE[2] ? 2 : q < RATE[3] + RATE[2] + RATE[1] ? 1 : 0; r = Math.max(r, min); S.pl++; S.pe++; if (S.pe >= PITY[1]) r = 3; else if (S.pl >= PITY[0]) r = Math.max(r, 2); if (r >= 2) S.pl = 0; if (r === 3) S.pe = 0; return make(lv, r, SLOTS[Math.floor(R() * SLOTS.length)]);
}
export const RATE = [0.62, 0.28, 0.078, 0.022], PITY = [30, 90];
function make(lv, r, s) {
  const aff = [], used = new Set(s.main), val = (k, m = 1) => +(AFF[k][1] * m * rr(0.8, 1.15) * (1 + 0.5 * r) * (1 + 0.07 * lv)).toFixed(k === "reg" ? 2 : 1);
  s.main.forEach((k, i) => aff.push([k, val(k, i ? 1.2 : 1.9)])); const pool = Object.keys(AFF).filter((k) => !used.has(k)); for (let i = 0; i < r; i++) aff.push(((k) => [k, val(k)])(pool.splice(Math.floor(R() * pool.length), 1)[0]));
  return { id: S.id++, s: s.id, r, lv, e: 0, a: aff, v: r && (s.id === "blade" || s.id === "gun") ? Math.floor(R() * 2) : 0 };
}
/** 战力：给「更强」箭头和一键装备用 */
export const W = { dmg: 3, gun: 1.5, blade: 1.5, as: 2, spd: 1.8, hp: 1.4, def: 2.4, reg: 30, crit: 1.6, mD: 0.9, mT: 0.5, mR: 0.6, gold: 0.3, tide: 0.6 };
export const power = (it) => (it ? Math.round(it.a.reduce((n, [k, v]) => n + v * W[k], 0) * (1 + it.e * 0.08) + (it.r === 3 ? 14 : 0)) : 0);
export const totalPower = () => SLOTS.reduce((n, s) => n + power(S.eq[s.id]), 0) + Object.values(S.up).reduce((n, v) => n + v * 9, 0);
/** 收进背包：满了先分解最弱的低阶件腾位置，腾不出来就分解新捡到的 */
export function take(it) {
  S.found++; const cur = S.eq[it.s], better = power(it) > power(cur); if (!cur) { S.eq[it.s] = it; save(); return { better: true, on: true }; }
  if (S.auto > it.r && !better) { const g = gain(it); save(); return { better, broke: g }; }
  let full = null; if (S.bag.length >= S.cap) { const w = S.bag.filter((x) => !x.k && x.r <= Math.min(1, it.r)).sort((a, b) => a.r - b.r || power(a) - power(b))[0]; if (w && (w.r < it.r || power(w) < power(it))) { S.bag.splice(S.bag.indexOf(w), 1); full = gain(w); } else { full = gain(it); save(); return { better, broke: full, full: true }; } }
  S.bag.push(it); save(); return { better, full: !!full };
}
/** 分解：普通 / 稀有出零件（稀有带传奇碎片），传奇出传奇碎片，史诗出史诗碎片；强化花掉的零件退一半 */
export const yields = (it) => ({ parts: [6, 16, 40, 90][it.r] + it.e * (it.e + 1) * (it.r + 1), sl: [0, 1, 12, 0][it.r], se: [0, 0, 1, 14][it.r] });
const gain = (it) => { const y = yields(it); S.parts += y.parts; S.sl += y.sl; S.se += y.se; return y; };
export function breakDown(id) { const i = S.bag.findIndex((x) => x.id === id); if (i < 0 || S.bag[i].k) return null; const y = gain(S.bag.splice(i, 1)[0]); save(); return y; }
/** 批量分解：品质不高于 r、没上锁、不比身上的强 */
export function breakAll(r = 1) { let n = 0; const t = { parts: 0, sl: 0, se: 0 }; S.bag = S.bag.filter((x) => { if (x.k || x.r > r || power(x) > power(S.eq[x.s])) return true; const y = gain(x); n++; for (const k in t) t[k] += y[k]; return false; }); save(); return { n, ...t }; }
export const mats = () => ({ parts: S.parts, sl: S.sl, se: S.se }), cap = () => S.cap, CAPMAX = 60, capCost = () => 200 + ((S.cap - 24) / 6) * 250, auto = () => S.auto;
export function expand() { const c = capCost(); if (S.cap >= CAPMAX || S.gold < c) return false; S.gold -= c; S.cap += 6; save(); return true; }
export function setAuto(n) { S.auto = n; save(); }
/** 兑换：零件 → 传奇碎片 → 史诗碎片；锻造：碎片 → 指定部位的传奇 / 史诗 */
export const SWAP = { sl: ["parts", 40], se: ["sl", 8] }, FORGE = { 2: ["sl", 30], 3: ["se", 30] };
export function swap(k) { const [f, n] = SWAP[k]; if (S[f] < n) return false; S[f] -= n; S[k]++; save(); return true; }
export function forge(r, sl, lv) { const [f, n] = FORGE[r]; if (S[f] < n) return null; if (S.bag.length >= S.cap && S.eq[sl]) return "full"; S[f] -= n; const it = make(lv, r, slot(sl)); if (S.eq[sl]) S.bag.push(it); else S.eq[sl] = it; save(); return it; }
/** 重铸：传奇、史诗的副词条重掷一次 */
export const reCost = (it) => (it.r === 3 ? ["se", 2] : ["sl", 4]);
export function reforge(it) { if (it.r < 2) return false; const [f, n] = reCost(it); if (S[f] < n) return false; S[f] -= n; const m = slot(it.s).main.length, x = make(it.lv, it.r, slot(it.s)); it.a = [...it.a.slice(0, m), ...x.a.slice(m)]; save(); return true; }
export const lock = (it) => { it.k = it.k ? 0 : 1; save(); };
export const level = () => S.lv || 1; export function seen(lv) { if (lv > (S.lv || 1)) { S.lv = lv; save(); } }
export function equip(id) { const i = S.bag.findIndex((x) => x.id === id); if (i < 0) return; const it = S.bag.splice(i, 1)[0], old = S.eq[it.s]; S.eq[it.s] = it; if (old) S.bag.push(old); save(); }
export function best() { let n = 0; for (const s of SLOTS) { const L = S.bag.filter((x) => x.s === s.id).sort((a, b) => power(b) - power(a)); if (L[0] && power(L[0]) > power(S.eq[s.id])) { equip(L[0].id); n++; } } return n; }
export const enhCost = (it) => Math.round((45 * (1 + it.r * 0.8) * 1.38 ** it.e) / 5) * 5, ENH = 10;
export const enhParts = (it) => (it.e + 1) * (it.r + 1) * 2;
export function enhance(it) { const c = enhCost(it), n = enhParts(it); if (it.e >= ENH || S.gold < c || S.parts < n) return false; S.gold -= c; S.parts -= n; it.e++; save(); return true; }
export const find = (id) => S.bag.find((x) => x.id === id) || Object.values(S.eq).find((x) => x && x.id === id);
export const itemName = (it) => { const D = look(it); return D ? D.name : slot(it.s).names[it.r]; };

/** 共振：身上传奇以上的件数达到 2 / 4 / 6 时生效；六件全是史诗 = 潮神 */
export const SETS = [{ n: 2, d: "共振 2 件：全部伤害 +8%", a: { dmg: 8 } }, { n: 4, d: "共振 4 件：装甲 +10%，释放速度 +8%", a: { hp: 10, as: 8 } }, { n: 6, d: "共振 6 件：移动速度 +8%，暴击率 +8%", a: { spd: 8, crit: 8 } }, { n: 6, e: 1, d: "潮神（六件史诗）：全部伤害 +25%，机体泛起潮光", a: { dmg: 25 } }];
export const setOn = (s) => SLOTS.filter((q) => S.eq[q.id] && S.eq[q.id].r >= (s.e ? 3 : 2)).length >= s.n;
/** 总加成（百分比之和） */
export function sum() { const t = {}; for (const k in AFF) t[k] = 0; const uq = new Set(); for (const s of SLOTS) { const it = S.eq[s.id]; if (!it) continue; for (const [k, v] of it.a) t[k] += v * (1 + it.e * 0.08); if (it.r === 3) uq.add(s.id); }
  for (const s of SETS) if (setOn(s)) for (const k in s.a) t[k] += s.a[k];
  const u = upLv; t.gun += u("gun") * 8; t.blade += u("blade") * 8; t.as += u("as") * 3; t.spd += u("spd") * 3; t.hp += u("hp") * 8; t.def += u("def") * 3; t.reg += u("reg") * 0.4; t.mD += u("mD") * 14; t.mT += u("mT") * 14; t.mR += u("mR") * 12; return { t, uq }; }
export function derive(u) {
  const { t, uq } = sum(), p = (k, cap = 999) => 1 + Math.min(cap, t[k]) / 100, as = p("as", 90), all = p("dmg"), sp = p("spd", 45);
  const D = S.eq.gun && look(S.eq.gun);
  return { ...u, base: u, hp: Math.round(u.hp * p("hp")), armor: u.armor * (1 - Math.min(0.6, (t.def / 100) * 0.9)), speed: u.speed * sp, dash: u.dash * (1 + (sp - 1) * 0.6), melee: u.melee * p("blade"), rate: u.rate * as, asK: as, tideK: u.tideK * p("tide"), gun: shape({ ...u.gun, dmg: u.gun.dmg * p("gun"), cd: u.gun.cd / as, reload: u.gun.reload / as, pierce: uq.has("gun") }, u.gun, D), arms: { blade: S.eq.blade, gun: S.eq.gun }, gunK: p("gun"), skill: { ...u.skill, cd: u.skill.cd / as },
    all, reg: t.reg, crit: 0.04 + t.crit / 100, goldK: p("gold"), uq, blade: S.eq.blade ? S.eq.blade.r : 0, god: setOn(SETS[3]), jetK: 1 + upLv("jet") * 0.06, ms: { n: 4 + upLv("mN"), turn: 1.7 * p("mT"), range: 2000 * p("mR"), dmg: 70 * p("mD"), cd: 2.4 / (1 + upLv("mC") * 0.15) } };
}
/** 敌人跟着变结实的幅度：只跟上一小部分，装备越好打得越痛快 */
export const foeScale = () => 1 + (Math.max(1, sum().t.dmg / 100 + 1 + (sum().t.gun + sum().t.blade) / 200) - 1) * 0.35;
export const _reset = () => { S = fresh(); save(); }, _state = () => S;
