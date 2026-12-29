/*
 * 一条战役线：七颗星球、三段航路、五幕归灯号，按剧情先后排成一串。
 * 每一关是一个节点：地面关 { key: "g12", kind: "g", id }，太空关 { key: "s2.1", kind: "s", act, k }。
 * 进度都从存档读，主页、星图、结算、太空战场用的是同一份。
 */
import { LEVELS, WORLDS } from "./levels.js";
const readJ = (k, d) => { try { return JSON.parse(localStorage.getItem("wx.mech." + k)) ?? d; } catch { return d; } }, ALL = typeof location !== "undefined" && /[?&]all\b/.test(location.search);

/** 太空里的章节。act 6–8 是星球之间的航路，关卡名和 space/js/acts.js 一致 */
export const ACTS = [
  { act: 6, name: "离港", sub: "长明号要跳，蚀不让它走", lead: "一号灯亮了。长明号离开澄海，去下一颗星球。跳跃要充能九十秒，这九十秒它不能动。", levels: ["护航"], type: "护航", thr: 2, goals: ["护住长明号，直到跳跃充能完成"], art: 1, en: "Departure", say: [["deng", "长明号要跳了。跳之前那九十秒，它就是个靶子。"], ["xi", "太空里没有地面。上下左右都是路，也都会来敌人。"], ["ran", "守住船就行？这活我熟。"], ["ji", "先打冲着船去的。"]] },
  { act: 7, name: "信使", sub: "它们有人在往回报信", lead: "三盏灯都是刚点亮就被围。有台「信使」一直跟着长明号，把航线报给它们。在陨石带里截住它。", levels: ["截击"], type: "追击", thr: 3, goals: ["清掉护卫", "变形成飞机，截住信使"], art: 4, en: "Interception", say: [["xi", "有台信使一直跟着我们。每到一颗星球，蚀都先到一步。"], ["ji", "人形追不上它。变成飞机。"], ["ran", "先打护卫，再追。别急。"], ["deng", "它要是走了，下一颗星球就有人等着我们了。"]] },
  { act: 8, name: "沉船道", sub: "从四百一十二个人中间穿过去", lead: "铁坟外面，漂着护航舰队剩下的船。去归墟只有这一条路。有两台东西守在船骨中间。", levels: ["穿行"], type: "突破", thr: 4, goals: ["清出航道", "打掉守在船骨中间的两台精英"], art: 2, en: "Passage", say: [["deng", "这些船，四十年前是我一艘一艘送出港的。"], ["xi", "船骨之间很窄。慢一点飞，别蹭着。"], ["ran", "守在这种地方，算什么本事。出来。"], ["ji", "两台。一台会挡，一台会等。"]] },
  { act: 1, name: "碎环", sub: "归灯号的信标自己亮了", lead: "七盏灯连成一线，归灯号沉默四十年的信标，自己亮了。", levels: ["碎环", "望舒船坞", "静噪", "蚀影"], type: "强袭", thr: 3, goals: ["沿着信标，穿过碎环", "上船坞，找到黑匣子", "拆掉干扰机，接回链路", "一对一，打倒蚀影"], art: 1, en: "Broken Ring", say: [["xi", "链路通了。你机体里那块潮心今天跳得很快。它好像认得路。"], ["deng", "零号是最早的一块。四十年没坏过。我一直觉得，这不太对劲。"], ["ran", "七盏灯是一起点的。今天谁打头阵都行，我跟在后面。"]] },
  { act: 2, name: "熄灯的船", sub: "进到那艘船旁边", lead: "货单上写着四十一块潮心。送回地球的，只有一块。", levels: ["黑匣子的航线", "归灯号", "看门的人"], type: "护送", thr: 3, goals: ["护送三艘救援艇", "扫描归灯号的闸口", "打倒守货舱的两台蚀影"], art: 2, en: "The Dark Ship", say: [["xi", "货单上写着四十一块。教科书上写的是一块。"], ["ji", "救援艇的货舱是空的。带空箱子去救人？"], ["deng", "别看我。四十年前，我只管把船送出港。"]] },
  { act: 3, name: "四十架", sub: "飞出去的无人机，一起回来了", lead: "飞出去四十架无人机。今天，它们一起回来了。", levels: ["雁阵", "灯台港", "断后"], type: "死守", thr: 4, goals: ["拦下冲舰的无人机", "守住灯台港", "撑到长明号撤走"], art: 3, en: "Forty", say: [["xi", "四十架，间距一米不差。那是我们教它们的飞法。"], ["ran", "喊了半天，没一架应。那就别客气了。"], ["ji", "先打领头的。队形一乱，它们就只是靶子。"]] },
  { act: 4, name: "空巢", sub: "去看一颗熄掉的太阳", lead: "去归灯号动手的地方，看一颗熄掉的太阳。", levels: ["来路", "碎星", "重铸场"], type: "突破", thr: 5, goals: ["穿过陨石群", "找到那颗碎掉的行星", "拆掉重铸场"], art: 4, en: "Empty Nest", say: [["xi", "岳燃的频道，我一直开着。"], ["ji", "这些石头，以前是一颗行星。别盯着看太久。"], ["deng", "舰长把自己关在舰桥里，一天没吃东西了。"]] },
  { act: 5, name: "还火", sub: "它来要最后一块", lead: "少了四十一块。它来要最后一块。", levels: ["逆潮", "空炉", "还火"], type: "决战", thr: 5, goals: ["全舰队，向着空炉", "拆塔，打炉芯", "地球上空，最后一夜"], art: 5, en: "Return the Fire", say: [["xi", "它要的是零号。也就是你坐着的这台。"], ["ji", "塔归你拆。拆完以后，还不还，你来定。"], ["deng", "备用电池我给你装好了。万一你决定还的话。"]] },
];
export const actOf = (a) => ACTS.find((q) => q.act === a);
const ORDER = ["g1", "s6", "g2", "g3", "s7", "g4", "g5", "g6", "s8", "g7", "s1", "s2", "s3", "s4", "s5"], CN = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"];
/** 章节：星球和归灯号五幕编号，航路不编号（它们夹在两章中间） */
export const CHAPS = (() => { let n = 0; return ORDER.map((q, i) => { const g = q[0] === "g", v = +q.slice(1), route = !g && v > 5; if (!route) n++; return { i, kind: q[0], w: g ? v : 0, act: g ? 0 : v, route, no: route ? 0 : n, label: route ? "航路" : `第${CN[n]}章` }; }); })();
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
