/*
 * 《潮心防线》主线 · 七章
 *
 * 四十年前海水漫上来，旧城沉了。灯塔下面的潮汐能量核心「潮心」让一条街的人活了下来——灯塔却在那一夜灭了，再没亮过。
 * 四十年后，港底的东西醒了。它没有身体，借生锈的清淤机、填海机当手脚，一路朝灯塔挖过来。它叫「蚀」，它要的是潮心：
 * 有了潮心，它就能点亮信标，把族群叫到地球上来。
 * 真相：灯塔的光从来不是给船看的，是照着它、让它睡着的。那一夜电只够一样东西——老灯把电给了人，关了灯。
 * 结局：整条街自愿熄灯，把潮心全部给了灯塔。灯亮了，蚀动不了；驾驶员砍下最后一刀。天亮了。
 *
 * 每章 = 若干阶段（生成器）。失败后从当前阶段重来。K = 编排工具（见 makeKit）。
 */
import * as THREE from "three";
import { t as tr } from "./i18n.js";
const V = THREE.Vector3, PI = Math.PI, R = Math.random;
export const POI = { lamp: [70, 56, 300], pumps: [[300, -90], [335, 15], [306, 80]], relays: [[-300, -95], [-385, 35], [-295, 150]], serpent: [-210, -300, 110], maw: [0, -400] };

export function makeKit(G, hud) {
  const pl = G.pl, K = {
    G, say: (w, t) => G.say(w, t), goal: (a, b) => hud.goal(a, b), tut: (k) => hud.tut(k), wait: function* (n) { yield n; },
    /** 连续台词，等说完 */
    *talk(L) { for (const [w, t0] of L) { const t = tr(t0); G.say(w, t); yield 1.5 + t.length * 0.105; } },
    /** 刷怪：type, 数量, {d 距离, a 相对镜头角度, w 扇面宽, at:[x,z], y, goal, elite, gap} */
    spawn(type, n = 1, o = {}) { for (let i = 0; i < n; i++) G.later(i * (o.gap ?? 0.35), () => { if (G.mode !== "play") return; const u = n > 1 ? i / (n - 1) - 0.5 : 0, c = o.at || [pl.p.x, pl.p.z], a = o.at ? (i / n) * 6.283 + R() : G.cam.yaw + (o.a || 0) + u * (o.w ?? 1.3), d = o.at ? (o.r ?? 26) : (o.d ?? (type === "crab" || type === "limu" ? 125 : 175)), q = new V(c[0] + Math.sin(a) * d, 0, c[1] + Math.cos(a) * d), l = Math.hypot(q.x, q.z); if (l > G.R - 25) q.multiplyScalar((G.R - 25) / l); const fly = type === "jelly" || type === "ray"; if (!fly) G.world.push(q, 9, 2); const y = fly ? o.y ?? 48 + R() * 25 : type === "crab" ? -5 : 0, f = G.spawn(type, q.x, y, q.z, Math.atan2(pl.p.x - q.x, pl.p.z - q.z), { elite: o.elite }); if (o.goal) f.goal = o.goal; if (!fly) { G.fx.splash(new V(q.x, 0, q.z), 2.2); G.sfx("slam", q, 0.8); } }); K.pend = G.time + n * (o.gap ?? 0.35) + 0.1; },
    pend: 0,
    /** 等到剩下不超过 n 个敌人 */
    *clear(n = 0, tmax = 1e9) { let t = 0; while (G.time < K.pend || (G.alive().length > n && t < tmax)) { t += G.dt || 0.03; yield 0; } },
    /** 走到路标 */
    *reach(x, z, r, label) { G.way = { x, z, r, label }; while (Math.hypot(pl.p.x - x, pl.p.z - z) > r) yield 0; G.way = null; G.sfx("ui", null, 0.6); },
    *boss(type, x, z, opt) { G.bossIntro(type, x, z, opt || {}); while (!G.boss || !G.boss.gone_) yield 0; G.boss = null; },
    heal(k = 0.4, why = "无人机投送：装甲修复") { pl.hp = Math.min(pl.max, pl.hp + pl.max * k); hud.toast(why); G.sfx("heal", null, 0.8); },
    support: (w, n) => G.support(w, n),
  };
  return K;
}
/** 不是自己在开的那两位里，挑一位来说话 / 支援 */
const mate = (G, i = 0) => ["zhi", "ran", "ji"].filter((p) => p !== G.U.pilot.id && (p !== "ji" || G.chap >= 4) && (p !== "ran" || G.chap >= 2))[i] || "xi";

export const CHAPTERS = [
  {
    id: 1, no: "第一章", title: "起潮", en: "RISING TIDE", place: "旧城 · 灯塔街外沿", time: "05:40", threat: 1, start: [0, -62, 0], grade: "dusk", music: "battle", par: 260, foes: ["jelly", "crab", "urchin"],
    text: ["海水漫上来四十年了。灯塔底下的「潮心」还在转，靠它，灯塔街的两千多人有电、有热水、有干的地板。", "今天凌晨，旧城里报废多年的清淤机自己站了起来，排着队往灯塔走。没有人在驾驶它们。", "你是潮汐机关的驾驶员。别让它们过街口。"],
    goals: ["击落哨母", "击退锈蟹", "弄清是谁在操纵它们"],
    stages: [
      function* (K) {
        const G = K.G; K.goal("拦住哨母", "击落空中的无人机"); K.tut("move"); yield* K.talk([["xi", "落点确认，机体正常。前面就是旧城，它们正往灯塔街去。"]]);
        K.spawn("jelly", 4, { w: 1.4 }); K.tut("aim"); K.say("xi", "四台哨母，正前方！橙光变亮就是要开火，往侧面闪。"); yield* K.clear();
        yield 1; K.goal("清理街口", "刺胆会滚过来自爆，提前打掉"); K.say("deng", "水面有东西在滚。老港口的浮雷……这玩意儿也能动？"); K.spawn("urchin", 5, { w: 1.6, d: 120 }); yield* K.clear(1); K.spawn("jelly", 3, { a: 0.8 }); yield* K.clear();
      },
      function* (K) {
        K.heal(0.3); K.goal("击退锈蟹", "躲开红圈，贴近用刀"); K.tut("melee"); K.say("xi", "水下有大家伙，锈蟹！红圈是它的落弹点。"); K.spawn("crab", 2, { w: 1.1 }); yield 7; K.spawn("jelly", 2, { a: 2.4 }); yield* K.clear(); yield 1.2;
        K.goal("最后一批", "带头的那台不一样"); K.say("deng", "带头那台，眼睛怎么是那个颜色……小心点。"); K.spawn("crab", 1, { elite: true, d: 110 }); K.spawn("urchin", 4, { w: 2, d: 130 }); yield* K.clear();
        yield* K.talk([["xi", "拆开看过了。它的控制舱里没有程序，只有一个信号，一直在重复。"], ["deng", "……什么信号。"], ["xi", "翻译不出来。不过它每重复一次，就朝灯塔偏一度。"]]);
      },
    ],
    after: [["ran", "二号机的岳燃，报到！下回打架叫上我，光看着憋得慌。"], ["zhi", "下回就是明天。"]], unlockText: "贰号机「燧」加入",
  },
  {
    id: 2, no: "第二章", title: "海堤", en: "THE SEAWALL", place: "东岸 · 三号泵站", time: "13:15", threat: 2, start: [235, 15, 1.57], grade: "noon", music: "battle", par: 300, foes: ["jelly", "crab", "urchin", "ray"], unlock: "charge",
    text: ["它们换了路。海堤上的三座泵站一停，海水一夜之间就能把灯塔街再淹一遍。", "敌人会直接冲着泵站去。守住它们，至少保住两座。"],
    goals: ["保护三座泵站", "撑过三轮进攻"],
    stages: [
      function* (K) {
        const G = K.G, P = POI.pumps.map(([x, z], i) => G.addAsset(x, z, { name: "泵站 " + "ABC"[i], r: 9, h: 13, hp: 1500 })); G.needAssets = 2; K.goal("守住泵站", "红色目标正在攻击泵站"); K.tut("charge");
        yield* K.talk([["xi", "三座泵站都在转。它们从海里来，分三轮。"], ["ran", "一个人守三座？行，跑快点就行。"]]);
        K.spawn("urchin", 5, { at: [390, -80], r: 30, goal: P[0] }); K.spawn("jelly", 3, { at: [400, 10], r: 40, goal: P[1] }); yield* K.clear(1, 60); yield 1.5;
        K.say("xi", "第二轮，南北两头同时来！"); K.spawn("crab", 1, { at: [385, -110], goal: P[0] }); K.spawn("crab", 1, { at: [385, 140], goal: P[2] }); K.spawn("urchin", 4, { at: [400, 120], r: 30, goal: P[2] }); yield 10; K.spawn("ray", 2, { at: [430, 20], r: 60, y: 45 }); K.say("xi", "剪鳐，速度很快！看水面上那条红线，别站在线上。"); yield* K.clear(1, 80); K.heal(0.35); yield 1;
        K.goal("最后一轮", "全都来了"); K.say(mate(G), "我在后面，数到三，趴下。"); K.support(mate(G), 4); K.spawn("crab", 2, { at: [395, 10], goal: P[1] }); K.spawn("urchin", 7, { at: [410, 40], r: 45, goal: P[1], gap: 0.5 }); K.spawn("ray", 3, { at: [430, -60], r: 60, y: 48 }); yield 14; K.support(mate(G), 4); K.spawn("jelly", 4, { at: [420, 90], r: 40, goal: P[2] }); yield* K.clear(); 
        yield* K.talk([["xi", "潮水退下去了。泵站还在转。"], ["deng", "它知道哪里疼就往哪里打。机器不会这么想。"]]);
      },
    ],
    after: [["deng", "旧城东边有台填海机，比这条街岁数都大。它刚刚也醒了。"], ["xi", "掘海者……那台机器有二十七米高。"]],
  },
  {
    id: 3, no: "第三章", title: "掘海者", en: "THE DREDGER", place: "旧城中心", time: "18:52", threat: 3, start: [0, -62, 0], grade: "dusk", music: "battle", par: 330, foes: ["jelly", "crab", "limu", "boss"], unlock: "skill",
    text: ["掘海者。四十年前，就是它替这座城市填的海。现在它掉过头来，要把灯塔连地基一起挖走。", "它的装甲正面打不动。每次出完大招，两侧的冷却炉会亮——那是唯一的机会。"],
    goals: ["突破盾鲎的护卫", "击毁掘海者"],
    stages: [
      function* (K) {
        K.goal("突破护卫", "盾鲎正面打不穿，绕到背后"); K.tut("skill"); K.say("xi", "前面是盾鲎，正面装甲太厚了。绕过去，打它背上的炉心。"); K.spawn("limu", 1, { d: 110 }); K.spawn("jelly", 3, { a: 1.2, w: 1 }); yield* K.clear(1); K.spawn("limu", 1, { d: 120, a: -0.8 }); K.spawn("crab", 1, { a: 0.9 }); yield* K.clear(); K.heal(0.5); yield* K.talk([["deng", "脚底下在震。它来了。"]]);
      },
      function* (K) { K.G.music("boss"); K.heal(1, ""); yield* K.boss("boss", 20, 40); },
      function* (K) { K.G.music("calm"); yield 0.8; yield* K.talk([["shi", "……把……心……还来……"], ["ran", "等等，谁在说话？你们听见没有？"], ["xi", "不是无线电。是所有频道，同时。"], ["shi", "四十年……光……不见了……我……醒了……"], ["deng", "……回来。都先回来。"]]); },
    ],
    after: [["ji", "三号机，白霁。刚调来的。……海好讨厌。"], ["ran", "你一个开机甲的怕水？"], ["ji", "所以我飞得快。"]], unlockText: "叁号机「霆」加入",
  },
  {
    id: 4, no: "第四章", title: "沉城", en: "SUNKEN CITY", place: "西区 · 沉没的闹市", time: "03:20", threat: 3, start: [-225, -240, -0.48], grade: "fog", music: "battle", par: 380, foes: ["jelly", "crab", "ray", "limu", "pylon"], unlock: "guard",
    text: ["它会说话。它叫自己「蚀」。阿汐想知道声音从哪里来，得重启西区三座旧中继塔来定位。", "西区已经长满了它的东西：缚潮塔会用光束锁定你。光束停下不动的那一刻，就是它要开火了。"],
    goals: ["重启三座中继塔", "拔掉缚潮塔"],
    stages: [
      function* (K) {
        const G = K.G; K.tut("guard"); K.goal("重启中继塔", "站进光圈，直到进度充满"); K.say("xi", "雾很大。跟着光柱走，站在塔下，剩下的我来。"); const [a] = POI.relays; const z = G.addZone(a[0], a[1], { name: "中继塔 一", T: 10 }); G.way = { x: a[0], z: a[1], label: "中继塔 一" }; while (Math.hypot(G.pl.p.x - a[0], G.pl.p.z - a[1]) > 70) yield 0; K.spawn("ray", 2, {}); K.spawn("jelly", 3, { at: a, r: 60 }); while (!z.done) yield 0; G.way = null; yield* K.clear(1);
        yield* K.talk([["xi", "一号塔上线。有回音了，在港口方向，很深。"]]);
      },
      function* (K) {
        const G = K.G, [, b] = POI.relays; K.heal(0.3); K.goal("拔掉缚潮塔", "花瓣张开时打镜头"); G.way = { x: b[0], z: b[1] - 60, label: "缚潮塔" }; G.spawn("pylon", b[0] + 8, 0, b[1] - 62, 0); K.say(mate(G), "看见那座塔了吗？它一直在盯着你。"); yield 4; K.spawn("crab", 2, { at: [b[0], b[1]], r: 40 }); yield* K.clear(); G.way = null;
        const z = G.addZone(b[0], b[1], { name: "中继塔 二", T: 12 }); G.way = { x: b[0], z: b[1], label: "中继塔 二" }; K.goal("重启中继塔", "圈里有敌人时进度会停"); while (z.t < 3) yield 0; K.spawn("limu", 1, { d: 90 }); K.spawn("urchin", 6, { w: 3, d: 100 }); while (!z.done) yield 0; G.way = null; yield* K.clear(); 
        yield* K.talk([["shi", "灯塔……你们叫它……灯塔……"], ["shi", "它是……锁。"], ["xi", "锁？老灯，它在说什么？"], ["deng", "…………"]]);
      },
      function* (K) {
        const G = K.G, [, , c] = POI.relays; K.heal(0.35); G.spawn("pylon", c[0] - 62, 0, c[1] + 6, 0); G.spawn("pylon", c[0] + 34, 0, c[1] - 66, 0); const z = G.addZone(c[0], c[1], { name: "中继塔 三", T: 14 }); G.way = { x: c[0], z: c[1], label: "中继塔 三" }; K.goal("最后一座", "两座缚潮塔交叉封锁"); while (Math.hypot(G.pl.p.x - c[0], G.pl.p.z - c[1]) > 110) yield 0; K.spawn("ray", 3, {}); while (!z.done) { yield 0; if (z.t > 5 && !z.s) { z.s = 1; K.support(mate(G, 1), 4); K.spawn("crab", 2, { at: c, r: 60, elite: true }); K.spawn("jelly", 4, { at: c, r: 70 }); } } G.way = null; yield* K.clear();
        yield* K.talk([["xi", "三座塔都亮了。找到了，旧港海底，直径……九十米？"], ["deng", "孩子们。四十年前那盏灯，是我关的。"], ["deng", "那束光照着港底的东西，它才睡得着。涨潮那晚，电只够一样：灯，或者人。"], ["zhi", "……你选了人。"], ["deng", "我选了人。它从那天起，就开始醒了。"]]);
      },
    ],
    after: [["xi", "旧港那边的水面抬起来了。有什么东西，浮出来了。"], ["ji", "那就趁它还没站稳。"]],
  },
  {
    id: 5, no: "第五章", title: "潜蛟", en: "THE SERPENT", place: "西南外海", time: "21:07", threat: 4, start: [-195, -225, 3.3], grade: "storm", music: "boss", par: 330, foes: ["ray", "urchin", "eel", "maw"], unlock: "finisher", maw: true,
    text: ["去旧港的水路上，一百米长的输泥管道活了过来，像一条蛟龙，在外海转圈。", "它潜下去的时候，看水面的泡沫；它张嘴的时候，打它的喉咙；身上鼓起来的冷却罐也能打爆。"],
    goals: ["清出水路", "击沉潜蛟"],
    stages: [
      function* (K) { K.tut("finisher"); K.goal("清出水路", "暴雨，能见度很低"); K.say("ji", "下雨，还全是水。我今天状态特别差。"); K.spawn("ray", 3, {}); K.spawn("urchin", 6, { w: 1.8, d: 120 }); yield* K.clear(1); K.spawn("ray", 2, { elite: true, a: 0.6 }); yield* K.clear(); K.heal(0.5); yield* K.talk([["xi", "声呐上有东西，很长……它在绕着你转。"]]); },
      function* (K) { K.heal(1, ""); yield* K.boss("eel", -210, -330, { arena: POI.serpent }); },
      function* (K) { K.G.music("calm"); yield* K.talk([["shi", "你们……把身体……一个一个……打碎……"], ["shi", "没关系。整个海底……都是我的身体。"], ["ran", "它话变多了啊。"], ["xi", "它在学。每打一次，就更像人一点。"]]); },
    ],
    after: [["deng", "我把灯塔的旧线路翻出来了。灯芯还是好的，缺的是电。"], ["zhi", "要多少？"], ["deng", "全部。整个潮心。"]],
  },
  {
    id: 6, no: "第六章", title: "旧港", en: "OLD HARBOUR", place: "旧港 · 蚀的外壳", time: "02:44", threat: 5, start: [0, -200, 3.14], grade: "night", music: "battle", par: 380, foes: ["jelly", "crab", "ray", "limu", "urchin", "pylon", "boss", "maw"], unlock: "awaken", maw: true,
    text: ["那就是「蚀」的本体。四十年前落进港口的陨石，把沉在海底的整座挖泥平台长成了自己的骨头。", "四座缚潮塔供着它的护盾。它在充能，要用潮心的频率叫它的族群来。拔掉塔，把路打开。"],
    goals: ["摧毁四座缚潮塔", "击退它的守卫"],
    stages: [
      function* (K) {
        const G = K.G; K.tut("awaken"); K.goal("摧毁缚潮塔", "剩余 4 座"); K.say("ran", "我的妈呀，那么大一个，我们打那个？"); yield 1; const T = [[-92, -262], [96, -268], [-150, -345], [150, -350]].map(([x, z]) => G.spawn("pylon", x, 0, z, 0)); let n = 4, t = 0, w = 0;
        while (true) { const a = T.filter((f) => f.on && !f.dead); if (a.length !== n) { n = a.length; K.goal("摧毁缚潮塔", `剩余 ${n} 座`); if (n === 3) { K.say("xi", "护盾在掉！继续！"); K.heal(0.25); } if (n === 2) { K.say(mate(G), "左右都是，我替你压住一边！"); K.support(mate(G), 5); K.heal(0.35); } if (n === 1) { K.say("shi", "不要……靠近……"); K.heal(0.3); } } if (!n) break; let b = a[0]; for (const f of a) if (f.p.distanceTo(G.pl.p) < b.p.distanceTo(G.pl.p)) b = f; G.way = { x: b.p.x, z: b.p.z, label: "缚潮塔" }; t += G.dt || 0.03; if (t > 4 && G.alive().length - n < 2 && w < 5) { t = -6; const W = [["ray", 2], ["crab", 2], ["limu", 1], ["urchin", 6], ["jelly", 4]][w++]; K.spawn(W[0], W[1], { elite: w === 2 }); } yield 0; } G.way = null; yield* K.clear(); K.heal(0.5);
      },
      function* (K) { K.G.music("boss"); K.heal(1, ""); yield* K.talk([["xi", "等等，海底又有一台站起来了。这个外形……"], ["ran", "掘海者？那台不是拆了吗？"], ["shi", "零件……我有很多。"]]); yield* K.boss("boss", 0, -250, { elite: true, hpK: 0.75, name: "掘海者·复" }); },
      function* (K) { K.G.music("calm"); yield* K.talk([["xi", "护盾没了。旧港的路开了。"], ["shi", "信标……快好了。它们……听得见……"], ["deng", "回来吃口热的。天亮之前，我们去把这事了了。"]]); },
    ],
    after: [["ji", "我以前觉得，大人的事跟我没关系。"], ["ran", "现在呢？"], ["ji", "现在想看看那盏灯。"]],
  },
  {
    id: 7, no: "终章", title: "归墟", en: "THE LAST LIGHT", place: "旧港中心", time: "04:58", threat: 5, start: [0, -235, 3.14], grade: "night", music: "final", par: 420, foes: ["urchin", "jelly", "ray", "maw"], maw: true, final: true,
    text: ["老灯把线路全部接回了灯塔。只要街上所有的电都让出来，灯就能亮。", "可是灯一亮，整条街的水泵、暖气、病房都会停。亮多久，就黑多久。", "先把它逼到绝路，让它没有余力。剩下的，交给灯。"],
    goals: ["击败「蚀」的母体", "等灯亮起来"],
    stages: [
      function* (K) { K.goal("最后一段路", "它知道你来了"); K.spawn("ray", 3, {}); K.spawn("urchin", 6, { w: 1.6, d: 90 }); yield* K.talk([["deng", "灯芯装好了。还差最后一根线。"], ["zhi", "灯会亮的。我说的。"]]); yield* K.clear(1, 50); K.heal(0.4); yield* K.clear(0, 20); },
      function* (K) { K.heal(1, ""); yield* K.boss("maw", 0, -400); },
    ],
    after: [],
  },
];

/** 无尽模式：夜巡 */
export function* endless(K) {
  const G = K.G; let w = 0; K.goal("夜巡", "能撑几波算几波"); yield 1.5;
  while (true) {
    w++; G.waveN = w; G.hard = 1 + w * 0.05; hudBig(G, `第 ${w} 波`); const pts = 3 + w * 1.6, pool = [["jelly", 1], ["urchin", 0.6], ["ray", 1.6], ["crab", 2.2], ["limu", 3.4]].slice(0, Math.min(5, 2 + Math.floor(w / 2))); let p = pts, a = 0; const m = {}; while (p > 0.5) { const [t, c] = pool[Math.floor(R() * pool.length)]; if ((m[t] || 0) >= 7) { p -= 0.5; continue; } m[t] = (m[t] || 0) + 1; p -= c; } for (const t in m) K.spawn(t, m[t], { a: (a += 1.3), w: 1.4, elite: w > 5 && R() < 0.3 });
    if (w % 5 === 0) { yield 3; G.music("boss"); yield* K.boss("boss", G.pl.p.x * 0.4, G.pl.p.z * 0.4 + 30, { hpK: 0.45 + w * 0.05 }); G.music("battle"); } yield* K.clear(); K.heal(0.22, "装甲修复 +22%"); yield 2.4;
  }
}
const hudBig = (G, a) => G.big(a, "夜巡");

/** 结局 */
export const ENDING = {
  lines: [
    { who: "xi", text: "信标熄了。它不说话了。" }, { who: "ran", text: "……赢了？我们赢了？" }, { who: "ji", text: "嗯。天要亮了。" },
    { who: "deng", text: "街上的电还没恢复。可是没有一个人进屋。" }, { who: "deng", text: "他们都在堤上站着，看灯。" },
    { who: "zhi", text: "我小时候问过你，灯塔为什么不亮。" }, { who: "deng", text: "我说，等潮水退了就亮。" }, { who: "zhi", text: "潮水没退。" }, { who: "deng", text: "是啊。可是灯亮了。" },
  ],
  credits: [["故事 · 设计", "潮汐机关"], ["壹号机 澜", "沈知潮"], ["贰号机 燧", "岳燃"], ["叁号机 霆", "白霁"], ["通信", "阿汐"], ["灯塔看守", "老灯"], ["机体 · 城市 · 音乐", "全部原创制作"], ["角色底模", "VRoid Project 示例模型"], ["字体", "思源宋体（OFL）"], ["引擎", "three.js（MIT）"], ["驾驶员", "你"]],
  final: { title: "天亮了", sub: "潮心防线 · 完" },
};
