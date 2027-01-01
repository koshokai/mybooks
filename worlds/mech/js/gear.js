/*
 * 金币、改装、装备（全部靠打怪获得，没有任何付费内容）
 * 金币：击破敌人掉落；改装 = 永久升级；装备 = 六个部位的随机掉落，品质 普通 → 稀有 → 传奇 → 神级
 * 背包有容量：满了会自动分解，分解得零件和碎片，零件能换碎片，碎片能按部位锻造传奇 / 神级；掉落有保底
 * derive(u)：把改装和装备的加成乘进机体数值，战斗代码只认这一份。太空战场读的也是这份存档（换算见 space/js/kit.js）
 */
import { look, shape } from "./arms.js";
import { SIG, SIGAT, WAKE } from "./boss.js";
import { KITS, KIDS, STEP } from "./kits.js";
const KEY = "wx.mech.gear", R = Math.random, rr = (a, b) => a + (b - a) * R();
const fresh = () => ({ gold: 0, up: {}, eq: {}, bag: [], id: 1, found: 0, parts: 0, sl: 0, se: 0, cap: 24, pl: 0, pe: 0, auto: 0, pod: "swarm", mod: "mirror", unl: {}, want: "", line: "", abs: 0, bx: {} });
let S = fresh(); try { S = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch {}
for (const it of [...Object.values(S.eq), ...S.bag]) if (it && it.r && !it.g) it.g = KIDS[it.id % 3]; /* 出套装以前捡到的，也分一个流派 */
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

export const RAR = [{ id: "n", name: "普通", col: "#c9d3d8", rgb: [1.6, 1.8, 1.9] }, { id: "r", name: "稀有", col: "#4fb4ff", rgb: [0.6, 1.8, 4.2] }, { id: "l", name: "传奇", col: "#ffab2e", rgb: [4.4, 2.1, 0.4] }, { id: "e", name: "神级", col: "#e05cff", rgb: [3.6, 0.8, 4.6] }];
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
  { id: "hp", g: "机体", name: "复合装甲", desc: "装甲 +8%", max: 10, cost: 120 }, { id: "def", g: "机体", name: "抗爆涂层", desc: "受到的伤害 −3%", max: 8, cost: 150 }, { id: "reg", g: "机体", name: "耐久回路", desc: "脱战后每秒修复 +0.4%", max: 8, cost: 130 }, { id: "spd", g: "机体", name: "矢量推进", desc: "移动速度 +3%", max: 8, cost: 130 }, { id: "mod", g: "机体", name: "模块校准", desc: "当前护盾模块的效果更强", max: 3, cost: 420 },
  { id: "gun", g: "武器", name: "枪管强化", desc: "枪械伤害 +8%", max: 10, cost: 120 }, { id: "blade", g: "武器", name: "刃口聚焦", desc: "光剑伤害 +8%", max: 10, cost: 120 }, { id: "as", g: "武器", name: "神经同步", desc: "释放速度 +3%", max: 8, cost: 170 }, { id: "jet", g: "武器", name: "飞翼机炮", desc: "飞机形态的火力、速度 +6%；太空里两翼跟着开火", max: 8, cost: 150 },
];
/** 导弹弹种和护盾模块：地面、太空都用这一套。from = 图鉴里哪台敌机教会的，空的是出厂就有 */
export const PODS = [
  { id: "swarm", name: "蜂群", desc: "一次锁住一群，清杂兵用" },
  { id: "pierce", name: "穿甲", desc: "数量少，单发重得多，专打一台大的", from: "bi" },
  { id: "emp", name: "电磁", desc: "伤害低，命中的敌人会停下来", from: "jing" },
];
export const MODS = [
  { id: "mirror", name: "镜面护盾", desc: "弹反的时机更宽，弹回去更疼" },
  { id: "fin", name: "散热鳍", desc: "技能和散热更快，装甲薄一些" },
  { id: "vector", name: "矢量喷口", desc: "闪避更远更省，护盾更硬", from: "ace" },
];
export const FROM = { bi: "蚀盾", jing: "缚潮塔", ace: "蚀影" };
/** 地面上打倒谁，学会什么（太空里是扫描它们的同类） */
export const LEARN = { shield: "pierce", pylon: "emp", rival: "vector" };
export const has = (id) => { const q = [...PODS, ...MODS].find((x) => x.id === id); return !!q && (!q.from || !!S.unl[id]); }, teach = (id) => { if (S.unl[id]) return false; S.unl[id] = 1; save(); return true; };
export const fitted = () => ({ pod: has(S.pod) ? S.pod : "swarm", mod: has(S.mod) ? S.mod : "mirror" }), fit = (k, id) => { if (!has(id)) return false; S[k] = id; save(); return true; };
export const want = () => S.want || "", setWant = (id) => { S.want = id; save(); };
export const upCost = (u) => Math.round((u.cost * 1.42 ** (S.up[u.id] || 0)) / 5) * 5, upLv = (id) => S.up[id] || 0;
export const gold = () => S.gold, addGold = (n) => { S.gold += Math.max(0, Math.round(n)); save(); }, addParts = (n) => { S.parts += Math.max(0, Math.round(n)); save(); }, bag = () => S.bag, equipped = (sl) => S.eq[sl] || null;
export function buy(id) { const u = UPG.find((x) => x.id === id), c = upCost(u); if (upLv(id) >= u.max || S.gold < c) return false; S.gold -= c; S.up[id] = upLv(id) + 1; save(); return true; }

/** 掷一件装备。lv = 装备等级（章节、难度越高越大），luck 抬高品质，min 保底品质 */
export function roll(lv, luck = 1, min = 0) {
  const q = R() / luck; let r = q < RATE[3] ? 3 : q < RATE[3] + RATE[2] ? 2 : q < RATE[3] + RATE[2] + RATE[1] ? 1 : 0; r = Math.max(r, min); S.pl++; S.pe++; if (S.pe >= PITY[1]) r = 3; else if (S.pl >= PITY[0]) r = Math.max(r, 2); if (r >= 2) S.pl = 0; if (r === 3) S.pe = 0; const w = S.want && R() < 0.4 ? slot(S.want) : null; return make(lv, r, w || SLOTS[Math.floor(R() * SLOTS.length)]);
}
export const RATE = [0.64, 0.28, 0.07, 0.01], PITY = [36, 130];
/** 这一关多掉哪一套（空的 = 三套一样多） */
let src = ""; export const setSrc = (k) => { src = k || ""; };
function make(lv, r, s, g) {
  const aff = [], used = new Set(s.main), val = (k, m = 1) => +(AFF[k][1] * m * rr(0.8, 1.15) * (1 + 0.5 * r) * (1 + 0.07 * lv)).toFixed(k === "reg" ? 2 : 1);
  s.main.forEach((k, i) => aff.push([k, val(k, i ? 1.2 : 1.9)])); const pool = Object.keys(AFF).filter((k) => !used.has(k)); for (let i = 0; i < r; i++) aff.push(((k) => [k, val(k)])(pool.splice(Math.floor(R() * pool.length), 1)[0]));
  return { id: S.id++, s: s.id, r, lv, e: 0, a: aff, v: r && (s.id === "blade" || s.id === "gun") ? Math.floor(R() * 2) : 0, ...(r ? { g: g || (src && R() < 0.75 ? src : KIDS[Math.floor(R() * 3)]) } : {}) };
}
/** 首领专属：第一次打倒必掉；之后四成（深渊六成），连着两次没掉，第三次必掉。规则见 boss.js，次数记在 S.bx */
const book = (x) => ((S.bx ||= {})[x] ||= { n: 0, m: 0 }), SURE = 3;
export const SIGP = [0.4, 0.6], sigGot = (x) => ((S.bx || {})[x] || {}).n || 0, sigNeed = (x) => { const q = (S.bx || {})[x]; return q && q.n ? SURE - q.m : 1; };
export function makeSig(x, lv, r = 2) { const D = SIG[x], s = slot(D.s), it = make(lv, r, s), val = (k, m) => +(AFF[k][1] * m * rr(0.9, 1.15) * (1 + 0.5 * r) * (1 + 0.07 * lv)).toFixed(k === "reg" ? 2 : 1), n = s.main.length; it.a = [...it.a.slice(0, n), ...D.aff.map((k) => [k, val(k, 1)]), ...it.a.slice(n).filter(([k]) => !D.aff.includes(k)).slice(0, r - 2)]; it.v = 0; it.x = x; it.w = 1; return it; }
/** 首领倒下时掷一次：掉了返回装备（捡到手才算数），没掉返回 null 并记一次 */
export function rollSig(x, lv, deep) { const q = book(x); if (q.n && q.m < SURE - 1 && R() >= SIGP[deep ? 1 : 0]) { q.m++; save(); return null; } return makeSig(x, lv, deep && R() < 0.05 ? 3 : 2); }
/** 光柱颜色、文字颜色、名头：首领专属有自己的一套 */
export const SIGC = "#f6ecd0", rgbOf = (it) => (it.x ? SIG[it.x].rgb : RAR[it.r].rgb), hue = (it) => (it.x ? SIGC : RAR[it.r].col), cls = (it) => "r" + it.r + (it.x ? " rx" : ""), rank = (it) => it.r + (it.x ? 4 : 0);
export const sigAt = (key) => SIGAT[key] || null;
/** 觉醒：吃掉一件同名的，特性升一级（最高三级）；强化、等级都取高的那件 */
export const feed = (it) => (it.x && (it.w || 1) < WAKE ? all(it.s).filter((q) => q !== it && q.x === it.x && !q.k && !q.pin && q.r <= it.r).sort((a, b) => a.r - b.r || power(a) - power(b))[0] : null) || null;
const grow = (it, lv) => { if (lv <= it.lv) return; const k = (1 + 0.07 * lv) / (1 + 0.07 * it.lv); it.a = it.a.map(([q, v]) => [q, +(v * k).toFixed(q === "reg" ? 2 : 1)]); it.lv = lv; };
export function wake(it) { const f = feed(it); if (!f) return false; it.w = Math.min(WAKE, (it.w || 1) + (f.w || 1)); it.e = Math.max(it.e, f.e); grow(it, f.lv); if (S.eq[it.s] === f) { S.eq[it.s] = it; S.bag = S.bag.filter((q) => q !== it); } else S.bag = S.bag.filter((q) => q !== f); save(); return true; }
/** 淬炼：觉醒满三级的专属，花神级碎片升成神级（带上这个部位的神级特性） */
export const TEMPER = 30, canTemper = (it) => !!it.x && it.r === 2 && (it.w || 1) >= WAKE;
export function temper(it) { if (!canTemper(it) || S.se < TEMPER) return false; S.se -= TEMPER; it.a = it.a.map(([q, v]) => [q, +(v * 1.25).toFixed(q === "reg" ? 2 : 1)]); it.r = 3; const x = make(it.lv, 3, slot(it.s)).a.find(([k]) => !it.a.some((q) => q[0] === k)); if (x) it.a.push(x); save(); return true; }
/** 战力：给「更强」箭头和一键装备用 */
export const W = { dmg: 3, gun: 1.5, blade: 1.5, as: 2, spd: 1.8, hp: 1.4, def: 2.4, reg: 30, crit: 1.6, mD: 0.9, mT: 0.5, mR: 0.6, gold: 0.3, tide: 0.6 };
export const power = (it, e = it ? it.e : 0) => (it ? Math.round(it.a.reduce((n, [k, v]) => n + v * W[k], 0) * (1 + e * 0.08) + (it.r === 3 ? 14 : 0) + (it.x ? 6 + 8 * (it.w || 1) : 0)) : 0);
export const totalPower = () => SLOTS.reduce((n, s) => n + power(S.eq[s.id]), 0) + Object.values(S.up).reduce((n, v) => n + v * 9, 0);
/** 收进背包：满了先分解最弱的低阶件腾位置，腾不出来就分解新捡到的 */
export function take(it) {
  S.found++; if (it.x) { const q = book(it.x); q.n++; q.m = 0; } const cur = S.eq[it.s], better = power(it) > power(cur); if (!cur || (cur.st && better)) { /* 出厂件：捡到更好的直接换上，旧的拆成零件 */ if (cur) { it.e = Math.max(it.e, cur.e); gain(cur); } S.eq[it.s] = it; save(); return { better: true, on: true }; }
  if (S.auto > it.r && !better && !(S.line && it.g === S.line)) { const g = gain(it); save(); return { better, broke: g }; }
  let full = null; if (S.bag.length >= S.cap && !it.x) { /* 首领专属不会因为背包满了被拆掉 */ const w = S.bag.filter((x) => !x.k && !x.x && x.r <= Math.min(1, it.r)).sort((a, b) => a.r - b.r || power(a) - power(b))[0]; if (w && (w.r < it.r || power(w) < power(it))) { S.bag.splice(S.bag.indexOf(w), 1); full = gain(w); } else { full = gain(it); save(); return { better, broke: full, full: true }; } }
  S.bag.push(it); save(); return { better, full: !!full };
}
/** 分解：普通 / 稀有出零件（稀有带传奇碎片），传奇出传奇碎片，神级出神级碎片；强化花掉的零件退一半 */
export const yields = (it) => ({ parts: [6, 16, 40, 90][it.r] + it.e * (it.e + 1) * (it.r + 1), sl: [0, 1, 12, 0][it.r] + (it.x ? ((it.w || 1) - 1) * 12 : 0), se: [0, 0, 1, 14][it.r] });
const gain = (it) => { const y = yields(it); S.parts += y.parts; S.sl += y.sl; S.se += y.se; return y; };
export function breakDown(id) { const i = S.bag.findIndex((x) => x.id === id); if (i < 0 || S.bag[i].k) return null; const y = gain(S.bag.splice(i, 1)[0]); save(); return y; }
/** 批量分解：品质不高于 r、没上锁、不是首领专属、不比身上的强 */
export function breakAll(r = 1) { let n = 0; const t = { parts: 0, sl: 0, se: 0 }; S.bag = S.bag.filter((x) => { if (x.k || x.x || x.r > r || power(x) > power(S.eq[x.s])) return true; const y = gain(x); n++; for (const k in t) t[k] += y[k]; return false; }); save(); return { n, ...t }; }
export const mats = () => ({ parts: S.parts, sl: S.sl, se: S.se }), cap = () => S.cap, CAPMAX = 60, capCost = () => 200 + ((S.cap - 24) / 6) * 250, auto = () => S.auto;
export function expand() { const c = capCost(); if (S.cap >= CAPMAX || S.gold < c) return false; S.gold -= c; S.cap += 6; save(); return true; }
export function setAuto(n) { S.auto = n; save(); }
/** 兑换：零件 → 传奇碎片 → 神级碎片；锻造：碎片 → 指定部位的传奇 / 神级 */
export const SWAP = { sl: ["parts", 40], se: ["sl", 8] }, FORGE = { 2: ["sl", 30], 3: ["se", 30] };
export function swap(k) { const [f, n] = SWAP[k]; if (S[f] < n) return false; S[f] -= n; S[k]++; save(); return true; }
export function forge(r, sl, lv) { const [f, n] = FORGE[r]; if (S[f] < n) return null; if (S.bag.length >= S.cap && S.eq[sl]) return "full"; S[f] -= n; const it = make(lv, r, slot(sl), S.line); if (S.eq[sl]) S.bag.push(it); else S.eq[sl] = it; save(); return it; }
/** 重铸：传奇、神级的副词条重掷一次 */
export const reCost = (it) => (it.r === 3 ? ["se", 2] : ["sl", 4]);
export function reforge(it) { if (it.r < 2) return false; const [f, n] = reCost(it); if (S[f] < n) return false; S[f] -= n; const m = slot(it.s).main.length, x = it.x ? makeSig(it.x, it.lv, it.r) : make(it.lv, it.r, slot(it.s)); it.a = [...it.a.slice(0, m), ...x.a.slice(m)]; save(); return true; }
/** 固定在身上：一键装最强不换下它 */
export const pin = (it) => { it.pin = it.pin ? 0 : 1; save(); };
export const lock = (it) => { it.k = it.k ? 0 : 1; save(); };
export const level = () => S.lv || 1; export function seen(lv) { if (lv > (S.lv || 1)) { S.lv = lv; save(); } }
export function equip(id) { const i = S.bag.findIndex((x) => x.id === id); if (i < 0) return; const it = S.bag.splice(i, 1)[0], old = S.eq[it.s]; S.eq[it.s] = it; if (old && old.st) { it.e = Math.max(it.e, old.e); gain(old); } else if (old) { delete old.pin; S.bag.push(old); } save(); }
const all = (sl) => [S.eq[sl], ...S.bag.filter((x) => x.s === sl)].filter(Boolean);
/** 强化能搬：同一个部位里等级最高的那件，把等级换给 it（两件对调，不花东西）。搬不动返回 null */
export function heir(it) { const f = all(it.s).filter((x) => x !== it).sort((a, b) => b.e - a.e)[0]; return f && f.e > it.e ? { from: f, e: f.e, p: power(it, f.e) } : null; }
export function inherit(it) { const h = heir(it); if (!h) return null; h.from.e = it.e; it.e = h.e; save(); return h; }
/** 一个部位里最强的那件：把强化搬过去之后比。返回 { it, p } */
export function top(sl) { let b = null; for (const it of all(sl)) { const h = heir(it), p = (h ? h.p : power(it)) * lk(it); if (!b || p > b.p || (p === b.p && it === S.eq[sl])) b = { it, p, h }; } return b; }
export const better = (sl) => { if (S.eq[sl] && S.eq[sl].pin) return false; const b = top(sl); return !!b && b.p > power(S.eq[sl]) * lk(S.eq[sl]); };
/** 一键装最强：每个部位都换上最强的，强化跟着搬过去。返回换了哪些 */
export function best() { const L = []; for (const s of SLOTS) { if (!better(s.id)) continue; const b = top(s.id), old = S.eq[s.id], p0 = power(old); if (b.h) inherit(b.it); if (b.it !== old) equip(b.it.id); L.push({ s: s.id, it: b.it, d: power(b.it) - p0, h: !!b.h }); } save(); return L; }
/** 三合一：三件同品质的合成一件高一档的；同一个部位就还是那个部位。身上的、上锁的不算 */
export const fuseCost = (r) => [{ parts: 10 }, { parts: 40 }, { parts: 90, se: 10 }][r];
export const fusable = (r) => S.bag.filter((x) => x.r === r && !x.k && !x.x).sort((a, b) => power(a) - power(b));
export function fuse(ids) { const L = ids.map((i) => S.bag.find((x) => x.id === i)); if (L.length !== 3 || L.some((x) => !x || x.k || x.x || x.r !== L[0].r) || L[0].r > 2) return null; const c = fuseCost(L[0].r); for (const k in c) if (S[k] < c[k]) return null; for (const k in c) S[k] -= c[k]; const same = L.every((x) => x.s === L[0].s), it = make(Math.max(...L.map((x) => x.lv)), L[0].r + 1, same ? slot(L[0].s) : SLOTS[Math.floor(R() * SLOTS.length)], L.every((x) => x.g && x.g === L[0].g) ? L[0].g : S.line); it.e = Math.max(...L.map((x) => x.e)); S.bag = S.bag.filter((x) => !L.includes(x)); S.bag.push(it); save(); return it; }
/** 升阶：把旧装备的等级提到现在打到的地方，词条按比例变大 */
export const liftCost = (it) => { const d = Math.max(0, level() - it.lv); return { d, gold: 60 * d * (it.r + 1), parts: 6 * d * (it.r + 1) }; };
export function lift(it) { const c = liftCost(it); if (!c.d || S.gold < c.gold || S.parts < c.parts) return false; S.gold -= c.gold; S.parts -= c.parts; const k = (1 + 0.07 * (it.lv + c.d)) / (1 + 0.07 * it.lv); it.a = it.a.map(([q, v]) => [q, +(v * k).toFixed(q === "reg" ? 2 : 1)]); it.lv += c.d; save(); return true; }
export const enhCost = (it) => Math.round((45 * (1 + it.r * 0.8) * 1.38 ** it.e) / 5) * 5, ENH = 10;
export const enhParts = (it) => (it.e + 1) * (it.r + 1) * 2;
export function enhance(it) { const c = enhCost(it), n = enhParts(it); if (it.e >= ENH || S.gold < c || S.parts < n) return false; S.gold -= c; S.parts -= n; it.e++; save(); return true; }
export const find = (id) => S.bag.find((x) => x.id === id) || Object.values(S.eq).find((x) => x && x.id === id);
export const itemName = (it) => { const D = look(it); return it.x ? SIG[it.x].name : D ? D.name : slot(it.s).names[it.r]; };

/** 共振：身上传奇以上的件数达到 2 / 4 / 6 时生效；六件全是神级 = 潮神 */
export const SETS = [{ n: 2, d: "共振 2 件：全部伤害 +8%", a: { dmg: 8 } }, { n: 4, d: "共振 4 件：装甲 +10%，释放速度 +8%", a: { hp: 10, as: 8 } }, { n: 6, d: "共振 6 件：移动速度 +8%，暴击率 +8%", a: { spd: 8, crit: 8 } }, { n: 6, e: 1, d: "潮神（六件神级）：全部伤害 +25%，机体泛起潮光", a: { dmg: 25 } }];
export const setOn = (s) => SLOTS.filter((q) => S.eq[q.id] && S.eq[q.id].r >= (s.e ? 3 : 2)).length >= s.n;
/** 流派套装：每套身上有几件。首领专属算进件数最多的那一套 */
export function kits() { const n = { tide: 0, forge: 0, mist: 0 }; let w = 0; for (const s of SLOTS) { const it = S.eq[s.id]; if (!it) continue; if (it.x) w++; else if (it.g) n[it.g]++; } const top = KIDS.reduce((a, b) => (n[b] > n[a] || (n[b] === n[a] && b === S.line) ? b : a)); n[top] += w; return n; }
export const line = () => S.line || "", setLine = (k) => { S.line = S.line === k ? "" : k; save(); };
/** 主修流派的装备（和首领专属）在比强弱时多算三成半，免得一键装最强把套装拆了 */
export const lk = (it) => (it && S.line && (it.x || it.g === S.line) ? 1.35 : 1);
export const shiftCost = (it) => it.r + 1;
export function shift(it) { const c = shiftCost(it); if (!S.line || !it.r || it.x || it.g === S.line || S.sl < c) return false; S.sl -= c; it.g = S.line; save(); return true; }
/** 总加成（百分比之和） */
export function sum() { const t = {}; for (const k in AFF) t[k] = 0; const uq = new Set(), sg = {}; for (const s of SLOTS) { const it = S.eq[s.id]; if (!it) continue; if (it.x) sg[it.x] = it.w || 1; for (const [k, v] of it.a) t[k] += v * (1 + it.e * 0.08); if (it.r === 3) uq.add(s.id); }
  for (const s of SETS) if (setOn(s)) for (const k in s.a) t[k] += s.a[k];
  const kn = kits(); for (const k of KIDS) { if (kn[k] >= STEP[0]) for (const q in KITS[k].a) t[q] += KITS[k].a[q]; if (kn[k] >= STEP[1]) sg["k_" + k] = kn[k]; }
  const u = upLv; t.gun += u("gun") * 8; t.blade += u("blade") * 8; t.as += u("as") * 3; t.spd += u("spd") * 3; t.hp += u("hp") * 8; t.def += u("def") * 3; t.reg += u("reg") * 0.4; t.mD += u("mD") * 14; t.mT += u("mT") * 14; t.mR += u("mR") * 12; return { t, uq, sg }; }
export function derive(u) {
  const { t, uq, sg } = sum(), p = (k, cap = 999) => 1 + Math.min(cap, t[k]) / 100, as = p("as", 90), all = p("dmg"), sp = p("spd", 45);
  const D = S.eq.gun && look(S.eq.gun), F = fitted(), ml = upLv("mod"), pz = F.pod === "pierce", em = F.pod === "emp", fin = F.mod === "fin", vec = F.mod === "vector";
  return { ...u, pod: F.pod, mod: F.mod, parryK: F.mod === "mirror" ? 1.35 + 0.12 * ml : 1, reflK: F.mod === "mirror" ? 1.5 + 0.2 * ml : 1, blockK: vec ? 1.3 + 0.08 * ml : 1, base: u, hp: Math.round(u.hp * p("hp") * (fin ? 0.92 + 0.02 * ml : 1)), armor: u.armor * (1 - Math.min(0.6, (t.def / 100) * 0.9)), speed: u.speed * sp, dash: u.dash * (1 + (sp - 1) * 0.6) * (vec ? 1.18 + 0.05 * ml : 1), melee: u.melee * p("blade"), rate: u.rate * as, asK: as, tideK: u.tideK * p("tide"), gun: shape({ ...u.gun, dmg: u.gun.dmg * p("gun"), cd: u.gun.cd / as, reload: u.gun.reload / as, pierce: uq.has("gun") }, u.gun, D), arms: { blade: S.eq.blade, gun: S.eq.gun }, gunK: p("gun"), skill: { ...u.skill, cd: (u.skill.cd / as) * (fin ? 0.8 - 0.05 * ml : 1) },
    all, reg: t.reg, crit: 0.04 + t.crit / 100, goldK: p("gold"), uq, sg, blade: S.eq.blade ? S.eq.blade.r : 0, god: setOn(SETS[3]), jetK: 1 + upLv("jet") * 0.06, ms: { n: pz ? 2 + (upLv("mN") >> 2) : em ? 3 + (upLv("mN") >> 1) : 4 + upLv("mN"), turn: 1.7 * p("mT") * (pz ? 0.85 : 1), range: 2000 * p("mR") * (pz ? 1.3 : 1), dmg: 70 * p("mD") * (pz ? 3 : em ? 0.45 : 1), cd: (2.4 * (pz ? 1.15 : 1)) / (1 + upLv("mC") * 0.15), emp: em ? 1 : 0, pz: pz ? 1 : 0 } };
}
/** 敌人跟着变结实的幅度：只跟上一小部分，装备越好打得越痛快 */
export const foeScale = () => 1 + (Math.max(1, sum().t.dmg / 100 + 1 + (sum().t.gun + sum().t.blade) / 200) - 1) * 0.35;
/** 合并以前，太空那边有自己的一套装备、零件和强化。第一次打开时折算进来，一样都不丢 */
export function absorb() {
  if (S.abs) return null; let o = null; try { o = JSON.parse(localStorage.getItem("wx.mech.space")); } catch {} S.abs = 1; const bagN = o && Array.isArray(o.bag) ? o.bag.filter((q) => q && typeof q === "object") : []; if (!o || !(o.parts || o.wick || bagN.length || Object.keys(o.unl || {}).length || o.bay || o.wing || Object.values(o.mis || {}).some(Boolean))) { save(); return null; }
  const SL = { gun: "gun", armor: "armor", thr: "drive", core: "core" }, on = new Set([o.eq, ...Object.values(o.gear || {})]), m = o.mis || {}, up = (k, v, mx) => { if (v > 0) S.up[k] = Math.max(S.up[k] || 0, Math.min(mx, Math.round(v))); }, num = (v) => (Number.isFinite(+v) ? Math.max(0, +v) : 0); let n = 0;
  for (const q of [...bagN].sort((a, b) => num(a.q) - num(b.q))) { const sl = SL[q.kind || "gun"], r = Math.min(3, Math.max(1, num(q.q))); if (!sl) continue; const it = make(Math.max(S.lv || 1, 5 + num(q.mk)), r, slot(sl)); it.e = Math.min(ENH, Math.round(num(q.lv) * 1.5)); if (q.lock) it.k = 1; n++; const cur = S.eq[sl]; if (!cur || (on.has(q.id) && power(it) > power(cur))) { if (cur) S.bag.push(cur); S.eq[sl] = it; } else S.bag.push(it); }
  while (S.cap < S.bag.length && S.cap < CAPMAX) S.cap += 6; if (S.bag.length > S.cap) { const L = S.bag.filter((x) => !x.k).sort((a, b) => a.r - b.r || power(a) - power(b)).slice(0, S.bag.length - S.cap); for (const x of L) gain(x); S.bag = S.bag.filter((x) => !L.includes(x)); }
  S.parts += Math.round(num(o.parts) * 6); S.gold += Math.round(num(o.parts) * 25); S.sl += Math.round(num(o.wick) * 6);
  up("mN", num(m.n) * 2, 8); up("mD", num(m.d) * 1.6, 8); up("mT", num(m.g) * 2, 8); up("mR", num(m.g) * 2, 8); up("jet", num(o.wing) + num(o.bay) + num(o.bayGun), 8); up("gun", Math.max(0, ...Object.values(o.gl || {}).map(num)) * 2, 10); up("mod", Math.max(0, ...Object.values(o.ml || {}).map(num)), 3);
  for (const k of ["pierce", "emp", "vector"]) if ((o.unl || {})[k]) S.unl[k] = 1; if (has(o.pod)) S.pod = o.pod; if (has(o.mod)) S.mod = o.mod; S.told = n + 1; save(); return { n };
}
export const _reset = () => { S = fresh(); save(); }, _state = () => S;
export const moved = absorb();
/** 搬家以后第一次回到主页，说一声：返回搬过来几件（没搬过是 -1），只说一次 */
export function told() { const n = S.told ? S.told - 1 : -1; if (S.told) { delete S.told; save(); } return n; }
/** 出厂装备：第一次进来，空着的部位都配一件最基础的，机库里不会是六个空格子 */
export function starter() { if (S.st) return; for (const s of SLOTS) if (!S.eq[s.id]) { const it = make(1, 0, s); it.a = s.main.map((k, i) => [k, +(AFF[k][1] * (i ? 1.2 : 1.9) * 0.8).toFixed(1)]); it.v = 0; it.st = 1; S.eq[s.id] = it; } S.st = 1; save(); }
/** 先换哪件：只在还穿着普通品质的时候提醒，按对打仗的帮助排先后 */
export const weakest = () => ["gun", "armor", "core", "pod", "blade", "drive"].map((id) => S.eq[id]).filter((it) => it && it.r === 0 && !it.pin).sort((a, b) => (b.st || 0) - (a.st || 0) || a.lv - b.lv)[0] || null;
starter();
