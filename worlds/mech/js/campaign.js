/*
 * 一条战役线：七颗星球、三段航路、五段回声（潮心里存着的旧记录：第 3、9、17、26、38 次），按剧情先后排成一串。
 * 每一关是一个节点：地面关 { key: "g12", kind: "g", id }，太空关 { key: "s2.1", kind: "s", act, k }。
 * 进度都从存档读，主页、星图、结算、太空战场用的是同一份。
 */
import { LEVELS, WORLDS } from "./levels.js";
const readJ = (k, d) => { try { return JSON.parse(localStorage.getItem("wx.mech." + k)) ?? d; } catch { return d; } }, ALL = typeof location !== "undefined" && /[?&]all\b/.test(location.search);

/** 太空里的章节。act 6–8 是星球之间的航路，关卡名和 space/js/acts.js 一致 */
export const ACTS = [
  { act: 6, name: "离港", sub: "长明号要跳，蚀不让它走", lead: "第一道门开了。长明号离开澄海，去下一颗星球。跳跃要充能九十秒，这九十秒它不能动。", levels: ["护航"], type: "护航", thr: 2, goals: ["护住长明号，直到跳跃充能完成"], art: 1, en: "Departure", say: [["deng", "长明号要跳了。跳之前那九十秒，它就是个靶子。"], ["xi", "太空里没有地面。上下左右都是路，也都会来敌人。"], ["ran", "守住船就行？这活我熟。"], ["ji", "先打冲着船去的。"]] },
  { act: 7, name: "信使", sub: "它们有人在往回报信", lead: "三道门都是刚打开就被围。有台「信使」一直跟着长明号，把航线报给它们。在陨石带里截住它。", levels: ["截击"], type: "追击", thr: 3, goals: ["清掉护卫", "变形成飞机，截住信使"], art: 4, en: "Interception", say: [["xi", "有台信使一直跟着我们。每到一颗星球，蚀都先到一步。"], ["ji", "人形追不上它。变成飞机。"], ["ran", "先打护卫，再追。别急。"], ["deng", "它要是走了，下一颗星球就有人等着我们了。"]] },
  { act: 8, name: "沉船道", sub: "从四十一艘长明号中间穿过去", lead: "铁坟外面，漂着四十一艘长明号的船骨。去归墟只有这一条路。有两台东西守在船骨中间。", levels: ["穿行"], type: "突破", thr: 4, goals: ["清出航道", "打掉守在船骨中间的两台精英"], art: 2, en: "Passage", say: [["deng", "这些船，每一艘都是我亲手送出港的。"], ["xi", "船骨之间很窄。慢一点飞，别蹭着。"], ["ran", "守在这种地方，算什么本事。出来。"], ["ji", "两台。一台会挡，一台会等。"]] },
  { act: 1, name: "第三次", sub: "她一个人去了归墟", lead: "潮心里存着前四十一次的记录。这是第三次：出击三台，最后只剩一台。", levels: ["碎环", "望舒船坞", "静噪", "蚀影"], type: "强袭", thr: 3, goals: ["沿着信标，穿过碎环", "上船坞，找到黑匣子", "拆掉干扰机，接回链路", "一对一，打倒蚀影"], art: 1, en: "The Third", say: [["xi", "回声已经接进模拟舱了。你会看见的，都是真的发生过的。"], ["deng", "第三次。打完这一仗，我写了第一张字条。"], ["ran", "第三次我干什么去了？……被打下来了？不可能。"]] },
  { act: 2, name: "第九次", sub: "有一艘船，没有开灯", lead: "这是第九次：雷达上出现了另一艘长明号。三台出去，两台回来。", levels: ["黑匣子的航线", "第八次的长明号", "看门的人"], type: "护送", thr: 3, goals: ["护送三艘救援艇", "扫描那艘船的闸口", "打倒守门的两台蚀影"], art: 2, en: "The Ninth", say: [["xi", "那艘船上的名单，和我们的一模一样。"], ["ji", "这一次的字条我看过。「岳燃会在这里受伤。」"], ["deng", "别看我。这一段，我不想再听一遍。"]] },
  { act: 3, name: "第十七次", sub: "有人把潮心打碎了", lead: "这是第十七次：四十架无人机一起回来，炮口朝着我们。白霁找到了一个没人试过的答案。", levels: ["雁阵", "候潮站", "断后"], type: "死守", thr: 4, goals: ["拦下冲舰的无人机", "守住候潮站", "撑到长明号接走所有人"], art: 3, en: "The Seventeenth", say: [["xi", "四十架，间距一米不差。那是我们教它们的飞法。"], ["ran", "喊了半天，没一架应。那就别客气了。"], ["ji", "这一次的结果，我看过了。……是我干的。"]] },
  { act: 4, name: "第二十六次", sub: "他们打开了第六道门", lead: "这是第二十六次：三个人都活着，前五道门都开了。没有一次走得这么远。", levels: ["来路", "碎星", "重铸场"], type: "突破", thr: 5, goals: ["穿过陨石群", "找到那颗碎掉的行星", "拆掉重铸场"], art: 4, en: "The Twenty-Sixth", say: [["xi", "差一道门，差六个小时的氧气。"], ["ji", "这些石头，以前是一颗行星。别盯着看太久。"], ["deng", "「先打指挥机。」这一次，我只来得及写这一句。"]] },
  { act: 5, name: "第三十八次", sub: "三个人第一次打赢了它", lead: "这是第三十八次：所有的蚀，都是从「原初」开始的。三个人一起上。找齐五段回声，也许能看见另一种结果。", levels: ["逆潮", "空炉", "第七道门"], type: "决战", thr: 5, goals: ["全舰队，向着原初", "拆塔，打炉芯", "第七道门，第一次打开"], art: 5, en: "The Thirty-Eighth", say: [["xi", "这一次，差一点就成了。"], ["ji", "塔归你拆。拆完以后，别急着打碎它。"], ["deng", "字条上那句「三个人一起上」，就是这次写的。"]] },
];
export const actOf = (a) => ACTS.find((q) => q.act === a);
const ORDER = ["g1", "s6", "g2", "g3", "s7", "g4", "g5", "g6", "s8", "g7", "s1", "s2", "s3", "s4", "s5"], CN = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"];
/** 章节：星球和五段回声编号，航路不编号（它们夹在两章中间） */
export const CHAPS = (() => { let n = 0; return ORDER.map((q, i) => { const g = q[0] === "g", v = +q.slice(1), route = !g && v > 5; if (!route) n++; return { i, kind: q[0], w: g ? v : 0, act: g ? 0 : v, route, no: route ? 0 : n, label: route ? "航路" : g ? `第${CN[n]}章` : "回声" }; }); })();
export const NODES = CHAPS.flatMap((c) => (c.kind === "g" ? LEVELS.filter((l) => l.w === c.w).map((l) => ({ key: "g" + l.id, kind: "g", ch: c.i, id: l.id, k: l.k - 1, code: `${c.no}-${l.k}`, title: l.title, type: l.type, boss: !!l.boss })) : actOf(c.act).levels.map((t, k) => ({ key: `s${c.act}.${k}`, kind: "s", ch: c.i, act: c.act, k, code: c.route ? "航路" : `${c.no}-${k + 1}`, title: t, type: actOf(c.act).type, boss: !c.route && k === actOf(c.act).levels.length - 1 }))));
export const nodeOf = (key) => NODES.find((n) => n.key === key) || null, chapOf = (n) => CHAPS[n.ch];

// ———————————————— 进度 ————————————————
/** 地面关：camp2 = { open: 开放到第几关, done: { 关卡号: { 难度: { rank, score } } } }；老存档（七章版）打到哪颗星球就开放到哪颗 */
export function readCamp() { const S = readJ("camp2", null); if (S && S.done) return S; const o = readJ("camp", {}).done || {}, n = Math.max(0, ...Object.keys(o).map(Number)); return { open: Math.min(35, n ? n * 5 + 1 : 1), done: {} }; }
/** 太空关：每一幕各记各的 { reach, easy[], rank[], deep[] }（三档难度的评级）；第一幕的老记录在存档最外层 */
function actRec(a) { const s = readJ("space", {}) || {}; return (a === 1 ? s : (s.ar || {})[a]) || {}; }
export const spaceMax = () => { const s = readJ("space", {}) || {}; return Math.max(s.actMax || 1, s.best ? 2 : 1); };
/** 一次读完全部进度，给界面用：open / done / rank[巡航, 标准, 深渊] / next */
export function progress() {
  const C = readCamp(), D = C.done, top = Math.min(35, Math.max(C.open || 1, 1, ...Object.keys(D).map((k) => +k + 1))), all = !!D[35], sp = readJ("space", {}) || {}, mx = spaceMax(), old = mx > 1 || (sp.rank || []).length > 0 || sp.reach > 0; /* old：合并以前就在太空打过的人，打到哪儿就还开放到哪儿 */
  const st = {}, G = (id, t) => ((D[id] || {})[t] || {}).rank || "";
  for (const n of NODES) {
    if (n.kind === "g") { st[n.key] = { open: ALL || n.id <= top, done: !!D[n.id], rank: [0, 1, 2].map((t) => G(n.id, t)) }; continue; }
    const r = actRec(n.act), L = [r.easy || [], r.rank || [], r.deep || []], c = CHAPS[n.ch]; let t = Math.max(r.reach || 0, 0); for (const q of L) q.forEach((x, i) => x && (t = Math.max(t, i + 1)));
    const gate = c.route ? !!D[CHAPS[n.ch - 1].w * 5] || top > CHAPS[n.ch - 1].w * 5 : n.act === 1 ? all || old : n.act <= mx; st[n.key] = { open: ALL || (gate && n.k <= t), done: L.some((q) => q[n.k]), rank: L.map((q) => q[n.k] || "") };
  }
  const far = Math.max(-1, ...NODES.map((n, i) => (st[n.key].done ? i : -1))), next = NODES.find((n, i) => st[n.key].open && !st[n.key].done && !(CHAPS[n.ch].route && i < far)) || NODES.find((n) => n.kind === "g" && !st[n.key].rank[2] && deep(st, n)) || NODES[NODES.length - 1];
  return { st, next, chOpen: (i) => NODES.some((n) => n.ch === i && st[n.key].open), chDone: (i) => NODES.filter((n) => n.ch === i).every((n) => st[n.key].done), done: NODES.filter((n) => st[n.key].done).length, total: NODES.length };
}
const deep = (st, n) => { const b = NODES.filter((q) => q.ch === n.ch).pop(); return !!(st[b.key].rank[1] || st[b.key].rank[2]); };
/** 深渊：用标准以上打通这一章的最后一关之后开放 */
export const deepOpen = (P, n) => ALL || deep(P.st, n);
/** 这一关打完以后去哪：战役线上的下一个 */
export const after = (n) => NODES[NODES.indexOf(n) + 1] || null;
/** 去太空关的网址（相对 worlds/mech/） */
export const spaceURL = (n) => /* 文件名要写全：App 里只写文件夹会被送回首页，黑屏 */ `space/index.html?act=${n.act}&at=${n.k}${ALL ? "&all" : ""}`;
export { LEVELS, WORLDS };
