/*
 * 第二幕到终幕：分段标题、开场白、航行记录、每一段的流程。
 * 流程是生成器：yield 数字 = 等几秒，yield 函数 = 等条件成立。工具函数由 mission.js 传进来。
 * 世界观见 ../../世界观.md。
 */
import { Vector3 as V } from "three";
import { SITES, CARRIER } from "./world.js";
import { REC_NEED } from "./acts.js";

export const STORY = {
  2: { par: [170, 200, 130], stages: [{ title: "黑匣子的航线", sub: "归灯号最后一次开着灯走过的路" }, { title: "归灯号", sub: "四百三十米长，一盏灯都没有" }, { title: "看门的人", sub: "它们守了这艘船四十年" }], opening: ["黑匣子里，存着归灯号最后一段航线。", "四十年来，没有人知道那艘船停在哪里。它没有坏，也没有被击沉。", "它只是，把自己的灯关了。", "长明号放出三艘救援艇。每一艘都带着够一百个人用的毯子。"] },
  3: { par: [150, 210, 180], stages: [{ title: "雁阵", sub: "四十架，从同一个方向飞来" }, { title: "灯台港", sub: "潮门口唯一的灯" }, { title: "断后", sub: "一艘和长明号一模一样的黑船" }], opening: ["上一仗，长明号放出去四十架「夜鹭」无人机。一架都没有回来。", "今天早上，它们回来了。编队整齐，保持着长明号教它们的间距。", "只是没有一架，回答呼叫。", "它们身后，是灯台港。"] },
  4: { par: [150, 200, 210], stages: [{ title: "回家的路", sub: "蚀从哪里来，就回哪里去" }, { title: "碎星", sub: "这里曾经是一颗行星" }, { title: "收灯场", sub: "它们把偷来的光，全堆在这里" }], opening: ["潮门关了。岳燃留在了门的另一边。", "长明号没有回头。它跟着蚀，一路飞到它们出发的地方。", "那里有一颗太阳。已经熄了很久。", "太阳旁边，漂着一颗碎掉的星球，和一支没有人的舰队。"] },
  5: { par: [170, 260, 170], stages: [{ title: "逆潮", sub: "全舰队，向着收灯人" }, { title: "收灯人", sub: "它收了几万年的灯，都关在这里" }, { title: "万家灯火", sub: "地球上空 · 最后一夜" }], opening: ["它叫收灯人。每一颗被蚀带走的光，最后都送到它手里。", "它不恨谁。它只是还没有听到那句话。", "说那句话，要用全宇宙都看得见的亮度。", "说完以后，所有的灯，就再也藏不住了。"] },
};
/** 航行记录：散在第二到第四幕的战场里，找齐五条，最后才知道该说什么 */
export const RECS = [
  { id: "a", act: 2, s: 0, at: [170, 60, 210], name: "归灯号 · 轮机日志", text: "第三天。主灯关了以后，它们从舷窗外面过去，像没看见我们。它们不是来打仗的。它们在找东西。" },
  { id: "b", act: 2, s: 1, at: [180, -30, -160], name: "归灯号 · 植物舱", text: "第十一年。我们在黑里种出了麦子。孩子们问我，太阳是什么颜色。" },
  { id: "c", act: 2, s: 2, at: [-170, 40, 120], name: "护卫机 · 射击记录", text: "我把四十年的交火记录翻了一遍。每一次，都是我们先开的火。" },
  { id: "d", act: 3, s: 0, at: [-190, 30, 180], name: "夜鹭 · 残存指令", text: "返航条件：收到「熄灯」信号。这一行，不是我们写进去的。" },
  { id: "e", act: 3, s: 1, at: [260, 70, -140], name: "灯台港 · 信号室", text: "它们每次来之前，都发同一段脉冲。译不出来。只听得出，句子的末尾是在问。" },
  { id: "f", act: 3, s: 2, at: [-160, -30, 90], name: "黑船 · 龙骨", text: "船里没有舱室，没有水，没有空气。造它的东西照着我们造，却不知道船是给人坐的。" },
  { id: "g", act: 4, s: 0, at: [180, 40, 200], name: "路标", text: "路上每隔一段就有一根。译文：再往前，就到家了。" },
  { id: "h", act: 4, s: 1, at: [-120, 20, 230], name: "门口的灯", text: "每一间舱室门口，都留着一盏灯。灯底下刻着同一句话：等船回来。" },
  { id: "i", act: 4, s: 2, at: [150, 60, -190], name: "最后的值班室", text: "太阳要熄了，我们造了收灯的孩子，让它们去借光。等借够了，要有人告诉它们，可以停了。今晚，值班的只剩我一个。" },
];

export function flows(act, c) {
  const { S, P, M, A, e, say, at, rift, pack, clear, siege, courier, later, watch, jets, ran, leave } = c, tmp = new V();
  const site = (x = 0, y = 0, z = 0) => new V(x, y, z).add(SITES[M.i].p), goal = (h, s) => e("goal", { h, s }), music = (n) => e("music", { n }), tut = (k) => e("tut", { k });
  const foe = (k, d, a = 0, y = 0, x = {}) => { const f = S.spawn(k, at(d, a, y), x); f.quiet = Math.max(f.quiet || 0, 1.4); return f; };
  const towers = (L) => L.map((q) => { const p = site(...q); S.W.push(p, 16); const f = S.spawn("tower", p); f.quiet = 1.5; return f; });
  const ji = () => { const a = A.add("ting", c.behind(280, 90, 40)); a.v.copy(P.F).multiplyScalar(200); a.yaw = P.yaw; S.axes(a); return a; };
  const poi = (p, name) => { S.W.push(p, 14); S.poi = { p, poi: 1, k: 0, name }; e("poiOn", { p }); return () => S.poi.k; };
  const ship = (off = CARRIER.far) => { const p = tmp.copy(SITES[M.i].p).add(off).clone(); A.carrier(p); e("carrier", { p: p.clone() }); return (S.base = { p: p.clone().add(new V(0, 30, 0)), hp: 100, max: 100, name: "长明号", ship: 1 }); };
  const home = () => (S.base = { p: CARRIER.p.clone().add(new V(0, 30, 0)), hp: 100, max: 100, name: "长明号", ship: 1 });
  /** 护送：n 艘小艇沿直线飞 */
  const convoy = (n, from, to, sp, name) => { const d = to.clone().sub(from); return (S.base = { p: from.clone(), hp: 100, max: 100, name, pod: n, dir: d.clone().normalize(), to, sp, len: d.length(), mov: 1 }); };
  const here = () => S.base && S.base.p.distanceTo(S.base.to) < 6;

  if (act === 2) return [
    function* () {
      A.carrier(CARRIER.p); music("calm"); e("cat", {}); yield 3; say("xi", "航线解开了。归灯号……就在前面一千多公里。这么近，这么多年。", 4.2); yield 3.8; jets(2);
      convoy(3, site(0, 10, -190), site(-40, 20, 330), 3.6, "救援艇"); say("cap", "救援艇已经出发。它们没有炮，只有毯子和热水。夜航一号，护送它们过去。", 4.4); goal("护送救援艇", "橙色标记的蜂会扑向小艇。艇走到航线尽头才算安全"); yield 3.6; say("deng", "把灯调暗。它们追亮的东西。", 2.8); yield 2.4;
      music("battle"); pack(8, 320, 0, 0.9); yield clear(2); siege(6, 330, 1); say("xi", "有几台直接冲着艇去了！", 2.6); foe("yuan", 400, -0.6, 50); pack(4, 300, 0.6, 0.8); yield clear(3);
      say("ji", "霆，到位。右边归我。", 2.4); ji(); rift(370, 0.5, 40); pack(5, 320, 0.5, 1.2); foe("bi", 280, -0.4); later(8, () => siege(5, 330, 1.2)); goal("封住蚀隙", "裂口张开的三秒最脆。别让蜂群碰到小艇"); yield clear(1); yield 0.8;
      say("xi", "一台信使，它看见艇了！别让它跑！", 2.8); const k = courier(30); goal("截住信使", "变成飞机追上去"); yield () => k.dead; if (k.fledOut) { say("deng", "跑了。它带了人回来。", 2.4); pack(8, 320, 0, 1.6); pack(2, 340, 1, 1, "wing"); } else say("ji", "干净。", 1.6); yield clear();
      S.base.sp = 60; goal("护送救援艇", "航线清空了，小艇全速通过"); yield here; say("cap", "三艘艇都过去了。前面……雷达上没有东西。用眼睛看。", 3.8); yield 2;
    },
    function* () {
      jets(2); music("calm"); yield 1; say("xi", "……好大。", 2); yield 2.2; say("zhi", "舷窗是黑的。可是船壳一点弹痕都没有。", 3.4); yield 3.2;
      yield poi(site(150, 10, 70), "归灯号 · 右舷闸口"); e("log", {}); say("wan", "第一天。灯是我们自己关的。不是故障，不要来修。", 4.6); yield 4.8; say("xi", "是我们身上的光。我们一靠近，它们就醒了！", 3); yield 1.2;
      music("battle"); S.base = { p: site(95, -34, 0), hp: 100, max: 100, name: "归灯号" }; goal("守住归灯号", "这艘船没有护罩，也没有炮。先打橙色标记的蜂"); pack(9, 310, 0, 1.4); siege(4, 330, 1.2); foe("yuan", 400, 0.8, 60); later(9, () => siege(5, 340, 1.4)); yield clear(1); yield 0.6;
      music("calm"); goal("读取第二段记录", "靠近后按住扫描"); yield poi(site(-70, 60, -60), "归灯号 · 居住舱"); e("log", {}); say("wan", "第二十九年。三百一十二个人，还剩四十一个。我们过得不坏。只是大家都忘了，彼此长什么样。", 6); yield 6.2;
      music("battle"); ran(); say("ran", "有大家伙过来了！盾归我！", 2.4); foe("bi", 270, -0.3); foe("bi", 290, 0.6); pack(6, 300, 0, 1.4); later(7, () => { rift(360, 2.4, 40); siege(3, 330, 1.2); }); goal("守住归灯号", "两台「壁」。岳燃牵住一台，你绕背打另一台"); yield clear(); yield 0.8;
      music("calm"); goal("读取最后一段记录", "舰桥在船头"); yield poi(site(110, 60, 205), "归灯号 · 舰桥"); e("log", {}); say("wan", "第三十九年。只剩我了。我每天还是按时去关一遍灯。", 4.8); yield 5; say("wan", "如果门那边有个孩子也姓沈——别来找我。把你们的灯，看好。", 5); yield 5.2;
      say("xi", "写下这段的日期……是去年十一月。", 3.4); yield 3.6; say("zhi", "一年。我只晚了一年。", 3.2); yield 3.2; say("deng", "小沈。外面那两台，一直没有走。", 3); yield 1.6;
    },
    function* () {
      leave(); music(null); yield 1; const x = { hp: 900, max: 900 }, f = S.spawn("ace", at(300, 0.35, 20), x), g = S.spawn("ace", at(320, -0.35, 20), x); f.quiet = 4.5; g.quiet = 7; f.inv = g.inv = 4; e("aceIn", { f }); say("shi", "请……保持……安静。", 3); yield 3; say("zhi", "它们学的是归灯号的护卫机。四十年，一直站在这里。", 3.6); yield 2; music("boss"); e("intro", { f, big: 1 }); goal("击败两台守门机", "一次只会有一台冲过来。盯住刀光那台，弹反它"); later(6, () => { ran(); say("ran", "另一台我缠住！", 2.2); });
      yield () => f.dead || g.dead; music("final"); say("shi", "船上……有人……在睡……", 3); const r = f.dead ? g : f; later(4, () => { if (!r.dead) { pack(7, 330, 2.6, 1.6); say("yan", "蜂群我们来清，你别分心。", 2.6); jets(3); } }); yield clear(); music(null); yield 1.8;
      say("zhi", "……它们不是在关着这艘船。它们是在守着它。", 4); yield 4.4; say("cap", "救援艇已经靠上去了。舰桥里有一张椅子，毯子叠得很整齐。", 4.6); yield 4.8; music("dawn"); say("xi", "知潮。归灯号的电还有一点。要不要……", 3); yield 3.2; say("zhi", "开灯吧。就一次。", 2.8); yield 2; e("answer", { p: SITES[1].p.clone(), wake: 1 }); yield 4; say("zhi", "外婆。欢迎回家。", 3.4); yield 4.4;
    },
  ];

  if (act === 3) return [
    function* () {
      A.carrier(CARRIER.p); home(); music("calm"); e("cat", {}); yield 3; say("yan", "雷达上四十个点。是我们的夜鹭！它们回来了！", 3.6); jets(3); yield 3.6; say("xi", "不对。它们的间距……是进攻编队。", 3); yield 2.4; music("battle"); goal("拦下四十架夜鹭", "它们会雨燕的横滚。用导弹锁，或者等它俯冲时正面打"); pack(10, 340, 0, 1, "drone"); e("tut", { k: "mis" }); yield clear(3);
      say("yan", "它们躲开的方式，是我教的。", 2.8); pack(7, 330, 0.5, 1, "drone"); for (let i = 0; i < 4; i++) S.spawn("drone", at(330, i % 2 ? 1.1 : -1.1, 30), { siege: 1 }); say("cap", "有四架冲着舰来了。它们知道近防炮的死角。", 3); yield clear(3);
      say("deng", "第三队。带队的不是无人机。", 2.4); foe("yuan", 420, 0.3, 60); pack(9, 330, -0.4, 1.2, "drone"); yield clear(2); yield 0.4;
      pack(6, 330, 0, 1.6, "drone"); for (let i = 0; i < 4; i++) S.spawn("drone", at(340, i % 2 ? 1.3 : -1.3, 40), { siege: 1 }); foe("bi", 280, 0.2); goal("最后十架", "先拦下冲舰的四架"); yield clear(); yield 1; say("yan", "四十架。全在这里了。", 2.6); yield 2.8; say("cap", "灯台港发来求援。那里还有三千人。", 3); yield 1.6;
    },
    function* () {
      jets(2); ji(); say("gang", "这里是灯台港！外环已经丢了两段，灯还亮着！", 3.4); S.base = { p: site(0, 20, 40), hp: 100, max: 100, name: "灯台港" }; yield 2.6; music("battle"); goal("守住灯台港", "它们从两边来。塔身能挡子弹，绕着塔打"); pack(8, 320, 0, 1.4); siege(4, 330, 1.3); foe("bi", 280, 0.5); yield clear(2);
      say("ji", "三点钟，干扰机。锁不上了，用眼睛。", 2.8); foe("jing", 340, 0.7, 40); foe("yuan", 420, -0.7, 60); pack(5, 310, 0, 1.4, "drone"); later(10, () => siege(5, 340, 1.4)); yield clear(1); yield 0.6;
      rift(360, 0.6, 50); rift(380, -1.4, 20); say("gang", "又裂开两道……塔基在晃。船坞撑不住了。", 3.2); later(6, () => { ran(); say("ran", "我来晚了！先堵哪一个？", 2.4); }); goal("封住两道裂口", "一道一道来。张开时集中火力，舰炮也能用"); yield clear(1); yield 0.8;
      music("calm"); say("cap", "灯台港，执行撤离。把灯关了，人上船。", 3.4); yield 3.4; say("gang", "……这盏灯亮了三十一年。", 2.6); yield 2.4; e("dark", {}); yield 1.6; music("final"); convoy(4, site(0, 60, 60), site(-40, 60, -420), 7, "撤离船队"); say("gang", "四艘船，三千零六个人。拜托了。", 3); goal("掩护撤离", "船队正在往潮门走。拦下扑过来的一切"); pack(7, 320, 0, 1.6, "drone"); siege(5, 330, 1.2); later(10, () => { foe("yuan", 400, 0.8, 50); siege(4, 340, 1.4); }); later(20, () => { pack(5, 320, 1.4, 1, "wing"); siege(4, 340, 1.4); }); yield 24; yield clear(1); S.base.sp = 80; yield here; say("cap", "船队进入潮门。一个都没少。", 3); yield 1.6;
    },
    function* () {
      leave(); yield 0.6; const a = ran(); music("calm"); say("ran", "喂……那是长明号？不对。长明号在我们后面。", 3.4); yield 3.6; say("cap", "它照着我们造了一艘。连补丁的位置都一样。", 3.2); yield 2.8; music("battle"); say("xi", "它在瞄潮门！让它开火，船队就回不去了！", 3); towers([[-115, 4, 118], [15, 4, 222], [125, 4, 126], [-20, 4, 106]]); goal("打掉黑船的炮塔", "炮塔亮起一道光就横着闪。打完一轮它会散热，那时最脆"); tut("tower"); pack(6, 300, 0.4, 1.2, "drone"); yield clear(4); pack(6, 320, 2, 1.4, "drone"); foe("bi", 280, -0.4); yield clear(); yield 1;
      music("boss"); const f = S.spawn("ace", at(300, 0, 30)); f.quiet = 4; f.inv = 3.5; e("aceIn", { f }); say("shi", "夜航……一号……弹射……完成。", 3); yield 3; e("intro", { f, big: 1 }); goal("击败黑船的王牌", "它听过你们所有的无线电。用它没见过的打法"); later(12, () => { if (!f.dead) pack(5, 330, 1.6, 1.4, "drone"); }); watch(() => f.phase === 2, () => { music("final"); say("ran", "知潮，它在学你！别用同一招！", 2.8); later(5, () => { if (!f.dead) { pack(6, 330, -1.6, 1.4, "drone"); jets(3); } }); }); yield () => f.dead; yield clear(); music(null); yield 1.6;
      say("xi", "黑船后面……还有。十一艘。", 3); yield 3.2; say("cap", "潮门要从这一侧关。得有人留下来按着它。", 3.6); yield 3.8; say("ran", "我的机体最慢，本来就赶不上了嘛。", 3.2); yield 3.4; say("zhi", "岳燃。", 1.8); yield 2; say("ran", "别那个语气。我会把灯开着。你们回来的时候，照着灯找我。", 4.4); yield 4.6; music("dawn"); e("answer", { p: a && !a.gone ? a.p.clone() : site(0, 0, 200), lamp: 1 }); yield 4.4; say("xi", "门关上了。……他的灯，还开着。", 3.6); yield 4;
    },
  ];

  if (act === 4) return [
    function* () {
      A.carrier(CARRIER.p); music("calm"); e("cat", {}); yield 3.2; say("xi", "前面那颗……是太阳吗？", 2.8); yield 3; say("deng", "以前是。", 1.8); yield 2.4; say("zhi", "蚀从我们旁边飞过去了。它们不理我们。", 3); yield 3; say("ji", "因为它们在回家。前面那几台不一样，是看门的。", 3.2); ji(); yield 2.4;
      music("battle"); towers([[90, 40, 60], [-110, 20, 110]]); pack(7, 320, 0, 1.2); goal("穿过收光塔", "塔亮起一道光就横着闪。等它散热时再打"); tut("tower"); yield clear(3); foe("yuan", 420, 0.4, 60); foe("yuan", 430, -0.6, 40); pack(3, 330, 1, 1.2, "wing"); say("xi", "两台远星，互相盯着对方的背后。", 2.8); yield clear(1); yield 0.6;
      rift(370, 0.2, 40); foe("jing", 340, -0.5, 30); pack(5, 310, 0.4, 1.2); say("cap", "长明号只能送到这里。再往前，就靠你们了。", 3.2); later(8, () => jets(2)); goal("封住蚀隙", "先拆静噪的天线环，再打裂口"); yield clear(); yield 1; say("zhi", "路上每隔一段就有一根柱子。是路标。", 3); yield 2;
    },
    function* () {
      leave(); music("calm"); yield 1.4; say("xi", "这些石头……断面是一层一层的。这里本来有一颗星球。", 3.4); yield 3.8; say("ji", "战舰都断了，可是没有弹孔。它们没有打过仗。是跟星球一起碎的。", 4); yield 4; say("deng", "中间那艘旗舰，还有一点电。", 2.4); goal("去旗舰残骸", "穿过碎片，靠近后按住扫描"); yield poi(site(0, 30, 0), "旗舰残骸 · 发信机"); e("log", {}); say("chao", "……灯……收到……了吗……", 3.4); yield 3.8; say("xi", "这就是蚀每次进攻前发的那段脉冲。它不是警告。它在问。", 4.2); yield 3.6;
      say("ji", "碎片后面，有塔醒了。", 1.6); music("battle"); towers([[170, 30, 40], [-150, 20, 150], [40, 50, -190], [-170, 40, -90]]); ji(); pack(8, 320, 0, 2); goal("打掉四座收光塔", "用星球碎片和断舰挡子弹。绕出来，趁它散热开火"); yield clear(5); foe("bi", 280, 0.4); foe("jing", 330, -0.6, 30); pack(5, 320, 2, 1.4); yield clear(3); foe("yuan", 400, 0.8, 80); foe("yuan", 400, -0.8, 80); pack(3, 330, 1.6, 1.2, "wing"); yield clear(); yield 1;
      music("calm"); say("zhi", "他们造了蚀，让它们去收光，好把太阳点回来。然后……没等到。", 4.6); yield 4.8; say("xi", "所以它们一直在收。几万年，没有人告诉它们，可以停了。", 4.4); yield 4.6; e("city", { k: 0.10 }); say("deng", "有几扇窗亮了。大概是我们刚才碰了电源。", 3.4); yield 3.4;
    },
    function* () {
      jets(2); say("cap", "前方有大量光源。它们收来的灯，全堆在那里。", 3.4); yield 3; music("battle"); towers([[190, 80, 0], [-150, 80, 115], [-150, 80, -115]]); foe("bi", 280, 0); foe("yuan", 420, 0.3, 60); foe("jing", 350, -0.4, 40); goal("攻入收灯场", "三台精英互相配合。先拆静噪，再绕背打壁，最后追远星"); later(3, () => { ji(); say("ji", "静噪给我。", 1.8); }); yield clear(3); rift(360, 0.5, 40); pack(6, 320, 0, 1.6); yield clear(1); yield 1;
      music(null); yield 1; const f = S.spawn("ace", at(300, 0, 20), { hp: 2100, max: 2100 }); f.quiet = 4.5; f.inv = 4; e("aceIn", { f }); say("shi", "知潮。手……再低一点。", 3); yield 3.2; say("zhi", "这次不是外婆。它学的是我。", 3); yield 1.6; music("boss"); e("intro", { f, big: 1 }); goal("击败你自己", "它的每一招都是你用过的。弹反它的突进"); watch(() => f.phase === 2, () => { music("final"); say("shi", "可以……停了……吗。", 3); later(3.4, () => say("xi", "知潮，它刚才……是在问你。", 3)); later(6, () => { if (!f.dead) { pack(7, 330, 2, 1.6); jets(3); } }); }); yield () => f.dead; yield clear(); music(null); yield 1.8;
      say("zhi", "我没有回答它。", 2.6); yield 3; say("ji", "……这些黑刺在动。", 2); yield 2.2; music("dawn"); say("deng", "不是刺。是肋骨。我们一直在它的手心里。", 3.4); e("answer", {}); e("city", { k: 0.3 }); yield 3.8; say("xi", "收灯人。所有的蚀，都在往它那里飞。", 3.4); yield 3.4; say("cap", "它的航向定了。是地球。", 3.4); yield 4;
    },
  ];

  return [
    function* () {
      A.carrier(CARRIER.p); home(); music("calm"); e("cat", {}); yield 3; say("cap", "这里是长明号。舰上两千人，港里三千人，都在听。", 3.6); yield 3.8; say("cap", "今天不关灯。全舰，灯火全开。", 3); jets(3); ji(); yield 3; music("battle"); goal("护着长明号往前推", "灯全开着，所有蚀都会扑过来"); pack(9, 330, 0, 1.4); siege(5, 340, 1.1); foe("yuan", 420, 0.5, 60); yield clear(2);
      rift(370, 0.6, 50); rift(380, -0.7, 20); pack(5, 310, 0, 1, "drone"); say("ji", "两道口子。你左我右。", 2.2); yield clear(3); foe("bi", 280, 0.4); foe("bi", 290, -0.5); siege(5, 340, 1.4); say("xi", "两台壁，后面还有……等等，那是什么光？", 2.8); yield 5;
      const a = ran(); a.hp = a.max; music("final"); say("ran", "喂——！我说过照着灯找我，你们倒是找啊！", 3.8); yield 3.6; say("zhi", "……你迟到了。", 2.2); later(1, () => pack(6, 330, 0, 1.6)); yield clear(); yield 0.8; say("ran", "门那边的蚀，忽然全走了。都往这儿来了。我就跟着它们飞。", 4); yield 4; say("cap", "收灯人就在正前方。", 2.2); yield 1.6;
    },
    function* () {
      const n = S.recN || 0, know = n >= REC_NEED; jets(3); ran(); ji(); music("battle"); const h = S.spawn("heart", site(0, 0, 0)); h.quiet = 2; h.floor = h.max * 0.05; h.sealed = 1; h.inv = 1; e("intro", { f: h, big: 1 }); towers([[200, 40, 0], [62, -50, 190], [-162, 40, 118], [-162, -50, -118], [62, 40, -190]]); say("xi", "五座塔在给它供电！先拆塔！", 2.6); goal("拆掉五座收光塔", "塔在，灯芯就打不动。绕着灯笼飞，一座一座拆"); tut("tower"); pack(5, 320, 0, 1.4);
      yield () => !S.foes.some((f) => f.kind === "tower"); music("boss"); say("ran", "灯芯露出来了！", 1.8); goal("打灯芯", "合拢时只管躲：出现红圈就离开，它会炸。壳张开的四秒，全力打"); tut("heart"); let pt = 0; watch(() => { if (h.yield) return true; pt += 1 / 60; if (pt > 22 && S.foes.length < 5) { pt = 0; pack(4, 330, S.rr(-1, 1), 1.4, S.R() < 0.5 ? "drone" : "mote"); } return false; }, () => {}); watch(() => h.phase === 2, () => { music("final"); say("shi", "还差……很多……灯……", 3); later(4, () => { if (!h.yield) { jets(2); say("cap", "全舰火力给你。它一张开，我们就打。", 2.8); } }); }); yield () => h.yield;
      music(null); S.settle(); say("xi", "停火！它的壳……自己打开了。", 2.8); yield 3; say("shi", "可以……停了……吗。", 3.2); yield 3.6;
      if (know) {
        say("xi", `我们找到了 ${n} 条记录。轮机舱、信号室、门口的灯……拼起来，就是那句话该怎么说。`, 5); yield 5; say("deng", "说出口，全宇宙都看得见我们。", 3); yield 3.2; say("zhi", "四十年前外婆回了一次，它们就来了。因为她只说了“你好”。", 4.6); yield 4.8; say("zhi", "没有人告诉过它们，灯，收到了。", 3.6); yield 3.6; music("dawn"); e("free", {}); M.good = 1; h.hp = 0; S.foes.length = 0; P.tgt = null; e("answer", { p: SITES[1].p.clone() }); yield 5; say("xi", "它把灯放出来了……可是声音太小。外面还有几十万台，听不见。", 4.4); yield 4.6; say("cap", "那就到地球上空去说。用所有人的灯。", 3.6); yield 2.4;
      } else {
        say("xi", `它在问什么？记录不够……我们只找到 ${n} 条，拼不出那句话！`, 4.4); yield 4.6; say("cap", "它又开始充能了。夜航一号，没有时间了。", 3); yield 2.8; say("zhi", "……对不起。", 2.2); yield 2; h.floor = 0; h.inv = 0; h.yield = 0; h.open = 6; music("final"); goal("击毁灯芯", "壳开着。结束它"); e("heartOpen", { f: h }); yield () => h.dead; music(null); yield 2.4; say("xi", "它碎了。可是外面的蚀……全朝地球去了。", 3.6); yield 3.6; M.good = 0;
      }
    },
    function* () {
      if (M.good == null) M.good = (S.recN || 0) >= REC_NEED ? 1 : 0; const g = M.good; jets(3); ran(); ji(); ship(new V(0, -40, 120)); say("cap", g ? "长明号就位。通信阵列，全功率。" : "长明号就位。这是最后一道线。", 3); yield 3;
      if (g) {
        music("final"); say("xi", "把话说完要一分多钟。知潮，守在长明号旁边，信号靠你的机体中继！", 4.2); const H = (M.hold = { k: 0, label: "信号", d: 75, r: 480 }); goal("把话说完", "待在长明号五百米内，信号才会往前走。还没听见的蚀会来阻拦"); pack(7, 320, 0, 1.6); siege(4, 340, 1.2);
        const city = (k, who, t, fn) => watch(() => H.k >= k, () => { e("city", { k: k + 0.12 }); say(who, t, 3); S.settle(1); if (fn) later(2.6, fn); });
        city(0.2, "di", "广岛，灯亮了。", () => { pack(6, 320, 1, 1.4, "drone"); siege(4, 340, 1.3); }); city(0.4, "di", "上海，灯亮了。", () => { foe("bi", 280, 0.4); pack(5, 320, -1, 1.4); siege(4, 340, 1.3); }); city(0.6, "di", "内罗毕，灯亮了。利马，灯亮了。", () => { foe("yuan", 400, 0.5, 60); pack(3, 330, 0, 1.4, "wing"); siege(5, 340, 1.4); }); city(0.8, "di", "全都亮了。每一座城。", () => { pack(7, 320, 0, 2); });
        let w = 0; const more = () => { if (M.hold !== H) return; if (S.foes.length < 6) { pack(6 + (w % 3), 310, (w % 2 ? 1 : -1) * 0.8, 1.4, w % 2 ? "drone" : "mote"); siege(2, 340, 1.3); w++; } later(7, more); }; later(8, more); yield () => H.k >= 1; M.hold = null; S.settle(); M.hull = S.base.hp; M.hullN = "长明号"; S.base = null; music("dawn"); e("city", { k: 1 }); e("answer", {}); yield 2.6; say("zhi", "灯，收到了。", 3); yield 3.6; say("zhi", "回家吧。", 2.6); yield 4.4; say("xi", "它们在转向。……全都在转向。", 3.6); yield 4.4; say("shi", "谢……谢……", 3); yield 3.6; say("ran", "所以，明天放假吗？", 2.4); yield 3.4;
      } else {
        music("final"); goal("守住最后一道线", "全部击毁。一台都不能放过去"); pack(9, 330, 0, 1.6); siege(4, 340, 1.2); foe("yuan", 420, 0.6, 60); yield clear(2); foe("bi", 280, 0.4); foe("bi", 290, -0.5); siege(5, 340, 1.4); pack(5, 320, 1, 1.4, "drone"); yield clear(2); rift(370, 0.4, 40); foe("jing", 340, -0.5, 30); siege(5, 340, 1.4); yield clear(); const f = S.spawn("ace", at(300, 0, 20)); f.quiet = 3.5; f.inv = 3; e("aceIn", { f }); say("shi", "可以……", 2.4); yield 2.8; e("intro", { f, big: 1 }); goal("最后一台", "它一直在问同一个问题"); yield () => f.dead; yield clear(); music(null); yield 2;
        say("cap", "雷达干净了。……全部击毁。", 3.2); yield 3.6; say("xi", "地球上，还是没有人敢开灯。", 3.4); yield 3.8; music("dawn"); say("zhi", "它最后那句话，是个问句。我们到现在也不知道，它在问什么。", 5); yield 5.4; e("answer", {}); say("deng", "那就回去找。那些船里，还有没读完的记录。", 4); yield 4.6;
      }
    },
  ];
}
