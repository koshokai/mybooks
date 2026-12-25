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
import { SHADE } from "./rival.js";
import { t as tr } from "./i18n.js";
import { SITES } from "./far.js";
import * as gear from "./gear.js";
const V = THREE.Vector3, PI = Math.PI, R = Math.random;
export const POI = { lamp: [70, 56, 300], pumps: [[300, -90], [335, 15], [306, 80]], relays: [[-300, -95], [-385, 35], [-295, 150]], serpent: [-210, -300, 110], maw: [0, -400] };

export function makeKit(G, hud) {
  const pl = G.pl, K = {
    G, say: (w, t) => G.say(w, t), goal: (a, b) => hud.goal(a, b), tut: (k) => hud.tut(k), wait: function* (n) { yield n; },
    /** 连续台词，等说完 */
    *talk(L) { for (const [w, t0] of L) { const t = tr(t0); G.say(w, t); yield 1.5 + t.length * 0.105; } },
    /** 刷怪：type, 数量, {d 距离, a 相对镜头角度, w 扇面宽, at:[x,z], y, goal, elite, gap} */
    spawn(type, n = 1, o = {}) { if (n > 1 && type !== "limu") n = Math.min(9, Math.round(n * (type === "crab" ? (G.mass + 1) / 2 : G.mass))); for (let i = 0; i < n; i++) G.later(i * (o.gap ?? 0.35), () => { if (G.mode !== "play") return; const u = n > 1 ? i / (n - 1) - 0.5 : 0, c = o.at || [pl.p.x, pl.p.z], a = o.at ? (i / n) * 6.283 + R() : G.cam.yaw + (o.a || 0) + u * (o.w ?? 1.3), d = o.at ? (o.r ?? 26) : (o.d ?? (type === "wing" ? 300 : type === "crab" || type === "limu" ? 125 : 175)), q = new V(c[0] + Math.sin(a) * d, 0, c[1] + Math.cos(a) * d), l = Math.hypot(q.x, q.z); if (l > G.R - 25 && type !== "wing") q.multiplyScalar((G.R - 25) / l); const fly = type === "jelly" || type === "ray" || type === "wing"; if (!fly) G.world.push(q, 9, 2); const y = fly ? o.y ?? (type === "wing" ? Math.max(70, pl.p.y) + R() * 40 : 48 + R() * 25) : type === "crab" ? -5 : 0, f = G.spawn(type, q.x, y, q.z, Math.atan2(pl.p.x - q.x, pl.p.z - q.z), { elite: o.elite }); if (o.goal) f.goal = o.goal; if (!fly) { G.fx.splash(new V(q.x, 0, q.z), 2.2); G.sfx("slam", q, 0.8); } }); K.pend = G.time + n * (o.gap ?? 0.35) + 0.1; },
    pend: 0,
    /** 等到剩下不超过 n 个敌人 */
    *clear(n = 0, tmax = 1e9) { let t = 0; while (G.time < K.pend || (G.heavy().length > n && t < tmax)) { t += G.dt || 0.03; yield 0; } },
    /** 战场热度：飞鳞数量、炮火强度（见 heat.js） */
    heat: (n, g) => G.heat.set(n, g), cool: () => G.heat.cool(), pack: (n, from) => G.heat.pack(Math.round(n * G.mass), from),
    /** 击落一定数量的飞鳞 */
    *kills(n, label) { n = Math.round(n * G.mass); const k0 = G.heat.kills; let last = -1; K.goal(label, tr("击落飞鳞") + ` 0 / ${n}`); const s = document.querySelector("#goal span"); while (true) { const k = Math.min(n, G.heat.kills - k0); if (k !== last) { last = k; if (s && s.isConnected) document.querySelector("#goal span").textContent = tr("击落飞鳞") + ` ${k} / ${n}`; } if (k >= n) return; yield 0; } },
    /** 突围：顶着炮火冲到路标 */
    *run(x, z, r, label, n, g) { G.heat.set(n, g); yield* K.reach(x, z, r, label); },
    /** 追击：信使沿路线逃跑，打下来返回 true，跑掉返回 false */
    *chase(label, path, o = {}) { const a = Math.atan2(path[0][0] - pl.p.x, path[0][1] - pl.p.z), f = G.spawn("ray", pl.p.x + Math.sin(a) * 60, 24, pl.p.z + Math.cos(a) * 60, a, { flee: path, elite: true, hpK: o.hpK || 1.5 }), w = { x: 0, z: 0, label }; f.prio = 1; G.sfx("screech", f.p, 1); hud.warn("别让它跑了 —— 按住推进追上去"); while (f.on && !f.dead && !f.esc) { w.x = f.p.x; w.z = f.p.z; G.way = w; yield 0; } G.way = null; return !f.esc; },
    /** 走到路标 */
    *reach(x, z, r, label) { G.way = { x, z, r, label }; while (Math.hypot(pl.p.x - x, pl.p.z - z) > r) yield 0; G.way = null; G.sfx("ui", null, 0.6); },
    *boss(type, x, z, opt) { G.bossIntro(type, x, z, opt || {}); let t = 0, h = 0; const [n = 7, g = 0.3] = opt && opt.heat || []; while (!G.boss || !G.boss.gone_) { const b = G.boss; if (G.mode === "play" && b && b.on && !b.dead) { t += G.dt || 0.03; const w = b.pinned ? 3 : t < 9 ? 0 : b.phase >= 2 ? 2 : 1; if (w !== h) { h = w; if (w === 3 || !w) G.heat.cool(); else G.heat.set(n * (w === 2 ? 1.5 : 1), g * (w === 2 ? 1.8 : 1)); } } yield 0; } G.heat.cool(); G.boss = null; },
    /** 同级机体：kit lan / sui / ting；intro = [标题, 副标题] 时有登场镜头。打完才继续 */
    *rival(kit, o = {}) { const L = Array.isArray(kit) ? kit : [kit], F = L.map((k, i) => { const a = G.cam.yaw + (o.a || 0) + (i - (L.length - 1) / 2) * 0.9, q = new V(pl.p.x + Math.sin(a) * (o.d || 90), 0, pl.p.z + Math.cos(a) * (o.d || 90)), l = Math.hypot(q.x, q.z); if (l > G.R - 40) q.multiplyScalar((G.R - 40) / l); G.world.push(q, 14, 2); return G.spawn("rival", q.x, 70 + i * 20, q.z, a + PI, { kit: k, hpK: o.hpK || 1, elite: o.elite, name: o.name }); }); G.rival = F[0]; if (o.intro) { yield 0; G.rivalIntro(F[0], ...o.intro); yield 0; while (G.mode !== "play") yield 0; } else { G.sfx("alarm", null, 0.6); G.sfx("alien", null, 0.7); hud.warn("同级机体接近"); } if (o.goal) K.goal(...o.goal); while (true) { const A = F.filter((f) => f.on && !f.dead && f.type === "rival"); if (!A.length) break; if (!A.includes(G.rival)) { G.rival = A[0]; } yield 0; } G.rival = null; yield 1; },
    heal(k = 0.4, why = "无人机投送：装甲修复") { pl.hp = Math.min(pl.max, pl.hp + pl.max * k); hud.toast(why); G.sfx("heal", null, 0.8); },
    support: (w, n) => G.support(w, n),
  };
  return K;
}
/** 不是自己在开的那两位里，挑一位来说话 / 支援 */
const mate = (G, i = 0) => ["zhi", "ran", "ji"].filter((p) => p !== G.U.pilot.id && (p !== "ji" || G.chap >= 4) && (p !== "ran" || G.chap >= 2))[i] || "xi";

export const CHAPTERS = [
  {
    id: 1, no: "第一章", title: "起潮", en: "RISING TIDE", place: "旧城 · 灯塔街外沿", time: "05:40", threat: 2, start: [0, -62, 0], planet: "sea", music: "battle", par: 260, foes: ["jelly", "crab", "urchin", "ray", "wing"],
    text: ["海水漫上来四十年了。灯塔底下的「潮心」还在转，靠它，灯塔街的两千多人有电、有热水、有干的地板。", "今天凌晨，旧城里报废多年的清淤机自己站了起来，排着队往灯塔走。没有人在驾驶它们。", "你是潮汐机关的驾驶员。别让它们过街口。"],
    goals: ["拦住机群", "击退锈蟹", "追上逃跑的信使"],
    stages: [
      function* (K) {
        K.tut("move"); K.heat(9, 0); K.pack(9, "front"); K.say("xi", "落点确认——来了！正面，一整群！别站着，动起来！"); K.goal("拦住机群", "一枪一架，推进能直接撞碎"); yield 5; K.tut("aim"); K.spawn("jelly", 3, { w: 1.4 }); yield* K.kills(32, "拦住机群"); K.heat(12, 0.8); K.say("deng", "听声音……是炮。有人在外海朝我们开炮！"); K.say("xi", "红圈是落点！炮弹追着你打，一直跑就追不上！"); K.spawn("urchin", 6, { w: 1.6, d: 110 }); yield 5; K.spawn("jelly", 4, { a: 0.8 }); K.goal("穿过炮火", "清掉哨母和刺胆"); yield* K.clear(1); K.pack(9, "back"); K.spawn("urchin", 6, { a: 2.6, w: 1.6, d: 110 }); yield* K.clear();
      },
      function* (K) {
        K.heal(0.3); K.goal("击退锈蟹", "它会贴着水面冲过来，横着闪"); K.tut("mis"); K.heat(10, 0.5); K.say("xi", "水下有大家伙，锈蟹！它一趴低就是要冲过来。"); K.spawn("crab", 3, { w: 1.8, d: 100 }); yield 8; K.pack(9, "back"); K.say("xi", "背后也有！"); K.tut("melee"); K.spawn("jelly", 4, { a: 2.4 }); yield* K.clear(1); K.heal(0.25);
        K.goal("最后一批", "带头的那台不一样"); K.say("deng", "带头那台，眼睛怎么是那个颜色……小心点。"); K.heat(15, 1.1); K.spawn("crab", 1, { elite: true, d: 100 }); K.spawn("crab", 2, { d: 110, a: 1.2, w: 2 }); K.spawn("jelly", 3, { a: -1.2 }); K.spawn("urchin", 6, { w: 2.4, d: 110 }); yield* K.clear();
      },
      function* (K) {
        K.heal(0.4); K.goal("追上信使", "它在往外海逃，别让它把消息带回去"); K.heat(6, 0.4); K.tut("jet"); K.say("xi", "有一架掉头跑了！变形，飞过去追！"); K.G.later(9, () => { if (K.G.mode !== "play" || K.G.chap !== 1) return; K.say("ran", "后面！有战机咬住你了！甩开它，咬回去！"); K.spawn("wing", 2, { a: 2.8, d: 260 }); }); const ok = yield* K.chase("信使", [[70, -190], [-90, -290], [-270, -220], [-330, -40], [-220, 110], [-30, 150], [150, 60], [230, -130], [330, -290]]); K.heat(6, 0); K.goal("击落蚀翼", "绕到它们背后，按住射击"); K.spawn("wing", 2, { a: 0.6 }); yield* K.clear(0, 70); K.cool(); yield 1.2;
        if (ok) yield* K.talk([["xi", "拆开看过了。它的控制舱里没有程序，只有一个信号，一直在重复。"], ["deng", "……什么信号。"], ["xi", "翻译不出来。不过它每重复一次，就朝灯塔偏一度。"]]);
        else yield* K.talk([["xi", "……跑掉了。不过我录下了它的信号，一直在重复同一段。"], ["deng", "……什么信号。"], ["xi", "翻译不出来。不过它每重复一次，就朝灯塔偏一度。"]]);
      },
    ],
    after: [["ran", "二号机的岳燃，报到！下回打架叫上我，光看着憋得慌。"], ["zhi", "下回就是明天。"]], unlockText: "贰号机「燧」加入",
  },
  {
    id: 2, no: "第二章", title: "海堤", en: "THE SEAWALL", place: "东岸 · 三号泵站", time: "13:15", threat: 2, start: [235, 15, 1.57], planet: "dunes", music: "battle", par: 400, foes: ["jelly", "crab", "urchin", "ray", "wing", "rival"], unlock: "charge",
    text: ["它们换了路。海堤上的三座泵站一停，海水一夜之间就能把灯塔街再淹一遍。", "敌人会直接冲着泵站去。守住它们，至少保住两座。"],
    goals: ["保护三座泵站", "撑过三轮进攻", "击败来历不明的机体"],
    stages: [
      function* (K) {
        const G = K.G, P = POI.pumps.map(([x, z], i) => G.addAsset(x, z, { name: "泵站 " + "ABC"[i], r: 9, h: 13, hp: 4600 })); G.needAssets = 2; K.goal("守住泵站", "哪根光柱变红，就去救哪座"); K.tut("charge");
        yield* K.talk([["xi", "三座泵站都在转。它们从海里来，分三轮。"], ["ran", "一个人守三座？行，跑快点就行。"]]); K.heat(9, 0.35); K.say("xi", "第一轮冲着 A 和 B 来！看光柱，变红的那座先去救！");
        K.spawn("urchin", 6, { at: [390, -80], r: 30, goal: P[0] }); K.spawn("jelly", 4, { at: [400, 10], r: 40, goal: P[1] }); yield 8; K.pack(8, "back"); yield* K.clear(1, 60); K.heal(0.2); K.heat(11, 0.6);
        K.say("deng", "没人打它的时候，你站旁边，泵站自己会修。"); K.say("xi", "第二轮，南北两头同时来！守 A 和 C！"); K.spawn("crab", 1, { at: [385, -110], goal: P[0] }); K.spawn("crab", 1, { at: [385, 140], goal: P[2] }); K.spawn("urchin", 4, { at: [400, 120], r: 30, goal: P[2] }); yield 7; K.spawn("ray", 3, { at: [430, 20], r: 60, y: 45 }); K.say("xi", "剪鳐，速度很快！看水面上那条红线，别站在线上。"); yield* K.clear(1, 80); K.heal(0.35);
        K.goal("最后一轮", "主力冲着泵站 B 去了"); K.heat(14, 1); K.say(mate(G), "我在后面，数到三，趴下。"); K.support(mate(G), 4); K.spawn("crab", 2, { at: [395, 10], goal: P[1] }); K.spawn("urchin", 7, { at: [410, 40], r: 45, goal: P[1], gap: 0.5 }); K.spawn("ray", 3, { at: [430, -60], r: 60, y: 48 }); yield 14; K.support(mate(G), 4); K.spawn("jelly", 4, { at: [420, 90], r: 40, goal: P[2] }); yield* K.clear(1, 90); K.heal(0.3);
        K.goal("夺回泵芯", "信使叼走了泵芯，追上去打下来"); K.heat(12, 1); K.say("xi", "泵芯被叼走了！没有它，泵站撑不过今晚——追！"); const ok = yield* K.chase("信使", [[250, -170], [120, -280], [-70, -230], [-170, -80], [-60, 60], [90, 170], [270, 210], [390, 80], [420, -120]], { hpK: 2 }); if (!ok) { G.assets.forEach((q) => { q.hp *= 0.5; }); K.say("deng", "……跑了。先用备用的顶着，撑不了太久。"); } K.cool(); yield 1.4;
        yield* K.talk([["xi", "潮水退下去了。泵站还在转。"], ["deng", "它知道哪里疼就往哪里打。机器不会这么想。"]]);
      },
      function* (K) {
        K.G.assets.length = 0; K.heal(1, ""); K.G.music("boss"); K.say("xi", "等一下，还有一个反应，很快。……这个信号，是我们自己的机体？"); yield 3.2;
        yield* K.rival("lan", { hpK: 0.85, intro: ["蚀影", "和「澜」一模一样的机体"], goal: ["击败蚀影", "它会冲刺、会连斩、会变成飞机，和你一样"] }); K.G.music("calm");
        yield* K.talk([["ran", "它……跟一号机长得一样？连出刀都一样。"], ["xi", "驾驶舱打开了。里面是空的，座椅上长满了那种红色的东西。"], ["zhi", "它在学我们。"]]);
      },
    ],
    after: [["deng", "旧城东边有台填海机，比这条街岁数都大。它刚刚也醒了。"], ["xi", "掘海者……那台机器有二十七米高。"]],
  },
  {
    id: 3, no: "第三章", title: "掘海者", en: "THE DREDGER", place: "旧城中心", time: "18:52", threat: 3, start: [0, -62, 0], planet: "lava", music: "battle", par: 330, foes: ["jelly", "crab", "limu", "urchin", "boss", "wing"], unlock: "skill",
    text: ["掘海者。四十年前，就是它替这座城市填的海。现在它掉过头来，要把灯塔连地基一起挖走。", "它的装甲正面打不动。每次出完大招，两侧的冷却炉会亮——那是唯一的机会。"],
    goals: ["突破盾鲎的护卫", "击毁掘海者"],
    stages: [
      function* (K) {
        K.goal("突破护卫", "盾鲎正面打不穿，绕到背后"); K.tut("skill"); K.heat(10, 0.6); K.say("xi", "前面是盾鲎，正面装甲太厚了。绕过去，打它背上的炉心。"); K.spawn("limu", 1, { d: 95 }); K.spawn("jelly", 4, { a: 1.2, w: 1 }); yield* K.clear(1); K.heal(0.35);
        K.goal("冲出炮击区", "别停，一口气冲过去"); K.say("ran", "整片海都在朝你开火！跑！往东边那个口子跑！"); K.pack(10, "back"); yield* K.run(225, -60, 26, "突破口", 15, 2); K.pack(10, "back"); K.say("xi", "前面还有一段，别回头！"); yield* K.run(222, -172, 24, "突破口", 17, 2.4); K.heal(0.25); K.heat(11, 0.7); K.goal("清掉守军", "它们堵在前面"); K.spawn("wing", 2, { a: 0.4 }); K.spawn("limu", 1, { d: 100, a: -0.6 }); K.spawn("crab", 2, { a: 0.7, w: 1.4, d: 90 }); K.spawn("urchin", 5, { w: 3, d: 90 }); yield* K.clear(); K.cool(); K.heal(0.5); yield* K.talk([["deng", "脚底下在震。它来了。"]]);
      },
      function* (K) { K.G.music("boss"); K.heal(1, ""); yield* K.boss("boss", 20, 40, { heat: [9, 0.45], hpK: 1.5 }); },
      function* (K) { K.G.music("calm"); yield 0.8; yield* K.talk([["shi", "……把……心……还来……"], ["ran", "等等，谁在说话？你们听见没有？"], ["xi", "不是无线电。是所有频道，同时。"], ["shi", "四十年……光……不见了……我……醒了……"], ["deng", "……回来。都先回来。"]]); },
    ],
    after: [["ji", "三号机，白霁。刚调来的。……海好讨厌。"], ["ran", "你一个开机甲的怕水？"], ["ji", "所以我飞得快。"]], unlockText: "叁号机「霆」加入",
  },
  {
    id: 4, no: "第四章", title: "沉城", en: "SUNKEN CITY", place: "西区 · 沉没的闹市", time: "03:20", threat: 3, start: [-225, -240, -0.48], planet: "crystal", music: "battle", par: 450, foes: ["jelly", "crab", "ray", "limu", "pylon", "wing", "rival.sui"], unlock: "guard",
    text: ["它会说话。它叫自己「蚀」。阿汐想知道声音从哪里来，得重启西区三座旧中继塔来定位。", "西区已经长满了它的东西：缚潮塔会用光束锁定你。光束停下不动的那一刻，就是它要开火了。"],
    goals: ["重启三座中继塔", "拔掉缚潮塔", "击败第二台蚀影"],
    stages: [
      function* (K) {
        const G = K.G; K.tut("guard"); K.goal("重启中继塔", "站进光圈，直到进度充满"); K.heat(8, 0.4); K.say("xi", "雾很大。跟着光柱走，站在塔下，剩下的我来。"); const [a] = POI.relays; const z = G.addZone(a[0], a[1], { name: "中继塔 一", T: 10 }); G.way = { x: a[0], z: a[1], label: "中继塔 一" }; while (Math.hypot(G.pl.p.x - a[0], G.pl.p.z - a[1]) > 70) yield 0; K.heat(11, 0.5); K.spawn("ray", 2, {}); K.spawn("jelly", 4, { at: a, r: 60 }); while (!z.done) yield 0; G.way = null; yield* K.clear(1); K.cool(); yield 1;
        yield* K.talk([["xi", "一号塔上线。有回音了，在港口方向，很深。"]]);
      },
      function* (K) {
        const G = K.G, [, b] = POI.relays; K.heal(0.3); K.heat(11, 0.8); K.pack(8, "back"); K.goal("拔掉缚潮塔", "花瓣张开时打镜头"); G.way = { x: b[0], z: b[1] - 60, label: "缚潮塔" }; G.spawn("pylon", b[0] + 8, 0, b[1] - 62, 0); K.say(mate(G), "看见那座塔了吗？它一直在盯着你。"); yield 4; K.spawn("crab", 2, { at: [b[0], b[1]], r: 40 }); yield* K.clear(); G.way = null;
        const z = G.addZone(b[0], b[1], { name: "中继塔 二", T: 12 }); G.way = { x: b[0], z: b[1], label: "中继塔 二" }; K.goal("重启中继塔", "圈里有敌人时进度会停"); while (z.t < 3) yield 0; K.spawn("limu", 1, { d: 90 }); K.spawn("urchin", 6, { w: 3, d: 100 }); K.heat(13, 0.6); while (!z.done) yield 0; G.way = null; yield* K.clear(); K.cool(); yield 1;
        yield* K.talk([["shi", "灯塔……你们叫它……灯塔……"], ["shi", "它是……锁。"], ["xi", "锁？老灯，它在说什么？"], ["deng", "…………"]]);
      },
      function* (K) {
        const G = K.G, [, , c] = POI.relays; K.heal(0.35); G.spawn("pylon", c[0] - 62, 0, c[1] + 6, 0); G.spawn("pylon", c[0] + 34, 0, c[1] - 66, 0); const z = G.addZone(c[0], c[1], { name: "中继塔 三", T: 14 }); G.way = { x: c[0], z: c[1], label: "中继塔 三" }; K.goal("最后一座", "两座缚潮塔交叉封锁"); K.heat(13, 1.1); K.pack(8, "back"); while (Math.hypot(G.pl.p.x - c[0], G.pl.p.z - c[1]) > 110) yield 0; K.spawn("ray", 3, {}); while (!z.done) { yield 0; if (z.t > 5 && !z.s) { z.s = 1; K.support(mate(G, 1), 4); K.spawn("crab", 2, { at: c, r: 60, elite: true }); K.spawn("jelly", 4, { at: c, r: 70 }); } } G.way = null; yield* K.clear(); K.cool(); yield 1.4;
        K.heal(0.6); K.say("ran", "雾里那个大块头……喂，那是我的机体！"); yield 2.4; yield* K.rival("sui", { hpK: 0.85, intro: ["蚀影 · 燧", "雾里走出来的重炮机"], goal: ["击败蚀影 · 燧", "炮火很重，贴上去打，或者从天上打"] }); yield 0.8;
        yield* K.talk([["xi", "三座塔都亮了。找到了，旧港海底，直径……九十米？"], ["deng", "孩子们。四十年前那盏灯，是我关的。"], ["deng", "那束光照着港底的东西，它才睡得着。涨潮那晚，电只够一样：灯，或者人。"], ["zhi", "……你选了人。"], ["deng", "我选了人。它从那天起，就开始醒了。"]]);
      },
    ],
    after: [["xi", "旧港那边的水面抬起来了。有什么东西，浮出来了。"], ["ji", "那就趁它还没站稳。"]],
  },
  {
    id: 5, no: "第五章", title: "潜蛟", en: "THE SERPENT", place: "西南外海", time: "21:07", threat: 4, start: [-195, -225, 3.3], planet: "ice", music: "boss", par: 420, foes: ["ray", "urchin", "eel", "maw", "wing", "rival.ting"], unlock: "finisher", maw: true,
    text: ["去旧港的水路上，一百米长的输泥管道活了过来，像一条蛟龙，在外海转圈。", "它潜下去的时候，看水面的泡沫；它张嘴的时候，打它的喉咙；身上鼓起来的冷却罐也能打爆。"],
    goals: ["赢下空战", "清出水路", "击沉潜蛟"],
    stages: [
      function* (K) { K.tut("finisher"); K.goal("夺回天空", "变形升空，把蚀翼打下来"); K.tut("jet"); K.say("ji", "下雨，还全是水。……上天吧，天上没有水坑。"); K.heat(6, 0.3); K.spawn("wing", 4, { w: 1.4 }); yield 6; yield* K.clear(1, 80); K.spawn("wing", 3, { a: 2.6 }); K.say("xi", "六点钟方向又来三架！"); yield* K.clear(1, 80); K.heal(0.3); K.goal("清出水路", "暴雨，能见度很低"); K.heat(11, 0.7); K.spawn("ray", 3, {}); K.spawn("urchin", 7, { w: 1.8, d: 110 }); yield* K.clear(1); K.heal(0.3); K.goal("追上信使", "它要去叫醒什么东西"); K.heat(12, 1); K.say("xi", "又是信使！别让它钻进深水区！"); yield* K.chase("信使", [[-300, -330], [-390, -190], [-300, -60], [-140, -90], [-60, -230], [-150, -370], [-250, -400]], { hpK: 2 }); K.heat(11, 0.6); K.spawn("ray", 2, { elite: true, a: 0.6 }); yield* K.clear(); K.cool(); K.heal(0.6); K.say("ji", "……有人在用我的飞法。真难看。"); yield 2; yield* K.rival("ting", { hpK: 0.95, intro: ["蚀影 · 霆", "最快的那一台，也被学去了"], goal: ["击败蚀影 · 霆", "它快，但是很脆，用导弹逼它躲"] }); K.heal(0.5); yield* K.talk([["xi", "声呐上有东西，很长……它在绕着你转。"]]); },
      function* (K) { K.heal(1, ""); yield* K.boss("eel", -210, -330, { arena: POI.serpent, heat: [6, 0.25] }); },
      function* (K) { K.G.music("calm"); yield* K.talk([["shi", "你们……把身体……一个一个……打碎……"], ["shi", "没关系。整个海底……都是我的身体。"], ["ran", "它话变多了啊。"], ["xi", "它在学。每打一次，就更像人一点。"]]); },
    ],
    after: [["deng", "我把灯塔的旧线路翻出来了。灯芯还是好的，缺的是电。"], ["zhi", "要多少？"], ["deng", "全部。整个潮心。"]],
  },
  {
    id: 6, no: "第六章", title: "旧港", en: "OLD HARBOUR", place: "旧港 · 蚀的外壳", time: "02:44", threat: 5, start: [0, -200, 3.14], planet: "wreck", music: "battle", par: 480, foes: ["jelly", "crab", "ray", "limu", "urchin", "pylon", "boss", "maw", "wing", "rival", "rival.sui", "rival.ting"], unlock: "awaken", maw: true,
    text: ["那就是「蚀」的本体。四十年前落进港口的陨石，把沉在海底的整座挖泥平台长成了自己的骨头。", "四座缚潮塔供着它的护盾。它在充能，要用潮心的频率叫它的族群来。拔掉塔，把路打开。"],
    goals: ["摧毁四座缚潮塔", "击退它的守卫"],
    stages: [
      function* (K) {
        const G = K.G; K.tut("awaken"); K.goal("摧毁缚潮塔", "剩余 4 座"); K.heat(14, 1.2); K.pack(10, "front"); K.say("ran", "我的妈呀，那么大一个，我们打那个？"); const T = [[-92, -262], [96, -268], [-150, -345], [150, -350]].map(([x, z]) => G.spawn("pylon", x, 0, z, 0)); let n = 4, t = 0, w = 0;
        while (true) { const a = T.filter((f) => f.on && !f.dead); if (a.length !== n) { n = a.length; K.goal("摧毁缚潮塔", `剩余 ${n} 座`); if (n === 3) { K.say("xi", "护盾在掉！继续！"); K.heal(0.25); } if (n === 2) { K.say(mate(G), "左右都是，我替你压住一边！"); K.support(mate(G), 5); K.heal(0.35); } if (n === 1) { K.say("shi", "不要……靠近……"); K.heal(0.3); } } if (!n) break; let b = a[0]; for (const f of a) if (f.p.distanceTo(G.pl.p) < b.p.distanceTo(G.pl.p)) b = f; G.way = { x: b.p.x, z: b.p.z, label: "缚潮塔" }; t += G.dt || 0.03; if (t > 4 && G.heavy().length - n < 2 && w < 6) { t = -3; const W = [["wing", 3], ["crab", 2], ["limu", 2], ["wing", 3], ["jelly", 5], ["crab", 2]][w++]; K.spawn(W[0], W[1], { elite: w === 2 }); } yield 0; } G.way = null; yield* K.clear(); K.cool(); K.heal(0.6);
        K.say("shi", "零件……我有很多。"); yield 1.6; yield* K.rival(["ting", "sui"], { hpK: 0.6, d: 110, goal: ["两台蚀影", "先打掉脆的那台，别让它们夹住你"] });
      },
      function* (K) { K.G.music("boss"); K.heal(1, ""); yield* K.talk([["xi", "等等，海底又有一台站起来了。这个外形……"], ["ran", "掘海者？那台不是拆了吗？"], ["shi", "坏掉的……再长出来……就好。"]]); yield* K.boss("boss", 0, -250, { elite: true, hpK: 0.75, name: "掘海者·复", heat: [10, 0.6] }); },
      function* (K) { K.G.music("calm"); yield* K.talk([["xi", "护盾没了。旧港的路开了。"], ["shi", "信标……快好了。它们……听得见……"], ["deng", "回来吃口热的。天亮之前，我们去把这事了了。"]]); },
    ],
    after: [["ji", "我以前觉得，大人的事跟我没关系。"], ["ran", "现在呢？"], ["ji", "现在想看看那盏灯。"]],
  },
  {
    id: 7, no: "终章", title: "归墟", en: "THE LAST LIGHT", place: "旧港中心", time: "04:58", threat: 5, start: [0, -235, 3.14], planet: "rift", music: "final", par: 480, foes: ["urchin", "jelly", "ray", "maw", "wing", "rival", "rival.sui", "rival.ting"], maw: true, final: true,
    text: ["老灯把线路全部接回了灯塔。只要街上所有的电都让出来，灯就能亮。", "可是灯一亮，整条街的水泵、暖气、病房都会停。亮多久，就黑多久。", "先把它逼到绝路，让它没有余力。剩下的，交给灯。"],
    goals: ["击败「蚀」的母体", "等灯亮起来"],
    stages: [
      function* (K) { K.goal("最后一段路", "它知道你来了"); K.heat(18, 1.8); K.pack(12, "front"); K.spawn("ray", 3, {}); K.spawn("urchin", 7, { w: 1.6, d: 90 }); yield* K.talk([["deng", "灯芯装好了。还差最后一根线。"], ["zhi", "灯会亮的。我说的。"]]); yield* K.kills(50, "杀出一条路"); K.heal(0.4); K.spawn("wing", 4, {}); K.pack(10, "back"); yield* K.clear(0, 60); K.cool(); K.heal(0.6); yield 1; K.say("shi", "你……为什么……不肯……变成我……"); yield 2; yield* K.rival(K.G.U.model, { hpK: 1.15, elite: true, name: "蚀影 · 你", intro: ["蚀影 · 你", "它学会了你的一切"], goal: ["打败自己", "它会的，你都会；你会的，它还没学完"] }); K.heal(0.5); },
      function* (K) { K.heal(1, ""); yield* K.boss("maw", 0, -400, { heat: [8, 0.35], hpK: 0.8 }); },
    ],
    after: [],
  },
];

/** 无尽模式：夜巡 */
export function* endless(K) {
  const G = K.G; let w = 0; K.goal("夜巡", "能撑几波算几波"); yield 1.5;
  while (true) {
    w++; G.waveN = w; G.loot.lv = Math.max(G.loot.lv, 3 + Math.floor(w / 2)); gear.seen(G.loot.lv); G.hard = 1 + w * 0.05; hudBig(G, `第 ${w} 波`); K.heat(7 + w * 1.4, Math.min(2.4, 0.2 + w * 0.14)); K.pack(5 + Math.min(7, w), ["front", "back", "sky", "sea"][w % 4]);
    if (w % 5 === 0) { yield 3; K.cool(); G.music("boss"); yield* K.boss("boss", G.pl.p.x * 0.4, G.pl.p.z * 0.4 + 30, { hpK: 0.45 + w * 0.05, heat: [6 + w * 0.6, 0.3 + w * 0.04] }); G.music("battle"); }
    else if (w % 5 === 4) { const L = ["lan", "sui", "ting"].filter((k) => G.models[SHADE[k]]); yield 2; yield* K.rival(w > 9 ? [L[w % L.length], L[(w + 1) % L.length]] : L[Math.floor(R() * L.length)], { hpK: 0.55 + w * 0.05, elite: w > 12, goal: ["击败蚀影", "掉落更好的装备"] }); K.goal("夜巡", "能撑几波算几波"); }
    else if (w % 5 === 3) { K.goal("追上信使", "打下来有额外装甲"); const a = R() * 6.28, P = []; for (let i = 0; i < 8; i++) P.push([Math.sin(a + i * 0.8) * (210 + (i % 3) * 70), Math.cos(a + i * 0.8) * (210 + (i % 3) * 70)]); if (yield* K.chase("信使", P, { hpK: 1.2 + w * 0.08 })) K.heal(0.3); K.goal("夜巡", "能撑几波算几波"); }
    else { let p = 4 + w * 2, a = 0; const pool = [["jelly", 1], ["urchin", 0.6], ["wing", 1.5], ["ray", 1.6], ["crab", 2.2], ["limu", 3.4]].slice(0, Math.min(6, 2 + Math.floor(w / 1.6))), m = {}; while (p > 0.5) { const [t, c] = pool[Math.floor(R() * pool.length)]; if ((m[t] || 0) >= (t === "limu" ? 3 : 6)) { p -= 0.5; continue; } m[t] = (m[t] || 0) + 1; p -= c; } for (const t in m) K.spawn(t, m[t], { a: (a += 1.3), w: 1.4, elite: w > 5 && R() < 0.3 }); yield* K.clear(); }
    K.heal(0.22, "装甲修复 +22%"); yield 1.6;
  }
}
/** 开放海域：八处遗迹是据点，天上有战机编队和悬赏王牌，海面漂着补给箱。没有终点，想走就走 */
const ACES = [["断桥之鬼", "lan"], ["赤尾", "ting"], ["守夜人", "sui"], ["猎潮者", "lan"], ["哑雷", "ting"], ["沉锚", "sui"], ["第八盏灯", "lan"], ["回声", "ting"]];
export function* openSea(K) {
  const G = K.G, pl = G.pl, fx = G.fx, S = SITES.map((s) => ({ ...s, label: s.name, st: 0, L: [], t: 0 })), P = []; let t = 0, ev = 16, dg = 0, ace = null, an = 0, beep = 0, lastEv = -1; const lv0 = G.loot.lv, dist = (o) => Math.hypot(o.x - pl.p.x, o.z - pl.p.z), water = (x, z, r = 12) => { const q = new V(x, 0, z); G.world.push(q, r, 2); return q; };
  G.cleared = G.aces = 0; G.marks = S; K.goal("远海漫游", "橙色标记是据点，光柱是补给箱。想去哪就去哪"); K.tut("jet"); K.heat(4, 0); yield 1; K.say("xi", "外面我都标好了，八处遗迹。变形飞过去最快。"); G.later(9, () => G.mode === "play" && K.say("deng", "……四十年没人去过那么远了。看见什么，回来讲给我听。"));
  const put = (type, x, y, z, o = {}) => { const f = G.spawn(type, x, y, z, Math.atan2(pl.p.x - x, pl.p.z - z), o); return f; };
  /** 据点守军 */
  const guard = (s) => { s.st = 1; s.L = []; const n = Math.min(4, 1 + Math.floor(dg / 2)), add = (type, k, r0, y, o) => { for (let i = 0; i < k; i++) { const a = (i / k) * 6.283 + R(), q = y ? new V(s.x + Math.sin(a) * r0, y + R() * 20, s.z + Math.cos(a) * r0) : water(s.x + Math.sin(a) * r0, s.z + Math.cos(a) * r0); s.L.push(put(type, q.x, q.y, q.z, o)); } }; add("pylon", s.nest ? 3 : 1, s.nest ? 120 : 40); add("wing", 1 + n, s.r, 90); add(["crab", "limu", "ray", "urchin"][s.id.length % 4], ["crab", "limu"][s.id.length % 4] ? 2 : 3, s.r * 0.7); add("jelly", 3, s.r * 0.6, 50); if (s.nest) { add("rival", 1, 90, 60, { kit: "ting", hpK: 0.7 }); add("rival", 1, 70, 60, { kit: "sui", hpK: 0.7 }); } G.sfx("horn", null, 0.8); G.big(s.name, s.nest ? "蚀的老巢 · 非常危险" : "蚀的据点", 1); K.goal(s.name, "清掉守军，打开补给舱"); K.pack(6, "front"); };
  const reward = (s) => { s.st = 2; s.t = 260; G.cleared++; dg += s.nest ? 2 : 0.7; const p = new V(pl.p.x, pl.p.y + 9, pl.p.z).addScaledVector(new V(Math.sin(pl.body), 0, Math.cos(pl.body)), 40); G.loot.lv = lv0 + Math.floor(dg); gear.seen(G.loot.lv); G.heat.coins(p, 8, 14 * (4 + G.loot.lv)); for (let i = 0; i < (s.nest ? 4 : 2); i++) G.loot.drop(p, gear.roll(G.loot.lv, 1.6, s.nest ? (i ? 1 : 2) : i ? 0 : 1)); hudBig2(G, "据点清空", `${G.cleared} / 8`); G.sfx("clear", null, 0.8); K.heal(0.35, "补给舱打开：装甲修复"); if (G.cleared === 8) { K.say("deng", "八处都亮了绿灯。……这片海，好久没这么安静了。"); G.loot.drop(p, gear.roll(G.loot.lv + 2, 1, 3)); } else if (G.cleared === 1) K.say("xi", "这里清干净了。过一阵子它们还会回来的，趁现在。"); };
  const EV = [
    () => { const n = 2 + Math.min(4, Math.floor(1 + dg * 0.6)); K.say(mate(G), "战机编队，冲着你来的！"); G.sfx("alarm", null, 0.4); K.spawn("wing", n, { a: R() * 6.28, w: 0.7, d: 800 }); },
    () => { const k = ACES[an++ % ACES.length]; if (!G.models[SHADE[k[1]]]) return; const a = R() * 6.28, d = 420; ace = put("rival", pl.p.x + Math.sin(a) * d, Math.max(80, pl.p.y), pl.p.z + Math.cos(a) * d, { kit: k[1], name: k[0], hpK: 0.75 + dg * 0.08, elite: dg > 5 }); G.rival = ace; G.sfx("alien", null, 0.9); G.big(k[0], "悬赏王牌 · 正在猎杀你", 1); K.say("xi", "同级机体，高速接近。它是专门来找你的。"); },
    () => { const a = R() * 6.28, d = 420 + R() * 420; let x = pl.p.x + Math.sin(a) * d, z = pl.p.z + Math.cos(a) * d; const l = Math.hypot(x, z); if (l > 1900) { x *= 1900 / l; z *= 1900 / l; } const q = water(x, z, 16); P.push({ x: q.x, y: 420, z: q.z, t: 0, label: "补给箱", st: 0 }); G.marks = [...S, ...P]; hudToast(G, "补给箱坠落 —— 光柱的位置"); G.sfx("mission", null, 0.6); },
    () => { K.say("xi", "海面下有一大群东西，避不开了！"); K.pack(12, "sea"); K.pack(8, "back"); if (!pl.jet) K.spawn("crab", 2, { d: 110 }); },
  ];
  while (true) {
    const dt = G.dt || 0.03; t += dt; ev -= dt; let near = null, nd = 1e9;
    for (const s of S) { const d = dist(s); if (s.st === 0 && d < 900) guard(s); if (s.st === 1) { s.L = s.L.filter((f) => f.on && !f.dead); if (!s.L.length) reward(s); else if (d > 1900) { for (const f of s.L) f.gone(); s.st = 0; s.L = []; } } if (s.st === 2 && (s.t -= dt) <= 0 && d > 1100) s.st = 0; if (s.st !== 2 && d < nd) { nd = d; near = s; } }
    for (let i = P.length - 1; i >= 0; i--) { const q = P[i], d = dist(q); q.t += dt; if (q.y > 3) { q.y = Math.max(3, q.y - dt * 90); fx.line(new V(q.x, q.y, q.z), new V(q.x, q.y + 40, q.z), 2, 0.2, 5, 2.6, 0.8); if (q.y <= 3) { fx.splash(new V(q.x, 0, q.z), 3); G.sfx("slam", new V(q.x, 3, q.z), 0.8); } } const u = 0.7 + Math.sin(t * 5) * 0.3; fx.line(new V(q.x, 3, q.z), new V(q.x, 330, q.z), 5, 1.2, 0.9 * u, 0.5 * u, 0.16 * u, 0); crate(fx, q, t); if (d < 26 && pl.p.y < 45) { P.splice(i, 1); G.marks = [...S, ...P]; const p = new V(q.x, 8, q.z); G.heat.coins(p, 6, 10 * (4 + G.loot.lv)); G.loot.drop(p, gear.roll(G.loot.lv, 1.4, 0)); if (R() < 0.5) G.loot.drop(p, gear.roll(G.loot.lv, 1.2, 0)); K.heal(0.2, "补给箱：装甲修复"); G.sfx("unlock", null, 0.7); } else if (q.t > 150) { P.splice(i, 1); G.marks = [...S, ...P]; } }
    if (ace && (!ace.on || ace.dead)) { ace = null; G.rival = null; G.aces++; dg += 0.8; G.loot.coin(300 * (1 + dg * 0.2)); hudBig2(G, "悬赏完成", "王牌已击落"); ev = 26; }
    G.way = near && !ace && !G.heavy().length ? { x: near.x, z: near.z, y: 60, label: near.name, id: near.id } : null;
    if (ev <= 0) { ev = 34 + R() * 22 - Math.min(12, dg * 1.5); if (!ace && G.heavy().length < 7) { let i; do i = Math.floor(R() * EV.length); while (i === lastEv); lastEv = i; EV[i](); } }
    if ((beep -= dt) < 0) { beep = 4; K.heat(4 + Math.min(9, dg * 1.6), pl.jet ? 0 : Math.min(1, dg * 0.16)); G.hard = 1 + dg * 0.045; for (const f of G.heavy()) if (f.type !== "rival" && f.p.distanceTo(pl.p) > 2600) f.gone(); }
    yield 0;
  }
}
const crate = (fx, q, t) => { const s = 5, y = q.y + 2 + Math.sin(t * 2) * 0.5, a = t * 0.5, c = [2.6, 1.4, 0.4], pt = (i, h) => { const b = a + (i * PI) / 2; return new V(q.x + Math.cos(b) * s, y + h, q.z + Math.sin(b) * s); }; for (let i = 0; i < 4; i++) { fx.line(pt(i, 0), pt(i + 1, 0), 0.5, 0.5, ...c); fx.line(pt(i, 7), pt(i + 1, 7), 0.5, 0.5, ...c); fx.line(pt(i, 0), pt(i, 7), 0.5, 0.5, ...c); fx.line(pt(i, 0), pt(i + 1, 7), 0.3, 0.3, ...c); } };
const hudBig2 = (G, a, b) => G.big(a, b, 1), hudToast = (G, s) => G.hud.toast(s, 3);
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
