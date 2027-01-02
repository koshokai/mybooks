/*
 * 三段航路（6–8）和第二段到第五段回声：分段标题、开场白、航行记录、每一段的流程。
 * 流程是生成器：yield 数字 = 等几秒，yield 函数 = 等条件成立。工具函数由 mission.js 传进来。
 * 故事见 ../../世界观.md。
 */
import { Vector3 as V } from "three";
import { SITES, CARRIER } from "./world.js";
import { REC_NEED } from "./acts.js";
import { names } from "./cast.js";

export const STORY = {
  6: { par: [230], stages: [{ title: "护航", sub: "长明号甲板外 · 跳跃充能中" }], opening: [] },
  7: { par: [230], stages: [{ title: "截击", sub: "熔原与晶雾之间的陨石带" }], opening: [] },
  8: { par: [260], stages: [{ title: "穿行", sub: "四十一艘长明号的残骸" }], opening: [] },
  2: { par: [170, 200, 130], stages: [{ title: "黑匣子的航线", sub: "照着上一次的黑匣子飞" }, { title: "第八次的长明号", sub: "四百三十米长，一盏灯都没有" }, { title: "看门的人", sub: "它们守着这艘船，不让我们进去" }], opening: ["第九次出航，第八十三天。", "雷达上出现了另一艘长明号。船号一样，补丁的位置也一样。", "它没有开灯，没有应答。黑匣子还在跳，里面存着它最后一段航线。", "长明号放出三艘救援艇。也许，里面还有人。"] },
  3: { par: [150, 210, 180], stages: [{ title: "雁阵", sub: "四十架无人机，从同一个方向飞来" }, { title: "候潮站", sub: "第四道门外，唯一还能住人的地方" }, { title: "断后", sub: "一艘和长明号一模一样的黑船" }], opening: ["第十七次出航，第五十二天。", "白霁算出了一个结果：只要潮心还在跳，我们就会一直失败下去。", "昨天放出去四十架「夜鹭」无人机，没有一架回来。今天早上，它们一起回来了，炮口朝着我们。", "四百一十二个人，已经撤到候潮站。"] },
  4: { par: [150, 200, 210], stages: [{ title: "来路", sub: "第六道门，就在这条路的尽头" }, { title: "碎星", sub: "这里曾经是一颗行星" }, { title: "重铸场", sub: "蚀在这里造机甲，照着我们的样子" }], opening: ["第二十六次出航，第八十五天。三个人都还活着。", "前五道门都开了。没有一次走得这么远。", "越靠近第六道门，碎石越多。大蚀把这一带的时间搅乱了。", "有些石头，昨天还是一颗行星。"] },
  5: { par: [170, 260, 170], stages: [{ title: "逆潮", sub: "三台机甲，向着原初的蚀" }, { title: "空炉", sub: "第一台机甲留下的残留，长成了这个样子" }, { title: "第七道门", sub: "门后面 · 母星" }], opening: ["第三十八次出航，第八十九天。", "所有的蚀都是从它开始的。老灯叫它「原初」。", "一个人打不过它。两个人也不行。", "这一次，三个人一起上。"] },
};
export { RECS } from "../../js/dex.js"; import { RECS } from "../../js/dex.js";

export function flows(act, c) {
  const { S, P, M, A, e, say, at, rift, pack, clear, siege, courier, later, watch, jets, ran, leave } = c, tmp = new V();
  const site = (x = 0, y = 0, z = 0) => new V(x, y, z).add(SITES[M.i].p), goal = (h, s) => e("goal", { h, s: names(S.unit, s) }), music = (n) => e("music", { n }), tut = (k) => e("tut", { k });
  const foe = (k, d, a = 0, y = 0, x = {}) => { const f = S.spawn(k, at(d, a, y), x); f.quiet = Math.max(f.quiet || 0, 1.4); return f; };
  const towers = (L) => L.map((q) => { const p = site(...q); S.W.push(p, 16); const f = S.spawn("tower", p); f.quiet = 1.5; return f; });
  const ji = () => { const a = A.add("ting", c.behind(280, 90, 40)); a.v.copy(P.F).multiplyScalar(200); a.yaw = P.yaw; S.axes(a); return a; };
  const poi = (p, name) => { S.W.push(p, 14); S.poi = { p, poi: 1, k: 0, name }; e("poiOn", { p }); return () => S.poi.k; };
  const ship = (off = CARRIER.far) => { const p = tmp.copy(SITES[M.i].p).add(off).clone(); A.carrier(p); e("carrier", { p: p.clone() }); return (S.base = { p: p.clone().add(new V(0, 30, 0)), hp: 100, max: 100, name: "长明号", ship: 1 }); };
  const home = () => (S.base = { p: CARRIER.p.clone().add(new V(0, 30, 0)), hp: 100, max: 100, name: "长明号", ship: 1 });
  /** 护送：n 艘小艇沿直线飞 */
  const convoy = (n, from, to, sp, name) => { const d = to.clone().sub(from); return (S.base = { p: from.clone(), hp: 100, max: 100, name, pod: n, dir: d.clone().normalize(), to, sp, len: d.length(), mov: 1 }); };
  /** 航路关的拦路王牌：一上来就很凶，重炮、导弹、变飞机都会 */
  const lord = function* (nm, hp, line, tip) { const f = foe("ace", 320, 0.15, 30, { nm, hp, max: hp, here: 1 }); f.quiet = 3.2; f.inv = 2.6; f.caT = 3.5; e("aceIn", { f }); music(null); yield 1.2; say(...line); yield 2.2; music("boss"); e("intro", { f, big: 1 }); goal("击败「" + nm + "」", tip); tut("ace"); watch(() => f.dead || f.phase === 2, () => { if (!f.dead) { music("final"); say("xi", "它急了！炮会连着打两下！", 2.4); } }); yield () => f.dead; yield clear(); yield 1.2; };
  const here = () => S.base && S.base.p.distanceTo(S.base.to) < 6;

  if (act === 6) return [
    function* () {
      A.carrier(CARRIER.p); music("calm"); e("cat", {}); yield 3; say("xi", "弹射完成。这里没有地面，也没有上下。找不着方向，就回头看长明号。", 4); yield 3.8; home(); say("cap", "长明号开始充能，九十秒后跳往下一颗星球。主炉一开，蚀就会来拦。", 4.2); yield 3.4; jets(2);
      const t0 = S.t, T = 90; watch(() => S.t - t0 > 30, () => say("cap", "充能三成。", 1.8)); watch(() => S.t - t0 > 62, () => say("cap", "充能七成。再撑半分钟。", 2.2));
      goal("护住长明号", "撑到跳跃充能完成。橙色标记的会直扑舰体，先打它们"); music("battle"); pack(8, 330, 0, 0.8); tut("fire"); yield 9; siege(4, 320, 0.8); yield () => S.foes.length <= 3 || S.t - t0 > 24;
      say("deng", "右舷又来一片。它们不急着打你，急着打引擎。", 3); pack(6, 310, -0.6, 0.8); siege(5, 330, 1); tut("mis"); yield () => S.foes.length <= 3 || S.t - t0 > 46; say("xi", "蚀翼。它俯冲的时候别站着。", 2.4); pack(3, 330, 0.4, 0.9, "wing"); pack(4, 300, -0.4, 0.7); tut("dash");
      yield () => S.foes.length <= 3 || S.t - t0 > 64; siege(6, 330, 1.2); pack(5, 310, 0.8, 0.8); say("ran", "最后一股！别让它们贴上甲板！", 2.6); yield () => S.t - t0 > T; yield clear(2);
      yield* lord("破舷", 1500, ["cap", "充能完成——等等，有一台站在航线正中间。它的炮口比我们的舷窗还大。", 3.6], "它的重炮一下能打掉你三分之一的装甲。红线停住就闪，变成飞机就咬住它");
      music("calm"); say("cap", "航线清了。全员回舰。夜航一号，你最后一个上来。", 3.6); yield 3.4; say("zhi", "收到。", 1.4); yield 1.6;
    },
  ];

  if (act === 7) return [
    function* () {
      music("calm"); e("cat", {}); A.carrier(CARRIER.p); yield 3; say("xi", "它就在这片石头里。跟了我们三颗星球，每次都比我们先到。", 3.8); yield 3.6; jets(2); say("ji", "先打护卫。它一跑，变成飞机追。", 2.8); yield 2.2;
      music("battle"); goal("清掉护卫", "石头能挡子弹，也会撞坏你"); pack(7, 320, 0, 0.9); yield clear(2); pack(4, 340, 0.4, 0.9, "wing"); pack(4, 300, -0.5, 0.6); yield clear(1); yield 0.6;
      say("xi", "找到了！信使！它往外跑了！", 2.4); const k = courier(34); goal("截住信使", "变成飞机追上去。贴到 240 米内子弹才打得穿"); tut("jet"); yield () => k.dead; if (k.fledOut) { say("deng", "跑了。它带了人回来，准备接。", 2.6); pack(8, 320, 0, 1.6); pack(2, 340, 1, 1, "wing"); yield clear(1); } else { say("ran", "漂亮！", 1.4); yield 1; }
      say("ji", "还有一台。它们是成对飞的。", 2.4); const q = courier(34); foe("duan", 320, -0.5); pack(4, 310, 0.6, 0.9); goal("截住第二台信使", "拎刀的那台会拦你。举盾弹开，或者甩掉它"); tut("sword"); yield () => q.dead; if (q.fledOut) pack(6, 320, 0, 1.6); yield clear(); yield 0.8;
      yield* lord("断讯", 1650, ["ji", "还有一台。信使是它派的。它会变成飞机，比信使快。", 3.2], "它在飞机和人形之间来回切。变成飞机就借石头甩开，落回人形再还手");
      music("calm"); say("xi", "信号断了。它们不知道我们在哪了。", 3); yield 3; say("deng", "那下一颗星球，总算能比它们先到一步。", 3); yield 2.8;
    },
  ];

  if (act === 8) return [
    function* () {
      music("calm"); e("cat", {}); A.carrier(CARRIER.p); yield 3; say("deng", "四十一艘。每一艘都叫长明号，每一艘都是四百一十二个人。", 4); yield 4; say("xi", "船骨中间有动静。慢一点飞。", 2.6); yield 2; jets(2);
      music("battle"); goal("清出航道", "船骨能挡住狙击的红线。被瞄上就躲到后面"); pack(8, 320, 0, 1); yield clear(2); const y = foe("yuan", 410, 0.5, 60); y.cd = 3; e("intro", { f: y }); say("xi", "红线！有一台在远处瞄你！躲到船骨后面！", 3); tut("cover"); pack(5, 300, -0.5, 0.8); yield () => y.dead; yield 0.8;
      say("ran", "还有一台扛盾的，堵在航道正中间。我来牵住它！", 2.8); ran(); const b = foe("bi", 290, 0); e("intro", { f: b }); goal("打掉守在中间的「壁」", "正面打不穿。岳燃牵住它，你绕到背后打喷口"); tut("flank"); later(6, () => pack(5, 320, 0.7, 0.8)); later(12, () => pack(3, 340, -0.9, 0.9, "wing")); yield () => b.dead; yield clear(); yield 0.8;
      yield* lord("沉锚", 1800, ["deng", "船骨后面那个影子……不是残骸。它一直在这儿等。", 3.2], "船骨能挡住它的重炮。听到锁定声就绕到后面，等它开完火再上");
      music("calm"); say("cap", "航道通了。长明号，全舰降半旗，慢速通过。", 3.4); yield 3.6; say("deng", "……再过几天，就不用他们等了。", 2.4); yield 2.6;
    },
  ];

  if (act === 2) return [
    function* () {
      A.carrier(CARRIER.p); music("calm"); e("cat", {}); yield 3; say("xi", "黑匣子解开了。上一艘长明号……就在前面一千多公里。一个人都没联系上。", 4.2); yield 3.8; jets(2);
      convoy(3, site(0, 10, -190), site(-40, 20, 330), 3.6, "救援艇"); say("cap", "救援艇已经出发。它们没有炮。夜航一号，护送它们过去。", 4.4); goal("护送救援艇", "橙色标记的蜂会扑向小艇。艇走到航线尽头才算安全"); yield 3.6; say("deng", "炉子压低一点。蚀听得见潮心跳。", 2.8); yield 2.4;
      music("battle"); pack(8, 320, 0, 0.9); yield clear(2); siege(6, 330, 1); say("xi", "有几台直接冲着艇去了！", 2.6); foe("yuan", 400, -0.6, 50); pack(4, 300, 0.6, 0.8); yield clear(3);
      say("ji", "霆，到位。右边归我。", 2.4); ji(); rift(370, 0.5, 40); pack(4, 320, 0.5, 1.2); foe("bi", 280, -0.4); foe("duan", 300, 0.6); later(8, () => siege(5, 330, 1.2)); goal("封住蚀隙", "裂口张开的三秒最脆。别让蜂群碰到小艇"); yield clear(1); yield 0.8;
      say("xi", "一台信使，它看见艇了！别让它跑！", 2.8); const k = courier(30); goal("截住信使", "变成飞机追上去"); yield () => k.dead; if (k.fledOut) { say("deng", "跑了。它带了人回来。", 2.4); pack(8, 320, 0, 1.6); pack(2, 340, 1, 1, "wing"); } else say("ji", "干净。", 1.6); yield clear();
      S.base.sp = 60; goal("护送救援艇", "航线清空了，小艇全速通过"); yield here; say("cap", "三艘艇都过去了。前面……雷达上没有东西。用眼睛看。", 3.8); yield 2;
    },
    function* () {
      jets(2); music("calm"); yield 1; say("xi", "……好大。", 2); yield 2.2; say("zhi", "舷窗是黑的。可是船壳一点弹痕都没有。", 3.4); yield 3.2;
      yield poi(site(150, 10, 70), "长明号（第八次） · 右舷闸口"); e("log", {}); say("wan", "第八次，第八十七天。七道门，只开了三道。氧气还剩三天。", 4.6); yield 4.8; say("xi", "是我们身上的潮心。我们一靠近，它们就醒了！", 3); yield 1.2;
      music("battle"); S.base = { p: site(95, -34, 0), hp: 100, max: 100, name: "第八次的长明号" }; goal("守住这艘船", "这艘船没有护罩，也没有炮。先打橙色标记的蜂"); pack(9, 310, 0, 1.4); siege(4, 330, 1.2); foe("duan", 300, -0.5); foe("yuan", 400, 0.8, 60); later(9, () => siege(5, 340, 1.4)); yield clear(1); yield 0.6;
      music("calm"); goal("读取第二段记录", "靠近后按住扫描"); yield poi(site(-70, 60, -60), "长明号（第八次） · 居住舱"); e("log", {}); say("wan", "第八次，第八十九天。全船投了一次票：要不要再来一次。赞成的人里，没有一个知道，这已经是第八次了。", 6); yield 6.2;
      music("battle"); ran(); say("ran", "有大家伙过来了！盾归我！", 2.4); foe("bi", 270, -0.3); foe("bi", 290, 0.6); pack(6, 300, 0, 1.4); later(7, () => { rift(360, 2.4, 40); siege(3, 330, 1.2); }); goal("守住这艘船", "两台「壁」。岳燃牵住一台，你绕背打另一台"); yield clear(); yield 0.8;
      music("calm"); goal("读取最后一段记录", "舰桥在船头"); yield poi(site(110, 60, 205), "长明号（第八次） · 舰桥"); e("log", {}); say("wan", "第八次，第九十天。大家都睡着了。我把灯一盏一盏关了。", 4.8); yield 5; say("wan", "听到这段话的人，要是也叫沈知潮，替我告诉她：不是她的错。", 5); yield 5.2;
      say("xi", "录音的日期……是明天。", 3.4); yield 3.6; say("zhi", "这是老灯的声音。老灯，你什么时候来过这里？", 3.2); yield 3.2; say("deng", "先别问了。外面那两台，动了。", 3); yield 1.6;
    },
    function* () {
      leave(); music(null); yield 1; const x = { hp: 900, max: 900 }, f = S.spawn("ace", at(300, 0.35, 20), x), g = S.spawn("ace", at(320, -0.35, 20), x); f.quiet = 4.5; g.quiet = 7; f.inv = g.inv = 4; e("aceIn", { f }); say("shi", "不许……再……往前。", 3); yield 3; say("zhi", "它们守的不是船。是船里的人。", 3.6); yield 2; music("boss"); e("intro", { f, big: 1 }); goal("击败两台守门机", "一次只会有一台冲过来。盯住刀光那台，弹反它"); later(6, () => { ran(); say("ran", "另一台我缠住！", 2.2); });
      yield () => f.dead || g.dead; music("final"); say("shi", "四百……一十……二。都在。", 3); const r = f.dead ? g : f; later(4, () => { if (!r.dead) { pack(7, 330, 2.6, 1.6); say("yan", "蜂群我们来清，你别分心。", 2.6); jets(3); } }); yield clear(); music(null); yield 1.8;
      say("zhi", "它们要打沉这艘船，一炮就够。它们没有开。", 4); yield 4.4; say("cap", "救援艇靠上去了。四百一十二个铺位。都睡着，再也不会醒了。", 4.6); yield 4.8; music("dawn"); S.allies.forEach((q) => { if (q.role === "sui") { q.out = true; q.t = 0; } }); say("xi", "……二号机没有信号了。刚才那一下，岳燃替你挡了。", 3); yield 3.2; say("zhi", "岳燃？", 2.8); yield 2; e("answer", { p: SITES[1].p.clone(), wake: 1 }); yield 4; say("zhi", "岳燃，回答我！", 3.4); yield 4.4;
    },
  ];

  if (act === 3) return [
    function* () {
      A.carrier(CARRIER.p); home(); music("calm"); e("cat", {}); yield 3; say("yan", "雷达上四十个点。是我们的夜鹭！它们回来了！", 3.6); jets(3); yield 3.6; say("xi", "不对。它们的间距……是进攻编队。", 3); yield 2.4; music("battle"); goal("拦下四十架夜鹭", "它们会雨燕的横滚。用导弹锁，或者等它俯冲时正面打"); pack(10, 340, 0, 1, "drone"); e("tut", { k: "mis" }); yield clear(3);
      say("yan", "它们躲开的方式，是我教的。", 2.8); pack(7, 330, 0.5, 1, "drone"); for (let i = 0; i < 4; i++) S.spawn("drone", at(330, i % 2 ? 1.1 : -1.1, 30), { siege: 1 }); say("cap", "有四架冲着舰来了。它们知道近防炮的死角。", 3); yield clear(3);
      say("deng", "第三队。带队的不是无人机。", 2.4); foe("yuan", 420, 0.3, 60); foe("duan", 300, -0.4); pack(7, 330, -0.4, 1.2, "drone"); yield clear(2); yield 0.4;
      pack(6, 330, 0, 1.6, "drone"); for (let i = 0; i < 4; i++) S.spawn("drone", at(340, i % 2 ? 1.3 : -1.3, 40), { siege: 1 }); foe("bi", 280, 0.2); goal("最后十架", "先拦下冲舰的四架"); yield clear(); yield 1; say("yan", "四十架。全在这里了。口令是对的，发令的是……长明号。", 2.6); yield 2.8; say("cap", "候潮站求援。全船的人都在那里。", 3); yield 1.6;
    },
    function* () {
      jets(2); ji(); say("gang", "这里是候潮站！外环已经丢了两段，人都在里圈！", 3.4); S.base = { p: site(0, 20, 40), hp: 100, max: 100, name: "候潮站" }; yield 2.6; music("battle"); goal("守住候潮站", "它们从两边来。塔身能挡子弹，绕着塔打"); pack(8, 320, 0, 1.4); siege(4, 330, 1.3); foe("bi", 280, 0.5); yield clear(2);
      say("ji", "三点钟，干扰机。锁不上了，用眼睛。", 2.8); foe("jing", 340, 0.7, 40); foe("yuan", 420, -0.7, 60); pack(5, 310, 0, 1.4, "drone"); later(10, () => siege(5, 340, 1.4)); yield clear(1); yield 0.6;
      rift(360, 0.6, 50); rift(380, -1.4, 20); say("gang", "又裂开两道……塔基在晃。这里撑不住了。", 3.2); later(6, () => { ran(); say("ran", "我来晚了！先堵哪一个？", 2.4); }); goal("封住两道裂口", "一道一道来。张开时集中火力，舰炮也能用"); yield clear(1); yield 0.8;
      music("calm"); say("cap", "候潮站，执行撤离。所有人上船。", 3.4); yield 3.4; say("gang", "……还没带上的东西，就不要了。", 2.6); yield 2.4; e("dark", {}); yield 1.6; music("final"); convoy(4, site(0, 60, 60), site(-40, 60, -420), 7, "撤离船队"); say("gang", "四艘船，四百一十二个人。拜托了。", 3); goal("掩护撤离", "船队正在往长明号走。拦下扑过来的一切"); pack(7, 320, 0, 1.6, "drone"); siege(5, 330, 1.2); later(10, () => { foe("duan", 310, 0.8); siege(4, 340, 1.4); }); later(20, () => { pack(5, 320, 1.4, 1, "wing"); siege(4, 340, 1.4); }); yield 24; yield clear(1); S.base.sp = 80; yield here; say("cap", "船队全部靠舰。一个都没少。", 3); yield 1.6;
    },
    function* () {
      leave(); yield 0.6; const a = ran(); music("calm"); say("ran", "喂……那是长明号？不对。长明号在我们后面。", 3.4); yield 3.6; say("cap", "一模一样。连补丁的位置都一样。它是来接人的？", 3.2); yield 2.8; music("battle"); say("xi", "它在瞄我们的引擎！引擎没了，我们就哪儿也去不了了！", 3); towers([[-115, 4, 118], [15, 4, 222], [125, 4, 126], [-20, 4, 106]]); goal("打掉黑船的炮塔", "炮塔亮起一道光就横着闪。打完一轮它会散热，那时最脆"); tut("tower"); pack(6, 300, 0.4, 1.2, "drone"); yield clear(4); pack(4, 320, 2, 1.4, "drone"); foe("bi", 280, -0.4); foe("duan", 300, 0.7); yield clear(); yield 1;
      music("boss"); const f = S.spawn("ace", at(300, 0, 30)); f.quiet = 4; f.inv = 3.5; e("aceIn", { f }); say("shi", "留……下……来。", 3); yield 3; e("intro", { f, big: 1 }); goal("击败黑船的王牌", "它用的是你上一次的打法。换它没见过的"); later(12, () => { if (!f.dead) pack(5, 330, 1.6, 1.4, "drone"); }); watch(() => f.phase === 2, () => { music("final"); say("ran", "知潮，它在学你！别用同一招！", 2.8); later(5, () => { if (!f.dead) { pack(6, 330, -1.6, 1.4, "drone"); jets(3); } }); }); yield () => f.dead; yield clear(); music(null); yield 1.6;
      say("xi", "黑船后面……还有。十一艘。全是长明号。", 3); yield 3.2; say("cap", "白霁，你在主炉旁边做什么？离潮心远一点！", 3.6); yield 3.8; say("ji", "我算过了。只要它还在跳，我们就会一次一次地重来。", 3.2); yield 3.4; say("zhi", "白霁，别动它。", 1.8); yield 2; say("ji", "对不起。这是唯一一个，我没见过结果的答案。", 4.4); yield 4.6; music("dawn"); e("answer", { p: a && !a.gone ? a.p.clone() : site(0, 0, 200), lamp: 1 }); yield 4.4; say("xi", "潮心碎了。……主炉停了。灯，空气，全都停了。", 3.6); yield 4;
    },
  ];

  if (act === 4) return [
    function* () {
      A.carrier(CARRIER.p); music("calm"); e("cat", {}); yield 3.2; say("xi", "前面那颗……是太阳吗？", 2.8); yield 3; say("deng", "以前是。大蚀经过以后，就不是了。", 1.8); yield 2.4; say("zhi", "老灯，第六道门后面是什么？", 3); yield 3; say("ji", "先打仗。前面那几台是看门的。", 3.2); ji(); yield 2.4;
      music("battle"); towers([[90, 40, 60], [-110, 20, 110]]); pack(5, 320, 0, 1.2); foe("duan", 300, 0.3); goal("穿过收光塔", "塔亮起一道光就横着闪。等它散热时再打"); tut("tower"); yield clear(3); foe("yuan", 420, 0.4, 60); foe("yuan", 430, -0.6, 40); pack(3, 330, 1, 1.2, "wing"); say("xi", "两台远星，互相盯着对方的背后。", 2.8); yield clear(1); yield 0.6;
      rift(370, 0.2, 40); foe("jing", 340, -0.5, 30); pack(5, 310, 0.4, 1.2); say("cap", "……我不知道。这条路，我也是第一次走。", 3.2); later(8, () => jets(2)); goal("封住蚀隙", "先拆静噪的天线环，再打裂口"); yield clear(); yield 1; say("zhi", "你说得好像别的路你都走过。", 3); yield 2;
    },
    function* () {
      leave(); music("calm"); yield 1.4; say("xi", "这些石头……断面是一层一层的。这里本来有一颗星球，有人住。", 3.4); yield 3.8; say("ji", "战舰都断了，可是没有弹孔。它们没打过仗。是时间把它们折断的。", 4); yield 4; say("deng", "中间那艘旗舰，还有一点电。", 2.4); goal("去旗舰残骸", "穿过碎片，靠近后按住扫描"); yield poi(site(0, 30, 0), "旗舰残骸 · 发信机"); e("log", {}); say("chao", "……一……二……三……四……", 3.4); yield 3.8; say("xi", "这就是蚀每次进攻前发的脉冲。它在数数。一直数到二十五，然后停住。", 4.2); yield 3.6;
      say("ji", "碎片后面，有塔醒了。", 1.6); music("battle"); towers([[170, 30, 40], [-150, 20, 150], [40, 50, -190], [-170, 40, -90]]); ji(); pack(8, 320, 0, 2); goal("打掉四座收光塔", "用星球碎片和断舰挡子弹。绕出来，趁它散热开火"); yield clear(5); foe("bi", 280, 0.4); foe("jing", 330, -0.6, 30); foe("duan", 310, 1.2); pack(3, 320, 2, 1.4); yield clear(3); foe("yuan", 400, 0.8, 80); foe("yuan", 400, -0.8, 80); pack(3, 330, 1.6, 1.2, "wing"); yield clear(); yield 1;
      music("calm"); say("zhi", "二十五。我们是第几次来，它就数到几。", 4.6); yield 4.8; say("xi", "那……我们是第二十六次？", 4.4); yield 4.6; e("city", { k: 0.10 }); say("deng", "…………先打仗。回去，我告诉你们。", 3.4); yield 3.4;
    },
    function* () {
      jets(2); say("cap", "前方有四十个潮心信号。它们在那里造机甲。", 3.4); yield 3; music("battle"); towers([[190, 80, 0], [-150, 80, 115], [-150, 80, -115]]); foe("bi", 280, 0); foe("yuan", 420, 0.3, 60); foe("jing", 350, -0.4, 40); goal("攻入重铸场", "三台精英互相配合。先拆静噪，再绕背打壁，最后追远星"); later(3, () => { ji(); say("ji", "静噪给我。", 1.8); }); yield clear(3); rift(360, 0.5, 40); foe("duan", 300, 0.5); foe("duan", 310, -0.6); pack(3, 320, 0, 1.6); yield clear(1); yield 1;
      music(null); yield 1; const f = S.spawn("ace", at(300, 0, 20), { hp: 2100, max: 2100 }); f.quiet = 4.5; f.inv = 4; e("aceIn", { f }); say("shi", "那是……我的……刀。", 3); yield 3.2; say("zhi", "它的动作跟我一模一样。不对……是我，跟它一模一样。", 3); yield 1.6; music("boss"); e("intro", { f, big: 1 }); goal("击败你自己", "它的每一招都是你用过的。弹反它的突进"); watch(() => f.phase === 2, () => { music("final"); say("shi", "别……去。", 3); later(3.4, () => say("xi", "知潮，它一直在瞄你的推进器。它不想让你过去！", 3)); later(6, () => { if (!f.dead) { pack(7, 330, 2, 1.6); jets(3); } }); }); yield () => f.dead; yield clear(); music(null); yield 1.8;
      say("zhi", "它最后没有打我。它把刀放下了。", 2.6); yield 3; say("ji", "……第六道门，开了。", 2); yield 2.2; music("dawn"); say("deng", "门那边有东西。很大。它一直抱着第七道门。", 3.4); e("answer", {}); e("city", { k: 0.3 }); yield 3.8; say("xi", "氧气报警。……还有六个小时。第七道门，来不及了。", 3.4); yield 3.4; say("zhi", "差一道。就差一道。", 3.4); yield 4;
    },
  ];

  return [
    function* () {
      A.carrier(CARRIER.p); home(); music("calm"); e("cat", {}); yield 3; say("cap", "这里是长明号。船上四百一十二个人，都在听。", 3.6); yield 3.8; say("cap", "今天这一仗，愿意留下的，可以留下。……一个都没有。好。全舰，前进。", 3); jets(3); ji(); yield 3; music("battle"); goal("护着长明号往前推", "原初在召它们回去，所有蚀都会扑过来"); pack(9, 330, 0, 1.4); siege(5, 340, 1.1); foe("yuan", 420, 0.5, 60); yield clear(2);
      rift(370, 0.6, 50); rift(380, -0.7, 20); pack(5, 310, 0, 1, "drone"); say("ji", "两道口子。你左我右。", 2.2); yield clear(3); foe("bi", 280, 0.4); foe("bi", 290, -0.5); foe("duan", 310, 1.1); siege(4, 340, 1.4); say("xi", "两台壁，后面还有……等等，那是什么光？", 2.8); yield 5;
      const a = ran(); a.hp = a.max; music("final"); say("ran", "喂——！我清完左边了！你们倒是等等我啊！", 3.8); yield 3.6; say("zhi", "……你迟到了。", 2.2); later(1, () => pack(6, 330, 0, 1.6)); yield clear(); yield 0.8; say("ran", "以前都是一个一个上。这次一起。谁也别想先倒下。", 4); yield 4; say("cap", "原初就在正前方。", 2.2); yield 1.6;
    },
    function* () {
      const n = S.recN || 0, know = n >= REC_NEED; jets(3); ran(); ji(); music("battle"); const h = S.spawn("heart", site(0, 0, 0)); h.quiet = 2; h.floor = h.max * 0.05; h.sealed = 1; h.inv = 1; e("intro", { f: h, big: 1 }); towers([[200, 40, 0], [62, -50, 190], [-162, 40, 118], [-162, -50, -118], [62, 40, -190]]); say("xi", "五座塔在给它供能！先拆塔！", 2.6); goal("拆掉五座收光塔", "塔在，炉芯就打不动。绕着炉子飞，一座一座拆"); tut("tower"); pack(5, 320, 0, 1.4);
      yield () => !S.foes.some((f) => f.kind === "tower"); music("boss"); say("ran", "炉芯露出来了！", 1.8); goal("打炉芯", "合拢时只管躲：出现红圈就离开，它会炸。壳张开的四秒，全力打"); tut("heart"); let pt = 0; watch(() => { if (h.yield) return true; pt += 1 / 60; if (pt > 22 && S.foes.length < 5) { pt = 0; pack(4, 330, S.rr(-1, 1), 1.4, S.R() < 0.5 ? "drone" : "mote"); } return false; }, () => {}); watch(() => h.phase === 2, () => { music("final"); say("shi", "回……去……", 3); later(4, () => { if (!h.yield) { jets(2); say("cap", "全舰火力给你。它一张开，我们就打。", 2.8); } }); }); yield () => h.yield;
      music(null); S.settle(); say("xi", "停火！它的壳……自己打开了。", 2.8); yield 3; say("shi", "你们……三个……都在？", 3.2); yield 3.6;
      if (know) {
        say("xi", `我们找到了 ${n} 段回声。上面写着：别打碎它，把炉子从外往里，一座一座关掉。做得到！`, 5); yield 5; say("deng", "你得把刀收起来，离它很近。它要是反悔，我可救不了你。", 3); yield 3.2; say("zhi", "打坏过它们几万台，没有一个人试过停手。", 4.6); yield 4.8; say("zhi", "我们都在。你可以歇一会儿了。", 3.6); yield 3.6; music("dawn"); e("free", {}); M.good = 1; h.hp = 0; S.foes.length = 0; P.tgt = null; e("answer", { p: SITES[1].p.clone() }); yield 5; say("xi", "它让开了！可第七道门只开了一条缝。得让长明号的炉子和它同一个拍子，门才站得住。", 4.4); yield 4.6; say("cap", "那就对。全舰的炉子都交给它。", 3.6); yield 2.4;
      } else {
        say("xi", `它好像有话要说！可是我听不懂。回声只找到 ${n} 段，拼不出来！`, 4.4); yield 4.6; say("cap", "它又开始充能了。夜航一号，没有时间了。", 3); yield 2.8; say("zhi", "……那就只剩一个办法了。", 2.2); yield 2; h.floor = 0; h.inv = 0; h.yield = 0; h.open = 6; music("final"); goal("击毁炉芯", "壳开着。结束它"); e("heartOpen", { f: h }); yield () => h.dead; music(null); yield 2.4; say("xi", "它碎了。……等等，第七道门也在裂。它们是连着的！", 3.6); yield 3.6; M.good = 0;
      }
    },
    function* () {
      if (M.good == null) M.good = (S.recN || 0) >= REC_NEED ? 1 : 0; const g = M.good; jets(3); ran(); ji(); ship(new V(0, -40, 120)); say("cap", g ? "长明号就位。全舰的炉子，等我的口令。" : "长明号就位。门还开着。这是最后的机会。", 3); yield 3;
      if (g) {
        music("final"); say("xi", "对准拍子要一分多钟。别离开长明号，你的潮心也算一份！", 4.2); const H = (M.hold = { k: 0, label: "对拍", d: 75, r: 480 }); goal("稳住第七道门", "待在长明号五百米内，门才站得住。还没收到消息的蚀会来拦"); pack(7, 320, 0, 1.6); siege(4, 340, 1.2);
        const city = (k, who, t, fn) => watch(() => H.k >= k, () => { e("city", { k: k + 0.12 }); say(who, t, 3); S.settle(1); if (fn) later(2.6, fn); });
        city(0.2, "di", "第一层对上了。……门后面有灯。是城市的灯。", () => { pack(6, 320, 1, 1.4, "drone"); siege(4, 340, 1.3); }); city(0.4, "di", "第二层。灯越来越多。那是母星。它还亮着。", () => { foe("bi", 280, 0.4); foe("duan", 300, -0.7); pack(3, 320, -1, 1.4); siege(4, 340, 1.3); }); city(0.6, "di", "第三层。能听见广播了。在放歌。", () => { foe("yuan", 400, 0.5, 60); pack(3, 330, 0, 1.4, "wing"); siege(5, 340, 1.4); }); city(0.8, "di", "最后一层。门开了。", () => { pack(7, 320, 0, 2); });
        let w = 0; const more = () => { if (M.hold !== H) return; if (S.foes.length < 6) { pack(6 + (w % 3), 310, (w % 2 ? 1 : -1) * 0.8, 1.4, w % 2 ? "drone" : "mote"); siege(2, 340, 1.3); w++; } later(7, more); }; later(8, more); yield () => H.k >= 1; M.hold = null; S.settle(); M.hull = S.base.hp; M.hullN = "长明号"; S.base = null; music("dawn"); e("city", { k: 1 }); e("answer", {}); yield 2.6; say("zhi", "这就是……家。", 3); yield 3.6; say("zhi", "别急。再看一眼。", 2.6); yield 4.4; say("xi", "……不对。那首歌，是四百年前的。我们看见的，是四百年前的母星。", 3.6); yield 4.4; say("shi", "现在……知道了吧……", 3); yield 3.6; say("ran", "那……我们现在过去，会怎么样？", 2.6); yield 3.4; say("xi", "门里面，出来了一台澜。", 2.6); yield 3.2;
      } else {
        music("final"); goal("守住最后一道线", "全部击毁。一台都不能放过去"); pack(9, 330, 0, 1.6); siege(4, 340, 1.2); foe("yuan", 420, 0.6, 60); foe("duan", 300, -0.4); yield clear(2); foe("bi", 280, 0.4); foe("bi", 290, -0.5); siege(5, 340, 1.4); pack(5, 320, 1, 1.4, "drone"); yield clear(2); rift(370, 0.4, 40); foe("jing", 340, -0.5, 30); siege(5, 340, 1.4); yield clear(); const f = S.spawn("ace", at(300, 0, 20)); f.quiet = 3.5; f.inv = 3; e("aceIn", { f }); say("shi", "别……打……碎……", 2.4); yield 2.8; e("intro", { f, big: 1 }); goal("最后一台", "它还守着那道门"); yield () => f.dead; yield clear(); music(null); yield 2;
        say("cap", "雷达干净了。……全部击毁。我们赢了。", 3.2); yield 3.6; say("xi", "等等。门那边的灯……正在灭。一座城，一座城地灭。", 3.4); yield 3.8; music("dawn"); say("zhi", "门是它撑着的。它没了，门也站不住了。", 5); yield 5.4; e("answer", {}); say("deng", "……我去写字条。下一次，别打碎它。", 4); yield 4.6;
      }
    },
  ];
}
