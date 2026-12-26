/*
 * 三位驾驶员、三台机体：手感、外观挂点、友军换人、台词换人，都从这里取。
 * 玩家开谁，谁就在机里；那台机体原来在任务里的位置，由沈知潮的「澜」顶上，同一台不会出现两次。
 * 内核（sim.js / allies.js / mission.js）在命令行里也会用到这个文件，不要在这里碰页面。
 */
import { UNITS } from "../../js/units.js";

/** 存档键：地面和太空共用 */
export const KEY = "wx.mech.unit";
const U = Object.fromEntries(UNITS.map((u) => [u.id, u])), FACT = { id: "luan", A: 0xc6c5be, A2: 0x7d838b, B: 0x2c3037, C: 0xe08a1e, G: 0x66dcff, metal: 0, fac: "xluan2" };
/*
 * hp 装甲总量；res 挨打折扣；spd 飞行速度；acc 起停；jet 飞机速度；trn 自动转向；cool 散热；hot 积热（过热上限低 = 同样的动作热得更快）；dc 闪避间隔；r 受击半径；cam 镜头远近
 * mel：dmg 三段伤害倍率，dur 每段时长，cd 出刀间隔，at 命中时刻，heat 发热，anim 动作，rate 动作快慢
 * vis：k 人形缩放（和模型比例有关），wing / pods 肩炮、发射巢的位置，len 刀长
 */
export const SP = {
  lan: { hp: 1, res: 1, spd: 1, acc: 1, jet: 1, trn: 1, cool: 1, hot: 1, dc: 1, r: 7.5, cam: 1, mel: { dmg: 1, dur: 1, cd: 1, at: 0.16, heat: 1, reach: 0, anim: ["slash1", "slash2", "slash3"], rate: 1.15 }, bars: [3, 3, 3, 3], line: "攻守平衡，什么仗都能打" },
  sui: { hp: 1.22, res: 0.94, spd: 0.88, acc: 0.82, jet: 0.94, trn: 0.85, cool: 0.8, hot: 1, dc: 1.2, r: 8.4, cam: 1.08, mel: { dmg: 1.7, dur: 1.55, cd: 1.6, at: 0.29, heat: 1.3, reach: 2, anim: ["smash", "smash", "smash"], rate: 1.15 }, bars: [5, 2, 5, 2], line: "装甲最厚，一锤最重；飞得慢，散热也慢" },
  ting: { hp: 0.98, res: 1, spd: 1.1, acc: 1.12, jet: 1.05, trn: 1.15, cool: 1.25, hot: 1.12, dc: 0.85, r: 7.8, cam: 1.03, mel: { dmg: 0.72, dur: 0.72, cd: 0.62, at: 0.11, heat: 0.7, reach: 0, anim: ["slash1", "slash2", "slash3"], rate: 1.6 }, bars: [3, 4, 3, 4], line: "推力最大，射速最快；打得猛，热得也快" },
};
export const BARS = ["装甲", "速度", "近战", "散热"];
export const VIS = {
  lan: { models: ["xluan2", "luan"], paint: FACT, k: [1.13, 1, 1.12], wing: [4.4, 17.4, -0.8], pods: [[6.8, 16.2, -1.6, 1], [4.3, 19.0, -3.0, 0.92], [7.8, 12.6, -2.4, 0.85]], jetK: [1, 1, 1], jetPaint: FACT },
  sui: { models: ["xsui2", "sui"], paint: { id: "x8", G: 0xffb347 }, k: [1, 1, 1], wing: [5.4, 18.2, -1.6], pods: [[8.6, 17.4, -2.2, 1.05], [5.2, 19.8, -3.4, 1], [9.4, 13.2, -2.8, 0.9]], jetK: U.sui.jetK || [1, 1, 1], jetPaint: U.sui.paint },
  ting: { models: ["xye", "ting"], paint: { id: "x9", G: 0xffb43a }, k: [1.02, 1, 1.02], wing: [5.4, 18.4, -2.2], pods: [[8.2, 16.4, -2.2, 0.98], [5.4, 20.2, -2.6, 0.92], [8.8, 12.6, -2.6, 0.86]], jetK: U.ting.jetK || [1, 1, 1], jetPaint: { ...U.ting.paint, id: "tingj" } },
};
export const valid = (id) => (SP[id] ? id : "lan");
export const CREW = UNITS.filter((u) => SP[u.id]).map((u) => ({ id: u.id, pilot: u.pilot.name, face: u.pilot.id, mech: u.name, code: u.code, accent: u.accent, bars: SP[u.id].bars, line: SP[u.id].line }));
export const crew = (id) => CREW.find((c) => c.id === id) || CREW[0];
/** 友军实际是哪一台：任务要 sui / ting，正好是玩家在开的那台，就换成 lan */
export const standIn = (unit, role) => (unit === role ? "lan" : role);
export const allyName = (a) => (a.kind === "jet" ? "雨燕" : crew(a.kind).pilot);

// ———————————————— 台词 ————————————————
// 剧本按「沈知潮开澜」写。玩家开燧：沈知潮和岳燃对调；开霆：沈知潮和白霁对调。
const SWAP = { sui: { zhi: "ran", ran: "zhi" }, ting: { zhi: "ji", ji: "zhi" } };
const NAME = { sui: { "沈知潮": "岳燃", "知潮": "岳燃", "小沈": "小岳", "岳燃": "知潮", "燧": "澜", "澜": "燧" }, ting: { "沈知潮": "白霁", "知潮": "白霁", "小沈": "小白", "白霁": "知潮", "霆": "澜", "澜": "霆" } };
/** 只换名字不够的句子：语气、事实要跟着人走。键是原句 */
const ALT = {
  sui: {
    // 岳燃在机里
    "清干净了。信标在船坞那边。飞过去更快。": "清干净了！信标在船坞那边，飞过去更快！",
    "有东西在替它们干活。": "谁在替它们干活？",
    "……他们告诉我，潮心是挖出来的。": "……他们明明说，潮心是挖出来的。",
    "它在叫我的机体。它认得这块潮心。": "它在叫我的机体？它认得这块潮心！",
    "七座灯站，全是你们先占的。想要，就自己来拿！": "七座灯站，哪座不是你们先占的！想要，就自己来拿！",
    "舷窗是黑的。可是船壳一点弹痕都没有。": "窗户全黑着。可船壳上，一点弹痕都没有啊。",
    "它的动作跟我一模一样。不对……是我的机体，一直在学它。": "它闪的路数跟我一模一样。不对……是我的机体，一直在学它。",
    "……你迟到了。": "……你还知道回来啊！",
    "所以，换成了别人死。": "所以，就换别人去死？",
    // 沈知潮在旁边飞
    "推进器坏了……我退回长明号。剩下的拜托了！": "推进器坏了。我退回长明号，剩下的交给你。",
    "漂亮！这下它们不知道我们在哪。": "干净。它们还不知道我们在哪。",
    "挡在前面的，交给我！知潮，你绕它背后！": "正面我来挡。岳燃，你绕它背后。",
    "信号越来越清楚了。喂，阿汐，你那边——": "信号越来越清楚了。阿汐，你那边——",
    "我看不见你了！干扰太强，我去外面绕——": "看不见你了。干扰太强，我从外面绕——",
    "我回来了！盾归我，冷枪归你！": "我回来了。盾归我，冷枪归你。",
    "小的归我们！那一台，交给你！": "小的我们来清。那一台，交给你。",
    "推进器换好了，我回来了！": "推进器换好了。我回来了。",
    "有大家伙过来了！盾归我！": "有大的过来了。盾归我。",
    "另一台我缠住！": "另一台，我缠住。",
    "我来晚了！先堵哪一个？": "路上被拖住了。先堵哪一个？",
    "喂……那是长明号？不对。长明号在我们后面。": "那是长明号？……不对。长明号在我们后面。",
    "知潮，它在学你！别用同一招！": "岳燃，它在学你。别用同一招。",
    "我的机体最慢，本来就赶不上了嘛。": "我离门最近。我来按。",
    "岳燃。": "知潮！",
    "别那个语气。我只有一个要求：下次见面，给我说清楚，我们到底在替谁打仗。": "别喊。我只有一个要求：下次见面，告诉我，我们到底在替谁打仗。",
    "喂——！我一个人打了半个月，你们倒是来个人啊！": "我一个人守了半个月。门没开过，灯也没灭过。",
    "阿汐都告诉我了。贼就贼吧。先别让它烧到地球，再说怎么还。": "阿汐都告诉我了。账是我们欠的。先别让它烧到地球，再说怎么还。",
    "炉芯露出来了！": "炉芯露出来了。",
    "它盯着我呢！绕后，打喷口！": "它盯着我。绕后，打喷口。", "我顶住它正面，你快去背后！": "正面我顶着，你去背后。", "它转向你了，小心冲撞！": "它转向你了。小心冲撞。",
    "装甲见底了！知潮，过来掩护我一下！": "装甲见底了。岳燃，过来掩护我。", "呼……欠你一次。潮涌的能量分你一半！": "欠你一次。潮涌的能量，分你一半。", "那台打冷枪的交给我来追！": "打冷枪的那台，我来追。",
    // 机库里的闲话
    "七盏灯是一起点的，打头阵倒只让你上。……算了，今天归你。": "七盏灯是一起点的。今天你打头，我跟在后面。",
    "喊了半天，没一架应。那就别客气了。": "叫了半天，没有一架应。那就打吧。",
  },
  ting: {
    // 白霁在机里
    "清干净了。信标在船坞那边。飞过去更快。": "清完了。信标在船坞。飞过去。",
    "它在叫我的机体。它认得这块潮心。": "它在叫我的机体。它认得这块潮心。",
    "七座灯站，全是你们先占的。想要，就自己来拿！": "灯站是你们先占的。想要，自己来拿。",
    "舷窗是黑的。可是船壳一点弹痕都没有。": "舷窗全黑。船壳上没有弹痕。",
    "……你迟到了。": "……太慢了。",
    // 沈知潮在旁边飞
    "中弹，脱离。别回头。": "中弹了，我先脱离。别回头。",
    "三点钟，干扰机。锁不上了，用眼睛。": "三点钟方向，干扰机。锁不上了，用眼睛打。",
  },
};
const RX = /沈知潮|知潮|小沈|岳燃|白霁/g, RM = /[澜燧霆]/g;
/** 说话人和句子按玩家开的机体换好。返回 [谁, 说什么] */
export function voice(unit, who, text) { const s = SWAP[unit]; if (!s) return [who, text]; const v = ALT[unit][text]; return [s[who] || who, v !== undefined ? v : names(unit, text)]; }
/** 日文、英文版：由主程序把 { t, known, lang } 交进来（内核在命令行里跑时没有它）。先翻原句，再换译文里的名字 */
let LOC = null; export const localize = (o) => { LOC = o; };
const JN = { sui: { "沖 知潮": "岳 燃", "知潮": "燃", "沖": "岳", "岳 燃": "沖 知潮", "燃": "知潮", "燧": "瀾", "瀾": "燧" }, ting: { "沖 知潮": "白瀬 霽", "知潮": "霽", "沖": "白瀬", "白瀬 霽": "沖 知潮", "霽": "知潮", "霆": "瀾", "瀾": "霆" } }, JX = /沖 知潮|岳 燃|白瀬 霽|知潮|沖|燃(?![えやしすせ料])|霽|[瀾燧霆]/g;
const EN = { sui: { "Shen Zhichao": "Yue Ran", "Zhichao": "Yue Ran", "Yue Ran": "Zhichao", "Sui": "Lan", "Lan": "Sui" }, ting: { "Shen Zhichao": "Bai Ji", "Zhichao": "Bai Ji", "Bai Ji": "Zhichao", "Ting": "Lan", "Lan": "Ting" } }, EX = /Shen Zhichao|\b(?:Zhichao|Yue Ran|Bai Ji|Lan|Sui|Ting)\b/g;
/** 旁白、任务说明：只换名字。full = 旁白里写全名 */
export function names(unit, text, full) { const n = NAME[unit]; if (LOC && LOC.lang === "en" && n && text) return LOC.t(text).replace(EX, (w) => (EN[unit][w] === "Zhichao" && full ? "Shen Zhichao" : EN[unit][w] || w)); if (LOC && n && text) return LOC.known(LOC.t(text).replace(JX, (w) => JN[unit][w] || w)); return n && text ? text.replace(RX, (w) => (n[w] === "知潮" && full ? "沈知潮" : n[w] || w)).replace(RM, (w) => n[w] || w) : text; }
/** 自检用：替换表里的原句必须都还在剧本里 */
export const altKeys = () => [...new Set(Object.values(ALT).flatMap((t) => Object.keys(t)))];
